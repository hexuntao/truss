import { z } from 'zod';

/**
 * Supabase 环境变量 Schema
 */
export const supabaseEnvSchema = z.object({
  SUPABASE_URL: z
    .string()
    .url('SUPABASE_URL must be a valid URL')
    .refine(
      url => url.includes('supabase'),
      'SUPABASE_URL should be a Supabase project URL',
    ),
  SUPABASE_ANON_KEY: z.string().min(30, 'SUPABASE_ANON_KEY seems too short'),
  SUPABASE_SERVICE_ROLE_KEY: z
    .string()
    .min(30, 'SUPABASE_SERVICE_ROLE_KEY seems too short')
    .optional(),
});

/**
 * 应用基础环境变量 Schema
 */
export const appEnvSchema = z.object({
  NODE_ENV: z
    .enum(['development', 'test', 'production'])
    .default('development'),
  PORT: z
    .string()
    .regex(/^\d+$/, 'PORT must be a number')
    .transform(Number)
    .default('3000'),
  HOST: z.string().default('0.0.0.0'),
  LOG_LEVEL: z.enum(['debug', 'info', 'warn', 'error']).default('info'),
});

/**
 * 安全相关环境变量 Schema
 */
export const securityEnvSchema = z.object({
  INTERNAL_HMAC_SECRET: z
    .string()
    .min(32, 'INTERNAL_HMAC_SECRET must be at least 32 characters')
    .optional(),
  JWT_SECRET: z
    .string()
    .min(32, 'JWT_SECRET must be at least 32 characters')
    .optional(),
  ENCRYPTION_KEY: z
    .string()
    .length(64, 'ENCRYPTION_KEY must be 64 hex characters (32 bytes)')
    .regex(/^[a-f0-9]+$/i, 'ENCRYPTION_KEY must be hex encoded')
    .optional(),
});

/**
 * 外部服务环境变量 Schema
 */
export const externalServicesEnvSchema = z.object({
  REDIS_URL: z.string().url().optional(),
  STRIPE_SECRET_KEY: z
    .string()
    .startsWith('sk_', 'STRIPE_SECRET_KEY must start with sk_')
    .optional(),
  STRIPE_WEBHOOK_SECRET: z
    .string()
    .startsWith('whsec_', 'STRIPE_WEBHOOK_SECRET must start with whsec_')
    .optional(),
  RESEND_API_KEY: z
    .string()
    .startsWith('re_', 'RESEND_API_KEY must start with re_')
    .optional(),
  SENTRY_DSN: z.string().url().optional(),
});

/**
 * 完整 Truss 环境变量 Schema
 */
export const trussEnvSchema = z.object({
  ...appEnvSchema.shape,
  ...supabaseEnvSchema.shape,
  ...securityEnvSchema.shape,
  ...externalServicesEnvSchema.shape,
});

/**
 * 类型导出
 */
export type SupabaseEnv = z.infer<typeof supabaseEnvSchema>;
export type AppEnv = z.infer<typeof appEnvSchema>;
export type SecurityEnv = z.infer<typeof securityEnvSchema>;
export type ExternalServicesEnv = z.infer<typeof externalServicesEnvSchema>;
export type TrussEnv = z.infer<typeof trussEnvSchema>;
