// 実データ（public/data）を読む。無い・空・壊れているときは src/fixtures に切り替える。

import fxDictionary from '../fixtures/dictionary.json';
import fxHotspots from '../fixtures/hotspots.json';
import fxImages from '../fixtures/images.json';
import fxQuestions from '../fixtures/questions.json';
import type { ContentData, Diagram, DictionaryEntry, ImageEntry, QuestionsFile } from '../domain/types';

export const BASE = import.meta.env.BASE_URL;

export function assetUrl(path: string): string {
  return BASE + path.replace(/^\//, '');
}

const fixtureUrls: Record<string, string> = Object.fromEntries(
  Object.entries(import.meta.glob('../fixtures/img/*', { eager: true, query: '?url', import: 'default' }) as Record<string, string>).map(
    ([k, v]) => [k.replace(/^\.\.\//, ''), v],
  ),
);

export function imageSrc(content: ContentData, imageId: string): { src: string; entry: ImageEntry } | null {
  const entry = content.images.find((i) => i.id === imageId);
  if (!entry) return null;
  const src = content.isFixture && fixtureUrls[entry.path] ? fixtureUrls[entry.path] : assetUrl(entry.path);
  return { src, entry };
}

async function fetchJson<T>(path: string): Promise<T | null> {
  try {
    const res = await fetch(assetUrl(path));
    if (!res.ok) return null;
    const text = await res.text();
    // dev サーバーは無いファイルにも index.html を返すので、JSON として読めるかで判定
    return JSON.parse(text) as T;
  } catch {
    return null;
  }
}

export function fixtureContent(): ContentData {
  return {
    version: (fxQuestions as QuestionsFile).version,
    questions: (fxQuestions as QuestionsFile).questions,
    images: fxImages.images as ImageEntry[],
    diagrams: fxHotspots.diagrams as Diagram[],
    dictionary: fxDictionary.entries as DictionaryEntry[],
    isFixture: true,
  };
}

export async function loadContent(): Promise<ContentData> {
  const [q, im, hs, dict] = await Promise.all([
    fetchJson<QuestionsFile>('data/questions.json'),
    fetchJson<{ images: ImageEntry[] }>('data/images.json'),
    fetchJson<{ diagrams: Diagram[] }>('data/hotspots.json'),
    fetchJson<{ entries: DictionaryEntry[] }>('data/dictionary.json'),
  ]);
  if (!q || !Array.isArray(q.questions) || q.questions.length === 0 || !im || !Array.isArray(im.images)) {
    return fixtureContent();
  }
  return {
    version: q.version ?? 'unknown',
    questions: q.questions,
    images: im.images,
    diagrams: Array.isArray(hs?.diagrams) ? hs!.diagrams : [],
    dictionary: Array.isArray(dict?.entries) ? dict!.entries : [],
    isFixture: false,
  };
}
