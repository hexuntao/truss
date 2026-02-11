-- @truss/core Schema Migration 001
-- 企业级多租户权限管理系统核心表结构
--
-- 执行前请确认：
-- 1. 在 Supabase 项目中执行
-- 2. 使用具有 schema 修改权限的用户
-- 3. 建议在开发环境先测试
--

-- ============================================================================
-- 扩展与基础设置
-- ============================================================================

-- 启用 uuid-ossp 扩展（如果未启用）
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";

-- ============================================================================
-- 核心元数据表
-- ============================================================================

-- Core 元数据（记录 schema 版本）
CREATE TABLE IF NOT EXISTS public.core_meta (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    key TEXT UNIQUE NOT NULL,
    value TEXT NOT NULL,
    description TEXT,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- 插入初始版本
INSERT INTO public.core_meta (key, value, description)
VALUES
    ('schema_version', '1', 'Current schema version'),
    ('installed_at', NOW()::TEXT, 'Schema installation timestamp')
ON CONFLICT (key) DO UPDATE SET
    value = EXCLUDED.value,
    updated_at = NOW();

-- ============================================================================
-- 租户表
-- ============================================================================

CREATE TABLE IF NOT EXISTS public.tenants (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    name TEXT NOT NULL,
    slug TEXT UNIQUE NOT NULL,
    status TEXT DEFAULT 'active' CHECK (status IN ('active', 'suspended', 'deleted')),
    settings JSONB DEFAULT '{}',
    metadata JSONB DEFAULT '{}',
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- 索引
CREATE INDEX IF NOT EXISTS idx_tenants_slug ON public.tenants(slug);
CREATE INDEX IF NOT EXISTS idx_tenants_status ON public.tenants(status);

-- RLS
ALTER TABLE public.tenants ENABLE ROW LEVEL SECURITY;

-- 创建策略（允许租户管理员管理自己的租户）
CREATE POLICY "Users can view their tenant"
    ON public.tenants FOR SELECT
    USING (
        EXISTS (
            SELECT 1 FROM public.memberships
            WHERE memberships.tenant_id = tenants.id
            AND memberships.user_id = auth.uid()
            AND memberships.status = 'active'
        )
    );

CREATE POLICY "Tenant admins can update their tenant"
    ON public.tenants FOR UPDATE
    USING (
        EXISTS (
            SELECT 1 FROM public.memberships m
            JOIN public.user_roles ur ON m.tenant_id = ur.tenant_id AND m.user_id = ur.user_id
            JOIN public.roles r ON ur.role_id = r.id
            WHERE m.tenant_id = tenants.id
            AND m.user_id = auth.uid()
            AND m.status = 'active'
            AND r.key = 'tenant_admin'
        )
    );

-- ============================================================================
-- 成员关系表
-- ============================================================================

CREATE TABLE IF NOT EXISTS public.memberships (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    tenant_id UUID NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
    user_id UUID NOT NULL,
    status TEXT DEFAULT 'active' CHECK (status IN ('active', 'inactive', 'suspended', 'deleted')),
    metadata JSONB DEFAULT '{}',
    joined_at TIMESTAMPTZ DEFAULT NOW(),
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW(),
    UNIQUE(tenant_id, user_id)
);

-- 索引
CREATE INDEX IF NOT EXISTS idx_memberships_user_id ON public.memberships(user_id);
CREATE INDEX IF NOT EXISTS idx_memberships_tenant_id ON public.memberships(tenant_id);
CREATE INDEX IF NOT EXISTS idx_memberships_status ON public.memberships(status);
CREATE INDEX IF NOT EXISTS idx_memberships_tenant_user ON public.memberships(tenant_id, user_id);

-- RLS
ALTER TABLE public.memberships ENABLE ROW LEVEL SECURITY;

-- 用户只能查看自己的成员关系
CREATE POLICY "Users can view their own memberships"
    ON public.memberships FOR SELECT
    USING (auth.uid() = user_id);

CREATE POLICY "Admins can manage memberships"
    ON public.memberships FOR ALL
    USING (
        EXISTS (
            SELECT 1 FROM public.user_roles ur
            JOIN public.roles r ON ur.role_id = r.id
            WHERE ur.tenant_id = memberships.tenant_id
            AND ur.user_id = auth.uid()
            AND r.key = 'tenant_admin'
        )
    );

-- ============================================================================
-- 角色表
-- ============================================================================

CREATE TABLE IF NOT EXISTS public.roles (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    tenant_id UUID NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
    key TEXT NOT NULL,
    name TEXT NOT NULL,
    description TEXT,
    is_system BOOLEAN DEFAULT FALSE,
    metadata JSONB DEFAULT '{}',
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW(),
    UNIQUE(tenant_id, key)
);

-- 索引
CREATE INDEX IF NOT EXISTS idx_roles_tenant_id ON public.roles(tenant_id);
CREATE INDEX IF NOT EXISTS idx_roles_key ON public.roles(tenant_id, key);

-- RLS
ALTER TABLE public.roles ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Members can view roles"
    ON public.roles FOR SELECT
    USING (
        EXISTS (
            SELECT 1 FROM public.memberships
            WHERE memberships.tenant_id = roles.tenant_id
            AND memberships.user_id = auth.uid()
            AND memberships.status = 'active'
        )
    );

CREATE POLICY "Admins can manage roles"
    ON public.roles FOR ALL
    USING (
        EXISTS (
            SELECT 1 FROM public.user_roles ur
            JOIN public.roles r ON ur.role_id = r.id
            WHERE ur.tenant_id = roles.tenant_id
            AND ur.user_id = auth.uid()
            AND r.key = 'tenant_admin'
        )
    );

-- ============================================================================
-- 权限表
-- ============================================================================

CREATE TABLE IF NOT EXISTS public.permissions (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    key TEXT UNIQUE NOT NULL,
    name TEXT NOT NULL,
    description TEXT,
    module TEXT NOT NULL,
    metadata JSONB DEFAULT '{}',
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- 索引
CREATE INDEX IF NOT EXISTS idx_permissions_key ON public.permissions(key);
CREATE INDEX IF NOT EXISTS idx_permissions_module ON public.permissions(module);

-- RLS - 所有人可读
ALTER TABLE public.permissions ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Anyone can view permissions"
    ON public.permissions FOR SELECT
    USING (true);

-- ============================================================================
-- 角色权限关联表
-- ============================================================================

CREATE TABLE IF NOT EXISTS public.role_permissions (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    tenant_id UUID NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
    role_id UUID NOT NULL REFERENCES public.roles(id) ON DELETE CASCADE,
    permission_id UUID NOT NULL REFERENCES public.permissions(id) ON DELETE CASCADE,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    UNIQUE(tenant_id, role_id, permission_id)
);

-- 索引
CREATE INDEX IF NOT EXISTS idx_role_permissions_role_id ON public.role_permissions(role_id);
CREATE INDEX IF NOT EXISTS idx_role_permissions_permission_id ON public.role_permissions(permission_id);
CREATE INDEX IF NOT EXISTS idx_role_permissions_tenant_id ON public.role_permissions(tenant_id);

-- RLS
ALTER TABLE public.role_permissions ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Members can view role permissions"
    ON public.role_permissions FOR SELECT
    USING (
        EXISTS (
            SELECT 1 FROM public.memberships
            WHERE memberships.tenant_id = role_permissions.tenant_id
            AND memberships.user_id = auth.uid()
            AND memberships.status = 'active'
        )
    );

CREATE POLICY "Admins can manage role permissions"
    ON public.role_permissions FOR ALL
    USING (
        EXISTS (
            SELECT 1 FROM public.user_roles ur
            JOIN public.roles r ON ur.role_id = r.id
            WHERE ur.tenant_id = role_permissions.tenant_id
            AND ur.user_id = auth.uid()
            AND r.key = 'tenant_admin'
        )
    );

-- ============================================================================
-- 用户角色关联表
-- ============================================================================

CREATE TABLE IF NOT EXISTS public.user_roles (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    tenant_id UUID NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
    user_id UUID NOT NULL,
    role_id UUID NOT NULL REFERENCES public.roles(id) ON DELETE CASCADE,
    assigned_by UUID,
    assigned_at TIMESTAMPTZ DEFAULT NOW(),
    expires_at TIMESTAMPTZ,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    UNIQUE(tenant_id, user_id, role_id)
);

-- 索引
CREATE INDEX IF NOT EXISTS idx_user_roles_tenant_user ON public.user_roles(tenant_id, user_id);
CREATE INDEX IF NOT EXISTS idx_user_roles_role_id ON public.user_roles(role_id);
CREATE INDEX IF NOT EXISTS idx_user_roles_user_id ON public.user_roles(user_id);

-- RLS
ALTER TABLE public.user_roles ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can view their own roles"
    ON public.user_roles FOR SELECT
    USING (auth.uid() = user_id);

CREATE POLICY "Users can view their roles in active memberships"
    ON public.user_roles FOR SELECT
    USING (
        EXISTS (
            SELECT 1 FROM public.memberships
            WHERE memberships.tenant_id = user_roles.tenant_id
            AND memberships.user_id = auth.uid()
            AND memberships.status = 'active'
        )
    );

CREATE POLICY "Admins can manage user roles"
    ON public.user_roles FOR ALL
    USING (
        EXISTS (
            SELECT 1 FROM public.user_roles ur
            JOIN public.roles r ON ur.role_id = r.id
            WHERE ur.tenant_id = user_roles.tenant_id
            AND ur.user_id = auth.uid()
            AND r.key = 'tenant_admin'
        )
    );

-- ============================================================================
-- RBAC 状态表（用于权限缓存失效）
-- ============================================================================

CREATE TABLE IF NOT EXISTS public.rbac_state (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    tenant_id UUID NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
    rbac_version UUID NOT NULL DEFAULT uuid_generate_v4(),
    updated_at TIMESTAMPTZ DEFAULT NOW(),
    UNIQUE(tenant_id)
);

-- 索引
CREATE INDEX IF NOT EXISTS idx_rbac_state_tenant_id ON public.rbac_state(tenant_id);

-- RLS - 租户成员可读，管理员可写
ALTER TABLE public.rbac_state ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Members can view RBAC state"
    ON public.rbac_state FOR SELECT
    USING (
        EXISTS (
            SELECT 1 FROM public.memberships
            WHERE memberships.tenant_id = rbac_state.tenant_id
            AND memberships.user_id = auth.uid()
            AND memberships.status = 'active'
        )
    );

CREATE POLICY "Admins can update RBAC state"
    ON public.rbac_state FOR ALL
    USING (
        EXISTS (
            SELECT 1 FROM public.user_roles ur
            JOIN public.roles r ON ur.role_id = r.id
            WHERE ur.tenant_id = rbac_state.tenant_id
            AND ur.user_id = auth.uid()
            AND r.key = 'tenant_admin'
        )
    );

-- ============================================================================
-- 审计日志表
-- ============================================================================

CREATE TABLE IF NOT EXISTS public.audit_logs (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    tenant_id UUID REFERENCES public.tenants(id) ON DELETE SET NULL,
    actor_user_id UUID,
    action TEXT NOT NULL,
    resource TEXT NOT NULL,
    detail JSONB DEFAULT '{}',
    ip INET,
    user_agent TEXT,
    trace_id TEXT,
    created_at TIMESTAMPTZ DEFAULT NOW()
);

-- 索引
CREATE INDEX IF NOT EXISTS idx_audit_logs_tenant_created ON public.audit_logs(tenant_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_audit_logs_user_id ON public.audit_logs(actor_user_id);
CREATE INDEX IF NOT EXISTS idx_audit_logs_trace_id ON public.audit_logs(trace_id);
CREATE INDEX IF NOT EXISTS idx_audit_logs_created_at ON public.audit_logs(created_at DESC);

-- RLS - 只允许 INSERT，SELECT 需要权限
ALTER TABLE public.audit_logs ENABLE ROW LEVEL SECURITY;

-- 允许任何人插入审计日志
CREATE POLICY "Anyone can insert audit logs"
    ON public.audit_logs FOR INSERT
    WITH CHECK (true);

-- 禁止 UPDATE 和 DELETE
CREATE POLICY "No update on audit logs"
    ON public.audit_logs FOR UPDATE
    USING (false);

CREATE POLICY "No delete on audit logs"
    ON public.audit_logs FOR DELETE
    USING (false);

-- ============================================================================
-- 授权函数（关键安全函数）
-- ============================================================================

-- 授权函数 - 检查用户是否拥有指定权限
-- 返回: boolean
--
-- 安全注意：
-- 1. 仅使用 app_metadata 或 RBAC 表计算权限，禁止使用 user_metadata
-- 2. 要求用户必须是租户的活跃成员
--
CREATE OR REPLACE FUNCTION public.authorize(
    req_tenant_id UUID,
    req_perm_key TEXT
) RETURNS BOOLEAN
LANGUAGE plpgsql
STABLE
AS $$
BEGIN
    -- 检查用户是否属于该租户且状态活跃
    IF NOT EXISTS (
        SELECT 1 FROM public.memberships
        WHERE tenant_id = req_tenant_id
        AND user_id = auth.uid()
        AND status = 'active'
    ) THEN
        RETURN FALSE;
    END IF;

    -- 检查用户在该租户的任意角色是否拥有该权限
    IF EXISTS (
        SELECT 1 FROM public.user_roles ur
        JOIN public.role_permissions rp ON ur.role_id = rp.role_id
        JOIN public.permissions p ON rp.permission_id = p.id
        WHERE ur.tenant_id = req_tenant_id
        AND ur.user_id = auth.uid()
        AND (p.key = req_perm_key OR p.key = req_perm_key || ':*')
    ) THEN
        RETURN TRUE;
    END IF;

    RETURN FALSE;
END;
$$;

-- ============================================================================
-- 辅助函数
-- ============================================================================

-- 获取用户的角色列表
CREATE OR REPLACE FUNCTION public.get_user_roles(
    req_tenant_id UUID,
    req_user_id UUID DEFAULT NULL
) RETURNS SETOF TEXT
LANGUAGE plpgsql
STABLE
AS $$
BEGIN
    RETURN QUERY
    SELECT r.key
    FROM public.user_roles ur
    JOIN public.roles r ON ur.role_id = r.id
    WHERE ur.tenant_id = req_tenant_id
    AND ur.user_id = COALESCE(req_user_id, auth.uid())
    AND (ur.expires_at IS NULL OR ur.expires_at > NOW());
END;
$$;

-- 检查用户是否为租户管理员
CREATE OR REPLACE FUNCTION public.is_tenant_admin(
    req_tenant_id UUID,
    req_user_id UUID DEFAULT NULL
) RETURNS BOOLEAN
LANGUAGE plpgsql
STABLE
AS $$
BEGIN
    RETURN EXISTS (
        SELECT 1 FROM public.user_roles ur
        JOIN public.roles r ON ur.role_id = r.id
        WHERE ur.tenant_id = req_tenant_id
        AND ur.user_id = COALESCE(req_user_id, auth.uid())
        AND r.key = 'tenant_admin'
    );
END;
$$;

-- 触发器：更新 updated_at
CREATE OR REPLACE FUNCTION update_updated_at_column()
RETURNS TRIGGER AS $$
BEGIN
    NEW.updated_at = NOW();
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- 为有 updated_at 的表创建触发器
DO $$
DECLARE
    t text;
BEGIN
    FOR t IN
        SELECT table_name
        FROM information_schema.columns
        WHERE column_name = 'updated_at'
        AND table_schema = 'public'
    LOOP
        EXECUTE format('
            CREATE TRIGGER update_%I_updated_at
            BEFORE UPDATE ON %I
            FOR EACH ROW
            EXECUTE FUNCTION update_updated_at_column()
        ', t, t);
    END LOOP;
END;
$$ LANGUAGE plpgsql;

-- ============================================================================
-- 完成
-- ============================================================================

DO $$
BEGIN
    RAISE NOTICE 'Schema migration 001 completed successfully';
    RAISE NOTICE 'Key tables: tenants, memberships, roles, permissions, role_permissions, user_roles, rbac_state, audit_logs';
    RAISE NOTICE 'Key functions: authorize(req_tenant_id, req_perm_key), get_user_roles(req_tenant_id), is_tenant_admin(req_tenant_id)';
END;
$$;
