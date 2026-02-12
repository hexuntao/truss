import { createServerClient } from '@supabase/ssr';
import { Hono } from 'hono';
import { cors } from 'hono/cors';
import { logger } from 'hono/logger';
import type { CoreOptions, ResolvedCoreOptions } from '../config/types.js';
import { resolveOptions } from '../config/types.js';
import type { CoreContextVariables } from '../context/types.js';
import { success } from '../errors/helpers.js';
import { auditMiddleware } from '../middleware/audit.js';
import { authGuardMiddleware } from '../middleware/authGuard.js';
import { createErrorHandler, errorMiddleware } from '../middleware/error.js';
import { internalGuardMiddleware } from '../middleware/internalGuard.js';
import { permissionGuardMiddleware } from '../middleware/permissionGuard.js';
import { routeMetaMiddleware } from '../middleware/routeMeta.js';
import { sessionMiddleware } from '../middleware/session.js';
import { tenantMiddleware } from '../middleware/tenant.js';
import { traceIdMiddleware } from '../middleware/traceId.js';
import { createSwaggerRoutes } from '../openapi/swagger.js';
import { verifySchemaOrFail } from '../schema/verify.js';

/**
 * Core 应用配置
 */
export interface CreateCoreAppOptions extends CoreOptions {
  /** 是否启用 CORS，默认 true */
  cors?: boolean;
  /** 是否启用请求日志，默认 development */
  logging?: boolean;
  /** 自定义中间件（在 core 中间件之前执行） */
  beforeMiddleware?: Array<Parameters<Hono['use']>[0]>;
  /** 自定义中间件（在 core 中间件之后执行） */
  afterMiddleware?: Array<Parameters<Hono['use']>[0]>;
}

/**
 * Core 应用实例
 */
export interface CoreApp {
  /** Hono 应用实例 */
  app: Hono<{ Variables: CoreContextVariables }>;
  /** 解析后的配置 */
  options: ResolvedCoreOptions;
  /** 启动应用（执行 schema 验证等） */
  start: () => Promise<void>;
  /** 挂载模块路由 */
  mount: (
    path: string,
    router: Hono<{ Variables: CoreContextVariables }>,
  ) => void;
}

/**
 * 创建 @truss/core 应用
 *
 * @example
 * ```typescript
 * import { createCoreApp } from '@truss/core';
 *
 * const { app, start } = createCoreApp({
 *   supabaseUrl: process.env.SUPABASE_URL!,
 *   supabaseAnonKey: process.env.SUPABASE_ANON_KEY!,
 *   supabaseServiceRoleKey: process.env.SUPABASE_SERVICE_ROLE_KEY,
 *   hmac: {
 *     secret: process.env.INTERNAL_HMAC_SECRET!,
 *   },
 * });
 *
 * await start();
 * export default app;
 * ```
 */
export function createCoreApp(options: CreateCoreAppOptions): CoreApp {
  const resolvedOptions = resolveOptions(options);
  const app = new Hono<{ Variables: CoreContextVariables }>();

  // ============================================================
  // 基础中间件
  // ============================================================

  // CORS
  if (options.cors !== false) {
    app.use('*', cors());
  }

  // 请求日志
  if (options.logging ?? resolvedOptions.env === 'development') {
    app.use('*', logger());
  }

  // 自定义前置中间件
  if (options.beforeMiddleware) {
    for (const mw of options.beforeMiddleware) {
      app.use('*', mw as any);
    }
  }

  // ============================================================
  // Core 中间件链
  // ============================================================

  // 1. 追踪 ID
  app.use('*', traceIdMiddleware());

  // 2. 统一错误处理
  app.use('*', errorMiddleware());
  app.onError(createErrorHandler());

  // 3. Session（Supabase SSR）
  app.use('*', sessionMiddleware(resolvedOptions));

  // 4. 路由元数据
  app.use('*', routeMetaMiddleware(resolvedOptions));

  // 5. 内部调用验证（HMAC）
  app.use('*', internalGuardMiddleware(resolvedOptions));

  // 6. 认证守卫
  app.use('*', authGuardMiddleware());

  // 7. 租户上下文
  app.use('*', tenantMiddleware(resolvedOptions));

  // 8. 权限守卫
  app.use('*', permissionGuardMiddleware(resolvedOptions));

  // 9. 审计
  app.use('*', auditMiddleware(resolvedOptions));

  // 自定义后置中间件
  if (options.afterMiddleware) {
    for (const mw of options.afterMiddleware) {
      app.use('*', mw as any);
    }
  }

  // ============================================================
  // 内置路由
  // ============================================================

  // 健康检查
  app.get('/health', c => {
    return c.json(
      success(
        {
          status: 'ok',
          timestamp: new Date().toISOString(),
          version: '0.1.0',
        },
        c.get('traceId'),
      ),
    );
  });

  // OpenAPI 文档
  if (resolvedOptions.openapi.enabled) {
    app.route('/', createSwaggerRoutes(resolvedOptions));
  }

  // EPS 端点
  if (resolvedOptions.eps.enabled) {
    app.get('/admin/system/open/eps', async c => {
      // 简化实现：返回空 eps
      return c.json(
        success(
          {
            version: '1.0.0',
            generatedAt: new Date().toISOString(),
            endpoints: [],
          },
          c.get('traceId'),
        ),
      );
    });
  }

  // ============================================================
  // 启动与挂载方法
  // ============================================================

  const start = async (): Promise<void> => {
    console.log('\n🚀 @truss/core starting...\n');

    // Schema 验证
    if (resolvedOptions.schemaVerify.onBoot) {
      if (resolvedOptions.supabaseServiceRoleKey) {
        console.log('🔍 Verifying schema...');

        const serviceClient = createServerClient(
          resolvedOptions.supabaseUrl,
          resolvedOptions.supabaseServiceRoleKey,
          {
            cookies: {
              getAll: () => [],
              setAll: () => {},
            },
          },
        );

        try {
          await verifySchemaOrFail(serviceClient);
          console.log('✅ Schema verification passed\n');
        } catch (error) {
          console.error('❌ Schema verification failed');
          throw error;
        }
      } else {
        console.warn(
          '⚠️  Schema verification skipped: supabaseServiceRoleKey not configured',
        );
        console.warn(
          '   To enable auto-verification, provide supabaseServiceRoleKey in options.\n',
        );
      }
    }

    console.log(`📍 Environment: ${resolvedOptions.env}`);
    console.log(
      `📍 OpenAPI: ${resolvedOptions.openapi.enabled ? 'enabled' : 'disabled'}`,
    );
    console.log(
      `📍 Audit: ${resolvedOptions.audit.enabled ? 'enabled' : 'disabled'}`,
    );
    console.log('');
  };

  const mount = (
    path: string,
    router: Hono<{ Variables: CoreContextVariables }>,
  ): void => {
    app.route(path, router);
  };

  return {
    app,
    options: resolvedOptions,
    start,
    mount,
  };
}

/**
 * 快速创建并启动应用
 */
export async function bootstrapCoreApp(
  options: CreateCoreAppOptions,
): Promise<CoreApp> {
  const coreApp = createCoreApp(options);
  await coreApp.start();
  return coreApp;
}
