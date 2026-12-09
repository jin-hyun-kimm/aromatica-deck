// 커스텀 SVG 차트 (SPEC §2: d3-scale/d3-shape는 경로 계산만, 그리기 애니메이션은 GSAP)
import { useLayoutEffect, useMemo, useRef } from 'react';
import gsap from 'gsap';
import { scaleBand, scaleLinear, scalePoint } from 'd3-scale';
import { area, curveMonotoneX, line } from 'd3-shape';
import { useBuild } from './ui';
import { bottleProfile } from '../../world/objects/bottleProfile';

const C = {
  accent: '#D4D06A',
  sage: '#A8B8A0',
  dim: '#6F7F6A',
  cream: 'rgba(243,239,230,0.6)',
  grid: 'rgba(168,184,160,0.16)',
  alert: '#D9644A',
};
const PALETTE = [C.accent, C.sage, C.cream, C.dim];

/** 경로를 왼쪽에서부터 그린다 (stroke-dashoffset). pathLength=1 기준 */
function useDraw(ref: React.RefObject<SVGPathElement | null>, on: boolean, delay = 0, duration = 1.6) {
  const { delay: d0 } = useBuild();
  const firstRun = useRef(true);
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    const base = firstRun.current ? d0 : 0;
    firstRun.current = false;
    gsap.killTweensOf(el);
    // CSS 속성으로 넣으면 GSAP가 px 값을 반올림해 0 아니면 1로만 그려진다 → SVG 속성으로 넣는다
    if (on) gsap.fromTo(el, { attr: { 'stroke-dashoffset': 1 } }, { attr: { 'stroke-dashoffset': 0 }, duration, ease: 'power2.inOut', delay: base + delay });
    else gsap.to(el, { attr: { 'stroke-dashoffset': 1 }, duration: 0.3, ease: 'power2.in' });
  }, [on]);
}

function useFade(ref: React.RefObject<SVGElement | null>, on: boolean, delay = 0, to = 1) {
  const { delay: d0 } = useBuild();
  const firstRun = useRef(true);
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    const base = firstRun.current ? d0 : 0;
    firstRun.current = false;
    gsap.killTweensOf(el);
    if (on) gsap.fromTo(el, { opacity: 0 }, { opacity: to, duration: 0.9, ease: 'power2.out', delay: base + delay });
    else gsap.to(el, { opacity: 0, duration: 0.3 });
  }, [on]);
}

/** 막대 성장 (scaleY/scaleX 0→1) */
function useGrow(ref: React.RefObject<SVGGElement | null>, on: boolean, axis: 'x' | 'y' = 'y', delay = 0, stagger = 0.08) {
  const { delay: d0 } = useBuild();
  const firstRun = useRef(true);
  useLayoutEffect(() => {
    const g = ref.current;
    if (!g) return;
    const bars = g.querySelectorAll<SVGElement>('[data-grow]');
    const base = firstRun.current ? d0 : 0;
    firstRun.current = false;
    gsap.killTweensOf(bars);
    const prop = axis === 'y' ? 'scaleY' : 'scaleX';
    if (on)
      gsap.fromTo(bars, { [prop]: 0 }, { [prop]: 1, duration: 1.1, ease: 'expo.out', stagger, delay: base + delay });
    else gsap.to(bars, { [prop]: 0, duration: 0.3, ease: 'power2.in' });
  }, [on]);
}

const fmt = (v: number) => (Math.abs(v) >= 100 ? Math.round(v).toLocaleString('ko-KR') : String(+v.toFixed(1)));

// ═════════════════ LineChart ═════════════════
export type Series = { name: string; values: number[]; accent?: boolean };

