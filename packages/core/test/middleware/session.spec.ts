import { Hono } from 'hono';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { createCookieStore } from '../../src/context/build.js';

describe('CookieStore', () => {
  describe('setAll - multiple Set-Cookie headers', () => {
    it('should append multiple Set-Cookie headers without overwriting', async () => {
      const app = new Hono();
      const setCookieCalls: string[] = [];

      app.get('/test', c => {
        const cookieStore = createCookieStore(c);

        // 模拟 Supabase token 刷新场景：同时设置多个 cookie
        cookieStore.setAll([
          {
            name: 'sb-access-token',
            value: 'access_token_value',
            options: { path: '/' },
          },
          {
            name: 'sb-refresh-token',
            value: 'refresh_token_value',
            options: { path: '/' },
          },
        ]);

        return c.text('ok');
      });

      const res = await app.request('/test');

      // 获取所有 Set-Cookie headers
      const setCookieHeaders = res.headers.getSetCookie();

      expect(setCookieHeaders.length).toBe(2);
      expect(setCookieHeaders[0]).toContain(
        'sb-access-token=access_token_value',
      );
      expect(setCookieHeaders[1]).toContain(
        'sb-refresh-token=refresh_token_value',
      );
    });

    it('should handle cookie options correctly', async () => {
      const app = new Hono();

      app.get('/test', c => {
        const cookieStore = createCookieStore(c);

        cookieStore.setAll([
          {
            name: 'session',
            value: 'test123',
            options: {
              path: '/',
              httpOnly: true,
              secure: true,
              sameSite: 'lax',
              maxAge: 3600,
            },
          },
        ]);

        return c.text('ok');
      });

      const res = await app.request('/test');
      const setCookieHeader = res.headers.getSetCookie()[0];

      expect(setCookieHeader).toContain('session=test123');
      expect(setCookieHeader).toContain('Path=/');
      expect(setCookieHeader).toContain('HttpOnly');
      expect(setCookieHeader).toContain('Secure');
      expect(setCookieHeader).toContain('SameSite=lax');
      expect(setCookieHeader).toContain('Max-Age=3600');
    });

    it('should parse cookies from request', async () => {
      const app = new Hono();
      let parsedCookies: Array<{ name: string; value: string }> = [];

      app.get('/test', c => {
        const cookieStore = createCookieStore(c);
        parsedCookies = cookieStore.getAll();
        return c.text('ok');
      });

      await app.request('/test', {
        headers: {
          cookie: 'token=abc123; session=xyz789',
        },
      });

      expect(parsedCookies).toContainEqual({ name: 'token', value: 'abc123' });
      expect(parsedCookies).toContainEqual({
        name: 'session',
        value: 'xyz789',
      });
    });
  });
});
