// SPEC §3 L0 — 풀스크린 R3F 캔버스. 장면 교체, 카메라 shot 이동, 패럴랙스, 셰이더 사전 컴파일, 품질 측정.
import * as THREE from 'three';
import { Suspense, useEffect, useMemo, useRef, useState } from 'react';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import { Environment, Lightformer } from '@react-three/drei';
import gsap from 'gsap';
import { slides } from '../deck/slides';
import type { SceneKey } from '../deck/types';
import { fx, FX_KEY, rememberQuality, useDeck } from '../engine/store';
import { cameraShots, defaultShot } from './cameraShots';
import { NOZZLE_TIP } from './objects/Bottle';
import { BenchmarkScene, BottleneckScene, CapabilityScene, DemoScene, IntroScene, MarketScene, OutroScene } from './scenes';

export const SCENES: Record<SceneKey, () => React.JSX.Element> = {
  intro: IntroScene,
  market: MarketScene,
  capability: CapabilityScene,
  bottleneck: BottleneckScene,
  benchmark: BenchmarkScene,
  outro: OutroScene,
  demo: DemoScene,
};
export const ORDER: SceneKey[] = ['intro', 'market', 'capability', 'bottleneck', 'benchmark', 'outro', 'demo'];

// 오프라인에서도 동작하는 스튜디오 조명 (HDR 파일을 받지 않음)
export function Studio() {
  return (
    <Environment resolution={256} frames={1}>
      <Lightformer form="rect" intensity={2.2} position={[0, 6, -1]} rotation-x={Math.PI / 2} scale={[10, 3, 1]} />
      <Lightformer form="rect" intensity={3.2} color="#F2F6EA" position={[-5, 1.5, 1.5]} rotation-y={Math.PI / 2} scale={[1.1, 7, 1]} />
      <Lightformer form="rect" intensity={2.4} color="#FFF3DA" position={[5, 1.5, 1]} rotation-y={-Math.PI / 2} scale={[0.9, 7, 1]} />
      <Lightformer form="rect" intensity={1.2} color="#DCE6C8" position={[0, 1.5, 6]} scale={[6, 4, 1]} />
      <Lightformer form="ring" intensity={0.8} color="#D4D06A" position={[0, 2, -6]} scale={4} />
    </Environment>
  );
}

export function CameraRig({ scene }: { scene: SceneKey }) {
  const { camera, pointer } = useThree();
  const viewIndex = useDeck((s) => s.view.index);
  const slide = slides[viewIndex];
  const shotName = slide.scene === scene ? slide.shot ?? defaultShot[scene] : defaultShot[scene];
  const rig = useRef({ p: new THREE.Vector3(), t: new THREE.Vector3(), init: false, scene: '' as string });
  const par = useRef(new THREE.Vector2());
  const tmpP = useMemo(() => new THREE.Vector3(), []);
  const tmpT = useMemo(() => new THREE.Vector3(), []);
  const dir = useMemo(() => new THREE.Vector3(), []);
  const sq = useMemo(() => new THREE.Vector3(), []);
  const sqPos = useMemo(() => new THREE.Vector3(), []);

  useEffect(() => {
    const shot = cameraShots[scene][shotName] ?? cameraShots[scene][defaultShot[scene]];
    const r = rig.current;
    gsap.killTweensOf(r.p);
    gsap.killTweensOf(r.t);
    if (!r.init || r.scene !== scene) {
      // 장면이 바뀌면 (와이프 뒤에서) 즉시 그 shot으로
      r.p.set(...shot.pos);
      r.t.set(...shot.target);
      r.init = true;
      r.scene = scene;
    } else {
      gsap.to(r.p, { x: shot.pos[0], y: shot.pos[1], z: shot.pos[2], duration: 1.7, ease: 'power3.inOut' });
      gsap.to(r.t, { x: shot.target[0], y: shot.target[1], z: shot.target[2], duration: 1.7, ease: 'power3.inOut' });
    }
  }, [scene, shotName]);

  useFrame((_, dt) => {
    const r = rig.current;
    // 마우스 패럴랙스 ±2° 정도
    par.current.lerp(pointer, Math.min(1, dt * 1.5));
    dir.subVectors(r.t, r.p);
    const dist = dir.length();
    dir.normalize();
    // exit: 앞으로 파고듦 / enter: 뒤에서 앞으로 다가옴 (카메라가 계속 "들어가는" 느낌)
    const push = fx.exit * fx.exit * dist * 0.55 - fx.enter * 2.6;
    tmpP.copy(r.p).addScaledVector(dir, push);
    // 시연 장면은 QR을 가까이서 잡으므로 마우스 패럴랙스를 거의 끈다 (QR이 화면 가운데에서 밀려나지 않게)
    const pk = scene === 'demo' ? 0.12 : 1;
    tmpP.x += par.current.x * dist * 0.035 * pk;
    tmpP.y += par.current.y * dist * 0.025 * pk;
    tmpT.copy(r.t);
    // 벤치마킹→선택한 전략: 다시 차오르는 병을 정면에서 보여준 뒤 전략 화면 구도로 빠진다
    if (scene === 'outro' && fx.key === FX_KEY.refill && fx.enter > 0) {
      const e = THREE.MathUtils.smoothstep(fx.enter, 0.05, 0.55); // enter 1→0.55 동안 병 정면에 머묾
      const qa = cameraShots.outro.qa;
      tmpP.copy(r.p).lerp(sqPos.set(...qa.pos), e);
      tmpT.lerp(sq.set(...qa.target), e);
    }
    // 인트로→1 짜기: 노즐 끝으로 다가가 맺히는 방울을 따라 내려간다
    if (scene === 'intro' && fx.key === FX_KEY.squeeze && fx.squeeze > 0) {
      const s = fx.squeeze;
      const k = THREE.MathUtils.smoothstep(s, 0, 0.42);
      const fall = THREE.MathUtils.smoothstep(s, 0.6, 1);
      sq.copy(NOZZLE_TIP);
      sq.y -= fall * 0.55;
      tmpT.lerp(sq, k);
      sqPos.set(sq.x + 0.15, sq.y + 0.12, 1.9 - fall * 0.6);
      tmpP.lerp(sqPos, k);
    }
    camera.position.copy(tmpP);
    camera.lookAt(tmpT);
  });
  return null;
}

