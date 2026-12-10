// SPEC §5.1–5.6 — 장면들. 챕터 전환 때 와이프가 화면을 덮은 순간에 통째로 교체된다 (두 장면을 동시에 그리지 않음).
// M1: 장면별 3D는 단순 버전. 시그니처 연출(병목 정체, 방울 굴절, 잎맥 셰이더)은 M2–M3에서 다듬는다.
import * as THREE from 'three';
import { useMemo, useRef } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import { Float, useTexture } from '@react-three/drei';
import { Bottle, BackGlow, BACK_QR_LOCAL, BOTTLE_H, radiusAt, makeRimMaterial, NOZZLE_TIP } from './objects/Bottle';
import { bottleProfile as P } from './objects/bottleProfile';
import { LeafParticles } from './objects/RosemaryParticles';
import { fx, FX_KEY, useDeck } from '../engine/store';
import { NECK_STAGE, slides } from '../deck/slides';
import { cameraShots } from './cameraShots';
import { IMG } from '../assets/manifest';
import usDots from '../assets/usDots.json';

const useViewSlide = () => slides[useDeck((s) => s.view.index)];

// ═════════════════ 인트로→1 짜기: 노즐 끝에 맺혀 카메라로 떨어지는 원액 방울 ═════════════════
function SqueezeDrop() {
  const ref = useRef<THREE.Mesh>(null);
  const geo = useMemo(() => {
    // 위가 뾰족한 물방울 단면
    const pts: THREE.Vector2[] = [];
    for (let i = 0; i <= 32; i++) {
      const t = i / 32; // 0 아래 → 1 위
      const a = t * Math.PI;
      const r = Math.sin(a) * (1 - 0.55 * Math.pow(t, 2.2));
      pts.push(new THREE.Vector2(Math.max(0.0001, r), -Math.cos(a) * 1.15));
    }
    return new THREE.LatheGeometry(pts, 48);
  }, []);
  const mat = useMemo(
    () =>
      new THREE.MeshPhysicalMaterial({
        color: '#F1FAEF',
        transmission: 1,
        thickness: 0.6,
        roughness: 0.02,
        ior: 1.36,
        attenuationColor: new THREE.Color('#A6D3AC'),
        attenuationDistance: 0.8,
        emissive: new THREE.Color('#6FA67B'),
        emissiveIntensity: 0.25,
        clearcoat: 1,
        envMapIntensity: 1.6,
      }),
    [],
  );
  const rim = useMemo(() => makeRimMaterial('#F4F6DC', 0.9, 2.0), []);
  useFrame(() => {
    const m = ref.current;
    if (!m) return;
    const s = fx.key === FX_KEY.squeeze ? fx.squeeze : fx.warm ? 0.5 : 0;
    if (s <= 0.28) {
      m.visible = false;
      return;
    }
    m.visible = true;
    const grow = THREE.MathUtils.smoothstep(s, 0.28, 0.6);
    const fall = THREE.MathUtils.smoothstep(s, 0.6, 1);
    const size = 0.012 + grow * 0.075 + fall * fall * 0.9;
    m.position.set(NOZZLE_TIP.x, NOZZLE_TIP.y - size * 1.1 - fall * 0.55, NOZZLE_TIP.z + fall * fall * 1.05);
    // 맺힐 때는 아래로 늘어지고, 떨어질 땐 둥글어짐
    m.scale.set(size, size * (1 + grow * 0.35 - fall * 0.3), size);
  });
  return (
    <mesh ref={ref} geometry={geo} material={mat} visible={false}>
      <mesh geometry={geo} material={rim} />
    </mesh>
  );
}

// ═════════════════ Intro / Outro — 정면을 향한 히어로 병 (수미상관) ═════════════════
export function IntroScene() {
  return (
    <group>
      <BackGlow position={[0, 1.6, -3]} scale={[12, 9]} strength={0.55} />
      <Float speed={1.2} rotationIntensity={0} floatIntensity={0.35} floatingRange={[-0.06, 0.06]}>
        <Bottle hero />
        <SqueezeDrop />
      </Float>
      <LeafParticles />
      <FloorGlow />
    </group>
  );
}

export function OutroScene() {
  const slide = useViewSlide();
  // §6.2 벤치마킹→선택한 전략: 세 방울이 모여 병으로 흡수 → 거의 빈 병이 다시 가득 차오름 (수미상관: 처음보다 더 채워진 병)
  const refill = useMemo(() => fx.key === FX_KEY.refill, []);
  return (
    <group>
      <BackGlow position={[0, 1.6, -3]} scale={[12, 9]} strength={slide.shot === 'qa' ? 0.6 : 0.42} />
      <Float speed={1.2} rotationIntensity={0} floatIntensity={0.35} floatingRange={[-0.06, 0.06]}>
        <Bottle hero fill={0.97} fillFrom={refill ? 0.1 : undefined} fillSpeed={refill ? 1.0 : undefined} />
      </Float>
      <LeafParticles />
      <FloorGlow />
    </group>
  );
}

