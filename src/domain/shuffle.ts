export type Rng = () => number;

/** 再現できる乱数（テスト用） */
export function mulberry32(seed: number): Rng {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Fisher–Yates。元の配列は変えない */
export function shuffle<T>(items: readonly T[], rng: Rng = Math.random): T[] {
  const a = items.slice();
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

/** 選択肢の並び（ID の配列）を作る。回答のたびに呼ぶ */
export function shuffledOptionOrder(optionIds: readonly string[], rng: Rng = Math.random): string[] {
  return shuffle(optionIds, rng);
}

/**
 * 選択肢のラベルを数値として読む。F値・シャッター速度・ISO・露出補正の値だけの選択肢が対象。
 * 種類（kind）がそろっていないものや、文章の選択肢は null。
 */
export function parseOptionValue(label: string): { kind: string; value: number } | null {
  const s = label.trim().replace(/\s+/g, '').replace(/[−–]/g, '-').replace(/＋/g, '+');
  let m: RegExpMatchArray | null;
  if ((m = s.match(/^F(\d+(?:\.\d+)?)$/i))) return { kind: 'f', value: Number(m[1]) };
  if ((m = s.match(/^ISO(\d+)$/i))) return { kind: 'iso', value: Number(m[1]) };
  if ((m = s.match(/^1\/(\d+)秒?$/))) return { kind: 'ss', value: 1 / Number(m[1]) };
  if ((m = s.match(/^(\d+(?:\.\d+)?)(?:秒|")$/))) return { kind: 'ss', value: Number(m[1]) };
  if ((m = s.match(/^([+-]?\d+(?:\.\d+)?)(?:EV|段)?$/i)) && /^[+-]|^0/.test(s)) return { kind: 'ev', value: Number(m[1]) };
  return null;
}

/**
 * 選択肢の並びを作る。全部が同じ種類の数値（F2.8 / F4 / F8 …など）なら、
 * 位置で答えが分からないので小さい順に並べる。それ以外はシャッフル。
 */
export function optionOrder(
  options: readonly { id: string; label: string }[],
  rng: Rng = Math.random,
): string[] {
  const parsed = options.map((o) => parseOptionValue(o.label));
  const kinds = new Set(parsed.map((p) => p?.kind));
  if (options.length > 1 && parsed.every((p) => p) && kinds.size === 1) {
    return options
      .map((o, i) => ({ id: o.id, v: parsed[i]!.value }))
      .sort((a, b) => a.v - b.v)
      .map((x) => x.id);
  }
  return shuffledOptionOrder(options.map((o) => o.id), rng);
}
