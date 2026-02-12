#!/usr/bin/env node
import { Command } from 'commander';
import { schemaExtract } from './commands/schema-extract.js';
import { schemaLint } from './commands/schema-lint.js';
import { schemaVerify } from './commands/schema-verify.js';

const program = new Command();

program
  .name('truss-core')
  .description('@truss/core CLI - 企业级多租户权限管理系统工具链')
  .version('0.1.0');

// schema extract 命令
program
  .command('schema')
  .description('Schema 管理命令')
  .addCommand(
    new Command('extract')
      .description('将 @truss/core schema 提取到项目目录')
      .option('--to <path>', 'migrations 输出目录', './supabase/migrations')
      .option('--seed-to <path>', 'seed 输出目录', './supabase/seed')
      .option('--force', '覆盖已存在的文件', false)
      .action(schemaExtract),
  )
  .addCommand(
    new Command('verify')
      .description('验证数据库 schema 是否已正确安装')
      .requiredOption('--db-url <url>', '数据库连接 URL (postgres://...)')
      .option('--service-role-key <key>', 'Supabase Service Role Key')
      .action(schemaVerify),
  )
  .addCommand(
    new Command('lint')
      .description('静态检查 schema SQL 文件是否符合规范')
      .option('--path <path>', 'schema 目录路径')
      .action(schemaLint),
  );

program.parse();
