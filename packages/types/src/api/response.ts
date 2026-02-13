/**
 * API 响应类型
 */

/**
 * 基础 API 响应
 */
export interface ApiResponse<T = unknown> {
  /** 响应码：0 = 成功，其他 = 错误 */
  code: number;
  /** 响应消息 */
  message: string;
  /** 响应数据 */
  data: T;
  /** 请求追踪 ID */
  traceId: string;
}

/**
 * 成功响应
 */
export interface SuccessResponse<T = unknown> extends ApiResponse<T> {
  code: 0;
}

/**
 * 错误响应
 */
export interface ErrorResponse extends ApiResponse<null> {
  code: Exclude<number, 0>;
}

/**
 * 分页数据
 */
export interface PaginatedData<T> {
  /** 数据列表 */
  list: T[];
  /** 总记录数 */
  total: number;
  /** 当前页码 */
  page: number;
  /** 每页大小 */
  size: number;
  /** 总页数 */
  totalPages: number;
}

/**
 * 分页响应
 */
export interface PaginatedResponse<T> extends SuccessResponse<
  PaginatedData<T>
> {}

/**
 * 列表响应
 */
export interface ListResponse<T> extends SuccessResponse<T[]> {}

/**
 * 单条记录响应
 */
export interface ItemResponse<T> extends SuccessResponse<T> {}

/**
 * 空响应
 */
export interface EmptyResponse extends SuccessResponse<null> {}

/**
 * 布尔响应
 */
export interface BooleanResponse extends SuccessResponse<boolean> {}

/**
 * 创建响应
 */
export interface CreateResponse<T> extends SuccessResponse<T> {}

/**
 * 更新响应
 */
export interface UpdateResponse<T> extends SuccessResponse<T> {}

/**
 * 删除响应
 */
export interface DeleteResponse extends SuccessResponse<{ id: string }> {}

/**
 * 批量操作响应
 */
export interface BatchResponse extends SuccessResponse<{
  success: number;
  failed: number;
  errors?: Array<{ id: string; error: string }>;
}> {}

/**
 * 创建成功响应
 */
export function createSuccessResponse<T>(
  data: T,
  traceId: string,
): SuccessResponse<T> {
  return {
    code: 0,
    message: 'Success',
    data,
    traceId,
  };
}

/**
 * 创建错误响应
 */
export function createErrorResponse(
  code: number,
  message: string,
  traceId: string,
): ErrorResponse {
  return {
    code,
    message,
    data: null,
    traceId,
  };
}

/**
 * 创建分页响应
 */
export function createPaginatedResponse<T>(
  list: T[],
  total: number,
  page: number,
  size: number,
  traceId: string,
): PaginatedResponse<T> {
  return {
    code: 0,
    message: 'Success',
    data: {
      list,
      total,
      page,
      size,
      totalPages: Math.ceil(total / size),
    },
    traceId,
  };
}
