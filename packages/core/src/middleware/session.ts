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
      const cookieHeader = c.req.header('Cookie') || '';
      const result: Array<{ name: string; value: string }> = [];
      if (cookieHeader) {
        const pairs = cookieHeader.split(';');
        for (const pair of pairs) {
          const [name, ...valueParts] = pair.split('=');
          const trimmedName = name?.trim();
          if (trimmedName) {
            result.push({ name: trimmedName, value: valueParts.join('=') || '' });
          }
        }
      }
      return result;
    },
    setAll(
      cookies: Array<{ name: string; value: string; options?: Record<string, unknown> }>
    ): void {
      // 追加模式：不能覆盖已有的 Set-Cookie
      setCookieCalls.push(...cookies);
      for (const cookie of cookies) {
        // 构建 Set-Cookie header 值
        let cookieValue = `${cookie.name}=${cookie.value}`;
        const opts = cookie.options;

        if (opts?.path) {
          cookieValue += `; Path=${opts.path}`;
        } else {
          cookieValue += '; Path=/';
        }

        if (opts?.maxAge) {
          cookieValue += `; Max-Age=${opts.maxAge}`;
        }

        if (opts?.expires) {
          cookieValue += `; Expires=${opts.expires}`;
        }

        const httpOnly = (opts?.httpOnly as boolean) ?? true;
        if (httpOnly) {
          cookieValue += '; HttpOnly';
        }

        const secure = (opts?.secure as boolean) ?? process.env.NODE_ENV === 'production';
        if (secure) {
          cookieValue += '; Secure';
        }

        const sameSite = (opts?.sameSite as 'lax' | 'strict' | 'none') ?? 'lax';
        cookieValue += `; SameSite=${sameSite}`;

        c.header('Set-Cookie', cookieValue);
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
 */
export function createSessionMiddleware(options: SessionMiddlewareOptions) {
  const { supabaseUrl, supabaseAnonKey, cookieName, headerEnabled, cookieEnabled } = options;

  return async function sessionMiddleware(c: Context, next: Next): Promise<void> {
    // 1. 解析 Authorization header（优先级更高）
    const authHeader = c.req.header('Authorization');
    const bearerToken = authHeader?.startsWith('Bearer ') ? authHeader.slice(7) : null;

    // 2. 创建 @supabase/ssr 客户端
    const cookieStore = createSupabaseCookieStore(c);
    const sb = createServerClient(supabaseUrl, supabaseAnonKey, {
      cookies: cookieStore,
      auth: {
        autoRefreshToken: false,
        persistSession: false,
        detectSessionInUrl: false,
      },
    });

    // 3. 设置 context
    c.set('truss_cookie_store', cookieStore);
    c.set('truss_supabase', sb);

    // 4. 解析 session
    if (bearerToken) {
      // 使用 Bearer token
      const { data: userData, error } = await sb.auth.getUser(bearerToken);
      if (!error && userData.user) {
        c.set('truss_session', {
          userId: userData.user.id,
          isAuthenticated: true,
          jwt: bearerToken,
        });
        await next();
        return;
      }
    }

    // 从 cookie 恢复 session
    const { data: sessionData, error } = await sb.auth.getSession();

    if (!error && sessionData.session) {
      c.set('truss_session', {
        userId: sessionData.session.user.id,
        jwt: sessionData.session.access_token,
        isAuthenticated: true,
      });
    } else {
      c.set('truss_session', null);
    }

    await next();
  };
}

/**
 * 获取当前请求的 Session
 */
export function getSession(c: Context): TrussSession | null {
  return c.get('truss_session') ?? null;
}

/**
 * 获取当前请求的 CookieStore
 */
export function getCookieStore(c: Context): ReturnType<typeof createSupabaseCookieStore> | null {
  return c.get('truss_cookie_store') ?? null;
}

/**
 * 获取当前请求的 Supabase 客户端
 */
export function getSupabaseClient(c: Context): any {
  return c.get('truss_supabase');
}

/**
 * 获取当前 JWT
 */
export function getJwt(c: Context): string | null {
  const session = getSession(c);
  return session?.jwt ?? null;
}

/**
 * 获取当前用户 ID
 */
export function getUserId(c: Context): string | null {
  return getSession(c)?.userId ?? null;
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
export function requireAuth(c: Context): asserts c is Context & { session: TrussSession } {
  const session = getSession(c);
  if (!session?.isAuthenticated) {
    throw new Error('Unauthorized: Authentication required');
  }
}

/**
 * 清除 Session Cookie
 */
export function clearSessionCookie(c: Context): void {
  c.header('Set-Cookie', 'sb-access-token=; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=0');
  c.header('Set-Cookie', 'sb-refresh-token=; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=0');
}

/**
 * 设置 Session Cookie（辅助函数）
 */
export function setSessionCookie(c: Context, accessToken: string, refreshToken?: string): void {
  c.header('Set-Cookie', `sb-access-token=${accessToken}; Path=/; HttpOnly; Secure; SameSite=Lax`);
  if (refreshToken) {
    c.header(
      'Set-Cookie',
      `sb-refresh-token=${refreshToken}; Path=/; HttpOnly; Secure; SameSite=Lax`
    );
  }
}

/**
 * CookieStore 类型定义
 */
export type CookieStore = ReturnType<typeof createSupabaseCookieStore>;
