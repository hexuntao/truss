/**
 * @truss/core BaseService
 *
 * 基础服务类，支持 CRUD 操作和 hooks
 */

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
   * 获取客户端
   */
  protected get client(): any {
    return getSupabaseClient(this.c);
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

  /**
   * 获取配置
   */
  protected getServiceConfig(): BaseServiceConfig {
    return this.config;
  }

  // ============================================================================
  // Hooks（可覆写）
  // ============================================================================

  /**
   * 添加前的 Hook
   */
  protected async modifyBefore(action: CrudAction, data: unknown): Promise<unknown> {
    return data;
  }

  /**
   * 添加后的 Hook
   */
  protected async modifyAfter(action: CrudAction, data: unknown): Promise<unknown> {
    return data;
  }

  // ============================================================================
  // CRUD 操作（可覆写）
  // ============================================================================

  /**
   * 添加记录
   */
  async add(data: Partial<T>): Promise<{ data: T | null; error: Error | null }> {
    const processed = await this.modifyBefore('add', data);
    const result = await this._add(processed as Partial<T>);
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

    let query: any = client.from(this.tableName).insert(insertData);

    const allowSelect = this.config.allowFields?.select;
    if (allowSelect && allowSelect.length > 0) {
      query = query.select(allowSelect.join(','));
    } else {
      query = query.select('*');
    }

    const { data: result, error } = await query.maybeSingle();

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
    const result = await this._update(id, processed as Partial<T>);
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
    const allowUpdate = this.config.allowFields?.update || Object.keys(data);

    const updateData: Record<string, unknown> = {};
    for (const key of allowUpdate) {
      if (key in data) {
        updateData[key] = (data as Record<string, unknown>)[key];
      }
    }

    // 添加租户 ID
    if (this.config.tenantField && this.tenantId) {
      updateData[this.config.tenantField] = this.tenantId;
    }

    updateData.updated_at = new Date().toISOString();

    let query: any = client.from(this.tableName).update(updateData).eq('id', id);

    const allowSelect = this.config.allowFields?.select;
    if (allowSelect && allowSelect.length > 0) {
      query = query.select(allowSelect.join(','));
    } else {
      query = query.select('*');
    }

    const { data: result, error } = await query.maybeSingle();

    if (error) {
      return { data: null, error: new Error(error.message) };
    }

    return { data: result as T, error: null };
  }

  /**
   * 查询单条记录
   */
  async info(id: string): Promise<{ data: T | null; error: Error | null }> {
    const result = await this._info(id);
    if (result.data) {
      result.data = (await this.modifyAfter('info', result.data)) as T;
    }
    return result;
  }

  /**
   * 内部查询实现
   */
  protected async _info(id: string): Promise<{ data: T | null; error: Error | null }> {
    const client = this.client;

    let query: any = client.from(this.tableName).eq('id', id);

    const allowSelect = this.config.allowFields?.select;
    if (allowSelect && allowSelect.length > 0) {
      query = query.select(allowSelect.join(','));
    } else {
      query = query.select('*');
    }

    // 软删除过滤
    if (this.config.softDelete?.enabled) {
      const field = this.config.softDelete.field || 'deleted_at';
      query = query.is(field, null);
    }

    const { data: result, error } = await query.maybeSingle();

    if (error) {
      return { data: null, error: new Error(error.message) };
    }

    return { data: result as T, error: null };
  }

  /**
   * 查询列表
   */
  async list(
    params?: PaginationParams
  ): Promise<{ data: T[]; error: Error | null; pagination?: PaginationResult }> {
    const result = await this._list(params);
    if (result.data) {
      result.data = (await this.modifyAfter('list', result.data)) as T[];
    }
    return result;
  }

  /**
   * 内部列表查询实现
   */
  protected async _list(
    params?: PaginationParams
  ): Promise<{ data: T[]; error: Error | null; pagination?: PaginationResult }> {
    const client = this.client;

    let query: any = client.from(this.tableName);

    const allowSelect = this.config.allowFields?.select;
    const allowFilter = this.config.allowFields?.filter || [];
    const allowSort = this.config.allowFields?.sort || [];

    // 过滤条件
    const filterFields = params?.filterFields || {};
    for (const [field, value] of Object.entries(filterFields)) {
      if (allowFilter.includes(field)) {
        if (Array.isArray(value)) {
          query = query.in(field, value);
        } else {
          query = query.eq(field, value);
        }
      }
    }

    // 租户过滤
    if (this.config.tenantField && this.tenantId) {
      query = query.eq(this.config.tenantField, this.tenantId);
    }

    // 软删除过滤
    if (this.config.softDelete?.enabled) {
      const field = this.config.softDelete.field || 'deleted_at';
      query = query.is(field, null);
    }

    // 排序
    const sortField = params?.orderBy || allowSort[0] || 'created_at';
    const sortDirection = params?.orderDirection || 'desc';
    query = query.order(sortField, { ascending: sortDirection === 'asc' });

    // 分页
    const page = params?.page || 1;
    const pageSize = Math.min(params?.pageSize || 20, 100);
    const from = (page - 1) * pageSize;
    const to = from + pageSize - 1;
    query = query.range(from, to);

    const { data: result, error } = await query;

    if (error) {
      return { data: [], error: new Error(error.message) };
    }

    return {
      data: (result as T[]) || [],
      error: null,
      pagination: {
        page,
        size: pageSize,
        total: -1, // 需要单独查询 count
        totalPages: -1,
      },
    };
  }

  /**
   * 分页查询
   */
  async page(
    params?: PaginationParams
  ): Promise<{ data: T[]; error: Error | null; pagination: PaginationResult }> {
    const result = await this._list(params);
    return {
      data: result.data || [],
      error: result.error,
      pagination: result.pagination || { page: 1, size: 20, total: 0, totalPages: 0 },
    };
  }

  /**
   * 删除记录
   */
  async delete(
    id: string,
    permanent?: boolean
  ): Promise<{ success: boolean; error: Error | null }> {
    const result = await this._delete(id, permanent);
    if (result.success) {
      await this.modifyAfter('delete', { id });
    }
    return result;
  }

  /**
   * 内部删除实现
   */
  protected async _delete(
    id: string,
    permanent?: boolean
  ): Promise<{ success: boolean; error: Error | null }> {
    const client = this.client;

    // 软删除
    if (this.config.softDelete?.enabled && !permanent) {
      const field = this.config.softDelete.field || 'deleted_at';
      const { error } = await client
        .from(this.tableName)
        .update({ [field]: new Date().toISOString() })
        .eq('id', id);

      if (error) {
        return { success: false, error: new Error(error.message) };
      }

      return { success: true, error: null };
    }

    // 永久删除
    const { error } = await client.from(this.tableName).delete().eq('id', id);

    if (error) {
      return { success: false, error: new Error(error.message) };
    }

    return { success: true, error: null };
  }

  /**
   * 批量操作
   */
  async batch(
    operation: 'create' | 'update' | 'delete',
    records: Partial<T>[]
  ): Promise<{ success: boolean; error: Error | null; count?: number }> {
    const client = this.client;

    if (operation === 'create') {
      const { error } = await client.from(this.tableName).insert(records);

      if (error) {
        return { success: false, error: new Error(error.message), count: 0 };
      }

      return { success: true, error: null, count: records.length };
    }

    if (operation === 'delete') {
      const ids = records.map(r => r.id).filter(Boolean) as string[];
      const { error } = await client.from(this.tableName).delete().in('id', ids);

      if (error) {
        return { success: false, error: new Error(error.message), count: 0 };
      }

      return { success: true, error: null, count: ids.length };
    }

    // update
    const { error } = await client.from(this.tableName).upsert(records);

    if (error) {
      return { success: false, error: new Error(error.message), count: 0 };
    }

    return { success: true, error: null, count: records.length };
  }
}

// ============================================================================
// 服务创建工厂
// ============================================================================

/**
 * 从 Context 创建服务实例
 */
export function createService<T extends Record<string, unknown> = Record<string, unknown>>(
  c: Context,
  config: BaseServiceConfig
): BaseService<T> {
  return new BaseService<T>(c, config);
}
