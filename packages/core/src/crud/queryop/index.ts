import type { SupabaseClient } from '@supabase/supabase-js';
import type { Context } from 'hono';
import type { CoreContextVariables } from '../../context/types.js';
import type { ParsedQueryOp, QueryOpConfig } from './types.js';

/**
 * 应用 QueryOp 到 Supabase 查询
 *
 * ⚠️ 复杂 join/聚合必须用 schema 提供的 view/rpc
 * 这些 view 必须使用 security_invoker=true（Postgres 15+）
 */
export function applyQueryOp<T extends Record<string, unknown>>(
  query: ReturnType<SupabaseClient['from']>,
  parsed: ParsedQueryOp,
  config: QueryOpConfig,
  ctx?: Context<{ Variables: CoreContextVariables }>,
): ReturnType<SupabaseClient['from']> {
  let q = query;

  // 应用服务端强制过滤
  if (config.where && ctx) {
    const whereConditions = config.where(ctx);
    for (const [key, value] of Object.entries(whereConditions)) {
      q = q.eq(key, value);
    }
  }

  // 应用关键词搜索
  if (
    parsed.keyword &&
    config.keyWordLikeFields &&
    config.keyWordLikeFields.length > 0
  ) {
    // 构建 OR 条件
    const orConditions = config.keyWordLikeFields
      .map(field => `${field}.ilike.%${escapeLike(parsed.keyword!)}%`)
      .join(',');
    q = q.or(orConditions);
  }

  // 应用精确匹配
  for (const [field, value] of Object.entries(parsed.eqFilters)) {
    q = q.eq(field, value);
  }

  // 应用模糊匹配
  for (const [field, value] of Object.entries(parsed.likeFilters)) {
    q = q.ilike(field, `%${escapeLike(value)}%`);
  }

  // 应用选择字段
  if (parsed.selectFields.length > 0) {
    q = q.select(parsed.selectFields.join(','));
  }

  // 应用排序
  for (const { field, direction } of parsed.orderBy) {
    q = q.order(field, { ascending: direction === 'asc' });
  }

  return q;
}

/**
 * 应用分页并执行查询
 */
export async function applyPagination<T>(
  query: ReturnType<SupabaseClient['from']>,
  page: number,
  size: number,
): Promise<{
  data: T[];
  total: number;
  page: number;
  size: number;
  totalPages: number;
}> {
  // 计算偏移量
  const offset = (page - 1) * size;

  // 执行分页查询
  const { data, error, count } = await query
    .range(offset, offset + size - 1)
    .returns<T[]>();

  if (error) {
    throw error;
  }

  const total = count ?? 0;
  const totalPages = Math.ceil(total / size);

  return {
    data: data ?? [],
    total,
    page,
    size,
    totalPages,
  };
}

/**
 * 转义 LIKE 查询中的特殊字符
 */
function escapeLike(str: string): string {
  return str.replace(/[%_\\]/g, '\\$&');
}
