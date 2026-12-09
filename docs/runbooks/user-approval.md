# ユーザーの承認・最初の管理者

新しくログインしたユーザーは `status = pending`（承認待ち）になり、業務 API（`requireActive`）は 403 を返します。

## 最初の管理者を作る

管理画面（`/api/admin/users`）を使える管理者がまだいないので、最初の1人は D1 を直接更新します。

1. 管理者にする人が、一度ログインする（`user` テーブルに行ができる）
2. D1 を更新する

```bash
# ローカル
pnpm exec wrangler d1 execute billtana-db --local \
  --command "UPDATE user SET status = 'active', role = 'admin' WHERE email = '<メールアドレス>'"

# stg（prd は --env prd と billtana-db-prd）
pnpm exec wrangler d1 execute billtana-db-stg --remote --env stg \
  --command "UPDATE user SET status = 'active', role = 'admin' WHERE email = '<メールアドレス>'"
```

## 2人目以降

管理者が `PATCH /api/admin/users/:id` で `status`（`active` / `rejected`）と `role` を変える。管理者は自分自身の権限は変えられない（管理者がいなくなるのを防ぐ）。
