import type { BaseEntity, TenantScopedEntity } from '../utils/database.js';
import type { RoleId, TenantId, PermissionId } from '../utils/branded.js';
import type { Permission } from './permission.js';

/**
 * 角色
 */
export interface Role extends TenantScopedEntity {
  id: RoleId | string;
  tenant_id: TenantId | string;
  key: string;
  name: string;
  description: string | null;
  is_system: boolean;
  is_default: boolean;
}

/**
 * 带权限的角色
 */
export interface RoleWithPermissions extends Role {
  permissions: Permission[];
}

/**
 * 角色简要信息
 */
export interface RoleSummary {
  id: string;
  key: string;
  name: string;
  is_system: boolean;
}

/**
 * 角色创建输入
 */
export interface CreateRoleInput {
  key: string;
  name: string;
  description?: string;
  permission_ids?: string[];
  is_default?: boolean;
}

/**
 * 角色更新输入
 */
export interface UpdateRoleInput {
  key?: string;
  name?: string;
  description?: string;
  permission_ids?: string[];
  is_default?: boolean;
}

/**
 * 用户角色分配
 */
export interface UserRole {
  id: string;
  tenant_id: string;
  user_id: string;
  role_id: string;
  created_at: string;
}

/**
 * 用户角色分配输入
 */
export interface AssignUserRoleInput {
  user_id: string;
  role_id: string;
}

/**
 * 预定义角色键
 */
export const SYSTEM_ROLE_KEYS = {
  TENANT_ADMIN: 'tenant_admin',
  MEMBER: 'member',
  GUEST: 'guest',
} as const;

export type SystemRoleKey =
  (typeof SYSTEM_ROLE_KEYS)[keyof typeof SYSTEM_ROLE_KEYS];
