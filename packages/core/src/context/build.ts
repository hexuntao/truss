/**
 * @truss/core Context 构建器
 *
 * 负责构建 TrussContext，包含：
 * - Session 解析（从 cookie 或 header）
 * - Tenant 解析
 * - RouteMeta 解析
 *
 * 使用 @supabase/ssr 的 createServerClient 模式
 */

import type { SupabaseClient } from '@supabase/supabase-js';
import type {
  CoreOptions,
  PermissionKey,
  RouteMeta,
  TrussSession,
  TrussTenant,
} from '../config/types';
import type { CookieStore } from './types';

// ============================================================================
// 默认配置
// ============================================================================

const DEFAULT_SCOPES = {
  admin: '/admin',
  app: '/app',
  open: '/open',
  webhooks: '/webhooks',
};

const DEFAULT_COOKIE_NAME = 'sb-access-token';
const DEFAULT_TENANT_HEADER = 'x-tenant-id';
const DEFAULT_MAX_PAGE_SIZE = 100;
const DEFAULT_RBAC_CACHE_TTL = 30; // 秒

// ============================================================================
// CookieStore 适配层（兼容 @supabase/ssr）
// ============================================================================

/**
 * Cookie 选项（兼容 @supabase/ssr）
 */
interface CookieOptions {
  httpOnly?: boolean;
  secure?: boolean;
  sameSite?: 'strict' | 'lax' | 'none' | undefined;
  path?: string;
  maxAge?: number;
  expires?: Date;
}

/**
 * @supabase/ssr 兼容的 Cookie 方法接口
 */
interface CookieMethodsServer {
  get(name: string): string | undefined;
  setAll(cookies: Array<{ name: string; value: string; options?: CookieOptions }>): void;
}

/**
 * 从 Hono Context 创建 @supabase/ssr 兼容的 CookieMethodsServer
 */
export function createSupabaseCookieAdapter(c: {
  req: {
    cookie(name: string): string | undefined;
  };
  setCookie(cookie: {
    name: string;
    value: string;
    httpOnly?: boolean;
    secure?: boolean;
    sameSite?: string | boolean;
    path?: string;
    maxAge?: number;
  }): void;
}): CookieMethodsServer {
  return {
    get(name: string): string | undefined {
      return c.req.cookie(name);
    },
    setAll(cookies: Array<{ name: string; value: string; options?: CookieOptions }>): void {
      for (const cookie of cookies) {
        c.setCookie({
          name: cookie.name,
          value: cookie.value,
          httpOnly: cookie.options?.httpOnly ?? true,
          secure: cookie.options?.secure ?? process.env.NODE_ENV === 'production',
          sameSite: cookie.options?.sameSite ?? 'lax',
          path: cookie.options?.path ?? '/',
          maxAge: cookie.options?.maxAge,
        });
      }
    },
  };
}

// ============================================================================
// Session 解析
// ============================================================================

/**
 * 从请求中解析 Session（简化版）
 */
export async function resolveSession(
  opts: CoreOptions,
  headers: Headers,
  cookieStore: CookieStore
): Promise<TrussSession | null> {
  const cookieConfig = opts.cookie || {};
  const headerEnabled = cookieConfig.headerEnabled !== false;
  const cookieEnabled = cookieConfig.enabled !== false;

  let token: string | undefined;

  // 1. 优先从 Authorization header 获取
  if (headerEnabled) {
    const authHeader = headers.get('authorization');
    if (authHeader?.startsWith('Bearer ')) {
      token = authHeader.slice(7);
    }
  }

  // 2. 从 Cookie 获取
  if (!token && cookieEnabled) {
    const cookies = cookieStore.getAll();
    const sessionCookie = cookies.find(c => c.name === (cookieConfig.name || DEFAULT_COOKIE_NAME));
    token = sessionCookie?.value;
  }

  if (!token) {
    return null;
  }

  // 解析 JWT（不验证签名，仅提取 claims）
  try {
    const payload = parseJwtPayload(token);
    if (!payload?.sub) {
      return null;
    }

    return {
      userId: String(payload.sub),
      jwt: token,
      session: undefined,
      user: undefined,
      isAuthenticated: true,
    };
  } catch {
    return null;
  }
}

/**
 * 解析 JWT Payload（简化版）
 */
