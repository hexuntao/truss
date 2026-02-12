import { existsSync, readdirSync, readFileSync } from 'fs';
import { dirname, join, resolve } from 'path';
import { fileURLToPath } from 'url';

/**
 * 获取 schema 资产目录路径
 *
 * 支持两种场景：
 * 1. 开发时：直接从 src 同级的 schema 目录读取
 * 2. 发布后：从 npm 包的 schema 目录读取
 */
export function getSchemaDir(): string {
  // 尝试从当前模块位置推断
  const currentFile = fileURLToPath(import.meta.url);
  const currentDir = dirname(currentFile);

  // 开发环境：src/schema/assets.ts -> packages/core/schema
  const devPath = resolve(currentDir, '../../schema');
  if (existsSync(devPath)) {
    return devPath;
  }

  // 发布环境：dist/schema/assets.js -> packages/core/schema
  const distPath = resolve(currentDir, '../../schema');
  if (existsSync(distPath)) {
    return distPath;
  }

  // 备选：从 node_modules 查找
  const nodeModulesPath = resolve(
    process.cwd(),
    'node_modules/@truss/core/schema',
  );
  if (existsSync(nodeModulesPath)) {
    return nodeModulesPath;
  }

  throw new Error(
    'Cannot find @truss/core schema directory. ' +
      'Ensure the package is properly installed or you are in the correct directory.',
  );
}

/**
 * 获取 migrations 目录路径
 */
export function getMigrationsDir(): string {
  return join(getSchemaDir(), 'migrations');
}

/**
 * 获取 seed 目录路径
 */
export function getSeedDir(): string {
  return join(getSchemaDir(), 'seed');
}

/**
 * 列出所有 migration 文件
 */
export function listMigrationFiles(): string[] {
  const dir = getMigrationsDir();
  if (!existsSync(dir)) {
    return [];
  }

  return readdirSync(dir)
    .filter(f => f.endsWith('.sql'))
    .sort();
}

/**
 * 列出所有 seed 文件
 */
export function listSeedFiles(): string[] {
  const dir = getSeedDir();
  if (!existsSync(dir)) {
    return [];
  }

  return readdirSync(dir)
    .filter(f => f.endsWith('.sql'))
    .sort();
}

/**
 * 读取 migration 文件内容
 */
export function readMigrationFile(filename: string): string {
  const filepath = join(getMigrationsDir(), filename);
  return readFileSync(filepath, 'utf-8');
}

/**
 * 读取 seed 文件内容
 */
export function readSeedFile(filename: string): string {
  const filepath = join(getSeedDir(), filename);
  return readFileSync(filepath, 'utf-8');
}

/**
 * 获取所有 migration SQL（合并）
 */
export function getAllMigrationsSql(): string {
  const files = listMigrationFiles();
  return files.map(f => readMigrationFile(f)).join('\n\n');
}

/**
 * 获取所有 seed SQL（合并）
 */
export function getAllSeedSql(): string {
  const files = listSeedFiles();
  return files.map(f => readSeedFile(f)).join('\n\n');
}
