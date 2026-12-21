#!/usr/bin/env node
// 設定ラボの仮レイヤー画像とアプリアイコンを作る（依存なし）。
// 既定ではアイコンだけ作る。ラボの仮レイヤー（PNG）は --lab のときだけ書き出す（本物は public/lab/*/*.webp）。

import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { Raster } from './lib/png.mjs';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const W = 1200;
const H = 800;

function rng(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const lerp = (a, b, t) => a + (b - a) * t;
const mixc = (c1, c2, t) => [lerp(c1[0], c2[0], t), lerp(c1[1], c2[1], t), lerp(c1[2], c2[2], t), 1];

function save(rel, raster) {
  const out = join(root, 'public', rel);
  mkdirSync(dirname(out), { recursive: true });
  writeFileSync(out, raster.png());
  console.log(`  ${rel}`);
}

// ---------- カフェ（近距離のコップ、背景に小さな灯り） ----------
function cafe() {
  const r = rng(1);
  const bg = new Raster(W, H);
  bg.paint((x, y) => mixc([92, 70, 56], [140, 110, 86], y / 560));
  // 窓
  bg.rect(80, 70, 300, 360, [70, 55, 45]);
  bg.rect(95, 85, 270, 330, [225, 232, 236]);
  bg.rect(225, 85, 10, 330, [70, 55, 45]);
  // 棚と瓶
  bg.rect(520, 150, 600, 14, [60, 44, 34]);
  bg.rect(520, 300, 600, 14, [60, 44, 34]);
  for (let i = 0; i < 12; i++) {
    const x = 540 + i * 48;
    const h = 60 + r() * 60;
    bg.rect(x, 150 - h, 30, h, [80 + r() * 120, 60 + r() * 90, 40 + r() * 60]);
    const h2 = 50 + r() * 70;
    bg.rect(x + 6, 300 - h2, 26, h2, [60 + r() * 140, 80 + r() * 80, 50 + r() * 90]);
  }
  // 小さな灯り（ぼけの見本）
  for (let i = 0; i < 26; i++) {
    const x = 450 + i * 28;
    const y = 50 + Math.sin(i * 0.6) * 18;
    bg.circle(x, y, 7, [255, 236, 190]);
  }
  for (let i = 0; i < 4; i++) bg.circle(180 + i * 290, 470, 16, [255, 220, 160]);
  // 奥のテーブル
  bg.rect(0, 540, W, 260, [120, 84, 58]);
  bg.paint((x, y) => (y > 540 ? [0, 0, 0, 0.25 * ((y - 540) / 260)] : [0, 0, 0, 0]));

  const sub = new Raster(W, H);
  // 手前のテーブル面（被写体と同じ距離）
  sub.polygon([[0, 640], [W, 640], [W, H], [0, H]], [150, 104, 70]);
  sub.rect(0, 636, W, 6, [110, 78, 52]);
  // コップ
  sub.ellipse(600, 668, 120, 20, [0, 0, 0, 0.35]);
  sub.rect(490, 420, 220, 240, (x) => mixc([235, 233, 228], [196, 194, 190], Math.abs(x - 560) / 150));
  sub.ellipse(600, 660, 110, 18, [205, 203, 198]);
  sub.ellipse(600, 420, 110, 22, [214, 210, 204]);
  sub.ellipse(600, 422, 96, 16, [96, 60, 36]);
  sub.ellipse(735, 530, 52, 64, [228, 226, 222]);
  sub.ellipse(735, 530, 30, 42, [0, 0, 0, 0]);
  // 取っ手の穴を抜く
  for (let y = 488; y < 572; y++) for (let x = 705; x < 766; x++) {
    if (((x - 735) / 30) ** 2 + ((y - 530) / 42) ** 2 <= 1) sub.px[(y * W + x) * 4 + 3] = 0;
  }
  sub.rect(510, 470, 18, 150, [255, 255, 255, 0.5]);
  save('lab/cafe/background.png', bg);
  save('lab/cafe/subject.png', sub);
}

// ---------- 街角（左から右へ歩く人） ----------
function street() {
  const r = rng(2);
  const bg = new Raster(W, H);
  bg.paint((x, y) => mixc([132, 176, 222], [214, 226, 238], Math.min(1, y / 420)));
  const pal = [[176, 168, 158], [120, 124, 132], [196, 186, 168], [150, 140, 130], [96, 100, 110]];
  let x = -20;
  while (x < W) {
    const w = 140 + r() * 140;
    const h = 260 + r() * 300;
    const c = pal[Math.floor(r() * pal.length)];
    bg.rect(x, 600 - h, w, h, c);
    for (let wy = 600 - h + 24; wy < 560; wy += 46) for (let wx = x + 16; wx < x + w - 30; wx += 40) bg.rect(wx, wy, 22, 28, [70, 84, 100]);
    x += w + 6;
  }
  bg.rect(0, 600, W, 70, [168, 166, 160]);
  bg.rect(0, 670, W, 130, [92, 94, 98]);
  for (let i = 0; i < 8; i++) bg.rect(40 + i * 160, 730, 90, 10, [220, 220, 214]);

  const sub = new Raster(W, H);
  const cx = 520;
  sub.ellipse(cx, 668, 70, 10, [0, 0, 0, 0.3]);
  // 脚
  sub.line(cx - 8, 520, cx - 40, 660, 24, [40, 44, 58]);
  sub.line(cx + 8, 520, cx + 36, 655, 24, [52, 56, 70]);
  sub.ellipse(cx - 46, 664, 20, 9, [30, 30, 30]);
  sub.ellipse(cx + 44, 660, 20, 9, [30, 30, 30]);
  // 体と腕
  sub.polygon([[cx - 38, 390], [cx + 38, 390], [cx + 44, 530], [cx - 44, 530]], [196, 64, 52]);
  sub.line(cx - 34, 400, cx - 64, 500, 18, [180, 56, 46]);
  sub.line(cx + 34, 400, cx + 70, 492, 18, [180, 56, 46]);
  sub.circle(cx - 66, 506, 11, [226, 186, 156]);
  sub.circle(cx + 72, 498, 11, [226, 186, 156]);
  // 頭
  sub.circle(cx, 354, 32, [226, 186, 156]);
  sub.ellipse(cx, 334, 34, 20, [44, 32, 26]);
  save('lab/street/background.png', bg);
  save('lab/street/subject.png', sub);
}

// ---------- 雪景色（明るい場面。測光どおりだと灰色になる） ----------
function snow() {
  const r = rng(3);
  const bg = new Raster(W, H);
  bg.paint((x, y) => mixc([150, 186, 226], [214, 226, 240], Math.min(1, y / 380)));
  bg.polygon([[0, 380], [260, 300], [520, 360], [820, 280], [W, 350], [W, 420], [0, 420]], [222, 228, 238]);
  for (let i = 0; i < 40; i++) {
    const tx = r() * W;
    const th = 30 + r() * 50;
    bg.polygon([[tx, 420 - th], [tx - th * 0.35, 425], [tx + th * 0.35, 425]], [44, 70, 60]);
  }
  bg.paint((x, y) => (y >= 420 ? mixc([238, 241, 247], [250, 251, 253], (y - 420) / 380) : [0, 0, 0, 0]));
  for (let i = 0; i < 6; i++) bg.ellipse(150 + i * 200, 520 + (i % 2) * 120, 160, 18, [214, 222, 236, 0.8]);

  const sub = new Raster(W, H);
  const cx = 760;
  sub.ellipse(cx + 30, 640, 60, 10, [180, 192, 214, 0.8]);
  sub.line(cx - 8, 560, cx - 14, 636, 18, [50, 50, 60]);
  sub.line(cx + 8, 560, cx + 14, 636, 18, [50, 50, 60]);
  sub.polygon([[cx - 32, 450], [cx + 32, 450], [cx + 44, 580], [cx - 44, 580]], [190, 40, 46]);
  sub.circle(cx, 424, 24, [230, 192, 164]);
  sub.ellipse(cx, 408, 28, 16, [240, 240, 240]);
  save('lab/snow/background.png', bg);
  save('lab/snow/subject.png', sub);
}

// ---------- アイコン（黒地に白い輪とアクセントの点） ----------
function icon(size, rel, padding) {
  const ras = new Raster(size, size);
  ras.rect(0, 0, size, size, [12, 12, 12]);
  const c = size / 2;
  const R = (size / 2) * (1 - padding);
  ras.circle(c, c, R, [240, 240, 240]);
  ras.circle(c, c, R * 0.78, [12, 12, 12]);
  ras.circle(c, c, R * 0.5, [60, 60, 60]);
  ras.circle(c, c, R * 0.32, [20, 20, 20]);
  ras.circle(c + R * 0.62, c - R * 0.62, R * 0.12, [255, 184, 0]);
  save(rel, ras);
}

console.log('仮画像を書き出し:');
if (process.argv.includes('--lab')) {
  cafe();
  street();
  snow();
}
icon(192, 'icons/icon-192.png', 0.22);
icon(512, 'icons/icon-512.png', 0.22);
icon(180, 'icons/apple-touch-icon.png', 0.18);
