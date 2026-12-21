// 設定ラボの描画（Canvas 2D）。iOS Safari は ctx.filter が使えないため、
// ぼかしは縮小→拡大、動体ブレは 'lighter' 合成で平均、色は 1 回の画素ループで処理する。

import type { RenderStats } from './challenges';
import { buildLookLuts, findLook, wbGains } from './color';
import type { ExposureResult, LabScene, LabSettings } from './types';

type Img = CanvasImageSource & { width: number; height: number };

export interface RenderInput {
  bg: Img;
  subject: Img;
  scene: LabScene;
  settings: LabSettings;
  exp: ExposureResult;
  zebra: boolean;
}

const SRGB_TO_LIN = new Float32Array(256);
for (let i = 0; i < 256; i++) {
  const c = i / 255;
  SRGB_TO_LIN[i] = c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
}
const LIN_STEPS = 4096;
const LIN_TO_SRGB = new Uint8ClampedArray(LIN_STEPS + 1);
for (let i = 0; i <= LIN_STEPS; i++) {
  const c = i / LIN_STEPS;
  LIN_TO_SRGB[i] = Math.round((c <= 0.0031308 ? c * 12.92 : 1.055 * c ** (1 / 2.4) - 0.055) * 255);
}

function makeCanvas(w: number, h: number): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  return c;
}

export class LabRenderer {
  private work: HTMLCanvasElement;
  private layer: HTMLCanvasElement;
  private small1: HTMLCanvasElement;
  private small2: HTMLCanvasElement;
  private noise: Float32Array = new Float32Array(0);
  private w = 0;
  private h = 0;

  constructor(private out: HTMLCanvasElement) {
    this.work = makeCanvas(1, 1);
    this.layer = makeCanvas(1, 1);
    this.small1 = makeCanvas(1, 1);
    this.small2 = makeCanvas(1, 1);
  }

  setSize(w: number, h: number) {
    w = Math.max(1, Math.round(w));
    h = Math.max(1, Math.round(h));
    if (w === this.w && h === this.h) return;
    this.w = w;
    this.h = h;
    for (const c of [this.out, this.work, this.layer]) {
      c.width = w;
      c.height = h;
    }
    // ノイズは 1 回だけ作る（ほぼ正規分布: 一様乱数 3 個の和）
    this.noise = new Float32Array(w * h);
    for (let i = 0; i < this.noise.length; i++) this.noise[i] = (Math.random() + Math.random() + Math.random() - 1.5) * 2;
  }

  /** src を radius（画素）ぶんぼかして dst 全面に描く */
  private drawBlurred(dst: CanvasRenderingContext2D, src: CanvasImageSource, radius: number) {
    const { w, h } = this;
    if (radius < 0.6) {
      dst.drawImage(src, 0, 0, w, h);
      return;
    }
    const f = Math.min(48, Math.max(1.5, radius / 1.2));
    const w1 = Math.max(2, Math.round(w / f));
    const h1 = Math.max(2, Math.round(h / f));
    const w2 = Math.min(w, w1 * 2);
    const h2 = Math.min(h, h1 * 2);
    this.small1.width = w1;
    this.small1.height = h1;
    this.small2.width = w2;
    this.small2.height = h2;
    const c1 = this.small1.getContext('2d')!;
    const c2 = this.small2.getContext('2d')!;
    c1.imageSmoothingQuality = 'high';
    c2.imageSmoothingQuality = 'high';
    dst.imageSmoothingQuality = 'high';
    c1.clearRect(0, 0, w1, h1);
    c1.drawImage(src, 0, 0, w1, h1);
    c2.clearRect(0, 0, w2, h2);
    c2.drawImage(this.small1, 0, 0, w2, h2);
    dst.drawImage(this.small2, 0, 0, w, h);
  }

