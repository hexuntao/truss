/**
 * @truss/core Test: Permission Key
 */

import { describe, expect, it } from 'vitest';
import {
  derivePermissionKeyFromCrud,
  derivePermissionKeyFromPath,
  isValidPermissionKey,
  mapHttpMethodToAction,
  parsePermissionKey,
  permissionMatch,
} from '../src/routing/permissionKey';

// ============================================================================
// parsePermissionKey
// ============================================================================

describe('parsePermissionKey', () => {
  it('should parse valid permission key', () => {
    const result = parsePermissionKey('users:read');
    expect(result).toEqual({
      module: 'users',
      resource: '',
      action: 'read',
    });
  });

  it('should parse permission key with multiple resources', () => {
    const result = parsePermissionKey('orders:items:update');
    expect(result).toEqual({
      module: 'orders',
      resource: 'items',
      action: 'update',
    });
  });

  it('should throw for invalid permission key', () => {
    expect(() => parsePermissionKey('invalid')).toThrow();
    expect(() => parsePermissionKey('')).toThrow();
  });
});

// ============================================================================
// isValidPermissionKey
// ============================================================================

describe('isValidPermissionKey', () => {
  it('should return true for valid permission keys', () => {
    expect(isValidPermissionKey('users:read')).toBe(true);
    expect(isValidPermissionKey('orders:items:update')).toBe(true);
    expect(isValidPermissionKey('system:settings:*')).toBe(true);
  });

  it('should return false for invalid permission keys', () => {
    expect(isValidPermissionKey('')).toBe(false);
    expect(isValidPermissionKey('no-colon')).toBe(false);
    expect(isValidPermissionKey(':starts')).toBe(false);
  });
});

// ============================================================================
// permissionMatch
// ============================================================================

describe('permissionMatch', () => {
  it('should match exact permissions', () => {
    expect(permissionMatch('users:read', 'users:read')).toBe(true);
    expect(permissionMatch('users:read', 'orders:read')).toBe(false);
  });

  it('should match with wildcard action', () => {
    expect(permissionMatch('users:*', 'users:read')).toBe(true);
    expect(permissionMatch('users:*', 'users:write')).toBe(true);
    expect(permissionMatch('users:read', 'users:*')).toBe(true);
  });

  it('should match with wildcard resource', () => {
    expect(permissionMatch('*:read', 'users:read')).toBe(true);
    expect(permissionMatch('*:read', 'orders:read')).toBe(true);
  });

  it('should not match different modules', () => {
    expect(permissionMatch('users:read', 'admins:read')).toBe(false);
  });
});

// ============================================================================
// derivePermissionKeyFromPath
// ============================================================================

describe('derivePermissionKeyFromPath', () => {
  it('should derive from path', () => {
    expect(derivePermissionKeyFromPath('/admin/users/read', 'GET')).toBe('admin:users:read');
    expect(derivePermissionKeyFromPath('/app/orders/update', 'POST')).toBe('app:orders:update');
  });

  it('should return null for invalid paths', () => {
    expect(derivePermissionKeyFromPath('/invalid', 'GET')).toBe(null);
  });

  it('should map HTTP methods to actions', () => {
    expect(derivePermissionKeyFromPath('/admin/users', 'GET')).toBe('admin:users:read');
    expect(derivePermissionKeyFromPath('/admin/users', 'POST')).toBe('admin:users:create');
    expect(derivePermissionKeyFromPath('/admin/users', 'PUT')).toBe('admin:users:update');
    expect(derivePermissionKeyFromPath('/admin/users', 'DELETE')).toBe('admin:users:delete');
  });
});

// ============================================================================
// mapHttpMethodToAction
// ============================================================================

describe('mapHttpMethodToAction', () => {
  it('should map HTTP methods correctly', () => {
    expect(mapHttpMethodToAction('GET')).toBe('read');
    expect(mapHttpMethodToAction('POST')).toBe('create');
    expect(mapHttpMethodToAction('PUT')).toBe('update');
    expect(mapHttpMethodToAction('PATCH')).toBe('update');
    expect(mapHttpMethodToAction('DELETE')).toBe('delete');
  });

  it('should handle lowercase methods', () => {
    expect(mapHttpMethodToAction('get')).toBe('read');
    expect(mapHttpMethodToAction('post')).toBe('create');
  });

  it('should return original for unknown methods', () => {
    expect(mapHttpMethodToAction('OPTIONS')).toBe('options');
  });
});

// ============================================================================
// derivePermissionKeyFromCrud
// ============================================================================

describe('derivePermissionKeyFromCrud', () => {
  it('should derive from CRUD actions', () => {
    expect(derivePermissionKeyFromCrud('users', 'users', 'add')).toBe('users:users:create');
    expect(derivePermissionKeyFromCrud('users', 'users', 'delete')).toBe('users:users:delete');
    expect(derivePermissionKeyFromCrud('users', 'users', 'update')).toBe('users:users:update');
    expect(derivePermissionKeyFromCrud('users', 'users', 'info')).toBe('users:users:read');
    expect(derivePermissionKeyFromCrud('users', 'users', 'list')).toBe('users:users:read');
    expect(derivePermissionKeyFromCrud('users', 'users', 'page')).toBe('users:users:read');
  });
});
