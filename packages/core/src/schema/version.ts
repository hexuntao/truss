/**
 * @truss/core Schema 版本管理
 */

// ============================================================================
// 版本常量
// ============================================================================

/** 当前 Schema 版本 */
export const CURRENT_SCHEMA_VERSION = 1;

/** 最低兼容版本 */
export const MIN_SCHEMA_VERSION = 1;

// ============================================================================
// 版本类型
// ============================================================================

/**
 * Schema 版本信息
 */
export interface SchemaVersionInfo {
  /** 当前版本 */
  current: number;
  /** 最低兼容版本 */
  minimum: number;
  /** 是否兼容 */
  isCompatible: boolean;
}

// ============================================================================
// 版本比较
// ============================================================================

/**
 * 比较版本
 */
export function compareSchemaVersions(
  installed: number | string,
  required: number | string
): {
  installed: number;
  required: number;
  result: 'equal' | 'greater' | 'less';
} {
  const installedNum = typeof installed === 'string' ? parseInt(installed, 10) : installed;
  const requiredNum = typeof required === 'string' ? parseInt(required, 10) : required;

  if (installedNum === requiredNum) {
    return { installed: installedNum, required: requiredNum, result: 'equal' };
  }
  if (installedNum > requiredNum) {
    return { installed: installedNum, required: requiredNum, result: 'greater' };
  }
  return { installed: installedNum, required: requiredNum, result: 'less' };
}

/**
 * 检查版本是否兼容
 */
export function isSchemaCompatible(
  installedVersion: number | string,
  minimumVersion: number | string = MIN_SCHEMA_VERSION
): boolean {
  const comparison = compareSchemaVersions(installedVersion, minimumVersion);
  return comparison.result !== 'less';
}

/**
 * 获取版本信息
 */
export function getSchemaVersionInfo(installedVersion: number | string): SchemaVersionInfo {
  const isCompatible = isSchemaCompatible(installedVersion);
  const installedNum =
    typeof installedVersion === 'string' ? parseInt(installedVersion, 10) : installedVersion;

  return {
    current: CURRENT_SCHEMA_VERSION,
    minimum: MIN_SCHEMA_VERSION,
    isCompatible: isCompatible && installedNum >= MIN_SCHEMA_VERSION,
  };
}

// ============================================================================
// 版本迁移
// ============================================================================

/**
 * Schema 迁移版本列表
 */
export const SCHEMA_MIGRATIONS = [
  {
    version: 1,
    name: 'Initial schema',
    file: 'migrations/001_init.sql',
  },
] as const;

/**
 * 获取迁移文件列表
 */
export function getMigrationFiles(): Array<{ version: number; name: string; file: string }> {
  return SCHEMA_MIGRATIONS.map(m => ({ version: m.version, name: m.name, file: m.file }));
}

/**
 * 获取指定版本的迁移文件
 */
export function getMigrationFile(
  version: number
): { version: number; name: string; file: string } | null {
  const found = SCHEMA_MIGRATIONS.find(m => m.version === version);
  return found ? { version: found.version, name: found.name, file: found.file } : null;
}

/**
 * 获取所有迁移版本
 */
export function getAllMigrationVersions(): number[] {
  return SCHEMA_MIGRATIONS.map(m => m.version);
}

/**
 * 获取最新迁移版本
 */
export function getLatestMigrationVersion(): number {
  return Math.max(...SCHEMA_MIGRATIONS.map(m => m.version));
}
