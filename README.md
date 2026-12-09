# fullstack-workers-template

Cloudflare Workers の上で、React のフロントエンドと Hono の API を **1つの Worker** で動かすフルスタックのテンプレートです。
認証・権限・暗号化・CI/CD・設計書の運用までを最初から含め、**設計書を起点に AI と一緒に開発する（仕様書駆動開発）** ことを前提にしています。

## 構成

```mermaid
flowchart LR
  B[ブラウザ<br/>React + Vite + Tailwind] -- "Hono RPC（型を共有）" --> W
  subgraph W[Cloudflare Worker]
    A[静的ファイル] 
    H[Hono API<br/>/api/*] --> M[requireActive<br/>権限・Zod 検証]
    H --> BA[Better Auth<br/>/api/auth/*]
  end
  M --> D[(Cloudflare D1<br/>Drizzle ORM)]
  BA --> D
```

| 領域           | 使っているもの                                                               |
| -------------- | ---------------------------------------------------------------------------- |
| 実行基盤       | Cloudflare Workers（Static Assets、`@cloudflare/vite-plugin`）               |
| フロントエンド | React 19、Vite、TypeScript、Tailwind CSS                                     |
| API            | Hono（Hono RPC でフロントと型を共有）、Zod                                   |
| DB             | Cloudflare D1、Drizzle ORM / Drizzle Kit                                     |
| 認証           | Better Auth（Google ログイン、管理者による承認制）                           |
| 品質           | Biome（Lint・フォーマット）、Vitest、TypeScript strict                       |
| CI/CD          | GitHub Actions（PR で CI、`main` で stg、タグで本番）、mise でバージョン固定 |

## 最初から入っているもの

- **承認制の認証**: Google でログインしたユーザーは「承認待ち」になり、管理者が承認するまで業務 API を使えない
- **権限の仕組み**: `requireSession` / `requireActive` / `requireAdmin` のミドルウェアと、`permissions.ts` に集めた判定
- **アプリ層の暗号化**: AES-256-GCM で機微な値を暗号化して保存する（鍵のバージョン付き）
- **サンプル機能（メモの CRUD）**: 新しい機能を足すときの見本。設計書 → API → 画面 → テストまで一通りそろっている
- **環境の分離**: local / stg / prd。D1 のマイグレーション、本番前の復元ポイントの記録まで CI/CD に組み込み済み
- **AI と開発するための仕組み**: [CLAUDE.md](CLAUDE.md)（AI 向けのルール）、設計書のテンプレート、ADR のテンプレート

## 使い始める

GitHub の「Use this template」で新しいリポジトリを作ってから:

```bash
mise install                    # Node・pnpm を mise.toml のバージョンで入れる
pnpm install
cp dev.vars.example .dev.vars   # BETTER_AUTH_SECRET・GOOGLE_*・DATA_ENCRYPTION_KEY を入れる
pnpm db:migrate:local           # ローカルの D1 にテーブルを作る
pnpm dev                        # http://localhost:5173
```

ログインしたら、[最初の管理者を作る手順](docs/runbooks/user-approval.md) で自分を承認します。

本番に出すまでの手順（D1 の作成、シークレット、GitHub の設定）は [docs/deployment.md](docs/deployment.md) にあります。`wrangler.jsonc` などの `app-*` は、プロジェクトの名前に置き換えてください。

## 設計書から始める開発の流れ

```mermaid
flowchart LR
  D[設計書を書く<br/>docs/design/] --> R[PR でレビュー<br/>認識を合わせる]
  R --> I[設計書を入力に<br/>AI と実装]
  I --> T[check / typecheck / test]
  T --> P[PR に設計書のリンク]
  I -. 設計と違う判断 .-> A[ADR を残す<br/>docs/decisions/]
```

1. 機能を作る前に [docs/design/0000-template.md](docs/design/0000-template.md) をコピーして設計書を書く
2. 設計書を PR にしてレビューし、実装の前に認識のずれを潰す
3. AI には「`docs/design/NNNN-*.md` を読んで実装して」と頼む。守るべきルールは [CLAUDE.md](CLAUDE.md) に書いてある
4. 設計と違う判断をしたら、設計書を更新するか ADR を残す

詳しくは [docs/README.md](docs/README.md) を見てください。

## コマンド

| コマンド                            | 内容                                             |
| ----------------------------------- | ------------------------------------------------ |
| `pnpm dev`                          | 開発サーバー                                     |
| `pnpm check` / `pnpm format`        | Lint・フォーマットの確認 / 自動整形              |
| `pnpm typecheck`                    | 型チェック                                       |
| `pnpm test`                         | 単体テスト                                       |
| `pnpm build:stg` / `pnpm build:prd` | stg / prd 向けのビルド                           |
| `pnpm db:generate --name <名前>`    | スキーマの変更からマイグレーション SQL を生成    |
| `pnpm db:migrate:local`             | ローカルの D1 にマイグレーションを適用           |
| `pnpm db:studio`                    | ローカルの D1 をブラウザで見る（Drizzle Studio） |

## ライセンス

[MIT](LICENSE)
