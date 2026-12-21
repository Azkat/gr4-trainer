// IndexedDB の薄いラッパー。学習履歴だけを置く（コンテンツのキャッシュとは別）。

import type { AnswerRecord, QuestionProgress } from '../domain/types';

const DB_NAME = 'gr4-trainer';
const DB_VERSION = 1;

let dbPromise: Promise<IDBDatabase> | null = null;

function open(): Promise<IDBDatabase> {
  if (dbPromise) return dbPromise;
  dbPromise = new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains('progress')) db.createObjectStore('progress', { keyPath: 'questionId' });
      if (!db.objectStoreNames.contains('answers')) db.createObjectStore('answers', { keyPath: 'id' });
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
  return dbPromise;
}

function done(tx: IDBTransaction): Promise<void> {
  return new Promise((resolve, reject) => {
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
    tx.onabort = () => reject(tx.error);
  });
}

function getAll<T>(store: string): Promise<T[]> {
  return open().then(
    (db) =>
      new Promise<T[]>((resolve, reject) => {
        const req = db.transaction(store).objectStore(store).getAll();
        req.onsuccess = () => resolve(req.result as T[]);
        req.onerror = () => reject(req.error);
      }),
  );
}

export const getAllProgress = () => getAll<QuestionProgress>('progress');
export const getAllAnswers = () => getAll<AnswerRecord>('answers');

export async function saveAnswer(progress: QuestionProgress, answer: AnswerRecord | null): Promise<void> {
  const db = await open();
  const tx = db.transaction(['progress', 'answers'], 'readwrite');
  tx.objectStore('progress').put(progress);
  if (answer) tx.objectStore('answers').put(answer);
  await done(tx);
}

export async function replaceAll(progress: QuestionProgress[], answers: AnswerRecord[]): Promise<void> {
  const db = await open();
  const tx = db.transaction(['progress', 'answers'], 'readwrite');
  const ps = tx.objectStore('progress');
  const as = tx.objectStore('answers');
  ps.clear();
  as.clear();
  for (const p of progress) ps.put(p);
  for (const a of answers) as.put(a);
  await done(tx);
}

export async function clearHistory(): Promise<void> {
  await replaceAll([], []);
}
