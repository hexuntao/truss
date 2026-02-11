/**
 * @truss/core 权限守卫中间件
 *
 * 基于 RBAC 的权限验证
 */

import type { Context, Next } from 'hono';
import type { CoreOptions, PermissionKey } from '../config/types';
import { fail } from './error';
import { getRouteMeta } from './routeMeta';
import { getSession, getSupabaseClient } from './session';
import { getTenantId } from './tenant';

// ============================================================================
// 权限守卫工厂
// ============================================================================

/**
 * 创建权限守卫中间件
 */
export function createPermissionGuardMiddleware(opts: CoreOptions) {
  const permissionConfig = opts.permission || {};
  const authorizeFn = permissionConfig.authorizeFn || 'authorize';

  return async function permissionGuardMiddleware(c: Context, next: Next): Promise<void> {
    const routeMeta = getRouteMeta(c);

    // 1. 检查是否需要权限验证
    // /admin 路径默认需要权限验证
    const path = c.req.path.toLowerCase();
    const scopes = opts.scopes || {};
    const isAdminPath = scopes.admin && path.startsWith(scopes.admin);

    if (!isAdminPath) {
      await next();
      return;
    }

    // 获取权限 key
    const permissionKey = routeMeta.permissionKey;

    if (!permissionKey) {
      // 无法派生出权限 key，跳过验证
      await next();
      return;
    }

    // 2. 获取当前用户和租户
    const session = getSession(c);
    const tenantId = getTenantId(c);

    if (!session?.isAuthenticated) {
      throw fail(c, 'Unauthorized', 1001);
    }

    if (!tenantId) {
      throw fail(c, 'Tenant required', 1001);
    }

    // 3. 调用 authorize 函数验证权限
    const hasPermission = await authorize(c, tenantId, permissionKey, authorizeFn);

    if (!hasPermission) {
      throw fail(c, `Permission denied: ${permissionKey}`, 1001);
    }

    await next();
  };
}

// ============================================================================
// 权限验证函数
// ============================================================================

/**
 * 调用 authorize RPC 验证权限
 */
async function authorize(
  c: Context,
  tenantId: string,
  permissionKey: string,
  fnName: string
): Promise<boolean> {
  const client = getSupabaseClient(c);

  try {
    const { data, error } = await client.rpc(fnName as any, {
      req_tenant_id: tenantId,
      req_perm_key: permissionKey,
    });

    if (error) {
      console.error('[permission] Authorize RPC error:', error);
      return false;
    }

    return !!data;
  } catch (e) {
    console.error('[permission] Authorize error:', e);
    return false;
  }
}

/**
 * 验证用户是否拥有特定权限
 */
export async function checkPermission(c: Context, permissionKey: string): Promise<boolean> {
  const tenantId = getTenantId(c);
  if (!tenantId) return false;

  const opts = c.get('truss_opts') as CoreOptions | undefined;
  const authorizeFn = opts?.permission?.authorizeFn || 'authorize';

  return authorize(c, tenantId, permissionKey, authorizeFn);
}

/**
 * 强制验证权限（不通过则抛出异常）
 */
export async function requirePermission(c: Context, permissionKey: string): Promise<void> {
  const hasPermission = await checkPermission(c, permissionKey);
  if (!hasPermission) {
    throw fail(c, `Permission denied: ${permissionKey}`, 1001);
  }
}

/**
 * 派生权限 key
 *
 * /admin/users/update/delete -> users:update:delete
 * /admin/orders -> orders:*
 */
export function derivePermissionKey(
  module: string,
  resource: string,
  action?: string
): PermissionKey {
  if (action) {
    return `${module}:${resource}:${action}`;
  }
  return `${module}:${resource}:*`;
}

// ============================================================================
// 权限缓存（基于 RBAC 版本）
// ============================================================================

/**
 * 获取当前租户的 RBAC 版本
 */
