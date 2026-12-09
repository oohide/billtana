import { existsSync, readdirSync, statSync } from "node:fs";
import { defineConfig } from "drizzle-kit";

// pnpm db:studio 用: ローカル D1（.wrangler/state）の SQLite ファイルのうち、最後に更新されたものを使う
function localD1Url(): string | undefined {
  const dir = ".wrangler/state/v3/d1/miniflare-D1DatabaseObject";
  if (!existsSync(dir)) return undefined;
  const [latest] = readdirSync(dir)
    .filter((f) => f.endsWith(".sqlite") && f !== "metadata.sqlite")
    .map((f) => ({
      f,
      mtime:
        statSync(`${dir}/${f}-wal`, { throwIfNoEntry: false })?.mtimeMs ??
        statSync(`${dir}/${f}`).mtimeMs,
    }))
    .sort((a, b) => b.mtime - a.mtime);
  return latest ? `file:${dir}/${latest.f}` : undefined;
}

const url = localD1Url();

// マイグレーション SQL の生成と、ローカル D1 の閲覧（studio）に使う。
// リモート（stg / prd）への適用は wrangler d1 migrations apply で行う
export default defineConfig({
  dialect: "sqlite",
  schema: "./drizzle/schema.ts",
  out: "./drizzle/migrations",
  ...(url ? { dbCredentials: { url } } : {}),
});
