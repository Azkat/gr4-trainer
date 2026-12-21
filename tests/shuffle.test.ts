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
