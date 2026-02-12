-- ============================================================
-- @truss/core Seed 001: Permissions
-- ============================================================
--
-- 幂等执行：INSERT ... ON CONFLICT DO NOTHING
--
-- ============================================================

-- 系统模块权限
INSERT INTO public.permissions (id, key, name, description, module) VALUES
  (uuid_generate_v4(), 'system:tenant:list', '查看租户列表', '查看所有租户', 'system'),
  (uuid_generate_v4(), 'system:tenant:info', '查看租户详情', '查看单个租户详情', 'system'),
  (uuid_generate_v4(), 'system:tenant:update', '更新租户', '更新租户信息', 'system'),
  
  (uuid_generate_v4(), 'system:membership:list', '查看成员列表', '查看租户成员', 'system'),
  (uuid_generate_v4(), 'system:membership:add', '添加成员', '添加租户成员', 'system'),
  (uuid_generate_v4(), 'system:membership:update', '更新成员', '更新成员状态', 'system'),
  (uuid_generate_v4(), 'system:membership:delete', '移除成员', '从租户移除成员', 'system'),
  
  (uuid_generate_v4(), 'system:role:list', '查看角色列表', '查看所有角色', 'system'),
  (uuid_generate_v4(), 'system:role:info', '查看角色详情', '查看角色详情', 'system'),
  (uuid_generate_v4(), 'system:role:add', '创建角色', '创建新角色', 'system'),
  (uuid_generate_v4(), 'system:role:update', '更新角色', '更新角色信息和权限', 'system'),
  (uuid_generate_v4(), 'system:role:delete', '删除角色', '删除角色', 'system'),
  
  (uuid_generate_v4(), 'system:user:list', '查看用户列表', '查看租户下的用户', 'system'),
  (uuid_generate_v4(), 'system:user:info', '查看用户详情', '查看用户详情', 'system'),
  (uuid_generate_v4(), 'system:user:role:add', '分配用户角色', '为用户分配角色', 'system'),
  (uuid_generate_v4(), 'system:user:role:delete', '移除用户角色', '移除用户的角色', 'system'),
  
  (uuid_generate_v4(), 'system:menu:list', '查看菜单列表', '查看菜单配置', 'system'),
  (uuid_generate_v4(), 'system:menu:add', '创建菜单', '创建菜单项', 'system'),
  (uuid_generate_v4(), 'system:menu:update', '更新菜单', '更新菜单配置', 'system'),
  (uuid_generate_v4(), 'system:menu:delete', '删除菜单', '删除菜单项', 'system'),
  
  (uuid_generate_v4(), 'system:audit:list', '查看审计日志', '查看操作审计记录', 'system'),
  
  (uuid_generate_v4(), 'system:permission:list', '查看权限列表', '查看所有权限点', 'system')
ON CONFLICT (key) DO NOTHING;

-- 更新 schema 版本元数据
UPDATE public.core_meta 
SET value = '1', updated_at = now() 
WHERE key = 'schema_version';