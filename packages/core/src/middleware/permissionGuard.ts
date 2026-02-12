import type { MiddlewareHandler } from 'hono';
import type { ResolvedCoreOptions } from '../config/types.js';
import type { CoreContextVariables } from '../context/types.js';
import { fail } from '../errors/helpers.js';
import { getScopePolicy } from '../routing/scopes.js';
import { RouteTag } from '../routing/tags.js';

/**
 * 权限缓存条目
 */
interface PermissionCacheEntry {
  allowed: boolean;
  rbacVersion: number;
  timestamp: number;
}

/**
 * 权限缓存
 */
const permissionCache = new Map<string, PermissionCacheEntry>();

/**
 * 权限守卫中间件
 *
 * 验证用户是否拥有访问当前路由的权限：
 * - 权限点格式：module:resource:action
 * - 权限判断必须调用数据库（通过 public.authorize 函数）
 *
 * ⚠️ 缓存策略：
 * - 使用 rbac_version 确保权限撤销能及时生效
 * - 最大撤权延迟默认 <= 30 秒
 */
export function permissionGuardMiddleware(options: ResolvedCoreOptions): MiddlewareHandler<{
  Variables: Pick<,
): MiddlewareHandler<{
  Variables: Pick<
    CoreContextVariables,
    'session' | 'tenant' | 'routeMeta' | 'sb' | 'traceId' | 'isInternalCall'
  >;
}> {
  return async (c, next) => {
    const routeMeta = c.get('routeMeta');
    const session = c.get('session');
    const tenant = c.get('tenant');
    const isInternalCall = c.get('isInternalCall');

    // INTERNAL_ONLY 已通过验证，跳过权限检查
    if (routeMeta?.tags.has(RouteTag.INTERNAL_ONLY) && isInternalCall) {
      await next();
      return;
    }

    // 检查是否忽略认证（同时跳过权限检查）
    if (routeMeta?.tags.has(RouteTag.IGNORE_AUTH)) {
      await next();
      return;
    }

    // 获取作用域策略
    const policy = getScopePolicy(routeMeta?.scope ?? 'unknown');

    // 检查是否需要权限验证
    const requirePermission =
      policy.requirePermission ||
      routeMeta?.tags.has(RouteTag.REQUIRE_PERMISSION);

    if (!requirePermission) {
      await next();
      return;
    }

    // 必须已登录
    if (!session.authenticated) {
      fail('Authentication required for permission check', {
        code: 'AUTH_REQUIRED',
      });
    }

    // 必须有租户上下文
    if (!tenant) {
      fail('Tenant context required for permission check', {
        code: 'TENANT_REQUIRED',
      });
    }

    // 必须有权限点
    const permissionKey = routeMeta?.permissionKey;
    if (!permissionKey) {
      // 没有权限点的路由默认允许访问（但应在开发时配置）
      console.warn(
        `[permissionGuard] No permission key for path: ${c.req.path}. ` +
          'Consider configuring explicit permission keys.',
      );
      await next();
      return;
    }

    // 检查权限
    const allowed = await checkPermission(
      c.get('sb'),
      tenant.tenantId,
      permissionKey,
      session.userId,
      options,
    );

    if (!allowed) {
      fail(`Permission denied: ${permissionKey}`, {
        code: 'PERMISSION_DENIED',
        permissionKey,
      });
    }

    await next();
  };
}

/**
 * 检查用户权限
 *
 * 优先调用数据库函数 public.authorize(tenant_id, perm_key)
 */
async function checkPermission(
  sb: CoreContextVariables['sb'],
  tenantId: string,
  permissionKey: string,
  userId: string,
  options: ResolvedCoreOptions,
): Promise<boolean> {
  const cacheKey = `${tenantId}:${userId}:${permissionKey}`;

  // 检查缓存
  if (options.permissionCache.enabled) {
    const cached = permissionCache.get(cacheKey);
    if (cached) {
      const now = Date.now();
      const maxAge = options.permissionCache.maxAge * 1000;

      if (now - cached.timestamp < maxAge) {
        // 验证 rbac_version
        const currentVersion = await getRbacVersion(sb, tenantId);
        if (currentVersion === cached.rbacVersion) {
          return cached.allowed;
        }
        // 版本不一致，缓存失效
        permissionCache.delete(cacheKey);
      }
    }
  }

  // 调用数据库函数
  const { data, error } = await sb.asUser.rpc('authorize', {
    req_tenant_id: tenantId,
    req_perm_key: permissionKey,
  });

  if (error) {
    console.error('[permissionGuard] authorize RPC error:', error);
    return false;
  }

  const allowed = data === true;

  // 更新缓存
  if (options.permissionCache.enabled) {
    const rbacVersion = await getRbacVersion(sb, tenantId);
    permissionCache.set(cacheKey, {
      allowed,
      rbacVersion,
      timestamp: Date.now(),
    });
  }

  return allowed;
}

/**
 * 获取租户的 RBAC 版本
 */
async function getRbacVersion(
  sb: CoreContextVariables['sb'],
  tenantId: string,
): Promise<number> {
  const { data, error } = await sb.asUser
    .from('rbac_state')
    .select('rbac_version')
    .eq('tenant_id', tenantId)
    .single();

  if (error || !data) {
    return 0;
  }

  return data.rbac_version;
}

/**
 * 清除权限缓存（用于测试或强制刷新）
 */
export function clearPermissionCache(): void {
  permissionCache.clear();
}
