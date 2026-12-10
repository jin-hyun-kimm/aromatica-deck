// v4 — 두 발표자의 대본에 맞춰 새로 만든 화면
// GroupBars(1-2) · Concern(1-3) · Duo(1-4) · Matrix(1-5, 3-8, 4-1, 4-6) · Loop(2-4) · TwoCol(2-5)
// PriceLadder(4-5) · O2O(5-1) · Roadmap(5-2) · Targets(5-3)
import { Fragment } from 'react';
import { B, CountUp, Header, Insight, RefChip, Rich, Ring, useBuild, useLate, useShown } from '../components/ui';
import { IMG } from '../../assets/manifest';
import { REFILL_URL } from '../../deck/links';
import { qrMatrix, qrPath } from '../../deck/qr';
import type { TplProps } from '../SlideView';

type InsightP = { eyebrow?: string; title: string; lines?: string[]; foot?: string };

// ═════════════════ GroupBars — 전체 vs 18–34세 (1-2) ═════════════════
export function GroupBars({ props }: TplProps) {
  const p = props as {
    chartTitle: string;
    groups: [string, string];
    items: { label: string; a: number; b?: number }[];
    insight: InsightP;
  };
  const aOn = useLate(0);
  const bOn = useLate(1);
  const k = 0.8; // 100% 가 막대 칸 너비의 80% — 오른쪽에 숫자 자리
  return (
    <>
      <Header />
      <B n={0} i={1} className="glass gb-card" style={{ left: 120, top: 262, width: 1120, height: 720 }}>
        <div className="card-title">{p.chartTitle}</div>
        <div className="legend gb-legend">
          <span className="legend-item">
            <i style={{ background: 'var(--sage-dim)' }} />
            {p.groups[0]}
          </span>
          <span className={`legend-item ${bOn ? '' : 'off'}`}>
            <i style={{ background: 'var(--accent)' }} />
            {p.groups[1]}
          </span>
        </div>
        <div className="gb-rows">
          {p.items.map((it) => (
            <div className="gb-row" key={it.label}>
              <div className="gb-label">{it.label}</div>
              <div className="gb-bars">
                <div className="gb-bar">
                  <i style={{ width: aOn ? `${it.a * k}%` : 0 }} />
                  <span className="num">{it.a}%</span>
                </div>
                {it.b != null && (
                  <div className={`gb-bar b ${bOn ? 'on' : ''}`}>
                    <i style={{ width: bOn ? `${it.b * k}%` : 0 }} />
                    <span className="num">{it.b}%</span>
                    <em>+{it.b - it.a}%p</em>
                  </div>
                )}
              </div>
            </div>
          ))}
        </div>
      </B>
      <B n={2} i={0} from="right" className="side-col" style={{ left: 1276, top: 262, width: 524, height: 720 }}>
        <Insight {...p.insight} />
      </B>
    </>
  );
}

// ═════════════════ Concern — 10명 중 4명 픽토그램 + 66% 고리 (1-3) ═════════════════
function Person({ frac, i, on }: { frac: number; i: number; on: boolean }) {
  const d = 'M12 11a5 5 0 1 0 0-10 5 5 0 0 0 0 10Zm-9 21c0-8 3-17 9-17s9 9 9 17c0 2-2 3-4 3H7c-2 0-4-1-4-3Z';
  return (
    <span className="person">
      <svg viewBox="0 0 24 36" width={40} height={60}>
        <path d={d} fill="rgba(168,184,160,0.2)" />
      </svg>
      <svg
        viewBox="0 0 24 36"
        width={40}
        height={60}
        className="person-fill"
        style={{ clipPath: `inset(0 ${on ? (1 - frac) * 100 : 100}% 0 0)`, transitionDelay: `${i * 0.07}s` }}
      >
        <path d={d} fill="var(--accent)" />
      </svg>
    </span>
  );
}

