# @truss/core

企业级多租户权限管理系统基础底座。

## 概述

`@truss/core` 是一个同时交付以下三部分的 npm 包：

1. **Runtime** - Hono 运行时代码，统一路由分区、认证、授权、CRUD 生成、QueryOp DSL、Service 覆写、OpenAPI、审计、统一错误码等
2. **Schema Kit** - Supabase/Postgres migrations、RLS policies、SQL functions、seed
3. **Tooling** - CLI 工具链：schema extract / schema verify / schema lint

## 安装

```bash
pnpm add @truss/core
```

### 依赖

- Node.js >= 18.0.0
- TypeScript >= 5.0.0
- @supabase/ssr >= 0.5.0
- hono >= 4.6.0
- zod >= 3.22.0

## 快速开始

### 1. 提取 Schema

```bash
truss-core schema extract --to ./supabase/migrations --seed-to ./supabase/seed
```

### 2. 应用迁移

```bash
supabase db push
# 或
psql -f ./supabase/migrations/001_init.sql
```

### 3. 运行 Seed

```bash
psql -f ./supabase/seed/001_permissions.sql
psql -f ./supabase/seed/002_roles.sql
```

### 4. 验证 Schema

```bash
truss-core schema verify --db-url $POSTGRES_URL
```

## 核心概念

### 路由作用域（Scopes）

默认四个前缀：

| 前缀 | 默认策略 | 说明 |
|------|---------|------|
| `/open` | 无需登录 | 公开 API |
| `/webhooks` | 无需登录 | Webhook 端点 |
| `/admin` | 需要登录 + 权限 | 管理后台 |
| `/app` | 需要登录 | 应用程序 |

### 认证（AuthN）

使用 `@supabase/ssr` 的 `createServerClient` 模式：

```typescript
import { createSessionMiddleware } from '@truss/core/middleware'

const app = new Hono()
app.use('/*', createSessionMiddleware(options))
```

### 授权（AuthZ）

权限检查通过 `public.authorize(tenant_id, perm_key)` RPC 函数：

```typescript
// 权限 key 格式：module:resource:action
// 示例：users:read, orders:create, settings:update
```

### Route Tags

| Tag | 说明 |
|-----|------|
| `IGNORE_AUTH` | 跳过认证 |
| `IGNORE_TENANT` | 跳过租户检查 |
| `INTERNAL_ONLY` | 内部调用（需要 HMAC 签名） |
| `AUDIT_SKIP` | 跳过审计 |

## 配置

```typescript
import { CoreOptions } from '@truss/core'

const options: CoreOptions = {
  supabaseUrl: process.env.SUPABASE_URL!,
  supabaseAnonKey: process.env.SUPABASE_ANON_KEY!,
  supabaseServiceRoleKey: process.env.SUPABASE_SERVICE_ROLE_KEY,
  internalSecret: process.env.INTERNAL_SECRET,
  appName: 'My App',
  scopes: {
    admin: '/admin',
    app: '/app',
    open: '/open',
    webhooks: '/webhooks',
  },
  cookie: {
    enabled: true,
    headerEnabled: true,
    httpOnly: true,
    sameSite: 'lax',
  },
  tenant: {
    source: 'header',
    headerName: 'x-tenant-id',
  },
  openapi: {
    enabled: true,
    docsPath: '/docs',
    disableInProd: false,
  },
  audit: {
    enabled: true,
    redactFields: ['password', 'token', 'authorization'],
  },
}
```

## 创建应用

```typescript
import { Hono } from 'hono'
import { cors } from 'hono/cors'
import {
  CoreOptions,
  createCoreApp,
  createCrudRouter,
  createRouteMetaMiddleware,
  createSessionMiddleware,
  createAuthGuardMiddleware,
  createPermissionGuardMiddleware,
  createInternalGuardMiddleware,
  createAuditMiddleware,
  createErrorMiddleware,
} from '@truss/core'

const options: CoreOptions = {
  supabaseUrl: process.env.SUPABASE_URL!,
  supabaseAnonKey: process.env.SUPABASE_ANON_KEY!,
  supabaseServiceRoleKey: process.env.SUPABASE_SERVICE_ROLE_KEY,
  internalSecret: process.env.INTERNAL_SECRET,
  appName: 'My App',
}

const app = new Hono()

// 中间件顺序很重要
app.use('/*', createErrorMiddleware())
app.use('/*', createTraceIdMiddleware())
app.use('/*', createSessionMiddleware(options))
app.use('/*', createTenantMiddleware(options))
app.use('/*', createRouteMetaMiddleware())
app.use('/*', createInternalGuardMiddleware(options))
app.use('/*', createAuthGuardMiddleware(options))
app.use('/*', createPermissionGuardMiddleware(options))
app.use('/*', createAuditMiddleware(options))

// 添加 CRUD 路由
createCrudRouter(app, options, {
  singular: 'user',
  plural: 'users',
  tableName: 'users',
  allowFilterFields: ['id', 'name', 'email'],
  allowSelectFields: ['id', 'name', 'email', 'created_at'],
  allowUpdateFields: ['name'],
  allowInsertFields: ['name', 'email'],
})

export default app
```

## CRUD 端点

| 方法 | 路径 | 说明 |
|------|------|------|
| POST | `/{plural}/add` | 添加记录 |
| POST | `/{plural}/delete` | 删除记录 |
| POST | `/{plural}/update` | 更新记录 |
| GET | `/{plural}/info` | 单条查询 |
| GET | `/{plural}/list` | 列表查询 |
| GET | `/{plural}/page` | 分页查询 |

### QueryOp DSL

