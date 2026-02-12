/**
 * 路由标签枚举
 *
 * 用于标记路由的特殊行为，中间件根据标签决定是否执行
 */
export enum RouteTag {
  /**
   * 忽略认证检查
   * 适用于公开接口，如登录、注册、健康检查
   */
  IGNORE_AUTH = 'IGNORE_AUTH',

  /**
   * 忽略租户检查
   * 适用于跨租户操作或平台级管理接口
   */
  IGNORE_TENANT = 'IGNORE_TENANT',

  /**
   * 仅限内部调用
   * 必须通过 HMAC 签名验证才能访问
   * 用于服务间调用、定时任务触发等
   */
  INTERNAL_ONLY = 'INTERNAL_ONLY',

  /**
   * 跳过审计日志
   * 用于高频读取接口或敏感操作（需谨慎使用）
   */
  AUDIT_SKIP = 'AUDIT_SKIP',

  /**
   * 需要权限检查（显式标记）
   * /admin 路由默认需要权限，此标签用于其他作用域的显式声明
   */
  REQUIRE_PERMISSION = 'REQUIRE_PERMISSION',
}

/**
 * 路由标签集合类型
 */
export type RouteTags = Set<RouteTag>;

/**
 * 创建路由标签集合
 */
export function createTags(...tags: RouteTag[]): RouteTags {
  return new Set(tags);
}

/**
 * 检查是否包含指定标签
 */
export function hasTag(tags: RouteTags | undefined, tag: RouteTag): boolean {
  return tags?.has(tag) ?? false;
}

/**
 * 检查是否包含任意一个指定标签
 */
export function hasAnyTag(
  tags: RouteTags | undefined,
  ...checkTags: RouteTag[]
): boolean {
  if (!tags) return false;
  return checkTags.some(tag => tags.has(tag));
}