export function LineChart({
  width,
  height,
  labels,
  series,
  drawn = true,
  annotations = [],
  yMin,
}: {
  width: number;
  height: number;
  labels: string[];
  series: Series[];
  drawn?: boolean;
  annotations?: { i: number; n: number; text: string }[];
  yMin?: number;
}) {
  const m = { t: 24, r: 92, b: 52, l: 64 }; // 오른쪽 여백 = 선 끝의 값 라벨 자리
  const all = series.flatMap((s) => s.values);
  const x = scalePoint(labels, [m.l, width - m.r]).padding(0.1);
  const y = scaleLinear()
    .domain([yMin ?? Math.min(0, ...all), Math.max(...all) * 1.08])
    .nice()
    .range([height - m.b, m.t]);
  const { build } = useBuild();

  return (
    <div className="chart" style={{ width, height }}>
      <svg width={width} height={height}>
        <defs>
          <linearGradient id="lc-area" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor={C.accent} stopOpacity="0.28" />
            <stop offset="1" stopColor={C.accent} stopOpacity="0" />
          </linearGradient>
        </defs>
        {y.ticks(4).map((t) => (
          <g key={t}>
            <line x1={m.l} x2={width - m.r} y1={y(t)} y2={y(t)} stroke={C.grid} />
            <text x={m.l - 14} y={y(t)} className="axis" textAnchor="end" dominantBaseline="middle">
              {fmt(t)}
            </text>
          </g>
        ))}
        {labels.map((l, i) =>
          labels.length <= 8 || i % 2 === 0 ? (
            <text key={l} x={x(l)} y={height - m.b + 32} className="axis" textAnchor="middle">
              {l}
            </text>
          ) : null,
        )}
        {series.map((s, si) => (
          <SeriesPath key={s.name} s={s} si={si} labels={labels} x={x} y={y} drawn={drawn} baseY={height - m.b} />
        ))}
      </svg>
      {annotations.map((a) => {
        const s = series.find((q) => q.accent) ?? series[0];
        const px = x(labels[a.i]) ?? 0;
        const py = y(s.values[a.i]);
        const on = build >= a.n;
        return (
          <div
            key={a.i}
            className={`annot ${on ? 'on' : ''}`}
            style={{ left: px, top: py, ['--flip' as string]: px > width * 0.62 ? '-100%' : '0%' }}
          >
            <span className="annot-dot" />
            <span className="annot-label pht">{a.text}</span>
          </div>
        );
      })}
    </div>
  );
}

function SeriesPath({
  s,
  si,
  labels,
  x,
  y,
  drawn,
  baseY,
}: {
  s: Series;
  si: number;
  labels: string[];
  x: (l: string) => number | undefined;
  y: (v: number) => number;
  drawn: boolean;
  baseY: number;
}) {
  const p = useRef<SVGPathElement>(null);
  const a = useRef<SVGPathElement>(null);
  const color = s.accent ? C.accent : PALETTE[Math.min(PALETTE.length - 1, si + (s.accent ? 0 : 1))];
  const pts = s.values.map((v, i) => [x(labels[i]) ?? 0, y(v)] as [number, number]);
  const d = line().curve(curveMonotoneX)(pts) ?? '';
  const ad =
    area()
      .curve(curveMonotoneX)
      .y0(baseY)(pts) ?? '';
  const end = useRef<SVGGElement>(null);
  useDraw(p, drawn, si * 0.25);
  useFade(a, drawn && !!s.accent, 0.8);
  useFade(end, drawn, 1.45 + si * 0.25);
  const [ex, ey] = pts[pts.length - 1];
  return (
    <g>
      {s.accent && <path ref={a} d={ad} fill="url(#lc-area)" opacity={0} />}
      {/* 강조 선은 뒤에 번지는 빛을 한 겹 깔아 "봐야 할 선"임을 알린다 */}
      {s.accent && <path d={d} fill="none" stroke={color} strokeWidth={12} strokeLinecap="round" opacity={drawn ? 0.13 : 0} style={{ filter: 'blur(7px)', transition: 'opacity 1.2s 1.2s' }} />}
      <path
        ref={p}
        d={d}
        fill="none"
        stroke={color}
        strokeWidth={s.accent ? 4 : 2.5}
        strokeLinecap="round"
        pathLength={1}
        strokeDasharray="1 1"
        strokeDashoffset={1}
      />
      {/* 범례를 찾아 눈을 옮기지 않도록 선 끝에 값을 직접 붙인다 */}
      <g ref={end} opacity={0}>
        {s.accent && <circle className="end-pulse" cx={ex} cy={ey} r={7} fill={color} />}
        <circle cx={ex} cy={ey} r={s.accent ? 7 : 5} fill={s.accent ? color : '#16241c'} stroke={color} strokeWidth={s.accent ? 0 : 2.5} />
        <text x={ex + 16} y={ey} dominantBaseline="middle" className={`end-label ${s.accent ? 'hl' : ''}`}>
          {fmt(s.values[s.values.length - 1])}
        </text>
      </g>
    </g>
  );
}

