/**
 * @truss/core BaseService
 *
 * 基础服务类，支持 CRUD 操作和 hooks
 */

import type { SupabaseClient } from '@supabase/supabase-js';
import type { Context } from 'hono';
import type { CrudAction, PaginationParams, PaginationResult } from '../config/types';
import { getSupabaseClient } from '../middleware/session';
import { getTenantId } from '../middleware/tenant';

// ============================================================================
// BaseService 配置
// ============================================================================

/**
 * BaseService 配置
 */
export interface BaseServiceConfig {
  /** 表名 */
  tableName: string;
  /** 租户 ID 字段 */
  tenantField?: string;
  /** 软删除配置 */
  softDelete?: {
    enabled: boolean;
    field?: string;
  };
  /** 允许的字段白名单 */
  allowFields?: {
    select?: string[];
    insert?: string[];
    update?: string[];
    filter?: string[];
    sort?: string[];
  };
}

/**
 * Hook 函数类型
 */
export type ModifyHook<T = unknown> = (
  data: T,
  context: { c: Context; action: CrudAction }
) => T | Promise<T>;

// ============================================================================
// BaseService
// ============================================================================

/**
 * 基础服务类
 */
export class BaseService<T extends Record<string, unknown> = Record<string, unknown>> {
  protected config: BaseServiceConfig;
  protected c: Context;

  constructor(c: Context, config: BaseServiceConfig) {
    this.c = c;
    this.config = config;
  }

  /**
   * 获取 Supabase 客户端
   */
  protected get client(): SupabaseClient<T> {
    return getSupabaseClient(this.c) as SupabaseClient<T>;
  }

  /**
   * 获取租户 ID
   */
  protected get tenantId(): string | null {
    return getTenantId(this.c);
  }

  /**
   * 获取表名
   */
  protected get tableName(): string {
    return this.config.tableName;
  }

  // ============================================================================
  // CRUD 操作（可覆写）
  // ============================================================================

  /**
   * 添加记录
   */
  async add(data: Partial<T>): Promise<{ data: T | null; error: Error | null }> {
    const processed = await this.modifyBefore('add', data);
    const result = await this._add(processed);
    if (result.data) {
      result.data = (await this.modifyAfter('add', result.data)) as T;
    }
    return result;
  }

  /**
   * 内部添加实现
   */
  protected async _add(data: Partial<T>): Promise<{ data: T | null; error: Error | null }> {
    const client = this.client;
    const allowInsert = this.config.allowFields?.insert || Object.keys(data);

    const insertData: Record<string, unknown> = {};
    for (const key of allowInsert) {
      if (key in data) {
        insertData[key] = (data as Record<string, unknown>)[key];
      }
    }

    // 添加租户 ID
    if (this.config.tenantField && this.tenantId) {
      insertData[this.config.tenantField] = this.tenantId;
    }

    // 添加时间戳
    insertData.created_at = new Date().toISOString();
    insertData.updated_at = new Date().toISOString();

    const { data: result, error } = await client
      .from(this.tableName)
      .insert(insertData)
      .select()
      .maybeSingle();

    if (error) {
      return { data: null, error: new Error(error.message) };
    }

    return { data: result as T, error: null };
  }

  /**
   * 更新记录
   */
  async update(id: string, data: Partial<T>): Promise<{ data: T | null; error: Error | null }> {
    const processed = await this.modifyBefore('update', { id, ...data });
    const result = await this._update(id, processed);
    if (result.data) {
      result.data = (await this.modifyAfter('update', result.data)) as T;
    }
    return result;
  }

  /**
   * 内部更新实现
   */
  protected async _update(
    id: string,
    data: Partial<T>
  ): Promise<{ data: T | null; error: Error | null }> {
    const client = this.client;
    const allowUpdate = this.config.allowFields?.update || [];

    if (allowUpdate.length === 0) {
      return { data: null, error: new Error('Update not allowed') };
    }

    const updateData: Record<string, unknown> = {};
    for (const key of allowUpdate) {
      if (key in data && key !== 'id') {
        updateData[key] = (data as Record<string, unknown>)[key];
      }
    }

    updateData.updated_at = new Date().toISOString();

    let query = client
      .from(this.tableName)
      .update(updateData)
      .eq('id', id) as unknown as SupabaseClient<T>['from'] extends (table: unknown) => infer Q
      ? Q
      : never;

    // 软删除过滤
    if (this.config.softDelete?.enabled) {
      const deletedField = this.config.softDelete.field || 'deleted_at';
      query = query.is(deletedField, null) as typeof query;
    }

    const { data: result, error } = await query.select().maybeSingle();

    if (error) {
      return { data: null, error: new Error(error.message) };
    }

    return { data: result as T, error: null };
  }

