-- ============================================================
-- @truss/core Schema Migration 00002: RLS Policies
-- ============================================================
--
-- ⚠️ 安全规则：
-- 1. 所有表必须启用 RLS
-- 2. INSERT/UPDATE 使用 WITH CHECK
-- 3. 禁止在 RLS 中使用 auth.jwt()->'user_metadata'
-- 4. audit_logs 禁止 UPDATE/DELETE
--
-- ============================================================

-- ============================================================
-- 启用 RLS
-- ============================================================
ALTER TABLE public.tenants ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.memberships ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.roles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.permissions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.role_permissions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.user_roles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.menus ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.audit_logs ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.rbac_state ENABLE ROW LEVEL SECURITY;

-- ============================================================
-- tenants 表 RLS
-- ============================================================
-- 用户只能看到自己所属的租户
CREATE POLICY tenants_select_policy ON public.tenants
  FOR SELECT
  USING (
    EXISTS (
      SELECT 1 FROM public.memberships m
      WHERE m.tenant_id = tenants.id
        AND m.user_id = auth.uid()
        AND m.status = 'active'
    )
  );

-- 仅管理员可更新（通过 authorize 函数检查）
CREATE POLICY tenants_update_policy ON public.tenants
  FOR UPDATE
  USING (
    EXISTS (
      SELECT 1 FROM public.memberships m
      WHERE m.tenant_id = tenants.id
        AND m.user_id = auth.uid()
        AND m.status = 'active'
    )
  )
  WITH CHECK (
    public.authorize(id, 'system:tenant:update')
  );

-- ============================================================
-- memberships 表 RLS
-- ============================================================
CREATE POLICY memberships_select_policy ON public.memberships
  FOR SELECT
  USING (
    user_id = auth.uid()
    OR EXISTS (
      SELECT 1 FROM public.memberships m2
      WHERE m2.tenant_id = memberships.tenant_id
        AND m2.user_id = auth.uid()
        AND m2.status = 'active'
    )
  );

CREATE POLICY memberships_insert_policy ON public.memberships
  FOR INSERT
  WITH CHECK (
    public.authorize(tenant_id, 'system:membership:add')
  );

CREATE POLICY memberships_update_policy ON public.memberships
  FOR UPDATE
  USING (
    EXISTS (
      SELECT 1 FROM public.memberships m2
      WHERE m2.tenant_id = memberships.tenant_id
        AND m2.user_id = auth.uid()
        AND m2.status = 'active'
    )
  )
  WITH CHECK (
    public.authorize(tenant_id, 'system:membership:update')
  );

CREATE POLICY memberships_delete_policy ON public.memberships
  FOR DELETE
  USING (
    public.authorize(tenant_id, 'system:membership:delete')
  );

-- ============================================================
-- roles 表 RLS
-- ============================================================
CREATE POLICY roles_select_policy ON public.roles
  FOR SELECT
  USING (
    EXISTS (
      SELECT 1 FROM public.memberships m
      WHERE m.tenant_id = roles.tenant_id
        AND m.user_id = auth.uid()
        AND m.status = 'active'
    )
  );

CREATE POLICY roles_insert_policy ON public.roles
  FOR INSERT
  WITH CHECK (
    public.authorize(tenant_id, 'system:role:add')
  );

CREATE POLICY roles_update_policy ON public.roles
  FOR UPDATE
  USING (
    EXISTS (
      SELECT 1 FROM public.memberships m
      WHERE m.tenant_id = roles.tenant_id
        AND m.user_id = auth.uid()
        AND m.status = 'active'
    )
  )
  WITH CHECK (
    public.authorize(tenant_id, 'system:role:update')
  );

CREATE POLICY roles_delete_policy ON public.roles
  FOR DELETE
  USING (
    public.authorize(tenant_id, 'system:role:delete')
    AND NOT is_system  -- 系统角色不可删除
  );

-- ============================================================
-- permissions 表 RLS（全局表，认证用户可读）
-- ============================================================
CREATE POLICY permissions_select_policy ON public.permissions
  FOR SELECT
  USING (auth.uid() IS NOT NULL);

-- permissions 的写操作仅允许 service_role 或平台管理员
-- 这里不创建 INSERT/UPDATE/DELETE policy，只能通过 service_role 操作

