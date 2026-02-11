-- @truss/core Seed: Permissions
-- 权限 seed 数据
--
-- 安全注意：
-- 1. 此 seed 必须幂等执行（INSERT ... ON CONFLICT DO NOTHING）
-- 2. 权限 key 格式：module:resource:action
--

-- ============================================================================
-- 基础管理权限
-- ============================================================================

INSERT INTO public.permissions (key, name, description, module)
VALUES
    -- RBAC 管理
    ('rbac:permissions:read', 'View Permissions', 'View all available permissions', 'rbac'),
    ('rbac:roles:read', 'View Roles', 'View roles', 'rbac'),
    ('rbac:roles:create', 'Create Roles', 'Create new roles', 'rbac'),
    ('rbac:roles:update', 'Update Roles', 'Update existing roles', 'rbac'),
    ('rbac:roles:delete', 'Delete Roles', 'Delete roles', 'rbac'),
    ('rbac:role_permissions:manage', 'Manage Role Permissions', 'Assign/remove permissions to roles', 'rbac'),
    ('rbac:user_roles:manage', 'Manage User Roles', 'Assign/remove roles to users', 'rbac'),

    -- 租户管理
    ('tenant:read', 'View Tenant', 'View tenant information', 'tenant'),
    ('tenant:settings:read', 'View Tenant Settings', 'View tenant settings', 'tenant'),
    ('tenant:settings:update', 'Update Tenant Settings', 'Update tenant settings', 'tenant'),
    ('tenant:members:read', 'View Members', 'View tenant members', 'tenant'),
    ('tenant:members:manage', 'Manage Members', 'Invite/remove members', 'tenant'),

    -- 用户管理
    ('users:read', 'View Users', 'View user list', 'users'),
    ('users:profile:read', 'View User Profile', 'View user profiles', 'users'),
    ('users:profile:update', 'Update User Profile', 'Update own profile', 'users'),
    ('users:admin:read', 'View All Users', 'View all users (admin)', 'users'),
    ('users:admin:update', 'Manage Users', 'Manage user accounts', 'users'),

    -- 审计日志
    ('audit:logs:read', 'View Audit Logs', 'View audit logs', 'audit'),
    ('audit:logs:export', 'Export Audit Logs', 'Export audit logs', 'audit'),

    -- 系统
    ('system:info:read', 'View System Info', 'View system information', 'system'),
    ('system:health:read', 'View Health', 'View system health', 'system')
ON CONFLICT (key) DO NOTHING;

-- ============================================================================
-- CRUD 资源权限模板
-- ============================================================================

-- 示例：如果应用有 orders 资源，需要添加：
-- ('orders:read', 'Read Orders', 'Read orders', 'orders'),
-- ('orders:create', 'Create Orders', 'Create orders', 'orders'),
-- ('orders:update', 'Update Orders', 'Update orders', 'orders'),
-- ('orders:delete', 'Delete Orders', 'Delete orders', 'orders'),

-- ============================================================================
-- 完成
-- ============================================================================

DO $$
BEGIN
    RAISE NOTICE 'Permissions seed completed';
    RAUSE NOTICE 'Use this seed as template and extend with your resource permissions';
END;
$$;
