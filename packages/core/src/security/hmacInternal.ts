/**
 * @truss/core HMAC 内部调用签名工具
 *
 * 企业级内部调用签名验证方案
 */

import { createHmac, timingSafeEqual } from 'crypto';

// ============================================================================
// 常量
// ============================================================================

/** 默认时间戳 TTL（秒） */
export const DEFAULT_TTL = 60;

/** 默认 nonce 缓存大小 */
export const DEFAULT_NONCE_CACHE_SIZE = 1000;

/** 默认 nonce 缓存 TTL（毫秒） */
export const DEFAULT_NONCE_CACHE_TTL = 5 * 60 * 1000;

/** 空 body 的 SHA256 hash */
export const EMPTY_BODY_HASH = 'e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855';

// ============================================================================
// 类型
// ============================================================================

/**
 * 签名头部
 */
export interface InternalSignatureHeaders {
  /** Unix 时间戳 */
  ts: string;
  /** 随机 nonce */
  nonce: string;
  /** HMAC 签名 */
  sig: string;
}

/**
 * 签名数据
 */
export interface SignatureData {
  /** HTTP 方法 */
  method: string;
  /** 请求路径 */
  path: string;
  /** 时间戳（秒） */
  timestamp: number;
  /** Nonce */
  nonce: string;
  /** Body hash */
  bodyHash: string;
}

/**
 * 验证结果
 */
export interface SignatureVerificationResult {
  valid: boolean;
  error?: string;
}

// ============================================================================
// Nonce 缓存（内存实现）
// ============================================================================

interface NonceEntry {
  nonce: string;
  expiresAt: number;
}

class NonceCache {
  private cache: Map<string, NonceEntry> = new Map();
  private maxSize: number;
  private ttl: number;

  constructor(maxSize: number = DEFAULT_NONCE_CACHE_SIZE, ttl: number = DEFAULT_NONCE_CACHE_TTL) {
    this.maxSize = maxSize;
    this.ttl = ttl;
  }

  /**
   * 检查并添加 nonce（防重放）
   */
  checkAndAdd(nonce: string): boolean {
    // 检查是否已存在
    if (this.cache.has(nonce)) {
      return false;
    }

    // 清理过期条目
    this.cleanup();

    // 添加新 nonce
    this.cache.set(nonce, {
      nonce,
      expiresAt: Date.now() + this.ttl,
    });

    return true;
  }

  /**
   * 检查 nonce 是否有效
   */
  has(nonce: string): boolean {
    const entry = this.cache.get(nonce);
    if (!entry) return false;

    if (Date.now() > entry.expiresAt) {
      this.cache.delete(nonce);
      return false;
    }

    return true;
  }

  /**
   * 清理过期条目
   */
  cleanup(): void {
    const now = Date.now();

    for (const [key, entry] of this.cache) {
      if (now > entry.expiresAt) {
        this.cache.delete(key);
      }
    }

    // 如果缓存过大，删除一半最旧的条目
    if (this.cache.size > this.maxSize) {
      const entries = Array.from(this.cache.entries()).sort(
        (a, b) => a[1].expiresAt - b[1].expiresAt
      );

      const toRemove = Math.floor(this.maxSize / 2);
      for (let i = 0; i < toRemove; i++) {
        const entry = entries[i];
        if (entry) {
          this.cache.delete(entry[0]);
        }
      }
    }
  }

  /**
   * 清空缓存
   */
  clear(): void {
    this.cache.clear();
  }

  /**
   * 获取缓存大小
   */
  size(): number {
    return this.cache.size;
  }
}

// ============================================================================
// HMAC 签名工具
// ============================================================================

/**
 * 计算 HMAC 签名
 *
 * 签名格式：HMAC-SHA256(secret, method + "\n" + path + "\n" + ts + "\n" + nonce + "\n" + bodyHash)
 */
export function computeSignature(secret: string, data: SignatureData): string {
  const payload = [data.method, data.path, String(data.timestamp), data.nonce, data.bodyHash].join(
    '\n'
  );

  return createHmac('sha256', secret).update(payload).digest('hex');
}

/**
 * 验证 HMAC 签名（使用 timing-safe 比较）
 */
