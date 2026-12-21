# データの約束（アプリ担当向け）

- category: `exposure` 露出補正 / `aperture` 絞り / `shutter` シャッター速度 / `iso` ISO感度 / `color` 色作り / `focus` フォーカス / `mode` 撮影モード / `body` GR本体操作 / `menu` メニュー・設定
- type: `scene` シーン判断 / `failure` 失敗写真の改善 / `prediction` 仕上がり予測 / `operation` GR実機操作 / `compound` 複合問題
- difficulty: `beginner` / `intermediate`（`advanced` は今回なし）
- 仕様 §7 にない追加フィールド（任意で使う）
  - `practice.restore`：設定を変える問題の「元に戻す方法」
  - `practice.compareImageIds`：解説で並べて見せる比較画像
  - dictionary の各項目の `verificationStatus`
- hotspot の circle の `r` は画像の幅に対する比率。
- `verificationStatus: "draft"` の問題・辞典項目は公開対象から外す（仕様 §8）。
- 整合チェック：`node content/validate.cjs`
