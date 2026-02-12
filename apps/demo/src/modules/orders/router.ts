/**
 * @truss/demo Orders 模块
 *
 * 展示业务逻辑和复杂查询的最佳实践
 */

import { Hono } from 'hono';
import type { Context } from 'hono';
import { z } from 'zod';
import * as Truss from '@truss/core';

// ============================================================================
// Zod Schemas
// ============================================================================

// 创建订单
export const CreateOrderSchema = z.object({
  productName: z.string().min(1).max(200),
  quantity: z.number().int().positive(),
  price: z.number().positive(),
  note: z.string().max(500).optional(),
});

// 更新订单状态
export const UpdateOrderStatusSchema = z.object({
  status: z.enum(['pending', 'confirmed', 'shipped', 'delivered', 'cancelled']),
});

// ============================================================================
// Types
// ============================================================================

interface Order {
  id: string;
  tenantId: string;
  userId: string;
  productName: string;
  quantity: number;
  price: number;
  total: number;
  status: 'pending' | 'confirmed' | 'shipped' | 'delivered' | 'cancelled';
  note?: string;
  createdAt: string;
  updatedAt: string;
}

// 模拟数据库
const ordersDb: Map<string, Order> = new Map();

// ============================================================================
// Router
// ============================================================================

export const ordersRouter = new Hono();

// 订单列表
ordersRouter.get('/', async (c: Context) => {
  Truss.requireAuth(c);
  Truss.requireTenant(c);

  const { status } = c.req.query();

  // 模拟查询过滤
  let orders = Array.from(ordersDb.values());

  if (status) {
    orders = orders.filter(o => o.status === status);
  }

  return c.json({
    code: 0,
    message: 'OK',
    data: {
      orders,
      total: orders.length,
    },
  });
});

// 创建订单
ordersRouter.post('/', async (c: Context) => {
  Truss.requireAuth(c);
  Truss.requireTenant(c);

  const session = c.get('truss_session');
  const tenant = Truss.getTenant(c);

  const body = await c.req.json();
  const total = body.quantity * body.price;

  // 创建订单
  const order: Order = {
    id: crypto.randomUUID(),
    tenantId: tenant!.id,
    userId: session!.userId,
    productName: body.productName,
    quantity: body.quantity,
    price: body.price,
    total,
    status: 'pending',
    note: body.note,
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
  };

  ordersDb.set(order.id, order);

  return c.json({
    code: 0,
    message: 'Order created successfully',
    data: { order },
  }, 201);
});

// 更新订单状态
ordersRouter.put('/:id/status', async (c: Context) => {
  Truss.requireAuth(c);
  Truss.requireTenant(c);

  const { id } = c.req.param();
  if (!id) {
    return c.json({
      code: 400,
      message: 'Missing order id',
    }, 400);
  }
  const { status } = await c.req.json();
  if (!status) {
    return c.json({
      code: 400,
      message: 'Missing status',
    }, 400);
  }

  const order = ordersDb.get(id);
  if (!order) {
    return c.json({
      code: 404,
      message: 'Order not found',
    }, 404);
  }

  // 状态机验证
  const validTransitions: Record<string, string[]> = {
    pending: ['confirmed', 'cancelled'],
    confirmed: ['shipped', 'cancelled'],
    shipped: ['delivered'],
    delivered: [],
    cancelled: [],
  };

  const allowed = validTransitions[order.status];
  if (!allowed?.includes(status)) {
    return c.json({
      code: 400,
      message: `Cannot transition from ${order.status} to ${status}`,
      data: {
        currentStatus: order.status,
        allowedTransitions: allowed,
      },
    }, 400);
  }

  // 更新状态
  order.status = status;
  order.updatedAt = new Date().toISOString();
  ordersDb.set(id, order);

  return c.json({
    code: 0,
    message: 'Order status updated',
    data: { order },
  });
});

// 订单统计
ordersRouter.get('/stats', async (c: Context) => {
  Truss.requireAuth(c);
  Truss.requireTenant(c);

  const orders = Array.from(ordersDb.values());

  // 计算统计
  const stats = {
    totalOrders: orders.length,
    totalRevenue: orders.reduce((sum, o) => sum + o.total, 0),
    byStatus: {
      pending: orders.filter(o => o.status === 'pending').length,
      confirmed: orders.filter(o => o.status === 'confirmed').length,
      shipped: orders.filter(o => o.status === 'shipped').length,
      delivered: orders.filter(o => o.status === 'delivered').length,
      cancelled: orders.filter(o => o.status === 'cancelled').length,
    },
    averageOrderValue: orders.length > 0
      ? orders.reduce((sum, o) => sum + o.total, 0) / orders.length
      : 0,
  };

  return c.json({
    code: 0,
    message: 'OK',
    data: {
      tenantId: Truss.getTenant(c)?.id,
      stats,
      generatedAt: new Date().toISOString(),
    },
  });
});

// 删除订单
ordersRouter.delete('/:id', async (c: Context) => {
  Truss.requireAuth(c);

  const { id } = c.req.param();
  if (!id) {
    return c.json({
      code: 400,
      message: 'Missing order id',
    }, 400);
  }

  const order = ordersDb.get(id);
  if (!order) {
    return c.json({
      code: 404,
      message: 'Order not found',
    }, 404);
  }

  // 软删除：标记为取消
  order.status = 'cancelled';
  order.updatedAt = new Date().toISOString();
  ordersDb.set(id, order);

  return c.json({
    code: 0,
    message: 'Order deleted',
  });
});