// ═════════════════ BarChart (가로) ═════════════════
export function HBarChart({
  width,
  items,
  rowH = 64,
  drawn = true,
  prefix = '',
  suffix = '',
}: {
  width: number;
  items: { label: string; value: number; highlight?: boolean }[];
  rowH?: number;
  drawn?: boolean;
  prefix?: string;
  suffix?: string;
}) {
  const labelW = Math.min(300, width * 0.36);
  const height = items.length * rowH;
  const x = scaleLinear()
    .domain([0, Math.max(...items.map((d) => d.value)) * 1.12])
    .range([0, width - labelW - 80]);
  const g = useRef<SVGGElement>(null);
  useGrow(g, drawn, 'x', 0.1, 0.07);
  return (
    <svg width={width} height={height} className="chart">
      <g ref={g}>
        {items.map((d, i) => (
          <g key={d.label} transform={`translate(0, ${i * rowH})`}>
            <text x={0} y={rowH / 2} dominantBaseline="middle" className={`bar-label ${d.highlight ? 'hl' : ''}`}>
              {d.label}
            </text>
            <rect x={labelW} y={rowH * 0.22} width={width - labelW - 80} height={rowH * 0.56} rx={8} fill="rgba(168,184,160,0.07)" />
            <rect
              data-grow
              x={labelW}
              y={rowH * 0.22}
              width={x(d.value)}
              height={rowH * 0.56}
              rx={8}
              fill={d.highlight ? C.accent : C.dim}
              className={d.highlight ? 'bar-hl' : undefined}
              style={{ transformBox: 'fill-box', transformOrigin: 'left center' }}
            />
            <text x={labelW + x(d.value) + 14} y={rowH / 2} dominantBaseline="middle" className={`bar-value ${d.highlight ? 'hl' : ''}`}>
              {prefix}
              {d.value}
              {suffix}
            </text>
          </g>
        ))}
      </g>
    </svg>
  );
}

