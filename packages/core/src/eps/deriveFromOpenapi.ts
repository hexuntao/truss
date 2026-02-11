/**
 * @truss/core EPS (External Procedure Signature) 生成
 *
 * 从 OpenAPI 派生 EPS 契约
 */

// 定义简化的 OpenAPIRegistry 接口
interface OpenAPIRegistry {
  generateSpec(options?: { apiVersion?: string }): { paths: Record<string, unknown> };
  register(path: string, method: string, routeConfig: unknown): void;
}

// ============================================================================
// EPS 类型定义
// ============================================================================

/**
 * EPS 方法签名
 */
export interface EpsMethod {
  /** HTTP 方法 */
  method: string;
  /** 路径 */
  path: string;
  /** 简述 */
  summary?: string;
  /** 描述 */
  description?: string;
  /** 请求参数 */
  request?: {
    query?: Record<string, { type: string; required: boolean; description?: string }>;
    body?: Record<string, { type: string; description?: string }>;
    headers?: Record<string, { type: string; required: boolean }>;
  };
  /** 响应参数 */
  response?: Record<string, { type: string; description?: string }>;
  /** 标签 */
  tags?: string[];
  /** 权限要求 */
  permissions?: string[];
}

/**
 * EPS 契约
 */
export interface EpsContract {
  /** 版本 */
  version: string;
  /** 生成时间 */
  generatedAt: string;
  /** API 列表 */
  methods: EpsMethod[];
  /** 统计 */
  stats: {
    totalMethods: number;
    byMethod: Record<string, number>;
    byTag: Record<string, number>;
  };
}

// ============================================================================
// EPS 生成器
// ============================================================================

/**
 * 从 OpenAPI 生成 EPS 契约
 */
export function deriveEpsFromOpenapi(
  registry: OpenAPIRegistry,
  options?: {
    /** 过滤标签 */
    filterTags?: string[];
    /** 过滤路径 */
    filterPaths?: string[];
    /** 排除内部路由 */
    excludeInternal?: boolean;
  }
): EpsContract {
  const spec = registry.generateSpec({});
  const paths = spec.paths || {};

  const methods: EpsMethod[] = [];
  const stats = {
    totalMethods: 0,
    byMethod: {} as Record<string, number>,
    byTag: {} as Record<string, number>,
  };

  for (const [path, pathItem] of Object.entries(paths)) {
    const httpMethods = ['get', 'post', 'put', 'patch', 'delete'];

    for (const method of httpMethods) {
      const operation = (pathItem as any)[method];
      if (!operation) continue;

      // 过滤标签
      if (options?.filterTags?.length && operation.tags) {
        const hasTag = operation.tags.some((tag: string) => options.filterTags!.includes(tag));
        if (!hasTag) continue;
      }

      // 过滤路径
      if (options?.filterPaths?.length) {
        const matches = options.filterPaths.some((p: string) => path.startsWith(p));
        if (!matches) continue;
      }

      // 排除内部路由
      if (options?.excludeInternal && operation.tags?.includes('INTERNAL_ONLY')) {
        continue;
      }

      // 提取参数
      const epsMethod: EpsMethod = {
        method: method.toUpperCase(),
        path,
        summary: operation.summary,
        description: operation.description,
        tags: operation.tags,
        permissions: operation['x-permissions'] || [],
      };

      // 提取请求参数
      if (operation.parameters?.length) {
        epsMethod.request = { query: {}, headers: {} };
        for (const param of operation.parameters) {
          const paramInfo = {
            type: param.schema?.type || 'string',
            required: param.required || false,
            description: param.description,
          };
          if (param.in === 'query') {
            epsMethod.request!.query![param.name] = paramInfo;
          } else if (param.in === 'header') {
            epsMethod.request!.headers![param.name] = paramInfo;
          }
        }
      }

      // 提取请求体
      if (operation.requestBody) {
        const content = operation.requestBody.content?.['application/json'];
        if (content?.schema) {
          epsMethod.request = epsMethod.request || {};
          epsMethod.request.body = schemaToType(content.schema);
        }
      }

      // 提取响应
      if (operation.responses?.['200']?.content?.['application/json']?.schema) {
        epsMethod.response = schemaToType(
          operation.responses['200'].content['application/json'].schema
        );
      }

      methods.push(epsMethod);

      // 统计
      stats.totalMethods++;
      const methodUpper = method.toUpperCase();
      stats.byMethod[methodUpper] = (stats.byMethod[methodUpper] || 0) + 1;

      if (operation.tags) {
        for (const tag of operation.tags) {
          stats.byTag[tag] = (stats.byTag[tag] || 0) + 1;
        }
      }
    }
  }

  return {
    version: '1.0.0',
    generatedAt: new Date().toISOString(),
    methods,
    stats,
  };
}

