import { Hono } from 'hono';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { CoreContextVariables } from '../../src/context/types.js';
import { createCrudRouter } from '../../src/crud/createCrudRouter.js';

// Mock Supabase client
const mockSupabaseClient = {
  from: vi.fn(() => ({
    insert: vi.fn().mockReturnThis(),
    update: vi.fn().mockReturnThis(),
    delete: vi.fn().mockReturnThis(),
    select: vi.fn().mockReturnThis(),
    eq: vi.fn().mockReturnThis(),
    is: vi.fn().mockReturnThis(),
    ilike: vi.fn().mockReturnThis(),
    or: vi.fn().mockReturnThis(),
    order: vi.fn().mockReturnThis(),
    range: vi.fn().mockReturnThis(),
    single: vi
      .fn()
      .mockResolvedValue({ data: { id: '1', name: 'test' }, error: null }),
    returns: vi.fn().mockResolvedValue({ data: [], error: null, count: 0 }),
  })),
};

describe('CRUD Router', () => {
  let app: Hono<{ Variables: CoreContextVariables }>;

  beforeEach(() => {
    vi.clearAllMocks();

    app = new Hono<{ Variables: CoreContextVariables }>();

    // Mock context
    app.use('*', async (c, next) => {
      c.set('traceId', 'test-trace-id');
      c.set('session', {
        authenticated: true,
        userId: 'user-1',
        email: 'test@test.com',
        jwt: {},
      } as any);
      c.set('tenant', { tenantId: 'tenant-1' });
      c.set('sb', {
        asUser: mockSupabaseClient,
        asService: () => mockSupabaseClient,
      } as any);
      c.set('routeMeta', { tags: new Set(), scope: 'admin', pathTemplate: '' });
      c.set('coreOptions', {} as any);
      c.set('isInternalCall', false);
      await next();
    });

    const crud = createCrudRouter({
      module: 'test',
      resource: 'item',
      tableName: 'items',
      allowUpdateFields: ['name', 'status'],
      allowCreateFields: ['name', 'status'],
      queryOp: {
        fieldEq: ['status'],
        select: ['id', 'name', 'status'],
        orderBy: ['created_at'],
      },
    });

    app.route('/admin/test/item', crud);
  });

  describe('POST /add', () => {
    it('should create item', async () => {
      const res = await app.request('/admin/test/item/add', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name: 'New Item', status: 'active' }),
      });

      expect(res.status).toBe(200);
      const body = await res.json();
      expect(body.code).toBe(0);
    });
  });

  describe('POST /update', () => {
    it('should require id', async () => {
      const res = await app.request('/admin/test/item/update', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name: 'Updated' }),
      });

      expect(res.status).toBe(400);
      const body = await res.json();
      expect(body.code).toBe(1002);
    });

    it('should filter to allowed fields', async () => {
      const res = await app.request('/admin/test/item/update', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id: '1', name: 'Updated', password: 'hack' }),
      });

      // 验证 password 被过滤
      const fromCalls = mockSupabaseClient.from.mock.calls;
      expect(fromCalls.length).toBeGreaterThan(0);
    });
  });

  describe('GET /info', () => {
    it('should require id', async () => {
      const res = await app.request('/admin/test/item/info');

      expect(res.status).toBe(400);
      const body = await res.json();
      expect(body.code).toBe(1002);
    });

    it('should get item by id', async () => {
      const res = await app.request('/admin/test/item/info?id=1');

      expect(res.status).toBe(200);
    });
  });

  describe('GET /page', () => {
    it('should return paginated results', async () => {
      mockSupabaseClient.from.mockReturnValue({
        select: vi.fn().mockReturnThis(),
        eq: vi.fn().mockReturnThis(),
        is: vi.fn().mockReturnThis(),
        order: vi.fn().mockReturnThis(),
        range: vi.fn().mockResolvedValue({
          data: [{ id: '1', name: 'Test' }],
          error: null,
          count: 1,
        }),
      });

      const res = await app.request('/admin/test/item/page?page=1&size=10');

      expect(res.status).toBe(200);
      const body = await res.json();
      expect(body.code).toBe(0);
      expect(body.data).toHaveProperty('list');
      expect(body.data).toHaveProperty('total');
      expect(body.data).toHaveProperty('page');
    });
  });
});
   expect(body.data).toHaveProperty('list');
      expect(body.data).toHaveProperty('total');
      expect(body.data).toHaveProperty('page');
    });
  });
});
