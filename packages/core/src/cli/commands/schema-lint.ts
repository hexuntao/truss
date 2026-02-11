/**
 * @truss/core CLI: schema lint
 *
 * 静态检查 SQL 资产是否满足企业级规范
 */

import { existsSync, lstatSync, readFileSync } from 'fs';
import { glob } from 'glob';
import { extname } from 'path';

// ============================================================================
// 规则定义
// ============================================================================

/**
 * Lint 规则
 */
export interface LintRule {
  /** 规则 ID */
  id: string;
  /** 规则名称 */
  name: string;
  /** 规则描述 */
  description: string;
  /** 规则类型 */
  type: 'security' | 'performance' | 'convention' | 'required';
  /** 严重级别 */
  severity: 'error' | 'warning';
  /** 检查函数 */
  check: (content: string, fileName: string) => LintResult;
}

/**
 * Lint 结果
 */
export interface LintResult {
  /** 是否通过 */
  passed: boolean;
  /** 规则 ID */
  ruleId: string;
  /** 消息 */
  message: string;
  /** 行号 */
  line?: number;
  /** 建议 */
  suggestion?: string;
}

/**
 * Lint 输出
 */
export interface LintOutput {
  file: string;
  results: LintResult[];
  passed: boolean;
}

// ============================================================================
// 默认规则
// ============================================================================