function FloorGlow() {
  const mat = useMemo(
    () =>
      new THREE.ShaderMaterial({
        transparent: true,
        depthWrite: false,
        uniforms: { uC: { value: new THREE.Color('#D4D06A') } },
        vertexShader: `varying vec2 vUv; void main(){ vUv=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }`,
        fragmentShader: `uniform vec3 uC; varying vec2 vUv; void main(){ float d=length((vUv-.5)*vec2(1.,2.2))*2.; float a=pow(clamp(1.-d,0.,1.),2.)*.22; gl_FragColor=vec4(uC,a);
#include <colorspace_fragment>
}`,
      }),
    [],
  );
  return (
    <mesh rotation-x={-Math.PI / 2} position={[0, -0.02, 0]} material={mat}>
      <planeGeometry args={[4.5, 4.5]} />
    </mesh>
  );
}

// ═════════════════ Market (챕터 1) — 방울 + 도트 매트릭스 미국 지도 ═════════════════
type DotsJson = { w: number; h: number; dots: [number, number][]; pins: Record<string, [number, number]> };
const D = usDots as unknown as DotsJson;

function DotMapUS({ position = [0, 0.2, -1.6] as [number, number, number], width = 9 }) {
  const { geo, pinGeo } = useMemo(() => {
    const s = width / D.w;
    const arr = new Float32Array(D.dots.length * 3);
    D.dots.forEach(([x, y], i) => {
      arr[i * 3] = (x - D.w / 2) * s;
      arr[i * 3 + 1] = -(y - D.h / 2) * s;
      arr[i * 3 + 2] = (Math.random() - 0.5) * 0.04;
    });
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(arr, 3));
    const pins = Object.values(D.pins);
    const pa = new Float32Array(pins.length * 3);
    pins.forEach(([x, y], i) => {
      pa[i * 3] = (x - D.w / 2) * s;
      pa[i * 3 + 1] = -(y - D.h / 2) * s;
      pa[i * 3 + 2] = 0.05;
    });
    const pg = new THREE.BufferGeometry();
    pg.setAttribute('position', new THREE.BufferAttribute(pa, 3));
    return { geo: g, pinGeo: pg };
  }, [width]);
  const { gl } = useThree();
  // 불투명 + discard → 투과 버퍼에 포함되어 방울을 통해 굴절되어 보인다
  const mat = useMemo(
    () =>
      new THREE.ShaderMaterial({
        uniforms: { uSize: { value: 5.2 * gl.getPixelRatio() }, uC: { value: new THREE.Color('#8FA287') }, uT: { value: 0 } },
        vertexShader: `uniform float uSize; void main(){ vec4 mv = modelViewMatrix*vec4(position,1.); gl_PointSize = uSize * (6.0 / -mv.z); gl_Position = projectionMatrix*mv; }`,
        fragmentShader: `uniform vec3 uC; void main(){ vec2 p = gl_PointCoord-.5; if(dot(p,p)>.25) discard; gl_FragColor = vec4(uC,1.);
#include <colorspace_fragment>
}`,
      }),
    [],
  );
  const pinMat = useMemo(
    () =>
      new THREE.ShaderMaterial({
        uniforms: { uSize: { value: 16 * gl.getPixelRatio() }, uC: { value: new THREE.Color('#D4D06A') }, uT: { value: 0 } },
        vertexShader: `uniform float uSize; uniform float uT; void main(){ vec4 mv = modelViewMatrix*vec4(position,1.); gl_PointSize = uSize*(1.0+0.18*sin(uT*3.0+position.x*4.0)) * (6.0 / -mv.z); gl_Position = projectionMatrix*mv; }`,
        fragmentShader: `uniform vec3 uC; void main(){ vec2 p = gl_PointCoord-.5; float d = dot(p,p); if(d>.25) discard; gl_FragColor = vec4(uC*(d<.06?1.25:0.9),1.);
#include <colorspace_fragment>
}`,
      }),
    [],
  );
  // 데이터 슬라이드에서는 지도가 카드·차트 뒤에서 어른거리지 않게 점을 작고 어둡게 물린다
  const slide = useViewSlide();
  const calm = useRef(0);
  const base = useMemo(() => ({ dot: 5.2 * gl.getPixelRatio(), pin: 16 * gl.getPixelRatio(), c: new THREE.Color('#8FA287'), dark: new THREE.Color('#2C3B31'), pc: new THREE.Color('#D4D06A'), pdark: new THREE.Color('#5A5B36') }), [gl]);
  useFrame(({ clock }, dt) => {
    pinMat.uniforms.uT.value = clock.elapsedTime;
    const want = (slide.dim ?? 0) >= 0.5 ? 1 : slide.template === 'KeyMessage' ? 0.6 : 0;
    calm.current += (want - calm.current) * Math.min(1, dt * 2.5);
    const k = calm.current;
    mat.uniforms.uSize.value = base.dot * (1 - 0.45 * k);
    (mat.uniforms.uC.value as THREE.Color).copy(base.c).lerp(base.dark, k);
    pinMat.uniforms.uSize.value = base.pin * (1 - 0.6 * k);
    (pinMat.uniforms.uC.value as THREE.Color).copy(base.pc).lerp(base.pdark, k);
  });
  return (
    <group position={position} rotation-x={-0.18}>
      <points geometry={geo} material={mat} />
      <points geometry={pinGeo} material={pinMat} />
    </group>
  );
}

