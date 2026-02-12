/**
 * @truss/demo Users 模块
 *
 * 展示 CRUD 路由和权限守卫的最佳实践
 */
import { Hono } from 'hono';
import { z } from 'zod';
export declare const CreateUserSchema: z.ZodObject<{
    name: z.ZodString;
    email: z.ZodString;
    role: z.ZodDefault<z.ZodEnum<["admin", "member", "guest"]>>;
}, "strip", z.ZodTypeAny, {
    name: string;
    email: string;
    role: "admin" | "member" | "guest";
}, {
    name: string;
    email: string;
    role?: "admin" | "member" | "guest" | undefined;
}>;
export declare const usersRouter: Hono<import("hono/types").BlankEnv, import("hono/types").BlankSchema, "/">;
//# sourceMappingURL=router.d.ts.map