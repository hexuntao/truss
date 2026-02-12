import type { SupabaseClient } from '@supabase/supabase-js';

/**
 * 路由作用域前缀配置
 */
export interface ScopePrefixes {
  admin: string;
  app: string;
  open: string;
  webhooks: string;
}

/**
 * HMAC 内部调用签名配置
 */
export interface HmacConfig {
  /** HMAC 密钥（必须来自环境变量） */
  secret: string;
  /** 时间戳容差（秒），默认 60 */
  timeTolerance?: number;
  /** Nonce 过期时间（秒），默认 300 */
  nonceExpiry?: number;
  /** Nonce 存储实现（默认进程内 LRU） */
  nonceStore?: NonceStore;
}

/**
 * Nonce 存储接口（用于防重放攻击）
 */
export interface NonceStore {
  /** 检查 nonce 是否已存在，不存在则存储 */
  checkAndStore(nonce: string, expirySeconds: number): Promise<boolean>;
}

/**
 * Service Role 白名单配置
 */
export interface ServiceRoleConfig {
  /** 允许使用 service role 的路径前缀白名单 */
  allowedPathPrefixes?: string[];
  /** 允许使用 service role 的具体路径 */
  allowedPaths?: string[];
}

/**
 * 审计配置
 */
export interface AuditConfig {
  /** 是否启用审计，默认 true */
  enabled?: boolean;
  /** 需要脱敏的字段名列表 */
  redactFields?: string[];
  /** 默认脱敏字段 */
  defaultRedactFields?: string[];
}

/**
 * 权限缓存配置
 */
export interface PermissionCacheConfig {
  /** 是否启用缓存，默认 false */
  enabled?: boolean;
  /** 缓存最大生存时间（秒），默认 30 */
  maxAge?: number;
}

/**
 * Tenant 解析策略
 */
export type TenantStrategy =
  | 'header'
  | 'subdomain'
  | 'app_metadata'
  | 'membership_only';

/**
 * Tenant 配置
 */
export interface TenantConfig {
  /** 解析策略，默认 'header' */
  strategy?: TenantStrategy;
  /** Header 名称，默认 'x-tenant-id' */
  headerName?: string;
  /** 是否在无法解析时允许空 tenant，默认 false */
  allowEmpty?: boolean;
}

/**
 * OpenAPI 配置
 */
export interface OpenApiConfig {
  /** 是否启用 /openapi.json 端点 */
  enabled?: boolean;
  /** 是否启用 /docs (Swagger UI) */
  docsEnabled?: boolean;
  /** 生产环境是否保护这些端点，默认 true */
  protectInProd?: boolean;
  /** API 标题 */
  title?: string;
  /** API 版本 */
  version?: string;
  /** API 描述 */
  description?: string;
}

/**
 * EPS (Endpoint Summary) 配置
 */
export interface EpsConfig {
  /** 是否启用 EPS 端点 */
  enabled?: boolean;
  /** 生产环境是否保护，默认 true */
  protectInProd?: boolean;
}

/**
 * Session 配置
 */
export interface SessionConfig {
  /** 是否支持 Bearer token 认证，默认 true */
  bearerEnabled?: boolean;
  /** 是否支持 Cookie session，默认 true */
  cookieEnabled?: boolean;
}

/**
 * Schema 验证配置
 */
export interface SchemaVerifyConfig {
  /** 是否在启动时验证 schema，默认 dev/test 开启 */
  onBoot?: boolean;
  /** 期望的最小 schema 版本 */
  minVersion?: number;
}

/**
 * CRUD 默认配置
 */
export interface CrudDefaults {
  /** 最大分页大小，默认 100 */
  maxPageSize?: number;
  /** 默认分页大小，默认 20 */
  defaultPageSize?: number;
  /** 是否支持软删除，默认 false */
  softDelete?: boolean;
  /** 软删除字段名，默认 'deleted_at' */
  softDeleteField?: string;
}

/**
 * @truss/core 完整配置
 */
export interface CoreOptions {
  /** Supabase 项目 URL */
  supabaseUrl: string;
  /** Supabase Anon Key */
  supabaseAnonKey: string;
  /** Supabase Service Role Key（敏感，仅用于白名单操作） */
  supabaseServiceRoleKey?: string;

  /** 路由作用域前缀 */
  scopePrefixes?: Partial<ScopePrefixes>;

  /** HMAC 内部调用配置 */
  hmac?: HmacConfig;

  /** Service Role 治理配置 */
  serviceRole?: ServiceRoleConfig;

  /** 审计配置 */
  audit?: AuditConfig;

  /** 权限缓存配置 */
  permissionCache?: PermissionCacheConfig;

  /** Tenant 配置 */
  tenant?: TenantConfig;

  /** OpenAPI 配置 */
  openapi?: OpenApiConfig;

  /** EPS 配置 */
  eps?: EpsConfig;