function Droplet() {
  const slide = useViewSlide();
  const ref = useRef<THREE.Mesh>(null);
  const quality = useDeck((s) => s.quality);
  const mat = useMemo(
    () =>
      new THREE.MeshPhysicalMaterial({
        color: '#ffffff',
        transmission: 1,
        thickness: 2.4,
        roughness: 0,
        ior: 1.33,
        attenuationColor: new THREE.Color('#D4D06A'),
        attenuationDistance: 5,
        clearcoat: 1,
        clearcoatRoughness: 0,
        envMapIntensity: 1.6,
        specularIntensity: 1,
      }),
    [],
  );
  const rim = useMemo(() => makeRimMaterial('#E8EFC9', 0.6, 2.2), []);
  const goal = useMemo(() => new THREE.Vector3(), []);
  useFrame(({ clock }, dt) => {
    const m = ref.current;
    if (!m) return;
    // 커버: 화면 오른쪽에 크게 (방울 안에 지도가 굴절) / 지도: 오른쪽 위 / 데이터: 화면 밖 오른쪽 위 구석
    const shot = slide.shot ?? 'drop';
    const P3: Record<string, [number, number, number, number]> = {
      drop: [1.35, 0.05, 1.0, 1.0],
      map: [9.5, 4.0, -1.5, 0.45], // 핵심 메시지: 작은 방울이 어두운 공처럼 보여서 화면 밖으로
      data: [7.6, 3.0, -1.5, 0.45],
    };
    const [gx, gy, gz, s] = P3[shot] ?? P3.drop;
    goal.set(gx, gy, gz);
    const k = Math.min(1, dt * 1.8);
    m.position.lerp(goal, k);
    const wob = 1 + Math.sin(clock.elapsedTime * 1.4) * 0.012;
    m.scale.lerp(new THREE.Vector3(s * wob, s * (2 - wob) * 1.02, s * wob), k);
  });
  return (
    <mesh ref={ref} position={[0, 0.05, 1]}>
      <sphereGeometry args={[1, quality === 'high' ? 96 : 64, quality === 'high' ? 64 : 48]} />
      <primitive object={mat} attach="material" />
      <mesh material={rim}>
        <sphereGeometry args={[1.002, 64, 48]} />
      </mesh>
    </mesh>
  );
}

export function MarketScene() {
  return (
    <group>
      <BackGlow position={[0, 0.2, -3.2]} scale={[16, 10]} color="#6C7F55" strength={0.35} />
      <DotMapUS />
      <Droplet />
      <LeafParticles count={60} tint="#B9C9AE" />
    </group>
  );
}

// ═════════════════ Capability (챕터 2) ═════════════════
// 예전의 절차적 로즈마리 가지(원통 바늘잎·이슬)는 뺐다 — 사진이 아닌 식물 모형은 플라스틱처럼 보인다.
// 커버는 실제 제품 라인업(오버레이 ProductLineup)이, 2-4 흐름도는 오버레이의 빛나는 선이 맡는다.
// 3D는 은은한 백라이트와 잎, 그리고 2→3 전환의 거품만 그린다.

// ═════════════════ 근거→해결전략: 거품이 아래에서 폭발적으로 차오름 (§6.2, §5.2 FoamBubbles) ═════════════════
function FoamBubbles() {
  const ref = useRef<THREE.InstancedMesh>(null);
  const quality = useDeck((s) => s.quality);
  const n = quality === 'high' ? 160 : 100;
  const mat = useMemo(() => makeGlowBubbleMaterial('#F1F3E2', 0.05), []);
  const seeds = useMemo(
    () =>
      Array.from({ length: n }, () => ({
        x: -3.2 + Math.random() * 8.4,
        z: 0.4 + Math.random() * 3.2,
        r: 0.06 + Math.pow(Math.random(), 2) * 0.42,
        off: Math.random(),
        w: Math.random() * 10,
      })),
    [n],
  );
  const m4 = useMemo(() => new THREE.Matrix4(), []);
  const q = useMemo(() => new THREE.Quaternion(), []);
  const p = useMemo(() => new THREE.Vector3(), []);
  const sc = useMemo(() => new THREE.Vector3(), []);
  useFrame(({ clock }) => {
    const m = ref.current;
    if (!m) return;
    const e = fx.key === FX_KEY.foam ? fx.exit : fx.warm ? 0.5 : 0;
    m.visible = e > 0;
    if (e <= 0) return;
    const t = clock.elapsedTime;
    for (let i = 0; i < n; i++) {
      const s = seeds[i];
      const rise = Math.max(0, e * 1.35 - s.off * 0.45);
      const y = -3.2 + rise * 7.5;
      p.set(s.x + Math.sin(t * 2 + s.w) * 0.06, y, s.z);
      sc.setScalar(rise > 0 ? s.r * (0.55 + e * 0.7) : 0.0001);
      m4.compose(p, q, sc);
      m.setMatrixAt(i, m4);
    }
    m.instanceMatrix.needsUpdate = true;
  });
  return (
    <instancedMesh ref={ref} args={[undefined, mat, n]} visible={false} frustumCulled={false} renderOrder={8}>
      <sphereGeometry args={[1, 24, 16]} />
    </instancedMesh>
  );
}