function parseJwtPayload(token: string): Record<string, unknown> | null {
  try {
    const parts = token.split('.');
    if (parts.length !== 3) return null;
    const payloadStr = parts[1];
    if (!payloadStr) return null;
    const payload = Buffer.from(payloadStr, 'base64url').toString('utf-8');
    return JSON.parse(payload);
  } catch {
    return null;
  }
}

// ============================================================================
// Tenant 解析
// ============================================================================

/**
 * 从请求中解析 Tenant
 */
export async function resolveTenant(
  opts: CoreOptions,
  headers: Record<string, string>,
  session: TrussSession | null,
  supabaseClient?: SupabaseClient
): Promise<TrussTenant | null> {
  const tenantConfig = opts.tenant || {};
  const source = tenantConfig.source || 'header';
  const headerName = tenantConfig.headerName || DEFAULT_TENANT_HEADER;

  let tenantId: string | undefined;

  switch (source) {
    case 'header': {
      tenantId = headers[headerName] || undefined;
      break;
    }
    case 'app_metadata': {
      if (session?.user) {
        const metadata = extractAppMetadata(
          session.user as {
            app_metadata?: Record<string, unknown>;
            user_metadata?: Record<string, unknown>;
          }
        );
        tenantId = metadata?.tenant_id as string | undefined;
      }
      break;
    }
    case 'membership_only': {
      // 从 memberships 表查询用户的租户
      if (supabaseClient && session?.userId) {
        try {
          const { data, error } = await supabaseClient
            .from('memberships')
            .select('tenant_id')
            .eq('user_id', session.userId)
            .eq('status', 'active')
            .order('created_at', { ascending: false })
            .limit(1)
            .maybeSingle();

          if (!error && data) {
            tenantId = data.tenant_id;
          }
        } catch (e) {
          console.error('[resolveTenant] Membership query error:', e);
        }
      }
      break;
    }
    case 'subdomain': {
      const host = headers.host || '';
      const parts = host.split('.');
      const subdomain = parts[0] || '';
      if (subdomain && subdomain !== 'www' && subdomain !== 'app') {
        tenantId = subdomain;
      }
      break;
    }
  }

  if (!tenantId) {
    return null;
  }

  return {
    id: tenantId,
    name: undefined,
    slug: undefined,
    isValid: true,
  };
}

/**
 * 从 user_metadata 或 app_metadata 提取租户信息
 *
 * 安全注意：仅使用 raw_app_meta_data 或 app_metadata
 * 禁止使用 user_metadata（用户可修改）
 */
function extractAppMetadata(user: {
  app_metadata?: Record<string, unknown>;
  user_metadata?: Record<string, unknown>;
}): Record<string, unknown> | null {
  if (user.app_metadata?.raw_app_meta_data) {
    return user.app_metadata.raw_app_meta_data as Record<string, unknown>;
  }
  if (user.app_metadata) {
    return user.app_metadata as Record<string, unknown>;
  }
  return null;
}

// ============================================================================
// Supabase 客户端工厂
// ============================================================================
// Supabase 客户端工厂
// ============================================================================

let createServerClientFn: typeof import('@supabase/ssr').createServerClient | null = null;

async function getCreateServerClient(): Promise<typeof import('@supabase/ssr').createServerClient> {
  if (!createServerClientFn) {
    const mod = await import('@supabase/ssr');
    createServerClientFn = mod.createServerClient;
  }
  return createServerClientFn;
}

/**
 * 创建 Supabase 客户端工厂
 *
 * 注意：由于 @supabase/ssr 的类型非常严格，这里使用类型断言来绕过兼容性问题
 */
export async function createSupabaseFactory(
  opts: CoreOptions,
  cookieStore: CookieStore,
  headers: Headers
): Promise<{
  asUser(userId?: string, jwt?: string): SupabaseClient;
  asService(): SupabaseClient;
  getServiceClient(): SupabaseClient | null;
}> {
  const createServerClient = await getCreateServerClient();

  // 获取 cookie 值
  const getCookie = (name: string): string | undefined => {
    const cookies = cookieStore.getAll();
    return cookies.find(c => c.name === name)?.value;
  };

  // 转换 cookies 为 @supabase/ssr 期望的格式
  const setAllCookies = (
    cookies: Array<{ name: string; value: string; options?: CookieOptions }>
  ): void => {
    cookieStore.setAll(
      cookies.map(c => ({
        name: c.name,
        value: c.value,
        options: c.options,
      }))
    );
  };

  // 构建 @supabase/ssr 期望的 cookies 接口
  const cookiesMethods = {
    get: getCookie,
    setAll: setAllCookies,
  };

  let serviceClient: SupabaseClient | null = null;

  if (opts.supabaseServiceRoleKey) {
    serviceClient = createServerClient(
      opts.supabaseUrl,
      opts.supabaseServiceRoleKey,
      cookiesMethods as any
    );
  }

  return {
    asUser(_userId?: string, jwt?: string): SupabaseClient {
      const authHeader = headers.get('authorization');
      const token = jwt || (authHeader?.startsWith('Bearer ') ? authHeader.slice(7) : undefined);

      return createServerClient(opts.supabaseUrl, opts.supabaseAnonKey, {
        ...cookiesMethods,
        global: {
          headers: token ? { Authorization: `Bearer ${token}` } : {},
        },
      } as any);
    },

    asService(): SupabaseClient {
      if (!serviceClient) {
        throw new Error(
          'Service role client not configured. Set supabaseServiceRoleKey in options.'
        );
      }
      return serviceClient;
    },

    getServiceClient(): SupabaseClient | null {
      return serviceClient;
    },
  };
}

