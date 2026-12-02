// SPEC §5.0 — 이미지 경로 단일 관리. 모든 컴포넌트는 여기서 경로를 가져간다.
// 원본(assets/) → scripts/prepare-assets.mjs → public/assets/ 로 나간 결과만 참조한다.

const base = import.meta.env.BASE_URL; // './'
// 절대 URL로 만든다 — CSS 변수(--logo-url)로 넘긴 상대 경로는 "그 변수를 쓰는 CSS 파일" 기준으로 풀려서
// 빌드본(별도 CSS 파일)에서 assets/assets/… 로 깨진다.
export const asset = (p: string) => new URL(`${base}assets/${p}`, document.baseURI).href;

export const IMG = {
  logo: asset('logo/aromatica.svg'),

  // 아로마티카 — 로즈마리 스칼프 라인 (공식몰 패키지 컷 누끼). 주인공은 루트 인핸서(3D 병의 실측 기준이기도 하다).
  rootEnhancer: asset('products/root-enhancer.webp'),
  scalpScrub: asset('products/scalp-scrub.webp'),
  conditioner: asset('products/conditioner.webp'),
  ampoule: asset('products/ampoule.webp'),
  pdrnSerum: asset('products/pdrn-serum.webp'),
  lineup: asset('photos/lineup.webp'), // 같은 스튜디오 컷 5장을 이어 붙인 라인업 (밝은 배경)
  rosemarySprig: asset('photos/rosemary-sprig.webp'), // 2장 커버
  foam: asset('photos/foam.webp'),

  // 경쟁사 — 원본 그대로 (색 보정 금지)
  avedaCutout: asset('brands/aveda-rosemary-mint-cutout.webp'),
  dalbaCutout: asset('brands/dalba-cutout.webp'),
} as const;

/**
 * 아로마티카 로즈마리 라인업 — 여러 제품을 함께 보여줄 때의 순서 (주인공이 가운데).
 * w·h = 누끼 원본 픽셀. 다섯 컷 모두 같은 거리에서 찍혀서 픽셀 높이 비가 곧 실제 크기 비다.
 */
export type LineupItem = { key: keyof typeof IMG; name: string; size: string; w: number; h: number; hero?: boolean };
export const LINEUP: LineupItem[] = [
  { key: 'conditioner', name: 'Hair Thickening Conditioner', size: '400ml', w: 456, h: 1410 },
  { key: 'scalpScrub', name: 'Scalp Scrub', size: '165g', w: 465, h: 1078 },
  { key: 'rootEnhancer', name: 'Root Enhancer', size: '100ml', w: 408, h: 1089, hero: true },
  { key: 'pdrnSerum', name: 'PDRN Scalp Serum', size: '100ml', w: 618, h: 1097 },
  { key: 'ampoule', name: 'Root Volumizing Scalp Ampoule', size: '20ml', w: 175, h: 946 },
];

/** 로더(§4.8)가 미리 받아 디코딩해 둘 목록 */
export const PRELOAD: string[] = Object.values(IMG);

/** 5-3 Sources 슬라이드의 "이미지 출처" */
export const IMAGE_SOURCES = [
  { what: '아로마티카 로즈마리 루트 인핸서·스칼프 스크럽·헤어 티크닝 컨디셔너·루트 볼류마이징 앰플·PDRN 스칼프 세럼 패키지 컷, 원료·거품 사진', src: 'AROMATICA 한국 공식몰 aromatica.co.kr' },
  { what: '아로마티카 로고 (2026 리뉴얼 SVG)', src: 'AROMATICA 한국 공식몰 aromatica.co.kr' },
  { what: 'AVEDA Rosemary Mint Purifying Shampoo 250ml', src: '리테일러 제품 이미지 lookfantastic.com' },
  { what: "d'Alba Professional Scalp Therapy Serum Shampoo 275ml", src: "d'Alba 한국 공식몰 dalba.co.kr" },
];
