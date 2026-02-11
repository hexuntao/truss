/**
 * @truss/core CLI: schema verify
 *
 * 验证数据库 schema 是否正确安装
 */

import { createClient } from '@supabase/supabase-js';
import {
  CORE_FUNCTIONS,
  CORE_TABLES,
  formatVerificationResult,
  verifySchema,
} from '../../schema/verify';

// ============================================================================
// 命令实现
// ============================================================================

export interface VerifyOptions {
  dbUrl?: string;
  supabaseUrl?: string;
  supabaseKey?: string;
  json: boolean;
}

/**
 * Verify 命令
 */
export async function verifyCommand(options: VerifyOptions): Promise<void> {
  const { dbUrl, supabaseUrl, supabaseKey, json } = options;

  // 获取连接信息
  const connectionUrl = dbUrl || process.env.POSTGRES_URL || process.env.DATABASE_URL;

  let client: any;

  if (connectionUrl) {
    // 直接使用数据库 URL
    client = createClient(connectionUrl.replace('/5432/', '/5433/'), '', {
      auth: {
        autoRefreshToken: false,
        persistSession: false,
      },
    });
  } else if (supabaseUrl && supabaseKey) {
    // 使用 Supabase URL 和 key
    client = createClient(supabaseUrl, supabaseKey);
  } else {
    console.error('Error: Database connection not configured');
    console.error('');
    console.error('Please provide one of:');
    console.error('  --db-url <POSTGRES_URL>');
    console.error('  --supabase-url <url> --supabase-key <key>');
    console.error('');
    console.error('Or set environment variables:');
    console.error('  POSTGRES_URL');
    console.error('  DATABASE_URL');
    process.exit(1);
  }

  console.log('='.repeat(60));
  console.log('Truss Core Schema Verify');
  console.log('='.repeat(60));
  console.log('');

  // 执行验证
  const result = await verifySchema({
    client,
    checkRls: true,
    checkTables: true,
    checkFunctions: true,
    checkVersion: true,
  });

  // 输出结果
  if (json) {
    console.log(
      JSON.stringify(
        {
          passed: result.passed,
          checks: result.checks.length,
          criticalErrors: result.criticalErrors.length,
          warnings: result.warnings.length,
          details: result.checks,
        },
        null,
        2
      )
    );
  } else {
    console.log(formatVerificationResult(result));
  }

  console.log('');

  if (result.passed) {
    console.log('Schema verification PASSED');
  } else {
    console.log('Schema verification FAILED');
    console.log('');
    console.log('To fix:');
    console.log('  1. Run: truss-core schema extract');
    console.log('  2. Apply migrations: supabase db push');
    console.log('  3. Run seeds: psql -f supabase/seed/001_permissions.sql');
    console.log('  4. Verify again: truss-core schema verify --db-url <POSTGRES_URL>');
  }

  process.exit(result.passed ? 0 : 1);
}

// ============================================================================
// 批量验证函数（供其他模块使用）
// ============================================================================

/**
 * 快速验证并返回布尔值
 */
export async function quickSchemaVerify(
  dbUrl: string,
  required: 'core' | 'full' = 'core'
): Promise<boolean> {
  const client = createClient(dbUrl.replace('/5432/', '/5433/'), '', {
    auth: {
      autoRefreshToken: false,
      persistSession: false,
    },
  });

  const result = await verifySchema({
    client,
    checkRls: true,
    checkTables: true,
    checkFunctions: true,
    checkVersion: required === 'full',
  });

  return result.passed;
}

/**
 * 验证表是否存在
 */
export async function verifyTablesExist(
  client: any,
  tables: readonly string[] = CORE_TABLES
): Promise<{ exists: string[]; missing: string[] }> {
  const exists: string[] = [];
  const missing: string[] = [];

  for (const table of tables) {
    const { data, error } = await client
      .from('information_schema.tables')
      .select('table_name')
      .eq('table_schema', 'public')
      .eq('table_name', table)
      .maybeSingle();

    if (!error && data) {
      exists.push(table);
    } else {
      missing.push(table);
    }
  }

  return { exists, missing };
}

/**
 * 验证函数是否存在
 */
export async function verifyFunctionsExist(
  client: any,
  functions: readonly string[] = CORE_FUNCTIONS
): Promise<{ exists: string[]; missing: string[] }> {
  const exists: string[] = [];
  const missing: string[] = [];

  for (const fn of functions) {
    const { data, error } = await client
      .from('information_schema.routines')
      .select('routine_name')
      .eq('routine_schema', 'public')
      .eq('routine_name', fn)
      .maybeSingle();

    if (!error && data) {
      exists.push(fn);
    } else {
      missing.push(fn);
    }
  }

  return { exists, missing };
}
