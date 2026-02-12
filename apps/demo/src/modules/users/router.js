/**
 * @truss/demo Users 模块
 *
 * 展示 CRUD 路由和权限守卫的最佳实践
 */
import { Hono } from 'hono';
import { z } from 'zod';
import * as Truss from '@truss/core';
// ============================================================================
// Zod Schemas
// ============================================================================
// 创建用户请求
export const CreateUserSchema = z.object({
    name: z.string().min(1).max(100),
    email: z.string().email(),
    role: z.enum(['admin', 'member', 'guest']).default('member'),
});
// ============================================================================
// Router
// ============================================================================
export const usersRouter = new Hono();
// 获取当前用户信息
usersRouter.get('/info', async (c) => {
    Truss.requireAuth(c);
    const session = Truss.getSession(c);
    return c.json({
        code: 0,
        message: 'OK',
        data: {
            userId: session?.userId,
            authenticated: session?.isAuthenticated,
        },
    });
});
// 检查用户权限
usersRouter.get('/permissions', async (c) => {
    Truss.requireAuth(c);
    // 检查多个权限
    const [canRead, canWrite, canDelete] = await Promise.all([
        Truss.checkPermission(c, 'users:read'),
        Truss.checkPermission(c, 'users:write'),
        Truss.checkPermission(c, 'users:delete'),
    ]);
    return c.json({
        code: 0,
        message: 'OK',
        data: {
            permissions: {
                read: canRead,
                write: canWrite,
                delete: canDelete,
            },
        },
    });
});
// 获取租户信息
usersRouter.get('/tenant', async (c) => {
    Truss.requireAuth(c);
    Truss.requireTenant(c);
    const tenant = Truss.getTenant(c);
    return c.json({
        code: 0,
        message: 'OK',
        data: {
            tenantId: tenant?.id,
            isValid: tenant?.isValid,
        },
    });
});
// 批量操作
usersRouter.post('/batch', async (c) => {
    Truss.requireAuth(c);
    const body = await c.req.json();
    const { action, userIds } = body;
    // 模拟批量操作
    const results = userIds.map((id) => ({
        id,
        success: true,
        action,
    }));
    return c.json({
        code: 0,
        message: `Successfully ${action}d ${userIds.length} users`,
        data: { results },
    });
});
// 导出数据
usersRouter.get('/export', async (c) => {
    Truss.requireAuth(c);
    // 模拟导出数据
    const data = [
        { id: '1', name: 'User 1', email: 'user1@example.com' },
        { id: '2', name: 'User 2', email: 'user2@example.com' },
    ];
    // 返回 CSV 格式
    c.header('Content-Type', 'text/csv');
    c.header('Content-Disposition', 'attachment; filename=users.csv');
    const csv = 'id,name,email\n' + data.map(d => `${d.id},${d.name},${d.email}`).join('\n');
    return c.body(csv);
});