  /**
   * 删除记录
   */
  async delete(id: string): Promise<{ success: boolean; error: Error | null }> {
    const processed = await this.modifyBefore('delete', { id });
    return await this._delete(id, processed);
  }

  /**
   * 内部删除实现
   */
  protected async _delete(
    id: string,
    _data: { id: string }
  ): Promise<{ success: boolean; error: Error | null }> {
    const client = this.client;

    let query = client
      .from(this.tableName)
      .delete()
      .eq('id', id) as unknown as SupabaseClient<T>['from'] extends (table: unknown) => infer Q
      ? Q
      : never;

    // 软删除
    if (this.config.softDelete?.enabled) {
      const deletedField = this.config.softDelete.field || 'deleted_at';
      query = query.update({ [deletedField]: new Date().toISOString() }) as typeof query;
    }

    const { error } = await query;

    return { success: !error, error: error ? new Error(error.message) : null };
  }

  /**
   * 查询单条记录
   */
  async info(id: string): Promise<{ data: T | null; error: Error | null }> {
    return await this._info(id);
  }

  /**
   * 内部查询实现
   */
  protected async _info(id: string): Promise<{ data: T | null; error: Error | null }> {
    const client = this.client;

    let query = client
      .from(this.tableName)
      .select(this.config.allowFields?.select?.join(',') || '*')
      .eq('id', id) as unknown as SupabaseClient<T>['from'] extends (table: unknown) => infer Q
      ? Q
      : never;

    // 软删除过滤
    if (this.config.softDelete?.enabled) {
      const deletedField = this.config.softDelete.field || 'deleted_at';
      query = query.is(deletedField, null) as typeof query;
    }

    const { data, error } = await query.maybeSingle();

    if (error) {
      return { data: null, error: new Error(error.message) };
    }

    return { data: data as T, error: null };
  }

  /**
   * 查询列表
   */
  async list(params?: {
    filters?: Record<string, unknown>;
    orderBy?: { field: string; direction?: 'asc' | 'desc' };
    limit?: number;
  }): Promise<{ data: T[]; error: Error | null }> {
    return await this._list(params);
  }

  /**
   * 内部列表查询实现
   */
  protected async _list(params?: {
    filters?: Record<string, unknown>;
    orderBy?: { field: string; direction?: 'asc' | 'desc' };
    limit?: number;
  }): Promise<{ data: T[]; error: Error | null }> {
    const client = this.client;

    let query = client
      .from(this.tableName)
      .select(
        this.config.allowFields?.select?.join(',') || '*'
      ) as unknown as SupabaseClient<T>['from'] extends (table: unknown) => infer Q ? Q : never;

    // 过滤
    if (params?.filters) {
      for (const [key, value] of Object.entries(params.filters)) {
        if (this.config.allowFields?.filter?.includes(key)) {
          query = query.eq(key, value) as typeof query;
        }
      }
    }

    // 租户过滤
    if (this.config.tenantField && this.tenantId) {
      query = query.eq(this.config.tenantField, this.tenantId) as typeof query;
    }

    // 软删除过滤
    if (this.config.softDelete?.enabled) {
      const deletedField = this.config.softDelete.field || 'deleted_at';
      query = query.is(deletedField, null) as typeof query;
    }

    // 排序
    const sortField = params?.orderBy?.field || 'created_at';
    const sortDirection = params?.orderBy?.direction || 'desc';
    query = query.order(sortField, { ascending: sortDirection === 'asc' }) as typeof query;

    // 限制
    if (params?.limit) {
      query = query.limit(params.limit) as typeof query;
    }

    const { data, error } = await query;

    if (error) {
      return { data: [], error: new Error(error.message) };
    }

    return { data: (data || []) as T[], error: null };
  }

