import type { BaseEntity } from '../utils/database.js';
import type { TenantId } from '../utils/branded.js';

/**
 * 用量类型
 */
export type UsageType =
  | 'api_calls'
  | 'storage'
  | 'bandwidth'
  | 'users'
  | 'projects'
  | 'custom';

/**
 * 用量周期
 */
export type UsagePeriod = 'hour' | 'day' | 'week' | 'month' | 'year' | 'total';

/**
 * 用量记录
 */
export interface UsageRecord {
  id: string;
  tenant_id: TenantId | string;
  feature: string;
  quantity: number;
  timestamp: string;
  metadata: Record<string, unknown> | null;
}

/**
 * 用量汇总
 */
export interface UsageSummary {
  feature: string;
  current: number;
  limit: number | null;
  percentage: number | null;
  period: UsagePeriod;
  period_start: string;
  period_end: string;
}

/**
 * 租户用量概览
 */
export interface TenantUsageOverview {
  tenant_id: string;
  period: UsagePeriod;
  period_start: string;
  period_end: string;
  items: UsageSummary[];
}

/**
 * 用量报告
 */
export interface UsageReport {
  tenant_id: string;
  generated_at: string;
  period_start: string;
  period_end: string;
  items: Array<{
    feature: string;
    total: number;
    average: number;
    peak: number;
    breakdown: Array<{
      date: string;
      value: number;
    }>;
  }>;
}

/**
 * 用量告警
 */
export interface UsageAlert {
  id: string;
  tenant_id: string;
  feature: string;
  threshold_percentage: number;
  current_percentage: number;
  triggered_at: string;
  acknowledged_at: string | null;
  notified: boolean;
}

/**
 * 创建用量告警输入
 */
export interface CreateUsageAlertInput {
  feature: string;
  threshold_percentage: number;
  notification_channels?: ('email' | 'webhook')[];
}

/**
 * 增加用量输入
 */
export interface IncrementUsageInput {
  feature: string;
  quantity?: number;
  metadata?: Record<string, unknown>;
}

/**
 * 检查用量限制
 */
export interface UsageLimitCheck {
  feature: string;
  allowed: boolean;
  current: number;
  limit: number | null;
  remaining: number | null;
  resetAt: string | null;
}
