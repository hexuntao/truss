/**
 * @truss/core Test: QueryOp
 */

import { describe, expect, it } from 'vitest';
import {
  parseQueryOp as parseQueryOpFn,
  validateQueryOp as validateQueryOpFn,
} from '../src/crud/queryop/parse';
import {
  isSensitiveField,
  parseQueryOp,
  QueryOpBuilder,
  SENSITIVE_FIELDS,
  validateQueryOp,
} from '../src/crud/queryop/types';

// ============================================================================
// isSensitiveField
// ============================================================================

describe('isSensitiveField', () => {
  it('should identify sensitive fields', () => {
    expect(isSensitiveField('password')).toBe(true);
    expect(isSensitiveField('token')).toBe(true);
    expect(isSensitiveField('secret')).toBe(true);
    expect(isSensitiveField('api_key')).toBe(true);
    expect(isSensitiveField('access_token')).toBe(true);
    expect(isSensitiveField('refresh_token')).toBe(true);
  });

  it('should be case insensitive', () => {
    expect(isSensitiveField('PASSWORD')).toBe(true);
    expect(isSensitiveField('Password')).toBe(true);
  });

  it('should not identify non-sensitive fields', () => {
    expect(isSensitiveField('name')).toBe(false);
    expect(isSensitiveField('email')).toBe(false);
    expect(isSensitiveField('created_at')).toBe(false);
  });
});

// ============================================================================
// QueryOpBuilder
// ============================================================================

describe('QueryOpBuilder', () => {
  it('should create with default options', () => {
    const builder = new QueryOpBuilder();

    expect(builder.build()).toEqual({
      keywordLikeFields: null,
      fieldEqs: undefined,
      fieldLikes: undefined,
      fieldRanges: undefined,
      fieldIns: undefined,
      fieldJsons: undefined,
      orderBy: undefined,
      select: undefined,
      page: 1,
      size: 20,
    });
  });

  describe('allowFilterFields', () => {
    it('should allow configured fields', () => {
      const builder = new QueryOpBuilder().allowFilterFields('name', 'email', 'status');

      const query = builder.build();

      // Filter fields should be available
      expect((query as any).allowedFilterFields).toBeDefined();
    });

    it('should throw for non-allowed fields', () => {
      const builder = new QueryOpBuilder().allowFilterFields('name');

      expect(() => {
        builder.fieldEq('email', 'test@example.com');
      }).toThrow('Field not allowed for filter: email');
    });

    it('should allow configured fields', () => {
      const builder = new QueryOpBuilder().allowFilterFields('name', 'email');

      expect(() => {
        builder.fieldEq('name', 'John');
      }).not.toThrow();
    });
  });

  describe('allowSelectFields', () => {
    it('should filter out non-allowed fields', () => {
      const builder = new QueryOpBuilder()
        .allowSelectFields('id', 'name', 'email')
        .select('id', 'password', 'secret'); // password and secret are sensitive

      const query = builder.build();

      expect(query.select).toEqual(['id']);
    });

    it('should allow configured fields', () => {
      const builder = new QueryOpBuilder()
        .allowSelectFields('id', 'name', 'email')
        .select('id', 'name');

      const query = builder.build();

      expect(query.select).toEqual(['id', 'name']);
    });
  });

  describe('allowSortFields', () => {
    it('should filter out non-allowed fields', () => {
      const builder = new QueryOpBuilder()
        .allowSortFields('created_at', 'updated_at')
        .addOrderBy('name') // Not allowed
        .addOrderBy('created_at'); // Allowed

      const query = builder.build();

      expect(query.orderBy).toEqual([{ field: 'created_at', direction: 'desc' }]);
    });
  });

  describe('fieldEq', () => {
    it('should add exact match filter', () => {
      const builder = new QueryOpBuilder().allowFilterFields('status', 'type');

      builder.fieldEq('status', 'active');

      const query = builder.build();

      expect(query.fieldEqs).toEqual([{ field: 'status', value: 'active' }]);
    });

    it('should accumulate filters', () => {
      const builder = new QueryOpBuilder().allowFilterFields('status', 'type');

      builder.fieldEq('status', 'active');
      builder.fieldEq('type', 'premium');

      const query = builder.build();

      expect(query.fieldEqs).toHaveLength(2);
    });
  });

  describe('fieldRange', () => {
    it('should add gte filter', () => {
      const builder = new QueryOpBuilder().allowFilterFields('price', 'quantity');

      builder.fieldRange('price', { gte: 100 });

      const query = builder.build();

      expect(query.fieldRanges).toEqual([{ field: 'price', gte: 100 }]);
    });

    it('should add lte filter', () => {
      const builder = new QueryOpBuilder().allowFilterFields('price');

      builder.fieldRange('price', { lte: 500 });

      const query = builder.build();

      expect(query.fieldRanges).toEqual([{ field: 'price', lte: 500 }]);
    });

    it('should combine gte and lte', () => {
      const builder = new QueryOpBuilder().allowFilterFields('price');

      builder.fieldRange('price', { gte: 100, lte: 500 });

      const query = builder.build();

      expect(query.fieldRanges).toEqual([{ field: 'price', gte: 100, lte: 500 }]);
    });
  });

  describe('paginate', () => {
    it('should set pagination', () => {
      const builder = new QueryOpBuilder();

      builder.paginate(2, 25);

      const query = builder.build();

      expect(query.page).toBe(2);
      expect(query.size).toBe(25);
    });

    it('should respect max page size', () => {
      const builder = new QueryOpBuilder({
        maxPageSize: 50,
      });

      builder.paginate(1, 100); // Exceeds max

      const query = builder.build();

      expect(query.size).toBe(50);
    });

    it('should use default size', () => {
      const builder = new QueryOpBuilder({
        defaultPageSize: 30,
      });

      builder.paginate(1);

      const query = builder.build();

      expect(query.size).toBe(30);
    });

    it('should normalize page to minimum 1', () => {
      const builder = new QueryOpBuilder();

      builder.paginate(0);

      const query = builder.build();

      expect(query.page).toBe(1);
    });
  });

  describe('keywordLike', () => {
    it('should set keyword search', () => {
      const builder = new QueryOpBuilder().allowFilterFields('name', 'email', 'title');

      builder.keywordLike(['name', 'email'], 'john');

      const query = builder.build();

      expect(query.keywordLikeFields).toEqual({
        fields: ['name', 'email'],
        keyword: 'john',
      });
    });

    it('should validate all fields are allowed', () => {
      const builder = new QueryOpBuilder().allowFilterFields('name');

      expect(() => {
        builder.keywordLike(['name', 'email'], 'john'); // email not allowed
      }).toThrow('Field not allowed for keyword search: email');
    });
  });

  describe('build', () => {
    it('should remove undefined fields', () => {
      const builder = new QueryOpBuilder();

      const query = builder.build();

      expect(query.fieldEqs).toBeUndefined();
      expect(query.fieldLikes).toBeUndefined();
      expect(query.select).toBeUndefined();
    });

    it('should include non-empty arrays', () => {
      const builder = new QueryOpBuilder().allowFilterFields('status');

      builder.fieldEq('status', 'active');

      const query = builder.build();

      expect(query.fieldEqs).toBeDefined();
      expect(Array.isArray(query.fieldEqs)).toBe(true);
    });
  });
});

