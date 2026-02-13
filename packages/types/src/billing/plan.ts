import type { BaseEntity } from '../utils/database.js';
import type { PlanId } from '../utils/branded.js';

/**
 * 计费周期
 */
export type BillingInterval = 'month' | 'year' | 'week' | 'day';

/**
 * 计划状态
 */
export type PlanStatus = 'active' | 'inactive' | 'archived';

/**
 * 功能类型
 */
export type FeatureType = 'boolean' | 'number' | 'unlimited';

/**
 * 计划功能
 */
export interface PlanFeature {
  key: string;
  name: string;
  description?: string;
  type: FeatureType;
  value: boolean | number | 'unlimited';
  unit?: string;
}

/**
 * 计划限制
 */
export interface PlanLimits {
  /** 最大用户数 */
  maxUsers?: number;
  /** 最大存储空间（MB） */
  maxStorage?: number;
  /** 最大 API 调用次数（每月） */
  maxApiCalls?: number;
  /** 最大项目数 */
  maxProjects?: number;
  /** 其他限制 */
  [key: string]: number | undefined;
}

/**
 * 价格
 */
export interface PlanPrice {
  /** 价格（分） */
  amount: number;
  /** 货币 */
  currency: string;
  /** 计费周期 */
  interval: BillingInterval;
  /** 周期数 */
  intervalCount: number;
  /** Stripe Price ID */
  stripePriceId?: string;
}

/**
 * 计划
 */
export interface Plan extends BaseEntity {
  id: PlanId | string;
  key: string;
  name: string;
  description: string | null;
  status: PlanStatus;
  prices: PlanPrice[];
  features: PlanFeature[];
  limits: PlanLimits;
  trial_days: number;
  is_public: boolean;
  sort_order: number;
  stripe_product_id: string | null;
  metadata: Record<string, unknown> | null;
}

/**
 * 计划摘要
 */
export interface PlanSummary {
  id: string;
  key: string;
  name: string;
  prices: PlanPrice[];
  features: PlanFeature[];
}

/**
 * 计划比较
 */
export interface PlanComparison {
  plans: PlanSummary[];
  features: Array<{
    key: string;
    name: string;
    values: Record<string, boolean | number | 'unlimited'>;
  }>;
}

/**
 * 创建计划输入
 */
export interface CreatePlanInput {
  key: string;
  name: string;
  description?: string;
  prices: Omit<PlanPrice, 'stripePriceId'>[];
  features?: PlanFeature[];
  limits?: PlanLimits;
  trial_days?: number;
  is_public?: boolean;
  sort_order?: number;
}

/**
 * 更新计划输入
 */
export interface UpdatePlanInput {
  name?: string;
  description?: string;
  status?: PlanStatus;
  features?: PlanFeature[];
  limits?: PlanLimits;
  trial_days?: number;
  is_public?: boolean;
  sort_order?: number;
}
