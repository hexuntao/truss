/**
 * @truss/core RouteMeta 中间件
 *
 * 解析和管理路由元信息，包括 RouteTags
 */

import type { Context, Next } from 'hono';
import type { RouteMeta as IRouteMeta, ROUTE_TAGS } from '../config/types';
import { resolveRouteMeta } from '../context/build';

// ============================================================================
// RouteMeta 常量
// ============================================================================

/** Route Tags */
export const ROUTE_TAG = {
  IGNORE_AUTH: 'IGNORE_AUTH',
  IGNORE_TENANT: 'IGNORE_TENANT',
  INTERNAL_ONLY: 'INTERNAL_ONLY',
  AUDIT_SKIP: 'AUDIT_SKIP',
} as const;

/** RouteMeta 上下文 key */
export const ROUTE_META_KEY = 'truss_route_meta';

// ============================================================================
// RouteMeta 中间件
// ============================================================================

/**
 * 创建 RouteMeta 中间件
 */
export function createRouteMetaMiddleware(customTags?: Record<string, boolean | string[]>) {
  return async function routeMetaMiddleware(c: Context, next: Next): Promise<void> {
    const method = c.req.method;
    const path = c.req.path;

    // 1. 从 OpenAPI/Hono 注册信息获取 tags（如果已设置）
    let tags: string[] = [];

    // 尝试从 Hono 的 openapi 配置获取
    const registeredRoute = (c as any).get('openapi_route');
    if (registeredRoute?.tags) {
      tags = registeredRoute.tags;
    }

    // 2. 合并自定义 tags
    if (customTags) {
      // 特定路径的 tags
      for (const [pattern, tagConfig] of Object.entries(customTags)) {
        if (matchPath(pattern, path)) {
          if (Array.isArray(tagConfig)) {
            tags = [...tags, ...tagConfig];
          } else if (tagConfig) {
            tags.push(tagConfig);
          }
        }
      }
    }

    // 3. 解析 RouteMeta
    const routeMeta = resolveRouteMeta(path, method, tags);

    // 4. 注入上下文
    c.set(ROUTE_META_KEY, routeMeta);

    await next();
  };
}

/**
 * 路径匹配（支持通配符）
 */
function matchPath(pattern: string, path: string): boolean {
  // 精确匹配
  if (pattern === path) return true;

  // 通配符匹配
  if (pattern.endsWith('/*')) {
    const prefix = pattern.slice(0, -1);
    return path.startsWith(prefix);
  }

  if (pattern.endsWith('/**')) {
    const prefix = pattern.slice(0, -2);
    return path.startsWith(prefix);
  }

  // 转换为正则
  const regex = new RegExp('^' + pattern.replace(/\*/g, '.*') + '$');
  return regex.test(path);
}

// ============================================================================
// RouteMeta 便捷获取方法
// ============================================================================

/**
 * 获取当前请求的 RouteMeta
 */
export function getRouteMeta(c: Context): IRouteMeta {
  return c.get(ROUTE_META_KEY) ?? null;
}

/**
 * 检查是否有特定 tag
 */
export function hasRouteTag(c: Context, tag: string): boolean {
  const routeMeta = getRouteMeta(c);
  return routeMeta?.tags.includes(tag) ?? false;
}

/**
 * 检查是否为内部调用
 */
export function isInternalOnly(c: Context): boolean {
  return hasRouteTag(c, 'INTERNAL_ONLY');
}

/**
 * 检查是否忽略认证
 */
export function isIgnoreAuth(c: Context): boolean {
  return hasRouteTag(c, 'IGNORE_AUTH');
}

/**
 * 检查是否忽略租户
 */
export function isIgnoreTenant(c: Context): boolean {
  return hasRouteTag(c, 'IGNORE_TENANT');
}

/**
 * 检查是否跳过审计
 */
export function isAuditSkip(c: Context): boolean {
  return hasRouteTag(c, 'AUDIT_SKIP');
}

// ============================================================================
// RouteMeta 构建工具
// ============================================================================

/**
 * 手动创建 RouteMeta（用于测试或动态路由）
 */
export function createRouteMeta(
  path: string,
  method: string,
  options?: {
    tags?: string[];
    module?: string;
    resource?: string;
    action?: string;
    permissionKey?: string;
  }
): IRouteMeta {
  return resolveRouteMeta(path, method, options?.tags);
}

/**
 * 常用的 Tag 组合
 */
export const TAG_COMBOS = {
  publicReadonly: ['IGNORE_AUTH', 'IGNORE_TENANT'],
  internal: ['INTERNAL_ONLY'],
  auditSkip: ['AUDIT_SKIP'],
  publicInternal: ['IGNORE_AUTH', 'INTERNAL_ONLY'],
};
