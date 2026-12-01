// SPEC §5.1–5.6 — 장면들. 챕터 전환 때 와이프가 화면을 덮은 순간에 통째로 교체된다 (두 장면을 동시에 그리지 않음).
// M1: 장면별 3D는 단순 버전. 시그니처 연출(병목 정체, 방울 굴절, 잎맥 셰이더)은 M2–M3에서 다듬는다.
import * as THREE from 'three';
import { useMemo, useRef } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import { Float, useTexture } from '@react-three/drei';
import { Bottle, BackGlow, BOTTLE_H, radiusAt, makeRimMaterial, NOZZLE_TIP } from './objects/Bottle';
import { bottleProfile as P } from './objects/bottleProfile';
import { LeafParticles } from './objects/RosemaryParticles';
import { fx, useDeck } from '../engine/store';
import { slides } from '../deck/slides';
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
        color: '#FBF8DC',
        transmission: 1,
        thickness: 0.6,
        roughness: 0.02,
        ior: 1.36,
        attenuationColor: new THREE.Color('#D8CF6E'),
        attenuationDistance: 0.8,
        emissive: new THREE.Color('#B5AE4E'),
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
    const s = fx.key === '0>1' ? fx.squeeze : fx.warm ? 0.5 : 0;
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
  // §6.2 4→아웃트로: 세 방울이 모여 병으로 흡수 → 거의 빈 병이 다시 가득 차오름 (수미상관: 처음보다 더 채워진 병)
  const refill = useMemo(() => fx.key === '4>5', []);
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
  useFrame(({ clock }) => {
    pinMat.uniforms.uT.value = clock.elapsedTime;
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

// ═════════════════ Capability (챕터 2) — 로즈마리 가지 매크로 + 잎맥 빛 ═════════════════
function Sprig() {
  const { curve, stem, needles, glow } = useMemo(() => {
    const curve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(-4.2, -1.5, -0.4),
      new THREE.Vector3(-2.2, -0.6, 0.1),
      new THREE.Vector3(0, -0.15, 0.2),
      new THREE.Vector3(2.2, 0.55, 0),
      new THREE.Vector3(4.4, 1.5, -0.5),
    ]);
    const stem = new THREE.TubeGeometry(curve, 200, 0.05, 10, false);
    const glow = new THREE.TubeGeometry(curve, 200, 0.07, 10, false);
    // 바늘잎 배치 (마주나기, 끝으로 갈수록 짧게)
    const needles: { pos: THREE.Vector3; quat: THREE.Quaternion; len: number }[] = [];
    const up = new THREE.Vector3(0, 1, 0);
    for (let i = 0; i < 64; i++) {
      const t = 0.03 + (i / 64) * 0.94;
      const p = curve.getPointAt(t);
      const tan = curve.getTangentAt(t);
      const side = new THREE.Vector3().crossVectors(tan, new THREE.Vector3(0, 0, 1)).normalize();
      for (const sgn of [1, -1]) {
        const ang = THREE.MathUtils.degToRad(48 + Math.random() * 14);
        const dir = tan
          .clone()
          .multiplyScalar(Math.cos(ang))
          .addScaledVector(side, sgn * Math.sin(ang))
          .add(new THREE.Vector3(0, 0, (Math.random() - 0.3) * 0.5))
          .normalize();
        const len = 0.95 - t * 0.45 + (Math.random() - 0.5) * 0.12;
        const quat = new THREE.Quaternion().setFromUnitVectors(up, dir);
        needles.push({ pos: p.clone().addScaledVector(dir, len / 2), quat, len });
      }
    }
    return { curve, stem, needles, glow };
  }, []);

  const needleGeo = useMemo(() => {
    const g = new THREE.CylinderGeometry(0.012, 0.038, 1, 6, 1);
    g.scale(1, 1, 0.42);
    return g;
  }, []);
  const needleMat = useMemo(
    () =>
      new THREE.MeshPhysicalMaterial({
        color: '#3E6A44',
        roughness: 0.42,
        sheen: 0.6,
        sheenColor: new THREE.Color('#A9CDA4'),
        clearcoat: 0.35,
        clearcoatRoughness: 0.4,
        envMapIntensity: 0.9,
      }),
    [],
  );
  const stemMat = useMemo(() => new THREE.MeshStandardMaterial({ color: '#5E7B4B', roughness: 0.6 }), []);
  const inst = useRef<THREE.InstancedMesh>(null);
  useMemo(() => {
    requestAnimationFrame(() => {
      const m = inst.current;
      if (!m) return;
      const m4 = new THREE.Matrix4();
      needles.forEach((n, i) => {
        m4.compose(n.pos, n.quat, new THREE.Vector3(1, n.len, 1));
        m.setMatrixAt(i, m4);
      });
      m.instanceMatrix.needsUpdate = true;
    });
  }, [needles]);

  // 잎맥(줄기)을 따라 흐르는 빛 — uv.x = 줄기 방향
  const glowMat = useMemo(
    () =>
      new THREE.ShaderMaterial({
        transparent: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        uniforms: { uHead: { value: 0 }, uC: { value: new THREE.Color('#E3E08A') } },
        vertexShader: `varying vec2 vUv; void main(){ vUv=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }`,
        fragmentShader: `uniform float uHead; uniform vec3 uC; varying vec2 vUv;
          void main(){ float d = vUv.x - uHead; float band = exp(-d*d*900.0); float trail = smoothstep(-0.35,0.0,d)*step(d,0.0)*0.35;
            float a = band + trail; gl_FragColor = vec4(uC*a, a); }`,
      }),
    [],
  );
  const slide = useViewSlide();
  const build = useDeck((s) => s.view.build);
  const head = useRef(0);
  useFrame(({ clock }, dt) => {
    // flow 슬라이드: 빌드마다 노드 위치까지 빛이 이동 / 그 외: 천천히 반복
    let target: number;
    if (slide.shot === 'flow') target = [0, 0.1, 0.37, 0.64, 0.92][Math.min(4, build)];
    else target = (clock.elapsedTime * 0.08) % 1.3;
    if (slide.shot === 'flow') head.current += (target - head.current) * Math.min(1, dt * 2.5);
    else head.current = target;
    glowMat.uniforms.uHead.value = head.current;
  });

  return (
    <group rotation={[0.25, -0.15, 0.08]}>
      <mesh geometry={stem} material={stemMat} />
      <mesh geometry={glow} material={glowMat} />
      <instancedMesh ref={inst} args={[needleGeo, needleMat, needles.length]} frustumCulled={false} />
      <Dew curve={curve} />
    </group>
  );
}

