/**
 * 数据库相关类型
 */

/**
 * 时间戳字段
 */
export interface Timestamps {
  created_at: string;
  updated_at: string;
}

/**
 * 软删除字段
 */
export interface SoftDelete {
  deleted_at: string | null;
}

/**
 * 基础实体
 */
export interface BaseEntity extends Timestamps {
  id: string;
}

/**
 * 租户范围实体
 */
export interface TenantScopedEntity extends BaseEntity {
  tenant_id: string;
}

/**
 * 数据库操作类型
 */
export type DatabaseOperation = 'SELECT' | 'INSERT' | 'UPDATE' | 'DELETE';

/**
 * 排序方向
 */
export type SortDirection = 'asc' | 'desc';

/**
 * 排序配置
 */
export interface SortConfig {
  field: string;
  direction: SortDirection;
}

/**
 * 过滤操作符
 */
export type FilterOperator =
  | 'eq' // 等于
  | 'neq' // 不等于
  | 'gt' // 大于
  | 'gte' // 大于等于
  | 'lt' // 小于
  | 'lte' // 小于等于
  | 'like' // 模糊匹配
  | 'ilike' // 不区分大小写模糊匹配
  | 'in' // 在列表中
  | 'is' // IS (用于 null)
  | 'not'; // NOT

/**
 * 过滤条件
 */
export interface FilterCondition {
  field: string;
  operator: FilterOperator;
  value: unknown;
}

/**
 * 查询选项
 */
export interface QueryOptions {
  filters?: FilterCondition[];
  sort?: SortConfig[];
  limit?: number;
  offset?: number;
  select?: string[];
}

/**
 * 创建输入类型（排除自动生成字段）
 */
export type CreateInput<T extends BaseEntity> = Omit<
  T,
  'id' | 'created_at' | 'updated_at'
>;

/**
 * 更新输入类型
 */
export type UpdateInput<T extends BaseEntity> = Partial<
  Omit<T, 'id' | 'created_at' | 'updated_at'>
>;

/**
 * 数据库行类型（添加可能的 null）
 */
export type DatabaseRow<T> = {
  [K in keyof T]: T[K] | null;
};

/**
 * 关联查询结果
 */
export type WithRelation<T, K extends string, R> = T & {
  [P in K]: R;
};

/**
 * 可选关联查询结果
 */
export type WithOptionalRelation<T, K extends string, R> = T & {
  [P in K]?: R;
};

/**
 * 数据库事务回调
 */
export type TransactionCallback<T> = (tx: unknown) => Promise<T>;

/**
 * 批量操作结果
 */
export interface BatchResult {
  success: number;
  failed: number;
  errors?: Array<{ index: number; error: string }>;
}
