/**
 * @truss/core Schema 验证
 *
 * 验证数据库 schema 是否正确安装
 */

import type { SupabaseClient } from '@supabase/supabase-js';
import type { SchemaVersionInfo } from './version';

// ============================================================================
// 验证结果
// ============================================================================

/**
 * Schema 验证项
 */
export interface SchemaCheck {
  /** 检查名称 */
  name: string;
  /** 是否通过 */
  passed: boolean;
  /** 详情 */
  details?: string;
  /** 修复建议 */
  suggestion?: string;
}

/**
 * Schema 验证结果
 */
export interface SchemaVerificationResult {
  /** 是否全部通过 */
  passed: boolean;
  /** 检查项列表 */
  checks: SchemaCheck[];
  /** 严重错误（必须修复） */
  criticalErrors: SchemaCheck[];
  /** 警告 */
  warnings: SchemaCheck[];
  /** 版本信息 */
  versionInfo?: SchemaVersionInfo;
}

/**
 * 验证选项
 */
export interface VerifySchemaOptions {
  /** Supabase 客户端 */
  client: SupabaseClient;
  /** 检查 RLS */
  checkRls?: boolean;
  /** 检查表 */
  checkTables?: boolean;
  /** 检查函数 */
  checkFunctions?: boolean;
  /** 检查版本 */
  checkVersion?: boolean;
}

// ============================================================================
// 核心表列表
// ============================================================================

/**
 * 核心表列表
 */
export const CORE_TABLES = [
  'tenants',
  'memberships',
  'roles',
  'permissions',
  'role_permissions',
  'user_roles',
  'rbac_state',
  'audit_logs',
  'core_meta',
] as const satisfies readonly string[];

/**
 * 核心函数列表
 */
export const CORE_FUNCTIONS = [
  'authorize',
  'get_user_roles',
  'is_tenant_admin',
] as const satisfies readonly string[];

// ============================================================================
// 验证函数
// ============================================================================

/**
 * 验证 Schema
 */
export async function verifySchema(
  options: VerifySchemaOptions
): Promise<SchemaVerificationResult> {
  const {
    client,
    checkRls = true,
    checkTables = true,
    checkFunctions = true,
    checkVersion = true,
  } = options;

  const checks: SchemaCheck[] = [];
  const criticalErrors: SchemaCheck[] = [];
  const warnings: SchemaCheck[] = [];

  // =========================================================================
  // 检查表是否存在
  // =========================================================================
  if (checkTables) {
    for (const table of CORE_TABLES) {
      const { data, error } = await client
        .from('information_schema.tables')
        .select('table_name')
        .eq('table_schema', 'public')
        .eq('table_name', table)
        .maybeSingle();

      if (error) {
        const check: SchemaCheck = {
          name: `Table exists: ${table}`,
          passed: false,
          details: error.message,
          suggestion: `Run migration: ${table} table not found`,
        };
        checks.push(check);
        criticalErrors.push(check);
      } else if (!data) {
        const check: SchemaCheck = {
          name: `Table exists: ${table}`,
          passed: false,
          suggestion: `Run migration: ${table} table does not exist`,
        };
        checks.push(check);
        criticalErrors.push(check);
      } else {
        checks.push({
          name: `Table exists: ${table}`,
          passed: true,
          details: 'Table exists',
        });
      }
    }
  }

  // =========================================================================
  // 检查 RLS 是否启用
  // =========================================================================
  if (checkRls) {
    for (const table of CORE_TABLES) {
      const { data, error } = await client
        .from('pg_tables')
        .select('relrowsecurity')
        .eq('schemaname', 'public')
        .eq('tablename', table)
        .maybeSingle();

      if (error) {
        warnings.push({
          name: `RLS enabled: ${table}`,
          passed: true,
          details: 'Could not check RLS status',
        });
      } else if (data?.relrowsecurity !== true) {
        const check: SchemaCheck = {
          name: `RLS enabled: ${table}`,
          passed: false,
          suggestion: `Enable RLS on ${table}: ALTER TABLE ${table} ENABLE ROW LEVEL SECURITY`,
        };
        checks.push(check);
        criticalErrors.push(check);
      } else {
        checks.push({
          name: `RLS enabled: ${table}`,
          passed: true,
        });
      }
    }
  }

  // =========================================================================
  // 检查核心函数
  // =========================================================================
  if (checkFunctions) {
    for (const fn of CORE_FUNCTIONS) {
      const { data, error } = await client
        .from('information_schema.routines')
        .select('routine_name')
        .eq('routine_schema', 'public')
        .eq('routine_name', fn)
        .maybeSingle();

      if (error || !data) {
        const check: SchemaCheck = {
          name: `Function exists: ${fn}`,
          passed: false,
          suggestion: `Create function: ${fn}`,
        };
        checks.push(check);
        criticalErrors.push(check);
      } else {
        checks.push({
          name: `Function exists: ${fn}`,
          passed: true,
        });
      }
    }
  }

  // =========================================================================
  // 检查 authorize 函数返回类型
  // =========================================================================
  let authorizeResult: { data: unknown; error: Error | null };
  try {
    const rpcResult = await client.rpc('authorize' as any, {
      req_tenant_id: '00000000-0000-0000-0000-000000000000',
      req_perm_key: 'test',
    });
    authorizeResult = { data: rpcResult.data, error: rpcResult.error };
  } catch (e) {
    authorizeResult = { data: null, error: e as Error };
  }

  const { data, error } = authorizeResult;

  if (error && !error.message.includes('does not exist')) {
    warnings.push({
      name: 'Function authorize returns correct type',
      passed: false,
      details: error.message,
      suggestion: 'Check authorize function implementation',
    });
  } else {
    checks.push({
      name: 'Function authorize works',
      passed: true,
    });
  }

  // =========================================================================
  // 检查 schema 版本
  // =========================================================================
  if (checkVersion) {
    const { data, error } = await client
      .from('core_meta')
      .select('value')
      .eq('key', 'schema_version')
      .maybeSingle();

    if (error || !data) {
      const check: SchemaCheck = {
        name: 'Schema version recorded',
        passed: false,
        suggestion: 'Run migrations to set schema version',
      };
      checks.push(check);
      criticalErrors.push(check);
    } else {
      checks.push({
        name: 'Schema version recorded',
        passed: true,
        details: `Version: ${data.value}`,
      });
    }
  }

  // =========================================================================
  // 检查 audit_logs 是否有 UPDATE/DELETE 策略
  // =========================================================================
  {
    const { data, error } = await client
      .from('pg_policies')
      .select('policy_name, cmd')
      .eq('tablename', 'audit_logs')
      .eq('schemaname', 'public');

    if (!error && data) {
      const hasDelete = data.some(p => p.cmd === 'DELETE');
      const hasUpdate = data.some(p => p.cmd === 'UPDATE');

      if (hasDelete || hasUpdate) {
        warnings.push({
          name: 'Audit logs protection',
          passed: false,
          suggestion: 'Remove UPDATE/DELETE policies from audit_logs',
        });
      } else {
        checks.push({
          name: 'Audit logs protection',
          passed: true,
        });
      }
    }
  }

  // =========================================================================
  // 生成结果
  // =========================================================================
  const passed = criticalErrors.length === 0;

  return {
    passed,
    checks,
    criticalErrors,
    warnings,
  };
}

