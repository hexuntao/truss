import type { MiddlewareHandler } from 'hono';
import type { ResolvedCoreOptions } from '../config/types.js';
import type { CoreContextVariables } from '../context/types.js';
import { coreFail, fail } from '../errors/helpers.js';
import { RouteTag } from '../routing/tags.js';
import { INTERNAL_HEADERS, verifyHmacSignature } from '../security/hmacInternal.js';
import { InMemoryNonceStore } from '../security/nonce.js';

/**
 * 内部调用守卫中间件
 *
 * 验证 INTERNAL_ONLY 路由的 HMAC 签名：
 * - x-internal-ts: Unix epoch 秒
 * - x-internal-nonce: 随机 nonce
 * - x-internal-sig: HMAC-SHA256 签名
 *
 * ⚠️ 安全要求：
 * - ts 允许偏差：±60 秒（可配置）
 * - nonce 防重放：进程内 LRU 缓存（可配置用 Redis）
 */
export function internalGuardMiddleware(options: ResolvedCoreOptions): MiddlewareHandler<{
  Variables: Pick<CoreContextVariables, 'routeMeta' | 'isInternalCall' | 'traceId'>;
}> {
  // 创建默认 nonce 存储（如果未配置）
  const nonceStore = options.h,
): MiddlewareHandler<{
  Variables: Pick<
    CoreContextVariables,
    'routeMeta' | 'isInternalCall' | 'traceId'
  >;
}> {
  // 创建默认 nonce 存储（如果未配置）
  const nonceStore = options.hmac.nonceStore ?? new InMemoryNonceStore();

  return async (c, next) => {
    const routeMeta = c.get('routeMeta');

    // 非 INTERNAL_ONLY 路由直接通过
    if (!routeMeta?.tags.has(RouteTag.INTERNAL_ONLY)) {
      await next();
      return;
    }

    // 检查 HMAC secret 是否配置
    if (!options.hmac.secret) {
      coreFail(
        'HMAC secret not configured. INTERNAL_ONLY routes require hmac.secret in CoreOptions.',
        { code: 'HMAC_NOT_CONFIGURED' },
      );
    }

    // 获取请求体（用于签名验证）
    let body: string | null = null;
    try {
      body = await c.req.text();
    } catch {
      // 无请求体
    }

    // 验证签名
    const result = await verifyHmacSignature(
      {
        secret: options.hmac.secret,
        timeTolerance: options.hmac.timeTolerance,
        nonceExpiry: options.hmac.nonceExpiry,
        nonceStore,
      },
      c.req.method,
      c.req.path,
      {
        timestamp: c.req.header(INTERNAL_HEADERS.TIMESTAMP),
        nonce: c.req.header(INTERNAL_HEADERS.NONCE),
        signature: c.req.header(INTERNAL_HEADERS.SIGNATURE),
      },
      body,
    );

    if (!result.valid) {
      // 记录安全审计
      console.warn('[SECURITY_AUDIT] Internal call verification failed:', {
        path: c.req.path,
        errorCode: result.errorCode,
        error: result.error,
        traceId: c.get('traceId'),
        clientIp: c.req.header('x-forwarded-for') || 'unknown',
      });

      fail(`Internal call verification failed: ${result.error}`, {
        code: result.errorCode,
      });
    }

    // 标记为已验证的内部调用
    c.set('isInternalCall', true);

    await next();
  };
}
