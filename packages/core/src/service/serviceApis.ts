import { Hono } from 'hono';
import { ZodObject, type ZodType, z } from 'zod';
import type { CoreContext, CoreContextVariables } from '../context/types.js';
import { fail, success, validateFail } from '../errors/helpers.js';
import { registerRouteMeta } from '../middleware/routeMeta.js';
import type { RouteTags } from '../routing/tags.js';
import { createTags, hasTag, RouteTag } from '../routing/tags.js';

/**
 * Service API 规格定义
 */
export interface ServiceApiSpec<TInput = unknown, TOutput = unknown> {
  /** 服务方法名 */
  method: string;
  /** API 路径（不含前缀） */
  path: string;
  /** HTTP 方法 */
  httpMethod: 'GET' | 'POST' | 'PUT' | 'DELETE';
  /** API 摘要 */
  summary?: string;
  /** API 描述 */
  description?: string;
  /** 权限点（可选，未配置则从路径派生） */
  permissionKey?: string;
  /** 路由标签 */
  tags?: RouteTags;
  /** 输入验证 Schema */
  input?: ZodType<TInput>;
  /** 输出 Schema（用于 OpenAPI） */
  output?: ZodType<TOutput>;
}

/**
 * Service API 配置
 */
export interface ServiceApisConfig<TService> {
  /** 服务实例 */
  service: TService;
  /** 基础路径前缀 */
  basePath?: string;
  /** API 规格列表 */
  apis: ServiceApiSpec[];
  /** 默认标签 */
  defaultTags?: RouteTags;
}

/**
 * 创建 Service APIs 路由
 *
 * ⚠️ 安全要求：
 * - 严格白名单：只能调用声明的方法
 * - 禁止反射调用任意方法
 * - INTERNAL_ONLY 必须通过 internalGuard
 */
export function createServiceApis<TService extends Record<string, unknown>>(
  config: ServiceApisConfig<TService>,
): Hono<{ Variables: CoreContextVariables }> {
  const { service, basePath = '', apis, defaultTags = createTags() } = config;

  const app = new Hono<{ Variables: CoreContextVariables }>();

  // 构建白名单
  const allowedMethods = new Set(apis.map(api => api.method));

  for (const api of apis) {
    const {
      method,
      path,
      httpMethod,
      summary,
      permissionKey,
      tags: apiTags,
      input,
    } = api;

    // 验证方法存在且在白名单中
    if (!(method in service)) {
      throw new Error(
        `Service API error: method "${method}" not found in service`,
      );
    }

    if (typeof service[method] !== 'function') {
      throw new Error(`Service API error: "${method}" is not a function`);
    }

    // 合并标签
    const tags = new Set([...defaultTags, ...(apiTags ?? [])]);

    // 完整路径
    const fullPath = `${basePath}${path}`;

    // 注册路由元数据
    registerRouteMeta(httpMethod, fullPath, tags, permissionKey);

    // 创建路由处理器
    const handler = async (c: CoreContext) => {
      const traceId = c.get('traceId');

      // 解析输入
      let inputData: unknown = undefined;

      if (httpMethod === 'GET') {
        inputData = c.req.query();
      } else {
        try {
          inputData = await c.req.json();
        } catch {
          inputData = {};
        }
      }

      // 输入验证
      if (input) {
        const result = input.safeParse(inputData);
        if (!result.success) {
          validateFail('Input validation failed', {
            errors: result.error.errors,
          });
        }
        inputData = result.data;
      }

      // 安全调用：确保方法在白名单中
      if (!allowedMethods.has(method)) {
        fail(`Method "${method}" is not allowed`, {
          code: 'METHOD_NOT_ALLOWED',
        });
      }

      // 调用服务方法
      const serviceMethod = service[method] as (
        ctx: CoreContext,
        input: unknown,
      ) => Promise<unknown>;

      const result = await serviceMethod.call(service, c, inputData);

      return c.json(success(result, traceId));
    };

    // 注册路由
    switch (httpMethod) {
      case 'GET':
        app.get(fullPath, handler);
        break;
      case 'POST':
        app.post(fullPath, handler);
        break;
      case 'PUT':
        app.put(fullPath, handler);
        break;
      case 'DELETE':
        app.delete(fullPath, handler);
        break;
    }
  }

  return app;
}

/**
 * 定义 Service API（类型安全辅助函数）
 */
export function defineServiceApi<TInput, TOutput>(
  spec: ServiceApiSpec<TInput, TOutput>,
): ServiceApiSpec<TInput, TOutput> {
  return spec;
}

/**
 * 获取 Service APIs 的 OpenAPI specs
 */
export function getServiceApisSpecs(apis: ServiceApiSpec[]): Array<{
  path: string;
  method: string;
  summary?: string;
  description?: string;
  input?: ZodType;
  output?: ZodType;
}> {
  return apis.map(api => ({
    path: api.path,
    method: api.httpMethod.toLowerCase(),
    summary: api.summary,
    description: api.description,
    input: api.input,
    output: api.output,
  }));
}
