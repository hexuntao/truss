
# @truss/types

Truss 共享类型定义包。

## 安装

```bash
pnpm add @truss/types
```

## 使用

### 导入所有类型

```typescript
import type {
  // 实体
  User,
  Tenant,
  Membership,
  Role,
  Permission,
  Menu,
  
  // API
  ApiResponse,
  PaginatedResponse,
  QueryParams,
  
  // 认证
  Session,
  JwtPayload,
  
  // 计费
  Plan,
  Subscription,
  Invoice,
  
  // 审计
  AuditLog,
  
  // 配置
  TrussConfig,
} from '@truss/types';
```

### 按模块导入

```typescript
// 实体类型
import type { User, Tenant, Role } from '@truss/types/entities';

// API 类型
import type { ApiResponse, PaginatedResponse } from '@truss/types/api';

// 认证类型
import type { Session, isAuthenticated } from '@truss/types/auth';

// 计费类型
import type { Plan, Subscription } from '@truss/types/billing';

// 审计类型
import type { AuditLog, AuditAction } from '@truss/types/audit';

// 工具类型
import type { Brand, Prettify, DeepPartial } from '@truss/types/utils';
```

### 品牌类型

```typescript
import { UserId, TenantId, createUserId, createTenantId } from '@truss/types';

// 创建类型安全的 ID
const userId = createUserId('user-123');
const tenantId = createTenantId('tenant-456');

// 类型不兼容，编译时报错
// getTenant(userId); // Error!
```

### 工具类型

```typescript
import type { Prettify, DeepPartial, PartialBy } from '@truss/types/utils';

// 使交叉类型更易读
type Combined = Prettify<{ a: string } & { b: number }>;

// 深度可选
type DeepOptional = DeepPartial<{ a: { b: { c: string } } }>;

// 部分可选
type UserUpdate = PartialBy<User, 'name' | 'avatar'>;
```

## 类型分类

### 实体类型 (`/entities`)

- `User` - 用户
- `Tenant` - 租户
- `Membership` - 成员关系
- `Role` - 角色
- `Permission` - 权限
- `Menu` - 菜单

### API 类型 (`/api`)

- `ApiResponse<T>` - 基础响应
- `PaginatedResponse<T>` - 分页响应
- `QueryParams` - 查询参数
- `ValidationError` - 验证错误

### 认证类型 (`/auth`)

- `Session` - 会话
- `JwtPayload` - JWT 载荷
- `AuthResponse` - 认证响应

### 计费类型 (`/billing`)

- `Plan` - 计划
- `Subscription` - 订阅
- `Invoice` - 发票
- `UsageRecord` - 用量记录

### 审计类型 (`/audit`)

- `AuditLog` - 审计日志
- `AuditAction` - 审计操作
- `AuditLogDetail` - 日志详情

### 工具类型 (`/utils`)

- `Brand<T, B>` - 品牌类型
- `Prettify<T>` - 美化类型
- `DeepPartial<T>` - 深度可选
- `DeepReadonly<T>` - 深度只读
- `Merge<T, U>` - 合并类型

## License

MIT
