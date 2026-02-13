import type { BaseEntity } from '../utils/database.js';
import type { SubscriptionId, TenantId, PlanId } from '../utils/branded.js';
import type { Plan, PlanPrice } from './plan.js';

/**
 * 订阅状态
 */
export type SubscriptionStatus =
  | 'active'
  | 'trialing'
  | 'past_due'
  | 'cancelled'
  | 'unpaid'
  | 'incomplete'
  | 'incomplete_expired'
  | 'paused';

/**
 * 取消原因
 */
export type CancellationReason =
  | 'too_expensive'
  | 'missing_features'
  | 'switched_service'
  | 'unused'
  | 'customer_service'
  | 'too_complex'
  | 'other';

/**
 * 订阅
 */
export interface Subscription extends BaseEntity {
  id: SubscriptionId | string;
  tenant_id: TenantId | string;
  plan_id: PlanId | string;
  status: SubscriptionStatus;
  current_period_start: string;
  current_period_end: string;
  cancel_at_period_end: boolean;
  cancelled_at: string | null;
  cancellation_reason: CancellationReason | null;
  trial_start: string | null;
  trial_end: string | null;
  stripe_subscription_id: string | null;
  stripe_customer_id: string | null;
  metadata: Record<string, unknown> | null;
}

/**
 * 带计划的订阅
 */
export interface SubscriptionWithPlan extends Subscription {
  plan: Plan;
}

/**
 * 订阅摘要
 */
export interface SubscriptionSummary {
  id: string;
  status: SubscriptionStatus;
  plan: {
    id: string;
    name: string;
    key: string;
  };
  currentPeriodEnd: string;
  cancelAtPeriodEnd: boolean;
}

/**
 * 创建订阅输入
 */
export interface CreateSubscriptionInput {
  plan_id: string;
  price_id?: string;
  payment_method_id?: string;
  trial_days?: number;
  coupon_code?: string;
}

/**
 * 更新订阅输入
 */
export interface UpdateSubscriptionInput {
  plan_id?: string;
  cancel_at_period_end?: boolean;
  payment_method_id?: string;
}

/**
 * 取消订阅输入
 */
export interface CancelSubscriptionInput {
  cancel_at_period_end?: boolean;
  reason?: CancellationReason;
  feedback?: string;
}

/**
 * 恢复订阅输入
 */
export interface ResumeSubscriptionInput {
  plan_id?: string;
  payment_method_id?: string;
}

/**
 * 订阅变更预览
 */
export interface SubscriptionChangePreview {
  /** 当前计划 */
  currentPlan: Plan;
  /** 新计划 */
  newPlan: Plan;
  /** 是否升级 */
  isUpgrade: boolean;
  /** 金额变化（分） */
  amountDelta: number;
  /** 立即支付金额（分） */
  immediateAmount: number;
  /** 下期金额（分） */
  nextAmount: number;
  /** 生效时间 */
  effectiveAt: string;
  /** 抵扣金额（分） */
  creditAmount: number;
}

/**
 * 检查订阅是否激活
 */
export function isSubscriptionActive(subscription: Subscription): boolean {
  return subscription.status === 'active' || subscription.status === 'trialing';
}

/**
 * 检查订阅是否在试用期
 */
export function isSubscriptionTrialing(subscription: Subscription): boolean {
  return subscription.status === 'trialing';
}

/**
 * 检查订阅是否即将取消
 */
export function isSubscriptionCancelling(subscription: Subscription): boolean {
  return subscription.cancel_at_period_end;
}
