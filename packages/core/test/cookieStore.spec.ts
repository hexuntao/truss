/**
 * @truss/core Test: CookieStore
 */

import { beforeEach, describe, expect, it } from 'vitest';
import { InMemoryCookieStore } from '../src/context/types';

// ============================================================================
// InMemoryCookieStore Tests
// ============================================================================

describe('InMemoryCookieStore', () => {
  let store: InMemoryCookieStore;

  beforeEach(() => {
    store = new InMemoryCookieStore();
  });

  // =========================================================================
  // getAll
  // =========================================================================

  describe('getAll', () => {
    it('should return empty array initially', () => {
      expect(store.getAll()).toEqual([]);
    });

    it('should return all cookies', () => {
      store.setAll([
        { name: 'cookie1', value: 'value1' },
        { name: 'cookie2', value: 'value2' },
      ]);

      const cookies = store.getAll();
      expect(cookies).toHaveLength(2);
      expect(cookies).toContainEqual({ name: 'cookie1', value: 'value1' });
      expect(cookies).toContainEqual({ name: 'cookie2', value: 'value2' });
    });
  });

  // =========================================================================
  // setAll - Multiple Set-Cookie 追加测试（关键测试）
  // =========================================================================

  describe('setAll - Multiple Set-Cookie append', () => {
    it('should append multiple cookies', () => {
      // 第一次 setAll
      store.setAll([{ name: 'token', value: 'abc123' }]);

      // 第二次 setAll（token 刷新场景）
      store.setAll([
        { name: 'token', value: 'new123' },
        { name: 'refresh', value: 'refresh456' },
      ]);

      // 验证追加了 3 条记录（不是覆盖）
      const calls = store.getSetCookieCalls();
      expect(calls).toHaveLength(3);
      expect(calls).toEqual([
        { name: 'token', value: 'abc123' },
        { name: 'token', value: 'new123' },
        { name: 'refresh', value: 'refresh456' },
      ]);
    });

    it('should handle many sequential setAll calls', () => {
      // 模拟多次 token 刷新
      for (let i = 0; i < 5; i++) {
        store.setAll([{ name: 'access_token', value: `token_${i}` }]);
      }

      const calls = store.getSetCookieCalls();
      expect(calls).toHaveLength(5);
    });

    it('should append cookies with different options', () => {
      store.setAll([{ name: 'token', value: 'value1', options: { httpOnly: true, maxAge: 3600 } }]);

      store.setAll([
        { name: 'token', value: 'value2', options: { httpOnly: false, maxAge: 7200 } },
      ]);

      const calls = store.getSetCookieCalls();
      expect(calls).toHaveLength(2);
      expect(calls[0]!.options).toEqual({ httpOnly: true, maxAge: 3600 });
      expect(calls[1]!.options).toEqual({ httpOnly: false, maxAge: 7200 });
    });

    it('should handle empty setAll call', () => {
      store.setAll([]);
      expect(store.getAll()).toEqual([]);
    });
  });

  // =========================================================================
  // clear
  // =========================================================================

  describe('clear', () => {
    it('should clear all cookies', () => {
      store.setAll([
        { name: 'cookie1', value: 'value1' },
        { name: 'cookie2', value: 'value2' },
      ]);

      store.clear();

      expect(store.getAll()).toEqual([]);
      expect(store.getSetCookieCalls()).toEqual([]);
    });
  });

  // =========================================================================
  // Edge cases
  // =========================================================================

  describe('edge cases', () => {
    it('should handle special characters in values', () => {
      store.setAll([{ name: 'token', value: 'abc+123=value; bar' }]);

      expect(store.getAll()).toContainEqual({
        name: 'token',
        value: 'abc+123=value; bar',
      });
    });

    it('should handle unicode in values', () => {
      store.setAll([{ name: 'token', value: '中文测试' }]);

      expect(store.getAll()).toContainEqual({
        name: 'token',
        value: '中文测试',
      });
    });

    it('should handle empty value', () => {
      store.setAll([{ name: 'deleted', value: '' }]);

      expect(store.getAll()).toContainEqual({
        name: 'deleted',
        value: '',
      });
    });

    it('should handle cookies with same name', () => {
      // 多 Set-Cookie 头场景
      store.setAll([{ name: 'session', value: 'first' }]);

      store.setAll([{ name: 'session', value: 'second' }]);

      // 两条记录都存在
      const calls = store.getSetCookieCalls();
      expect(calls).toHaveLength(2);
      expect(calls[0]!.value).toBe('first');
      expect(calls[1]!.value).toBe('second');
    });
  });
});

// =========================================================================
// Real-world scenario tests
// =========================================================================

describe('CookieStore - Real-world scenarios', () => {
  it('should simulate token refresh flow', () => {
    const store = new InMemoryCookieStore();

    // 用户登录，写入 access_token 和 refresh_token
    store.setAll([
      { name: 'sb-access-token', value: 'initial_token', options: { maxAge: 3600 } },
      { name: 'sb-refresh-token', value: 'initial_refresh', options: { maxAge: 86400 } },
    ]);

    expect(store.getAll()).toHaveLength(2);

    // Token 刷新场景：追加新的 Set-Cookie（不能覆盖旧的）
    store.setAll([
      { name: 'sb-access-token', value: 'refreshed_token', options: { maxAge: 3600 } },
    ]);

    // 验证追加成功
    const calls = store.getSetCookieCalls();
    expect(calls).toHaveLength(3);
    expect(calls[0]).toEqual({
      name: 'sb-access-token',
      value: 'initial_token',
      options: { maxAge: 3600 },
    });
    expect(calls[1]).toEqual({
      name: 'sb-refresh-token',
      value: 'initial_refresh',
      options: { maxAge: 86400 },
    });
    expect(calls[2]).toEqual({
      name: 'sb-access-token',
      value: 'refreshed_token',
      options: { maxAge: 3600 },
    });
  });

  it('should simulate logout (clear cookies)', () => {
    const store = new InMemoryCookieStore();

    store.setAll([
      { name: 'sb-access-token', value: 'token', options: {} },
      { name: 'sb-refresh-token', value: 'refresh', options: {} },
    ]);

    // 退出：删除 cookies
    store.setAll([
      { name: 'sb-access-token', value: '', options: { maxAge: 0 } },
      { name: 'sb-refresh-token', value: '', options: { maxAge: 0 } },
    ]);

    // 验证追加了删除指令
    const calls = store.getSetCookieCalls();
    expect(calls).toHaveLength(4);
    expect(calls[2]).toEqual({ name: 'sb-access-token', value: '', options: { maxAge: 0 } });
    expect(calls[3]).toEqual({ name: 'sb-refresh-token', value: '', options: { maxAge: 0 } });
  });
});
