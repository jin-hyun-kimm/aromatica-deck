// SPEC §4.7 — 로즈마리 진행바 · 슬라이드 번호 (발표자 이름·교대 표시는 넣지 않는다)
import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import gsap from 'gsap';
import { chapters, firstIndexOfChapter, slides } from '../deck/slides';
import { LAST_MAIN_CHAPTER } from '../deck/types';
import { useDeck } from '../engine/store';
import { goToChapter } from '../engine/transitions';

// 줄기는 오른쪽 아래의 화면 번호 앞에서 끝난다 (v5: 뒤쪽 장이 짧아 잎이 오른쪽 끝에 몰리므로 번호와 겹치지 않게)
const STEM = 'M 120 1052 C 470 1034, 800 1062, 1100 1050 S 1480 1046, 1590 1052';
// 진행 줄기는 본문까지만 센다. 부록(질의응답용)에서는 줄기가 끝까지 찬 채로 둔다.
const N = slides.filter((s) => s.chapter <= LAST_MAIN_CHAPTER).length;
// 줄기 위 위치는 화면 수가 아니라 클릭 수(화면에 들어옴 + 빌드)로 잰다 — 뒤쪽의 짧은 장도 잎이 겹치지 않는다
const STEP_AT: number[] = [];
let stepSum = 0;
for (const s of slides.slice(0, N)) {
  STEP_AT.push(stepSum);
  stepSum += s.builds + 1;
}
const LAST_STEP = Math.max(1, stepSum - 1);
const fracAt = (index: number, build: number) => (index >= N ? 1 : Math.min(1, (STEP_AT[index] + build) / LAST_STEP));
const LEAVES = chapters.filter((c) => c.id >= 1 && c.id <= LAST_MAIN_CHAPTER).map((c) => c.id);

function ProgressStem() {
  const target = useDeck((s) => s.target);
  const path = useRef<SVGPathElement>(null);
  const grow = useRef<SVGPathElement>(null);
  const [leaves, setLeaves] = useState<{ x: number; y: number; c: number; frac: number }[]>([]);
  const cur = slides[target.index].chapter;

  useLayoutEffect(() => {
    const el = path.current!;
    const L = el.getTotalLength();
    setLeaves(
      LEAVES.map((c) => {
        const frac = fracAt(firstIndexOfChapter(c), 0);
        const pt = el.getPointAtLength(L * frac);
        return { x: pt.x, y: pt.y, c, frac };
      }),
    );
  }, []);

  useEffect(() => {
    const frac = fracAt(target.index, target.build);
    // SVG 속성으로 넣는다 (CSS 속성이면 GSAP가 반올림해 선이 전부 아니면 전무로만 그려진다)
    gsap.to(grow.current, { attr: { 'stroke-dashoffset': 1 - frac }, duration: 0.9, ease: 'power3.out' });
  }, [target]);

  return (
    <svg className="stem" width={1920} height={1080}>
      <path ref={path} d={STEM} className="stem-base" />
      <path ref={grow} d={STEM} className="stem-grow" pathLength={1} strokeDasharray="1 1" strokeDashoffset={1} />
      {leaves.map((l, i) => {
        const state = l.c < cur ? 'past' : l.c === cur ? 'current' : 'future';
        const up = i % 2 === 0;
        return (
          <g
            key={l.c}
            className={`leaf ${state}`}
            transform={`translate(${l.x} ${l.y})`}
            data-interactive
            onClick={(e) => {
              e.stopPropagation();
              goToChapter(l.c);
            }}
          >
            <rect x={-26} y={-34} width={108} height={60} fill="transparent" />
            <g transform={`rotate(${up ? -38 : -142}) scale(${up ? 1 : -1} 1)`}>
              <path className="leaf-shape" d="M0 0 C 8 -9, 24 -11, 36 -3 C 24 4, 9 5, 0 0 Z" />
            </g>
            {/* 번호는 잎 오른쪽, 줄기 바로 위 — 화면 아래 출처 띠와 겹치지 않게 */}
            <text className="leaf-label" x={42} y={-7} textAnchor="start">
              {chapters[l.c].no}
            </text>
          </g>
        );
      })}
    </svg>
  );
}

function SlideCounter() {
  const target = useDeck((s) => s.target);
  const s = slides[target.index];
  const inCh = slides.filter((x) => x.chapter === s.chapter);
  const pos = inCh.indexOf(s) + 1;
  return (
    <div className="counter">
      <span className="counter-ch">{chapters[s.chapter].no}</span>
      <span className="counter-sep">—</span>
      <span>
        {pos} / {inCh.length}
      </span>
      {s.builds > 0 && (
        <span className="counter-builds">
          {Array.from({ length: s.builds }, (_, i) => (
            <i key={i} className={i < target.build ? 'on' : ''} />
          ))}
        </span>
      )}
    </div>
  );
}

export function Hud() {
  const started = useDeck((s) => s.started);
  if (!started) return null;
  return (
    <div className="hud">
      <ProgressStem />
      <SlideCounter />
    </div>
  );
}
