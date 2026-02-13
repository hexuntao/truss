/**
 * API 错误类型
 */

/**
 * 错误详情
 */
export interface ErrorDetail {
  /** 字段名 */
  field?: string;
  /** 错误消息 */
  message: string;
  /** 错误码 */
  code?: string;
  /** 附加数据 */
  meta?: Record<string, unknown>;
}

/**
 * 验证错误
 */
export interface ValidationError {
  /** 字段路径 */
  path: string[];
  /** 错误消息 */
  message: string;
  /** 错误类型 */
  type: string;
  /** 接收到的值 */
  received?: unknown;
  /** 期望的类型/值 */
  expected?: string;
}

/**
 * API 错误
 */
export interface ApiError {
  /** 错误码 */
  code: number;
  /** 错误消息 */
  message: string;
  /** 错误详情 */
  details?: ErrorDetail[];
  /** 验证错误 */
  validationErrors?: ValidationError[];
  /** 追踪 ID */
  traceId: string;
  /** 时间戳 */
  timestamp: string;
}

/**
 * HTTP 错误映射
 */
export interface HttpErrorInfo {
  status: number;
  statusText: string;
  code: number;
  message: string;
}

/**
 * 常见 HTTP 错误
 */
export const HTTP_ERRORS: Record<number, Omit<HttpErrorInfo, 'status'>> = {
  400: {
    statusText: 'Bad Request',
    code: 1002,
    message: 'Invalid request parameters',
  },
  401: {
    statusText: 'Unauthorized',
    code: 2001,
    message: 'Authentication required',
  },
  403: { statusText: 'Forbidden', code: 3001, message: 'Permission denied' },
  404: { statusText: 'Not Found', code: 1004, message: 'Resource not found' },
  409: { statusText: 'Conflict', code: 1006, message: 'Resource conflict' },
  422: {
    statusText: 'Unprocessable Entity',
    code: 1002,
    message: 'Validation failed',
  },
  429: {
    statusText: 'Too Many Requests',
    code: 1007,
    message: 'Rate limit exceeded',
  },
  500: {
    statusText: 'Internal Server Error',
    code: 5006,
    message: 'Internal server error',
  },
  502: {
    statusText: 'Bad Gateway',
    code: 5005,
    message: 'External service error',
  },
  503: {
    statusText: 'Service Unavailable',
    code: 5007,
    message: 'Service unavailable',
  },
  504: {
    statusText: 'Gateway Timeout',
    code: 5008,
    message: 'Request timeout',
  },
};
