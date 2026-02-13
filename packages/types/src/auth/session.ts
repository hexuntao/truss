import type { User, UserSummary } from '../entities/user.js';
import type { Tenant, TenantSummary } from '../entities/tenant.js';
import type { Membership } from '../entities/membership.js';

/**
 * Session 状态
 */
export type SessionStatus = 'authenticated' | 'unauthenticated' | 'loading';

/**
 * 认证 Session
 */
export interface AuthenticatedSession {
  status: 'authenticated';
  user: User;
  accessToken: string;
  refreshToken?: string;
  expiresAt: number;
}

/**
 * 未认证 Session
 */
export interface UnauthenticatedSession {
  status: 'unauthenticated';
  user: null;
  accessToken: null;
  refreshToken: null;
  expiresAt: null;
}

/**
 * 加载中 Session
 */
export interface LoadingSession {
  status: 'loading';
  user: null;
  accessToken: null;
  refreshToken: null;
  expiresAt: null;
}

/**
 * Session 类型
 */
export type Session =
  | AuthenticatedSession
  | UnauthenticatedSession
  | LoadingSession;

/**
 * 租户 Session（包含当前租户上下文）
 */
export interface TenantSession extends AuthenticatedSession {
  tenant: Tenant;
  membership: Membership;
  permissions: string[];
}

/**
 * 完整 Session 上下文
 */
export interface SessionContext {
  session: Session;
  tenant: TenantSummary | null;
  membership: Membership | null;
  permissions: string[];
  isLoading: boolean;
  error: Error | null;
}

/**
 * Session 存储
 */
export interface SessionStorage {
  get(): Session | null;
  set(session: Session): void;
  remove(): void;
}

/**
 * Session 更新事件
 */
export interface SessionUpdateEvent {
  type: 'SIGNED_IN' | 'SIGNED_OUT' | 'TOKEN_REFRESHED' | 'USER_UPDATED';
  session: Session;
  timestamp: number;
}

/**
 * 检查是否已认证
 */
export function isAuthenticated(
  session: Session,
): session is AuthenticatedSession {
  return session.status === 'authenticated';
}

/**
 * 检查是否未认证
 */
export function isUnauthenticated(
  session: Session,
): session is UnauthenticatedSession {
  return session.status === 'unauthenticated';
}

/**
 * 检查是否加载中
 */
export function isLoading(session: Session): session is LoadingSession {
  return session.status === 'loading';
}

/**
 * 检查 Session 是否过期
 */
export function isSessionExpired(session: AuthenticatedSession): boolean {
  return Date.now() >= session.expiresAt * 1000;
}
