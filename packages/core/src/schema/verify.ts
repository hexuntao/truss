import type { SupabaseClient } from '@supabase/supabase-js';
import {
  EXPECTED_SCHEMA_VERSION,
  MIN_SCHEMA_VERSION,
  compareSchemaVersion,
  formatVersionMessage,
} from './version.js';
import { coreFail } from '../errors/helpers.js';

/**
 * Schema 验证结果
 */
export interface SchemaVerifyResult {
  valid: boolean;
  schemaVersion: number | null;
  versionStatus: 'compatible' | 'needs_upgrade' | 'incompatible' | 'unknown';
  checks: SchemaCheck[];
  errors: string[];
  warnings: string[];
}

/**
 * 单项检查结果
 */
export interface SchemaCheck {
  name: string;
  passed: boolean;
  message: string;
  critical: boolean;
}

/**
 * 必须存在的表
 */
const REQUIRED_TABLES = [
  'tenants',
  'memberships',
  'roles',
  'permissions',
  'role_permissions',
  'user_roles',
  'audit_logs',
  'core_meta',
  'rbac_state',
];

/**
 * 必须启用 RLS 的表
 */
const RLS_REQUIRED_TABLES = [
  'tenants',
  'memberships',
  'roles',
  'permissions',
  'role_permissions',
  'user_roles',
  'audit_logs',
  'rbac_state',
];

/**
 * 验证 Schema 是否已正确安装
 *
 * ⚠️ 此方法需要 service role 权限
 */
export async function verifySchema(
  client: SupabaseClient,
): Promise<SchemaVerifyResult> {
  const checks: SchemaCheck[] = [];
  const errors: string[] = [];
  const warnings: string[] = [];

  // 1. 检查 schema 版本
  let schemaVersion: number | null = null;
  try {
    const { data, error } = await client
      .from('core_meta')
      .select('value')
      .eq('key', 'schema_version')
      .single();

    if (!error && data) {
      schemaVersion = parseInt(data.value, 10);
      checks.push({
        name: 'schema_version',
        passed: true,
        message: `Schema version: ${schemaVersion}`,
        critical: true,
      });
    } else {
      checks.push({
        name: 'schema_version',
        passed: false,
        message: 'core_meta.schema_version not found',
        critical: true,
      });
      errors.push('Schema version not found. Run migrations first.');
    }
  } catch (e) {
    checks.push({
      name: 'schema_version',
      passed: false,
      message: `Failed to check schema version: ${e}`,
      critical: true,
    });
    errors.push('Cannot access core_meta table');
  }

  const versionStatus = compareSchemaVersion(schemaVersion);
  if (versionStatus === 'incompatible') {
    errors.push(formatVersionMessage(versionStatus, schemaVersion));
  } else if (versionStatus === 'needs_upgrade') {
    warnings.push(formatVersionMessage(versionStatus, schemaVersion));
  }

  // 2. 检查必需的表
  for (const table of REQUIRED_TABLES) {
    try {
      const { error } = await client.from(table).select('*').limit(0);

      if (error) {
        checks.push({
          name: `table_${table}`,
          passed: false,
          message: `Table "${table}" not accessible: ${error.message}`,
          critical: true,
        });
        errors.push(`Required table "${table}" is missing or inaccessible`);
      } else {
        checks.push({
          name: `table_${table}`,
          passed: true,
          message: `Table "${table}" exists`,
          critical: true,
        });
      }
    } catch (e) {
      checks.push({
        name: `table_${table}`,
        passed: false,
        message: `Error checking table "${table}": ${e}`,
        critical: true,
      });
    }
  }

  // 3. 检查 RLS 状态
  try {
    const { data: rlsData, error: rlsError } = await client.rpc(
      'check_rls_enabled',
      {
        table_names: RLS_REQUIRED_TABLES,
      },
    );

    if (rlsError) {
      // 如果 RPC 不存在，尝试直接查询
      warnings.push(
        'check_rls_enabled RPC not found. RLS verification skipped.',
      );
    } else if (Array.isArray(rlsData)) {
      for (const row of rlsData) {
        const passed = row.rls_enabled === true;
        checks.push({
          name: `rls_${row.table_name}`,
          passed,
          message: passed
            ? `RLS enabled on "${row.table_name}"`
            : `RLS NOT enabled on "${row.table_name}"`,
          critical: true,
        });
        if (!passed) {
          errors.push(`RLS must be enabled on table "${row.table_name}"`);
        }
      }
    }
  } catch {
    // RLS 检查失败不阻止启动，但记录警告
    warnings.push(
      'Could not verify RLS status. Ensure RLS is enabled manually.',
    );
  }

  // 4. 检查 authorize 函数
  try {
    // 尝试调用 authorize 函数（预期返回 false，因为参数无效）
    const { error } = await client.rpc('authorize', {
      req_tenant_id: '00000000-0000-0000-0000-000000000000',
      req_perm_key: '__test__',
    });

    if (error && error.message.includes('does not exist')) {
      checks.push({
        name: 'function_authorize',
        passed: false,
        message: 'Function public.authorize(uuid, text) not found',
        critical: true,
      });
      errors.push('Required function "authorize" is missing');
    } else {
      checks.push({
        name: 'function_authorize',
        passed: true,
        message: 'Function public.authorize exists',
        critical: true,
      });
    }
  } catch (e) {
    checks.push({
      name: 'function_authorize',
      passed: false,
      message: `Error checking authorize function: ${e}`,
      critical: true,
    });
  }

  // 5. 检查 rbac_state 表结构
  try {
    const { data, error } = await client
      .from('rbac_state')
      .select('tenant_id, rbac_version, updated_at')
      .limit(0);

    if (error) {
      checks.push({
        name: 'rbac_state_structure',
        passed: false,
        message: `rbac_state structure invalid: ${error.message}`,
        critical: true,
      });
      errors.push('rbac_state table structure is incorrect');
    } else {
      checks.push({
        name: 'rbac_state_structure',
        passed: true,
        message: 'rbac_state structure valid',
        critical: false,
      });
    }
  } catch (e) {
    warnings.push(`Could not verify rbac_state structure: ${e}`);
  }

  const valid = errors.length === 0;

  return {
    valid,
    schemaVersion,
    versionStatus,
    checks,
    errors,
    warnings,
  };
}

/**
 * 验证 Schema 并在失败时抛出错误
 */
export async function verifySchemaOrFail(
  client: SupabaseClient,
): Promise<void> {
  const result = await verifySchema(client);

  if (!result.valid) {
    const errorDetails = [
      'Schema verification failed:',
      ...result.errors.map(e => `  - ${e}`),
      '',
      'To fix this issue:',
      '  1. Run: truss-core schema extract --to ./supabase/migrations',
      '  2. Run: supabase db push (or your migration tool)',
      '  3. Run: truss-core schema verify --db-url <your-db-url>',
    ].join('\n');

    coreFail(errorDetails, {
      code: 'SCHEMA_VERIFICATION_FAILED',
      checks: result.checks,
    });
  }
}
     checks: result.checks,
    });
  }
}
