// 学習履歴の書き出し・読み込み（仕様 §6）。読み込みはマージ（消さない）。

import type { AnswerRecord, HistoryExport, QuestionProgress } from './types';

export function buildExport(progress: QuestionProgress[], answers: AnswerRecord[], now = Date.now()): HistoryExport {
  return {
    app: 'gr4-trainer',
    schemaVersion: 1,
    exportedAt: new Date(now).toISOString(),
    progress: [...progress].sort((a, b) => a.questionId.localeCompare(b.questionId)),
    answers: [...answers].sort((a, b) => a.answeredAt - b.answeredAt),
  };
}

const KNOWLEDGE = new Set(['unanswered', 'wrong', 'correct']);
const HANDS_ON = new Set(['unchecked', 'done', 'later']);

function isProgress(x: unknown): x is QuestionProgress {
  const p = x as QuestionProgress;
  return (
    !!p &&
    typeof p.questionId === 'string' &&
    KNOWLEDGE.has(p.knowledge) &&
    HANDS_ON.has(p.handsOn) &&
    typeof p.level === 'number' &&
    typeof p.updatedAt === 'number' &&
    (p.dueAt === null || typeof p.dueAt === 'number')
  );
}

function isAnswer(x: unknown): x is AnswerRecord {
  const a = x as AnswerRecord;
  return !!a && typeof a.id === 'string' && typeof a.questionId === 'string' && typeof a.optionId === 'string' && typeof a.correct === 'boolean' && typeof a.answeredAt === 'number';
}

export interface ParsedImport {
  progress: QuestionProgress[];
  answers: AnswerRecord[];
}

/** 形を検査して読み込む。おかしければ日本語のメッセージで例外 */
export function parseImport(text: string): ParsedImport {
  let data: unknown;
  try {
    data = JSON.parse(text);
  } catch {
    throw new Error('JSON として読めません');
  }
  const d = data as Partial<HistoryExport>;
  if (!d || d.app !== 'gr4-trainer') throw new Error('このアプリの履歴ファイルではありません');
  if (d.schemaVersion !== 1) throw new Error(`対応していない形式です（schemaVersion: ${String(d.schemaVersion)}）`);
  if (!Array.isArray(d.progress) || !Array.isArray(d.answers)) throw new Error('progress / answers がありません');
  const badP = d.progress.findIndex((p) => !isProgress(p));
  if (badP >= 0) throw new Error(`progress の ${badP + 1} 件目の形が不正です`);
  const badA = d.answers.findIndex((a) => !isAnswer(a));
  if (badA >= 0) throw new Error(`answers の ${badA + 1} 件目の形が不正です`);
  return {
    progress: d.progress,
    // 古い書き出しに無い項目を補う
    answers: d.answers.map((a) => ({ ...a, retry: a.retry ?? false, nextDueAt: a.nextDueAt ?? null })),
  };
}

/** 問題ごとに updatedAt が新しい方を残す。回答ログは id で重複排除 */
export function mergeHistory(current: ParsedImport, incoming: ParsedImport): ParsedImport {
  const pm = new Map(current.progress.map((p) => [p.questionId, p]));
  for (const p of incoming.progress) {
    const cur = pm.get(p.questionId);
    if (!cur || p.updatedAt > cur.updatedAt) pm.set(p.questionId, p);
  }
  const am = new Map(current.answers.map((a) => [a.id, a]));
  for (const a of incoming.answers) if (!am.has(a.id)) am.set(a.id, a);
  return {
    progress: [...pm.values()],
    answers: [...am.values()].sort((a, b) => a.answeredAt - b.answeredAt),
  };
}
