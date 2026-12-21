import { describe, expect, it } from 'vitest';
import labJson from '../public/lab/lab.json';
import { buildMetrics, checkChallenge } from '../src/lab/challenges';
import { wbGains } from '../src/lab/color';
import { backgroundBlurPx, computeExposure, ev100, ISOS, noiseSigmaForIso, SHUTTERS, snapShutter } from '../src/lab/exposure';
import type { LabFile, LabSettings } from '../src/lab/types';

const lab = labJson as LabFile;
const scene = (id: string) => lab.scenes.find((s) => s.id === id)!;
const settings = (p: Partial<LabSettings>): LabSettings => ({ mode: 'Av', aperture: 8, shutter: 1 / 60, iso: 100, comp: 0, wb: 'auto', look: 'standard', ...p });

describe('露出計算', () => {
  it('EV100 の基本', () => {
    expect(ev100(1, 1, 100)).toBeCloseTo(0);
    expect(ev100(16, 1 / 125, 100)).toBeCloseTo(Math.log2(256 * 125));
    expect(ev100(8, 1 / 125, 200)).toBeCloseTo(ev100(8, 1 / 62.5, 100)); // ISO を倍にすると 1 段遅いシャッターと同じ明るさ
  });

  it('シャッターの段は 1/4000〜4 秒、1 秒が含まれる', () => {
    expect(SHUTTERS[0].label).toBe('1/4000');
    expect(SHUTTERS.at(-1)!.label).toBe('4"');
    expect(snapShutter(1)).toBeCloseTo(1);
    expect(snapShutter(1 / 250)).toBeCloseTo(SHUTTERS.find((s) => s.label === '1/250')!.t, 6);
    expect(ISOS[0]).toBe(100);
    expect(ISOS.at(-1)).toBe(102400);
  });

  it('Av: シャッター速度をカメラが決め、メーター通りになる', () => {
    const r = computeExposure(settings({ mode: 'Av', aperture: 5.6, iso: 100 }), scene('street'));
    expect(r.auto.shutter).toBe(true);
    expect(Math.abs(r.stopsVsMeter)).toBeLessThan(0.2);
    expect(r.limited).toBe(false);
  });

  it('Av + ISO AUTO: 暗い室内で 1/60 を切ると ISO を上げる', () => {
    const r = computeExposure(settings({ mode: 'Av', aperture: 2.8, iso: 'AUTO' }), scene('cafe'));
    expect(r.iso).toBeGreaterThan(100);
    expect(r.shutter).toBeLessThanOrEqual(1 / 60 + 1e-6);
    expect(Math.abs(r.stopsVsMeter)).toBeLessThan(0.2);
  });

  it('Tv: F値をカメラが決め、範囲を超えると limited', () => {
    const ok = computeExposure(settings({ mode: 'Tv', shutter: 1 / 250, iso: 400 }), scene('street'));
    expect(ok.auto.aperture).toBe(true);
    expect(ok.limited).toBe(false);
    const tooBright = computeExposure(settings({ mode: 'Tv', shutter: 2, iso: 100 }), scene('snow'));
    expect(tooBright.aperture).toBe(16);
    expect(tooBright.limited).toBe(true);
    expect(tooBright.stopsVsMeter).toBeGreaterThan(3);
  });

  it('M: 露出補正は効かず、設定どおりの明るさ', () => {
    const a = computeExposure(settings({ mode: 'M', aperture: 8, shutter: 1 / 125, iso: 100, comp: 2 }), scene('snow'));
    const b = computeExposure(settings({ mode: 'M', aperture: 8, shutter: 1 / 125, iso: 100, comp: 0 }), scene('snow'));
    expect(a.stopsVsMeter).toBeCloseTo(b.stopsVsMeter);
    expect(a.stopsVsMeter).toBeCloseTo(15 - ev100(8, 1 / 125, 100));
    const auto = computeExposure(settings({ mode: 'M', aperture: 8, shutter: 1 / 125, iso: 'AUTO', comp: 1 }), scene('street'));
    expect(auto.stopsVsMeter).toBeCloseTo(1, 0);
  });

  it('P: 両方カメラ任せ', () => {
    const r = computeExposure(settings({ mode: 'P', iso: 'AUTO' }), scene('snow'));
    expect(r.auto.aperture && r.auto.shutter).toBe(true);
    expect(Math.abs(r.stopsVsMeter)).toBeLessThan(0.2);
  });

  it('雪: 補正なしは暗く（灰色）、+1.7 で適正', () => {
    const zero = computeExposure(settings({ comp: 0 }), scene('snow'));
    expect(zero.exposureError).toBeCloseTo(-1.7, 0);
    const plus = computeExposure(settings({ comp: 5 / 3 }), scene('snow'));
    expect(Math.abs(plus.exposureError)).toBeLessThan(0.2);
  });

  it('背景ぼけ: F値が小さいほど・被写体が近いほど大きい', () => {
    const b28 = backgroundBlurPx(2.8, 0.35, 3, 1200);
    const b8 = backgroundBlurPx(8, 0.35, 3, 1200);
    expect(b28).toBeGreaterThan(b8 * 2.5);
    expect(backgroundBlurPx(2.8, 0.35, 3, 1200)).toBeGreaterThan(backgroundBlurPx(2.8, 4, 25, 1200));
    expect(b28).toBeGreaterThan(10);
    expect(b28).toBeLessThan(40);
  });

  it('動体ブレはシャッター速度に比例、ノイズは ISO で増える', () => {
    const slow = computeExposure(settings({ mode: 'Tv', shutter: 1 / 15 }), scene('street'));
    const fast = computeExposure(settings({ mode: 'Tv', shutter: 1 / 500 }), scene('street'));
    expect(slow.motionBlurPx).toBeCloseTo(330 / 15, 0);
    expect(fast.motionBlurPx).toBeLessThan(1);
    expect(noiseSigmaForIso(6400)).toBeGreaterThan(noiseSigmaForIso(400));
  });

  it('WB: 電球の光を太陽光 WB で撮ると赤み、白熱灯 WB でほぼ中立', () => {
    const warm = wbGains(3200, 'daylight');
    expect(warm[0]).toBeGreaterThan(warm[2]);
    const neutral = wbGains(3000, 'tungsten');
    expect(Math.abs(neutral[0] - neutral[2])).toBeLessThan(0.15);
  });
});

