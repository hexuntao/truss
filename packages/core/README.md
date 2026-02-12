
# @truss/core

企业级多租户权限管理系统基础底座

[![npm version](https://badge.fury.io/js/%40truss%2Fcore.svg)](https://www.npmjs.com/package/@truss/core)
[![TypeScript](https://img.shields.io/badge/TypeScript-5.4+-blue.svg)](https://www.typescriptlang.org/)
[![Hono](https://img.shields.io/badge/Hono-4.6+-orange.svg)](https://hono.dev/)
[![Supabase](https://img.shields.io/badge/Supabase-2.45+-green.svg)](https://supabase.com/)

---

## 📦 这个包是什么

`@truss/core` 是一个**一体化的企业级后端基础底座**，在单个 npm 包内同时交付：

| 组件 | 说明 |
|------|------|
| **Runtime** | 基于 Hono 的运行时：统一路由、认证、授权、CRUD 生成、审计、OpenAPI |
| **Schema Kit** | 数据库安全套件：Postgres migrations、RLS policies、SQL functions、seed |
| **CLI Tooling** | 工具链：schema extract / verify / lint |

### 核心特性

- ✅ **多租户隔离** - 基于 RLS 的强制数据隔离
- ✅ **RBAC 权限** - 灵活的角色-权限模型
- ✅ **安全优先** - RLS 为最终裁决，接口层仅快速失败
- ✅ **企业级审计** - 不可篡改的审计日志
- ✅ **HMAC 内部调用** - 服务间调用签名验证
- ✅ **CRUD 引擎** - 安全的 CRUD 生成器（字段白名单）
- ✅ **OpenAPI 集成** - 自动生成 API 文档
- ✅ **@supabase/ssr** - 现代 SSR 认证方案

---

## 📋 目录

- [安装](#-安装)
- [快速开始](#-快速开始)
- [标准落地流程](#-标准落地流程)
- [配置详解](#-配置详解)
- [CRUD 使用](#-crud-使用)
- [Service 层](#-service-层)
- [INTERNAL_ONLY 签名方案](#-internal_only-签名方案)
- [Service Role 治理](#-service-role-治理)
- [RLS 安全规则](#-rls-安全规则)
- [CLI 命令](#-cli-命令)
- [故障排查](#-故障排查)
- [安全最佳实践](#-安全最佳实践)

---

## 📥 安装

```bash
# 使用 pnpm（推荐）
pnpm add @truss/core

# 使用 npm
npm install @truss/core

# 使用 yarn
yarn add @truss/core
```

### 依赖要求

- Node.js >= 18.0.0
- PostgreSQL 14+ (推荐 15+ 以支持 `security_invoker`)
- Supabase 项目

### Peer Dependencies

```json
{
  "hono": ">=4.0.0",
  "zod": ">=3.20.0"
}
```

---

## 🚀 快速开始

### 基础用法

```typescript
// src/index.ts
import { serve } from '@hono/node-server';
import { createCoreApp } from '@truss/core';

const { app, start } = createCoreApp({
  supabaseUrl: process.env.SUPABASE_URL!,
  supabaseAnonKey: process.env.SUPABASE_ANON_KEY!,
  supabaseServiceRoleKey: process.env.SUPABASE_SERVICE_ROLE_KEY,
  hmac: {
    secret: process.env.INTERNAL_HMAC_SECRET!,
  },
});

// 启动应用（包含 schema 验证）
await start();

// 添加自定义路由
app.get('/api/hello', (c) => {
  return c.json({ message: 'Hello, World!' });
});

// 启动服务器
serve({ fetch: app.fetch, port: 3000 });
console.log('Server running on http://localhost:3000');
```

### 环境变量

```env
# .env
SUPABASE_URL=https://your-project.supabase.co
SUPABASE_ANON_KEY=your-anon-key
SUPABASE_SERVICE_ROLE_KEY=your-service-role-key  # 可选，用于 schema 验证
INTERNAL_HMAC_SECRET=your-32-char-minimum-secret  # 内部调用签名密钥
```

---

## 📋 标准落地流程

### 步骤 1：提取 Schema

将 `@truss/core` 内置的 SQL 资产提取到你的项目：

```bash
npx truss-core schema extract \
  --to ./supabase/migrations \
  --seed-to ./supabase/seed
```

这会复制以下文件：

```
supabase/
├── migrations/
│   ├── 00001_core_tables.sql
│   ├── 00002_rls_policies.sql
│   ├── 00003_functions.sql
│   └── 00004_triggers.sql
└── seed/
    ├── 001_permissions.sql
    └── 002_roles.sql
```

### 步骤 2：应用迁移

使用 Supabase CLI 或其他迁移工具：

```bash
# 使用 Supabase CLI
supabase db push

# 或直接执行 SQL
psql -f supabase/migrations/00001_core_tables.sql $DATABASE_URL
psql -f supabase/migrations/00002_rls_policies.sql $DATABASE_URL
psql -f supabase/migrations/00003_functions.sql $DATABASE_URL
psql -f supabase/migrations/00004_triggers.sql $DATABASE_URL

# 执行 seed
psql -f supabase/seed/001_permissions.sql $DATABASE_URL
psql -f supabase/seed/002_roles.sql $DATABASE_URL
```

### 步骤 3：验证 Schema

```bash
npx truss-core schema verify \
  --db-url https://your-project.supabase.co \
  --service-role-key your-service-role-key
```

成功输出：

```
🔍 @truss/core Schema Verify

📡 Connecting to: https://your-project.supabase.co
📋 Expected schema version: 1

──────────────────────────────────────────────────────
📊 Verification Results

Schema Version: 1
Version Status: ✅ Compatible

Checks:
  ✅ schema_version: Schema version: 1
  ✅ table_tenants: Table "tenants" exists
  ✅ table_memberships: Table "memberships" exists
  ...
  ✅ function_authorize: Function public.authorize exists

──────────────────────────────────────────────────────
✅ Schema verification PASSED
```

---

## ⚙️ 配置详解

### CoreOptions 完整配置

```typescript
import { createCoreApp, type CoreOptions } from '@truss/core';

const options: CoreOptions = {
  // ===== 必需配置 =====
  supabaseUrl: process.env.SUPABASE_URL!,
  supabaseAnonKey: process.env.SUPABASE_ANON_KEY!,

  // ===== 强烈推荐配置 =====
  // Service Role Key - 用于 schema 验证和白名单内部操作
  // ⚠️ 警告：此密钥可绕过 RLS，是最高风险资产
  supabaseServiceRoleKey: process.env.SUPABASE_SERVICE_ROLE_KEY,

  // HMAC 内部调用签名
  hmac: {
    secret: process.env.INTERNAL_HMAC_SECRET!,
    timeTolerance: 60,    // 时间戳容差（秒）
    nonceExpiry: 300,     // Nonce 过期时间（秒）
  },

  // ===== 路由配置 =====
  scopePrefixes: {
    admin: '/admin',      // 需要登录 + 权限检查
    app: '/app',          // 需要登录
    open: '/open',        // 公开接口
    webhooks: '/webhooks', // Webhook 接口
  },

  // ===== 租户配置 =====
  tenant: {
    strategy: 'header',   // 'header' | 'subdomain' | 'app_metadata' | 'membership_only'
    headerName: 'x-tenant-id',
    allowEmpty: false,
  },

  // ===== Service Role 治理 =====
  serviceRole: {
    // 允许使用 service role 的路径前缀
    allowedPathPrefixes: ['/internal'],
    // 允许使用 service role 的精确路径
    allowedPaths: ['/admin/system/migrate'],
  },

  // ===== 审计配置 =====
  audit: {
    enabled: true,
    // 额外需要脱敏的字段
    redactFields: ['credit_card', 'ssn'],
    // 默认脱敏字段（password, token, authorization 等）
  },

  // ===== 权限缓存 =====
  permissionCache: {
    enabled: false,       // 是否启用缓存
    maxAge: 30,           // 最大缓存时间（秒）= 最大撤权延迟
  },

  // ===== OpenAPI =====
  openapi: {
    enabled: true,        // 生产环境默认 false
    docsEnabled: true,    // 启用 /docs (Swagger UI)
    protectInProd: true,  // 生产环境保护
    title: 'My API',
    version: '1.0.0',
    description: 'Enterprise API',
  },

  // ===== EPS =====
  eps: {
    enabled: true,        // 生产环境默认 false
    protectInProd: true,
  },

  // ===== Session =====
  session: {
    bearerEnabled: true,  // 支持 Authorization: Bearer token
    cookieEnabled: true,  // 支持 Cookie session
  },

  // ===== Schema 验证 =====
  schemaVerify: {
    onBoot: true,         // 启动时验证（dev/test 默认开启）
    minVersion: 1,        // 最低兼容版本
  },

  // ===== CRUD 默认配置 =====
  crudDefaults: {
    maxPageSize: 100,
    defaultPageSize: 20,
    softDelete: false,
    softDeleteField: 'deleted_at',
  },

  // ===== 环境 =====
  env: 'development',     // 'development' | 'test' | 'production'
};

const { app, start } = createCoreApp(options);
```

### 生产环境默认策略

| 配置项 | 开发环境 | 生产环境 |
|--------|----------|----------|
| `openapi.enabled` | ✅ true | ❌ false |
| `openapi.docsEnabled` | ✅ true | ❌ false |
| `eps.enabled` | ✅ true | ❌ false |
| `schemaVerify.onBoot` | ✅ true | ⚠️ 可配置 |
| `audit.enabled` | ✅ true | ✅ true |

---

## 📝 CRUD 使用

### 基础 CRUD

```typescript
import { Hono } from 'hono';
import { createCrudRouter, RouteTag, createTags } from '@truss/core';

// 创建用户管理 CRUD
const userRouter = createCrudRouter({
  module: 'system',
  resource: 'user',
  tableName: 'users',
  primaryKey: 'id',

  // ⚠️ 必须配置：允许更新的字段白名单
  allowUpdateFields: ['name', 'email', 'status'],

  // 允许创建时设置的字段
  allowCreateFields: ['name', 'email', 'password'],

  // QueryOp 配置
  queryOp: {
    // 关键词搜索字段
    keyWordLikeFields: ['name', 'email'],
    // 精确匹配字段白名单
    fieldEq: ['status', 'role'],
    // 模糊匹配字段白名单
    fieldLike: ['name'],
    // 允许返回的字段（防敏感字段泄露）
    select: ['id', 'name', 'email', 'status', 'created_at'],
    // 允许排序的字段
    orderBy: ['created_at', 'name'],
    // 默认排序
    addOrderBy: [{ field: 'created_at', direction: 'desc' }],
    // 服务端强制过滤
    where: (ctx) => ({
      tenant_id: ctx.get('tenant')?.tenantId,
    }),
  },

  // 分页配置
  maxPageSize: 100,
  defaultPageSize: 20,

  // 软删除
  softDelete: true,
  softDeleteField: 'deleted_at',

  // 钩子
  beforeAdd: async (ctx, data) => {
    // 密码加密等
    return data;
  },
  afterAdd: async (ctx, result) => {
    // 发送欢迎邮件等
  },
});

// 挂载到应用
app.route('/admin/system/user', userRouter);
```

### 生成的端点

| 方法 | 路径 | 说明 |
|------|------|------|
| POST | `/admin/system/user/add` | 新增 |
| POST | `/admin/system/user/delete` | 删除 |
| POST | `/admin/system/user/update` | 更新 |
| GET | `/admin/system/user/info?id=xxx` | 详情 |
| GET | `/admin/system/user/list` | 列表 |
| GET | `/admin/system/user/page?page=1&size=20` | 分页 |

### 查询参数

```bash
# 分页
GET /admin/system/user/page?page=1&size=20

# 关键词搜索
GET /admin/system/user/page?keyword=john

# 精确匹配
GET /admin/system/user/page?status=active&role=admin

# 模糊匹配
GET /admin/system/user/page?name=john

# 字段选择
GET /admin/system/user/page?select=id,name,email

# 排序
GET /admin/system/user/page?orderBy=created_at:desc,name:asc

# 组合查询
GET /admin/system/user/page?keyword=john&status=active&page=1&size=10&orderBy=name:asc
```

### ⚠️ 安全注意事项

1. **必须配置 `allowUpdateFields`**：未配置时，update 操作会被拒绝（返回 1002）
2. **`select` 字段白名单**：防止泄露敏感字段（如 password_hash）
3. **`fieldEq/fieldLike` 白名单**：防止未授权字段过滤
4. **复杂 join/聚合**：必须使用 schema 提供的 view/rpc，不要绕过 RLS

---

## 🔧 Service 层

### 继承 BaseService

```typescript
import { BaseService, type CoreContext } from '@truss/core';

interface User {
  id: string;
  name: string;
  email: string;
  status: string;
}

class UserService extends BaseService<User> {
  protected tableName = 'users';
  protected primaryKey = 'id';
  protected allowUpdateFields = ['name', 'email', 'status'];
  protected softDeleteField = 'deleted_at';

  // 覆写新增逻辑
  async add(ctx: CoreContext, input: Partial<User>): Promise<User> {
    // 自定义逻辑
    const processed = {
      ...input,
      status: 'pending',
    };
    return super.add(ctx, processed);
  }

  // 自定义方法
  async activate(ctx: CoreContext, userId: string): Promise<User> {
    return this.update(ctx, userId, { status: 'active' });
  }

  // 调用 RPC
  async getStats(ctx: CoreContext): Promise<{ total: number }> {
    return this.rpc(ctx, 'get_user_stats', {
      tenant_id: this.getTenantId(ctx),
    });
  }
}

export const userService = new UserService();
```

### 暴露为 API (serviceApis)

```typescript
import { createServiceApis, defineServiceApi, RouteTag } from '@truss/core';
import { z } from 'zod';
import { userService } from './UserService';

const userApis = createServiceApis({
  service: userService,
  basePath: '/admin/system/user',
  apis: [
    defineServiceApi({
      method: 'activate',
      path: '/activate',
      httpMethod: 'POST',
      summary: '激活用户',
      permissionKey: 'system:user:activate',
      input: z.object({
        userId: z.string().uuid(),
      }),
      output: z.object({
        id: z.string(),
        status: z.string(),
      }),
    }),
    defineServiceApi({
      method: 'getStats',
      path: '/stats',
      httpMethod: 'GET',
      summary: '获取用户统计',
      permissionKey: 'system:user:stats',
      tags: new Set([RouteTag.AUDIT_SKIP]), // 跳过审计
    }),
  ],
});

app.route('/', userApis);
```

### ⚠️ 安全注意事项

- **严格白名单**：只有在 `apis` 中声明的方法才能被调用
- **禁止反射**：不允许通过参数动态调用任意方法
- **默认使用 asUser**：遵循 RLS，不使用 service role

---

## 🔐 INTERNAL_ONLY 签名方案

### 为什么需要 HMAC 签名

简单的 header 标记（如 `x-internal: true`）可以被伪造。企业级要求必须使用**不可伪造的签名验证**。

### 签名算法

```
签名 = HMAC-SHA256(secret, method + "\n" + path + "\n" + ts + "\n" + nonce + "\n" + bodyHash)
```

### 请求头

| Header | 说明 |
|--------|------|
| `x-internal-ts` | Unix epoch 秒时间戳 |
| `x-internal-nonce` | 随机 nonce（防重放） |
| `x-internal-sig` | HMAC-SHA256 签名（hex） |

### 服务端验证

```typescript
import { createCoreApp, RouteTag, registerRouteMeta } from '@truss/core';

const { app } = createCoreApp({
  // ...
  hmac: {
    secret: process.env.INTERNAL_HMAC_SECRET!, // >= 32 字符
    timeTolerance: 60,   // ±60 秒
    nonceExpiry: 300,    // 5 分钟内 nonce 不可重用
  },
});

// 标记为 INTERNAL_ONLY
registerRouteMeta('POST', '/internal/sync', new Set([RouteTag.INTERNAL_ONLY]));

app.post('/internal/sync', async (c) => {
  // 已通过 HMAC 验证
  const isInternal = c.get('isInternalCall'); // true
  // ...
});
```

### 客户端调用

```typescript
import { generateInternalHeaders } from '@truss/core';

const body = JSON.stringify({ data: 'sync' });
const headers = generateInternalHeaders(
  process.env.INTERNAL_HMAC_SECRET!,
  'POST',
  '/internal/sync',
  body
);

const response = await fetch('http://api.example.com/internal/sync', {
  method: 'POST',
  headers: {
    'Content-Type': 'application/json',
    ...headers,
  },
  body,
});
```

### 验证失败场景

| 场景 | 错误码 | 说明 |
|------|--------|------|
| 缺少 headers | `MISSING_HEADERS` | 缺少 ts/nonce/sig |
| 时间戳过期 | `TIMESTAMP_EXPIRED` | 超出容差范围 |
| Nonce 重放 | `NONCE_REPLAY` | 同一 nonce 二次使用 |
| 签名不匹配 | `SIGNATURE_MISMATCH` | 密钥错误或请求被篡改 |

### 高可用 Nonce 存储

默认使用进程内 LRU 缓存，生产环境建议使用 Redis：

```typescript
import { createCoreApp, type NonceStore } from '@truss/core';
import Redis from 'ioredis';

const redis = new Redis(process.env.REDIS_URL);

const redisNonceStore: NonceStore = {
  async checkAndStore(nonce: string, expirySeconds: number): Promise<boolean> {
    const key = `nonce:${nonce}`;
    const result = await redis.set(key, '1', 'EX', expirySeconds, 'NX');
    return result === 'OK';
  },
};

const { app } = createCoreApp({
  hmac: {
    secret: process.env.INTERNAL_HMAC_SECRET!,
    nonceStore: redisNonceStore,
  },
});
```

---

## 🛡️ Service Role 治理

### ⚠️ 最高风险资产

**`supabaseServiceRoleKey` 可以绕过所有 RLS 策略**，一旦泄露，攻击者可以：

- 读取任意租户的数据
- 修改/删除任意数据
- 绕过所有权限检查

### 允许使用场景

| 场景 | 说明 |
|------|------|
| Schema 验证 | 启动时检查表/函数/RLS |
| INTERNAL_ONLY + HMAC | 已验证的内部调用 |
| 白名单路径 | 明确配置的维护操作 |

### 配置白名单

```typescript
const { app } = createCoreApp({
  serviceRole: {
    // 前缀白名单
    allowedPathPrefixes: ['/internal'],
    // 精确路径白名单
    allowedPaths: ['/admin/system/migrate'],
  },
});
```

### 运行时守卫

非授权路径调用 `ctx.get('sb').asService()` 会：

1. 抛出 1003 错误
2. 记录安全审计日志
3. 包含详细的拒绝原因

```typescript
app.post('/admin/user/delete', async (c) => {
  const sb = c.get('sb');

  // ❌ 错误：普通路由不能使用 asService
  // 会抛出 1003 并记录安全审计
  const client = sb.asService();

  // ✅ 正确：使用 asUser（遵循 RLS）
  const client = sb.asUser;
});
```

### 密钥管理建议

1. **使用 Secret Manager**：AWS Secrets Manager、HashiCorp Vault、GCP Secret Manager
2. **环境变量加密**：不要明文存储在代码仓库
3. **定期轮换**：建议每 90 天轮换一次
4. **最小权限**：仅在必要的服务器上配置
5. **审计访问**：记录所有 service role 使用

---

## 🔒 RLS 安全规则

### 核心原则

> **RLS 是最终裁决，接口层仅用于快速失败**

即使接口层被绕过（如直接 SQL 访问），RLS 仍然保护数据。

### ⚠️ 禁止使用 user_metadata

```sql
-- ❌ 错误：user_metadata 可被用户更新，存在安全风险
SELECT * FROM data
WHERE tenant_id = (auth.jwt()->'user_metadata'->>'tenant_id')::uuid;

-- ✅ 正确：使用 app_metadata（仅管理员可修改）
SELECT * FROM data
WHERE tenant_id = (auth.jwt()->'app_metadata'->>'tenant_id')::uuid;

-- ✅ 推荐：基于 RBAC 表计算
SELECT * FROM data d
WHERE EXISTS (
  SELECT 1 FROM memberships m
  WHERE m.tenant_id = d.tenant_id
    AND m.user_id = auth.uid()
    AND m.status = 'active'
);
```

### View 安全

PostgreSQL 15+ 必须使用 `security_invoker`：

```sql
-- ✅ 正确：使用 security_invoker（遵循调用者权限）
CREATE VIEW public.user_summary
WITH (security_invoker = true)
AS
SELECT id, name, tenant_id
FROM users;

-- ❌ 危险：默认 security_definer 会绕过 RLS
CREATE VIEW public.user_summary AS
SELECT * FROM users;
```

### Security Definer 函数

必须严格限制：

```sql
-- 如果必须使用 SECURITY DEFINER，确保：
-- 1. 仅用于内部操作
-- 2. 有严格的输入验证
-- 3. 记录审计日志
CREATE FUNCTION internal_admin_operation(...)
RETURNS ...
LANGUAGE plpgsql
SECURITY DEFINER  -- ⚠️ 谨慎使用
SET search_path = public  -- 防止 search_path 注入
AS $$
BEGIN
  -- 验证调用者是平台管理员
  IF NOT is_platform_admin() THEN
    RAISE EXCEPTION 'Unauthorized';
  END IF;
  -- ...
END;
$$;
```

---

## 🔧 CLI 命令

### schema extract

将包内 SQL 资产提取到项目：

```bash
npx truss-core schema extract \
  --to ./supabase/migrations \
  --seed-to ./supabase/seed \
  --force  # 覆盖已存在的文件
```

### schema verify

验证数据库 schema 是否正确安装：

```bash
npx truss-core schema verify \
  --db-url https://your-project.supabase.co \
  --service-role-key your-service-role-key
```

检查项：
- ✅ schema_version 存在且兼容
- ✅ 所有必需表存在
- ✅ RLS 已启用
- ✅ authorize 函数存在
- ✅ rbac_state 表结构正确

### schema lint

静态检查 SQL 文件规范：

```bash
npx truss-core schema lint --path ./supabase/migrations
```

检查规则：
- ❌ 使用 user_metadata（安全风险）
- ⚠️ SECURITY DEFINER 函数
- ❌ 禁用 RLS
- ❌ 缺少 authorize 函数
- ❌ 缺少 core_meta 表
- ❌ 缺少 rbac_state 表

---

## 🔍 故障排查

### 1003：Schema 未安装或不兼容

**症状**：
```
CoreError: Schema verification failed
  - core_meta.schema_version not found
```

**解决**：
```bash
# 1. 提取 schema
npx truss-core schema extract --to ./supabase/migrations

# 2. 应用迁移
supabase db push

# 3. 验证
npx truss-core schema verify --db-url ...
```

### 认证 Cookie 写回失败

**症状**：Token 刷新后登录状态丢失

**原因**：`Set-Cookie` header 被覆盖而非追加

**检查**：确保使用 `@truss/core` 的 `createCookieStore`，它正确实现了多 cookie 追加：

```typescript
// ✅ 正确实现
cookieStore.setAll([
  { name: 'sb-access-token', value: '...' },
  { name: 'sb-refresh-token', value: '...' },
]); // 会追加两条 Set-Cookie，不会覆盖
```

### 权限撤销延迟

**症状**：用户权限被移除后仍能访问

**原因**：权限缓存未失效

**机制**：
1. `rbac_state.rbac_version` 在权限变更时自动递增（通过触发器）
2. 缓存携带版本戳，版本不一致立即失效
3. 最大延迟 = `permissionCache.maxAge`（默认 30 秒）

**强制刷新**：
```typescript
import { clearPermissionCache } from '@truss/core';
clearPermissionCache();
```

### HMAC 签名验证失败

**检查清单**：

| 检查项 | 说明 |
|--------|------|
| 密钥一致 | 服务端和客户端使用相同密钥 |
| 时间同步 | 服务器时间误差 < 60 秒 |
| 路径匹配 | 签名路径与实际请求路径完全一致 |
| Body 完整 | 请求体在传输中未被修改 |
| 编码一致 | JSON 序列化方式一致 |

**调试**：
```typescript
import { computeBodyHash, generateSignature } from '@truss/core';

// 检查 body hash
console.log('Body hash:', computeBodyHash(requestBody));

// 检查签名
console.log('Expected sig:', generateSignature(
  secret, method, path, timestamp, nonce, bodyHash
));
```

---

## 🛡️ 安全最佳实践

### 必须遵循

1. **RLS 为最终裁决**：接口层权限检查仅用于快速失败和用户体验
2. **禁止 user_metadata 授权**：只使用 app_metadata 或 RBAC 表
3. **HMAC 保护内部调用**：禁止简单 header 标记
4. **Service Role 白名单**：严格限制使用场景
5. **审计不可篡改**：audit_logs 禁止 UPDATE/DELETE
6. **字段白名单**：CRUD 必须配置 allowUpdateFields

### 建议遵循

1. **密钥管理**：使用 Secret Manager，定期轮换
2. **最小权限**：数据库用户只授予必要权限
3. **监控审计**：定期审查 audit_logs 和安全日志
4. **依赖更新**：保持依赖版本最新
5. **渗透测试**：定期进行安全评估

### 生产检查清单

- [ ] `supabaseServiceRoleKey` 存储在 Secret Manager
- [ ] `INTERNAL_HMAC_SECRET` >= 32 字符，高熵值
- [ ] 所有核心表 RLS 已启用
- [ ] `schemaVerify.onBoot` 已配置
- [ ] OpenAPI/EPS 生产环境已禁用或保护
- [ ] 审计日志已启用
- [ ] 错误响应不泄露敏感信息

---

## 📄 License

MIT

---

## 🤝 贡献

欢迎提交 Issue 和 Pull Request。

## 📧 支持

如有问题，请提交 GitHub Issue。
```

---

最后，创建 `packages/core/src/schema/index.ts` 用于 `@truss/core/schema` 子路径导出：

`packages/core/src/schema/index.ts`：

```typescript
/**
 * @truss/core/schema
 *
 * Schema Kit 导出
 */

export * from './version.js';
export * from './assets.js';
export * from './verify.js';
export * from './contract.js';
```

---

## ✅ 实现完成摘要

### Public Exports

```typescript
// 主入口
import { createCoreApp, bootstrapCoreApp } from '@truss/core';

// 错误处理
import { CoreError, ErrorCode, fail, validateFail, coreFail, success } from '@truss/core';

// 中间件
import {
  traceIdMiddleware,
  sessionMiddleware,
  tenantMiddleware,
  authGuardMiddleware,
  permissionGuardMiddleware,
  internalGuardMiddleware,
  auditMiddleware,
} from '@truss/core';

// 路由
import { RouteTag, createTags, derivePermissionKey, parseScope } from '@truss/core';

// CRUD
import { createCrudRouter, parseQueryOp, validateUpdateFields } from '@truss/core';

// Service
import { BaseService, createServiceApis, defineServiceApi } from '@truss/core';

// 安全
import {
  verifyHmacSignature,
  generateInternalHeaders,
  InMemoryNonceStore,
  checkServiceRoleAllowed,
} from '@truss/core';

// Schema
import {
  verifySchema,
  verifySchemaOrFail,
  getSchemaDir,
  listMigrationFiles,
} from '@truss/core';
// 或
import { ... } from '@truss/core/schema';
```

### CLI 用法

```bash
# 提取 schema
npx truss-core schema extract --to ./supabase/migrations --seed-to ./supabase/seed

# 验证 schema
npx truss-core schema verify --db-url https://xxx.supabase.co --service-role-key xxx

# 检查 schema 规范
npx truss-core schema lint
```

### 推荐命令顺序

```bash
# 1. 安装
pnpm add @truss/core

# 2. 提取 schema
npx truss-core schema extract --to ./supabase/migrations

# 3. 应用迁移
supabase db push

# 4. 验证
npx truss-core schema verify --db-url $SUPABASE_URL --service-role-key $SERVICE_ROLE_KEY

# 5. 运行测试
pnpm test

# 6. 构建
pnpm build
```

### 运行测试/构建

```bash
# 在 packages/core 目录
cd packages/core

# 安装依赖
pnpm install

# 运行测试
pnpm test

# 类型检查
pnpm check-types

# 构建
pnpm build

# 开发模式
pnpm dev
```

---

## 🎉 实现完成

至此，`@truss/core` 包的完整实现已完成，包括：

1. ✅ **Runtime（Hono 运行时）**
   - 统一路由分区与中间件链
   - 认证（@supabase/ssr）与授权
   - CRUD 引擎与 QueryOp DSL
   - Service 层与 serviceApis
   - OpenAPI 与 Swagger UI
   - 审计与统一错误码

2. ✅ **Schema Kit（数据库安全套件）**
   - 4 个 migration SQL 文件
   - 2 个 seed SQL 文件
   - 完整 RLS 策略
   - 核心函数与触发器

3. ✅ **CLI Tooling（工具链）**
   - `schema extract`
   - `schema verify`
   - `schema lint`

4. ✅ **测试**
   - permissionKey 派生测试
   - QueryOp 白名单测试
   - CookieStore 多 Set-Cookie 测试
   - HMAC 验证测试
   - Service Role 治理测试
   - Schema 契约测试

5. ✅ **README 文档**
   - 完整中文企业级使用指南
   - 所有配置项说明
   - 安全最佳实践
   - 故障排查指南