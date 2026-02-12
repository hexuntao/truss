import type { ResolvedCoreOptions, ScopePrefixes } from '../config/types.js';

/**
 * 路由作用域
 */
export type RouteScope = 'admin' | 'app' | 'open' | 'webhooks' | 'unknown';

/**
 * 从路径解析作用域
 */
export function parseScope(path: string, prefixes: ScopePrefixes): RouteScope {
  if (path.startsWith(prefixes.admin)) return 'admin';
  if (path.startsWith(prefixes.app)) return 'app';
  if (path.startsWith(prefixes.open)) return 'open';
  if (path.startsWith(prefixes.webhooks)) return 'webhooks';
  return 'unknown';
}

/**
 * 作用域默认策略
 */
export interface ScopePolicy {
  /** 是否需要认证 */
  requireAuth: boolean;
  /** 是否需要租户 */
  requireTenant: boolean;
  /** 是否需要权限检查 */
  requirePermission: boolean;
  /** 是否默认启用审计 */
  auditByDefault: boolean;
}

/**
 * 获取作用域默认策略
 */
export function getScopePolicy(scope: RouteScope): ScopePolicy {
  switch (scope) {
    case 'admin':
      return {
        requireAuth: true,
        requireTenant: true,
        requirePermission: true,
        auditByDefault: true,
      };
    case 'app':
      return {
        requireAuth: true,
        requireTenant: true,
        requirePermission: false, // 可配置启用
        auditByDefault: false,
      };
    case 'open':
      return {
        requireAuth: false,
        requireTenant: false,
        requirePermission: false,
        auditByDefault: false,
      };
    case 'webhooks':
      return {
        requireAuth: false,
        requireTenant: false,
        requirePermission: false,
        auditByDefault: true, // webhook 建议审计
      };
    case 'unknown':
    default:
      return {
        requireAuth: true, // 保守默认
        requireTenant: false,
        requirePermission: false,
        auditByDefault: false,
      };
  }
}
