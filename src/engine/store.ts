// SPEC §4.1 — 덱 상태. target = 사용자가 가려는 위치(진행바·해시 기준), view = 지금 화면에 그려진 위치.
// 전환 중에는 둘이 다르고, 전환 타임라인이 "덮는 순간"에 view를 target으로 바꾼다.
import { create } from 'zustand';
import { slides } from '../deck/slides';

export type Pos = { index: number; build: number };
export type Quality = 'high' | 'balanced';

function parseHash(): Pos {
  const m = location.hash.match(/^#\/(\d+)(?:\/(\d+))?/);
  if (!m) return { index: 0, build: 0 };
  const index = Math.min(slides.length - 1, Math.max(0, Number(m[1])));
  const build = Math.min(slides[index].builds, Math.max(0, Number(m[2] ?? 0)));
  return { index, build };
}

const params = new URLSearchParams(location.search);
const forcedQ = params.get('q');
const QKEY = 'aromatica.quality';
function storedQuality(): Quality | null {
  try {
    const v = localStorage.getItem(QKEY);
    return v === 'high' || v === 'balanced' ? v : null;
  } catch {
    return null;
  }
}
export function rememberQuality(q: Quality) {
  try {
    localStorage.setItem(QKEY, q);
  } catch {
    /* private mode */
  }
}

const initial = parseHash();
const presetQ: Quality | null = forcedQ === 'high' || forcedQ === 'balanced' ? forcedQ : storedQuality();

type DeckState = {
  target: Pos;
  view: Pos;
  transitioning: boolean;
  black: boolean;
  started: boolean;
  /** 오버뷰 모드 (§4.5) + 키보드 선택 위치 */
  overview: boolean;
  ovSel: number;
  // 로딩 단계 (§4.8)
  fontsReady: boolean;
  imagesReady: boolean;
  warmupDone: boolean;
  progress: { fonts: number; images: number; warmup: number };
  // 표시 옵션
  quality: Quality;
  qualityLocked: boolean; // URL ?q= 또는 사용자가 Q로 고른 경우 자동 측정값을 쓰지 않음
  projector: boolean;
  hidePH: boolean;
  debugPhoto: boolean;
  toast: { text: string; id: number } | null;
  set: (p: Partial<DeckState>) => void;
};

export const useDeck = create<DeckState>()((set) => ({
  target: initial,
  view: initial,
  transitioning: false,
  black: false,
  started: false,
  overview: false,
  ovSel: 0,
  fontsReady: false,
  imagesReady: false,
  warmupDone: false,
  progress: { fonts: 0, images: 0, warmup: 0 },
  quality: presetQ ?? 'high',
  qualityLocked: presetQ !== null,
  projector: params.has('projector'),
  hidePH: false,
  debugPhoto: false,
  toast: null,
  set: (p) => set(p),
}));

export const toast = (text: string) => useDeck.getState().set({ toast: { text, id: Date.now() } });

/**
 * 렌더 루프(3D·와이프 셰이더)가 매 프레임 읽는 공유 값. React 상태가 아니라 GSAP가 직접 트윈한다.
 *  exit  0→1 : 현재 장면이 빠져나가는 정도 (카메라가 앞으로 파고듦)
 *  enter 1→0 : 새 장면이 들어오는 정도 (카메라가 뒤에서 앞으로 다가옴)
 */
export const fx = {
  exit: 0,
  enter: 0,
  /** 새로 마운트되는 템플릿이 등장 애니메이션을 시작하기까지 기다릴 시간 (s) */
  enterDelay: 0.5,
  /** 진행 중인 챕터 전환 키 (예: '0>1') — 장면별 전용 연출이 읽는다 */
  key: '' as string,
  /** 인트로→1 '짜기' 연출 진행도 0..1 (펌프 누름 → 방울 맺힘 → 카메라로 떨어짐) */
  squeeze: 0,
  /** 로딩 중 예열: 평소 숨겨진 효과(거품·터짐·방울)도 한 번 그려 셰이더를 미리 컴파일 */
  warm: false,
  /** 이미지 시퀀스 재생 위치 (이름 → 0..1) */
  seq: {} as Record<string, number>,
  wipe: { cover: 0, reveal: 0, ox: 0.5, oy: 0.5, tint: 0 },
};
