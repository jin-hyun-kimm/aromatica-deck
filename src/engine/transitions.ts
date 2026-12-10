// SPEC §4.2 / §6 — 이동 규칙과 전환 타임라인.
// 모든 전환은 하나의 GSAP 타임라인이다. "어느 슬라이드를 그릴지"는 타임라인의 재생 위치로 정해지므로
// 역재생(이전), 스킵(progress(1)) 모두 같은 규칙으로 맞게 동작한다.
import gsap from 'gsap';
import { slides, slideIndexById, firstIndexOfChapter } from '../deck/slides';
import { fx, FX_KEY, useDeck, type Pos } from './store';

export const overlayRef: { current: HTMLDivElement | null } = { current: null };

type Kind = 'cut' | 'chapter' | 'jump';
let active: { tl: gsap.core.Timeline; reversed: boolean; finish: () => void } | null = null;

const get = () => useDeck.getState();
const samePos = (a: Pos, b: Pos) => a.index === b.index && a.build === b.build;

function setView(p: Pos) {
  const s = get();
  if (!samePos(s.view, p)) s.set({ view: p });
}

/** 같은 슬라이드 안 빌드 이동 (전환 없음) */
function setBuild(build: number) {
  const s = get();
  const p = { index: s.target.index, build };
  s.set({ target: p, view: p });
}

// v5: 전환의 종류는 "장"이 아니라 "3D 장면"이 바뀌는지로 정한다 (장 표지가 없어져 한 장 안에서도 장면이 바뀐다).
// 키는 항상 앞 화면 장면>뒤 화면 장면 — 뒤로 갈 때도 같은 타임라인을 거꾸로 돌리므로 같은 키다.
const sceneKey = (A: Pos, B: Pos) => `${slides[A.index].scene}>${slides[B.index].scene}`;

// 장면 전환의 와이프 출발점 (화면 좌표 0..1). 없는 키는 화면 가운데
const ORIGIN: Record<string, [number, number]> = {
  [FX_KEY.foam]: [0.5, 0.92], // 거품이 아래에서 차오름
  [FX_KEY.burst]: [0.79, 0.36], // 병목에서 터짐 (실제로는 BottleneckScene이 매 프레임 목 위치를 투영해 덮어씀)
  'outro>demo': [0.5, 0.56], // 시연: 병이 설 자리에서 퍼짐
};
// 잎 톤 와이프를 쓰는 전환 (나머지는 원액 톤)
const LEAF_TINT = new Set<string>(['bottleneck>capability', 'outro>demo']);

function buildTimeline(kind: Kind, A: Pos, B: Pos): { tl: gsap.core.Timeline; swapT: number } {
  const el = overlayRef.current;
  const tl = gsap.timeline({ paused: true });
  let swapT = 0;
  const key = sceneKey(A, B);

  if (kind === 'cut') {
    swapT = 0.3;
    if (el) {
      // 나갈 때: 위로 물러나며 살짝 작아진다 / 들어올 때: 아래에서 조금 큰 상태로 올라와 제자리에 앉는다
      tl.to(el, { autoAlpha: 0, y: -20, scale: 0.985, duration: 0.28, ease: 'power2.in' }, 0);
      tl.set(el, { y: 20, scale: 1.012 }, swapT);
      tl.to(el, { autoAlpha: 1, y: 0, scale: 1, duration: 0.6, ease: 'power3.out' }, swapT + 0.02);
    } else tl.set({}, {}, 0.6);
  } else if (kind === 'chapter' && key === FX_KEY.squeeze) {
    // §6.2 표지→문제: 노즐로 다가감 → 펌프 눌림 → 방울이 맺혀 카메라로 떨어짐 → 방울이 화면을 덮음 → 방울 속 지도
    fx.key = key;
    Object.assign(fx.wipe, { ox: 0.5, oy: 0.52, tint: 0 });
    swapT = 1.75;
    if (el) tl.to(el, { autoAlpha: 0, duration: 0.35, ease: 'power2.in' }, 0);
    tl.fromTo(fx, { squeeze: 0 }, { squeeze: 1, duration: 1.75, ease: 'none' }, 0);
    tl.fromTo(fx.wipe, { cover: 0 }, { cover: 1, duration: 0.5, ease: 'power3.in' }, 1.25);
    tl.set(fx, { squeeze: 0 }, swapT);
    tl.fromTo(fx, { enter: 1 }, { enter: 0, duration: 1.4, ease: 'power3.out', immediateRender: false }, swapT);
    tl.fromTo(fx.wipe, { reveal: 0 }, { reveal: 1, duration: 0.95, ease: 'power2.out', immediateRender: false }, swapT + 0.05);
    if (el) tl.to(el, { autoAlpha: 1, duration: 0.45, ease: 'power2.out' }, swapT + 0.5);
    tl.set(fx.wipe, { cover: 0, reveal: 0 }, swapT + 1.0);
  } else if (kind === 'chapter') {
    fx.key = key;
    const [ox, oy] = ORIGIN[key] ?? [0.5, 0.5];
    Object.assign(fx.wipe, { ox, oy, tint: LEAF_TINT.has(key) ? 1 : 0 });
    swapT = 1.3;
    if (el) tl.to(el, { autoAlpha: 0, duration: 0.35, ease: 'power2.in' }, 0);
    tl.fromTo(fx, { exit: 0 }, { exit: 1, duration: 1.15, ease: 'power2.in' }, 0);
    tl.fromTo(fx.wipe, { cover: 0 }, { cover: 1, duration: 0.85, ease: 'power3.in' }, 0.45);
    tl.set(fx, { exit: 0 }, swapT);
    // 벤치마킹→선택한 전략은 다시 차오르는 병을 보여줄 시간이 필요해서 길게 (카메라가 병에 머물렀다가 전략 화면으로)
    const refill = key === FX_KEY.refill;
    tl.fromTo(fx, { enter: 1 }, { enter: 0, duration: refill ? 2.8 : 1.4, ease: refill ? 'power1.inOut' : 'power3.out', immediateRender: false }, swapT);
    tl.fromTo(fx.wipe, { reveal: 0 }, { reveal: 1, duration: 0.95, ease: 'power2.out', immediateRender: false }, swapT + 0.05);
    if (el) tl.to(el, { autoAlpha: 1, duration: 0.45, ease: 'power2.out' }, swapT + (refill ? 2.2 : 0.5));
    tl.set(fx.wipe, { cover: 0, reveal: 0 }, swapT + 1.0);
  } else {
    // jump — 오버뷰/챕터 점프용 빠른 리퀴드 와이프 (0.6s)
    Object.assign(fx.wipe, { ox: 0.5, oy: 0.5, tint: 0 });
    swapT = 0.32;
    if (el) tl.to(el, { autoAlpha: 0, duration: 0.2 }, 0);
    tl.fromTo(fx.wipe, { cover: 0 }, { cover: 1, duration: 0.32, ease: 'power2.in' }, 0);
    tl.fromTo(fx.wipe, { reveal: 0 }, { reveal: 1, duration: 0.34, ease: 'power2.out', immediateRender: false }, swapT);
    if (el) tl.to(el, { autoAlpha: 1, duration: 0.3 }, swapT + 0.12);
    tl.set(fx.wipe, { cover: 0, reveal: 0 }, swapT + 0.36);
  }

  tl.eventCallback('onUpdate', () => setView(tl.time() >= swapT ? B : A));
  return { tl, swapT };
}

