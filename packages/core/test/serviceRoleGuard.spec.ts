/**
 * @truss/core Test: Service Role Guard
 */

import { beforeEach, describe, expect, it } from 'vitest';
import {
  createServiceRoleGuardMiddleware,
  DEFAULT_SERVICE_ROLE_GUARD_CONFIG,
  isPathWhitelisted,
  ServiceRoleGuard,
} from '../src/security/serviceRoleGuard';

// ============================================================================
// Mock Context
// ============================================================================

function createMockContext(path: string, method: string = 'GET', isInternal: boolean = false): any {
  return {
    req: {
      path,
      method,
    },
    get: (key: string) => {
      if (key === 'truss_is_internal') return isInternal;
      return undefined;
    },
    set: (key: string, value: any) => {
      // Mock set
    },
  };
}

// ============================================================================
// isPathWhitelisted
// ============================================================================

describe('isPathWhitelisted', () => {
  const whitelist = ['/admin/', '/internal/', /^\/system\//, /^schema\/verify$/];

  it('should match exact path', () => {
    expect(isPathWhitelisted('/admin/', whitelist)).toBe(true);
    expect(isPathWhitelisted('/internal/', whitelist)).toBe(true);
  });

  it('should match path prefix', () => {
    expect(isPathWhitelisted('/admin/users', whitelist)).toBe(true);
    expect(isPathWhitelisted('/internal/manage', whitelist)).toBe(true);
  });

  it('should match regex pattern', () => {
    expect(isPathWhitelisted('/system/info', whitelist)).toBe(true);
    expect(isPathWhitelisted('/system/cache/clear', whitelist)).toBe(true);
  });

  it('should not match non-whitelisted paths', () => {
    expect(isPathWhitelisted('/app/users', whitelist)).toBe(false);
    expect(isPathWhitelisted('/open/api', whitelist)).toBe(false);
  });
});

// ============================================================================
// ServiceRoleGuard
// ============================================================================

describe('ServiceRoleGuard', () => {
  let guard: ServiceRoleGuard;

  beforeEach(() => {
    guard = new ServiceRoleGuard();
    guard.clearUsageRecords();
  });

  describe('check', () => {
    it('should allow whitelisted paths', () => {
      const c = createMockContext('/internal/users');
      const result = guard.check(c);

      expect(result.allowed).toBe(true);
      expect(result.reason).toBe('Whitelisted path');
    });

    it('should allow internal calls', () => {
      const c = createMockContext('/app/data', 'GET', true);
      const result = guard.check(c);

      expect(result.allowed).toBe(true);
      expect(result.reason).toBe('Internal call allowed');
    });

    it('should deny non-whitelisted paths by default', () => {
      const c = createMockContext('/admin/users');
      const result = guard.check(c);

      expect(result.allowed).toBe(false);
      expect(result.reason).toBe('Service role not allowed on this path');
    });

    it('should match regex patterns in whitelist', () => {
      const customGuard = new ServiceRoleGuard({
        whitelist: [/^\/system\//],
      });

      const c = createMockContext('/system/info');
      const result = customGuard.check(c);

      expect(result.allowed).toBe(true);
    });
  });

  describe('record', () => {
    it('should record usage', () => {
      const c = createMockContext('/internal/manage');

      guard.record(c, { allowed: true, reason: 'test' });

      const records = guard.getUsageRecords();
      expect(records).toHaveLength(1);
      expect(records[0]!.allowed).toBe(true);
    });

    it('should limit records', () => {
      const smallGuard = new ServiceRoleGuard({
        maxRecords: 5,
      });

      for (let i = 0; i < 10; i++) {
        const c = createMockContext(`/path/${i}`);
        smallGuard.record(c, { allowed: true, reason: 'test' });
      }

      const records = smallGuard.getUsageRecords();
      expect(records.length).toBeLessThanOrEqual(5);
    });

    it('should clear records', () => {
      const c = createMockContext('/internal');
      guard.record(c, { allowed: true, reason: 'test' });

      expect(guard.getUsageRecords()).toHaveLength(1);

      guard.clearUsageRecords();

      expect(guard.getUsageRecords()).toHaveLength(0);
    });
  });

  describe('getConfig', () => {
    it('should return configuration', () => {
      const config = guard.getConfig();

      expect(config).toHaveProperty('whitelist');
      expect(config).toHaveProperty('allowInternalOnly');
      expect(config).toHaveProperty('audit');
      expect(config).toHaveProperty('maxRecords');
    });

    it('should use custom config', () => {
      const customGuard = new ServiceRoleGuard({
        whitelist: ['/custom/'],
        allowInternalOnly: false,
        audit: false,
      });

      const config = customGuard.getConfig();
      expect(config.whitelist).toContain('/custom/');
      expect(config.allowInternalOnly).toBe(false);
      expect(config.audit).toBe(false);
    });
  });
});

// ============================================================================
// createServiceRoleGuardMiddleware
// ============================================================================

describe('createServiceRoleGuardMiddleware', () => {
  it('should create middleware', () => {
    const middleware = createServiceRoleGuardMiddleware();

    expect(typeof middleware).toBe('function');
    expect(middleware.length).toBe(2); // c, next
  });
});

// ============================================================================
// Default Configuration
// ============================================================================

describe('DEFAULT_SERVICE_ROLE_GUARD_CONFIG', () => {
  it('should have default whitelist', () => {
    expect(DEFAULT_SERVICE_ROLE_GUARD_CONFIG.whitelist).toBeDefined();
    expect(Array.isArray(DEFAULT_SERVICE_ROLE_GUARD_CONFIG.whitelist)).toBe(true);
  });

  it('should allow internal only by default', () => {
    expect(DEFAULT_SERVICE_ROLE_GUARD_CONFIG.allowInternalOnly).toBe(true);
  });

  it('should audit by default', () => {
    expect(DEFAULT_SERVICE_ROLE_GUARD_CONFIG.audit).toBe(true);
  });

  it('should have max records', () => {
    expect(DEFAULT_SERVICE_ROLE_GUARD_CONFIG.maxRecords).toBeGreaterThan(0);
  });

  it('should not be in dev mode by default in production', () => {
    // Note: This test might pass or fail depending on NODE_ENV
    const expectedDevMode = process.env.NODE_ENV !== 'production';
    expect(DEFAULT_SERVICE_ROLE_GUARD_CONFIG.devMode).toBe(expectedDevMode);
  });
});
