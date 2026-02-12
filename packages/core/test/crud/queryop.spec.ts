import { describe, expect, it } from 'vitest';
import {
  parseQueryOp,
  validateUpdateFields,
} from '../../src/crud/queryop/parse.js';
import type { QueryOpConfig } from '../../src/crud/queryop/types.js';

describe('QueryOp', () => {
  describe('parseQueryOp', () => {
    const config: QueryOpConfig = {
      keyWordLikeFields: ['name', 'title'],
      fieldEq: ['status', 'type'],
      fieldLike: ['description'],
      select: ['id', 'name', 'status', 'created_at'],
      orderBy: ['created_at', 'name'],
      addOrderBy: [{ field: 'created_at', direction: 'desc' }],
    };

    it('should parse pagination with defaults', () => {
      const result = parseQueryOp({}, config);
      expect(result.page).toBe(1);
      expect(result.size).toBe(20);
    });

    it('should parse custom pagination', () => {
      const result = parseQueryOp({ page: '2', size: '50' }, config);
      expect(result.page).toBe(2);
      expect(result.size).toBe(50);
    });

    it('should limit page size to max', () => {
      const result = parseQueryOp({ size: '500' }, config, {
        maxPageSize: 100,
      });
      expect(result.size).toBe(100);
    });

    it('should parse keyword', () => {
      const result = parseQueryOp({ keyword: 'test' }, config);
      expect(result.keyword).toBe('test');
    });

    it('should parse eq filters (whitelisted only)', () => {
      const result = parseQueryOp(
        { status: 'active', type: 'admin', unknown: 'value' },
        config,
      );
      expect(result.eqFilters).toEqual({ status: 'active', type: 'admin' });
      expect(result.eqFilters).not.toHaveProperty('unknown');
    });

    it('should parse like filters (whitelisted only)', () => {
      const result = parseQueryOp(
        { description: 'test desc', title: 'ignore' },
        config,
      );
      expect(result.likeFilters).toEqual({ description: 'test desc' });
      expect(result.likeFilters).not.toHaveProperty('title');
    });

    it('should parse select fields (whitelisted only)', () => {
      const result = parseQueryOp({ select: 'id,name,password' }, config);
      expect(result.selectFields).toEqual(['id', 'name']);
      expect(result.selectFields).not.toContain('password');
    });

    it('should use default select when not specified', () => {
      const result = parseQueryOp({}, config);
      expect(result.selectFields).toEqual([
        'id',
        'name',
        'status',
        'created_at',
      ]);
    });

    it('should parse orderBy (whitelisted only)', () => {
      const result = parseQueryOp({ orderBy: 'name:asc,invalid:desc' }, config);
      expect(result.orderBy).toEqual([{ field: 'name', direction: 'asc' }]);
    });

    it('should use default orderBy when not specified', () => {
      const result = parseQueryOp({}, config);
      expect(result.orderBy).toEqual([
        { field: 'created_at', direction: 'desc' },
      ]);
    });

    it('should handle empty config gracefully', () => {
      const result = parseQueryOp({ status: 'active' }, {});
      expect(result.eqFilters).toEqual({});
      expect(result.likeFilters).toEqual({});
    });
  });

  describe('validateUpdateFields', () => {
    it('should filter to allowed fields only', () => {
      const result = validateUpdateFields(
        { name: 'test', password: 'secret', status: 'active' },
        ['name', 'status'],
      );
      expect(result).toEqual({ name: 'test', status: 'active' });
      expect(result).not.toHaveProperty('password');
    });

    it('should throw when no allowedFields configured', () => {
      expect(() => validateUpdateFields({ name: 'test' }, undefined)).toThrow();
      expect(() => validateUpdateFields({ name: 'test' }, [])).toThrow();
    });

    it('should throw when no valid fields provided', () => {
      expect(() =>
        validateUpdateFields({ password: 'secret' }, ['name', 'status']),
      ).toThrow('No valid update fields');
    });
  });
});
