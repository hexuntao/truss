/**
 * @truss/core 统一错误处理中间件
 *
 * 统一响应格式：
 * { code: number, message: string, data?: unknown, traceId: string }
 *
 * 错误码：
 * - 0: 成功
 * - 1001: 通用失败
 * - 1002: 参数校验失败
 * - 1003: Core 内部错误
 */

import type { Context, Next } from 'hono';
import type { ErrCode, TrussResponse } from '../config/types';
import { getOrCreateTraceId } from './traceId';

// ============================================================================
// 错误类
// ============================================================================

/**
 * 基础错误类
 */
export class TrussError extends Error {
  code: ErrCode;
  data?: unknown;
  traceId: string;

  constructor(
    code: ErrCode,
    message: string,
    options?: {
      data?: unknown;
      cause?: Error;
    }
  ) {
    super(message, { cause: options?.cause });
    this.name = 'TrussError';
    this.code = code;
    this.data = options?.data;
    this.traceId = '';
  }
}

/**
 * 参数校验失败错误
 */
export class ValidationError extends TrussError {
  constructor(message: string, data?: unknown) {
    super(1002 as ErrCode, message, { data });
    this.name = 'ValidationError';
  }
}

/**
 * Core 内部错误
 */
export class CoreError extends TrussError {
  constructor(message: string, data?: unknown, cause?: Error) {
    super(1003 as ErrCode, message, { data, cause });
    this.name = 'CoreError';
  }
}

/**
 * 通用失败错误
 */
export class FailError extends TrussError {
  constructor(message: string, data?: unknown) {
    super(1001 as ErrCode, message, { data });
    this.name = 'FailError';
  }
}

// ============================================================================
// 便捷方法
// ============================================================================

/**
 * 创建失败响应
 */
export function fail<T = unknown>(
  c: Context,
  message: string,
  code: ErrCode = 1001 as ErrCode,
  data?: T
): TrussResponse<T> {
  return {
    code,
    message,
    data,
    traceId: getOrCreateTraceId(c),
  };
}

/**
 * 校验失败响应
 */
export function validationFail<T = unknown>(
  c: Context,
  message: string,
  data?: T
): TrussResponse<T> {
  return fail(c, message, 1002 as ErrCode, data);
}

/**
 * Core 错误响应
 */
export function coreFail<T = unknown>(c: Context, message: string, data?: T): TrussResponse<T> {
  return fail(c, message, 1003 as ErrCode, data);
}

// ============================================================================
// 错误处理中间件
// ============================================================================

// ============================================================================
// HTTP 状态码映射
// ============================================================================

/**
 * 业务错误码到 HTTP 状态码的映射
 */
const ERR_CODE_TO_HTTP_STATUS: Record<number, number> = {
  // 通用失败 (1001) -> 400 Bad Request
  1001: 400,
  // 参数校验失败 (1002) -> 400 Bad Request
  1002: 400,
  // Core 内部错误 (1003) -> 500 Internal Server Error
  1003: 500,
};

/**
 * 将业务错误码转换为 HTTP 状态码
 */
function errCodeToHttpStatus(code: number): number {
  return ERR_CODE_TO_HTTP_STATUS[code] ?? 400;
}

/**
 * 统一错误处理中间件
 *
 * - 捕获所有异常
 * - 转换为统一响应格式
 * - 记录错误日志（生产环境不输出堆栈）
 */
export function createErrorMiddleware(options?: {
  /** 生产环境隐藏错误详情 */
  prodHideDetails?: boolean;
  /** 自定义日志函数 */
  logger?: (error: Error, traceId: string) => void;
}) {
  const logger = options?.logger ?? defaultLogger;

  return async function errorMiddleware(c: Context, next: Next): Promise<void> {
    try {
      await next();
    } catch (error) {
      const traceId = getOrCreateTraceId(c);
      const isProd = process.env.NODE_ENV === 'production';

      if (error instanceof TrussError) {
        // 已知的业务错误
        error.traceId = traceId;
        logger(error, traceId);

        // 业务错误码转换为正确的 HTTP 状态码
        const statusCode = errCodeToHttpStatus(error.code);
        c.status(statusCode as 400 | 401 | 403 | 404 | 500);
        c.json(fail(c, error.message, error.code, error.data));
      } else if (error instanceof Error) {
        // 未知错误
        const message =
          isProd && options?.prodHideDetails ? 'Internal server error' : error.message;

        logger(error, traceId);

        c.status(500);
        c.json(coreFail(c, message, isProd ? undefined : { stack: error.stack }));
      } else {
        // 完全未知的错误类型
        logger(new Error(String(error)), traceId);

        c.status(500);
        c.json(coreFail(c, 'Unknown error', { error: String(error) }));
      }
    }
  };
}

/**
 * 默认日志记录器
 */
function defaultLogger(error: Error, traceId: string): void {
  const level = error instanceof CoreError || error instanceof ValidationError ? 'warn' : 'error';
  console[level](`[${traceId}] ${error.name}: ${error.message}`);
  if (error.stack) {
    console[level](error.stack);
  }
}

/**
 * 抛出参数校验失败
 */
export function throwValidationFail(message: string, data?: unknown): never {
  throw new ValidationError(message, data);
}

/**
 * 抛出 Core 内部错误
 */
export function throwCoreError(message: string, data?: unknown, cause?: Error): never {
  throw new CoreError(message, data, cause);
}

/**
 * 抛出通用失败
 */
export function throwFail(message: string, data?: unknown): never {
  throw new FailError(message, data);
}

/**
 * 断言辅助函数
 */
export function assert(
  condition: unknown,
  message: string,
  code: ErrCode = 1001 as ErrCode
): asserts condition {
  if (!condition) {
    throw new TrussError(code, message);
  }
}

/**
 * 断言并返回类型
 */
export function assertType<T>(
  value: T | undefined | null,
  message: string,
  code: ErrCode = 1001 as ErrCode
): T {
  if (value === undefined || value === null) {
    throw new TrussError(code, message);
  }
  return value;
}
