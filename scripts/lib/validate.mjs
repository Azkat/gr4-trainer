// データ検査（仕様 §7）。ブラウザ非依存の純粋関数。CLI は scripts/validate.mjs。

export const VERIFICATION_STATUSES = ['draft', 'needs-review', 'verified'];
export const DIFFICULTIES = ['beginner', 'intermediate', 'advanced'];
export const IMAGE_KINDS = ['scene', 'diagram', 'compare', 'layer'];
export const LAB_METRICS = ['bgBlurPx', 'motionBlurPx', 'exposureError', 'clipRatio', 'iso', 'aperture', 'shutter', 'comp', 'lookId', 'wbId', 'mode', 'isoAuto'];
export const LAB_OPS = ['<', '<=', '>', '>=', '==', '!=', 'in'];

const isStr = (v) => typeof v === 'string' && v.trim().length > 0;
const isNum01 = (v) => typeof v === 'number' && v >= 0 && v <= 1;

/**
 * @param {{questions?: any, images?: any, hotspots?: any, dictionary?: any, lab?: any}} files
 * @param {{fileExists?: (path: string) => boolean, expectedVerified?: number}} [opts]
 */
export function validateContent(files, opts = {}) {
  const errors = [];
  const warnings = [];
  const err = (m) => errors.push(m);
  const warn = (m) => warnings.push(m);
  const fileExists = opts.fileExists ?? (() => true);

  // ---- images ----
  const images = Array.isArray(files.images?.images) ? files.images.images : null;
  if (files.images !== undefined && !images) err('images.json: "images" 配列がありません');
  const imageIds = new Map();
  for (const [i, im] of (images ?? []).entries()) {
    const at = `images[${i}]${im?.id ? ` (${im.id})` : ''}`;
    if (!isStr(im?.id)) { err(`${at}: id がありません`); continue; }
    if (imageIds.has(im.id)) err(`images: id が重複しています: ${im.id}`);
    imageIds.set(im.id, im);
    if (!isStr(im.path)) err(`${at}: path がありません`);
    else if (/^(https?:)?\/\//.test(im.path)) err(`${at}: 外部 URL は使えません（${im.path}）`);
    else if (im.path.startsWith('/')) err(`${at}: path は public/ からの相対パスにしてください（${im.path}）`);
    else if (!fileExists(im.path)) err(`${at}: 画像ファイルがありません: ${im.path}`);
    if (!isStr(im.alt)) warn(`${at}: alt が空です`);
    if (!isStr(im.credit)) warn(`${at}: credit が空です`);
    if (!isStr(im.license)) warn(`${at}: license が空です`);
    if (!Array.isArray(im.models) || im.models.length === 0) warn(`${at}: models が空です`);
    if (!IMAGE_KINDS.includes(im.kind)) err(`${at}: kind が不正です: ${im.kind}`);
  }

  // ---- hotspots ----
  const diagrams = Array.isArray(files.hotspots?.diagrams) ? files.hotspots.diagrams : null;
  if (files.hotspots !== undefined && !diagrams) err('hotspots.json: "diagrams" 配列がありません');
  /** @type {Map<string, Set<string>>} */
  const hotspotsByImage = new Map();
  for (const [i, d] of (diagrams ?? []).entries()) {
    const at = `diagrams[${i}]${d?.imageId ? ` (${d.imageId})` : ''}`;
    if (!isStr(d?.imageId)) { err(`${at}: imageId がありません`); continue; }
    if (images && !imageIds.has(d.imageId)) err(`${at}: imageId が images.json にありません: ${d.imageId}`);
    if (hotspotsByImage.has(d.imageId)) err(`hotspots: imageId が重複しています: ${d.imageId}`);
    const set = new Set();
    hotspotsByImage.set(d.imageId, set);
    for (const [j, h] of (Array.isArray(d.hotspots) ? d.hotspots : []).entries()) {
      const hat = `${at}.hotspots[${j}]${h?.id ? ` (${h.id})` : ''}`;
      if (!isStr(h?.id)) { err(`${hat}: id がありません`); continue; }
      if (set.has(h.id)) err(`${at}: hotspot id が重複しています: ${h.id}`);
      set.add(h.id);
      if (!isStr(h.label)) warn(`${hat}: label が空です`);
      if (!isNum01(h.x) || !isNum01(h.y)) err(`${hat}: x, y は 0〜1 の数にしてください`);
      if (h.shape === 'circle') {
        if (!(typeof h.r === 'number' && h.r > 0 && h.r <= 1)) err(`${hat}: circle には 0〜1 の r が要ります`);
      } else if (h.shape === 'rect') {
        if (!isNum01(h.w) || !isNum01(h.h)) err(`${hat}: rect には 0〜1 の w, h が要ります`);
      } else err(`${hat}: shape は circle か rect です`);
    }
  }
  const hotspotExists = (imageId, hotspotId) => hotspotsByImage.get(imageId)?.has(hotspotId) ?? false;

  // ---- questions ----
  const qf = files.questions;
  const questions = Array.isArray(qf?.questions) ? qf.questions : null;
  if (!questions) err('questions.json: "questions" 配列がありません');
  if (qf && !isStr(qf.version)) err('questions.json: version（文字列）がありません');
  const qIds = new Set();
  const counts = { total: 0, verified: 0, draft: 0, 'needs-review': 0 };
  for (const [i, q] of (questions ?? []).entries()) {
    const at = `questions[${i}]${q?.id ? ` (${q.id})` : ''}`;
    if (!isStr(q?.id)) { err(`${at}: id がありません`); continue; }
    if (qIds.has(q.id)) err(`questions: id が重複しています: ${q.id}`);
    qIds.add(q.id);
    counts.total++;
    for (const k of ['category', 'type', 'cameraModel', 'shootingGoal', 'question', 'explanation']) {
      if (!isStr(q[k])) err(`${at}: ${k} がありません`);
    }
    if (!DIFFICULTIES.includes(q.difficulty)) err(`${at}: difficulty が不正です: ${q.difficulty}`);
    if (!VERIFICATION_STATUSES.includes(q.verificationStatus)) err(`${at}: verificationStatus が不正です: ${q.verificationStatus}（${VERIFICATION_STATUSES.join(' / ')}）`);
    else counts[q.verificationStatus]++;

    const options = Array.isArray(q.options) ? q.options : [];
    if (options.length < 2) err(`${at}: 選択肢が 2 つ未満です`);
    else if (options.length !== 4) warn(`${at}: 選択肢が ${options.length} 個です（原則 4 択）`);
    const optIds = new Set();
    for (const o of options) {
      if (!isStr(o?.id)) { err(`${at}: 選択肢に id がありません`); continue; }
      if (optIds.has(o.id)) err(`${at}: 選択肢 id が重複しています: ${o.id}`);
      optIds.add(o.id);
      if (!isStr(o.label)) err(`${at}: 選択肢 ${o.id} の label がありません`);
      if (!isStr(o.feedback)) err(`${at}: 選択肢 ${o.id} の feedback がありません`);
    }
    if (!Array.isArray(q.correctOptionIds) || q.correctOptionIds.length === 0) err(`${at}: correctOptionIds がありません`);
    else for (const c of q.correctOptionIds) if (!optIds.has(c)) err(`${at}: 正解 ID が選択肢にありません: ${c}`);
    if (Array.isArray(q.correctOptionIds) && q.correctOptionIds.length >= options.length && options.length > 0) err(`${at}: 全選択肢が正解になっています`);

    if (!isStr(q.sceneImageId)) err(`${at}: sceneImageId がありません`);
    else if (images && !imageIds.has(q.sceneImageId)) err(`${at}: sceneImageId が images.json にありません: ${q.sceneImageId}`);

    const pr = q.practice;
    if (!pr || typeof pr !== 'object') err(`${at}: practice がありません`);
    else {
      if (!isStr(pr.instruction)) warn(`${at}: practice.instruction が空です`);
      if (!Array.isArray(pr.steps) || pr.steps.length === 0) err(`${at}: practice.steps がありません`);
      const guides = Array.isArray(pr.guideImageIds) ? pr.guideImageIds : [];
      for (const g of guides) if (images && !imageIds.has(g)) err(`${at}: guideImageIds が images.json にありません: ${g}`);
      for (const c of Array.isArray(pr.compareImageIds) ? pr.compareImageIds : []) {
        if (images && !imageIds.has(c)) err(`${at}: compareImageIds が images.json にありません: ${c}`);
      }
      for (const k of ['restore', 'revert']) {
        const v = pr[k];
        if (v !== undefined && !isStr(v) && !(Array.isArray(v) && v.every(isStr))) err(`${at}: practice.${k} は文字列か文字列の配列にしてください`);
      }
      for (const h of Array.isArray(pr.hotspots) ? pr.hotspots : []) {
        const found = guides.some((g) => hotspotExists(g, h));
        if (diagrams && !found) err(`${at}: hotspot "${h}" が guideImageIds（${guides.join(', ') || 'なし'}）の操作図にありません`);
      }
    }
    if (!Array.isArray(q.sourceRefs) || q.sourceRefs.length === 0 || !q.sourceRefs.every(isStr)) err(`${at}: sourceRefs（出典）がありません`);
    if (!Array.isArray(q.conceptTags)) warn(`${at}: conceptTags がありません`);
  }
  const expected = opts.expectedVerified;
  if (typeof expected === 'number' && counts.verified < expected) warn(`検証済みの問題が ${counts.verified} 問です（目標 ${expected} 問）`);
  if (questions && counts.verified === 0) warn('検証済み（verified）の問題が 0 問です。通常モードでは何も出題されません');

  // ---- dictionary ----
  const entries = Array.isArray(files.dictionary?.entries) ? files.dictionary.entries : null;
  if (files.dictionary !== undefined && !entries) err('dictionary.json: "entries" 配列がありません');
  const dIds = new Set();
  for (const [i, e] of (entries ?? []).entries()) {
    const at = `dictionary[${i}]${e?.id ? ` (${e.id})` : ''}`;
    if (!isStr(e?.id)) { err(`${at}: id がありません`); continue; }
    if (dIds.has(e.id)) err(`dictionary: id が重複しています: ${e.id}`);
    dIds.add(e.id);
    if (!isStr(e.goal)) err(`${at}: goal がありません`);
    if (e.verificationStatus !== undefined && !VERIFICATION_STATUSES.includes(e.verificationStatus)) err(`${at}: verificationStatus が不正です: ${e.verificationStatus}`);
    if (!Array.isArray(e.steps) || e.steps.length === 0) warn(`${at}: steps が空です`);
    for (const h of Array.isArray(e.hotspots) ? e.hotspots : []) {
      if (diagrams && !hotspotExists(h?.imageId, h?.hotspotId)) err(`${at}: hotspot がありません: ${h?.imageId}/${h?.hotspotId}`);
    }
    for (const r of Array.isArray(e.relatedQuestionIds) ? e.relatedQuestionIds : []) {
      if (questions && !qIds.has(r)) err(`${at}: relatedQuestionIds の問題がありません: ${r}`);
    }
  }

  // ---- lab ----
  if (files.lab !== undefined) validateLab(files.lab, { err, warn, fileExists });

  return { errors, warnings, stats: { ...counts, images: imageIds.size, diagrams: hotspotsByImage.size, dictionary: dIds.size } };
}

function validateLab(lab, { err, warn, fileExists }) {
  const scenes = Array.isArray(lab?.scenes) ? lab.scenes : null;
  if (!scenes) { err('lab.json: "scenes" 配列がありません'); return; }
  const ids = new Set();
  for (const [i, s] of scenes.entries()) {
    const at = `lab.scenes[${i}]${s?.id ? ` (${s.id})` : ''}`;
    if (!isStr(s?.id)) { err(`${at}: id がありません`); continue; }
    if (ids.has(s.id)) err(`lab: id が重複しています: ${s.id}`);
    ids.add(s.id);
    for (const k of ['background', 'subject']) {
      const p = s.layers?.[k];
      if (!isStr(p)) err(`${at}: layers.${k} がありません`);
      else if (!fileExists(p)) err(`${at}: レイヤー画像がありません: ${p}`);
    }
    if (!(s.width > 0 && s.height > 0)) err(`${at}: width / height がありません`);
    if (typeof s.light?.meterEV !== 'number') err(`${at}: light.meterEV がありません`);
    const cids = new Set();
    for (const [j, c] of (Array.isArray(s.challenges) ? s.challenges : []).entries()) {
      const cat = `${at}.challenges[${j}]`;
      if (!isStr(c?.id)) { err(`${cat}: id がありません`); continue; }
      if (cids.has(c.id)) err(`${at}: お題 id が重複しています: ${c.id}`);
      cids.add(c.id);
      if (!isStr(c.title)) err(`${cat}: title がありません`);
      if (!isStr(c.hint)) warn(`${cat}: hint が空です`);
      const conds = Array.isArray(c.all) ? c.all : [];
      if (conds.length === 0) err(`${cat}: 条件（all）がありません`);
      for (const cond of conds) {
        if (!LAB_METRICS.includes(cond?.metric)) err(`${cat}: 未知の metric: ${cond?.metric}`);
        if (!LAB_OPS.includes(cond?.op)) err(`${cat}: 未知の op: ${cond?.op}`);
      }
    }
  }
}
