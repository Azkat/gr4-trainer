// 簡易間隔反復（仕様 §6）
// 誤答 → 翌日。正解 → 3 日・7 日・14 日・30 日と伸ばす。復習で間違えたら段階を 2 つ下げる。

import type { HandsOn, QuestionProgress } from './types';

export const INTERVALS_DAYS = [3, 7, 14, 30] as const;
export const DAY_MS = 24 * 60 * 60 * 1000;

export function startOfDay(ts: number): number {
  const d = new Date(ts);
  d.setHours(0, 0, 0, 0);
  return d.getTime();
}

/** ts の日の 0 時から days 日後の 0 時（ローカル時刻。夏時間でもずれないよう日付で足す） */
export function addDays(ts: number, days: number): number {
  const d = new Date(startOfDay(ts));
  d.setDate(d.getDate() + days);
  return d.getTime();
}

export function emptyProgress(questionId: string, now = 0): QuestionProgress {
  return {
    questionId,
    knowledge: 'unanswered',
    level: -1,
    dueAt: null,
    lastAnsweredAt: null,
    lastOptionId: null,
    correctCount: 0,
    wrongCount: 0,
    handsOn: 'unchecked',
    handsOnAt: null,
    updatedAt: now,
  };
}

export interface AnswerInput {
  correct: boolean;
  optionId: string;
  now: number;
  /** セッション内の再出題。予定は変えず、記録だけ */
  retry?: boolean;
}

export function applyAnswer(prev: QuestionProgress | undefined, questionId: string, input: AnswerInput): QuestionProgress {
  const p = prev ? { ...prev } : emptyProgress(questionId, input.now);
  p.lastAnsweredAt = input.now;
  p.lastOptionId = input.optionId;
  p.updatedAt = input.now;
  if (input.correct) p.correctCount += 1;
  else p.wrongCount += 1;

  if (input.retry) {
    // 再出題では予定を動かさない。ただし未回答扱いにはしない
    if (p.knowledge === 'unanswered') p.knowledge = input.correct ? 'correct' : 'wrong';
    return p;
  }

  if (input.correct) {
    p.level = Math.min(p.level + 1, INTERVALS_DAYS.length - 1);
    p.knowledge = 'correct';
    p.dueAt = addDays(input.now, INTERVALS_DAYS[p.level]);
  } else {
    p.level = Math.max(-1, p.level - 2);
    p.knowledge = 'wrong';
    p.dueAt = addDays(input.now, 1);
  }
  return p;
}

export function applyHandsOn(prev: QuestionProgress | undefined, questionId: string, status: HandsOn, now: number): QuestionProgress {
  const p = prev ? { ...prev } : emptyProgress(questionId, now);
  // 一度「操作できた」になったら「あとで試す」で戻さない
  if (!(p.handsOn === 'done' && status === 'later')) {
    p.handsOn = status;
    p.handsOnAt = now;
  }
  p.updatedAt = now;
  return p;
}

export function isDue(p: QuestionProgress | undefined, now: number): boolean {
  return !!p && p.dueAt !== null && p.dueAt <= now;
}
