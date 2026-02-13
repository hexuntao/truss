import type { BaseEntity } from '../utils/database.js';
import type { InvoiceId, TenantId, SubscriptionId } from '../utils/branded.js';

/**
 * 发票状态
 */
export type InvoiceStatus =
  | 'draft'
  | 'open'
  | 'paid'
  | 'void'
  | 'uncollectible';

/**
 * 发票行项目
 */
export interface InvoiceLineItem {
  id: string;
  description: string;
  quantity: number;
  unit_amount: number;
  amount: number;
  currency: string;
  period_start: string;
  period_end: string;
  proration: boolean;
}

/**
 * 发票
 */
export interface Invoice extends BaseEntity {
  id: InvoiceId | string;
  tenant_id: TenantId | string;
  subscription_id: SubscriptionId | string | null;
  status: InvoiceStatus;
  number: string | null;
  amount_due: number;
  amount_paid: number;
  amount_remaining: number;
  currency: string;
  line_items: InvoiceLineItem[];
  subtotal: number;
  tax: number;
  total: number;
  due_date: string | null;
  paid_at: string | null;
  voided_at: string | null;
  stripe_invoice_id: string | null;
  stripe_payment_intent_id: string | null;
  invoice_pdf: string | null;
  hosted_invoice_url: string | null;
  metadata: Record<string, unknown> | null;
}

/**
 * 发票摘要
 */
export interface InvoiceSummary {
  id: string;
  number: string | null;
  status: InvoiceStatus;
  amount_due: number;
  currency: string;
  due_date: string | null;
  created_at: string;
}

/**
 * 付款方式
 */
export interface PaymentMethod {
  id: string;
  type: 'card' | 'bank_account' | 'alipay' | 'wechat_pay';
  is_default: boolean;
  card?: {
    brand: string;
    last4: string;
    exp_month: number;
    exp_year: number;
  };
  bank_account?: {
    bank_name: string;
    last4: string;
  };
  created_at: string;
}

/**
 * 创建付款方式输入
 */
export interface CreatePaymentMethodInput {
  type: 'card' | 'bank_account';
  stripe_payment_method_id?: string;
  is_default?: boolean;
}

/**
 * 付款历史
 */
export interface PaymentHistory {
  id: string;
  invoice_id: string;
  amount: number;
  currency: string;
  status: 'succeeded' | 'pending' | 'failed';
  payment_method: PaymentMethod | null;
  failure_reason: string | null;
  created_at: string;
}
