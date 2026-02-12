import { Hono } from 'hono';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { ResolvedCoreOptions } from '../../src/config/types.js';
import type { CoreContextVariables } from '../../src/context/types.js';
import { tenantMiddleware } from '../../src/middleware/tenant.js';
import { RouteTag } from '../../src/routing/tags.js';

describe('Tenant Middleware', () => {
  const createMockOptions = (
    overrides: Partial<ResolvedCoreOptions> = {},
  ): ResolvedCoreOptions => ({
    supabaseUrl: 'https://test.supabase.co',
    supabaseAnonKey: 'test-key',
    supabaseServiceRoleKey: null,
    scopePrefixes: {
      admin: '/admin',
      app: '/app',
      open: '/open',
      webhooks: '/webhooks',
    },
    hmac: { secret: '', timeTolerance: 60, nonceExpiry: 300 },
    serviceRole: { allowedPathPrefixes: [], allowedPaths: [] },
    audit: { enabled: true, redactFields: [], defaultRedactFields: [] },
    permissionCache: { enabled: false, maxAge: 30 },
    tenant: {
      strategy: 'header',
      headerName: 'x-tenant-id',
      allowEmpty: false,
    },
    openapi: {
      enabled: false,
      docsEnabled: false,
      protectInProd: true,
      title: '',
      version: '',
      description: '',
    },
    eps: { enabled: false, protectInProd: true },
    session: { bearerEnabled: true, cookieEnabled: true },
    schemaVerify: { onBoot: false, minVersion: 1 },
    crudDefaults: {
      maxPageSize: 100,
      defaultPageSize: 20,
      softDelete: false,
      softDeleteField: 'deleted_at',
    },
    env: 'test',
    ...overrides,
  });

  it('should skip tenant check when IGNORE_TENANT tag is set', async () => {
    const app = new Hono<{ Variables: CoreContextVariables }>();

    app.use('*', async (c, next) => {
      c.set('routeMeta', {
        tags: new Set([RouteTag.IGNORE_TENANT]),
        scope: 'admin',
        pathTemplate: '/admin/test',
      });
      c.set('session', { authenticated: true, userId: 'user-1' } as any);
      c.set('sb', { asUser: {} } as any);
      await next();
    });

    app.use('*', tenantMiddleware(createMockOptions()));

    app.get('/admin/test', c => {
      const tenant = c.get('tenant');
      return c.json({ tenant });
    });

    const res = await app.request('/admin/test');
    const body = await res.json();

    expect(body.tenant).toBeNull();
  });

  it('should extract tenant from header', async () => {
    const mockMembership = { id: 'mem-1', status: 'active' };
    const mockSupabase = {
      from: vi.fn(() => ({
        select: vi.fn().mockReturnThis(),
        eq: vi.fn().mockReturnThis(),
        single: vi
          .fn()
          .mockResolvedValue({ data: mockMembership, error: null }),
      })),
    };

    const app = new Hono<{ Variables: CoreContextVariables }>();

    app.use('*', async (c, next) => {
      c.set('routeMeta', {
        tags: new Set(),
        scope: 'admin',
        pathTemplate: '/admin/test',
      });
      c.set('session', { authenticated: true, userId: 'user-1' } as any);
      c.set('sb', { asUser: mockSupabase } as any);
      await next();
    });

    app.use('*', tenantMiddleware(createMockOptions()));

    app.get('/admin/test', c => {
      const tenant = c.get('tenant');
      return c.json({ tenant });
    });

    const res = await app.request('/admin/test', {
      headers: { 'x-tenant-id': 'tenant-123' },
    });

    const body = await res.json();
    expect(body.tenant.tenantId).toBe('tenant-123');
    expect(body.tenant.membershipId).toBe('mem-1');
  });
});
   const tenant = c.get('tenant');
      return c.json({ tenant });
    });

    const res = await app.request('/admin/test', {
      headers: { 'x-tenant-id': 'tenant-123' },
    });

    const body = await res.json();
    expect(body.tenant.tenantId).toBe('tenant-123');
    expect(body.tenant.membershipId).toBe('mem-1');
  });
});
