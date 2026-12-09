# 暗号化の鍵（DATA_ENCRYPTION_KEY）

機微な値（サンプルではメモの本文）は、`src/server/crypto.ts` で AES-256-GCM により暗号化してから D1 に保存します。DB の中身が漏れても、鍵がなければ読めません。

## 鍵を作る

```bash
openssl rand -base64 32
```

- local（`.dev.vars`）・stg・prd で別の鍵にする
- 鍵はパスワードマネージャーなど、リポジトリの外に保管する。**鍵をなくすと、暗号化した値は二度と読めない**
- stg / prd への登録: `pnpm exec wrangler secret put DATA_ENCRYPTION_KEY --env stg|prd`

## 鍵がないとき

暗号化が必要な API は 503（`encryption_unavailable`）を返します。読み取りは `decryptOrNull` で null になり、画面は空として扱います。

## 鍵を入れ替える（ローテーション）

保存形式の先頭 `v1:` が鍵のバージョンです。入れ替えるときは次の順で進めます。

1. 新しい鍵を `v2` として追加し、`crypto.ts` で「書き込みは v2、読み込みは v1・v2 の両方」にする
2. 既存の行を v1 で復号して v2 で暗号化し直すスクリプトを流す
3. すべて v2 になったら、v1 の鍵とコードを消す
