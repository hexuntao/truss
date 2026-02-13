import { createHash, createHmac, randomBytes, timingSafeEqual } from 'crypto';

/**
 * 加密工具函数
 */

/**
 * 计算 SHA256 哈希
 *
 * @param data - 要哈希的数据
 * @returns 十六进制哈希字符串
 */
export function sha256(data: string | Buffer): string {
  return createHash('sha256').update(data).digest('hex');
}

/**
 * 计算 SHA512 哈希
 */
export function sha512(data: string | Buffer): string {
  return createHash('sha512').update(data).digest('hex');
}

/**
 * 计算 MD5 哈希（不建议用于安全场景）
 */
export function md5(data: string | Buffer): string {
  return createHash('md5').update(data).digest('hex');
}

/**
 * 计算 HMAC-SHA256
 *
 * @param secret - 密钥
 * @param data - 要签名的数据
 * @returns 十六进制签名字符串
 */
export function hmacSha256(secret: string, data: string): string {
  return createHmac('sha256', secret).update(data).digest('hex');
}

/**
 * 计算 HMAC-SHA512
 */
export function hmacSha512(secret: string, data: string): string {
  return createHmac('sha512', secret).update(data).digest('hex');
}

/**
 * 生成随机字节
 *
 * @param length - 字节长度
 * @returns 十六进制字符串
 */
export function randomHex(length: number = 32): string {
  return randomBytes(length).toString('hex');
}

/**
 * 生成随机 Base64 字符串
 */
export function randomBase64(length: number = 32): string {
  return randomBytes(length).toString('base64url');
}

/**
 * 生成 UUID v4
 */
export function uuid(): string {
  const bytes = randomBytes(16);

  // 设置版本 (v4) 和变体位
  bytes[6] = (bytes[6] & 0x0f) | 0x40;
  bytes[8] = (bytes[8] & 0x3f) | 0x80;

  const hex = bytes.toString('hex');

  return [
    hex.slice(0, 8),
    hex.slice(8, 12),
    hex.slice(12, 16),
    hex.slice(16, 20),
    hex.slice(20, 32),
  ].join('-');
}

/**
 * 时间安全的字符串比较
 *
 * 防止时序攻击
 */
export function secureCompare(a: string, b: string): boolean {
  if (a.length !== b.length) {
    return false;
  }

  const bufA = Buffer.from(a);
  const bufB = Buffer.from(b);

  return timingSafeEqual(bufA, bufB);
}

/**
 * 生成随机密码
 *
 * @param length - 密码长度
 * @param options - 选项
 */
export function generatePassword(
  length: number = 16,
  options: {
    uppercase?: boolean;
    lowercase?: boolean;
    numbers?: boolean;
    symbols?: boolean;
  } = {},
): string {
  const {
    uppercase = true,
    lowercase = true,
    numbers = true,
    symbols = true,
  } = options;

  let chars = '';
  if (uppercase) chars += 'ABCDEFGHIJKLMNOPQRSTUVWXYZ';
  if (lowercase) chars += 'abcdefghijklmnopqrstuvwxyz';
  if (numbers) chars += '0123456789';
  if (symbols) chars += '!@#$%^&*()_+-=[]{}|;:,.<>?';

  if (chars.length === 0) {
    chars = 'abcdefghijklmnopqrstuvwxyz';
  }

  const bytes = randomBytes(length);
  let password = '';

  for (let i = 0; i < length; i++) {
    password += chars[bytes[i] % chars.length];
  }

  return password;
}

/**
 * 掩码敏感字符串
 *
 * @param value - 原始字符串
 * @param visibleStart - 开头可见字符数
 * @param visibleEnd - 结尾可见字符数
 * @param maskChar - 掩码字符
 */
export function mask(
  value: string,
  visibleStart: number = 4,
  visibleEnd: number = 4,
  maskChar: string = '*',
): string {
  if (value.length <= visibleStart + visibleEnd) {
    return maskChar.repeat(value.length);
  }

  const start = value.slice(0, visibleStart);
  const end = value.slice(-visibleEnd);
  const middle = maskChar.repeat(
    Math.min(value.length - visibleStart - visibleEnd, 8),
  );

  return start + middle + end;
}
