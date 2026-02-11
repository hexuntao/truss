/**
 * @truss/core 审计日志中间件
 *
 * 不可篡改的审计日志记录
 */

import type { Context, Next } from 'hono';
import type { CoreOptions } from '../config/types';
import { getRouteMeta, isAuditSkip } from './routeMeta';
import { getSession } from './session';
import { getTenantId } from './tenant';
import { getTraceId } from './traceId';

// ============================================================================
// 配置
// ============================================================================

/**
 * 默认审计表名
 */
const DEFAULT_AUDIT_TABLE = 'audit_logs';

/**
 * 默认需要审计的 HTTP 方法
 */
const DEFAULT_AUDIT_METHODS = ['POST', 'PUT', 'PATCH', 'DELETE'];

/**
 * 默认脱敏字段
 */
const DEFAULT_REDACT_FIELDS = [
  'password',
  'token',
  'authorization',
  'secret',
  'api_key',
  'access_token',
  'refresh_token',
];

// ============================================================================
// 审计日志中间件工厂
// ============================================================================

/**
 * 创建审计日志中间件
 */
export function createAuditMiddleware(opts: CoreOptions) {
  const auditConfig = opts.audit || {};
  const tableName = auditConfig.tableName || DEFAULT_AUDIT_TABLE;
  const auditMethods = auditConfig.methods || DEFAULT_AUDIT_METHODS;
  const redactFields = auditConfig.redactFields || DEFAULT_REDACT_FIELDS;

  return async function auditMiddleware(c: Context, next: Next): Promise<void> {
    const routeMeta = getRouteMeta(c);
    const method = c.req.method;

    // 1. 检查是否跳过审计
    if (routeMeta.auditSkip || isAuditSkip(c)) {
      await next();
      return;
    }

    // 2. 检查是否需要审计
    if (!auditMethods.includes(method)) {
      await next();
      return;
    }

    // 3. /admin 路径默认审计，其他路径需要显式标记
    const path = c.req.path.toLowerCase();
    const scopes = opts.scopes || {};
    const isAdminPath = scopes.admin && path.startsWith(scopes.admin);

    if (!isAdminPath) {
      await next();
      return;
    }

    // 4. 收集审计信息
    const session = getSession(c);
    const tenantId = getTenantId(c);

    // 保存原始请求体（用于后续审计）
    const requestBody = await c.req.json().catch(() => null);

    // 执行实际处理
    await next();

    // 5. 记录审计日志
    await recordAuditLog(c, {
      tenantId,
      userId: session?.userId,
      action: routeMeta.action || method,
      resource: routeMeta.resource || path,
      detail: {
        request: {
          method,
          path,
          query: c.req.query(),
          body: redactFields.length > 0 ? redact(requestBody, redactFields) : requestBody,
          headers: {
            // 只保留安全相关的 header
            'content-type': c.req.header('content-type'),
            'user-agent': c.req.header('user-agent'),
          },
        },
        response: {
          status: c.res.status,
          // 不记录响应体，避免日志过大
        },
      },
      tableName,
    });
  };
}

// ============================================================================
// 审计记录函数
// ============================================================================

/**
 * 记录审计日志
 */
async function recordAuditLog(
  c: Context,
  options: {
    tenantId: string | null;
    userId: string | undefined;
    action: string;
    resource: string;
    detail: Record<string, unknown>;
    tableName?: string;
  }
): Promise<void> {
  const { tenantId, userId, action, resource, detail, tableName = DEFAULT_AUDIT_TABLE } = options;

  // 获取 Supabase 客户端
  const sb = c.get('truss_supabase') as any;
  if (!sb) {
    console.error('[audit] Supabase client not available');
    return;
  }

  // 确定使用哪个客户端（asService 用于审计写入）
  let client;
  try {
    client = sb.asService();
  } catch {
    // 如果 asService 不可用，降级使用 asUser
    client = sb.asUser();
  }

  // 准备审计数据
  const auditData = {
    tenant_id: tenantId,
    actor_user_id: userId,
    action,
    resource,
    detail: detail as any, // JSONB
    ip: c.req.header('x-forwarded-for') || c.req.header('x-real-ip') || 'unknown',
    ua: c.req.header('user-agent') || 'unknown',
    trace_id: getTraceId(c),
    created_at: new Date().toISOString(),
  };

  // 写入审计日志
  const { error } = await client.from(tableName).insert(auditData);

  if (error) {
    console.error('[audit] Failed to write audit log:', error);
    console.error('[audit] Audit data:', JSON.stringify(auditData, null, 2));
  }
}

