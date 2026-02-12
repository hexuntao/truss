/**
 * @truss/demo Orders 模块
 *
 * 展示业务逻辑和复杂查询的最佳实践
 */
import { Hono } from 'hono';
import { z } from 'zod';
export declare const CreateOrderSchema: z.ZodObject<{
    productName: z.ZodString;
    quantity: z.ZodNumber;
    price: z.ZodNumber;
    note: z.ZodOptional<z.ZodString>;
}, "strip", z.ZodTypeAny, {
    productName: string;
    quantity: number;
    price: number;
    note?: string | undefined;
}, {
    productName: string;
    quantity: number;
    price: number;
    note?: string | undefined;
}>;
export declare const UpdateOrderStatusSchema: z.ZodObject<{
    status: z.ZodEnum<["pending", "confirmed", "shipped", "delivered", "cancelled"]>;
}, "strip", z.ZodTypeAny, {
    status: "pending" | "confirmed" | "shipped" | "delivered" | "cancelled";
}, {
    status: "pending" | "confirmed" | "shipped" | "delivered" | "cancelled";
}>;
export declare const ordersRouter: Hono<import("hono/types").BlankEnv, import("hono/types").BlankSchema, "/">;
//# sourceMappingURL=router.d.ts.map