// Title · ChapterCover(+목차) · KeyMessage · Sources
import { useLayoutEffect, useRef } from 'react';
import gsap from 'gsap';
import { B, Rich, Split, Txt, Marquee, useBuild, LeafIcon, ProductLineup } from '../components/ui';
import { FX_BASIS } from '../../deck/money';
import { CALC_URL, REFILL_URL, REPO_URL, short } from '../../deck/links';
import { chapters } from '../../deck/slides';
import { IMG, IMAGE_SOURCES } from '../../assets/manifest';
import { goToChapter } from '../../engine/transitions';
import type { TplProps } from '../SlideView';

const logoStyle = { ['--logo-url' as string]: `url("${IMG.logo}")` };

// 팀원 이름은 가나다순
const TEAM = '김나연 · 김윤서 · 김진현 · 조도현';
const COURSE = '통계컨설팅의이해';

// ═════════════════ Title (0-1, 5-2 Q&A) ═════════════════
export function Title({ props }: TplProps) {
  const p = props as { variant?: 'qa'; title?: string; subtitle?: string; metaAt?: number };
  const metaAt = p.metaAt ?? 1;
  if (p.variant === 'qa') return <QA />;
  return (
    <>
      <B n={0} i={0} className="title-logo">
        <div className="logo-mask" style={logoStyle} />
      </B>
      <div className="title-block">
        <B n={0} i={1}>
          <div className="eyebrow">
            <b>Corporate Analysis</b>&nbsp;&nbsp;·&nbsp;&nbsp;AROMATICA × US Market
          </div>
        </B>
        <h1 className="display-ko title-main">
          <Split text={p.title ?? '[메인 타이틀]'} delay={0.2} stagger={0.035} />
        </h1>
        {p.subtitle && (
          <B n={0} i={8}>
            <p className="title-sub">{p.subtitle}</p>
          </B>
        )}
      </div>
      <B n={metaAt} i={metaAt === 0 ? 12 : 0} className="title-meta">
        <div className="meta-row">
          <span className="meta-k">TEAM</span>
          <span>{TEAM}</span>
        </div>
        <div className="meta-row">
          <span className="meta-k">COURSE</span>
          <span>{COURSE}</span>
        </div>
      </B>
    </>
  );
}

function QA() {
  return (
    <div className="qa">
      <B n={0} i={0}>
        <div className="eyebrow">
          <b>Thank you</b>&nbsp;&nbsp;·&nbsp;&nbsp;질문을 받겠습니다
        </div>
      </B>
      <div className="qa-big en-serif">
        <Split text="Q&A" delay={0.15} stagger={0.08} />
      </div>
      <B n={0} i={3} className="qa-sub">
        <span className="display-ko qa-thanks">감사합니다</span>
      </B>
      <B n={0} i={4} className="qa-team">
        {TEAM}
      </B>
      <B n={0} i={5} className="qa-hint caption">
        O 키로 전체 화면 목록 (부록 포함) · 숫자 키 1–5로 장 이동, 6은 부록 · 근거 칩(→ S08)을 누르면 해당 화면으로 바로 이동
      </B>
    </div>
  );
}

// ═════════════════ ChapterCover ═════════════════
function OutlineNumber({ text }: { text: string }) {
  const ref = useRef<SVGTextElement>(null);
  const { delay } = useBuild();
  useLayoutEffect(() => {
    const el = ref.current!;
    gsap.fromTo(
      el,
      { strokeDashoffset: 1600, fillOpacity: 0 },
      { strokeDashoffset: 0, duration: 2.0, ease: 'power2.inOut', delay: delay + 0.05 },
    );
    gsap.to(el, { fillOpacity: 0.04, duration: 1, delay: delay + 1.6 });
  }, []);
  return (
    <svg className="cover-num" viewBox="0 0 560 300" width={560} height={300}>
      <text ref={ref} x="0" y="262" className="cover-num-text" strokeDasharray="1600" strokeDashoffset="1600">
        {text}
      </text>
    </svg>
  );
}

