import { useApp } from '../app-context';
import { Icon, Meter } from '../components/ui';
import { pickDaily, pickWeak } from '../domain/session';
import { isDue } from '../domain/srs';
import { offlineLabel, useOffline } from '../offline/offline';
import { navigate } from '../router';
import { useProgress } from '../store/progress';

export function Home() {
  const { questions, startSession } = useApp();
  const { progress } = useProgress();
  const offline = useOffline();
  const now = Date.now();
  const total = questions.length;
  const known = questions.filter((q) => progress[q.id]?.knowledge === 'correct').length;
  const handsOn = questions.filter((q) => progress[q.id]?.handsOn === 'done').length;
  const due = questions.filter((q) => isDue(progress[q.id], now)).length;
  const weak = pickWeak(questions, progress, now).length;
  const ready = offline.status === 'ready' && (offline.manifest?.missing.length ?? 0) === 0;

  return (
    <div className="screen home">
      <header className="home-head">
        <div>
          <p className="eyebrow">RICOH GR IV ・非公式</p>
          <h1 className="app-title">GR トレーナー</h1>
        </div>
        <button className={`status-chip ${ready ? 'is-ready' : ''}`} onClick={() => navigate('/settings')}>
          <Icon name={offline.online ? 'cloud' : 'cloud-off'} size={16} />
          <span>{offline.online ? 'オンライン' : 'オフライン'}</span>
          <span className="sep">・</span>
          <span>{ready ? '保存済み' : offline.status === 'downloading' ? '保存中' : offline.status === 'ready' ? '一部未配置' : '未保存'}</span>
        </button>
      </header>

      {ready && (
        <p className="ready-line" role="status">
          <Icon name="check" size={16} /> {offlineLabel(offline)}
        </p>
      )}
      {!ready && offline.status !== 'checking' && (
        <button className="notice" onClick={() => navigate('/settings')}>
          {offlineLabel(offline)}。旅行前に「設定・オフライン」で全件保存を確認してください。
        </button>
      )}

      <button
        className="hero-btn"
        disabled={total === 0}
        onClick={() => startSession('今日の10問', pickDaily(questions, progress, now))}
      >
        <span className="hero-title">今日の10問</span>
        <span className="hero-sub">{due > 0 ? `復習期限 ${due} 問を含む` : '未回答と苦手を優先'}</span>
        <Icon name="chevron" size={28} />
      </button>

      <div className="tile-grid">
        <button className="tile" disabled={weak === 0} onClick={() => startSession('苦手を復習', pickWeak(questions, progress, now))}>
          <span className="tile-title">苦手を復習</span>
          <span className="tile-sub">{weak > 0 ? `${weak} 問` : 'いまは無し'}</span>
        </button>
        <button className="tile" onClick={() => navigate('/categories')}>
          <span className="tile-title">分野から学ぶ</span>
          <span className="tile-sub">難易度・未回答優先</span>
        </button>
        <button className="tile" onClick={() => navigate('/dict')}>
          <span className="tile-title">操作辞典</span>
          <span className="tile-sub">目的から探す</span>
        </button>
        <button className="tile" onClick={() => navigate('/lab')}>
          <span className="tile-title">設定ラボ</span>
          <span className="tile-sub">設定でこう変わる</span>
        </button>
        <button className="tile" onClick={() => navigate('/review')}>
          <span className="tile-title">復習リスト</span>
          <span className="tile-sub">誤答・期限・実機</span>
        </button>
        <button className="tile" onClick={() => navigate('/settings')}>
          <span className="tile-title">設定・オフライン</span>
          <span className="tile-sub">保存・履歴</span>
        </button>
      </div>

      <button className="summary" onClick={() => navigate('/progress')}>
        <h2>習得状況</h2>
        <div className="summary-row">
          <span>知識</span>
          <Meter value={known} max={total} label="知識の習得" />
          <span className="num">
            {known}/{total}
          </span>
        </div>
        <div className="summary-row">
          <span>実機</span>
          <Meter value={handsOn} max={total} label="実機操作の達成" />
          <span className="num">
            {handsOn}/{total}
          </span>
        </div>
        <span className="summary-more">
          分野別に見る <Icon name="chevron" size={16} />
        </span>
      </button>
    </div>
  );
}
