// 操作図: ベース画像 + 正規化座標のホットスポット（SVG）。
// 座標: circle は中心 (x, y) と半径 r（画像の幅に対する比）。rect は左上 (x, y) と幅 w・高さ h（それぞれ幅・高さに対する比）。

import { useState } from 'react';
import { useApp } from '../app-context';
import { imageSrc } from '../data/loader';
import type { Hotspot } from '../domain/types';

const VB_W = 1000;

export function CameraDiagram({ imageId, highlight, showAll = false, badges = true }: { imageId: string; highlight: string[]; showAll?: boolean; badges?: boolean }) {
  const { content } = useApp();
  const [ratio, setRatio] = useState<number | null>(null);
  if (!content) return null;
  const img = imageSrc(content, imageId);
  const diagram = content.diagrams.find((d) => d.imageId === imageId);
  if (!img) return <p className="muted small">操作図（{imageId}）がありません</p>;
  const spots = (diagram?.hotspots ?? []).filter((h) => showAll || highlight.includes(h.id));
  const vbH = ratio ? VB_W / ratio : VB_W * 0.6;
  const order = (h: Hotspot) => highlight.indexOf(h.id);

  return (
    <figure className="diagram">
      <div className="diagram-stage">
        <img
          src={img.src}
          alt={img.entry.alt}
          onLoad={(e) => {
            const el = e.currentTarget;
            if (el.naturalWidth && el.naturalHeight) setRatio(el.naturalWidth / el.naturalHeight);
          }}
        />
        {ratio && (
          <svg className="diagram-overlay" viewBox={`0 0 ${VB_W} ${vbH}`} preserveAspectRatio="none" aria-hidden="true">
            {spots.map((h) => {
              const on = highlight.includes(h.id);
              const cls = `spot ${on ? 'spot-on' : 'spot-off'}`;
              const n = order(h) + 1;
              if (h.shape === 'rect') {
                const x = h.x * VB_W;
                const y = h.y * vbH;
                const w = (h.w ?? 0) * VB_W;
                const hh = (h.h ?? 0) * vbH;
                return (
                  <g key={h.id} className={cls}>
                    <rect className="spot-pulse" x={x} y={y} width={w} height={hh} rx={8} />
                    <rect className="spot-ring" x={x} y={y} width={w} height={hh} rx={8} />
                    {on && badges && <SpotBadge x={x + w} y={y} n={n} />}
                  </g>
                );
              }
              const cx = h.x * VB_W;
              const cy = h.y * vbH;
              const r = (h.r ?? 0.04) * VB_W;
              return (
                <g key={h.id} className={cls}>
                  <circle className="spot-pulse" cx={cx} cy={cy} r={r} />
                  <circle className="spot-ring" cx={cx} cy={cy} r={r} />
                  {on && badges && <SpotBadge x={cx + r * 0.75} y={cy - r * 0.75} n={n} />}
                </g>
              );
            })}
          </svg>
        )}
      </div>
      {spots.some((h) => highlight.includes(h.id)) && (
        <figcaption>
          <ol className={`spot-legend ${badges ? '' : 'no-num'}`}>
            {highlight
              .map((id) => spots.find((h) => h.id === id))
              .filter((h): h is Hotspot => !!h)
              .map((h) => (
                <li key={h.id}>{h.label}</li>
              ))}
          </ol>
        </figcaption>
      )}
    </figure>
  );
}

function SpotBadge({ x, y, n }: { x: number; y: number; n: number }) {
  return (
    <g className="spot-badge">
      <circle cx={x} cy={y} r={22} />
      <text x={x} y={y} textAnchor="middle" dominantBaseline="central">
        {n}
      </text>
    </g>
  );
}
