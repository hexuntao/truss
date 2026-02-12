import { createHash, createHmac, timingSafeEqual } from 'crypto';
import type { NonceStore } from '../config/types.js';
import { InMemoryNonceStore } from './nonce.js';

/**
 * HMAC 内部调用签名配置
 */
export interface HmacVerifyOptions {
  /** HMAC 密钥 */
  secret: string;
  /** 时间戳容差（秒） */
  timeTolerance: number;
  /** Nonce 过期时间（秒） */
  nonceExpiry: number;
  /** Nonce 存储 */
  nonceStore: NonceStore;
}

/**
 * HMAC 签名验证结果
 */
export interface HmacVerifyResult {
  valid: boolean;
  error?: string;
  errorCode?:
    | 'MISSING_HEADERS'
    | 'INVALID_TIMESTAMP'
    | 'TIMESTAMP_EXPIRED'
    | 'NONCE_REPLAY'
    | 'SIGNATURE_MISMATCH';
}

/**
 * 内部调用请求头
 */
export interface InternalHeaders {
  /** Unix epoch 秒 */
  timestamp: string;
  /** 随机 nonce */
  nonce: string;
  /** HMAC-SHA256 签名 */
  signature: string;
}

/**
 * HMAC 签名请求头名称
 */
export const INTERNAL_HEADERS = {
  TIMESTAMP: 'x-internal-ts',
  NONCE: 'x-internal-nonce',
  SIGNATURE: 'x-internal-sig',
} as const;

/**
 * 计算请求体哈希
 *
 * @param body - 原始请求体
 * @returns SHA256 哈希（十六进制）
 */
export function computeBodyHash(body: string | null | undefined): string {
  if (!body || body.length === 0) {
    // 无 body 时使用固定值
    return 'e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855'; // SHA256 of empty string
  }
  return createHash('sha256').update(body).digest('hex');
}

/**
 * 生成 HMAC 签名
 *
 * 签名格式：HMAC-SHA256(secret, method + "\n" + path + "\n" + ts + "\n" + nonce + "\n" + bodyHash)
 */
export function generateSignature(
  secret: string,
  method: string,
  path: string,
  timestamp: string,
  nonce: string,
  bodyHash: string,
): string {
  const payload = [method.toUpperCase(), path, timestamp, nonce, bodyHash].join(
    '\n',
  );

  return createHmac('sha256', secret).update(payload).digest('hex');
}

/**
 * 验证 HMAC 签名
 *
 * @param options - 验证配置
 * @param method - HTTP 方法
 * @param path - 请求路径
 * @param headers - 内部调用请求头
 * @param body - 原始请求体
 * @returns 验证结果
 */
export async function verifyHmacSignature(
  options: HmacVerifyOptions,
  method: string,
  path: string,
  headers: Partial<InternalHeaders>,
  body: string | null | undefined,
): Promise<HmacVerifyResult> {
  const { secret, timeTolerance, nonceExpiry, nonceStore } = options;

  // 1. 检查必要的请求头
  if (!headers.timestamp || !headers.nonce || !headers.signature) {
    return {
      valid: false,
      error: 'Missing required internal headers',
      errorCode: 'MISSING_HEADERS',
    };
  }

  // 2. 验证时间戳格式
  const timestamp = parseInt(headers.timestamp, 10);
  if (isNaN(timestamp)) {
    return {
      valid: false,
      error: 'Invalid timestamp format',
      errorCode: 'INVALID_TIMESTAMP',
    };
  }

  // 3. 验证时间戳在容差范围内
  const now = Math.floor(Date.now() / 1000);
  const timeDiff = Math.abs(now - timestamp);
  if (timeDiff > timeTolerance) {
    return {
      valid: false,
      error: `Timestamp expired: diff=${timeDiff}s, tolerance=${timeTolerance}s`,
      errorCode: 'TIMESTAMP_EXPIRED',
    };
  }

  // 4. 验证 nonce 未被使用过（防重放）
  const nonceValid = await nonceStore.checkAndStore(headers.nonce, nonceExpiry);
  if (!nonceValid) {
    return {
      valid: false,
      error: 'Nonce replay detected',
      errorCode: 'NONCE_REPLAY',
    };
  }

  // 5. 计算并验证签名
  const bodyHash = computeBodyHash(body);
  const expectedSignature = generateSignature(
    secret,
    method,
    path,
    headers.timestamp,
    headers.nonce,
    bodyHash,
  );

  // 使用时间安全比较防止时序攻击
  const signatureBuffer = Buffer.from(headers.signature, 'hex');
  const expectedBuffer = Buffer.from(expectedSignature, 'hex');

  if (
    signatureBuffer.length !== expectedBuffer.length ||
    !timingSafeEqual(signatureBuffer, expectedBuffer)
  ) {
    return {
      valid: false,
      error: 'Signature mismatch',
      errorCode: 'SIGNATURE_MISMATCH',
    };
  }

  return { valid: true };
}

/**
 * 生成内部调用请求头（用于客户端）
 */
export function generateInternalHeaders(
  secret: string,
  method: string,
  path: string,
  body: string | null | undefined,
): Record<string, string> {
  const timestamp = Math.floor(Date.now() / 1000).toString();
  const nonce = generateNonce();
  const bodyHash = computeBodyHash(body);
  const signature = generateSignature(
    secret,
    method,
    path,
    timestamp,
    nonce,
    bodyHash,
  );

  return {
    [INTERNAL_HEADERS.TIMESTAMP]: timestamp,
    [INTERNAL_HEADERS.NONCE]: nonce,
    [INTERNAL_HEADERS.SIGNATURE]: signature,
  };
}

/**
 * 生成随机 nonce
 */
function generateNonce(): string {
  const bytes = new Uint8Array(16);
  crypto.getRandomValues(bytes);
  return Array.from(bytes)
    .map(b => b.toString(16).padStart(2, '0'))
    .join('');
}
