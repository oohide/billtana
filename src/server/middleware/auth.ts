import { createMiddleware } from "hono/factory";
import { createAuth } from "../auth";
import type { AppEnv } from "../env";
import { isAdmin } from "../permissions";

// ログインしていれば状態（pending / active / rejected）を問わず通す。
// 承認待ちの画面など、承認前にも使う API だけに付ける
export const requireSession = createMiddleware<AppEnv>(async (c, next) => {
  const data = await createAuth(c.env).api.getSession({ headers: c.req.raw.headers });
  if (!data) {
    return c.json({ error: "unauthorized" }, 401);
  }
  c.set("user", data.user);
  c.set("session", data.session);
  await next();
});

// ログイン済み かつ 管理者に承認済み（status = active）のユーザーだけ通す。
// 業務 API にはすべて付ける。権限は UI で隠すだけでなく、API でも必ず検証する
export const requireActive = createMiddleware<AppEnv>(async (c, next) => {
  const data = await createAuth(c.env).api.getSession({ headers: c.req.raw.headers });
  if (!data) {
    return c.json({ error: "unauthorized" }, 401);
  }
  if (data.user.status !== "active") {
    return c.json({ error: "not_active", status: data.user.status }, 403);
  }
  c.set("user", data.user);
  c.set("session", data.session);
  await next();
});

// 管理者専用。必ず requireActive の後に付ける
export const requireAdmin = createMiddleware<AppEnv>(async (c, next) => {
  if (!isAdmin(c.get("user"))) {
    return c.json({ error: "forbidden" }, 403);
  }
  await next();
});
