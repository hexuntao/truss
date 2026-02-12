import { CoreError } from './CoreError.js';
import { ErrorCode } from './codes.js';

/**
 * 抛出通用失败错误 (1001)
 */
export function fail(message: string, data?: unknown): never {
  throw new CoreError(ErrorCode.FAIL, message, { data });
}

/**
 * 抛出参数校验失败错误 (1002)
 */
export function validateFail(message: string, data?: unknown): never {
  throw new CoreError(ErrorCode.VALIDATE_FAIL, message, { data });
}

/**
 * 抛出 Core 内部错误 (1003)
 */
export function coreFail(message: string, data?: unknown): never {
  throw new CoreError(ErrorCode.CORE_ERROR, message, { data });
}

/**
 * 创建成功响应
 */
export function success<T>(
  data: T,
  traceId: string,
): {
  code: 0;
  message: string;
  data: T;
  traceId: string;
} {
  return {
    code: 0,
    message: 'Success',
    data,
    traceId,
  };
}
   data,
    traceId,
  };
}
