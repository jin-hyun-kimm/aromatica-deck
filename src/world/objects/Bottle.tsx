// SPEC §5.1 — 실시간 3D 병 (750ml 펌프형). 제품 사진 실루엣(bottleProfile)으로 만든 lathe.
// 세 겹: 원액(투과) → 라벨(벡터 텍스처) → 병 껍질(반사·림라이트만, 깊이 미기록)
import * as THREE from 'three';
import { useMemo, useRef } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import { RoundedBox } from '@react-three/drei';
import { bottleProfile as P } from './bottleProfile';
import { createLabelTexture } from './labelSvg';
import { fx, useDeck } from '../../engine/store';

export const BOTTLE_H = 3.2;
const H = BOTTLE_H;
type Pt = readonly [number, number];
const bottlePts = P.bottle as unknown as Pt[];
const pumpPts = P.pump as unknown as Pt[];

/** 정규화 높이 y(0..1)에서의 병 반지름(정규화) */
export function radiusAt(y: number): number {
  for (let i = 1; i < bottlePts.length; i++) {
    const [r0, y0] = bottlePts[i - 1];
    const [r1, y1] = bottlePts[i];
    if (y >= y0 && y <= y1) {
      const t = (y - y0) / Math.max(1e-6, y1 - y0);
      return r0 + (r1 - r0) * t;
    }
  }
  return bottlePts[bottlePts.length - 1][0];
}

const v2 = (pts: Pt[], rs = 1) => pts.map(([r, y]) => new THREE.Vector2(Math.max(0.0001, r * H * rs), y * H));

// 림라이트(프레넬) — 어두운 배경에서 투명 병의 윤곽을 살린다
const rimVert = /* glsl */ `
  varying vec3 vN; varying vec3 vW;
  #include <clipping_planes_pars_vertex>
  void main(){
    vec4 wp = modelMatrix * vec4(position,1.0);
    vW = wp.xyz;
    vN = normalize(mat3(modelMatrix) * normal);
    vec4 mvPosition = viewMatrix * wp;
    gl_Position = projectionMatrix * mvPosition;
    #include <clipping_planes_vertex>
  }`;
const rimFrag = /* glsl */ `
  uniform vec3 uColor; uniform float uPower; uniform float uIntensity;
  varying vec3 vN; varying vec3 vW;
  #include <clipping_planes_pars_fragment>
  void main(){
    #include <clipping_planes_fragment>
    vec3 V = normalize(cameraPosition - vW);
    float f = pow(1.0 - abs(dot(normalize(vN), V)), uPower);
    gl_FragColor = vec4(uColor * f * uIntensity, 1.0);
  }`;

