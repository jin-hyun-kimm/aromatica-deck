// SPEC §7.1
export type ChapterId = 0 | 1 | 2 | 3 | 4 | 5; // 0 인트로, 5 아웃트로
export type SceneKey = 'intro' | 'market' | 'capability' | 'bottleneck' | 'benchmark' | 'outro';
export type TemplateName =
  | 'Title'
  | 'ChapterCover'
  | 'KPIGrid'
  | 'LineChart'
  | 'BarChart'
  | 'StackedShare'
  | 'ComboChart'
  | 'ReviewCards'
  | 'Flow'
  | 'MapCallouts'
  | 'Timeline'
  | 'Comparison'
  | 'Bottleneck'
  | 'KeyMessage'
  | 'BrandCase'
  | 'Sources'
  // v2: 재무·기업 분석
  | 'FinancialTable'
  | 'RatioDashboard'
  | 'Waterfall'
  | 'Framework';

export type Slide = {
  id: string; // '3-2'
  chapter: ChapterId;
  title: string;
  template: TemplateName;
  scene: SceneKey;
  shot?: string; // 장면 안 카메라 키프레임 이름
  builds: number; // 슬라이드 안 클릭 단계 수
  presenter?: string;
  notes?: string;
  /** 3D 위에 깔리는 어둡게 하기(scrim) 정도 0..1 — 데이터 슬라이드 가독성용 */
  dim?: number;
  /** v2 🆕 재무·기업 분석 자리 (회의 후 결정) */
  later?: boolean;
  props?: Record<string, unknown>;
};

export type ChapterMeta = {
  id: ChapterId;
  no: string;
  title: string;
  en: string;
  presenter: string;
  question?: string;
  keywords: string[];
};