// ============================================================================
// parseQueryOp
// ============================================================================

describe('parseQueryOp', () => {
  it('should parse basic pagination', () => {
    const params = { page: '2', size: '20' };

    const query = parseQueryOpFn(params);

    expect(query.page).toBe(2);
    expect(query.size).toBe(20);
  });

  it('should parse keyword search', () => {
    const params = { keyword: 'test', keywordFields: 'name,email' };

    const query = parseQueryOpFn(params, {
      allowedFilterFields: ['name', 'email'],
      keywordSearchFields: ['name', 'email'],
    });

    expect(query.keywordLikeFields).toEqual({
      fields: ['name', 'email'],
      keyword: 'test',
    });
  });

  it('should parse filters', () => {
    const params = {
      filters: { status: 'active', type: 'premium' },
    };

    const query = parseQueryOpFn(params, {
      allowedFilterFields: ['status', 'type'],
    });

    expect(query.fieldEqs).toHaveLength(2);
  });

  it('should parse range filters', () => {
    const params = {
      gte: { price: 100 },
      lte: { price: 500 },
    };

    const query = parseQueryOpFn(params, {
      allowedFilterFields: ['price'],
    });

    expect(query.fieldRanges).toEqual([
      { field: 'price', gte: 100 },
      { field: 'price', lte: 500 },
    ]);
  });

  it('should parse select fields', () => {
    const params = { select: 'id,name,email' };

    const query = parseQueryOpFn(params, {
      allowedSelectFields: ['id', 'name', 'email', 'password'],
    });

    expect(query.select).toEqual(['id', 'name', 'email']);
  });

  it('should parse orderBy', () => {
    const params = { orderBy: 'created_at:desc' };

    const query = parseQueryOpFn(params, {
      allowedSortFields: ['created_at', 'updated_at'],
    });

    expect(query.orderBy).toEqual([{ field: 'created_at', direction: 'desc' }]);
  });

  it('should filter out non-allowed fields', () => {
    const params = {
      filters: { secret: 'value', status: 'active' },
    };

    const query = parseQueryOpFn(params, {
      allowedFilterFields: ['status'],
    });

    // 只有 status 在白名单中，所以 fieldEqs 应该包含 status
    expect(query.fieldEqs).toEqual([{ field: 'status', value: 'active' }]);
  });

  it('should use default pagination', () => {
    const params = {};

    const query = parseQueryOpFn(params, {
      defaultPageSize: 25,
      maxPageSize: 100,
    });

    expect(query.page).toBe(1);
    expect(query.size).toBe(25);
  });
});

// ============================================================================
// validateQueryOp
// ============================================================================

describe('validateQueryOp', () => {
  it('should validate select fields', () => {
    const query = { select: ['id', 'secret', 'name'] };

    const result = validateQueryOpFn(query, {
      allowedSelectFields: ['id', 'name'],
    });

    expect(result.valid).toBe(false);
    expect(result.errors).toContain('Select field not allowed: secret');
  });

  it('should validate filter fields', () => {
    const query = {
      fieldEqs: [{ field: 'name', value: 'test' }],
    };

    const result = validateQueryOpFn(query, {
      allowedFilterFields: ['status'],
    });

    expect(result.valid).toBe(false);
    expect(result.errors).toContain('Filter field not allowed: name');
  });

  it('should validate sort fields', () => {
    const query = {
      orderBy: [{ field: 'secret_field', direction: 'asc' }],
    };

    const result = validateQueryOpFn(query, {
      allowedSortFields: ['created_at'],
    });

    expect(result.valid).toBe(false);
    expect(result.errors).toContain('Sort field not allowed: secret_field');
  });

  it('should pass validation for valid query', () => {
    const query = {
      select: ['id', 'name'],
      fieldEqs: [{ field: 'status', value: 'active' }],
      orderBy: [{ field: 'created_at', direction: 'desc' }],
    };

    const result = validateQueryOpFn(query, {
      allowedSelectFields: ['id', 'name'],
      allowedFilterFields: ['status'],
      allowedSortFields: ['created_at'],
    });

    expect(result.valid).toBe(true);
    expect(result.errors).toHaveLength(0);
  });
});
