import { Hono } from "hono";
import { createAuth } from "./auth";
import type { AppEnv } from "./env";
import { adminRoutes } from "./routes/admin";
import { clientRoutes } from "./routes/clients";
import { contractRoutes } from "./routes/contracts";
import { meRoutes } from "./routes/me";
import { noteRoutes } from "./routes/notes";

export const app = new Hono<AppEnv>().basePath("/api");

// Better Auth のエンドポイント（/api/auth/sign-in/social, /api/auth/callback/* など）
app.on(["GET", "POST"], "/auth/*", (c) => createAuth(c.env).handler(c.req.raw));

// Hono RPC でフロントと型を共有するルート。業務 API には requireActive を付ける（各ルートファイルの先頭）
const routes = app
  .get("/health", (c) => c.json({ ok: true as const }))
  .route("/me", meRoutes)
  .route("/notes", noteRoutes)
  .route("/clients", clientRoutes)
  .route("/contracts", contractRoutes)
  .route("/admin", adminRoutes);

export type AppType = typeof routes;

export default {
  fetch: app.fetch,
  // Cron を使うときは wrangler.jsonc の各 env に triggers.crons を書き、ここで controller.cron ごとに処理を分ける
} satisfies ExportedHandler<AppEnv["Bindings"]>;
