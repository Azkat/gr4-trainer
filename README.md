# GR IV トレーナー（非公式）

RICOH GR IV の「この場面で何を調整するか」「GR のどこを触るか」を、写真付きクイズと実機操作で覚える個人用の学習アプリ（PWA）です。iPhone のホーム画面に追加すると、機内モードでも全機能が使えます。

> **非公式アプリです。** 個人が作った学習用のアプリで、リコーイメージング株式会社の製品・サービスではありません。RICOH・GR は同社の商標です。操作の説明は公式マニュアルと実機で確かめてから公開していますが、機種・ファームウェアによって違うことがあります。

仕様は [docs/SPEC.md](docs/SPEC.md)、技術設計は [docs/DESIGN.md](docs/DESIGN.md)。

## 開発

Node.js 22 以上（22.3 で確認）。

```sh
npm install
npm run dev        # http://localhost:5173/ で開発サーバー
npm test           # 単体テスト（vitest）
npm run validate   # 問題データの検査（public/data が無ければ src/fixtures を検査）
npm run build      # dist/ に静的ファイルを出力（tsc の型検査つき）
npm run preview    # ビルド結果を http://localhost:4173/gr4-trainer/ で確認
```

- `public/data/questions.json` が無い・空のときは、`src/fixtures/` の開発用サンプルで動きます（画面上部に「開発用サンプルデータを表示中」）。
- 開発サーバーでは Service Worker は動きません。オフラインの確認は `npm run build && npm run preview` で。

## GitHub Pages のサブパス

ビルド時の公開パスは既定で `/gr4-trainer/` です。公開 URL は **https://azkat.github.io/gr4-trainer/**（リポジトリ `Azkat/gr4-trainer`）。

- 別のパスにする: `BASE_PATH=/別の名前/ npm run build`
- ドメイン直下に置く: `BASE_PATH=/ npm run build`
- 画面遷移はハッシュ（`#/quiz` など）なので、サブパスでもリロードで 404 になりません。

公開: `tools/deploy-pages.sh` を実行すると、検査・テスト・ビルドのあと `dist` を gh-pages ブランチへ上げます（GitHub Pages の Source は gh-pages / root）。公開 URL は https://azkat.github.io/gr4-trainer/ 。HTTPS で配信されるので PWA として動きます。GitHub Actions で自動公開したい場合は、workflow 権限を足してから `.github/workflows/pages.yml` を置き直します。

## iPhone のホーム画面に追加する

1. iPhone の Safari で公開 URL を開く。
2. 共有ボタン → 「ホーム画面に追加」 → 「追加」。
3. ホーム画面のアイコンから起動する（全画面で開きます）。

ホーム画面から使うと、Safari のタブで使うより保存データが消されにくくなります。

## すべてオフライン保存する

1. オンラインでアプリを開くと、問題・写真・操作図・操作辞典・設定ラボの素材を自動で一括保存します。合計は約 2.2MB（アプリ本体 約 0.35MB＋素材 36 件 約 1.8MB）。
2. 「設定・オフライン」で **「オフライン準備完了（N/N問、画像全件）」** と出ていれば完了です。
   - 進み具合は件数と MB で表示されます。失敗したファイルがあれば一覧が出るので「失敗分を再試行」を押します。前の版がある場合、失敗しても前の版のまま使えます。
   - 「削除されにくい保存」が「未許可」なら「削除されにくい保存を要求」を押します（iPhone では許可されないこともあります）。
   - 調子が悪いときは「再ダウンロード」で全件を取り直せます。学習履歴は消えません。
3. 学習履歴は「書き出す（JSON）」でときどきバックアップしてください（iPhone は共有シートから「ファイルに保存」）。別の端末では「読み込む」でマージできます。

アプリの更新があると「新しいバージョンの準備ができました」と出ます。新しい版の保存が終わってから切り替わるので、途中で圏外になっても前の版で動き続けます。問題データの更新も、全件の保存と照合が済むまで前の版を使います。

## 機内モードの受け入れテスト

旅行前に一度やっておくと安心です。

1. オンラインでホーム画面のアプリを開き、「設定・オフライン」が「オフライン準備完了（N/N問、画像全件）」になるまで待つ。
2. iPhone を機内モードにする（Wi-Fi もオフ）。
3. アプリを上にスワイプして完全に終了し、ホーム画面から起動し直す。
4. 確認すること:
   - ホームの札が「オフライン・保存済み」になっている（「準備完了」と「ネット接続なし」は別に表示されます）。
   - 「今日の10問」で、まだ解いていない問題も写真付きで出る。回答後に操作図とハイライトが出る。
   - 「操作できた／あとで試す」を押して、習得状況の数字が増える。
   - 「操作辞典」で項目を開くと操作図が出る。
   - 「設定ラボ」の 3 場面すべてでプレビューが動く。
5. もう一度アプリを終了して起動し、4 で記録した履歴が残っていることを確かめる。
6. 機内モードを解除する。

## コンテンツの追加

問題・画像・操作図・操作辞典はすべてデータで管理し、画面のコードには埋め込んでいません。

| ファイル | 中身 |
| --- | --- |
| `public/data/questions.json` | `{ "version": "…", "questions": [ … ] }`。1 問の形は SPEC.md §7。任意で `practice.restore`（元に戻す方法）、`practice.compareImageIds`（比較画像） |
| `public/data/images.json` | `{ "images": [ { "id", "path", "alt", "credit", "license", "models", "kind" } ] }`。`path` は `public/` からの相対パス（例 `img/scenes/cafe-cup-001.webp`） |
| `public/data/hotspots.json` | 操作図ごとのホットスポット。座標は画像に対する 0〜1。`circle` は中心 x, y と半径 r（幅に対する比）、`rect` は左上 x, y と幅 w・高さ h |
| `public/data/dictionary.json` | 操作辞典。目的・キーワード・おすすめ・手順・ホットスポット・関連問題 |
| `public/img/` | シーン写真（WebP/JPEG）と操作図 |
| `public/lab/lab.json` | 設定ラボの場面とお題。レイヤーは `public/lab/<場面>/{background,subject}.webp`（仕様は DESIGN.md） |
| `src/lab/callouts.ts` | 設定ラボで設定を変えたときのひと言（「F値を小さく → 背景のボケが強くなる」など）の文言表 |

手順:

1. 画像を `public/img/` に置き、`images.json` に登録する。
2. 問題を `questions.json` に追加する。**ID は一度決めたら変えない**（学習履歴は ID で結び付いています）。
3. 公式マニュアル・実機で確認できるまで `verificationStatus` は `"draft"`。確認できたら `"verified"` にする。通常は verified だけが出題されます（「設定・オフライン」→「開発」で下書きも表示できます）。
4. `questions.json` の `version` を上げる。
5. `npm run validate` でエラー 0 を確認する（問題数・ID 重複・正解 ID・画像やホットスポットの参照・出典・検証状況・画像ファイルの有無）。
6. ビルドすると保存対象の一覧 `asset-manifest.json` が作り直され、利用者の端末では次回オンライン時に新しい版が一括保存されます。
