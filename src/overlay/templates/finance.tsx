// v2 🆕 재무·기업 분석 자리 — FinancialTable · RatioDashboard · Waterfall · Framework
// 내용은 회의 후 결정. 모양과 애니메이션은 완성해 두고, 숫자는 예시 데이터.
import { Fragment } from 'react';
import { B, CountUp, ExBadge, Header, LaterBanner, PH, RefChip, Txt, useBuild, useShown } from '../components/ui';
import { Sparkline, Waterfall as WaterfallChart, type WStep } from '../components/charts';
import type { TplProps } from '../SlideView';

// ═════════════════ FinancialTable (2-2) ═════════════════
export function FinancialTable({ props }: TplProps) {
  const p = props as {
    unit: string;
    years: string[];
    rows: { label: string; values: number[]; strong?: boolean }[];
    highlight?: { row: number; col: number; note: string };
    hint: string;
  };
  const filled = useShown(1);
  const hl = useShown(2);
  const cagr = (v: number[]) => ((Math.pow(v[v.length - 1] / v[0], 1 / (v.length - 1)) - 1) * 100).toFixed(1);
  return (
    <>
      <Header right={<LaterBanner hint={p.hint} />} />
      <B n={0} i={1} className="glass fin-card" style={{ left: 120, top: 262, width: 1680, height: 700 }}>
        <ExBadge />
        <div className="fin-unit caption">(단위: {p.unit})</div>
        <div className="fin-table" style={{ gridTemplateColumns: `320px repeat(${p.years.length}, 1fr) 200px` }}>
          <div className="fin-th fin-left">계정과목</div>
          {p.years.map((y) => (
            <div key={y} className="fin-th">
              {y}
            </div>
          ))}
          <div className="fin-th">CAGR</div>
          {p.rows.map((r, ri) => (
            <Fragment key={r.label}>
              <div className={`fin-td fin-left ${r.strong ? 'strong' : ''}`}>{r.label}</div>
              {r.values.map((v, ci) => {
                const isHl = hl && p.highlight?.row === ri && p.highlight?.col === ci;
                return (
                  <div key={ci} className={`fin-td num ${r.strong ? 'strong' : ''} ${isHl ? 'hl' : ''}`}>
                    {filled ? <CountUp value={v} active={filled} duration={1 + ri * 0.08} /> : <span className="fin-dash">—</span>}
                  </div>
                );
              })}
              <div className={`fin-td num cagr ${filled ? 'on' : ''}`}>{filled ? `${cagr(r.values)}%` : '—'}</div>
            </Fragment>
          ))}
        </div>
        {hl && p.highlight && (
          <div className="fin-note">
            <span className="fin-note-mark" />
            <Txt>{p.highlight.note}</Txt>
          </div>
        )}
        <div className="fin-src caption">
          <Txt>[출처: DART 사업보고서 20XX, 연결 기준]</Txt>
        </div>
      </B>
    </>
  );
}

// ═════════════════ RatioDashboard (2-3) ═════════════════
type Ratio = { label: string; value: number; unit: string; series: number[]; avg: number; lowerBetter?: boolean };
export function RatioDashboard({ props }: TplProps) {
  const p = props as { groups: { name: string; en: string; ratios: Ratio[] }[]; hint: string };
  const { build } = useBuild();
  return (
    <>
      <Header right={<LaterBanner hint={p.hint} />} />
      <div className="ratio-grid">
        {p.groups.map((g, gi) => (
          <B key={g.name} n={gi + 1} from="up" className="glass ratio-group">
            <ExBadge />
            <div className="ratio-head">
              <span className="ratio-name">{g.name}</span>
              <span className="ratio-en en-serif">{g.en}</span>
            </div>
            {g.ratios.map((r) => {
              const bad = r.lowerBetter ? r.value > r.avg : r.value < r.avg;
              const on = build >= gi + 1;
              return (
                <div key={r.label} className="ratio-row">
                  <div className="ratio-label">
                    {r.label}
                    {bad && <span className="ratio-flag" title="업종 평균보다 불리" />}
                  </div>
                  <div className="ratio-value">
                    <CountUp value={r.value} decimals={r.value % 1 ? 1 : 0} active={on} />
                    <span className="ratio-unit">{r.unit}</span>
                  </div>
                  <Sparkline values={r.series} avg={r.avg} on={on} width={330} height={70} />
                  <div className="ratio-avg caption">
                    업종 평균 {r.avg}
                    {r.unit} <span className="ratio-avg-line" />
                  </div>
                </div>
              );
            })}
          </B>
        ))}
      </div>
    </>
  );
}

