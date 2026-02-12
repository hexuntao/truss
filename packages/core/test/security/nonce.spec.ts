import { beforeEach, describe, expect, it } from 'vitest';
import { InMemoryNonceStore } from '../../src/security/nonce.js';

describe('InMemoryNonceStore', () => {
  let store: InMemoryNonceStore;

  beforeEach(() => {
    store = new InMemoryNonceStore(100);
  });

  it('should accept first nonce', async () => {
    const result = await store.checkAndStore('nonce-1', 300);
    expect(result).toBe(true);
  });

  it('should reject duplicate nonce', async () => {
    await store.checkAndStore('nonce-1', 300);
    const result = await store.checkAndStore('nonce-1', 300);
    expect(result).toBe(false);
  });

  it('should accept different nonces', async () => {
    const result1 = await store.checkAndStore('nonce-1', 300);
    const result2 = await store.checkAndStore('nonce-2', 300);
    expect(result1).toBe(true);
    expect(result2).toBe(true);
  });

  it('should evict oldest when at capacity', async () => {
    const smallStore = new InMemoryNonceStore(3);

    await smallStore.checkAndStore('nonce-1', 300);
    await smallStore.checkAndStore('nonce-2', 300);
    await smallStore.checkAndStore('nonce-3', 300);
    expect(smallStore.size).toBe(3);

    // 添加第4个，应该移除最旧的
    await smallStore.checkAndStore('nonce-4', 300);
    expect(smallStore.size).toBe(3);
  });

  it('should clear store', async () => {
    await store.checkAndStore('nonce-1', 300);
    await store.checkAndStore('nonce-2', 300);
    expect(store.size).toBe(2);

    store.clear();
    expect(store.size).toBe(0);

    // 清除后可以重新使用相同的 nonce
    const result = await store.checkAndStore('nonce-1', 300);
    expect(result).toBe(true);
  });
});
