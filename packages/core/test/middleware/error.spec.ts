import { Hono } from 'hono';
import { describe, expect, it } from 'vitest';
import t
  errorMiddleware,
  createErrorHandler,
} from '../../src/middleware/error.js';
import { CoreError } from '../../src/errors/CoreError.js';
import { ErrorCode } from '../../src/errors/codes.js';
import type { CoreContextVariables } from '../../src/context/types.js';

describe('Error Middleware', () => {
  it('should convert CoreError to unified response', async () => {
    const app = new Hono<{
      Variables: Pick<CoreContextVariables, 'traceId'>;
    }>();

    app.use('*', async (c, next) => {
      c.set('traceId', 'test-trace');
      await next();
    });

    app.use('*', errorMiddleware());

    app.get('/test', () => {
      throw new CoreError(ErrorCode.FAIL, 'Test failure');
    });

    const res = await app.request('/test');
    const body = await res.json();

    expect(res.status).toBe(400);
    expect(body.code).toBe(ErrorCode.FAIL);
    expect(body.message).toBe('Test failure');
    expect(body.traceId).toBe('test-trace');
    expect(body.data).toBeNull();
  });

  it('should handle validation errors (1002)', async () => {
    const app = new Hono<{
      Variables: Pick<CoreContextVariables, 'traceId'>;
    }>();

    app.use('*', async (c, next) => {
      c.set('traceId', 'trace-123');
      await next();
    });

    app.use('*', errorMiddleware());

    app.get('/test', () => {
      throw new CoreError(ErrorCode.VALIDATE_FAIL, 'Invalid input', {
        data: { field: 'email' },
      });
    });

    const res = await app.request('/test');
    const body = await res.json();

    expect(res.status).toBe(400);
    expect(body.code).toBe(ErrorCode.VALIDATE_FAIL);
  });

  it('should handle core errors (1003)', async () => {
    const app = new Hono<{
      Variables: Pick<CoreContextVariables, 'traceId'>;
    }>();

    app.use('*', async (c, next) => {
      c.set('traceId', 'trace-123');
      await next();
    });

    app.use('*', errorMiddleware());

    app.get('/test', () => {
      throw new CoreError(ErrorCode.CORE_ERROR, 'Schema not installed');
    });

    const res = await app.request('/test');
    const body = await res.json();

    expect(res.status).toBe(500);
    expect(body.code).toBe(ErrorCode.CORE_ERROR);
  });

  it('should handle unknown errors', async () => {
    const app = new Hono<{
      Variables: Pick<CoreContextVariables, 'traceId'>;
    }>();

    app.use('*', async (c, next) => {
      c.set('traceId', 'trace-123');
      await next();
    });

    app.use('*', errorMiddleware());

    app.get('/test', () => {
      throw new Error('Unknown error');
    });

    const res = await app.request('/test');
    const body = await res.json();

    expect(res.status).toBe(500);
    expect(body.code).toBe(ErrorCode.FAIL);
    expect(body.message).toBe('Unknown error');
  });
});

