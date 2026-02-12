-- ============================================================
-- @truss/core Seed 002: Default Roles (Template)
-- ============================================================
--
-- 注意：此 seed 提供角色模板，实际角色需要在租户创建后初始化
-- 可以在应用层调用此逻辑，或通过触发器自动创建
--
-- ============================================================

-- 创建系统默认角色的函数（在新租户创建时调用）
CREATE OR REPLACE FUNCTION public.init_tenant_default_roles(p_tenant_id UUID)
RETURNS VOID
LANGUAGE plpgsql
SECURITY INVOKER
AS $$
DECLARE
  v_admin_role_id UUID;
  v_perm RECORD;
BEGIN
  -- 创建租户管理员角色
  INSERT INTO public.roles (id, tenant_id, key, name, description, is_system)
  VALUES (
    uuid_generate_v4(),
    p_tenant_id,
    'tenant_admin',
    '租户管理员',
    '拥有租户内的所有管理权限',
    true
  )
  ON CONFLICT (tenant_id, key) DO NOTHING
  RETURNING id INTO v_admin_role_id;
  
  -- 如果角色已存在，获取其 ID
  IF v_admin_role_id IS NULL THEN
    SELECT id INTO v_admin_role_id
    FROM public.roles
    WHERE tenant_id = p_tenant_id AND key = 'tenant_admin';
  END IF;
  
  -- 为管理员角色分配所有系统权限
  IF v_admin_role_id IS NOT NULL THEN
    FOR v_perm IN 
      SELECT id FROM public.permissions WHERE module = 'system'
    LOOP
      INSERT INTO public.role_permissions (role_id, permission_id)
      VALUES (v_admin_role_id, v_perm.id)
      ON CONFLICT (role_id, permission_id) DO NOTHING;
    END LOOP;
  END IF;
  
  -- 创建普通成员角色（可选）
  INSERT INTO public.roles (tenant_id, key, name, description, is_system)
  VALUES (
    p_tenant_id,
    'member',
    '普通成员',
    '基础访问权限',
    true
  )
  ON CONFLICT (tenant_id, key) DO NOTHING;
END;
$$;

COMMENT ON FUNCTION public.init_tenant_default_roles(UUID) IS 
'为新租户初始化默认角色。可在应用层或触发器中调用。';

-- 更新租户初始化触发器，包含角色初始化
CREATE OR REPLACE FUNCTION public.trigger_init_tenant()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY INVOKER
AS $$
BEGIN
  -- 初始化 rbac_state
  INSERT INTO public.rbac_state (tenant_id, rbac_version, updated_at)
  VALUES (NEW.id, 1, now())
  ON CONFLICT (tenant_id) DO NOTHING;
  
  -- 初始化默认角色
  PERFORM public.init_tenant_default_roles(NEW.id);
  
  RETURN NEW;
END;
$$;