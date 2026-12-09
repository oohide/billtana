# billtana

フリーランスのエンジニア向けの、**稼働の記録から請求書までを一続きでできる**ツールです。
案件ごとの契約条件（月額単価・精算幅）を登録しておけば、日々の稼働時間から精算後の請求額を計算し、インボイス制度に沿った請求書を作れます。

> 状態: 設計中。全体像は [docs/design/0001-overview.md](docs/design/0001-overview.md)

## 主な機能（予定）

| フェーズ | 機能                                                         |
| -------- | ------------------------------------------------------------ |
| 1        | 取引先・案件の管理、稼働の記録、月次集計・精算、請求書の作成 |
| 2        | 入金の管理、ダッシュボード                                   |
| 3        | 稼働メモから作業報告書の下書きを作る（Claude API）           |

## 技術スタック

[fullstack-workers-template](https://github.com/oohide/fullstack-workers-template) から作っています。

- Cloudflare Workers（React と Hono の API を1つの Worker で配信）
- React、Vite、TypeScript、Tailwind CSS
- Hono（Hono RPC で型を共有）、Zod
- Cloudflare D1、Drizzle ORM
- Better Auth（Google ログイン）
- Biome、Vitest、GitHub Actions、mise

## 開発の進め方

設計書（[docs/design/](docs/design/)）を書いてレビューしてから、設計書を入力にして AI と一緒に実装します。流れは [docs/README.md](docs/README.md)、AI 向けのルールは [CLAUDE.md](CLAUDE.md) にあります。

## ローカルで動かす

```bash
mise install
pnpm install
cp dev.vars.example .dev.vars   # BETTER_AUTH_SECRET・GOOGLE_*・DATA_ENCRYPTION_KEY を入れる
pnpm db:migrate:local
pnpm dev                        # http://localhost:5173
```

ログインしたら、[最初の管理者を作る手順](docs/runbooks/user-approval.md) で自分を承認します。デプロイの手順は [docs/deployment.md](docs/deployment.md) にあります。

## ライセンス

[MIT](LICENSE)
