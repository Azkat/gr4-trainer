// 文中に出てくるカメラの操作部（ボタン・ダイヤル）を見つける。
// 名前は public/data/hotspots.json のラベルに合わせ、よく使う言い方を別名に足した。
// hotspotIds が複数あるもの（十字ボタンなど）は、図でまとめて光らせる。

import type { Diagram, Question } from './types';

export interface ControlDef {
  key: string;
  /** 札に出す名前 */
  name: string;
  hotspotIds: string[];
  /** 最初に見せる図（無ければ hotspot がある最初の図） */
  view: 'gr4-back' | 'gr4-top' | 'gr4-front';
  /** 文中で探す言い方。長いものから順に照合する */
  aliases: string[];
}

export const CONTROLS: ControlDef[] = [
  { key: 'front-dial', name: '前電子ダイヤル', hotspotIds: ['front-dial'], view: 'gr4-front', aliases: ['前電子ダイヤル', '前ダイヤル'] },
  {
    key: 'rear-dial',
    name: 'ADJ／後電子ダイヤル',
    hotspotIds: ['rear-dial'],
    view: 'gr4-back',
    aliases: ['ADJ／後電子ダイヤル', '後電子ダイヤル', 'ADJダイヤル', '後ダイヤル', 'ADJ'],
  },
  { key: 'exp-comp-button', name: '露出補正ボタン', hotspotIds: ['exp-comp-button'], view: 'gr4-back', aliases: ['露出補正ボタン'] },
  { key: 'mode-dial', name: 'モードダイヤル', hotspotIds: ['mode-dial'], view: 'gr4-top', aliases: ['モードダイヤル'] },
  { key: 'lock-button', name: 'ロックボタン', hotspotIds: ['lock-button'], view: 'gr4-top', aliases: ['ロックボタン'] },
  { key: 'shutter-button', name: 'シャッターボタン', hotspotIds: ['shutter-button'], view: 'gr4-top', aliases: ['シャッターボタン'] },
  { key: 'power-button', name: '電源ボタン', hotspotIds: ['power-button'], view: 'gr4-top', aliases: ['電源ボタン'] },
  {
    key: 'movie-memory-button',
    name: '動画／記録先メモリー切替ボタン',
    hotspotIds: ['movie-memory-button'],
    view: 'gr4-front',
    aliases: ['動画／記録先メモリー切替ボタン', '記録先メモリー切替ボタン', '動画ボタン'],
  },
  { key: 'fn-button', name: 'Fnボタン', hotspotIds: ['fn-button'], view: 'gr4-back', aliases: ['Fn／消去ボタン', 'Fnボタン', '消去ボタン', 'Fn'] },
  { key: 'menu-button', name: 'MENUボタン', hotspotIds: ['menu-button'], view: 'gr4-back', aliases: ['MENUボタン', 'MENU'] },
  { key: 'disp-button', name: 'DISPボタン', hotspotIds: ['disp-button'], view: 'gr4-back', aliases: ['DISPボタン', 'DISP'] },
  { key: 'ok-button', name: 'OKボタン', hotspotIds: ['ok-button'], view: 'gr4-back', aliases: ['OKボタン', 'OK'] },
  { key: 'playback-button', name: '再生ボタン', hotspotIds: ['playback-button'], view: 'gr4-back', aliases: ['再生ボタン'] },
  { key: 'macro-up', name: 'マクロ／上ボタン', hotspotIds: ['macro-up'], view: 'gr4-back', aliases: ['マクロ／上ボタン', 'マクロボタン', '上ボタン'] },
  { key: 'iso-left', name: 'ISO／左ボタン', hotspotIds: ['iso-left'], view: 'gr4-back', aliases: ['ISO／左ボタン', 'ISOボタン', '左ボタン'] },
  {
    key: 'wb-down',
    name: 'WB／下ボタン',
    hotspotIds: ['wb-down'],
    view: 'gr4-back',
    aliases: ['ホワイトバランス／下ボタン', 'WB／下ボタン', 'WBボタン', '下ボタン'],
  },
  { key: 'drive-right', name: 'ドライブ／右ボタン', hotspotIds: ['drive-right'], view: 'gr4-back', aliases: ['ドライブ／右ボタン', 'ドライブボタン', '右ボタン'] },
  { key: 'up-down', name: '上下ボタン', hotspotIds: ['macro-up', 'wb-down'], view: 'gr4-back', aliases: ['上下ボタン', '上下キー'] },
  { key: 'left-right', name: '左右ボタン', hotspotIds: ['iso-left', 'drive-right'], view: 'gr4-back', aliases: ['左右ボタン', '左右キー'] },
  {
    key: 'cross-keys',
    name: '十字ボタン',
    hotspotIds: ['macro-up', 'iso-left', 'drive-right', 'wb-down', 'ok-button'],
    view: 'gr4-back',
    aliases: ['十字ボタン', '十字キー', '上下左右ボタン', '上下左右キー'],
  },
  { key: 'monitor', name: '画像モニター', hotspotIds: ['monitor'], view: 'gr4-back', aliases: ['画像モニター', '液晶モニター', 'モニター', '液晶'] },
];

