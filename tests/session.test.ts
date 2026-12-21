import { describe, expect, it } from 'vitest';
import fx from '../src/fixtures/questions.json';
import { createSession, filterReview, pickCategory, pickDaily, recordResult, summarize, type ProgressMap } from '../src/domain/session';
import { mulberry32 } from '../src/domain/shuffle';
import { applyAnswer, applyHandsOn, addDays } from '../src/domain/srs';
import type { Question } from '../src/domain/types';

const base = (fx.questions as Question[])[0];
const qs: Question[] = Array.from({ length: 20 }, (_, i) => ({ ...base, id: `q${i}`, category: i < 10 ? 'aperture' : 'shutter' }));
const NOW = new Date(2026, 11, 21, 12).getTime();

describe('今日の10問', () => {
  it('期限到来 → 未回答 の順で 10 問、重複なし', () => {
    const progress: ProgressMap = {};
    progress.q15 = applyAnswer(undefined, 'q15', { correct: false, optionId: 'b', now: addDays(NOW, -3) });
    progress.q3 = applyAnswer(undefined, 'q3', { correct: true, optionId: 'a', now: addDays(NOW, -1) }); // まだ期限前
    const ids = pickDaily(qs, progress, NOW, 10, mulberry32(1));
    expect(ids).toHaveLength(10);
    expect(new Set(ids).size).toBe(10);
    expect(ids[0]).toBe('q15');
    expect(ids).not.toContain('q3');
  });

  it('全部回答済みなら苦手分野を優先', () => {
    const progress: ProgressMap = {};
    for (const q of qs) progress[q.id] = applyAnswer(undefined, q.id, { correct: q.category === 'aperture', optionId: 'a', now: NOW });
    const ids = pickDaily(qs, progress, NOW, 10, mulberry32(2));
    expect(ids.every((id) => Number(id.slice(1)) >= 10)).toBe(true);
  });
});

describe('分野・復習', () => {
  it('未回答優先と全問', () => {
    const progress: ProgressMap = { q0: applyAnswer(undefined, 'q0', { correct: true, optionId: 'a', now: NOW }) };
    const un = pickCategory(qs, progress, { category: 'aperture', difficulty: null, mode: 'unanswered' }, mulberry32(3));
    expect(un).toHaveLength(10);
    expect(un[un.length - 1]).toBe('q0');
    expect(pickCategory(qs, progress, { category: null, difficulty: null, mode: 'all' })).toHaveLength(20);
    expect(pickCategory(qs, progress, { category: 'shutter', difficulty: 'advanced', mode: 'random10' })).toHaveLength(0);
  });

  it('復習の絞り込み（誤答・期限・実機未習得）', () => {
    const progress: ProgressMap = {
      q1: applyAnswer(undefined, 'q1', { correct: false, optionId: 'b', now: NOW }),
      q2: applyHandsOn(undefined, 'q2', 'done', NOW),
    };
    expect(filterReview(qs, progress, 'wrong', NOW).map((q) => q.id)).toEqual(['q1']);
    expect(filterReview(qs, progress, 'due', addDays(NOW, 1)).map((q) => q.id)).toEqual(['q1']);
    expect(filterReview(qs, progress, 'handsOn', NOW)).toHaveLength(19);
  });
});

describe('セッション', () => {
  it('誤答は末尾に 1 回だけ再出題、結果は初回の回答で集計', () => {
    let s = createSession('t', ['q0', 'q1'], qs, NOW, mulberry32(4));
    expect(s.items[0].order.slice().sort()).toEqual(['a', 'b', 'c', 'd']);
    s = recordResult(s, { questionId: 'q0', optionId: 'b', correct: false }, qs[0]);
    expect(s.items).toHaveLength(3);
    expect(s.items[2]).toMatchObject({ questionId: 'q0', retry: true });
    s = { ...s, index: 1 };
    s = recordResult(s, { questionId: 'q1', optionId: 'a', correct: true }, qs[1]);
    s = { ...s, index: 2 };
    s = recordResult(s, { questionId: 'q0', optionId: 'c', correct: false }, qs[0]);
    expect(s.items).toHaveLength(3); // 再出題の誤答では増やさない
    const sum = summarize(s);
    expect(sum).toMatchObject({ total: 2, correct: 1, wrongIds: ['q0'] });
  });
});
