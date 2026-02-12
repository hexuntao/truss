import type { MiddlewareHandler } from 'hono';
import type { ResolvedCoreOptions } from '../config/types.js';
import type { CoreContextVariables, TenantContext } from '../context/types.js';
import { fail } from '../errors/helpers.js';
import { getScopePolicy } from '../routing/scopes.js';
import { RouteTag } from '../routing/tags.js';

/**
 * 租户上下文中间件
 *
 * 支持的解析策略：
 * - header: 从请求头获取（默认 x-tenant-id）
 * - subdomain: 从子域名获取
 * - app_metadata: 从 JWT app_metadata 获取
 * - membership_only: 仅从用户成员关系推断（保守模式）
 */
export function tenantMiddleware(options: ResolvedCoreOptions): MiddlewareHandler<{
  Variables: Pick<CoreContextV,
): MiddlewareHandler<{
  Variables: Pick<
    CoreContextVariables,
    'tenant' | 'session' | 'routeMeta' | 'sb'
  >;
}> {
  return async (c, next) => {
    const routeMeta = c.get('routeMeta');
    const session = c.get('session');

    // 检查是否忽略租户
    if (routeMeta?.tags.has(RouteTag.IGNORE_TENANT)) {
      c.set('tenant', null);
      await next();
      return;
    }

    // 获取作用域策略
    const policy = getScopePolicy(routeMeta?.scope ?? 'unknown');

    // 解析 tenant ID
    let tenantId: string | null = null;

    switch (options.tenant.strategy) {
      case 'header':
        tenantId = c.req.header(options.tenant.headerName) ?? null;
        break;

      case 'subdomain':
        tenantId = extractSubdomain(c.req.header('host') ?? '');
        break;

      case 'app_metadata':
        if (session.authenticated && session.jwt.app_metadata?.tenant_id) {
          tenantId = String(session.jwt.app_metadata.tenant_id);
        }
        break;

      case 'membership_only':
        // 不从请求解析，保持 null，让后续逻辑处理
        break;
    }

    // 验证 tenant 是否必须
    if (policy.requireTenant && !tenantId && !options.tenant.allowEmpty) {
      fail(
        `Tenant ID is required for ${routeMeta?.scope} routes. ` +
          `Provide it via ${options.tenant.strategy === 'header' ? `header "${options.tenant.headerName}"` : options.tenant.strategy}.`,
        { code: 'TENANT_REQUIRED' },
      );
    }

    // 验证用户是否属于该租户（如果已登录且有 tenantId）
    let tenant: TenantContext | null = null;

    if (tenantId && session.authenticated) {
      const sb = c.get('sb');

      // 查询成员关系
      const { data: membership, error } = await sb.asUser
        .from('memberships')
        .select('id, status')
        .eq('tenant_id', tenantId)
        .eq('user_id', session.userId)
        .eq('status', 'active')
        .single();

      if (error || !membership) {
        fail(`User does not have active membership in tenant "${tenantId}"`, {
          code: 'TENANT_ACCESS_DENIED',
        });
      }

      tenant = {
        tenantId,
        membershipId: membership.id,
      };
    } else if (tenantId) {
      // 未登录但有 tenantId（例如某些公开但需要 tenant 上下文的接口）
      tenant = {
        tenantId,
        membershipId: undefined,
      };
    }

    c.set('tenant', tenant);

    await next();
  };
}

/**
 * 从主机名提取子域名
 *
 * @example
 * extractSubdomain('tenant1.example.com') // 'tenant1'
 * extractSubdomain('example.com') // null
 */
function extractSubdomain(host: string): string | null {
  // 移除端口
  const hostname = host.split(':')[0];
  const parts = hostname.split('.');

  // 至少需要 subdomain.domain.tld
  if (parts.length < 3) {
    return null;
  }

  // 排除 www
  const subdomain = parts[0];
  if (subdomain === 'www') {
    return null;
  }

  return subdomain;
}
