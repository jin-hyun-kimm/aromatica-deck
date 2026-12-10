// SPEC §3 레이어 구성: L0 3D → scrim → L2 Stage(슬라이드) → L3 와이프 → L4 HUD → L5 그레인 → L6 모달
import { useCallback } from 'react';
import { useDeck } from './engine/store';
import { overlayRef } from './engine/transitions';
import { useHtmlFlags, useInput } from './engine/input';
import { slides } from './deck/slides';
import type { SceneKey } from './deck/types';
import { Stage } from './overlay/Stage';
import { SlideView } from './overlay/SlideView';
import { LiquidWipe } from './overlay/LiquidWipe';
import { WorldCanvas } from './world/WorldCanvas';
import { Hud } from './hud/Hud';
import { Loader } from './loading/Loader';
import { IMG } from './assets/manifest';
import { fx, FX_KEY } from './engine/store';
import { ImageSequence } from './overlay/ImageSequence';
import { Overview } from './overview/Overview';

function Scrim() {
  // dimAt 이 있으면 클릭 단계마다 어둡기가 달라진다 (S18 시연: 병이 주인공일 때는 밝게, 휴대폰·표가 나오면 어둡게)
  const dim = useDeck((s) => {
    const sl = slides[s.view.index];
    return sl.dimAt?.[Math.min(s.view.build, sl.dimAt.length - 1)] ?? sl.dim ?? 0;
  });
  const started = useDeck((s) => s.started);
  return <div className="layer scrim" style={{ opacity: started ? dim : 0 }} />;
}

/** 장면별 빛·색 무드 — 내내 같은 올리브 톤이 이어지지 않게, 3D 장면이 바뀌면 화면의 공기도 바뀐다 (v5: 장이 아니라 장면 기준) */
const MOOD: Record<SceneKey, number> = { intro: 0, market: 1, capability: 2, bottleneck: 3, benchmark: 4, outro: 5, demo: 0 };
function Mood() {
  const mood = useDeck((s) => MOOD[slides[s.view.index].scene]);
  const started = useDeck((s) => s.started);
  return (
    <div className="layer mood" data-chapter={started ? mood : undefined}>
      {[0, 1, 2, 3, 4, 5].map((c) => (
        <i key={c} className={`mood-${c} ${started && c === mood ? 'on' : ''}`} />
      ))}
    </div>
  );
}

function SysToast() {
  const toast = useDeck((s) => s.toast);
  if (!toast) return null;
  return (
    <div key={toast.id} className="sys-toast">
      {toast.text}
    </div>
  );
}

function Blackout() {
  const black = useDeck((s) => s.black);
  return <div className={`blackout ${black ? 'on' : ''}`} />;
}

function DebugPhoto() {
  const on = useDeck((s) => s.debugPhoto);
  return on ? <img className="debug-photo" src={IMG.rootEnhancer} alt="원본 정면 사진 (Shift+D)" /> : null;
}

export function App() {
  useInput();
  useHtmlFlags();
  const fontsReady = useDeck((s) => s.fontsReady);
  const setOverlay = useCallback((el: HTMLDivElement | null) => {
    overlayRef.current = el;
  }, []);

  return (
    <>
      {/* 라벨 텍스처가 실제 폰트로 그려지도록 폰트 로드 후에 3D를 띄운다 */}
      {fontsReady && <WorldCanvas />}
      {/* L1: Blender 프리렌더 시퀀스 (있을 때만 — 없으면 실시간 3D 연출이 그대로 보임) */}
      <ImageSequence name="squeeze" driver={() => (fx.key === FX_KEY.squeeze ? fx.squeeze : 0)} />
      <Scrim />
      <Mood />
      <div className="layer vignette" />
      <Stage className="overlay-layer">
        <div ref={setOverlay} className="overlay-root">
          <SlideView />
        </div>
      </Stage>
      <LiquidWipe />
      <Stage className="hud-layer">
        <Hud />
      </Stage>
      <div className="grain" />
      <Overview />
      <Blackout />
      <SysToast />
      <DebugPhoto />
      <Loader />
    </>
  );
}
