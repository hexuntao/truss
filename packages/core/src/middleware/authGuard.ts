import type { MiddlewareHandler } from 'hono';
import type { CoreContextVariables } from '../context/types.js';
import { fail } from '../errors/helpers.js';
import { getScopePolicy } from '../routing/scopes.js';
import { RouteTag } from '../routing/tags.js';

/**
 * 认证守卫中间件
 *
 * 根据路由作用域和标签决定是否要求登录
 */
export function authGuardMiddleware(): MiddlewareHandler<{
  Variables: Pick<CoreContextVariables, 'session' | 'routeMeta'>;
}> {
  return async (c, next) => {
    const session = c.get('session');
    const routeMeta = c.get('routeMeta');

    // 检查是否忽略认证
    if (routeMeta?.tags.has(RouteTag.IGNORE_AUTH)) {
      await next();
      return;
    }

    // 获取作用域策略
    const policy = getScopePolicy(routeMeta?.scope ?? 'unknown');

    // 检查是否需要认证
    if (policy.requireAuth && !session.authenticated) {
      fail('Authentication required', { code: 'AUTH_REQUIRED' });
    }

    await next();
  };
}
