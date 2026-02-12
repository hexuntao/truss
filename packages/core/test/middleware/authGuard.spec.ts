import { Hono } from 'hono';
import { describe, expect, it } from 'vitest';
import { ANONYMOUS_SESSION } from '../../src/context/build.js';
import type { CoreContextVariables } from '../../src/context/types.js';
import { authGuardMiddleware } from '../../src/middleware/authGuard.js';
import { RouteTag } from '../../src/routing/tags.js';

describe('Auth Guard Middleware', () => {
  it('should allow authenticated user on admin route', async () => {
    const app = new Hono<{ Variables: CoreContextVariables }>();

    app.use('*', async (c, next) => {
      c.set('session', { authenticated: true, userId: 'user-1' } as any);
      c.set('routeMeta', { tags: new Set(), scope: 'admin', pathTemplate: '' });
      await next();
    });

    app.use('*', authGuardMiddleware());

    app.get('/admin/test', c => c.json({ ok: true }));

    const res = await app.request('/admin/test');
    expect(res.status).toBe(200);
  });

  it('should reject unauthenticated user on admin route', async () => {
    const app = new Hono<{ Variables: CoreContextVariables }>();

    app.use('*', async (c, next) => {
      c.set('session', ANONYMOUS_SESSION);
      c.set('routeMeta', { tags: new Set(), scope: 'admin', pathTemplate: '' });
      await next();
    });

    app.use('*', authGuardMiddleware());

    app.get('/admin/test', c => c.json({ ok: true }));

    const res = await app.request('/admin/test');
    expect(res.status).toBe(400); // fail throws 400
  });

  it('should allow unauthenticated user with IGNORE_AUTH tag', async () => {
    const app = new Hono<{ Variables: CoreContextVariables }>();

    app.use('*', async (c, next) => {
      c.set('session', ANONYMOUS_SESSION);
      c.set('routeMeta', {
        tags: new Set([RouteTag.IGNORE_AUTH]),
        scope: 'admin',
        pathTemplate: '',
      });
      await next();
    });

    app.use('*', authGuardMiddleware());

    app.get('/admin/public', c => c.json({ ok: true }));

    const res = await app.request('/admin/public');
    expect(res.status).toBe(200);
  });

  it('should allow unauthenticated user on open route', async () => {
    const app = new Hono<{ Variables: CoreContextVariables }>();

    app.use('*', async (c, next) => {
      c.set('session', ANONYMOUS_SESSION);
      c.set('routeMeta', { tags: new Set(), scope: 'open', pathTemplate: '' });
      await next();
    });

    app.use('*', authGuardMiddleware());

    app.get('/open/test', c => c.json({ ok: true }));

    const res = await app.request('/open/test');
    expect(res.status).toBe(200);
  });
});
