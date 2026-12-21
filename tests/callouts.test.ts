import { describe, expect, it } from 'vitest';
import labJson from '../public/lab/lab.json';
import { changedField, describeChange, LOOK_EFFECT } from '../src/lab/callouts';
import { LOOKS, WB_PRESETS } from '../src/lab/color';
import type { LabFile, LabSettings } from '../src/lab/types';

const lab = labJson as LabFile;
const scene = (id: string) => lab.scenes.find((s) => s.id === id)!;
const base = (p: Partial<LabSettings> = {}): LabSettings => ({ mode: 'Av', aperture: 5.6, shutter: 1 / 60, iso: 100, comp: 0, wb: 'auto', look: 'standard', ...p });
const say = (a: LabSettings, b: Partial<LabSettings>, id = 'cafe') => describeChange(a, { ...a, ...b }, scene(id));

describe('changedField', () => {
  it('変化なしは null、1 項目はその名前', () => {
    expect(changedField(base(), base())).toBeNull();
    expect(changedField(base(), base({ aperture: 2.8 }))).toBe('aperture');
  });
  it('モード切替は F値・シャッターも変わるがモード扱い、複数変更は reset', () => {
    expect(changedField(base(), base({ mode: 'Tv', aperture: 8, shutter: 1 / 125 }))).toBe('mode');
    expect(changedField(base(), base({ aperture: 8, comp: 1 }))).toBe('reset');
  });
});