describe('お題の判定', () => {
  const check = (sceneId: string, chId: string, s: LabSettings, clipRatio = 0) => {
    const sc = scene(sceneId);
    const exp = computeExposure(s, sc);
    return checkChallenge(sc.challenges.find((c) => c.id === chId)!, buildMetrics(s, exp, { clipRatio })).ok;
  };

  it('背景をぼかして: F2.8 でクリア、F8 では未達', () => {
    expect(check('cafe', 'cafe-bokeh', settings({ aperture: 2.8, iso: 'AUTO' }))).toBe(true);
    expect(check('cafe', 'cafe-bokeh', settings({ aperture: 8, iso: 'AUTO' }))).toBe(false);
  });

  it('歩く人を止めて: Tv 1/250 + ISO AUTO でクリア、1/30 では未達', () => {
    expect(check('street', 'street-freeze', settings({ mode: 'Tv', shutter: 1 / 250, iso: 'AUTO' }))).toBe(true);
    expect(check('street', 'street-freeze', settings({ mode: 'Tv', shutter: 1 / 30, iso: 'AUTO' }))).toBe(false);
  });

  it('人の動きを流して: 1/15 で達成できる', () => {
    expect(check('street', 'street-flow', settings({ mode: 'Tv', shutter: SHUTTERS.find((x) => x.label === '1/15')!.t, iso: 100 }))).toBe(true);
  });

  it('雪を白く: +1.7 でクリア、±0 と白飛びが多いと未達', () => {
    expect(check('snow', 'snow-white', settings({ comp: 5 / 3 }))).toBe(true);
    expect(check('snow', 'snow-white', settings({ comp: 0 }))).toBe(false);
    expect(check('snow', 'snow-white', settings({ comp: 5 / 3 }), 0.5)).toBe(false);
  });

  it('全場面の全お題が、どこかの設定で達成可能', () => {
    const grid: LabSettings[] = [];
    for (const mode of ['Av', 'Tv'] as const)
      for (const aperture of [2.8, 5.6, 11])
        for (const shutter of [1 / 15, 1 / 250, 1 / 1000])
          for (const comp of [0, 1, 4 / 3, 5 / 3])
            for (const wb of ['auto', 'daylight'])
              for (const look of ['standard', 'posi', 'hicon-bw', 'hard-mono']) grid.push(settings({ mode, aperture, shutter, comp, wb, look, iso: 'AUTO' }));
    for (const sc of lab.scenes)
      for (const ch of sc.challenges) {
        const ok = grid.some((s) => checkChallenge(ch, buildMetrics(s, computeExposure(s, sc), { clipRatio: 0 })).ok);
        expect(ok, `${sc.id}/${ch.id}`).toBe(true);
      }
  });
});