export function CapabilityScene() {
  return (
    <group>
      <BackGlow position={[0, 0.3, -3.5]} scale={[18, 11]} color="#5E7C52" strength={0.45} />
      <FoamBubbles />
      <LeafParticles count={70} center={[0, 0.5, -4.5]} />
    </group>
  );
}

// ═════════════════ Bottleneck (챕터 3) — 몸통에서 올라온 흐름이 목에서 막히는 장면 ═════════════════
// 입자의 길: 몸통(위로) → 목 → 펌프 대 → 노즐(왼쪽) → 분사.
//  · 흐름이 뚫려 있을 때: 노즐 끝에서 빛나는 안개가 힘차게 뿜어져 나온다 (역량 → 성과)
//  · 정체(병목 화면의 jamAt 단계부터, 그 다음 근거 종합 화면까지): 대부분이 목 아래에 붉게 쌓이고, 분사는 가는 한 줄기만 남는다
const NECK = P.neckTop;
const HEAD_Y = (P.nozzle.top + P.nozzle.bottom) / 2;
const RISE = HEAD_Y - NECK; // 목 → 헤드
const REACH = P.nozzle.reach; // 헤드 → 노즐 끝
const SPRAY = 0.5; // 노즐 끝 → 사라질 때까지 (정규화 길이)

function FlowParticles() {
  const quality = useDeck((s) => s.quality);
  const n = quality === 'high' ? 1500 : 850;
  const slide = useViewSlide();
  const build = useDeck((s) => s.view.build);
  const { gl } = useThree();
  const data = useMemo(() => {
    const s = new Float32Array(n); // 길 위의 위치
    const a = new Float32Array(n);
    const rf = new Float32Array(n);
    const jam = new Float32Array(n); // 정체 때 멈춰 서는 높이
    const sp = new Float32Array(n * 2); // 분사 방향 퍼짐
    for (let i = 0; i < n; i++) {
      s[i] = Math.random() * (i % 5 >= 3 ? 0.5 : NECK); // 잔잔한 입자는 몸통 안에서만 시작 (한 줄로 뭉치지 않게)
      a[i] = Math.random() * Math.PI * 2;
      rf[i] = Math.sqrt(Math.random()) * 0.82;
      jam[i] = NECK - 0.012 - Math.pow(Math.random(), 1.7) * 0.15;
      sp[i * 2] = (Math.random() - 0.5) * 2;
      sp[i * 2 + 1] = (Math.random() - 0.5) * 2;
    }
    return { s, a, rf, jam, sp };
  }, [n]);
  const geo = useMemo(() => {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(n * 3), 3));
    g.setAttribute('aHot', new THREE.BufferAttribute(new Float32Array(n), 1));
    g.setAttribute('aFade', new THREE.BufferAttribute(new Float32Array(n).fill(1), 1));
    return g;
  }, [n]);
  const mat = useMemo(
    () =>
      new THREE.ShaderMaterial({
        uniforms: { uSize: { value: 6.4 * gl.getPixelRatio() }, uA: { value: new THREE.Color('#E6E38C') }, uB: { value: new THREE.Color('#F0704F') }, uAlert: { value: 0 } },
        vertexShader: `attribute float aHot; attribute float aFade; varying float vHot; varying float vFade; uniform float uSize;
          void main(){ vHot=aHot; vFade=aFade; vec4 mv=modelViewMatrix*vec4(position,1.); gl_PointSize=uSize*(0.7+0.5*aFade)*(6.0/-mv.z); gl_Position=projectionMatrix*mv; }`,
        fragmentShader: `uniform vec3 uA; uniform vec3 uB; uniform float uAlert; varying float vHot; varying float vFade;
          void main(){ vec2 p=gl_PointCoord-.5; float d=dot(p,p)*4.0; if(d>1.0) discard;
            float a = (1.0-d); a = a*a*0.62*vFade;
            vec3 c = mix(uA,uB,vHot*uAlert); gl_FragColor=vec4(c*a,a);
#include <colorspace_fragment>
}`,
        transparent: true,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        depthTest: false, // 초록 펌프 속을 지나는 흐름도 비쳐 보이게 (X-ray 느낌)
      }),
    [],
  );
  const alert = useRef(0);
  const speed = useRef(0.5);
  useFrame(({ clock }, dtRaw) => {
    const dt = Math.min(dtRaw, 0.05);
    const t = clock.elapsedTime;
    const onNeck = slide.id === NECK_STAGE.id;
    const wantSpeed = onNeck ? (build >= NECK_STAGE.flowAt ? 1 : 0.06) : 0.45;
    const wantAlert = onNeck ? (build >= NECK_STAGE.jamAt ? 1 : 0) : slide.id === NECK_STAGE.after ? 1 : 0;
    speed.current += (wantSpeed - speed.current) * Math.min(1, dt * 1.5);
    alert.current += (wantAlert - alert.current) * Math.min(1, dt * 1.2);
    mat.uniforms.uAlert.value = alert.current;
    const jammed = alert.current > 0.5;
    const pos = geo.attributes.position.array as Float32Array;
    const hot = geo.attributes.aHot.array as Float32Array;
    const fade = geo.attributes.aFade.array as Float32Array;
    const shoulder = 0.5;
    const H = BOTTLE_H;
    for (let i = 0; i < n; i++) {
      let s = data.s[i];
      const drifter = i % 5 >= 3; // 40%는 몸통에 머무는 잔잔한 입자 (몸통이 비어 보이지 않게)
      const leaks = i % 26 === 0; // 정체 중에도 목을 통과하는 소수
      if (s < NECK) {
        const k = THREE.MathUtils.smoothstep(s, shoulder, NECK);
        if (drifter) {
          s += 0.03 * speed.current * dt;
          if (s > shoulder) s = Math.random() * 0.03;
        } else {
          const stop = jammed && !leaks ? data.jam[i] : 9;
          const v = (0.3 * (1 - k) + 0.1 * k) * speed.current;
          s = Math.min(s + v * dt, stop);
        }
        data.a[i] += dt * 0.15 * speed.current;
        const held = jammed && !drifter && !leaks && s >= data.jam[i] - 0.002;
        const jit = held ? Math.sin(t * 9 + i) * 0.006 : 0;
        const r = radiusAt(s) * H * 0.88 * data.rf[i];
        pos[i * 3] = Math.cos(data.a[i]) * r;
        pos[i * 3 + 1] = (s + jit) * H;
        pos[i * 3 + 2] = Math.sin(data.a[i]) * r;
        hot[i] = held ? 1 : k * 0.5;
        fade[i] = 1;
      } else {
        // 목을 지난 입자: 대 → 노즐 → 분사
        s += (s < NECK + RISE + REACH ? 0.55 : 0.42) * Math.max(0.25, speed.current) * dt;
        const u = s - NECK;
        if (u < RISE) {
          const w = 0.012 * H * data.rf[i];
          pos[i * 3] = Math.cos(data.a[i]) * w;
          pos[i * 3 + 1] = (NECK + u) * H;
          pos[i * 3 + 2] = Math.sin(data.a[i]) * w;
          fade[i] = 0.7;
        } else if (u < RISE + REACH) {
          const w = 0.009 * H * data.rf[i];
          pos[i * 3] = -(u - RISE) * H;
          pos[i * 3 + 1] = HEAD_Y * H + Math.cos(data.a[i]) * w;
          pos[i * 3 + 2] = Math.sin(data.a[i]) * w;
          fade[i] = 0.7;
        } else {
          const q = (u - RISE - REACH) / SPRAY; // 0..1
          const spread = (0.012 + q * 0.24) * H;
          pos[i * 3] = -(REACH + q * SPRAY) * H;
          pos[i * 3 + 1] = HEAD_Y * H + data.sp[i * 2] * spread - q * q * 0.1 * H;
          pos[i * 3 + 2] = data.sp[i * 2 + 1] * spread;
          fade[i] = Math.max(0, 1 - q * q) * 1.5;
          if (q >= 1) {
            s = 0.01;
            data.a[i] = Math.random() * Math.PI * 2;
          }
        }
        hot[i] = 0;
      }
      if (!drifter && s >= NECK && s < NECK + 1e-4) s = NECK + 1e-4;
      data.s[i] = s;
    }
    geo.attributes.position.needsUpdate = true;
    geo.attributes.aHot.needsUpdate = true;
    geo.attributes.aFade.needsUpdate = true;
  });
  return <points geometry={geo} material={mat} frustumCulled={false} renderOrder={9} />;
}

