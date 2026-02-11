/**
 * @truss/core CLI: schema extract
 *
 * 提取 schema migrations 和 seed 到用户项目
 */

import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'fs';
import { dirname, join } from 'path';
import { fileURLToPath } from 'url';

// ============================================================================
// 路径工具
// ============================================================================

function getPackageRoot(): string {
  return dirname(fileURLToPath(import.meta.url));
}

function getSchemaSourceDir(): string {
  const pkgRoot = getPackageRoot();
  const distSchema = join(pkgRoot, '..', '..', 'schema');
  const srcSchema = join(pkgRoot, '..', '..', '..', 'schema');

  if (existsSync(distSchema)) {
    return distSchema;
  }
  return srcSchema;
}

// ============================================================================
// 命令实现
// ============================================================================

export interface ExtractOptions {
  to: string;
  seedTo: string;
  force: boolean;
}

/**
 * Extract 命令
 */
export async function extractCommand(options: ExtractOptions): Promise<void> {
  const { to, seedTo, force } = options;

  const schemaSourceDir = getSchemaSourceDir();

  console.log('='.repeat(60));
  console.log('Truss Core Schema Extract');
  console.log('='.repeat(60));
  console.log(`Source: ${schemaSourceDir}`);
  console.log(`Migrations: ${to}`);
  console.log(`Seeds: ${seedTo}`);
  console.log(`Force: ${force}`);
  console.log('');

  // 确保目标目录存在
  if (!existsSync(to)) {
    mkdirSync(to, { recursive: true });
    console.log(`Created migrations directory: ${to}`);
  }

  if (!existsSync(seedTo)) {
    mkdirSync(seedTo, { recursive: true });
    console.log(`Created seed directory: ${seedTo}`);
  }

  // 提取 migrations
  const migrationsDir = join(schemaSourceDir, 'migrations');
  if (existsSync(migrationsDir)) {
    const files = require('fs')
      .readdirSync(migrationsDir)
      .filter((f: string) => f.endsWith('.sql'))
      .sort();

    console.log(`Found ${files.length} migration files:`);
    for (const file of files) {
      const sourcePath = join(migrationsDir, file);
      const targetPath = join(to, file);

      if (existsSync(targetPath) && !force) {
        console.log(`  [SKIP] ${file} (already exists, use --force to overwrite)`);
      } else {
        const content = readFileSync(sourcePath, 'utf-8');
        writeFileSync(targetPath, content, 'utf-8');
        console.log(`  [EXTRACT] ${file}`);
      }
    }
  } else {
    console.log('No migrations found');
  }

  console.log('');

  // 提取 seeds
  const seedsDir = join(schemaSourceDir, 'seed');
  if (existsSync(seedsDir)) {
    const files = require('fs')
      .readdirSync(seedsDir)
      .filter((f: string) => f.endsWith('.sql'))
      .sort();

    console.log(`Found ${files.length} seed files:`);
    for (const file of files) {
      const sourcePath = join(seedsDir, file);
      const targetPath = join(seedTo, file);

      if (existsSync(targetPath) && !force) {
        console.log(`  [SKIP] ${file} (already exists, use --force to overwrite)`);
      } else {
        const content = readFileSync(sourcePath, 'utf-8');
        writeFileSync(targetPath, content, 'utf-8');
        console.log(`  [EXTRACT] ${file}`);
      }
    }
  } else {
    console.log('No seeds found');
  }

  console.log('');
  console.log('Done!');
  console.log('');
  console.log('Next steps:');
  console.log(`  1. Review extracted files in ${to}`);
  console.log(`  2. Run migrations: supabase db push or your migration tool`);
  console.log(`  3. Run seeds: supabase db reset or psql -f ${seedTo}/001_permissions.sql`);
  console.log(`  4. Verify: truss-core schema verify --db-url <POSTGRES_URL>`);
}