/** 잎 위의 작은 물방울 (공식 사진의 기포 느낌) */
function Dew({ curve }: { curve: THREE.CatmullRomCurve3 }) {
  const ref = useRef<THREE.InstancedMesh>(null);
  const n = 28;
  const mat = useMemo(
    () => new THREE.MeshPhysicalMaterial({ color: '#E3ECD8', roughness: 0.02, clearcoat: 1, transparent: true, opacity: 0.55, envMapIntensity: 2.2 }),
    [],
  );
  useMemo(() => {
    requestAnimationFrame(() => {
      const m = ref.current;
      if (!m) return;
      const m4 = new THREE.Matrix4();
      for (let i = 0; i < n; i++) {
        const p = curve.getPointAt(Math.random());
        p.add(new THREE.Vector3((Math.random() - 0.5) * 1.4, (Math.random() - 0.5) * 1.2, 0.25 + Math.random() * 0.3));
        const s = 0.025 + Math.random() * 0.06;
        m4.compose(p, new THREE.Quaternion(), new THREE.Vector3(s, s, s));
        m.setMatrixAt(i, m4);
      }
      m.instanceMatrix.needsUpdate = true;
    });
  }, [curve]);
  return (
    <instancedMesh ref={ref} args={[undefined, mat, n]} frustumCulled={false}>
      <sphereGeometry args={[1, 16, 12]} />
    </instancedMesh>
  );
}

