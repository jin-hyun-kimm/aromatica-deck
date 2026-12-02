// KPIGrid(벤토) · LineChart · BarChart · StackedShare · ComboChart · ReviewCards
import { B, CountUp, ExBadge, Header, Marquee, PH, ProductLineup, Stars, Txt, useBuild, useShown } from '../components/ui';
import { BottleGauge, ComboChart, HBarChart, LineChart, Sparkline, StackedBars, type Series } from '../components/charts';
import { IMG } from '../../assets/manifest';
import type { TplProps } from '../SlideView';
import { useEffect, useRef } from 'react';
import gsap from 'gsap';

// 벤토 그리드 치수 (1920×1080 기준)
const GRID = { x: 120, y: 262, w: 1680, h: 720, cols: 12, rows: 8, gap: 24 };
const colW = (GRID.w - GRID.gap * (GRID.cols - 1)) / GRID.cols;
const rowH = (GRID.h - GRID.gap * (GRID.rows - 1)) / GRID.rows;
function spanSize(col: string, row: string) {
  const [c0, c1] = col.split('/').map((v) => Number(v.trim()));
  const [r0, r1] = row.split('/').map((v) => Number(v.trim()));
  const cs = c1 - c0;
  const rs = r1 - r0;
  return { w: cs * colW + (cs - 1) * GRID.gap, h: rs * rowH + (rs - 1) * GRID.gap };
}

type Cell = {
  kind: 'kpi' | 'chart' | 'image' | 'photo' | 'gauge' | 'ph' | 'strategy';
  n: number;
  col: string;
  row: string;
  label?: string;
  hint?: string;
  value?: number;
  decimals?: number;
  prefix?: string;
  unit?: string;
  delta?: string;
  spark?: number[];
  chart?: 'line' | 'stacked';
  title?: string;
  labels?: string[];
  series?: Series[];
  stacks?: Series[];
  img?: keyof typeof IMG;
  caption?: string;
  /** image 칸: 주인공 제품 뒤로 로즈마리 라인업을 함께 세운다 */
  lineup?: boolean;
  /** kpi 칸: 등장할 때 숫자가 화면 가운데에서 크게 세어진 뒤 카드 자리로 줄어든다 (슬라이드당 1개만) */
  hero?: boolean;
  no?: string;
};

// ═════════════════ KPIGrid ═════════════════
export function KPIGrid({ props }: TplProps) {
  const cells = (props.cells ?? []) as Cell[];
  return (
    <>
      <Header />
      <div
        className="bento"
        style={{
          left: GRID.x,
          top: GRID.y,
          width: GRID.w,
          height: GRID.h,
          gridTemplateColumns: `repeat(${GRID.cols}, 1fr)`,
          gridTemplateRows: `repeat(${GRID.rows}, 1fr)`,
          gap: GRID.gap,
        }}
      >
        {cells.some((c) => c.hero) && <div className="kpi-veil" />}
        {cells.map((c, k) => (
          <B key={k} n={c.n} i={k} className="bento-cell" style={{ gridColumn: c.col, gridRow: c.row }}>
            <CellView c={c} />
          </B>
        ))}
      </div>
    </>
  );
}

