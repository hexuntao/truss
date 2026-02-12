import type { SupabaseClient } from '@supabase/supabase-js';
import { collectModulePermissions } from './register.js';

/**
 * 同步模块权限到数据库
 *
 * 将所有已注册模块的权限点同步到 permissions 表
 */
export async function syncModulePermissions(
  client: SupabaseClient,
): Promise<{ inserted: number; skipped: number }> {
  const permissions = collectModulePermissions();

  let inserted = 0;
  let skipped = 0;

  for (const perm of permissions) {
    const { error } = await client.from('permissions').upsert(
      {
        key: perm.key,
        name: perm.name,
        description: perm.description,
        module: perm.module,
      },
      { onConflict: 'key' },
    );

    if (error) {
      console.warn(`Failed to sync permission ${perm.key}:`, error);
      skipped++;
    } else {
      inserted++;
    }
  }

  return { inserted, skipped };
}

/**
 * 为租户初始化默认角色
 */
export async function initTenantRoles(
  client: SupabaseClient,
  tenantId: string,
): Promise<void> {
  // 调用数据库函数
  const { error } = await client.rpc('init_tenant_default_roles', {
    p_tenant_id: tenantId,
  });

  if (error) {
    throw new Error(`Failed to init tenant roles: ${error.message}`);
  }
}
