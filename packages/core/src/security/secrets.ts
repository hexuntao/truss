/**
 * 密钥管理工具
 *
 * ⚠️ 安全警告：
 * - Service Role Key 一旦泄露可绕过 RLS，是最高风险资产
 * - 建议使用 Secret Manager（如 AWS Secrets Manager、Vault）
 * - 建议实施密钥轮换策略
 */

/**
 * 从环境变量获取密钥
 *
 * @param name - 环境变量名
 * @param required - 是否必须存在
 */
export function getSecretFromEnv(
  name: string,
  required: boolean = false,
): string | undefined {
  const value = process.env[name];

  if (required && !value) {
    throw new Error(
      `Required secret "${name}" not found in environment variables. ` +
        'Ensure it is set before starting the application.',
    );
  }

  return value;
}

/**
 * 验证密钥强度
 *
 * @param secret - 密钥
 * @param minLength - 最小长度，默认 32
 */
export function validateSecretStrength(
  secret: string,
  minLength: number = 32,
): { valid: boolean; issues: string[] } {
  const issues: string[] = [];

  if (secret.length < minLength) {
    issues.push(
      `Secret length (${secret.length}) is less than minimum (${minLength})`,
    );
  }

  // 检查是否包含常见弱密钥模式
  const weakPatterns = [
    /^[a-z]+$/i, // 纯字母
    /^[0-9]+$/, // 纯数字
    /^(.)\1+$/, // 重复字符
    /^(password|secret|key|test|demo)/i, // 常见弱前缀
  ];

  for (const pattern of weakPatterns) {
    if (pattern.test(secret)) {
      issues.push('Secret matches a weak pattern');
      break;
    }
  }

  return {
    valid: issues.length === 0,
    issues,
  };
}

/**
 * 生成随机密钥（用于开发/测试）
 *
 * ⚠️ 警告：生产环境应使用专业的密钥管理服务生成
 */
export function generateRandomSecret(length: number = 64): string {
  const chars =
    'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789!@#$%^&*';
  const bytes = new Uint8Array(length);
  crypto.getRandomValues(bytes);

  return Array.from(bytes)
    .map(b => chars[b % chars.length])
    .join('');
}

/**
 * 掩码显示密钥（用于日志）
 */
export function maskSecret(secret: string): string {
  if (secret.length <= 8) {
    return '********';
  }
  return secret.slice(0, 4) + '****' + secret.slice(-4);
}
