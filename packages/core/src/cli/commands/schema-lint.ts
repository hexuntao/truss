import { existsSync, readFileSync } from 'fs';
import {
  getMigrationsDir,
  getSchemaDir,
  listMigrationFiles,
  readMigrationFile,
} from '../../schema/assets.js';

interface LintOptions {
  path?: string;
}

interface LintIssue {
  file: string;
  line?: number;
  severity: 'error' | 'warning';
  rule: string;
  message: string;
}

/**
 * schema lint 命令实现
 *
 * 静态检查 SQL 文件是否符合企业级规范
 */
export async function schemaLint(options: LintOptions): Promise<void> {
  console.log('\n🔬 @truss/core Schema Lint\n');

  try {
    const schemaDir = options.path || getSchemaDir();
    console.log(`📂 Checking: ${schemaDir}\n`);

    const issues: LintIssue[] = [];

    // 获取所有 migration 文件
    const migrationFiles = listMigrationFiles();

    if (migrationFiles.length === 0) {
      console.log('⚠️  No migration files found\n');
      return;
    }

    console.log(`📋 Found ${migrationFiles.length} migration files\n`);

    // 合并所有 SQL 内容用于全局检查
    let allSql = '';

    for (const file of migrationFiles) {
      const content = readMigrationFile(file);
      allSql += content + '\n';

      // 检查单个文件
      const fileIssues = lintSqlFile(file, content);
      issues.push(...fileIssues);
    }

    // 全局检查
    const globalIssues = lintGlobalSchema(allSql);
    issues.push(...globalIssues);

    // 输出结果
    printLintResults(issues);

    // 如果有错误，退出码非零
    const hasErrors = issues.some(i => i.severity === 'error');
    if (hasErrors) {
      process.exit(1);
    }
  } catch (error) {
    console.error('\n❌ Lint failed:', error);
    process.exit(1);
  }
}

/**
 * 检查单个 SQL 文件
 */
function lintSqlFile(filename: string, content: string): LintIssue[] {
  const issues: LintIssue[] = [];
  const lines = content.split('\n');

  // 规则 1: 检查是否使用了 user_metadata（安全风险）
  lines.forEach((line, index) => {
    if (line.includes('user_metadata') && !line.trim().startsWith('--')) {
      issues.push({
        file: filename,
        line: index + 1,
        severity: 'error',
        rule: 'no-user-metadata',
        message:
          'Using user_metadata in RLS/functions is a security risk. Use app_metadata instead.',
      });
    }
  });

  // 规则 2: 检查 SECURITY DEFINER 函数
  const definerMatch = content.match(/SECURITY\s+DEFINER/gi);
  if (definerMatch) {
    issues.push({
      file: filename,
      severity: 'warning',
      rule: 'security-definer-warning',
      message:
        'SECURITY DEFINER function found. Ensure it is only used for internal operations.',
    });
  }

  // 规则 3: 检查是否有删除 RLS 的语句
  if (/ALTER TABLE.*DISABLE ROW LEVEL SECURITY/i.test(content)) {
    issues.push({
      file: filename,
      severity: 'error',
      rule: 'no-disable-rls',
      message: 'Disabling RLS is not allowed on core tables.',
    });
  }

  return issues;
}

/**
 * 全局 schema 检查
 */
function lintGlobalSchema(allSql: string): LintIssue[] {
  const issues: LintIssue[] = [];

  // 规则: 检查核心表是否启用 RLS
  const requiredTables = [
    'tenants',
    'memberships',
    'roles',
    'permissions',
    'role_permissions',
    'user_roles',
    'audit_logs',
    'rbac_state',
  ];

  for (const table of requiredTables) {
    const rlsPattern = new RegExp(
      `ALTER TABLE.*${table}.*ENABLE ROW LEVEL SECURITY`,
      'i',
    );
    if (!rlsPattern.test(allSql)) {
      issues.push({
        file: 'global',
        severity: 'error',
        rule: 'rls-required',
        message: `Table "${table}" must have RLS enabled.`,
      });
    }
  }

  // 规则: 检查 authorize 函数是否存在
  if (!/CREATE.*FUNCTION.*authorize/i.test(allSql)) {
    issues.push({
      file: 'global',
      severity: 'error',
      rule: 'authorize-function-required',
      message: 'Function public.authorize(uuid, text) must be defined.',
    });
  }

  // 规则: 检查 audit_logs 防篡改
  if (!/trigger_prevent_audit_modification/i.test(allSql)) {
    issues.push({
      file: 'global',
      severity: 'warning',
      rule: 'audit-protection',
      message: 'audit_logs should have UPDATE/DELETE prevention trigger.',
    });
  }

  // 规则: 检查 core_meta 和 schema_version
  if (!/core_meta/i.test(allSql)) {
    issues.push({
      file: 'global',
      severity: 'error',
      rule: 'core-meta-required',
      message: 'Table core_meta must be defined for schema versioning.',
    });
  }

  // 规则: 检查 rbac_state 表
  if (!/rbac_state/i.test(allSql)) {
    issues.push({
      file: 'global',
      severity: 'error',
      rule: 'rbac-state-required',
      message:
        'Table rbac_state must be defined for permission cache versioning.',
    });
  }

  return issues;
}

/**
 * 格式化输出 lint 结果
 */
function printLintResults(issues: LintIssue[]): void {
  if (issues.length === 0) {
    console.log('✅ No issues found\n');
    return;
  }

  const errors = issues.filter(i => i.severity === 'error');
  const warnings = issues.filter(i => i.severity === 'warning');

  console.log('─'.repeat(50));

  for (const issue of issues) {
    const icon = issue.severity === 'error' ? '❌' : '⚠️';
    const location = issue.line ? `${issue.file}:${issue.line}` : issue.file;
    console.log(`${icon} [${issue.rule}] ${location}`);
    console.log(`   ${issue.message}\n`);
  }

  console.log('─'.repeat(50));
  console.log(
    `\n📊 Summary: ${errors.length} errors, ${warnings.length} warnings\n`,
  );

  if (errors.length > 0) {
    console.log('❌ Lint FAILED - fix errors before publishing\n');
  } else if (warnings.length > 0) {
    console.log('⚠️  Lint PASSED with warnings\n');
  }
}
