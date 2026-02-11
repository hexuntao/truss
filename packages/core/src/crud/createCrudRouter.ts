/**
 * @truss/core CRUD 路由生成器
 *
 * 生成标准的 CRUD 端点：
 * - POST /add - 添加
 * - POST /delete - 删除
 * - POST /update - 更新
 * - GET /info - 单条查询
 * - GET /list - 列表查询
 * - GET /page - 分页查询
 */

import type { Hono } from 'hono';
import type { z } from 'zod';
import type { CoreOptions, CrudAction } from '../config/types';
import { fail, validationFail } from '../middleware/error';
import { getSupabaseClient } from '../middleware/session';
import { getTenantId } from '../middleware/tenant';
import {
  executeAdd,
  executeDelete,
  executeInfo,
  executeList,
  executeUpdate,
} from './queryop/apply';
import {
  parseQueryOp,
  safeParseQueryOp,
  validateQueryOp,
} from './queryop/parse';
import type { QueryOp, QueryOpBuilderOptions } from './queryop/types';

// ============================================================================
// 配置
// ============================================================================

/**
 * 默认最大分页大小
 */
const DEFAULT_MAX_PAGE_SIZE = 100;

/**
 * 默认分页大小
 */
const DEFAULT_PAGE_SIZE = 20;

// ============================================================================
// CRUD 资源配置
// ============================================================================

/**
 * CRUD 资源配置
 */
export interface CrudResourceConfig {
  /** 资源名（单数） */
  singular: string;
  /** 资源名（复数） */
  plural: string;
  /** 表名 */
  tableName: string;
  /** 模块名（用于权限 key） */
  module?: string;
  /** 权限 key 前缀，默认与 singular 相同 */
  permissionPrefix?: string;
  /** 允许的查询字段白名单 */
  allowFilterFields?: string[];
  /** 允许的排序字段白名单 */
  allowSortFields?: string[];
  /** 允许的输出字段白名单 */
  allowSelectFields?: string[];
  /** 允许的更新字段白名单（安全：未配置则拒绝所有更新） */
  allowUpdateFields?: string[];
  /** 允许的插入字段白名单 */
  allowInsertFields?: string[];
  /** 服务端强制过滤条件 */
  serverFilters?: Record<string, unknown>;
  /** 租户 ID 字段 */
  tenantField?: string;
  /** 软删除配置 */
  softDelete?: {
    enabled: boolean;
    field?: string;
  };
  /** 审计配置 */
  audit?: {
    enabled?: boolean;
    actionMap?: Partial<Record<CrudAction, string>>;
  };
  /** Zod 输入验证 schema */
  inputSchema?: {
    add?: z.ZodType;
    update?: z.ZodType;
    info?: z.ZodType;
  };
  /** Zod 输出 schema */
  outputSchema?: z.ZodType;
}

// ============================================================================
// CRUD 路由生成器
// ============================================================================

/**
 * 创建 CRUD 路由
 */