  /** Session 配置 */
  session?: SessionConfig;

  /** Schema 验证配置 */
  schemaVerify?: SchemaVerifyConfig;

  /** CRUD 默认配置 */
  crudDefaults?: CrudDefaults;

  /** 环境：自动检测或显式指定 */
  env?: 'development' | 'test' | 'production';
}

/**
 * 解析后的完整配置（所有字段都有默认值）
 */
export interface ResolvedCoreOptions {
  supabaseUrl: string;
  supabaseAnonKey: string;
  supabaseServiceRoleKey: string | null;

  scopePrefixes: ScopePrefixes;
  hmac: Required<Omit<HmacConfig, 'nonceStore'>> & { nonceStore?: NonceStore };
  serviceRole: Required<ServiceRoleConfig>;
  audit: Required<AuditConfig>;
  permissionCache: Required<PermissionCacheConfig>;
  tenant: Required<TenantConfig>;
  openapi: Required<OpenApiConfig>;
  eps: Required<EpsConfig>;
  session: Required<SessionConfig>;
  schemaVerify: Required<SchemaVerifyConfig>;
  crudDefaults: Required<CrudDefaults>;
  env: 'development' | 'test' | 'production';
}

/**
 * 默认脱敏字段
 */
export const DEFAULT_REDACT_FIELDS = [
  'password',
  'token',
  'authorization',
  'secret',
  'api_key',
  'apiKey',
  'access_token',
  'accessToken',
  'refresh_token',
  'refreshToken',
  'private_key',
  'privateKey',
];

/**
 * 解析配置，填充默认值
 */
export function resolveOptions(options: CoreOptions): ResolvedCoreOptions {
  const env = options.env ?? detectEnv();
  const isProd = env === 'production';

  return {
    supabaseUrl: options.supabaseUrl,
    supabaseAnonKey: options.supabaseAnonKey,
    supabaseServiceRoleKey: options.supabaseServiceRoleKey ?? null,

    scopePrefixes: {
      admin: options.scopePrefixes?.admin ?? '/admin',
      app: options.scopePrefixes?.app ?? '/app',
      open: options.scopePrefixes?.open ?? '/open',
      webhooks: options.scopePrefixes?.webhooks ?? '/webhooks',
    },

    hmac: {
      secret: options.hmac?.secret ?? '',
      timeTolerance: options.hmac?.timeTolerance ?? 60,
      nonceExpiry: options.hmac?.nonceExpiry ?? 300,
      nonceStore: options.hmac?.nonceStore,
    },

    serviceRole: {
      allowedPathPrefixes: options.serviceRole?.allowedPathPrefixes ?? [],
      allowedPaths: options.serviceRole?.allowedPaths ?? [],
    },

    audit: {
      enabled: options.audit?.enabled ?? true,
      redactFields: options.audit?.redactFields ?? [],
      defaultRedactFields:
        options.audit?.defaultRedactFields ?? DEFAULT_REDACT_FIELDS,
    },

    permissionCache: {
      enabled: options.permissionCache?.enabled ?? false,
      maxAge: options.permissionCache?.maxAge ?? 30,
    },

    tenant: {
      strategy: options.tenant?.strategy ?? 'header',
      headerName: options.tenant?.headerName ?? 'x-tenant-id',
      allowEmpty: options.tenant?.allowEmpty ?? false,
    },

    openapi: {
      enabled: options.openapi?.enabled ?? !isProd,
      docsEnabled: options.openapi?.docsEnabled ?? !isProd,
      protectInProd: options.openapi?.protectInProd ?? true,
      title: options.openapi?.title ?? 'Truss API',
      version: options.openapi?.version ?? '1.0.0',
      description:
        options.openapi?.description ?? 'Enterprise API powered by @truss/core',
    },

    eps: {
      enabled: options.eps?.enabled ?? !isProd,
      protectInProd: options.eps?.protectInProd ?? true,
    },

    session: {
      bearerEnabled: options.session?.bearerEnabled ?? true,
      cookieEnabled: options.session?.cookieEnabled ?? true,
    },

    schemaVerify: {
      onBoot: options.schemaVerify?.onBoot ?? !isProd,
      minVersion: options.schemaVerify?.minVersion ?? 1,
    },

    crudDefaults: {
      maxPageSize: options.crudDefaults?.maxPageSize ?? 100,
      defaultPageSize: options.crudDefaults?.defaultPageSize ?? 20,
      softDelete: options.crudDefaults?.softDelete ?? false,
      softDeleteField: options.crudDefaults?.softDeleteField ?? 'deleted_at',
    },

    env,
  };
}

/**
 * 检测运行环境
 */
function detectEnv(): 'development' | 'test' | 'production' {
  const nodeEnv = process.env.NODE_ENV?.toLowerCase();
  if (nodeEnv === 'production') return 'production';
  if (nodeEnv === 'test') return 'test';
  return 'development';
}
