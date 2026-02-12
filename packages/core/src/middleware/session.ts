import { createServerClient } from '@supabase/ssr';
import type { SupabaseClient } from '@supabase/supabase-js';
import type { MiddlewareHandler } from 'hono';
import type { ResolvedCoreOptions } from '../config/types.js';
import {
  ANONYMOUS_SESSION,
  createCookieStore,
  getClientIp,
  getUserAgent,
} from '../context/build.js';
import type {
  CookieStore,
  CoreContextVariables,
  Session,
  SupabaseClients,
} from '../context/types.js';
import { coreFail } from '../errors/helpers.js';
import { checkServiceRoleAllowed } from '../security/serviceRoleGuard.js';

/**
 * Session 中间件
 *
 * 功能：
 * - 创建 Supabase 客户端（用户身份）
 * - 解析用户 Session（支持 Bearer token 和 Cookie）
 * - 注入 SupabaseClients（asUser / asService）
 *
 * ⚠️ 关键实现点：
 * - 使用 @supabase/ssr 的 createServerClient
 * - CookieStore 必须正确实现 setAll 追加多条 Set-Cookie
 */
export function sessionMiddleware(options: ResolvedCoreOptions): MiddlewareHandler<{
  Variables: Pick<,
): MiddlewareHandler<{
  Variables: Pick<
    CoreContextVariables,
    | 'session'
    | 'sb'
    | 'clientIp'
    | 'userAgent'
    | 'coreOptions'
    | 'isInternalCall'
  >;
}> {
  // 预创建 Service Role 客户端（如果配置了）
  let serviceClient: SupabaseClient | null = null;
  if (options.supabaseServiceRoleKey) {
    serviceClient = createServerClient(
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

  return async (c, next) => {
    // 基础信息注入
    c.set('clientIp', getClientIp(c));
    c.set('userAgent', getUserAgent(c));
    c.set('coreOptions', options);
    c.set('isInternalCall', false); // 默认值，由 internalGuard 更新

    // 创建 CookieStore
    const cookieStore = createCookieStore(c);

    // 处理 Bearer token
    let accessToken: string | undefined;
    if (options.session.bearerEnabled) {
      const authHeader = c.req.header('authorization');
      if (authHeader?.startsWith('Bearer ')) {
        accessToken = authHeader.slice(7);
      }
    }

    // 创建用户身份客户端
    const userClient = createServerClient(
      options.supabaseUrl,
      options.supabaseAnonKey,
      {
        cookies: {
          getAll: () => cookieStore.getAll(),
          setAll: cookies => cookieStore.setAll(cookies),
        },
        ...(accessToken && {
          global: {
            headers: {
              Authorization: `Bearer ${accessToken}`,
            },
          },
        }),
      },
    );

    // 获取 Session
    let session: Session = ANONYMOUS_SESSION;

    try {
      const {
        data: { user },
        error,
      } = await userClient.auth.getUser();

      if (!error && user) {
        session = {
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
    } catch (error) {
      console.warn('[session] Failed to get user:', error);
    }

    c.set('session', session);

    // 创建 SupabaseClients
    const sb: SupabaseClients = {
      asUser: userClient,
      asService: () => {
        // 获取当前路由信息（由 routeMeta 中间件设置）
        const routeMeta = (c as any).get('routeMeta') ?? null;
        const isInternalCall = c.get('isInternalCall') ?? false;

        const check = checkServiceRoleAllowed(
          options,
          routeMeta,
          isInternalCall,
          'request',
        );

        if (!check.allowed) {
          // 记录安全审计
          console.warn('[SECURITY_AUDIT] Service role access denied:', {
            path: c.req.path,
            reason: check.reason,
            userId: session.authenticated ? session.userId : null,
            traceId: (c as any).get('traceId'),
          });

          coreFail(check.reason, { code: 'SERVICE_ROLE_DENIED' });
        }

        if (!serviceClient) {
          coreFail(
            'Service role key not configured. Set supabaseServiceRoleKey in CoreOptions.',
            { code: 'SERVICE_ROLE_NOT_CONFIGURED' },
          );
        }

        return serviceClient;
      },
    };

    c.set('sb', sb);

    await next();
  };
}
