import { useMemo, useState } from 'react';
import { useApp } from '../app-context';
import { CameraDiagram } from '../components/CameraDiagram';
import { ControlPanel, ControlText, useControlPanel } from '../components/Controls';
import { StepList } from '../components/StepList';
import { Empty, Icon, TopBar } from '../components/ui';
import type { DictionaryEntry } from '../domain/types';
import { navigate } from '../router';

const norm = (s: string) => s.normalize('NFKC').toLowerCase().replace(/\s+/g, '');

export function searchDictionary(entries: DictionaryEntry[], query: string): DictionaryEntry[] {
  const q = norm(query);
  if (!q) return entries;
  return entries.filter((e) => [e.goal, e.recommended, ...e.keywords].some((t) => norm(t).includes(q)));
}

export function Dictionary({ id }: { id?: string }) {
  const { content, showDrafts } = useApp();
  const [query, setQuery] = useState('');
  const entries = useMemo(
    () => (content?.dictionary ?? []).filter((e) => showDrafts || (e.verificationStatus ?? 'verified') === 'verified'),
    [content, showDrafts],
  );
  const results = useMemo(() => searchDictionary(entries, query), [entries, query]);

  if (id) return <DictionaryDetail entry={entries.find((e) => e.id === id)} />;

  return (
    <div className="screen">
      <TopBar title="操作辞典" />
      <div className="pad">
        <label className="search">
          <Icon name="search" />
          <input type="search" placeholder="例：背景をぼかしたい、U登録" value={query} onChange={(e) => setQuery(e.target.value)} aria-label="目的で検索" />
        </label>
        {results.length === 0 ? (
          <Empty>見つかりません。別の言葉で探してください。</Empty>
        ) : (
          <ul className="dict-list">
            {results.map((e) => (
              <li key={e.id}>
                <button className="dict-item" onClick={() => navigate(`/dict/${encodeURIComponent(e.id)}`)}>
                  <span className="dict-goal">{e.goal}</span>
                  <span className="muted small">{e.recommended}</span>
                  <Icon name="chevron" size={18} />
                </button>
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}

function DictionaryDetail({ entry }: { entry?: DictionaryEntry }) {
  const { questionById, startSession } = useApp();
  const panel = useControlPanel();
  if (!entry) {
    return (
      <div className="screen">
        <TopBar title="操作辞典" back="/dict" />
        <Empty>項目が見つかりません。</Empty>
      </div>
    );
  }
  const byImage = new Map<string, string[]>();
  for (const h of entry.hotspots) byImage.set(h.imageId, [...(byImage.get(h.imageId) ?? []), h.hotspotId]);
  const related = entry.relatedQuestionIds.filter((id) => questionById.has(id));

  return (
    <div className="screen">
      <TopBar title="操作辞典" back="/dict" />
      <div className="pad">
        <h2 className="dict-title">{entry.goal}</h2>
        <div className="recommend">
          <span className="goal-label">おすすめ</span>
          <ControlText text={entry.recommended} onPick={panel.pick} />
        </div>
        <ControlPanel controlKey={panel.open} onClose={panel.close} />
        {[...byImage.entries()].map(([imageId, ids]) => (
          <CameraDiagram key={imageId} imageId={imageId} highlight={ids} />
        ))}
        {entry.steps.length > 0 && (
          <>
            <h3 className="section-title">手順</h3>
            <StepList steps={entry.steps} />
          </>
        )}
        {related.length > 0 && (
          <button className="secondary-btn" onClick={() => startSession(entry.goal, related)}>
            関連する {related.length} 問を解く
          </button>
        )}
      </div>
    </div>
  );
}
