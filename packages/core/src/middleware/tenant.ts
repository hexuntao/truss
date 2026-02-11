/**
 * @truss/core Tenant 中间件
 *
 * 租户上下文解析与管理
 */

import type { Context, Next } from 'hono';
import type { CoreOptions, TrussTenant } from '../config/types';
import { resolveTenant } from '../context/build';
import { fail } from './error';
import { getCookieStore, getSession } from './session';

// ============================================================================
// Tenant 中间件工厂
// ============================================================================

/**
 * 创建 Tenant 中间件
 */
export function createTenantMiddleware(opts: CoreOptions) {
  return async function tenantMiddleware(c: Context, next: Next): Promise<void> {
    const session = getSession(c);
    const cookieStore = getCookieStore(c);
    const supabaseClient = c.get('truss_supabase');
    if (!cookieStore) {
      throw new Error('CookieStore not found. Install sessionMiddleware first.');
    }

    // 解析 Tenant
    const headers = c.req.header();
    const tenant = await resolveTenant(opts, headers, session, supabaseClient ?? undefined);

    // 注入上下文
    c.set('truss_tenant', tenant);

    await next();
  };
}

/**
 * 获取当前请求的 Tenant
 */
export function getTenant(c: Context): TrussTenant | null {
  return c.get('truss_tenant') ?? null;
}

/**
 * 检查是否有有效租户
 */
export function hasValidTenant(c: Context): boolean {
  const tenant = getTenant(c);
  return tenant?.isValid ?? false;
}

/**
 * 检查租户是否缺失
 */
export function requireTenant(c: Context): asserts c is Context & { tenant: TrussTenant } {
  const tenant = getTenant(c);
  if (!tenant?.isValid) {
    throw fail(c, 'Tenant required', 1001);
  }
}

/**
 * 获取租户 ID
 */
export function getTenantId(c: Context): string | null {
  const tenant = getTenant(c);
  return tenant?.id ?? null;
}

/**
 * 获取可选租户（允许 null）
 */
export function getOptionalTenant(c: Context): TrussTenant | null {
  return getTenant(c);
}

// ============================================================================
// 租户验证
// ============================================================================

/**
 * 验证用户是否属于该租户
 *
 * 注意：这是快速失败检查，最终权限由 RLS 强制
 */
export async function verifyTenantMembership(
  c: Context,
  tenantId: string,
  userId: string
): Promise<boolean> {
  const sb = c.get('truss_supabase');
  if (!sb) {
    throw new Error('Supabase client not initialized');
  }

  const client = (sb as any).asUser();

  const { data, error } = await client
    .from('memberships')
    .select('id')
    .eq('tenant_id', tenantId)
    .eq('user_id', userId)
    .eq('status', 'active')
    .maybeSingle();

  if (error) {
    console.error('[tenant] Verify membership error:', error);
    return false;
  }

  return !!data;
}

/**
 * 获取用户在当前租户的角色
 */
export async function getUserTenantRoles(
  c: Context,
  tenantId: string,
  userId: string
): Promise<string[]> {
  const sb = c.get('truss_supabase');
  if (!sb) {
    throw new Error('Supabase client not initialized');
  }

  const client = (sb as any).asUser();

  const { data, error } = await client
    .from('user_roles')
    .select('roles(key)')
    .eq('tenant_id', tenantId)
    .eq('user_id', userId);

  if (error) {
    console.error('[tenant] Get roles error:', error);
    return [];
  }

  return (data?.map((d: any) => d.roles?.key).filter(Boolean) as string[]) ?? [];
}

/**
 * 检查用户是否为租户管理员
 */
export async function isTenantAdmin(
  c: Context,
  tenantId: string,
  userId: string
): Promise<boolean> {
  const roles = await getUserTenantRoles(c, tenantId, userId);
  return roles.includes('tenant_admin');
}

// ============================================================================
// 租户注入（用于内部调用）
// ============================================================================

/**
 * 注入租户上下文（用于测试或内部调用）
 */
export function setTenant(c: Context, tenant: TrussTenant): void {
  c.set('truss_tenant', tenant);
}

/**
 * 设置租户 ID（简化注入）
 */
export function setTenantId(c: Context, tenantId: string): void {
  c.set('truss_tenant', {
    id: tenantId,
    isValid: true,
  });
}
