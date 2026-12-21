// コンテンツ（問題 JSON・画像・ラボ素材）の一括保存と検証。仕様 §9。
// 有効版ポインタは全件の保存と照合が済んだときだけ切り替える（失敗時は旧版のまま）。

import { assetUrl, BASE } from '../data/loader';

export interface ManifestFile {
  path: string;
  kind: 'data' | 'image' | 'lab';
  bytes: number;
  sha256: string;
}

export interface AssetManifest {
  schema: 1;
  dataVersion: string;
  contentVersion: string | null;
  generatedAt: string;
  questionCount: number;
  verifiedCount: number;
  imageCount: number;
  totalBytes: number;
  files: ManifestFile[];
  missing: string[];
}

export interface ActivePointer {
  version: string;
  cacheName: string;
  completedAt: string;
  fileCount: number;
  questionCount: number;
  verifiedCount: number;
  imageCount: number;
  totalBytes: number;
}

export interface DownloadProgress {
  done: number;
  total: number;
  bytesDone: number;
  bytesTotal: number;
  current?: string;
}

export interface DownloadResult {
  ok: boolean;
  failed: { path: string; reason: string }[];
  pointer: ActivePointer | null;
}

const META_CACHE = 'gr4-meta';
const CONTENT_PREFIX = 'gr4-content-';

const absUrl = (path: string) => new URL(assetUrl(path), location.origin).href;
const pointerKey = () => new URL(`${BASE}__gr4/active-content`, location.origin).href;
const manifestKey = () => new URL(`${BASE}__gr4/manifest`, location.origin).href;

export const cacheSupported = () => typeof caches !== 'undefined';
export const contentCacheName = (m: AssetManifest) => CONTENT_PREFIX + m.dataVersion;

export async function getActivePointer(): Promise<ActivePointer | null> {
  if (!cacheSupported()) return null;
  const meta = await caches.open(META_CACHE);
  const res = await meta.match(pointerKey());
  return res ? ((await res.json()) as ActivePointer) : null;
}

/** ネットから最新のマニフェスト。だめなら保存済みのもの */
export async function fetchManifest(): Promise<{ manifest: AssetManifest; fromNetwork: boolean } | null> {
  try {
    const res = await fetch(`${assetUrl('asset-manifest.json')}?t=${Date.now()}`, { cache: 'no-store' });
    if (res.ok) {
      const m = (await res.json()) as AssetManifest;
      if (m && Array.isArray(m.files)) return { manifest: m, fromNetwork: true };
    }
  } catch {
    /* オフライン */
  }
  if (!cacheSupported()) return null;
  const meta = await caches.open(META_CACHE);
  const res = await meta.match(manifestKey());
  return res ? { manifest: (await res.json()) as AssetManifest, fromNetwork: false } : null;
}

/** マニフェストの全ファイルがキャッシュにあるか */
export async function verifyCache(manifest: AssetManifest, cacheName = contentCacheName(manifest)) {
  if (!cacheSupported() || !(await caches.has(cacheName))) return { present: 0, total: manifest.files.length, missing: manifest.files.map((f) => f.path) };
  const cache = await caches.open(cacheName);
  const keys = new Set((await cache.keys()).map((r) => r.url));
  const missing = manifest.files.filter((f) => !keys.has(absUrl(f.path))).map((f) => f.path);
  return { present: manifest.files.length - missing.length, total: manifest.files.length, missing };
}

async function sha256Hex(buf: ArrayBuffer): Promise<string | null> {
  if (!globalThis.crypto?.subtle) return null;
  const d = await crypto.subtle.digest('SHA-256', buf);
  return [...new Uint8Array(d)].map((b) => b.toString(16).padStart(2, '0')).join('');
}

const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));

function describeError(e: unknown): string {
  const name = (e as Error)?.name;
  if (name === 'QuotaExceededError') return '保存容量が足りません';
  return (e as Error)?.message || String(e);
}

/**
 * 全件を保存する。既に入っているファイルは飛ばす（途中から再開）。
 * 全件そろったときだけ有効版を切り替え、古い版のキャッシュを消す。
 */
