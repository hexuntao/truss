/**
 * @truss/core QueryOp 解析器
 *
 * 从 HTTP 请求参数解析 QueryOp
 */

import type { FieldWhitelist, QueryOp, SortDirection } from './types';

// ============================================================================
// 解析选项
// ============================================================================

/**
 * 解析选项
 */
export interface ParseOptions {
  /** 允许的查询字段白名单 */
  allowedFilterFields?: FieldWhitelist | string[];
  /** 允许的排序字段白名单 */
  allowedSortFields?: FieldWhitelist | string[];
  /** 允许的输出字段白名单 */
  allowedSelectFields?: FieldWhitelist | string[];
  /** 最大分页大小，默认 100 */
  maxPageSize?: number;
  /** 默认分页大小，默认 20 */
  defaultPageSize?: number;
  /** 默认排序字段 */
  defaultSortField?: string;
  /** 默认排序方向，默认 'desc' */
  defaultSortDirection?: SortDirection;
  /** 关键字搜索字段列表 */
  keywordSearchFields?: string[];
}

// ============================================================================
// 工具函数
// ============================================================================

/**
 * 转换为 Set
 */
function toSet<T>(input: FieldWhitelist | string[] | undefined): Set<T> {
  if (!input) return new Set<T>();
  if (input instanceof Set) return input as Set<T>;
  return new Set(input as T[]);
}

// ============================================================================
// 解析函数
// ============================================================================

/**
 * 从查询参数解析 QueryOp
 */
export function parseQueryOp(params: Record<string, unknown>, options: ParseOptions = {}): QueryOp {
  const {
    allowedFilterFields = [],
    allowedSortFields = [],
    allowedSelectFields = [],
    maxPageSize = 100,
    defaultPageSize = 20,
    defaultSortField = 'created_at',
    defaultSortDirection = 'desc',
    keywordSearchFields = [],
  } = options;

  const filterSet = toSet<string>(allowedFilterFields);
  const sortSet = toSet<string>(allowedSortFields);
  const selectSet = toSet<string>(allowedSelectFields);

  const result: QueryOp = {};

  // ============================================================================
  // 关键字搜索
  // ============================================================================
  if (typeof params.keyword === 'string' && params.keyword.trim()) {
    const keyword = params.keyword.trim();

    // 如果有关键字搜索字段配置，使用配置；否则使用传入的关键字搜索字段
    const fields =
      (params.keywordFields as string)?.split(',').filter(Boolean) || keywordSearchFields;

    if (fields.length > 0) {
      // 验证所有字段在白名单中
      const validFields = fields.filter(f => filterSet.has(f));
      if (validFields.length > 0) {
        result.keywordLikeFields = {
          fields: validFields,
          keyword,
        };
      }
    }
  }

  // ============================================================================
  // 精确匹配
  // ============================================================================
  if (params.filters && typeof params.filters === 'object') {
    const filters = params.filters as Record<string, unknown>;

    for (const [field, value] of Object.entries(filters)) {
      if (filterSet.has(field)) {
        if (!result.fieldEqs) result.fieldEqs = [];
        result.fieldEqs.push({ field, value });
      }
    }

    // 如果没有任何字段被添加，删除 fieldEqs
    if (!result.fieldEqs || result.fieldEqs.length === 0) {
      delete result.fieldEqs;
    }
  }

  // ============================================================================
  // 范围查询
  // ============================================================================
  if (params.gte && typeof params.gte === 'object') {
    const gteFilters = params.gte as Record<string, unknown>;
    for (const [field, value] of Object.entries(gteFilters)) {
      if (filterSet.has(field)) {
        if (!result.fieldRanges) result.fieldRanges = [];
        result.fieldRanges.push({ field, gte: value });
      }
    }
  }

  if (params.lte && typeof params.lte === 'object') {
    const lteFilters = params.lte as Record<string, unknown>;
    for (const [field, value] of Object.entries(lteFilters)) {
      if (filterSet.has(field)) {
        if (!result.fieldRanges) result.fieldRanges = [];
        // 为每个范围条件创建独立的对象
        result.fieldRanges.push({ field, lte: value });
      }
    }
  }

  // ============================================================================
  // IN 查询
  // ============================================================================
  if (params.in && typeof params.in === 'object') {
    const inFilters = params.in as Record<string, unknown[]>;
    for (const [field, values] of Object.entries(inFilters)) {
      if (filterSet.has(field) && Array.isArray(values)) {
        if (!result.fieldIns) result.fieldIns = [];
        result.fieldIns.push({ field, values });
      }
    }
  }

  // ============================================================================
  // 排序
  // ============================================================================
  if (params.orderBy) {
    const orderBy = String(params.orderBy);
    const parts = orderBy.split(':');
    const field = parts[0];
    const direction = (parts[1] as SortDirection) || defaultSortDirection;

    if (field && sortSet.has(field)) {
      result.orderBy = [{ field, direction }];
    }
  }

  if (!result.orderBy && sortSet.has(defaultSortField)) {
    result.orderBy = [{ field: defaultSortField, direction: defaultSortDirection }];
  }

  // ============================================================================
  // 输出字段
  // ============================================================================
  if (params.select) {
    const selectFields = (params.select as string).split(',').filter(Boolean);

    result.select = selectFields.filter(field => {
      // 必须白名单
      if (!selectSet.has(field)) return false;
      // 敏感字段自动过滤
      if (isSensitiveField(field)) return false;
      return true;
    });
  }

  // ============================================================================
  // 分页
  // ============================================================================
  const page = parseInt(params.page as string, 10);
  const size = parseInt(params.size as string, 10);

  if (!Number.isNaN(page) && page > 0) {
    result.page = page;
  } else {
    result.page = 1;
  }

  const effectiveSize =
    !Number.isNaN(size) && size > 0 ? Math.min(size, maxPageSize) : defaultPageSize;

  result.size = effectiveSize;

  return result;
}

