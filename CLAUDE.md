# CLAUDE.md

AI コーディングエージェント（Claude Code など）向けの、このリポジトリのルール。人が読んでも分かるように書く。

## 進め方: 設計書が正本

- 機能を作る・変える前に、`docs/design/` の該当する設計書を読む。なければ [docs/design/0000-template.md](docs/design/0000-template.md) から設計書の下書きを作り、人のレビューを待ってから実装する
- 仕様の「何を・なぜ」は設計書に従う。設計書と違う判断をしたら、同じ PR で設計書を更新するか、[docs/decisions/](docs/decisions/) に ADR を残し、人に伝える
- 実装の PR には、対応する設計書へのリンクを書く

## 技術スタック

- 実行基盤: Cloudflare Workers（Static Assets と `@cloudflare/vite-plugin`）
- フロントエンド: React、Vite、TypeScript、Tailwind CSS
- API: Hono（Hono RPC で型を共有、Zod で入力を検証）
- DB: Cloudflare D1、Drizzle ORM / Drizzle Kit
- 認証: Better Auth（ソーシャルログイン、承認制）
- ツール: mise、pnpm、Biome、Vitest

## ディレクトリ

- `src/client/` — React のフロントエンド
- `src/server/` — Hono の API、認証、権限、ミドルウェア
- `src/shared/` — フロントとバックで共有する定数・Zod スキーマ
- `drizzle/` — スキーマ定義とマイグレーション
- `docs/` — 設計書・ADR・手順書

## コマンド

| コマンド                            | 内容                                                                    |
| ----------------------------------- | ----------------------------------------------------------------------- |
| `pnpm dev`                          | 開発サーバー（http://localhost:5173、API は `/api/*`）                  |
| `pnpm check` / `pnpm format`        | Biome の Lint・フォーマット確認 / 自動整形                              |
| `pnpm typecheck`                    | 型チェック                                                              |
| `pnpm test`                         | 単体テスト（Vitest）                                                    |
| `pnpm build:stg` / `pnpm build:prd` | stg / prd 向けのビルド（CI が使う）                                     |
| `pnpm cf-typegen`                   | `wrangler.jsonc` を変えたら実行（`worker-configuration.d.ts` を再生成） |
| `pnpm db:generate --name <名前>`    | `drizzle/schema.ts` の変更からマイグレーション SQL を生成               |
| `pnpm db:migrate:local`             | ローカル D1 にマイグレーションを適用                                    |

- 変更後は `pnpm check`、`pnpm typecheck`、`pnpm test` を通す
- DB スキーマを変えたら `db:generate` → `db:migrate:local` の順。生成された SQL は中身を確かめてからコミットする

## 守ること

- **業務 API にはすべて `requireActive` を付ける。** 権限は画面で隠すだけでなく、API のクエリ条件でも必ず絞る（`src/server/permissions.ts`）
- 入力は `src/shared/schemas.ts` の Zod スキーマで検証する。D1（SQLite）は `enum` を強制しないので、値の検証は API 側で行う
- 機微な値は `src/server/crypto.ts` で暗号化してから保存する。値や鍵をログに出さない
- ID は推測されにくい文字列（UUID など）にし、連番を URL に出さない。日時（時点）は UTC の Unix ミリ秒で保存する。暦の日付・月は `YYYY-MM-DD`・`YYYY-MM` の文字列で持つ（ADR 0002）
- `db.batch([...])` に、JOIN して同じ名前の列を含む SELECT を入れない（`src/server/db.ts`）
- 認証まわりを変えるときは、`src/server/auth.ts` の `additionalFields`、`drizzle/schema.ts` の `user`、`src/client/lib/api.ts` の `inferAdditionalFields` をそろえる
- シークレットは `.dev.vars`（コミットしない）に置き、キー名だけ `dev.vars.example` に書く。`.dev.vars` は読まない
- stg・prd へのデプロイ、`--remote` を付けた wrangler コマンド、`wrangler secret put` は CI か人が行う。AI が手元から実行するのは、人が明示的に頼んだときだけ
- テストデータは架空のものだけにし、実在の人の情報をコード・コミット・ログに含めない
