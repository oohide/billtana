import { Hono } from "hono";
import type { Role, UserStatus } from "../../shared/constants";
import type { AppEnv } from "../env";
import { requireSession } from "../middleware/auth";

// ログイン中の本人の情報。承認待ちの画面でも使うので requireSession（状態を問わない）
export const meRoutes = new Hono<AppEnv>().use(requireSession).get("/", (c) => {
  const me = c.get("user");
  return c.json({
    id: me.id,
    name: me.name,
    email: me.email,
    // Better Auth の additionalFields は string 型になるので、定数の型に寄せる（書き込みは Zod で検証済み）
    status: me.status as UserStatus,
    role: me.role as Role,
  });
});
