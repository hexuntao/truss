/**
 * Result 类型 - 用于表示可能失败的操作结果
 *
 * 类似于 Rust 的 Result 类型，避免使用异常处理控制流
 */

/**
 * 成功结果
 */
export interface Ok<T> {
  readonly ok: true;
  readonly value: T;
}

/**
 * 失败结果
 */
export interface Err<E> {
  readonly ok: false;
  readonly error: E;
}

/**
 * Result 类型
 */
export type Result<T, E = Error> = Ok<T> | Err<E>;

/**
 * 创建成功结果
 */
export function ok<T>(value: T): Ok<T> {
  return { ok: true, value };
}

/**
 * 创建失败结果
 */
export function err<E>(error: E): Err<E> {
  return { ok: false, error };
}

/**
 * 检查是否为成功结果
 */
export function isOk<T, E>(result: Result<T, E>): result is Ok<T> {
  return result.ok;
}

/**
 * 检查是否为失败结果
 */
export function isErr<T, E>(result: Result<T, E>): result is Err<E> {
  return !result.ok;
}

/**
 * 获取成功值，失败时返回默认值
 */
export function unwrapOr<T, E>(result: Result<T, E>, defaultValue: T): T {
  return result.ok ? result.value : defaultValue;
}

/**
 * 获取成功值，失败时抛出错误
 */
export function unwrap<T, E>(result: Result<T, E>): T {
  if (result.ok) {
    return result.value;
  }
  throw result.error instanceof Error
    ? result.error
    : new Error(String(result.error));
}

/**
 * 获取错误值，成功时返回 undefined
 */
export function unwrapErr<T, E>(result: Result<T, E>): E | undefined {
  return result.ok ? undefined : result.error;
}

/**
 * 映射成功值
 */
export function map<T, U, E>(
  result: Result<T, E>,
  fn: (value: T) => U,
): Result<U, E> {
  return result.ok ? ok(fn(result.value)) : result;
}

/**
 * 映射失败值
 */
export function mapErr<T, E, F>(
  result: Result<T, E>,
  fn: (error: E) => F,
): Result<T, F> {
  return result.ok ? result : err(fn(result.error));
}

/**
 * 链式操作（flatMap）
 */
export function andThen<T, U, E>(
  result: Result<T, E>,
  fn: (value: T) => Result<U, E>,
): Result<U, E> {
  return result.ok ? fn(result.value) : result;
}

/**
 * 将 Promise 转换为 Result
 */
export async function fromPromise<T, E = Error>(
  promise: Promise<T>,
  errorMapper?: (error: unknown) => E,
): Promise<Result<T, E>> {
  try {
    const value = await promise;
    return ok(value);
  } catch (error) {
    const mappedError = errorMapper ? errorMapper(error) : (error as E);
    return err(mappedError);
  }
}

/**
 * 将可能抛出异常的函数转换为返回 Result 的函数
 */
export function tryCatch<T, E = Error>(
  fn: () => T,
  errorMapper?: (error: unknown) => E,
): Result<T, E> {
  try {
    return ok(fn());
  } catch (error) {
    const mappedError = errorMapper ? errorMapper(error) : (error as E);
    return err(mappedError);
  }
}

/**
 * 组合多个 Result，全部成功返回值数组，任一失败返回第一个错误
 */
export function all<T, E>(results: Result<T, E>[]): Result<T[], E> {
  const values: T[] = [];

  for (const result of results) {
    if (!result.ok) {
      return result;
    }
    values.push(result.value);
  }

  return ok(values);
}