/** 목을 조이는 붉은 고리 — 정체가 시작되면 맥박처럼 뛴다 */
function NeckRing() {
  const slide = useViewSlide();
  const build = useDeck((s) => s.view.build);
  const ring = useRef<THREE.Mesh>(null);
  const ripple = useRef<THREE.Mesh>(null);
  const R = radiusAt(NECK - 0.02) * BOTTLE_H * 1.35;
  const mk = () => new THREE.MeshBasicMaterial({ color: '#F0704F', transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, depthTest: false });
  const m1 = useMemo(mk, []);
  const m2 = useMemo(mk, []);
  const a = useRef(0);
  useFrame(({ clock }, dt) => {
    const want = (slide.id === NECK_STAGE.id && build >= NECK_STAGE.jamAt) || slide.id === NECK_STAGE.after || fx.warm ? 1 : 0;
    a.current += (want - a.current) * Math.min(1, dt * 2);
    const t = clock.elapsedTime;
    const beat = 0.5 + 0.5 * Math.sin(t * 4.2);
    m1.opacity = a.current * (0.55 + 0.4 * beat);
    const cyc = (t * 0.7) % 1;
    m2.opacity = a.current * (1 - cyc) * 0.5;
    if (ripple.current) ripple.current.scale.setScalar(1 + cyc * 1.1);
    if (ring.current) ring.current.scale.setScalar(1 - 0.05 * beat * a.current);
  });
  const y = (NECK - 0.012) * BOTTLE_H;
  return (
    <group position={[0, y, 0]} rotation-x={Math.PI / 2}>
      <mesh ref={ring} material={m1} renderOrder={10}>
        <torusGeometry args={[R, 0.014, 12, 72]} />
      </mesh>
      <mesh ref={ripple} material={m2} renderOrder={10}>
        <torusGeometry args={[R, 0.007, 8, 72]} />
      </mesh>
    </group>
  );
}

