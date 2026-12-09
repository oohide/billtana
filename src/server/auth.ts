import { betterAuth } from "better-auth";
import { drizzleAdapter } from "better-auth/adapters/drizzle";
import * as schema from "../../drizzle/schema";
import { getDb } from "./db";
import type { Bindings } from "./env";

// Workers ではバインディング（env）がリクエストごとに渡されるので、リクエストのたびにインスタンスを作る
export function createAuth(env: Bindings) {
  return betterAuth({
    baseURL: env.BETTER_AUTH_URL,
    basePath: "/api/auth",
    secret: env.BETTER_AUTH_SECRET,
    database: drizzleAdapter(getDb(env), { provider: "sqlite", schema }),
    // クライアント ID が設定されているプロバイダだけ有効にする（ほかのプロバイダもここに足す）
    socialProviders: {
      ...(env.GOOGLE_CLIENT_ID && env.GOOGLE_CLIENT_SECRET
        ? {
            google: {
              clientId: env.GOOGLE_CLIENT_ID,
              clientSecret: env.GOOGLE_CLIENT_SECRET,
            },
          }
        : {}),
    },
    user: {
      // drizzle/schema.ts の user の独自列。利用者自身は変えられない（input: false）
      additionalFields: {
        status: { type: "string", defaultValue: "pending", input: false },
        role: { type: "string", defaultValue: "member", input: false },
      },
    },
  });
}

type Auth = ReturnType<typeof createAuth>;
export type AuthUser = Auth["$Infer"]["Session"]["user"];
export type AuthSession = Auth["$Infer"]["Session"]["session"];
