import { useState } from 'react';
import { useApp } from '../app-context';
import { Empty, TopBar } from '../components/ui';
import { categoryLabel } from '../domain/categories';
import { filterReview, type ReviewFilter } from '../domain/session';
import { useProgress } from '../store/progress';

const FILTERS: { id: ReviewFilter; label: string }[] = [
  { id: 'wrong', label: '誤答' },
  { id: 'due', label: '期限到来' },
  { id: 'handsOn', label: '実機未習得' },
];

function formatDue(ts: number | null | undefined): string {
  if (!ts) return '';
  const d = new Date(ts);
  return `次回 ${d.getMonth() + 1}/${d.getDate()}`;
}

export function Review() {
  const { questions, startSession } = useApp();
  const { progress } = useProgress();
  const [filter, setFilter] = useState<ReviewFilter>('wrong');
  const now = Date.now();
  const list = filterReview(questions, progress, filter, now);
  const counts = Object.fromEntries(FILTERS.map((f) => [f.id, filterReview(questions, progress, f.id, now).length]));

  return (
    <div className="screen">
      <TopBar title="復習" />
      <div className="seg" role="radiogroup" aria-label="絞り込み">
        {FILTERS.map((f) => (
          <button key={f.id} role="radio" aria-checked={filter === f.id} className={filter === f.id ? 'on' : ''} onClick={() => setFilter(f.id)}>
            {f.label}
            <span className="seg-count">{counts[f.id]}</span>
          </button>
        ))}
      </div>
      {list.length === 0 ? (
        <Empty>該当する問題はありません。</Empty>
      ) : (
        <ul className="plain-list pad">
          {list.map((q) => {
            const p = progress[q.id];
            return (
              <li key={q.id} className="review-item">
                <span className="review-q">{q.question}</span>
                <span className="muted small">
                  {categoryLabel(q.category)}
                  {p?.knowledge === 'wrong' && '・誤答'}
                  {p?.knowledge === 'correct' && '・正解済み'}
                  {(!p || p.knowledge === 'unanswered') && '・未回答'}
                  {p?.handsOn === 'done' ? '・実機できた' : p?.handsOn === 'later' ? '・実機あとで' : ''}
                  {p?.dueAt ? `・${formatDue(p.dueAt)}` : ''}
                </span>
              </li>
            );
          })}
        </ul>
      )}
      <div className="bottom-bar">
        <button className="primary-btn" disabled={list.length === 0} onClick={() => startSession(`復習（${FILTERS.find((f) => f.id === filter)!.label}）`, list.slice(0, 10).map((q) => q.id))}>
          {Math.min(10, list.length)} 問を復習する
        </button>
      </div>
    </div>
  );
}