  /**
   * 查询分页
   */
  async page(
    params: PaginationParams & {
      filters?: Record<string, unknown>;
      orderBy?: { field: string; direction?: 'asc' | 'desc' };
    }
  ): Promise<{ data: T[]; pagination: PaginationResult; error: Error | null }> {
    return await this._page(params);
  }

  /**
   * 内部分页查询实现
   */
  protected async _page(
    params: PaginationParams & {
      filters?: Record<string, unknown>;
      orderBy?: { field: string; direction?: 'asc' | 'desc' };
    }
  ): Promise<{ data: T[]; pagination: PaginationResult; error: Error | null }> {
    const client = this.client;
    const page = params.page || 1;
    const size = params.size || 20;
    const from = (page - 1) * size;
    const to = from + size - 1;

    let query = client
      .from(this.tableName)
      .select(this.config.allowFields?.select?.join(',') || '*', {
        count: 'exact',
      }) as unknown as SupabaseClient<T>['from'] extends (table: unknown) => infer Q ? Q : never;

    // 过滤
    if (params.filters) {
      for (const [key, value] of Object.entries(params.filters)) {
        if (this.config.allowFields?.filter?.includes(key)) {
          query = query.eq(key, value) as typeof query;
        }
      }
    }

    // 租户过滤
    if (this.config.tenantField && this.tenantId) {
      query = query.eq(this.config.tenantField, this.tenantId) as typeof query;
    }

    // 软删除过滤
    if (this.config.softDelete?.enabled) {
      const deletedField = this.config.softDelete.field || 'deleted_at';
      query = query.is(deletedField, null) as typeof query;
    }

    // 排序
    const sortField = params.orderBy?.field || 'created_at';
    const sortDirection = params.orderBy?.direction || 'desc';
    query = query.order(sortField, { ascending: sortDirection === 'asc' }) as typeof query;

    // 分页
    query = query.range(from, to) as typeof query;

    const { data, error, count } = await query;

    if (error) {
      return {
        data: [],
        pagination: { page, size, total: 0, totalPages: 0 },
        error: new Error(error.message),
      };
    }

    const total = count || 0;
    const totalPages = Math.ceil(total / size);

    return {
      data: (data || []) as T[],
      pagination: { page, size, total, totalPages },
      error: null,
    };
  }

  // ============================================================================
  // Hooks
  // ============================================================================

  /**
   * 修改前 Hook
   */
  protected async modifyBefore(action: CrudAction, data: unknown): Promise<unknown> {
    return data;
  }

  /**
   * 修改后 Hook
   */
  protected async modifyAfter(action: CrudAction, data: unknown): Promise<unknown> {
    return data;
  }

  /**
   * 设置修改前 Hook
   */
  setModifyBefore(hook: ModifyHook): this {
    const original = this.modifyBefore.bind(this);
    this.modifyBefore = async (action, data) => {
      const result = await original(action, data);
      return await hook(result, { c: this.c, action });
    };
    return this;
  }

  /**
   * 设置修改后 Hook
   */
  setModifyAfter(hook: ModifyHook): this {
    const original = this.modifyAfter.bind(this);
    this.modifyAfter = async (action, data) => {
      const result = await original(action, data);
      return await hook(result, { c: this.c, action });
    };
    return this;
  }

  // ============================================================================
  // RPC 调用
  // ============================================================================

  /**
   * 调用 RPC 函数
   */
  async rpc<R = unknown>(
    fnName: string,
    args?: Record<string, unknown>
  ): Promise<{ data: R | null; error: Error | null }> {
    const client = this.client;

    const { data, error } = await client.rpc(fnName, args as any);

    if (error) {
      return { data: null, error: new Error(error.message) };
    }

    return { data: data as R, error: null };
  }
}

// ============================================================================
// 工厂函数
// ============================================================================

/**
 * 创建 Service 实例
 */
export function createService<T extends Record<string, unknown> = Record<string, unknown>>(
  c: Context,
  config: BaseServiceConfig
): BaseService<T> {
  return new BaseService<T>(c, config);
}
