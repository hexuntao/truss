import type { BaseEntity } from '../utils/database.js';
import type { PermissionId } from '../utils/branded.js';

/**
 * 权限类型
 */
export type PermissionType = 'api' | 'menu' | 'data' | 'feature';

/**
 * 权限
 */
export interface Permission extends Omit<BaseEntity, 'updated_at'> {
  id: PermissionId | string;
  key: string;
  name: string;
  description: string | null;
  module: string | null;
  type: PermissionType;
  parent_key: string | null;
}

/**
 * 权限树节点
 */
export interface PermissionTreeNode extends Permission {
  children: PermissionTreeNode[];
}

/**
 * 权限分组
 */
export interface PermissionGroup {
  module: string;
  permissions: Permission[];
}

/**
 * 角色权限分配
 */
export interface RolePermission {
  id: string;
  role_id: string;
  permission_id: string;
  created_at: string;
}

/**
 * 权限创建输入
 */
export interface CreatePermissionInput {
  key: string;
  name: string;
  description?: string;
  module?: string;
  type?: PermissionType;
  parent_key?: string;
}

/**
 * 权限更新输入
 */
export interface UpdatePermissionInput {
  key?: string;
  name?: string;
  description?: string;
  module?: string;
  type?: PermissionType;
  parent_key?: string;
}

/**
 * 权限键格式：module:resource:action
 */
export interface PermissionKeyParts {
  module: string;
  resource: string[];
  action: string;
}

/**
 * 解析权限键
 */
export function parsePermissionKey(key: string): PermissionKeyParts | null {
  const parts = key.split(':');
  if (parts.length < 2) return null;

  return {
    module: parts[0],
    resource: parts.slice(1, -1),
    action: parts[parts.length - 1],
  };
}

/**
 * 构建权限键
 */
export function buildPermissionKey(
  module: string,
  resource: string | string[],
  action: string,
): string {
  const resourcePart = Array.isArray(resource) ? resource.join(':') : resource;
  return `${module}:${resourcePart}:${action}`;
}
