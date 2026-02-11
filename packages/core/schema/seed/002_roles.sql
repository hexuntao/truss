-- @truss/core Seed: Roles
-- 角色 seed 数据
--
-- 安全注意：
-- 1. 此 seed 必须幂等执行
-- 2. tenant_admin 角色拥有所有基础管理权限
-- 3. 实际权限分配需要在租户创建后进行
--

-- ============================================================================
-- 注意事项
-- ============================================================================
--
-- 注意：roles 表需要 tenant_id，因此这里的 seed 是"模板角色定义"
-- 实际的角色创建应该在应用代码中，根据模板为每个租户创建角色
--
-- 建议在创建租户时调用此模板创建角色：
-- INSERT INTO public.roles (tenant_id, key, name, description)
-- SELECT
--     tenants.id,
--     template.key,
--     template.name,
--     template.description
-- FROM public.tenants
-- CROSS JOIN (VALUES
--     ('tenant_admin', 'Tenant Administrator', 'Full access to all features'),
--     ('member', 'Member', 'Basic member access')
-- ) AS template(key, name, description)
-- ON CONFLICT (tenant_id, key) DO NOTHING;
--

-- ============================================================================
-- 角色模板定义（用于应用代码参考）
-- ============================================================================

/*
角色模板：

1. tenant_admin（租户管理员）
   - 拥有所有 RBAC 管理权限
   - 拥有所有租户管理权限
   - 拥有用户管理权限
   - 拥有审计日志读取权限

2. member（普通成员）
   - 基本的读取权限
   - 无管理权限

3. 自定义角色
   - 根据业务需求分配特定权限
*/

-- ============================================================================
-- 角色权限关联模板
-- ============================================================================

/*
角色权限关联模板（用于应用代码参考）：

-- tenant_admin 拥有所有权限
INSERT INTO public.role_permissions (tenant_id, role_id, permission_id)
SELECT
    roles.tenant_id,
    roles.id,
    permissions.id
FROM public.roles
CROSS JOIN public.permissions
WHERE roles.key = 'tenant_admin'
ON CONFLICT (tenant_id, role_id, permission_id) DO NOTHING;

-- member 只读权限
INSERT INTO public.role_permissions (tenant_id, role_id, permission_id)
SELECT
    roles.tenant_id,
    roles.id,
    permissions.id
FROM public.roles
JOIN public.permissions ON permissions.key LIKE '%:read'
WHERE roles.key = 'member'
ON CONFLICT (tenant_id, role_id, permission_id) DO NOTHING;
*/

-- ============================================================================
-- 平台管理员支持
-- ============================================================================

-- 如果需要平台管理员功能，可以使用 app_metadata.is_platform_admin
-- Supabase Auth Custom Claims 示例：
/*
-- 设置用户为平台管理员
UPDATE auth.users
SET raw_app_meta_data = raw_app_meta_data || '{"is_platform_admin": true}'
WHERE id = 'user-uuid';
*/

-- ============================================================================
-- 初始化 RBAC 状态
-- ============================================================================

-- 为每个租户初始化 RBAC 版本
INSERT INTO public.rbac_state (tenant_id, rbac_version)
SELECT
    id,
    uuid_generate_v4()
FROM public.tenants
ON CONFLICT (tenant_id) DO UPDATE SET
    rbac_version = public.rbac_state.rbac_version; -- 保持不变

-- ============================================================================
-- 完成
-- ============================================================================

DO $$
BEGIN
    RAISE NOTICE 'Roles seed completed';
    RAISE NOTICE 'Roles must be created per tenant - see comments above';
END;
$$;
