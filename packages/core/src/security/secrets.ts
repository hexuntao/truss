/**
 * @truss/core Secrets 管理
 *
 * 服务角色 Key 治理和环境变量管理
 */

import type { Context } from 'hono';

// ============================================================================
// Secrets 配置
// ============================================================================

/**
 * Secrets 配置
 */
export interface SecretsConfig {
  /** 服务角色 Key（绕过 RLS） */
  serviceRoleKey?: string;
  /** 内部调用 HMAC Secret */
  internalSecret?: string;
  /** JWT Secret（用于验证 JWT） */
  jwtSecret?: string;
}

// ============================================================================
// Secrets 管理器
// ============================================================================

/**
 * Secrets 管理器
 */
export class SecretsManager {
  private serviceRoleKey: string | undefined;
  private internalSecret: string | undefined;
  private jwtSecret: string | undefined;

  constructor(config?: SecretsConfig) {
    this.serviceRoleKey = config?.serviceRoleKey || process.env.SUPABASE_SERVICE_ROLE_KEY;
    this.internalSecret = config?.internalSecret || process.env.INTERNAL_SECRET;
    this.jwtSecret = config?.jwtSecret || process.env.JWT_SECRET;
  }

  /**
   * 检查服务角色 Key 是否配置
   */
  hasServiceRoleKey(): boolean {
    return !!this.serviceRoleKey;
  }

  /**
   * 获取服务角色 Key
   */
  getServiceRoleKey(): string | null {
    return this.serviceRoleKey || null;
  }

  /**
   * 检查内部 Secret 是否配置
   */
  hasInternalSecret(): boolean {
    return !!this.internalSecret;
  }

  /**
   * 获取内部 Secret
   */
  getInternalSecret(): string | null {
    return this.internalSecret || null;
  }

  /**
   * 检查 JWT Secret 是否配置
   */
  hasJwtSecret(): boolean {
    return !!this.jwtSecret;
  }

  /**
   * 获取 JWT Secret
   */
  getJwtSecret(): string | null {
    return this.jwtSecret || null;
  }

  /**
   * 获取所有配置的 Secrets
   */
  getConfigured(): {
    serviceRoleKey: boolean;
    internalSecret: boolean;
    jwtSecret: boolean;
  } {
    return {
      serviceRoleKey: this.hasServiceRoleKey(),
      internalSecret: this.hasInternalSecret(),
      jwtSecret: this.hasJwtSecret(),
    };
  }

  /**
   * 验证配置完整性
   */
  validate(): {
    valid: boolean;
    missing: string[];
  } {
    const missing: string[] = [];

    if (!this.hasServiceRoleKey()) {
      missing.push('serviceRoleKey (required for schema verification)');
    }

    return {
      valid: missing.length === 0,
      missing,
    };
  }
}

// ============================================================================
// Secrets 从 Context 获取
// ============================================================================

/**
 * 从 Context 获取 Secrets
 */
export function getSecretsFromContext(c: Context): SecretsConfig {
  const opts = c.get('truss_opts') as any;

  return {
    serviceRoleKey: opts?.supabaseServiceRoleKey || process.env.SUPABASE_SERVICE_ROLE_KEY,
    internalSecret: opts?.internalSecret || process.env.INTERNAL_SECRET,
    jwtSecret: opts?.jwtSecret || process.env.JWT_SECRET,
  };
}

// ============================================================================
// Secrets 验证工具
// ============================================================================

/**
 * Secrets 配置验证结果
 */
export interface SecretsValidationResult {
  valid: boolean;
  configured: {
    serviceRoleKey: boolean;
    internalSecret: boolean;
  };
  warnings: string[];
  errors: string[];
}

/**
 * 验证 Secrets 配置
 */
export function validateSecrets(config: SecretsConfig): SecretsValidationResult {
  const warnings: string[] = [];
  const errors: string[] = [];

  const configured = {
    serviceRoleKey: !!config.serviceRoleKey,
    internalSecret: !!config.internalSecret,
  };

  // Service Role Key 警告
  if (!configured.serviceRoleKey) {
    errors.push('Service Role Key not configured (required for schema verification)');
  }

  // Internal Secret 警告
  if (!configured.internalSecret) {
    warnings.push('Internal Secret not configured (INTERNAL_ONLY routes will fail)');
  }

  return {
    valid: configured.serviceRoleKey,
    configured,
    warnings,
    errors,
  };
}

// ============================================================================
// Secrets 安全建议
// ============================================================================

/**
 * Secrets 安全建议
 */
export const SECURITY_RECOMMENDATIONS = [
  '使用 Secret Manager（如 AWS Secrets Manager、HashiCorp Vault）管理 secrets',
  '定期轮换 service_role key（建议每 90 天）',
  '不要将 secrets 提交到代码仓库',
  '使用环境变量或 Secret Manager 注入 secrets',
  '生产环境禁用 internalSecret 的默认值',
  '监控 service_role key 的使用情况（通过审计日志）',
  '使用最小权限原则配置 RLS',
  '不要在客户端暴露 service_role key',
];

// ============================================================================
// Secrets 检查中间件
// ============================================================================

/**
 * 创建 Secrets 检查中间件
 */
export function createSecretsCheckMiddleware(
  requiredSecrets: Array<'serviceRoleKey' | 'internalSecret'> = ['serviceRoleKey']
) {
  return async function secretsCheckMiddleware(
    c: Context,
    next: () => Promise<void>
  ): Promise<void> {
    const secrets = getSecretsFromContext(c);

    const errors: string[] = [];

    if (requiredSecrets.includes('serviceRoleKey') && !secrets.serviceRoleKey) {
      errors.push('Service Role Key not configured');
    }

    if (requiredSecrets.includes('internalSecret') && !secrets.internalSecret) {
      errors.push('Internal Secret not configured');
    }

    if (errors.length > 0) {
      c.status(500);
      c.json({
        code: 1003,
        message: 'Configuration error',
        data: { errors },
        traceId: c.get('truss_trace_id'),
      });
      return;
    }

    await next();
  };
}
