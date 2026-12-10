// SPEC §4.3 — 키보드/클릭/클리커 입력, URL 해시, 커서 자동 숨김, 표시 플래그
import { useEffect } from 'react';
import { next, prev, goTo, goToChapter, goFirst, goLast } from './transitions';
import { openPresenterWindow, startMainSync } from './sync';
import { useDeck, toast, rememberQuality } from './store';
import { slides } from '../deck/slides';
import { LAST_MAIN_CHAPTER } from '../deck/types';

export function startPresentation() {
  const s = useDeck.getState();
  if (s.started || !(s.fontsReady && s.imagesReady && s.warmupDone)) return;
  // 첫 클릭 때 풀스크린 (브라우저 정책상 사용자 제스처 필요)
  document.documentElement.requestFullscreen?.().catch(() => undefined);
  s.set({ started: true });
}

function toggleFullscreen() {
  if (document.fullscreenElement) document.exitFullscreen?.().catch(() => undefined);
  else document.documentElement.requestFullscreen?.().catch(() => undefined);
}

export function useInput() {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.metaKey || e.ctrlKey || e.altKey) return;
      const s = useDeck.getState();
      const k = e.key;

      if (!s.started) {
        if (['ArrowRight', 'ArrowDown', 'PageDown', ' ', 'Enter'].includes(k)) {
          e.preventDefault();
          startPresentation();
        }
        return;
      }

      // 오버뷰 (§4.5): O 열기/닫기, Esc는 닫기만 (클리커가 Esc를 보내는 경우가 있어서 Esc로 열지 않음)
      if (s.overview) {
        e.preventDefault();
        const last = slides.length - 1;
        if (k === 'o' || k === 'O' || k === 'Escape') s.set({ overview: false });
        else if (k === 'ArrowRight' || k === 'ArrowDown' || k === 'PageDown') s.set({ ovSel: Math.min(last, s.ovSel + 1) });
        else if (k === 'ArrowLeft' || k === 'ArrowUp' || k === 'PageUp') s.set({ ovSel: Math.max(0, s.ovSel - 1) });
        else if (k === 'Enter' || k === ' ') {
          s.set({ overview: false });
          goTo(s.ovSel, slides[s.ovSel].chapter > LAST_MAIN_CHAPTER ? slides[s.ovSel].builds : 0, true);
        } else if (/^[0-6]$/.test(k)) s.set({ ovSel: Math.max(0, slides.findIndex((x) => x.chapter === Number(k))) });
        return;
      }
      if (k === 'o' || k === 'O') return s.set({ overview: true, ovSel: s.target.index });

      // 블랙 스크린 중에는 어떤 키든 먼저 해제
      if (s.black && k !== 'b' && k !== 'B' && k !== '.') {
        s.set({ black: false });
        e.preventDefault();
        return;
      }

      switch (k) {
        case 'ArrowRight':
        case 'ArrowDown':
        case 'PageDown':
        case ' ':
        case 'Enter':
          e.preventDefault();
          if (!e.repeat) next();
          return;
        case 'ArrowLeft':
        case 'ArrowUp':
        case 'PageUp':
        case 'Backspace':
          e.preventDefault();
          if (!e.repeat) prev();
          return;
        case 'Home':
          return goFirst();
        case 'End':
          return goLast();
        case 'b':
        case 'B':
        case '.':
          return s.set({ black: !s.black });
        case 'f':
        case 'F':
          return toggleFullscreen();
        case 'q':
        case 'Q': {
          const q = s.quality === 'high' ? 'balanced' : 'high';
          rememberQuality(q);
          s.set({ quality: q, qualityLocked: true });
          return toast(`품질: ${q === 'high' ? 'HIGH' : 'BALANCED'}`);
        }
        case 'j':
        case 'J':
          s.set({ projector: !s.projector });
          return toast(`프로젝터 보정 ${!s.projector ? '켬' : '끔'}`);
        case 'H':
          if (e.shiftKey) {
            s.set({ hidePH: !s.hidePH });
            return toast(`플레이스홀더 테두리 ${!s.hidePH ? '숨김' : '표시'}`);
          }
          return;
        case 'D':
          if (e.shiftKey) s.set({ debugPhoto: !s.debugPhoto });
          return;
        case 'p':
        case 'P':
          openPresenterWindow();
          return toast('발표자 창을 열었습니다 (팝업 차단 시 허용 필요)');
        case 'Escape':
          return;
      }
      if (/^[0-6]$/.test(k)) goToChapter(Number(k));
    };

    // 화면 빈 곳 좌클릭 = 다음
    const onClick = (e: MouseEvent) => {
      if (e.button !== 0) return;
      const t = e.target as HTMLElement | null;
      if (t?.closest('[data-interactive]')) return;
      const s = useDeck.getState();
      if (!s.started) return startPresentation();
      if (s.black) return s.set({ black: false });
      if (s.overview) return;
      next();
    };

    // 커서 2초 정지 시 숨김
    let timer = 0;
    const onMove = () => {
      document.body.classList.remove('cursor-hidden');
      window.clearTimeout(timer);
      timer = window.setTimeout(() => document.body.classList.add('cursor-hidden'), 2000);
    };

    window.addEventListener('keydown', onKey);
    window.addEventListener('click', onClick);
    const stopSync = startMainSync({ next, prev, goTo: (i, b) => goTo(i, b ?? 0, true), start: startPresentation });
    window.addEventListener('mousemove', onMove);
    onMove();

    // URL 해시 동기화 (§4.4) — F5로 새로고침해도 같은 위치
    const unsub = useDeck.subscribe((s, p) => {
      if (s.target !== p.target) {
        history.replaceState(null, '', `#/${s.target.index}/${s.target.build}`);
      }
    });
    history.replaceState(null, '', `#/${useDeck.getState().target.index}/${useDeck.getState().target.build}`);

    return () => {
      window.removeEventListener('keydown', onKey);
      window.removeEventListener('click', onClick);
      window.removeEventListener('mousemove', onMove);
      window.clearTimeout(timer);
      unsub();
      stopSync();
    };
  }, []);
}

/** 품질·프로젝터·플레이스홀더 플래그를 <html> 속성으로 내려 CSS가 반응하게 */
export function useHtmlFlags() {
  const quality = useDeck((s) => s.quality);
  const projector = useDeck((s) => s.projector);
  const hidePH = useDeck((s) => s.hidePH);
  useEffect(() => {
    const el = document.documentElement;
    el.dataset.quality = quality;
    if (projector) el.dataset.projector = '';
    else delete el.dataset.projector;
    if (hidePH) el.dataset.hidePh = '';
    else delete el.dataset.hidePh;
  }, [quality, projector, hidePH]);
}

export const currentSlide = () => slides[useDeck.getState().view.index];