// ═════════════════ StackedBars (+ 비중 라인) ═════════════════
export function StackedBars({
  width,
  height,
  labels,
  stacks,
  share,
  drawn = true,
  shareOn = false,
  showTotal = false,
}: {
  width: number;
  height: number;
  labels: string[];
  stacks: Series[]; // 아래에서 위로
  share?: number[]; // % — 오른쪽 축
  drawn?: boolean;
  shareOn?: boolean;
  /** 막대 위에 합계를 적는다 */
  showTotal?: boolean;
}) {
  const m = { t: 30, r: share ? 72 : 24, b: 52, l: 70 };
  const totals = labels.map((_, i) => stacks.reduce((s, st) => s + st.values[i], 0));
  const x = scaleBand(labels, [m.l, width - m.r]).padding(0.38);
  const y = scaleLinear()
    .domain([0, Math.max(...totals) * 1.1])
    .nice()
    .range([height - m.b, m.t]);
  const y2 = scaleLinear().domain([0, 100]).range([height - m.b, m.t]);
  const g = useRef<SVGGElement>(null);
  const lp = useRef<SVGPathElement>(null);
  const dots = useRef<SVGGElement>(null);
  const tot = useRef<SVGGElement>(null);
  useGrow(g, drawn, 'y', 0.1, 0.1);
  useDraw(lp, shareOn, 0.1, 1.3);
  useFade(dots, shareOn, 0.7);
  useFade(tot, drawn && showTotal, 0.9);
  const linePts = share?.map((v, i) => [(x(labels[i]) ?? 0) + x.bandwidth() / 2, y2(v)] as [number, number]);

  return (
    <svg width={width} height={height} className="chart">
      {y.ticks(4).map((t) => (
        <g key={t}>
          <line x1={m.l} x2={width - m.r} y1={y(t)} y2={y(t)} stroke={C.grid} />
          <text x={m.l - 14} y={y(t)} className="axis" textAnchor="end" dominantBaseline="middle">
            {fmt(t)}
          </text>
        </g>
      ))}
      {share &&
        [0, 25, 50].map((t) => (
          <text key={t} x={width - m.r + 14} y={y2(t)} className="axis" dominantBaseline="middle">
            {t}%
          </text>
        ))}
      <g ref={g}>
        {labels.map((l, i) => {
          let acc = 0;
          return (
            <g key={l} data-grow style={{ transformBox: 'fill-box', transformOrigin: 'center bottom' }}>
              {stacks.map((st, si) => {
                const v = st.values[i];
                const y0 = y(acc);
                const y1 = y(acc + v);
                acc += v;
                return (
                  <rect
                    key={st.name}
                    x={x(l)}
                    y={y1}
                    width={x.bandwidth()}
                    height={Math.max(0, y0 - y1 - 2)}
                    rx={6}
                    fill={st.accent ? C.accent : si === 0 ? C.dim : 'rgba(168,184,160,0.35)'}
                    className={st.accent && i === labels.length - 1 ? 'bar-hl' : undefined}
                    opacity={st.accent && i < labels.length - 1 ? 0.55 + (0.45 * i) / Math.max(1, labels.length - 1) : 1}
                  />
                );
              })}
            </g>
          );
        })}
      </g>
      {labels.map((l) => (
        <text key={l} x={(x(l) ?? 0) + x.bandwidth() / 2} y={height - m.b + 32} className="axis" textAnchor="middle">
          {l}
        </text>
      ))}
      <g ref={tot} opacity={0}>
        {showTotal &&
          labels.map((l, i) => (
            <text key={l} x={(x(l) ?? 0) + x.bandwidth() / 2} y={y(totals[i]) - 14} className="axis strong" textAnchor="middle">
              {totals[i].toLocaleString('ko-KR', { maximumFractionDigits: 2 })}
            </text>
          ))}
      </g>
      {linePts && (
        <>
          <path
            ref={lp}
            d={line()(linePts) ?? ''}
            fill="none"
            stroke={C.cream}
            strokeWidth={3}
            strokeDasharray="1 1"
            pathLength={1}
            strokeDashoffset={1}
          />
          <g ref={dots} opacity={0}>
            {linePts.map(([px, py], i) => (
              <g key={i}>
                <circle cx={px} cy={py} r={7} fill="#0F1A14" stroke={C.cream} strokeWidth={3} />
                <text x={px} y={py - 20} className="axis strong" textAnchor="middle">
                  {share![i]}%
                </text>
              </g>
            ))}
          </g>
        </>
      )}
    </svg>
  );
}

