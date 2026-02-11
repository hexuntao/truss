/**
 * @truss/core Service Role Guard
 *
 * service_role 使用审计与防护
 */

import type { Context } from 'hono';

// ============================================================================
// 类型
// ============================================================================

/**
 * Service Role 使用记录
 */
export interface ServiceRoleUsageRecord {
  /** 调用时间 */
  timestamp: Date;
  /** 调用路径 */
  path: string;
  /** HTTP 方法 */
  method: string;
  /** 是否被允许 */
  allowed: boolean;
  /** 原因 */
  reason: string;
  /** 堆栈信息（开发模式） */
  stack?: string;
}

/**
 * Service Role Guard 配置
 */
export interface ServiceRoleGuardConfig {
  /** 白名单路径（支持正则或字符串） */
  whitelist: Array<string | RegExp>;
  /** 允许 INTERNAL_ONLY 路径 */
  allowInternalOnly: boolean;
  /** 记录审计日志 */
  audit: boolean;
  /** 最大记录数 */
  maxRecords: number;
  /** 开发模式（记录堆栈） */
  devMode: boolean;
}

/**
 * 检查结果
 */
export interface ServiceRoleCheckResult {
  allowed: boolean;
  reason: string;
}

// ============================================================================
// 默认配置
// ============================================================================

/**
 * 默认白名单
 */
const DEFAULT_WHITELIST: Array<string | RegExp> = [
  // Schema 验证（使用正则）
  /^schema\/verify$/,
  // 内部管理操作（使用字符串前缀匹配）
  '/internal/',
  // 系统维护操作（使用正则）
  /^\/system\//,
];

/**
 * 默认配置
 */
export const DEFAULT_SERVICE_ROLE_GUARD_CONFIG: ServiceRoleGuardConfig = {
  whitelist: DEFAULT_WHITELIST,
  allowInternalOnly: true,
  audit: true,
  maxRecords: 1000,
  devMode: process.env.NODE_ENV !== 'production',
};

// ============================================================================
// Service Role 使用记录
// ============================================================================

/**
 * Service Role 使用记录存储器
 */
class ServiceRoleUsageStore {
  private records: ServiceRoleUsageRecord[] = [];
  private maxRecords: number;

  constructor(maxRecords: number = 1000) {
    this.maxRecords = maxRecords;
  }

  /**
   * 添加记录
   */
  add(record: ServiceRoleUsageRecord): void {
    this.records.unshift(record);

    // 限制记录数量
    if (this.records.length > this.maxRecords) {
      this.records = this.records.slice(0, this.maxRecords);
    }
  }

  /**
   * 获取所有记录
   */
  getAll(): ServiceRoleUsageRecord[] {
    return [...this.records];
  }

  /**
   * 清空记录
   */
  clear(): void {
    this.records = [];
  }

  /**
   * 获取记录数
   */
  size(): number {
    return this.records.length;
  }
}

/**
 * 全局记录存储器
 */
export const globalUsageStore = new ServiceRoleUsageStore();

// ============================================================================
// Service Role Guard
// ============================================================================

/**
 * Service Role Guard
 */
export class ServiceRoleGuard {
  private config: ServiceRoleGuardConfig;
  private usageStore: ServiceRoleUsageStore;

  constructor(config?: Partial<ServiceRoleGuardConfig>, usageStore?: ServiceRoleUsageStore) {
    this.config = { ...DEFAULT_SERVICE_ROLE_GUARD_CONFIG, ...config };
    // 如果没有提供 usageStore，创建一个新的（使用 config 中的 maxRecords）
    this.usageStore = usageStore || new ServiceRoleUsageStore(this.config.maxRecords);
  }

  /**
   * 检查是否允许使用 service_role
   */
  check(c: Context): ServiceRoleCheckResult {
    const path = c.req.path;
    const method = c.req.method;

    // 1. 检查白名单
    for (const pattern of this.config.whitelist) {
      if (typeof pattern === 'string') {
        if (path === pattern || path.startsWith(pattern)) {
          return { allowed: true, reason: 'Whitelisted path' };
        }
      } else {
        if (pattern.test(path)) {
          return { allowed: true, reason: 'Whitelisted pattern' };
        }
      }
    }

    // 2. 检查 INTERNAL_ONLY
    const isInternal = c.get('truss_is_internal') || false;
    if (isInternal && this.config.allowInternalOnly) {
      return { allowed: true, reason: 'Internal call allowed' };
    }

    // 3. 默认拒绝
    return { allowed: false, reason: 'Service role not allowed on this path' };
  }

