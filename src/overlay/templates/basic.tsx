// Title · ChapterCover(+목차) · KeyMessage · Sources
import { useLayoutEffect, useRef } from 'react';
import gsap from 'gsap';
import { B, Split, Txt, Marquee, useBuild, LeafIcon, ProductLineup } from '../components/ui';
import { chapters } from '../../deck/slides';
import { IMG, IMAGE_SOURCES } from '../../assets/manifest';
import { goToChapter } from '../../engine/transitions';
import type { TplProps } from '../SlideView';

const logoStyle = { ['--logo-url' as string]: `url("${IMG.logo}")` };

// ═════════════════ Title (0-1, 5-2 Q&A) ═════════════════
export function Title({ props }: TplProps) {
  const p = props as { variant?: 'qa'; title?: string; tentative?: boolean };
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
        {p.tentative && (
          <B n={0} i={7} className="tag-tentative">
            가제 — 확정 아님
          </B>
        )}
      </div>
      <B n={1} className="title-meta">
        <div className="meta-row">
          <span className="meta-k">TEAM</span>
          <Txt>[팀명 · 팀원 4명]</Txt>
        </div>
        <div className="meta-row">
          <span className="meta-k">COURSE</span>
          <Txt>[수업명]</Txt>
        </div>
        <div className="meta-row">
          <span className="meta-k">DATE</span>
          <Txt>[2026. 12. XX]</Txt>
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
        <Txt>[팀원 이름 · 이름 · 이름 · 이름]</Txt>
      </B>
      <B n={0} i={5} className="qa-hint caption">
        숫자 키 1–4로 챕터 이동 · 각 근거 칩(→ 2-3)을 누르면 해당 슬라이드로 바로 이동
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
          <B n={0} i={10} className="cover-presenter">
            <span className="meta-k">발표</span>
            <Txt>{ch.presenter}</Txt>
          </B>
        </div>
      </div>
      <B n={0} i={12} from="none">
        <Marquee items={ch.keywords} className="cover-marquee en-serif" />
      </B>
    </>
  );
}

function Toc() {
  const rows = chapters.slice(1, 5);
  return (
    <div className="toc">
      <B n={0} i={0}>
        <div className="eyebrow">
          <b>Contents</b>&nbsp;&nbsp;·&nbsp;&nbsp;로즈마리 한 방울의 여정
        </div>
      </B>
      <h2 className="display-ko toc-title">
        <Split text="발표 순서" delay={0.1} />
      </h2>
      <div className="toc-list">
        {rows.map((c, k) => (
          <B n={k + 1} key={c.id} from="left">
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
              <span className="toc-presenter">
                <Txt>{c.presenter}</Txt>
              </span>
            </button>
          </B>
        ))}
      </div>
    </div>
  );
}

// ═════════════════ KeyMessage (+ 리스트 변형) ═════════════════
export function KeyMessage({ slide, props }: TplProps) {
  const p = props as { text: string; support?: string; list?: string[] };
  const ch = chapters[slide.chapter];
  return (
    <div className={`km ${p.list ? 'km-list-mode' : ''}`}>
      {/* 시네마틱 연출: 위아래 레터박스가 닫히고, 챕터 번호가 뒤에서 크게 떠오른 뒤 문장이 한 글자씩 올라온다 */}
      <div className="km-bar top" />
      <div className="km-bar bottom" />
      <div className="km-ghost en-serif" aria-hidden>
        {ch.no}
      </div>
      <div className="km-beam" aria-hidden />
      <B n={0} i={0}>
        <div className="eyebrow">
          <b>Key Message</b>&nbsp;&nbsp;·&nbsp;&nbsp;Chapter {ch.no}
        </div>
      </B>
      <p className="km-text">
        <Split text={p.text} delay={0.55} stagger={0.038} />
      </p>
      {p.support && (
        <B n={1} className="km-support">
          <span className="km-rule" />
          <Txt>{p.support}</Txt>
        </B>
      )}
      {p.list && (
        <div className="km-list">
          {p.list.map((t, k) => (
            <B n={k + 1} key={k} from="up" className="km-item glass">
              <span className="km-no en-serif">{String(k + 1).padStart(2, '0')}</span>
              <Txt>{t}</Txt>
            </B>
          ))}
        </div>
      )}
    </div>
  );
}

// ═════════════════ Sources ═════════════════
export function Sources() {
  const data = ['[DART 사업보고서 — 아로마티카 20XX]', '[DART 감사보고서 — 연결/별도]', '[시장 리포트 — Statista / Grand View Research]', '[Google Trends — rosemary shampoo, US, 2021–2025]', '[소비자 설문/리포트 — 기관, 표본, 시점]', '[기사 — 매체, 날짜, 제목]', '[기사 — 매체, 날짜, 제목]'];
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
      <div className="src-cols">
        <B n={0} i={2} className="src-col">
          <div className="src-head">데이터 · 문헌</div>
          <ol>
            {data.map((d, i) => (
              <li key={i}>
                <Txt>{d}</Txt>
              </li>
            ))}
          </ol>
        </B>
        <B n={0} i={3} className="src-col">
          <div className="src-head">이미지 출처</div>
          <ol>
            {IMAGE_SOURCES.map((s, i) => (
              <li key={i}>
                <span>{s.what}</span>
                <span className="src-from">
                  — <Txt>{s.src}</Txt>
                </span>
              </li>
            ))}
          </ol>
          <div className="caption src-note">경쟁사 이미지는 원본 그대로 사용 (색 보정·변형 없음)</div>
        </B>
      </div>
    </div>
  );
}