export function Concern({ props }: TplProps) {
  const p = props as {
    chartTitle: string;
    concerns: { label: string; value: number }[];
    ring: { value: number; who: string; text: string };
    takeaway: string;
  };
  const on = useLate(0);
  const ringOn = useLate(1);
  const shown0 = useShown(0);
  const shown1 = useShown(1);
  return (
    <>
      <Header />
      <B n={0} i={1} className="glass cn-card" style={{ left: 120, top: 262, width: 1080, height: 720 }}>
        <div className="card-title">{p.chartTitle}</div>
        <div className="cn-rows">
          {p.concerns.map((c) => (
            <div className="cn-row" key={c.label}>
              <div className="cn-label">{c.label}</div>
              <div className="cn-people">
                {Array.from({ length: 10 }, (_, i) => (
                  <Person key={i} i={i} on={on} frac={Math.max(0, Math.min(1, c.value / 10 - i))} />
                ))}
              </div>
              <div className="cn-val">
                <CountUp value={c.value} active={shown0} suffix="%" />
              </div>
            </div>
          ))}
        </div>
        <B n={2} from="up" spotlight={false} className="cn-take">
          <span className="km-rule" />
          <span>
            <Rich>{p.takeaway}</Rich>
          </span>
        </B>
      </B>
      <B n={1} from="right" className="glass cn-ring" style={{ left: 1236, top: 262, width: 564, height: 720 }}>
        <div className="eyebrow">
          <b>New Solutions</b>
        </div>
        <Ring value={p.ring.value} on={ringOn} size={320} stroke={24}>
          <span className="cn-ring-val">
            <CountUp value={p.ring.value} active={shown1} suffix="%" />
          </span>
        </Ring>
        <div className="cn-ring-who">{p.ring.who}</div>
        <div className="cn-ring-text">
          <Rich>{p.ring.text}</Rich>
        </div>
      </B>
    </>
  );
}

// ═════════════════ Duo — 원료 관심 → 제품 수요 (1-4) ═════════════════
type DuoCard = { eyebrow: string; title: string; value: number; decimals?: number; prefix?: string; unit: string; delta?: string; sub: string; foot: string };
export function Duo({ props }: TplProps) {
  const p = props as { cards: [DuoCard, DuoCard]; link: string; takeaway: string };
  const s0 = useShown(0);
  const s1 = useShown(1);
  const arrow = useLate(2);
  const card = (c: DuoCard, on: boolean) => (
    <>
      <div className="eyebrow">
        <b>{c.eyebrow}</b>
      </div>
      <div className="duo-title">{c.title}</div>
      <div className="duo-value">
        <CountUp value={c.value} decimals={c.decimals ?? 0} prefix={c.prefix} active={on} duration={1.5} />
        <span className="duo-unit">{c.unit}</span>
        {c.delta && <span className="delta duo-delta">▲ {c.delta}</span>}
      </div>
      <div className="duo-sub">{c.sub}</div>
      <div className="caption duo-foot">{c.foot}</div>
    </>
  );
  return (
    <>
      <Header />
      <B n={0} i={1} from="left" className="glass duo-card" style={{ left: 120, top: 280, width: 740, height: 500 }}>
        {card(p.cards[0], s0)}
      </B>
      <div className={`duo-link ${arrow ? 'on' : ''}`} style={{ left: 860, top: 280, width: 200, height: 500 }}>
        <svg width={200} height={60} viewBox="0 0 200 60">
          <path d="M 14 30 H 172" pathLength={1} />
          <path d="M 152 12 L 180 30 L 152 48" pathLength={1} />
        </svg>
        <span>{p.link}</span>
      </div>
      <B n={1} from="right" className="glass duo-card hl" style={{ left: 1060, top: 280, width: 740, height: 500 }}>
        {card(p.cards[1], s1)}
      </B>
      <B n={2} from="up" className="glass duo-take" style={{ left: 120, top: 816, width: 1680, height: 150 }}>
        <span className="km-rule" />
        <span>
          <Rich>{p.takeaway}</Rich>
        </span>
      </B>
    </>
  );
}

