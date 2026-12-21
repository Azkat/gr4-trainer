// 設定ラボの「こう変えると → こうなる」の一言。画面のコードには文言を書かず、ここにまとめる。
// 見え方は学習用の近似（render.ts）に合わせた言い方。実機の写りとは異なる。

import { findLook, WB_PRESETS } from './color';
import { computeExposure, formatAperture, formatComp, shutterLabel } from './exposure';
import type { ExposureResult, LabScene, LabSettings, Mode } from './types';

export interface Callout {
  /** 1 行目: 何を変えたか → どうなるか */
  main: string;
  /** 2 行目（任意）: 明るさがどうなったか、カメラが何を合わせたか */
  sub?: string;
}

export type ChangeField = keyof LabSettings | 'reset';

export const MODE_NOTE: Record<Mode, string> = {
  P: 'F値とシャッター速度をカメラが決める',
  Av: 'F値を自分で決め、シャッター速度はカメラ',
  Tv: 'シャッター速度を自分で決め、F値はカメラ',
  M: 'F値もシャッター速度も自分で決める',
};

/** イメージコントロールを選んだときの一言（render.ts の色づくりに合わせる） */
export const LOOK_EFFECT: Record<string, string> = {
  standard: '見たままに近い自然な色',
  vivid: '色が鮮やかでくっきり',
  posi: '色が濃くメリハリが強い',
  negative: '色が淡くやわらかい',
  bleach: '色が抜けて硬く渋い',
  retro: '色あせた昔の写真風',
  cross: '色がずれて黄色っぽい',
  mono: '白黒になる',
  'soft-mono': 'やわらかい白黒になる',
  'hard-mono': '硬くメリハリのある白黒',
  'hicon-bw': '白黒がくっきり、ざらっと',
};

/** 明るさが「変わった」とみなす差（段） */
export const BRIGHTNESS_EPS = 0.15;
/** WB の想定色温度と場面の光の差がこれ以内なら「自然な色」 */
const WB_NEUTRAL_K = 400;

const FIELDS: (keyof LabSettings)[] = ['mode', 'aperture', 'shutter', 'iso', 'comp', 'wb', 'look'];
const AUTO_NAME = { aperture: 'F値', shutter: 'シャッター速度', iso: 'ISO' } as const;

const same = (a: unknown, b: unknown) => (typeof a === 'number' && typeof b === 'number' ? Math.abs(a - b) < 1e-9 : a === b);

/** 何を変えたか。モード切替は F値・シャッターも書き換えるのでモードを優先。複数なら「最初に戻した」扱い */
export function changedField(prev: LabSettings, next: LabSettings): ChangeField | null {
  const diff = FIELDS.filter((k) => !same(prev[k], next[k]));
  if (diff.length === 0) return null;
  if (diff.includes('mode')) return 'mode';
  if (diff.length === 1) return diff[0];
  return 'reset';
}

const fmtStops = (d: number) => `${d > 0 ? '+' : '−'}${Math.abs(d).toFixed(1)}段`;

function fmtAuto(k: keyof typeof AUTO_NAME, e: ExposureResult): string {
  if (k === 'aperture') return formatAperture(e.aperture);
  if (k === 'shutter') return shutterLabel(e.shutter);
  return String(e.iso);
}

/** 2 行目: 明るさの行方。変わらないなら「カメラが自動で合わせる」、変わるならその理由と向き */
export function brightnessNote(field: ChangeField, next: LabSettings, e0: ExposureResult, e1: ExposureResult): string | undefined {
  if (field === 'wb' || field === 'look' || field === 'mode' || field === 'reset') return undefined;
  const d = e1.stopsVsMeter - e0.stopsVsMeter;
  const autos = (['shutter', 'aperture', 'iso'] as const).filter((k) => e1.auto[k] && fmtAuto(k, e0) !== fmtAuto(k, e1));
  const autoText = autos.length ? `${autos.map((k) => AUTO_NAME[k]).join('と')}が自動で合わせる（${fmtAuto(autos[0], e0)}→${fmtAuto(autos[0], e1)}）` : '';

  if (field === 'comp') {
    // 1 行目で明るさは言っているので、カメラが何を動かしたかだけ
    if (Math.abs(d) < BRIGHTNESS_EPS) return 'カメラの範囲外で、これ以上は変わらない';
    return autos.length ? `${autos.map((k) => AUTO_NAME[k]).join('と')}を変えて明るさを調整（${fmtAuto(autos[0], e0)}→${fmtAuto(autos[0], e1)}）` : undefined;
  }
  if (Math.abs(d) < BRIGHTNESS_EPS) return autoText ? `明るさは${autoText}` : undefined;
  const dir = d > 0 ? '明るくなる' : '暗くなる';
  if (field === 'iso' && next.mode === 'M') return undefined; // 1 行目で言っている
  if (next.mode === 'M' && next.iso !== 'AUTO') return `M なので明るさも変わる → ${dir}（${fmtStops(d)}）`;
  if (e1.limited) return `カメラが合わせきれず → ${dir}（${fmtStops(d)}）`;
  return `明るさも変わる → ${dir}（${fmtStops(d)}）`;
}

