import type { ErrorHandler, MiddlewareHandler } from 'hono';
import { HTTPException } from 'hono/http-exception';
import type { CoreContextVariables } from '../context/types.js';
import { CoreError, type CoreResponse } from '../errors/CoreError.js';
import { ErrorCode } from '../errors/codes.js';

/**
 * 统一错误处理中间件
 *
 * 将所有错误转换为统一响应格式：
 * { code, message, data, traceId }
 */
export function errorMiddleware(): MiddlewareHandler<{
  Variables: Pick<CoreContextVariables, 'traceId'>;
}> {
  return async (c, next) => {
    try {
      await next();
    } catch (error) {
      const traceId = c.get('traceId') || 'unknown';

      // 处理 CoreError
      if (error instanceof CoreError) {
        const response = error.toResponse(traceId);
        return c.json(response, getHttpStatus(error.code));
      }

      // 处理 Hono HTTPException
      if (error instanceof HTTPException) {
        const response: CoreResponse<null> = {
          code: mapHttpStatusToCode(error.status),
          message: error.message || 'HTTP Error',
          data: null,
          traceId,
        };
        return c.json(response, error.status);
      }

      // 处理 Zod 验证错误
      if (error instanceof Error && error.name === 'ZodError') {
        const zodError = error as Error & { errors?: unknown[] };
        const response: CoreResponse<unknown> = {
          code: ErrorCode.VALIDATE_FAIL,
          message: 'Validation failed',
          data: zodError.errors,
          traceId,
        };
        return c.json(response, 400);
      }

      // 处理其他错误
      console.error(`[${traceId}] Unhandled error:`, error);

      const response: CoreResponse<null> = {
        code: ErrorCode.FAIL,
        message: error instanceof Error ? error.message : 'An unexpected error occurred',
        data: null,
            ? error.message
            : 'An unexpected error occurred',
        data: null,
        traceId,
      };

      return c.json(response, 500);
    }
  };
}

/**
 * 创建 Hono 错误处理器
 */
export function createErrorHandler(): ErrorHandler<{
  Variables: Pick<CoreContextVariables, 'traceId'>;
}> {
  return (error, c) => {
    const traceId = c.get('traceId') || 'unknown';

    if (error instanceof CoreError) {
      const response = error.toResponse(traceId);
      return c.json(response, getHttpStatus(error.code));
    }

    console.error(`[${traceId}] Error handler:`, error);

    const response: CoreResponse<null> = {
      code: ErrorCode.FAIL,
      message:
        error instanceof Error ? error.message : 'An unexpected error occurred',
      data: null,
      traceId,
    };

    return c.json(response, 500);
  };
}

/**
 * 错误码映射到 HTTP 状态码
 */
function getHttpStatus(code: number): number {
  switch (code) {
    case ErrorCode.SUCCESS:
      return 200;
    case ErrorCode.VALIDATE_FAIL:
      return 400;
    case ErrorCode.FAIL:
      return 400;
    case ErrorCode.CORE_ERROR:
      return 500;
    default:
      return 500;
  }
}

/**
 * HTTP 状态码映射到错误码
 */
function mapHttpStatusToCode(status: number): number {
  if (status >= 400 && status < 500) {
    return status === 400 ? ErrorCode.VALIDATE_FAIL : ErrorCode.FAIL;
  }
  return ErrorCode.CORE_ERROR;
}
