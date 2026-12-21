// 設定ラボ:「GRでこう設定するとこうなる！」をざっくり体験する。見え方は近似のイメージ。

import { useEffect, useMemo, useRef, useState } from 'react';
import { Icon, TopBar } from '../components/ui';
import { assetUrl } from '../data/loader';
import { describeChange, MODE_NOTE, type Callout } from '../lab/callouts';
import { buildMetrics, checkChallenge, describeFailure, type RenderStats } from '../lab/challenges';
import { LOOKS, WB_PRESETS } from '../lab/color';
import { APERTURES, COMPS, computeExposure, formatAperture, formatComp, ISOS, SHUTTERS, shutterLabel, snapLog } from '../lab/exposure';
import { LabRenderer, loadImage } from '../lab/render';
import type { LabFile, LabScene, LabSettings, Mode } from '../lab/types';
import { navigate } from '../router';

const MODES: Mode[] = ['P', 'Av', 'Tv', 'M'];
/** 「変えると → こうなる」の表示時間。連続操作中は延長し、変化はまとめて出す */
const CALLOUT_MS = 2500;

// どの操作部で変えるかの一般的な説明。
// GR 固有のダイヤル割り当て（前・後ダイヤル、露出補正ボタン等）はモードや設定で変わるため断定しない — 要確認（公式マニュアルで照合して操作辞典に書く）。
const CONTROL_HINT: Record<string, string> = {
  aperture: 'Av・M モードでダイヤルを回して変える',
  shutter: 'Tv・M モードでダイヤルを回して変える',
  iso: 'ISO 感度の設定（ボタンやメニュー）で変える',
  comp: '露出補正の操作（ボタン＋ダイヤルなど）で変える',
  wb: 'ホワイトバランスの設定で変える',
  look: 'イメージコントロールの設定で変える',
  mode: 'モードダイヤルで切り替える',
};

export function Lab({ sceneId }: { sceneId?: string }) {
  const [lab, setLab] = useState<LabFile | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    fetch(assetUrl('lab/lab.json'))
      .then((r) => (r.ok ? r.json() : Promise.reject(new Error(`HTTP ${r.status}`))))
      .then((d: LabFile) => setLab(d))
      .catch((e) => setError(`ラボのデータを読み込めません（${String(e.message ?? e)}）`));
  }, []);

  const scene = lab?.scenes.find((s) => s.id === sceneId) ?? lab?.scenes[0];

  return (
    <div className="screen lab">
      <TopBar title="設定ラボ" />
      {error && <p className="pad warn">{error}</p>}
      {lab && (
        <div className="chips pad-x" role="tablist" aria-label="場面">
          {lab.scenes.map((s) => (
            <button key={s.id} role="tab" aria-selected={s.id === scene?.id} className={`chip ${s.id === scene?.id ? 'on' : ''}`} onClick={() => navigate(`/lab/${s.id}`, true)}>
              {s.title}
            </button>
          ))}
        </div>
      )}
      {scene && <LabScenePanel key={scene.id} scene={scene} />}
    </div>
  );
}