const DEFAULT_RULES: LintRule[] = [
  // RLS 检查
  {
    id: 'RLS-001',
    name: 'Enable Row Level Security',
    description: 'All core tables must have RLS enabled',
    type: 'security',
    severity: 'error',
    check: (content, fileName) => {
      const isMigration =
        fileName.includes('migrations') || content.includes('CREATE TABLE');
      if (!isMigration)
        return {
          passed: true,
          ruleId: 'RLS-001',
          message: 'Skip for non-table files',
        };

      const coreTables = [
        'tenants',
        'memberships',
        'roles',
        'permissions',
        'role_permissions',
        'user_roles',
        'rbac_state',
        'audit_logs',
      ];
      for (const table of coreTables) {
        const createTableRegex = new RegExp(
          `CREATE TABLE.*\\b${table}\\b`,
          'i',
        );
        if (createTableRegex.test(content)) {
          const hasRls =
            content.includes(
              `ALTER TABLE ${table} ENABLE ROW LEVEL SECURITY`,
            ) ||
            content.includes(
              `ALTER TABLE public.${table} ENABLE ROW LEVEL SECURITY`,
            );
          if (!hasRls) {
            return {
              passed: false,
              ruleId: 'RLS-001',
              message: `Table '${table}' must have RLS enabled`,
              suggestion: `ALTER TABLE ${table} ENABLE ROW LEVEL SECURITY`,
            };
          }
        }
      }
      return {
        passed: true,
        ruleId: 'RLS-001',
        message: 'RLS enabled for core tables',
      };
    },
  },

  // audit_logs 禁止 UPDATE/DELETE
  {
    id: 'AUDIT-001',
    name: 'Audit logs immutable',
    description: 'audit_logs must not allow UPDATE or DELETE operations',
    type: 'security',
    severity: 'error',
    check: content => {
      if (!content.includes('audit_logs')) {
        return {
          passed: true,
          ruleId: 'AUDIT-001',
          message: 'Skip (no audit_logs reference)',
        };
      }

      const issues: string[] = [];
      const createTableRegex = /CREATE TABLE.*audit_logs/i;
      if (createTableRegex.test(content)) {
        if (content.includes('CREATE POLICY.*audit_logs.*FOR UPDATE')) {
          issues.push('UPDATE');
        }
        if (content.includes('CREATE POLICY.*audit_logs.*FOR DELETE')) {
          issues.push('DELETE');
        }
        if (content.match(/CREATE POLICY.*audit_logs.*FOR ALL/i)) {
          issues.push('ALL (includes UPDATE/DELETE)');
        }
      }

      if (issues.length > 0) {
        return {
          passed: false,
          ruleId: 'AUDIT-001',
          message: `audit_logs should not allow: ${issues.join(', ')}`,
          suggestion: 'Use FOR INSERT only, and WITH CHECK (true)',
        };
      }

      return {
        passed: true,
        ruleId: 'AUDIT-001',
        message: 'audit_logs protection OK',
      };
    },
  },

  // authorize 函数检查
  {
    id: 'AUTH-001',
    name: 'Authorize function exists',
    description: 'public.authorize function must exist',
    type: 'required',
    severity: 'error',
    check: content => {
      if (
        !content.includes('CREATE OR REPLACE FUNCTION') &&
        !content.includes('CREATE FUNCTION')
      ) {
        return {
          passed: true,
          ruleId: 'AUTH-001',
          message: 'Skip (no function definition)',
        };
      }

      const hasAuthorize =
        /CREATE.*FUNCTION.*public\.?authorize/i.test(content) ||
        /CREATE.*FUNCTION.*authorize.*RETURNS\s+BOOLEAN/i.test(content);

      if (!hasAuthorize) {
        return {
          passed: false,
          ruleId: 'AUTH-001',
          message: 'public.authorize function not found',
          suggestion:
            'Create: CREATE FUNCTION public.authorize(req_tenant_id uuid, req_perm_key text) RETURNS boolean',
        };
      }

      // 检查是否禁止使用 user_metadata
      const usesUserMeta = /auth\.jwt\(\)->'user_metadata'/i.test(content);
      if (usesUserMeta) {
        return {
          passed: false,
          ruleId: 'AUTH-001',
          message: 'authorize function should not use user_metadata',
          suggestion: 'Use raw_app_meta_data or RBAC tables instead',
        };
      }

      return {
        passed: true,
        ruleId: 'AUTH-001',
        message: 'authorize function OK',
      };
    },
  },

  // rbac_state 检查
  {
    id: 'RBAC-001',
    name: 'RBAC state table exists',
    description:
      'rbac_state table must exist for permission cache invalidation',
    type: 'required',
    severity: 'error',
    check: content => {
      if (!content.includes('CREATE TABLE')) {
        return {
          passed: true,
          ruleId: 'RBAC-001',
          message: 'Skip (no table definition)',
        };
      }

      const hasRbacState =
        /CREATE TABLE.*rbac_state/i.test(content) ||
        /CREATE TABLE.*public\.rbac_state/i.test(content);

      if (!hasRbacState) {
        return {
          passed: false,
          ruleId: 'RBAC-001',
          message: 'rbac_state table not found',
          suggestion:
            'Create rbac_state table with tenant_id and rbac_version columns',
        };
      }

      return {
        passed: true,
        ruleId: 'RBAC-001',
        message: 'rbac_state table OK',
      };
    },
  },

  // core_meta 检查
  {
    id: 'META-001',
    name: 'Core meta table exists',
    description: 'core_meta table must exist for version tracking',
    type: 'required',
    severity: 'error',
    check: content => {
      if (!content.includes('CREATE TABLE')) {
        return {
          passed: true,
          ruleId: 'META-001',
          message: 'Skip (no table definition)',
        };
      }

      const hasCoreMeta =
        /CREATE TABLE.*core_meta/i.test(content) ||
        /CREATE TABLE.*public\.core_meta/i.test(content);

      if (!hasCoreMeta) {
        return {
          passed: false,
          ruleId: 'META-001',
          message: 'core_meta table not found',
          suggestion: 'Create core_meta table to track schema version',
        };
      }

      return {
        passed: true,
        ruleId: 'META-001',
        message: 'core_meta table OK',
      };
    },
  },

  // security definer 检查
  {
    id: 'SEC-001',
    name: 'Security definer warning',
    description: 'Security definer functions should be internal-only',
    type: 'security',
    severity: 'warning',
    check: content => {
      const hasSecurityDefiner = /SECURITY\s+DEFINER/i.test(content);

      if (hasSecurityDefiner) {
        return {
          passed: true, // Warning only
          ruleId: 'SEC-001',
          message:
            'Security definer function found - ensure it is internal-only',
          suggestion:
            'Add INTERNAL_ONLY tag and HMAC verification for these functions',
        };
      }

      return {
        passed: true,
        ruleId: 'SEC-001',
        message: 'No security definer functions',
      };
    },
  },
];

// ============================================================================
// Lint 命令
// ============================================================================

