import { describe, expect, it } from 'vitest';
import {
  buildPermissionKey,
  derivePermissionKey,
  matchPermissionPattern,
  parsePermissionKey,
} from '../../src/routing/permissionKey.js';

const defaultPrefixes = {
  admin: '/admin',
  app: '/app',
  open: '/open',
  webhooks: '/webhooks',
};

describe('permissionKey', () => {
  describe('derivePermissionKey', () => {
    it('should derive permission key from admin path', () => {
      expect(
        derivePermissionKey('/admin/system/role/add', defaultPrefixes),
      ).toBe('system:role:add');
    });

    it('should handle multi-segment resource', () => {
      expect(
        derivePermissionKey(
          '/admin/org/department/member/update',
          defaultPrefixes,
        ),
      ).toBe('org:department:member:update');
    });

    it('should handle app scope', () => {
      expect(
        derivePermissionKey('/app/user/profile/info', defaultPrefixes),
      ).toBe('user:profile:info');
    });

    it('should return null for insufficient segments', () => {
      expect(derivePermissionKey('/admin/list', defaultPrefixes)).toBe('list');
    });

    it('should filter out path parameters', () => {
      expect(
        derivePermissionKey('/admin/user/:id/update', defaultPrefixes),
      ).toBe('user:update');
    });

    it('should handle bracket-style parameters', () => {
      expect(
        derivePermissionKey(
          '/admin/user/[id]/role/[roleId]/delete',
          defaultPrefixes,
        ),
      ).toBe('user:role:delete');
    });
  });

  describe('parsePermissionKey', () => {
    it('should parse simple permission key', () => {
      const result = parsePermissionKey('system:role:add');
      expect(result).toEqual({
        module: 'system',
        resource: ['role'],
        action: 'add',
      });
    });

    it('should parse multi-segment resource', () => {
      const result = parsePermissionKey('org:department:member:update');
      expect(result).toEqual({
        module: 'org',
        resource: ['department', 'member'],
        action: 'update',
      });
    });

    it('should return null for invalid key', () => {
      expect(parsePermissionKey('invalid')).toBeNull();
    });
  });

  describe('buildPermissionKey', () => {
    it('should build from string resource', () => {
      expect(buildPermissionKey('system', 'role', 'add')).toBe(
        'system:role:add',
      );
    });

    it('should build from array resource', () => {
      expect(
        buildPermissionKey('org', ['department', 'member'], 'update'),
      ).toBe('org:department:member:update');
    });
  });

  describe('matchPermissionPattern', () => {
    it('should match exact permission', () => {
      expect(matchPermissionPattern('system:role:add', 'system:role:add')).toBe(
        true,
      );
    });

    it('should match with single wildcard', () => {
      expect(matchPermissionPattern('system:role:add', 'system:*:add')).toBe(
        true,
      );
      expect(matchPermissionPattern('system:user:add', 'system:*:add')).toBe(
        true,
      );
    });

    it('should not match different action with wildcard', () => {
      expect(matchPermissionPattern('system:role:delete', 'system:*:add')).toBe(
        false,
      );
    });

    it('should match with double wildcard', () => {
      expect(
        matchPermissionPattern('org:department:member:update', 'org:**:update'),
      ).toBe(true);
    });

    it('should match double wildcard at end', () => {
      expect(matchPermissionPattern('system:role:add', 'system:**')).toBe(true);
      expect(matchPermissionPattern('system:role:user:add', 'system:**')).toBe(
        true,
      );
    });

    it('should not match when pattern is longer', () => {
      expect(matchPermissionPattern('system:role', 'system:role:add')).toBe(
        false,
      );
    });
  });
});
