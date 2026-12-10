// KPIGrid(벤토) · LineChart · BarChart · StackedShare · ComboChart · ReviewCards
import { B, CountUp, ExBadge, Header, Insight, Marquee, PH, ProductLineup, RefChip, Rich, Ring, Stars, Stepper, Txt, useBuild, useLate, useShown } from '../components/ui';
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

type Pair = { label: string; a: { value: number; note?: string }; b: { value: number; note?: string } };
type Cell = {
  kind: 'kpi' | 'chart' | 'image' | 'photo' | 'gauge' | 'ph' | 'strategy' | 'note' | 'shift' | 'bars' | 'segments' | 'pairs' | 'ring' | 'fromto' | 'stats' | 'table';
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
  /** kpi: 숫자 바로 아래 작은 보조 줄 (예: 원 단위 환산 전 달러 금액) */
  sub?: string;
  spark?: number[];
  chart?: 'line' | 'stacked';
  title?: string;
  labels?: string[];
  series?: Series[];
  stacks?: Series[];
  /** chart(stacked): 막대 위에 합계 표시 */
  total?: boolean;
  img?: keyof typeof IMG;
  caption?: string;
  /** image 칸: 주인공 제품 뒤로 로즈마리 라인업을 함께 세운다 */
  lineup?: boolean;
  /** kpi 칸: 등장할 때 숫자가 화면 가운데에서 크게 세어진 뒤 카드 자리로 줄어든다 (슬라이드당 1개만) */
  hero?: boolean;
  /** 숫자를 세지 않고 막대·고리도 채워지는 움직임 없이 바로 보여 준다 */
  still?: boolean;
  no?: string;
  /** 근거 화면으로 가는 칩 */
  ref?: string;
  tone?: 'alert' | 'accent' | 'plain';
  // note · table
  lines?: string[];
  rows?: [string, string][];
  // shift · fromto
  from?: { title?: string; hint?: string; value?: number; label?: string };
  to?: { title?: string; hint?: string; value?: number; label?: string };
  // bars
  items?: { label: string; value: number; highlight?: boolean }[];
  suffix?: string;
  // segments
  big?: string;
  segments?: { label: string; value: number; text?: string; accent?: boolean; alert?: boolean }[];
  // pairs
  names?: [string, string];
  pairs?: Pair[];
  // stats
  stats?: { label: string; value: number; decimals?: number; prefix?: string; unit: string; hint?: string }[];
};

// ═════════════════ KPIGrid ═════════════════
export function KPIGrid({ props }: TplProps) {
  // still: 화면 전체에서 숫자 카운트업·채움·등장 움직임을 뺀다
  const still = props.still === true;
  const cells = ((props.cells ?? []) as Cell[]).map((c) => (still ? { ...c, still: true } : c));
  const stepper = props.stepper as { steps: string[]; on: number[] } | undefined;
  return (
    <>
      <Header right={stepper && <Stepper steps={stepper.steps} on={stepper.on} />} />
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
          <B key={k} n={c.n} i={k} plain={still} className="bento-cell" style={{ gridColumn: c.col, gridRow: c.row }}>
            <CellView c={c} />
          </B>
        ))}
      </div>
    </>
  );
}

const signed = (v: number, d = 1) => `${v > 0 ? '+' : v < 0 ? '−' : ''}${Math.abs(v).toFixed(d)}%`;

