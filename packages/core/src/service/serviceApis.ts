/**
 * @truss/core Service APIs
 *
 * 将 Service 白名单方法暴露为 API
 */

import type { Context, Hono } from 'hono';
import type { z } from 'zod';
import type { PermissionKey, RouteTag } from '../config/types';
import { fail, validationFail } from '../middleware/error';
import { isInternalOnly } from '../middleware/routeMeta';
import { getSupabaseClient } from '../middleware/session';

// ============================================================================
// API 定义
// ============================================================================

/**
 * Service API 定义
 */
export interface ServiceApiSpec {
  /** HTTP 方法 */
  method: 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE';
  /** API 路径（不含作用域前缀） */
  path: string;
  /** 权限 key */
  permissionKey?: PermissionKey;
  /** 简述 */
  summary?: string;
  /** 描述 */
  description?: string;
  /** Route Tags */
  tags?: RouteTag[];
  /** 输入验证 Schema */
  inputSchema?: z.ZodType;
  /** 输出 Schema */
  outputSchema?: z.ZodType;
}

/**
 * Service 方法类型
 */
export type ServiceMethod<T = unknown> = (c: Context) => Promise<T>;

/**
 * 白名单 Service 方法
 */
export interface WhitelistedServiceMethod {
  /** 方法名（必须白名单） */
  name: string;
  /** 方法实现 */
  fn: ServiceMethod;
  /** API 定义 */
  api: ServiceApiSpec;
}

// ============================================================================
// Service APIs 管理器
// ============================================================================

/**
 * Service APIs 管理器
 */
export class ServiceApisManager {
  private methods: Map<string, WhitelistedServiceMethod> = new Map();

  /**
   * 注册服务方法（白名单）
   */
  register(method: WhitelistedServiceMethod): this {
    // 只允许注册的方法名
    this.methods.set(method.name, method);
    return this;
  }

  /**
   * 批量注册
   */
  registerAll(methods: WhitelistedServiceMethod[]): this {
    for (const method of methods) {
      this.register(method);
    }
    return this;
  }

  /**
   * 创建 Hono 路由
   */
  createRouter(basePath: string = '/'): {
    router: Hono;
    routes: Array<{
      method: string;
      path: string;
      summary?: string;
    }>;
  } {
    const router = new Hono();
    const routes: Array<{
      method: string;
      path: string;
      summary?: string;
    }> = [];

    for (const [name, method] of this.methods) {
      const path = basePath + method.api.path.replace(/^\//, '');

      // 注册路由
      switch (method.api.method) {
        case 'GET':
          router.get(path, this.wrapHandler(method));
          break;
        case 'POST':
          router.post(path, this.wrapHandler(method));
          break;
        case 'PUT':
          router.put(path, this.wrapHandler(method));
          break;
        case 'PATCH':
          router.patch(path, this.wrapHandler(method));
          break;
        case 'DELETE':
          router.delete(path, this.wrapHandler(method));
          break;
      }

      routes.push({
        method: method.api.method,
        path,
        summary: method.api.summary,
      });
    }

    return { router, routes };
  }

  /**
   * 创建路由处理器（包装）
   */
  private wrapHandler(method: WhitelistedServiceMethod) {
    return async (c: Context) => {
      try {
        // INTERNAL_ONLY 路由必须通过 internalGuard
        if (method.api.tags?.includes('INTERNAL_ONLY') && !isInternalOnly(c)) {
          return c.json(fail(c, 'Internal only route requires authentication', 1003), 403);
        }

        // 验证输入
        if (method.api.inputSchema) {
          let input: unknown;

          if (method.api.method === 'GET') {
            input = c.req.query();
          } else {
            input = await c.req.json().catch(() => ({}));
          }

          const result = method.api.inputSchema.safeParse(input);
          if (!result.success) {
            return c.json(validationFail(c, 'Invalid input', result.error.format()), 400);
          }
        }

        // 执行方法
        const result = await method.fn(c);

        // 验证输出
        if (method.api.outputSchema) {
          const resultValidation = method.api.outputSchema.safeParse(result);
          if (!resultValidation.success) {
            return c.json(fail(c, 'Invalid output', resultValidation.error.format()), 500);
          }
        }

        return c.json({
          code: 0,
          message: 'OK',
          data: result,
          traceId: c.get('truss_trace_id'),
        });
      } catch (e) {
        return c.json(fail(c, e instanceof Error ? e.message : 'Unknown error', 1001), 500);
      }
    };
  }

  /**
   * 获取所有注册的方法名
   */
  getMethodNames(): string[] {
    return Array.from(this.methods.keys());
  }

  /**
   * 检查方法是否已注册
   */
  hasMethod(name: string): boolean {
    return this.methods.has(name);
  }

  /**
   * 获取方法
   */
  getMethod(name: string): WhitelistedServiceMethod | undefined {
    return this.methods.get(name);
  }
}

// ============================================================================
// 便捷函数
// ============================================================================

/**
 * 创建 Service API 定义
 */
export function createServiceApi(
  name: string,
  fn: ServiceMethod,
  api: ServiceApiSpec
): WhitelistedServiceMethod {
  return { name, fn, api };
}

/**
 * 常用的 API 定义
 */
export const COMMON_APIS = {
  /** 健康检查 */
  health: {
    method: 'GET' as const,
    path: 'health',
    summary: 'Health check',
    tags: ['IGNORE_AUTH' as const],
  },
  /** 系统信息 */
  systemInfo: {
    method: 'GET' as const,
    path: 'system/info',
    summary: 'Get system info',
    permissionKey: 'system:info:read',
  },
};

// ============================================================================
// 工厂函数
// ============================================================================

/**
 * 创建 Service APIs 管理器
 */
export function createServiceApisManager(): ServiceApisManager {
  return new ServiceApisManager();
}
