// ホワイトバランスとイメージコントロール風の色づくり（見え方のイメージ）。
// 名称は GR の表示を参考にしたもの。実機の名称・効果とは異なる可能性がある — 要確認。

export interface WbPreset {
  id: string;
  label: string;
  /** null = オート */
  kelvin: number | null;
}

export const WB_PRESETS: WbPreset[] = [
  { id: 'auto', label: 'オート', kelvin: null },
  { id: 'daylight', label: '太陽光', kelvin: 5200 },
  { id: 'shade', label: '日陰', kelvin: 7500 },
  { id: 'cloudy', label: '曇天', kelvin: 6000 },
  { id: 'fluorescent', label: '蛍光灯', kelvin: 4200 },
  { id: 'tungsten', label: '白熱灯', kelvin: 3000 },
];

/** Tanner Helland の近似。0〜1 の RGB */
export function kelvinToRgb(k: number): [number, number, number] {
  const t = k / 100;
  let r: number;
  let g: number;
  let b: number;
  if (t <= 66) {
    r = 255;
    g = 99.4708025861 * Math.log(t) - 161.1195681661;
    b = t <= 19 ? 0 : 138.5177312231 * Math.log(t - 10) - 305.0447927307;
  } else {
    r = 329.698727446 * (t - 60) ** -0.1332047592;
    g = 288.1221695283 * (t - 60) ** -0.0755148492;
    b = 255;
  }
  const c = (v: number) => Math.min(255, Math.max(0, v)) / 255;
  return [c(r), c(g), c(b)];
}

/**
 * WB のゲイン（リニア）。素材は「その場の光で正しく WB を合わせた状態」で作ってあるので、
 * 光の色 / WB の想定色 の比を掛けると、合っていない WB の色かぶりになる。
 */
export function wbGains(sceneKelvin: number, wbId: string): [number, number, number] {
  const preset = WB_PRESETS.find((p) => p.id === wbId) ?? WB_PRESETS[0];
  // オートは少しだけ雰囲気を残す（電球の暖かさ・日陰の青さが 2 割ほど残る）
  const assumed = preset.kelvin ?? sceneKelvin + (5200 - sceneKelvin) * 0.2;
  const light = kelvinToRgb(sceneKelvin);
  const ref = kelvinToRgb(assumed);
  const g = [light[0] / ref[0], light[1] / ref[1], light[2] / ref[2]];
  // 明るさを保つ（輝度で正規化）
  const y = 0.2126 * g[0] + 0.7152 * g[1] + 0.0722 * g[2];
  return [g[0] / y, g[1] / y, g[2] / y];
}

export interface Look {
  id: string;
  label: string;
  saturation: number;
  /** S 字の強さ。1 = そのまま */
  contrast: number;
  bw: boolean;
  /** 黒の持ち上げ（0〜1） */
  lift?: number;
  /** チャンネル別のガンマ（クロスプロセス等） */
  channelGamma?: [number, number, number];
  /** 色の足し引き（-1〜1、出力にかける） */
  tint?: [number, number, number];
  /** 白黒の調色（0〜1 の RGB 倍率） */
  tone?: [number, number, number];
  vignette?: number;
  grain?: number;
}

export const LOOKS: Look[] = [
  { id: 'standard', label: 'スタンダード', saturation: 1, contrast: 1, bw: false },
  { id: 'vivid', label: 'ビビッド', saturation: 1.4, contrast: 1.15, bw: false },
  { id: 'posi', label: 'ポジフィルム調', saturation: 1.3, contrast: 1.25, bw: false, channelGamma: [0.97, 1, 1.05], tint: [0.01, 0, -0.015] },
  { id: 'negative', label: 'ネガフィルム調', saturation: 0.8, contrast: 0.85, bw: false, lift: 0.06, tint: [0.02, 0.01, -0.03] },
  { id: 'bleach', label: 'ブリーチバイパス', saturation: 0.45, contrast: 1.35, bw: false },
  { id: 'retro', label: 'レトロ', saturation: 0.7, contrast: 0.9, bw: false, lift: 0.05, tint: [0.05, 0.02, -0.06], vignette: 0.35 },
  { id: 'cross', label: 'クロスプロセス', saturation: 1.2, contrast: 1.2, bw: false, channelGamma: [0.85, 0.92, 1.25], tint: [0.02, 0.03, -0.04] },
  { id: 'mono', label: 'モノトーン', saturation: 0, contrast: 1, bw: true },
  { id: 'soft-mono', label: 'ソフトモノトーン', saturation: 0, contrast: 0.8, bw: true, lift: 0.05 },
  // 「ハード白黒」はこの名前で扱う（実機の名称は要確認）
  { id: 'hard-mono', label: 'ハードモノトーン', saturation: 0, contrast: 1.5, bw: true },
  { id: 'hicon-bw', label: 'ハイコントラスト白黒', saturation: 0, contrast: 2.2, bw: true, vignette: 0.55, grain: 10 },
];

export function findLook(id: string): Look {
  return LOOKS.find((l) => l.id === id) ?? LOOKS[0];
}

/** 0〜1 → 0〜1 の S 字（contrast > 1 で強く） */
export function sCurve(x: number, contrast: number): number {
  if (contrast === 1) return x;
  // 中点 0.5 を通るロジスティック風
  const k = contrast;
  const y = x < 0.5 ? 0.5 * (2 * x) ** k : 1 - 0.5 * (2 * (1 - x)) ** k;
  return y;
}

/** 各チャンネルの出力 LUT（0〜255）。彩度は別に掛ける */
export function buildLookLuts(look: Look): [Uint8ClampedArray, Uint8ClampedArray, Uint8ClampedArray] {
  const luts: Uint8ClampedArray[] = [];
  for (let c = 0; c < 3; c++) {
    const lut = new Uint8ClampedArray(256);
    for (let v = 0; v < 256; v++) {
      let x = v / 255;
      if (look.channelGamma) x = x ** look.channelGamma[c];
      x = sCurve(x, look.contrast);
      if (look.lift) x = look.lift + x * (1 - look.lift);
      if (look.tint) x = x + look.tint[c] * (1 - Math.abs(2 * x - 1));
      lut[v] = Math.round(Math.min(1, Math.max(0, x)) * 255);
    }
    luts.push(lut);
  }
  return luts as [Uint8ClampedArray, Uint8ClampedArray, Uint8ClampedArray];
}
