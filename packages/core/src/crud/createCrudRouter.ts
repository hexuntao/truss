import type { Context } from 'hono';
import { Hono } from 'hono';
import { z } from 'zod';
import type { CoreContextVariables } from '../context/types.js';
import { fail, success, validateFail } from '../errors/helpers.js';
import { registerRouteMeta } from '../middleware/routeMeta.js';
import { buildPermissionKey } from '../routing/permissionKey.js';
import { createTags, RouteTag, type RouteTags } from '../routing/tags.js';
import { applyPagination, applyQueryOp } from './queryop/apply.js';
import { parseQueryOp, validateUpdateFields } from './queryop/parse.js';
import type { QueryOpConfig } from './queryop/types.js';

/**
 * CRUD 路由配置
 */
export interface CrudRouterOptions {
  /** 模块名称（用于权限点生成） */
  module: string;
  /** 资源名称（表名） */
  resource: string;
  /** 表名（默认与 resource 相同） */
  tableName?: string;
  /** 主键字段名 */
  primaryKey?: string;
  /** 路由标签 */
  tags?: RouteTags;
  /** QueryOp 配置 */
  queryOp?: QueryOpConfig;
  /** 允许更新的字段白名单 */
  allowUpdateFields?: string[];
  /** 允许创建时设置的字段 */
  allowCreateFields?: string[];
  /** 最大分页大小 */
  maxPageSize?: number;
  /** 默认分页大小 */
  defaultPageSize?: number;
  /** 是否启用软删除 */
  softDelete?: boolean;
  /** 软删除字段名 */
  softDeleteField?: string;
  /** 新增前钩子 */
  beforeAdd?: (
    ctx: Context<{ Variables: CoreContextVariables }>,
    data: Record<string, unknown>
  ) => Promise<Record<string, unk,
  ) => Promise<Record<string, unknown>>;
  /** 新增后钩子 */
  afterAdd?: (
    ctx: Context<{ Variables: CoreContextVariables }>,
    result: Record<string, unknown>,
  ) => Promise<void>;
  /** 更新前钩子 */
  beforeUpdate?: (
    ctx: Context<{ Variables: CoreContextVariables }>,
    id: string,
    data: Record<string, unknown>,
  ) => Promise<Record<string, unknown>>;
  /** 更新后钩子 */
  afterUpdate?: (
    ctx: Context<{ Variables: CoreContextVariables }>,
    result: Record<string, unknown>,
  ) => Promise<void>;
  /** 删除前钩子 */
  beforeDelete?: (
    ctx: Context<{ Variables: CoreContextVariables }>,
    id: string,
  ) => Promise<void>;
  /** 删除后钩子 */
  afterDelete?: (
    ctx: Context<{ Variables: CoreContextVariables }>,
    id: string,
  ) => Promise<void>;
}

/**
 * 创建 CRUD 路由
 *
 * 生成标准动作端点：
 * - POST add - 新增
 * - POST delete - 删除
 * - POST update - 更新
 * - GET info - 详情
 * - GET list - 列表
 * - GET page - 分页
 */
