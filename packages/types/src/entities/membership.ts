import type { BaseEntity } from '../utils/database.js';
import type { MembershipId, UserId, TenantId } from '../utils/branded.js';
import type { UserSummary } from './user.js';
import type { TenantSummary } from './tenant.js';
import type { Role } from './role.js';

/**
 * 成员状态
 */
export type MembershipStatus = 'active' | 'inactive' | 'pending' | 'suspended';

/**
 * 成员关系
 */
export interface Membership extends BaseEntity {
  id: MembershipId | string;
  tenant_id: TenantId | string;
  user_id: UserId | string;
  status: MembershipStatus;
  joined_at: string;
  invited_by: string | null;
}

/**
 * 带用户信息的成员关系
 */
export interface MembershipWithUser extends Membership {
  user: UserSummary;
}

/**
 * 带租户信息的成员关系
 */
export interface MembershipWithTenant extends Membership {
  tenant: TenantSummary;
}

/**
 * 带角色信息的成员关系
 */
export interface MembershipWithRoles extends Membership {
  roles: Role[];
}

/**
 * 完整成员关系（包含所有关联）
 */
export interface MembershipFull extends Membership {
  user: UserSummary;
  tenant: TenantSummary;
  roles: Role[];
}

/**
 * 成员创建输入
 */
export interface CreateMembershipInput {
  user_id: string;
  role_ids?: string[];
  status?: MembershipStatus;
}

/**
 * 成员更新输入
 */
export interface UpdateMembershipInput {
  status?: MembershipStatus;
  role_ids?: string[];
}

/**
 * 用户的租户列表项
 */
export interface UserTenantItem {
  membership: Membership;
  tenant: TenantSummary;
  roles: Array<{ id: string; key: string; name: string }>;
}

/**
 * 租户的成员列表项
 */
export interface TenantMemberItem {
  membership: Membership;
  user: UserSummary;
  roles: Array<{ id: string; key: string; name: string }>;
}