// ═════════════════ ComboChart (막대 + 라인 2개, 이중 축) ═════════════════
export function ComboChart({
  width,
  height,
  labels,
  bars,
  line1,
  line2,
  step,
}: {
  width: number;
  height: number;
  labels: string[];
  bars: Series;
  line1: Series;
  line2: Series;
  step: number; // 1 막대, 2 라인1, 3 라인2
}) {
  const m = { t: 30, r: 76, b: 52, l: 76 };
  const x = scaleBand(labels, [m.l, width - m.r]).padding(0.42);
  const y = scaleLinear()
    .domain([0, Math.max(...bars.values) * 1.15])
    .nice()
    .range([height - m.b, m.t]);
  const pMax = Math.max(...line1.values, ...line2.values) * 1.15;
  const y2 = scaleLinear().domain([0, pMax]).nice().range([height - m.b, m.t]);
  const g = useRef<SVGGElement>(null);
  const l1 = useRef<SVGPathElement>(null);
  const l2 = useRef<SVGPathElement>(null);
  const d1 = useRef<SVGGElement>(null);
  const d2 = useRef<SVGGElement>(null);
  useGrow(g, step >= 1, 'y', 0.05, 0.08);
  useDraw(l1, step >= 2, 0.05, 1.2);
  useDraw(l2, step >= 3, 0.05, 1.2);
  useFade(d1, step >= 2, 0.6);
  useFade(d2, step >= 3, 0.6);
  const cx = (i: number) => (x(labels[i]) ?? 0) + x.bandwidth() / 2;
  const mk = (s: Series) => s.values.map((v, i) => [cx(i), y2(v)] as [number, number]);
  const lineGen = line().curve(curveMonotoneX);

  return (
    <svg width={width} height={height} className="chart">
      {y.ticks(4).map((t) => (
        <g key={t}>
          <line x1={m.l} x2={width - m.r} y1={y(t)} y2={y(t)} stroke={C.grid} />
          <text x={m.l - 14} y={y(t)} className="axis" textAnchor="end" dominantBaseline="middle">
            {fmt(t)}
          </text>
        </g>
      ))}
      {y2.ticks(4).map((t) => (
        <text key={t} x={width - m.r + 14} y={y2(t)} className="axis" dominantBaseline="middle">
          {t}%
        </text>
      ))}
      <g ref={g}>
        {bars.values.map((v, i) => (
          <rect
            key={i}
            data-grow
            x={x(labels[i])}
            y={y(v)}
            width={x.bandwidth()}
            height={y(0) - y(v)}
            rx={6}
            fill="rgba(168,184,160,0.42)"
            style={{ transformBox: 'fill-box', transformOrigin: 'center bottom' }}
          />
        ))}
      </g>
      {labels.map((l) => (
        <text key={l} x={(x(l) ?? 0) + x.bandwidth() / 2} y={height - m.b + 32} className="axis" textAnchor="middle">
          {l}
        </text>
      ))}
      <path ref={l1} d={lineGen(mk(line1)) ?? ''} fill="none" stroke={C.accent} strokeWidth={4} pathLength={1} strokeDasharray="1 1" strokeDashoffset={1} />
      <path ref={l2} d={lineGen(mk(line2)) ?? ''} fill="none" stroke={C.alert} strokeWidth={3} pathLength={1} strokeDasharray="1 1" strokeDashoffset={1} />
      <g ref={d1} opacity={0}>
        {mk(line1).map(([px, py], i) => (
          <circle key={i} cx={px} cy={py} r={6} fill="#0F1A14" stroke={C.accent} strokeWidth={3} />
        ))}
      </g>
      <g ref={d2} opacity={0}>
        {mk(line2).map(([px, py], i) => (
          <circle key={i} cx={px} cy={py} r={6} fill="#0F1A14" stroke={C.alert} strokeWidth={3} />
        ))}
      </g>
    </svg>
  );
}

// ═════════════════ Waterfall ═════════════════
export type WStep = { label: string; value?: number; kind?: 'total' | 'subtotal' | 'end'; n: number };