export async function downloadAll(
  manifest: AssetManifest,
  onProgress: (p: DownloadProgress) => void,
  opts: { concurrency?: number; retries?: number; force?: boolean } = {},
): Promise<DownloadResult> {
  const cacheName = contentCacheName(manifest);
  if (opts.force) await caches.delete(cacheName);
  const cache = await caches.open(cacheName);
  const have = new Set((await cache.keys()).map((r) => r.url));
  const todo = manifest.files.filter((f) => !have.has(absUrl(f.path)));
  const progress: DownloadProgress = {
    done: manifest.files.length - todo.length,
    total: manifest.files.length,
    bytesDone: manifest.files.filter((f) => have.has(absUrl(f.path))).reduce((a, f) => a + f.bytes, 0),
    bytesTotal: manifest.totalBytes,
  };
  onProgress({ ...progress });
  const failed: { path: string; reason: string }[] = [];
  const retries = opts.retries ?? 3;
  let quotaHit = false;

  const one = async (f: ManifestFile) => {
    let lastErr = '';
    for (let attempt = 1; attempt <= retries && !quotaHit; attempt++) {
      try {
        // ?gr4dl= を付けて Service Worker のキャッシュ応答を素通りさせる
        const res = await fetch(`${assetUrl(f.path)}?gr4dl=${encodeURIComponent(manifest.dataVersion)}`, { cache: 'no-store' });
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        const buf = await res.arrayBuffer();
        if (buf.byteLength !== f.bytes) throw new Error(`サイズ不一致（${buf.byteLength} / ${f.bytes}）`);
        const hash = await sha256Hex(buf);
        if (hash && hash !== f.sha256) throw new Error('内容が一致しません（SHA-256）');
        await cache.put(absUrl(f.path), new Response(buf, { headers: { 'Content-Type': res.headers.get('Content-Type') ?? 'application/octet-stream' } }));
        progress.done++;
        progress.bytesDone += f.bytes;
        progress.current = f.path;
        onProgress({ ...progress });
        return;
      } catch (e) {
        lastErr = describeError(e);
        if ((e as Error)?.name === 'QuotaExceededError') quotaHit = true;
        else await wait(400 * attempt);
      }
    }
    failed.push({ path: f.path, reason: lastErr || '中断' });
  };

  const queue = todo.slice();
  const workers = Array.from({ length: Math.min(opts.concurrency ?? 4, queue.length) }, async () => {
    while (queue.length) await one(queue.shift()!);
  });
  await Promise.all(workers);

  const check = await verifyCache(manifest, cacheName);
  if (failed.length || check.missing.length) {
    for (const m of check.missing) if (!failed.some((f) => f.path === m)) failed.push({ path: m, reason: '保存を確認できません' });
    return { ok: false, failed, pointer: await getActivePointer() };
  }

  const pointer: ActivePointer = {
    version: manifest.dataVersion,
    cacheName,
    completedAt: new Date().toISOString(),
    fileCount: manifest.files.length,
    questionCount: manifest.questionCount,
    verifiedCount: manifest.verifiedCount,
    imageCount: manifest.imageCount,
    totalBytes: manifest.totalBytes,
  };
  const meta = await caches.open(META_CACHE);
  await meta.put(manifestKey(), new Response(JSON.stringify(manifest), { headers: { 'Content-Type': 'application/json' } }));
  await meta.put(pointerKey(), new Response(JSON.stringify(pointer), { headers: { 'Content-Type': 'application/json' } }));
  // 新しい版がそろってから古い版を消す
  for (const k of await caches.keys()) if (k.startsWith(CONTENT_PREFIX) && k !== cacheName) await caches.delete(k);
  navigator.serviceWorker?.controller?.postMessage({ type: 'gr4-content-updated' });
  return { ok: true, failed: [], pointer };
}

export interface StorageInfo {
  persistSupported: boolean;
  persisted: boolean | null;
  usage: number | null;
  quota: number | null;
}

export async function storageInfo(): Promise<StorageInfo> {
  const s = navigator.storage;
  const info: StorageInfo = { persistSupported: !!s?.persist, persisted: null, usage: null, quota: null };
  try {
    if (s?.persisted) info.persisted = await s.persisted();
    if (s?.estimate) {
      const e = await s.estimate();
      info.usage = e.usage ?? null;
      info.quota = e.quota ?? null;
    }
  } catch {
    /* 未対応 */
  }
  return info;
}

export async function requestPersist(): Promise<boolean> {
  try {
    return (await navigator.storage?.persist?.()) ?? false;
  } catch {
    return false;
  }
}

export function formatBytes(n: number | null | undefined): string {
  if (n == null) return '—';
  if (n < 1024) return `${n} B`;
  if (n < 1024 * 1024) return `${(n / 1024).toFixed(0)} KB`;
  if (n < 1024 ** 3) return `${(n / 1024 / 1024).toFixed(1)} MB`;
  return `${(n / 1024 ** 3).toFixed(2)} GB`;
}