function CellView({ c }: { c: Cell }) {
  const shown = useShown(c.n);
  const { w, h } = spanSize(c.col, c.row);
  switch (c.kind) {
    case 'kpi':
      return (
        <div className="glass kpi">
          <ExBadge />
          <div className="kpi-label">{c.label}</div>
          <KpiValue c={c} shown={shown} />
          <div className="kpi-foot">
            {c.delta && <span className="delta">{c.delta.startsWith('+') ? '▲ ' : ''}<Txt>{c.delta}</Txt></span>}
            {c.hint && <span className="kpi-hint"><Txt>{c.hint}</Txt></span>}
          </div>
          {c.spark && h >= 320 && (
            <div className="kpi-spark">
              <Sparkline values={c.spark} on={shown} width={Math.min(w - 64, 360)} height={64} />
            </div>
          )}
        </div>
      );
    case 'chart': {
      const cw = w - 56;
      const chh = h - 130;
      return (
        <div className="glass chart-card">
          <ExBadge />
          <div className="card-title">{c.title}</div>
          {c.chart === 'line' && c.series && <LineChart width={cw} height={chh} labels={c.labels!} series={c.series} drawn={shown} />}
          {c.chart === 'stacked' && c.stacks && <StackedBars width={cw} height={chh} labels={c.labels!} stacks={c.stacks} drawn={shown} />}
          <Legend series={(c.series ?? c.stacks)!} />
        </div>
      );
    }
    case 'image':
      return (
        <div className="glass img-card">
          <div className="img-halo" />
          {c.lineup ? (
            <ProductLineup heroH={Math.min(470, h * 0.62)} className="img-lineup" />
          ) : (
            <img className="product pop" src={IMG[c.img!]} alt="" style={{ height: Math.min(h * 0.74, 560) }} />
          )}
          <div className="img-caption">
            <b>{c.caption}</b>
            {c.lineup && <span>로즈마리 스칼프 라인 5종 중 주력</span>}
          </div>
        </div>
      );
    case 'photo':
      return (
        <div className="glass photo-card">
          <img src={IMG[c.img!]} alt="" />
          <div className="photo-caption">{c.caption}</div>
        </div>
      );
    case 'gauge':
      return (
        <div className="glass gauge-card">
          <ExBadge />
          <div className="kpi-label">{c.label}</div>
          <BottleGauge value={c.value ?? 0} on={shown} height={Math.min(h - 170, 470)} />
          <div className="kpi-value gauge-val">
            <CountUp value={c.value ?? 0} active={shown} />
            <span className="kpi-unit">{c.unit}</span>
          </div>
          <div className="caption">병의 원액 수위 = 가동률</div>
        </div>
      );
    case 'strategy':
      return (
        <div className="glass strategy">
          <div className="strategy-no en-serif">{c.no}</div>
          <div className="strategy-label">
            <Txt>{c.label ?? ''}</Txt>
          </div>
          <PH label="제언 내용" hint={c.hint} className="strategy-ph" />
        </div>
      );
    default:
      return <PH label={c.label} hint={c.hint} className="fill" />;
  }
}

/** KPI 숫자. hero면 "큰 숫자의 순간": 가운데에서 크게 세고 → 카드 안 제자리로 줄어든다 (FLIP) */
function KpiValue({ c, shown }: { c: Cell; shown: boolean }) {
  const ref = useRef<HTMLDivElement>(null);
  const { delay } = useBuild();
  useEffect(() => {
    const el = ref.current;
    if (!el || !c.hero || !shown) return;
    const cell = el.closest('.bento-cell') as HTMLElement | null;
    const stage = el.closest('.overlay-root') as HTMLElement | null;
    if (!cell || !stage) return;
    const sr = stage.getBoundingClientRect();
    const k = sr.width / 1920 || 1; // 화면 px → 스테이지 px
    const r = el.getBoundingClientRect();
    const S = 2.5;
    const dx = (sr.left + sr.width / 2 - (r.left + r.width / 2)) / k;
    const dy = (sr.top + sr.height * 0.5 - (r.top + r.height / 2)) / k;
    const d0 = delay * 0.6 + 0.1;
    cell.style.zIndex = '5';
    const tl = gsap.timeline({ onComplete: () => void (cell.style.zIndex = '') });
    tl.fromTo(el, { x: dx, y: dy, scale: S * 0.9, autoAlpha: 0 }, { scale: S, autoAlpha: 1, duration: 0.5, ease: 'power2.out' }, d0);
    tl.to(el, { x: 0, y: 0, scale: 1, duration: 0.95, ease: 'expo.inOut' }, d0 + 1.45);
    const veil = cell.parentElement?.querySelector('.kpi-veil') as HTMLElement | null;
    if (veil) {
      tl.fromTo(veil, { autoAlpha: 0 }, { autoAlpha: 1, duration: 0.4 }, d0);
      tl.to(veil, { autoAlpha: 0, duration: 0.7 }, d0 + 1.5);
    }
    return () => {
      tl.kill();
      gsap.set(el, { clearProps: 'transform,opacity,visibility' });
      cell.style.zIndex = '';
      if (veil) gsap.set(veil, { autoAlpha: 0 });
    };
  }, [shown, c.hero]);
  return (
    <div ref={ref} className={`kpi-value ${c.hero ? 'kpi-hero' : ''}`}>
      <CountUp value={c.value ?? 0} decimals={c.decimals ?? 0} prefix={c.prefix} active={shown} duration={c.hero ? 1.5 : 1.2} />
      {c.unit && <span className="kpi-unit">{c.unit}</span>}
    </div>
  );
}