-- ============================================================
-- role_permissions 表 RLS
-- ============================================================
CREATE POLICY role_permissions_select_policy ON public.role_permissions
  FOR SELECT
  USING (
    EXISTS (
      SELECT 1 FROM public.roles r
      JOIN public.memberships m ON m.tenant_id = r.tenant_id
      WHERE r.id = role_permissions.role_id
        AND m.user_id = auth.uid()
        AND m.status = 'active'
    )
  );

CREATE POLICY role_permissions_insert_policy ON public.role_permissions
  FOR INSERT
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM public.roles r
      WHERE r.id = role_permissions.role_id
        AND public.authorize(r.tenant_id, 'system:role:update')
    )
  );

CREATE POLICY role_permissions_delete_policy ON public.role_permissions
  FOR DELETE
  USING (
    EXISTS (
      SELECT 1 FROM public.roles r
      WHERE r.id = role_permissions.role_id
        AND public.authorize(r.tenant_id, 'system:role:update')
    )
  );

-- ============================================================
-- user_roles 表 RLS
-- ============================================================
CREATE POLICY user_roles_select_policy ON public.user_roles
  FOR SELECT
  USING (
    user_id = auth.uid()
    OR EXISTS (
      SELECT 1 FROM public.memberships m
      WHERE m.tenant_id = user_roles.tenant_id
        AND m.user_id = auth.uid()
        AND m.status = 'active'
    )
  );

CREATE POLICY user_roles_insert_policy ON public.user_roles
  FOR INSERT
  WITH CHECK (
    public.authorize(tenant_id, 'system:user:role:add')
  );

CREATE POLICY user_roles_delete_policy ON public.user_roles
  FOR DELETE
  USING (
    public.authorize(tenant_id, 'system:user:role:delete')
  );

-- ============================================================
-- menus 表 RLS
-- ============================================================
CREATE POLICY menus_select_policy ON public.menus
  FOR SELECT
  USING (
    EXISTS (
      SELECT 1 FROM public.memberships m
      WHERE m.tenant_id = menus.tenant_id
        AND m.user_id = auth.uid()
        AND m.status = 'active'
    )
    AND (
      permission_key IS NULL
      OR public.authorize(tenant_id, permission_key)
    )
  );

CREATE POLICY menus_insert_policy ON public.menus
  FOR INSERT
  WITH CHECK (
    public.authorize(tenant_id, 'system:menu:add')
  );

CREATE POLICY menus_update_policy ON public.menus
  FOR UPDATE
  USING (
    EXISTS (
      SELECT 1 FROM public.memberships m
      WHERE m.tenant_id = menus.tenant_id
        AND m.user_id = auth.uid()
        AND m.status = 'active'
    )
  )
  WITH CHECK (
    public.authorize(tenant_id, 'system:menu:update')
  );

CREATE POLICY menus_delete_policy ON public.menus
  FOR DELETE
  USING (
    public.authorize(tenant_id, 'system:menu:delete')
  );

-- ============================================================
-- audit_logs 表 RLS（仅允许 INSERT 和受控 SELECT）
-- ============================================================
-- 允许已认证用户插入审计日志
CREATE POLICY audit_logs_insert_policy ON public.audit_logs
  FOR INSERT
  WITH CHECK (auth.uid() IS NOT NULL);

-- 仅允许有权限的用户查看审计日志
CREATE POLICY audit_logs_select_policy ON public.audit_logs
  FOR SELECT
  USING (
    tenant_id IS NULL  -- 系统级日志
    OR public.authorize(tenant_id, 'system:audit:list')
  );

-- ⚠️ 不创建 UPDATE 和 DELETE policy - 审计日志不可修改

-- ============================================================
-- rbac_state 表 RLS
-- ============================================================
CREATE POLICY rbac_state_select_policy ON public.rbac_state
  FOR SELECT
  USING (
    EXISTS (
      SELECT 1 FROM public.memberships m
      WHERE m.tenant_id = rbac_state.tenant_id
        AND m.user_id = auth.uid()
        AND m.status = 'active'
    )
  );

-- rbac_state 的更新通过触发器自动处理，不开放直接更新