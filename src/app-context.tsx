// コンテンツ・表示設定・学習セッションの共有

import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { loadContent } from './data/loader';
import { createSession, type Session } from './domain/session';
import type { ContentData, Question } from './domain/types';
import { navigate } from './router';

interface AppApi {
  content: ContentData | null;
  loadError: string | null;
  /** 通常は verified のみ。開発用トグルで draft も */
  questions: Question[];
  questionById: Map<string, Question>;
  showDrafts: boolean;
  setShowDrafts: (v: boolean) => void;
  session: Session | null;
  setSession: (s: Session | null) => void;
  startSession: (title: string, ids: string[]) => void;
}

const Ctx = createContext<AppApi | null>(null);
const SESSION_KEY = 'gr4.session';
const DRAFTS_KEY = 'gr4.showDrafts';

export function AppProvider({ children }: { children: ReactNode }) {
  const [content, setContent] = useState<ContentData | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [showDrafts, setShowDraftsState] = useState(() => localStorage.getItem(DRAFTS_KEY) === '1');
  const [session, setSessionState] = useState<Session | null>(() => {
    try {
      const raw = sessionStorage.getItem(SESSION_KEY);
      return raw ? (JSON.parse(raw) as Session) : null;
    } catch {
      return null;
    }
  });

  useEffect(() => {
    loadContent()
      .then(setContent)
      .catch((e) => setLoadError(String(e)));
  }, []);

  const setShowDrafts = useCallback((v: boolean) => {
    localStorage.setItem(DRAFTS_KEY, v ? '1' : '0');
    setShowDraftsState(v);
  }, []);

  const setSession = useCallback((s: Session | null) => {
    setSessionState(s);
    if (s) sessionStorage.setItem(SESSION_KEY, JSON.stringify(s));
    else sessionStorage.removeItem(SESSION_KEY);
  }, []);

  const questions = useMemo(
    () => (content?.questions ?? []).filter((q) => showDrafts || q.verificationStatus === 'verified'),
    [content, showDrafts],
  );
  const questionById = useMemo(() => new Map(questions.map((q) => [q.id, q])), [questions]);

  const startSession = useCallback(
    (title: string, ids: string[]) => {
      if (ids.length === 0) return;
      setSession(createSession(title, ids, questions, Date.now()));
      navigate('/quiz');
    },
    [questions, setSession],
  );

  const api = useMemo(
    () => ({ content, loadError, questions, questionById, showDrafts, setShowDrafts, session, setSession, startSession }),
    [content, loadError, questions, questionById, showDrafts, setShowDrafts, session, setSession, startSession],
  );
  return <Ctx.Provider value={api}>{children}</Ctx.Provider>;
}

export function useApp(): AppApi {
  const v = useContext(Ctx);
  if (!v) throw new Error('AppProvider がありません');
  return v;
}