// ═════════════════ Matrix — 비교표 (1-5, 3-8, 4-1, 4-6) ═════════════════
type MCol = { name: string; sub?: string; img?: keyof typeof IMG; color?: string; ours?: boolean; n?: number };
type MRow = { label: string; en?: string; n?: number; cells: (string | string[])[]; hlAt?: number };
export function Matrix({ props }: TplProps) {
  const p = props as {
    cols: MCol[];
    rows: MRow[];
    labelW?: number;
    /** 열 너비를 직접 정할 때 (grid-template-columns 값 전체) */
    gridCols?: string;
    /** 열 머리글을 큰 제목체 대신 작은 본문체로 (기준 이름이 긴 표) */
    plain?: boolean;
    imgH?: number;
    size?: 'sm' | 'lg';
    takeaway?: { n: number; eyebrow?: string; text: string };
  };
  const { build } = useBuild();
  const armed = useLate(0);
  const hlActive = p.rows.some((r) => r.hlAt != null && build >= r.hlAt);
  return (
    <>
      <Header />
      {/* 표는 남는 높이를 줄마다 고르게 나눠 갖는다 (머리글 줄은 그대로) */}
      <div
        className={`mx mx-${p.size ?? 'md'} ${p.plain ? 'mx-plain' : ''} ${p.takeaway ? 'has-take' : ''}`}
        style={{
          gridTemplateColumns: p.gridCols ?? `${p.labelW ?? 220}px repeat(${p.cols.length}, 1fr)`,
          gridTemplateRows: `max-content repeat(${p.rows.length}, auto)`,
        }}
      >
        <div className="mx-corner" />
        {p.cols.map((c, ci) => (
          <div
            key={c.name}
            className={`mx-head ${c.ours ? 'ours' : ''} ${armed && build >= (c.n ?? 0) ? 'on' : ''}`}
            style={{ transitionDelay: `${ci * 0.08}s` }}
          >
            {c.img && <img className="product" src={IMG[c.img]} alt="" style={{ height: p.imgH ?? 150 }} />}
            <div className="mx-name" style={{ color: c.color }}>
              {c.name}
            </div>
            {c.sub && <div className="mx-sub">{c.sub}</div>}
          </div>
        ))}
        {p.rows.map((r, ri) => {
          const rowOn = armed && build >= (r.n ?? 0);
          const hl = r.hlAt != null && build >= r.hlAt;
          const state = `${hl ? 'hl' : ''} ${hlActive && !hl ? 'dim' : ''}`;
          return (
            <Fragment key={r.label}>
              <div className={`mx-label ${rowOn ? 'on' : ''} ${state}`} style={{ transitionDelay: `${ri * 0.07}s` }}>
                {r.label}
                {r.en && <span className="mx-en">{r.en}</span>}
              </div>
              {r.cells.map((cell, ci) => {
                const col = p.cols[ci];
                const on = rowOn && build >= (col.n ?? 0);
                return (
                  <div
                    key={ci}
                    className={`mx-cell ${col.ours ? 'ours' : ''} ${ri === p.rows.length - 1 ? 'last' : ''} ${on ? 'on' : ''} ${state}`}
                    style={{ transitionDelay: `${ri * 0.07 + ci * 0.05}s` }}
                  >
                    {Array.isArray(cell) ? (
                      <ul>
                        {cell.map((t, k) => (
                          <li key={k}>
                            <Rich>{t}</Rich>
                          </li>
                        ))}
                      </ul>
                    ) : (
                      <span>
                        <Rich>{cell}</Rich>
                      </span>
                    )}
                  </div>
                );
              })}
            </Fragment>
          );
        })}
      </div>
      {p.takeaway && (
        <B n={p.takeaway.n} from="up" className="glass mx-take" style={{ left: 120, top: 846, width: 1680 }}>
          <div className="eyebrow">
            <b>{p.takeaway.eyebrow ?? 'Key Takeaway'}</b>
          </div>
          <p>
            <Rich>{p.takeaway.text}</Rich>
          </p>
        </B>
      )}
    </>
  );
}

