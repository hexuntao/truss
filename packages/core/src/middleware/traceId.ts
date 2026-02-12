import type { MiddlewareHandler } from 'hono';
import type { CoreContextVariables } from '../context/types.js';

/**
 * 生成唯一追踪 ID
 */
function generateTraceId(): string {
  const timestamp = Date.now().toString(36);
  const random = Math.random().toString(36).substring(2, 10);
  return `${timestamp}-${random}`;
}

/**
 * 追踪 ID 中间件
 *
 * - 从请求头获取或生成新的 traceId
 * - 注入到上下文和响应头
 */
export function traceIdMiddleware(): MiddlewareHandler<{
  Variables: Pick<CoreContextVariables, 'traceId' | 'requestStartTime'>;
}> {
  return async (c, next) => {
    const traceId =
      c.req.header('x-trace-id') ||
      c.req.header('x-request-id') ||
      generateTraceId();

    c.set('traceId', traceId);
    c.set('requestStartTime', Date.now());

    // 设置响应头
    c.header('x-trace-id', traceId);

    await next();
  };
}
