// SPEC §5.0 — 이미지 경로 단일 관리. 모든 컴포넌트는 여기서 경로를 가져간다.
// 원본(assets/) → scripts/prepare-assets.mjs → public/assets/ 로 나간 결과만 참조한다.

const base = import.meta.env.BASE_URL; // './'
// 절대 URL로 만든다 — CSS 변수(--logo-url)로 넘긴 상대 경로는 "그 변수를 쓰는 CSS 파일" 기준으로 풀려서
// 빌드본(별도 CSS 파일)에서 assets/assets/… 로 깨진다.
export const asset = (p: string) => new URL(`${base}assets/${p}`, document.baseURI).href;

export const IMG = {
  logo: asset('logo/aromatica.svg'),

  // 아로마티카
  shampoo750Cutout: asset('products/shampoo-750-cutout.webp'), // 3D 실루엣 기준 (2.50.01 흰 배경)
  shampoo400Cutout: asset('products/shampoo-400-cutout.webp'), // 2-1 카드
  shampoo750Photo: asset('photos/shampoo-750-front.webp'), // 공식 1500×2000 (Shift+D 대조용)
  shampoo400Photo: asset('photos/shampoo-400-front.webp'),
  pour: asset('photos/pour.webp'), // 캡에서 원액이 흐르는 공식 컷
  rosemarySprig: asset('photos/rosemary-sprig.webp'), // 2장 커버
  foam: asset('photos/foam.webp'), // 2→3 전환 (M2)
  labelCloseup: asset('photos/label-closeup.webp'), // 벡터 라벨 기준
  capTop: asset('photos/cap-top.webp'), // 2-6 지속가능성 ("JOIN THE CIRCLE")

  // 경쟁사 — 원본 그대로 (색 보정 금지)
  avedaCutout: asset('brands/aveda-rosemary-mint-cutout.webp'),
  dalbaCutout: asset('brands/dalba-cutout.webp'),
  dalbaMood: asset('photos/dalba-mood.webp'),
} as const;

/** 로더(§4.8)가 미리 받아 디코딩해 둘 목록 */
export const PRELOAD: string[] = Object.values(IMG);

/** 5-3 Sources 슬라이드의 "이미지 출처" */
export const IMAGE_SOURCES = [
  { what: '아로마티카 로즈마리 스칼프 스케일링 샴푸 (400ml·750ml), 원료·거품 사진', src: 'AROMATICA 공식몰 global.aromatica.co' },
  { what: '아로마티카 로고 (2026 리뉴얼 SVG)', src: 'AROMATICA 한국 공식몰 aromatica.co.kr' },
  { what: '아로마티카 제품 상세 (캡 윗면, 뒷면 성분표)', src: '[출처 확인 필요 — 팀 캡처 이미지]' },
  { what: 'AVEDA Rosemary Mint Purifying Shampoo', src: '[출처 확인 필요 — aveda.com 제품 페이지]' },
  { what: "d'Alba Professional Scalp Therapy Serum Shampoo", src: '[출처 확인 필요 — 리테일러 제품 페이지]' },
];
