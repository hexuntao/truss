import { type CookieOptions, createServerClient } from '@supabase/ssr';
import type { SupabaseClient } from '@supabase/supabase-js';
import type { Context } from 'hono';
import type { ResolvedCoreOptions } from '../config/types.js';
import { coreFail } from '../errors/helpers.js';
import type {
  AnonymousSession,
  CookieStore,
  CoreContextVariables,
  Session,
  SupabaseClients,
} from './types.js';

/**
 * 创建 CookieStore 适配器
 *
 * ⚠️ 关键实现：
 * - setAll 必须追加多条 Set-Cookie，不能覆盖
 * - 这保证了 token 刷新时多个 cookie 都能正确写回
 */
export function createCookieStore(c: Context): CookieStore {
  // 存储待设置的 cookies（用于追加）
  const pendingCookies: Array<{
    name: string;
    value: string;
    options?: CookieOptions;
  }> = [];

  return {
    getAll(): Array<{ name: string; value: string }> {
      const cookieHeader = c.req.header('cookie') ?? '';
      if (!cookieHeader) return [];

      return cookieHeader.split(';').map(pair => {
        const [name, ...valueParts] = pair.trim().split('=');
        return {
          name: name.trim(),
          value: valueParts.join('=').trim(),
        };
      });
    },

    setAll(
      cookies: Array<{
        name: string;
        value: string;
        options?: CookieOptions;
      }>,
    ): void {
      // 追加到 pending 列表
      pendingCookies.push(...cookies);

      // 为每个 cookie 追加 Set-Cookie header
      for (const cookie of cookies) {
        const cookieString = serializeCookie(
          cookie.name,
          cookie.value,
          cookie.options,
        );
        // 使用 append 而不是 set，确保多条 Set-Cookie 都能写入
        c.header('Set-Cookie', cookieString, { append: true });
      }
    },
  };
}

/**
 * 序列化 cookie 为字符串
 */
function serializeCookie(
  name: string,
  value: string,
  options?: CookieOptions,
): string {
  let cookie = `${encodeURIComponent(name)}=${encodeURIComponent(value)}`;

  if (options?.path) {
    cookie += `; Path=${options.path}`;
  }
  if (options?.domain) {
    cookie += `; Domain=${options.domain}`;
  }
  if (options?.maxAge !== undefined) {
    cookie += `; Max-Age=${options.maxAge}`;
  }
  if (options?.expires) {
    cookie += `; Expires=${options.expires.toUTCString()}`;
  }
  if (options?.httpOnly) {
    cookie += '; HttpOnly';
  }
  if (options?.secure) {
    cookie += '; Secure';
  }
  if (options?.sameSite) {
    cookie += `; SameSite=${options.sameSite}`;
  }

  return cookie;
}

/**
 * 创建 Supabase 客户端（用户身份，遵循 RLS）
 */
export function createUserClient(
  options: ResolvedCoreOptions,
  cookieStore: CookieStore,
): SupabaseClient {
  return createServerClient(options.supabaseUrl, options.supabaseAnonKey, {
    cookies: {
      getAll: () => cookieStore.getAll(),
      setAll: cookies => cookieStore.setAll(cookies),
    },
  });
}

/**
 * 创建 Supabase 客户端（Service Role，绕过 RLS）
 */
export function createServiceClient(
  options: ResolvedCoreOptions,
): SupabaseClient | null {
  if (!options.supabaseServiceRoleKey) {
    return null;
  }

  return createServerClient(
    options.supabaseUrl,
    options.supabaseServiceRoleKey,
    {
      cookies: {
        getAll: () => [],
        setAll: () => {},
      },
      auth: {
        autoRefreshToken: false,
        persistSession: false,
      },
    },
  );
}

/**
 * 创建 SupabaseClients 包装器
 *
 * @param options - 解析后的配置
 * @param userClient - 用户身份客户端
 * @param serviceClient - Service Role 客户端（可能为 null）
 * @param isServiceAllowed - 是否允许使用 Service Role 的函数
 * @param auditServiceUse - Service Role 使用审计回调
 */
export function createSupabaseClients(
  options: ResolvedCoreOptions,
  userClient: SupabaseClient,
  serviceClient: SupabaseClient | null,
  isServiceAllowed: () => boolean,
  auditServiceUse: (allowed: boolean, path: string) => void,
): SupabaseClients {
  return {
    asUser: userClient,
    asService: () => {
      const path = ''; // 实际使用时应从上下文获取
      const allowed = isServiceAllowed();

      auditServiceUse(allowed, path);

      if (!allowed) {
        coreFail(
          'Service role access denied: not an authorized internal path. ' +
            'Service role can only be used in: ' +
            '1) Schema verification during startup, ' +
            '2) INTERNAL_ONLY paths with valid HMAC signature, ' +
            '3) Explicitly whitelisted platform operations.',
          { code: 'SERVICE_ROLE_DENIED' },
        );
      }

      if (!serviceClient) {
        coreFail(
          'Service role key not configured. ' +
            'Set supabaseServiceRoleKey in CoreOptions.',
          { code: 'SERVICE_ROLE_NOT_CONFIGURED' },
        );
      }

      return serviceClient;
    },
  };
}

/**
 * 匿名 Session 常量
 */
export const ANONYMOUS_SESSION: AnonymousSession = {
  userId: null,
  email: null,
  jwt: null,
  authenticated: false,
};

/**
 * 从 Supabase 客户端获取 Session
 */
export async function getSession(client: SupabaseClient): Promise<Session> {
  const {
    data: { user },
    error,
  } = await client.auth.getUser();

  if (error || !user) {
    return ANONYMOUS_SESSION;
  }

  return {
    userId: user.id,
    email: user.email,
    jwt: {
      sub: user.id,
      email: user.email,
      role: user.role,
      app_metadata: user.app_metadata,
      user_metadata: user.user_metadata,
    },
    authenticated: true,
  };
}

/**
 * 获取客户端 IP
 */
export function getClientIp(c: Context): string {
  return (
    c.req.header('x-forwarded-for')?.split(',')[0]?.trim() ||
    c.req.header('x-real-ip') ||
    c.req.header('cf-connecting-ip') ||
    'unknown'
  );
}

/**
 * 获取 User Agent
 */
export function getUserAgent(c: Context): string {
  return c.req.header('user-agent') || 'unknown';
}
