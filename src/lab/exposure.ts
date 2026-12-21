// 設定ラボの露出計算。学習用の近似で、実機の制御とは異なる。

import type { ExposureResult, LabScene, LabSettings } from './types';

export const APERTURES = [2.8, 3.2, 3.5, 4, 4.5, 5, 5.6, 6.3, 7.1, 8, 9, 10, 11, 13, 14, 16];

const SHUTTER_LABELS = [
  '1/4000', '1/3200', '1/2500', '1/2000', '1/1600', '1/1250', '1/1000', '1/800', '1/640', '1/500', '1/400', '1/320',
  '1/250', '1/200', '1/160', '1/125', '1/100', '1/80', '1/60', '1/50', '1/40', '1/30', '1/25', '1/20', '1/15', '1/13',
  '1/10', '1/8', '1/6', '1/5', '1/4', '0.3"', '0.4"', '0.5"', '0.6"', '0.8"', '1"', '1.3"', '1.6"', '2"', '2.5"', '3.2"', '4"',
];
/** [秒, 表示] の 1/3 段刻み。1/4000〜4 秒 */
export const SHUTTERS: { t: number; label: string }[] = SHUTTER_LABELS.map((label, i) => ({
  t: 2 ** ((i - 36) / 3), // i=36 が 1 秒
  label,
}));

/** ISO 100〜102400（1/3 段） */
export const ISOS: number[] = (() => {
  const nominal = [100, 125, 160, 200, 250, 320, 400, 500, 640, 800, 1000, 1250, 1600, 2000, 2500, 3200, 4000, 5000, 6400, 8000, 10000, 12800, 16000, 20000, 25600, 32000, 40000, 51200, 64000, 80000, 102400];
  return nominal;
})();

/** 露出補正 -5〜+5（1/3 段） */
export const COMPS: number[] = Array.from({ length: 31 }, (_, i) => (i - 15) / 3);

// ISO AUTO の範囲と、Av/P で ISO を上げ始める低速側の限界。
// 実機では上限・低速限界とも設定で変えられる（値は一般的な目安。GR IV の初期値は要確認）。
export const ISO_AUTO_MIN = 100;
export const ISO_AUTO_MAX = 6400;
export const AUTO_ISO_SLOW_LIMIT = 1 / 60;

// 光学の近似値。GR IV: 焦点距離 18.3mm・APS-C（横 23.5mm 前後）— 要確認（公式仕様で照合すること）
export const FOCAL_MM = 18.3;
export const SENSOR_WIDTH_MM = 23.5;

export function ev100(aperture: number, shutter: number, iso: number): number {
  return Math.log2((aperture * aperture) / shutter) - Math.log2(iso / 100);
}

/** 対数で一番近い値 */
export function snapLog(value: number, list: readonly number[]): number {
  let best = list[0];
  let bestD = Infinity;
  for (const v of list) {
    const d = Math.abs(Math.log2(v) - Math.log2(value));
    if (d < bestD) {
      bestD = d;
      best = v;
    }
  }
  return best;
}

export const snapShutter = (t: number) => snapLog(t, SHUTTERS.map((s) => s.t));
export const shutterLabel = (t: number) => SHUTTERS.reduce((a, s) => (Math.abs(Math.log2(s.t / t)) < Math.abs(Math.log2(a.t / t)) ? s : a)).label;
export const formatAperture = (n: number) => `F${n % 1 === 0 ? n.toFixed(0) : n.toFixed(1)}`;
export function formatComp(c: number): string {
  const r = Math.round(c * 10) / 10;
  if (Math.abs(r) < 0.05) return '±0.0';
  return `${r > 0 ? '+' : '−'}${Math.abs(r).toFixed(1)}`;
}

const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));
const T_MIN = SHUTTERS[0].t;
const T_MAX = SHUTTERS[SHUTTERS.length - 1].t;