export async function getRbacVersion(c: Context, tenantId: string): Promise<string | null> {
  const client = getSupabaseClient(c);

  const { data, error } = await client
    .from('rbac_state')
    .select('rbac_version')
    .eq('tenant_id', tenantId)
    .maybeSingle();

  if (error) {
    console.error('[permission] Get RBAC version error:', error);
    return null;
  }

  return data?.rbac_version ?? null;
}

/**
 * 缓存键生成
 */
function getPermissionCacheKey(
  tenantId: string,
  userId: string,
  permissionKey: string,
  rbacVersion: string
): string {
  return `perm:${tenantId}:${userId}:${permissionKey}:${rbacVersion}`;
}

/**
 * 简单权限缓存（内存）
 */
const permissionCache: Map<string, { value: boolean; expiresAt: number }> = new Map();

/**
 * 带缓存的权限检查
 */
export async function checkPermissionWithCache(
  c: Context,
  permissionKey: string,
  options?: {
    /** 缓存 TTL（秒），默认 30 */
    ttl?: number;
    /** 跳过缓存 */
    skipCache?: boolean;
  }
): Promise<boolean> {
  const session = getSession(c);
  const tenantId = getTenantId(c);

  if (!session?.isAuthenticated || !tenantId) {
    return false;
  }

  const opts = c.get('truss_opts') as CoreOptions | undefined;
  const cacheTtl = options?.ttl ?? opts?.permission?.rbacCacheTtl ?? 30;

  // 获取 RBAC 版本
  const rbacVersion = await getRbacVersion(c, tenantId);
  if (!rbacVersion) {
    // 无版本信息，不使用缓存
    return checkPermission(c, permissionKey);
  }

  const cacheKey = getPermissionCacheKey(tenantId, session.userId, permissionKey, rbacVersion);

  // 检查缓存
  if (!options?.skipCache) {
    const cached = permissionCache.get(cacheKey);
    if (cached && cached.expiresAt > Date.now()) {
      return cached.value;
    }
  }

  // 执行检查
  const result = await checkPermission(c, permissionKey);

  // 更新缓存
  permissionCache.set(cacheKey, {
    value: result,
    expiresAt: Date.now() + cacheTtl * 1000,
  });

  // 清理过期缓存（简单策略：超过 1000 条时清理一半）
  if (permissionCache.size > 1000) {
    const now = Date.now();
    for (const [key, entry] of permissionCache) {
      if (entry.expiresAt < now) {
        permissionCache.delete(key);
      }
    }
  }

  return result;
}

/**
 * 使指定租户的权限缓存失效
 */
export function invalidateTenantPermissionCache(tenantId: string): void {
  const now = Date.now();
  for (const [key] of permissionCache) {
    if (key.startsWith(`perm:${tenantId}:`)) {
      permissionCache.delete(key);
    }
  }
}

// ============================================================================
// 基于角色的检查
// ============================================================================

/**
 * 检查用户是否拥有某个角色
 */
export async function hasRole(c: Context, roleKey: string): Promise<boolean> {
  const session = getSession(c);
  const tenantId = getTenantId(c);

  if (!session?.isAuthenticated || !tenantId) {
    return false;
  }

  const client = getSupabaseClient(c);

  const { data, error } = await client
    .from('user_roles')
    .select('roles(key)')
    .eq('tenant_id', tenantId)
    .eq('user_id', session.userId)
    .eq('roles.key', roleKey)
    .maybeSingle();

  if (error) {
    console.error('[permission] Has role error:', error);
    return false;
  }

  return !!data;
}

/**
 * 检查用户是否为平台管理员
 */
export async function isPlatformAdmin(c: Context): Promise<boolean> {
  const session = getSession(c);
  if (!session?.isAuthenticated) {
    return false;
  }

  const client = getSupabaseClient(c);

  // 基于 app_metadata 判断（可信来源）
  const { data, error } = await client.auth.getUser();

  if (error || !data.user) {
    return false;
  }

  const appMetadata = data.user.app_metadata as Record<string, unknown> | undefined;
  return appMetadata?.is_platform_admin === true;
}
