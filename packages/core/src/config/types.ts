/**
 * @truss/core 配置类型定义
 */

import type { Session, SupabaseClient, User } from '@supabase/supabase-js';

// ============================================================================
// 基础配置
// ============================================================================

/** 核心运行时配置 */
export interface CoreOptions {
  /** Supabase URL */
  supabaseUrl: string;
  /** Supabase Anon Key（用于客户端认证） */
  supabaseAnonKey: string;
  /** Supabase Service Role Key（用于 schema 校验和内部操作） */
  supabaseServiceRoleKey?: string;

  /** 内部调用 HMAC Secret（用于 INTERNAL_ONLY 路由） */
  internalSecret?: string;

  /** 应用基本信息 */
  appName: string;
  /** 应用版本 */
  appVersion?: string;

  /** 路由前缀配置 */
  scopes?: ScopeConfig;

  /** Cookie/Session 配置 */
  cookie?: CookieConfig;

  /** 租户配置 */
  tenant?: TenantConfig;

  /** OpenAPI 配置 */
  openapi?: OpenAPIConfig;

  /** 审计配置 */
  audit?: AuditConfig;

  /** 权限配置 */
  permission?: PermissionConfig;

  /** Schema 校验配置 */
  schema?: SchemaConfig;

  /** 开发/测试模式 */
  dev?: boolean;
}

/** 路由前缀配置 */
export interface ScopeConfig {
  /** /admin 前缀，默认 '/admin' */
  admin?: string;
  /** /app 前缀，默认 '/app' */
  app?: string;
  /** /open 前缀，默认 '/open' */
  open?: string;
  /** /webhooks 前缀，默认 '/webhooks' */
  webhooks?: string;

  /** /admin 默认需要认证 */
  adminRequireAuth?: boolean;
  /** /app 默认需要认证 */
  appRequireAuth?: boolean;
}

/** Cookie 配置 */
export interface CookieConfig {
  /** Cookie 名（session），默认 'sb-access-token' */
  name?: string;
  /** 是否启用 Cookie，默认可同时启用 cookie 和 header */
  enabled?: boolean;
  /** 是否启用 Authorization header，默认可同时启用 cookie 和 header */
  headerEnabled?: boolean;
  /** HTTP Only，默认 true */
  httpOnly?: boolean;
  /** SameSite，默认 'lax' */
  sameSite?: 'strict' | 'lax' | 'none';
  /** Cookie 路径，默认 '/' */
  path?: string;
  /** Cookie Domain */
  domain?: string;
  /** HTTPS only，默认 true（生产必须） */
  secure?: boolean;
  /** Cookie 过期时间（秒），默认 7 天 */
  maxAge?: number;
}

/** 租户配置 */
export interface TenantConfig {
  /** 租户 ID 来源策略 */
  source?: 'header' | 'subdomain' | 'app_metadata' | 'membership_only';
  /** 租户 ID header 名称，默认 'x-tenant-id' */
  headerName?: string;
  /** /admin 默认需要租户 */
  adminRequireTenant?: boolean;
  /** /app 默认需要租户 */
  appRequireTenant?: boolean;
}

/** OpenAPI 配置 */
export interface OpenAPIConfig {
  /** 是否生成 OpenAPI 文档，默认 true */
  enabled?: boolean;
  /** 文档路径，默认 '/openapi.json' */
  path?: string;
  /** Swagger UI 路径，默认 '/docs'（设为 false 则禁用） */
  docsPath?: string | false;
  /** 生产环境是否禁用 OpenAPI，默认 false（生产建议 true） */
  disableInProd?: boolean;
  /** OpenAPI 文档标题 */
  title?: string;
  /** OpenAPI 文档版本 */
  version?: string;
}

/** 审计配置 */
export interface AuditConfig {
  /** 是否默认开启审计，默认 true（/admin 写操作） */
  enabled?: boolean;
  /** 需要审计的 HTTP 方法 */
  methods?: string[];
  /** 脱敏字段列表（正则或字符串） */
  redactFields?: (string | RegExp)[];
  /** 审计表名，默认 'audit_logs' */
  tableName?: string;
}

/** 权限配置 */
export interface PermissionConfig {
  /** 权限判断函数名，默认 'authorize' */
  authorizeFn?: string;
  /** 权限 key 分隔符，默认 ':' */
  keySeparator?: string;
  /** 缓存 RBAC 版本过期时间（秒），默认 30 */
  rbacCacheTtl?: number;
}

/** Schema 校验配置 */
export interface SchemaConfig {
  /** 启动时是否校验 schema，默认 dev/test 为 true */
  verifyOnBoot?: boolean;
  /** 期望的 schema 版本 */
  expectedVersion?: string | number;
}

// ============================================================================
// 响应类型
// ============================================================================

/** 统一响应结构 */
export interface TrussResponse<T = unknown> {
  /** 错误码，0 表示成功 */
  code: number;
  /** 消息 */
  message: string;
  /** 数据 */
  data?: T;
  /** 追踪 ID */
  traceId: string;
}

/** 错误码常量 */
export const ERR_CODE = {
  SUCCESS: 0,
  /** 通用失败（未登录/无权限/业务错误/依赖失败） */
  FAIL: 1001,
  /** 参数校验失败 */
  VALIDATION_FAIL: 1002,
  /** Core 内部错误（配置缺失、schema 未安装、安全策略触发） */
  CORE_ERROR: 1003,
} as const;

export type ErrCode = (typeof ERR_CODE)[keyof typeof ERR_CODE];

// ============================================================================
// Context 类型
// ============================================================================

