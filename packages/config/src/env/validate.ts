import { type ZodError, type ZodSchema, z } from 'zod';
import {
  type AppEnv,
  appEnvSchema,
  type SecurityEnv,
  type SupabaseEnv,
  securityEnvSchema,
  supabaseEnvSchema,
  type TrussEnv,
  trussEnvSchema,
} from './schema.js';

/**
 * 环境变量验证结果
 */
export interface EnvValidationResult<T> {
  success: boolean;
  data?: T;
  errors?: EnvValidationError[];
}

/**
 * 环境变量验证错误
 */
export interface EnvValidationError {
  key: string;
  message: string;
  received?: unknown;
}

/**
 * 格式化 Zod 错误为友好格式
 */
function formatZodErrors(error: ZodError): EnvValidationError[] {
  return error.errors.map(err => ({
    key: err.path.join('.') || 'unknown',
    message: err.message,
    received: 'received' in err ? err.received : undefined,
  }));
}

/**
 * 验证环境变量
 *
 * @param schema - Zod schema
 * @param env - 环境变量对象，默认 process.env
 * @returns 验证结果
 *
 * @example
 * ```typescript
 * const result = validateEnv(supabaseEnvSchema);
 * if (!result.success) {
 *   console.error('Environment validation failed:', result.errors);
 *   process.exit(1);
 * }
 * const env = result.data;
 * ```
 */
export function validateEnv<T>(
  schema: ZodSchema<T>,
  env: Record<string, string | undefined> = process.env,
): EnvValidationResult<T> {
  const result = schema.safeParse(env);

  if (result.success) {
    return {
      success: true,
      data: result.data,
    };
  }

  return {
    success: false,
    errors: formatZodErrors(result.error),
  };
}

/**
 * 验证环境变量，失败时抛出错误
 *
 * @param schema - Zod schema
 * @param env - 环境变量对象
 * @returns 验证后的环境变量
 * @throws Error 如果验证失败
 *
 * @example
 * ```typescript
 * // 在应用启动时
 * const env = validateEnvOrThrow(supabaseEnvSchema);
 * ```
 */
export function validateEnvOrThrow<T>(
  schema: ZodSchema<T>,
  env: Record<string, string | undefined> = process.env,
): T {
  const result = validateEnv(schema, env);

  if (!result.success) {
    const errorMessages = result
      .errors!.map(e => `  - ${e.key}: ${e.message}`)
      .join('\n');

    throw new Error(
      `Environment validation failed:\n${errorMessages}\n\n` +
        'Please check your .env file or environment variables.',
    );
  }

  return result.data!;
}

/**
 * 验证 Supabase 环境变量
 */
export function validateSupabaseEnv(
  env?: Record<string, string | undefined>,
): EnvValidationResult<SupabaseEnv> {
  return validateEnv(supabaseEnvSchema, env);
}

/**
 * 验证应用基础环境变量
 */
export function validateAppEnv(
  env?: Record<string, string | undefined>,
): EnvValidationResult<AppEnv> {
  return validateEnv(appEnvSchema, env);
}

/**
 * 验证安全相关环境变量
 */
export function validateSecurityEnv(
  env?: Record<string, string | undefined>,
): EnvValidationResult<SecurityEnv> {
  return validateEnv(securityEnvSchema, env);
}

/**
 * 验证完整 Truss 环境变量
 */
export function validateTrussEnv(
  env?: Record<string, string | undefined>,
): EnvValidationResult<TrussEnv> {
  return validateEnv(trussEnvSchema, env);
}

/**
 * 创建类型安全的环境变量访问器
 *
 * @example
 * ```typescript
 * const env = createEnvAccessor(supabaseEnvSchema);
 * console.log(env.SUPABASE_URL); // 类型安全
 * ```
 */
export function createEnvAccessor<T extends Record<string, unknown>>(
  schema: ZodSchema<T>,
  env?: Record<string, string | undefined>,
): T {
  return validateEnvOrThrow(schema, env);
}

/**
 * 检查是否为生产环境
 */
export function isProduction(): boolean {
  return process.env.NODE_ENV === 'production';
}

/**
 * 检查是否为开发环境
 */
export function isDevelopment(): boolean {
  return process.env.NODE_ENV === 'development';
}

/**
 * 检查是否为测试环境
 */
export function isTest(): boolean {
  return process.env.NODE_ENV === 'test';
}

/**
 * 获取当前环境名称
 */
export function getEnvironment(): 'development' | 'test' | 'production' {
  const env = process.env.NODE_ENV;
  if (env === 'production') return 'production';
  if (env === 'test') return 'test';
  return 'development';
}
