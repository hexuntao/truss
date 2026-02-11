/**
 * @truss/core Core App 工厂
 *
 * 创建完整配置的 Truss Hono 应用
 */

import { OpenAPIRegistry } from '@asteasolutions/zod-to-openapi';
import { OpenAPIHono } from '@hono/zod-openapi';
import type { Context, Next } from 'hono';

import { Hono } from 'hono';
import { cors } from 'hono/cors';
import type { CoreOptions, ScopeConfig } from '../config/types';
import { createCrudRouter } from '../crud/createCrudRouter';
import {
  createAuditMiddleware,
  createAuthGuardMiddleware,
  createErrorMiddleware,
  createInternalGuardMiddleware,
  createRouteMetaMiddleware,
  createSessionMiddleware,
  createTenantMiddleware,
  createTraceIdMiddleware,
} from '../middleware';
import type { ServiceMethod } from '../service/serviceApis';

// ============================================================================
// 类型定义
// ============================================================================

/**
 * Truss App 实例
 */
export interface TrussApp {
  /** Hono 应用实例 */
  app: Hono;
  /** OpenAPI 注册表 */
  registry: OpenAPIRegistry;
  /** OpenAPI Hono 处理器 */
  openapi: OpenAPIHono;
  /** 模块注册表 */
  registryMap: Map<
    string,
    {
      name: string;
      permissions: Array<{ key: string; description: string }>;
    }
  >;
  /** 添加模块 */
  addModule: (
    name: string,
    definition: {
      permissionKeys?: string[];
      tableName?: string;
      serviceMethods?: Record<string, ServiceMethod>;
    }
  ) => void;
  /** 启动应用 */
  listen: (port: number | string) => Promise<{ url: string }>;
}

/**
 * 创建 Core App 选项
 */
export interface CreateCoreAppOptions {
  /** Supabase URL */
  supabaseUrl: string;
  /** Supabase Anon Key */
  supabaseAnonKey: string;
  /** Supabase Service Role Key（可选，用于管理操作） */
  supabaseServiceRoleKey?: string;
  /** 内部调用 Secret（可选） */
  internalSecret?: string;
  /** 路由前缀配置 */
  scopes?: ScopeConfig;
  /** CORS 配置 */
  cors?: {
    /** 允许的来源列表 */
    origins?: string[];
    /** 是否允许携带凭据 */
    credentials?: boolean;
    /** CORS 预检缓存时间（秒） */
    maxAge?: number;
  };
}

// ============================================================================
// 默认配置
// ============================================================================

const DEFAULT_SCOPES: Required<ScopeConfig> = {
  admin: '/admin',
  app: '/app',
  open: '/open',
  webhooks: '/webhooks',
  adminRequireAuth: true,
  appRequireAuth: true,
};

// ============================================================================
// 工厂函数
// ============================================================================

/**
 * 创建 Truss Core App
 *
 * @example
 * ```typescript
 * import { createCoreApp } from '@truss/core';
 *
 * const app = createCoreApp({
 *   supabaseUrl: process.env.SUPABASE_URL!,
 *   supabaseAnonKey: process.env.SUPABASE_ANON_KEY!,
 * });
 *
 * // 注册模块
 * app.addModule('users', {
 *   tableName: 'users',
 *   permissionKeys: ['users:read', 'users:write', 'users:delete'],
 * });
 *
 * // 启动
 * const { url } = await app.listen(3000);
 * console.log(`Server running at ${url}`);
 * ```
 */
