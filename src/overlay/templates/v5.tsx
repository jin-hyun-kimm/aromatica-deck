// v5 — 발표 순서 재구성(문제 → 근거 → 해결전략 → 결과물 시연 → 한계와 개선)으로 새로 만든 화면
// Verdict(S02 결론 한 장) · Verify(S12 핵심 수치 검증) · Bench2(S14 벤치마킹) · Limits(S19 한계와 개선) · Demo(S18 QR 체험)
import { Fragment, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import gsap from 'gsap';
import { B, CountUp, Header, Rich, useBuild, useLate, useShown } from '../components/ui';
import { IMG } from '../../assets/manifest';
import calc from '../../deck/calc.json';
import { CALC_URL, REFILL_URL, short } from '../../deck/links';
import { qrMatrix, qrPath } from '../../deck/qr';
import { fx } from '../../engine/store';
import { goToChapter } from '../../engine/transitions';
import type { TplProps } from '../SlideView';

// ═════════════════ Verdict — 결론 한 장 (S02) ═════════════════
// 기본: 줄이 클릭마다 한 줄씩. toc 모드(S02 목차): 챕터 다섯 줄이 한꺼번에 차례로 나타나고, 누르면 그 챕터로 간다.
export function Verdict({ props }: TplProps) {
  const p = props as {
    rows: { tag: string; text: string; chapter?: number }[];
    stages?: { no: string; label: string; chapter: number }[];
    /** 목차 모드: 줄마다 챕터 번호를 달고 한꺼번에 차례로 나타나며, 누르면 그 챕터로 간다 */
    toc?: boolean;
    footer?: string;
  };
  const { build, slide } = useBuild();
  const armed = useLate(0);
  const last = slide.builds;
  return (
    <>
      <Header />
      <div className={`vd-rows ${p.toc ? 'vd-toc' : ''}`} style={{ left: 120, top: 262, width: 1250 }}>
        {p.rows.map((r, k) => {
          if (p.toc)
            return (
              <button
                key={r.tag}
                type="button"
                data-interactive
                className={`vd-row ${armed ? 'on' : ''}`}
                style={{ transitionDelay: armed ? `${k * 0.09}s` : '0s' }}
                onClick={(e) => {
                  e.stopPropagation();
                  if (r.chapter != null) goToChapter(r.chapter);
                }}
              >
                <span className="vd-no en-serif">{String(r.chapter ?? k + 1).padStart(2, '0')}</span>
                <span className="vd-tag">{r.tag}</span>
                <p>
                  <Rich>{r.text}</Rich>
                </p>
              </button>
            );
          const state = build >= last ? '' : build === k ? 'focus' : build > k ? 'receded' : '';
          return (
            <div key={r.tag} className={`vd-row ${armed && build >= k ? 'on' : ''} ${state}`}>
              <span className="vd-tag">{r.tag}</span>
              <p>
                <Rich>{r.text}</Rich>
              </p>
            </div>
          );
        })}
      </div>
      {p.footer && (
        <B n={0} i={7} from="up" spotlight={false} className="vd-footer" style={{ left: 120, top: 900, width: 1250 }}>
          <Rich>{p.footer}</Rich>
        </B>
      )}
      {p.stages && (
        <B n={0} i={7} from="up" spotlight={false} className="vd-stages" style={{ left: 120, top: 896, width: 1250 }}>
          <span className="vd-stages-cap">발표 순서</span>
          {p.stages.map((s, k) => (
            <Fragment key={s.no}>
              {k > 0 && <i className="vd-stage-arrow">→</i>}
              <button
                className="vd-stage"
                data-interactive
                onClick={(e) => {
                  e.stopPropagation();
                  goToChapter(s.chapter);
                }}
              >
                <b className="en-serif">{s.no}</b>
                {s.label}
              </button>
            </Fragment>
          ))}
        </B>
      )}
    </>
  );
}

// ═════════════════ Verify — 핵심 수치 검증 (S12) ═════════════════
// 표의 4건과 오른쪽 집계는 계산표(scripts/calc.mjs → src/deck/calc.json)에서 그대로 읽는다. 화면에 따로 적지 않는다.
type CalcRow = { id: string; screen: string; label: string; shown: string; formula: string; recalc: string; source: string; result: string; note?: string; headline?: boolean };
const CALC = calc as { generatedAt: string; summary: { match: number; mismatch: number; check: number; total: number }; rows: CalcRow[] };

export function Verify({ props }: TplProps) {
  const p = props as { note: string };
  const rows = CALC.rows.filter((r) => r.headline).slice(0, 4);
  const armed = useLate(0);
  const sumOn = useShown(1);
  const { summary } = CALC;
  // 화면에는 공개 주소를 적고, 누르면 지금 띄운 사이트의 계산표가 열린다 (로컬에서도 동작)
  const href = useMemo(() => new URL('calc/index.html', document.baseURI).href, []);
  return (
    <>
      <Header />
      <B n={0} i={1} className="glass vf-table" style={{ left: 120, top: 262, width: 1180, height: 700 }}>
        <div className="vf-row head">
          <span>화면 수치</span>
          <span>다시 계산</span>
          <span>원문 위치</span>
          <span>결과</span>
        </div>
        {rows.map((r, k) => (
          <div key={r.id} className={`vf-row ${armed ? 'on' : ''}`} style={{ transitionDelay: `${0.15 + k * 0.12}s` }}>
            <span className="vf-fig">
              <em>{r.label}</em>
              <b className="num">{r.shown}</b>
            </span>
            <span className="vf-calc">
              <span className="num">{r.formula}</span>
              <b className="num">= {r.recalc}</b>
            </span>
            <span className="vf-src">{r.source}</span>
            <span className={`vf-res ${r.result === '일치' ? 'ok' : 'warn'}`}>{r.result}</span>
          </div>
        ))}
      </B>
      <B n={1} from="right" className="glass vf-sum" style={{ left: 1336, top: 262, width: 464, height: 700 }}>
        <div className="eyebrow">
          <b>Recalculated</b>
        </div>
        <div className="vf-sum-title">
          계산표 전체 <b className="num">{summary.total}</b>건
        </div>
        <div className="vf-counts">
          <div className="vf-count ok">
            <CountUp value={summary.match} active={sumOn} />
            <span>일치</span>
          </div>
          <div className={`vf-count ${summary.mismatch ? 'bad' : 'zero'}`}>
            <CountUp value={summary.mismatch} active={sumOn} />
            <span>불일치</span>
          </div>
          <div className={`vf-count ${summary.check ? 'warn' : 'zero'}`}>
            <CountUp value={summary.check} active={sumOn} />
            <span>확인 필요</span>
          </div>
        </div>
        <p className="vf-note">
          <Rich>{p.note}</Rich>
        </p>
        <a className="vf-link" data-interactive href={href} target="_blank" rel="noopener noreferrer" onClick={(e) => e.stopPropagation()}>
          <span>계산표</span>
          {short(CALC_URL)}
        </a>
      </B>
    </>
  );
}

// ═════════════════ Bench2 — 벤치마킹: 두 브랜드에서 가져온 것 (S14) ═════════════════
type BenchCard = {
  brand: 'aveda' | 'dalba';
  name: string;
  product: string;
  img: keyof typeof IMG;
  facts: { big: string; text: string }[];
  take: { label: string; text: string };
};
export function Bench2({ props }: TplProps) {
  const p = props as { cards: [BenchCard, BenchCard]; bottom: string };
  const card = (c: BenchCard) => {
    const color = c.brand === 'aveda' ? 'var(--c-aveda)' : 'var(--c-dalba)';
    return (
      <>
        <div className="b2-visual" style={{ ['--brand' as string]: color }}>
          <img className="product" src={IMG[c.img]} alt="" />
        </div>
        <div className="b2-body">
          <div className="b2-name en-serif" style={{ color }}>
            {c.name}
          </div>
          <div className="b2-product">{c.product}</div>
          <ul className="b2-facts">
            {c.facts.map((f) => (
              <li key={f.big}>
                <b className="num">{f.big}</b>
                <span>
                  <Rich>{f.text}</Rich>
                </span>
              </li>
            ))}
          </ul>
          <div className="b2-take">
            <span>{c.take.label}</span>
            <strong>
              <Rich>{c.take.text}</Rich>
            </strong>
          </div>
        </div>
      </>
    );
  };
  return (
    <>
      <Header />
      <B n={0} i={1} from="left" className="glass b2-card" style={{ left: 120, top: 258, width: 824, height: 566 }}>
        {card(p.cards[0])}
      </B>
      <B n={1} from="right" className="glass b2-card" style={{ left: 976, top: 258, width: 824, height: 566 }}>
        {card(p.cards[1])}
      </B>
      <B n={2} from="up" className="glass duo-take b2-bottom" style={{ left: 120, top: 848, width: 1680, height: 116 }}>
        <span className="km-rule" />
        <span>
          <Rich>{p.bottom}</Rich>
        </span>
      </B>
    </>
  );
}

// ═════════════════ Limits — 한계와 개선 (S19) ═════════════════
export function Limits({ props }: TplProps) {
  const p = props as { rows: { limit: string; fix: string }[] };
  const armed = useLate(0);
  const fixOn = useLate(1);
  return (
    <>
      <Header />
      <div className="lm" style={{ left: 120, top: 250, width: 1680, height: 716 }}>
        <div className="lm-head">
          <span>
            <b>Limits</b>&nbsp;&nbsp;이 분석의 한계
          </span>
          <i />
          <span>
            <b>Next</b>&nbsp;&nbsp;다음에 할 일
          </span>
        </div>
        {p.rows.map((r, k) => (
          <div key={k} className="lm-row">
            <div className={`glass lm-cell ${armed ? 'on' : ''}`} style={{ transitionDelay: `${0.1 + k * 0.08}s` }}>
              <span className="lm-no en-serif">{k + 1}</span>
              <p>
                <Rich>{r.limit}</Rich>
              </p>
            </div>
            <i className={`lm-arrow ${fixOn ? 'on' : ''}`} style={{ transitionDelay: `${k * 0.08}s` }}>
              →
            </i>
            <div className={`glass lm-cell fix ${fixOn ? 'on' : ''}`} style={{ transitionDelay: `${0.05 + k * 0.08}s` }}>
              <p>
                <Rich>{r.fix}</Rich>
              </p>
            </div>
          </div>
        ))}
      </div>
    </>
  );
}

// ═════════════════ Demo — 결과물 시연: 병의 QR → 휴대폰 체험 → 본사가 보는 화면 (S18) ═════════════════
// 단계: 0 3D 병이 돌고 뒷면 QR로 다가감 · 1 QR이 떨어져 나와 평면 카드로 · 2 QR(왼쪽) + 휴대폰이 6단계를 자동으로 · 3 본사가 보는 화면(예시)
// 3D 위의 QR은 연출용이고, 청중이 찍는 것은 평면 카드다 (흰 바탕·검정·사방 여백, 2단계까지 화면 높이의 절반 이상).
const QR_BASE = 620; // 평면 QR 카드의 기준 한 변 (스테이지 px)
const QR_POSE: Record<number, [number, number, number]> = {
  1: [650, 244, 1], // 가운데 크게
  2: [120, 258, 560 / QR_BASE], // 왼쪽 — 560px, 화면 높이의 절반 이상
  3: [120, 258, 320 / QR_BASE], // 본사 화면 옆에 작게 (늦게 찍는 사람용)
};
const QUIET = 4; // 사방 여백 (모듈 수, QR 규격)

// 체험 페이지(Refill.tsx)의 화면 이름 → 설계도의 6단계
const STAGE_OF: Record<string, number> = { enter: 0, concern: 1, scalp: 1, using: 1, routine: 2, cycle: 3, offer: 4, done: 5 };

type Hq = {
  funnel: { label: string; value: number }[];
  offers: { label: string; rate: number; hint: string }[];
  summary: { label: string; value: string; hint: string }[];
  logs: string[];
};

export function Demo({ props }: TplProps) {
  const p = props as { lead: string; scan: string; steps: { name: string; hint: string }[]; hq: Hq };
  const { build, delay } = useBuild();
  const wrap = useRef<HTMLDivElement>(null);
  const prev = useRef<number | null>(null);
  const frame = useRef<HTMLIFrameElement>(null);
  const [stage, setStage] = useState(0);
  const m = useMemo(() => qrMatrix(REFILL_URL), []);
  const path = useMemo(() => qrPath(m), [m]);
  const src = useMemo(() => new URL('refill/?demo=1', document.baseURI).href, []);

  // 평면 QR 카드: 3D 병의 QR 자리에서 떨어져 나와 단계마다 정해진 자리로 간다
  useLayoutEffect(() => {
    const el = wrap.current!;
    const was = prev.current;
    prev.current = build;
    gsap.killTweensOf(el);
    if (build === 0) {
      if (was === null) gsap.set(el, { autoAlpha: 0 });
      else gsap.to(el, { autoAlpha: 0, duration: 0.3, ease: 'power2.in' });
      return;
    }
    const [x, y, s] = QR_POSE[Math.min(build, 3)];
    if (was === null) {
      // 뒤 화면에서 돌아왔거나 새로고침: 제자리에서 바로 나타난다
      gsap.set(el, { x, y, scale: s, autoAlpha: 0 });
      gsap.to(el, { autoAlpha: 1, duration: 0.5, delay: delay + 0.2 });
      return;
    }
    if (was === 0) {
      const root = el.closest('.overlay-root') as HTMLElement | null;
      const r = root?.getBoundingClientRect();
      const k = r ? r.width / 1920 || 1 : 1;
      if (r && fx.qr.seen) {
        const size = (fx.qr.s * window.innerHeight) / k;
        const cx = (fx.qr.x * window.innerWidth - r.left) / k;
        const cy = (fx.qr.y * window.innerHeight - r.top) / k;
        gsap.set(el, { x: cx - size / 2, y: cy - size / 2, scale: size / QR_BASE, autoAlpha: 1 });
      } else gsap.set(el, { x: x + QR_BASE * 0.2, y: y + QR_BASE * 0.2, scale: s * 0.6, autoAlpha: 0 });
      gsap.to(el, { x, y, scale: s, autoAlpha: 1, duration: 1.1, ease: 'expo.inOut' });
      return;
    }
    gsap.to(el, { x, y, scale: s, autoAlpha: 1, duration: 0.9, ease: 'expo.inOut' });
  }, [build]);

  // 휴대폰 화면(체험 페이지를 그대로 띄운 iframe): 2단계에 들어오면 처음부터 자동으로 넘어가고, 벗어나면 처음으로 돌아간다
  const want = build === 2 ? 'play' : 'reset';
  const wantRef = useRef(want);
  const send = (cmd: string) => frame.current?.contentWindow?.postMessage({ source: 'aromatica-deck', cmd }, location.origin);
  useEffect(() => {
    const onMsg = (e: MessageEvent) => {
      if (e.origin !== location.origin || e.source !== frame.current?.contentWindow) return;
      const d = e.data as { source?: string; ready?: boolean; step?: string } | null;
      if (!d || d.source !== 'refill-demo') return;
      if (d.ready) send(wantRef.current);
      if (d.step && d.step in STAGE_OF) setStage(STAGE_OF[d.step]);
    };
    window.addEventListener('message', onMsg);
    return () => window.removeEventListener('message', onMsg);
  }, []);
  useEffect(() => {
    wantRef.current = want;
    send(want);
  }, [want]);

  const hq = p.hq;
  const fmax = Math.max(...hq.funnel.map((f) => f.value));
  const omax = Math.max(...hq.offers.map((o) => o.rate));
  return (
    <>
      <Header />

      {/* 0: 병에 붙은 QR */}
      <div className={`dm-lead ${build === 0 ? 'on' : ''}`} style={{ left: 120, top: 400, width: 400 }}>
        <span className="km-rule" />
        <p>
          <Rich>{p.lead}</Rich>
        </p>
      </div>

      {/* 1~: 평면 QR 카드 */}
      <div ref={wrap} className="dm-qrwrap" style={{ width: QR_BASE }}>
        <div className="dm-qr">
          <svg viewBox={`0 0 ${m.length + QUIET * 2} ${m.length + QUIET * 2}`} shapeRendering="crispEdges" role="img" aria-label={`QR 코드: ${short(REFILL_URL)}`}>
            <path d={path} transform={`translate(${QUIET} ${QUIET})`} />
          </svg>
        </div>
        <div className="dm-qrcap">
          <b>{p.scan}</b>
          <span>{short(REFILL_URL)}</span>
        </div>
      </div>

      {/* 2: 휴대폰 + 6단계 */}
      <div className={`dm-phone ${build === 2 ? 'on' : ''}`} style={{ left: 800, top: 232 }}>
        <div className="dm-phone-screen">
          <iframe ref={frame} src={src} title="체험 페이지 미리보기" tabIndex={-1} inert aria-hidden="true" />
        </div>
      </div>
      <div className={`dm-steps ${build === 2 ? 'on' : ''}`} style={{ left: 1260, top: 258, width: 540 }}>
        <div className="eyebrow">
          <b>90 sec</b>&nbsp;&nbsp;체험 흐름
        </div>
        <ol>
          {p.steps.map((s, k) => (
            <li key={s.name} className={k === stage ? 'cur' : k < stage ? 'done' : ''}>
              <i>{k + 1}</i>
              <div>
                <b>{s.name}</b>
                <span>{s.hint}</span>
              </div>
            </li>
          ))}
        </ol>
      </div>

      {/* 3: 본사가 보는 화면 (예시 데이터) */}
      <div className={`dm-log ${build === 3 ? 'on' : ''}`} style={{ left: 120, top: 676, width: 330 }}>
        <div className="dm-log-title">병 번호마다 쌓이는 것</div>
        <ul>
          {hq.logs.map((l) => (
            <li key={l}>{l}</li>
          ))}
        </ul>
      </div>
      <div className={`glass dm-hq ${build === 3 ? 'on' : ''}`} style={{ left: 500, top: 250, width: 1300, height: 716 }}>
        <div className="dm-hq-top">
          <div className="dm-hq-title">
            <i />
            <i />
            <i />
            <b>Refill Bar · New York</b>
            <span>본사가 보는 화면</span>
          </div>
          <span className="dm-hq-badge">예시 데이터 · 실제 집계가 아닙니다</span>
        </div>
        <div className="dm-hq-grid">
          <section className="dm-hq-card funnel">
            <h4>단계별 인원</h4>
            {hq.funnel.map((f, k) => (
              <div key={f.label} className="dm-bar">
                <span>{f.label}</span>
                <div className="dm-track">
                  <i className={k === hq.funnel.length - 1 ? 'acc' : ''} style={{ width: build === 3 ? `${(f.value / fmax) * 100}%` : 0, transitionDelay: `${0.25 + k * 0.1}s` }} />
                </div>
                <b className="num">{f.value.toLocaleString('ko-KR')}</b>
              </div>
            ))}
          </section>
          <section className="dm-hq-card">
            <h4>혜택별 구독 전환율</h4>
            {hq.offers.map((o, k) => (
              <div key={o.label} className="dm-offer">
                <div className="dm-offer-head">
                  <span>{o.label}</span>
                  <b className="num">{o.rate.toFixed(1)}%</b>
                </div>
                <div className="dm-track">
                  <i className={o.rate === omax ? 'acc' : ''} style={{ width: build === 3 ? `${(o.rate / (omax * 1.15)) * 100}%` : 0, transitionDelay: `${0.5 + k * 0.12}s` }} />
                </div>
                <em>{o.hint}</em>
              </div>
            ))}
          </section>
          <section className="dm-hq-card sum">
            <h4>팝업 1회 비용과 구독자</h4>
            {hq.summary.map((s) => (
              <div key={s.label} className="dm-sum">
                <span>{s.label}</span>
                <b className="num">{s.value}</b>
                <em>{s.hint}</em>
              </div>
            ))}
          </section>
        </div>
      </div>
    </>
  );
}