// ═════════════════ 병목→역량: 병목에 막힌 방울이 부풀다가 터짐 (§6.2) ═════════════════
const glowBubbleVert = /* glsl */ `varying vec3 vN; varying vec3 vW;
  void main(){
    mat4 m = modelMatrix;
    #ifdef USE_INSTANCING
      m = modelMatrix * instanceMatrix;
    #endif
    vec4 wp = m * vec4(position, 1.0); vW = wp.xyz; vN = normalize(mat3(m) * normal);
    gl_Position = projectionMatrix * viewMatrix * wp; }`;
const glowBubbleFrag = /* glsl */ `uniform vec3 uC; uniform float uFill; uniform float uAlpha; varying vec3 vN; varying vec3 vW;
  void main(){ vec3 V = normalize(cameraPosition - vW); vec3 N = normalize(vN);
    float f = pow(1.0 - abs(dot(N, V)), 1.8);
    vec3 L = normalize(vec3(-0.5, 0.8, 0.6)); float s = pow(max(dot(N, normalize(L + V)), 0.0), 70.0);
    vec3 col = uC * (f * 1.2 + uFill) + vec3(s);
    float a = clamp(f * 0.95 + uFill * 0.6 + s, 0.0, 1.0) * uAlpha;
    gl_FragColor = vec4(col, a);
#include <colorspace_fragment>
}`;

export function makeGlowBubbleMaterial(color: string, fill = 0.08) {
  return new THREE.ShaderMaterial({
    vertexShader: glowBubbleVert,
    fragmentShader: glowBubbleFrag,
    uniforms: { uC: { value: new THREE.Color(color) }, uFill: { value: fill }, uAlpha: { value: 1 } },
    transparent: true,
    depthWrite: false,
  });
}

function NeckBurst() {
  const drop = useRef<THREE.Mesh>(null);
  const shards = useRef<THREE.InstancedMesh>(null);
  const { camera } = useThree();
  const n = 70;
  const dropMat = useMemo(() => makeGlowBubbleMaterial('#E3DD8E', 0.22), []);
  const shardMat = useMemo(() => makeGlowBubbleMaterial('#E8E59A', 0.35), []);
  const dirs = useMemo(
    () =>
      Array.from({ length: n }, () => ({
        d: new THREE.Vector3(Math.random() - 0.5, Math.random() - 0.35, Math.random() - 0.5).normalize(),
        v: 1.2 + Math.random() * 2.6,
        s: 0.03 + Math.random() * 0.07,
      })),
    [],
  );
  const center = useMemo(() => new THREE.Vector3(0, (P.neckTop - 0.06) * BOTTLE_H, 0), []);
  const tmp = useMemo(() => new THREE.Vector3(), []);
  const m4 = useMemo(() => new THREE.Matrix4(), []);
  const q = useMemo(() => new THREE.Quaternion(), []);
  const sc = useMemo(() => new THREE.Vector3(), []);
  useFrame(() => {
    const d = drop.current;
    const sh = shards.current;
    if (!d || !sh) return;
    const e = fx.key === FX_KEY.burst ? fx.exit : fx.warm ? 0.7 : 0;
    d.visible = e > 0 && e < 0.86;
    sh.visible = e > 0.6;
    if (e <= 0) return;
    // 와이프가 터지는 지점에서 퍼지도록 화면 좌표를 계산해 넘긴다
    if (!fx.warm) {
      d.getWorldPosition(tmp).project(camera);
      fx.wipe.ox = (tmp.x + 1) / 2;
      fx.wipe.oy = (1 - tmp.y) / 2;
    }
    const swell = THREE.MathUtils.smoothstep(e, 0, 0.62);
    const burst = THREE.MathUtils.smoothstep(e, 0.62, 0.82);
    const r = (0.07 + swell * swell * 0.5) * (1 + burst * 0.8);
    d.scale.setScalar(r);
    dropMat.uniforms.uAlpha.value = 1 - burst;
    for (let i = 0; i < n; i++) {
      const it = dirs[i];
      tmp.copy(center).addScaledVector(it.d, burst * it.v);
      sc.setScalar(it.s * (1 - burst * 0.4));
      m4.compose(tmp, q, sc);
      sh.setMatrixAt(i, m4);
    }
    sh.instanceMatrix.needsUpdate = true;
    shardMat.uniforms.uAlpha.value = 1 - THREE.MathUtils.smoothstep(e, 0.85, 1);
  });
  return (
    <group>
      <mesh ref={drop} position={center} material={dropMat} visible={false} renderOrder={7}>
        <sphereGeometry args={[1, 48, 32]} />
      </mesh>
      <instancedMesh ref={shards} args={[undefined, shardMat, n]} visible={false} frustumCulled={false} renderOrder={7}>
        <sphereGeometry args={[1, 16, 12]} />
      </instancedMesh>
    </group>
  );
}

export function BottleneckScene() {
  return (
    <group>
      <BackGlow position={[0, 1.6, -3]} scale={[12, 9]} color="#8E9A5E" strength={0.4} />
      <Bottle ghost rotationY={0.5} fill={0.92}>
        <FlowParticles />
        <NeckRing />
        <NeckBurst />
      </Bottle>
      <LeafParticles count={50} tint="#A8B89C" />
    </group>
  );
}

