// 현재 view 슬라이드를 템플릿으로 렌더 (슬라이드가 바뀌면 key로 다시 마운트 → 등장 애니메이션)
import { useMemo, type ComponentType } from 'react';
import { slides } from '../deck/slides';
import type { Slide, TemplateName } from '../deck/types';
import { fx, useDeck } from '../engine/store';
import { BuildContext, SourceStrip } from './components/ui';
import { ChapterCover, KeyMessage, Sources, Title } from './templates/basic';
import { BarChartT, ComboChartT, KPIGrid, LineChartT, ReviewCards, StackedShareT } from './templates/data';
import { BrandCase, Bottleneck, Comparison, Flow, MapCallouts, Timeline } from './templates/story';
import { FinancialTable, Framework, RatioDashboard, WaterfallT } from './templates/finance';
import { Concern, Duo, GroupBars, Loop, Matrix, O2O, PriceLadder, Roadmap, Targets, TwoCol } from './templates/deck';
import { Bench2, Demo, Limits, Verdict, Verify } from './templates/v5';

export type TplProps = { slide: Slide; props: Record<string, unknown> };

const TEMPLATES: Record<TemplateName, ComponentType<TplProps>> = {
  Title,
  ChapterCover,
  KPIGrid,
  LineChart: LineChartT,
  BarChart: BarChartT,
  StackedShare: StackedShareT,
  ComboChart: ComboChartT,
  ReviewCards,
  Flow,
  MapCallouts,
  Timeline,
  Comparison,
  Bottleneck,
  KeyMessage,
  BrandCase,
  Sources,
  FinancialTable,
  RatioDashboard,
  Waterfall: WaterfallT,
  Framework,
  GroupBars,
  Concern,
  Duo,
  Matrix,
  Loop,
  TwoCol,
  PriceLadder,
  O2O,
  Roadmap,
  Targets,
  Verdict,
  Verify,
  Bench2,
  Limits,
  Demo,
};

export function SlideView() {
  const view = useDeck((s) => s.view);
  const started = useDeck((s) => s.started);
  const slide = slides[view.index];
  // 마운트되는 순간의 전환 종류에 맞춘 등장 지연 (§6: 와이프가 걷힌 뒤에 콘텐츠 빌드)
  const delay = useMemo(() => fx.enterDelay, [slide.id, started]);
  if (!started) return null;
  const Tpl = TEMPLATES[slide.template];
  return (
    <BuildContext.Provider value={{ build: view.build, delay, slide }}>
      <div key={slide.id} className={`tpl tpl-${slide.template}`} data-slide={slide.id} data-build={view.build}>
        <Tpl slide={slide} props={slide.props ?? {}} />
        <SourceStrip source={slide.source} check={slide.check} />
      </div>
    </BuildContext.Provider>
  );
}
