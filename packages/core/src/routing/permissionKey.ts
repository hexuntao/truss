import type { ScopePrefixes } from '../config/types.js';

/**
 * 权限点格式：module:resource:action
 *
 * 示例：
 * - /admin/user/list -> user:user:list
 * - /admin/system/role/add -> system:role:add
 * - /admin/org/department/member/update -> org:department:member:update
 */

/**
 * 从路径派生权限点
 *
 * 规则：
 * - 移除作用域前缀（如 /admin）
 * - 剩余部分用 : 分隔
 * - 第一段为 module，中间段为 resource，最后一段为 action
 *
 * @param path - 请求路径（如 /admin/system/role/add）
 * @param prefixes - 作用域前缀配置
 * @returns 权限点（如 system:role:add）
 */
export function derivePermissionKey(
  path: string,
  prefixes: ScopePrefixes,
): string | null {
  // 移除前缀
  let remainingPath = path;

  for (const prefix of Object.values(prefixes)) {
    if (path.startsWith(prefix)) {
      remainingPath = path.slice(prefix.length);
      break;
    }
  }

  // 移除开头的斜杠并分割
  const segments = remainingPath.replace(/^\//, '').split('/').filter(Boolean);

  if (segments.length < 2) {
    return null;
  }

  // 移除路径参数（如 :id, [id] 等）
  const cleanedSegments = segments.filter(
    seg => !seg.startsWith(':') && !seg.startsWith('[') && !seg.endsWith(']'),
  );

  if (cleanedSegments.length < 2) {
    return null;
  }

  // 用 : 连接
  return cleanedSegments.join(':');
}

/**
 * 解析权限点
 *
 * @param permissionKey - 权限点（如 system:role:add）
 * @returns 解析后的结构
 */
export function parsePermissionKey(permissionKey: string): {
  module: string;
  resource: string[];
  action: string;
} | null {
  const parts = permissionKey.split(':');

  if (parts.length < 2) {
    return null;
  }

  return {
    module: parts[0],
    resource: parts.slice(1, -1),
    action: parts[parts.length - 1],
  };
}

/**
 * 构建权限点
 */
export function buildPermissionKey(
  module: string,
  resource: string | string[],
  action: string,
): string {
  const resourcePart = Array.isArray(resource) ? resource.join(':') : resource;
  return `${module}:${resourcePart}:${action}`;
}

/**
 * 检查权限点是否匹配模式
 *
 * 支持通配符：
 * - * 匹配单段
 * - ** 匹配多段
 *
 * @example
 * matchPermissionPattern('system:role:add', 'system:*:add') // true
 * matchPermissionPattern('system:role:user:add', 'system:**:add') // true
 */
export function matchPermissionPattern(
  permissionKey: string,
  pattern: string,
): boolean {
  const keyParts = permissionKey.split(':');
  const patternParts = pattern.split(':');

  let keyIndex = 0;
  let patternIndex = 0;

  while (patternIndex < patternParts.length && keyIndex < keyParts.length) {
    const patternPart = patternParts[patternIndex];

    if (patternPart === '**') {
      // ** 匹配剩余所有段（贪婪匹配到最后一个匹配点）
      if (patternIndex === patternParts.length - 1) {
        return true; // ** 在末尾，匹配所有剩余
      }

      // 查找下一个非 ** 的 pattern 部分在 key 中的位置
      const nextPattern = patternParts[patternIndex + 1];
      let found = false;

      for (let i = keyIndex; i < keyParts.length; i++) {
        if (keyParts[i] === nextPattern || nextPattern === '*') {
          keyIndex = i;
          found = true;
          break;
        }
      }

      if (!found) return false;
      patternIndex++;
    } else if (patternPart === '*') {
      // * 匹配单段
      keyIndex++;
      patternIndex++;
    } else if (patternPart === keyParts[keyIndex]) {
      // 精确匹配
      keyIndex++;
      patternIndex++;
    } else {
      return false;
    }
  }

  // 两者都必须消耗完
  return keyIndex === keyParts.length && patternIndex === patternParts.length;
}
