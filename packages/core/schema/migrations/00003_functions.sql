-- ============================================================
-- @truss/core Schema Migration 00003: Functions
-- ============================================================
--
-- ⚠️ 安全规则：
-- 1. 所有函数默认使用 SECURITY INVOKER（遵循调用者权限）
-- 2. SECURITY DEFINER 函数必须严格限制使用场景
-- 3. 禁止在授权逻辑中使用 user_metadata
--
-- ============================================================

-- ============================================================
-- authorize 函数：核心授权检查
-- ============================================================
-- 
-- 语义：检查当前用户（auth.uid()）是否在指定租户拥有指定权限
-- 
-- 调用方式：
--   SELECT public.authorize('tenant-uuid', 'system:role:add');
--
-- 返回：true = 有权限，false = 无权限
--
CREATE OR REPLACE FUNCTION public.authorize(
  req_tenant_id UUID,
  req_perm_key TEXT
)
RETURNS BOOLEAN
LANGUAGE plpgsql
STABLE
SECURITY INVOKER
AS $$
DECLARE
  v_user_id UUID;
  v_has_permission BOOLEAN := false;
BEGIN
  -- 获取当前用户 ID
  v_user_id := auth.uid();
  
  -- 未登录直接返回 false
  IF v_user_id IS NULL THEN
    RETURN false;
  END IF;
  
  -- 检查用户是否为该租户的活跃成员
  IF NOT EXISTS (
    SELECT 1 FROM public.memberships m
    WHERE m.tenant_id = req_tenant_id
      AND m.user_id = v_user_id
      AND m.status = 'active'
  ) THEN
    RETURN false;
  END IF;
  
  -- 检查用户在该租户的任意角色是否拥有该权限
  SELECT EXISTS (
    SELECT 1
    FROM public.user_roles ur
    JOIN public.role_permissions rp ON rp.role_id = ur.role_id
    JOIN public.permissions p ON p.id = rp.permission_id
    WHERE ur.tenant_id = req_tenant_id
      AND ur.user_id = v_user_id
      AND p.key = req_perm_key
  ) INTO v_has_permission;
  
  RETURN v_has_permission;
END;
$$;

COMMENT ON FUNCTION public.authorize(UUID, TEXT) IS 
'检查当前用户是否在指定租户拥有指定权限。
用于 RLS policies 和 permissionGuard 中间件。
⚠️ 不使用 user_metadata，仅基于 RBAC 表计算。';

-- ============================================================
-- bump_rbac_version 函数：递增 RBAC 版本
-- ============================================================
--
-- 用于权限变更时递增版本号，使缓存失效
--
CREATE OR REPLACE FUNCTION public.bump_rbac_version(
  p_tenant_id UUID
)
RETURNS VOID
LANGUAGE plpgsql
SECURITY INVOKER
AS $$
BEGIN
  INSERT INTO public.rbac_state (tenant_id, rbac_version, updated_at)
  VALUES (p_tenant_id, 1, now())
  ON CONFLICT (tenant_id) DO UPDATE
  SET rbac_version = rbac_state.rbac_version + 1,
      updated_at = now();
END;
$$;

COMMENT ON FUNCTION public.bump_rbac_version(UUID) IS 
'递增租户的 RBAC 版本号。权限变更时调用，使权限缓存失效。';

-- ============================================================
-- get_user_permissions 函数：获取用户在租户的所有权限
-- ============================================================
CREATE OR REPLACE FUNCTION public.get_user_permissions(
  p_tenant_id UUID,
  p_user_id UUID DEFAULT NULL
)
RETURNS TABLE (permission_key TEXT)
LANGUAGE plpgsql
STABLE
SECURITY INVOKER
AS $$
DECLARE
  v_user_id UUID;
BEGIN
  -- 默认使用当前用户
  v_user_id := COALESCE(p_user_id, auth.uid());
  
  IF v_user_id IS NULL THEN
    RETURN;
  END IF;
  
  RETURN QUERY
  SELECT DISTINCT p.key
  FROM public.user_roles ur
  JOIN public.role_permissions rp ON rp.role_id = ur.role_id
  JOIN public.permissions p ON p.id = rp.permission_id
  WHERE ur.tenant_id = p_tenant_id
    AND ur.user_id = v_user_id;
END;
$$;

COMMENT ON FUNCTION public.get_user_permissions(UUID, UUID) IS 
'获取用户在指定租户的所有权限点列表。';

-- ============================================================
-- get_user_menus 函数：获取用户可见的菜单树
-- ============================================================
CREATE OR REPLACE FUNCTION public.get_user_menus(
  p_tenant_id UUID
)
RETURNS TABLE (
  id UUID,
  parent_id UUID,
  key TEXT,
  name TEXT,
  path TEXT,
  icon TEXT,
  sort_order INTEGER
)
LANGUAGE plpgsql
STABLE
SECURITY INVOKER
AS $$
BEGIN
  RETURN QUERY
  SELECT 
    m.id,
    m.parent_id,
    m.key,
    m.name,
    m.path,
    m.icon,
    m.sort_order
  FROM public.menus m
  WHERE m.tenant_id = p_tenant_id
    AND m.visible = true
    AND (
      m.permission_key IS NULL
      OR public.authorize(p_tenant_id, m.permission_key)
    )
  ORDER BY m.sort_order, m.created_at;
END;
$$;

COMMENT ON FUNCTION public.get_user_menus(UUID) IS 
'获取当前用户在指定租户可见的菜单列表（已过滤权限）。';

-- ============================================================
-- is_tenant_member 函数：检查用户是否为租户成员
-- ============================================================
CREATE OR REPLACE FUNCTION public.is_tenant_member(
  p_tenant_id UUID,
  p_user_id UUID DEFAULT NULL
)
RETURNS BOOLEAN
LANGUAGE plpgsql
STABLE
SECURITY INVOKER
AS $$
DECLARE
  v_user_id UUID;
BEGIN
  v_user_id := COALESCE(p_user_id, auth.uid());
  
  IF v_user_id IS NULL THEN
    RETURN false;
  END IF;
  
  RETURN EXISTS (
    SELECT 1 FROM public.memberships m
    WHERE m.tenant_id = p_tenant_id
      AND m.user_id = v_user_id
      AND m.status = 'active'
  );
END;
$$;

COMMENT ON FUNCTION public.is_tenant_member(UUID, UUID) IS 
'检查用户是否为指定租户的活跃成员。';

-- ============================================================
-- check_rls_enabled 函数：检查表的 RLS 状态（用于 schema verify）
-- ============================================================
CREATE OR REPLACE FUNCTION public.check_rls_enabled(
  table_names TEXT[]
)
RETURNS TABLE (
  table_name TEXT,
  rls_enabled BOOLEAN
)
LANGUAGE plpgsql
STABLE
SECURITY INVOKER
AS $$
BEGIN
  RETURN QUERY
  SELECT 
    c.relname::TEXT,
    c.relrowsecurity
  FROM pg_class c
  JOIN pg_namespace n ON n.oid = c.relnamespace
  WHERE n.nspname = 'public'
    AND c.relname = ANY(table_names)
    AND c.relkind = 'r';
END;
$$;

COMMENT ON FUNCTION public.check_rls_enabled(TEXT[]) IS 
'检查指定表的 RLS 启用状态。用于 schema 验证。';