// 템플릿 공통 부품: 빌드 리빌, 글자 리빌, 카운트업, 플레이스홀더, 배지, 마키, 헤더
import { createContext, Fragment, useContext, useEffect, useLayoutEffect, useRef, useState, type CSSProperties, type ReactNode } from 'react';
import gsap from 'gsap';
import type { Slide } from '../../deck/types';
import { chapters } from '../../deck/slides';
import { goToId } from '../../engine/transitions';
import { IMG, LINEUP } from '../../assets/manifest';

// ───────────────── 빌드 컨텍스트 ─────────────────
type BuildCtx = { build: number; delay: number; slide: Slide };
export const BuildContext = createContext<BuildCtx>(null as unknown as BuildCtx);
export const useBuild = () => useContext(BuildContext);

const OFFSETS = {
  up: { y: 30 },
  down: { y: -30 },
  left: { x: -40 },
  right: { x: 40 },
  scale: { scale: 0.94 },
  none: {},
} as const;

/**
 * 빌드 단계 n 이상일 때 보이는 블록 (§4.2 — 요소 하나 등장 0.6s, 되돌리기 0.3s)
 * n=0 은 슬라이드 진입과 함께 i 순서로 등장.
 */
export function B({
  n = 0,
  i = 0,
  from = 'up',
  spotlight = true,
  plain = false,
  className,
  style,
  children,
}: {
  n?: number;
  i?: number;
  from?: keyof typeof OFFSETS;
  /** true면 흐림·이동 없이 바로 나타난다 */
  plain?: boolean;
  /** false면 스포트라이트(앞 단계 물러남) 대상에서 뺀다 */
  spotlight?: boolean;
  className?: string;
  style?: CSSProperties;
  children?: ReactNode;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const { build, delay, slide } = useBuild();
  const visible = build >= n;
  const first = useRef(true);
  // 스포트라이트 빌드: 방금 나온 단계만 또렷하게, 앞 단계는 한 발 물러난다.
  // 마지막 단계에서는 모두 다시 밝아져 전체 그림이 보인다 (빌드 1개짜리 슬라이드는 해당 없음).
  const receded = spotlight && n >= 1 && n < build && build < slide.builds;
  const focused = spotlight && n >= 1 && n === build && slide.builds >= 2;
  const rest = receded ? 0.5 : 1;

  useLayoutEffect(() => {
    const el = ref.current!;
    if (plain) {
      gsap.set(el, { autoAlpha: 0 });
      if (visible) gsap.to(el, { autoAlpha: rest, duration: 0.2, ease: 'none', delay });
      return () => {
        gsap.killTweensOf(el);
      };
    }
    gsap.set(el, { autoAlpha: 0, filter: 'blur(8px)', ...OFFSETS[from] });
    if (visible) {
      gsap.to(el, {
        autoAlpha: rest,
        x: 0,
        y: 0,
        scale: 1,
        filter: 'blur(0px)',
        duration: 0.9,
        ease: 'expo.out',
        delay: delay + (n === 0 ? 0.12 + i * 0.08 : 0.25 + n * 0.07 + i * 0.05),
      });
    }
    return () => {
      gsap.killTweensOf(el);
    };
  }, []);

  useEffect(() => {
    if (first.current) {
      first.current = false;
      return;
    }
    const el = ref.current!;
    gsap.killTweensOf(el);
    if (plain) {
      gsap.to(el, { autoAlpha: visible ? rest : 0, duration: 0.2, ease: 'none' });
      return;
    }
    if (visible)
      gsap.to(el, { autoAlpha: rest, x: 0, y: 0, scale: receded ? 0.985 : 1, filter: 'blur(0px)', duration: 0.7, ease: 'expo.out', delay: receded ? 0 : i * 0.07 });
    else gsap.to(el, { autoAlpha: 0, filter: 'blur(6px)', ...OFFSETS[from], duration: 0.3, ease: 'power2.in' });
  }, [visible, receded]);

  return (
    <div ref={ref} className={`${className ?? ''}${focused ? ' b-focus' : ''}${receded ? ' b-receded' : ''}`} style={style}>
      {children}
    </div>
  );
}

/** 현재 빌드 기준으로 n 단계가 보이는지 (차트처럼 직접 애니메이션하는 요소용) */
export const useShown = (n: number) => useBuild().build >= n;

// ───────────────── 글자 단위 리빌 (§8 Title/KeyMessage) ─────────────────
const isPlaceholder = (t: string) => /^\[[\s\S]*\]$/.test(t.trim());

/** '**강조**' → 강조색, '\n' → 줄바꿈, '[ ... ]' → 플레이스홀더 스타일 */
export function Split({
  text,
  className,
  delay = 0,
  stagger = 0.03,
  active = true,
}: {
  text: string;
  className?: string;
  delay?: number;
  stagger?: number;
  active?: boolean;
}) {
  const ref = useRef<HTMLSpanElement>(null);
  const ctx = useBuild();
  const first = useRef(true);

  useLayoutEffect(() => {
    const chars = ref.current!.querySelectorAll('.ch');
    gsap.set(chars, { yPercent: 55, autoAlpha: 0, filter: 'blur(8px)' });
    if (active)
      gsap.to(chars, {
        yPercent: 0,
        autoAlpha: 1,
        filter: 'blur(0px)',
        duration: 0.95,
        ease: 'expo.out',
        stagger,
        delay: (ctx?.delay ?? 0) + delay,
      });
    return () => {
      gsap.killTweensOf(chars);
    };
  }, [text]);

  useEffect(() => {
    if (first.current) {
      first.current = false;
      return;
    }
    const chars = ref.current!.querySelectorAll('.ch');
    gsap.killTweensOf(chars);
    if (active)
      gsap.to(chars, { yPercent: 0, autoAlpha: 1, filter: 'blur(0px)', duration: 0.8, ease: 'expo.out', stagger: stagger * 0.8 });
    else gsap.to(chars, { autoAlpha: 0, duration: 0.3, ease: 'power2.in' });
  }, [active]);

  const ph = isPlaceholder(text);
  const lines = text.split('\n');
  return (
    <span ref={ref} className={`split ${ph ? 'pht' : ''} ${className ?? ''}`}>
      {lines.map((line, li) => (
        <span className="line" key={li}>
          {line
            .split(/(\*\*[^*]+\*\*)/)
            .filter(Boolean)
            .map((tok, ti) => {
              const acc = tok.startsWith('**');
              const content = acc ? tok.slice(2, -2) : tok;
              const words = content.split(' ');
              return (
                <span key={ti} className={acc ? 'acc' : undefined}>
                  {words.map((w, wi) => (
                    <span key={wi}>
                      {w && (
                        <span className="w">
                          {Array.from(w).map((c, ci) => (
                            <span className="ch" key={ci}>
                              {c}
                            </span>
                          ))}
                        </span>
                      )}
                      {wi < words.length - 1 ? ' ' : ''}
                    </span>
                  ))}
                </span>
              );
            })}
        </span>
      ))}
    </span>
  );
}

/** 텍스트가 '[ ... ]' 이면 플레이스홀더 스타일 */
export function Txt({ children, className }: { children: string; className?: string }) {
  return <span className={`${isPlaceholder(children) ? 'pht' : ''} ${className ?? ''}`}>{children}</span>;
}

// ───────────────── 숫자 카운트업 (§9.6 1.2s power2.out) ─────────────────
export function CountUp({
  value,
  decimals = 0,
  prefix = '',
  suffix = '',
  active = true,
  duration = 1.2,
  still = false,
  className,
}: {
  value: number;
  decimals?: number;
  prefix?: string;
  suffix?: string;
  active?: boolean;
  duration?: number;
  /** true면 세지 않고 처음부터 최종 값을 보여 준다 */
  still?: boolean;
  className?: string;
}) {
  const ref = useRef<HTMLSpanElement>(null);
  const ctx = useBuild();
  const fmt = (v: number) =>
    prefix + v.toLocaleString('ko-KR', { minimumFractionDigits: decimals, maximumFractionDigits: decimals }) + suffix;
  useEffect(() => {
    const el = ref.current!;
    if (!active) {
      el.textContent = fmt(0);
      return;
    }
    if (still) {
      el.textContent = fmt(value);
      return;
    }
    const o = { v: 0 };
    const t = gsap.to(o, {
      v: value,
      duration,
      ease: 'power2.out',
      delay: (ctx?.delay ?? 0) * 0.6 + 0.15,
      onUpdate: () => {
        el.textContent = fmt(o.v);
      },
    });
    return () => {
      t.kill();
    };
  }, [active, value, still]);
  return (
    <span ref={ref} className={`num ${className ?? ''}`}>
      {fmt(0)}
    </span>
  );
}

// ───────────────── 플레이스홀더 (§8.1) ─────────────────
export function PH({
  label,
  hint,
  later,
  className,
  style,
  children,
}: {
  label?: string;
  hint?: string;
  later?: boolean;
  className?: string;
  style?: CSSProperties;
  children?: ReactNode;
}) {
  return (
    <div className={`ph ${className ?? ''}`} style={style}>
      <span className={`ph-tag ${later ? 'later' : ''}`}>{later ? '회의 후 결정' : '내용 들어갈 자리'}</span>
      {label && <div className="ph-label">{label}</div>}
      {hint && <div className="ph-hint">{hint}</div>}
      {children}
    </div>
  );
}

export const ExBadge = () => <span className="ex-badge">예시 데이터</span>;

export function LaterBanner({ hint }: { hint: string }) {
  return (
    <div className="later-banner">
      <span className="ph-tag later">회의 후 결정</span>
      <span className="later-hint">들어가면 좋은 것 — {hint}</span>
    </div>
  );
}

// ───────────────── 마키 ─────────────────
export function Marquee({
  items,
  className,
  style,
  duration = 46,
}: {
  items: string[];
  className?: string;
  style?: CSSProperties;
  duration?: number;
}) {
  const row = items.map((t, i) => (
    <span key={i}>
      {t}
      <span className="mq-dot"> ✦ </span>
    </span>
  ));
  return (
    <div className={`marquee ${className ?? ''}`} style={style}>
      <div className="marquee-track" style={{ ['--dur' as string]: `${duration}s` }}>
        {row}
        {row}
      </div>
    </div>
  );
}

// ───────────────── 슬라이드 헤더 (eyebrow + 제목) ─────────────────
export function Header({ right, title }: { right?: ReactNode; title?: string }) {
  const { slide } = useBuild();
  const ch = chapters[slide.chapter];
  const appendix = slide.id.startsWith('A');
  return (
    <header className="hdr">
      <div>
        <B n={0} i={0}>
          <div className="eyebrow">
            {appendix ? (
              <>
                <b>Appendix</b>&nbsp;&nbsp;부록 &nbsp;·&nbsp; {slide.id}
              </>
            ) : (
              <>
                <b>{ch.no}</b>&nbsp;&nbsp;{ch.title} &nbsp;·&nbsp; {slide.id}
              </>
            )}
          </div>
        </B>
        <h2 className="h2 hdr-title">
          <Split text={title ?? slide.title} delay={0.08} stagger={0.022} />
        </h2>
      </div>
      {right}
    </header>
  );
}

// ───────────────── v4 공통 부품 ─────────────────
/** '**강조**' 를 강조색 굵은 글씨로 */
export function Rich({ children }: { children: string }) {
  return (
    <>
      {children
        .split(/(\*\*[^*]+\*\*)/)
        .filter(Boolean)
        .map((t, i) =>
          t.startsWith('**') ? (
            <b key={i} className="acc">
              {t.slice(2, -2)}
            </b>
          ) : (
            <Fragment key={i}>
              {t.split('\n').map((line, j) => (
                <Fragment key={j}>
                  {j > 0 && <br />}
                  {line}
                </Fragment>
              ))}
            </Fragment>
          ),
        )}
    </>
  );
}

/**
 * 빌드 n 이 보이고, 화면 전환이 끝난 뒤에 true 가 된다.
 * CSS transition 으로 자라는 막대·고리처럼 "처음 그려질 때도 0에서 출발해야 하는" 요소에 쓴다.
 */
export function useLate(n = 0, extra = 0) {
  const { build, delay } = useBuild();
  const shown = build >= n;
  const [on, setOn] = useState(false);
  const first = useRef(true);
  useEffect(() => {
    const wait = first.current ? delay + 0.45 + extra : 0.08 + extra;
    first.current = false;
    if (!shown) {
      setOn(false);
      return;
    }
    const t = setTimeout(() => setOn(true), wait * 1000);
    return () => clearTimeout(t);
  }, [shown]);
  return on;
}

/** 해석 카드 (예전의 "내용 들어갈 자리"를 대신한다) */
export function Insight({ eyebrow = 'Insight', title, lines, foot }: { eyebrow?: string; title: string; lines?: string[]; foot?: string }) {
  return (
    <div className="glass insight">
      <div className="eyebrow">
        <b>{eyebrow}</b>
      </div>
      <div className="insight-title">
        <Rich>{title}</Rich>
      </div>
      {lines && (
        <ul className="insight-lines">
          {lines.map((l, i) => (
            <li key={i}>
              <Rich>{l}</Rich>
            </li>
          ))}
        </ul>
      )}
      {foot && <div className="caption insight-foot">{foot}</div>}
    </div>
  );
}

/** 비율 고리. on 이 되면 0에서 value% 까지 채워진다 */
export function Ring({
  value,
  on,
  size = 220,
  stroke = 18,
  color = 'var(--accent)',
  still = false,
  children,
}: {
  value: number;
  on: boolean;
  still?: boolean;
  size?: number;
  stroke?: number;
  color?: string;
  children?: ReactNode;
}) {
  const r = (size - stroke) / 2;
  const c = 2 * Math.PI * r;
  return (
    <div className="ring" style={{ width: size, height: size }}>
      <svg width={size} height={size}>
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke="rgba(168,184,160,0.16)" strokeWidth={stroke} />
        <circle
          cx={size / 2}
          cy={size / 2}
          r={r}
          fill="none"
          stroke={color}
          strokeWidth={stroke}
          strokeLinecap="round"
          strokeDasharray={c}
          transform={`rotate(-90 ${size / 2} ${size / 2})`}
          style={{ strokeDashoffset: on ? c * (1 - value / 100) : c, transition: still ? 'none' : 'stroke-dashoffset 1.5s cubic-bezier(0.16, 1, 0.3, 1)' }}
        />
      </svg>
      <div className="ring-in">{children}</div>
    </div>
  );
}

/** 3장 가설 검증 4단계 표시 — on 에 든 단계가 지금 화면에서 다루는 단계 */
export function Stepper({ steps, on }: { steps: string[]; on: number[] }) {
  const last = Math.max(...on);
  return (
    <B n={0} i={2} from="right" className="stepper">
      <span className="stepper-cap">가설 검증</span>
      {steps.map((s, i) => {
        const k = i + 1;
        const state = on.includes(k) ? 'on' : k < last ? 'done' : '';
        return (
          <span key={s} className={`step ${state}`}>
            <i>{k}</i>
            {s}
          </span>
        );
      })}
    </B>
  );
}

/** 화면 아래 출처 띠 */
export function SourceStrip({ source, check }: { source?: string; check?: string }) {
  if (!source && !check) return null;
  return (
    <B n={0} i={9} from="none" spotlight={false} className="src-strip">
      {source && (
        <span className="src-strip-main">
          <b>출처</b>
          {source}
        </span>
      )}
      {check && (
        <span className="src-strip-check">
          <b>확인 필요</b>
          {check}
        </span>
      )}
    </B>
  );
}

/** 근거 슬라이드로 바로 이동하는 칩 (Q&A용) */
export function RefChip({ id }: { id: string }) {
  return (
    <button
      className="chip-link"
      data-interactive
      onClick={(e) => {
        e.stopPropagation();
        goToId(id);
      }}
    >
      → {id}
    </button>
  );
}

export function Stars({ n }: { n: number }) {
  return (
    <span className="stars" aria-label={`${n}점`}>
      {'★★★★★'.slice(0, n)}
      <span className="stars-off">{'★★★★★'.slice(n)}</span>
    </span>
  );
}

export function LeafIcon({ size = 28, filled = true }: { size?: number; filled?: boolean }) {
  return (
    <svg width={size} height={size} viewBox="0 0 32 32" aria-hidden>
      <path
        d="M4 28 C 6 14, 16 5, 29 3 C 27 16, 18 26, 4 28 Z M4 28 L 22 10"
        fill={filled ? 'currentColor' : 'none'}
        stroke="currentColor"
        strokeWidth="1.6"
        strokeLinejoin="round"
      />
    </svg>
  );
}

// ───────────────── 제품 라인업 (주인공 1 + 조연 4) ─────────────────
/**
 * 루트 인핸서를 가운데 앞에, 나머지 로즈마리 라인을 양옆 뒤에 세운다.
 *  - card: 카드 안에 들어가는 작은 구성 (조연은 어둡게 물러남)
 *  - stage: 커버용 큰 구성 (모두 밝게, 바닥 반사, 이름표)
 * heroH = 주인공 표시 높이(px). 조연은 실제 크기 비율을 유지한 채 back 배율만큼 작아진다.
 */
export function ProductLineup({
  heroH = 440,
  back = 0.72,
  variant = 'card',
  n = 0,
  className,
}: {
  heroH?: number;
  back?: number;
  variant?: 'card' | 'stage';
  n?: number;
  className?: string;
}) {
  const hero = LINEUP.find((it) => it.hero)!;
  const k = heroH / hero.h;
  const mid = LINEUP.findIndex((it) => it.hero);
  return (
    <div className={`lineup lineup-${variant} ${className ?? ''}`}>
      {LINEUP.map((it, i) => {
        const h = Math.round(it.h * k * (it.hero ? 1 : back));
        return (
          <B key={it.key} n={n} i={it.hero ? 0 : 1 + Math.abs(i - mid)} from="up" className={`lu-item ${it.hero ? 'hero' : ''}`}>
            <img src={IMG[it.key]} alt={it.name} style={{ height: h, width: Math.round((h * it.w) / it.h) }} />
            {variant === 'stage' && (
              <div className="lu-name">
                <b>{it.name}</b>
                <span>{it.size}</span>
              </div>
            )}
          </B>
        );
      })}
    </div>
  );
}
