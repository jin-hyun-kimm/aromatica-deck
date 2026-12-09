// SPEC §4.8 — 폰트·이미지 프리로드 → 3D 장면 예열(셰이더 컴파일) → 품질 측정 → "클릭하거나 → 를 눌러 시작"
import { useEffect, useState } from 'react';
import { loadFonts } from '../fonts';
import { PRELOAD, IMG } from '../assets/manifest';
import { useDeck } from '../engine/store';
import { startPresentation } from '../engine/input';

async function preloadImages(urls: string[], onProgress: (f: number) => void) {
  let done = 0;
  await Promise.all(
    urls.map(async (u) => {
      try {
        const img = new Image();
        img.src = u;
        await img.decode();
      } catch {
        console.warn('[loader] 이미지 로드 실패', u);
      } finally {
        onProgress(++done / urls.length);
      }
    }),
  );
}

export function Loader() {
  const s = useDeck();
  const [gone, setGone] = useState(false);

  useEffect(() => {
    const st = useDeck.getState();
    loadFonts((f) => st.set({ progress: { ...useDeck.getState().progress, fonts: f } })).then(() =>
      useDeck.getState().set({ fontsReady: true }),
    );
    preloadImages(PRELOAD, (f) => useDeck.getState().set({ progress: { ...useDeck.getState().progress, images: f } })).then(() =>
      useDeck.getState().set({ imagesReady: true }),
    );
  }, []);

  useEffect(() => {
    if (s.started) {
      const t = setTimeout(() => setGone(true), 1200);
      return () => clearTimeout(t);
    }
  }, [s.started]);

  if (gone) return null;
  const ready = s.fontsReady && s.imagesReady && s.warmupDone;
  const pct = Math.round((s.progress.fonts * 0.3 + s.progress.images * 0.3 + s.progress.warmup * 0.4) * 100);
  const status = !s.fontsReady ? '폰트 불러오는 중' : !s.imagesReady ? '제품 이미지 불러오는 중' : !s.warmupDone ? '3D 장면 준비 중' : '';

  return (
    <div className={`loader ${s.started ? 'out' : ''}`} data-interactive={ready ? undefined : true}>
      <div className="loader-inner">
        <div className="logo-mask loader-logo" style={{ ['--logo-url' as string]: `url("${IMG.logo}")` }} />
        <svg className="loader-drop" viewBox="0 0 120 160" width={120} height={160}>
          <defs>
            <clipPath id="dropclip">
              <path d="M60 6 C60 6 12 72 12 104 a48 48 0 0 0 96 0 C108 72 60 6 60 6 z" />
            </clipPath>
            <linearGradient id="dropfill" x1="0" y1="0" x2="1" y2="0">
              <stop offset="0" stopColor="#B9B65A" />
              <stop offset="0.5" stopColor="#E3DD8E" />
              <stop offset="1" stopColor="#A9A64F" />
            </linearGradient>
          </defs>
          <g clipPath="url(#dropclip)">
            <rect x="0" y="0" width="120" height="160" fill="rgba(243,239,230,0.05)" />
            <rect className="drop-level" x="0" y={160 - (pct / 100) * 154} width="120" height="160" fill="url(#dropfill)" />
          </g>
          <path d="M60 6 C60 6 12 72 12 104 a48 48 0 0 0 96 0 C108 72 60 6 60 6 z" fill="none" stroke="rgba(243,239,230,0.5)" strokeWidth="1.5" />
        </svg>
        <div className="loader-pct num">{pct}%</div>
        {ready ? (
          <button className="loader-start" data-interactive onClick={() => startPresentation()}>
            클릭하거나 <kbd>→</kbd> 를 눌러 시작
          </button>
        ) : (
          <div className="loader-status caption">{status}</div>
        )}
        <div className="loader-keys caption">
          <span><kbd>→</kbd> 다음</span>
          <span><kbd>←</kbd> 이전</span>
          <span><kbd>1</kbd>–<kbd>5</kbd> 챕터</span>
          <span><kbd>P</kbd> 발표자 창 · 대본 고치기</span>
          <span><kbd>B</kbd> 블랙</span>
          <span><kbd>F</kbd> 전체화면</span>
          <span><kbd>Q</kbd> 품질 ({s.quality})</span>
        </div>
      </div>
    </div>
  );
}
