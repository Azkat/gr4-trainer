import { useApp } from '../app-context';
import { Meter, TopBar } from '../components/ui';
import { categoryLabel, categoryOrder } from '../domain/categories';
import { categoryStats } from '../domain/session';
import { useProgress } from '../store/progress';

export function ProgressScreen() {
  const { questions } = useApp();
  const { progress, answerCount } = useProgress();
  const stats = [...categoryStats(questions, progress).values()].sort((a, b) => categoryOrder(a.category) - categoryOrder(b.category));
  const total = questions.length;
  const known = stats.reduce((a, s) => a + s.correct, 0);
  const wrong = stats.reduce((a, s) => a + s.wrong, 0);
  const handsOn = stats.reduce((a, s) => a + s.handsOnDone, 0);
  const answered = stats.reduce((a, s) => a + s.answered, 0);

  return (
    <div className="screen">
      <TopBar title="習得状況" />
      <div className="pad">
        <div className="stat-grid">
          <div className="stat">
            <span className="stat-num">{known}</span>
            <span className="stat-label">知識 習得</span>
          </div>
          <div className="stat">
            <span className="stat-num">{wrong}</span>
            <span className="stat-label">誤答中</span>
          </div>
          <div className="stat">
            <span className="stat-num">{total - answered}</span>
            <span className="stat-label">未回答</span>
          </div>
          <div className="stat">
            <span className="stat-num">{handsOn}</span>
            <span className="stat-label">実機 できた</span>
          </div>
        </div>
        <p className="muted small">全 {total} 問・回答 {answerCount} 回</p>

        <table className="cat-table">
          <thead>
            <tr>
              <th scope="col">分野</th>
              <th scope="col">正答率</th>
              <th scope="col">知識</th>
              <th scope="col">実機</th>
            </tr>
          </thead>
          <tbody>
            {stats.map((s) => (
              <tr key={s.category}>
                <th scope="row">
                  {categoryLabel(s.category)}
                  <Meter value={s.correct} max={s.total} label="知識" />
                </th>
                <td>{s.accuracy === null ? '—' : `${Math.round(s.accuracy * 100)}%`}</td>
                <td>
                  {s.correct}/{s.total}
                </td>
                <td>
                  {s.handsOnDone}/{s.total}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
