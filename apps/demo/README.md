# @truss/demo

`@truss/core` 包的最佳实践演示应用。

## 功能特性

- **createCoreApp 工厂函数** - 一键创建完整配置的 Hono 应用
- **CRUD 路由生成** - 自动生成标准 CRUD 端点
- **认证与授权** - Session + RBAC 权限系统
- **审计日志** - 自动记录所有写操作
- **OpenAPI 文档** - Swagger UI 自动生成
- **多租户支持** - 完整的租户上下文管理

## 快速开始

### 1. 安装依赖

```bash
pnpm install
```

### 2. 配置环境变量

```bash
cp .env.example .env
# 编辑 .env 文件，填入 Supabase 配置
```

### 3. 运行

```bash
# 开发模式
pnpm dev

# 生产模式
pnpm build
pnpm start
```

## 目录结构

```
src/
├── index.ts              # 主入口，createCoreApp 工厂
├── modules/
│   ├── users/
│   │   └── router.ts     # 用户模块（认证、权限演示）
│   └── orders/
│       └── router.ts     # 订单模块（业务逻辑演示）
└── openapi/
    └── swagger.ts        # Swagger UI
```

## API 端点

### 公开端点（无需认证）

| 方法 | 路径 | 说明 |
|------|------|------|
| GET | `/health` | 健康检查 |
| GET | `/docs` | Swagger UI |
| GET | `/openapi.json` | OpenAPI 3.0 文档 |

### Admin 端点（需要认证）

| 方法 | 路径 | 说明 | 权限 |
|------|------|------|------|
| GET | `/admin/users/info` | 获取当前用户 | `users:read` |
| GET | `/admin/users/permissions` | 检查权限 | `users:read` |
| GET | `/admin/users/tenant` | 获取租户信息 | `users:read` |
| POST | `/admin/users/batch` | 批量操作 | `users:write` |
| GET | `/admin/orders` | 订单列表 | `orders:read` |
| POST | `/admin/orders` | 创建订单 | `orders:create` |
| PUT | `/admin/orders/{id}/status` | 更新状态 | `orders:update` |
| GET | `/admin/orders/stats` | 订单统计 | `orders:read` |

## 代码示例

### 基本用法

```typescript
import { createCoreApp } from '@truss/core';

const { app, addModule } = createCoreApp({
  supabaseUrl: process.env.SUPABASE_URL!,
  supabaseAnonKey: process.env.SUPABASE_ANON_KEY!,
});

addModule('users', {
  tableName: 'users',
  permissionKeys: ['users:read', 'users:write'],
});
```

### 自定义路由

```typescript
import { OpenAPIHono } from '@hono/zod-openapi';
import { z } from 'zod';
import { requireAuth, requireTenant } from '@truss/core/middleware';

const myRouter = new OpenAPIHono()
  .openapi({
    method: 'get',
    path: '/my-endpoint',
    tags: ['MyTag'],
    summary: 'My endpoint',
  }, async c => {
    requireAuth(c);
    requireTenant(c);

    return c.json({
      code: 0,
      message: 'OK',
      data: { /* ... */ },
    });
  });
```

### 权限检查

```typescript
import { checkPermission } from '@truss/core/middleware';

// 检查用户是否有特定权限
const canDelete = await checkPermission(c, 'users:delete');

if (!canDelete) {
  return c.json({ code: 403, message: 'Permission denied' }, 403);
}
```

## 环境变量

| 变量 | 说明 | 必需 |
|------|------|------|
| `SUPABASE_URL` | Supabase 项目 URL | 是 |
| `SUPABASE_ANON_KEY` | Supabase Anon Key | 是 |
| `SUPABASE_SERVICE_ROLE_KEY` | Supabase Service Role Key | 否 |
| `INTERNAL_SECRET` | 内部调用 HMAC 密钥 | 否 |
| `PORT` | 服务端口 | 否（默认 3000） |

## 相关链接

- [@truss/core 文档](packages/core/README.md)
- [Supabase SSR](https://supabase.com/docs/guides/auth/server-side/typescript)
- [Hono 文档](https://hono.dev/)
- [Zod 文档](https://zod.dev/)

## License

MIT
