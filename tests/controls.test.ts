import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { CONTROLS, controlsIn, findControlMentions, safeQuestionControls } from '../src/domain/controls';
import type { Diagram, Question } from '../src/domain/types';

const data = (f: string) => JSON.parse(readFileSync(new URL(`../public/data/${f}`, import.meta.url), 'utf8'));
const questions: Question[] = data('questions.json').questions;
const diagrams: Diagram[] = data('hotspots.json').diagrams;
const byId = new Map(questions.map((q) => [q.id, q]));
const q = (question: string, options: string[], shootingGoal = ''): Pick<Question, 'question' | 'shootingGoal' | 'options'> => ({
  question,
  shootingGoal,
  options: options.map((label, i) => ({ id: `o${i}`, label, feedback: '' })),
});

describe('操作部の名前を拾う', () => {
  it('別名・長い名前を優先して拾う', () => {
    expect(controlsIn('Pのまま前電子ダイヤルを回す')).toEqual(['front-dial']);
    expect(controlsIn('ADJ／後電子ダイヤルを押し込み、上下ボタンで選んでOKボタン')).toEqual(['rear-dial', 'up-down', 'ok-button']);
    expect(controlsIn('ISO/左ボタンを押してから、Fnボタンを押す')).toEqual(['iso-left', 'fn-button']);
    expect(controlsIn('露出補正をする・シャッター速度・ISO感度・ホワイトバランス')).toEqual([]);
  });
  it('本文の位置を返す（下線用）', () => {
    const text = 'Pのまま前電子ダイヤルを回すと';
    const [m] = findControlMentions(text);
    expect(text.slice(m.start, m.end)).toBe('前電子ダイヤル');
  });
  it('表の hotspot はすべて hotspots.json にあり、hotspots.json のラベルはどれかの名前で拾える', () => {
    const all = new Set(diagrams.flatMap((d) => d.hotspots.map((h) => h.id)));
    for (const c of CONTROLS) for (const id of c.hotspotIds) expect(all.has(id), `${c.key}: ${id}`).toBe(true);
    for (const d of diagrams)
      for (const h of d.hotspots) {
        const label = h.label.replace(/（[^）]*）$/, '');
        expect(findControlMentions(label).length, label).toBeGreaterThan(0);
      }
  });
});

describe('回答前の札（答えを漏らさない）', () => {
  it('選択肢に出てくる操作部は札にしない', () => {
    const r = safeQuestionControls(q('後電子ダイヤルを回したがF値が変わらない。前電子ダイヤルは？', ['前電子ダイヤルを回す', '露出補正ボタンを押す']));
    expect(r).toEqual(['rear-dial']);
  });
  it('選択肢と図の場所が重なる操作部も除く（上ボタン ⇔ 上下ボタン）', () => {
    const r = safeQuestionControls(q('マクロ／上ボタンとMENUボタンについて', ['上下ボタンで選ぶ', 'F8にする']));
    expect(r).toEqual(['menu-button']);
  });
  it('撮りたいものの文にも同じ規則', () => {
    const r = safeQuestionControls(q('どうする？', ['露出補正ボタンの＋側を押す'], '露出補正ボタンとモードダイヤル'));
    expect(r).toEqual(['mode-dial']);
  });
  it('実データ: mode-001 は前電子ダイヤルとモードダイヤルを札にする', () => {
    expect(safeQuestionControls(byId.get('mode-001')!)).toEqual(['mode-dial', 'front-dial']);
  });
  it('実データ: body-008（どのダイヤルかが答え）は札を出さない', () => {
    expect(safeQuestionControls(byId.get('body-008')!)).toEqual([]);
  });
  it('実データ: どの問題でも、札の操作部は選択肢に出てこない', () => {
    for (const x of questions) {
      const opt = new Set(controlsIn(...x.options.map((o) => o.label)));
      for (const k of safeQuestionControls(x)) expect(opt.has(k), `${x.id}: ${k}`).toBe(false);
    }
  });
});
