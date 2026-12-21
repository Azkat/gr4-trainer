// コンテンツの整合チェック: node content/validate.cjs
const fs = require("fs");
const path = require("path");
const root = path.join(__dirname, "..");
const r = (p) => JSON.parse(fs.readFileSync(path.join(root, "public/data", p), "utf8"));
const Q = r("questions.json"), I = r("images.json"), H = r("hotspots.json"), D = r("dictionary.json");
const err = [];
const img = new Set(I.images.map((i) => i.id));
const hs = {};
H.diagrams.forEach((d) => {
  if (!img.has(d.imageId)) err.push("hotspots: unknown image " + d.imageId);
  hs[d.imageId] = new Set(d.hotspots.map((h) => h.id));
});
const qs = Q.questions;
if (qs.length !== 30) err.push("question count " + qs.length);
const ids = new Set();
const src = fs.readFileSync(path.join(root, "content/sources.md"), "utf8");
qs.forEach((q) => {
  if (ids.has(q.id)) err.push("duplicate id " + q.id);
  ids.add(q.id);
  const oids = q.options.map((o) => o.id);
  if (new Set(oids).size !== oids.length) err.push(q.id + " duplicate option id");
  q.correctOptionIds.forEach((c) => { if (!oids.includes(c)) err.push(q.id + " correctOptionId not in options: " + c); });
  if (!img.has(q.sceneImageId)) err.push(q.id + " unknown scene " + q.sceneImageId);
  const p = q.practice;
  (p.guideImageIds || []).forEach((g) => { if (!img.has(g)) err.push(q.id + " unknown guide image " + g); });
  (p.compareImageIds || []).forEach((g) => { if (!img.has(g)) err.push(q.id + " unknown compare image " + g); });
  (p.hotspots || []).forEach((h) => {
    if (!(p.guideImageIds || []).some((g) => hs[g] && hs[g].has(h))) err.push(q.id + " hotspot not on guide images: " + h);
  });
  (q.sourceRefs || []).forEach((s) => {
    // "gr4-manual#p52" のような頁つきの参照は、id 本体と頁メモ（`#p52`）の両方が sources.md にあること
    const [base, page] = s.split("#");
    if (!src.includes("`" + base + "`")) err.push(q.id + " unknown sourceRef " + s);
    if (page !== undefined && (!/^p\d+$/.test(page) || !src.includes("`#" + page + "`"))) err.push(q.id + " sourceRef page not noted in sources.md: " + s);
  });
  if (!["verified", "draft"].includes(q.verificationStatus)) err.push(q.id + " bad verificationStatus");
});
D.entries.forEach((e) => {
  e.hotspots.forEach((h) => { if (!(hs[h.imageId] && hs[h.imageId].has(h.hotspotId))) err.push(e.id + " unknown hotspot " + h.imageId + "/" + h.hotspotId); });
  e.relatedQuestionIds.forEach((x) => { if (!ids.has(x)) err.push(e.id + " unknown question " + x); });
});
I.images.forEach((i) => { if (i.kind === "diagram" && !fs.existsSync(path.join(root, "public", i.path))) err.push("missing file " + i.path); });
const v = qs.filter((q) => q.verificationStatus === "verified").length;
console.log(err.length ? err.join("\n") : "OK", `\nquestions ${qs.length} (verified ${v} / draft ${qs.length - v}), images ${I.images.length}, dictionary ${D.entries.length}`);
process.exit(err.length ? 1 : 0);