/** Session 信息 */
export interface TrussSession {
  /** 用户 ID */
  userId: string;
  /** JWT Token */
  jwt: string;
  /** Session 对象（原始） */
  session?: Session;
  /** User 对象（原始） */
  user?: User;
  /** 是否已登录 */
  isAuthenticated: boolean;
}

/** 租户信息 */
export interface TrussTenant {
  /** 租户 ID */
  id: string;
  /** 租户名称 */
  name?: string;
  /** 租户 slug */
  slug?: string;
  /** 是否有效 */
  isValid: boolean;
}

/** Supabase 客户端工厂 */
export interface TrussSupabaseFactory {
  /** 创建 asUser 客户端（遵循 RLS） */
  asUser: (userId?: string, jwt?: string) => SupabaseClient;
  /** 创建 asService 客户端（绕过 RLS，仅限白名单路径） */
  asService: () => SupabaseClient;
  /** 获取 service role 客户端（用于 schema 校验） */
  getServiceClient: () => SupabaseClient | null;
}

/** Core 上下文 */
export interface TrussContext {
  /** 配置 */
  opts: CoreOptions;
  /** Session 信息 */
  session: TrussSession | null;
  /** 租户信息 */
  tenant: TrussTenant | null;
  /** Supabase 工厂 */
  sb: TrussSupabaseFactory;
  /** 追踪 ID */
  traceId: string;
  /** 路由元信息 */
  routeMeta: RouteMeta;
  /** 是否为内部调用 */
  isInternal: boolean;
}

/** 路由元信息 */
export interface RouteMeta {
  /** 模块名 */
  module?: string;
  /** 资源名 */
  resource?: string;
  /** 操作名 */
  action?: string;
  /** 权限 key */
  permissionKey?: string;
  /** Route Tags */
  tags: RouteTag[];
  /** 是否忽略认证 */
  ignoreAuth: boolean;
  /** 是否忽略租户检查 */
  ignoreTenant: boolean;
  /** 是否内部调用 */
  internalOnly: boolean;
  /** 是否跳过审计 */
  auditSkip: boolean;
  /** HTTP 方法 */
  method: string;
  /** 路径 */
  path: string;
}

// ============================================================================
// Route Tags
// ============================================================================

/** Route Tag 常量 */
export const ROUTE_TAGS = {
  /** 忽略认证 */
  IGNORE_AUTH: 'IGNORE_AUTH',
  /** 忽略租户检查 */
  IGNORE_TENANT: 'IGNORE_TENANT',
  /** 内部调用（必须通过 HMAC 签名验证） */
  INTERNAL_ONLY: 'INTERNAL_ONLY',
  /** 跳过审计 */
  AUDIT_SKIP: 'AUDIT_SKIP',
} as const;

export type RouteTag = (typeof ROUTE_TAGS)[keyof typeof ROUTE_TAGS];

// ============================================================================
// 其他类型
// ============================================================================

/** CRUD 动作类型 */
export type CrudAction = 'add' | 'delete' | 'update' | 'info' | 'list' | 'page';

/** 权限 key 结构 */
export type PermissionKey = string;

/** 表名类型 */
export type TableName = string;

/** 分页参数 */
export interface PaginationParams {
  page?: number;
  size?: number;
  /** 过滤字段 */
  filterFields?: Record<string, unknown>;
  /** 排序字段 */
  orderBy?: string;
  /** 排序方向 */
  orderDirection?: 'asc' | 'desc';
  /** 每页大小 */
  pageSize?: number;
}

/** 分页结果 */
export interface PaginationResult {
  page: number;
  size: number;
  total: number;
  totalPages: number;
}

// ============================================================================
// Module Registry（用于模块化注册）
// ============================================================================

/** 模块注册表 */
export interface ModuleRegistry {
  /** 模块名 */
  name: string;
  /** 模块版本 */
  version?: string;
  /** 资源定义 */
  resources: ResourceDefinition[];
  /** Seed 数据 */
  seeds?: SeedDefinition[];
}

/** 资源定义 */
export interface ResourceDefinition {
  /** 资源名（单数） */
  singular: string;
  /** 资源名（复数） */
  plural: string;
  /** 权限 key 前缀，默认与 singular 相同 */
  permissionPrefix?: string;
  /** 表名 */
  tableName: string;
  /** 允许的字段 */
  allowSelectFields?: string[];
  /** 允许的更新字段（白名单） */
  allowUpdateFields?: string[];
  /** 服务端强制过滤字段 */
  whereFields?: Record<string, unknown>;
  /** 是否启用软删除，默认 false */
  softDelete?: boolean;
  /** 软删除字段名，默认 'deleted_at' */
  deletedAtField?: string;
  /** 审计配置 */
  audit?: {
    /** 是否审计，默认 true */
    enabled?: boolean;
    /** 操作映射 */
    actionMap?: Partial<Record<CrudAction, string>>;
  };
}

/** Seed 定义 */
export interface SeedDefinition {
  /** 权限定义 */
  permissions?: Array<{
    key: string;
    name: string;
    description?: string;
    module?: string;
  }>;
  /** 角色定义 */
  roles?: Array<{
    key: string;
    name: string;
    description?: string;
    isPlatformAdmin?: boolean;
  }>;
  /** 角色-权限映射 */
  rolePermissions?: Array<{
    roleKey: string;
    permissionKeys: string[];
  }>;
}

// ============================================================================
// OpenAPI 相关类型（声明式，不依赖具体实现）
// ============================================================================

/** OpenAPI 注册表扩展（声明式） */
export interface OpenAPIExtension {
  /** 注册表对象 */
  registry: unknown;
  /** 组件名称集合 */
  componentNames: Set<string>;
}