function Legend({ series }: { series: Series[] }) {
  return (
    <div className="legend">
      {series.map((s, i) => (
        <span key={s.name} className="legend-item">
          <i style={{ background: s.accent ? 'var(--accent)' : i === 0 ? 'var(--sage-dim)' : 'var(--sage)' }} />
          {s.name}
        </span>
      ))}
    </div>
  );
}

type Insight = { label: string; hint: string };

// ═════════════════ LineChart ═════════════════
export function LineChartT({ props }: TplProps) {
  const p = props as { chartTitle: string; labels: string[]; series: Series[]; annotations: { i: number; n: number; text: string }[]; insight: Insight };
  const { slide } = useBuild();
  return (
    <>
      <Header />
      <B n={0} i={1} className="glass chart-main" style={{ left: 120, top: 262, width: 1120, height: 720 }}>
        <ExBadge />
        <div className="card-title">{p.chartTitle}</div>
        <LineChart width={1064} height={560} labels={p.labels} series={p.series} annotations={p.annotations} />
        <Legend series={p.series} />
      </B>
      <B n={slide.builds} i={0} from="right" className="side-col" style={{ left: 1276, top: 262, width: 524, height: 720 }}>
        <PH label={p.insight.label} hint={p.insight.hint} className="fill" />
      </B>
    </>
  );
}

// ═════════════════ BarChart ═════════════════
export function BarChartT({ props }: TplProps) {
  const p = props as { chartTitle: string; items: { label: string; value: number; highlight?: boolean }[]; insight: Insight };
  const hl = useShown(1);
  return (
    <>
      <Header />
      <B n={0} i={1} className="glass chart-main" style={{ left: 120, top: 262, width: 1120, height: 720 }}>
        <ExBadge />
        <div className="card-title">{p.chartTitle}</div>
        <div className={`hbar-wrap ${hl ? 'hl-on' : ''}`}>
          <HBarChart width={1064} items={p.items} rowH={86} suffix="%" />
        </div>
      </B>
      <B n={2} i={0} from="right" className="side-col" style={{ left: 1276, top: 262, width: 524, height: 720 }}>
        <PH label={p.insight.label} hint={p.insight.hint} className="fill" />
      </B>
    </>
  );
}