export function makeRimMaterial(color: string, intensity = 0.9, power = 2.6) {
  return new THREE.ShaderMaterial({
    vertexShader: rimVert,
    fragmentShader: rimFrag,
    uniforms: { uColor: { value: new THREE.Color(color) }, uPower: { value: power }, uIntensity: { value: intensity } },
    transparent: true,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
}

// 빛줄기(light sweep) — 제품 광고처럼 밝은 띠가 병을 대각선으로 훑고 지나간다
function makeSweepMaterial() {
  return new THREE.ShaderMaterial({
    uniforms: {
      uPos: { value: -9 },
      uI: { value: 0 },
      uWidth: { value: 0.16 },
      uCenter: { value: new THREE.Vector3() },
    },
    vertexShader: /* glsl */ `varying vec3 vW; varying vec3 vN;
      void main(){ vec4 wp = modelMatrix*vec4(position,1.0); vW = wp.xyz; vN = normalize(mat3(modelMatrix)*normal);
        gl_Position = projectionMatrix*viewMatrix*wp; }`,
    fragmentShader: /* glsl */ `uniform float uPos; uniform float uI; uniform float uWidth; uniform vec3 uCenter;
      varying vec3 vW; varying vec3 vN;
      void main(){ vec3 V = normalize(cameraPosition - vW); float facing = max(dot(normalize(vN), V), 0.0);
        float x = (vW.x - uCenter.x) + (vW.y - uCenter.y) * 0.38;
        float b = exp(-pow((x - uPos) / uWidth, 2.0));
        float a = b * uI * (0.25 + 0.75 * pow(facing, 0.5));
        gl_FragColor = vec4(vec3(1.0, 0.99, 0.9) * a, 1.0); }`,
    transparent: true,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
}

/** 원액 속에서 천천히 올라오는 작은 기포 */
function Bubbles({ fillRef, count }: { fillRef: React.MutableRefObject<number>; count: number }) {
  const ref = useRef<THREE.InstancedMesh>(null);
  const mat = useMemo(
    () => new THREE.MeshStandardMaterial({ color: '#FFFDEA', roughness: 0.12, emissive: new THREE.Color('#CFC98A'), emissiveIntensity: 0.35 }),
    [],
  );
  const seeds = useMemo(
    () =>
      Array.from({ length: count }, () => ({
        y: Math.random() * 0.55,
        a: Math.random() * Math.PI * 2,
        rf: 0.25 + Math.random() * 0.6,
        v: 0.012 + Math.random() * 0.025,
        s: 0.012 + Math.random() * 0.022,
        w: Math.random() * 10,
      })),
    [count],
  );
  const m4 = useMemo(() => new THREE.Matrix4(), []);
  const q = useMemo(() => new THREE.Quaternion(), []);
  const p = useMemo(() => new THREE.Vector3(), []);
  const sc = useMemo(() => new THREE.Vector3(), []);
  useFrame(({ clock }, dt) => {
    const m = ref.current;
    if (!m) return;
    const level = fillRef.current * P.neckTop;
    const d = Math.min(dt, 0.05);
    seeds.forEach((b, i) => {
      b.y += b.v * d;
      if (b.y > level - 0.012) {
        b.y = 0.03;
        b.a = Math.random() * Math.PI * 2;
      }
      const r = radiusAt(b.y) * H * 0.9 * b.rf;
      const wob = Math.sin(clock.elapsedTime * 1.7 + b.w) * 0.015;
      p.set(Math.cos(b.a) * r + wob, b.y * H, Math.sin(b.a) * r);
      sc.setScalar(b.s);
      m4.compose(p, q, sc);
      m.setMatrixAt(i, m4);
    });
    m.instanceMatrix.needsUpdate = true;
  });
  return (
    <instancedMesh ref={ref} args={[undefined, mat, count]} frustumCulled={false}>
      <sphereGeometry args={[1, 12, 8]} />
    </instancedMesh>
  );
}

let labelTexCache: THREE.CanvasTexture | null = null;

const PUMP_SPLIT = 0.845; // 칼라 위 = 눌리는 부분 (대 + 헤드)

/** 노즐 끝 (병 로컬 좌표, 정면 기준) — 인트로→1 전환에서 방울이 맺히는 곳 */
export const NOZZLE_TIP = new THREE.Vector3(
  -(P.nozzle?.reach ?? 0.15) * H,
  (P.nozzle?.bottom ?? 0.96) * H - 0.02,
  0,
);

type BottleProps = {
  /** 인트로/아웃트로 히어로 연출 (정면 고정 + 흔들림 + 빛줄기 + 기포) */
  hero?: boolean;
  /** 원액 수위 0..1 (병 몸통 기준). 기본 = 실제 제품 수위 */
  fill?: number;
  /** 마운트 때 수위 (여기서 fill까지 차오름 — 아웃트로 다시 채우기) */
  fillFrom?: number;
  /** 차오르는 속도 (클수록 빠름) */
  fillSpeed?: number;
  /** 투명도 강조 (병목 장면) */
  ghost?: boolean;
  position?: [number, number, number];
  rotationY?: number;
  children?: React.ReactNode;
};

export function Bottle({ hero = false, fill, fillFrom, fillSpeed = 2.2, ghost = false, position = [0, 0, 0], rotationY = 0, children }: BottleProps) {
  const group = useRef<THREE.Group>(null);
  const rot = useRef(0);
  const { gl } = useThree();
  const quality = useDeck((s) => s.quality);

  const defaultFill = P.liquidTop / P.neckTop;
  const fillRef = useRef(fillFrom ?? fill ?? defaultFill);
  const targetFill = fill ?? defaultFill;

  const g = useMemo(() => {
    const shell = new THREE.LatheGeometry(v2(bottlePts), 96);
    const liquid = new THREE.LatheGeometry(v2(bottlePts, 0.955), 72);
    // 펌프: 칼라(고정) / 대+헤드(눌림) 로 나눈다
    const lower = pumpPts.filter(([, y]) => y <= PUMP_SPLIT);
    const upper = pumpPts.filter(([, y]) => y >= PUMP_SPLIT);
    const pump = new THREE.LatheGeometry(v2([...lower, [0, lower[lower.length - 1][1]]]), 64);
    // 펌프 대는 칼라 속으로 이어져 있다 (가까이서 봐도 틈이 보이지 않게, 눌릴 때도 칼라 속으로 들어감)
    const stemR = upper.find(([, y]) => y > PUMP_SPLIT + 0.01)?.[0] ?? 0.029;
    const pumpHead = new THREE.LatheGeometry(v2([[0, PUMP_SPLIT - 0.05], [stemR, PUMP_SPLIT - 0.05], ...upper]), 64);
    const bodyR = radiusAt((P.label!.top + P.label!.bottom) / 2) * H;
    const R = bodyR * 1.006;
    const halfW = (P.label!.width * H) / 2;
    const theta = 2 * Math.asin(Math.min(0.98, halfW / R));
    const labelH = (P.label!.top - P.label!.bottom) * H;
    const label = new THREE.CylinderGeometry(R, R, labelH, 64, 1, true, -theta / 2, theta);
    const aspect = (theta * R) / labelH;
    return { shell, liquid, pump, pumpHead, label, labelY: ((P.label!.top + P.label!.bottom) / 2) * H, aspect };
  }, []);
  const sweep = useMemo(makeSweepMaterial, []);

  const clip = useMemo(() => new THREE.Plane(new THREE.Vector3(0, -1, 0), 0), []);

  const mats = useMemo(() => {
    // 라벨 텍스처는 한 번만 그린다 (2048px 캔버스 + 종이결 노이즈라 느린 CPU에선 100ms 넘게 걸림 → 장면 전환 순간 끊김 방지)
    labelTexCache ??= createLabelTexture(g.aspect, gl.capabilities.getMaxAnisotropy());
    const labelTex = labelTexCache;
    return {
      liquid: new THREE.MeshPhysicalMaterial({
        // 실물(공식 사진) 원액: 밝은 연두~크림 (#D5CB91~#E1D9BC). 어두운 배경에서도 밝게 보이도록 약한 자체발광
        color: '#FBF8DC',
        transmission: 1,
        thickness: 1.4,
        roughness: 0.1,
        ior: 1.34,
        attenuationColor: new THREE.Color('#DCD47A'),
        attenuationDistance: 2.4,
        emissive: new THREE.Color('#B5AE4E'),
        emissiveIntensity: 0.22,
        envMapIntensity: 0.9,
        clippingPlanes: [clip],
      }),
      surface: new THREE.MeshPhysicalMaterial({
        color: '#E8E4A6',
        roughness: 0.08,
        transparent: true,
        opacity: 0.7,
        emissive: new THREE.Color('#8D8A33'),
        emissiveIntensity: 0.25,
        envMapIntensity: 1.2,
      }),
      label: new THREE.MeshStandardMaterial({ map: labelTex, roughness: 0.42, metalness: 0, envMapIntensity: 0.7 }),
      // 병 껍질: 검은 바탕 + 강한 반사 + 가산 혼합 → 반사 하이라이트만 얹힌다 (유리/PET 느낌)
      shellReflect: new THREE.MeshPhysicalMaterial({
        color: '#000000',
        roughness: 0.05,
        metalness: 0,
        clearcoat: 1,
        clearcoatRoughness: 0.04,
        envMapIntensity: 2.6,
        transparent: true,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      }),
      shellTint: new THREE.MeshPhysicalMaterial({
        color: '#E9F0E4',
        transparent: true,
        opacity: ghost ? 0.035 : 0.06,
        roughness: 0.2,
        depthWrite: false,
        side: THREE.DoubleSide,
      }),
      rim: makeRimMaterial('#E6F0D2', ghost ? 1.2 : 0.85),
      pump: new THREE.MeshPhysicalMaterial({ color: '#16703E', roughness: 0.34, clearcoat: 0.6, clearcoatRoughness: 0.25, envMapIntensity: 1.1 }),
      tube: new THREE.MeshPhysicalMaterial({ color: '#ffffff', transparent: true, opacity: 0.16, roughness: 0.1, depthWrite: false }),
    };
  }, [g, ghost]);

  // high 품질에서는 원액 투과 해상도를 높인다
  mats.liquid.thickness = quality === 'high' ? 1.4 : 1.2;

  const surface = useRef<THREE.Mesh>(null);
  const head = useRef<THREE.Group>(null);
  const tmp = useMemo(() => new THREE.Vector3(), []);
  const ptr = useRef(0);

  useFrame(({ clock, pointer }, dt) => {
    const grp = group.current;
    if (!grp) return;
    const t = clock.elapsedTime;
    const d = Math.min(dt, 0.05);
    const squeezing = fx.key === '0>1' && fx.squeeze > 0;
    if (hero) {
      // v2.1 "광고 촬영" 연출: 항상 정면 + ±12° 느린 흔들림 + 마우스 쪽으로 살짝 (라벨이 사라지지 않는다)
      ptr.current += (pointer.x - ptr.current) * Math.min(1, d * 1.5);
      const want = squeezing ? 0 : Math.sin((t / 12) * Math.PI * 2) * 0.21 + ptr.current * 0.12;
      rot.current += (want - rot.current) * Math.min(1, d * (squeezing ? 6 : 2));
      grp.rotation.y = rotationY + rot.current;
    }
    // 펌프 누름 (인트로→1 전환): squeeze 0.12~0.42 구간에서 눌렸다 올라옴
    if (head.current) {
      const s = squeezing ? fx.squeeze : 0;
      const press = THREE.MathUtils.smoothstep(s, 0.1, 0.24) * (1 - THREE.MathUtils.smoothstep(s, 0.3, 0.46));
      head.current.position.y = -press * 0.055 * H;
    }
    // 빛줄기: 7초마다 1.8초 동안 대각선으로 훑고 지나감
    if (hero) {
      const cyc = (t % 7) / 1.8;
      grp.getWorldPosition(tmp);
      sweep.uniforms.uCenter.value.set(tmp.x, tmp.y + H * 0.45, tmp.z);
      if (cyc < 1) {
        const e = cyc * cyc * (3 - 2 * cyc);
        sweep.uniforms.uPos.value = -1.5 + e * 3.2;
        sweep.uniforms.uI.value = Math.sin(cyc * Math.PI) * 0.75;
      } else sweep.uniforms.uI.value = 0;
    }
    // 수위 (부드럽게 따라감)
    fillRef.current += (targetFill - fillRef.current) * Math.min(1, dt * fillSpeed);
    const levelN = fillRef.current * P.neckTop;
    grp.updateWorldMatrix(true, false);
    tmp.set(0, levelN * H, 0).applyMatrix4(grp.matrixWorld);
    clip.constant = tmp.y; // 평면: -y + c >= 0 → y <= c 만 보임
    if (surface.current) {
      const r = radiusAt(levelN) * H * 0.955;
      surface.current.position.y = levelN * H;
      surface.current.scale.set(r, r, 1);
    }
  });

  const nz = P.nozzle;
  return (
    <group ref={group} position={position} rotation-y={rotationY}>
      {/* 원액 */}
      <mesh geometry={g.liquid} material={mats.liquid} renderOrder={0} />
      <mesh ref={surface} material={mats.surface} rotation-x={-Math.PI / 2} renderOrder={1}>
        <circleGeometry args={[1, 64]} />
      </mesh>
      {/* 딥튜브 */}
      <mesh material={mats.tube} position={[0, (P.neckTop * H) / 2 + 0.06, 0]} renderOrder={2}>
        <cylinderGeometry args={[0.022, 0.022, P.neckTop * H - 0.1, 12, 1, true]} />
      </mesh>
      {/* 원액 속 기포 (불투명 → 투과 버퍼에 들어가 원액을 통해 굴절되어 보임) */}
      {hero && <Bubbles fillRef={fillRef} count={quality === 'high' ? 46 : 26} />}
      {/* 라벨 */}
      <mesh geometry={g.label} material={mats.label} position-y={g.labelY} />
      {hero && <mesh geometry={g.label} material={sweep} position-y={g.labelY} renderOrder={6} />}
      {/* 펌프: 칼라(고정) + 대·헤드·노즐(눌림) */}
      <mesh geometry={g.pump} material={mats.pump} />
      <group ref={head}>
        <mesh geometry={g.pumpHead} material={mats.pump} />
        {nz && (
          <RoundedBox
            args={[nz.reach * H, (nz.top - nz.bottom) * H * 0.95, (nz.top - nz.bottom) * H * 0.95]}
            radius={0.03}
            smoothness={3}
            position={[(-nz.reach * H) / 2, ((nz.top + nz.bottom) / 2) * H - 0.01, 0]}
            material={mats.pump}
          />
        )}
      </group>
      {/* 병 껍질 */}
      <mesh geometry={g.shell} material={mats.shellTint} renderOrder={3} />
      <mesh geometry={g.shell} material={mats.shellReflect} renderOrder={4} />
      <mesh geometry={g.shell} material={mats.rim} renderOrder={5} />
      {hero && <mesh geometry={g.shell} material={sweep} renderOrder={6} />}
      {children}
    </group>
  );
}

/** 병 뒤의 은은한 백라이트 (불투명 — 원액 투과가 이 빛을 받아 연두로 빛난다) */
export function BackGlow({
  position = [0, 1.6, -2.6],
  scale = [11, 9],
  color = '#BDB868',
  strength = 0.5,
}: {
  position?: [number, number, number];
  scale?: [number, number];
  color?: string;
  strength?: number;
}) {
  const bg = useDeck((s) => (s.projector ? '#132219' : '#0F1A14'));
  const mat = useMemo(
    () =>
      new THREE.ShaderMaterial({
        uniforms: { uBg: { value: new THREE.Color(bg) }, uGlow: { value: new THREE.Color(color) }, uS: { value: strength } },
        vertexShader: `varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.); }`,
        fragmentShader: `uniform vec3 uBg; uniform vec3 uGlow; uniform float uS; varying vec2 vUv;
          void main(){ vec2 p = (vUv-.5)*vec2(1.0,1.15); float d = length(p)*2.0;
            float g = pow(clamp(1.0-d,0.0,1.0), 2.2) * uS;
            gl_FragColor = vec4(mix(uBg, uGlow, g), 1.0);
#include <colorspace_fragment>
}`,
        fog: false,
      }),
    [bg, color, strength],
  );
  return (
    <mesh position={position} material={mat}>
      <planeGeometry args={scale} />
    </mesh>
  );
}
