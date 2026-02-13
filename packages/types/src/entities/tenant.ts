import type { BaseEntity } from '../utils/database.js';
import type { TenantId } from '../utils/branded.js';
import type { JsonObject } from '../utils/helpers.js';

/**
 * 租户状态
 */
export type TenantStatus = 'active' | 'inactive' | 'suspended' | 'pending';

/**
 * 租户设置
 */
export interface TenantSettings {
  /** 主题配置 */
  theme?: {
    primaryColor?: string;
    logo?: string;
    favicon?: string;
  };
  /** 功能开关 */
  features?: {
    [featureKey: string]: boolean;
  };
  /** 限制配置 */
  limits?: {
    maxUsers?: number;
    maxStorage?: number;
    [limitKey: string]: number | undefined;
  };
  /** 集成配置 */
  integrations?: {
    [integrationKey: string]: JsonObject;
  };
  /** 其他自定义设置 */
  [key: string]: unknown;
}

/**
 * 租户
 */
export interface Tenant extends BaseEntity {
  id: TenantId | string;
  name: string;
  slug: string;
  status: TenantStatus;
  plan_id: string | null;
  settings: TenantSettings;
  logo: string | null;
  domain: string | null;
  owner_user_id: string | null;
}

/**
 * 租户简要信息
 */
export interface TenantSummary {
  id: string;
  name: string;
  slug: string;
  status: TenantStatus;
  logo: string | null;
}

/**
 * 租户创建输入
 */
export interface CreateTenantInput {
  name: string;
  slug: string;
  settings?: TenantSettings;
  logo?: string;
  domain?: string;
  owner_user_id?: string;
}

/**
 * 租户更新输入
 */
export interface UpdateTenantInput {
  name?: string;
  slug?: string;
  status?: TenantStatus;
  settings?: Partial<TenantSettings>;
  logo?: string;
  domain?: string;
}

/**
 * 租户公开信息（用于登录页等）
 */
export interface TenantPublicInfo {
  id: string;
  name: string;
  slug: string;
  logo: string | null;
  theme?: TenantSettings['theme'];
}

/**
 * 租户邀请
 */
export interface TenantInvitation {
  id: string;
  tenant_id: string;
  email: string;
  role_ids: string[];
  invited_by: string;
  token: string;
  expires_at: string;
  accepted_at: string | null;
  created_at: string;
}

/**
 * 创建租户邀请输入
 */
export interface CreateTenantInvitationInput {
  email: string;
  role_ids: string[];
}