describe('describeChange', () => {
  it('変化がなければ null（つまみを行って戻したとき）', () => {
    expect(describeChange(base(), base(), scene('cafe'))).toBeNull();
  });

  it('F値を小さく → ボケが強くなる。Av では明るさはシャッターが合わせる', () => {
    const c = say(base({ aperture: 5.6 }), { aperture: 2.8 })!;
    expect(c.main).toBe('F値を小さく（F5.6→F2.8）→ 背景のボケが強くなる');
    expect(c.sub).toMatch(/^明るさはシャッター速度が自動で合わせる（.+→.+）$/);
  });

  it('F値を大きく → ボケが弱まる', () => {
    expect(say(base({ aperture: 2.8 }), { aperture: 8 })!.main).toContain('F値を大きく（F2.8→F8）→ ボケが弱まり');
  });

  it('M（ISO 固定）で F値を変えると明るさも変わる', () => {
    const c = say(base({ mode: 'M', aperture: 5.6, shutter: 1 / 60, iso: 400 }), { aperture: 2.8 })!;
    expect(c.sub).toBe('M なので明るさも変わる → 明るくなる（+2.0段）');
  });

  it('M + ISO AUTO では ISO が合わせる', () => {
    const c = say(base({ mode: 'M', aperture: 5.6, shutter: 1 / 60, iso: 'AUTO' }), { aperture: 4 })!;
    expect(c.sub).toMatch(/^明るさはISOが自動で合わせる/);
  });

  it('露出補正を＋に → 明るくなる（白飛びの注意つき）、−に → 暗くなる', () => {
    expect(say(base(), { comp: 1 })!.main).toBe('露出補正を＋に（±0.0→+1.0）→ 明るくなる（上げすぎると白飛び）');
    expect(say(base(), { comp: -1 })!.main).toBe('露出補正を−に（±0.0→−1.0）→ 暗くなる（下げすぎると黒つぶれ）');
    expect(say(base({ comp: -1 }), { comp: -1 / 3 })!.main).toMatch(/^露出補正を＋側へ/);
  });

  it('動く人の場面: シャッターを遅く → ブレる、速く → 止まる。Tv では F値が合わせる', () => {
    const tv = base({ mode: 'Tv', shutter: 1 / 250, iso: 'AUTO' });
    const slow = say(tv, { shutter: 1 / 15 }, 'street')!;
    expect(slow.main).toBe('シャッター速度を遅く（1/250→1/15）→ 歩く人がブレる');
    expect(slow.sub).toMatch(/F値が自動で合わせる/);
    const fast = say(base({ mode: 'Tv', shutter: 1 / 30, iso: 'AUTO' }), { shutter: 1 / 500 }, 'street')!;
    expect(fast.main).toBe('シャッター速度を速く（1/30→1/500）→ 動きが止まる');
  });

  it('ISO を上げる: M では明るくなる、Av では明るさは変わらずシャッターが合わせる', () => {
    expect(say(base({ mode: 'M', iso: 100 }), { iso: 800 })!.main).toBe('ISOを上げる（100→800）→ 明るくなるがザラつきが増える');
    const av = say(base({ iso: 100 }), { iso: 800 })!;
    expect(av.main).toBe('ISOを上げる（100→800）→ ザラつきが増える');
    expect(av.sub).toMatch(/^明るさはシャッター速度が自動で合わせる/);
    expect(say(base({ mode: 'M', iso: 800 }), { iso: 200 })!.main).toBe('ISOを下げる（800→200）→ 暗くなるがザラつきが減る');
  });

  it('WB: 電球の灯りの下で白熱灯は自然、日中の場面で白熱灯は青っぽく、太陽光は暖かく', () => {
    expect(say(base(), { wb: 'tungsten' }, 'cafe')!.main).toBe('WBを白熱灯に → この光に合った自然な色になる');
    expect(say(base(), { wb: 'tungsten' }, 'street')!.main).toBe('WBを白熱灯に → 青っぽくなる');
    expect(say(base(), { wb: 'daylight' }, 'cafe')!.main).toBe('WBを太陽光に → オレンジっぽく暖かい色になる');
    expect(say(base(), { wb: 'daylight' }, 'snow')!.main).toBe('WBを太陽光に → 青っぽくなる');
  });

  it('イメージコントロール: 全部に一言がある', () => {
    for (const l of LOOKS) expect(LOOK_EFFECT[l.id], l.id).toBeTruthy();
    expect(say(base(), { look: 'cross' })!.main).toBe(`イメージコントロールをクロスプロセスに → ${LOOK_EFFECT.cross}`);
  });

  it('WB は全プリセットで文言が出て、明るさの 2 行目はない', () => {
    for (const w of WB_PRESETS.filter((p) => p.id !== 'auto')) {
      const c = say(base(), { wb: w.id })!;
      expect(c.main.startsWith(`WBを${w.label}に → `)).toBe(true);
      expect(c.sub).toBeUndefined();
    }
  });

  it('モード切替と、最初に戻す', () => {
    expect(say(base(), { mode: 'Tv' })!.main).toBe('Tvモードに → シャッター速度を自分で決め、F値はカメラ');
    expect(say(base(), { aperture: 2.8, comp: 1, look: 'vivid' })!.main).toBe('最初の設定に戻した');
  });

  it('連続操作は最初の値からまとめて言う（base を保てば途中の段は出ない）', () => {
    const start = base({ aperture: 5.6 });
    const c = describeChange(start, { ...start, aperture: 2.8 }, scene('cafe'))!;
    expect(c.main).toContain('F5.6→F2.8');
  });

  it('全場面で 1 行目は 40 字以内、2 行目は 40 字以内（スマホで 2 行に収まる目安）', () => {
    const cases: Partial<LabSettings>[] = [{ aperture: 2.8 }, { aperture: 16 }, { comp: 5 / 3 }, { comp: -5 / 3 }, { shutter: 1 / 4000 }, { shutter: 1 }, { iso: 6400 }, { look: 'hicon-bw' }, { wb: 'shade' }];
    for (const s of lab.scenes) {
      for (const mode of ['P', 'Av', 'Tv', 'M'] as const) {
        const b = { ...s.defaults, mode };
        for (const p of cases) {
          const c = describeChange(b, { ...b, ...p }, s);
          if (!c) continue;
          expect(c.main.length, `${s.id} ${mode} ${c.main}`).toBeLessThanOrEqual(40);
          if (c.sub) expect(c.sub.length, `${s.id} ${mode} ${c.sub}`).toBeLessThanOrEqual(40);
        }
      }
    }
  });
});