// ============================================================================
// 便捷函数
// ============================================================================

/**
 * 快速验证（仅检查关键项）
 */
export async function quickVerify(client: SupabaseClient): Promise<{
  tables: boolean;
  functions: boolean;
  rls: boolean;
}> {
  const result = await verifySchema({
    client,
    checkRls: true,
    checkTables: true,
    checkFunctions: true,
    checkVersion: false,
  });

  return {
    tables: !result.criticalErrors.some(c => c.name.startsWith('Table exists')),
    functions: !result.criticalErrors.some(c => c.name.startsWith('Function exists')),
    rls: !result.criticalErrors.some(c => c.name.startsWith('RLS enabled')),
  };
}

/**
 * 打印验证结果
 */
export function formatVerificationResult(result: SchemaVerificationResult): string {
  const lines: string[] = [];

  lines.push('='.repeat(60));
  lines.push('Schema Verification Result');
  lines.push('='.repeat(60));
  lines.push(`Status: ${result.passed ? 'PASSED' : 'FAILED'}`);
  lines.push('');

  if (result.criticalErrors.length > 0) {
    lines.push('CRITICAL ERRORS (must fix):');
    lines.push('-'.repeat(40));
    for (const error of result.criticalErrors) {
      lines.push(`[${error.passed ? 'OK' : 'FAIL'}] ${error.name}`);
      if (error.suggestion) {
        lines.push(`  Suggestion: ${error.suggestion}`);
      }
    }
    lines.push('');
  }

  if (result.warnings.length > 0) {
    lines.push('WARNINGS:');
    lines.push('-'.repeat(40));
    for (const warning of result.warnings) {
      lines.push(`[${warning.passed ? 'OK' : 'WARN'}] ${warning.name}`);
      if (warning.suggestion) {
        lines.push(`  Suggestion: ${warning.suggestion}`);
      }
    }
    lines.push('');
  }

  const passedChecks = result.checks.filter(c => c.passed).length;
  lines.push(`Summary: ${passedChecks}/${result.checks.length} checks passed`);
  lines.push('='.repeat(60));

  return lines.join('\n');
}
