// SPEC §3 — 1920×1080 고정 비율 HTML 레이어. 화면에 맞춰 균일 스케일 (레터박스 색 = 배경색)
import { useLayoutEffect, useState, type ReactNode } from 'react';

let listeners: Array<(s: number) => void> = [];
let current = 1;
function compute() {
  current = Math.min(window.innerWidth / 1920, window.innerHeight / 1080);
  listeners.forEach((l) => l(current));
}
if (typeof window !== 'undefined') {
  compute();
  window.addEventListener('resize', compute);
}

export function useStageScale() {
  const [s, setS] = useState(current);
  useLayoutEffect(() => {
    listeners.push(setS);
    setS(current);
    return () => {
      listeners = listeners.filter((l) => l !== setS);
    };
  }, []);
  return s;
}

export function Stage({ className, children }: { className?: string; children: ReactNode }) {
  const s = useStageScale();
  return (
    <div className={`stage-wrap ${className ?? ''}`}>
      <div className="stage" style={{ transform: `translate(-50%, -50%) scale(${s})` }}>
        {children}
      </div>
    </div>
  );
}