function LabScenePanel({ scene }: { scene: LabScene }) {
  const [s, setS] = useState<LabSettings>(scene.defaults);
  const [zebra, setZebra] = useState(false);
  const [stats, setStats] = useState<RenderStats>({ clipRatio: 0 });
  const [imgs, setImgs] = useState<{ bg: HTMLImageElement; subject: HTMLImageElement } | null>(null);
  const [loadErr, setLoadErr] = useState<string | null>(null);
  const [tab, setTab] = useState<'free' | 'task'>('task');
  const [taskId, setTaskId] = useState(scene.challenges[0]?.id ?? '');
  const [showHint, setShowHint] = useState(false);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const wrapRef = useRef<HTMLDivElement>(null);
  const rendererRef = useRef<LabRenderer | null>(null);
  const frame = useRef(0);
  const [size, setSize] = useState(0);

  const exp = useMemo(() => computeExposure(s, scene), [s, scene]);

  // 変えた設定とその効果のひと言。burst = 連続操作の最初の設定（同じつまみを続けて動かす間は保つ）
  const [callout, setCallout] = useState<{ c: Callout; visible: boolean; n: number } | null>(null);
  const burst = useRef<{ field: string; base: LabSettings } | null>(null);
  const calloutTimer = useRef<number | undefined>(undefined);
  useEffect(() => () => window.clearTimeout(calloutTimer.current), []);
  // 同じ描画のうちに続けて操作されても最新の設定から数えるよう、ref にも持つ
  const sRef = useRef(s);
  sRef.current = s;
  const apply = (next: LabSettings, field: string) => {
    if (!burst.current || burst.current.field !== field) burst.current = { field, base: sRef.current };
    sRef.current = next;
    const c = describeChange(burst.current.base, next, scene);
    setS(next);
    window.clearTimeout(calloutTimer.current);
    if (!c) {
      setCallout((prev) => (prev ? { ...prev, visible: false } : prev));
      burst.current = null;
      return;
    }
    setCallout((prev) => ({ c, visible: true, n: prev?.visible ? prev.n : (prev?.n ?? 0) + 1 }));
    calloutTimer.current = window.setTimeout(() => {
      setCallout((prev) => (prev ? { ...prev, visible: false } : prev));
      burst.current = null;
    }, CALLOUT_MS);
  };

  useEffect(() => {
    Promise.all([loadImage(assetUrl(scene.layers.background)), loadImage(assetUrl(scene.layers.subject))])
      .then(([bg, subject]) => setImgs({ bg, subject }))
      .catch((e) => setLoadErr(String(e.message ?? e)));
  }, [scene]);

  useEffect(() => {
    const el = wrapRef.current;
    if (!el) return;
    const ro = new ResizeObserver(() => {
      const w = Math.min(960, Math.round(el.clientWidth * Math.min(2, window.devicePixelRatio || 1)));
      setSize(w);
    });
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  useEffect(() => {
    if (!imgs || !canvasRef.current || size === 0) return;
    if (!rendererRef.current) rendererRef.current = new LabRenderer(canvasRef.current);
    const r = rendererRef.current;
    r.setSize(size, (size * scene.height) / scene.width);
    cancelAnimationFrame(frame.current);
    frame.current = requestAnimationFrame(() => {
      const st = r.render({ bg: imgs.bg, subject: imgs.subject, scene, settings: s, exp, zebra });
      setStats((prev) => (Math.abs(prev.clipRatio - st.clipRatio) > 1e-4 ? st : prev));
    });
    return () => cancelAnimationFrame(frame.current);
  }, [imgs, size, s, exp, zebra, scene]);

  const metrics = buildMetrics(s, exp, stats);
  const task = scene.challenges.find((c) => c.id === taskId);
  const result = task ? checkChallenge(task, metrics) : null;
  const set = (patch: Partial<LabSettings>) => apply({ ...sRef.current, ...patch }, Object.keys(patch).includes('mode') ? 'mode' : Object.keys(patch).join(','));
  const isoAuto = s.iso === 'AUTO';
  const compEnabled = s.mode !== 'M' || isoAuto;
  const clipWarn = stats.clipRatio > 0.02;
  const dark = exp.exposureError < -1.5;

  return (
    <>
      <div className="lab-sticky">
      <div className="lab-preview" ref={wrapRef}>
        <canvas ref={canvasRef} style={{ aspectRatio: `${scene.width} / ${scene.height}` }} role="img" aria-label={`${scene.title}の見え方のイメージ`} />
        <span className="lab-disclaimer">見え方のイメージ（実際の写りとは異なります）</span>
        {!imgs && !loadErr && <span className="lab-loading">読み込み中…</span>}
        {loadErr && <span className="lab-loading warn">{loadErr}</span>}
      </div>

      {/* 変えた設定と効果のひと言。写真に重ねると被写体が隠れるので、プレビューの下に高さを確保して出す。
          見た目用（消えるときもフェードさせるため文言を残す）と、読み上げ用（表示中だけ中身を入れる）を分ける */}
      <div className={`lab-callout ${callout?.visible ? 'is-on' : ''}`}>
        {callout?.visible ? (
          <div key={callout.n} className="lab-callout-body" aria-hidden="true">
            <p className="lab-callout-main">
              {splitEffect(callout.c.main).map((part, i) => (
                <span key={i}>{part}</span>
              ))}
            </p>
            {callout.c.sub && <p className="lab-callout-sub">{callout.c.sub}</p>}
          </div>
        ) : (
          <p key="idle" className="lab-callout-idle" aria-hidden="true">
            設定を変えると、ここに「どうなるか」が出ます
          </p>
        )}
        <span className="sr-only" role="status" aria-live="polite" aria-atomic="true">
          {callout?.visible ? `${callout.c.main}${callout.c.sub ? `。${callout.c.sub}` : ''}` : ''}
        </span>
      </div>
      <div className="lab-readout">
        <span className="ro-mode">{s.mode}</span>
        <span className={exp.auto.aperture ? 'ro-auto' : ''}>{formatAperture(exp.aperture)}</span>
        <span className={exp.auto.shutter ? 'ro-auto' : ''}>{shutterLabel(exp.shutter)}</span>
        <span className={exp.auto.iso ? 'ro-auto' : ''}>ISO {exp.iso}</span>
        <span>{formatComp(s.comp)}</span>
      </div>
      <ExposureScale value={exp.stopsVsMeter} ideal={scene.light.idealOffset} />
      <div className="lab-flags">
        {clipWarn && (
          <span className="flag flag-warn">
            <Icon name="cross" size={14} /> 白飛び注意（{Math.round(stats.clipRatio * 100)}%）
          </span>
        )}
        {dark && <span className="flag">暗すぎ</span>}
        {exp.limited && <span className="flag">カメラの範囲外（合わせきれない）</span>}
        {exp.motionBlurPx > 3 && <span className="flag">被写体ブレ</span>}
        {exp.shakeBlurPx > 0 && <span className="flag">手ブレしやすい</span>}
        <label className="flag-toggle">
          <input type="checkbox" checked={zebra} onChange={(e) => setZebra(e.target.checked)} /> ゼブラ
        </label>
      </div>
      </div>

      <div className="seg pad-x" role="tablist" aria-label="ラボの使い方">
        <button role="tab" aria-selected={tab === 'task'} className={tab === 'task' ? 'on' : ''} onClick={() => setTab('task')}>
          お題
        </button>
        <button role="tab" aria-selected={tab === 'free'} className={tab === 'free' ? 'on' : ''} onClick={() => setTab('free')}>
          自由に
        </button>
      </div>

      {tab === 'task' && task && result && (
        <section className="task pad-x">
          <div className="chips" role="radiogroup" aria-label="お題">
            {scene.challenges.map((c) => {
              const ok = checkChallenge(c, metrics).ok;
              return (
                <button
                  key={c.id}
                  role="radio"
                  aria-checked={c.id === taskId}
                  className={`chip ${c.id === taskId ? 'on' : ''}`}
                  onClick={() => {
                    setTaskId(c.id);
                    setShowHint(false);
                  }}
                >
                  {ok && <Icon name="check" size={14} />} {c.title}
                </button>
              );
            })}
          </div>
          <div className={`task-card ${result.ok ? 'is-ok' : ''}`} role="status">
            <p className="task-title">「{task.title}」</p>
            {result.ok ? (
              <p className="task-ok">
                <Icon name="check" size={22} /> クリア！
              </p>
            ) : (
              <p className="muted">{[...new Set(result.failed.map(describeFailure))].join('・')}</p>
            )}
            {showHint ? (
              <p className="task-hint">
                {task.hint}
                {task.control && CONTROL_HINT[task.control] && <span className="muted small">（GRでは: {CONTROL_HINT[task.control]}）</span>}
              </p>
            ) : (
              <button className="text-btn" onClick={() => setShowHint(true)}>
                ヒントを見る
              </button>
            )}
          </div>
        </section>
      )}
      {tab === 'free' && <p className="pad-x muted small">{scene.description}</p>}

      <section className="controls pad-x">
        <div className="seg" role="radiogroup" aria-label="撮影モード">
          {MODES.map((m) => (
            <button key={m} role="radio" aria-checked={s.mode === m} className={s.mode === m ? 'on' : ''} onClick={() => set({ mode: m, aperture: snapLog(exp.aperture, APERTURES), shutter: exp.shutter })}>
              {m}
            </button>
          ))}
        </div>
        <p className="muted small">{MODE_NOTE[s.mode]}</p>

        <StepControl
          label="F値"
          hint={CONTROL_HINT.aperture}
          values={APERTURES}
          value={s.mode === 'Av' || s.mode === 'M' ? s.aperture : exp.aperture}
          format={formatAperture}
          disabled={!(s.mode === 'Av' || s.mode === 'M')}
          autoLabel="カメラ任せ"
          onChange={(v) => set({ aperture: v })}
        />
        <StepControl
          label="シャッター速度"
          hint={CONTROL_HINT.shutter}
          values={SHUTTERS.map((x) => x.t)}
          value={s.mode === 'Tv' || s.mode === 'M' ? s.shutter : exp.shutter}
          format={shutterLabel}
          disabled={!(s.mode === 'Tv' || s.mode === 'M')}
          autoLabel="カメラ任せ"
          onChange={(v) => set({ shutter: v })}
        />
        <StepControl
          label="ISO感度"
          hint={CONTROL_HINT.iso}
          values={ISOS}
          value={isoAuto ? exp.iso : (s.iso as number)}
          format={(v) => String(v)}
          disabled={isoAuto}
          autoLabel="AUTO"
          onChange={(v) => set({ iso: v })}
          extra={
            <label className="toggle small">
              <input type="checkbox" checked={isoAuto} onChange={(e) => set({ iso: e.target.checked ? 'AUTO' : exp.iso })} /> AUTO
            </label>
          }
        />
        <StepControl
          label="露出補正"
          hint={CONTROL_HINT.comp}
          values={COMPS}
          value={s.comp}
          format={formatComp}
          disabled={!compEnabled}
          autoLabel="M では効かない（ISO AUTO で有効）"
          onChange={(v) => set({ comp: v })}
          linear
        />

        <div className="ctl">
          <div className="ctl-head">
            <span className="ctl-label">ホワイトバランス</span>
          </div>
          <div className="chips">
            {WB_PRESETS.map((w) => (
              <button key={w.id} className={`chip ${s.wb === w.id ? 'on' : ''}`} aria-pressed={s.wb === w.id} onClick={() => set({ wb: w.id })}>
                {w.label}
              </button>
            ))}
          </div>
        </div>
        <div className="ctl">
          <div className="ctl-head">
            <span className="ctl-label">イメージコントロール</span>
          </div>
          <div className="chips">
            {LOOKS.map((l) => (
              <button key={l.id} className={`chip ${s.look === l.id ? 'on' : ''}`} aria-pressed={s.look === l.id} onClick={() => set({ look: l.id })}>
                {l.label}
              </button>
            ))}
          </div>
        </div>
        <button className="text-btn" onClick={() => apply(scene.defaults, 'reset')}>
          最初の設定に戻す
        </button>
        <p className="muted small">明るさ・ぼけ・ブレ・ノイズ・色は学習用の近似です。名称は GR の表示を参考にしたもので、実機の効果とは異なります。</p>
      </section>
    </>
  );
}

/** 「〜（F8→F2.8）→ 効果」を効果の矢印の前で分け、折り返しが矢印の位置で起きるようにする */
function splitEffect(main: string): string[] {
  const i = main.lastIndexOf('→ ');
  return i > 0 ? [main.slice(0, i), main.slice(i)] : [main];
}

function StepControl(props: {
  label: string;
  hint: string;
  values: number[];
  value: number;
  format: (v: number) => string;
  disabled: boolean;
  autoLabel: string;
  onChange: (v: number) => void;
  extra?: React.ReactNode;
  linear?: boolean;
}) {
  const { values, value } = props;
  const idx = props.linear
    ? values.reduce((best, v, i) => (Math.abs(v - value) < Math.abs(values[best] - value) ? i : best), 0)
    : values.indexOf(snapLog(value, values));
  const step = (d: number) => props.onChange(values[Math.min(values.length - 1, Math.max(0, idx + d))]);
  return (
    <div className={`ctl ${props.disabled ? 'is-disabled' : ''}`}>
      <div className="ctl-head">
        <span className="ctl-label">{props.label}</span>
        <span className="ctl-value">{props.format(value)}</span>
        {props.disabled && <span className="ctl-auto">{props.autoLabel}</span>}
        {props.extra}
      </div>
      <div className="ctl-row">
        <button className="step-btn" disabled={props.disabled || idx <= 0} onClick={() => step(-1)} aria-label={`${props.label}を下げる`}>
          −
        </button>
        <input
          type="range"
          min={0}
          max={values.length - 1}
          step={1}
          value={idx}
          disabled={props.disabled}
          onChange={(e) => props.onChange(values[Number(e.target.value)])}
          aria-label={props.label}
          aria-valuetext={props.format(value)}
        />
        <button className="step-btn" disabled={props.disabled || idx >= values.length - 1} onClick={() => step(1)} aria-label={`${props.label}を上げる`}>
          ＋
        </button>
      </div>
      <p className="ctl-hint">{props.hint}</p>
    </div>
  );
}

function ExposureScale({ value, ideal }: { value: number; ideal: number }) {
  const range = 3;
  const pos = (v: number) => ((Math.max(-range, Math.min(range, v)) + range) / (2 * range)) * 100;
  return (
    <div className="ev-scale" aria-label={`露出メーター ${value >= 0 ? '+' : ''}${value.toFixed(1)}段`}>
      <div className="ev-ticks">
        {[-3, -2, -1, 0, 1, 2, 3].map((t) => (
          <span key={t} style={{ left: `${pos(t)}%` }}>
            {t > 0 ? `+${t}` : t}
          </span>
        ))}
      </div>
      <div className="ev-track">
        {ideal !== 0 && <span className="ev-ideal" style={{ left: `${pos(ideal)}%` }} title="この場面の適正" />}
        <span className="ev-marker" style={{ left: `${pos(value)}%` }} />
      </div>
      <p className="ev-caption muted small">
        メーター基準 {value >= 0 ? '+' : '−'}
        {Math.abs(value).toFixed(1)} 段{ideal !== 0 ? '（点線はこの場面の適正の目安）' : ''}
      </p>
    </div>
  );
}
