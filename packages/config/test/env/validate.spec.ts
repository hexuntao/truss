import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { appEnvSchema, supabaseEnvSchema } from '../../src/env/schema';
import {
  isDevelopment,
  isProduction,
  isTest,
  validateEnv,
  validateEnvOrThrow,
  validateSupabaseEnv,
} from '../../src/env/validate';

describe('Environment Validation', () => {
  const originalEnv = process.env;

  beforeEach(() => {
    process.env = { ...originalEnv };
  });

  afterEach(() => {
    process.env = originalEnv;
  });

  describe('validateEnv', () => {
    it('should validate valid Supabase env', () => {
      const env = {
        SUPABASE_URL: 'https://test.supabase.co',
        SUPABASE_ANON_KEY: 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.test-anon-key',
      };

      const result = validateEnv(supabaseEnvSchema, env);

      expect(result.success).toBe(true);
      expect(result.data).toEqual(env);
    });

    it('should fail for invalid URL', () => {
      const env = {
        SUPABASE_URL: 'not-a-url',
        SUPABASE_ANON_KEY: 'valid-key-with-sufficient-length',
      };

      const result = validateEnv(supabaseEnvSchema, env);

      expect(result.success).toBe(false);
      expect(result.errors).toBeDefined();
      expect(result.errors!.some(e => e.key === 'SUPABASE_URL')).toBe(true);
    });

    it('should fail for missing required fields', () => {
      const env = {
        SUPABASE_URL: 'https://test.supabase.co',
      };

      const result = validateEnv(supabaseEnvSchema, env);

      expect(result.success).toBe(false);
      expect(result.errors!.some(e => e.key === 'SUPABASE_ANON_KEY')).toBe(
        true,
      );
    });

    it('should apply default values', () => {
      const env = {};

      const result = validateEnv(appEnvSchema, env);

      expect(result.success).toBe(true);
      expect(result.data?.NODE_ENV).toBe('development');
      expect(result.data?.PORT).toBe(3000);
    });
  });

  describe('validateEnvOrThrow', () => {
    it('should return data for valid env', () => {
      const env = {
        SUPABASE_URL: 'https://test.supabase.co',
        SUPABASE_ANON_KEY: 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.test-anon-key',
      };

      const data = validateEnvOrThrow(supabaseEnvSchema, env);

      expect(data).toEqual(env);
    });

    it('should throw for invalid env', () => {
      const env = {
        SUPABASE_URL: 'not-a-url',
      };

      expect(() => validateEnvOrThrow(supabaseEnvSchema, env)).toThrow(
        'Environment validation failed',
      );
    });
  });

  describe('environment helpers', () => {
    it('should detect production', () => {
      process.env.NODE_ENV = 'production';
      expect(isProduction()).toBe(true);
      expect(isDevelopment()).toBe(false);
      expect(isTest()).toBe(false);
    });

    it('should detect development', () => {
      process.env.NODE_ENV = 'development';
      expect(isProduction()).toBe(false);
      expect(isDevelopment()).toBe(true);
      expect(isTest()).toBe(false);
    });

    it('should detect test', () => {
      process.env.NODE_ENV = 'test';
      expect(isProduction()).toBe(false);
      expect(isDevelopment()).toBe(false);
      expect(isTest()).toBe(true);
    });
  });
});