export function Waterfall({ width, height, steps, build }: { width: number; height: number; steps: WStep[]; build: number }) {
  const m = { t: 40, r: 20, b: 70, l: 70 };
  // 누적 계산
  let run = 0;
  const bars = steps.map((s) => {
    if (s.kind === 'total') {
      run = s.value ?? 0;
      return { ...s, from: 0, to: run, v: run };
    }
    if (s.kind === 'subtotal' || s.kind === 'end') return { ...s, from: 0, to: run, v: run };
    const from = run;
    run += s.value ?? 0;
    return { ...s, from, to: run, v: s.value ?? 0 };
  });
  const maxDrop = Math.min(...bars.filter((b) => !b.kind).map((b) => b.v));
  const x = scaleBand(
    bars.map((b) => b.label),
    [m.l, width - m.r],
  ).padding(0.28);
  const y = scaleLinear()
    .domain([0, Math.max(...bars.map((b) => Math.max(b.from, b.to))) * 1.1])
    .nice()
    .range([height - m.b, m.t]);
  const root = useRef<SVGGElement>(null);

  // 빌드마다 해당 막대들이 위에서 아래로 "흘러내리듯" 생긴다
  const shownRef = useRef<boolean[]>(bars.map(() => false));
  const { delay } = useBuild();
  const firstRun = useRef(true);
  useLayoutEffect(() => {
    const g = root.current!;
    const base = firstRun.current ? delay : 0;
    firstRun.current = false;
    let k = 0;
    bars.forEach((b, i) => {
      const el = g.querySelector<SVGGElement>(`[data-bar="${i}"]`)!;
      const on = build >= b.n;
      if (on && !shownRef.current[i]) {
        const isDrop = !b.kind;
        gsap.fromTo(
          el.querySelector('rect'),
          { scaleY: 0, transformOrigin: isDrop ? 'center top' : 'center bottom' },
          { scaleY: 1, duration: 0.9, ease: 'power3.out', delay: base + 0.1 + k * 0.22 },
        );
        gsap.fromTo(el, { opacity: 0 }, { opacity: 1, duration: 0.3, delay: base + 0.1 + k * 0.22 });
        k++;
      } else if (!on && shownRef.current[i]) {
        gsap.to(el, { opacity: 0, duration: 0.25 });
      }
      shownRef.current[i] = on;
    });
  }, [build]);

  return (
    <svg width={width} height={height} className="chart">
      {y.ticks(4).map((t) => (
        <g key={t}>
          <line x1={m.l} x2={width - m.r} y1={y(t)} y2={y(t)} stroke={C.grid} />
          <text x={m.l - 14} y={y(t)} className="axis" textAnchor="end" dominantBaseline="middle">
            {fmt(t)}
          </text>
        </g>
      ))}
      <g ref={root}>
        {bars.map((b, i) => {
          const top = y(Math.max(b.from, b.to));
          const h = Math.abs(y(b.from) - y(b.to));
          const isDrop = !b.kind;
          const worst = isDrop && b.v === maxDrop && build >= 4;
          const fill = b.kind === 'end' ? C.accent : b.kind ? 'rgba(243,239,230,0.55)' : worst ? C.alert : C.dim;
          const xx = x(b.label) ?? 0;
          const next = bars[i + 1];
          return (
            <g key={i} data-bar={i} opacity={0}>
              <rect x={xx} y={top} width={x.bandwidth()} height={Math.max(2, h)} rx={5} fill={fill} style={{ transformBox: 'fill-box' }} />
              {next && (
                <line
                  x1={xx + x.bandwidth()}
                  x2={(x(next.label) ?? 0) as number}
                  y1={y(b.to)}
                  y2={y(b.to)}
                  stroke="rgba(243,239,230,0.35)"
                  strokeDasharray="4 5"
                />
              )}
              <text x={xx + x.bandwidth() / 2} y={top - 14} textAnchor="middle" className={`axis strong ${worst ? 'alert' : ''}`}>
                {isDrop ? `−${Math.abs(b.v)}` : b.v}
              </text>
              <text x={xx + x.bandwidth() / 2} y={height - m.b + 34} textAnchor="middle" className="axis">
                {b.label}
              </text>
            </g>
          );
        })}
      </g>
    </svg>
  );
}