/**
 * 解析单表关联参数
 */
export function parseRelationParams(
  params: Record<string, unknown>,
  prefix: string,
  options: ParseOptions
): Record<string, QueryOp> {
  const result: Record<string, QueryOp> = {};

  for (const [key, value] of Object.entries(params)) {
    if (key.startsWith(`${prefix}_`)) {
      const sliced = key.slice(prefix.length + 1);
      if (!sliced) continue;
      const parts = sliced.split('_');
      const relationName = parts[0];
      if (!relationName) continue;
      const relationParams: Record<string, unknown> = {
        ...params,
        [key.replace(`${prefix}_${relationName}_`, '')]: value,
      };
      delete relationParams[key];

      result[relationName] = parseQueryOp(relationParams, options);
    }
  }

  return result;
}

// ============================================================================
// 敏感字段检测
// ============================================================================

/**
 * 敏感字段列表
 */
const SENSITIVE_FIELDS = new Set([
  'password',
  'token',
  'secret',
  'api_key',
  'access_token',
  'refresh_token',
]);

/**
 * 检查是否为敏感字段
 */
function isSensitiveField(field: string): boolean {
  return SENSITIVE_FIELDS.has(field.toLowerCase());
}

/**
 * 安全解析（自动过滤敏感字段）
 */
export function safeParseQueryOp(
  params: Record<string, unknown>,
  options: ParseOptions = {}
): QueryOp {
  // 添加敏感字段过滤到 select 白名单
  const selectFieldsRaw = options.allowedSelectFields;
  const selectFields: string[] = [];

  if (selectFieldsRaw !== undefined) {
    if (typeof selectFieldsRaw === 'string' && selectFieldsRaw) {
      const parts = String(selectFieldsRaw).split(',');
      for (const part of parts) {
        const trimmed = part.trim();
        if (trimmed) {
          selectFields.push(trimmed);
        }
      }
    } else if (selectFieldsRaw instanceof Set) {
      for (const item of selectFieldsRaw) {
        selectFields.push(String(item));
      }
    } else {
      for (const item of selectFieldsRaw) {
        selectFields.push(String(item));
      }
    }
  }

  const safeSelectFields = selectFields.filter(f => !isSensitiveField(f));

  return parseQueryOp(params, {
    ...options,
    allowedSelectFields: safeSelectFields,
  });
}

// ============================================================================
// 验证函数
// ============================================================================

/**
 * 验证 QueryOp 是否安全
 */
export function validateQueryOp(
  query: QueryOp,
  options: ParseOptions = {}
): {
  valid: boolean;
  errors: string[];
} {
  const errors: string[] = [];

  // 验证 select 字段
  if (query.select) {
    const selectSet = toSet<string>(options.allowedSelectFields || []);
    for (const field of query.select) {
      if (!selectSet.has(field)) {
        errors.push(`Select field not allowed: ${field}`);
      }
    }
  }

  // 验证 filter 字段
  const filterSet = toSet<string>(options.allowedFilterFields || []);

  query.fieldEqs?.forEach(({ field }) => {
    if (!filterSet.has(field)) {
      errors.push(`Filter field not allowed: ${field}`);
    }
  });

  query.fieldLikes?.forEach(({ field }) => {
    if (!filterSet.has(field)) {
      errors.push(`Like field not allowed: ${field}`);
    }
  });

  query.fieldRanges?.forEach(({ field }) => {
    if (!filterSet.has(field)) {
      errors.push(`Range field not allowed: ${field}`);
    }
  });

  query.fieldIns?.forEach(({ field }) => {
    if (!filterSet.has(field)) {
      errors.push(`In field not allowed: ${field}`);
    }
  });

  // 验证 sort 字段
  const sortSet = toSet<string>(options.allowedSortFields || []);
  query.orderBy?.forEach(({ field }) => {
    if (!sortSet.has(field)) {
      errors.push(`Sort field not allowed: ${field}`);
    }
  });

  return {
    valid: errors.length === 0,
    errors,
  };
}
