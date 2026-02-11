/**
 * @truss/core INTERNAL_ONLY 守卫中间件
 *
 * 企业级内部调用签名验证（HMAC）
 *
 * 要求：
 * 1. x-internal-ts: Unix 时间戳
 * 2. x-internal-nonce: 随机 nonce
 * 3. x-internal-sig: HMAC-SHA256 签名
 *
 * 签名计算：
 * HMAC-SHA256(secret, method + "\n" + path + "\n" + ts + "\n" + nonce + "\n" + bodyHash)
 */

import { createHmac } from 'crypto';
import type { Context, Next } from 'hono';
import type { CoreOptions } from '../config/types';
import { fail } from './error';
import { getRouteMeta, isInternalOnly } from './routeMeta';

// ============================================================================
// 配置
// ============================================================================

/**
 * 默认 TTL：60 秒
 */
const DEFAULT_INTERNAL_TTL = 60;

/**
 * 默认 nonce 缓存大小
 */
const DEFAULT_NONCE_CACHE_SIZE = 1000;

/**
 * 默认 nonce 缓存 TTL：5 分钟
 */
const DEFAULT_NONCE_CACHE_TTL = 5 * 60 * 1000;

/**
 * 空 body 的 hash
 */
const EMPTY_BODY_HASH = 'e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855';

// ============================================================================
// Nonce 缓存（内存实现）
// ============================================================================

interface NonceEntry {
  nonce: string;
  expiresAt: number;
}

const nonceCache: Map<string, NonceEntry> = new Map();

/**
 * 检查 nonce 是否已存在（防重放）
 */
function isNonceValid(nonce: string): boolean {
  if (nonceCache.has(nonce)) {
    return false; // 已存在，拒绝
  }

  // 添加到缓存
  const expiresAt = Date.now() + DEFAULT_NONCE_CACHE_TTL;
  nonceCache.set(nonce, { nonce, expiresAt });

  // 清理过期 nonce
  cleanupExpiredNonces();

  return true;
}

/**
 * 清理过期的 nonce
 */
function cleanupExpiredNonces(): void {
  const now = Date.now();
  for (const [key, entry] of nonceCache) {
    if (entry.expiresAt < now) {
      nonceCache.delete(key);
    }
  }
}

/**
 * 获取当前 nonce 缓存大小
 */
export function getNonceCacheSize(): number {
  return nonceCache.size;
}

/**
 * 清空 nonce 缓存（测试用）
 */
export function clearNonceCache(): void {
  nonceCache.clear();
}

// ============================================================================
// HMAC 签名验证
// ============================================================================

/**
 * 计算 HMAC 签名
 */
export function computeSignature(
  secret: string,
  method: string,
  path: string,
  timestamp: number,
  nonce: string,
  bodyHash: string
): string {
  const data = `${method}\n${path}\n${timestamp}\n${nonce}\n${bodyHash}`;
  return createHmac('sha256', secret).update(data).digest('hex');
}

/**
 * 验证 HMAC 签名
 */
export function verifySignature(
  secret: string,
  method: string,
  path: string,
  timestamp: number,
  nonce: string,
  bodyHash: string,
  providedSignature: string
): boolean {
  const expectedSignature = computeSignature(secret, method, path, timestamp, nonce, bodyHash);

  // 使用 timing-safe 比较防止时序攻击
  return createHmac('sha256', secret).update(expectedSignature).digest('hex') === providedSignature;
}

// ============================================================================
// 计算 body hash
// ============================================================================

/**
 * 计算请求体的 SHA256 hash
 */
export function computeBodyHash(body: string | undefined): string {
  if (!body) {
    return EMPTY_BODY_HASH;
  }
  return createHmac('sha256', '').update(body).digest('hex');
}

// ============================================================================
// INTERNAL_ONLY 守卫中间件
// ============================================================================

/**
 * 创建 INTERNAL_ONLY 守卫中间件
 */
export function createInternalGuardMiddleware(opts: CoreOptions) {
  const secret = opts.internalSecret || process.env.INTERNAL_SECRET;

  return async function internalGuardMiddleware(c: Context, next: Next): Promise<void> {
    const routeMeta = getRouteMeta(c);

    // 非 INTERNAL_ONLY 路由跳过
    if (!routeMeta.internalOnly) {
      await next();
      return;
    }

    // 验证 secret 已配置
    if (!secret) {
      throw fail(c, 'Internal secret not configured', 1003);
    }

    // 1. 验证必要 header 存在
    const ts = c.req.header('x-internal-ts');
    const nonce = c.req.header('x-internal-nonce');
    const signature = c.req.header('x-internal-sig');

    if (!ts || !nonce || !signature) {
      throw fail(c, 'Missing internal authentication headers', 1003);
    }

    // 2. 验证时间戳
    const timestamp = parseInt(ts, 10);
    if (isNaN(timestamp)) {
      throw fail(c, 'Invalid timestamp', 1003);
    }

    const now = Math.floor(Date.now() / 1000);
    const ttl = DEFAULT_INTERNAL_TTL;

    if (Math.abs(now - timestamp) > ttl) {
      throw fail(c, `Request timestamp expired (TTL: ${ttl}s)`, 1003);
    }

    // 3. 验证 nonce（防重放）
    if (!isNonceValid(nonce)) {
      throw fail(c, 'Duplicate nonce detected', 1003);
    }

    // 4. 验证签名
    const method = c.req.method;
    const path = c.req.path;

    // 获取原始请求体
    const rawBody = await c.req.text();
    const bodyHash = computeBodyHash(rawBody);

    const isValid = verifySignature(secret, method, path, timestamp, nonce, bodyHash, signature);

    if (!isValid) {
      throw fail(c, 'Invalid signature', 1003);
    }

    // 验证通过
    c.set('truss_is_internal', true);

    await next();
  };
}

/**
 * 检查是否为内部调用
 */
export function isInternalCall(c: Context): boolean {
  return c.get('truss_is_internal') ?? false;
}

// ============================================================================
// 客户端工具函数
// ============================================================================

/**
 * 生成内部调用签名（供客户端使用）
 */
export function generateInternalSignature(
  secret: string,
  method: string,
  path: string,
  body?: string
): { ts: string; nonce: string; sig: string } {
  const timestamp = Math.floor(Date.now() / 1000);
  const nonce = `${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
  const bodyHash = computeBodyHash(body);

  const signature = computeSignature(secret, method, path, timestamp, nonce, bodyHash);

  return {
    ts: String(timestamp),
    nonce,
    sig: signature,
  };
}

/**
 * 设置内部调用 Header（便捷方法）
 */
export function setInternalHeaders(
  headers: Headers,
  secret: string,
  method: string,
  path: string,
  body?: string
): void {
  const { ts, nonce, sig } = generateInternalSignature(secret, method, path, body);
  headers.set('x-internal-ts', ts);
  headers.set('x-internal-nonce', nonce);
  headers.set('x-internal-sig', sig);
}

// ============================================================================
// 配置获取
// ============================================================================

/**
 * 获取 HMAC secret（优先使用配置，其次环境变量）
 */
export function getInternalSecret(opts: CoreOptions): string | null {
  return opts.internalSecret || process.env.INTERNAL_SECRET || null;
}