// ═════════════════ 2→3: 거품이 아래에서 폭발적으로 차오름 (§6.2, §5.2 FoamBubbles) ═════════════════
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
    const e = fx.key === '2>3' ? fx.exit : fx.warm ? 0.5 : 0;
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
      <Float speed={0.8} rotationIntensity={0.08} floatIntensity={0.25}>
        <Sprig />
      </Float>
      <FoamBubbles />
      <LeafParticles count={70} center={[0, 0.5, -4.5]} />
    </group>
  );
}

// ═════════════════ Bottleneck (챕터 3) — 병 단면 + 목에서 정체되는 입자 ═════════════════
function FlowParticles() {
  const quality = useDeck((s) => s.quality);
  const n = quality === 'high' ? 1400 : 800;
  const slide = useViewSlide();
  const build = useDeck((s) => s.view.build);
  const { gl } = useThree();
  const data = useMemo(() => {
    const y = new Float32Array(n);
    const a = new Float32Array(n);
    const rf = new Float32Array(n);
    for (let i = 0; i < n; i++) {
      y[i] = Math.random() * P.neckTop;
      a[i] = Math.random() * Math.PI * 2;
      rf[i] = Math.sqrt(Math.random()) * 0.82;
    }
    return { y, a, rf };
  }, [n]);
  const geo = useMemo(() => {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(n * 3), 3));
    g.setAttribute('aHot', new THREE.BufferAttribute(new Float32Array(n), 1));
    return g;
  }, [n]);
  const mat = useMemo(
    () =>
      new THREE.ShaderMaterial({
        uniforms: { uSize: { value: 7 * gl.getPixelRatio() }, uA: { value: new THREE.Color('#D4D06A') }, uB: { value: new THREE.Color('#D9644A') }, uAlert: { value: 0 } },
        vertexShader: `attribute float aHot; varying float vHot; uniform float uSize; void main(){ vHot=aHot; vec4 mv=modelViewMatrix*vec4(position,1.); gl_PointSize=uSize*(6.0/-mv.z); gl_Position=projectionMatrix*mv; }`,
        fragmentShader: `uniform vec3 uA; uniform vec3 uB; uniform float uAlert; varying float vHot; void main(){ vec2 p=gl_PointCoord-.5; if(dot(p,p)>.25) discard; vec3 c = mix(uA,uB,vHot*uAlert); gl_FragColor=vec4(c,1.);
#include <colorspace_fragment>
}`,
      }),
    [],
  );
  const alert = useRef(0);
  const speed = useRef(0.5);
  useFrame((_, dtRaw) => {
    const dt = Math.min(dtRaw, 0.05);
    const onNeck = slide.id === '3-7';
    const wantSpeed = onNeck ? (build >= 2 ? 1 : 0.06) : 0.45;
    const wantAlert = onNeck ? (build >= 3 ? 1 : 0) : slide.id === '3-8' ? 1 : 0;
    speed.current += (wantSpeed - speed.current) * Math.min(1, dt * 1.5);
    alert.current += (wantAlert - alert.current) * Math.min(1, dt * 1.2);
    mat.uniforms.uAlert.value = alert.current;
    const pos = geo.attributes.position.array as Float32Array;
    const hot = geo.attributes.aHot.array as Float32Array;
    const shoulder = 0.56;
    const neck = P.neckTop;
    for (let i = 0; i < n; i++) {
      let y = data.y[i];
      // 몸통에서는 빠르게, 어깨~목으로 갈수록 느려져서 쌓인다 (정체)
      const k = THREE.MathUtils.smoothstep(y, shoulder, neck);
      const v = (0.32 * (1 - k) + 0.012 * k) * speed.current;
      y += v * dt;
      if (y > neck * 0.995) {
        y = 0.01;
        data.a[i] = Math.random() * Math.PI * 2;
      }
      data.y[i] = y;
      data.a[i] += dt * 0.15 * speed.current;
      const r = radiusAt(y) * BOTTLE_H * 0.9 * data.rf[i];
      pos[i * 3] = Math.cos(data.a[i]) * r;
      pos[i * 3 + 1] = y * BOTTLE_H;
      pos[i * 3 + 2] = Math.sin(data.a[i]) * r;
      hot[i] = k;
    }
    geo.attributes.position.needsUpdate = true;
    geo.attributes.aHot.needsUpdate = true;
  });
  return <points geometry={geo} material={mat} frustumCulled={false} />;
}

