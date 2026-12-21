// 操作手順。［静止画設定］のようなメニュー名は札として表示し、→ で階層の順を示す。

const TOKEN = /(［[^］]+］|\[[^\]]+\]|→)/;

function StepText({ text }: { text: string }) {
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
        return <span key={i}>{p}</span>;
      })}
    </span>
  );
}

export function StepList({ steps }: { steps: string[] }) {
  return (
    <ol className="steps">
      {steps.map((s, i) => (
        <li key={i}>
          <span className="step-num" aria-hidden="true">
            {i + 1}
          </span>
          <StepText text={s} />
        </li>
      ))}
    </ol>
  );
}