// ═════════════════ StackedShare ═════════════════
export function StackedShareT({ props }: TplProps) {
  const p = props as { chartTitle: string; labels: string[]; domestic: number[]; overseas: number[]; insight: Insight };
  const share = p.labels.map((_, i) => Math.round((p.overseas[i] / (p.overseas[i] + p.domestic[i])) * 100));
  const lineOn = useShown(1);
  return (
    <>
      <Header />
      <B n={0} i={1} className="glass chart-main" style={{ left: 120, top: 262, width: 1180, height: 720 }}>
        <ExBadge />
        <div className="card-title">{p.chartTitle}</div>
        <StackedBars
          width={1124}
          height={560}
          labels={p.labels}
          stacks={[
            { name: '국내', values: p.domestic },
            { name: '해외', values: p.overseas, accent: true },
          ]}
          share={share}
          shareOn={lineOn}
        />
        <div className="legend">
          <span className="legend-item"><i style={{ background: 'var(--sage-dim)' }} />국내 매출</span>
          <span className="legend-item"><i style={{ background: 'var(--accent)' }} />해외 매출</span>
          <span className="legend-item"><i className="legend-line" />해외 비중 (%)</span>
        </div>
      </B>
      <B n={2} i={0} from="right" className="side-col" style={{ left: 1336, top: 262, width: 464, height: 720 }}>
        <PH label={p.insight.label} hint={p.insight.hint} className="fill" />
      </B>
    </>
  );
}

// ═════════════════ ComboChart ═════════════════
export function ComboChartT({ props }: TplProps) {
  const p = props as { labels: string[]; bars: Series; line1: Series; line2: Series; insight: Insight };
  const { build } = useBuild();
  return (
    <>
      <Header />
      <B n={0} i={1} className="glass chart-main" style={{ left: 120, top: 262, width: 1180, height: 720 }}>
        <ExBadge />
        <div className="card-title">매출액 · 영업이익률 · 판관비율</div>
        <ComboChart width={1124} height={560} labels={p.labels} bars={p.bars} line1={p.line1} line2={p.line2} step={build} />
        <div className="legend">
          <span className={`legend-item ${build >= 1 ? '' : 'off'}`}><i style={{ background: 'rgba(168,184,160,.42)' }} />{p.bars.name}</span>
          <span className={`legend-item ${build >= 2 ? '' : 'off'}`}><i className="legend-line" style={{ background: 'var(--accent)' }} />{p.line1.name}</span>
          <span className={`legend-item ${build >= 3 ? '' : 'off'}`}><i className="legend-line" style={{ background: 'var(--alert)' }} />{p.line2.name}</span>
        </div>
      </B>
      <B n={3} i={0} from="right" className="side-col" style={{ left: 1336, top: 262, width: 464, height: 720 }}>
        <PH label={p.insight.label} hint={p.insight.hint} className="fill" />
      </B>
    </>
  );
}

// ═════════════════ ReviewCards ═════════════════
export function ReviewCards({ props }: TplProps) {
  const p = props as {
    reviews: { stars: number; quote: string; src: string }[];
    keywords: { label: string; value: number; highlight?: boolean }[];
    marquee: string[];
  };
  const rot = [-3.2, 2.4, -1.6, 3];
  const pos = [
    { left: 0, top: 0 },
    { left: 470, top: 26 },
    { left: 30, top: 300 },
    { left: 500, top: 320 },
  ];
  const kwOn = useShown(3);
  return (
    <>
      <Header />
      <div className="reviews" style={{ left: 120, top: 270, width: 960, height: 600 }}>
        {p.reviews.map((r, k) => (
          <B key={k} n={k < 2 ? 1 : 2} i={k % 2} from="scale" className="review-wrap" style={{ ...pos[k], transform: `rotate(${rot[k]}deg)` }}>
            <div className="glass review">
              <Stars n={r.stars} />
              <p className="review-quote">
                <Txt>{r.quote}</Txt>
              </p>
              <div className="caption">
                <Txt>{r.src}</Txt>
              </div>
            </div>
          </B>
        ))}
      </div>
      <B n={3} i={0} from="right" className="glass kw-card" style={{ left: 1160, top: 262, width: 640, height: 640 }}>
        <ExBadge />
        <div className="card-title">리뷰 키워드 빈도</div>
        <HBarChart width={580} items={p.keywords} rowH={80} drawn={kwOn} />
        <div className="caption kw-src">[리뷰 수집 범위 · n = ___ · 기간]</div>
      </B>
      <Marquee items={p.marquee} className="review-marquee en-serif" duration={38} />
    </>
  );
}