/** 두 값을 나란히 비교하는 막대 (음수는 0 기준선 왼쪽으로) */
function Pairs({ c, w, on }: { c: Cell; w: number; on: boolean }) {
  const rows = c.pairs ?? [];
  const vals = rows.flatMap((r) => [r.a.value, r.b.value]);
  const min = Math.min(0, ...vals);
  const max = Math.max(0, ...vals);
  const labelW = rows.some((r) => r.label) ? 170 : 0;
  const hasNote = rows.some((r) => r.a.note || r.b.note);
  const textW = hasNote ? 330 : 130;
  const negPad = min < 0 ? 120 : 0;
  const BW = Math.max(120, w - 64 - labelW - textW - negPad);
  const k = BW / (max - min || 1);
  const x0 = negPad + (0 - min) * k;
  const area = negPad + BW + textW;
  const bar = (v: { value: number; note?: string }, cls: string, delay: number) => {
    const width = Math.abs(v.value) * k;
    const left = v.value >= 0 ? x0 : x0 - width;
    return (
      <div className={`pr-bar ${cls} ${v.value < 0 ? 'neg' : ''}`}>
        <i style={{ left, width: on ? width : 0, transitionDelay: `${delay}s`, ...(v.value < 0 ? { left: 'auto', right: area - x0 } : {}) }} />
        <span className="pr-val" style={v.value >= 0 ? { left: x0 + width + 14 } : { right: area - left + 14 }}>
          <b className="num">{signed(v.value)}</b>
          {v.note && <em>{v.note}</em>}
        </span>
      </div>
    );
  };
  return (
    <div className="glass pr-card">
      <div className="card-title">{c.title}</div>
      {c.names && (
        <div className="legend pr-legend">
          <span className="legend-item">
            <i style={{ background: 'var(--sage-dim)' }} />
            {c.names[0]}
          </span>
          <span className="legend-item">
            <i style={{ background: c.tone === 'alert' ? 'var(--alert)' : 'var(--accent)' }} />
            {c.names[1]}
          </span>
        </div>
      )}
      <div className="pr-rows">
        {rows.map((r, ri) => (
          <div className="pr-row" key={ri}>
            {labelW > 0 && (
              <div className="pr-label" style={{ width: labelW }}>
                {r.label}
              </div>
            )}
            <div className={`pr-bars ${c.tone === 'alert' ? 'alert' : ''}`} style={{ width: area }}>
              {min < 0 && <span className="pr-zero" style={{ left: x0 }} />}
              {bar(r.a, 'a', ri * 0.2)}
              {bar(r.b, 'b', ri * 0.2 + 0.15)}
            </div>
          </div>
        ))}
      </div>
      {c.hint && <div className="caption pr-hint">{c.hint}</div>}
    </div>
  );
}

