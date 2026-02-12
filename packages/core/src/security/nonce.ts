import type { NonceStore } from '../config/types.js';

/**
 * 进程内 LRU Nonce 存储
 *
 * 用于防重放攻击的 nonce 验证
 * 默认实现，生产环境建议使用 Redis
 */
export class InMemoryNonceStore implements NonceStore {
  private cache: Map<string, number> = new Map();
  private maxSize: number;

  constructor(maxSize: number = 10000) {
    this.maxSize = maxSize;
  }

  /**
   * 检查并存储 nonce
   *
   * @param nonce - nonce 值
   * @param expirySeconds - 过期时间（秒）
   * @returns true 表示 nonce 有效（不存在），false 表示已存在（重放攻击）
   */
  async checkAndStore(nonce: string, expirySeconds: number): Promise<boolean> {
    const now = Date.now();
    const expiryTime = now + expirySeconds * 1000;

    // 清理过期项（懒清理）
    this.cleanup(now);

    // 检查是否已存在
    if (this.cache.has(nonce)) {
      return false; // 重放攻击
    }

    // 检查容量
    if (this.cache.size >= this.maxSize) {
      // 删除最旧的项
      const oldestKey = this.cache.keys().next().value;
      if (oldestKey) {
        this.cache.delete(oldestKey);
      }
    }

    // 存储
    this.cache.set(nonce, expiryTime);
    return true;
  }

  /**
   * 清理过期项
   */
  private cleanup(now: number): void {
    for (const [key, expiryTime] of this.cache) {
      if (expiryTime <= now) {
        this.cache.delete(key);
      }
    }
  }

  /**
   * 获取当前缓存大小（用于测试）
   */
  get size(): number {
    return this.cache.size;
  }

  /**
   * 清空缓存（用于测试）
   */
  clear(): void {
    this.cache.clear();
  }
}

/**
 * 创建默认 nonce 存储
 */
export function createDefaultNonceStore(): NonceStore {
  return new InMemoryNonceStore();
}
