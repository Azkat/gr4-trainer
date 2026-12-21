// オフライン状態の窓口。準備完了（全件保存済み）とネット接続は別々に持つ。

import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import {
  cacheSupported,
  downloadAll,
  fetchManifest,
  getActivePointer,
  requestPersist,
  storageInfo,
  verifyCache,
  type ActivePointer,
  type AssetManifest,
  type DownloadProgress,
  type StorageInfo,
} from './contentCache';

export type OfflineStatus = 'checking' | 'unsupported' | 'none' | 'downloading' | 'ready' | 'ready-old' | 'failed' | 'no-manifest';

interface OfflineApi {
  online: boolean;
  status: OfflineStatus;
  manifest: AssetManifest | null;
  active: ActivePointer | null;
  present: number;
  progress: DownloadProgress | null;
  failed: { path: string; reason: string }[];
  storage: StorageInfo | null;
  /** 全件保存（失敗分の再試行も兼ねる） */
  download: (force?: boolean) => Promise<void>;
  refresh: () => Promise<void>;
  persist: () => Promise<boolean>;
  swUpdate: { available: boolean; apply: () => void };
}

const Ctx = createContext<OfflineApi | null>(null);

export function OfflineProvider({ children }: { children: ReactNode }) {
  const [online, setOnline] = useState(typeof navigator === 'undefined' ? true : navigator.onLine);
  const [status, setStatus] = useState<OfflineStatus>('checking');
  const [manifest, setManifest] = useState<AssetManifest | null>(null);
  const [active, setActive] = useState<ActivePointer | null>(null);
  const [present, setPresent] = useState(0);
  const [progress, setProgress] = useState<DownloadProgress | null>(null);
  const [failed, setFailed] = useState<{ path: string; reason: string }[]>([]);
  const [storage, setStorage] = useState<StorageInfo | null>(null);
  const [swAvailable, setSwAvailable] = useState(false);
  const swApply = useRef<() => void>(() => {});
  const busy = useRef(false);
  const autoTried = useRef(false);

  const refresh = useCallback(async () => {
    setStorage(await storageInfo());
    if (!cacheSupported()) {
      setStatus('unsupported');
      return;
    }
    const [m, a] = await Promise.all([fetchManifest(), getActivePointer()]);
    setActive(a);
    if (!m) {
      setStatus(a ? 'ready-old' : 'no-manifest');
      return;
    }
    setManifest(m.manifest);
    if (busy.current) return;
    if (a) {
      const v = await verifyCache(m.manifest, a.version === m.manifest.dataVersion ? a.cacheName : undefined);
      setPresent(v.present);
      if (a.version === m.manifest.dataVersion && v.missing.length === 0) setStatus('ready');
      else if (a.version !== m.manifest.dataVersion) setStatus('ready-old'); // 旧版で動作中・新しい版あり
      else setStatus('failed'); // 保存領域が消された等
    } else {
      const v = await verifyCache(m.manifest);
      setPresent(v.present);
      setStatus(v.present > 0 ? 'failed' : 'none');
    }
  }, []);

  const download = useCallback(
    async (force = false) => {
      if (busy.current) return;
      busy.current = true;
      setStatus('downloading');
      setFailed([]);
      try {
        const m = (await fetchManifest())?.manifest ?? manifest;
        if (!m) {
          setStatus('no-manifest');
          return;
        }
        setManifest(m);
        const r = await downloadAll(m, setProgress, { force });
        setFailed(r.failed);
        setActive(r.pointer);
        if (r.ok) {
          setPresent(m.files.length);
          setStatus('ready');
          await requestPersist();
        } else setStatus(r.pointer ? 'ready-old' : 'failed');
      } catch (e) {
        setFailed([{ path: '-', reason: String(e) }]);
        setStatus('failed');
      } finally {
        busy.current = false;
        setStorage(await storageInfo());
      }
    },
    [manifest],
  );

  useEffect(() => {
    const on = () => setOnline(true);
    const off = () => setOnline(false);
    window.addEventListener('online', on);
    window.addEventListener('offline', off);
    void refresh();
    return () => {
      window.removeEventListener('online', on);
      window.removeEventListener('offline', off);
    };
  }, [refresh]);

  // オンラインで未保存・新しい版があるときは自動で一括保存（初回保存・更新）
  useEffect(() => {
    if (autoTried.current || !online) return;
    if (status === 'none' || status === 'ready-old' || status === 'failed') {
      autoTried.current = true;
      void download();
    }
  }, [online, status, download]);

  // アプリ本体の更新（新しい precache が全部入ってから waiting になる）
  useEffect(() => {
    if (import.meta.env.DEV) return;
    let cancelled = false;
    import('virtual:pwa-register')
      .then(({ registerSW }) => {
        if (cancelled) return;
        const update = registerSW({
          onNeedRefresh() {
            setSwAvailable(true);
          },
        });
        swApply.current = () => void update(true);
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, []);

  const persist = useCallback(async () => {
    const ok = await requestPersist();
    setStorage(await storageInfo());
    return ok;
  }, []);

  const api = useMemo<OfflineApi>(
    () => ({
      online,
      status,
      manifest,
      active,
      present,
      progress,
      failed,
      storage,
      download,
      refresh,
      persist,
      swUpdate: { available: swAvailable, apply: () => swApply.current() },
    }),
    [online, status, manifest, active, present, progress, failed, storage, download, refresh, persist, swAvailable],
  );
  return <Ctx.Provider value={api}>{children}</Ctx.Provider>;
}

export function useOffline(): OfflineApi {
  const v = useContext(Ctx);
  if (!v) throw new Error('OfflineProvider がありません');
  return v;
}

/** 状態の一言 */
export function offlineLabel(o: OfflineApi): string {
  const q = o.active?.questionCount ?? 0;
  const mq = o.manifest?.questionCount ?? q;
  switch (o.status) {
    case 'checking':
      return '保存状態を確認中…';
    case 'unsupported':
      return 'このブラウザはオフライン保存に対応していません';
    case 'none':
      return 'オフライン用の保存はまだです';
    case 'downloading':
      return o.progress ? `保存中… ${o.progress.done}/${o.progress.total} 件` : '保存中…';
    case 'ready':
      // 一覧に載っているのに配信元に無い画像があるときは「全件」と言わない
      if (o.manifest && o.manifest.missing.length > 0) return `オフライン保存済み（${q}問）・未配置の画像 ${o.manifest.missing.length} 件`;
      return `オフライン準備完了（${q}/${mq}問、画像全件）`;
    case 'ready-old':
      return o.active ? `旧版でオフライン準備済み（${o.active.questionCount}問）・新しいデータあり` : '保存済みのデータがあります';
    case 'failed':
      return `保存が完了していません（${o.present}/${o.manifest?.files.length ?? '?'} 件）`;
    case 'no-manifest':
      return '保存対象の一覧を取得できません（オンラインで開き直してください）';
  }
}
