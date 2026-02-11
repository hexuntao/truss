/**
 * @truss/core Session 中间件
 *
 * 使用 @supabase/ssr 的 createServerClient 模式
 * 支持 Authorization header 和 Cookie 两种认证方式
 *
 * 更新适配最新 @supabase/ssr API (v0.5+)
 */

import { createServerClient } from '@supabase/ssr';
import type { Context, Next } from 'hono';
import type { TrussSession } from '../config/types';

// ============================================================================
// CookieStore 实现（适配 @supabase/ssr）
// ============================================================================

/**
 * 从 Hono Context 创建 @supabase/ssr 兼容的 CookieStore
 */
export function createSupabaseCookieStore(c: Context): {
  getAll(): Array<{ name: string; value: string }>;
  setAll(cookies: Array<{ name: string; value: string; options?: Record<string, unknown> }>): void;
} {
  const setCookieCalls: Array<{
    name: string;
    value: string;
    options?: Record<string, unknown>;
  }> = [];

  return {
    getAll(): Array<{ name: string; value: string }> {
      const cookies = c.req.cookie();
      return Object.entries(cookies).map(([name, value]) => ({ name, value }));
    },
    setAll(
      cookies: Array<{ name: string; value: string; options?: Record<string, unknown> }>
    ): void {
      // 追加模式：不能覆盖已有的 Set-Cookie
      setCookieCalls.push(...cookies);
      for (const cookie of cookies) {
        c.setCookie({
          name: cookie.name,
          value: cookie.value,
          httpOnly: (cookie.options?.httpOnly as boolean) ?? true,
          secure: (cookie.options?.secure as boolean) ?? process.env.NODE_ENV === 'production',
          sameSite: (cookie.options?.sameSite as 'lax' | 'strict' | 'none') ?? 'lax',
          path: (cookie.options?.path as string) ?? '/',
          maxAge: cookie.options?.maxAge as number,
        });
      }
    },
  };
}

// ============================================================================
// Session 中间件工厂
// ============================================================================

/**
 * Session 中间件配置
 */
export interface SessionMiddlewareOptions {
  /** Supabase URL */
  supabaseUrl: string;
  /** Supabase Anon Key */
  supabaseAnonKey: string;
  /** Cookie 名称 */
  cookieName?: string;
  /** 是否启用 Authorization header */
  headerEnabled?: boolean;
  /** 是否启用 Cookie */
  cookieEnabled?: boolean;
}

/**
 * 创建 Session 中间件
 *
 * 使用示例：
 * ```typescript
 * app.use('/*', createSessionMiddleware({
 *   supabaseUrl: process.env.SUPABASE_URL!,
 *   supabaseAnonKey: process.env.SUPABASE_ANON_KEY!,
 * }))
 * ```
 */
export function createSessionMiddleware(opts: SessionMiddlewareOptions) {
  return async function sessionMiddleware(c: Context, next: Next): Promise<void> {
    // 创建 @supabase/ssr 兼容的 cookie 接口
    const cookieStore = createSupabaseCookieStore(c);

    // 创建 Supabase server client
    const supabase = createServerClient(opts.supabaseUrl, opts.supabaseAnonKey, {
      cookies: cookieStore,
      global: {
        headers:
          opts.headerEnabled !== false
            ? { Authorization: c.req.header('authorization') || '' }
            : {},
      },
    });

    // 解析 session
    const {
      data: { session },
      error,
    } = await supabase.auth.getSession();

    if (error) {
      console.error('[session] Get session error:', error.message);
    }

    // 构建 TrussSession
    const trussSession: TrussSession | null = session
      ? {
          userId: session.user?.id || '',
          jwt: session.access_token || '',
          session: session,
          user: session.user,
          isAuthenticated: !!session.user,
        }
      : null;

    // 注入上下文
    c.set('truss_session', trussSession);
    c.set('truss_cookie_store', cookieStore);
    c.set('truss_supabase', supabase);

    await next();
  };
}

// ============================================================================
// Supabase 客户端创建（独立函数）
// ============================================================================

/**
 * 创建 Supabase server client（供其他模块使用）
 */
export function createSupabaseServerClient(
  supabaseUrl: string,
  supabaseKey: string,
  cookieStore: {
    getAll(): Array<{ name: string; value: string }>;
    setAll(
      cookies: Array<{ name: string; value: string; options?: Record<string, unknown> }>
    ): void;
  },
  options?: {
    /** Authorization header 值 */
    authorization?: string;
  }
) {
  return createServerClient(supabaseUrl, supabaseKey, {
    cookies: cookieStore,
    global: {
      headers: options?.authorization ? { Authorization: options.authorization } : {},
    },
  });
}

