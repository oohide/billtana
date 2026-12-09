import { inferAdditionalFields } from "better-auth/client/plugins";
import { createAuthClient } from "better-auth/react";
import { hc } from "hono/client";
import type { AppType } from "../../server";

// Hono RPC クライアント。API のパス・入力・レスポンスの型がサーバーと共有される
export const api = hc<AppType>("/").api;

// Better Auth クライアント（/api/auth/*）。user の独自列（src/server/auth.ts と同じ）を型に含める
export const authClient = createAuthClient({
  basePath: "/api/auth",
  plugins: [
    inferAdditionalFields({
      user: {
        status: { type: "string" },
        role: { type: "string" },
      },
    }),
  ],
});
