// 依存なしの小さな RGBA ラスタと PNG 書き出し（仮画像・アイコン用）

import { deflateSync } from 'node:zlib';

const CRC_TABLE = (() => {
  const t = new Uint32Array(256);
  for (let n = 0; n < 256; n++) {
    let c = n;
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    t[n] = c >>> 0;
  }
  return t;
})();

function crc32(buf) {
  let c = 0xffffffff;
  for (let i = 0; i < buf.length; i++) c = CRC_TABLE[(c ^ buf[i]) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}

function chunk(type, data) {
  const len = Buffer.alloc(4);
  len.writeUInt32BE(data.length);
  const td = Buffer.concat([Buffer.from(type, 'ascii'), data]);
  const crc = Buffer.alloc(4);
  crc.writeUInt32BE(crc32(td));
  return Buffer.concat([len, td, crc]);
}

export function encodePng(width, height, rgba) {
  const raw = Buffer.alloc((width * 4 + 1) * height);
  for (let y = 0; y < height; y++) {
    raw[y * (width * 4 + 1)] = 0;
    rgba.copy ? rgba.copy(raw, y * (width * 4 + 1) + 1, y * width * 4, (y + 1) * width * 4) : raw.set(rgba.subarray(y * width * 4, (y + 1) * width * 4), y * (width * 4 + 1) + 1);
  }
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(width, 0);
  ihdr.writeUInt32BE(height, 4);
  ihdr[8] = 8;
  ihdr[9] = 6;
  return Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    chunk('IHDR', ihdr),
    chunk('IDAT', deflateSync(raw, { level: 9 })),
    chunk('IEND', Buffer.alloc(0)),
  ]);
}

/** 簡単な描画（2x2 のスーパーサンプリングで縁をなめらかに） */
export class Raster {
  constructor(w, h) {
    this.w = w;
    this.h = h;
    this.px = Buffer.alloc(w * h * 4);
  }
  blend(x, y, [r, g, b, a = 1], cover = 1) {
    if (x < 0 || y < 0 || x >= this.w || y >= this.h) return;
    const i = (y * this.w + x) * 4;
    const sa = a * cover;
    const da = this.px[i + 3] / 255;
    const oa = sa + da * (1 - sa);
    if (oa <= 0) return;
    const mix = (s, d) => Math.round((s * sa + d * da * (1 - sa)) / oa);
    this.px[i] = mix(r, this.px[i]);
    this.px[i + 1] = mix(g, this.px[i + 1]);
    this.px[i + 2] = mix(b, this.px[i + 2]);
    this.px[i + 3] = Math.round(oa * 255);
  }
  /** inside(x, y) → bool を 4 点で調べて塗る */
  fillShape(bbox, inside, color) {
    const [x0, y0, x1, y1] = bbox.map(Math.round);
    for (let y = Math.max(0, y0); y <= Math.min(this.h - 1, y1); y++) {
      for (let x = Math.max(0, x0); x <= Math.min(this.w - 1, x1); x++) {
        let n = 0;
        for (const [dx, dy] of [[0.25, 0.25], [0.75, 0.25], [0.25, 0.75], [0.75, 0.75]]) if (inside(x + dx, y + dy)) n++;
        if (n) this.blend(x, y, typeof color === 'function' ? color(x, y) : color, n / 4);
      }
    }
  }
  rect(x, y, w, h, color) {
    this.fillShape([x, y, x + w, y + h], (px, py) => px >= x && px < x + w && py >= y && py < y + h, color);
  }
  ellipse(cx, cy, rx, ry, color) {
    this.fillShape([cx - rx, cy - ry, cx + rx, cy + ry], (px, py) => ((px - cx) / rx) ** 2 + ((py - cy) / ry) ** 2 <= 1, color);
  }
  circle(cx, cy, r, color) {
    this.ellipse(cx, cy, r, r, color);
  }
  polygon(pts, color) {
    const xs = pts.map((p) => p[0]);
    const ys = pts.map((p) => p[1]);
    const inside = (x, y) => {
      let c = false;
      for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) {
        const [xi, yi] = pts[i];
        const [xj, yj] = pts[j];
        if (yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) c = !c;
      }
      return c;
    };
    this.fillShape([Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys)], inside, color);
  }
  /** 太さのある線 */
  line(x0, y0, x1, y1, width, color) {
    const dx = x1 - x0;
    const dy = y1 - y0;
    const len = Math.hypot(dx, dy) || 1;
    const nx = (-dy / len) * (width / 2);
    const ny = (dx / len) * (width / 2);
    this.polygon([[x0 + nx, y0 + ny], [x1 + nx, y1 + ny], [x1 - nx, y1 - ny], [x0 - nx, y0 - ny]], color);
  }
  /** 全面をグラデーションで塗る（fn(x, y) → color） */
  paint(fn) {
    for (let y = 0; y < this.h; y++) for (let x = 0; x < this.w; x++) this.blend(x, y, fn(x, y), 1);
  }
  png() {
    return encodePng(this.w, this.h, this.px);
  }
}
