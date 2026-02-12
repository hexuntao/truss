import type { ResolvedCoreOptions } from '../config/types.js';
import type { RouteMeta } from '../context/types.js';
import { RouteTag } from '../routing/tags.js';

/**
 * Service Role 使用场景
 */
export enum ServiceRoleUsage {
  /** Schema 验证（启动时） */
  SCHEMA_VERIFY = 'SCHEMA_VERIFY',
  /** 内部调用（通过 HMAC 验证） */
  INTERNAL_CALL = 'INTERNAL_CALL',
  /** 白名单路径 */
  WHITELISTED_PATH = 'WHITELISTED_PATH',
  /** 未授权使用 */
  UNAUTHORIZED = 'UNAUTHORIZED',
}

/**
 * 检查是否允许使用 Service Role
 *
 * 规则：
 * 1. Schema 验证场景（启动时）- 允许
 * 2. INTERNAL_ONLY 路由且通过 HMAC 验证 - 允许
 * 3. 白名单路径 - 允许
 * 4. 其他情况 - 拒绝
 *
 * @param options - 配置
 * @param routeMeta - 路由元数据
 * @param isInternalCall - 是否为已验证的内部调用
 * @param context - 上下文类型
 */
export function checkServiceRoleAllowed(
  options: ResolvedCoreOptions,
  routeMeta: RouteMeta | null,
  isInternalCall: boolean,
  context: 'request' | 'startup' = 'request',
): { allowed: boolean; usage: ServiceRoleUsage; reason: string } {
  // 1. 启动时的 schema 验证
  if (context === 'startup') {
    return {
      allowed: true,
      usage: ServiceRoleUsage.SCHEMA_VERIFY,
      reason: 'Schema verification during startup',
    };
  }

  // 2. INTERNAL_ONLY 且通过 HMAC 验证
  if (routeMeta?.tags.has(RouteTag.INTERNAL_ONLY) && isInternalCall) {
    return {
      allowed: true,
      usage: ServiceRoleUsage.INTERNAL_CALL,
      reason: 'Internal call with valid HMAC signature',
    };
  }

  // 3. 白名单路径检查
  const path = routeMeta?.pathTemplate ?? '';

  // 检查精确路径白名单
  if (options.serviceRole.allowedPaths.includes(path)) {
    return {
      allowed: true,
      usage: ServiceRoleUsage.WHITELISTED_PATH,
      reason: `Path "${path}" is in allowed paths whitelist`,
    };
  }

  // 检查前缀白名单
  for (const prefix of options.serviceRole.allowedPathPrefixes) {
    if (path.startsWith(prefix)) {
      return {
        allowed: true,
        usage: ServiceRoleUsage.WHITELISTED_PATH,
        reason: `Path "${path}" matches allowed prefix "${prefix}"`,
      };
    }
  }

  // 4. 默认拒绝
  return {
    allowed: false,
    usage: ServiceRoleUsage.UNAUTHORIZED,
    reason:
      'Service role access denied. Only allowed for: ' +
      '1) Schema verification, ' +
      '2) INTERNAL_ONLY paths with HMAC, ' +
      '3) Whitelisted paths',
  };
}

/**
 * Service Role 使用审计日志条目
 */
export interface ServiceRoleAuditEntry {
  timestamp: Date;
  path: string;
  allowed: boolean;
  usage: ServiceRoleUsage;
  reason: string;
  traceId?: string;
  userId?: string;
}

/**
 * 创建 Service Role 审计日志记录器
 */
export function createServiceRoleAuditor(
  onAudit?: (entry: ServiceRoleAuditEntry) => void,
): (entry: Omit<ServiceRoleAuditEntry, 'timestamp'>) => void {
  return entry => {
    const fullEntry: ServiceRoleAuditEntry = {
      ...entry,
      timestamp: new Date(),
    };

    // 默认输出到 console.warn（非授权使用）或 console.debug（授权使用）
    if (!entry.allowed) {
      console.warn('[SERVICE_ROLE_AUDIT] Unauthorized attempt:', fullEntry);
    } else {
      console.debug('[SERVICE_ROLE_AUDIT] Authorized usage:', fullEntry);
    }

    // 调用自定义处理器
    onAudit?.(fullEntry);
  };
}
