# シーン画像の制作指示（画像担当向け）

- 枚数：22 枚（2×2 グリッド 5 バッチ＝20 枚 ＋ 単体生成 2 枚）
- 書き出し：`public/img/scenes/<id>.webp`、横 3:2、長辺 1600px 目安、WebP 品質 80 前後
- 登録：public/data/images.json に登録済み（credit「AI生成（Codex）」、license「自作（個人利用）」）
- 全プロンプト共通の末尾（各プロンプトに必ず付ける）:
  `Photorealistic photograph, as if shot on a compact camera with a 28mm-equivalent wide-angle lens, natural colors, 3:2 aspect ratio. No text, no letters, no logos, no watermarks, no camera visible in frame.`
- 看板やネオンは「文字が読めない抽象的な光の形」にする（文字禁止のため）。
- グリッドで作る場合は、4 コマそれぞれの指示を左上→右上→左下→右下の順に書き、コマ間に白い余白を入れて切り出しやすくする。
- グリッドで「見えるべき条件」が出なかったコマは、そのコマだけ単体で作り直す。
- 生成画像は光学効果の証明ではない（仕様書 §8）。比較の検証は将来、実機写真に差し替える。

---

## バッチ A：露出の失敗・明るさ（初級）

### snow-street-001（exposure-001, body-002 の参考）
- 見えるべきこと：晴天の雪景色なのに**雪が明らかに灰色**（露出アンダー）。白飛びはしていない。空は青い。
- Prompt: `A quiet residential street covered in fresh snow on a bright sunny day, low houses and a few parked bicycles, blue sky. The whole image is noticeably underexposed by about one stop so the snow looks dull gray instead of white, no blown highlights.`

### backlit-portrait-001（exposure-002, body-002）
- 見えるべきこと：明るい窓を背にした人物の**顔が暗く沈んでいる**。窓の外は明るい。
- Prompt: `A young adult sitting at a cafe table with their back to a large bright window, daytime. The camera exposed for the bright window, so the person's face and upper body are dark and underexposed, details of the face barely visible, window area bright but not completely white.`

### blown-sky-001（exposure-003）
- 見えるべきこと：白い建物の**壁が真っ白に飛び、凹凸やタイルの模様が見えない**。
- Prompt: `A white stucco building facade with windows and a balcony under harsh midday sun. The image is overexposed by more than one stop: the white wall is completely blown out to pure white with no texture, sky pale and washed out, shadows still visible under the balcony.`

### neon-night-001（exposure-004, body-005, menu-002）
- 見えるべきこと：夜の路地のネオン（文字なしの光の帯）。**暗がりが灰色っぽく浮き、ネオンの色が薄い**（露出オーバー）。
- Prompt: `A narrow back alley at night lined with small bars, glowing neon tubes shaped as abstract lines and circles (no letters), wet pavement. The image is overexposed: the dark areas look grayish and lifted, the neon colors look pale and partly washed out, slight noise.`

## バッチ B：光と色の雰囲気（初級）

### light-shadow-001（exposure-005, color-002）
- 見えるべきこと：強い日差しの路地、壁に**くっきりした斜めの光と濃い影**。カラーで撮った状態（白黒化はアプリ側で説明）。影はやや灰色っぽい。
- Prompt: `A sunlit narrow alley with a plain concrete wall, strong low-angle sunlight casting sharp diagonal shadows of a railing and a passing figure onto the wall, high contrast scene, shadows slightly gray rather than black, muted colors.`

### sunset-alley-001（color-001）
- 見えるべきこと：夕日が差し込む路地、オレンジの光と長い影。仕上がりはスタンダード（色は自然）。
- Prompt: `An old shopping alley at sunset, warm orange sunlight streaming in from the end of the street, long shadows of people and lamp posts, natural standard color rendering, not overly saturated.`

### architecture-001（color-003）
- 見えるべきこと：色のある建物の外壁と窓、青空。自然な色（クロスプロセス前の基準）。
- Prompt: `A mid-rise apartment building with a pastel-colored facade, rows of windows and air-conditioner units, clear blue sky, frontal view slightly from below, natural standard colors.`

### indoor-tungsten-001（color-004）
- 見えるべきこと：電球色の照明で**白いテーブルクロスが明らかにオレンジがかる**（WB 未補正）。
- Prompt: `A small dining room lit only by warm tungsten light bulbs at night, a table with a white tablecloth, plates and a vase. Strong orange color cast over everything, the white tablecloth looks clearly orange-yellow, uncorrected white balance.`

## バッチ C：ピント・近接（初級）

### window-flower-001（focus-001, body-004）
- 見えるべきこと：窓際に花が前後に並ぶ。**手前の一輪がぼけ、奥の花にピントが合っている**。
- Prompt: `Several potted flowers on a windowsill in soft daylight, one flower close to the camera in the foreground and others further back. The focus is on the flowers in the back; the nearest flower is clearly out of focus and soft, shallow depth of field.`

