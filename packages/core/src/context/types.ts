import type { SupabaseClient } from '@supabase/supabase-js';
import type { Context } from 'hono';
import type { ResolvedCoreOptions } from '../config/types.js';
import type { RouteTag } from '../routing/tags.js';

/**
 * 用户 Session 信息
 */
export interface UserSession {
  /** 用户 ID (auth.uid()) */
  userId: string;
  /** 用户邮箱 */
  email?: string;
  /** JWT 原始内容 */
  jwt: JwtPayload;
  /** 是否已认证 */
  authenticated: true;
}

/**
 * 未认证的 Session
 */
export interface AnonymousSession {
  userId: null;
  email: null;
  jwt: null;
  authenticated: false;
}

export type Session = UserSession | AnonymousSession;

/**
 * JWT Payload 类型
 */
export interface JwtPayload {
  sub: string;
  email?: string;
  role?: string;
  aud?: string;
  exp?: number;
  iat?: number;
  app_metadata?: Record<string, unknown>;
  user_metadata?: Record<string, unknown>;
}

/**
 * Tenant 上下文
 */
export interface TenantContext {
  /** 租户 ID */
  tenantId: string;
  /** 用户在该租户的成员关系 ID */
  membershipId?: string;
}

/**
 * Supabase 客户端包装器
 */
export interface SupabaseClients {
  /**
   * 以当前用户身份访问（遵循 RLS）
   * 这是默认且推荐的访问方式
   */
  asUser: SupabaseClient;

  /**
   * 以 Service Role 身份访问（绕过 RLS）
   *
   * ⚠️ 警告：此方法仅在以下场景允许使用：
   * 1. schema verify（启动前/启动时）
   * 2. INTERNAL_ONLY 且通过签名验证的内部管理操作
   * 3. 明确列入白名单的平台级维护操作
   *
   * 在非授权路径调用会抛出 1003 错误并记录安全审计
   */
  asService: () => SupabaseClient;
}

/**
 * 路由元数据
 */
export interface RouteMeta {
  /** 路由标签 */
  tags: Set<RouteTag>;
  /** 权限点（如有） */
  permissionKey?: string;
  /** 原始路径模板 */
  pathTemplate: string;
  /** 作用域 */
  scope: 'admin' | 'app' | 'open' | 'webhooks' | 'unknown';
}

/**
 * 核心上下文（注入到 Hono Context 的 Variables）
 */
export interface CoreContextVariables {
  /** 请求追踪 ID */
  traceId: string;
  /** 用户 Session（可能未认证） */
  session: Session;
  /** 租户上下文（可能为空） */
  tenant: TenantContext | null;
  /** Supabase 客户端 */
  sb: SupabaseClients;
  /** 路由元数据 */
  routeMeta: RouteMeta;
  /** 解析后的配置 */
  coreOptions: ResolvedCoreOptions;
  /** 请求开始时间 */
  requestStartTime: number;
  /** 客户端 IP */
  clientIp: string;
  /** User Agent */
  userAgent: string;
  /** 是否为内部调用（已通过 HMAC 验证） */
  isInternalCall: boolean;
}

/**
 * 带 Core 上下文的 Hono Context 类型
 */
export type CoreContext = Context<{ Variables: CoreContextVariables }>;

/**
 * CookieStore 接口（适配 @supabase/ssr）
 *
 * ⚠️ 关键实现要点：
 * - setAll 必须支持追加多条 Set-Cookie（不能覆盖）
 * - 这是保证 token 刷新能正确写回响应的关键
 */
export interface CookieStore {
  /**
   * 获取所有 cookie
   */
  getAll(): Array<{ name: string; value: string }>;

  /**
   * 设置多个 cookie
   *
   * ⚠️ 必须追加，不能覆盖现有的 Set-Cookie header
   */
  setAll(
    cookies: Array<{
      name: string;
      value: string;
      options?: CookieOptions;
    }>,
  ): void;
}

/**
 * Cookie 选项
 */
export interface CookieOptions {
  path?: string;
  domain?: string;
  maxAge?: number;
  expires?: Date;
  httpOnly?: boolean;
  secure?: boolean;
  sameSite?: 'strict' | 'lax' | 'none';
}
