-- ============================================================
-- @truss/core Schema Migration 00004: Triggers
-- ============================================================

-- ============================================================
-- updated_at 自动更新触发器
-- ============================================================
CREATE OR REPLACE FUNCTION public.trigger_set_updated_at()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$;

-- 为需要的表添加 updated_at 触发器
DO $$
DECLARE
  t TEXT;
  tables TEXT[] := ARRAY['tenants', 'memberships', 'roles', 'menus'];
BEGIN
  FOREACH t IN ARRAY tables
  LOOP
    EXECUTE format('
      DROP TRIGGER IF EXISTS set_updated_at ON public.%I;
      CREATE TRIGGER set_updated_at
        BEFORE UPDATE ON public.%I
        FOR EACH ROW
        EXECUTE FUNCTION public.trigger_set_updated_at();
    ', t, t);
  END LOOP;
END;
$$;

-- ============================================================
-- audit_logs 防篡改触发器
-- ============================================================
--
-- ⚠️ 企业级安全要求：审计日志不可更新或删除
--
CREATE OR REPLACE FUNCTION public.trigger_prevent_audit_modification()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
BEGIN
  RAISE EXCEPTION 'Audit logs cannot be modified or deleted. This is a security requirement.';
  RETURN NULL;
END;
$$;

DROP TRIGGER IF EXISTS prevent_audit_update ON public.audit_logs;
CREATE TRIGGER prevent_audit_update
  BEFORE UPDATE ON public.audit_logs
  FOR EACH ROW
  EXECUTE FUNCTION public.trigger_prevent_audit_modification();

DROP TRIGGER IF EXISTS prevent_audit_delete ON public.audit_logs;
CREATE TRIGGER prevent_audit_delete
  BEFORE DELETE ON public.audit_logs
  FOR EACH ROW
  EXECUTE FUNCTION public.trigger_prevent_audit_modification();

COMMENT ON FUNCTION public.trigger_prevent_audit_modification() IS 
'阻止审计日志的更新和删除操作。双重保险（配合 RLS）。';

-- ============================================================
-- RBAC 版本自动递增触发器
-- ============================================================
--
-- 当 role_permissions 或 user_roles 变更时，自动递增对应租户的 rbac_version
--
CREATE OR REPLACE FUNCTION public.trigger_bump_rbac_version()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
DECLARE
  v_tenant_id UUID;
BEGIN
  -- 根据表和操作确定 tenant_id
  IF TG_TABLE_NAME = 'user_roles' THEN
    v_tenant_id := COALESCE(NEW.tenant_id, OLD.tenant_id);
  ELSIF TG_TABLE_NAME = 'role_permissions' THEN
    -- 从 role 获取 tenant_id
    SELECT r.tenant_id INTO v_tenant_id
    FROM public.roles r
    WHERE r.id = COALESCE(NEW.role_id, OLD.role_id);
  ELSIF TG_TABLE_NAME = 'roles' THEN
    v_tenant_id := COALESCE(NEW.tenant_id, OLD.tenant_id);
  END IF;
  
  IF v_tenant_id IS NOT NULL THEN
    PERFORM public.bump_rbac_version(v_tenant_id);
  END IF;
  
  RETURN COALESCE(NEW, OLD);
END;
$$;

-- user_roles 变更触发器
DROP TRIGGER IF EXISTS bump_rbac_on_user_roles ON public.user_roles;
CREATE TRIGGER bump_rbac_on_user_roles
  AFTER INSERT OR UPDATE OR DELETE ON public.user_roles
  FOR EACH ROW
  EXECUTE FUNCTION public.trigger_bump_rbac_version();

-- role_permissions 变更触发器
DROP TRIGGER IF EXISTS bump_rbac_on_role_permissions ON public.role_permissions;
CREATE TRIGGER bump_rbac_on_role_permissions
  AFTER INSERT OR UPDATE OR DELETE ON public.role_permissions
  FOR EACH ROW
  EXECUTE FUNCTION public.trigger_bump_rbac_version();

-- roles 变更触发器（角色删除时）
DROP TRIGGER IF EXISTS bump_rbac_on_roles ON public.roles;
CREATE TRIGGER bump_rbac_on_roles
  AFTER UPDATE OR DELETE ON public.roles
  FOR EACH ROW
  EXECUTE FUNCTION public.trigger_bump_rbac_version();

COMMENT ON FUNCTION public.trigger_bump_rbac_version() IS 
'权限相关表变更时自动递增 rbac_version，使权限缓存失效。';

-- ============================================================
-- 新租户初始化触发器
-- ============================================================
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
  
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS init_tenant ON public.tenants;
CREATE TRIGGER init_tenant
  AFTER INSERT ON public.tenants
  FOR EACH ROW
  EXECUTE FUNCTION public.trigger_init_tenant();

COMMENT ON FUNCTION public.trigger_init_tenant() IS 
'新租户创建时初始化相关数据。';