/** 로딩 중: 모든 장면을 몇 프레임씩 그려 셰이더·텍스처를 미리 올리고, 끝나면 2초간 FPS를 재서 품질 결정 (§4.8) */
function Warmup({ onScene }: { onScene: (k: SceneKey | null) => void }) {
  const set = useDeck((s) => s.set);
  const stage = useRef<{ i: number; frames: number; phase: 'cycle' | 'measure' | 'done'; samples: number[] }>({
    i: 0,
    frames: 0,
    phase: 'cycle',
    samples: [],
  });
  useFrame((_, dt) => {
    const st = stage.current;
    if (st.phase === 'done') return;
    fx.warm = st.phase === 'cycle';
    st.frames++;
    if (st.phase === 'cycle') {
      if (st.frames >= 8) {
        st.frames = 0;
        st.i++;
        if (st.i >= ORDER.length) {
          st.phase = 'measure';
          onScene(null);
        } else onScene(ORDER[st.i]);
      }
      useDeck.getState().set({ progress: { ...useDeck.getState().progress, warmup: Math.min(0.7, st.i / ORDER.length) * 1 } });
      return;
    }
    // measure
    if (st.frames > 10) st.samples.push(dt);
    const p = Math.min(1, 0.7 + (st.samples.length / 100) * 0.3);
    useDeck.getState().set({ progress: { ...useDeck.getState().progress, warmup: p } });
    if (st.samples.length >= 100) {
      st.phase = 'done';
      fx.warm = false;
      const sorted = [...st.samples].sort((a, b) => a - b);
      const median = sorted[sorted.length >> 1];
      const s = useDeck.getState();
      const q = median > 1 / 42 ? 'balanced' : 'high';
      console.info(`[quality] median frame ${(median * 1000).toFixed(1)}ms → ${q}${s.qualityLocked ? ' (고정됨, 적용 안 함)' : ''}`);
      if (!s.qualityLocked) {
        set({ quality: q });
        rememberQuality(q);
      }
      set({ warmupDone: true });
    }
  });
  return null;
}

function Scenes() {
  const viewIndex = useDeck((s) => s.view.index);
  const warmupDone = useDeck((s) => s.warmupDone);
  const [warm, setWarm] = useState<SceneKey | null>(warmupDone ? null : ORDER[0]);
  const scene: SceneKey = warm ?? slides[viewIndex].scene;
  const Comp = SCENES[scene];
  return (
    <>
      <CameraRig scene={scene} />
      {!warmupDone && <Warmup onScene={setWarm} />}
      <Suspense fallback={null}>
        <Comp key={scene} />
      </Suspense>
    </>
  );
}

function Exposure() {
  const { gl } = useThree();
  const projector = useDeck((s) => s.projector);
  useEffect(() => {
    gl.toneMappingExposure = projector ? 1.25 : 1.0;
  }, [projector, gl]);
  return null;
}

export function WorldCanvas() {
  const quality = useDeck((s) => s.quality);
  const projector = useDeck((s) => s.projector);
  const bg = projector ? '#132219' : '#0F1A14';
  return (
    <div className="layer world">
      <Canvas
        dpr={quality === 'high' ? [1, 2] : [1, 1.25]}
        gl={{ antialias: true, powerPreference: 'high-performance', alpha: false, stencil: false }}
        camera={{ fov: 35, near: 0.1, far: 60, position: [-1, 1.6, 6.6] }}
        onCreated={({ gl }) => {
          gl.localClippingEnabled = true;
          gl.toneMapping = THREE.ACESFilmicToneMapping;
        }}
      >
        <color attach="background" args={[bg]} />
        <fog attach="fog" args={[bg, 8.5, 24]} />
        <ambientLight intensity={0.25} />
        <directionalLight position={[-3, 5, 6]} intensity={1.1} color="#FFF6E4" />
        <Studio />
        <Exposure />
        <Scenes />
      </Canvas>
    </div>
  );
}
