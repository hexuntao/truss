/**
 * @truss/core Hono Context 类型扩展
 *
 * 扩展 Hono Context 以支持 truss 自定义属性
 */

import type { SupabaseClient } from '@supabase/supabase-js';
import type { CoreOptions } from '../config/types';
import type { RouteMeta } from '../middleware/routeMeta';
import type { TrussSession } from '../config/types';
import type { TrussTenant } from '../config/types';

declare module 'hono' {
  interface ContextVariableMap {
    // 追踪
    truss_trace_id: string;

    // Session
    truss_session: TrussSession | null;
    truss_cookie_store: {
      getAll(): Array<{ name: string; value: string }>;
      setAll(
        cookies: Array<{ name: string; value: string; options?: Record<string, unknown> }>
      ): void;
    };
    truss_supabase: SupabaseClient;

    // Tenant
    truss_tenant: TrussTenant | null;

    // Route Meta
    truss_route_meta: RouteMeta;

    // Options
    truss_opts: CoreOptions;

    // Service Role Guard
    truss_service_role_allowed: boolean;
    truss_service_role_reason: string;
    truss_service_role_used: boolean;

    // Internal
    truss_is_internal: boolean;
  }
}
