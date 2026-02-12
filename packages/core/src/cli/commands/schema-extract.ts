import { copyFileSync, existsSync, mkdirSync, readdirSync } from 'fs';
import { basename, join } from 'path';
import {
  getMigrationsDir,
  getSeedDir,
  listMigrationFiles,
  listSeedFiles,
} from '../../schema/assets.js';

interface ExtractOptions {
  to: string;
  seedTo: string;
  force: boolean;
}

/**
 * schema extract 命令实现
 */
export async function schemaExtract(options: ExtractOptions): Promise<void> {
  console.log('\n📦 @truss/core Schema Extract\n');

  const { to: migrationsTo, seedTo, force } = options;

  try {
    // 获取源目录
    const migrationsDir = getMigrationsDir();
    const seedDir = getSeedDir();

    console.log(`📂 Source migrations: ${migrationsDir}`);
    console.log(`📂 Source seed: ${seedDir}`);
    console.log(`📂 Target migrations: ${migrationsTo}`);
    console.log(`📂 Target seed: ${seedTo}\n`);

    // 确保目标目录存在
    if (!existsSync(migrationsTo)) {
      mkdirSync(migrationsTo, { recursive: true });
      console.log(`✅ Created directory: ${migrationsTo}`);
    }

    if (!existsSync(seedTo)) {
      mkdirSync(seedTo, { recursive: true });
      console.log(`✅ Created directory: ${seedTo}`);
    }

    // 复制 migrations
    const migrationFiles = listMigrationFiles();
    console.log(`\n📋 Extracting ${migrationFiles.length} migration files...`);

    let copiedCount = 0;
    let skippedCount = 0;

    for (const file of migrationFiles) {
      const srcPath = join(migrationsDir, file);
      const destPath = join(migrationsTo, file);

      if (existsSync(destPath) && !force) {
        console.log(`⏭️  Skipped (exists): ${file}`);
        skippedCount++;
      } else {
        copyFileSync(srcPath, destPath);
        console.log(`✅ Copied: ${file}`);
        copiedCount++;
      }
    }

    // 复制 seed
    const seedFiles = listSeedFiles();
    console.log(`\n📋 Extracting ${seedFiles.length} seed files...`);

    for (const file of seedFiles) {
      const srcPath = join(seedDir, file);
      const destPath = join(seedTo, file);

      if (existsSync(destPath) && !force) {
        console.log(`⏭️  Skipped (exists): ${file}`);
        skippedCount++;
      } else {
        copyFileSync(srcPath, destPath);
        console.log(`✅ Copied: ${file}`);
        copiedCount++;
      }
    }

    // 总结
    console.log('\n' + '─'.repeat(50));
    console.log(`✅ Extracted: ${copiedCount} files`);
    if (skippedCount > 0) {
      console.log(
        `⏭️  Skipped: ${skippedCount} files (use --force to overwrite)`,
      );
    }

    console.log('\n📖 Next steps:');
    console.log('   1. Review the extracted SQL files');
    console.log('   2. Run: supabase db push');
    console.log('      Or: psql -f <migration-file> <your-db-url>');
    console.log('   3. Run: truss-core schema verify --db-url <your-db-url>');
    console.log('');
  } catch (error) {
    console.error('\n❌ Extract failed:', error);
    process.exit(1);
  }
}
