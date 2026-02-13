/**
 * Truss 配置类型
 */

/**
 * Supabase 配置
 */
export interface SupabaseConfig {
  url: string;
  anonKey: string;
  serviceRoleKey?: string;
}

/**
 * 路由前缀配置
 */
export interface RoutePrefixes {
  admin: string;
  app: string;
  open: string;
  webhooks: string;
  internal: string;
}

/**
 * HMAC 配置
 */
export interface HmacConfig {
  secret: string;
  timeTolerance?: number;
  nonceExpiry?: number;
}

/**
 * Service Role 配置
 */
export interface ServiceRoleConfig {
  allowedPathPrefixes?: string[];
  allowedPaths?: string[];
}

/**
 * 审计配置
 */
export interface AuditConfig {
  enabled?: boolean;
  redactFields?: string[];
  skipActions?: string[];
  skipPaths?: string[];
}

/**
 * 缓存配置
 */
export interface CacheConfig {
  enabled?: boolean;
  maxAge?: number;
  provider?: 'memory' | 'redis';
  redis?: {
    url: string;
    prefix?: string;
  };
}

/**
 * 租户配置
 */
export interface TenantConfig {
  strategy?: 'header' | 'subdomain' | 'path' | 'query';
  headerName?: string;
  allowEmpty?: boolean;
}

/**
 * 认证配置
 */
export interface AuthConfig {
  bearerEnabled?: boolean;
  cookieEnabled?: boolean;
  sessionMaxAge?: number;
  mfaEnabled?: boolean;
}

/**
 * OpenAPI 配置
 */
export interface OpenApiConfig {
  enabled?: boolean;
  docsEnabled?: boolean;
  protectInProd?: boolean;
  title?: string;
  version?: string;
  description?: string;
  servers?: Array<{ url: string; description?: string }>;
}

/**
 * CORS 配置
 */
export interface CorsConfig {
  enabled?: boolean;
  origins?: string[];
  methods?: string[];
  headers?: string[];
  credentials?: boolean;
  maxAge?: number;
}

/**
 * 限流配置
 */
export interface RateLimitConfig {
  enabled?: boolean;
  windowMs?: number;
  maxRequests?: number;
  keyGenerator?: 'ip' | 'user' | 'tenant';
}

/**
 * 日志配置
 */
export interface LoggingConfig {
  level?: 'debug' | 'info' | 'warn' | 'error';
  format?: 'json' | 'pretty';
  includeTimestamp?: boolean;
  includeTraceId?: boolean;
}

/**
 * Schema 验证配置
 */
export interface SchemaVerifyConfig {
  onBoot?: boolean;
  minVersion?: number;
  failOnMissing?: boolean;
}

/**
 * CRUD 默认配置
 */
export interface CrudDefaultsConfig {
  maxPageSize?: number;
  defaultPageSize?: number;
  softDelete?: boolean;
  softDeleteField?: string;
}

/**
 * 完整 Truss 配置
 */
export interface TrussConfig {
  supabase: SupabaseConfig;
  routePrefixes?: Partial<RoutePrefixes>;
  hmac?: HmacConfig;
  serviceRole?: ServiceRoleConfig;
  audit?: AuditConfig;
  cache?: CacheConfig;
  tenant?: TenantConfig;
  auth?: AuthConfig;
  openapi?: OpenApiConfig;
  cors?: CorsConfig;
  rateLimit?: RateLimitConfig;
  logging?: LoggingConfig;
  schemaVerify?: SchemaVerifyConfig;
  crudDefaults?: CrudDefaultsConfig;
  env?: 'development' | 'test' | 'production';
}

/**
 * 解析后的配置（所有字段都有默认值）
 */
export interface ResolvedTrussConfig {
  supabase: SupabaseConfig;
  routePrefixes: RoutePrefixes;
  hmac: Required<HmacConfig>;
  serviceRole: Required<ServiceRoleConfig>;
  audit: Required<AuditConfig>;
  cache: Required<Omit<CacheConfig, 'redis'>> & {
    redis?: CacheConfig['redis'];
  };
  tenant: Required<TenantConfig>;
  auth: Required<AuthConfig>;
  openapi: Required<OpenApiConfig>;
  cors: Required<CorsConfig>;
  rateLimit: Required<RateLimitConfig>;
  logging: Required<LoggingConfig>;
  schemaVerify: Required<SchemaVerifyConfig>;
  crudDefaults: Required<CrudDefaultsConfig>;
  env: 'development' | 'test' | 'production';
}