export const CONTROL_BY_KEY = new Map(CONTROLS.map((c) => [c.key, c]));

// 1 文字ずつ置き換える（位置がずれないように）。全角英数→半角、/ と ／ を同じに、英字は小文字。
function foldChar(ch: string): string {
  const c = ch.charCodeAt(0);
  let out = ch;
  if (c >= 0xff01 && c <= 0xff5e) out = String.fromCharCode(c - 0xfee0);
  return out === '/' ? '／' : out.toLowerCase();
}
const fold = (s: string) => Array.from(s, foldChar).join('');

const ALIASES = CONTROLS.flatMap((c) => c.aliases.map((a) => ({ alias: fold(a), key: c.key }))).sort((a, b) => b.alias.length - a.alias.length);
const isAscii = (ch: string | undefined) => !!ch && /[a-z0-9]/i.test(ch);

export interface ControlMention {
  start: number;
  end: number;
  key: string;
}

/** 文中の操作部の名前を前から順に拾う（重なりは長い方を優先） */
export function findControlMentions(text: string): ControlMention[] {
  const t = Array.from(text, foldChar).join('');
  const out: ControlMention[] = [];
  let i = 0;
  while (i < t.length) {
    const hit = ALIASES.find(({ alias }) => {
      if (!t.startsWith(alias, i)) return false;
      // 英字だけの別名（OK・Fn など）は、英単語の一部なら数えない
      if (/^[a-z]+$/.test(alias) && (isAscii(t[i - 1]) || isAscii(t[i + alias.length]))) return false;
      return true;
    });
    if (hit) {
      out.push({ start: i, end: i + hit.alias.length, key: hit.key });
      i += hit.alias.length;
    } else i++;
  }
  return out;
}

/** 文中に出てくる操作部のキー（出てきた順、重複なし） */
export function controlsIn(...texts: string[]): string[] {
  const keys: string[] = [];
  for (const t of texts) for (const m of findControlMentions(t ?? '')) if (!keys.includes(m.key)) keys.push(m.key);
  return keys;
}

const spotsOf = (keys: string[]) => new Set(keys.flatMap((k) => CONTROL_BY_KEY.get(k)?.hotspotIds ?? []));

/**
 * 回答前に札で見せてよい操作部。
 * 問題文・撮りたいものに出てくる操作部のうち、選択肢のどれかに出てくる操作部（図の場所が重なるものも含む）は除く。
 * 「どのボタンを使うか」が答えになる問題で、場所を見せて答えを漏らさないため。
 */
export function safeQuestionControls(q: Pick<Question, 'question' | 'shootingGoal' | 'options'>): string[] {
  const inQuestion = controlsIn(q.shootingGoal, q.question);
  const banned = spotsOf(controlsIn(...q.options.map((o) => o.label)));
  return inQuestion.filter((k) => !(CONTROL_BY_KEY.get(k)?.hotspotIds ?? []).some((id) => banned.has(id)));
}

/** その操作部が載っている図（既定の図が先） */
export function controlViews(diagrams: Diagram[], key: string): string[] {
  const def = CONTROL_BY_KEY.get(key);
  if (!def) return [];
  const has = diagrams.filter((d) => d.hotspots.some((h) => def.hotspotIds.includes(h.id))).map((d) => d.imageId);
  return [...has.filter((id) => id === def.view), ...has.filter((id) => id !== def.view)];
}
