// SPEC §5 — scene별 카메라 shot 키프레임. (M2에서 scripts/blender/shots.json과 공유 예정)
// 병은 원점에 서 있고 높이 3.2 (BOTTLE_H). 카메라 FOV 35°.
import type { SceneKey } from '../deck/types';

export type Shot = { pos: [number, number, number]; target: [number, number, number] };

export const cameraShots: Record<SceneKey, Record<string, Shot>> = {
  intro: {
    hero: { pos: [-1.75, 1.62, 6.6], target: [-1.75, 1.5, 0] }, // 병이 화면 오른쪽 72% 지점 (노즐이 왼쪽으로 뻗으므로 타이틀과 겹치지 않게)
    toc: { pos: [-2.0, 1.7, 7.2], target: [-2.0, 1.55, 0] },
    verdict: { pos: [-2.9, 1.7, 8.0], target: [-2.9, 1.55, 0] }, // 결론 한 장: 병은 오른쪽 끝, 왼쪽에 네 줄
  },
  market: {
    drop: { pos: [0, 0.2, 5.2], target: [0, 0, 0] },
    map: { pos: [0, -1.1, 7.6], target: [0, 0.1, -1.5] },
    data: { pos: [2.6, -0.4, 8.8], target: [2.6, 0.2, -1.5] },
  },
  capability: {
    cover: { pos: [1.2, 0.4, 5.6], target: [1.0, 0.1, 0] },
    data: { pos: [3.2, 0.9, 8.0], target: [3.0, 0.3, 0] },
    flow: { pos: [0, 0.2, 6.4], target: [0, 0, 0] },
  },
  bottleneck: {
    side: { pos: [-2.5, 1.8, 7.6], target: [-2.5, 1.7, 0] }, // 병이 오른쪽 (커버·핵심문장)
    data: { pos: [-6.4, 1.8, 9.4], target: [-6.4, 1.6, 0] }, // 데이터 슬라이드: 병은 화면 밖 오른쪽 (백라이트·입자만 남김 — 카드 가독성 우선)
    neck: { pos: [0, 1.75, 9.2], target: [0, 1.7, 0] }, // 3-7 정면 (병 중심 x=960, 목 y≈417, 몸통 y≈678)
  },
  benchmark: {
    all: { pos: [0, 0.25, 8.6], target: [0, 0, 0] },
    aveda: { pos: [-1.5, 0.15, 6.0], target: [-1.5, 0, 0] }, // 아베다 방울(x=-3.2)이 화면 왼쪽 25%
    dalba: { pos: [1.7, 0.15, 6.0], target: [1.7, 0, 0] }, // 달바 방울(x=0)이 화면 왼쪽 25%
  },
  outro: {
    strategy: { pos: [-6.4, 1.8, 9.4], target: [-6.4, 1.6, 0] }, // 병은 화면 밖 오른쪽
    qa: { pos: [-1.75, 1.62, 6.6], target: [-1.75, 1.5, 0] }, // 인트로 hero와 같은 구도 (수미상관)
    sources: { pos: [-6.4, 1.8, 9.4], target: [-6.4, 1.6, 0] },
  },
  demo: {
    // 병이 화면 가운데에 선다. 다가가는 움직임은 카메라가 아니라 병이 한다 (scenes.tsx DemoScene)
    stage: { pos: [0, 1.75, 9.2], target: [0, 1.7, 0] },
  },
};

export const defaultShot: Record<SceneKey, string> = {
  intro: 'hero',
  market: 'drop',
  capability: 'cover',
  bottleneck: 'side',
  benchmark: 'all',
  outro: 'qa',
  demo: 'stage',
};
