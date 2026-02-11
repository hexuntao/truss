/**
 * @truss/core Schema 资源加载
 *
 * 加载包内的 SQL 资源（migrations, seed）
 */

import { readFileSync } from 'fs';
import { dirname, join } from 'path';
import { fileURLToPath } from 'url';

// ============================================================================
// 路径工具
// ============================================================================

/**
 * 获取当前文件所在目录
 */
function getDirname(): string {
  return dirname(fileURLToPath(import.meta.url));
}

/**
 * 获取 schema 目录路径
 */
function getSchemaDir(): string {
  // 如果是打包后的代码
  const distPath = join(getDirname(), '..', '..', 'schema');
  const pkgPath = join(getDirname(), '..', '..', '..', 'schema');

  try {
    // 尝试 dist/schema
    readFileSync(join(distPath, 'migrations', '001_init.sql'), 'utf-8');
    return distPath;
  } catch {
    // 回退到包根目录的 schema
    return pkgPath;
  }
}

// ============================================================================
// SQL 资源加载
// ============================================================================

/**
 * 加载 SQL 文件内容
 */
export function loadSqlFile(name: string): string {
  const schemaDir = getSchemaDir();
  const filePath = join(schemaDir, name);

  try {
    return readFileSync(filePath, 'utf-8');
  } catch (error) {
    throw new Error(`Failed to load SQL file: ${name}. Error: ${error}`);
  }
}

/**
 * 加载 migration SQL
 */
export function loadMigration(version: number): string {
  return loadSqlFile(`migrations/${String(version).padStart(3, '0')}_init.sql`);
}

/**
 * 加载 seed SQL
 */
export function loadSeed(version: number): string {
  return loadSqlFile(`seed/${String(version).padStart(3, '0')}_permissions.sql`);
}

/**
 * 加载角色 seed
 */
export function loadRoleSeed(version: number): string {
  return loadSqlFile(`seed/${String(version).padStart(3, '0')}_roles.sql`);
}

// ============================================================================
// 资源信息
// ============================================================================

/**
 * 获取所有 migration 文件信息
 */
export function getMigrations(): Array<{ version: number; name: string }> {
  return [{ version: 1, name: 'migrations/001_init.sql' }];
}

/**
 * 获取所有 seed 文件信息
 */
export function getSeeds(): Array<{ version: number; name: string }> {
  return [
    { version: 1, name: 'seed/001_permissions.sql' },
    { version: 1, name: 'seed/002_roles.sql' },
  ];
}

/**
 * 获取 schema 目录
 */
export function getSchemaDirectory(): string {
  return getSchemaDir();
}

/**
 * 获取迁移 SQL 内容
 */
export function getMigrationSql(): string {
  return loadMigration(1);
}

/**
 * 获取所有 seed SQL
 */
export function getSeedSql(): {
  permissions: string;
  roles: string;
} {
  return {
    permissions: loadSeed(1),
    roles: loadRoleSeed(1),
  };
}

// ============================================================================
// 导出 SQL 资源
// ============================================================================

/**
 * 获取所有 SQL 资源（用于 CLI extract）
 */
export function getAllSchemaAssets(): {
  migrations: Array<{ filename: string; content: string }>;
  seeds: Array<{ filename: string; content: string }>;
} {
  const migrations = getMigrations().map(({ name }) => ({
    filename: name,
    content: loadSqlFile(name),
  }));

  const seeds = getSeeds().map(({ name }) => ({
    filename: name,
    content: loadSqlFile(name),
  }));

  return { migrations, seeds };
}
