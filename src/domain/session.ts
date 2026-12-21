// 出題の選び方とセッションの進め方

import { isDue } from './srs';
import { shuffle, shuffledOptionOrder, type Rng } from './shuffle';
import type { Question, QuestionProgress } from './types';

export type ProgressMap = Record<string, QuestionProgress | undefined>;

export interface CategoryStats {
  category: string;
  total: number;
  answered: number;
  correct: number; // knowledge === 'correct' の問題数（知識習得数）
  wrong: number;
  handsOnDone: number;
  attempts: number;
  attemptsCorrect: number;
  /** 回答の正答率（0〜1）。未回答なら null */
  accuracy: number | null;
}

export function categoryStats(questions: Question[], progress: ProgressMap): Map<string, CategoryStats> {
  const m = new Map<string, CategoryStats>();
  for (const q of questions) {
    let s = m.get(q.category);
    if (!s) {
      s = { category: q.category, total: 0, answered: 0, correct: 0, wrong: 0, handsOnDone: 0, attempts: 0, attemptsCorrect: 0, accuracy: null };
      m.set(q.category, s);
    }
    const p = progress[q.id];
    s.total++;
    if (p && p.knowledge !== 'unanswered') s.answered++;
    if (p?.knowledge === 'correct') s.correct++;
    if (p?.knowledge === 'wrong') s.wrong++;
    if (p?.handsOn === 'done') s.handsOnDone++;
    if (p) {
      s.attempts += p.correctCount + p.wrongCount;
      s.attemptsCorrect += p.correctCount;
    }
  }
  for (const s of m.values()) s.accuracy = s.attempts > 0 ? s.attemptsCorrect / s.attempts : null;
  return m;
}

/** 今日の10問: 期限到来 → 未回答 → 苦手分野 → 残り */
export function pickDaily(questions: Question[], progress: ProgressMap, now: number, n = 10, rng: Rng = Math.random): string[] {
  const picked: string[] = [];
  const used = new Set<string>();
  const take = (ids: string[]) => {
    for (const id of ids) {
      if (picked.length >= n) return;
      if (used.has(id)) continue;
      used.add(id);
      picked.push(id);
    }
  };

  const due = questions
    .filter((q) => isDue(progress[q.id], now))
    .sort((a, b) => (progress[a.id]!.dueAt ?? 0) - (progress[b.id]!.dueAt ?? 0))
    .map((q) => q.id);
  take(due);

  const unanswered = shuffle(
    questions.filter((q) => !progress[q.id] || progress[q.id]!.knowledge === 'unanswered').map((q) => q.id),
    rng,
  );
  take(unanswered);

  const stats = categoryStats(questions, progress);
  const weakCats = [...stats.values()]
    .filter((s) => s.accuracy !== null && s.accuracy < 1)
    .sort((a, b) => (a.accuracy ?? 1) - (b.accuracy ?? 1))
    .map((s) => s.category);
  for (const c of weakCats) take(shuffle(questions.filter((q) => q.category === c).map((q) => q.id), rng));

  // 期限の近い順で残りを埋める
  const rest = questions
    .filter((q) => !used.has(q.id))
    .sort((a, b) => (progress[a.id]?.dueAt ?? Infinity) - (progress[b.id]?.dueAt ?? Infinity))
    .map((q) => q.id);
  take(rest);
  return picked;
}

/** 苦手を復習: 誤答中 → 期限到来 */
export function pickWeak(questions: Question[], progress: ProgressMap, now: number, n = 10, rng: Rng = Math.random): string[] {
  const wrong = shuffle(questions.filter((q) => progress[q.id]?.knowledge === 'wrong').map((q) => q.id), rng);
  const due = questions.filter((q) => isDue(progress[q.id], now) && progress[q.id]?.knowledge !== 'wrong').map((q) => q.id);
  return [...wrong, ...due].slice(0, n);
}

export type CategoryMode = 'random10' | 'unanswered' | 'all';

export function pickCategory(
  questions: Question[],
  progress: ProgressMap,
  opts: { category: string | null; difficulty: string | null; mode: CategoryMode },
  rng: Rng = Math.random,
): string[] {
  const pool = questions.filter(
    (q) => (opts.category === null || q.category === opts.category) && (opts.difficulty === null || q.difficulty === opts.difficulty),
  );
  if (opts.mode === 'all') return pool.map((q) => q.id);
  if (opts.mode === 'random10') return shuffle(pool, rng).slice(0, 10).map((q) => q.id);
  const un = shuffle(pool.filter((q) => (progress[q.id]?.knowledge ?? 'unanswered') === 'unanswered'), rng);
  const others = shuffle(pool.filter((q) => (progress[q.id]?.knowledge ?? 'unanswered') !== 'unanswered'), rng);
  return [...un, ...others].slice(0, 10).map((q) => q.id);
}

export type ReviewFilter = 'wrong' | 'due' | 'handsOn';

export function filterReview(questions: Question[], progress: ProgressMap, filter: ReviewFilter, now: number): Question[] {
  return questions.filter((q) => {
    const p = progress[q.id];
    if (filter === 'wrong') return p?.knowledge === 'wrong';
    if (filter === 'due') return isDue(p, now);
    return (p?.handsOn ?? 'unchecked') !== 'done';
  });
}

// ---- セッション ----

export interface SessionItem {
  questionId: string;
  retry: boolean;
  /** 表示する選択肢の順（毎回シャッフル） */
  order: string[];
}

export interface SessionResult {
  questionId: string;
  optionId: string;
  correct: boolean;
  retry: boolean;
}

export interface Session {
  id: string;
  title: string;
  items: SessionItem[];
  index: number;
  results: SessionResult[];
  handsOnDone: string[];
  startedAt: number;
}

export function createSession(title: string, questionIds: string[], questions: Question[], now: number, rng: Rng = Math.random): Session {
  const byId = new Map(questions.map((q) => [q.id, q]));
  const items = questionIds
    .filter((id) => byId.has(id))
    .map((id) => ({ questionId: id, retry: false, order: shuffledOptionOrder(byId.get(id)!.options.map((o) => o.id), rng) }));
  return { id: `s${now}`, title, items, index: 0, results: [], handsOnDone: [], startedAt: now };
}

/** 回答を記録。誤答（初回）はセッション末尾に 1 回だけ再出題を足す */
export function recordResult(session: Session, result: Omit<SessionResult, 'retry'>, question: Question, rng: Rng = Math.random): Session {
  const item = session.items[session.index];
  const retry = item?.retry ?? false;
  const results = [...session.results, { ...result, retry }];
  let items = session.items;
  if (!result.correct && !retry) {
    items = [...items, { questionId: result.questionId, retry: true, order: shuffledOptionOrder(question.options.map((o) => o.id), rng) }];
  }
  return { ...session, results, items };
}

export function summarize(session: Session) {
  const first = session.results.filter((r) => !r.retry);
  const correct = first.filter((r) => r.correct).length;
  return {
    total: first.length,
    correct,
    accuracy: first.length ? correct / first.length : 0,
    wrongIds: first.filter((r) => !r.correct).map((r) => r.questionId),
    handsOnDone: session.handsOnDone.length,
  };
}
