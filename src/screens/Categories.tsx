import { useMemo, useState } from 'react';
import { useApp } from '../app-context';
import { Meter, TopBar } from '../components/ui';
import { categoryLabel, categoryOrder, DIFFICULTY_LABEL } from '../domain/categories';
import { categoryStats, pickCategory, type CategoryMode } from '../domain/session';
import { useProgress } from '../store/progress';

const MODES: { id: CategoryMode; label: string }[] = [
  { id: 'random10', label: 'ランダム10問' },
  { id: 'unanswered', label: '未回答優先' },
  { id: 'all', label: '全問' },
];

export function Categories() {
  const { questions, startSession } = useApp();
  const { progress } = useProgress();
  const [category, setCategory] = useState<string | null>(null);
  const [difficulty, setDifficulty] = useState<string | null>(null);
  const [mode, setMode] = useState<CategoryMode>('random10');

  const filtered = useMemo(() => questions.filter((q) => difficulty === null || q.difficulty === difficulty), [questions, difficulty]);
  const stats = useMemo(() => [...categoryStats(filtered, progress).values()].sort((a, b) => categoryOrder(a.category) - categoryOrder(b.category)), [filtered, progress]);
  const difficulties = [...new Set(questions.map((q) => q.difficulty))].sort((a, b) => Object.keys(DIFFICULTY_LABEL).indexOf(a) - Object.keys(DIFFICULTY_LABEL).indexOf(b));
  const ids = pickCategory(questions, progress, { category, difficulty, mode });

  return (
    <div className="screen">
      <TopBar title="分野から学ぶ" />
      <div className="seg" role="radiogroup" aria-label="難易度">
        <button role="radio" aria-checked={difficulty === null} className={difficulty === null ? 'on' : ''} onClick={() => setDifficulty(null)}>
          すべて
        </button>
        {difficulties.map((d) => (
          <button key={d} role="radio" aria-checked={difficulty === d} className={difficulty === d ? 'on' : ''} onClick={() => setDifficulty(d)}>
            {DIFFICULTY_LABEL[d] ?? d}
          </button>
        ))}
      </div>

      <ul className="cat-list">
        <li>
          <button className={`cat ${category === null ? 'on' : ''}`} onClick={() => setCategory(null)} aria-pressed={category === null}>
            <span className="cat-name">全分野</span>
            <span className="cat-meta">{filtered.length} 問</span>
          </button>
        </li>
        {stats.map((s) => (
          <li key={s.category}>
            <button className={`cat ${category === s.category ? 'on' : ''}`} onClick={() => setCategory(s.category)} aria-pressed={category === s.category}>
              <span className="cat-name">{categoryLabel(s.category)}</span>
              <span className="cat-meta">
                知識 {s.correct}/{s.total}・実機 {s.handsOnDone}
                {s.accuracy !== null && `・正答率 ${Math.round(s.accuracy * 100)}%`}
              </span>
              <Meter value={s.correct} max={s.total} label={`${categoryLabel(s.category)}の習得`} />
            </button>
          </li>
        ))}
      </ul>

      <div className="bottom-bar">
        <div className="seg seg-small" role="radiogroup" aria-label="出題方法">
          {MODES.map((m) => (
            <button key={m.id} role="radio" aria-checked={mode === m.id} className={mode === m.id ? 'on' : ''} onClick={() => setMode(m.id)}>
              {m.label}
            </button>
          ))}
        </div>
        <button className="primary-btn" disabled={ids.length === 0} onClick={() => startSession(category ? categoryLabel(category) : '全分野', pickCategory(questions, progress, { category, difficulty, mode }))}>
          {ids.length} 問を始める
        </button>
      </div>
    </div>
  );
}