/**
 * 手动记录审计日志
 */
export async function logAudit(
  c: Context,
  options: {
    action: string;
    resource: string;
    detail?: Record<string, unknown>;
    tableName?: string;
  }
): Promise<void> {
  const session = getSession(c);
  const tenantId = getTenantId(c);

  await recordAuditLog(c, {
    tenantId,
    userId: session?.userId,
    action: options.action,
    resource: options.resource,
    detail: options.detail || {},
    tableName: options.tableName,
  });
}

// ============================================================================
// 脱敏工具
// ============================================================================

/**
 * 脱敏敏感字段
 */
function redact(obj: unknown, fields: (string | RegExp)[]): unknown {
  if (!obj || typeof obj !== 'object') {
    return obj;
  }

  if (Array.isArray(obj)) {
    return obj.map(item => redact(item, fields));
  }

  const result: Record<string, unknown> = {};
  for (const [key, value] of Object.entries(obj as Record<string, unknown>)) {
    const shouldRedact = fields.some(field => {
      if (typeof field === 'string') {
        return key.toLowerCase() === field.toLowerCase();
      }
      return field.test(key);
    });

    if (shouldRedact) {
      result[key] = '[REDACTED]';
    } else if (typeof value === 'object' && value !== null) {
      result[key] = redact(value, fields);
    } else {
      result[key] = value;
    }
  }

  return result;
}

// ============================================================================
// 便捷方法
// ============================================================================

/**
 * 创建审计跳过中间件（用于特定路由）
 */
export function skipAudit() {
  return async function skipAuditMiddleware(c: Context, next: Next): Promise<void> {
    c.set('truss_audit_skip', true);
    await next();
  };
}

/**
 * 检查是否应跳过审计
 */
export function shouldSkipAudit(c: Context): boolean {
  return c.get('truss_audit_skip') ?? false;
}

/**
 * 批量记录审计日志（用于批量操作）
 */
export async function batchLogAudit(
  c: Context,
  logs: Array<{
    action: string;
    resource: string;
    detail?: Record<string, unknown>;
  }>
): Promise<void> {
  await Promise.all(logs.map(log => logAudit(c, log)));
}

// ============================================================================
// 审计查询（只读）
// ============================================================================

/**
 * 查询审计日志（需要权限控制）
 */
export async function queryAuditLogs(
  c: Context,
  options: {
    tenantId?: string;
    userId?: string;
    action?: string;
    resource?: string;
    startDate?: Date;
    endDate?: Date;
    limit?: number;
    offset?: number;
  }
): Promise<{
  data: Array<Record<string, unknown>>;
  error: Error | null;
}> {
  const sb = c.get('truss_supabase') as any;
  if (!sb) {
    return { data: [], error: new Error('Supabase client not available') };
  }

  const client = sb.asUser();
  const tableName = (c.get('truss_opts') as any)?.audit?.tableName || DEFAULT_AUDIT_TABLE;

  let query = client.from(tableName).select('*');

  if (options.tenantId) {
    query = query.eq('tenant_id', options.tenantId);
  }
  if (options.userId) {
    query = query.eq('actor_user_id', options.userId);
  }
  if (options.action) {
    query = query.eq('action', options.action);
  }
  if (options.resource) {
    query = query.eq('resource', options.resource);
  }
  if (options.startDate) {
    query = query.gte('created_at', options.startDate.toISOString());
  }
  if (options.endDate) {
    query = query.lte('created_at', options.endDate.toISOString());
  }

  query = query
    .order('created_at', { ascending: false })
    .limit(options.limit || 100)
    .offset(options.offset || 0);

  const { data, error } = await query;

  if (error) {
    return { data: [], error: new Error(error.message) };
  }

  return { data: data || [], error: null };
}
