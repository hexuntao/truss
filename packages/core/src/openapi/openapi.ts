import { OpenAPIHono } from '@hono/zod-openapi';
import { z } from 'zod';
import type { ResolvedCoreOptions } from '../config/types.js';
import type { CoreContextVariables } from '../context/types.js';

/**
 * 统一响应 Schema
 */
export const CoreResponseSchema = <T extends z.ZodType>(dataSchema: T) =>
  z.object({
    code: z
      .number()
      .describe('响应码：0=成功，1001=失败，1002=参数错误，1003=内部错误'),
    message: z.string().describe('响应消息'),
    data: dataSchema.describe('响应数据'),
    traceId: z.string().describe('请求追踪 ID'),
  });

/**
 * 成功响应 Schema
 */
export const SuccessResponseSchema = <T extends z.ZodType>(dataSchema: T) =>
  CoreResponseSchema(dataSchema).extend({
    code: z.literal(0),
  });

/**
 * 错误响应 Schema
 */
export const ErrorResponseSchema = CoreResponseSchema(z.null()).extend({
  code: z.number().refine(n => n !== 0),
});

/**
 * 分页响应 Schema
 */
export const PageResponseSchema = <T extends z.ZodType>(itemSchema: T) =>
  z.object({
    list: z.array(itemSchema).describe('数据列表'),
    total: z.number().describe('总记录数'),
    page: z.number().describe('当前页码'),
    size: z.number().describe('每页大小'),
    totalPages: z.number().describe('总页数'),
  });

/**
 * 创建 OpenAPI 应用
 */
export function createOpenAPIApp(
  options: ResolvedCoreOptions,
): OpenAPIHono<{ Variables: CoreContextVariables }> {
  const app = new OpenAPIHono<{ Variables: CoreContextVariables }>();

  // OpenAPI 文档端点
  if (options.openapi.enabled) {
    app.doc('/openapi.json', {
      openapi: '3.1.0',
      info: {
        title: options.openapi.title,
        version: options.openapi.version,
        description: options.openapi.description,
      },
      servers: [
        {
          url: '/',
          description: 'Current server',
        },
      ],
      tags: [
        { name: 'admin', description: '管理端接口' },
        { name: 'app', description: '应用端接口' },
        { name: 'open', description: '公开接口' },
        { name: 'system', description: '系统接口' },
      ],
      components: {
        securitySchemes: {
          bearerAuth: {
            type: 'http',
            scheme: 'bearer',
            bearerFormat: 'JWT',
            description: 'Supabase JWT Token',
          },
          cookieAuth: {
            type: 'apiKey',
            in: 'cookie',
            name: 'sb-access-token',
            description: 'Supabase Session Cookie',
          },
        },
      },
      security: [{ bearerAuth: [] }, { cookieAuth: [] }],
    });
  }

  return app;
}

/**
 * 获取 OpenAPI JSON
 */
export function getOpenAPISpec(
  app: OpenAPIHono<{ Variables: CoreContextVariables }>,
): Record<string, unknown> {
  return app.getOpenAPIDocument({
    openapi: '3.1.0',
    info: {
      title: 'API',
      version: '1.0.0',
    },
  });
}
