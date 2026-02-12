import { describe, expect, it } from 'vitest';
import type { ResolvedCoreOptions } from '../../src/config/types.js';
import type { RouteMeta } from '../../src/context/types.js';
import { RouteTag } from '../../src/routing/tags.js';
import { checkServiceRoleAllowed, ServiceRoleUsage } from '../../src/security/serviceRoleGuard.js';

describe('Service Role Guard', () => {
  const baseOptions: ResolvedCoreOptions = {
    supabaseUrl: 'https://test.supabase.co',
    supabaseAnonKey: 'anon-key',
    supabaseServiceRoleKey: 'service-role-key',
    scopePrefixes: { admin: '/admin', app: '/app', open: '/open', webhooks: '/webhooks' },
    hmac: { secret: 'test', timeTolerance: 60, nonceExpiry: 300 },
    serviceRole: { allowedPathPrefixes: ['/internal'], allowedPaths: ['/admin/system/migrate'] },
    audit: { enabled
      admin: '/admin',
      app: '/app',
      open: '/open',
      webhooks: '/webhooks',
    },
    hmac: { secret: 'test', timeTolerance: 60, nonceExpiry: 300 },
    serviceRole: {
      allowedPathPrefixes: ['/internal'],
      allowedPaths: ['/admin/system/migrate'],
    },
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
  };

  const createRouteMeta = (
    pathTemplate: string,
    tags: RouteTag[] = [],
  ): RouteMeta => ({
    tags: new Set(tags),
    pathTemplate,
    scope: 'admin',
  });

  describe('checkServiceRoleAllowed', () => {
    it('should allow during startup context', () => {
      const result = checkServiceRoleAllowed(
        baseOptions,
        null,
        false,
        'startup',
      );

      expect(result.allowed).toBe(true);
      expect(result.usage).toBe(ServiceRoleUsage.SCHEMA_VERIFY);
    });

    it('should allow INTERNAL_ONLY route with valid HMAC', () => {
      const routeMeta = createRouteMeta('/admin/internal/sync', [
        RouteTag.INTERNAL_ONLY,
      ]);

      const result = checkServiceRoleAllowed(
        baseOptions,
        routeMeta,
        true, // isInternalCall = true (HMAC verified)
        'request',
      );

      expect(result.allowed).toBe(true);
      expect(result.usage).toBe(ServiceRoleUsage.INTERNAL_CALL);
    });

    it('should deny INTERNAL_ONLY route without valid HMAC', () => {
      const routeMeta = createRouteMeta('/admin/internal/sync', [
        RouteTag.INTERNAL_ONLY,
      ]);

      const result = checkServiceRoleAllowed(
        baseOptions,
        routeMeta,
        false, // isInternalCall = false
        'request',
      );

      expect(result.allowed).toBe(false);
      expect(result.usage).toBe(ServiceRoleUsage.UNAUTHORIZED);
    });

    it('should allow whitelisted path prefix', () => {
      const routeMeta = createRouteMeta('/internal/admin/task');

      const result = checkServiceRoleAllowed(
        baseOptions,
        routeMeta,
        false,
        'request',
      );

      expect(result.allowed).toBe(true);
      expect(result.usage).toBe(ServiceRoleUsage.WHITELISTED_PATH);
    });

    it('should allow exact whitelisted path', () => {
      const routeMeta = createRouteMeta('/admin/system/migrate');

      const result = checkServiceRoleAllowed(
        baseOptions,
        routeMeta,
        false,
        'request',
      );

      expect(result.allowed).toBe(true);
      expect(result.usage).toBe(ServiceRoleUsage.WHITELISTED_PATH);
    });

    it('should deny non-whitelisted regular path', () => {
      const routeMeta = createRouteMeta('/admin/user/list');

      const result = checkServiceRoleAllowed(
        baseOptions,
        routeMeta,
        false,
        'request',
      );

      expect(result.allowed).toBe(false);
      expect(result.usage).toBe(ServiceRoleUsage.UNAUTHORIZED);
    });

    it('should deny when routeMeta is null in request context', () => {
      const result = checkServiceRoleAllowed(
        baseOptions,
        null,
        false,
        'request',
      );

      expect(result.allowed).toBe(false);
    });
  });
});
