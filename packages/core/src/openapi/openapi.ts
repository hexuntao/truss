/**
 * @truss/core OpenAPI 生成
 *
 * 使用 @hono/zod-openapi 生成 OpenAPI 文档
 */

import type { OpenAPIComponentName, OpenAPIRegistry } from '@hono/zod-openapi';
import { createRoute, OpenAPIHono, OpenAPIRegistry } from '@hono/zod-openapi';
import type { Hono } from 'hono';
import type { CoreOptions } from '../config/types';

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

import { z } from 'zod';
import type { TrussResponse } from '../config/types';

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

  const app = new OpenAPIHono({
    openapi: openapiPath,
    // swaggerUI: swaggerPath, // @hono/zod-openapi 不直接支持，需单独处理
  });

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

  // List
  registry.registerPath({
    method: 'get',
    path: `/${plural}/list`,
    tags: [singular],
    summary: `List ${plural}`,
    description: description ? `List all ${description}` : `List all ${plural}`,
    responses: {
      200: {
        description: 'Success',
        content: {
          'application/json': {
            schema: PaginatedResponse(schemas?.response || z.unknown()),
          },
        },
      },
    },
  });

  // Page
  registry.registerPath({
    method: 'get',
    path: `/${plural}/page`,
    tags: [singular],
    summary: `Paginate ${plural}`,
    description: description ? `Paginate ${description}` : `Paginate ${plural}`,
    request: {
      query: z.object({
        page: z.number().optional().openapi({ example: 1 }),
        size: z.number().optional().openapi({ example: 20 }),
      }),
    },
    responses: {
      200: {
        description: 'Success',
        content: {
          'application/json': {
            schema: PaginatedResponse(schemas?.response || z.unknown()),
          },
        },
      },
    },
  });

  // Info
  registry.registerPath({
    method: 'get',
    path: `/${plural}/info`,
    tags: [singular],
    summary: `Get ${singular}`,
    description: description ? `Get a single ${description}` : `Get a single ${singular}`,
    request: {
      query: z.object({
        id: z.string().openapi({ description: 'ID' }),
      }),
    },
    responses: {
      200: {
        description: 'Success',
        content: {
          'application/json': {
            schema: DefaultSuccessResponse.extend({
              data: schemas?.response || z.unknown(),
            }),
          },
        },
      },
    },
  });

  // Add
  if (schemas?.create) {
    registry.registerPath({
      method: 'post',
      path: `/${plural}/add`,
      tags: [singular],
      summary: `Create ${singular}`,
      description: description ? `Create a new ${description}` : `Create a new ${singular}`,
      request: {
        body: {
          content: {
            'application/json': {
              schema: schemas.create,
            },
          },
        },
      },
      responses: {
        200: {
          description: 'Success',
          content: {
            'application/json': {
              schema: DefaultSuccessResponse.extend({
                data: schemas.response || z.unknown(),
              }),
            },
          },
        },
      },
    });
  }

  // Update
  if (schemas?.update) {
    registry.registerPath({
      method: 'post',
      path: `/${plural}/update`,
      tags: [singular],
      summary: `Update ${singular}`,
      description: description ? `Update a ${description}` : `Update a ${singular}`,
      request: {
        body: {
          content: {
            'application/json': {
              schema: schemas.update,
            },
          },
        },
      },
      responses: {
        200: {
          description: 'Success',
          content: {
            'application/json': {
              schema: DefaultSuccessResponse.extend({
                data: schemas.response || z.unknown(),
              }),
            },
          },
        },
      },
    });
  }

  // Delete
  registry.registerPath({
    method: 'post',
    path: `/${plural}/delete`,
    tags: [singular],
    summary: `Delete ${singular}`,
    description: description ? `Delete a ${description}` : `Delete a ${singular}`,
    request: {
      body: {
        content: {
          'application/json': {
            schema: z.object({
              id: z.string().openapi({ description: 'ID to delete' }),
            }),
          },
        },
      },
    },
    responses: {
      200: {
        description: 'Success',
        content: {
          'application/json': {
            schema: DefaultSuccessResponse,
          },
        },
      },
    },
  });
}

/**
 * 注册 Service API 到 OpenAPI
 */
export function registerServiceApi(
  registry: OpenAPIRegistry,
  api: {
    method: 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE';
    path: string;
    summary?: string;
    description?: string;
    tags?: string[];
    requestSchema?: z.ZodType;
    responseSchema?: z.ZodType;
  }
): void {
  registry.registerPath({
    method: api.method.toLowerCase() as any,
    path: api.path,
    tags: api.tags || ['Service'],
    summary: api.summary,
    description: api.description,
    request: api.requestSchema
      ? {
          body: {
            content: {
              'application/json': {
                schema: api.requestSchema,
              },
            },
          },
        }
      : undefined,
    responses: {
      200: {
        description: 'Success',
        content: {
          'application/json': {
            schema: DefaultSuccessResponse.extend({
              data: api.responseSchema || z.unknown(),
            }),
          },
        },
      },
    },
  });
}

// ============================================================================
// OpenAPI 文档生成
// ============================================================================

/**
 * 生成 OpenAPI 文档 JSON
 */
export function generateOpenAPIDocument(
  registry: OpenAPIRegistry,
  options?: {
    title?: string;
    version?: string;
    servers?: Array<{ url: string; description?: string }>;
  }
): object {
  return registry.document({
    openapi: '3.1.0',
    info: {
      title: options?.title || 'API',
      version: options?.version || '1.0.0',
    },
    servers: options?.servers || [],
  });
}

/**
 * 获取 OpenAPI 文档
 */
export function getOpenAPIDocument(registry: OpenAPIRegistry): object {
  return registry.generateSpec({});
}