function wbEffect(scene: LabScene, wbId: string): string {
  const preset = WB_PRESETS.find((p) => p.id === wbId) ?? WB_PRESETS[0];
  if (preset.kelvin === null) return 'カメラが光の色に合わせる（雰囲気は少し残る）';
  const diff = preset.kelvin - scene.light.kelvin;
  if (diff < -WB_NEUTRAL_K) return '青っぽくなる';
  if (diff > WB_NEUTRAL_K) return 'オレンジっぽく暖かい色になる';
  return 'この光に合った自然な色になる';
}

/**
 * base（連続操作の最初の設定）から next に変えたときの一言。変化がなければ null。
 * 連続してつまみを動かした場合も base は最初のままにすると「F5.6→F2.8」のようにまとめて出せる。
 */
export function describeChange(base: LabSettings, next: LabSettings, scene: LabScene): Callout | null {
  const field = changedField(base, next);
  if (!field) return null;
  const e0 = computeExposure(base, scene);
  const e1 = computeExposure(next, scene);
  const d = e1.stopsVsMeter - e0.stopsVsMeter;
  const brighter = d >= BRIGHTNESS_EPS;
  const darker = d <= -BRIGHTNESS_EPS;
  const sub = brightnessNote(field, next, e0, e1);
  const withSub = (main: string): Callout => (sub ? { main, sub } : { main });

  switch (field) {
    case 'reset':
      return { main: '最初の設定に戻した' };
    case 'mode':
      return { main: `${next.mode}モードに → ${MODE_NOTE[next.mode]}` };
    case 'aperture': {
      const r = `（${formatAperture(base.aperture)}→${formatAperture(next.aperture)}）`;
      return withSub(next.aperture < base.aperture ? `F値を小さく${r}→ 背景のボケが強くなる` : `F値を大きく${r}→ ボケが弱まり、奥までくっきり`);
    }
    case 'shutter': {
      const r = `（${shutterLabel(base.shutter)}→${shutterLabel(next.shutter)}）`;
      const slower = next.shutter > base.shutter;
      const motion = scene.subject.motion;
      const who = scene.subject.name ?? '動く被写体';
      let effect: string;
      if (motion) effect = slower ? (e1.motionBlurPx > 3 ? `${who}がブレる` : `${who}がブレやすくなる`) : e1.motionBlurPx <= 2.5 ? '動きが止まる' : '動きのブレが減る';
      else effect = slower ? (e1.shakeBlurPx > 0 ? '手ブレしやすくなる' : '光を長く取り込む') : 'ブレにくくなる';
      return withSub(`シャッター速度を${slower ? '遅く' : '速く'}${r}→ ${effect}`);
    }
    case 'iso': {
      if (next.iso === 'AUTO') return { main: 'ISOをAUTOに → 暗いときはカメラが感度を上げる' };
      if (base.iso === 'AUTO') return withSub(`ISOを${next.iso}に固定 → 自分で決めた感度のまま`);
      const r = `（${base.iso}→${next.iso}）`;
      if (next.iso > base.iso) return withSub(`ISOを上げる${r}→ ${brighter ? '明るくなるがザラつきが増える' : 'ザラつきが増える'}`);
      return withSub(`ISOを下げる${r}→ ${darker ? '暗くなるがザラつきが減る' : 'ザラつきが減る'}`);
    }
    case 'comp': {
      const up = next.comp > base.comp;
      const verb = up ? (next.comp > 0 ? '＋に' : '＋側へ') : next.comp < 0 ? '−に' : '−側へ';
      const r = `（${formatComp(base.comp)}→${formatComp(next.comp)}）`;
      const effect = brighter ? '明るくなる（上げすぎると白飛び）' : darker ? '暗くなる（下げすぎると黒つぶれ）' : '明るさは変わらない';
      return withSub(`露出補正を${verb}${r}→ ${effect}`);
    }
    case 'wb': {
      const label = WB_PRESETS.find((p) => p.id === next.wb)?.label ?? next.wb;
      return { main: `WBを${label}に → ${wbEffect(scene, next.wb)}` };
    }
    case 'look': {
      const look = findLook(next.look);
      return { main: `イメージコントロールを${look.label}に → ${LOOK_EFFECT[look.id] ?? '色づくりが変わる'}` };
    }
  }
}