// ═════════════════ Waterfall (3-6) ═════════════════
export function WaterfallT({ props }: TplProps) {
  const p = props as { year: string; unit: string; steps: WStep[]; hint: string };
  const { build } = useBuild();
  return (
    <>
      <Header right={<LaterBanner hint={p.hint} />} />
      <B n={0} i={1} className="glass chart-main" style={{ left: 120, top: 262, width: 1240, height: 720 }}>
        <ExBadge />
        <div className="card-title">
          이익 구조 <Txt>{p.year}</Txt> <span className="caption">(단위: {p.unit})</span>
        </div>
        <WaterfallChart width={1184} height={590} steps={p.steps} build={build} />
      </B>
      <B n={4} from="right" className="side-col" style={{ left: 1396, top: 262, width: 404, height: 720 }}>
        <PH later label="가장 크게 새는 곳" hint="[가장 큰 감소 항목과 그 이유 — 3-7 병목으로 연결]" className="fill" />
      </B>
    </>
  );
}

// ═════════════════ Framework (3-2 5 Forces / 5-0 SWOT / grid) ═════════════════
type FCell = { key: string; title: string; en: string; level?: string; lines: string[]; ref?: string; refs?: string[] };

export function Framework({ props }: TplProps) {
  const p = props as { variant: 'forces' | 'swot' | 'grid'; cells: FCell[]; hint: string };
  return (
    <>
      <Header right={<LaterBanner hint={p.hint} />} />
      {p.variant === 'forces' ? <Forces cells={p.cells} /> : p.variant === 'swot' ? <Swot cells={p.cells} /> : <Grid cells={p.cells} />}
    </>
  );
}

function FCard({ c, big }: { c: FCell; big?: boolean }) {
  return (
    <div className={`glass fw-card ${big ? 'big' : ''}`}>
      <div className="fw-head">
        <span className="fw-title">{c.title}</span>
        <span className="fw-en en-serif">{c.en}</span>
        {c.level && (
          <span className="fw-level">
            <Txt>{c.level}</Txt>
          </span>
        )}
      </div>
      <ul className="fw-lines">
        {c.lines.map((l, i) => (
          <li key={i}>
            <Txt>{l}</Txt>
            {c.refs?.[i] && <RefChip id={c.refs[i]} />}
          </li>
        ))}
      </ul>
      {c.ref && (
        <div className="fw-ref">
          근거 <RefChip id={c.ref} />
        </div>
      )}
    </div>
  );
}

function Forces({ cells }: { cells: FCell[] }) {
  const by = (k: string) => cells.find((c) => c.key === k)!;
  const { build } = useBuild();
  // 배치: 중앙 = 기존 경쟁, 위 = 신규 진입, 아래 = 대체재, 왼쪽 = 공급자, 오른쪽 = 구매자
  const L = {
    rivalry: { left: 700, top: 500, width: 520, height: 250 },
    entry: { left: 700, top: 250, width: 520, height: 200 },
    substitute: { left: 700, top: 800, width: 520, height: 200 },
    supplier: { left: 120, top: 500, width: 520, height: 250 },
    buyer: { left: 1280, top: 500, width: 520, height: 250 },
  } as const;
  const order = ['rivalry', 'entry', 'supplier', 'buyer', 'substitute'] as const;
  return (
    <>
      <svg className="leader-svg" width={1920} height={1080}>
        <defs>
          <marker id="arr" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse">
            <path d="M0,0 L10,5 L0,10 z" fill="rgba(212,208,106,.8)" />
          </marker>
        </defs>
        <path className={`leader ${build >= 2 ? 'on' : ''}`} d="M960 452 L960 494" pathLength={1} markerEnd="url(#arr)" />
        <path className={`leader ${build >= 3 ? 'on' : ''}`} d="M642 625 L694 625" pathLength={1} markerEnd="url(#arr)" />
        <path className={`leader ${build >= 4 ? 'on' : ''}`} d="M1278 625 L1226 625" pathLength={1} markerEnd="url(#arr)" />
        <path className={`leader ${build >= 5 ? 'on' : ''}`} d="M960 798 L960 756" pathLength={1} markerEnd="url(#arr)" />
      </svg>
      {order.map((k, i) => (
        <B key={k} n={i + 1} from={i === 0 ? 'scale' : 'up'} className="fw-slot" style={L[k]}>
          <FCard c={by(k)} big={k === 'rivalry'} />
        </B>
      ))}
    </>
  );
}

function Swot({ cells }: { cells: FCell[] }) {
  return (
    <div className="swot">
      {cells.map((c, i) => (
        <B key={c.key} n={i + 1} from="scale" className={`swot-cell swot-${c.key}`}>
          <div className="glass swot-card">
            <div className="swot-letter en-serif">{c.key}</div>
            <div className="swot-body">
              <div className="fw-head">
                <span className="fw-title">{c.title}</span>
                <span className="fw-en en-serif">{c.en}</span>
              </div>
              <ul className="fw-lines">
                {c.lines.map((l, j) => (
                  <li key={j}>
                    <Txt>{l}</Txt>
                    {c.refs?.[j] && <RefChip id={c.refs[j]} />}
                  </li>
                ))}
              </ul>
            </div>
          </div>
        </B>
      ))}
    </div>
  );
}

function Grid({ cells }: { cells: FCell[] }) {
  return (
    <div className="fw-grid">
      {cells.map((c, i) => (
        <B key={c.key} n={i + 1} from="up">
          <FCard c={c} />
        </B>
      ))}
    </div>
  );
}
