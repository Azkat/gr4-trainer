// 文中の操作部の名前を押すと、その場所だけを光らせた操作図を開く。

import { Fragment, useState, type ReactNode } from 'react';
import { useApp } from '../app-context';
import { CONTROL_BY_KEY, controlViews, findControlMentions } from '../domain/controls';
import { CameraDiagram } from './CameraDiagram';
import { Icon } from './ui';

const VIEW_LABEL: Record<string, string> = { 'gr4-back': '背面', 'gr4-top': '上面', 'gr4-front': '前面' };

/** 文中の操作部の名前に下線を引いて押せるようにする。allow を渡すと、その中のものだけ */
export function ControlText({ text, onPick, allow }: { text: string; onPick: (key: string) => void; allow?: string[] }) {
  const mentions = findControlMentions(text).filter((m) => !allow || allow.includes(m.key));
  if (!mentions.length) return <>{text}</>;
  const parts: ReactNode[] = [];
  let at = 0;
  mentions.forEach((m, i) => {
    if (m.start > at) parts.push(<Fragment key={`t${i}`}>{text.slice(at, m.start)}</Fragment>);
    parts.push(
      <button key={`c${i}`} type="button" className="control-link" onClick={() => onPick(m.key)}>
        {text.slice(m.start, m.end)}
      </button>,
    );
    at = m.end;
  });
  if (at < text.length) parts.push(<Fragment key="tail">{text.slice(at)}</Fragment>);
  return <>{parts}</>;
}

/** 「出てくるボタン：［前電子ダイヤル］」の札 */
export function ControlChips({ keys, open, onPick }: { keys: string[]; open: string | null; onPick: (key: string) => void }) {
  if (!keys.length) return null;
  return (
    <div className="control-chips">
      <span className="control-chips-label">出てくるボタン：</span>
      {keys.map((k) => (
        <button key={k} type="button" className={`control-chip ${open === k ? 'on' : ''}`} aria-expanded={open === k} onClick={() => onPick(k)}>
          {CONTROL_BY_KEY.get(k)?.name ?? k}
        </button>
      ))}
    </div>
  );
}

/** 選んだ操作部だけを光らせた図 */
export function ControlPanel({ controlKey, onClose }: { controlKey: string | null; onClose: () => void }) {
  const { content } = useApp();
  const [viewPick, setViewPick] = useState<{ key: string; view: string } | null>(null);
  if (!controlKey || !content) return null;
  const def = CONTROL_BY_KEY.get(controlKey);
  if (!def) return null;
  const views = controlViews(content.diagrams, controlKey);
  const view = viewPick?.key === controlKey && views.includes(viewPick.view) ? viewPick.view : views[0];
  return (
    <div className="control-panel" role="region" aria-label={`${def.name}の場所`}>
      <div className="control-panel-head">
        <strong>{def.name}</strong>
        {views.length > 1 && (
          <span className="control-views" role="group" aria-label="図の向き">
            {views.map((v) => (
              <button key={v} type="button" className={`control-view ${v === view ? 'on' : ''}`} aria-pressed={v === view} onClick={() => setViewPick({ key: controlKey, view: v })}>
                {VIEW_LABEL[v] ?? v}
              </button>
            ))}
          </span>
        )}
        <button type="button" className="control-close" onClick={onClose} aria-label="閉じる">
          <Icon name="cross" size={18} />
        </button>
      </div>
      {view ? <CameraDiagram imageId={view} highlight={def.hotspotIds} badges={false} /> : <p className="muted small">この操作部の図はまだありません</p>}
    </div>
  );
}

/** 札・本文の下線・図をまとめて持つ小さなフック */
export function useControlPanel() {
  const [open, setOpen] = useState<string | null>(null);
  const pick = (k: string) => setOpen((cur) => (cur === k ? null : k));
  return { open, pick, close: () => setOpen(null), setOpen };
}
