/**
 * Truss 默认配置常量
 */

/**
 * 分页默认值
 */
export const PAGINATION = {
  /** 默认页码 */
  DEFAULT_PAGE: 1,
  /** 默认每页大小 */
  DEFAULT_SIZE: 20,
  /** 最大每页大小 */
  MAX_SIZE: 100,
} as const;

/**
 * 缓存默认值
 */
export const CACHE = {
  /** 权限缓存最大生存时间（秒） */
  PERMISSION_MAX_AGE: 30,
  /** Session 缓存最大生存时间（秒） */
  SESSION_MAX_AGE: 3600,
  /** 通用缓存最大生存时间（秒） */
  DEFAULT_MAX_AGE: 300,
} as const;

/**
 * 安全相关默认值
 */
export const SECURITY = {
  /** HMAC 时间戳容差（秒） */
  HMAC_TIME_TOLERANCE: 60,
  /** Nonce 过期时间（秒） */
  NONCE_EXPIRY: 300,
  /** Nonce 缓存最大条数 */
  NONCE_CACHE_SIZE: 10000,
  /** 最小密钥长度 */
  MIN_SECRET_LENGTH: 32,
  /** 密码最小长度 */
  MIN_PASSWORD_LENGTH: 8,
  /** 密码最大长度 */
  MAX_PASSWORD_LENGTH: 128,
  /** 登录失败锁定阈值 */
  LOGIN_LOCKOUT_THRESHOLD: 5,
  /** 登录锁定时间（秒） */
  LOGIN_LOCKOUT_DURATION: 900,
} as const;

/**
 * 路由前缀默认值
 */
export const ROUTE_PREFIXES = {
  /** 管理端接口前缀 */
  ADMIN: '/admin',
  /** 应用端接口前缀 */
  APP: '/app',
  /** 公开接口前缀 */
  OPEN: '/open',
  /** Webhook 接口前缀 */
  WEBHOOKS: '/webhooks',
  /** 内部接口前缀 */
  INTERNAL: '/internal',
} as const;

/**
 * 请求头名称
 */
export const HEADERS = {
  /** 追踪 ID */
  TRACE_ID: 'x-trace-id',
  /** 请求 ID */
  REQUEST_ID: 'x-request-id',
  /** 租户 ID */
  TENANT_ID: 'x-tenant-id',
  /** 内部调用时间戳 */
  INTERNAL_TIMESTAMP: 'x-internal-ts',
  /** 内部调用 Nonce */
  INTERNAL_NONCE: 'x-internal-nonce',
  /** 内部调用签名 */
  INTERNAL_SIGNATURE: 'x-internal-sig',
  /** 真实 IP */
  REAL_IP: 'x-real-ip',
  /** 转发 IP */
  FORWARDED_FOR: 'x-forwarded-for',
} as const;

/**
 * Cookie 名称
 */
export const COOKIES = {
  /** 访问令牌 */
  ACCESS_TOKEN: 'sb-access-token',
  /** 刷新令牌 */
  REFRESH_TOKEN: 'sb-refresh-token',
  /** 当前租户 */
  CURRENT_TENANT: 'truss-tenant-id',
  /** 主题 */
  THEME: 'truss-theme',
  /** 语言 */
  LOCALE: 'truss-locale',
} as const;

/**
 * 数据库表名
 */
export const TABLES = {
  // Core 表
  CORE_META: 'core_meta',
  TENANTS: 'tenants',
  MEMBERSHIPS: 'memberships',
  ROLES: 'roles',
  PERMISSIONS: 'permissions',
  ROLE_PERMISSIONS: 'role_permissions',
  USER_ROLES: 'user_roles',
  MENUS: 'menus',
  AUDIT_LOGS: 'audit_logs',
  RBAC_STATE: 'rbac_state',

  // Billing 表
  PLANS: 'plans',
  SUBSCRIPTIONS: 'subscriptions',
  INVOICES: 'invoices',
  USAGE_RECORDS: 'usage_records',
} as const;

/**
 * 默认脱敏字段
 */
export const REDACT_FIELDS = [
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
  'credit_card',
  'creditCard',
  'cvv',
  'ssn',
] as const;

/**
 * 状态枚举
 */
export const STATUS = {
  /** 通用状态 */
  ACTIVE: 'active',
  INACTIVE: 'inactive',
  PENDING: 'pending',
  SUSPENDED: 'suspended',
  DELETED: 'deleted',

  /** 订阅状态 */
  TRIALING: 'trialing',
  CANCELLED: 'cancelled',
  PAST_DUE: 'past_due',
} as const;

/**
 * 角色键名
 */
export const ROLE_KEYS = {
  /** 租户管理员 */
  TENANT_ADMIN: 'tenant_admin',
  /** 普通成员 */
  MEMBER: 'member',
  /** 访客 */
  GUEST: 'guest',
} as const;