// ═════════════════ 3→4: 병목에 막힌 방울이 부풀다가 터짐 (§6.2) ═════════════════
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
    const e = fx.key === '3>4' ? fx.exit : fx.warm ? 0.7 : 0;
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
    vec3 L=normalize(vec3(-0.5,0.8,0.6)); vec3 Hh=normalize(L+V); float s=pow(max(dot(N,Hh),0.0),90.0)*1.4;
    vec3 L2=normalize(vec3(0.7,-0.2,0.5)); float s2=pow(max(dot(N,normalize(L2+V)),0.0),40.0)*0.35;
    vec3 col=uRim*f*1.25 + vec3(s+s2);
    float a=clamp(f*0.9+s+s2+0.035,0.0,1.0);
    gl_FragColor=vec4(col,a);
#include <colorspace_fragment>
}`;

// 슬라이드별 방울 배치 [x, y, scale] — 오버레이 글자·카드와 겹치지 않게
const DROP_LAYOUT: Record<string, [number, number, number][]> = {
  '4-0': [
    [2.0, 1.15, 0.72],
    [3.75, -0.25, 0.8],
    [2.25, -1.45, 0.66],
  ], // 커버: 오른쪽에 삼각형으로 모임
  '4-1': [
    [-3.2, 0, 1],
    [0, 0, 0],
    [3.2, 0, 0],
  ], // 아베다만
  '4-2': [
    [-3.2, 0, 0],
    [0, 0, 1],
    [3.2, 0, 0],
  ], // 달바만
  '4-3': [
    [-3.2, -4, 0],
    [0, -4, 0],
    [3.2, -4, 0],
  ], // 비교표: 헤더에 제품 이미지가 있으므로 숨김
  '4-4': [
    [-1.9, -1.75, 0.42],
    [0, -1.75, 0.42],
    [1.9, -1.75, 0.42],
  ], // 시사점: 카드 아래 작게 한 줄
};

function BrandDrop({ idx, img, rim, phase }: { idx: number; img: string; rim: string; phase: number }) {
  const tex = useTexture(img);
  tex.colorSpace = THREE.SRGBColorSpace;
  const aspect = (tex.image as HTMLImageElement | undefined) ? (tex.image as HTMLImageElement).width / (tex.image as HTMLImageElement).height : 0.45;
  const slide = useViewSlide();
  const layout = DROP_LAYOUT[slide.id]?.[idx] ?? [(idx - 1) * 3.2, 0, 1];
  const outer = useRef<THREE.Group>(null);
  const goal = useMemo(() => new THREE.Vector3(), []);
  // §6.2 3→4: 병목에서 터진 방울이 화면 가운데에서 세 방울로 갈라져 제자리로 퍼진다
  //      4→아웃트로: 세 방울이 가운데로 모여 하나가 된다
  const fromBurst = useMemo(() => fx.key === '3>4', []);
  const base = useRef({ p: new THREE.Vector3(fromBurst ? 0 : layout[0], fromBurst ? 0.4 : layout[1], 0), s: fromBurst ? 0.12 : Math.max(0.0001, layout[2]) });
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
      if (fx.key === '4>5' && fx.exit > 0) {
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
      <BrandDrop idx={1} img={IMG.dalbaCutout} rim="#C99A4B" phase={1.7} />
      <BrandDrop idx={2} img={IMG.shampoo400Cutout} rim="#D4D06A" phase={3.1} />
      <LeafParticles count={50} tint="#A8B89C" center={[0, 0, -5]} />
    </group>
  );
}

useTexture.preload(IMG.avedaCutout);
useTexture.preload(IMG.dalbaCutout);
useTexture.preload(IMG.shampoo400Cutout);
