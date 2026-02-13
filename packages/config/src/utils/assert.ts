/**
 * 断言工具函数
 */

/**
 * 断言错误
 */
export class AssertionError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'AssertionError';
  }
}

/**
 * 断言条件为真
 *
 * @param condition - 条件
 * @param message - 错误消息
 * @throws AssertionError 如果条件为假
 *
 * @example
 * ```typescript
 * assert(user !== null, 'User must exist');
 * // 此后 user 类型被收窄为非 null
 * ```
 */
export function assert(
  condition: unknown,
  message: string = 'Assertion failed',
): asserts condition {
  if (!condition) {
    throw new AssertionError(message);
  }
}

/**
 * 断言值已定义（非 null 且非 undefined）
 *
 * @param value - 值
 * @param message - 错误消息
 * @throws AssertionError 如果值为 null 或 undefined
 */
export function assertDefined<T>(
  value: T | null | undefined,
  message: string = 'Value must be defined',
): asserts value is T {
  if (value === null || value === undefined) {
    throw new AssertionError(message);
  }
}

/**
 * 断言值为字符串
 */
export function assertString(
  value: unknown,
  message: string = 'Value must be a string',
): asserts value is string {
  if (typeof value !== 'string') {
    throw new AssertionError(message);
  }
}

/**
 * 断言值为数字
 */
export function assertNumber(
  value: unknown,
  message: string = 'Value must be a number',
): asserts value is number {
  if (typeof value !== 'number' || Number.isNaN(value)) {
    throw new AssertionError(message);
  }
}

/**
 * 断言值为对象
 */
export function assertObject(
  value: unknown,
  message: string = 'Value must be an object',
): asserts value is Record<string, unknown> {
  if (typeof value !== 'object' || value === null || Array.isArray(value)) {
    throw new AssertionError(message);
  }
}

/**
 * 断言值为数组
 */
export function assertArray(
  value: unknown,
  message: string = 'Value must be an array',
): asserts value is unknown[] {
  if (!Array.isArray(value)) {
    throw new AssertionError(message);
  }
}

/**
 * 永不到达的代码路径
 *
 * 用于 exhaustive check
 *
 * @example
 * ```typescript
 * type Status = 'active' | 'inactive';
 *
 * function handleStatus(status: Status) {
 *   switch (status) {
 *     case 'active':
 *       return 'Active';
 *     case 'inactive':
 *       return 'Inactive';
 *     default:
 *       return assertNever(status);
 *   }
 * }
 * ```
 */
export function assertNever(value: never, message?: string): never {
  throw new AssertionError(
    message ?? `Unexpected value: ${JSON.stringify(value)}`,
  );
}

/**
 * 确保值已定义，返回值或抛出错误
 *
 * @param value - 值
 * @param message - 错误消息
 * @returns 确保后的值
 */
export function ensure<T>(
  value: T | null | undefined,
  message: string = 'Value must be defined',
): T {
  assertDefined(value, message);
  return value;
}

/**
 * 确保值已定义，否则返回默认值
 */
export function ensureOr<T>(value: T | null | undefined, defaultValue: T): T {
  return value ?? defaultValue;
}
