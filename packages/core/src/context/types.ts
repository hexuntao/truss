/**
 * @truss/core 上下文类型定义
 *
 * 更新适配最新 @supabase/ssr API
 */

import type { SupabaseClient } from '@supabase/supabase-js';

// ============================================================================
// CookieStore 类型（@supabase/ssr 适配）
// ============================================================================

/**
 * Cookie 选项接口（@supabase/ssr 最新 API）
 */
export interface CookieOptions {
  /** Cookie 路径 */
  path?: string;
  /** 过期时间 */
  expires?: Date;
  /** 最大年龄（秒） */
  maxAge?: number;
  /** 域 */
  domain?: string;
  /** SameSite 策略 */
  sameSite?: 'lax' | 'strict' | 'none';
  /** HTTP Only */
  httpOnly?: boolean;
  /** Secure */
  secure?: boolean;
  /** 优先级 */
  priority?: 'low' | 'medium' | 'high';
  /** 分区 Cookie */
  partitioned?: boolean;
}

/**
 * Cookie 条目
 */
export interface CookieItem {
  name: string;
  value: string;
}

/**
 * Set-Cookie 条目（带选项）
 */
export interface SetCookieItem extends CookieItem {
  options?: CookieOptions;
}

/**
 * CookieStore 接口（@supabase/ssr 兼容）
 *
 * 关键要求：
 * 1. getAll() 返回 Array<{ name, value }>
 * 2. setAll() 必须支持追加多条 Set-Cookie，不能覆盖
 * 3. options 字段与 @supabase/ssr 最新 API 一致
 */
export interface CookieStore {
  /** 获取所有 Cookie */
  getAll(): CookieItem[];
  /** 设置多条 Cookie（追加模式，不能覆盖） */
  setAll(cookies: SetCookieItem[]): void;
}

/**
 * Hono Context 适配器
 */
export interface HonoCookieAdapter {
  /** 从 Hono Context 获取 CookieStore */
  createCookieStore(c: {
    req: {
      cookie(name: string): string | undefined;
      header(name: string): string | undefined;
    };
    setCookie(cookie: SetCookieItem): void;
  }): CookieStore;
}

// ============================================================================
// InMemoryCookieStore 实现（用于测试）
// ============================================================================

/**
 * InMemoryCookieStore - 测试用内存实现
 */
export class InMemoryCookieStore implements CookieStore {
  private cookies: Map<string, string> = new Map();
  private setCookieCalls: SetCookieItem[] = [];

  getAll(): CookieItem[] {
    return Array.from(this.cookies.entries()).map(([name, value]) => ({ name, value }));
  }

  setAll(cookies: SetCookieItem[]): void {
    // 追加模式：不能覆盖已有的 Set-Cookie
    this.setCookieCalls.push(...cookies);
    for (const cookie of cookies) {
      this.cookies.set(cookie.name, cookie.value);
    }
  }

  /** 获取所有 setAll 调用记录（用于测试验证） */
  getSetCookieCalls(): SetCookieItem[] {
    return [...this.setCookieCalls];
  }

  /** 清空记录 */
  clear(): void {
    this.cookies.clear();
    this.setCookieCalls = [];
  }
}

// ============================================================================
// Context 构建器类型
// ============================================================================

/** Context 构建器选项 */
export interface ContextBuilderOptions {
  /** CookieStore */
  cookieStore: CookieStore;
  /** 请求头 */
  headers: Headers;
  /** 方法 */
  method: string;
  /** 路径 */
  path: string;
  /** 原始请求体（用于 HMAC 验证） */
  rawBody?: string;
  /** Env 变量 */
  env?: Record<string, string>;
}

// ============================================================================
// Supabase 客户端工厂类型
// ============================================================================

/**
 * Supabase 客户端工厂接口
 */
export interface TrussSupabaseFactory {
  /** 创建 asUser 客户端（遵循 RLS） */
  asUser(userId?: string, jwt?: string): SupabaseClient;
  /** 创建 asService 客户端（绕过 RLS，仅限白名单路径） */
  asService(): SupabaseClient;
  /** 获取 service role 客户端（用于 schema 校验） */
  getServiceClient(): SupabaseClient | null;
}

/**
 * Supabase 客户端工厂构建器选项
 */
export interface SupabaseFactoryOptions {
  /** Supabase URL */
  supabaseUrl: string;
  /** Supabase Anon Key */
  supabaseAnonKey: string;
  /** Service Role Key（可选） */
  supabaseServiceRoleKey?: string;
  /** CookieStore */
  cookieStore: CookieStore;
  /** 请求头（用于 Authorization header） */
  headers: Headers;
  /** serviceRole 使用记录回调 */
  onServiceRoleUsage?: (path: string) => void;
}

// ============================================================================
// Service Role Guard 类型
// ============================================================================

/** service_role 使用记录（审计用） */
export interface ServiceRoleUsageRecord {
  /** 调用路径 */
  path: string;
  /** 调用时间 */
  timestamp: Date;
  /** 是否被允许 */
  allowed: boolean;
  /** 原因 */
  reason: string;
  /** 堆栈信息（开发模式） */
  stack?: string;
}

/** Service Role Guard 配置 */
export interface ServiceRoleGuardConfig {
  /** 白名单路径列表（支持通配符） */
  whitelist: Array<string | RegExp>;
  /** INTERNAL_ONLY 路径是否允许 */
  allowInternalOnly: boolean;
  /** 审计日志记录 */
  audit: boolean;
  /** 最大记录数（内存中） */
  maxRecords?: number;
}

// ============================================================================
// Nonce 缓存类型
// ============================================================================

/** Nonce 缓存条目 */
export interface NonceCacheEntry {
  /** Nonce 值 */
  nonce: string;
  /** 过期时间 */
  expiresAt: number;
}

/**
 * Nonce 缓存接口
 */
export interface NonceCache {
  /** 检查并添加 nonce（防重放） */
  checkAndAdd(nonce: string): boolean;
  /** 检查 nonce 是否存在 */
  has(nonce: string): boolean;
  /** 清空缓存 */
  clear(): void;
  /** 获取缓存大小 */
  size(): number;
}

// ============================================================================
// 错误响应构建器
// ============================================================================

/** 错误响应选项 */
export interface ErrorResponseOptions {
  /** 错误码 */
  code: number;
  /** 消息 */
  message: string;
  /** 数据 */
  data?: unknown;
  /** 追踪 ID */
  traceId: string;
}

// ============================================================================
// Mock Supabase 客户端（测试用）
// ============================================================================

/** Mock Supabase 客户端选项 */
export interface MockSupabaseOptions {
  /** 当前用户 ID */
  userId?: string;
  /** 当前租户 ID */
  tenantId?: string;
  /** 是否为 service role */
  isServiceRole?: boolean;
}

// ============================================================================
// Server Client 创建器类型
// ============================================================================

/**
 * Server Client 创建器（泛型支持）
 */
export interface ServerClientCreator<T extends SupabaseClient = SupabaseClient> {
  /** 创建 server client */
  create(
    supabaseUrl: string,
    supabaseKey: string,
    options?: {
      cookies?: {
        getAll(): CookieItem[];
        setAll(cookies: SetCookieItem[]): void;
      };
      global?: {
        headers?: Record<string, string>;
      };
    }
  ): T;
}
