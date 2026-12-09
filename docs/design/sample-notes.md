# サンプル: メモ（テンプレートの見本。実機能ができたら消す）

- 状態: 実装済み
- 関連: [src/server/routes/notes.ts](../../src/server/routes/notes.ts)

## 背景・目的

テンプレートを使う人が、新しい機能を足すときの見本にする。認証・権限・入力の検証・暗号化・型の共有が一通り入った、最小の CRUD を用意する。

## スコープ

- やること: 自分のメモの一覧・作成・表示・更新・削除
- やらないこと: 共有、検索、添付ファイル

## データモデル

`notes` テーブル（[drizzle/schema.ts](../../drizzle/schema.ts)）

| 列                          | 型      | 説明                                                     |
| --------------------------- | ------- | -------------------------------------------------------- |
| `id`                        | text    | UUID。連番を URL に出さない                              |
| `owner_id`                  | text    | 作成者。ユーザーを消したらメモも消える（cascade）        |
| `title`                     | text    | 一覧に出すので平文                                       |
| `body_encrypted`            | text    | 本文。`DATA_ENCRYPTION_KEY` で暗号化して保存（`v1:...`） |
| `created_at` / `updated_at` | integer | UTC の Unix ミリ秒                                       |

## API

| メソッド | パス             | 権限         | 入力               | 出力               |
| -------- | ---------------- | ------------ | ------------------ | ------------------ |
| GET      | `/api/notes`     | 承認済み     | -                  | 自分のメモの一覧   |
| GET      | `/api/notes/:id` | 本人         | -                  | メモ（本文を復号） |
| POST     | `/api/notes`     | 承認済み     | `createNoteSchema` | 作成したメモの ID  |
| PATCH    | `/api/notes/:id` | 本人・管理者 | `updateNoteSchema` | `{ ok: true }`     |
| DELETE   | `/api/notes/:id` | 本人・管理者 | -                  | `{ ok: true }`     |

## 権限・セキュリティ

- すべて `requireActive`（承認済みのユーザーだけ）
- 他人のメモは、存在するかどうかも分からないように 404 を返す
- 暗号化の鍵がない環境では、本文を書く API が 503（`encryption_unavailable`）を返す

## テスト観点

- 入力スキーマ（空のタイトル・長すぎるタイトル）: `src/shared/schemas.test.ts`
- 権限の判定: `src/server/permissions.test.ts`
- 暗号化・復号: `src/server/crypto.test.ts`
