# 環境とデプロイ

| 環境  | Worker           | D1                                          | デプロイ                                                    |
| ----- | ---------------- | ------------------------------------------- | ----------------------------------------------------------- |
| local | `billtana-local` | ローカルのエミュレータ（`.wrangler/state`） | `pnpm dev`                                                  |
| stg   | `billtana-stg`   | `billtana-db-stg`                           | `main` への push で GitHub Actions（`deploy-stg.yml`）      |
| prd   | `billtana-prd`   | `billtana-db-prd`                           | タグ `v*.*.*` の push で GitHub Actions（`deploy-prd.yml`） |

- ブランチ: `feature/*` → PR → `main`（= stg）。本番はタグ `v*.*.*` を打ってリリースする
- 環境はビルド時の `CLOUDFLARE_ENV` で決まる（Vite プラグインの仕様）。`wrangler deploy --env` では切り替わらない。ビルドは `pnpm build:stg` / `pnpm build:prd` を使い、そのあと `wrangler deploy`（`--env` なし）
- `wrangler.jsonc` のバインディングは env に継承されない。D1・R2・Cron などを足すときは stg と prd の両方に書く

## 初期セットアップ

### 1. 名前を決める

`wrangler.jsonc`・`package.json`・`.github/workflows/*.yml` の `billtana-*` がこのプロジェクトの名前（置き換え済み）。

### 2. Cloudflare に D1 を作る

```bash
pnpm exec wrangler login
pnpm exec wrangler d1 create billtana-db-stg
pnpm exec wrangler d1 create billtana-db-prd
```

出力された `database_id` を、`wrangler.jsonc` の `env.stg` / `env.prd` に書く。トップレベルに追記された場合は消す（トップレベルはローカル用）。

### 3. シークレットを登録する

```bash
# stg と prd で別の値にする
pnpm exec wrangler secret put BETTER_AUTH_SECRET --env stg
pnpm exec wrangler secret put BETTER_AUTH_URL --env stg      # https://<stg のドメイン>
pnpm exec wrangler secret put GOOGLE_CLIENT_ID --env stg
pnpm exec wrangler secret put GOOGLE_CLIENT_SECRET --env stg
pnpm exec wrangler secret put DATA_ENCRYPTION_KEY --env stg  # docs/runbooks/encryption-key.md
```

Google の OAuth クライアントには、`https://<ドメイン>/api/auth/callback/google` をリダイレクト URI として登録する。

### 4. GitHub の設定

- Secrets: `CLOUDFLARE_API_TOKEN`（Workers と D1 の編集権限）、`CLOUDFLARE_ACCOUNT_ID`
- Variables: `DEPLOY_ENABLED` = `true`（これを入れるまで、デプロイのジョブは動かない）
- Environments: `stg` と `production` を作る。`production` に承認者を設定すると、本番デプロイの前に承認待ちになる

### 5. 最初の管理者を作る

[runbooks/user-approval.md](runbooks/user-approval.md) を参照。