// ═════════════════ Sparkline ═════════════════
export function Sparkline({
  values,
  width = 220,
  height = 56,
  on = true,
  avg,
  color = C.accent,
}: {
  values: number[];
  width?: number;
  height?: number;
  on?: boolean;
  avg?: number;
  color?: string;
}) {
  const all = avg !== undefined ? [...values, avg] : values;
  const lo = Math.min(...all);
  const hi = Math.max(...all);
  const x = scaleLinear().domain([0, values.length - 1]).range([4, width - 8]);
  const y = scaleLinear()
    .domain([lo - (hi - lo) * 0.15, hi + (hi - lo) * 0.15 || hi + 1])
    .range([height - 4, 4]);
  const d = line<number>()
    .x((_, i) => x(i))
    .y((v) => y(v))
    .curve(curveMonotoneX)(values);
  const p = useRef<SVGPathElement>(null);
  useDraw(p, on, 0.3, 1.2);
  const last = values[values.length - 1];
  return (
    <svg width={width} height={height} className="spark">
      {avg !== undefined && (
        <>
          <line x1={0} x2={width} y1={y(avg)} y2={y(avg)} stroke="rgba(243,239,230,0.45)" strokeDasharray="5 5" />
        </>
      )}
      <path ref={p} d={d ?? ''} fill="none" stroke={color} strokeWidth={3} pathLength={1} strokeDasharray="1 1" strokeDashoffset={1} strokeLinecap="round" />
      <circle cx={x(values.length - 1)} cy={y(last)} r={4.5} fill={color} opacity={on ? 1 : 0} style={{ transition: 'opacity .6s 1.2s' }} />
    </svg>
  );
}

// ═════════════════ BottleGauge — 실제 병 실루엣에 원액이 차오름 ═════════════════
export function BottleGauge({ value, on, height = 460 }: { value: number; on: boolean; height?: number }) {
  const P = bottleProfile;
  const H = height;
  const W = H * 0.5;
  const cx = W / 2;
  const toY = (y: number) => H - y * H;
  const path = useMemo(() => {
    const pts = [...P.bottle.slice(1), ...P.pump.slice(1, -1)] as unknown as [number, number][];
    const right = pts.map(([r, y]) => `${cx + r * H},${toY(y)}`);
    const left = [...pts].reverse().map(([r, y]) => `${cx - r * H},${toY(y)}`);
    return `M${cx},${H} L${right.join(' L')} L${left.join(' L')} Z`;
  }, [H]);
  const bottlePath = useMemo(() => {
    const pts = P.bottle.slice(1) as unknown as [number, number][];
    const right = pts.map(([r, y]) => `${cx + r * H},${toY(y)}`);
    const left = [...pts].reverse().map(([r, y]) => `${cx - r * H},${toY(y)}`);
    return `M${cx},${H} L${right.join(' L')} L${left.join(' L')} Z`;
  }, [H]);
  const fillTop = P.neckTop * H; // 병 몸통 높이 (px)
  const rect = useRef<SVGRectElement>(null);
  const { delay } = useBuild();
  useLayoutEffect(() => {
    const el = rect.current!;
    const h = (on ? value / 100 : 0) * fillTop;
    gsap.to(el, { attr: { y: H - h, height: h }, duration: on ? 1.6 : 0.3, ease: on ? 'power2.inOut' : 'power2.in', delay: on ? delay * 0.5 + 0.2 : 0 });
  }, [on, value]);
  const lvl = H - (value / 100) * fillTop;
  return (
    <svg width={W} height={H} className="gauge" overflow="visible">
      <defs>
        <clipPath id="bottle-clip">
          <path d={bottlePath} />
        </clipPath>
        <linearGradient id="liq" x1="0" y1="0" x2="1" y2="0">
          <stop offset="0" stopColor="#B9B65A" />
          <stop offset="0.45" stopColor="#E3DD8E" />
          <stop offset="1" stopColor="#A9A64F" />
        </linearGradient>
      </defs>
      <path d={path} fill="rgba(243,239,230,0.05)" stroke="rgba(243,239,230,0.45)" strokeWidth={2} />
      <g clipPath="url(#bottle-clip)">
        <rect ref={rect} x={0} y={H} width={W} height={0} fill="url(#liq)" opacity={0.92} />
      </g>
      <line x1={cx + P.meta.bodyRadius * H + 14} x2={cx + P.meta.bodyRadius * H + 44} y1={lvl} y2={lvl} stroke={C.accent} strokeWidth={2} opacity={on ? 1 : 0} style={{ transition: 'opacity .5s 1.4s' }} />
    </svg>
  );
}
