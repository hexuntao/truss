/**
 * @truss/core QueryOp DSL 类型定义
 *
 * 安全优先的查询操作 DSL：
 * - 所有字段必须白名单
 * - 默认拒绝未白名单的字段
 */

import type { z } from 'zod';

// ============================================================================
// 基础类型
// ============================================================================

/**
 * 字段白名单
 */
export type FieldWhitelist<T = string> = Set<T>;

/**
 * 排序方向
 */
export type SortDirection = 'asc' | 'desc';

/**
 * 排序字段
 */
export interface SortField {
  field: string;
  direction: SortDirection;
}

// ============================================================================
// QueryOp 结构
// ============================================================================

/**
 * 关键字搜索配置
 */
export interface KeywordSearchConfig {
  /** 搜索字段列表 */
  fields: string[];
  /** 搜索关键词 */
  keyword: string;
}

/**
 * 精确匹配配置
 */
export interface FieldEqConfig {
  /** 字段名 */
  field: string;
  /** 值 */
  value: unknown;
}

/**
 * 模糊匹配配置
 */
export interface FieldLikeConfig {
  /** 字段名 */
  field: string;
  /** 模式（带 %） */
  pattern: string;
}

/**
 * 范围查询配置
 */
export interface FieldRangeConfig {
  /** 字段名 */
  field: string;
  /** 起始值（包含） */
  gte?: unknown;
  /** 结束值（包含） */
  lte?: unknown;
  /** 大于（不包含） */
  gt?: unknown;
  /** 小于（不包含） */
  lt?: unknown;
}

/**
 * IN 查询配置
 */
export interface FieldInConfig {
  /** 字段名 */
  field: string;
  /** 值列表 */
  values: unknown[];
}

/**
 * JSON 查询配置
 */
export interface FieldJsonConfig {
  /** 字段名 */
  field: string;
  /** JSON 路径 */
  path?: string;
  /** 值 */
  value: unknown;
}

// ============================================================================
// QueryOp 主结构
// ============================================================================

/**
 * QueryOp DSL
 *
 * 所有字段必须经过白名单验证
 */
export interface QueryOp {
  /** 关键字搜索（OR 条件，多字段） */
  keywordLikeFields?: KeywordSearchConfig | null;
  /** 精确匹配列表 */
  fieldEqs?: FieldEqConfig[];
  /** 模糊匹配列表 */
  fieldLikes?: FieldLikeConfig[];
  /** 范围查询列表 */
  fieldRanges?: FieldRangeConfig[];
  /** IN 查询列表 */
  fieldIns?: FieldInConfig[];
  /** JSON 查询列表 */
  fieldJsons?: FieldJsonConfig[];
  /** 排序字段白名单验证后的排序 */
  orderBy?: SortField[];
  /** 输出字段白名单 */
  select?: string[];
  /** 分页：页码（从 1 开始） */
  page?: number;
  /** 分页：每页大小 */
  size?: number;
}

// ============================================================================
// 查询构建器
// ============================================================================

/**
 * 查询构建器选项
 */
export interface QueryOpBuilderOptions {
  /** 允许的查询字段白名单 */
  allowedFilterFields: FieldWhitelist;
  /** 允许的排序字段白名单 */
  allowedSortFields: FieldWhitelist;
  /** 允许的输出字段白名单 */
  allowedSelectFields: FieldWhitelist;
  /** 最大分页大小 */
  maxPageSize: number;
  /** 默认分页大小 */
  defaultPageSize: number;
  /** 默认排序 */
  defaultOrderBy?: SortField;
}

/**
 * 查询构建器
 */
export class QueryOpBuilder {
  private options: QueryOpBuilderOptions;
  private _select: Set<string> = new Set();
  private _fieldEqs: FieldEqConfig[] = [];
  private _fieldLikes: FieldLikeConfig[] = [];
  private _fieldRanges: FieldRangeConfig[] = [];
  private _fieldIns: FieldInConfig[] = [];
  private _fieldJsons: FieldJsonConfig[] = [];
  private _keywordLike: KeywordSearchConfig | null = null;
  private _orderBy: SortField[] = [];
  private _page: number = 1;
  private _size: number = 20;

