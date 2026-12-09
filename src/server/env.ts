import type { AuthSession, AuthUser } from "./auth";

// wrangler.jsonc のバインディング（Env。`pnpm cf-typegen` で生成）と、.dev.vars / wrangler secret のシークレット
export type Bindings = Env & {
  BETTER_AUTH_SECRET?: string;
  BETTER_AUTH_URL?: string;
  GOOGLE_CLIENT_ID?: string;
  GOOGLE_CLIENT_SECRET?: string;
  // 機微な値の暗号化鍵（32バイトの base64）。docs/runbooks/encryption-key.md
  DATA_ENCRYPTION_KEY?: string;
};

export type AppEnv = {
  Bindings: Bindings;
  Variables: {
    user: AuthUser;
    session: AuthSession;
  };
};
