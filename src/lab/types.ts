export type Mode = 'P' | 'Av' | 'Tv' | 'M';

export interface LabSettings {
  mode: Mode;
  aperture: number;
  /** 秒 */
  shutter: number;
  iso: number | 'AUTO';
  /** 段（1/3 刻み） */
  comp: number;
  wb: string;
  look: string;
}

export interface LabCondition {
  metric: string;
  op: '<' | '<=' | '>' | '>=' | '==' | '!=' | 'in';
  value: number | string | (number | string)[];
}

export interface LabChallenge {
  id: string;
  title: string;
  hint: string;
  control?: string;
  all: LabCondition[];
}

export interface LabScene {
  id: string;
  title: string;
  description: string;
  width: number;
  height: number;
  layers: { background: string; subject: string };
  light: { meterEV: number; idealOffset: number; kelvin: number };
  subject: { /** 動く被写体の呼び名（「歩く人」など）。ひと言の表示に使う */ name?: string; distanceM: number; motion: { speedPxPerSec: number; dirX: number; dirY: number } | null };
  backgroundDistanceM: number;
  defaults: LabSettings;
  challenges: LabChallenge[];
}

export interface LabFile {
  version: string;
  scenes: LabScene[];
}

/** カメラが決めた実際の値と、描画に使う量 */
export interface ExposureResult {
  aperture: number;
  shutter: number;
  iso: number;
  /** 実際の値が自動で決まったもの */
  auto: { aperture: boolean; shutter: boolean; iso: boolean };
  /** 設定値の EV（ISO100 換算） */
  settingsEV: number;
  /** 測光基準からの明るさのずれ（段）。+ で明るい */
  stopsVsMeter: number;
  /** 場面の適正からのずれ（段） */
  exposureError: number;
  /** 範囲外で合わせきれなかった */
  limited: boolean;
  bgBlurPx: number;
  motionBlurPx: number;
  shakeBlurPx: number;
  noiseSigma: number;
}
