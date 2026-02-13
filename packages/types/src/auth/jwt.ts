/**
 * JWT 相关类型
 */

/**
 * JWT Header
 */
export interface JwtHeader {
  alg: 'HS256' | 'HS384' | 'HS512' | 'RS256' | 'RS384' | 'RS512';
  typ: 'JWT';
  kid?: string;
}

/**
 * Supabase JWT Payload
 */
export interface SupabaseJwtPayload {
  /** Subject (user ID) */
  sub: string;
  /** Audience */
  aud: string;
  /** Expiration time */
  exp: number;
  /** Issued at */
  iat: number;
  /** Email */
  email?: string;
  /** Phone */
  phone?: string;
  /** Role (usually 'authenticated') */
  role?: string;
  /** App metadata (admin only) */
  app_metadata?: Record<string, unknown>;
  /** User metadata (user editable) */
  user_metadata?: Record<string, unknown>;
  /** Session ID */
  session_id?: string;
  /** Authentication method */
  amr?: Array<{ method: string; timestamp: number }>;
}

/**
 * 自定义 JWT Claims
 */
export interface CustomJwtClaims {
  /** 租户 ID */
  tenant_id?: string;
  /** 权限列表 */
  permissions?: string[];
  /** 角色列表 */
  roles?: string[];
  /** 是否平台管理员 */
  is_platform_admin?: boolean;
}

/**
 * 完整 JWT Payload
 */
export interface JwtPayload extends SupabaseJwtPayload {
  app_metadata?: CustomJwtClaims & Record<string, unknown>;
}

/**
 * JWT 验证选项
 */
export interface JwtVerifyOptions {
  /** 验证 audience */
  audience?: string | string[];
  /** 验证 issuer */
  issuer?: string;
  /** 时钟容差（秒） */
  clockTolerance?: number;
  /** 允许的最大年龄（秒） */
  maxAge?: number;
}

/**
 * JWT 验证结果
 */
export interface JwtVerifyResult {
  valid: boolean;
  payload?: JwtPayload;
  error?: string;
  expired?: boolean;
}

/**
 * 从 JWT Payload 提取用户 ID
 */
export function getUserIdFromJwt(payload: JwtPayload): string {
  return payload.sub;
}

/**
 * 从 JWT Payload 提取租户 ID
 */
export function getTenantIdFromJwt(payload: JwtPayload): string | null {
  return payload.app_metadata?.tenant_id ?? null;
}

/**
 * 检查 JWT 是否过期
 */
export function isJwtExpired(
  payload: JwtPayload,
  clockTolerance: number = 0,
): boolean {
  const now = Math.floor(Date.now() / 1000);
  return payload.exp < now - clockTolerance;
}
