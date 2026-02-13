/**
 * API 请求类型
 */

/**
 * 基础查询参数
 */
export interface BaseQueryParams {
  /** 关键词搜索 */
  keyword?: string;
  /** 选择字段（逗号分隔） */
  select?: string;
  /** 排序（格式：field:asc,field2:desc） */
  orderBy?: string;
}

/**
 * 分页查询参数
 */
export interface PaginationParams {
  /** 页码（从 1 开始） */
  page?: number;
  /** 每页大小 */
  size?: number;
}

/**
 * 完整查询参数
 */
export interface QueryParams extends BaseQueryParams, PaginationParams {
  /** 其他过滤字段 */
  [key: string]: string | number | boolean | undefined;
}

/**
 * ID 参数
 */
export interface IdParam {
  id: string;
}

/**
 * IDs 参数（批量操作）
 */
export interface IdsParam {
  ids: string[];
}

/**
 * 租户参数
 */
export interface TenantParam {
  tenantId: string;
}

/**
 * 创建请求体基础类型
 */
export interface CreateBody<T> {
  data: T;
}

/**
 * 更新请求体基础类型
 */
export interface UpdateBody<T> {
  id: string;
  data: Partial<T>;
}

/**
 * 批量创建请求体
 */
export interface BatchCreateBody<T> {
  items: T[];
}

/**
 * 批量更新请求体
 */
export interface BatchUpdateBody<T> {
  items: Array<{ id: string; data: Partial<T> }>;
}

/**
 * 排序请求体
 */
export interface SortBody {
  items: Array<{ id: string; sort_order: number }>;
}

/**
 * 文件上传参数
 */
export interface FileUploadParams {
  file: File;
  folder?: string;
  filename?: string;
}

/**
 * 导出参数
 */
export interface ExportParams extends BaseQueryParams {
  format?: 'csv' | 'xlsx' | 'json';
  columns?: string[];
}

/**
 * 导入参数
 */
export interface ImportParams {
  file: File;
  mode?: 'insert' | 'upsert' | 'update';
  mapping?: Record<string, string>;
}