export function createCrudRouter(
  app: Hono,
  config: CoreOptions,
  resource: CrudResourceConfig,
): void {
  const maxPageSize = DEFAULT_MAX_PAGE_SIZE;
  const defaultPageSize = DEFAULT_PAGE_SIZE;

  const {
    singular,
    plural,
    tableName,
    module: moduleName,
    permissionPrefix = singular,
  } = resource;

  // 派生效权 key
  const perm = (action: string) =>
    `${moduleName || permissionPrefix}:${plural}:${action}` as const;

  // ============================================================================
  // POST /add - 添加
  // ============================================================================
  app.post(`/${plural}/add`, async c => {
    try {
      const sb = getSupabaseClient(c);

      // 验证输入
      if (resource.inputSchema?.add) {
        const body = await c.req.json();
        const result = resource.inputSchema.add.safeParse(body);
        if (!result.success) {
          return c.json(
            validationFail(c, 'Invalid input', result.error.format()),
            400,
          );
        }
      }

      const body = await c.req.json();

      // 字段白名单验证
      const allowInsertFields = resource.allowInsertFields || [];
      if (allowInsertFields.length === 0) {
        return c.json(
          validationFail(c, 'Insert not allowed: no fields configured'),
          403,
        );
      }

      // 执行添加
      const { data, error } = await executeAdd(sb, body, {
        tableName,
        allowInsertFields,
        tenantField: resource.tenantField,
        tenantId: resource.tenantField
          ? getTenantId(c) || undefined
          : undefined,
        returning: true,
      });

      if (error) {
        return c.json(fail(c, error.message, 1001), 400);
      }

      return c.json({
        code: 0,
        message: 'Created',
        data,
        traceId: c.get('truss_trace_id'),
      });
    } catch (e) {
      return c.json(
        fail(c, e instanceof Error ? e.message : 'Unknown error', 1001),
        500,
      );
    }
  });

  // ============================================================================
  // POST /delete - 删除
  // ============================================================================
  app.post(`/${plural}/delete`, async c => {
    try {
      const sb = getSupabaseClient(c);
      const body = await c.req.json();

      const id = body.id;
      if (!id) {
        return c.json(validationFail(c, 'Missing id'), 400);
      }

      // 执行删除
      const { success, error } = await executeDelete(sb, id as string, {
        tableName,
        softDeleteField: resource.softDelete?.enabled
          ? resource.softDelete.field || 'deleted_at'
          : undefined,
      });

      if (error || !success) {
        return c.json(fail(c, error?.message || 'Delete failed', 1001), 400);
      }

      return c.json({
        code: 0,
        message: 'Deleted',
        traceId: c.get('truss_trace_id'),
      });
    } catch (e) {
      return c.json(
        fail(c, e instanceof Error ? e.message : 'Unknown error', 1001),
        500,
      );
    }
  });

  // ============================================================================
  // POST /update - 更新
  // ============================================================================
  app.post(`/${plural}/update`, async c => {
    try {
      const sb = getSupabaseClient(c);

      // 验证输入
      if (resource.inputSchema?.update) {
        const body = await c.req.json();
        const result = resource.inputSchema.update.safeParse(body);
        if (!result.success) {
          return c.json(
            validationFail(c, 'Invalid input', result.error.format()),
            400,
          );
        }
      }

      const body = await c.req.json();

      const id = body.id;
      if (!id) {
        return c.json(validationFail(c, 'Missing id'), 400);
      }

      // 字段白名单验证
      const allowUpdateFields = resource.allowUpdateFields || [];
      if (allowUpdateFields.length === 0) {
        return c.json(
          validationFail(c, 'Update not allowed: no fields configured'),
          403,
        );
      }

      // 执行更新
      const { data, error } = await executeUpdate(sb, id as string, body, {
        tableName,
        allowUpdateFields,
        softDeleteField: resource.softDelete?.enabled
          ? resource.softDelete.field || 'deleted_at'
          : undefined,
        returning: true,
      });

      if (error) {
        return c.json(fail(c, error.message, 1001), 400);
      }

      return c.json({
        code: 0,
        message: 'Updated',
        data,
        traceId: c.get('truss_trace_id'),
      });
    } catch (e) {
      return c.json(
        fail(c, e instanceof Error ? e.message : 'Unknown error', 1001),
        500,
      );
    }
  });

  // ============================================================================
  // GET /info - 单条查询
  // ============================================================================
  app.get(`/${plural}/info`, async c => {
    try {
      const sb = getSupabaseClient(c);
      const id = c.req.query('id');

      if (!id) {
        return c.json(validationFail(c, 'Missing id'), 400);
      }

      // 执行查询
      const { data, error } = await executeInfo(sb, id, {
        tableName,
        tenantField: resource.tenantField,
        softDeleteField: resource.softDelete?.enabled
          ? resource.softDelete.field || 'deleted_at'
          : undefined,
      });

      if (error) {
        return c.json(fail(c, error.message, 1001), 400);
      }

      if (!data) {
        return c.json(fail(c, 'Not found', 1001), 404);
      }

      return c.json({
        code: 0,
        message: 'OK',
        data,
        traceId: c.get('truss_trace_id'),
      });
    } catch (e) {
      return c.json(
        fail(c, e instanceof Error ? e.message : 'Unknown error', 1001),
        500,
      );
    }
  });

  // ============================================================================
  // GET /list - 列表查询
  // ============================================================================
  app.get(`/${plural}/list`, async c => {
    try {
      const sb = getSupabaseClient(c);

      // 解析查询参数
      const query = parseQueryOp(c.req.query(), {
        allowedFilterFields: resource.allowFilterFields,
        allowedSortFields: resource.allowSortFields,
        allowedSelectFields: resource.allowSelectFields,
        maxPageSize,
        defaultPageSize: 1000, // list 不分页，取更多
      });

      // 执行查询
      const { data, error, pagination } = await executeList(sb, query, {
        tableName,
        tenantField: resource.tenantField,
        serverFilters: resource.serverFilters,
        softDeleteField: resource.softDelete?.enabled
          ? resource.softDelete.field || 'deleted_at'
          : undefined,
      });

      if (error) {
        return c.json(fail(c, error.message, 1001), 400);
      }

      return c.json({
        code: 0,
        message: 'OK',
        data,
        traceId: c.get('truss_trace_id'),
      });
    } catch (e) {
      return c.json(
        fail(c, e instanceof Error ? e.message : 'Unknown error', 1001),
        500,
      );
    }
  });

  // ============================================================================
  // GET /page - 分页查询
  // ============================================================================
  app.get(`/${plural}/page`, async c => {
    try {
      const sb = getSupabaseClient(c);

      // 解析查询参数
      const query = parseQueryOp(c.req.query(), {
        allowedFilterFields: resource.allowFilterFields,
        allowedSortFields: resource.allowSortFields,
        allowedSelectFields: resource.allowSelectFields,
        maxPageSize,
        defaultPageSize,
        defaultSortField: 'created_at',
        defaultSortDirection: 'desc',
      });

      // 执行查询
      const { data, error, pagination } = await executeList(sb, query, {
        tableName,
        tenantField: resource.tenantField,
        serverFilters: resource.serverFilters,
        softDeleteField: resource.softDelete?.enabled
          ? resource.softDelete.field || 'deleted_at'
          : undefined,
      });

      if (error) {
        return c.json(fail(c, error.message, 1001), 400);
      }

      return c.json({
        code: 0,
        message: 'OK',
        data,
        pagination,
        traceId: c.get('truss_trace_id'),
      });
    } catch (e) {
      return c.json(
        fail(c, e instanceof Error ? e.message : 'Unknown error', 1001),
        500,
      );
    }
  });
}

// ============================================================================
// 便捷函数
// ============================================================================

/**
 * 创建 CRUD 配置的快捷方式
 */
export function createCrudResource(
  singular: string,
  tableName: string,
  options?: Partial<CrudResourceConfig>,
): CrudResourceConfig {
  const plural = singular + 's';

  return {
    singular,
    plural,
    tableName,
    module: singular,
    permissionPrefix: singular,
    allowFilterFields: [
      'id',
      'created_at',
      'updated_at',
      ...(options?.allowFilterFields || []),
    ],
    allowSortFields: [
      'id',
      'created_at',
      'updated_at',
      ...(options?.allowSortFields || []),
    ],
    allowSelectFields: ['*'],
    ...options,
  };
}