// ═════════════════ Loop — 부산물 순환 고리 (2-4) ═════════════════
const LOOP = { cx: 640, cy: 640, r: 240 };
export function Loop({ props }: TplProps) {
  const p = props as {
    steps: [string, string, string, string];
    center: { value: number; decimals: number; unit: string; label: string; sub: string };
    photo: { img: keyof typeof IMG; caption: string };
    product: { img: keyof typeof IMG; caption: string };
    insight: InsightP;
  };
  const { build } = useBuild();
  const armed = useLate(0);
  const full = useShown(1);
  const { cx, cy, r } = LOOP;
  // 위(추출) → 오른쪽(남은 원물) → 아래(건조·분쇄) → 왼쪽(재투입) → 다시 위
  const pts = [
    { x: cx, y: cy - r },
    { x: cx + r, y: cy },
    { x: cx, y: cy + r },
    { x: cx - r, y: cy },
  ];
  const progress = !armed ? 0 : build >= 1 ? 1 : 0.25;
  const lit = (k: number) => armed && (build >= 1 || k <= 1);
  return (
    <>
      <Header />
      <svg className="loop-svg" width={1920} height={1080}>
        <circle cx={cx} cy={cy} r={r} className="loop-base" />
        <circle
          cx={cx}
          cy={cy}
          r={r}
          className="loop-light"
          pathLength={1}
          strokeDasharray="1 1"
          transform={`rotate(-90 ${cx} ${cy})`}
          style={{ strokeDashoffset: 1 - progress }}
        />
        {pts.map((q, k) => (
          <g key={k} className={`vein-node ${lit(k) ? 'on' : ''}`} transform={`translate(${q.x} ${q.y})`}>
            <circle r={30} className="node-halo" />
            <circle r={12} className="node-core" />
          </g>
        ))}
      </svg>
      <div className={`loop-step s0 ${lit(0) ? 'on' : ''}`} style={{ left: cx - 200, top: cy - r - 104, width: 400 }}>
        <i>01</i>
        {p.steps[0]}
      </div>
      <div className={`loop-step s1 ${lit(1) ? 'on' : ''}`} style={{ left: cx + r + 44, top: cy - 40, width: 230 }}>
        <i>02</i>
        {p.steps[1]}
      </div>
      <div className={`loop-step s2 ${lit(2) ? 'on' : ''}`} style={{ left: cx - 200, top: cy + r + 36, width: 400 }}>
        <i>03</i>
        {p.steps[2]}
      </div>
      <div className={`loop-step s3 ${lit(3) ? 'on' : ''}`} style={{ left: cx - r - 274, top: cy - 40, width: 230 }}>
        <i>04</i>
        {p.steps[3]}
      </div>
      <B n={1} from="scale" className="loop-center" style={{ left: cx - 190, top: cy - 120, width: 380 }}>
        <div className="loop-val">
          <CountUp value={p.center.value} decimals={p.center.decimals} active={full} duration={1.6} />
          <span>{p.center.unit}</span>
        </div>
        <div className="loop-label">{p.center.label}</div>
        <div className="caption">{p.center.sub}</div>
      </B>
      <B n={0} i={2} from="right" className="glass photo-card loop-photo" style={{ left: 1220, top: 262, width: 280, height: 380 }}>
        <img src={IMG[p.photo.img]} alt="" />
        <div className="photo-caption">{p.photo.caption}</div>
      </B>
      <B n={1} i={1} from="right" className="glass img-card loop-product" style={{ left: 1520, top: 262, width: 280, height: 380 }}>
        <div className="img-halo" />
        <img className="product" src={IMG[p.product.img]} alt="" style={{ height: 220 }} />
        <div className="img-caption">
          <span>{p.product.caption}</span>
        </div>
      </B>
      <B n={2} from="up" className="side-col" style={{ left: 1220, top: 664, width: 580, height: 318 }}>
        <Insight {...p.insight} />
      </B>
    </>
  );
}

