/**
 * @truss/core Route Tags 定义
 */

import type { RouteTag as IRouteTag } from '../config/types';

// ============================================================================
// Route Tag 常量
// ============================================================================

/** Route Tag 枚举 */
export const ROUTE_TAGS = {
  /** 忽略认证 - 跳过 authGuard */
  IGNORE_AUTH: 'IGNORE_AUTH',
  /** 忽略租户检查 - 跳过 tenant 验证 */
  IGNORE_TENANT: 'IGNORE_TENANT',
  /** 内部调用 - 必须通过 HMAC 签名验证 */
  INTERNAL_ONLY: 'INTERNAL_ONLY',
  /** 跳过审计 - 审计中间件不记录此请求 */
  AUDIT_SKIP: 'AUDIT_SKIP',
} as const;

export type RouteTag = (typeof ROUTE_TAGS)[keyof typeof ROUTE_TAGS];

// ============================================================================
// Tag 工具函数
// ============================================================================

/**
 * 检查是否为有效的 RouteTag
 */
export function isValidRouteTag(tag: string): tag is RouteTag {
  return Object.values(ROUTE_TAGS).includes(tag as RouteTag);
}

/**
 * 解析 Tag 字符串数组
 */
export function parseTags(tags: string[]): RouteTag[] {
  return tags.map(tag => tag.toUpperCase()).filter(isValidRouteTag);
}

/**
 * 合并 Tags
 */
export function mergeTags(...tagLists: (string[] | RouteTag[])[]): RouteTag[] {
  const result = new Set<RouteTag>();
  for (const list of tagLists) {
    for (const tag of list) {
      const upperTag = typeof tag === 'string' ? tag.toUpperCase() : tag;
      if (isValidRouteTag(upperTag)) {
        result.add(upperTag as RouteTag);
      }
    }
  }
  return Array.from(result);
}

/**
 * 创建 Tag 集合
 */
export function createTagSet(...tags: RouteTag[]): Set<RouteTag> {
  return new Set(tags);
}

// ============================================================================
// 常用 Tag 组合
// ============================================================================

/** 公开只读 - 无需认证和租户 */
export const PUBLIC_READONLY = [ROUTE_TAGS.IGNORE_AUTH, ROUTE_TAGS.IGNORE_TENANT] as const;

/** 内部 API - 需要 HMAC 签名 */
export const INTERNAL_API = [ROUTE_TAGS.INTERNAL_ONLY] as const;

/** 内部公开 - 无需认证但需要 HMAC */
export const INTERNAL_PUBLIC = [ROUTE_TAGS.IGNORE_AUTH, ROUTE_TAGS.INTERNAL_ONLY] as const;

/** 管理操作 - 需要完整认证和租户 */
export const ADMIN_OPERATION = [] as const; // 使用默认行为

/** 跳过审计的敏感操作 */
export const AUDIT_SKIPPED = [ROUTE_TAGS.AUDIT_SKIP] as const;

// ============================================================================
// Tag 与 Middleware 的映射
// ============================================================================

/**
 * Tag 到 Middleware 的映射关系
 */
export const TAG_MIDDLEWARE_MAP: Record<RouteTag, string[]> = {
  [ROUTE_TAGS.IGNORE_AUTH]: ['skipSession'],
  [ROUTE_TAGS.IGNORE_TENANT]: ['skipTenant'],
  [ROUTE_TAGS.INTERNAL_ONLY]: ['internalGuard'],
  [ROUTE_TAGS.AUDIT_SKIP]: ['skipAudit'],
};

// ============================================================================
// RouteTag 扩展（供模块注册使用）
// ============================================================================

/**
 * Route 定义扩展
 */
export interface RouteDefinitionExtension {
  /** 权限 key（默认自动派生） */
  permissionKey?: string;
  /** 模块名 */
  module?: string;
  /** 资源名 */
  resource?: string;
  /** 操作名 */
  action?: string;
  /** 审计操作名（覆盖默认） */
  auditAction?: string;
}

/**
 * 从 RouteTags 和路径派生子信息
 */
export function deriveRouteInfo(
  path: string,
  method: string,
  tags: RouteTag[],
  options?: RouteDefinitionExtension
): {
  permissionKey: string | undefined;
  ignoreAuth: boolean;
  ignoreTenant: boolean;
  internalOnly: boolean;
  auditSkip: boolean;
  module: string | undefined;
  resource: string | undefined;
  action: string | undefined;
} {
  const ignoreAuth = tags.includes(ROUTE_TAGS.IGNORE_AUTH);
  const ignoreTenant = tags.includes(ROUTE_TAGS.IGNORE_TENANT);
  const internalOnly = tags.includes(ROUTE_TAGS.INTERNAL_ONLY);
  const auditSkip = tags.includes(ROUTE_TAGS.AUDIT_SKIP);

  // 解析路径
  const parts = path.split('/').filter(Boolean);
  const moduleName = parts[0];
  const resourceName = parts.length > 1 ? parts.slice(1, -1).join(':') : undefined;
  const actionName = parts.length > 2 ? parts[parts.length - 1] : method.toLowerCase();

  // 权限 key
  let permissionKey = options?.permissionKey;
  if (!permissionKey && moduleName && resourceName) {
    permissionKey = `${moduleName}:${resourceName}:${actionName}`;
  }

  return {
    permissionKey,
    ignoreAuth,
    ignoreTenant,
    internalOnly,
    auditSkip,
    module: options?.module || moduleName,
    resource: options?.resource || resourceName,
    action: options?.action || actionName,
  };
}