export function createCrudRouter(
  options: CrudRouterOptions,
): Hono<{ Variables: CoreContextVariables }> {
  const {
    module,
    resource,
    tableName = resource,
    primaryKey = 'id',
    tags = createTags(),
    queryOp = {},
    allowUpdateFields,
    allowCreateFields,
    maxPageSize = 100,
    defaultPageSize = 20,
    softDelete = false,
    softDeleteField = 'deleted_at',
    beforeAdd,
    afterAdd,
    beforeUpdate,
    afterUpdate,
    beforeDelete,
    afterDelete,
  } = options;

  const app = new Hono<{ Variables: CoreContextVariables }>();

  // 注册路由元数据
  const basePath = `/${resource}`;
  const actions = ['add', 'delete', 'update', 'info', 'list', 'page'];
  for (const action of actions) {
    const method = ['add', 'delete', 'update'].includes(action)
      ? 'POST'
      : 'GET';
    const path = `${basePath}/${action}`;
    const permKey = buildPermissionKey(module, resource, action);
    registerRouteMeta(method, path, tags, permKey);
  }

  // POST /add - 新增
  app.post('/add', async c => {
    const sb = c.get('sb');
    const tenant = c.get('tenant');
    const traceId = c.get('traceId');

    let data = await c.req.json();

    // 字段白名单过滤
    if (allowCreateFields && allowCreateFields.length > 0) {
      const filtered: Record<string, unknown> = {};
      for (const field of allowCreateFields) {
        if (data[field] !== undefined) {
          filtered[field] = data[field];
        }
      }
      data = filtered;
    }

    // 自动注入租户 ID
    if (tenant) {
      data.tenant_id = tenant.tenantId;
    }

    // 前钩子
    if (beforeAdd) {
      data = await beforeAdd(c, data);
    }

    const { data: result, error } = await sb.asUser
      .from(tableName)
      .insert(data)
      .select()
      .single();

    if (error) {
      fail(`Failed to add ${resource}: ${error.message}`, { error });
    }

    // 后钩子
    if (afterAdd) {
      await afterAdd(c, result);
    }

    return c.json(success(result, traceId));
  });

  // POST /delete - 删除
  app.post('/delete', async c => {
    const sb = c.get('sb');
    const traceId = c.get('traceId');

    const { id } = await c.req.json();

    if (!id) {
      validateFail('id is required');
    }

    // 前钩子
    if (beforeDelete) {
      await beforeDelete(c, id);
    }

    if (softDelete) {
      // 软删除
      const { error } = await sb.asUser
        .from(tableName)
        .update({ [softDeleteField]: new Date().toISOString() })
        .eq(primaryKey, id);

      if (error) {
        fail(`Failed to delete ${resource}: ${error.message}`, { error });
      }
    } else {
      // 硬删除
      const { error } = await sb.asUser
        .from(tableName)
        .delete()
        .eq(primaryKey, id);

      if (error) {
        fail(`Failed to delete ${resource}: ${error.message}`, { error });
      }
    }

    // 后钩子
    if (afterDelete) {
      await afterDelete(c, id);
    }

    return c.json(success({ id }, traceId));
  });

  // POST /update - 更新
  app.post('/update', async c => {
    const sb = c.get('sb');
    const traceId = c.get('traceId');

    const body = await c.req.json();
    const { id, ...updateData } = body;

    if (!id) {
      validateFail('id is required');
    }

    // 字段白名单验证
    let data = validateUpdateFields(updateData, allowUpdateFields);

    // 前钩子
    if (beforeUpdate) {
      data = await beforeUpdate(c, id, data);
    }

    const { data: result, error } = await sb.asUser
      .from(tableName)
      .update(data)
      .eq(primaryKey, id)
      .select()
      .single();

    if (error) {
      fail(`Failed to update ${resource}: ${error.message}`, { error });
    }

    // 后钩子
    if (afterUpdate) {
      await afterUpdate(c, result);
    }

    return c.json(success(result, traceId));
  });

  // GET /info - 详情
  app.get('/info', async c => {
    const sb = c.get('sb');
    const traceId = c.get('traceId');

    const id = c.req.query('id');

    if (!id) {
      validateFail('id is required');
    }

    let query = sb.asUser.from(tableName);

    // 应用字段选择
    if (queryOp.select && queryOp.select.length > 0) {
      query = query.select(queryOp.select.join(','));
    }

    const { data, error } = await query.eq(primaryKey, id).single();

    if (error) {
      fail(`${resource} not found`, { error, code: 'NOT_FOUND' });
    }

    return c.json(success(data, traceId));
  });

  // GET /list - 列表
  app.get('/list', async c => {
    const sb = c.get('sb');
    const traceId = c.get('traceId');

    const params = c.req.query();
    const parsed = parseQueryOp(params, queryOp, {
      maxPageSize,
      defaultPageSize,
    });

    let query = sb.asUser.from(tableName);

    // 软删除过滤
    if (softDelete) {
      query = query.is(softDeleteField, null);
    }

    query = applyQueryOp(query, parsed, queryOp, c);

    const { data, error } = await query;

    if (error) {
      fail(`Failed to list ${resource}: ${error.message}`, { error });
    }

    return c.json(success(data ?? [], traceId));
  });

  // GET /page - 分页
  app.get('/page', async c => {
    const sb = c.get('sb');
    const traceId = c.get('traceId');

    const params = c.req.query();
    const parsed = parseQueryOp(params, queryOp, {
      maxPageSize,
      defaultPageSize,
    });

    let query = sb.asUser.from(tableName);

    // 软删除过滤
    if (softDelete) {
      query = query.is(softDeleteField, null);
    }

    query = applyQueryOp(query, parsed, queryOp, c);

    // 获取总数（需要 count）
    query = query.select('*', { count: 'exact' });

    const result = await applyPagination(query, parsed.page, parsed.size);

    return c.json(
      success(
        {
          list: result.data,
          total: result.total,
          page: result.page,
          size: result.size,
          totalPages: result.totalPages,
        },
        traceId,
      ),
    );
  });

  return app;
}