// ═════════════════ TwoCol — 확보된 경쟁력 vs 보완 과제 (2-5) ═════════════════
type TCItem = { title: string; hint: string; ref?: string };
type TCSide = { eyebrow: string; title: string; items: TCItem[] };
export function TwoCol({ props }: TplProps) {
  const p = props as { left: TCSide; right: TCSide; bridge: { label: string; text: string } };
  const col = (s: TCSide, tone: 'have' | 'todo') => (
    <>
      <div className="eyebrow">
        <b>{s.eyebrow}</b>
      </div>
      <div className="tc-title">{s.title}</div>
      <div className="tc-items">
        {s.items.map((it, k) => (
          <div key={k} className={`glass tc-item ${tone}`}>
            <span className="tc-no en-serif">{tone === 'have' ? '✓' : `0${k + 1}`}</span>
            <div className="tc-body">
              <div className="tc-item-title">
                <span>
                  <Rich>{it.title}</Rich>
                </span>
                {it.ref && <RefChip id={it.ref} />}
              </div>
              <div className="tc-hint">{it.hint}</div>
            </div>
          </div>
        ))}
      </div>
    </>
  );
  return (
    <>
      <Header />
      <B n={0} i={1} from="left" className="tc-col" style={{ left: 120, top: 258, width: 820 }}>
        {col(p.left, 'have')}
      </B>
      <B n={1} from="right" className="tc-col" style={{ left: 980, top: 258, width: 820 }}>
        {col(p.right, 'todo')}
      </B>
      <B n={2} from="up" className="glass tc-bridge" style={{ left: 120, top: 872, width: 1680 }}>
        <span className="tc-bridge-label">{p.bridge.label}</span>
        <span>
          <Rich>{p.bridge.text}</Rich>
        </span>
        <span className="tc-bridge-arrow">→</span>
      </B>
    </>
  );
}

// ═════════════════ PriceLadder — 아베다 충성도 고리 + 가격 계단 (4-5) ═════════════════
export function PriceLadder({ props }: TplProps) {
  const p = props as {
    loyalty: { value: number; label: string; src: string; parts: { name: string; hint: string }[]; result: string };
    ladderTitle: string;
    steps: { img: keyof typeof IMG; h: number; size: string; price: string; perMl: number; role: string; lock?: boolean }[];
    lockNote: string;
  };
  const ringOn = useLate(0);
  const shown0 = useShown(0);
  const barsOn = useLate(2, 0.5);
  const maxPer = Math.max(...p.steps.map((s) => s.perMl));
  return (
    <>
      <Header />
      <B n={0} i={1} className="glass pl-loyal" style={{ left: 120, top: 262, width: 560, height: 720 }}>
        <div className="eyebrow">
          <b>Loyalty</b>&nbsp;&nbsp;고객 충성도 구조
        </div>
        <div className="pl-ring">
          <Ring value={p.loyalty.value} on={ringOn} size={236} stroke={20} color="var(--c-aveda)">
            <span className="pl-ring-val">
              <CountUp value={p.loyalty.value} active={shown0} suffix="%" />
            </span>
          </Ring>
          <div>
            <div className="pl-ring-label">{p.loyalty.label}</div>
            <div className="caption">{p.loyalty.src}</div>
          </div>
        </div>
        <B n={1} from="up" spotlight={false} className="pl-parts">
          {p.loyalty.parts.map((part, k) => (
            <Fragment key={part.name}>
              {k > 0 && <span className="pl-plus">+</span>}
              <div className="pl-part">
                <b className="en-serif">{part.name}</b>
                <span>{part.hint}</span>
              </div>
            </Fragment>
          ))}
          <div className="pl-result">
            <span className="km-rule" />
            {p.loyalty.result}
          </div>
        </B>
      </B>
      <B n={2} from="right" className="glass pl-ladder" style={{ left: 716, top: 262, width: 1084, height: 720 }}>
        <div className="card-title">{p.ladderTitle}</div>
        <div className="pl-steps">
          {p.steps.map((s, k) => (
            <div key={s.size} className={`pl-step ${s.lock ? 'lock' : ''}`}>
              <div className="pl-bottle">
                <img className="product" src={IMG[s.img]} alt="" style={{ height: s.h }} />
              </div>
              <div className="pl-role">{s.role}</div>
              <div className="pl-size en-serif">{s.size}</div>
              <div className="pl-price">{s.price}</div>
              <div className="pl-per">
                <span className="pl-per-cap">1ml당</span>
                <div className="pl-per-track">
                  <i style={{ width: barsOn ? `${(s.perMl / maxPer) * 100}%` : 0, transitionDelay: `${k * 0.15}s` }} />
                </div>
                <b className="num">{Math.round(s.perMl).toLocaleString('ko-KR')}원</b>
              </div>
            </div>
          ))}
        </div>
        <div className={`pl-lock ${barsOn ? 'on' : ''}`}>{p.lockNote}</div>
      </B>
    </>
  );
}