  /**
   * 记录使用
   */
  record(c: Context, checkResult: ServiceRoleCheckResult): void {
    const record: ServiceRoleUsageRecord = {
      timestamp: new Date(),
      path: c.req.path,
      method: c.req.method,
      allowed: checkResult.allowed,
      reason: checkResult.reason,
      ...(this.config.devMode ? { stack: new Error().stack } : {}),
    };

    // 记录到存储器
    this.usageStore.add(record);

    // 审计日志
    if (this.config.audit) {
      console.warn(
        `[service_role_guard] ${checkResult.allowed ? 'ALLOWED' : 'DENIED'} ` +
          `${c.req.method} ${c.req.path} - ${checkResult.reason}`
      );
    }
  }

  /**
   * 获取配置
   */
  getConfig(): ServiceRoleGuardConfig {
    return { ...this.config };
  }

  /**
   * 获取使用记录
   */
  getUsageRecords(): ServiceRoleUsageRecord[] {
    return this.usageStore.getAll();
  }

  /**
   * 清空使用记录
   */
  clearUsageRecords(): void {
    this.usageStore.clear();
  }
}

// ============================================================================
// 创建 Guard 中间件
// ============================================================================

/**
 * 创建 Service Role Guard 中间件
 */
export function createServiceRoleGuardMiddleware(config?: Partial<ServiceRoleGuardConfig>) {
  const guard = new ServiceRoleGuard(config);

  return async function serviceRoleGuardMiddleware(
    c: Context,
    next: () => Promise<void>
  ): Promise<void> {
    const checkResult = guard.check(c);
    guard.record(c, checkResult);

    // 注入到上下文
    c.set('truss_service_role_allowed', checkResult.allowed);
    c.set('truss_service_role_reason', checkResult.reason);

    await next();
  };
}

/**
 * 创建 Service Role 使用审计中间件
 */
export function createServiceRoleAuditMiddleware(guard?: ServiceRoleGuard) {
  const serviceGuard = guard || new ServiceRoleGuard();

  return async function serviceRoleAuditMiddleware(
    c: Context,
    next: () => Promise<void>
  ): Promise<void> {
    // 在 asService 调用后记录
    const originalSet = c.set.bind(c);

    c.set = (key: string, value: any) => {
      if (key === 'truss_service_role_used') {
        const checkResult = serviceGuard.check(c);
        serviceGuard.record(c, checkResult);
      }
      return originalSet(key, value);
    };

    await next();
  };
}

// ============================================================================
// 便捷函数
// ============================================================================

/**
 * 检查路径是否在白名单
 */
export function isPathWhitelisted(path: string, whitelist: Array<string | RegExp>): boolean {
  for (const pattern of whitelist) {
    if (typeof pattern === 'string') {
      if (path === pattern || path.startsWith(pattern)) {
        return true;
      }
    } else {
      if (pattern.test(path)) {
        return true;
      }
    }
  }
  return false;
}

/**
 * 添加白名单路径
 */
export function addToWhitelist(guard: ServiceRoleGuard, patterns: Array<string | RegExp>): void {
  const config = guard.getConfig();
  config.whitelist.push(...patterns);
}

/**
 * 获取使用统计
 */
export function getUsageStats(guard?: ServiceRoleGuard): {
  total: number;
  allowed: number;
  denied: number;
  byPath: Record<string, number>;
} {
  const serviceGuard = guard || new ServiceRoleGuard();
  const records = serviceGuard.getUsageRecords();

  const stats = {
    total: records.length,
    allowed: 0,
    denied: 0,
    byPath: {} as Record<string, number>,
  };

  for (const record of records) {
    if (record.allowed) {
      stats.allowed++;
    } else {
      stats.denied++;
    }

    const key = `${record.method} ${record.path}`;
    stats.byPath[key] = (stats.byPath[key] || 0) + 1;
  }

  return stats;
}
