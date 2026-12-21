# 技術設計（MVP）

仕様の正は [SPEC.md](SPEC.md)。ここは実装の要点だけ。

## 構成

- React 19 + TypeScript + Vite 6（Node 22.3 で動く版に固定）。ルーターはハッシュ方式の自作（`#/quiz` など）。UI ライブラリなし。
- PWA: vite-plugin-pwa（generateSW）で **アプリ本体だけ** を precache。問題データ・画像は自前の「コンテンツキャッシュ」で一括保存する（進捗表示と全件検証のため）。
- 学習履歴: IndexedDB（自作の薄いラッパー、`idb` は使わない）。キャッシュとは別物なので、コンテンツ更新・再取得で履歴は消えない。
- 依存: react, react-dom / 開発: vite, @vitejs/plugin-react, vite-plugin-pwa, workbox-window, typescript, vitest, @types/*。

## オフライン（仕様 §9）

1. ビルド時に Vite プラグイン（`scripts/lib/asset-manifest.mjs`）が `asset-manifest.json` を出力する。中身は `public/data/*.json`・`images.json` に載った全画像・`public/lab/` の全素材のパス、バイト数、SHA-256、データ版（全ハッシュから算出）、問題数。dev サーバーでも同じものを配信。
2. 設定画面の「すべて保存」で、マニフェストの全ファイルを `fetch` → サイズと SHA-256 を検証 → Cache Storage `gr4-content-<版>` に格納。並列 4・各 3 回まで再試行。進捗は N/M 件と MB で表示。
3. 全件が `cache.match` で確認できたときだけ、`gr4-meta` キャッシュの「有効版ポインタ」を新しい版に切り替え、古い `gr4-content-*` を削除。1 件でも失敗したらポインタは旧版のまま（旧版で引き続き動く）。失敗分だけ再試行できる。
4. Service Worker は workbox の生成物に `importScripts('content-sw.js')` で自作ハンドラを足す。`data/` `img/` `lab/` へのリクエストは有効版キャッシュ → 他の版 → ネットの順で返す。ダウンロード中のリクエストは `?gr4dl=` 付きで SW を素通りさせる。
5. アプリ本体の更新は registerType `prompt`。workbox は新しい precache を全部入れ終えてから waiting になるので、「更新」を押すまで旧版が動く。
6. 表示: 「オフライン準備完了（N/N問、画像全件）」は有効版ポインタと全件照合が両方そろったときだけ。ネット接続（`navigator.onLine`）は別の札で出す。`navigator.storage.persist()` の可否・`estimate()` の使用量も表示。

## 学習ロジック（仕様 §6）

- 1 問ごとの進捗 `QuestionProgress`: knowledge（unanswered / wrong / correct）と handsOn（unchecked / done / later）を別管理。回答ログ `AnswerRecord` も全件保存。
- 間隔反復（`src/domain/srs.ts`）: 段階 = [3, 7, 14, 30] 日。誤答 → 翌日（翌 0 時以降）に期限、段階を 2 つ下げる。正解 → 段階を 1 つ上げてその日数後。セッション内の誤答は末尾に 1 回だけ再出題（再出題の回答は予定を変えない）。
- 今日の10問: 期限到来 → 未回答 → 正答率の低い分野 → 残り の順で 10 問。選択肢は表示のたびにシャッフル。
- 履歴 JSON のエクスポート／インポート（マージ。問題ごとに updatedAt が新しい方、ログは id で重複排除）。ID は問題 ID をそのまま使うので、問題を追加しても履歴は保たれる。

## データ

- 実データは実行時に `BASE_URL + data/*.json` から読む（別エージェント担当）。無い・空のときは `src/fixtures/` のサンプルに切り替え、画面上部に「サンプルデータ表示中」と出す。
- 通常は `verificationStatus: "verified"` だけ出題。設定の「開発: 下書きも表示」で draft も出す。
- 分野 ID は `src/domain/categories.ts` で日本語名に対応（別名も吸収、未知の ID はそのまま表示）。
- 契約の補足（content/data-notes.md と合わせた）: `practice.restore`（元に戻す方法、文字列か配列）・`practice.compareImageIds`（解説の比較画像）・辞典の `verificationStatus` に対応。ホットスポットは circle = 中心 x, y と半径 r（幅比）、rect = 左上 x, y と w, h。手順中の［メニュー名］は札、→ は階層として表示。

## 設定ラボ

- `public/lab/lab.json`（自分の担当）に場面を定義。Canvas 2D で毎回描き直す（変更時に requestAnimationFrame で 1 回）。プレビュー幅は最大 960px。
- 露出: `EV100 = log2(N²/t) − log2(ISO/100)`。ずれ = 場面の測光 EV − 設定 EV。P/Av/Tv・ISO AUTO はカメラ側が足りない値を決める（Av/P は 1/60 より遅くなると ISO を上げる、上限 6400）。描画は sRGB → リニア → 2^(ずれ − 場面の適正オフセット) 倍 → 戻す。雪は適正オフセット +1.7（補正なしだと灰色）。
- 背景ぼけ: 薄レンズの錯乱円 `c = f²/N · |b−s| / (b·(s−f))`、f = 18.3mm・APS-C 幅 23.5mm（GR IV の値は要確認）を画素に換算。ぼかしは縮小→拡大の 2 回（iOS Safari は `ctx.filter` が使えないため）。
- 動体ブレ: 被写体の速さ（px/秒）× 露光時間、被写体を最大 16 回ずらして重ねる。1/8 秒より遅いと全体に手ブレ風のぼけ。
- ノイズ: σ ∝ √(ISO/100)。WB: 場面の光の色温度と WB プリセットの比でゲイン。イメージコントロール: 彩度・コントラスト曲線・チャンネル曲線・白黒・周辺減光の組み合わせ（名称は GR 風、実機の効果とは別物）。
- 白飛び: 処理前にリニアで 1 を超えた画素の割合。2% を超えたら警告、ゼブラ表示を重ねられる。
- 変えた設定のひと言（`src/lab/callouts.ts`）: 「F値を小さく（F5.6→F2.8）→ 背景のボケが強くなる」＋ 2 行目に明るさの行方（Av/Tv/P/ISO AUTO ならどれが自動で合わせたか、M なら明るさが何段変わったか）。文言の表はこのファイルにまとめ、`tests/callouts.test.ts` で検査。プレビューの下の枠に出し、約 2.5 秒で消える。同じつまみを続けて動かす間は最初の値からまとめて出す。読み上げは `aria-live="polite"`。
- お題: lab.json の条件式（`bgBlurPx >= 12` など）を `src/lab/challenges.ts` が判定。ヒントの操作部は一般的な言い方に留め、GR 固有の記述はコードに「要確認」と書く。

### 画像担当に渡すレイヤーの仕様

各場面フォルダ `public/lab/<scene-id>/` に 2 枚（WebP）。元の PNG は `_trash/lab-png/`（git 管理外）。

| ファイル | サイズ | 内容 |
| --- | --- | --- |
| `background.webp` | 1200×800、不透明（cwebp -q 82） | 被写体を抜いた背景。**適正露出・ニュートラルな色**（WB はその場の光で正しく合わせた状態）。ぼかしはアプリ側で掛けるので全面にピントが合ったもの |
| `subject.webp` | 1200×800、透過（cwebp -q 90 -alpha_q 100。アルファは可逆） | 被写体だけ（周りは透明）。背景と位置を合わせ、同じサイズで重なる |

- 場面: `cafe`（カフェのコップ、電球色 3200K、近距離）、`street`（歩く人、日中、左→右に移動）、`snow`（雪景色、測光より +1.7 段が適正）。
- 差し替えたら lab.json の `layers` のパスを合わせる。サイズを変えるなら `width`/`height` も合わせる。

## ファイル構成

```
index.html / vite.config.ts / tsconfig.json
scripts/  validate.mjs（CLI）, make-placeholders.mjs（アイコン。`--lab` でラボの仮画像も）, lib/{validate,asset-manifest,png}.mjs
public/   content-sw.js, icons/, lab/（自分）, data/ img/（別エージェント）
src/
  main.tsx App.tsx router.ts styles.css
  domain/   types, categories, srs, shuffle, session, history
  data/     loader.ts（実データ＋フィクスチャ切替）
  store/    db.ts（IndexedDB）, progress.ts（React フック）
  offline/  contentCache.ts, useOffline.ts
  lab/      exposure.ts, color.ts, render.ts, challenges.ts, callouts.ts, types.ts
  components/ CameraDiagram, StepList, Photo, Verdict など
  screens/  Home, Categories, Quiz（回答・実機操作を含む）, Result, Review, Dictionary, Progress, Settings, Lab
  fixtures/ サンプル JSON と仮画像（SVG）
tests/    srs, shuffle, session, validate, history, exposure, challenges, callouts
.github/workflows/pages.yml
```

## テスト計画

- vitest（node 環境）: 間隔反復の日付計算と段階の上げ下げ、シャッフルの偏りと非破壊、今日の10問の優先順、検証スクリプト（正常・ID 重複・存在しない正解 ID・画像参照切れ・出典なし・不正な検証状況）、履歴のエクスポート／インポートとマージ、ラボの露出計算（EV、Av/Tv/M/P・ISO AUTO、雪の適正、ぼけ量の単調性、動体ブレ）とお題判定。
- `npm run validate`: 実データがあれば `public/data`、無ければフィクスチャを検査。`public/lab/lab.json` も検査。
- 手動: `npm run build && npm run preview` で主要画面、iPhone 幅のスクリーンショット（docs/shots/）。実機の機内モード受け入れテストは README の手順で。
