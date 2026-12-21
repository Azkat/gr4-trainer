import { useRef, useState } from 'react';
import { useApp } from '../app-context';
import { Icon, Meter, TopBar } from '../components/ui';
import { formatBytes } from '../offline/contentCache';
import { offlineLabel, useOffline } from '../offline/offline';
import { useProgress } from '../store/progress';

export function Settings() {
  const { content, showDrafts, setShowDrafts } = useApp();
  const offline = useOffline();
  const { exportJson, importJson, reset, answerCount } = useProgress();
  const [msg, setMsg] = useState<string | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const m = offline.manifest;
  const p = offline.progress;
  const st = offline.storage;
  const ready = offline.status === 'ready' && (m?.missing.length ?? 0) === 0;
  const downloading = offline.status === 'downloading';

  const doExport = async () => {
    const text = await exportJson();
    const blob = new Blob([text], { type: 'application/json' });
    const name = `gr4-trainer-history-${new Date().toISOString().slice(0, 10)}.json`;
    const file = new File([blob], name, { type: 'application/json' });
    // iPhone は共有シートから「ファイルに保存」できる
    if (navigator.canShare?.({ files: [file] })) {
      try {
        await navigator.share({ files: [file], title: '学習履歴' });
        setMsg('学習履歴を書き出しました');
        return;
      } catch {
        /* キャンセル → ダウンロードにフォールバック */
      }
    }
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = name;
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
    setMsg('学習履歴を書き出しました');
  };

  const doImport = async (file: File) => {
    try {
      const r = await importJson(await file.text());
      setMsg(`読み込みました（問題 ${r.progress} 件・回答 ${r.answers} 件をマージ）`);
    } catch (e) {
      setMsg(`読み込めません: ${(e as Error).message}`);
    }
  };

  const doReset = async () => {
    if (!window.confirm('学習履歴をすべて消します。先に「書き出す」でバックアップを取りましたか？')) return;
    if (!window.confirm('本当に消しますか？元に戻せません。')) return;
    await reset();
    setMsg('学習履歴を初期化しました');
  };

  return (
    <div className="screen">
      <TopBar title="設定・オフライン" />
      <div className="pad">
        <section className="card">
          <div className="row-between">
            <h2 className="card-title">オフライン保存</h2>
            <span className={`status-chip ${offline.online ? '' : 'is-off'}`}>
              <Icon name={offline.online ? 'cloud' : 'cloud-off'} size={16} />
              {offline.online ? 'ネット接続あり' : 'ネット接続なし'}
            </span>
          </div>
          <p className={`offline-state ${ready ? 'is-ready' : ''}`} role="status">
            {ready && <Icon name="check" size={20} />} {offlineLabel(offline)}
          </p>
          {m && (
            <dl className="kv">
              <dt>問題</dt>
              <dd>
                {m.questionCount} 問（検証済み {m.verifiedCount}）
              </dd>
              <dt>画像</dt>
              <dd>{m.imageCount} 枚</dd>
              <dt>保存対象</dt>
              <dd>
                {m.files.length} ファイル・{formatBytes(m.totalBytes)}
              </dd>
              <dt>データ版</dt>
              <dd className="mono">{m.dataVersion}</dd>
              {offline.active && (
                <>
                  <dt>保存済みの版</dt>
                  <dd className="mono">{offline.active.version}</dd>
                </>
              )}
            </dl>
          )}
          {content?.isFixture && <p className="muted small">public/data に問題データがないため、開発用サンプルを表示しています（サンプルは保存対象に含まれません）。</p>}
          {m && m.missing.length > 0 && <p className="warn small">一覧にあるのに見つからないファイルが {m.missing.length} 件あります（npm run validate で確認）。</p>}

          {downloading && p && (
            <div className="dl-progress">
              <Meter value={p.done} max={p.total} label="保存の進み具合" />
              <p className="small">
                {p.done}/{p.total} 件・{formatBytes(p.bytesDone)} / {formatBytes(p.bytesTotal)}
              </p>
            </div>
          )}
          {offline.failed.length > 0 && (
            <div className="failed">
              <p className="warn">保存に失敗したファイル {offline.failed.length} 件（前の版はそのまま使えます）</p>
              <ul className="small mono">
                {offline.failed.slice(0, 8).map((f) => (
                  <li key={f.path}>
                    {f.path}: {f.reason}
                  </li>
                ))}
              </ul>
              {offline.failed.some((f) => f.reason.includes('容量')) && <p className="small">iPhone の空き容量を増やしてから再試行してください。</p>}
            </div>
          )}
          <div className="btn-row">
            <button className="primary-btn" disabled={downloading || !offline.online} onClick={() => offline.download()}>
              {offline.failed.length ? '失敗分を再試行' : ready ? '保存状態を更新' : 'すべて保存'}
            </button>
            <button className="secondary-btn" disabled={downloading || !offline.online} onClick={() => offline.download(true)}>
              再ダウンロード
            </button>
          </div>
          <button className="text-btn" onClick={() => offline.refresh()}>
            保存状態を確認し直す
          </button>
          <p className="muted small">旅行や機内の前に、ここが「オフライン準備完了」になっていることを確認してください。学習履歴はこの保存とは別に記録され、再ダウンロードしても消えません。</p>
        </section>

        <section className="card">
          <h2 className="card-title">保存領域</h2>
          <dl className="kv">
            <dt>使用量</dt>
            <dd>
              {formatBytes(st?.usage)} / {formatBytes(st?.quota)}
            </dd>
            <dt>削除されにくい保存</dt>
            <dd>{!st?.persistSupported ? '未対応' : st.persisted ? '許可済み' : '未許可'}</dd>
          </dl>
          {st?.persistSupported && !st.persisted && (
            <button
              className="secondary-btn"
              onClick={async () => setMsg((await offline.persist()) ? '削除されにくい保存が許可されました' : '許可されませんでした。ホーム画面に追加して使うと許可されやすくなります')}
            >
              削除されにくい保存を要求
            </button>
          )}
          <p className="muted small">iPhone の Safari は、しばらく使わないと保存データを消すことがあります。ホーム画面に追加して使い、ときどき学習履歴を書き出してください。</p>
        </section>

        {offline.swUpdate.available && (
          <section className="card">
            <h2 className="card-title">アプリの更新</h2>
            <p>新しいバージョンの保存が完了しました。</p>
            <button className="primary-btn" onClick={offline.swUpdate.apply}>
              更新して再読み込み
            </button>
          </section>
        )}

        <section className="card">
          <h2 className="card-title">学習履歴</h2>
          <p className="small">回答 {answerCount} 回分を記録中</p>
          <div className="btn-row">
            <button className="secondary-btn" onClick={doExport}>
              書き出す（JSON）
            </button>
            <button className="secondary-btn" onClick={() => fileRef.current?.click()}>
              読み込む
            </button>
          </div>
          <input
            ref={fileRef}
            type="file"
            accept="application/json,.json"
            hidden
            onChange={(e) => {
              const f = e.target.files?.[0];
              if (f) void doImport(f);
              e.target.value = '';
            }}
          />
          <button className="danger-btn" onClick={doReset}>
            学習履歴を初期化
          </button>
        </section>

        <section className="card">
          <h2 className="card-title">開発</h2>
          <label className="toggle">
            <input type="checkbox" checked={showDrafts} onChange={(e) => setShowDrafts(e.target.checked)} />
            <span>下書き（未検証）の問題も表示</span>
          </label>
        </section>

        {msg && (
          <p className="toast" role="status" onClick={() => setMsg(null)}>
            {msg}
          </p>
        )}

        <p className="muted small about">
          このアプリは個人が作った非公式の学習アプリです。リコーイメージング株式会社の製品・サービスではありません。GR IV の操作は公式マニュアルと実機で確認してください。
          <br />
          コンテンツ版 {content?.version ?? '—'}
        </p>
      </div>
    </div>
  );
}