// ═════════════════ O2O — 팝업 리필 부스 → QR 쿠폰 → 정기구독 (5-1) ═════════════════
type Plan = { stage: string; no: string; title: string; en: string; goal: string; lines: string[]; img: keyof typeof IMG; cutout?: boolean; tag?: string };
function QrGlyph() {
  // 체험 페이지로 가는 실제 QR (작게 그린 것 — 청중이 찍는 큰 QR은 시연 화면 S18에 있다)
  const m = qrMatrix(REFILL_URL);
  return (
    <svg className="qr" viewBox={`-2 -2 ${m.length + 4} ${m.length + 4}`} width={112} height={112} shapeRendering="crispEdges">
      <path d={qrPath(m)} />
    </svg>
  );
}
export function O2O({ props }: TplProps) {
  const p = props as { quote: string; a: Plan; b: Plan; link: { title: string; lines: string[] } };
  // 1: 팝업 부스 · 2: 병의 QR + 정기구독
  const linkOn = useLate(2);
  const plan = (x: Plan) => (
    <>
      <div className={`o2o-visual ${x.cutout ? 'cutout' : ''}`}>
        <img src={IMG[x.img]} alt="" />
        <span className="o2o-stage">{x.stage}</span>
        {x.tag && <span className="o2o-tag">{x.tag}</span>}
      </div>
      <div className="o2o-body">
        <div className="o2o-head">
          <span className="o2o-no en-serif">{x.no}</span>
          <div>
            <div className="o2o-title">{x.title}</div>
            <div className="o2o-en">{x.en}</div>
          </div>
        </div>
        <div className="o2o-goal">
          <Rich>{x.goal}</Rich>
        </div>
        <ul className="o2o-lines">
          {x.lines.map((l, k) => (
            <li key={k}>
              <Rich>{l}</Rich>
            </li>
          ))}
        </ul>
      </div>
    </>
  );
  return (
    <>
      <Header />
      <B n={0} i={1} className="o2o-quote" style={{ left: 120, top: 234, width: 1680 }}>
        <span className="o2o-quote-cap">핵심 전략 방향</span>
        <p>
          <Rich>{p.quote}</Rich>
        </p>
      </B>
      <B n={1} from="left" className="glass o2o-card" style={{ left: 120, top: 400, width: 680, height: 582 }}>
        {plan(p.a)}
      </B>
      <B n={2} from="scale" className={`o2o-link ${linkOn ? 'on' : ''}`} style={{ left: 800, top: 400, width: 320, height: 582 }}>
        <svg className="o2o-arrow" width={320} height={40} viewBox="0 0 320 40">
          <path d="M 10 20 H 296" pathLength={1} />
          <path d="M 280 6 L 304 20 L 280 34" pathLength={1} />
        </svg>
        <QrGlyph />
        <div className="o2o-link-title">{p.link.title}</div>
        {p.link.lines.map((l, k) => (
          <div key={k} className="o2o-link-line">
            <Rich>{l}</Rich>
          </div>
        ))}
      </B>
      <B n={2} i={3} from="right" className="glass o2o-card" style={{ left: 1120, top: 400, width: 680, height: 582 }}>
        {plan(p.b)}
      </B>
    </>
  );
}

