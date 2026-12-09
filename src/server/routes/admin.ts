import { zValidator } from "@hono/zod-validator";
import { desc, eq } from "drizzle-orm";
import { Hono } from "hono";
import { user } from "../../../drizzle/schema";
import { updateUserSchema } from "../../shared/schemas";
import { getDb } from "../db";
import type { AppEnv } from "../env";
import { requireActive, requireAdmin } from "../middleware/auth";

// 管理者向け: ユーザーの承認・役割の変更
export const adminRoutes = new Hono<AppEnv>()
  .use(requireActive, requireAdmin)

  .get("/users", async (c) => {
    const rows = await getDb(c.env)
      .select({
        id: user.id,
        name: user.name,
        email: user.email,
        status: user.status,
        role: user.role,
      })
      .from(user)
      .orderBy(desc(user.createdAt));
    return c.json({ users: rows });
  })

  .patch("/users/:id", zValidator("json", updateUserSchema), async (c) => {
    const id = c.req.param("id");
    // 自分自身の権限は外せない（管理者が一人もいなくなるのを防ぐ）
    if (id === c.get("user").id) return c.json({ error: "cannot_change_self" }, 400);
    await getDb(c.env).update(user).set(c.req.valid("json")).where(eq(user.id, id));
    return c.json({ ok: true as const });
  });