  constructor(options: Partial<QueryOpBuilderOptions> = {}) {
    this.options = {
      allowedFilterFields: new Set(),
      allowedSortFields: new Set(),
      allowedSelectFields: new Set(),
      maxPageSize: options.maxPageSize ?? 100,
      defaultPageSize: options.defaultPageSize ?? 20,
      defaultOrderBy: options.defaultOrderBy,
    };
  }

  // ============================================================================
  // 白名单配置
  // ============================================================================

  /**
   * 设置允许的查询字段
   */
  allowFilterFields(...fields: string[]): this {
    fields.forEach(f => this.options.allowedFilterFields.add(f));
    return this;
  }

  /**
   * 设置允许的排序字段
   */
  allowSortFields(...fields: string[]): this {
    fields.forEach(f => this.options.allowedSortFields.add(f));
    return this;
  }

  /**
   * 设置允许的输出字段
   */
  allowSelectFields(...fields: string[]): this {
    fields.forEach(f => this.options.allowedSelectFields.add(f));
    return this;
  }

  /**
   * 设置默认排序
   */
  defaultOrderBy(field: string, direction: SortDirection = 'desc'): this {
    this.options.defaultOrderBy = { field, direction };
    return this;
  }

  // ============================================================================
  // 查询条件构建
  // ============================================================================

  /**
   * 添加精确匹配
   */
  fieldEq(field: string, value: unknown): this {
    if (!this.options.allowedFilterFields.has(field)) {
      throw new Error(`Field not allowed for filter: ${field}`);
    }
    this._fieldEqs.push({ field, value });
    return this;
  }

  /**
   * 添加模糊匹配
   */
  fieldLike(field: string, pattern: string): this {
    if (!this.options.allowedFilterFields.has(field)) {
      throw new Error(`Field not allowed for filter: ${field}`);
    }
    this._fieldLikes.push({ field, pattern });
    return this;
  }

  /**
   * 添加范围查询
   */
  fieldRange(
    field: string,
    options: { gte?: unknown; lte?: unknown; gt?: unknown; lt?: unknown }
  ): this {
    if (!this.options.allowedFilterFields.has(field)) {
      throw new Error(`Field not allowed for filter: ${field}`);
    }
    this._fieldRanges.push({ field, ...options });
    return this;
  }

  /**
   * 添加 IN 查询
   */
  fieldIn(field: string, values: unknown[]): this {
    if (!this.options.allowedFilterFields.has(field)) {
      throw new Error(`Field not allowed for filter: ${field}`);
    }
    this._fieldIns.push({ field, values });
    return this;
  }

  /**
   * 关键字搜索（多字段 OR ilike）
   */
  keywordLike(fields: string[], keyword: string): this {
    // 验证所有字段是否在白名单中
    for (const field of fields) {
      if (!this.options.allowedFilterFields.has(field)) {
        throw new Error(`Field not allowed for keyword search: ${field}`);
      }
    }
    this._keywordLike = { fields, keyword };
    return this;
  }

  // ============================================================================
  // 输出控制
  // ============================================================================

  /**
   * 设置输出字段白名单
   */
  select(...fields: string[]): this {
    for (const field of fields) {
      if (!this.options.allowedSelectFields.has(field)) {
        // 静默忽略未授权字段
        continue;
      }
      this._select.add(field);
    }
    return this;
  }

  // ============================================================================
  // 排序
  // ============================================================================

  /**
   * 添加排序字段
   */
  addOrderBy(field: string, direction?: SortDirection): this {
    if (!this.options.allowedSortFields.has(field)) {
      // 静默忽略未授权排序字段
      return this;
    }
    this._orderBy.push({ field, direction: direction ?? 'desc' });
    return this;
  }

