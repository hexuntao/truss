/**
 * @truss/core Permission Key 工具
 */

import type { PermissionKey } from '../config/types';

// ============================================================================
// Permission Key 格式
// ============================================================================

/**
 * 格式: module:resource:action
 * 示例: users:read, users:update:password, orders:list, system:settings:*
 */

// ============================================================================
// 解析
// ============================================================================

/**
 * 解析 Permission Key
 */
export function parsePermissionKey(key: string): {
  module: string;
  resource: string;
  action: string | '*';
} {
  const parts = key.split(':');
  if (parts.length < 2) {
    throw new Error(`Invalid permission key: ${key}`);
  }

  return {
    module: parts[0] || '',
    resource: parts.slice(1, -1).join(':') || '',
    action: parts[parts.length - 1] || '*',
  };
}

/**
 * 解析路径为 Permission Key
 */
export function derivePermissionKeyFromPath(path: string, method: string): PermissionKey | null {
  const parts = path.split('/').filter(Boolean);
  if (parts.length < 2) {
    return null;
  }

  const module = parts[0] || '';
  // 如果 parts.length === 2，则 resource 为空字符串（单资源路径）
  // 如果 parts.length > 2，则 resource 为中间部分
  const resource = parts.length > 2 ? parts.slice(1, -1).join(':') : parts[1] || '';
  // 如果最后一部分与模块/资源不同，则作为 action；否则使用 HTTP 方法映射
  const lastPart = parts[parts.length - 1] || '';
  const action =
    lastPart !== module && lastPart !== resource
      ? mapHttpMethodToAction(lastPart)
      : mapHttpMethodToAction(method);

  return `${module}:${resource}:${action}` as PermissionKey;
}

/**
 * HTTP 方法映射为操作
 */
export function mapHttpMethodToAction(method: string): string {
  const map: Record<string, string> = {
    GET: 'read',
    POST: 'create',
    PUT: 'update',
    PATCH: 'update',
    DELETE: 'delete',
  };
  return map[method.toUpperCase()] || method.toLowerCase();
}

// ============================================================================
// 验证
// ============================================================================

/**
 * 验证 Permission Key 格式
 */
export function isValidPermissionKey(key: string): boolean {
  if (!key || typeof key !== 'string') return false;
  if (key.includes(' ')) return false;
  if (!key.includes(':')) return false;

  const parts = key.split(':');
  return parts.length >= 2 && parts.every(part => part.length > 0);
}

/**
 * 验证权限是否匹配
 */
export function permissionMatch(required: string, granted: string): boolean {
  // 完全匹配
  if (required === granted) return true;

  // 解析
  const requiredParts = required.split(':');
  const grantedParts = granted.split(':');

  // 模块匹配（支持通配符）
  const requiredModule = requiredParts[0];
  const grantedModule = grantedParts[0];
  if (requiredModule !== '*' && requiredModule !== grantedModule) return false;

  // 资源匹配（支持中间部分的通配符）
  // required: module:resource:action
  // granted: module:resource:action
  // 如果 required 的中间部分不为 '*'，则必须完全匹配
  for (let i = 1; i < requiredParts.length - 1; i++) {
    if (requiredParts[i] !== '*' && requiredParts[i] !== grantedParts[i]) return false;
  }

  // 最后一个部分（操作）支持通配符
  const requiredAction = requiredParts[requiredParts.length - 1];
  const grantedAction = grantedParts[grantedParts.length - 1];

  return requiredAction === '*' || grantedAction === '*' || requiredAction === grantedAction;
}

// ============================================================================
// 派生
// ============================================================================

/**
 * 从 CRUD 操作派生权限 key
 */
export function derivePermissionKeyFromCrud(
  module: string,
  resource: string,
  action: 'add' | 'delete' | 'update' | 'info' | 'list' | 'page' | string
): PermissionKey {
  const actionMap: Record<string, string> = {
    add: 'create',
    delete: 'delete',
    update: 'update',
    info: 'read',
    list: 'read',
    page: 'read',
  };

  const normalizedAction = actionMap[action] || action;
  return `${module}:${resource}:${normalizedAction}` as PermissionKey;
}

/**
 * 获取资源级别的权限 key（通配符操作）
 */
export function getResourcePermissionKey(module: string, resource: string): PermissionKey {
  return `${module}:${resource}:*` as PermissionKey;
}

/**
 * 获取模块级别的权限 key（通配符资源）
 */
export function getModulePermissionKey(module: string): PermissionKey {
  return `${module}:*` as PermissionKey;
}

// ============================================================================
// 批处理
// ============================================================================

/**
 * 从路径列表批量派生权限 key
 */
export function batchDerivePermissionKeys(
  routes: Array<{ path: string; method: string }>
): Map<string, PermissionKey> {
  const result = new Map<string, PermissionKey>();

  for (const route of routes) {
    const key = derivePermissionKeyFromPath(route.path, route.method);
    if (key) {
      result.set(`${route.method}:${route.path}`, key);
    }
  }

  return result;
}

/**
 * 验证权限列表是否有效
 */
export function validatePermissionKeys(keys: string[]): {
  valid: string[];
  invalid: string[];
} {
  const valid: string[] = [];
  const invalid: string[] = [];

  for (const key of keys) {
    if (isValidPermissionKey(key)) {
      valid.push(key);
    } else {
      invalid.push(key);
    }
  }

  return { valid, invalid };
}

/**
 * 规范化权限 key（小写）
 */
export function normalizePermissionKey(key: string): string {
  return key.toLowerCase();
}
