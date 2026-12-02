// SPEC §4.2 / §6 — 이동 규칙과 전환 타임라인.
// 모든 전환은 하나의 GSAP 타임라인이다. "어느 슬라이드를 그릴지"는 타임라인의 재생 위치로 정해지므로
// 역재생(이전), 스킵(progress(1)) 모두 같은 규칙으로 맞게 동작한다.
import gsap from 'gsap';
import { slides, slideIndexById, firstIndexOfChapter } from '../deck/slides';
import { fx, useDeck, type Pos } from './store';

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

// 챕터 전환의 와이프 출발점 (화면 좌표 0..1)
const ORIGIN: Record<string, [number, number]> = {
  '0>1': [0.56, 0.36], // 펌프 노즐 쪽에서 방울이 맺혀 퍼짐
  '1>2': [0.5, 0.5],
  '2>3': [0.5, 0.92], // 거품이 아래에서 차오름
  '3>4': [0.79, 0.36], // 병목에서 터짐 (실제로는 BottleneckScene이 매 프레임 목 위치를 투영해 덮어씀)
  '4>5': [0.5, 0.5],
};

function buildTimeline(kind: Kind, A: Pos, B: Pos): { tl: gsap.core.Timeline; swapT: number } {
  const el = overlayRef.current;
  const tl = gsap.timeline({ paused: true });
  let swapT = 0;
  const chA = slides[A.index].chapter;
  const chB = slides[B.index].chapter;

  if (kind === 'cut') {
    swapT = 0.3;
    if (el) {
      // 나갈 때: 위로 물러나며 살짝 작아진다 / 들어올 때: 아래에서 조금 큰 상태로 올라와 제자리에 앉는다
      tl.to(el, { autoAlpha: 0, y: -20, scale: 0.985, duration: 0.28, ease: 'power2.in' }, 0);
      tl.set(el, { y: 20, scale: 1.012 }, swapT);
      tl.to(el, { autoAlpha: 1, y: 0, scale: 1, duration: 0.6, ease: 'power3.out' }, swapT + 0.02);
    } else tl.set({}, {}, 0.6);
  } else if (kind === 'chapter' && `${Math.min(chA, chB)}>${Math.max(chA, chB)}` === '0>1') {
    // §6.2 인트로→1: 노즐로 다가감 → 펌프 눌림 → 방울이 맺혀 카메라로 떨어짐 → 방울이 화면을 덮음 → 방울 속 지도
    fx.key = '0>1';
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
    const key = `${Math.min(chA, chB)}>${Math.max(chA, chB)}`;
    fx.key = key;
    const [ox, oy] = ORIGIN[key] ?? [0.5, 0.5];
    Object.assign(fx.wipe, { ox, oy, tint: key === '1>2' ? 1 : 0 });
    swapT = 1.3;
    if (el) tl.to(el, { autoAlpha: 0, duration: 0.35, ease: 'power2.in' }, 0);
    tl.fromTo(fx, { exit: 0 }, { exit: 1, duration: 1.15, ease: 'power2.in' }, 0);
    tl.fromTo(fx.wipe, { cover: 0 }, { cover: 1, duration: 0.85, ease: 'power3.in' }, 0.45);
    tl.set(fx, { exit: 0 }, swapT);
    // 4→아웃트로는 다시 차오르는 병을 보여줄 시간이 필요해서 길게 (카메라가 병에 머물렀다가 전략 화면으로)
    const refill = key === '4>5';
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
  const sameChapter = slides[to.index].chapter === slides[from.index].chapter;
  const kind: Kind = fast && !sameChapter ? 'jump' : sameChapter && adjacent ? 'cut' : adjacent ? 'chapter' : sameChapter ? 'cut' : 'jump';
  const backward = adjacent && to.index < from.index && kind !== 'jump';

  // 역방향은 "B→A로 가는 타임라인"이 아니라 "A→B 타임라인을 1.5배속으로 거꾸로" 재생한다 (§4.2-3)
  const A = backward ? to : from;
  const B = backward ? from : to;
  fx.enterDelay = enterDelayFor(kind, backward);
  if (kind === 'chapter' && !backward && slides[from.index].chapter === 4 && slides[to.index].chapter === 5) fx.enterDelay = 2.3;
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
