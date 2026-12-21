// データ契約（docs/SPEC.md §7 と、コンテンツ担当との取り決め）

export type Difficulty = 'beginner' | 'intermediate' | 'advanced';
export type VerificationStatus = 'draft' | 'needs-review' | 'verified';

export interface QuestionOption {
  id: string;
  label: string;
  feedback: string;
}

export interface Practice {
  instruction: string;
  steps: string[];
  hotspots: string[];
  guideImageIds: string[];
  /** 任意: 永続的な設定変更を元に戻す方法（コンテンツ担当は restore を使う。revert は旧名） */
  restore?: string | string[];
  revert?: string | string[];
  /** 任意: 解説で並べて見せる比較画像 */
  compareImageIds?: string[];
}

export interface Question {
  id: string;
  category: string;
  difficulty: Difficulty;
  type: string;
  cameraModel: string;
  sceneImageId: string;
  shootingGoal: string;
  question: string;
  options: QuestionOption[];
  correctOptionIds: string[];
  explanation: string;
  practice: Practice;
  conceptTags: string[];
  sourceRefs: string[];
  verificationStatus: VerificationStatus;
}

export interface QuestionsFile {
  version: string;
  questions: Question[];
}

export interface ImageEntry {
  id: string;
  path: string;
  alt: string;
  credit: string;
  license: string;
  models: string[];
  kind: 'scene' | 'diagram' | 'compare' | 'layer';
}

export interface Hotspot {
  id: string;
  label: string;
  shape: 'circle' | 'rect';
  x: number;
  y: number;
  r?: number;
  w?: number;
  h?: number;
}

export interface Diagram {
  imageId: string;
  hotspots: Hotspot[];
}

export interface DictionaryEntry {
  id: string;
  goal: string;
  keywords: string[];
  recommended: string;
  steps: string[];
  hotspots: { imageId: string; hotspotId: string }[];
  relatedQuestionIds: string[];
  /** 任意。draft は通常は出さない */
  verificationStatus?: VerificationStatus;
}

export interface ContentData {
  version: string;
  questions: Question[];
  images: ImageEntry[];
  diagrams: Diagram[];
  dictionary: DictionaryEntry[];
  /** フィクスチャで動いているとき true */
  isFixture: boolean;
}

// 学習履歴

export type Knowledge = 'unanswered' | 'wrong' | 'correct';
export type HandsOn = 'unchecked' | 'done' | 'later';

export interface QuestionProgress {
  questionId: string;
  knowledge: Knowledge;
  /** 間隔の段階。-1 = まだ正解していない */
  level: number;
  dueAt: number | null;
  lastAnsweredAt: number | null;
  lastOptionId: string | null;
  correctCount: number;
  wrongCount: number;
  handsOn: HandsOn;
  handsOnAt: number | null;
  updatedAt: number;
}

export interface AnswerRecord {
  id: string;
  questionId: string;
  optionId: string;
  correct: boolean;
  answeredAt: number;
  retry: boolean;
  nextDueAt: number | null;
}

export interface HistoryExport {
  app: 'gr4-trainer';
  schemaVersion: 1;
  exportedAt: string;
  progress: QuestionProgress[];
  answers: AnswerRecord[];
}
