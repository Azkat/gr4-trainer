import { Component, type ReactNode } from 'react';
import { AppProvider, useApp } from './app-context';
import { useOffline } from './offline/offline';
import { useRoute } from './router';
import { Categories } from './screens/Categories';
import { Dictionary } from './screens/Dictionary';
import { Home } from './screens/Home';
import { Lab } from './screens/Lab';
import { ProgressScreen } from './screens/Progress';
import { Quiz } from './screens/Quiz';
import { Result } from './screens/Result';
import { Review } from './screens/Review';
import { Settings } from './screens/Settings';
import { useProgress } from './store/progress';

function Screen() {
  const [first, second] = useRoute();
  switch (first) {
    case undefined:
      return <Home />;
    case 'categories':
      return <Categories />;
    case 'quiz':
      return <Quiz />;
    case 'result':
      return <Result />;
    case 'review':
      return <Review />;
    case 'dict':
      return <Dictionary id={second} />;
    case 'progress':
      return <ProgressScreen />;
    case 'settings':
      return <Settings />;
    case 'lab':
      return <Lab sceneId={second} />;
    default:
      return <Home />;
  }
}

function Shell() {
  const { content, loadError } = useApp();
  const { ready, error } = useProgress();
  const offline = useOffline();
  if (loadError) return <p className="pad warn">問題データを読み込めません: {loadError}</p>;
  if (!content || !ready) return <p className="pad muted">読み込み中…</p>;
  return (
    <>
      {content.isFixture && <div className="fixture-banner">開発用サンプルデータを表示中</div>}
      {error && <div className="fixture-banner warn">{error}</div>}
      {offline.swUpdate.available && (
        <button className="update-banner" onClick={offline.swUpdate.apply}>
          新しいバージョンの準備ができました。タップで更新
        </button>
      )}
      <main>
        <Screen />
      </main>
    </>
  );
}

class ErrorBoundary extends Component<{ children: ReactNode }, { error: Error | null }> {
  state = { error: null as Error | null };
  static getDerivedStateFromError(error: Error) {
    return { error };
  }
  render() {
    if (this.state.error)
      return (
        <div className="pad">
          <p className="warn">表示中にエラーが起きました。</p>
          <p className="small mono">{this.state.error.message}</p>
          <button className="secondary-btn" onClick={() => (location.hash = '/') && location.reload()}>
            ホームに戻る
          </button>
        </div>
      );
    return this.props.children;
  }
}

export function App() {
  return (
    <ErrorBoundary>
      <AppProvider>
        <Shell />
      </AppProvider>
    </ErrorBoundary>
  );
}
