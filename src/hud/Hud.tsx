// SPEC §4.7 — 로즈마리 진행바 · 발표자 토스트 · 슬라이드 번호
import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import gsap from 'gsap';
import { chapters, firstIndexOfChapter, slides } from '../deck/slides';
import { useDeck } from '../engine/store';
import { goToChapter } from '../engine/transitions';

const STEM = 'M 120 1052 C 520 1034, 900 1062, 1240 1046 S 1700 1030, 1800 1040';
const N = slides.length;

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
      [1, 2, 3, 4].map((c) => {
        const frac = firstIndexOfChapter(c) / (N - 1);
        const pt = el.getPointAtLength(L * frac);
        return { x: pt.x, y: pt.y, c, frac };
      }),
    );
  }, []);

  useEffect(() => {
    const s = slides[target.index];
    const frac = (target.index + target.build / (s.builds + 1)) / (N - 1);
    gsap.to(grow.current, { strokeDashoffset: 1 - frac, duration: 0.9, ease: 'power3.out' });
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
            <rect x={-26} y={-44} width={52} height={70} fill="transparent" />
            <g transform={`rotate(${up ? -38 : -142}) scale(${up ? 1 : -1} 1)`}>
              <path className="leaf-shape" d="M0 0 C 8 -9, 24 -11, 36 -3 C 24 4, 9 5, 0 0 Z" />
            </g>
            <text className="leaf-label" y={-30} textAnchor="middle">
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

function PresenterToast() {
  const chapter = useDeck((s) => slides[s.view.index].chapter);
  const transitioning = useDeck((s) => s.transitioning);
  const [show, setShow] = useState<{ c: number; k: number } | null>(null);
  const last = useRef<number>(-1);
  useEffect(() => {
    if (transitioning) return;
    if (chapter !== last.current) {
      if (last.current !== -1 && chapter >= 1 && chapter <= 4) setShow({ c: chapter, k: Date.now() });
      last.current = chapter;
    }
  }, [chapter, transitioning]);
  useEffect(() => {
    if (!show) return;
    const t = setTimeout(() => setShow(null), 2700);
    return () => clearTimeout(t);
  }, [show]);
  if (!show) return null;
  const ch = chapters[show.c];
  return (
    <div key={show.k} className="glass presenter-toast">
      <span className="pt-ch">CHAPTER {ch.no}</span>
      <span className="pt-dot">·</span>
      <span>발표 {ch.presenter}</span>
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
      <PresenterToast />
    </div>
  );
}