/** 薄レンズの錯乱円（直径、mm）→ 画像幅 imgW の画素に換算 */
export function backgroundBlurPx(aperture: number, subjectM: number, backgroundM: number, imgW: number): number {
  const f = FOCAL_MM;
  const s = subjectM * 1000;
  const b = backgroundM * 1000;
  if (s <= f || b <= f) return 0;
  const c = ((f * f) / aperture) * (Math.abs(b - s) / (b * (s - f)));
  return (c / SENSOR_WIDTH_MM) * imgW;
}

export function noiseSigmaForIso(iso: number): number {
  return iso <= 100 ? 0.8 : 1.2 * Math.sqrt(iso / 100);
}

/** 遅いシャッターでの手ブレ風のぼけ（手ブレ補正の有無で実際は大きく変わる。目安） */
export function shakeBlurPx(shutter: number): number {
  if (shutter <= 1 / 4) return 0;
  return clamp(Math.log2(shutter / 0.25) * 3 + 2, 0, 12);
}

export function computeExposure(s: LabSettings, scene: LabScene): ExposureResult {
  const meter = scene.light.meterEV;
  // 補正込みで狙う設定 EV（ISO100 換算）。測光基準より comp 段明るくする
  const target = meter - s.comp;
  const isoAuto = s.iso === 'AUTO';
  let iso = isoAuto ? ISO_AUTO_MIN : (s.iso as number);
  let N = s.aperture;
  let t = s.shutter;
  const auto = { aperture: false, shutter: false, iso: isoAuto };

  const shutterFor = (n: number, i: number) => (n * n) / 2 ** (target + Math.log2(i / 100));
  const apertureFor = (time: number, i: number) => Math.sqrt(time * 2 ** (target + Math.log2(i / 100)));
  const isoFor = (n: number, time: number) => 100 * 2 ** (Math.log2((n * n) / time) - target);

  if (s.mode === 'Av' || s.mode === 'P') {
    if (s.mode === 'P') {
      // 簡単なプログラム線図: 暗いほど開放、明るいほど少し絞る
      N = clamp(2.8 * 2 ** ((target - 10) / 4), 2.8, 11);
      N = snapLog(N, APERTURES);
      auto.aperture = true;
    }
    auto.shutter = true;
    t = shutterFor(N, iso);
    if (isoAuto && t > AUTO_ISO_SLOW_LIMIT) {
      iso = clamp(isoFor(N, AUTO_ISO_SLOW_LIMIT), ISO_AUTO_MIN, ISO_AUTO_MAX);
      iso = snapLog(iso, ISOS);
      t = shutterFor(N, iso);
    }
    t = snapShutter(clamp(t, T_MIN, T_MAX));
  } else if (s.mode === 'Tv') {
    auto.aperture = true;
    N = apertureFor(t, iso);
    if (isoAuto && N < APERTURES[0]) {
      iso = clamp(isoFor(APERTURES[0], t), ISO_AUTO_MIN, ISO_AUTO_MAX);
      iso = snapLog(iso, ISOS);
      N = apertureFor(t, iso);
    }
    N = snapLog(clamp(N, APERTURES[0], APERTURES[APERTURES.length - 1]), APERTURES);
  } else if (isoAuto) {
    // M + ISO AUTO: ISO で合わせる（露出補正が効く）
    iso = snapLog(clamp(isoFor(N, t), ISO_AUTO_MIN, ISO_AUTO_MAX), ISOS);
  }

  const settingsEV = ev100(N, t, iso);
  const stopsVsMeter = meter - settingsEV;
  const manualFixed = s.mode === 'M' && !isoAuto;
  const limited = !manualFixed && Math.abs(stopsVsMeter - s.comp) > 0.25;
  const motion = scene.subject.motion;
  return {
    aperture: N,
    shutter: t,
    iso,
    auto,
    settingsEV,
    stopsVsMeter,
    exposureError: stopsVsMeter - scene.light.idealOffset,
    limited,
    bgBlurPx: backgroundBlurPx(N, scene.subject.distanceM, scene.backgroundDistanceM, scene.width),
    motionBlurPx: motion ? motion.speedPxPerSec * t : 0,
    shakeBlurPx: shakeBlurPx(t),
    noiseSigma: noiseSigmaForIso(iso),
  };
}
