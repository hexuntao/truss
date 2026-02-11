/**
 * @truss/core 路由作用域配置
 */

import type { ScopeConfig } from '../config/types';

// ============================================================================
// 默认配置
// ============================================================================

/**
 * 默认作用域前缀
 */
export const DEFAULT_SCOPES: Required<ScopeConfig> = {
  admin: '/admin',
  app: '/app',
  open: '/open',
  webhooks: '/webhooks',
  adminRequireAuth: true,
  appRequireAuth: true,
};

/**
 * 默认禁用作用域列表
 */
export const DISABLED_SCOPES: ScopeConfig = {
  admin: '/admin',
  app: '/app',
  open: '/open',
  webhooks: '/webhooks',
  adminRequireAuth: true,
  appRequireAuth: true,
};

// ============================================================================
// Scope 工具函数
// ============================================================================

/**
 * 创建 Scope 配置
 */
export function createScopeConfig(overrides?: Partial<ScopeConfig>): Required<ScopeConfig> {
  return {
    ...DEFAULT_SCOPES,
    ...overrides,
  };
}

/**
 * 检查路径是否匹配给定作用域
 */
export function pathMatchesScope(
  path: string,
  scope: keyof typeof DEFAULT_SCOPES | string
): boolean {
  const prefix = typeof scope === 'string' ? scope : DEFAULT_SCOPES[scope];
  return path.toLowerCase().startsWith(prefix.toLowerCase());
}

/**
 * 获取路径匹配的作用域
 */
export function getMatchingScope(path: string): keyof typeof DEFAULT_SCOPES | null {
  const lowerPath = path.toLowerCase();

  if (lowerPath.startsWith(DEFAULT_SCOPES.admin.toLowerCase())) {
    return 'admin';
  }
  if (lowerPath.startsWith(DEFAULT_SCOPES.app.toLowerCase())) {
    return 'app';
  }
  if (lowerPath.startsWith(DEFAULT_SCOPES.open.toLowerCase())) {
    return 'open';
  }
  if (lowerPath.startsWith(DEFAULT_SCOPES.webhooks.toLowerCase())) {
    return 'webhooks';
  }

  return null;
}

/**
 * 从路径提取作用域后的剩余部分
 */
export function extractScopePath(
  path: string,
  scope: keyof typeof DEFAULT_SCOPES | string
): string {
  const prefix = typeof scope === 'string' ? scope : DEFAULT_SCOPES[scope];
  const normalizedPath = path.toLowerCase().startsWith(prefix.toLowerCase())
    ? path.slice(prefix.length)
    : path;

  return normalizedPath || '/';
}

// ============================================================================
// 作用域行为定义
// ============================================================================

/**
 * 作用域默认行为
 */
export const SCOPE_BEHAVIOR: Record<
  'admin' | 'app' | 'open' | 'webhooks',
  {
    requireAuth: boolean;
    requireTenant: boolean;
    enablePermissionGuard: boolean;
    enableAudit: boolean;
  }
> = {
  admin: {
    requireAuth: true,
    requireTenant: true,
    enablePermissionGuard: true,
    enableAudit: true,
  },
  app: {
    requireAuth: true,
    requireTenant: true,
    enablePermissionGuard: false, // 可配置
    enableAudit: false, // 可配置
  },
  open: {
    requireAuth: false,
    requireTenant: false,
    enablePermissionGuard: false,
    enableAudit: false,
  },
  webhooks: {
    requireAuth: false,
    requireTenant: false,
    enablePermissionGuard: false,
    enableAudit: false,
  },
};

/**
 * 获取作用域的默认行为
 */
export function getScopeBehavior(scope: 'admin' | 'app' | 'open' | 'webhooks') {
  return SCOPE_BEHAVIOR[scope];
}

/**
 * 自定义作用域行为
 */
export interface CustomScopeBehavior {
  requireAuth?: boolean;
  requireTenant?: boolean;
  enablePermissionGuard?: boolean;
  enableAudit?: boolean;
}

/**
 * 创建带自定义行为的作用域配置
 */
export function createScopeConfigWithBehavior(
  behaviorOverrides: Record<string, CustomScopeBehavior>
): Required<ScopeConfig> & Record<string, CustomScopeBehavior> {
  const result = createScopeConfig();

  for (const [scope, behavior] of Object.entries(behaviorOverrides)) {
    if (scope in DEFAULT_SCOPES) {
      Object.assign(result, behavior);
    }
  }

  return result as any;
}

// ============================================================================
// 路径验证
// ============================================================================

/**
 * 检查路径是否有效（不包含路径遍历）
 */
export function isValidRoutePath(path: string): boolean {
  // 防止路径遍历
  if (path.includes('..') || path.includes('//')) {
    return false;
  }

  // 必须以 / 开头
  if (!path.startsWith('/')) {
    return false;
  }

  return true;
}

/**
 * 规范化路径
 */
export function normalizeRoutePath(path: string): string {
  // 移除尾部斜杠
  let normalized = path.replace(/\/+$/, '');

  // 确保以 / 开头
  if (!normalized.startsWith('/')) {
    normalized = '/' + normalized;
  }

  return normalized;
}

// ============================================================================
// 路由前缀构建
// ============================================================================

/**
 * 构建完整路由路径
 */
export function buildRoutePath(
  scope: keyof typeof DEFAULT_SCOPES | string,
  resource: string,
  action?: string
): string {
  const prefix = typeof scope === 'string' ? scope : DEFAULT_SCOPES[scope];
  const parts = [prefix, resource];

  if (action) {
    parts.push(action);
  }

  return '/' + parts.filter(Boolean).join('/');
}

/**
 * 解析路由路径
 */
export function parseRoutePath(path: string): {
  scope: string;
  resource: string;
  action?: string;
} | null {
  const parts = path.split('/').filter(Boolean);
  if (parts.length < 2) {
    return null;
  }

  // 第一个部分是作用域
  const scope = parts[0] || '';
  const resource = parts.slice(1, -1).join(':') || '';
  const action = parts.length > 2 ? parts[parts.length - 1] : undefined;

  return { scope, resource, action };
}
