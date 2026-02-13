import type { BaseEntity, Timestamps } from '../utils/database.js';
import type { UserId } from '../utils/branded.js';

/**
 * 用户状态
 */
export type UserStatus = 'active' | 'inactive' | 'pending' | 'suspended';

/**
 * 用户来源
 */
export type UserProvider = 'email' | 'google' | 'github' | 'azure' | 'saml';

/**
 * 基础用户信息（来自 auth.users）
 */
export interface AuthUser {
  id: string;
  email: string;
  email_confirmed_at: string | null;
  phone: string | null;
  phone_confirmed_at: string | null;
  created_at: string;
  updated_at: string;
  last_sign_in_at: string | null;
}

/**
 * 用户元数据
 */
export interface UserMetadata {
  name?: string;
  avatar_url?: string;
  locale?: string;
  timezone?: string;
  [key: string]: unknown;
}

/**
 * 用户应用元数据（仅管理员可修改）
 */
export interface UserAppMetadata {
  provider?: UserProvider;
  providers?: UserProvider[];
  roles?: string[];
  is_platform_admin?: boolean;
  [key: string]: unknown;
}

/**
 * 完整用户类型
 */
export interface User {
  id: UserId | string;
  email: string;
  name: string | null;
  avatar: string | null;
  phone: string | null;
  status: UserStatus;
  emailVerified: boolean;
  phoneVerified: boolean;
  provider: UserProvider;
  metadata: UserMetadata;
  appMetadata: UserAppMetadata;
  lastSignInAt: string | null;
  createdAt: string;
  updatedAt: string;
}

/**
 * 用户简要信息（用于列表显示）
 */
export interface UserSummary {
  id: string;
  email: string;
  name: string | null;
  avatar: string | null;
  status: UserStatus;
}

/**
 * 用户创建输入
 */
export interface CreateUserInput {
  email: string;
  password: string;
  name?: string;
  avatar?: string;
  phone?: string;
  metadata?: UserMetadata;
}

/**
 * 用户更新输入
 */
export interface UpdateUserInput {
  name?: string;
  avatar?: string;
  phone?: string;
  status?: UserStatus;
  metadata?: Partial<UserMetadata>;
}

/**
 * 用户资料（公开可见）
 */
export interface UserProfile {
  id: string;
  name: string | null;
  avatar: string | null;
  createdAt: string;
}

/**
 * 平台管理员
 */
export interface PlatformAdmin extends User {
  appMetadata: UserAppMetadata & { is_platform_admin: true };
}

/**
 * 检查是否为平台管理员
 */
export function isPlatformAdmin(user: User): user is PlatformAdmin {
  return user.appMetadata.is_platform_admin === true;
}
