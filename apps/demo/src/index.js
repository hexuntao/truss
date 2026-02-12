/**
 * @truss/demo - Core 包最佳实践演示应用
 *
 * 展示 @truss/core 的核心功能：
 * 1. createCoreApp 工厂函数
 * 2. CRUD 路由生成
 * 3. 认证与授权
 * 4. 审计日志
 * 5. OpenAPI 文档
 */
import { createCoreApp, createCrudRouter, createCrudResource } from '@truss/core';
import { usersRouter } from './modules/users/router';
import { ordersRouter } from './modules/orders/router';
// ============================================================================
// 环境变量配置
// ============================================================================
const SUPABASE_URL = process.env.SUPABASE_URL || 'https://your-project.supabase.co';
const SUPABASE_ANON_KEY = process.env.SUPABASE_ANON_KEY || 'your-anon-key';
const SUPABASE_SERVICE_ROLE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY || 'your-service-role-key';
const INTERNAL_SECRET = process.env.INTERNAL_SECRET || 'your-internal-secret';
const PORT = parseInt(process.env.PORT || '3000', 10);
// ============================================================================
// 创建 Core App
// ============================================================================
const { app, addModule } = createCoreApp({
    supabaseUrl: SUPABASE_URL,
    supabaseAnonKey: SUPABASE_ANON_KEY,
    supabaseServiceRoleKey: SUPABASE_SERVICE_ROLE_KEY,
    internalSecret: INTERNAL_SECRET,
    cors: {
        origins: ['http://localhost:3000', 'http://localhost:5173'],
        credentials: true,
        maxAge: 86400,
    },
});
// ============================================================================
// 注册模块
// ============================================================================
// 注册 Users 模块
addModule('users', {
    tableName: 'users',
    permissionKeys: [
        'users:read',
        'users:write',
        'users:delete',
        'users:manage',
    ],
    serviceMethods: {
        profile: async (c) => {
            const session = c.get('truss_session');
            const tenant = c.get('truss_tenant');
            return {
                code: 0,
                message: 'OK',
                data: {
                    userId: session?.userId,
                    tenantId: tenant?.id,
                    timestamp: new Date().toISOString(),
                },
            };
        },
    },
});
// 注册 Orders 模块
addModule('orders', {
    tableName: 'orders',
    permissionKeys: [
        'orders:read',
        'orders:create',
        'orders:update',
        'orders:delete',
    ],
    serviceMethods: {
        stats: async (c) => {
            try {
                const tenant = c.get('truss_tenant');
                if (!tenant) {
                    return { code: 1001, message: 'Tenant required' };
                }
                return {
                    code: 0,
                    message: 'OK',
                    data: {
                        tenantId: tenant.id,
                        totalOrders: 0,
                        pendingOrders: 0,
                        completedOrders: 0,
                    },
                };
            }
            catch {
                return { code: 1003, message: 'Failed to get stats' };
            }
        },
    },
});
// 挂载自定义路由
app.route('/admin/users', usersRouter);
app.route('/admin/orders', ordersRouter);
// ============================================================================
// 演示：自动生成 CRUD 路由
// ============================================================================
// createCrudRouter 会自动生成以下 6 个标准 CRUD 端点：
// - POST /items/add    → 添加
// - POST /items/delete → 删除
// - POST /items/update  → 更新
// - GET  /items/info    → 单条查询
// - GET  /items/list    → 列表查询
// - GET  /items/page    → 分页查询
// 演示：items 资源的 CRUD 路由
const itemsResource = createCrudResource('item', 'items', {
    allowInsertFields: ['name', 'description', 'category', 'price'],
    allowUpdateFields: ['name', 'description', 'category', 'price'],
    allowSelectFields: ['id', 'name', 'description', 'category', 'price', 'created_at'],
    allowFilterFields: ['id', 'name', 'category', 'created_at'],
    allowSortFields: ['id', 'name', 'price', 'created_at'],
    tenantField: 'tenant_id',
});
createCrudRouter(app, {
    supabaseUrl: SUPABASE_URL,
    supabaseAnonKey: SUPABASE_ANON_KEY,
    supabaseServiceRoleKey: SUPABASE_SERVICE_ROLE_KEY,
    internalSecret: INTERNAL_SECRET,
    appName: 'truss-demo',
}, itemsResource);
// 演示：products 资源的 CRUD 路由（使用简化的配置）
createCrudRouter(app, {
    supabaseUrl: SUPABASE_URL,
    supabaseAnonKey: SUPABASE_ANON_KEY,
    supabaseServiceRoleKey: SUPABASE_SERVICE_ROLE_KEY,
    internalSecret: INTERNAL_SECRET,
    appName: 'truss-demo',
}, createCrudResource('product', 'products', {
    allowInsertFields: ['title', 'sku', 'stock', 'price'],
    allowUpdateFields: ['title', 'stock', 'price'],
    allowSelectFields: ['id', 'title', 'sku', 'stock', 'price'],
}));
// ============================================================================
// OpenAPI 文档
// ============================================================================
app.get('/openapi.json', (c) => {
    const doc = {
        openapi: '3.1.0',
        info: {
            title: 'Truss Demo API',
            version: '0.1.0',
            description: '@truss/core 最佳实践演示',
        },
        servers: [
            { url: `http://localhost:${PORT}`, description: 'Local server' },
        ],
        paths: {
            // ==================== 自定义路由 ====================
            '/admin/users/info': {
                get: {
                    summary: '获取当前用户信息',
                    tags: ['Users'],
                    responses: { '200': { description: '成功' } },
                },
            },
            '/admin/users/permissions': {
                get: {
                    summary: '检查用户权限',
                    tags: ['Users'],
                    responses: { '200': { description: '成功' } },
                },
            },
            '/admin/users/tenant': {
                get: {
                    summary: '获取租户信息',
                    tags: ['Users'],
                    responses: { '200': { description: '成功' } },
                },
            },
            '/admin/orders': {
                get: {
                    summary: '订单列表',
                    tags: ['Orders'],
                    responses: { '200': { description: '成功' } },
                },
                post: {
                    summary: '创建订单',
                    tags: ['Orders'],
                    responses: { '201': { description: '创建成功' } },
                },
            },
            '/admin/orders/{id}/status': {
                put: {
                    summary: '更新订单状态',
                    tags: ['Orders'],
                    parameters: [
                        { name: 'id', in: 'path', required: true, schema: { type: 'string' } },
                    ],
                    responses: { '200': { description: '成功' } },
                },
            },
            '/admin/orders/stats': {
                get: {
                    summary: '订单统计',
                    tags: ['Orders'],
                    responses: { '200': { description: '成功' } },
                },
            },
            // ==================== 自动生成的 CRUD 路由 ====================
            // createCrudRouter 自动生成以下 6 个标准端点
            // Items 资源
            '/items/add': {
                post: {
                    summary: '添加物品',
                    tags: ['Items'],
                    requestBody: {
                        content: {
                            'application/json': {
                                schema: {
                                    type: 'object',
                                    properties: {
                                        name: { type: 'string' },
                                        description: { type: 'string' },
                                        category: { type: 'string' },
                                        price: { type: 'number' },
                                    },
                                    required: ['name', 'price'],
                                },
                            },
                        },
                    },
                    responses: { '200': { description: '成功' } },
                },
            },
            '/items/delete': {
                post: {
                    summary: '删除物品',
                    tags: ['Items'],
                    requestBody: {
                        content: {
                            'application/json': {
                                schema: {
                                    type: 'object',
                                    properties: { id: { type: 'string' } },
                                    required: ['id'],
                                },
                            },
                        },
                    },
                    responses: { '200': { description: '成功' } },
                },
            },
            '/items/update': {
                post: {
                    summary: '更新物品',
                    tags: ['Items'],
                    requestBody: {
                        content: {
                            'application/json': {
                                schema: {
                                    type: 'object',
                                    properties: {
                                        id: { type: 'string' },
                                        name: { type: 'string' },
                                        description: { type: 'string' },
                                        category: { type: 'string' },
                                        price: { type: 'number' },
                                    },
                                    required: ['id'],
                                },
                            },
                        },
                    },
                    responses: { '200': { description: '成功' } },
                },
            },
            '/items/info': {
                get: {
                    summary: '查询单个物品',
                    tags: ['Items'],
                    parameters: [
                        { name: 'id', in: 'query', required: true, schema: { type: 'string' } },
                    ],
                    responses: { '200': { description: '成功' }, '404': { description: '不存在' } },
                },
            },
            '/items/list': {
                get: {
                    summary: '物品列表（不分页）',
                    tags: ['Items'],
                    parameters: [
                        { name: 'select', in: 'query', schema: { type: 'string' } },
                        { name: 'filter', in: 'query', schema: { type: 'string' } },
                        { name: 'order', in: 'query', schema: { type: 'string' } },
                    ],
                    responses: { '200': { description: '成功' } },
                },
            },
            '/items/page': {
                get: {
                    summary: '物品分页查询',
                    tags: ['Items'],
                    parameters: [
                        { name: 'page', in: 'query', schema: { type: 'integer', default: 1 } },
                        { name: 'size', in: 'query', schema: { type: 'integer', default: 20 } },
                        { name: 'select', in: 'query', schema: { type: 'string' } },
                        { name: 'filter', in: 'query', schema: { type: 'string' } },
                        { name: 'order', in: 'query', schema: { type: 'string' } },
                    ],
                    responses: { '200': { description: '成功' } },
                },
            },
            // Products 资源
            '/products/add': {
                post: {
                    summary: '添加产品',
                    tags: ['Products'],
                    responses: { '200': { description: '成功' } },
                },
            },
            '/products/delete': {
                post: {
                    summary: '删除产品',
                    tags: ['Products'],
                    responses: { '200': { description: '成功' } },
                },
            },
            '/products/update': {
                post: {
                    summary: '更新产品',
                    tags: ['Products'],
                    responses: { '200': { description: '成功' } },
                },
            },
            '/products/info': {
                get: {
                    summary: '查询单个产品',
                    tags: ['Products'],
                    responses: { '200': { description: '成功' } },
                },
            },
            '/products/list': {
                get: {
                    summary: '产品列表（不分页）',
                    tags: ['Products'],
                    responses: { '200': { description: '成功' } },
                },
            },
            '/products/page': {
                get: {
                    summary: '产品分页查询',
                    tags: ['Products'],
                    responses: { '200': { description: '成功' } },
                },
            },
        },
    };
    return c.json(doc);
});
// ============================================================================
// 健康检查（无需认证）
// ============================================================================
app.get('/health', (c) => {
    return c.json({
        status: 'ok',
        timestamp: new Date().toISOString(),
        version: '0.1.0',
    });
});
// ============================================================================
// 启动服务器
// ============================================================================
async function start() {
    console.log(`
╔══════════════════════════════════════════════════════════════╗
║                  @truss/core Demo App                        ║
╠══════════════════════════════════════════════════════════════╣
║  Local:    http://localhost:${PORT}                              ║
║  OpenAPI:  http://localhost:${PORT}/openapi.json                  ║
╠══════════════════════════════════════════════════════════════╣
║  Scopes:                                                    ║
║  - /admin  → 需要认证 + 权限                                  ║
║  - /app    → 需要认证                                         ║
║  - /open   → 公开访问                                         ║
║  - /webhooks → Webhook 端点                                   ║
╠══════════════════════════════════════════════════════════════╣
║  Auto-Generated CRUD Routes (createCrudRouter):             ║
║                                                              ║
║  /items/*                                                    ║
║    ├── POST   /items/add     → 添加                          ║
║    ├── POST   /items/delete  → 删除                          ║
║    ├── POST   /items/update  → 更新                          ║
║    ├── GET    /items/info    → 单条查询                      ║
║    ├── GET    /items/list    → 列表（无分页）                ║
║    └── GET    /items/page    → 分页查询                      ║
║                                                              ║
║  /products/*                                                 ║
║    ├── POST   /products/add   → 添加                         ║
║    ├── POST   /products/delete→ 删除                         ║
║    ├── POST   /products/update→ 更新                         ║
║    ├── GET    /products/info  → 单条查询                     ║
║    ├── GET    /products/list  → 列表（无分页）               ║
║    └── GET    /products/page  → 分页查询                     ║
║                                                              ║
║  Custom Routes:                                              ║
║  /admin/users/*     /admin/orders/*                          ║
╚══════════════════════════════════════════════════════════════╝
  `);
    const { serve } = await import('@hono/node-server');
    serve({
        fetch: app.fetch,
        port: PORT,
    }, info => {
        console.log(`🚀 Server running at http://localhost:${info.port}`);
    });
}
// 优雅关闭
process.on('SIGINT', () => {
    console.log('\n👋 Shutting down...');
    process.exit(0);
});
start().catch(console.error);
