import { createClient } from '@supabase/supabase-js';
import { type SchemaVerifyResult, verifySchema } from '../../schema/verify.js';
import { EXPECTED_SCHEMA_VERSION } from '../../schema/version.js';

interface VerifyOptions {
  dbUrl: string;
  serviceRoleKey?: string;
}

/**
 * schema verify 命令实现
 */
export async function schemaVerify(options: VerifyOptions): Promise<void> {
  console.log('\n🔍 @truss/core Schema Verify\n');

  const { dbUrl, serviceRoleKey } = options;

  try {
    // 解析连接信息
    let supabaseUrl: string;
    let supabaseKey: string;

    if (dbUrl.startsWith('postgres://') || dbUrl.startsWith('postgresql://')) {
      // 直接 PostgreSQL URL - 需要 service role key
      if (!serviceRoleKey) {
        console.error(
          '❌ When using postgres:// URL, --service-role-key is required',
        );
        process.exit(1);
      }

      // 从 postgres URL 提取 Supabase URL
      // 格式: postgresql://postgres.[ref]:[password]@aws-0-[region].pooler.supabase.com:6543/postgres
      const match = dbUrl.match(/postgres\.([^:]+)/);
      if (match) {
        supabaseUrl = `https://${match[1]}.supabase.co`;
      } else {
        console.error('❌ Could not parse Supabase project from URL');
        console.error('   Expected format: postgres://postgres.[ref]:...');
        process.exit(1);
      }
      supabaseKey = serviceRoleKey;
    } else if (dbUrl.startsWith('https://')) {
      // Supabase URL
      supabaseUrl = dbUrl;
      if (!serviceRoleKey) {
        console.error('❌ --service-role-key is required');
        process.exit(1);
      }
      supabaseKey = serviceRoleKey;
    } else {
      console.error('❌ Invalid --db-url format');
      console.error('   Expected: postgres://... or https://[ref].supabase.co');
      process.exit(1);
    }

    console.log(`📡 Connecting to: ${supabaseUrl}`);
    console.log(`📋 Expected schema version: ${EXPECTED_SCHEMA_VERSION}\n`);

    // 创建 Supabase 客户端
    const client = createClient(supabaseUrl, supabaseKey, {
      auth: {
        autoRefreshToken: false,
        persistSession: false,
      },
    });

    // 执行验证
    const result = await verifySchema(client);

    // 输出结果
    printVerifyResult(result);

    // 设置退出码
    if (!result.valid) {
      process.exit(1);
    }
  } catch (error) {
    console.error('\n❌ Verification failed:', error);
    process.exit(1);
  }
}

/**
 * 格式化输出验证结果
 */
function printVerifyResult(result: SchemaVerifyResult): void {
  console.log('─'.repeat(50));
  console.log('📊 Verification Results\n');

  // 版本信息
  console.log(`Schema Version: ${result.schemaVersion ?? 'Unknown'}`);
  console.log(`Version Status: ${formatVersionStatus(result.versionStatus)}\n`);

  // 检查项
  console.log('Checks:');
  for (const check of result.checks) {
    const icon = check.passed ? '✅' : '❌';
    const critical = check.critical ? ' (critical)' : '';
    console.log(`  ${icon} ${check.name}: ${check.message}${critical}`);
  }

  // 错误
  if (result.errors.length > 0) {
    console.log('\n❌ Errors:');
    for (const error of result.errors) {
      console.log(`  - ${error}`);
    }
  }

  // 警告
  if (result.warnings.length > 0) {
    console.log('\n⚠️  Warnings:');
    for (const warning of result.warnings) {
      console.log(`  - ${warning}`);
    }
  }

  console.log('\n' + '─'.repeat(50));

  if (result.valid) {
    console.log('✅ Schema verification PASSED\n');
  } else {
    console.log('❌ Schema verification FAILED\n');
    console.log('To fix this issue:');
    console.log(
      '  1. Run: truss-core schema extract --to ./supabase/migrations',
    );
    console.log('  2. Run: supabase db push');
    console.log('  3. Run: truss-core schema verify --db-url <your-db-url>\n');
  }
}

function formatVersionStatus(status: string): string {
  switch (status) {
    case 'compatible':
      return '✅ Compatible';
    case 'needs_upgrade':
      return '⚠️  Needs upgrade';
    case 'incompatible':
      return '❌ Incompatible';
    case 'unknown':
      return '❓ Unknown';
    default:
      return status;
  }
}