// ═════════════════ Roadmap — 4단계 일정 + 핵심 가정 (5-2) ═════════════════
export function Roadmap({ props }: TplProps) {
  const p = props as {
    items: { when: string; phase: string; lines: string[]; n: number }[];
    assumptions: { n: number; eyebrow?: [string, string]; items: { title: string; value: string; hint: string }[] };
  };
  const { build } = useBuild();
  const x0 = 310;
  const x1 = 1610;
  const xs = p.items.map((_, i) => x0 + ((x1 - x0) * i) / (p.items.length - 1));
  const last = p.items.reduce((acc, it, i) => (build >= it.n ? i : acc), -1);
  return (
    <>
      <Header />
      <div className="tl-track rm-track" style={{ left: x0, width: x1 - x0 }} />
      <div className="tl-progress rm-track" style={{ left: x0, width: last < 0 ? 0 : xs[last] - x0 }} />
      {p.items.map((it, i) => (
        <B key={it.when} n={it.n} className="rm-item" style={{ left: xs[i] - 190, top: 262, width: 380 }}>
          <div className="rm-when en-serif">{it.when}</div>
          <div className="tl-dot" />
          <div className="rm-phase">
            <span className="rm-no">{i + 1}</span>
            {it.phase}
          </div>
          <ul className="rm-lines">
            {it.lines.map((l) => (
              <li key={l}>{l}</li>
            ))}
          </ul>
        </B>
      ))}
      <B n={p.assumptions.n} from="up" className="rm-assume" style={{ left: 120, top: 668, width: 1680 }}>
        <div className="eyebrow">
          <b>{p.assumptions.eyebrow?.[0] ?? 'Assumptions'}</b>&nbsp;&nbsp;{p.assumptions.eyebrow?.[1] ?? '핵심 가정과 팝업에서 할 실험'}
        </div>
        <div className="rm-cards">
          {p.assumptions.items.map((a) => (
            <div key={a.title} className="glass rm-card">
              <div className="rm-card-title">{a.title}</div>
              <div className="rm-card-value">
                <Rich>{a.value}</Rich>
              </div>
              <div className="rm-card-hint">{a.hint}</div>
            </div>
          ))}
        </div>
      </B>
    </>
  );
}

// ═════════════════ Targets — KPI 현재 → 목표 + 위험 대응 (5-3) ═════════════════
type Kpi = { group: string; name: string; now?: number; nowText: string; target: number; targetText: string; max: number; effect: string; basis?: string; ref?: string };
export function Targets({ props }: TplProps) {
  const p = props as { kpis: Kpi[]; risks: { risk: string; detail: string; fix: string }[] };
  const on = useLate(1, 0.3);
  return (
    <>
      <Header />
      <div className="tg-kpis" style={{ left: 120, top: 250, width: 1680 }}>
        {p.kpis.map((k, i) => (
          <B key={k.name} n={1} i={i} from="up" className="glass tg-kpi">
            <div className="tg-group">{k.group}</div>
            <div className="tg-name">
              {k.name}
              {k.ref && <RefChip id={k.ref} />}
            </div>
            <div className="tg-values">
              <span className="tg-now">
                <em>현재</em>
                {k.nowText}
              </span>
              <span className="tg-arrow">→</span>
              <span className="tg-target">
                <em>목표</em>
                {k.targetText}
              </span>
            </div>
            <div className="tg-track">
              <i className="tg-fill" style={{ width: on ? `${(k.target / k.max) * 100}%` : k.now != null ? `${(k.now / k.max) * 100}%` : 0, transitionDelay: `${i * 0.12}s` }} />
              {k.now != null && <i className="tg-mark" style={{ left: `${(k.now / k.max) * 100}%` }} />}
            </div>
            <div className="tg-effect">{k.effect}</div>
            {k.basis && <div className="tg-basis">{k.basis}</div>}
          </B>
        ))}
      </div>
      <B n={2} from="up" className={`glass tg-risks ${p.risks.length > 3 ? 'dense' : ''}`} style={{ left: 120, top: 566, width: 1680, height: 414 }}>
        <div className="tg-risk-row head">
          <span>예상 위험</span>
          <span>세부 내용</span>
          <span>선제적 대응 방안</span>
        </div>
        {p.risks.map((r) => (
          <div key={r.risk} className="tg-risk-row">
            <b>{r.risk}</b>
            <span>{r.detail}</span>
            <span className="tg-fix">
              <Rich>{r.fix}</Rich>
            </span>
          </div>
        ))}
      </B>
    </>
  );
}
