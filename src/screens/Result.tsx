import { useApp } from '../app-context';
import { Empty, Icon, TopBar } from '../components/ui';
import { categoryLabel } from '../domain/categories';
import { summarize } from '../domain/session';
import { navigate } from '../router';

export function Result() {
  const { session, setSession, startSession, questionById } = useApp();
  if (!session || session.results.length === 0) {
    return (
      <div className="screen">
        <TopBar title="学習結果" />
        <Empty>結果はまだありません。</Empty>
      </div>
    );
  }
  const s = summarize(session);
  const wrongCats = new Map<string, number>();
  for (const id of s.wrongIds) {
    const c = questionById.get(id)?.category;
    if (c) wrongCats.set(c, (wrongCats.get(c) ?? 0) + 1);
  }
  const pct = Math.round(s.accuracy * 100);

  return (
    <div className="screen">
      <TopBar title="学習結果" back={null} />
      <div className="pad">
        <p className="muted">{session.title}</p>
        <div className="result-big">
          <span className="result-pct">{pct}</span>
          <span className="result-unit">%</span>
        </div>
        <p className="result-line">
          正解 {s.correct} / {s.total} 問（初回の回答）
        </p>
        <p className="result-line">
          <Icon name="hand" size={18} /> 実機操作できた {s.handsOnDone} 問
        </p>

        {wrongCats.size > 0 ? (
          <>
            <h3 className="section-title">間違えた分野</h3>
            <ul className="plain-list">
              {[...wrongCats.entries()].map(([c, n]) => (
                <li key={c}>
                  <span>{categoryLabel(c)}</span>
                  <span className="num">{n} 問</span>
                </li>
              ))}
            </ul>
            <h3 className="section-title">間違えた問題</h3>
            <ul className="plain-list">
              {s.wrongIds.map((id) => (
                <li key={id}>{questionById.get(id)?.question ?? id}</li>
              ))}
            </ul>
          </>
        ) : (
          <p className="result-line">全問正解。翌日以降、期限が来たら復習に出ます。</p>
        )}
      </div>
      <div className="bottom-bar stack">
        {s.wrongIds.length > 0 && (
          <button className="primary-btn" onClick={() => startSession('間違えた問題に再挑戦', s.wrongIds)}>
            間違えた {s.wrongIds.length} 問に再挑戦
          </button>
        )}
        <button
          className="secondary-btn"
          onClick={() => {
            setSession(null);
            navigate('/');
          }}
        >
          ホームへ
        </button>
      </div>
    </div>
  );
}
