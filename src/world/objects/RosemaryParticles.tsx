// SPEC §5.1 — 떠다니는 잎 (InstancedMesh). v2.1: 바늘잎이 가시처럼 보여서 전형적인 타원형 잎으로 교체.
// 잎 텍스처는 캔버스로 직접 그린다 (잎맥 + 그라데이션 + 가장자리) → 오프라인·라이선스 문제 없음.
import * as THREE from 'three';
import { useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { useDeck } from '../../engine/store';
import { slides } from '../../deck/slides';

/** 잎 텍스처 (알파 포함). 아래쪽이 잎자루, 위쪽이 잎끝 */
function makeLeafTexture(): THREE.CanvasTexture {
  const W = 256;
  const H = 512;
  const c = document.createElement('canvas');
  c.width = W;
  c.height = H;
  const ctx = c.getContext('2d')!;
  const cx = W / 2;
  const top = 18;
  const bot = H - 40;
  const leaf = new Path2D();
  leaf.moveTo(cx, bot);
  leaf.bezierCurveTo(cx - W * 0.62, bot - H * 0.28, cx - W * 0.4, top + H * 0.16, cx, top);
  leaf.bezierCurveTo(cx + W * 0.4, top + H * 0.16, cx + W * 0.62, bot - H * 0.28, cx, bot);

  // 몸통: 가운데가 밝고 가장자리로 갈수록 짙은 초록
  const g = ctx.createLinearGradient(0, 0, W, 0);
  g.addColorStop(0, '#2E5A33');
  g.addColorStop(0.45, '#5F9152');
  g.addColorStop(0.55, '#6A9A58');
  g.addColorStop(1, '#2B5530');
  ctx.fillStyle = g;
  ctx.fill(leaf);
  // 위→아래 명암
  const v = ctx.createLinearGradient(0, top, 0, bot);
  v.addColorStop(0, 'rgba(210,230,150,0.22)');
  v.addColorStop(1, 'rgba(0,0,0,0.18)');
  ctx.fillStyle = v;
  ctx.fill(leaf);

  ctx.save();
  ctx.clip(leaf);
  // 측맥
  ctx.strokeStyle = 'rgba(205,225,165,0.38)';
  ctx.lineWidth = 2.2;
  for (let i = 0; i < 9; i++) {
    const y = bot - 50 - i * ((bot - top - 80) / 9);
    for (const s of [-1, 1]) {
      ctx.beginPath();
      ctx.moveTo(cx, y);
      ctx.quadraticCurveTo(cx + s * W * 0.2, y - 26, cx + s * W * 0.46, y - 70);
      ctx.stroke();
    }
  }
  // 가장자리 어둡게
  ctx.strokeStyle = 'rgba(20,45,25,0.55)';
  ctx.lineWidth = 10;
  ctx.stroke(leaf);
  ctx.restore();
  // 주맥 + 잎자루
  ctx.strokeStyle = 'rgba(220,235,180,0.7)';
  ctx.lineWidth = 4.5;
  ctx.beginPath();
  ctx.moveTo(cx, H - 6);
  ctx.lineTo(cx, top + 30);
  ctx.stroke();

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

/** 길이 방향으로 살짝 휘고, 가운데가 접힌(V자) 잎 평면 */
function makeLeafGeometry(): THREE.BufferGeometry {
  const g = new THREE.PlaneGeometry(0.2, 0.4, 6, 8);
  const p = g.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i);
    const y = p.getY(i);
    const ny = (y + 0.2) / 0.4; // 0..1
    const z = Math.abs(x) * 0.35 + ny * ny * 0.06; // 주맥 접힘 + 끝 휨
    p.setZ(i, z);
  }
  g.computeVertexNormals();
  return g;
}

