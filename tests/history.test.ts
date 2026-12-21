import { describe, expect, it } from 'vitest';
import { buildExport, mergeHistory, parseImport } from '../src/domain/history';
import { applyAnswer } from '../src/domain/srs';
import type { AnswerRecord } from '../src/domain/types';

const T = 1_766_300_000_000;
const ans = (q: string, t: number, correct = true): AnswerRecord => ({ id: `${q}@${t}`, questionId: q, optionId: 'a', correct, answeredAt: t, retry: false, nextDueAt: null });

describe('履歴の書き出し・読み込み', () => {
  it('書き出したものをそのまま読み込める', () => {
    const p = [applyAnswer(undefined, 'aperture-001', { correct: true, optionId: 'a', now: T })];
    const json = JSON.stringify(buildExport(p, [ans('aperture-001', T)], T));
    const parsed = parseImport(json);
    expect(parsed.progress).toEqual(p);
    expect(parsed.answers).toHaveLength(1);
  });

  it('形のおかしいファイルは日本語のエラー', () => {
    expect(() => parseImport('{')).toThrow('JSON');
    expect(() => parseImport('{"app":"other"}')).toThrow('このアプリ');
    expect(() => parseImport(JSON.stringify({ app: 'gr4-trainer', schemaVersion: 9, progress: [], answers: [] }))).toThrow('形式');
    expect(() => parseImport(JSON.stringify({ app: 'gr4-trainer', schemaVersion: 1, progress: [{ questionId: 1 }], answers: [] }))).toThrow('1 件目');
  });

  it('マージ: 問題ごとに新しい方、回答は重複排除、どちらにも無いものは残す', () => {
    const old = applyAnswer(undefined, 'q1', { correct: false, optionId: 'b', now: T });
    const newer = applyAnswer(old, 'q1', { correct: true, optionId: 'a', now: T + 1000 });
    const onlyLocal = applyAnswer(undefined, 'q2', { correct: true, optionId: 'a', now: T });
    const merged = mergeHistory(
      { progress: [newer, onlyLocal], answers: [ans('q1', T, false), ans('q1', T + 1000)] },
      { progress: [old], answers: [ans('q1', T, false), ans('q3', T + 5)] },
    );
    expect(merged.progress.find((p) => p.questionId === 'q1')).toEqual(newer);
    expect(merged.progress).toHaveLength(2);
    expect(merged.answers.map((a) => a.id)).toEqual([`q1@${T}`, `q3@${T + 5}`, `q1@${T + 1000}`]);
  });
});