### focus-miss-001（focus-003）
- 見えるべきこと：手前の人物（上半身）が**ぼけ**、背景のビルが**くっきり**。全体の流れ（ブレ）はない。
- Prompt: `A person standing about one meter from the camera on a city sidewalk, buildings behind them. The focus missed the person: the buildings in the background are tack sharp while the person in the foreground is clearly blurred and out of focus, no motion blur.`

### cafe-food-001（focus-002）
- 見えるべきこと：ケーキの断面に**近づきすぎて全体がぼやけている**（最短撮影距離より近い）。
- Prompt: `An extreme close-up of a slice of layered strawberry shortcake on a plate, taken too close for the lens to focus, so the entire image is soft and out of focus, cream and strawberry layers recognizable but blurry.`

### cafe-cup-001（aperture-001）
- 見えるべきこと：カフェのテーブルのコップ（ガラスかマグ）。背景に店内。ぼけは中くらい（出題用の基準）。
- Prompt: `A glass of iced coffee on a wooden cafe table about 40 cm from the camera, cafe interior with shelves and windows in the background, moderate background blur, daylight.`

## バッチ D：奥行きと人物（初級〜中級）

### city-street-001（aperture-002, menu-003, body-001）
- 見えるべきこと：晴天の街並み。手前数メートルに看板（文字なし）、奥にビル。全体がほどほどにシャープ。遠くに切り取れる看板もある。
- Prompt: `A sunny city street scene, a blank signboard on a pole a few meters from the camera in the foreground, rows of shops and office buildings receding into the distance, another small blank sign far away, everything reasonably sharp, clear day.`

### portrait-distance-001（body-003, aperture-004）
- 見えるべきこと：人物のすぐ後ろに街路樹や建物があり、**背景のぼけが少ない**（背景が近すぎる）。
- Prompt: `A person standing outdoors about two meters from the camera, with a tree and a brick wall directly behind them less than a meter away. Background is only slightly blurred and still busy, wide-angle look.`

### park-bench-001（mode-001）
- 見えるべきこと：公園のベンチに座る人物、背景に木々と遊歩道。背景はほぼくっきり。
- Prompt: `A person sitting on a park bench reading, trees and a walking path behind them, afternoon light, background mostly in focus, relaxed atmosphere.`

### alley-snap-001（focus-004, menu-001）
- 見えるべきこと：日中の細い路地、**2〜3m 先を人が横切る**瞬間。スナップらしい構図。
- Prompt: `A narrow alley in daytime viewed from eye level, a pedestrian crossing the frame about two to three meters away mid-stride, potted plants and bicycles along the walls, candid street snapshot feel, sharp.`

## バッチ E：動きとブレ（初級〜中級）

### walking-person-001（shutter-001）
- 見えるべきこと：晴れた日中、横断歩道を歩く人物。動きのある姿勢（脚が開いている）。
- Prompt: `A person walking across a zebra crosswalk on a sunny day, captured mid-stride from the side at about four meters, city background, bright daylight, motion frozen.`

### waterfall-001（shutter-002）
- 見えるべきこと：晴れた渓流の小さな滝。**水しぶきが止まって写っている**（速いシャッター）。日なたで明るい。
- Prompt: `A small waterfall in a mountain stream on a bright sunny day, rocks and green moss, the water droplets and splashes are frozen sharp by a fast shutter speed, strong sunlight on the water.`

### indoor-night-blur-001（iso-001）
- 見えるべきこと：薄暗いバーのカウンター、グラスと人物が**手ブレで全体的にぶれている**。
- Prompt: `A dimly lit bar counter at night with glasses, bottles and a bartender, warm low light. The whole image shows camera shake: everything is smeared in the same direction with double edges, handheld slow shutter.`

### dim-room-f11-001（aperture-005）
- 見えるべきこと：薄暗い部屋のテーブルの小物。**全体が手ブレで二重にぶれ**、背景まで同じ方向に流れている。
- Prompt: `A small still life on a table in a dim living room in the evening, a cup, a book and a small plant. The entire image is blurred by camera shake in one direction, double outlines on all objects, background also shaken, dim available light.`

---

## 単体生成（比較画像。同一条件が大事なのでグリッド不可）

### cafe-cup-f28-compare（aperture-003 の出題画像）
- 見えるべきこと：コップにピント、**背景が大きくぼけて形が分からない**。
- Prompt: `A glass of iced coffee on a wooden cafe table about 40 cm from the camera, cafe interior with shelves, chairs and windows in the background. Shot at f/2.8: the glass is sharp, the background is strongly blurred into soft shapes.`

### cafe-cup-f8-compare（aperture-003 の比較）
- 見えるべきこと：**上と同じ構図・同じ光**で、背景の棚・椅子・窓の形が分かる。
- 作り方：f28 版を元画像にして、構図を変えずに背景だけくっきりさせる編集で作る（別生成にすると構図がずれる）。
- Prompt: `Same scene, same framing and lighting as the reference image: a glass of iced coffee on a wooden cafe table about 40 cm from the camera. Shot at f/8: the glass is sharp and the cafe background (shelves, chairs, windows) is only slightly soft and clearly recognizable.`