export function ChapterCover({ slide, props }: TplProps) {
  const p = props as { variant?: 'toc'; photo?: keyof typeof IMG; lineup?: boolean };
  if (p.variant === 'toc') return <Toc />;
  const ch = chapters[slide.chapter];
  return (
    <>
      {p.photo && (
        <B n={0} i={0} from="none" className={`cover-photo ${p.lineup ? 'behind' : ''}`}>
          <img src={IMG[p.photo]} alt="" />
        </B>
      )}
      {p.lineup && <ProductLineup variant="stage" heroH={312} back={1} className="cover-lineup" />}
      <div className="cover">
        <OutlineNumber text={ch.no} />
        <div className="cover-text">
          <B n={0} i={1}>
            <div className="eyebrow">
              <b>Chapter {ch.no}</b>&nbsp;&nbsp;·&nbsp;&nbsp;{ch.en}
            </div>
          </B>
          <h1 className="display-ko cover-title">
            <Split text={ch.title} delay={0.55} stagger={0.04} />
          </h1>
          {ch.question && (
            <B n={0} i={8} className="cover-q">
              <Txt>{ch.question}</Txt>
            </B>
          )}
        </div>
      </div>
      <B n={0} i={12} from="none">
        <Marquee items={ch.keywords} className="cover-marquee en-serif" />
      </B>
    </>
  );
}

function Toc() {
  const rows = chapters.slice(1, 6);
  return (
    <div className="toc">
      <B n={0} i={0}>
        <div className="eyebrow">
          <b>Contents</b>&nbsp;&nbsp;·&nbsp;&nbsp;다섯 개의 장
        </div>
      </B>
      <h2 className="display-ko toc-title">
        <Split text="발표 순서" delay={0.1} />
      </h2>
      <div className="toc-list">
        {rows.map((c, k) => (
          <B n={0} i={k * 2 + 3} key={c.id} from="left">
            <button
              className="toc-row"
              data-interactive
              onClick={(e) => {
                e.stopPropagation();
                goToChapter(c.id);
              }}
            >
              <span className="toc-leaf">
                <LeafIcon size={34} />
              </span>
              <span className="toc-no en-serif">{c.no}</span>
              <span className="toc-name">
                {c.title}
                <span className="toc-en">{c.en}</span>
              </span>
            </button>
          </B>
        ))}
      </div>
    </div>
  );
}

// ═════════════════ KeyMessage (+ 리스트 · 인용 · 한 줄 메시지 변형) ═════════════════
type KmItem = string | { title: string; hint?: string };
export function KeyMessage({ slide, props }: TplProps) {
  const p = props as {
    text: string;
    eyebrow?: string;
    support?: string;
    list?: KmItem[];
    /** 3장 전환 화면: 강조색을 경고색으로 */
    tone?: 'alert';
    quote?: { n: number; label: string; text: string };
    /** 문장 아래 큰 숫자 (전환 화면: 무엇이 얼마나 나빠졌는지) */
    figures?: { n: number; items: { label: string; value: string; hint?: string }[] };
    tagline?: { n: number; label: string; text: string };
  };
  const ch = chapters[slide.chapter];
  return (
    <div className={`km ${p.list ? 'km-list-mode' : ''} ${p.tone ? `km-${p.tone}` : ''}`}>
      {/* 시네마틱 연출: 위아래 레터박스가 닫히고, 챕터 번호가 뒤에서 크게 떠오른 뒤 문장이 한 글자씩 올라온다 */}
      <div className="km-bar top" />
      <div className="km-bar bottom" />
      <div className="km-ghost en-serif" aria-hidden>
        {ch.no}
      </div>
      <div className="km-beam" aria-hidden />
      <B n={0} i={0}>
        <div className="eyebrow">
          <b>{p.eyebrow ?? 'Key Message'}</b>&nbsp;&nbsp;·&nbsp;&nbsp;{ch.no} {ch.title}
        </div>
      </B>
      <p className="km-text">
        <Split text={p.text} delay={0.55} stagger={0.038} />
      </p>
      {p.support && (
        <B n={1} className="km-support">
          <span className="km-rule" />
          <span>
            <Rich>{p.support}</Rich>
          </span>
        </B>
      )}
      {p.figures && (
        <B n={p.figures.n} from="up" className="km-figures">
          {p.figures.items.map((f) => (
            <div key={f.label} className="km-figure">
              <span className="km-figure-label">{f.label}</span>
              <b className="num">{f.value}</b>
              {f.hint && <em>{f.hint}</em>}
            </div>
          ))}
        </B>
      )}
      {p.quote && (
        <B n={p.quote.n} className="km-quote">
          <span className="km-quote-label">{p.quote.label}</span>
          <p>
            <Rich>{p.quote.text}</Rich>
          </p>
        </B>
      )}
      {p.list && (
        <div className="km-list" style={{ gridTemplateColumns: `repeat(${p.list.length}, 1fr)` }}>
          {p.list.map((t, k) => (
            <B n={k + 1} key={k} from="up" className="km-item glass">
              <span className="km-no en-serif">{String(k + 1).padStart(2, '0')}</span>
              {typeof t === 'string' ? (
                <span>{t}</span>
              ) : (
                <>
                  <span className="km-item-title">{t.title}</span>
                  {t.hint && <span className="km-item-hint">{t.hint}</span>}
                </>
              )}
            </B>
          ))}
        </div>
      )}
      {p.tagline && (
        <B n={p.tagline.n} from="up" className="km-tagline">
          <span className="km-tagline-label">{p.tagline.label}</span>
          <span className="km-tagline-text en-serif">{p.tagline.text}</span>
        </B>
      )}
    </div>
  );
}

