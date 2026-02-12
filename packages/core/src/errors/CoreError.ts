import { ErrorCode, type ErrorCodeType, ErrorMessages } from './codes.js';

/**
 * Core 统一错误类
 */
export class CoreError extends Error {
  public readonly code: ErrorCodeType;
  public readonly data?: unknown;
  public readonly traceId?: string;

  constructor(
    code: ErrorCodeType,
    message?: string,
    options?: { data?: unknown; traceId?: string; cause?: Error },
  ) {
    super(message ?? ErrorMessages[code]);
    this.name = 'CoreError';
    this.code = code;
    this.data = options?.data;
    this.traceId = options?.traceId;
    if (options?.cause) {
      this.cause = options.cause;
    }
  }

  /**
   * 转换为标准响应对象
   */
  toResponse(traceId?: string): CoreResponse<null> {
    return {
      code: this.code,
      message: this.message,
      data: null,
      traceId: this.traceId ?? traceId ?? '',
    };
  }
}

/**
 * 统一响应类型
 */
export interface CoreResponse<T> {
  code: number;
  message: string;
  data: T;
  traceId: string;
}