export function LeafParticles({
  count,
  area = [18, 10, 9],
  center = [0, 1.6, -5.2],
  tint = '#ffffff',
}: {
  count?: number;
  area?: [number, number, number];
  center?: [number, number, number];
  /** 장면별 색 보정 (텍스처에 곱해짐) */
  tint?: string;
}) {
  const quality = useDeck((s) => s.quality);
  const n = count ?? (quality === 'high' ? 140 : 80);
  const mesh = useRef<THREE.InstancedMesh>(null);

  const geo = useMemo(makeLeafGeometry, []);
  const mat = useMemo(
    () =>
      new THREE.MeshStandardMaterial({
        map: makeLeafTexture(),
        alphaTest: 0.5,
        side: THREE.DoubleSide,
        roughness: 0.55,
        metalness: 0,
        envMapIntensity: 0.7,
        color: new THREE.Color(tint),
      }),
    [tint],
  );

  const seeds = useMemo(() => {
    const rnd = (a: number, b: number) => a + Math.random() * (b - a);
    return Array.from({ length: n }, () => ({
      p: new THREE.Vector3(rnd(-0.5, 0.5) * area[0], rnd(-0.5, 0.5) * area[1], rnd(-0.5, 0.5) * area[2]),
      rx: rnd(0, Math.PI * 2),
      ry: rnd(0, Math.PI * 2),
      rz: rnd(0, Math.PI * 2),
      spin: rnd(0.15, 0.5) * (Math.random() < 0.5 ? -1 : 1),
      fall: rnd(0.04, 0.12),
      sway: rnd(0.25, 0.7),
      flutter: rnd(1.2, 2.4),
      phase: rnd(0, 10),
      s: rnd(0.55, 1.25),
      hue: rnd(-0.06, 0.06),
    }));
  }, [n]);

  // 잎마다 색을 조금씩 다르게 (연두~짙은 초록)
  useMemo(() => {
    requestAnimationFrame(() => {
      const m = mesh.current;
      if (!m) return;
      const c = new THREE.Color();
      seeds.forEach((s, i) => {
        c.setHSL(0.3 + s.hue, 0.25, 0.62 + s.hue * 2);
        m.setColorAt(i, c);
      });
      if (m.instanceColor) m.instanceColor.needsUpdate = true;
    });
  }, [seeds]);

  const m4 = useMemo(() => new THREE.Matrix4(), []);
  const q = useMemo(() => new THREE.Quaternion(), []);
  const e = useMemo(() => new THREE.Euler(), []);
  // 데이터 슬라이드(dim ≥ 0.5)에서는 잎을 거의 다 거둔다 — 카드·차트 뒤가 어수선하지 않게 (6장 중 1장만 작게 남김)
  const quiet = useRef(0);
  const pos = useMemo(() => new THREE.Vector3(), []);
  const scl = useMemo(() => new THREE.Vector3(), []);

  useFrame(({ clock }, dt) => {
    const m = mesh.current;
    if (!m) return;
    const t = clock.elapsedTime;
    const d = Math.min(dt, 0.05);
    const st = useDeck.getState();
    const wantQuiet = (slides[st.view.index].dim ?? 0) >= 0.5 ? 1 : 0;
    quiet.current += (wantQuiet - quiet.current) * Math.min(1, d * 2.2);
    const qk = quiet.current;
    for (let i = 0; i < seeds.length; i++) {
      const s = seeds[i];
      // 천천히 내려앉으며 좌우로 흔들리고, 팔랑임(flutter)
      s.p.y -= s.fall * d;
      if (s.p.y < -area[1] / 2) s.p.y = area[1] / 2;
      s.ry += s.spin * d;
      const fl = Math.sin(t * s.flutter + s.phase);
      pos.set(center[0] + s.p.x + Math.sin(t * 0.25 + s.phase) * s.sway, center[1] + s.p.y, center[2] + s.p.z);
      e.set(s.rx + fl * 0.5, s.ry, s.rz + fl * 0.25);
      q.setFromEuler(e);
      scl.setScalar(s.s * (i % 6 === 0 ? 1 - 0.45 * qk : Math.max(0.0001, 1 - qk)));
      m4.compose(pos, q, scl);
      m.setMatrixAt(i, m4);
    }
    m.instanceMatrix.needsUpdate = true;
  });

  return <instancedMesh ref={mesh} args={[geo, mat, n]} frustumCulled={false} />;
}