// ═════════════════ Sources ═════════════════
// 화면 아래 출처 띠에 적은 자료를 한곳에 모은 목록
const DATA_SOURCES: { what: string; src: string }[] = [
  { what: '아로마티카 매출·제품별 매출·생산·원료 매입·주요 매출처', src: '아로마티카 사업보고서(2025.12) · 반기보고서(2026.06) · 분기보고서(2026.09), 금융감독원 전자공시 DART' },
  { what: '부산물 재활용 (로즈마리 21.253kg)', src: '아로마티카 2023 지속가능경영보고서 (GRI 301-2)' },
  { what: '원료 산지·추출 방식', src: '아로마티카 공식 원료 안내 aromatica.co/ingredients/rosemary' },
  { what: '달바글로벌 매출·수출 비중·판관비', src: '달바글로벌 사업보고서(2025.12) · 분기보고서(2026.09), DART' },
  { what: '미국 헤어케어 사용 행태 (86% · 18% · 16%, 18–34세)', src: 'YouGov, US hair care trends 2025 (2025.08, 미국 성인 1,236명)' },
  { what: '최근 6개월간 겪은 두피 고민 (여성 응답자)', src: 'The Benchmarking Company 소비자 조사 (2025.08, 미국 뷰티 구매자 약 3,700명)' },
  { what: "'rosemary shampoo' 인기도 지수", src: 'Spate, 2025 Hair Report: Care & Styling Products (2024.07–2025.06, Google 검색 + TikTok 조회)' },
  { what: '아베다 반복 구매율 45%', src: 'Aveda Means Business, Invati\'s Impact: 10 Years of Growth (2022.08)' },
  { what: '대미 화장품 수출 증가율', src: '식품의약품안전처 화장품 수출 통계 (2026년 상반기는 잠정치)' },
  { what: '미국 Amazon 리뷰 정성 분석 · 제품 가격', src: 'Amazon.com 제품 페이지 (팀 직접 조사, 상위 리뷰 각 8개)' },
  { what: '미국 헤어·두피케어 시장 규모·성장률 (부록 A-1에만 사용)', src: '시장조사 자료 인용 — 원 보고서를 확인하지 못해 본문에서 뺌' },
];

// 결과물 · 분석자료 · 코드 (누르면 열린다)
const OUTPUTS: { what: string; url: string }[] = [
  { what: '결과물 — QR 체험 페이지', url: REFILL_URL },
  { what: '분석자료 — 핵심 수치 계산표', url: CALC_URL },
  { what: '발표 사이트 코드', url: REPO_URL },
];

export function Sources() {
  return (
    <div className="sources">
      <B n={0} i={0}>
        <div className="eyebrow">
          <b>References</b>
        </div>
      </B>
      <h2 className="h2">
        <Split text="자료 출처" delay={0.05} />
      </h2>
      {/* 결과물 · 분석자료 · 코드: 제목 오른쪽 (누르면 열린다) */}
      <B n={0} i={1} className="src-outbox">
        <ul className="src-out">
          {OUTPUTS.map((o) => (
            <li key={o.url}>
              <span>{o.what}</span>
              <a data-interactive href={o.url} target="_blank" rel="noopener noreferrer" onClick={(e) => e.stopPropagation()}>
                {short(o.url)}
              </a>
            </li>
          ))}
        </ul>
      </B>
      <div className="src-cols">
        <B n={0} i={2} className="src-col">
          <div className="src-head">데이터 · 문헌</div>
          <ol>
            {DATA_SOURCES.map((s, i) => (
              <li key={i}>
                <span>{s.what}</span>
                <span className="src-from">— {s.src}</span>
              </li>
            ))}
          </ol>
          <div className="caption src-note">달러 금액은 원화로 환산해 표기 · {FX_BASIS}</div>
        </B>
        <B n={0} i={3} className="src-col">
          <div className="src-head">
            이미지 출처 <span className="src-head-note">경쟁사 이미지는 원본 그대로 사용 (색 보정·변형 없음)</span>
          </div>
          <ol>
            {IMAGE_SOURCES.map((s, i) => (
              <li key={i}>
                <span>{s.what}</span>
                <span className="src-from">— {s.src}</span>
              </li>
            ))}
          </ol>
        </B>
      </div>
    </div>
  );
}
