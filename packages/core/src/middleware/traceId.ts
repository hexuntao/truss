/**
 * @truss/core Trace ID 中间件
 *
 * 生成并注入请求追踪 ID
 */

import type { Context } from 'hono';

/** Trace ID 上下文 key */
export const TRACE_ID_KEY = 'truss_trace_id';

/**
 * 生成短 UUID（8 字符）
 */
export function generateTraceId(): string {
  return 'xxxxxxxx'.replace(/x/g, () => {
    return Math.floor(Math.random() * 16).toString(16);
  });
}

/**
 * Trace ID 中间件
 *
 * - 如果请求已有 trace-id header，优先使用
 * - 否则生成新的 trace ID
 * - 将 trace ID 注入响应头和上下文
 */
export function createTraceIdMiddleware() {
  return async function traceIdMiddleware(c: Context, next: () => Promise<void>): Promise<void> {
    // 优先从 header 获取
    let traceId = c.req.header('x-trace-id') || c.req.header('x-request-id');

    // 生成新的 trace ID
    if (!traceId) {
      traceId = generateTraceId();
    }

    // 注入上下文
    c.set(TRACE_ID_KEY, traceId);

    // 注入响应头
    c.header('X-Trace-Id', traceId);
    c.header('X-Request-Id', traceId);

    await next();
  };
}

/**
 * 获取当前请求的 trace ID
 */
export function getTraceId(c: Context): string {
  return c.get(TRACE_ID_KEY) || '';
}

/**
 * 获取或生成 trace ID（用于错误响应）
 */
export function getOrCreateTraceId(c: Context): string {
  let traceId = getTraceId(c);
  if (!traceId) {
    traceId = generateTraceId();
    c.set(TRACE_ID_KEY, traceId);
  }
  return traceId;
}