// ============================================================================
// 工具函数
// ============================================================================

/**
 * Schema 转 TypeScript 类型字符串
 */
function schemaToType(schema: any): Record<string, { type: string; description?: string }> {
  const result: Record<string, { type: string; description?: string }> = {};

  if (schema.$ref) {
    const refName = schema.$ref.split('/').pop();
    return { _ref: { type: refName || 'unknown' } };
  }

  if (schema.type === 'object' && schema.properties) {
    for (const [name, prop] of Object.entries(schema.properties)) {
      const propSchema = prop as any;
      result[name] = {
        type: zodTypeToTsType(propSchema.type),
        description: propSchema.description,
      };
    }
  }

  return result;
}

/**
 * Zod/JSON Schema 类型转 TypeScript 类型
 */
function zodTypeToTsType(type: string | undefined): string {
  switch (type) {
    case 'string':
      return 'string';
    case 'number':
      return 'number';
    case 'integer':
      return 'number';
    case 'boolean':
      return 'boolean';
    case 'array':
      return 'any[]';
    case 'object':
      return 'Record<string, unknown>';
    default:
      return 'unknown';
  }
}

// ============================================================================
// 输出格式
// ============================================================================

/**
 * 生成 TypeScript 接口定义
 */
export function generateTypeScriptInterfaces(eps: EpsContract): string {
  const lines: string[] = [
    '// EPS Contract TypeScript Interfaces',
    '// Generated at: ' + eps.generatedAt,
    '',
    'export interface EpsContract {',
    '  version: string',
    '  methods: EpsMethod[]',
    '  stats: {',
    '    totalMethods: number',
    '    byMethod: Record<string, number>',
    '    byTag: Record<string, number>',
    '  }',
    '}',
    '',
    'export interface EpsMethod {',
    '  method: string',
    '  path: string',
    '  summary?: string',
    '  description?: string',
    '  request?: {',
    '    query?: Record<string, { type: string; required: boolean; description?: string }>',
    '    body?: Record<string, { type: string; description?: string }>',
    '    headers?: Record<string, { type: string; required: boolean }>',
    '  }',
    '  response?: Record<string, { type: string; description?: string }>',
    '  tags?: string[]',
    '  permissions?: string[]',
    '}',
  ];

  return lines.join('\n');
}

/**
 * 生成 JSON Schema 格式
 */
export function generateJsonSchema(eps: EpsContract): object {
  return {
    $schema: 'http://json-schema.org/draft-07/schema#',
    ...eps,
  };
}

/**
 * 生成 Markdown 文档
 */
export function generateMarkdownDocs(eps: EpsContract): string {
  const lines: string[] = [
    `# EPS Contract`,
    ``,
    `**Version:** ${eps.version}`,
    `**Generated:** ${eps.generatedAt}`,
    ``,
    `## Stats`,
    ``,
    `- **Total Methods:** ${eps.stats.totalMethods}`,
    ``,
    `### By HTTP Method`,
    ``,
    Object.entries(eps.stats.byMethod)
      .map(([method, count]) => `- ${method}: ${count}`)
      .join('\n'),
    ``,
    `## Methods`,
    ``,
  ];

  for (const method of eps.methods) {
    lines.push(`### ${method.method} ${method.path}`);
    lines.push(``);
    if (method.summary) {
      lines.push(`**${method.summary}**`);
      lines.push(``);
    }
    if (method.description) {
      lines.push(method.description);
      lines.push(``);
    }
    if (method.tags?.length) {
      lines.push(`Tags: ${method.tags.join(', ')}`);
      lines.push(``);
    }
    if (method.permissions?.length) {
      lines.push(`Permissions: ${method.permissions.join(', ')}`);
      lines.push(``);
    }
  }

  return lines.join('\n');
}
