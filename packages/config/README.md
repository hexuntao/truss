
# @truss/config

Truss 共享配置与工具函数包。

## 安装

```bash
pnpm add @truss/config
```

## 功能

### 环境变量验证

```typescript
import {
  validateEnvOrThrow,
  supabaseEnvSchema,
  appEnvSchema,
  trussEnvSchema,
} from '@truss/config/env';

// 验证 Supabase 环境变量
const env = validateEnvOrThrow(supabaseEnvSchema);
console.log(env.SUPABASE_URL);

// 组合验证
import { z } from 'zod';

const myEnvSchema = z.object({
  ...supabaseEnvSchema.shape,
  ...appEnvSchema.shape,
  MY_CUSTOM_VAR: z.string(),
});

const fullEnv = validateEnvOrThrow(myEnvSchema);
```

### 工具函数

```typescript
import {
  // Result 类型
  ok, err, isOk, unwrap, map, andThen, fromPromise,
  
  // 断言
  assert, assertDefined, ensure,
  
  // 加密
  sha256, hmacSha256, randomHex, uuid, secureCompare,
  
  // 日期
  unixTimestamp, fromUnixTimestamp, addTime, formatRelative,
  
  // 字符串
  camelCase, snakeCase, kebabCase, slugify, truncate,
  
  // 对象
  deepClone, deepMerge, pick, omit, get, set,
  
  // 异步
  sleep, retry, withTimeout, parallel,
} from '@truss/config/utils';
```

### 常量

```typescript
import {
  ErrorCode,
  getHttpStatus,
  getErrorMessage,
  PAGINATION,
  CACHE,
  SECURITY,
  HEADERS,
  TABLES,
} from '@truss/config/constants';
```

### ESLint 配置

```javascript
// .eslintrc.cjs
module.exports = {
  extends: [require.resolve('@truss/config/eslint/typescript')],
};

// Next.js 项目
module.exports = {
  extends: [require.resolve('@truss/config/eslint/next')],
};
```

### TypeScript 配置

```json
// tsconfig.json
{
  "extends": "@truss/config/typescript/node"
}

// Next.js 项目
{
  "extends": "@truss/config/typescript/next"
}
```

## API 参考

详见 [API 文档](https://truss.dev/docs/packages/config).

## License

MIT