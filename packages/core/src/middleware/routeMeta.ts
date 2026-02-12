import type { MiddlewareHandler } from 'hono';
import type { ResolvedCoreOptions } from '../config/types.js';
import type { CoreContextVariables, RouteMeta } from '../context/types.js';
import { derivePermissionKey } from '../routing/permissionKey.js';
import { parseScope } from '../routing/scopes.js';
import { RouteTag, type RouteTags } from '../routing/tags.js';

/**
 * 路由元数据存储（用于注册阶段设置 tags）
 */
const routeMetaRegistry = new Map<
  string,
  { tags: RouteTags; permissionKey?: string }
>();

/**
 * 注册路由元数据
 *
 * @param method - HTTP 方法
 * @param path - 路由路径模板
 * @param tags - 路由标签
 * @param permissionKey - 自定义权限点（可选）
 */
export function registerRouteMeta(
  method: string,
  path: string,
  tags: RouteTags,
  permissionKey?: string,
): void {
  const key = `${method.toUpperCase()}:${path}`;
  routeMetaRegistry.set(key, { tags, permissionKey });
}

/**
 * 获取已注册的路由元数据
 */
export function getRegisteredRouteMeta(
  method: string,
  path: string,
): { tags: RouteTags; permissionKey?: string } | undefined {
  const key = `${method.toUpperCase()}:${path}`;
  return routeMetaRegistry.get(key);
}

/**
 * 清空路由元数据注册表（用于测试）
 */
export function clearRouteMetaRegistry(): void {
  routeMetaRegistry.clear();
}

/**
 * 路由元数据中间件
 *
 * 功能：
 * - 解析路由作用域
 * - 派生权限点
 * - 合并已注册的路由标签
 */
export function routeMetaMiddleware(
  options: ResolvedCoreOptions,
): MiddlewareHandler<{
  Variables: Pick<CoreContextVariables, 'routeMeta'>;
}> {
  return async (c, next) => {
    const method = c.req.method;
    const path = c.req.path;

    // 尝试获取已注册的元数据（通过路由匹配）
    // 注意：这里简化处理，实际应该通过 Hono 的路由匹配获取原始路径模板
    const registered = findMatchingRouteMeta(method, path);

    // 解析作用域
    const scope = parseScope(path, options.scopePrefixes);

    // 派生权限点
    const derivedPermissionKey = derivePermissionKey(
      path,
      options.scopePrefixes,
    );

    const routeMeta: RouteMeta = {
      tags: registered?.tags ?? new Set(),
      permissionKey:
        registered?.permissionKey ?? derivedPermissionKey ?? undefined,
      pathTemplate: path, // 简化：使用实际路径
      scope,
    };

    c.set('routeMeta', routeMeta);

    await next();
  };
}

/**
 * 查找匹配的路由元数据（简化实现）
 *
 * 实际生产中应该使用 Hono 的路由匹配机制
 */
function findMatchingRouteMeta(
  method: string,
  path: string,
): { tags: RouteTags; permissionKey?: string } | undefined {
  // 精确匹配
  const exactKey = `${method.toUpperCase()}:${path}`;
  if (routeMetaRegistry.has(exactKey)) {
    return routeMetaRegistry.get(exactKey);
  }

  // 模式匹配（简化：遍历所有注册的路由）
  for (const [key, meta] of routeMetaRegistry) {
    const [regMethod, regPath] = key.split(':');
    if (regMethod !== method.toUpperCase()) continue;

    // 简单的路径参数匹配
    if (matchPath(regPath, path)) {
      return meta;
    }
  }

  return undefined;
}

/**
 * 简单路径匹配（支持 :param 格式）
 */
function matchPath(template: string, actual: string): boolean {
  const templateParts = template.split('/');
  const actualParts = actual.split('/');

  if (templateParts.length !== actualParts.length) {
    return false;
  }

  for (let i = 0; i < templateParts.length; i++) {
    const tPart = templateParts[i];
    const aPart = actualParts[i];

    // 路径参数
    if (
      tPart.startsWith(':') ||
      (tPart.startsWith('[') && tPart.endsWith(']'))
    ) {
      continue;
    }

    // 精确匹配
    if (tPart !== aPart) {
      return false;
    }
  }

  return true;
}
