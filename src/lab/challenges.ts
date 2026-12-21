import type { ExposureResult, LabChallenge, LabCondition, LabSettings } from './types';

export interface RenderStats {
  clipRatio: number;
}

export type Metrics = Record<string, number | string | boolean>;

export function buildMetrics(settings: LabSettings, exp: ExposureResult, stats: RenderStats): Metrics {
  return {
    bgBlurPx: exp.bgBlurPx,
    motionBlurPx: exp.motionBlurPx,
    exposureError: exp.exposureError,
    clipRatio: stats.clipRatio,
    iso: exp.iso,
    aperture: exp.aperture,
    shutter: exp.shutter,
    comp: settings.comp,
    lookId: settings.look,
    wbId: settings.wb,
    mode: settings.mode,
    isoAuto: settings.iso === 'AUTO',
  };
}

export function checkCondition(c: LabCondition, metrics: Metrics): boolean {
  const v = metrics[c.metric];
  if (v === undefined) return false;
  const t = c.value;
  switch (c.op) {
    case '<': return Number(v) < Number(t);
    case '<=': return Number(v) <= Number(t) + 1e-9;
    case '>': return Number(v) > Number(t);
    case '>=': return Number(v) >= Number(t) - 1e-9;
    case '==': return v === t;
    case '!=': return v !== t;
    case 'in': return Array.isArray(t) && t.includes(v as never);
    default: return false;
  }
}

export function checkChallenge(ch: LabChallenge, metrics: Metrics): { ok: boolean; failed: LabCondition[] } {
  const failed = ch.all.filter((c) => !checkCondition(c, metrics));
  return { ok: failed.length === 0, failed };
}

/** 外れた条件を短い日本語に（ヒントの補足） */
export function describeFailure(c: LabCondition): string {
  switch (c.metric) {
    case 'bgBlurPx': return c.op.startsWith('>') ? '背景のぼけがまだ足りない' : '背景がぼけすぎ';
    case 'motionBlurPx': return c.op.startsWith('<') ? '人がまだブレている' : '動きの流れがまだ足りない';
    case 'exposureError': return c.op.startsWith('>') ? '暗すぎる' : '明るすぎる';
    case 'clipRatio': return '白飛びが多い';
    case 'lookId': return 'イメージコントロールが違う';
    case 'wbId': return 'ホワイトバランスが違う';
    default: return '条件を満たしていない';
  }
}