export function verifySignature(
  secret: string,
  data: SignatureData,
  providedSignature: string
): SignatureVerificationResult {
  const expectedSignature = computeSignature(secret, data);

  // 使用 timing-safe 比较防止时序攻击
  try {
    const expected = Buffer.from(expectedSignature, 'hex');
    const provided = Buffer.from(providedSignature, 'hex');

    if (expected.length !== provided.length) {
      return { valid: false, error: 'Signature length mismatch' };
    }

    if (!timingSafeEqual(expected, provided)) {
      return { valid: false, error: 'Signature mismatch' };
    }

    return { valid: true };
  } catch (e) {
    return { valid: false, error: 'Invalid signature format' };
  }
}

// ============================================================================
// Body Hash
// ============================================================================

/**
 * 计算 body hash
 */
export function computeBodyHash(body?: string): string {
  if (!body) {
    return EMPTY_BODY_HASH;
  }
  return createHmac('sha256', '').update(body).digest('hex');
}

// ============================================================================
// 签名生成（客户端使用）
// ============================================================================

/**
 * 生成签名头部（供客户端使用）
 */
export function generateSignatureHeaders(
  secret: string,
  method: string,
  path: string,
  body?: string
): InternalSignatureHeaders {
  const timestamp = Math.floor(Date.now() / 1000);
  const nonce = `${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
  const bodyHash = computeBodyHash(body);

  const signature = computeSignature(secret, {
    method,
    path,
    timestamp,
    nonce,
    bodyHash,
  });

  return {
    ts: String(timestamp),
    nonce,
    sig: signature,
  };
}

// ============================================================================
// Nonce 缓存管理器
// ============================================================================

/**
 * 全局 Nonce 缓存实例
 */
export const globalNonceCache = new NonceCache();

/**
 * 创建新的 Nonce 缓存
 */
export function createNonceCache(maxSize?: number, ttl?: number): NonceCache {
  return new NonceCache(maxSize, ttl);
}

// ============================================================================
// 内部调用验证器
// ============================================================================

/**
 * 内部调用签名验证器
 */
export class InternalSignatureValidator {
  private secret: string;
  private ttl: number;
  private nonceCache: NonceCache;

  constructor(
    secret: string,
    options?: {
      ttl?: number;
      nonceCache?: NonceCache;
    }
  ) {
    this.secret = secret;
    this.ttl = options?.ttl ?? DEFAULT_TTL;
    this.nonceCache = options?.nonceCache ?? globalNonceCache;
  }

  /**
   * 验证请求
   */
  validate(
    method: string,
    path: string,
    headers: Record<string, string>,
    body?: string
  ): SignatureVerificationResult {
    // 1. 检查必要 header
    const ts = headers['x-internal-ts'];
    const nonce = headers['x-internal-nonce'];
    const signature = headers['x-internal-sig'];

    if (!ts || !nonce || !signature) {
      return { valid: false, error: 'Missing required headers' };
    }

    // 2. 验证时间戳
    const timestamp = parseInt(ts, 10);
    if (Number.isNaN(timestamp)) {
      return { valid: false, error: 'Invalid timestamp' };
    }

    const now = Math.floor(Date.now() / 1000);
    if (Math.abs(now - timestamp) > this.ttl) {
      return { valid: false, error: `Timestamp expired (TTL: ${this.ttl}s)` };
    }

    // 3. 验证 nonce（防重放）
    if (!this.nonceCache.checkAndAdd(nonce)) {
      return { valid: false, error: 'Duplicate nonce detected' };
    }

    // 4. 验证签名
    const bodyHash = computeBodyHash(body);
    return verifySignature(
      this.secret,
      {
        method,
        path,
        timestamp,
        nonce,
        bodyHash,
      },
      signature
    );
  }

  /**
   * 生成签名头部
   */
  generateHeaders(method: string, path: string, body?: string): InternalSignatureHeaders {
    return generateSignatureHeaders(this.secret, method, path, body);
  }
}

// ============================================================================
// 便捷函数
// ============================================================================

/**
 * 创建验证器
 */
export function createInternalValidator(
  secret: string,
  options?: {
    ttl?: number;
    nonceCache?: NonceCache;
  }
): InternalSignatureValidator {
  return new InternalSignatureValidator(secret, options);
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
  const { ts, nonce, sig } = generateSignatureHeaders(secret, method, path, body);
  headers.set('x-internal-ts', ts);
  headers.set('x-internal-nonce', nonce);
  headers.set('x-internal-sig', sig);
}