// ═════════════════ Benchmark (챕터 4) — 세 방울 안의 세 제품 (가짜 굴절, §5.5) ═════════════════
const dropVert = `varying vec3 vN; varying vec3 vW; void main(){ vec4 wp=modelMatrix*vec4(position,1.); vW=wp.xyz; vN=normalize(mat3(modelMatrix)*normal); gl_Position=projectionMatrix*viewMatrix*wp; }`;
const dropFrag = `uniform vec3 uRim; varying vec3 vN; varying vec3 vW;
  void main(){ vec3 V=normalize(cameraPosition-vW); vec3 N=normalize(vN);
    float f=pow(1.0-max(dot(N,V),0.0),2.2);
    vec3 L=normalize(vec3(-0.5,0.8,0.6)); vec3 Hh=normalize(L+V); float s=pow(max(dot(N,Hh),0.0),220.0)*0.55;
    vec3 L2=normalize(vec3(0.7,-0.2,0.5)); float s2=pow(max(dot(N,normalize(L2+V)),0.0),60.0)*0.12;
    vec3 col=uRim*f*1.25 + vec3(s+s2);
    float a=clamp(f*0.9+s+s2+0.035,0.0,1.0);
    gl_FragColor=vec4(col,a);
#include <colorspace_fragment>
}`;

// 방울 배치 [x, y, scale]. v5의 벤치마킹 장면 화면(대안 비교·벤치마킹)은 표·카드라서 제품을 오버레이의 선명한 컷으로 보여 주고
// 방울은 화면 아래에 숨겨 둔다. 다음 화면(선택한 전략)으로 넘어갈 때 아래에서 올라와 하나로 모인다.
const HIDE: [number, number, number][] = [
  [-3.2, -4, 0],
  [0, -4, 0],
  [3.2, -4, 0],
];

function BrandDrop({ idx, img, rim, phase }: { idx: number; img: string; rim: string; phase: number }) {
  const tex = useTexture(img);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  const aspect = (tex.image as HTMLImageElement | undefined) ? (tex.image as HTMLImageElement).width / (tex.image as HTMLImageElement).height : 0.45;
  const layout = HIDE[idx];
  const outer = useRef<THREE.Group>(null);
  const goal = useMemo(() => new THREE.Vector3(), []);
  // §6.2 벤치마킹→선택한 전략: 세 방울이 가운데로 모여 하나가 된다
  const base = useRef({ p: new THREE.Vector3(layout[0], layout[1], 0), s: Math.max(0.0001, layout[2]) });
  const CENTER = useMemo(() => new THREE.Vector3(0, 0.2, 0), []);
  const g = useRef<THREE.Group>(null);
  const prod = useRef<THREE.Mesh>(null);
  const mat = useMemo(
    () =>
      new THREE.ShaderMaterial({
        vertexShader: dropVert,
        fragmentShader: dropFrag,
        uniforms: { uRim: { value: new THREE.Color(rim) } },
        transparent: true,
        depthWrite: false,
      }),
    [rim],
  );
  useFrame(({ clock }, dt) => {
    const t = clock.elapsedTime + phase;
    const o = outer.current;
    if (o) {
      const b = base.current;
      const k = Math.min(1, dt * 2.2);
      goal.set(layout[0], layout[1], 0);
      b.p.lerp(goal, k);
      b.s = THREE.MathUtils.lerp(b.s, Math.max(0.0001, layout[2]), k);
      o.position.copy(b.p);
      let s = b.s;
      if (fx.key === FX_KEY.refill && fx.exit > 0) {
        const e = THREE.MathUtils.smoothstep(fx.exit, 0, 0.85);
        o.position.lerp(CENTER, e);
        s = THREE.MathUtils.lerp(Math.max(b.s, 0.5), 0.35, e);
      }
      o.scale.setScalar(s);
      o.visible = s > 0.01;
    }
    if (g.current) {
      g.current.position.y = Math.sin(t * 0.8) * 0.07;
      const w = 1 + Math.sin(t * 1.3) * 0.015;
      g.current.scale.set(w, 2 - w, w);
    }
    if (prod.current) prod.current.rotation.y = Math.sin(t * 0.5) * 0.25;
  });
  const h = 1.45;
  return (
    <group ref={outer} position={base.current.p.toArray()} scale={base.current.s}>
      <group ref={g}>
        <mesh ref={prod} position={[0, -0.05, 0]} renderOrder={1}>
          <planeGeometry args={[h * aspect, h]} />
          <meshBasicMaterial map={tex} transparent alphaTest={0.02} toneMapped={false} />
        </mesh>
        <mesh material={mat} renderOrder={2}>
          <sphereGeometry args={[1.05, 64, 48]} />
        </mesh>
      </group>
    </group>
  );
}

export function BenchmarkScene() {
  return (
    <group>
      <BackGlow position={[0, 0.3, -3.2]} scale={[18, 10]} color="#7E7E58" strength={0.3} />
      <BrandDrop idx={0} img={IMG.avedaCutout} rim="#B8957F" phase={0} />
      <BrandDrop idx={1} img={IMG.dalbaMist} rim="#C99A4B" phase={1.7} />
      <BrandDrop idx={2} img={IMG.shampoo} rim="#D4D06A" phase={3.1} />
      <LeafParticles count={50} tint="#A8B89C" center={[0, 0, -5]} />
    </group>
  );
}

