/**
 * @truss/core 认证守卫中间件
 *
 * 基于 RouteTags 和路由前缀决定是否需要认证
 */

import type { Context, Next } from 'hono';
import type { CoreOptions, RouteMeta } from '../config/types';
import { fail } from './error';
import { getRouteMeta } from './routeMeta';
import { getSession, requireAuth } from './session';
import { getTenant, requireTenant } from './tenant';

// ============================================================================
// 认证守卫工厂
// ============================================================================

/**
 * 创建认证守卫中间件
 */
export function createAuthGuardMiddleware(opts: CoreOptions) {
  const scopes = opts.scopes || {};

  return async function authGuardMiddleware(c: Context, next: Next): Promise<void> {
    const routeMeta = getRouteMeta(c);
    const method = c.req.method;

    // OPTIONS 请求跳过认证（CORS 预检）
    if (method === 'OPTIONS') {
      await next();
      return;
    }

    // 1. 检查 IGNORE_AUTH tag
    if (routeMeta.ignoreAuth) {
      await next();
      return;
    }

    // 2. 根据路由前缀判断是否需要认证
    const path = c.req.path.toLowerCase();

    if (scopes.admin && path.startsWith(scopes.admin)) {
      // /admin 路径默认需要认证
      if (scopes.adminRequireAuth !== false) {
        requireAuth(c);
      }
    } else if (scopes.app && path.startsWith(scopes.app)) {
      // /app 路径默认需要认证
      if (scopes.appRequireAuth !== false) {
        requireAuth(c);
      }
    } else if (scopes.open && path.startsWith(scopes.open)) {
      // /open 路径默认不需要认证
      // 不做任何操作
    } else if (scopes.webhooks && path.startsWith(scopes.webhooks)) {
      // /webhooks 路径默认不需要认证（应由具体路由处理签名验证）
      // 不做任何操作
    } else {
      // 未知路径，默认需要认证
      requireAuth(c);
    }

    await next();
  };
}

// ============================================================================
// 便捷守卫
// ============================================================================

/**
 * 可选认证中间件（允许未登录，但提供 session 信息）
 */
export function createOptionalAuthMiddleware(opts: CoreOptions) {
  return async function optionalAuthMiddleware(c: Context, next: Next): Promise<void> {
    // 不强制要求认证，但会解析 session
    const session = getSession(c);
    if (session) {
      c.set('truss_session', session);
    }
    await next();
  };
}

/**
 * 强制认证守卫（无条件检查）
 */
export function requireAuthMiddleware() {
  return async function requireAuth(c: Context, next: Next): Promise<void> {
    requireAuth(c);
    await next();
  };
}

/**
 * 强制认证 + 租户守卫
 */
export function requireAuthAndTenantMiddleware() {
  return async function requireAuthAndTenant(c: Context, next: Next): Promise<void> {
    requireAuth(c);
    requireTenant(c);
    await next();
  };
}

// ============================================================================
// 组合守卫
// ============================================================================

/**
 * 创建完整的认证 + 租户守卫
 */
export function createFullAuthGuardMiddleware(opts: CoreOptions) {
  return async function fullAuthGuard(c: Context, next: Next): Promise<void> {
    const routeMeta = getRouteMeta(c);

    // 1. 认证检查
    if (!routeMeta.ignoreAuth) {
      requireAuth(c);
    }

    // 2. 租户检查
    if (!routeMeta.ignoreTenant) {
      const path = c.req.path.toLowerCase();
      const scopes = opts.scopes || {};

      const requireTenant =
        scopes.admin && path.startsWith(scopes.admin)
          ? opts.tenant?.adminRequireTenant !== false
          : scopes.app && path.startsWith(scopes.app)
            ? opts.tenant?.appRequireTenant !== false
            : false;

      if (requireTenant) {
        requireTenant(c);
      }
    }

    await next();
  };
}
