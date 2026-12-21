// 分野 ID → 表示名。仕様 §4 の順。別名も吸収し、未知の ID はそのまま出す。

export interface CategoryDef {
  id: string;
  label: string;
  aliases: string[];
}

export const CATEGORIES: CategoryDef[] = [
  { id: 'exposure', label: '露出補正', aliases: ['exposure-comp', 'exposure-compensation', 'ev'] },
  { id: 'aperture', label: '絞り', aliases: ['f-number'] },
  { id: 'shutter', label: 'シャッター速度', aliases: ['shutter-speed'] },
  { id: 'iso', label: 'ISO感度', aliases: ['iso-sensitivity'] },
  { id: 'color', label: '色作り', aliases: ['white-balance', 'image-control', 'wb'] },
  { id: 'focus', label: 'フォーカス', aliases: ['af', 'mf'] },
  { id: 'mode', label: '撮影モード', aliases: ['modes', 'shooting-mode'] },
  { id: 'body', label: 'GR本体操作', aliases: ['controls', 'operation', 'body-controls'] },
  { id: 'menu', label: 'メニュー・設定', aliases: ['settings', 'menus', 'customize'] },
  { id: 'playback', label: '撮影後の操作', aliases: ['post', 'after-shooting', 'post-shooting'] },
];

const byKey = new Map<string, CategoryDef>();
for (const c of CATEGORIES) {
  byKey.set(c.id, c);
  for (const a of c.aliases) byKey.set(a, c);
}

export function categoryLabel(id: string): string {
  return byKey.get(id)?.label ?? id;
}

/** 表示順。既知の分野は §4 の順、未知のものは後ろに名前順 */
export function categoryOrder(id: string): number {
  const def = byKey.get(id);
  return def ? CATEGORIES.indexOf(def) : 100;
}

export const DIFFICULTY_LABEL: Record<string, string> = {
  beginner: '初級',
  intermediate: '中級',
  advanced: '応用',
};
