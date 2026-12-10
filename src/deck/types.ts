// SPEC §7.1
// v5: 장 = 교수님이 정한 순서. 0 도입 · 1 문제 · 2 근거 · 3 해결전략 · 4 결과물 시연 · 5 한계와 개선 · 6 부록(질의응답용)
export type ChapterId = 0 | 1 | 2 | 3 | 4 | 5 | 6;
/** 본문 마지막 장. 진행바·장 표시는 여기까지만 센다 (6 = 부록) */
export const LAST_MAIN_CHAPTER = 5;
export type SceneKey = 'intro' | 'market' | 'capability' | 'bottleneck' | 'benchmark' | 'outro' | 'demo';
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
  | 'Targets'
  // v5: 발표 순서 재구성으로 새로 만든 화면
  | 'Verdict'
  | 'Verify'
  | 'Bench2'
  | 'Limits'
  | 'Demo';

export type Slide = {
  id: string; // 본문 'S04' · 부록 'A-3'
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
  /** 클릭 단계별 어둡게 하기 (dim 대신 쓴다). 단계가 배열보다 많으면 마지막 값 */
  dimAt?: number[];
  /** v2 🆕 재무·기업 분석 자리 (회의 후 결정) */
  later?: boolean;
  /** 화면 아래 출처 띠: 자료 이름 · 기간 · 한계 */
  source?: string;
  /** 아직 원자료로 확인하지 못한 점 — 출처 띠 앞에 "확인 필요" 표시와 함께 나온다 (Shift+H 로 숨김) */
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
