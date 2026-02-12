import type { SupabaseClient } from '@supabase/supabase-js';
import type { Context } from 'hono';
import type { CoreContext, CoreContextVariables } from '../context/types.js';
import { fail } from '../errors/helpers.js';

/**
 * 服务层基类
 *
 * 提供标准 CRUD 操作的默认实现，支持覆写和钩子
 *
 * ⚠️ 重要：
 * - 默认使用 ctx.sb.asUser（遵循 RLS）
 * - 复杂查询建议使用 schema 提供的 view/rpc
 */
export abstract class BaseService<
  T extends Record<string, unknown> = Record<string, unknown>,
> {
  /** 表名 */
  protected abstract tableName: string;

  /** 主键字段 */
  protected primaryKey: string = 'id';

  /** 允许更新的字段 */
  protected allowUpdateFields?: string[];

  /** 允许创建的字段 */
  protected allowCreateFields?: string[];

  /** 软删除字段 */
  protected softDeleteField?: string;

  /**
   * 获取 Supabase 客户端
   * 默认使用 asUser（遵循 RLS）
   */
  protected getClient(ctx: CoreContext): SupabaseClient {
    return ctx.get('sb').asUser;
  }

  /**
   * 获取当前租户 ID
   */
  protected getTenantId(ctx: CoreContext): string | null {
    return ctx.get('tenant')?.tenantId ?? null;
  }

  /**
   * 获取当前用户 ID
   */
  protected getUserId(ctx: CoreContext): string | null {
    const session = ctx.get('session');
    return session.authenticated ? session.userId : null;
  }

  /**
   * 调用 RPC 函数
   */
  protected async rpc<R = unknown>(
    ctx: CoreContext,
    fn: string,
    args: Record<string, unknown> = {},
  ): Promise<R> {
    const { data, error } = await this.getClient(ctx).rpc(fn, args);

    if (error) {
      fail(`RPC ${fn} failed: ${error.message}`, { error });
    }

    return data as R;
  }

  // ============ 钩子方法（可覆写）============

  /**
   * 新增前钩子
   */
  protected async beforeAdd(
    ctx: CoreContext,
    data: Partial<T>,
  ): Promise<Partial<T>> {
    return data;
  }

  /**
   * 新增后钩子
   */
  protected async afterAdd(ctx: CoreContext, result: T): Promise<void> {
    // 默认空实现
  }

  /**
   * 更新前钩子
   */
  protected async beforeUpdate(
    ctx: CoreContext,
    id: string,
    data: Partial<T>,
  ): Promise<Partial<T>> {
    return data;
  }

  /**
   * 更新后钩子
   */
  protected async afterUpdate(ctx: CoreContext, result: T): Promise<void> {
    // 默认空实现
  }

  /**
   * 删除前钩子
   */
  protected async beforeDelete(ctx: CoreContext, id: string): Promise<void> {
    // 默认空实现
  }

  /**
   * 删除后钩子
   */
  protected async afterDelete(ctx: CoreContext, id: string): Promise<void> {
    // 默认空实现
  }

  /**
   * 查询前钩子（修改查询条件）
   */
  protected async beforeQuery(
    ctx: CoreContext,
    query: ReturnType<SupabaseClient['from']>,
  ): Promise<ReturnType<SupabaseClient['from']>> {
    return query;
  }

  // ============ CRUD 方法（可覆写）============

  /**
   * 新增
   */
  async add(ctx: CoreContext, input: Partial<T>): Promise<T> {
    let data = { ...input };

    // 字段过滤
    if (this.allowCreateFields) {
      const filtered: Partial<T> = {};
      for (const field of this.allowCreateFields) {
        if (field in data) {
          (filtered as Record<string, unknown>)[field] = (
            data as Record<string, unknown>
          )[field];
        }
      }
      data = filtered;
    }

    // 自动注入租户
    const tenantId = this.getTenantId(ctx);
    if (tenantId) {
      (data as Record<string, unknown>)['tenant_id'] = tenantId;
    }

    // 前钩子
    data = await this.beforeAdd(ctx, data);

    const { data: result, error } = await this.getClient(ctx)
      .from(this.tableName)
      .insert(data)
      .select()
      .single();

    if (error) {
      fail(`Failed to add: ${error.message}`, { error });
    }

    // 后钩子
    await this.afterAdd(ctx, result as T);

    return result as T;
  }

  /**
   * 更新
   */
  async update(ctx: CoreContext, id: string, input: Partial<T>): Promise<T> {
    let data = { ...input };

    // 字段过滤
    if (this.allowUpdateFields) {
      const filtered: Partial<T> = {};
      for (const field of this.allowUpdateFields) {
        if (field in data) {
          (filtered as Record<string, unknown>)[field] = (
            data as Record<string, unknown>
          )[field];
        }
      }
      data = filtered;

      if (Object.keys(data).length === 0) {
        fail('No valid update fields provided', { code: 'NO_VALID_FIELDS' });
      }
    }

    // 前钩子
    data = await this.beforeUpdate(ctx, id, data);

    const { data: result, error } = await this.getClient(ctx)
      .from(this.tableName)
      .update(data)
      .eq(this.primaryKey, id)
      .select()
      .single();

    if (error) {
      fail(`Failed to update: ${error.message}`, { error });
    }

    // 后钩子
    await this.afterUpdate(ctx, result as T);

    return result as T;
  }

  /**
   * 删除
   */
  async delete(ctx: CoreContext, id: string): Promise<void> {
    // 前钩子
    await this.beforeDelete(ctx, id);

    if (this.softDeleteField) {
      // 软删除
      const { error } = await this.getClient(ctx)
        .from(this.tableName)
        .update({ [this.softDeleteField]: new Date().toISOString() })
        .eq(this.primaryKey, id);

      if (error) {
        fail(`Failed to delete: ${error.message}`, { error });
      }
    } else {
      // 硬删除
      const { error } = await this.getClient(ctx)
        .from(this.tableName)
        .delete()
        .eq(this.primaryKey, id);

      if (error) {
        fail(`Failed to delete: ${error.message}`, { error });
      }
    }

    // 后钩子
    await this.afterDelete(ctx, id);
  }

  /**
   * 获取单条记录
   */
  async info(ctx: CoreContext, id: string): Promise<T | null> {
    let query = this.getClient(ctx).from(this.tableName);

    // 软删除过滤
    if (this.softDeleteField) {
      query = query.is(this.softDeleteField, null);
    }

    query = await this.beforeQuery(ctx, query);

    const { data, error } = await query.eq(this.primaryKey, id).single();

    if (error) {
      if (error.code === 'PGRST116') {
        return null; // Not found
      }
      fail(`Failed to get info: ${error.message}`, { error });
    }

    return data as T;
  }

  /**
   * 获取列表
   */
  async list(
    ctx: CoreContext,
    filters: Record<string, unknown> = {},
  ): Promise<T[]> {
    let query = this.getClient(ctx).from(this.tableName).select('*');

    // 软删除过滤
    if (this.softDeleteField) {
      query = query.is(this.softDeleteField, null);
    }

    // 应用过滤条件
    for (const [key, value] of Object.entries(filters)) {
      if (value !== undefined && value !== null) {
        query = query.eq(key, value);
      }
    }

    query = await this.beforeQuery(ctx, query);

    const { data, error } = await query;

    if (error) {
      fail(`Failed to list: ${error.message}`, { error });
    }

    return (data ?? []) as T[];
  }

  /**
   * 分页查询
   */
  async page(
    ctx: CoreContext,
    options: {
      page?: number;
      size?: number;
      filters?: Record<string, unknown>;
      orderBy?: Array<{ field: string; direction: 'asc' | 'desc' }>;
    } = {},
  ): Promise<{
    list: T[];
    total: number;
    page: number;
    size: number;
    totalPages: number;
  }> {
    const { page = 1, size = 20, filters = {}, orderBy = [] } = options;

    let query = this.getClient(ctx)
      .from(this.tableName)
      .select('*', { count: 'exact' });

    // 软删除过滤
    if (this.softDeleteField) {
      query = query.is(this.softDeleteField, null);
    }

    // 应用过滤条件
    for (const [key, value] of Object.entries(filters)) {
      if (value !== undefined && value !== null) {
        query = query.eq(key, value);
      }
    }

    // 应用排序
    for (const { field, direction } of orderBy) {
      query = query.order(field, { ascending: direction === 'asc' });
    }

    query = await this.beforeQuery(ctx, query);

    // 分页
    const offset = (page - 1) * size;
    const { data, error, count } = await query.range(offset, offset + size - 1);

    if (error) {
      fail(`Failed to page: ${error.message}`, { error });
    }

    const total = count ?? 0;

    return {
      list: (data ?? []) as T[],
      total,
      page,
      size,
      totalPages: Math.ceil(total / size),
    };
  }
}
