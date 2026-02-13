/**
 * 品牌类型（Branded Types）
 *
 * 用于创建名义类型，防止类型混淆
 *
 * @example
 * ```typescript
 * type UserId = Brand<string, 'UserId'>;
 * type TenantId = Brand<string, 'TenantId'>;
 *
 * function getUser(id: UserId): User { ... }
 *
 * const userId = 'user-123' as UserId;
 * const tenantId = 'tenant-456' as TenantId;
 *
 * getUser(userId);    // ✅ OK
 * getUser(tenantId);  // ❌ Error: TenantId is not assignable to UserId
 * ```
 */

declare const __brand: unique symbol;

/**
 * 品牌类型
 */
export type Brand<T, B extends string> = T & { readonly [__brand]: B };

/**
 * 创建品牌值
 */
export function brand<T, B extends string>(value: T): Brand<T, B> {
  return value as Brand<T, B>;
}

// ============ 预定义的 ID 类型 ============

/**
 * 用户 ID
 */
export type UserId = Brand<string, 'UserId'>;

/**
 * 租户 ID
 */
export type TenantId = Brand<string, 'TenantId'>;

/**
 * 成员关系 ID
 */
export type MembershipId = Brand<string, 'MembershipId'>;

/**
 * 角色 ID
 */
export type RoleId = Brand<string, 'RoleId'>;

/**
 * 权限 ID
 */
export type PermissionId = Brand<string, 'PermissionId'>;

/**
 * 菜单 ID
 */
export type MenuId = Brand<string, 'MenuId'>;

/**
 * 订阅 ID
 */
export type SubscriptionId = Brand<string, 'SubscriptionId'>;

/**
 * 计划 ID
 */
export type PlanId = Brand<string, 'PlanId'>;

/**
 * 发票 ID
 */
export type InvoiceId = Brand<string, 'InvoiceId'>;

/**
 * 审计日志 ID
 */
export type AuditLogId = Brand<string, 'AuditLogId'>;

/**
 * 追踪 ID
 */
export type TraceId = Brand<string, 'TraceId'>;

// ============ ID 创建函数 ============

export const createUserId = (id: string): UserId => brand<string, 'UserId'>(id);
export const createTenantId = (id: string): TenantId =>
  brand<string, 'TenantId'>(id);
export const createMembershipId = (id: string): MembershipId =>
  brand<string, 'MembershipId'>(id);
export const createRoleId = (id: string): RoleId => brand<string, 'RoleId'>(id);
export const createPermissionId = (id: string): PermissionId =>
  brand<string, 'PermissionId'>(id);
export const createMenuId = (id: string): MenuId => brand<string, 'MenuId'>(id);
export const createSubscriptionId = (id: string): SubscriptionId =>
  brand<string, 'SubscriptionId'>(id);
export const createPlanId = (id: string): PlanId => brand<string, 'PlanId'>(id);
export const createInvoiceId = (id: string): InvoiceId =>
  brand<string, 'InvoiceId'>(id);
export const createAuditLogId = (id: string): AuditLogId =>
  brand<string, 'AuditLogId'>(id);
export const createTraceId = (id: string): TraceId =>
  brand<string, 'TraceId'>(id);
