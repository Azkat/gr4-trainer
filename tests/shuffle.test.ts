import { describe, expect, it } from 'vitest';
import { mulberry32, shuffle, shuffledOptionOrder } from '../src/domain/shuffle';

describe('シャッフル', () => {
  it('元の配列を変えず、同じ要素を返す', () => {
    const a = ['a', 'b', 'c', 'd'];
    const s = shuffle(a, mulberry32(1));
    expect(a).toEqual(['a', 'b', 'c', 'd']);
    expect([...s].sort()).toEqual(a);
  });

  it('各位置にほぼ均等に散らばる', () => {
    const rng = mulberry32(42);
    const counts: Record<string, number[]> = { a: [0, 0, 0, 0], b: [0, 0, 0, 0], c: [0, 0, 0, 0], d: [0, 0, 0, 0] };
    const N = 20000;
    for (let i = 0; i < N; i++) shuffledOptionOrder(['a', 'b', 'c', 'd'], rng).forEach((id, pos) => counts[id][pos]++);
    for (const id of Object.keys(counts)) for (const c of counts[id]) expect(Math.abs(c / N - 0.25)).toBeLessThan(0.02);
  });

  it('毎回同じ並びにはならない', () => {
    const rng = mulberry32(7);
    const seen = new Set<string>();
    for (let i = 0; i < 50; i++) seen.add(shuffledOptionOrder(['a', 'b', 'c', 'd'], rng).join(''));
    expect(seen.size).toBeGreaterThan(10);
  });
});

import { optionOrder, parseOptionValue } from '../src/domain/shuffle';

describe('数値の選択肢は小さい順', () => {
  const o = (labels: string[]) => labels.map((label, i) => ({ id: String.fromCharCode(97 + i), label }));
  it('F値', () => {
    expect(optionOrder(o(['F2.8', 'F16', 'F4', 'F8']))).toEqual(['a', 'c', 'd', 'b']);
  });
  it('シャッター速度（短い順）', () => {
    expect(optionOrder(o(['1/15秒', '1/30秒', '1/250秒', '2秒']))).toEqual(['c', 'b', 'a', 'd']);
  });
  it('ISO と露出補正', () => {
    expect(optionOrder(o(['ISO3200', 'ISO100', 'ISO800']))).toEqual(['b', 'c', 'a']);
    expect(optionOrder(o(['+1.0', '−0.7', '0', '+2.0']))).toEqual(['b', 'c', 'a', 'd']);
  });
  it('文章や種類が混ざるものは数値扱いしない', () => {
    expect(parseOptionValue('F8にする')).toBeNull();
    expect(parseOptionValue('RAW+JPEG')).toBeNull();
    const ids = optionOrder(o(['F2.8', 'ISO100', 'F8', '1/250秒']), () => 0.5);
    expect(ids.slice().sort()).toEqual(['a', 'b', 'c', 'd']);
  });
});
