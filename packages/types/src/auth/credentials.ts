/**
 * 认证凭证类型
 */

/**
 * 邮箱密码凭证
 */
export interface EmailPasswordCredentials {
  email: string;
  password: string;
}

/**
 * 手机号密码凭证
 */
export interface PhonePasswordCredentials {
  phone: string;
  password: string;
}

/**
 * 手机号验证码凭证
 */
export interface PhoneOtpCredentials {
  phone: string;
  token: string;
}

/**
 * 邮箱验证码凭证
 */
export interface EmailOtpCredentials {
  email: string;
  token: string;
}

/**
 * OAuth 凭证
 */
export interface OAuthCredentials {
  provider: 'google' | 'github' | 'azure' | 'apple' | 'facebook';
  accessToken?: string;
  idToken?: string;
  redirectTo?: string;
}

/**
 * SAML 凭证
 */
export interface SamlCredentials {
  samlResponse: string;
  relayState?: string;
}

/**
 * Magic Link 凭证
 */
export interface MagicLinkCredentials {
  email: string;
  redirectTo?: string;
}

/**
 * 刷新令牌凭证
 */
export interface RefreshTokenCredentials {
  refreshToken: string;
}

/**
 * 注册数据
 */
export interface SignUpData {
  email: string;
  password: string;
  name?: string;
  phone?: string;
  metadata?: Record<string, unknown>;
  redirectTo?: string;
}

/**
 * 密码重置请求
 */
export interface PasswordResetRequest {
  email: string;
  redirectTo?: string;
}

/**
 * 密码更新请求
 */
export interface PasswordUpdateRequest {
  currentPassword?: string;
  newPassword: string;
}

/**
 * 邮箱更新请求
 */
export interface EmailUpdateRequest {
  email: string;
  redirectTo?: string;
}

/**
 * 多因素认证设置
 */
export interface MfaSetup {
  type: 'totp' | 'sms' | 'email';
  secret?: string;
  qrCode?: string;
  backupCodes?: string[];
}

/**
 * 多因素认证验证
 */
export interface MfaVerification {
  factorId: string;
  code: string;
}

/**
 * 认证响应
 */
export interface AuthResponse {
  user: {
    id: string;
    email?: string;
    phone?: string;
  } | null;
  session: {
    accessToken: string;
    refreshToken: string;
    expiresIn: number;
    expiresAt: number;
  } | null;
  error?: {
    message: string;
    status?: number;
  };
}
