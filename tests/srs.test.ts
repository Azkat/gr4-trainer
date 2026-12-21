import { describe, expect, it } from 'vitest';
import { addDays, applyAnswer, applyHandsOn, isDue, startOfDay } from '../src/domain/srs';

const T0 = new Date(2026, 11, 21, 15, 30).getTime();
const day = (n: number) => addDays(T0, n);

describe('間隔反復', () => {
  it('初回正解は 3 日後、続けて 7・14・30 日後、以降は 30 日', () => {
    let p = applyAnswer(undefined, 'q1', { correct: true, optionId: 'a', now: T0 });
    expect(p.knowledge).toBe('correct');
    expect(p.dueAt).toBe(day(3));
    p = applyAnswer(p, 'q1', { correct: true, optionId: 'a', now: day(3) });
    expect(p.dueAt).toBe(addDays(day(3), 7));
    p = applyAnswer(p, 'q1', { correct: true, optionId: 'a', now: day(10) });
    expect(p.dueAt).toBe(addDays(day(10), 14));
    p = applyAnswer(p, 'q1', { correct: true, optionId: 'a', now: day(24) });
    expect(p.dueAt).toBe(addDays(day(24), 30));
    p = applyAnswer(p, 'q1', { correct: true, optionId: 'a', now: day(54) });
    expect(p.dueAt).toBe(addDays(day(54), 30));
    expect(p.correctCount).toBe(5);
  });

  it('誤答は翌日 0 時に期限', () => {
    const p = applyAnswer(undefined, 'q1', { correct: false, optionId: 'b', now: T0 });
    expect(p.knowledge).toBe('wrong');
    expect(p.dueAt).toBe(day(1));
    expect(p.dueAt! - startOfDay(T0)).toBeGreaterThanOrEqual(23 * 3600 * 1000);
    expect(new Date(p.dueAt!).getHours()).toBe(0);
    expect(isDue(p, T0)).toBe(false);
    expect(isDue(p, day(1))).toBe(true);
  });

  it('復習で間違えると間隔が短くなる（段階を 2 つ下げる）', () => {
    let p = applyAnswer(undefined, 'q1', { correct: true, optionId: 'a', now: T0 }); // 3日
    p = applyAnswer(p, 'q1', { correct: true, optionId: 'a', now: day(3) }); // 7日
    p = applyAnswer(p, 'q1', { correct: true, optionId: 'a', now: day(10) }); // 14日 (level 2)
    p = applyAnswer(p, 'q1', { correct: false, optionId: 'b', now: day(24) });
    expect(p.dueAt).toBe(addDays(day(24), 1));
    expect(p.level).toBe(0);
    p = applyAnswer(p, 'q1', { correct: true, optionId: 'a', now: day(25) });
    expect(p.dueAt).toBe(addDays(day(25), 7)); // 14 日には戻らない
  });

  it('セッション内の再出題は予定を変えない', () => {
    const p1 = applyAnswer(undefined, 'q1', { correct: false, optionId: 'b', now: T0 });
    const p2 = applyAnswer(p1, 'q1', { correct: true, optionId: 'a', now: T0 + 60000, retry: true });
    expect(p2.dueAt).toBe(p1.dueAt);
    expect(p2.knowledge).toBe('wrong');
    expect(p2.correctCount).toBe(1);
    expect(p2.wrongCount).toBe(1);
  });

  it('実機操作は知識と別に記録し、できた → あとで で戻さない', () => {
    const p1 = applyAnswer(undefined, 'q1', { correct: false, optionId: 'b', now: T0 });
    const p2 = applyHandsOn(p1, 'q1', 'done', T0);
    expect(p2.knowledge).toBe('wrong');
    expect(p2.handsOn).toBe('done');
    expect(applyHandsOn(p2, 'q1', 'later', T0).handsOn).toBe('done');
    expect(applyHandsOn(undefined, 'q2', 'later', T0).handsOn).toBe('later');
  });
});
