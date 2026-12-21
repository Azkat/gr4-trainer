// 学習履歴の React 側の窓口

import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { buildExport, mergeHistory, parseImport } from '../domain/history';
import type { ProgressMap } from '../domain/session';
import { applyAnswer, applyHandsOn } from '../domain/srs';
import type { AnswerRecord, HandsOn, QuestionProgress } from '../domain/types';
import * as db from './db';

interface ProgressApi {
  ready: boolean;
  error: string | null;
  progress: ProgressMap;
  answerCount: number;
  recordAnswer: (questionId: string, optionId: string, correct: boolean, retry: boolean) => Promise<QuestionProgress>;
  recordHandsOn: (questionId: string, status: HandsOn) => Promise<void>;
  exportJson: () => Promise<string>;
  importJson: (text: string) => Promise<{ progress: number; answers: number }>;
  reset: () => Promise<void>;
}

const Ctx = createContext<ProgressApi | null>(null);

export function ProgressProvider({ children }: { children: ReactNode }) {
  const [progress, setProgress] = useState<ProgressMap>({});
  const [answerCount, setAnswerCount] = useState(0);
  const [ready, setReady] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const reload = useCallback(async () => {
    const [ps, as] = await Promise.all([db.getAllProgress(), db.getAllAnswers()]);
    setProgress(Object.fromEntries(ps.map((p) => [p.questionId, p])));
    setAnswerCount(as.length);
  }, []);

  useEffect(() => {
    reload()
      .catch((e) => setError(`学習履歴を読み込めません: ${String(e)}`))
      .finally(() => setReady(true));
  }, [reload]);

  const recordAnswer = useCallback(
    async (questionId: string, optionId: string, correct: boolean, retry: boolean) => {
      const now = Date.now();
      const next = applyAnswer(progress[questionId], questionId, { correct, optionId, now, retry });
      const rec: AnswerRecord = {
        id: `${questionId}@${now}`,
        questionId,
        optionId,
        correct,
        answeredAt: now,
        retry,
        nextDueAt: next.dueAt,
      };
      setProgress((p) => ({ ...p, [questionId]: next }));
      setAnswerCount((n) => n + 1);
      await db.saveAnswer(next, rec);
      return next;
    },
    [progress],
  );

  const recordHandsOn = useCallback(
    async (questionId: string, status: HandsOn) => {
      const next = applyHandsOn(progress[questionId], questionId, status, Date.now());
      setProgress((p) => ({ ...p, [questionId]: next }));
      await db.saveAnswer(next, null);
    },
    [progress],
  );

  const exportJson = useCallback(async () => {
    const [ps, as] = await Promise.all([db.getAllProgress(), db.getAllAnswers()]);
    return JSON.stringify(buildExport(ps, as), null, 2);
  }, []);

  const importJson = useCallback(
    async (text: string) => {
      const incoming = parseImport(text);
      const [ps, as] = await Promise.all([db.getAllProgress(), db.getAllAnswers()]);
      const merged = mergeHistory({ progress: ps, answers: as }, incoming);
      await db.replaceAll(merged.progress, merged.answers);
      await reload();
      return { progress: incoming.progress.length, answers: incoming.answers.length };
    },
    [reload],
  );

  const reset = useCallback(async () => {
    await db.clearHistory();
    await reload();
  }, [reload]);

  const api = useMemo(
    () => ({ ready, error, progress, answerCount, recordAnswer, recordHandsOn, exportJson, importJson, reset }),
    [ready, error, progress, answerCount, recordAnswer, recordHandsOn, exportJson, importJson, reset],
  );
  return <Ctx.Provider value={api}>{children}</Ctx.Provider>;
}

export function useProgress(): ProgressApi {
  const v = useContext(Ctx);
  if (!v) throw new Error('ProgressProvider がありません');
  return v;
}