```typescript
// GET /api/users/page?page=1&size=20&keyword=test&keywordFields=name,email&orderBy=created_at:desc&select=id,name
const query = {
  page: 1,
  size: 20,
  keywordLikeFields: {
    fields: ['name', 'email'],
    keyword: 'test',
  },
  orderBy: [{ field: 'created_at', direction: 'desc' }],
  select: ['id', 'name'],
}
```

## INTERNAL_ONLY 路由

企业级内部调用签名验证：

```typescript
import { setInternalHeaders, generateInternalSignature } from '@truss/core/security'

// 客户端调用
const headers = new Headers()
setInternalHeaders(
  headers,
  process.env.INTERNAL_SECRET!,
  'POST',
  '/internal/users',
  JSON.stringify({ name: 'test' })
)
```

请求头格式：
- `x-internal-ts`: Unix 时间戳
- `x-internal-nonce`: 随机 nonce
- `x-internal-sig`: HMAC-SHA256 签名

签名算法：
```
HMAC-SHA256(secret, method + "\n" + path + "\n" + ts + "\n" + nonce + "\n" + bodyHash)
```

## Service Role 治理

`service_role` 是最高风险资产，仅限以下场景使用：

1. **Schema 验证** - 启动时验证 schema 安装状态
2. **INTERNAL_ONLY 路由** - 经过 HMAC 签名验证的管理操作
3. **白名单路径** - 明确配置的系统维护操作

默认拒绝在普通请求路径使用 `asService()`：

```typescript
// 会抛出 1003 错误
const client = getSupabaseServiceClient(c) // 在非白名单路径调用
```

### 白名单配置

```typescript
const guard = new ServiceRoleGuard({
  whitelist: [
    /^\/internal\//,
    /^\/system\//,
    '/schema/verify',
  ],
  allowInternalOnly: true,
  audit: true,
})
```

## 审计日志

默认记录 `/admin` 路径的写操作：

```typescript
interface AuditLog {
  tenant_id: UUID
  actor_user_id: UUID
  action: string      // 操作类型
  resource: string    // 资源路径
  detail: JSONB       // 请求/响应详情
  ip: INET
  ua: TEXT
  trace_id: TEXT
  created_at: TIMESTAMPTZ
}
```

敏感字段自动脱敏（默认：`password`, `token`, `authorization`, `secret`）。

## RLS 安全规则

### 禁止使用 user_metadata

```sql
-- 错误示例（安全风险）
CREATE POLICY ...
USING (
  (auth.jwt()->'user_metadata')->>'role' = 'admin'
)
```

正确做法：使用 `app_metadata` 或 RBAC 表。

### audit_logs 保护

```sql
-- 只允许 INSERT
CREATE POLICY "Anyone can insert audit logs"
  ON audit_logs FOR INSERT WITH CHECK (true);

-- 禁止 UPDATE/DELETE
CREATE POLICY "No update on audit_logs"
  ON audit_logs FOR UPDATE USING (false);
```

## Schema 版本管理

```typescript
import { CURRENT_SCHEMA_VERSION, MIN_SCHEMA_VERSION } from '@truss/core/schema/version'

console.log(CURRENT_SCHEMA_VERSION) // 1
console.log(MIN_SCHEMA_VERSION)    // 1
```

## 权限撤销策略

使用 `rbac_version` 实现权限缓存：

```sql
-- 权限变更时 bump version
UPDATE rbac_state
SET rbac_version = uuid_generate_v4()
WHERE tenant_id = 'xxx';

-- 客户端检测版本变化，自动刷新权限
```

最大撤权延迟：默认 30 秒（可配置）。

## CLI 命令

### schema extract

```bash
truss-core schema extract --to ./supabase/migrations --seed-to ./supabase/seed
```

### schema verify

```bash
truss-core schema verify --db-url $POSTGRES_URL
# 或
truss-core schema verify --supabase-url $SUPABASE_URL --supabase-key $SERVICE_ROLE_KEY
```

### schema lint

```bash
truss-core schema lint --path ./supabase
```

检查项：
- RLS 是否启用
- audit_logs 是否禁止 UPDATE/DELETE
- authorize 函数是否存在
- rbac_state 表是否存在
- core_meta 是否记录版本

## 常见故障排查

### 1003: Schema 未安装

```bash
# 验证
truss-core schema verify --db-url $POSTGRES_URL

# 修复
truss-core schema extract --to ./supabase/migrations
supabase db push
```

### 认证 Cookie 写回失败

确保配置了正确的 Cookie 选项：

```typescript
cookie: {
  httpOnly: true,
  secure: process.env.NODE_ENV === 'production',
  sameSite: 'lax',
  path: '/',
}
```

### 权限不生效

1. 检查 `rbac_state` 表是否有记录
2. 确认用户在该租户有活跃成员关系
3. 确认角色已分配权限
4. 权限撤销可能需要 30 秒生效

### INTERNAL_ONLY 路由返回 403

检查：
1. `internalSecret` 是否配置
2. 请求头是否包含 `x-internal-ts`, `x-internal-nonce`, `x-internal-sig`
3. 时间戳是否在 60 秒内
4. nonce 是否重复

## 安全最佳实践

1. **使用 Secret Manager** 管理 `service_role` 和 `internalSecret`
2. **定期轮换密钥**（建议每 90 天）
3. **监控审计日志** 异常行为
4. **最小权限原则** 配置 RLS policies
5. **禁用未使用的** INTERNAL_ONLY 路由

## API 参考

### 导出

```typescript
// Runtime
export * from '@truss/core'

// Schema
export * from '@truss/core/schema'

// CLI
import { extractCommand, verifyCommand, lintCommand } from '@truss/core/cli'
```

## License

MIT
