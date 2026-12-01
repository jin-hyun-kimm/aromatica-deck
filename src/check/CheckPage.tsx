// SPEC §4.9 — 사전 점검 페이지 (?check=1). 발표 전에 강의실 PC에서 연다.
// 그래픽 가속 여부 · 해상도 · 주사율 · 장면별 FPS · 이미지 시퀀스 디코딩 속도 → 추천 품질
import { Suspense, useEffect, useRef, useState } from 'react';
import { Canvas, useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { loadFonts } from '../fonts';
import { useDeck } from '../engine/store';
import { SCENES, ORDER, Studio, CameraRig } from '../world/WorldCanvas';
import type { SceneKey } from '../deck/types';
import { asset } from '../assets/manifest';
import { availableSequences } from '../overlay/ImageSequence';

type SceneResult = { scene: SceneKey; avgFps: number; lowFps: number; p95ms: number };
const SCENE_SECONDS = 4;

function gpuInfo() {
  const c = document.createElement('canvas');
  const gl = (c.getContext('webgl2') || c.getContext('webgl')) as WebGLRenderingContext | null;
  if (!gl) return { renderer: 'WebGL 사용 불가', vendor: '-', software: true, webgl2: false };
  const ext = gl.getExtension('WEBGL_debug_renderer_info');
  const renderer = ext ? String(gl.getParameter(ext.UNMASKED_RENDERER_WEBGL)) : String(gl.getParameter(gl.RENDERER));
  const vendor = ext ? String(gl.getParameter(ext.UNMASKED_VENDOR_WEBGL)) : String(gl.getParameter(gl.VENDOR));
  const software = /swiftshader|llvmpipe|software|basic render|microsoft basic/i.test(renderer);
  return { renderer, vendor, software, webgl2: !!c.getContext('webgl2') };
}

function measureRefresh(): Promise<number> {
  return new Promise((res) => {
    const ts: number[] = [];
    const f = (t: number) => {
      ts.push(t);
      if (ts.length < 90) requestAnimationFrame(f);
      else {
        const d = ts.slice(10).map((v, i, a) => (i ? v - a[i - 1] : 0)).slice(1).sort((a, b) => a - b);
        res(Math.round(1000 / d[d.length >> 1]));
      }
    };
    requestAnimationFrame(f);
  });
}

async function measureSequence(): Promise<string> {
  if (!(await availableSequences()).includes('squeeze')) return '시퀀스 없음 → 실시간 3D 연출 사용 (정상)';
  try {
    const r = await fetch(asset('frames/squeeze/index.json'), { cache: 'no-cache' });
    if (!r.ok || !r.headers.get('content-type')?.includes('json')) return '시퀀스 없음 → 실시간 3D 연출 사용 (정상)';
    const idx = await r.json();
    const n = Math.min(10, idx.count);
    const t0 = performance.now();
    for (let i = 1; i <= n; i++) {
      const b = await (await fetch(asset(`frames/squeeze/${String(i).padStart(idx.pad ?? 4, '0')}.${idx.ext ?? 'webp'}`))).blob();
      (await createImageBitmap(b)).close();
    }
    return `프레임당 ${((performance.now() - t0) / n).toFixed(1)}ms (다운로드+디코딩, ${idx.count}프레임)`;
  } catch {
    return '측정 실패';
  }
}

function Bench({ onDone, onScene }: { onDone: (r: SceneResult[]) => void; onScene: (k: SceneKey) => void }) {
  const st = useRef({ i: 0, t: 0, samples: [] as number[], results: [] as SceneResult[], done: false });
  useFrame((_, dt) => {
    const s = st.current;
    if (s.done) return;
    s.t += dt;
    if (s.t > 0.6) s.samples.push(dt);
    if (s.t >= SCENE_SECONDS) {
      const sorted = [...s.samples].sort((a, b) => a - b);
      const avg = s.samples.reduce((a, b) => a + b, 0) / Math.max(1, s.samples.length);
      const p95 = sorted[Math.floor(sorted.length * 0.95)] ?? avg;
      s.results.push({ scene: ORDER[s.i], avgFps: Math.round(1 / avg), lowFps: Math.round(1 / p95), p95ms: +(p95 * 1000).toFixed(1) });
      s.i++;
      s.t = 0;
      s.samples = [];
      if (s.i >= ORDER.length) {
        s.done = true;
        onDone(s.results);
      } else onScene(ORDER[s.i]);
    }
  });
  return null;
}

export function CheckPage() {
  const [gpu] = useState(gpuInfo);
  const [refresh, setRefresh] = useState<number | null>(null);
  const [seq, setSeq] = useState('측정 중…');
  const [fonts, setFonts] = useState(false);
  const [scene, setScene] = useState<SceneKey>(ORDER[0]);
  const [results, setResults] = useState<SceneResult[] | null>(null);
  useEffect(() => {
    document.title = '사전 점검 — AROMATICA';
    useDeck.getState().set({ quality: 'high' });
    measureRefresh().then(setRefresh);
    measureSequence().then(setSeq);
    loadFonts(() => undefined).then(() => setFonts(true));
  }, []);

  const worst = results ? Math.max(...results.map((r) => r.p95ms)) : 0;
  const rec = !results ? null : gpu.software ? 'fail' : worst <= 22 ? 'high' : worst <= 36 ? 'balanced' : 'low';
  const recText = {
    high: { t: 'HIGH 권장', d: '모든 장면이 최저 45fps 이상. 그대로 발표하면 됩니다.' },
    balanced: { t: 'BALANCED 권장', d: '발표 화면에서 Q 키로 BALANCED로 바꾸거나 주소 뒤에 ?q=balanced 를 붙이세요.' },
    low: { t: '주의 — 느림', d: 'BALANCED로 바꾸고, 디스플레이 해상도를 1920×1080 이하로 낮추세요. 그래도 느리면 다른 PC를 준비하세요.' },
    fail: { t: '하드웨어 가속 꺼짐', d: 'Chrome 설정 → 시스템 → "가능한 경우 그래픽 가속 사용"을 켜고 브라우저를 다시 시작하세요.' },
  } as const;

  return (
    <div className="check">
      <h1 className="h2">발표 PC 사전 점검</h1>
      <p className="caption">이 페이지를 발표할 PC·프로젝터 해상도에서 열고, 측정이 끝날 때까지(약 {ORDER.length * SCENE_SECONDS}초) 기다리세요.</p>
      <div className="check-grid">
        <div className={`check-card ${gpu.software ? 'bad' : ''}`}>
          <div className="ck">그래픽</div>
          <div className="cv">{gpu.renderer}</div>
          <div className="caption">
            {gpu.vendor} · WebGL2 {gpu.webgl2 ? '지원' : '미지원'}
          </div>
          {gpu.software && <div className="check-warn">⚠ 소프트웨어 렌더링 (CPU) — 하드웨어 가속이 꺼져 있습니다</div>}
        </div>
        <div className="check-card">
          <div className="ck">화면</div>
          <div className="cv">
            {window.innerWidth}×{window.innerHeight} @ DPR {window.devicePixelRatio}
          </div>
          <div className="caption">
            모니터 {screen.width}×{screen.height} · 주사율 {refresh ?? '…'}Hz
          </div>
        </div>
        <div className="check-card">
          <div className="ck">이미지 시퀀스</div>
          <div className="cv small">{seq}</div>
        </div>
      </div>

      <h2 className="check-h">장면별 성능 (HIGH 품질 기준)</h2>
      <table className="check-table">
        <thead>
          <tr>
            <th>장면</th>
            <th>평균 FPS</th>
            <th>최저 FPS (하위 5%)</th>
            <th>판정</th>
          </tr>
        </thead>
        <tbody>
          {ORDER.map((k) => {
            const r = results?.find((x) => x.scene === k) ?? null;
            const running = !results && k === scene;
            return (
              <tr key={k} className={running ? 'running' : ''}>
                <td>{k}</td>
                <td>{r ? r.avgFps : running ? '측정 중…' : '—'}</td>
                <td>{r ? r.lowFps : '—'}</td>
                <td>{r ? (r.p95ms <= 22 ? '좋음' : r.p95ms <= 36 ? '보통' : '느림') : ''}</td>
              </tr>
            );
          })}
        </tbody>
      </table>

      {rec && (
        <div className={`check-rec ${rec}`}>
          <div className="check-rec-t">{recText[rec].t}</div>
          <div>{recText[rec].d}</div>
        </div>
      )}

      <div className="check-canvas">
        {fonts && !results && (
          <Canvas dpr={[1, 2]} gl={{ antialias: true, powerPreference: 'high-performance' }} camera={{ fov: 35, position: [-1.4, 1.6, 6.6] }} onCreated={({ gl }) => {
            gl.localClippingEnabled = true;
            gl.toneMapping = THREE.ACESFilmicToneMapping;
          }}>
            <color attach="background" args={['#0F1A14']} />
            <fog attach="fog" args={['#0F1A14', 8.5, 24]} />
            <ambientLight intensity={0.25} />
            <directionalLight position={[-3, 5, 6]} intensity={1.1} />
            <Studio />
            <CameraRig scene={scene} />
            <Bench onDone={setResults} onScene={setScene} />
            <SceneView k={scene} />
          </Canvas>
        )}
      </div>
    </div>
  );
}

function SceneView({ k }: { k: SceneKey }) {
  const C = SCENES[k];
  return (
    <Suspense fallback={null}>
      <C key={k} />
    </Suspense>
  );
}
