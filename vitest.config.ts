import { defineConfig } from "vitest/config";

// 単体テストは Node で動かす（Cloudflare の Vite プラグインは読み込まない）。
// D1 を使うテストを足すときは @cloudflare/vitest-pool-workers の導入を検討する
export default defineConfig({
  test: {
    include: ["src/**/*.test.ts"],
  },
});
