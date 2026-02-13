import type {
  AuditLogId,
  TenantId,
  UserId,
  TraceId,
} from '../utils/branded.js';
import type { JsonValue } from '../utils/helpers.js';

/**
 * 审计操作类型
 */
export type AuditAction =
  // CRUD
  | 'create'
  | 'read'
  | 'update'
  | 'delete'
  // 认证
  | 'login'
  | 'logout'
  | 'login_failed'
  | 'password_reset'
  | 'password_changed'
  | 'mfa_enabled'
  | 'mfa_disabled'
  // 成员
  | 'member_invited'
  | 'member_joined'
  | 'member_removed'
  | 'member_role_changed'
  // 权限
  | 'role_created'
  | 'role_updated'
  | 'role_deleted'
  | 'permission_granted'
  | 'permission_revoked'
  // 订阅
  | 'subscription_created'
  | 'subscription_updated'
  | 'subscription_cancelled'
  | 'payment_succeeded'
  | 'payment_failed'
  // 系统
  | 'settings_changed'
  | 'export_requested'
  | 'import_completed'
  | 'api_key_created'
  | 'api_key_revoked'
  // 自定义
  | string;

/**
 * 审计资源类型
 */
export type AuditResourceType =
  | 'user'
  | 'tenant'
  | 'membership'
  | 'role'
  | 'permission'
  | 'menu'
  | 'subscription'
  | 'invoice'
  | 'api_key'
  | 'settings'
  | string;

/**
 * 审计日志详情
 */
export interface AuditLogDetail {
  /** 变更前的值 */
  before?: Record<string, unknown>;
  /** 变更后的值 */
  after?: Record<string, unknown>;
  /** 变更的字段 */
  changedFields?: string[];
  /** 请求参数（已脱敏） */
  params?: Record<string, unknown>;
  /** 响应状态 */
  responseStatus?: number;
  /** 错误信息 */
  error?: string;
  /** 额外数据 */
  [key: string]: unknown;
}

/**
 * 审计日志
 */
export interface AuditLog {
  id: AuditLogId | string;
  tenant_id: TenantId | string | null;
  actor_user_id: UserId | string | null;
  action: AuditAction;
  resource_type: AuditResourceType;
  resource_id: string | null;
  resource: string;
  detail: AuditLogDetail | null;
  ip: string | null;
  ua: string | null;
  trace_id: TraceId | string | null;
  created_at: string;
}

/**
 * 审计日志简要
 */
export interface AuditLogSummary {
  id: string;
  action: AuditAction;
  resource: string;
  actor_user_id: string | null;
  created_at: string;
}

/**
 * 审计日志查询参数
 */
export interface AuditLogQueryParams {
  tenant_id?: string;
  actor_user_id?: string;
  action?: AuditAction | AuditAction[];
  resource_type?: AuditResourceType;
  resource_id?: string;
  trace_id?: string;
  ip?: string;
  start_date?: string;
  end_date?: string;
  page?: number;
  size?: number;
}

/**
 * 审计日志统计
 */
export interface AuditLogStats {
  period: string;
  total: number;
  by_action: Record<string, number>;
  by_resource_type: Record<string, number>;
  by_user: Array<{ user_id: string; count: number }>;
}

/**
 * 创建审计日志输入
 */
export interface CreateAuditLogInput {
  tenant_id?: string;
  actor_user_id?: string;
  action: AuditAction;
  resource_type?: AuditResourceType;
  resource_id?: string;
  resource: string;
  detail?: AuditLogDetail;
  ip?: string;
  ua?: string;
  trace_id?: string;
}

/**
 * 审计日志导出格式
 */
export type AuditLogExportFormat = 'csv' | 'json' | 'xlsx';

/**
 * 审计日志导出请求
 */
export interface AuditLogExportRequest {
  format: AuditLogExportFormat;
  query: AuditLogQueryParams;
  columns?: string[];
}
