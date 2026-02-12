/**
 * @truss/core 统一错误码
 *
 * 错误码语义固定，不可随意更改：
 * - 0: 成功
 * - 1001: 通用失败（未登录/无权限/业务错误/依赖失败）
 * - 1002: 参数校验失败
 * - 1003: core 内部错误（配置缺失、schema 未安装或契约不满足、安全策略触发）
 */
export const ErrorCode = {
  /** 成功 */
  SUCCESS: 0,
  /** 通用失败：未登录、无权限、业务错误、依赖失败 */
  FAIL: 1001,
  /** 参数校验失败 */
  VALIDATE_FAIL: 1002,
  /** Core 内部错误：配置缺失、schema 未安装、契约不满足、安全策略触发 */
  CORE_ERROR: 1003,
} as const;

export type ErrorCodeType = (typeof ErrorCode)[keyof typeof ErrorCode];

/**
 * 默认错误消息映射
 */
export const ErrorMessages: Record<ErrorCodeType, string> = {
  [ErrorCode.SUCCESS]: 'Success',
  [ErrorCode.FAIL]: 'Operation failed',
  [ErrorCode.VALIDATE_FAIL]: 'Validation failed',
  [ErrorCode.CORE_ERROR]: 'Internal core error',
};
