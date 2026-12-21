# 出典一覧（sourceRefs の id 定義）

調査日: 2026-12-21。読み方は WebFetch（HTML の本文取得）のみ。ファイルのダウンロードはしていない。
各部名称の画像だけは、WebFetch が返した PNG（ツールの一時保存）を目視して配置を確認した。

| id | 資料 | URL | 実際に読んだ範囲 |
| --- | --- | --- | --- |
| `gr4-parts` | 各部名称（公式） | https://www.ricoh-imaging.co.jp/japan/products/gr-4/spec/parts.html | 操作部 1〜17 の名称一覧、撮影画面 39 項目・再生画面 18 項目の表示名、各部名称画像 3 枚（前面斜め・背面斜め・底面斜め）の配置 |
| `gr4-spec` | 仕様（公式） | https://www.ricoh-imaging.co.jp/japan/products/gr-4/spec/ | レンズ・絞り範囲・撮影距離・ISO・シャッター速度・露出モード・露出補正範囲・WB・イメージコントロール・フォーカスモード・スナップ距離・ND・クロップ・記録形式・内蔵メモリー |
| `gr4-faq` | GR IV FAQ（公式） | https://www.ricoh-imaging.co.jp/japan/support/faq/gr-4/ | 質問タイトル全件、および「露出補正のやり方」「イメージコントロール機能」「ダイレクトキー」「マクロ撮影」「画像の記録形式」「クロップ機能」「フォーカスフレームを中央に戻す方法」「プログラムライン」「バルブ/タイム/バルブタイマー」「プレビュー機能」「タッチパネルの操作」「NDフィルター」「手ぶれを軽減する機能」「ドライブモードの連続撮影」「ダイナミックレンジ補正」「再生設定メニュー/RAW現像」「フォーカスアシスト」「動画撮影機能（メニュー表）」の各回答 |
| `gr4-feature-02` | 特長［高機動力］（公式） | https://www.ricoh-imaging.co.jp/japan/products/gr-4/feature/02.html | プログラムオートEx、露出補正ボタン、露出モードごとのダイヤル割当カスタマイズ、U1/U2/U3、Snモード、フルプレススナップ、タッチ操作、起動時間 |
| `gr4-feature-03` | 特長［表現力］（公式） | https://www.ricoh-imaging.co.jp/japan/products/gr-4/feature/03.html | イメージコントロール 14 種、粒状感、クロップ 35mm/50mm、ND 2 段、マクロ 6〜15cm |
| `gr4-firmup` | 機能拡張ファームウェア（公式） | https://www.ricoh-imaging.co.jp/japan/products/gr-4/firmup/ | Ver.1.20（2026.10.21）「USERモード設定の復元」「モードメモリ：測距点」、Ver.1.11（2026.02.13）電子シャッター |
| `gr4-press-20250821` | 新製品発表ニュースリリース（公式） | https://news.ricoh-imaging.co.jp/rim_info/2025/20250821_041215.html | プログラムオートEx、Snモード、ADJレバーのダイヤル化、露出モードごとのダイヤル/露出補正ボタンのカスタマイズ、イメージコントロールの調整パラメーター（彩度・色相・キー・コントラスト・粒状感） |
| `gr4-manual-excerpt` | GR IV 使用説明書 PDF（公式） | https://www.ricoh-imaging.co.jp/resources/japan/support/man-pdf/gr-4_ja.pdf | **PDF 本体は 10MB 超のため WebFetch で読めず。** 公式ドメイン限定の Web 検索が返した本文抜粋のみ確認：露出モード表（絞り優先AE＝前電子ダイヤル：絞り値／後電子ダイヤル：—／露出補正ボタン：露出補正、シャッター優先AE＝後電子ダイヤル：シャッター速度）p.52〜54 付近、「USERモードダイヤル登録」（D1 メニュー）p.129 付近 |
| `general-photo` | 写真の一般原理 | — | F値と被写界深度、シャッター速度とブレ、ISOとノイズ、露出計の 18% グレー基準、色温度など。機種に依存しない一般知識 |

## 確認の扱い

- `gr4-manual-excerpt` は検索抜粋のみ。単独では verified にしない。
  - Av の前電子ダイヤル＝絞り値、Tv の後電子ダイヤル＝シャッター速度 は、`gr4-feature-02` / `gr4-press-20250821` の
    「Pで前電子ダイヤルを回すと絞り優先AE、後電子ダイヤルを回すとシャッター優先AEに移行（プログラムオートEx）」と整合するため、
    **初期設定の割り当てとして** verified 扱いにした（露出モードごとに割当を変更できる点を解説に明記）。PDF 本文での頁照合は needs-check に残す。
  - USERモードダイヤル登録のメニュー階層は抜粋のみで裏付けがないため draft。