  render(input: RenderInput): RenderStats {
    const { w, h } = this;
    const { scene, settings, exp } = input;
    const k = w / scene.width;
    const ctx = this.work.getContext('2d', { willReadFrequently: true })!;
    ctx.globalCompositeOperation = 'source-over';
    ctx.globalAlpha = 1;
    ctx.clearRect(0, 0, w, h);

    // 1) 背景（被写界深度のぼけ。直径 → 半径）
    this.drawBlurred(ctx, input.bg, (exp.bgBlurPx * k) / 2);

    // 2) 被写体（動体ブレ）
    const lctx = this.layer.getContext('2d')!;
    lctx.clearRect(0, 0, w, h);
    const motion = scene.subject.motion;
    const d = exp.motionBlurPx * k;
    if (motion && d > 1) {
      const n = Math.min(24, Math.max(2, Math.ceil(d / 2)));
      lctx.globalCompositeOperation = 'lighter';
      lctx.globalAlpha = 1 / n;
      const len = Math.hypot(motion.dirX, motion.dirY) || 1;
      for (let i = 0; i < n; i++) {
        const off = (i / (n - 1) - 0.5) * d;
        lctx.drawImage(input.subject, (motion.dirX / len) * off, (motion.dirY / len) * off, w, h);
      }
      lctx.globalCompositeOperation = 'source-over';
      lctx.globalAlpha = 1;
    } else {
      lctx.drawImage(input.subject, 0, 0, w, h);
    }
    ctx.drawImage(this.layer, 0, 0);

    // 3) 遅いシャッターの手ブレ風
    if (exp.shakeBlurPx > 0) {
      lctx.clearRect(0, 0, w, h);
      lctx.drawImage(this.work, 0, 0);
      ctx.clearRect(0, 0, w, h);
      this.drawBlurred(ctx, this.layer, exp.shakeBlurPx * k);
    }

    // 4) 画素処理: 露出 → WB → 白飛び判定 → イメージコントロール → ノイズ → ゼブラ
    const img = ctx.getImageData(0, 0, w, h);
    const px = img.data;
    const gain = 2 ** exp.exposureError;
    const wb = wbGains(scene.light.kelvin, settings.wb);
    const tone: Uint8ClampedArray[] = [];
    const clipLut: Uint8Array[] = [];
    for (let c = 0; c < 3; c++) {
      const t = new Uint8ClampedArray(256);
      const cl = new Uint8Array(256);
      for (let v = 0; v < 256; v++) {
        const lin = SRGB_TO_LIN[v] * gain * wb[c];
        cl[v] = lin > 1.0001 ? 1 : 0;
        t[v] = LIN_TO_SRGB[Math.min(LIN_STEPS, Math.round(Math.min(1, lin) * LIN_STEPS))];
      }
      tone.push(t);
      clipLut.push(cl);
    }
    const look = findLook(settings.look);
    const [lr, lg, lb] = buildLookLuts(look);
    const sat = look.saturation;
    const sigma = exp.noiseSigma + (look.grain ?? 0);
    const vig = look.vignette ?? 0;
    const cx = w / 2;
    const cy = h / 2;
    const maxR2 = cx * cx + cy * cy;
    const stripe = Math.max(2, Math.round(w / 260));
    const noise = this.noise;
    const [t0, t1, t2] = tone;
    const [c0, c1, c2] = clipLut;
    let clipped = 0;
    let i = 0;
    for (let y = 0; y < h; y++) {
      const dy2 = (y - cy) * (y - cy);
      for (let x = 0; x < w; x++, i += 4) {
        const sr = px[i];
        const sg = px[i + 1];
        const sb = px[i + 2];
        // 3 色とも飽和したところだけ白飛び（赤い服など 1 色だけ飽和したものは含めない）
        const isClip = c0[sr] & c1[sg] & c2[sb];
        clipped += isClip;
        let r = t0[sr];
        let g = t1[sg];
        let b = t2[sb];
        if (look.bw) {
          const yv = 0.2126 * r + 0.7152 * g + 0.0722 * b;
          r = g = b = yv;
        } else if (sat !== 1) {
          const yv = 0.2126 * r + 0.7152 * g + 0.0722 * b;
          r = yv + (r - yv) * sat;
          g = yv + (g - yv) * sat;
          b = yv + (b - yv) * sat;
        }
        r = lr[r < 0 ? 0 : r > 255 ? 255 : r | 0];
        g = lg[g < 0 ? 0 : g > 255 ? 255 : g | 0];
        b = lb[b < 0 ? 0 : b > 255 ? 255 : b | 0];
        if (vig > 0) {
          const f = 1 - vig * (((x - cx) * (x - cx) + dy2) / maxR2);
          r *= f;
          g *= f;
          b *= f;
        }
        if (sigma > 0.5) {
          const nv = noise[i >> 2] * sigma;
          r += nv;
          g += nv;
          b += nv;
        }
        if (input.zebra && isClip && (((x + y) / stripe) | 0) % 3 === 0) {
          // 細い縞を半透明で重ねる（写真が見えなくならないように）
          r *= 0.55;
          g *= 0.55;
          b *= 0.55;
        }
        px[i] = r;
        px[i + 1] = g;
        px[i + 2] = b;
        px[i + 3] = 255;
      }
    }
    this.out.getContext('2d')!.putImageData(img, 0, 0);
    return { clipRatio: clipped / (w * h) };
  }
}

export function loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.decoding = 'async';
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error(`画像を読み込めません: ${src}`));
    img.src = src;
  });
}