export interface LintOptions {
  path: string;
  fix: boolean;
  json: boolean;
}

/**
 * Lint 命令
 */
export async function lintCommand(options: LintOptions): Promise<void> {
  const { path, fix, json } = options;

  console.log('='.repeat(60));
  console.log('Truss Core Schema Lint');
  console.log('='.repeat(60));
  console.log(`Path: ${path}`);
  console.log(`Fix: ${fix}`);
  console.log('');

  // 查找 SQL 文件
  const sqlFiles = await findSqlFiles(path);

  if (sqlFiles.length === 0) {
    console.log('No SQL files found');
    process.exit(1);
  }

  console.log(`Found ${sqlFiles.length} SQL files`);
  console.log('');

  // 执行 lint
  const allResults: Array<LintOutput & { file: string }> = [];
  let totalErrors = 0;
  let totalWarnings = 0;

  for (const file of sqlFiles) {
    const content = readFileSync(file, 'utf-8');
    const results = lintContent(content, file, DEFAULT_RULES);

    allResults.push({
      file,
      ...results,
    });

    const errors = results.results.filter(
      r =>
        (!r.passed && r.ruleId.startsWith('RLS')) ||
        r.ruleId.startsWith('AUTH') ||
        r.ruleId.startsWith('RBAC') ||
        r.ruleId.startsWith('META') ||
        r.ruleId.startsWith('AUDIT'),
    );
    const warnings = results.results.filter(
      r => !r.passed && !errors.includes(r),
    );

    totalErrors += errors.length;
    totalWarnings += warnings.length;
  }

  // 输出结果
  if (json) {
    console.log(
      JSON.stringify(
        {
          passed: totalErrors === 0,
          files: sqlFiles.length,
          errors: totalErrors,
          warnings: totalWarnings,
          results: allResults,
        },
        null,
        2,
      ),
    );
  } else {
    for (const output of allResults) {
      const failedResults = output.results.filter(r => !r.passed);

      if (failedResults.length > 0) {
        console.log(`File: ${output.file}`);
        for (const result of failedResults) {
          const icon =
            result.ruleId.startsWith('RLS') || result.ruleId.startsWith('AUTH')
              ? '[ERROR]'
              : '[WARN]';
          console.log(`  ${icon} ${result.ruleId}: ${result.message}`);
          if (result.suggestion) {
            console.log(`  Suggestion: ${result.suggestion}`);
          }
        }
        console.log('');
      }
    }

    console.log('='.repeat(60));
    console.log(`Summary: ${totalErrors} errors, ${totalWarnings} warnings`);
    console.log('='.repeat(60));
  }

  process.exit(totalErrors > 0 ? 1 : 0);
}

// ============================================================================
// 工具函数
// ============================================================================

/**
 * 查找 SQL 文件
 */
async function findSqlFiles(path: string): Promise<string[]> {
  const files: string[] = [];

  if (existsSync(path)) {
    const stats = lstatSync(path);
    if (stats.isDirectory()) {
      const patterns = [
        `${path}/**/*.sql`,
        `${path}/migrations/**/*.sql`,
        `${path}/seed/**/*.sql`,
      ];
      for (const pattern of patterns) {
        const matches = await glob(pattern);
        files.push(...matches);
      }
    } else if (stats.isFile() && extname(path) === '.sql') {
      files.push(path);
    }
  }

  return [...new Set(files)].sort();
}

/**
 * Lint 内容
 */
function lintContent(
  content: string,
  fileName: string,
  rules: LintRule[],
): Omit<LintOutput, 'file'> {
  const results: LintResult[] = [];

  for (const rule of rules) {
    const result = rule.check(content, fileName);
    results.push(result);
  }

  return {
    results,
    passed: results.every(r => r.passed),
  };
}

// ============================================================================
// 规则管理
// ============================================================================

/**
 * 获取默认规则
 */
export function getDefaultRules(): LintRule[] {
  return DEFAULT_RULES;
}

/**
 * 创建自定义规则
 */
export function createCustomRule(
  id: string,
  name: string,
  description: string,
  type: LintRule['type'],
  severity: LintRule['severity'],
  check: LintRule['check'],
): LintRule {
  return {
    id,
    name,
    description,
    type,
    severity,
    check,
  };
}
