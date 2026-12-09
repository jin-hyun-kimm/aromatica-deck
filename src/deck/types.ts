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
  | 'Framework'
  // v4: 대본에 맞춰 새로 만든 화면
  | 'GroupBars'
  | 'Concern'
  | 'Duo'
  | 'Matrix'
  | 'Loop'
  | 'TwoCol'
  | 'PriceLadder'
  | 'O2O'
  | 'Roadmap'
  | 'Targets';

export type Slide = {
  id: string; // '3-2'
  chapter: ChapterId;
  title: string;
  template: TemplateName;
  scene: SceneKey;
  shot?: string; // 장면 안 카메라 키프레임 이름
  builds: number; // 슬라이드 안 클릭 단계 수
  /** 발표자 창에 뜨는 대본. 빈 줄로 나눈 문단 하나가 클릭 한 번에 대응한다 (첫 문단 = 화면에 들어왔을 때) */
  notes?: string;
  /** 3D 위에 깔리는 어둡게 하기(scrim) 정도 0..1 — 데이터 슬라이드 가독성용 */
  dim?: number;
  /** v2 🆕 재무·기업 분석 자리 (회의 후 결정) */
  later?: boolean;
  /** 화면 아래 출처 띠: 자료 이름 · 기간 · 한계 */
  source?: string;
  /** 아직 원자료로 확인하지 못한 점 — 출처 띠 앞에 "확인 필요" 표시와 함께 나온다 (P 키로 숨김) */
  check?: string;
  props?: Record<string, unknown>;
};

export type ChapterMeta = {
  id: ChapterId;
  no: string;
  title: string;
  en: string;
  question?: string;
  keywords: string[];
};
