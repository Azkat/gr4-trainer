import { describe, expect, it } from 'vitest';
// @ts-expect-error 素の ESM
import { validateContent } from '../scripts/lib/validate.mjs';
import dictionary from '../src/fixtures/dictionary.json';
import hotspots from '../src/fixtures/hotspots.json';
import images from '../src/fixtures/images.json';
import questions from '../src/fixtures/questions.json';
import lab from '../public/lab/lab.json';

const clone = <T,>(x: T): T => JSON.parse(JSON.stringify(x));
const files = () => ({ questions: clone(questions), images: clone(images), hotspots: clone(hotspots), dictionary: clone(dictionary) });

describe('データ検査', () => {
  it('フィクスチャはエラーなし', () => {
    const r = validateContent(files());
    expect(r.errors).toEqual([]);
    expect(r.stats.total).toBe(6);
    expect(r.stats.verified).toBe(5);
  });

  it('ラボの定義はエラーなし', () => {
    const r = validateContent({ questions: { version: 'x', questions: [] }, lab });
    expect(r.errors).toEqual([]);
  });

  it('問題数が目標に届かなければ注意', () => {
    const r = validateContent(files(), { expectedVerified: 30 });
    expect(r.warnings.some((w: string) => w.includes('目標 30'))).toBe(true);
  });

  it('ID 重複・存在しない正解 ID・出典なし・不正な検証状況を検出', () => {
    const f = files();
    f.questions.questions[1].id = f.questions.questions[0].id;
    f.questions.questions[2].correctOptionIds = ['z'];
    f.questions.questions[3].sourceRefs = [];
    (f.questions.questions[4] as { verificationStatus: string }).verificationStatus = 'ok';
    f.questions.questions[0].options[1].id = 'a';
    const e = validateContent(f).errors.join('\n');
    expect(e).toContain('id が重複しています: fx-aperture-001');
    expect(e).toContain('正解 ID が選択肢にありません: z');
    expect(e).toContain('sourceRefs');
    expect(e).toContain('verificationStatus が不正です: ok');
    expect(e).toContain('選択肢 id が重複しています: a');
  });

  it('画像・ホットスポット・辞典の参照切れを検出', () => {
    const f = files();
    f.questions.questions[0].sceneImageId = 'nope';
    f.questions.questions[1].practice.hotspots = ['ghost'];
    f.dictionary.entries[0].relatedQuestionIds = ['missing-q'];
    f.dictionary.entries[1].hotspots = [{ imageId: 'fx-top', hotspotId: 'ghost2' }];
    f.hotspots.diagrams[0].hotspots[0].x = 1.5;
    const e = validateContent(f).errors.join('\n');
    expect(e).toContain('sceneImageId が images.json にありません: nope');
    expect(e).toContain('hotspot "ghost"');
    expect(e).toContain('relatedQuestionIds の問題がありません: missing-q');
    expect(e).toContain('fx-top/ghost2');
    expect(e).toContain('0〜1');
  });

  it('画像ファイルの有無と外部 URL', () => {
    const f = files();
    f.images.images[0].path = 'https://example.com/a.jpg';
    const e = validateContent(f, { fileExists: (p: string) => p !== 'fixtures/img/snow.svg' }).errors.join('\n');
    expect(e).toContain('外部 URL');
    expect(e).toContain('画像ファイルがありません: fixtures/img/snow.svg');
  });
});