// ============================================================================
// Session 工具函数
// ============================================================================

/**
 * 获取当前请求的 Session
 */
export function getSession(c: Context): TrussSession | null {
  return c.get('truss_session') ?? null;
}

/**
 * 检查是否已认证
 */
export function isAuthenticated(c: Context): boolean {
  const session = getSession(c);
  return session?.isAuthenticated ?? false;
}

/**
 * 检查是否未认证（抛出异常）
 */
export function requireAuth(c: Context): asserts session is NonNullable<TrussSession> {
  const session = getSession(c);
  if (!session?.isAuthenticated) {
    throw new Error('Unauthorized: Authentication required');
  }
}

/**
 * 获取当前用户 ID
 */
export function getUserId(c: Context): string | null {
  return getSession(c)?.userId ?? null;
}

/**
 * 获取当前 JWT
 */
export function getJwt(c: Context): string | null {
  return getSession(c)?.jwt ?? null;
}

/**
 * 获取当前请求的 CookieStore
 */
export function getCookieStore(c: Context): ReturnType<typeof createSupabaseCookieStore> | null {
  return c.get('truss_cookie_store') ?? null;
}

/**
 * 获取当前请求的 Supabase 客户端（asUser）
 */
export function getSupabaseClient(c: Context) {
  const sb = c.get('truss_supabase');
  if (!sb) {
    throw new Error('Supabase client not initialized. Did you install sessionMiddleware?');
  }
  return sb;
}

/**
 * 设置 Session Cookie（便捷方法）
 */
export function setSessionCookie(
  c: Context,
  accessToken: string,
  refreshToken?: string,
  options?: {
    name?: string;
    httpOnly?: boolean;
    secure?: boolean;
    sameSite?: 'lax' | 'strict' | 'none';
    path?: string;
    maxAgeAccess?: number;
    maxAgeRefresh?: number;
  }
): void {
  const cookieStore = getCookieStore(c);
  if (!cookieStore) return;

  const opts = options || {};
  const cookieName = opts.name || 'sb-access-token';

  const cookies: Array<{ name: string; value: string; options?: Record<string, unknown> }> = [
    {
      name: cookieName,
      value: accessToken,
      options: {
        httpOnly: opts.httpOnly ?? true,
        secure: opts.secure ?? process.env.NODE_ENV === 'production',
        sameSite: opts.sameSite ?? 'lax',
        path: opts.path ?? '/',
        maxAge: opts.maxAgeAccess ?? 60 * 60 * 24 * 7, // 7 days
      },
    },
  ];

  if (refreshToken) {
    cookies.push({
      name: `${cookieName}-refresh`,
      value: refreshToken,
      options: {
        httpOnly: opts.httpOnly ?? true,
        secure: opts.secure ?? process.env.NODE_ENV === 'production',
        sameSite: opts.sameSite ?? 'lax',
        path: opts.path ?? '/',
        maxAge: opts.maxAgeRefresh ?? 60 * 60 * 24 * 30, // 30 days
      },
    });
  }

  cookieStore.setAll(cookies);
}

/**
 * 清除 Session Cookie（便捷方法）
 */
export function clearSessionCookie(
  c: Context,
  options?: {
    name?: string;
  }
): void {
  const cookieStore = getCookieStore(c);
  if (!cookieStore) return;

  const cookieName = options?.name || 'sb-access-token';

  cookieStore.setAll([
    { name: cookieName, value: '', options: { maxAge: 0 } },
    { name: `${cookieName}-refresh`, value: '', options: { maxAge: 0 } },
  ]);
}

/**
 * 刷新 Session（获取新 token）
 */
export async function refreshSession(c: Context): Promise<TrussSession | null> {
  const sb = getSupabaseClient(c);
  const {
    data: { session },
    error,
  } = await sb.auth.refreshSession();

  if (error || !session) {
    console.error('[session] Refresh error:', error?.message);
    return null;
  }

  // 更新 cookie
  setSessionCookie(c, session.access_token, session.refresh_token ?? undefined);

  // 返回新的 session
  return {
    userId: session.user?.id || '',
    jwt: session.access_token || '',
    session: session,
    user: session.user,
    isAuthenticated: !!session.user,
  };
}

/**
 * 登出
 */
export async function logout(c: Context): Promise<void> {
  const sb = getSupabaseClient(c);

  await sb.auth.signOut();

  clearSessionCookie(c);
}
