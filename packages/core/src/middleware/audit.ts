import type { MiddlewareHandler } from 'hono';
import type { ResolvedCoreOptions } from '../config/types.js';
import type { CoreContextVariables } from '../context/types.js';
import { getScopePolicy } from '../routing/scopes.js';
import { RouteTag } from '../routing/tags.js';

/**
 * 审计日志条目
 */
export interface AuditLogEntry {
  tenant_id: string | null;
  actor_user_id: string | null;
  action: string;
  resource: string;
  detail: Record<string, unknown>;
  ip: string;
  ua: string;
  trace_id: string;
  created_at: string;
}

/**
 * 审计中间件
 *
 * 记录写操作（POST/PUT/PATCH/DELETE）到 audit_logs 表
 *
 * ⚠️ 安全要求：
 * - detail 必须脱敏（password/token/authorization 等）
 * - audit_logs 表禁止 UPDATE/DELETE
 */
export function auditMiddleware(options: ResolvedCoreOptions): MiddlewareHandler<{
  Variables: CoreContextVariab,
): MiddlewareHandler<{
  Variables: CoreContextVariables;
}> {
  // 合并脱敏字段
  const redactFields = new Set([
    ...options.audit.defaultRedactFields,
    ...options.audit.redactFields,
  ]);

  return async (c, next) => {
    // 执行请求
    await next();

    // 检查是否启用审计
    if (!options.audit.enabled) {
      return;
    }

    const routeMeta = c.get('routeMeta');

    // 检查是否跳过审计
    if (routeMeta?.tags.has(RouteTag.AUDIT_SKIP)) {
      return;
    }

    // 检查是否为写操作
    const method = c.req.method.toUpperCase();
    if (!['POST', 'PUT', 'PATCH', 'DELETE'].includes(method)) {
      return;
    }

    // 获取作用域策略
    const policy = getScopePolicy(routeMeta?.scope ?? 'unknown');

    // 检查是否应该审计（默认 /admin 的写操作）
    if (!policy.auditByDefault) {
      return;
    }

    // 构建审计日志
    const session = c.get('session');
    const tenant = c.get('tenant');
    const traceId = c.get('traceId');

    // 解析请求体（脱敏）
    let detail: Record<string, unknown> = {};
    try {
      const contentType = c.req.header('content-type') || '';
      if (contentType.includes('application/json')) {
        const body = await c.req.json();
        detail = redactSensitiveFields(body, redactFields);
      }
    } catch {
      // 忽略解析错误
    }

    // 添加响应状态
    detail._responseStatus = c.res.status;

    const entry: AuditLogEntry = {
      tenant_id: tenant?.tenantId ?? null,
      actor_user_id: session.authenticated ? session.userId : null,
      action: deriveAction(method, c.req.path),
      resource: c.req.path,
      detail,
      ip: c.get('clientIp'),
      ua: c.get('userAgent'),
      trace_id: traceId,
      created_at: new Date().toISOString(),
    };

    // 异步写入审计日志（不阻塞响应）
    writeAuditLog(c.get('sb'), entry).catch(error => {
      console.error('[audit] Failed to write audit log:', error);
    });
  };
}

/**
 * 从请求派生操作名称
 */
function deriveAction(method: string, path: string): string {
  const pathParts = path.split('/').filter(Boolean);
  const lastPart = pathParts[pathParts.length - 1] || 'unknown';

  // 尝试从路径提取动作
  const actionKeywords = [
    'add',
    'create',
    'update',
    'delete',
    'remove',
    'edit',
  ];
  for (const keyword of actionKeywords) {
    if (lastPart.toLowerCase().includes(keyword)) {
      return lastPart;
    }
  }

  // 默认使用 HTTP 方法
  switch (method) {
    case 'POST':
      return 'create';
    case 'PUT':
    case 'PATCH':
      return 'update';
    case 'DELETE':
      return 'delete';
    default:
      return method.toLowerCase();
  }
}

/**
 * 脱敏敏感字段
 */
function redactSensitiveFields(
  obj: unknown,
  redactFields: Set<string>,
  depth: number = 0,
): Record<string, unknown> {
  if (depth > 10 || obj === null || typeof obj !== 'object') {
    return {};
  }

  const result: Record<string, unknown> = {};

  for (const [key, value] of Object.entries(obj as Record<string, unknown>)) {
    if (redactFields.has(key.toLowerCase())) {
      result[key] = '[REDACTED]';
    } else if (typeof value === 'object' && value !== null) {
      if (Array.isArray(value)) {
        result[key] = value.map(item =>
          typeof item === 'object'
            ? redactSensitiveFields(item, redactFields, depth + 1)
            : item,
        );
      } else {
        result[key] = redactSensitiveFields(value, redactFields, depth + 1);
      }
    } else {
      result[key] = value;
    }
  }

  return result;
}

/**
 * 写入审计日志
 */
async function writeAuditLog(
  sb: CoreContextVariables['sb'],
  entry: AuditLogEntry,
): Promise<void> {
  const { error } = await sb.asUser.from('audit_logs').insert(entry);

  if (error) {
    throw error;
  }
}