export function createCoreApp(input: CreateCoreAppOptions): TrussApp {
  const {
    supabaseUrl,
    supabaseAnonKey,
    supabaseServiceRoleKey,
    internalSecret,
    scopes: userScopes,
  } = input;

  // 合并作用域配置
  const scopes = userScopes ? { ...DEFAULT_SCOPES, ...userScopes } : DEFAULT_SCOPES;
  const secret = internalSecret || process.env.INTERNAL_SECRET || 'dev-secret-change-in-prod';

  // 构建 CoreOptions
  const coreOptions: CoreOptions = {
    supabaseUrl,
    supabaseAnonKey,
    supabaseServiceRoleKey,
    internalSecret: secret,
    scopes,
    appName: 'Truss App',
    appVersion: '0.1.0',
  };

  // 创建 Hono 应用
  const app = new Hono();

  // 创建 OpenAPI 注册表和处理器
  const registry = new OpenAPIRegistry();
  const openapi = new OpenAPIHono();

  // 创建模块注册表
  const registryMap: Map<
    string,
    {
      name: string;
      permissions: Array<{ key: string; description: string }>;
    }
  > = new Map();

  // 注册全局中间件
  app.use('*', createTraceIdMiddleware());
  app.use('*', createErrorMiddleware());

  // CORS 中间件（支持自定义配置）
  const corsOptions = input.cors;
  if (corsOptions?.origins) {
    app.use(
      '*',
      cors({
        origin: corsOptions.origins,
        credentials: corsOptions.credentials ?? true,
        maxAge: corsOptions.maxAge,
      })
    );
  } else {
    // 默认：允许所有来源
    app.use('*', cors());
  }

  // Session 中间件
  app.use(
    '*',
    createSessionMiddleware({
      supabaseUrl,
      supabaseAnonKey,
      headerEnabled: true,
      cookieEnabled: true,
    })
  );

  // Tenant 中间件
  app.use('*', createTenantMiddleware(coreOptions));

  // Route Meta 中间件
  app.use('*', createRouteMetaMiddleware());

  // 内部调用 Guard（用于 /internal/** 路径）
  app.use('/internal/*', createInternalGuardMiddleware(coreOptions));

  // 审计中间件
  app.use('*', createAuditMiddleware(coreOptions));

  // Auth Guard（用于受保护的路由）
  const authGuard = createAuthGuardMiddleware(coreOptions);

  // =========================================================================
  // 注册作用域路由
  // =========================================================================

  // Admin 作用域
  const adminApp = new Hono().use('*', async (c: Context, next: Next) => {
    if (scopes.adminRequireAuth) {
      await authGuard(c, next);
    }
    await next();
  });
  app.route(scopes.admin, adminApp);

  // App 作用域
  const appScopedApp = new Hono().use('*', async (c: Context, next: Next) => {
    if (scopes.appRequireAuth) {
      await authGuard(c, next);
    }
    await next();
  });
  app.route(scopes.app, appScopedApp);

  // Open 作用域 - 通常不需要认证
  const openScopedApp = new Hono();
  app.route(scopes.open, openScopedApp);

  // Webhooks 作用域
  const webhooksScopedApp = new Hono();
  app.route(scopes.webhooks, webhooksScopedApp);

  // =========================================================================
  // Internal 管理路由
  // =========================================================================

  const internalApp = new Hono()
    .get('/health', c => c.json({ status: 'ok', time: new Date().toISOString() }))
    .get('/version', c => c.json({ version: '0.1.0' }));
  app.route('/internal', internalApp);

  // =========================================================================
  // OpenAPI 文档
  // =========================================================================

  const docsPath = '/openapi.json';
  app.get(docsPath, c => {
    const doc = {
      openapi: '3.1.0',
      info: { title: 'Truss API', version: '0.1.0' },
      paths: {},
    };
    return c.json(doc);
  });
  app.get('/docs', c => c.redirect(docsPath));

  // =========================================================================
  // 方法：添加模块
  // =========================================================================

  function getScopeApp(scope: string): Hono {
    if (scope === scopes.admin) return adminApp;
    if (scope === scopes.app) return appScopedApp;
    if (scope === scopes.open) return openScopedApp;
    if (scope === scopes.webhooks) return webhooksScopedApp;
    return adminApp;
  }

  function addModule(
    name: string,
    definition: {
      permissionKeys?: string[];
      tableName?: string;
      serviceMethods?: Record<string, ServiceMethod>;
    }
  ): void {
    const targetApp = getScopeApp(name);

    // 注册 CRUD 路由
    if (definition.tableName) {
      createCrudRouter(targetApp, coreOptions, {
        singular: name,
        plural: `${name}s`,
        tableName: definition.tableName,
        tenantField: 'tenant_id',
      });
    }

    // 注册 Service 方法
    if (definition.serviceMethods) {
      for (const [methodName, methodFn] of Object.entries(definition.serviceMethods)) {
        targetApp.post(`/${name}/${methodName}`, async c => {
          const result = await methodFn(c);
          return c.json(result);
        });
      }
    }

    // 注册到模块表
    registryMap.set(name, {
      name,
      permissions: (definition.permissionKeys || []).map(pk => ({
        key: pk,
        description: '',
      })),
    });
  }

  // =========================================================================
  // 返回 TrussApp 接口
  // =========================================================================

  return {
    app,
    registry,
    openapi,
    registryMap,
    addModule,
    listen: async (port: number | string) => {
      const { serve } = await import('@hono/node-server');
      return new Promise<{ url: string }>(resolve => {
        serve(
          {
            fetch: app.fetch,
            port: typeof port === 'string' ? parseInt(port, 10) : port,
          },
          info => {
            resolve({ url: `http://${info.address || 'localhost'}:${info.port}` });
          }
        );
      });
    },
  };
}

// ============================================================================
// 便捷工厂函数
// ============================================================================

/**
 * 创建开发用 Core App（自动启用所有功能）
 */
export function createDevApp(supabaseUrl: string, supabaseAnonKey: string): TrussApp {
  return createCoreApp({
    supabaseUrl,
    supabaseAnonKey,
  });
}

/**
 * 创建生产用 Core App
 */
export function createProdApp(
  supabaseUrl: string,
  supabaseAnonKey: string,
  supabaseServiceRoleKey: string
): TrussApp {
  return createCoreApp({
    supabaseUrl,
    supabaseAnonKey,
    supabaseServiceRoleKey,
  });
}
