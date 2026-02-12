-- ============================================================
-- @truss/core Schema Migration 00001: Core Tables
-- ============================================================
-- 
-- ⚠️ 安全警告：
-- 1. 禁止在 RLS 中使用 auth.jwt()->'user_metadata' 做授权依据
--    user_metadata 可被用户自行更新，存在安全风险
-- 2. 如需 claims，仅允许使用 app_metadata（raw_app_meta_data）
-- 3. service_role 一旦泄露可绕过 RLS，是最高风险资产
--
-- ============================================================

-- 启用必要的扩展
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";

-- ============================================================
-- 1. core_meta 表（内部元数据）
-- ============================================================
CREATE TABLE IF NOT EXISTS public.core_meta (
  key TEXT PRIMARY KEY,
  value TEXT NOT NULL,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

COMMENT ON TABLE public.core_meta IS '@truss/core 内部元数据表，存储 schema 版本等信息';

-- ============================================================
-- 2. tenants 表（租户）
-- ============================================================
CREATE TABLE IF NOT EXISTS public.tenants (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  name TEXT NOT NULL,
  slug TEXT NOT NULL UNIQUE,
  status TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'inactive', 'suspended')),
  settings JSONB,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_tenants_slug ON public.tenants(slug);
CREATE INDEX IF NOT EXISTS idx_tenants_status ON public.tenants(status);

COMMENT ON TABLE public.tenants IS '租户表';
COMMENT ON COLUMN public.tenants.slug IS '租户唯一标识符（用于 URL）';
COMMENT ON COLUMN public.tenants.settings IS '租户配置（JSON）';

-- ============================================================
-- 3. memberships 表（用户-租户成员关系）
-- ============================================================
CREATE TABLE IF NOT EXISTS public.memberships (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  tenant_id UUID NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  status TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'inactive', 'pending')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE(tenant_id, user_id)
);

CREATE INDEX IF NOT EXISTS idx_memberships_user_id ON public.memberships(user_id);
CREATE INDEX IF NOT EXISTS idx_memberships_tenant_id ON public.memberships(tenant_id);
CREATE INDEX IF NOT EXISTS idx_memberships_status ON public.memberships(status);

COMMENT ON TABLE public.memberships IS '用户-租户成员关系表';

-- ============================================================
-- 4. roles 表（角色）
-- ============================================================
CREATE TABLE IF NOT EXISTS public.roles (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  tenant_id UUID NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  key TEXT NOT NULL,
  name TEXT NOT NULL,
  description TEXT,
  is_system BOOLEAN NOT NULL DEFAULT false,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE(tenant_id, key)
);

CREATE INDEX IF NOT EXISTS idx_roles_tenant_id ON public.roles(tenant_id);

COMMENT ON TABLE public.roles IS '角色表';
COMMENT ON COLUMN public.roles.key IS '角色唯一键（租户内唯一）';
COMMENT ON COLUMN public.roles.is_system IS '是否为系统预置角色';

-- ============================================================
-- 5. permissions 表（权限点）
-- ============================================================
CREATE TABLE IF NOT EXISTS public.permissions (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  key TEXT NOT NULL UNIQUE,
  name TEXT NOT NULL,
  description TEXT,
  module TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_permissions_module ON public.permissions(module);

COMMENT ON TABLE public.permissions IS '权限点表（全局）';
COMMENT ON COLUMN public.permissions.key IS '权限点唯一键，格式：module:resource:action';

-- ============================================================
-- 6. role_permissions 表（角色-权限关联）
-- ============================================================
CREATE TABLE IF NOT EXISTS public.role_permissions (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  role_id UUID NOT NULL REFERENCES public.roles(id) ON DELETE CASCADE,
  permission_id UUID NOT NULL REFERENCES public.permissions(id) ON DELETE CASCADE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE(role_id, permission_id)
);

CREATE INDEX IF NOT EXISTS idx_role_permissions_role_id ON public.role_permissions(role_id);

COMMENT ON TABLE public.role_permissions IS '角色-权限关联表';

-- ============================================================
-- 7. user_roles 表（用户-角色关联）
-- ============================================================
CREATE TABLE IF NOT EXISTS public.user_roles (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  tenant_id UUID NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  role_id UUID NOT NULL REFERENCES public.roles(id) ON DELETE CASCADE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE(tenant_id, user_id, role_id)
);

CREATE INDEX IF NOT EXISTS idx_user_roles_tenant_user ON public.user_roles(tenant_id, user_id);
CREATE INDEX IF NOT EXISTS idx_user_roles_role_id ON public.user_roles(role_id);

COMMENT ON TABLE public.user_roles IS '用户-角色关联表（租户范围内）';

-- ============================================================
-- 8. menus 表（菜单）
-- ============================================================
CREATE TABLE IF NOT EXISTS public.menus (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  tenant_id UUID NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  parent_id UUID REFERENCES public.menus(id) ON DELETE CASCADE,
  key TEXT NOT NULL,
  name TEXT NOT NULL,
  path TEXT,
  icon TEXT,
  sort_order INTEGER NOT NULL DEFAULT 0,
  permission_key TEXT,
  visible BOOLEAN NOT NULL DEFAULT true,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE(tenant_id, key)
);

CREATE INDEX IF NOT EXISTS idx_menus_tenant_parent ON public.menus(tenant_id, parent_id);
CREATE INDEX IF NOT EXISTS idx_menus_sort ON public.menus(tenant_id, sort_order);

COMMENT ON TABLE public.menus IS '菜单表';
COMMENT ON COLUMN public.menus.permission_key IS '关联的权限点（用于菜单可见性控制）';

-- ============================================================
-- 9. audit_logs 表（审计日志）
-- ============================================================
CREATE TABLE IF NOT EXISTS public.audit_logs (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  tenant_id UUID REFERENCES public.tenants(id) ON DELETE SET NULL,
  actor_user_id UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  action TEXT NOT NULL,
  resource TEXT NOT NULL,
  detail JSONB,
  ip TEXT,
  ua TEXT,
  trace_id TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_audit_logs_tenant_created ON public.audit_logs(tenant_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_audit_logs_actor ON public.audit_logs(actor_user_id);
CREATE INDEX IF NOT EXISTS idx_audit_logs_action ON public.audit_logs(action);
CREATE INDEX IF NOT EXISTS idx_audit_logs_trace ON public.audit_logs(trace_id);

COMMENT ON TABLE public.audit_logs IS '审计日志表（不可更新/删除）';

-- ============================================================
-- 10. rbac_state 表（RBAC 状态，用于缓存版本控制）
-- ============================================================
CREATE TABLE IF NOT EXISTS public.rbac_state (
  tenant_id UUID PRIMARY KEY REFERENCES public.tenants(id) ON DELETE CASCADE,
  rbac_version INTEGER NOT NULL DEFAULT 1,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_rbac_state_tenant ON public.rbac_state(tenant_id);

COMMENT ON TABLE public.rbac_state IS 'RBAC 状态表，用于权限缓存版本控制';
COMMENT ON COLUMN public.rbac_state.rbac_version IS '权限版本号，权限变更时递增';

-- ============================================================
-- 记录 schema 版本
-- ============================================================
INSERT INTO public.core_meta (key, value, updated_at)
VALUES ('schema_version', '1', now())
ON CONFLICT (key) DO UPDATE SET value = '1', updated_at = now();

INSERT INTO public.core_meta (key, value, updated_at)
VALUES ('installed_at', now()::text, now())
ON CONFLICT (key) DO UPDATE SET updated_at = now();