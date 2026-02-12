/**
 * Schema 版本管理
 *
 * 版本号采用整数递增策略，便于比较和升级
 */

/**
 * 当前 @truss/core 期望的 schema 版本
 */
export const EXPECTED_SCHEMA_VERSION = 1;

/**
 * 最低兼容的 schema 版本
 */
export const MIN_SCHEMA_VERSION = 1;

/**
 * 版本比较结果
 */
export type VersionCompareResult =
  | 'compatible' // 版本兼容
  | 'needs_upgrade' // 需要升级
  | 'incompatible' // 不兼容（需要迁移）
  | 'unknown'; // 无法确定

/**
 * 比较 schema 版本
 *
 * @param installed - 已安装的版本
 * @param expected - 期望的版本
 * @param min - 最低兼容版本
 */
export function compareSchemaVersion(
  installed: number | null,
  expected: number = EXPECTED_SCHEMA_VERSION,
  min: number = MIN_SCHEMA_VERSION,
): VersionCompareResult {
  if (installed === null) {
    return 'unknown';
  }

  if (installed < min) {
    return 'incompatible';
  }

  if (installed < expected) {
    return 'needs_upgrade';
  }

  return 'compatible';
}

/**
 * 格式化版本比较结果为用户友好消息
 */
export function formatVersionMessage(
  result: VersionCompareResult,
  installed: number | null,
  expected: number = EXPECTED_SCHEMA_VERSION,
): string {
  switch (result) {
    case 'compatible':
      return `Schema version ${installed} is compatible with @truss/core`;
    case 'needs_upgrade':
      return `Schema version ${installed} can be upgraded to ${expected}. Run migrations to upgrade.`;
    case 'incompatible':
      return `Schema version ${installed} is incompatible with @truss/core (requires >= ${MIN_SCHEMA_VERSION}). Manual migration required.`;
    case 'unknown':
      return `Schema version could not be determined. Ensure core_meta table exists and contains schema_version.`;
  }
}
