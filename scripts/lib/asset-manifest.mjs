// オフライン一括保存の対象一覧（asset-manifest.json）を作る。仕様 §9。
// public/data/*.json・images.json に載った全画像・public/lab の素材を列挙し、
// サイズと SHA-256、全体の版（dataVersion）を付ける。

import { createHash } from 'node:crypto';
import { existsSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';

const DATA_FILES = ['data/questions.json', 'data/images.json', 'data/hotspots.json', 'data/dictionary.json'];
const LAB_FILE = 'lab/lab.json';

function readJsonSafe(path) {
  try {
    return JSON.parse(readFileSync(path, 'utf8'));
  } catch {
    return null;
  }
}

/** @param {string} publicDir */
export function buildAssetManifest(publicDir) {
  const paths = [];
  const missing = [];
  const add = (p, kind) => {
    if (paths.some((x) => x.path === p)) return;
    if (existsSync(join(publicDir, p))) paths.push({ path: p, kind });
    else missing.push(p);
  };

  for (const p of DATA_FILES) if (existsSync(join(publicDir, p))) add(p, 'data');

  const questions = readJsonSafe(join(publicDir, 'data/questions.json'));
  const images = readJsonSafe(join(publicDir, 'data/images.json'));
  for (const im of images?.images ?? []) {
    if (typeof im?.path === 'string' && !/^(https?:)?\/\//.test(im.path)) add(im.path.replace(/^\//, ''), 'image');
  }

  const lab = readJsonSafe(join(publicDir, LAB_FILE));
  if (lab) {
    add(LAB_FILE, 'lab');
    for (const s of lab.scenes ?? []) for (const p of Object.values(s.layers ?? {})) if (typeof p === 'string') add(p, 'lab');
  }

  const files = paths.map(({ path, kind }) => {
    const full = join(publicDir, path);
    const buf = readFileSync(full);
    return { path, kind, bytes: statSync(full).size, sha256: createHash('sha256').update(buf).digest('hex') };
  });
  const versionHash = createHash('sha256');
  for (const f of files) versionHash.update(`${f.path}:${f.sha256}\n`);
  const qs = Array.isArray(questions?.questions) ? questions.questions : [];
  return {
    schema: 1,
    dataVersion: `${questions?.version ?? 'none'}-${versionHash.digest('hex').slice(0, 10)}`,
    contentVersion: questions?.version ?? null,
    generatedAt: new Date().toISOString(),
    questionCount: qs.length,
    verifiedCount: qs.filter((q) => q?.verificationStatus === 'verified').length,
    imageCount: files.filter((f) => f.kind === 'image').length,
    totalBytes: files.reduce((a, f) => a + f.bytes, 0),
    files,
    missing,
  };
}

/** Vite プラグイン: dev は配信、build は dist に出力 */
export function assetManifestPlugin() {
  let publicDir = 'public';
  return {
    name: 'gr4-asset-manifest',
    configResolved(cfg) {
      publicDir = cfg.publicDir;
    },
    configureServer(server) {
      server.middlewares.use((req, res, next) => {
        const url = (req.url ?? '').split('?')[0];
        if (!url.endsWith('/asset-manifest.json')) return next();
        res.setHeader('Content-Type', 'application/json; charset=utf-8');
        res.setHeader('Cache-Control', 'no-store');
        res.end(JSON.stringify(buildAssetManifest(publicDir), null, 2));
      });
    },
    generateBundle() {
      const m = buildAssetManifest(publicDir);
      this.emitFile({ type: 'asset', fileName: 'asset-manifest.json', source: JSON.stringify(m, null, 2) });
      if (m.missing.length) this.warn(`asset-manifest: 見つからないファイル ${m.missing.length} 件（npm run validate で確認）`);
    },
  };
}
