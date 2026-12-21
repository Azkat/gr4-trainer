// 操作手順。［静止画設定］のようなメニュー名は札として表示し、→ で階層の順を示す。
// 手順の中のボタン・ダイヤルの名前は押すと場所の図が開く（linkControls が true のとき）。

import { ControlPanel, ControlText, useControlPanel } from './Controls';

const TOKEN = /(［[^］]+］|\[[^\]]+\]|→)/;

function StepText({ text, onPick }: { text: string; onPick?: (key: string) => void }) {
  const parts = text.split(TOKEN).filter((p) => p !== '');
  return (
    <span className="step-text">
      {parts.map((p, i) => {
        if (p === '→')
          return (
            <span key={i} className="crumb-arrow" aria-label="の中の">
              ›
            </span>
          );
        if (TOKEN.test(p)) return <span key={i} className="crumb">{p.slice(1, -1)}</span>;
        return <span key={i}>{onPick ? <ControlText text={p} onPick={onPick} /> : p}</span>;
      })}
    </span>
  );
}

export function StepList({ steps, linkControls = true }: { steps: string[]; linkControls?: boolean }) {
  const panel = useControlPanel();
  return (
    <>
      <ol className="steps">
        {steps.map((s, i) => (
          <li key={i}>
            <span className="step-num" aria-hidden="true">
              {i + 1}
            </span>
            <StepText text={s} onPick={linkControls ? panel.pick : undefined} />
          </li>
        ))}
      </ol>
      <ControlPanel controlKey={panel.open} onClose={panel.close} />
    </>
  );
}
