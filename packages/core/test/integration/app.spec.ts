import { Hono } from 'hono';
import { beforeAll, describe, expect, it } from 'vitest';
import { createCoreApp } from '../../src/app/createCoreApp.js';
import { registerRouteMeta } from '../../src/middleware/routeMeta.js';
import { createTags, RouteTag } from '../../src/routing/tags.js';

describe('Core App Integration', () => {
  describe('createCoreApp', () => {
    it('should create app with default options', () => {
      const { app, options } = createCoreApp({
        supabaseUrl: 'https://test.supabase.co',
        supabaseAnonKey: 'test-anon-key',
      });

      expect(app).toBeInstanceOf(Hono);
      expect(options.env).toBe('test');
      expect(options.scopePrefixes.admin).toBe('/admin');
    });

    it('should respond to health check', async () => {
      const { app } = createCoreApp({
        supabaseUrl: 'https://test.supabase.co',
        supabaseAnonKey: 'test-anon-key',
      });

      const res = await app.request('/health');
      expect(res.status).toBe(200);

      const body = await res.json();
      expect(body.code).toBe(0);
      expect(body.data.status).toBe('ok');
      expect(body.traceId).toBeDefined();
    });

    it('should include traceId in response', async () => {
      const { app } = createCoreApp({
        supabaseUrl: 'https://test.supabase.co',
        supabaseAnonKey: 'test-anon-key',
      });

      const res = await app.request('/health', {
        headers: { 'x-trace-id': 'custom-trace-123' },
      });

      const body = await res.json();
      expect(body.traceId).toBe('custom-trace-123');
      expect(res.headers.get('x-trace-id')).toBe('custom-trace-123');
    });

    it('should handle errors with unified format', async () => {
      const { app } = createCoreApp({
        supabaseUrl: 'https://test.supabase.co',
        supabaseAnonKey: 'test-anon-key',
      });

      app.get('/test-error', () => {
        throw new Error('Test error');
      });

      const res = await app.request('/test-error');
      const body = await res.json();

      expect(body.code).not.toBe(0);
      expect(body.message).toBe('Test error');
      expect(body.traceId).toBeDefined();
    });
  });

  describe('mount', () => {
    it('should mount sub-routers', async () => {
      const { app, mount } = createCoreApp({
        supabaseUrl: 'https://test.supabase.co',
        supabaseAnonKey: 'test-anon-key',
      });

      const subRouter = new Hono();
      subRouter.get('/test', c => c.json({ mounted: true }));

      mount('/api', subRouter);

      const res = await app.request('/api/test');
      const body = await res.json();

      expect(body.mounted).toBe(true);
    });
  });
});