function enterDelayFor(kind: Kind, reversed: boolean) {
  if (kind === 'chapter') return reversed ? 0.4 : 0.6;
  if (kind === 'jump') return 0.15;
  return 0.02;
}

function go(to: Pos, fast = false) {
  const s = get();
  const from = s.target;
  if (from.index === to.index) {
    setBuild(to.build);
    return;
  }
  const adjacent = Math.abs(to.index - from.index) === 1;
  const sameScene = slides[to.index].scene === slides[from.index].scene;
  const kind: Kind = fast && !sameScene ? 'jump' : sameScene ? 'cut' : adjacent ? 'chapter' : 'jump';
  const backward = adjacent && to.index < from.index && kind !== 'jump';

  // 역방향은 "B→A로 가는 타임라인"이 아니라 "A→B 타임라인을 1.5배속으로 거꾸로" 재생한다 (§4.2-3)
  const A = backward ? to : from;
  const B = backward ? from : to;
  fx.enterDelay = enterDelayFor(kind, backward);
  if (kind === 'chapter' && !backward && sceneKey(A, B) === FX_KEY.refill) fx.enterDelay = 2.3;
  const { tl } = buildTimeline(kind, A, B);

  const finish = () => {
    if (!active || active.tl !== tl) return;
    active = null;
    tl.kill();
    fx.exit = 0;
    fx.enter = 0;
    fx.squeeze = 0;
    fx.key = '';
    fx.wipe.cover = 0;
    fx.wipe.reveal = 0;
    if (overlayRef.current) gsap.set(overlayRef.current, { autoAlpha: 1, y: 0, scale: 1 });
    get().set({ view: to, transitioning: false });
  };

  s.set({ target: to, transitioning: true });
  active = { tl, reversed: backward, finish };

  if (backward) {
    tl.progress(1, true);
    tl.eventCallback('onReverseComplete', finish);
    tl.timeScale(1.5).reverse();
  } else {
    tl.eventCallback('onComplete', finish);
    tl.play(0);
  }
}

/** 전환 중 입력 → 현재 전환을 즉시 끝으로 (§4.2-4) */
function skip() {
  if (!active) return;
  const { tl, reversed, finish } = active;
  tl.progress(reversed ? 0 : 1, true);
  finish();
}

export function next() {
  const s = get();
  if (!s.started) return;
  if (active) return skip();
  const { index, build } = s.target;
  if (build < slides[index].builds) setBuild(build + 1);
  else if (index < slides.length - 1) go({ index: index + 1, build: 0 });
}

export function prev() {
  const s = get();
  if (!s.started) return;
  if (active) return skip();
  const { index, build } = s.target;
  if (build > 0) setBuild(build - 1);
  else if (index > 0) go({ index: index - 1, build: slides[index - 1].builds });
}

/** fast: 오버뷰·점프용 — 챕터가 달라도 시네마틱 대신 빠른 와이프 (§4.2-5) */
export function goTo(index: number, build = 0, fast = false) {
  const s = get();
  if (!s.started) return;
  if (active) skip();
  const i = Math.max(0, Math.min(slides.length - 1, index));
  go({ index: i, build: Math.min(build, slides[i].builds) }, fast);
}

export const goToId = (id: string) => {
  const i = slideIndexById.get(id);
  if (i !== undefined) goTo(i, slides[i].builds, true);
};
export const goToChapter = (c: number) => {
  const i = firstIndexOfChapter(c);
  if (i >= 0) goTo(i, 0, true);
};
export const goFirst = () => goTo(0, 0);
export const goLast = () => goTo(slides.length - 1, 0);

// 개발 전용: 콘솔/자동 검수에서 이동할 수 있게 (프로덕션 빌드에는 포함되지 않음)
if (import.meta.env.DEV) {
  (window as unknown as Record<string, unknown>).__deck = { next, prev, goTo, goToId, useDeck, slides, fx, gsap };
}
