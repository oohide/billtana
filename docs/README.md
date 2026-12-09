# docs

| 場所                           | 書くこと                                               | 誰が書くか                        |
| ------------------------------ | ------------------------------------------------------ | --------------------------------- |
| [design/](design/)             | 設計書（Design Doc）。機能の「何を・なぜ」。実装の正本 | 人が書き、AI はレビュー・提案する |
| [decisions/](decisions/)       | 実装上の判断の記録（ADR）。1判断1ファイル              | 実装した人・AI                    |
| [runbooks/](runbooks/)         | 運用の手順書（鍵の管理、ユーザーの承認など）           | 運用する人                        |
| [deployment.md](deployment.md) | Cloudflare・GitHub の初期セットアップとデプロイの流れ  | 最初に環境を作る人                |

## 設計書から実装までの流れ（仕様書駆動開発）

1. 機能を作る前に、[design/0000-template.md](design/0000-template.md) をコピーして設計書を書く
2. 設計書を PR にしてレビューし、認識を合わせてからマージする（手戻りを設計の段階で潰す）
3. 実装は設計書を入力にして進める。AI（Claude Code など）には「`docs/design/NNNN-*.md` を読んで実装して」と頼む
4. 実装中に設計書と違う判断をしたら、設計書を更新するか、[decisions/](decisions/) に ADR を残す
5. 実装の PR には、対応する設計書へのリンクを書く

全体像は [design/0001-overview.md](design/0001-overview.md)。テンプレートの見本として [design/sample-notes.md](design/sample-notes.md)（メモ）が残っています。
