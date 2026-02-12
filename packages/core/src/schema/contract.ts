/**
 * Schema 契约定义
 *
 * 定义 @truss/core 对数据库 schema 的期望
 * 用于静态检查和文档生成
 */

/**
 * 表契约
 */
export interface TableContract {
  name: string;
  description: string;
  columns: ColumnContract[];
  rlsEnabled: boolean;
  rlsPolicies: RlsPolicyContract[];
}

/**
 * 列契约
 */
export interface ColumnContract {
  name: string;
  type: string;
  nullable: boolean;
  default?: string;
  description?: string;
}

/**
 * RLS Policy 契约
 */
export interface RlsPolicyContract {
  name: string;
  command: 'SELECT' | 'INSERT' | 'UPDATE' | 'DELETE' | 'ALL';
  using?: string;
  withCheck?: string;
  description?: string;
}

/**
 * 函数契约
 */
export interface FunctionContract {
  name: string;
  args: Array<{ name: string; type: string }>;
  returns: string;
  security: 'invoker' | 'definer';
  description: string;
}

/**
 * Core Schema 契约
 */
export const CORE_SCHEMA_CONTRACT = {
  tables: [
    {
      name: 'tenants',
      description: '租户表',
      rlsEnabled: true,
      columns: [
        { name: 'id', type: 'uuid', nullable: false },
        { name: 'name', type: 'text', nullable: false },
        { name: 'slug', type: 'text', nullable: false },
        { name: 'status', type: 'text', nullable: false, default: "'active'" },
        { name: 'settings', type: 'jsonb', nullable: true },
        { name: 'created_at', type: 'timestamptz', nullable: false },
        { name: 'updated_at', type: 'timestamptz', nullable: false },
      ],
      rlsPolicies: [
        {
          name: 'tenants_select_policy',
          command: 'SELECT',
          description: '成员可查看所属租户',
        },
        {
          name: 'tenants_update_policy',
          command: 'UPDATE',
          description: '租户管理员可更新',
        },
      ],
    },
    {
      name: 'memberships',
      description: '用户-租户成员关系表',
      rlsEnabled: true,
      columns: [
        { name: 'id', type: 'uuid', nullable: false },
        { name: 'tenant_id', type: 'uuid', nullable: false },
        { name: 'user_id', type: 'uuid', nullable: false },
        { name: 'status', type: 'text', nullable: false, default: "'active'" },
        { name: 'created_at', type: 'timestamptz', nullable: false },
        { name: 'updated_at', type: 'timestamptz', nullable: false },
      ],
      rlsPolicies: [
        { name: 'memberships_select_policy', command: 'SELECT' },
        { name: 'memberships_insert_policy', command: 'INSERT' },
      ],
    },
    {
      name: 'roles',
      description: '角色表',
      rlsEnabled: true,
      columns: [
        { name: 'id', type: 'uuid', nullable: false },
        { name: 'tenant_id', type: 'uuid', nullable: false },
        { name: 'key', type: 'text', nullable: false },
        { name: 'name', type: 'text', nullable: false },
        { name: 'description', type: 'text', nullable: true },
        { name: 'created_at', type: 'timestamptz', nullable: false },
        { name: 'updated_at', type: 'timestamptz', nullable: false },
      ],
      rlsPolicies: [],
    },
    {
      name: 'permissions',
      description: '权限点表',
      rlsEnabled: true,
      columns: [
        { name: 'id', type: 'uuid', nullable: false },
        { name: 'key', type: 'text', nullable: false },
        { name: 'name', type: 'text', nullable: false },
        { name: 'description', type: 'text', nullable: true },
        { name: 'module', type: 'text', nullable: true },
        { name: 'created_at', type: 'timestamptz', nullable: false },
      ],
      rlsPolicies: [],
    },
    {
      name: 'role_permissions',
      description: '角色-权限关联表',
      rlsEnabled: true,
      columns: [
        { name: 'id', type: 'uuid', nullable: false },
        { name: 'role_id', type: 'uuid', nullable: false },
        { name: 'permission_id', type: 'uuid', nullable: false },
        { name: 'created_at', type: 'timestamptz', nullable: false },
      ],
      rlsPolicies: [],
    },
    {
      name: 'user_roles',
      description: '用户-角色关联表',
      rlsEnabled: true,
      columns: [
        { name: 'id', type: 'uuid', nullable: false },
        { name: 'tenant_id', type: 'uuid', nullable: false },
        { name: 'user_id', type: 'uuid', nullable: false },
        { name: 'role_id', type: 'uuid', nullable: false },
        { name: 'created_at', type: 'timestamptz', nullable: false },
      ],
      rlsPolicies: [],
    },
    {
      name: 'menus',
      description: '菜单表',
      rlsEnabled: true,
      columns: [
        { name: 'id', type: 'uuid', nullable: false },
        { name: 'tenant_id', type: 'uuid', nullable: false },
        { name: 'parent_id', type: 'uuid', nullable: true },
        { name: 'key', type: 'text', nullable: false },
        { name: 'name', type: 'text', nullable: false },
        { name: 'path', type: 'text', nullable: true },
        { name: 'icon', type: 'text', nullable: true },
        { name: 'sort_order', type: 'integer', nullable: false, default: '0' },
        { name: 'permission_key', type: 'text', nullable: true },
        { name: 'created_at', type: 'timestamptz', nullable: false },
      ],
      rlsPolicies: [],
    },
    {
      name: 'audit_logs',
      description: '审计日志表（不可更新/删除）',
      rlsEnabled: true,
      columns: [
        { name: 'id', type: 'uuid', nullable: false },
        { name: 'tenant_id', type: 'uuid', nullable: true },
        { name: 'actor_user_id', type: 'uuid', nullable: true },
        { name: 'action', type: 'text', nullable: false },
        { name: 'resource', type: 'text', nullable: false },
        { name: 'detail', type: 'jsonb', nullable: true },
        { name: 'ip', type: 'text', nullable: true },
        { name: 'ua', type: 'text', nullable: true },
        { name: 'trace_id', type: 'text', nullable: true },
        { name: 'created_at', type: 'timestamptz', nullable: false },
      ],
      rlsPolicies: [
        {
          name: 'audit_logs_insert_policy',
          command: 'INSERT',
          description: '允许插入',
        },
        {
          name: 'audit_logs_select_policy',
          command: 'SELECT',
          description: '需权限查看',
        },
        // 禁止 UPDATE 和 DELETE
      ],
    },
    {
      name: 'core_meta',
      description: 'Core 元数据表',
      rlsEnabled: false, // 内部表，service role 访问
      columns: [
        { name: 'key', type: 'text', nullable: false },
        { name: 'value', type: 'text', nullable: false },
        { name: 'updated_at', type: 'timestamptz', nullable: false },
      ],
      rlsPolicies: [],
    },
    {
      name: 'rbac_state',
      description: 'RBAC 状态表（用于权限缓存版本控制）',
      rlsEnabled: true,
      columns: [
        { name: 'tenant_id', type: 'uuid', nullable: false },
        {
          name: 'rbac_version',
          type: 'integer',
          nullable: false,
          default: '1',
        },
        { name: 'updated_at', type: 'timestamptz', nullable: false },
      ],
      rlsPolicies: [],
    },
  ] as TableContract[],

  functions: [
    {
      name: 'authorize',
      args: [
        { name: 'req_tenant_id', type: 'uuid' },
        { name: 'req_perm_key', type: 'text' },
      ],
      returns: 'boolean',
      security: 'invoker',
      description: '检查当前用户是否在指定租户拥有指定权限',
    },
    {
      name: 'bump_rbac_version',
      args: [{ name: 'p_tenant_id', type: 'uuid' }],
      returns: 'void',
      security: 'invoker',
      description: '递增租户的 RBAC 版本号（权限变更时调用）',
    },
  ] as FunctionContract[],
};

/**
 * 导出契约用于文档和验证
 */
export function getSchemaContract(): typeof CORE_SCHEMA_CONTRACT {
  return CORE_SCHEMA_CONTRACT;
}
