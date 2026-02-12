import { afterAll, beforeAll, vi } from 'vitest';

// Mock crypto.getRandomValues for Node.js < 19
if (typeof globalThis.crypto === 'undefined') {
  const { webcrypto } = await import('crypto');
  globalThis.crypto = webcrypto as Crypto;
}

// 设置测试环境变量
beforeAll(() => {
  process.env.NODE_ENV = 'test';
});

afterAll(() => {
  vi.restoreAllMocks();
});