useTexture.preload(IMG.avedaCutout);
useTexture.preload(IMG.dalbaMist);
useTexture.preload(IMG.shampoo);
useTexture.preload(IMG.rootEnhancer);

// ═════════════════ Demo (결과물 시연) — 병이 한 바퀴 돌고 뒷면 QR로 다가간다 ═════════════════
// 카메라는 demo.stage 에 서 있고 병(rig)이 움직인다. 단계(빌드)마다 병이 서는 자리:
//   0   한 바퀴 반 돌아 뒷면을 보이면서 카메라 앞으로 다가와, 뒷면 라벨의 QR이 화면 가운데에 온다
//   1   평면 QR 카드가 떨어져 나오면 오른쪽 뒤로 물러나 천천히 돈다
//   2~  화면 밖 (휴대폰·본사 화면에 자리를 내준다)
const DEMO_CAM = cameraShots.demo.stage;
const QR_ON_SCREEN = 0.45; // 다가갔을 때 QR 한 변 ÷ 화면 높이
const HALF_FOV_TAN = Math.tan(THREE.MathUtils.degToRad(35 / 2));
const smooth = (x: number) => x * x * (3 - 2 * x);

export function DemoScene() {
  const build = useDeck((s) => s.view.build);
  const rig = useRef<THREE.Group>(null);
  const { camera } = useThree();
  // played = 처음 들어왔을 때의 "한 바퀴 → 다가감"을 이미 보여 줬는지 (뒤 화면에서 돌아왔으면 다시 틀지 않는다)
  const st = useRef({ t: 0, angle: 0, played: build > 0 });
  const pose = useMemo(() => {
    const d = BACK_QR_LOCAL.side / (QR_ON_SCREEN * 2 * HALF_FOV_TAN); // QR 면에서 카메라까지
    return {
      home: new THREE.Vector3(0, 0, 0),
      close: new THREE.Vector3(DEMO_CAM.target[0], DEMO_CAM.target[1] - BACK_QR_LOCAL.y, DEMO_CAM.pos[2] - d - BACK_QR_LOCAL.r),
      aside: new THREE.Vector3(2.75, 0.05, -0.6),
      away: new THREE.Vector3(8.5, 0, -2.5),
    };
  }, []);
  const top = useMemo(() => new THREE.Vector3(), []);
  const bottom = useMemo(() => new THREE.Vector3(), []);

  useFrame((_, dtRaw) => {
    const g = rig.current;
    if (!g) return;
    const dt = Math.min(dtRaw, 0.05);
    const s = st.current;
    if (build === 0 && !s.played) {
      // 1초 숨을 고르고 → 한 바퀴 반(앞 → 뒤) → 돌면서 다가간다
      if (!fx.warm) s.t += dt;
      s.angle = smooth(THREE.MathUtils.clamp((s.t - 1.0) / 5.4, 0, 1)) * Math.PI * 3;
      g.position.lerpVectors(pose.home, pose.close, smooth(THREE.MathUtils.clamp((s.t - 3.4) / 3.6, 0, 1)));
      if (s.t > 7.2) s.played = true;
    } else {
      const k = 1 - Math.exp(-dt * 3.2);
      if (build === 0) {
        // 뒤 단계에서 돌아왔을 때: 가장 가까운 "뒷면이 정면" 각도로 곧장 QR 앞에 선다
        const want = Math.PI + Math.PI * 2 * Math.round((s.angle - Math.PI) / (Math.PI * 2));
        s.angle += (want - s.angle) * k;
        g.position.lerp(pose.close, k);
      } else {
        s.played = true;
        s.angle += dt * 0.35; // 물러난 뒤에는 천천히 계속 돈다
        g.position.lerp(build === 1 ? pose.aside : pose.away, k);
      }
    }
    g.rotation.y = s.angle;

    // 뒷면 QR의 화면 위치를 오버레이에 넘긴다 (평면 QR 카드가 여기서 떨어져 나온다)
    g.updateWorldMatrix(true, false);
    top.set(0, BACK_QR_LOCAL.y + BACK_QR_LOCAL.side / 2, -BACK_QR_LOCAL.r).applyMatrix4(g.matrixWorld).project(camera);
    bottom.set(0, BACK_QR_LOCAL.y - BACK_QR_LOCAL.side / 2, -BACK_QR_LOCAL.r).applyMatrix4(g.matrixWorld).project(camera);
    fx.qr.x = (top.x + bottom.x) / 4 + 0.5;
    fx.qr.y = 0.5 - (top.y + bottom.y) / 4;
    fx.qr.s = Math.abs(top.y - bottom.y) / 2;
    // 뒷면이 카메라를 보고 있고 충분히 가까울 때만 "QR이 보인다"
    fx.qr.seen = Math.cos(s.angle - Math.PI) > 0.92 && fx.qr.s > 0.3;
  });

  return (
    <group>
      <BackGlow position={[0, 1.6, -3]} scale={[13, 9]} strength={0.5} />
      <group ref={rig}>
        <Bottle back={build >= 1 ? 'empty' : 'qr'} />
      </group>
      <LeafParticles count={60} />
      <FloorGlow />
    </group>
  );
}
