# 0001: Cloudflare Workers 上の1つの Worker でフロントと API を配信する

- 日付: 2026-12-09
- 状態: 採用

## 背景

小さなチームや個人で、フロントエンドとバックエンドをまとめて作り、運用の手間と費用を抑えたい。

## 決定

- 実行基盤は Cloudflare Workers。静的ファイル（React）と API（Hono）を1つの Worker で配信する（`@cloudflare/vite-plugin`）
- API は Hono。Hono RPC でフロントと型を共有し、入力は Zod で検証する
- DB は Cloudflare D1 と Drizzle ORM。マイグレーションは Drizzle Kit で生成し、wrangler で適用する
- 認証は Better Auth（ソーシャルログイン）。新しいユーザーは承認制
- 開発ツールは mise（Node・pnpm のバージョン固定）、Biome（Lint・フォーマット）、Vitest

## 理由・検討した他の案

- フロントと API を別々にホスティングする案: CORS・デプロイの同期・型の共有の手間が増えるので見送った
- AWS（Lambda・API Gateway・RDS など）: 機能は豊富だが、小さなアプリでは初期構築と固定費が重い
- Next.js: 便利だが、Workers の上で動かすときの制約と抽象の多さを避け、Vite と Hono の薄い構成にした

## 影響

- D1 は SQLite なので、`enum` などの制約は DB では強制されない。値の検証は API の Zod で必ず行う
- D1 の `batch` で JOIN を含む SELECT を使うと列がずれることがある（`src/server/db.ts` のコメント）
