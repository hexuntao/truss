import { validateFail } from '../../errors/helpers.js';
import type { ParsedQueryOp, QueryOpConfig, QueryParams } from './types.js';

/**
 * 默认配置
 */
const DEFAULT_PAGE = 1;
const DEFAULT_SIZE = 20;
const MAX_PAGE_SIZE = 100;

/**
 * 解析查询参数
 *
 * ⚠️ 安全要求：
 * - 未在白名单中的字段会被忽略
 * - 防止 SQL 注入和未授权字段访问
 */
export function parseQueryOp(
  params: QueryParams,
  config: QueryOpConfig,
  options: { maxPageSize?: number; defaultPageSize?: number } = {},
): ParsedQueryOp {
  const maxPageSize = options.maxPageSize ?? MAX_PAGE_SIZE;
  const defaultPageSize = options.defaultPageSize ?? DEFAULT_SIZE;

  // 解析分页
  let page = DEFAULT_PAGE;
  let size = defaultPageSize;

  if (params.page !== undefined) {
    const parsedPage = parseInt(String(params.page), 10);
    if (!isNaN(parsedPage) && parsedPage > 0) {
      page = parsedPage;
    }
  }

  if (params.size !== undefined) {
    const parsedSize = parseInt(String(params.size), 10);
    if (!isNaN(parsedSize) && parsedSize > 0) {
      size = Math.min(parsedSize, maxPageSize);
    }
  }

  // 解析关键词
  const keyword = params.keyword?.trim() || undefined;

  // 解析精确匹配
  const eqFilters: Record<string, unknown> = {};
  if (config.fieldEq) {
    for (const field of config.fieldEq) {
      if (params[field] !== undefined && params[field] !== '') {
        eqFilters[field] = params[field];
      }
    }
  }

  // 解析模糊匹配
  const likeFilters: Record<string, string> = {};
  if (config.fieldLike) {
    for (const field of config.fieldLike) {
      const value = params[field];
      if (typeof value === 'string' && value.trim()) {
        likeFilters[field] = value.trim();
      }
    }
  }

  // 解析选择字段
  let selectFields: string[] = [];
  if (params.select) {
    const requestedFields = String(params.select)
      .split(',')
      .map(f => f.trim())
      .filter(Boolean);

    // 仅允许白名单中的字段
    if (config.select && config.select.length > 0) {
      selectFields = requestedFields.filter(f => config.select!.includes(f));

      // 如果请求了未授权的字段，记录警告但不报错
      const unauthorized = requestedFields.filter(
        f => !config.select!.includes(f),
      );
      if (unauthorized.length > 0) {
        console.warn(
          `[QueryOp] Unauthorized select fields ignored: ${unauthorized.join(', ')}`,
        );
      }
    } else {
      selectFields = requestedFields;
    }
  } else if (config.select) {
    // 默认返回白名单中的所有字段
    selectFields = [...config.select];
  }

  // 解析排序
  let orderBy: Array<{ field: string; direction: 'asc' | 'desc' }> = [];
  if (params.orderBy) {
    const orderParts = String(params.orderBy).split(',');

    for (const part of orderParts) {
      const [field, dir] = part.trim().split(':');
      if (!field) continue;

      // 验证字段是否在白名单中
      if (config.orderBy && !config.orderBy.includes(field)) {
        console.warn(`[QueryOp] Unauthorized orderBy field ignored: ${field}`);
        continue;
      }

      const direction = dir?.toLowerCase() === 'desc' ? 'desc' : 'asc';
      orderBy.push({ field, direction });
    }
  }

  // 添加默认排序
  if (orderBy.length === 0 && config.addOrderBy) {
    orderBy = [...config.addOrderBy];
  }

  return {
    keyword,
    eqFilters,
    likeFilters,
    selectFields,
    orderBy,
    page,
    size,
  };
}

/**
 * 验证更新字段白名单
 *
 * @param data - 要更新的数据
 * @param allowedFields - 允许更新的字段白名单
 * @throws 如果没有配置白名单或数据为空
 */
export function validateUpdateFields(
  data: Record<string, unknown>,
  allowedFields: string[] | undefined,
): Record<string, unknown> {
  if (!allowedFields || allowedFields.length === 0) {
    validateFail(
      'Update operation requires allowUpdateFields configuration. ' +
        'This is a security measure to prevent mass assignment vulnerabilities.',
      { code: 'UPDATE_FIELDS_NOT_CONFIGURED' },
    );
  }

  const filtered: Record<string, unknown> = {};
  const ignored: string[] = [];

  for (const [key, value] of Object.entries(data)) {
    if (allowedFields.includes(key)) {
      filtered[key] = value;
    } else {
      ignored.push(key);
    }
  }

  if (ignored.length > 0) {
    console.warn(
      `[CRUD] Update fields ignored (not in whitelist): ${ignored.join(', ')}`,
    );
  }

  if (Object.keys(filtered).length === 0) {
    validateFail('No valid update fields provided', {
      code: 'NO_VALID_UPDATE_FIELDS',
      allowedFields,
    });
  }

  return filtered;
}