function CellView({ c }: { c: Cell }) {
  const shown = useShown(c.n);
  const late = useLate(c.n);
  const { w, h } = spanSize(c.col, c.row);
  switch (c.kind) {
    case 'kpi':
      return (
        <div className={`glass kpi ${c.tone ?? ''}`}>
          <div className="kpi-label">{c.label}</div>
          <KpiValue c={c} shown={shown} />
          {c.sub && <div className="kpi-sub">{c.sub}</div>}
          <div className="kpi-foot">
            {c.delta && <span className="delta">{c.delta.startsWith('+') ? '▲ ' : ''}{c.delta}</span>}
            {c.hint && <span className="kpi-hint">{c.hint}</span>}
            {c.ref && <RefChip id={c.ref} />}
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
          <div className="card-title">{c.title}</div>
          {c.chart === 'line' && c.series && <LineChart width={cw} height={chh} labels={c.labels!} series={c.series} drawn={shown} />}
          {c.chart === 'stacked' && c.stacks && <StackedBars width={cw} height={chh} labels={c.labels!} stacks={c.stacks} drawn={shown} showTotal={c.total} />}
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
            <img className="product pop" src={IMG[c.img!]} alt="" style={{ height: Math.min(h * 0.7, 520) }} />
          )}
          <div className="img-caption">
            <b>{c.caption}</b>
            {c.sub && <span>{c.sub}</span>}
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
          <div className="kpi-label">{c.label}</div>
          <BottleGauge value={c.value ?? 0} on={shown} height={Math.min(h - 200, 440)} />
          <div className="kpi-value gauge-val">
            <CountUp value={c.value ?? 0} decimals={c.decimals ?? 0} active={shown} />
            <span className="kpi-unit">{c.unit}</span>
          </div>
          <div className="caption gauge-cap">{c.caption ?? '병의 원액 수위 = 가동률'}</div>
        </div>
      );
    case 'note':
      return (
        <div className={`glass note ${c.tone ?? ''}`}>
          {c.title && (
            <div className="eyebrow">
              <b>{c.title}</b>
            </div>
          )}
          {c.label && (
            <div className="note-title">
              <Rich>{c.label}</Rich>
            </div>
          )}
          {c.lines && (
            <ul className="note-lines">
              {c.lines.map((l, i) => (
                <li key={i}>
                  <Rich>{l}</Rich>
                </li>
              ))}
            </ul>
          )}
          {c.ref && <RefChip id={c.ref} />}
        </div>
      );
    case 'shift':
      return (
        <div className={`glass shift ${late ? 'on' : ''}`}>
          <div className="shift-side from">
            <span className="shift-cap">예전</span>
            <div className="shift-title">{c.from?.title}</div>
            <div className="shift-hint">{c.from?.hint}</div>
          </div>
          <svg className="shift-arrow" width={150} height={60} viewBox="0 0 150 60">
            <path d="M 8 30 H 126" pathLength={1} />
            <path d="M 108 12 L 136 30 L 108 48" pathLength={1} />
          </svg>
          <div className="shift-side to">
            <span className="shift-cap">지금</span>
            <div className="shift-title">{c.to?.title}</div>
            <div className="shift-hint">{c.to?.hint}</div>
          </div>
        </div>
      );
    case 'bars':
      return (
        <div className="glass chart-card bars-card">
          <div className="card-title">{c.title}</div>
          <div className="hbar-wrap hl-on">
            <HBarChart width={w - 56} items={c.items ?? []} rowH={Math.min(86, (h - 100) / Math.max(1, (c.items ?? []).length))} drawn={shown} prefix={c.prefix} suffix={c.suffix ?? '%'} />
          </div>
          {c.hint && <div className="caption">{c.hint}</div>}
        </div>
      );
    case 'segments':
      return (
        <div className="glass seg-card">
          <div className="kpi-label">{c.label}</div>
          {c.big && (
            <div className={`seg-big num ${c.tone ?? ''}`}>
              {c.big}
              <span>{c.unit}</span>
            </div>
          )}
          <div className={`seg-bar ${late ? 'on' : ''}`}>
            {(c.segments ?? []).map((s, i) => (
              <div key={s.label} className={`seg ${s.accent ? 'acc' : ''} ${s.alert ? 'alert' : ''}`} style={{ flex: s.value, transitionDelay: `${i * 0.12}s` }}>
                <b className="num">{s.text ?? `${s.value}%`}</b>
                <span>{s.label}</span>
              </div>
            ))}
          </div>
          {c.hint && <div className="caption seg-hint">{c.hint}</div>}
        </div>
      );
    case 'pairs':
      return <Pairs c={c} w={w} on={late} />;
    case 'ring':
      return (
        <div className={`glass ring-card ${w < 520 ? 'col' : ''}`}>
          <Ring value={c.value ?? 0} on={c.still ? shown : late} still={c.still} size={w < 520 ? Math.min(h - 180, 180) : Math.min(h - 64, 220)} stroke={18} color={c.tone === 'alert' ? 'var(--alert)' : 'var(--accent)'}>
            <span className="ring-val">
              <CountUp value={c.value ?? 0} decimals={c.decimals ?? 0} active={shown} still={c.still} suffix="%" />
            </span>
          </Ring>
          <div className="ring-text">
            <div className="note-title">
              <Rich>{c.label ?? ''}</Rich>
            </div>
            {c.lines && (
              <ul className="note-lines">
                {c.lines.map((l, i) => (
                  <li key={i}>
                    <Rich>{l}</Rich>
                  </li>
                ))}
              </ul>
            )}
            {c.ref && <RefChip id={c.ref} />}
          </div>
        </div>
      );
    case 'fromto': {
      const f = c.from?.value ?? 0;
      const t = c.to?.value ?? 0;
      const mx = Math.max(f, t) || 1;
      const d = c.decimals ?? 0;
      return (
        <div className={`glass ft-card ${c.tone ?? ''}`}>
          <div className="kpi-label">{c.label}</div>
          <div className="ft-row">
            <div className="ft-side">
              <span className="ft-cap">{c.from?.label}</span>
              <div className="ft-val num">
                {f.toFixed(d)}
                <span>{c.unit}</span>
              </div>
              <div className="ft-track">
                <i style={{ width: (c.still ? shown : late) ? `${(f / mx) * 100}%` : 0, ...(c.still ? { transition: 'none' } : {}) }} />
              </div>
            </div>
            <div className="ft-arrow">→</div>
            <div className="ft-side to">
              <span className="ft-cap">{c.to?.label}</span>
              <div className="ft-val num">
                <CountUp value={t} decimals={d} active={shown} still={c.still} duration={1.6} />
                <span>{c.unit}</span>
              </div>
              <div className="ft-track">
                <i style={{ width: (c.still ? shown : late) ? `${(t / mx) * 100}%` : 0, ...(c.still ? { transition: 'none' } : { transitionDelay: '0.35s' }) }} />
              </div>
            </div>
          </div>
          {c.hint && <div className="caption ft-hint">{c.hint}</div>}
        </div>
      );
    }
    case 'stats':
      return (
        <div className="glass stats-card">
          {(c.stats ?? []).map((s) => (
            <div key={s.label} className="stat">
              <div className="kpi-label">{s.label}</div>
              <div className="stat-val">
                <CountUp value={s.value} decimals={s.decimals ?? 0} prefix={s.prefix} active={shown} />
                <span className="kpi-unit">{s.unit}</span>
              </div>
              {s.hint && <div className="caption">{s.hint}</div>}
            </div>
          ))}
        </div>
      );
    case 'table':
      return (
        <div className="glass tb-card">
          <div className="card-title">{c.title}</div>
          <div className="tb-rows">
            {(c.rows ?? []).map(([k, v]) => (
              <div key={k} className="tb-row">
                <span className="tb-k">{k}</span>
                <span className="tb-v">
                  <Rich>{v}</Rich>
                </span>
              </div>
            ))}
          </div>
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
      <CountUp value={c.value ?? 0} decimals={c.decimals ?? 0} prefix={c.prefix} active={shown} still={c.still} duration={c.hero ? 1.5 : 1.2} />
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
  const p = props as {
    chartTitle: string;
    labels: string[];
    domestic: number[];
    overseas: number[];
    /** 공시된 해외 비중(%). 없으면 매출로 계산한다 */
    share?: number[];
    insight: { eyebrow?: string; title: string; lines?: string[]; foot?: string };
  };
  const share = p.share ?? p.labels.map((_, i) => Math.round((p.overseas[i] / (p.overseas[i] + p.domestic[i])) * 1000) / 10);
  const lineOn = useShown(1);
  return (
    <>
      <Header />
      <B n={0} i={1} className="glass chart-main" style={{ left: 120, top: 262, width: 1180, height: 720 }}>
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
          <span className="legend-item"><i style={{ background: 'var(--sage-dim)' }} />내수 매출</span>
          <span className="legend-item"><i style={{ background: 'var(--accent)' }} />해외(수출) 매출</span>
          <span className="legend-item"><i className="legend-line" />해외 비중 (%)</span>
        </div>
      </B>
      <B n={2} i={0} from="right" className="side-col" style={{ left: 1336, top: 262, width: 464, height: 720 }}>
        <Insight {...p.insight} />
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