// ============================================================================
// RouteMeta 解析
// ============================================================================

/**
 * 从路由路径和 tags 解析 RouteMeta
 */
export function resolveRouteMeta(path: string, method: string, tags: string[] = []): RouteMeta {
  const normalizedPath = path.toLowerCase();
  const scopes = { ...DEFAULT_SCOPES };

  let moduleName: string | undefined;
  let resourceName: string | undefined;
  let actionName: string | undefined;
  let permissionKey: PermissionKey | undefined;

  // 解析路径前缀
  for (const [scopeName, prefix] of Object.entries(scopes)) {
    if (normalizedPath.startsWith(prefix)) {
      const remaining = normalizedPath.slice(prefix.length);

      if (remaining && remaining !== '/') {
        const parts = remaining.split('/').filter(Boolean);
        if (parts.length >= 1) moduleName = parts[0];
        if (parts.length >= 2) resourceName = parts.slice(1, -1).join(':');
        if (parts.length >= 3) actionName = parts[parts.length - 1];
      }
      break;
    }
  }

  // 解析权限 key
  if (moduleName && resourceName && actionName) {
    permissionKey = `${moduleName}:${resourceName}:${actionName}` as PermissionKey;
  } else if (moduleName && resourceName) {
    permissionKey = `${moduleName}:${resourceName}:*` as PermissionKey;
  }

  // 解析 tags
  const routeTags = tags.map(t => t.toUpperCase()) as RouteMeta['tags'];
  const ignoreAuth = routeTags.some(t => t === 'IGNORE_AUTH');
  const ignoreTenant = routeTags.some(t => t === 'IGNORE_TENANT');
  const internalOnly = routeTags.some(t => t === 'INTERNAL_ONLY');
  const auditSkip = routeTags.some(t => t === 'AUDIT_SKIP');

  return {
    module: moduleName,
    resource: resourceName,
    action: actionName,
    permissionKey,
    tags: routeTags,
    ignoreAuth,
    ignoreTenant,
    internalOnly,
    auditSkip,
    method,
    path,
  };
}

// ============================================================================
// Context 构建器
// ============================================================================

/**
 * 构建 TrussContext（简化版）
 */
export async function buildContext(
  opts: CoreOptions,
  options: {
    cookieStore: CookieStore;
    headers: Headers;
    method: string;
    path: string;
  }
): Promise<{
  session: TrussSession | null;
  tenant: TrussTenant | null;
  routeMeta: RouteMeta;
}> {
  const { headers, method, path } = options;

  // 1. 解析 Session
  const session = await resolveSession(opts, headers, options.cookieStore);

  // 2. 解析 Tenant - convert Headers to Record<string, string>
  const headersRecord: Record<string, string> = {};
  for (const [key, value] of headers.entries()) {
    headersRecord[key] = value;
  }
  const tenant = await resolveTenant(opts, headersRecord, session);

  // 3. 解析 RouteMeta
  const routeMeta = resolveRouteMeta(path, method);

  return { session, tenant, routeMeta };
}

// ============================================================================
// 工具函数
// ============================================================================

export function getDefaultScopeConfig(key: keyof typeof DEFAULT_SCOPES): string {
  return DEFAULT_SCOPES[key];
}

export function getDefaultMaxPageSize(): number {
  return DEFAULT_MAX_PAGE_SIZE;
}

export function getDefaultRbacCacheTtl(): number {
  return DEFAULT_RBAC_CACHE_TTL;
}
