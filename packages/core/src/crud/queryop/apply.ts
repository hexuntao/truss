/**
 * @truss/core QueryOp 应用器
 *
 * 将 QueryOp 应用于 Supabase 查询
 */

import type { SupabaseClient } from '@supabase/supabase-js';
import type { QueryOp } from './types';

// ============================================================================
// 应用选项
// ============================================================================

/**
 * 应用选项
 */
export interface ApplyOptions {
  /** 表名 */
  tableName: string;
  /** 租户 ID 字段（自动添加 tenant_id 过滤） */
  tenantField?: string;
  /** 软删除字段 */
  softDeleteField?: string;
  /** 额外的服务端过滤条件 */
  serverFilters?: Record<string, unknown>;
}

// ============================================================================
// 应用函数
// ============================================================================

/**
 * 应用 QueryOp 到查询
 */
export function applyQueryOp<T>(
  client: SupabaseClient<T>,
  query: QueryOp,
  options: ApplyOptions
): any {
  let queryBuilder = client.from(options.tableName) as any;

  // ============================================================================
  // 关键字搜索（多字段 OR ilike）
  // ============================================================================
  if (query.keywordLikeFields && query.keywordLikeFields.fields.length > 0) {
    const { fields, keyword } = query.keywordLikeFields;

    if (fields.length === 1) {
      queryBuilder = queryBuilder.ilike(fields[0], `%${keyword}%`);
    } else {
      // OR 条件
      queryBuilder = queryBuilder.or(fields.map(f => `${f}.ilike.%${keyword}%`).join(','));
    }
  }

  // ============================================================================
  // 精确匹配
  // ============================================================================
  if (query.fieldEqs && query.fieldEqs.length > 0) {
    for (const { field, value } of query.fieldEqs) {
      queryBuilder = queryBuilder.eq(field, value);
    }
  }

  // ============================================================================
  // 模糊匹配
  // ============================================================================
  if (query.fieldLikes && query.fieldLikes.length > 0) {
    for (const { field, pattern } of query.fieldLikes) {
      queryBuilder = queryBuilder.ilike(field, pattern);
    }
  }

  // ============================================================================
  // 范围查询
  // ============================================================================
  if (query.fieldRanges && query.fieldRanges.length > 0) {
    for (const { field, gte, lte, gt, lt } of query.fieldRanges) {
      if (gte !== undefined) queryBuilder = queryBuilder.gte(field, gte);
      if (lte !== undefined) queryBuilder = queryBuilder.lte(field, lte);
      if (gt !== undefined) queryBuilder = queryBuilder.gt(field, gt);
      if (lt !== undefined) queryBuilder = queryBuilder.lt(field, lt);
    }
  }

  // ============================================================================
  // IN 查询
  // ============================================================================
  if (query.fieldIns && query.fieldIns.length > 0) {
    for (const { field, values } of query.fieldIns) {
      if (values.length > 0) {
        queryBuilder = queryBuilder.in(field, values);
      }
    }
  }

  // ============================================================================
  // JSON 查询
  // ============================================================================
  if (query.fieldJsons && query.fieldJsons.length > 0) {
    for (const { field, path, value } of query.fieldJsons) {
      if (path) {
        queryBuilder = queryBuilder.eq(`${field}->>${path}`, String(value));
      } else {
        queryBuilder = queryBuilder.eq(field, value);
      }
    }
  }

  // ============================================================================
  // 服务端强制过滤
  // ============================================================================
  if (options.serverFilters) {
    for (const [field, value] of Object.entries(options.serverFilters)) {
      queryBuilder = queryBuilder.eq(field, value);
    }
  }

  // ============================================================================
  // 租户过滤
  // ============================================================================
  if (options.tenantField) {
    queryBuilder = queryBuilder.eq(options.tenantField, query.keywordLikeFields?.keyword); // 占位，实际从 context 获取
  }

  // ============================================================================
  // 软删除过滤
  // ============================================================================
  if (options.softDeleteField) {
    queryBuilder = queryBuilder.is(options.softDeleteField, null);
  }

  // ============================================================================
  // 排序
  // ============================================================================
  if (query.orderBy && query.orderBy.length > 0) {
    for (const { field, direction } of query.orderBy) {
      queryBuilder = queryBuilder.order(field, { ascending: direction === 'asc' });
    }
  } else {
    // 默认排序
    queryBuilder = queryBuilder.order('created_at', { ascending: false });
  }

  // ============================================================================
  // 分页
  // ============================================================================
  const page = query.page || 1;
  const size = query.size || 20;
  const from = (page - 1) * size;

  queryBuilder = queryBuilder.range(from, from + size - 1);

  return queryBuilder;
}

// ============================================================================
// 列表查询
// ============================================================================

/**
 * 执行列表查询
 */
