import type { Context } from 'hono';
import type { CoreContextVariables } from '../../context/types.js';

/**
 * QueryOp 配置
 *
 * 用于定义 CRUD 操作的查询参数白名单和行为
 */
export interface QueryOpConfig {
  /**
   * 关键词模糊搜索字段
   * 多字段 OR ilike 匹配
   *
   * @example ['name', 'title', 'description']
   */
  keyWordLikeFields?: string[];

  /**
   * 精确匹配字段白名单
   *
   * @example ['status', 'type', 'category']
   */
  fieldEq?: string[];

  /**
   * 模糊匹配字段白名单
   *
   * @example ['name', 'title']
   */
  fieldLike?: string[];

  /**
   * 允许选择的输出字段白名单
   * 如果未配置，默认返回所有非敏感字段
   *
   * @example ['id', 'name', 'created_at']
   */
  select?: string[];

  /**
   * 允许的排序字段白名单
   *
   * @example ['created_at', 'updated_at', 'name']
   */
  orderBy?: string[];

  /**
   * 默认排序（当请求未指定时）
   *
   * @example [{ field: 'created_at', direction: 'desc' }]
   */
  addOrderBy?: Array<{ field: string; direction: 'asc' | 'desc' }>;

  /**
   * 服务端强制过滤条件
   * 接收上下文，返回过滤条件
   */
  where?: (
    ctx: Context<{ Variables: CoreContextVariables }>,
  ) => Record<string, unknown>;

  /**
   * 标记：是否有关联查询
   * 复杂 join 必须用 view/rpc，此处仅标记
   */
  join?: boolean;
}

/**
 * 解析后的查询参数
 */
export interface ParsedQueryOp {
  /** 关键词搜索 */
  keyword?: string;
  /** 精确匹配条件 */
  eqFilters: Record<string, unknown>;
  /** 模糊匹配条件 */
  likeFilters: Record<string, string>;
  /** 选择的字段 */
  selectFields: string[];
  /** 排序 */
  orderBy: Array<{ field: string; direction: 'asc' | 'desc' }>;
  /** 分页 */
  page: number;
  size: number;
}

/**
 * 查询请求参数
 */
export interface QueryParams {
  /** 关键词搜索 */
  keyword?: string;
  /** 选择字段（逗号分隔） */
  select?: string;
  /** 排序（格式：field:asc,field2:desc） */
  orderBy?: string;
  /** 页码（从 1 开始） */
  page?: string | number;
  /** 每页大小 */
  size?: string | number;
  /** 其他过滤字段 */
  [key: string]: unknown;
}
