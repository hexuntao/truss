#!/usr/bin/env node
/**
 * @truss/core CLI
 *
 * Usage:
 *   truss-core <command> [options]
 *
 * Commands:
 *   schema extract    Extract schema migrations and seeds
 *   schema verify     Verify database schema
 *   schema lint       Lint SQL assets
 */

import { Command } from 'commander';
import { extractCommand } from './commands/schema-extract';
import { lintCommand } from './commands/schema-lint';
import { verifyCommand } from './commands/schema-verify';

// ============================================================================
// CLI 设置
// ============================================================================

const program = new Command();

program
  .name('truss-core')
  .description('Truss Core CLI - Schema management and verification')
  .version('0.1.0');

// ============================================================================
// Schema 命令组
// ============================================================================

const schemaCommand = program.command('schema').description('Schema management commands');

schemaCommand
  .command('extract')
  .description('Extract schema migrations and seeds to a directory')
  .option('--to <directory>', 'Directory for migrations', './supabase/migrations')
  .option('--seed-to <directory>', 'Directory for seeds', './supabase/seed')
  .option('--force', 'Overwrite existing files')
  .action(async options => {
    await extractCommand(options);
  });

schemaCommand
  .command('verify')
  .description('Verify database schema')
  .option('--db-url <url>', 'Database URL (POSTGRES_URL or DATABASE_URL)')
  .option('--supabase-url <url>', 'Supabase URL')
  .option('--supabase-key <key>', 'Supabase service role key')
  .option('--json', 'Output as JSON')
  .action(async options => {
    await verifyCommand(options);
  });

schemaCommand
  .command('lint')
  .description('Lint SQL assets')
  .option('--path <path>', 'Path to SQL files', './schema')
  .option('--fix', 'Auto-fix issues')
  .option('--json', 'Output as JSON')
  .action(async options => {
    await lintCommand(options);
  });

// ============================================================================
// 执行
// ============================================================================

program.parse();

// ============================================================================
// 错误处理
// ============================================================================

process.on('unhandledRejection', err => {
  console.error('Error:', err);
  process.exit(1);
});