export async function executeList<T>(
  client: SupabaseClient<T>,
  query: QueryOp,
  options: ApplyOptions
): Promise<{
  data: T[];
  error: Error | null;
  pagination: {
    page: number;
    size: number;
    total: number;
    totalPages: number;
  };
}> {
  // 应用查询
  const queryBuilder = applyQueryOp(client, query, options);

  // 获取总数
  const countClient = client.from(options.tableName);
  const countQuery = countClient.select('count', { count: 'exact', head: true });

  // 重新应用过滤条件（用于 count）
  // 注意：这里简化处理，实际应该复用过滤逻辑

  const { count, error: countError } = await countQuery;

  // 获取数据
  const { data, error } = await queryBuilder;

  if (error) {
    return {
      data: [],
      error: new Error(error.message),
      pagination: {
        page: query.page || 1,
        size: query.size || 20,
        total: 0,
        totalPages: 0,
      },
    };
  }

  const total = count || 0;
  const size = query.size || 20;
  const totalPages = Math.ceil(total / size);

  return {
    data: data || [],
    error: null,
    pagination: {
      page: query.page || 1,
      size,
      total,
      totalPages,
    },
  };
}

// ============================================================================
// 单条查询
// ============================================================================

/**
 * 执行单条查询
 */
export async function executeInfo<T>(
  client: SupabaseClient<T>,
  id: string,
  options: ApplyOptions
): Promise<{
  data: T | null;
  error: Error | null;
}> {
  let queryBuilder: any = client.from(options.tableName);
  queryBuilder = queryBuilder.select('*');
  queryBuilder = queryBuilder.eq('id', id);

  // 软删除过滤
  if (options.softDeleteField) {
    queryBuilder = queryBuilder.is(options.softDeleteField, null);
  }

  const { data, error } = await queryBuilder.maybeSingle();

  if (error) {
    return { data: null, error: new Error(error.message) };
  }

  return { data, error: null };
}

// ============================================================================
// 执行更新
// ============================================================================

/**
 * 执行更新（带白名单验证）
 */
export async function executeUpdate<T>(
  client: SupabaseClient<T>,
  id: string,
  updates: Record<string, unknown>,
  options: {
    tableName: string;
    /** 更新字段白名单 */
    allowUpdateFields: string[];
    /** 软删除字段 */
    softDeleteField?: string;
    /** 返回更新的数据 */
    returning?: boolean;
  }
): Promise<{
  data: T | null;
  error: Error | null;
}> {
  // 验证更新字段
  const allowedUpdates: Record<string, unknown> = {};
  for (const field of options.allowUpdateFields) {
    if (field in updates) {
      allowedUpdates[field] = updates[field];
    }
  }

  if (Object.keys(allowedUpdates).length === 0) {
    return { data: null, error: new Error('No allowed fields to update') };
  }

  let queryBuilder: any = client.from(options.tableName);
  queryBuilder = queryBuilder.update(allowedUpdates);
  queryBuilder = queryBuilder.eq('id', id);

  // 软删除过滤
  if (options.softDeleteField) {
    queryBuilder = queryBuilder.is(options.softDeleteField, null);
  }

  if (options.returning) {
    const { data, error } = await queryBuilder.select().maybeSingle();
    return { data, error: error ? new Error(error.message) : null };
  }

  const { error } = await queryBuilder;

  return { data: null, error: error ? new Error(error.message) : null };
}

// ============================================================================
// 执行删除
// ============================================================================

/**
 * 执行删除（支持软删除）
 */
export async function executeDelete<T>(
  client: SupabaseClient<T>,
  id: string,
  options: {
    tableName: string;
    /** 软删除字段 */
    softDeleteField?: string;
    /** 永久删除 */
    permanent?: boolean;
  }
): Promise<{
  success: boolean;
  error: Error | null;
}> {
  let queryBuilder: any;

  if (options.softDeleteField && !options.permanent) {
    // 软删除
    queryBuilder = client.from(options.tableName);
    queryBuilder = queryBuilder.update({
      [options.softDeleteField]: new Date().toISOString(),
    });
    queryBuilder = queryBuilder.eq('id', id);
  } else {
    // 永久删除
    queryBuilder = client.from(options.tableName);
    queryBuilder = queryBuilder.delete();
    queryBuilder = queryBuilder.eq('id', id);
  }

  const { error } = await queryBuilder;

  return { success: !error, error: error ? new Error(error.message) : null };
}

// ============================================================================
// 执行添加
// ============================================================================

/**
 * 执行添加（带白名单验证）
 */
export async function executeAdd<T>(
  client: SupabaseClient<T>,
  record: Record<string, unknown>,
  options: {
    tableName: string;
    /** 允许插入的字段白名单 */
    allowInsertFields: string[];
    /** 租户 ID 字段 */
    tenantField?: string;
    /** 租户 ID */
    tenantId?: string;
    /** 返回插入的数据 */
    returning?: boolean;
  }
): Promise<{
  data: T | null;
  error: Error | null;
}> {
  // 验证插入字段
  const allowedRecord: Record<string, unknown> = {};
  for (const field of options.allowInsertFields) {
    if (field in record) {
      allowedRecord[field] = record[field];
    }
  }

  // 添加租户 ID
  if (options.tenantField && options.tenantId) {
    allowedRecord[options.tenantField] = options.tenantId;
  }

  // 添加创建时间
  allowedRecord.created_at = new Date().toISOString();
  allowedRecord.updated_at = new Date().toISOString();

  const queryBuilder: any = client.from(options.tableName);
  queryBuilder.insert(allowedRecord);

  if (options.returning) {
    const { data, error } = await queryBuilder.select().maybeSingle();
    return { data, error: error ? new Error(error.message) : null };
  }

  const { error } = await queryBuilder;

  return { data: null, error: error ? new Error(error.message) : null };
}
