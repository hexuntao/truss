/**
 * @truss/core OpenAPI 生成
 *
 * 使用 @hono/zod-openapi 生成 OpenAPI 文档
 */

import { OpenAPIRegistry } from '@asteasolutions/zod-to-openapi';
import { OpenAPIHono } from '@hono/zod-openapi';
import { z } from 'zod';

type OpenAPIComponentName = string;

// ============================================================================
// OpenAPI 文档配置
// ============================================================================

/**
 * OpenAPI 注册表扩展
 */
export interface OpenAPIExtension {
  registry: OpenAPIRegistry;
  componentNames: Set<OpenAPIComponentName>;
}

// ============================================================================
// 默认响应 Schema
// ============================================================================

/**
 * 默认成功响应
 */
export const DefaultSuccessResponse = z.object({
  code: z.number().openapi({ example: 0 }),
  message: z.string().openapi({ example: 'OK' }),
  data: z.unknown().optional().openapi({ description: 'Response data' }),
  traceId: z.string().openapi({ example: 'abc123' }),
});

/**
 * 默认错误响应
 */
export const DefaultErrorResponse = z.object({
  code: z.number().openapi({ example: 1001 }),
  message: z.string().openapi({ example: 'Error message' }),
  data: z.unknown().optional(),
  traceId: z.string(),
});

/**
 * 分页响应
 */
export const PaginatedResponse = <T extends z.ZodType>(dataSchema: T) =>
  z.object({
    code: z.number().openapi({ example: 0 }),
    message: z.string().openapi({ example: 'OK' }),
    data: z.array(dataSchema),
    pagination: z.object({
      page: z.number().openapi({ example: 1 }),
      size: z.number().openapi({ example: 20 }),
      total: z.number().openapi({ example: 100 }),
      totalPages: z.number().openapi({ example: 5 }),
    }),
    traceId: z.string(),
  });

// ============================================================================
// OpenAPI 工厂
// ============================================================================

/**
 * 创建 OpenAPI 注册表
 */
export function createOpenAPIRegistry(options?: {
  title?: string;
  version?: string;
  description?: string;
}): OpenAPIRegistry {
  return new OpenAPIRegistry();
}

/**
 * 创建 OpenAPI Hono 应用
 */
export function createOpenAPIApp(
  registry: OpenAPIRegistry,
  options?: {
    /** OpenAPI 文档路径 */
    openapiPath?: string;
    /** Swagger UI 路径 */
    swaggerPath?: string;
    /** 生产环境禁用 */
    disableInProd?: boolean;
  }
): {
  app: OpenAPIHono;
  registry: OpenAPIRegistry;
  openapiPath: string;
  swaggerPath?: string;
} {
  const openapiPath = options?.openapiPath || '/openapi.json';
  const swaggerPath = options?.swaggerPath || '/docs';

  const app = new OpenAPIHono() as any;
  app.openapi = openapiPath;

  // 注册 swagger UI（如果启用）
  if (swaggerPath && !options?.disableInProd) {
    // swaggerUI 渲染由外部处理
  }

  return { app, registry, openapiPath, swaggerPath };
}

// ============================================================================
// 路由注册工具
// ============================================================================

/**
 * 注册 CRUD 路由到 OpenAPI
 */
export function registerCrudRoutes(
  registry: OpenAPIRegistry,
  resource: {
    singular: string;
    plural: string;
    description?: string;
  },
  schemas?: {
    create?: z.ZodType;
    update?: z.ZodType;
    response?: z.ZodType;
  }
): void {
  const { singular, plural, description } = resource;

  // 简化 CRUD 路由注册
  registry.registerPath({
    method: 'post',
    path: `/${plural}`,
    request: schemas?.create
      ? { body: { content: { 'application/json': { schema: schemas.create } } } }
      : undefined,
    responses: { 200: { description: 'Created' } },
  });

  registry.registerPath({
    method: 'get',
    path: `/${plural}`,
    responses: { 200: { description: 'List' } },
  });

  registry.registerPath({
    method: 'get',
    path: `/${plural}/info`,
    request: { params: undefined },
    responses: { 200: { description: 'Info' } },
  });

  registry.registerPath({
    method: 'post',
    path: `/${plural}/update`,
    request: schemas?.update
      ? { body: { content: { 'application/json': { schema: schemas.update } } } }
      : undefined,
    responses: { 200: { description: 'Updated' } },
  });

  registry.registerPath({
    method: 'post',
    path: `/${plural}/delete`,
    request: {
      body: { content: { 'application/json': { schema: z.object({ id: z.string() }) } } },
    },
    responses: { 200: { description: 'Deleted' } },
  });

  registry.registerPath({
    method: 'get',
    path: `/${plural}/page`,
    responses: { 200: { description: 'Paginated list' } },
  });
}

/**
 * 注册批量操作路由
 */
export function registerBatchRoutes(
  registry: OpenAPIRegistry,
  resource: {
    singular: string;
    plural: string;
  },
  schemas?: {
    request?: z.ZodType;
    response?: z.ZodType;
  }
): void {
  const { singular, plural } = resource;

  registry.registerPath({
    method: 'post',
    path: `/${plural}/batch`,
    request: schemas?.request
      ? { body: { content: { 'application/json': { schema: schemas.request } } } }
      : undefined,
    responses: { 200: { description: 'Batch result' } },
  });
}

// ============================================================================
// 组件注册
// ============================================================================

/**
 * 注册响应组件
 */
export function registerResponseComponent(
  registry: OpenAPIRegistry,
  name: string,
  schema: z.ZodType
): void {
  registry.register(name, schema);
}

// ============================================================================
// Schema 注册
// ============================================================================

/**
 * 注册 Schema 组件
 */
export function registerSchemaComponent(
  registry: OpenAPIRegistry,
  name: string,
  schema: z.ZodType
): void {
  registry.register(name, schema);
}

// ============================================================================
// 文档生成
// ============================================================================

/**
 * 生成 OpenAPI 文档
 */
export function generateOpenAPIDocument(
  registry: OpenAPIRegistry,
  options?: {
    title?: string;
    version?: string;
    servers?: Array<{ url: string; description?: string }>;
  }
): Record<string, unknown> {
  const doc: Record<string, unknown> = {
    openapi: '3.1.0',
    info: {
      title: options?.title || 'API',
      version: options?.version || '1.0.0',
    },
    servers: options?.servers || [],
    paths: {},
    components: { schemas: {} },
  };
  return doc;
}

/**
 * 获取 OpenAPI 文档
 */
export function getOpenAPIDocument(registry: OpenAPIRegistry): Record<string, unknown> {
  return generateOpenAPIDocument(registry);
}
