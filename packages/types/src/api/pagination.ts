/**
 * 分页相关类型
 */

/**
 * 分页信息
 */
export interface PaginationInfo {
  /** 当前页码 */
  page: number;
  /** 每页大小 */
  size: number;
  /** 总记录数 */
  total: number;
  /** 总页数 */
  totalPages: number;
  /** 是否有上一页 */
  hasPrevious: boolean;
  /** 是否有下一页 */
  hasNext: boolean;
}

/**
 * 分页请求
 */
export interface PaginationRequest {
  page?: number;
  size?: number;
}

/**
 * 游标分页请求
 */
export interface CursorPaginationRequest {
  cursor?: string;
  limit?: number;
}

/**
 * 游标分页响应
 */
export interface CursorPaginatedData<T> {
  items: T[];
  nextCursor: string | null;
  hasMore: boolean;
}

/**
 * 偏移量分页请求
 */
export interface OffsetPaginationRequest {
  offset?: number;
  limit?: number;
}

/**
 * 计算分页信息
 */
export function calculatePagination(
  total: number,
  page: number,
  size: number,
): PaginationInfo {
  const totalPages = Math.ceil(total / size);

  return {
    page,
    size,
    total,
    totalPages,
    hasPrevious: page > 1,
    hasNext: page < totalPages,
  };
}

/**
 * 计算偏移量
 */
export function calculateOffset(page: number, size: number): number {
  return (page - 1) * size;
}

/**
 * 标准化分页参数
 */
export function normalizePagination(
  params: PaginationRequest,
  defaults: { page: number; size: number; maxSize: number },
): { page: number; size: number } {
  let page = params.page ?? defaults.page;
  let size = params.size ?? defaults.size;

  // 确保有效范围
  if (page < 1) page = 1;
  if (size < 1) size = 1;
  if (size > defaults.maxSize) size = defaults.maxSize;

  return { page, size };
}
