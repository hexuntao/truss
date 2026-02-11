/**
 * @truss/core - 企业级多租户权限管理系统基础底座
 *
 * 同时交付：
 * - Runtime（Hono 运行时代码）
 * - Schema Kit（SQL migrations + seed）
 * - Tooling（CLI: extract/verify/lint）
 */

export const VERSION = '0.1.0';

// 配置与类型
export * from './config/types';
export * from './context/build';
// Context
export * from './context/types';
// CRUD
export * from './crud';
export * from './eps';
// Middleware
export * from './middleware';
// OpenAPI & EPS
export * from './openapi';
// Routing
export * from './routing';
// Schema
export * from './schema';
// Security
export * from './security';
// Service
export * from './service';

// 默认配置
export const DEFAULT_OPTIONS = {
  scopes: {
    admin: '/admin',
    app: '/app',
    open: '/open',
    webhooks: '/webhooks',
    adminRequireAuth: true,
    appRequireAuth: true,
  },
  cookie: {
    enabled: true,
    headerEnabled: true,
    httpOnly: true,
    sameSite: 'lax',
    path: '/',
    secure: process.env.NODE_ENV === 'production',
    maxAge: 60 * 60 * 24 * 7,
  },
  tenant: {
    source: 'header',
    headerName: 'x-tenant-id',
    adminRequireTenant: true,
    appRequireTenant: true,
  },
  openapi: {
    enabled: true,
    path: '/openapi.json',
    docsPath: '/docs',
    disableInProd: false,
  },
  audit: {
    enabled: true,
    methods: ['POST', 'PUT', 'PATCH', 'DELETE'],
    redactFields: ['password', 'token', 'authorization', 'secret', 'api_key'],
    tableName: 'audit_logs',
  },
  permission: {
    authorizeFn: 'authorize',
    keySeparator: ':',
    rbacCacheTtl: 30,
  },
  schema: {
    verifyOnBoot: process.env.NODE_ENV !== 'production',
    expectedVersion: 1,
  },
};

// 快捷方法
export function createTrussError(
  code: number,
  message: string,
  data?: unknown
): { code: number; message: string; data?: unknown; traceId?: string } {
  return { code, message, data };
}
