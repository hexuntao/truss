import type { ResolvedCoreOptions } from '../config/types.js';

/**
 * EPS (Endpoint Summary) 条目
 */
export interface EpsEntry {
  path: string;
  method: string;
  summary?: string;
  tags?: string[];
  permissionKey?: string;
  requireAuth: boolean;
  requireTenant: boolean;
}

/**
 * 从 OpenAPI 规范派生 EPS
 */
export function deriveEpsFromOpenapi(
  openApiSpec: Record<string, unknown>,
): EpsEntry[] {
  const eps: EpsEntry[] = [];

  const paths = openApiSpec.paths as
    | Record<string, Record<string, unknown>>
    | undefined;

  if (!paths) {
    return eps;
  }

  for (const [path, methods] of Object.entries(paths)) {
    for (const [method, spec] of Object.entries(methods)) {
      if (typeof spec !== 'object' || spec === null) continue;

      const operation = spec as Record<string, unknown>;

      eps.push({
        path,
        method: method.toUpperCase(),
        summary: operation.summary as string | undefined,
        tags: operation.tags as string[] | undefined,
        permissionKey: operation['x-permission-key'] as string | undefined,
        requireAuth: !operation['x-ignore-auth'],
        requireTenant: !operation['x-ignore-tenant'],
      });
    }
  }

  return eps;
}

/**
 * 生成 EPS JSON
 */
export function generateEpsJson(eps: EpsEntry[]): string {
  return JSON.stringify(
    {
      version: '1.0.0',
      generatedAt: new Date().toISOString(),
      endpoints: eps,
    },
    null,
    2,
  );
}
