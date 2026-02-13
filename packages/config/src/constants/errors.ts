/**
 * Truss 统一错误码
 *
 * 错误码分段：
 * - 0: 成功
 * - 1xxx: 通用业务错误
 * - 2xxx: 认证错误
 * - 3xxx: 授权错误
 * - 4xxx: 安全错误
 * - 5xxx: 系统错误
 */
export const ErrorCode = {
  // ========== 成功 ==========
  SUCCESS: 0,

  // ========== 1xxx: 通用业务错误 ==========
  /** 通用失败 */
  FAIL: 1001,
  /** 参数校验失败 */
  VALIDATE_FAIL: 1002,
  /** Core 内部错误 */
  CORE_ERROR: 1003,
  /** 资源不存在 */
  NOT_FOUND: 1004,
  /** 资源已存在 */
  ALREADY_EXISTS: 1005,
  /** 操作冲突 */
  CONFLICT: 1006,
  /** 请求频率超限 */
  RATE_LIMITED: 1007,
  /** 资源已锁定 */
  LOCKED: 1008,

  // ========== 2xxx: 认证错误 ==========
  /** 需要认证 */
  AUTH_REQUIRED: 2001,
  /** 认证已过期 */
  AUTH_EXPIRED: 2002,
  /** 认证无效 */
  AUTH_INVALID: 2003,
  /** 登录凭证错误 */
  CREDENTIALS_INVALID: 2004,
  /** 账户已禁用 */
  ACCOUNT_DISABLED: 2005,
  /** 邮箱未验证 */
  EMAIL_NOT_VERIFIED: 2006,
  /** 需要双因素认证 */
  MFA_REQUIRED: 2007,
  /** 双因素认证失败 */
  MFA_INVALID: 2008,

  // ========== 3xxx: 授权错误 ==========
  /** 权限不足 */
  PERMISSION_DENIED: 3001,
  /** 租户访问被拒绝 */
  TENANT_ACCESS_DENIED: 3002,
  /** 资源访问被拒绝 */
  RESOURCE_ACCESS_DENIED: 3003,
  /** 需要租户上下文 */
  TENANT_REQUIRED: 3004,
  /** 成员关系无效 */
  MEMBERSHIP_INVALID: 3005,
  /** 角色不存在 */
  ROLE_NOT_FOUND: 3006,
  /** 计划限制 */
  PLAN_LIMIT_EXCEEDED: 3007,
  /** 功能未启用 */
  FEATURE_DISABLED: 3008,

  // ========== 4xxx: 安全错误 ==========
  /** HMAC 签名无效 */
  HMAC_INVALID: 4001,
  /** Nonce 重放 */
  NONCE_REPLAY: 4002,
  /** Service Role 访问被拒绝 */
  SERVICE_ROLE_DENIED: 4003,
  /** 时间戳过期 */
  TIMESTAMP_EXPIRED: 4004,
  /** IP 被封禁 */
  IP_BLOCKED: 4005,
  /** CSRF 验证失败 */
  CSRF_INVALID: 4006,
  /** 请求签名无效 */
  SIGNATURE_INVALID: 4007,

  // ========== 5xxx: 系统错误 ==========
  /** Schema 未安装 */
  SCHEMA_NOT_INSTALLED: 5001,
  /** Schema 版本不兼容 */
  SCHEMA_INCOMPATIBLE: 5002,
  /** 数据库错误 */
  DATABASE_ERROR: 5003,
  /** 配置错误 */
  CONFIG_ERROR: 5004,
  /** 外部服务错误 */
  EXTERNAL_SERVICE_ERROR: 5005,
  /** 内部服务器错误 */
  INTERNAL_ERROR: 5006,
  /** 服务不可用 */
  SERVICE_UNAVAILABLE: 5007,
  /** 超时 */
  TIMEOUT: 5008,
} as const;

export type ErrorCodeType = (typeof ErrorCode)[keyof typeof ErrorCode];

/**
 * 错误码对应的 HTTP 状态码映射
 */