  // ============================================================================
  // 分页
  // ============================================================================

  /**
   * 设置分页
   */
  paginate(page: number, size?: number): this {
    this._page = Math.max(1, page);
    this._size = size ? Math.min(size, this.options.maxPageSize) : this.options.defaultPageSize;
    return this;
  }

  // ============================================================================
  // 构建
  // ============================================================================

  /**
   * 构建 QueryOp
   */
  build(): QueryOp & {
    allowedFilterFields?: Set<string>;
    allowedSortFields?: Set<string>;
    allowedSelectFields?: Set<string>;
  } {
    // 应用默认排序
    if (this._orderBy.length === 0 && this.options.defaultOrderBy) {
      this._orderBy.push(this.options.defaultOrderBy);
    }

    return {
      // 白名单配置（供调试和测试使用）
      allowedFilterFields:
        this.options.allowedFilterFields.size > 0 ? this.options.allowedFilterFields : undefined,
      allowedSortFields:
        this.options.allowedSortFields.size > 0 ? this.options.allowedSortFields : undefined,
      allowedSelectFields:
        this.options.allowedSelectFields.size > 0 ? this.options.allowedSelectFields : undefined,
      // 查询条件
      keywordLikeFields: this._keywordLike,
      fieldEqs: this._fieldEqs.length > 0 ? this._fieldEqs : undefined,
      fieldLikes: this._fieldLikes.length > 0 ? this._fieldLikes : undefined,
      fieldRanges: this._fieldRanges.length > 0 ? this._fieldRanges : undefined,
      fieldIns: this._fieldIns.length > 0 ? this._fieldIns : undefined,
      fieldJsons: this._fieldJsons.length > 0 ? this._fieldJsons : undefined,
      orderBy: this._orderBy.length > 0 ? this._orderBy : undefined,
      select: this._select.size > 0 ? Array.from(this._select) : undefined,
      page: this._page,
      size: this._size,
    };
  }

  /**
   * 从请求参数构建
   */
  static fromRequest(
    params: Record<string, unknown>,
    options: Partial<QueryOpBuilderOptions> = {}
  ): QueryOp {
    const builder = new QueryOpBuilder(options);

    // 解析关键字搜索
    if (typeof params.keyword === 'string' && params.keyword) {
      const fields = (params.keywordFields as string)?.split(',').filter(Boolean) || [];
      builder.keywordLike(fields.length > 0 ? fields : [], params.keyword);
    }

    // 解析分页
    if (typeof params.page === 'string') {
      const page = parseInt(params.page, 10);
      if (!isNaN(page)) {
        builder.paginate(page, params.size ? parseInt(params.size as string, 10) : undefined);
      }
    }

    // 解析排序
    if (typeof params.orderBy === 'string' && params.orderBy) {
      const [field, direction] = params.orderBy.split(':');
      builder.addOrderBy(field || '', direction as SortDirection);
    }

    // 解析 select
    if (typeof params.select === 'string' && params.select) {
      builder.select(...params.select.split(',').filter(Boolean));
    }

    return builder.build();
  }
}

// ============================================================================
// 敏感字段黑名单
// ============================================================================

/**
 * 默认敏感字段黑名单（禁止在 select/输出中出现）
 */
export const SENSITIVE_FIELDS = new Set([
  'password',
  'token',
  'secret',
  'api_key',
  'access_token',
  'refresh_token',
  'private_key',
  'encryption_key',
  'salt',
]);

/**
 * 检查是否为敏感字段
 */
export function isSensitiveField(field: string): boolean {
  return SENSITIVE_FIELDS.has(field.toLowerCase());
}

/**
 * 从白名单中过滤敏感字段
 */
export function filterSensitiveFields<T extends string>(fields: T[]): T[] {
  return fields.filter(f => !isSensitiveField(f));
}
