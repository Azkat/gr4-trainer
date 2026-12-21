#!/usr/bin/env node
// npm run validate [-- --fixtures] [-- --expected 30]
// public/data/questions.json があれば実データ、無ければ src/fixtures を検査する。

import { existsSync, readFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { validateContent } from './lib/validate.mjs';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const args = process.argv.slice(2);
const expIdx = args.indexOf('--expected');
const expectedVerified = expIdx >= 0 ? Number(args[expIdx + 1]) : 30;

const publicDir = join(root, 'public');
const realQuestions = join(publicDir, 'data', 'questions.json');
const useFixtures = args.includes('--fixtures') || !existsSync(realQuestions);
const dataDir = useFixtures ? join(root, 'src', 'fixtures') : join(publicDir, 'data');
// 画像パスの基準: 実データは public/、フィクスチャは src/
const assetBase = useFixtures ? join(root, 'src') : publicDir;

function readJson(path, required) {
  if (!existsSync(path)) {
    if (required) throw new Error(`ファイルがありません: ${path}`);
    return undefined;
  }
  try {
    return JSON.parse(readFileSync(path, 'utf8'));
  } catch (e) {
    throw new Error(`JSON の構文エラー: ${path}: ${e.message}`);
  }
}

let report;
try {
  const files = {
    questions: readJson(join(dataDir, 'questions.json'), true),
    images: readJson(join(dataDir, 'images.json'), true),
    hotspots: readJson(join(dataDir, 'hotspots.json'), false),
    dictionary: readJson(join(dataDir, 'dictionary.json'), false),
  };
  const content = validateContent(files, {
    fileExists: (p) => existsSync(join(assetBase, p)),
    expectedVerified,
  });
  const lab = readJson(join(publicDir, 'lab', 'lab.json'), false);
  const labReport = lab ? validateContent({ questions: { version: 'lab', questions: [] }, lab }, { fileExists: (p) => existsSync(join(publicDir, p)) }) : null;
  report = {
    errors: [...content.errors, ...(labReport?.errors ?? [])],
    warnings: [...content.warnings, ...(labReport?.warnings ?? []).filter((w) => !w.startsWith('検証済み'))],
    stats: content.stats,
  };
} catch (e) {
  console.error(`✗ ${e.message}`);
  process.exit(1);
}

console.log(`検査対象: ${useFixtures ? 'src/fixtures（サンプル）' : 'public/data（実データ）'} + public/lab/lab.json`);
const s = report.stats;
console.log(`問題 ${s.total} 問（verified ${s.verified} / draft ${s.draft} / needs-review ${s['needs-review']}）・画像 ${s.images}・操作図 ${s.diagrams}・辞典 ${s.dictionary}`);
for (const w of report.warnings) console.log(`  注意: ${w}`);
for (const e of report.errors) console.log(`  ✗ ${e}`);
if (report.errors.length) {
  console.log(`✗ エラー ${report.errors.length} 件`);
  process.exit(1);
}
console.log(`✓ エラーなし（注意 ${report.warnings.length} 件）`);