export const ErrorCodeToHttpStatus: Record<ErrorCodeType, number> = {
  [ErrorCode.SUCCESS]: 200,

  // 1xxx -> 400 Bad Request
  [ErrorCode.FAIL]: 400,
  [ErrorCode.VALIDATE_FAIL]: 400,
  [ErrorCode.CORE_ERROR]: 500,
  [ErrorCode.NOT_FOUND]: 404,
  [ErrorCode.ALREADY_EXISTS]: 409,
  [ErrorCode.CONFLICT]: 409,
  [ErrorCode.RATE_LIMITED]: 429,
  [ErrorCode.LOCKED]: 423,

  // 2xxx -> 401 Unauthorized
  [ErrorCode.AUTH_REQUIRED]: 401,
  [ErrorCode.AUTH_EXPIRED]: 401,
  [ErrorCode.AUTH_INVALID]: 401,
  [ErrorCode.CREDENTIALS_INVALID]: 401,
  [ErrorCode.ACCOUNT_DISABLED]: 403,
  [ErrorCode.EMAIL_NOT_VERIFIED]: 403,
  [ErrorCode.MFA_REQUIRED]: 401,
  [ErrorCode.MFA_INVALID]: 401,

  // 3xxx -> 403 Forbidden
  [ErrorCode.PERMISSION_DENIED]: 403,
  [ErrorCode.TENANT_ACCESS_DENIED]: 403,
  [ErrorCode.RESOURCE_ACCESS_DENIED]: 403,
  [ErrorCode.TENANT_REQUIRED]: 400,
  [ErrorCode.MEMBERSHIP_INVALID]: 403,
  [ErrorCode.ROLE_NOT_FOUND]: 404,
  [ErrorCode.PLAN_LIMIT_EXCEEDED]: 402,
  [ErrorCode.FEATURE_DISABLED]: 403,

  // 4xxx -> 403 Forbidden / 400 Bad Request
  [ErrorCode.HMAC_INVALID]: 403,
  [ErrorCode.NONCE_REPLAY]: 403,
  [ErrorCode.SERVICE_ROLE_DENIED]: 403,
  [ErrorCode.TIMESTAMP_EXPIRED]: 403,
  [ErrorCode.IP_BLOCKED]: 403,
  [ErrorCode.CSRF_INVALID]: 403,
  [ErrorCode.SIGNATURE_INVALID]: 403,

  // 5xxx -> 500 Internal Server Error
  [ErrorCode.SCHEMA_NOT_INSTALLED]: 500,
  [ErrorCode.SCHEMA_INCOMPATIBLE]: 500,
  [ErrorCode.DATABASE_ERROR]: 500,
  [ErrorCode.CONFIG_ERROR]: 500,
  [ErrorCode.EXTERNAL_SERVICE_ERROR]: 502,
  [ErrorCode.INTERNAL_ERROR]: 500,
  [ErrorCode.SERVICE_UNAVAILABLE]: 503,
  [ErrorCode.TIMEOUT]: 504,
};

/**
 * 默认错误消息
 */
export const ErrorMessages: Record<ErrorCodeType, string> = {
  [ErrorCode.SUCCESS]: 'Success',

  [ErrorCode.FAIL]: 'Operation failed',
  [ErrorCode.VALIDATE_FAIL]: 'Validation failed',
  [ErrorCode.CORE_ERROR]: 'Internal core error',
  [ErrorCode.NOT_FOUND]: 'Resource not found',
  [ErrorCode.ALREADY_EXISTS]: 'Resource already exists',
  [ErrorCode.CONFLICT]: 'Operation conflict',
  [ErrorCode.RATE_LIMITED]: 'Rate limit exceeded',
  [ErrorCode.LOCKED]: 'Resource is locked',

  [ErrorCode.AUTH_REQUIRED]: 'Authentication required',
  [ErrorCode.AUTH_EXPIRED]: 'Authentication expired',
  [ErrorCode.AUTH_INVALID]: 'Authentication invalid',
  [ErrorCode.CREDENTIALS_INVALID]: 'Invalid credentials',
  [ErrorCode.ACCOUNT_DISABLED]: 'Account is disabled',
  [ErrorCode.EMAIL_NOT_VERIFIED]: 'Email not verified',
  [ErrorCode.MFA_REQUIRED]: 'Multi-factor authentication required',
  [ErrorCode.MFA_INVALID]: 'Invalid MFA code',

  [ErrorCode.PERMISSION_DENIED]: 'Permission denied',
  [ErrorCode.TENANT_ACCESS_DENIED]: 'Tenant access denied',
  [ErrorCode.RESOURCE_ACCESS_DENIED]: 'Resource access denied',
  [ErrorCode.TENANT_REQUIRED]: 'Tenant context required',
  [ErrorCode.MEMBERSHIP_INVALID]: 'Invalid membership',
  [ErrorCode.ROLE_NOT_FOUND]: 'Role not found',
  [ErrorCode.PLAN_LIMIT_EXCEEDED]: 'Plan limit exceeded',
  [ErrorCode.FEATURE_DISABLED]: 'Feature is disabled',

  [ErrorCode.HMAC_INVALID]: 'Invalid HMAC signature',
  [ErrorCode.NONCE_REPLAY]: 'Nonce replay detected',
  [ErrorCode.SERVICE_ROLE_DENIED]: 'Service role access denied',
  [ErrorCode.TIMESTAMP_EXPIRED]: 'Timestamp expired',
  [ErrorCode.IP_BLOCKED]: 'IP address is blocked',
  [ErrorCode.CSRF_INVALID]: 'Invalid CSRF token',
  [ErrorCode.SIGNATURE_INVALID]: 'Invalid request signature',

  [ErrorCode.SCHEMA_NOT_INSTALLED]: 'Schema not installed',
  [ErrorCode.SCHEMA_INCOMPATIBLE]: 'Schema version incompatible',
  [ErrorCode.DATABASE_ERROR]: 'Database error',
  [ErrorCode.CONFIG_ERROR]: 'Configuration error',
  [ErrorCode.EXTERNAL_SERVICE_ERROR]: 'External service error',
  [ErrorCode.INTERNAL_ERROR]: 'Internal server error',
  [ErrorCode.SERVICE_UNAVAILABLE]: 'Service unavailable',
  [ErrorCode.TIMEOUT]: 'Request timeout',
};

/**
 * 获取错误码对应的 HTTP 状态码
 */
export function getHttpStatus(code: ErrorCodeType): number {
  return ErrorCodeToHttpStatus[code] ?? 500;
}

/**
 * 获取错误码对应的默认消息
 */
export function getErrorMessage(code: ErrorCodeType): string {
  return ErrorMessages[code] ?? 'Unknown error';
}
