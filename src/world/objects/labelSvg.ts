// SPEC §5.0-3 — 라벨은 사진을 자르지 않고 벡터로 다시 그린다 (로즈마리 루트 인핸서 100ml 라벨)
// 기준 사진: assets/official-v3/root-enhancer-100-main.jpg. 폰트가 로드된 뒤에 호출해야 한다.
import * as THREE from 'three';

const GREEN = '#1C7439';
const GREEN_HI = '#237D42';
const INK = '#EDEFE4';

/** aspect = 가로/세로 (원통에 감기는 호 길이 / 라벨 높이) */
export function createLabelTexture(aspect: number, maxAnisotropy = 8): THREE.CanvasTexture {
  const H = 2048;
  const W = Math.round(H * aspect);
  const c = document.createElement('canvas');
  c.width = W;
  c.height = H;
  const ctx = c.getContext('2d')!;

  // 바탕 + 아주 옅은 세로 스트라이프 (실물 라벨 질감)
  ctx.fillStyle = GREEN;
  ctx.fillRect(0, 0, W, H);
  const bands = 9;
  for (let i = 0; i < bands; i++) {
    if (i % 2) continue;
    ctx.fillStyle = GREEN_HI;
    ctx.globalAlpha = 0.35;
    ctx.fillRect((W / bands) * i, 0, W / bands, H);
  }
  ctx.globalAlpha = 1;
  // 종이 결
  const img = ctx.getImageData(0, 0, W, H);
  for (let i = 0; i < img.data.length; i += 4) {
    const n = (Math.random() - 0.5) * 7;
    img.data[i] += n;
    img.data[i + 1] += n;
    img.data[i + 2] += n;
  }
  ctx.putImageData(img, 0, 0);

  ctx.fillStyle = INK;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'alphabetic';
  const cx = W / 2;
  const set = (weight: number, size: number, spacing: number) => {
    ctx.font = `${weight} ${size}px Jost, "Pretendard Variable", sans-serif`;
    (ctx as CanvasRenderingContext2D & { letterSpacing: string }).letterSpacing = `${spacing}px`;
  };

  /** 글자 간격을 조절해 실물 라벨과 같은 폭(라벨 폭 대비 비율)에 맞춘다 */
  const fit = (text: string, weight: number, size: number, frac: number, y: number) => {
    set(weight, size, 0);
    const base = ctx.measureText(text).width;
    const sp = (W * frac - base) / Math.max(1, text.length - 1);
    set(weight, size, sp);
    ctx.fillText(text, cx + sp / 2, y);
  };

  // 실물 라벨(루트 인핸서 100ml) 실측 배치: 브랜드 → 라인 → 제품명 2줄 → 용량
  fit('AROMATICA', 500, H * 0.06, 0.63, H * 0.208);
  fit('ROSEMARY', 500, H * 0.102, 0.84, H * 0.417);
  fit('ROOT', 500, H * 0.058, 0.235, H * 0.54);
  fit('ENHANCER', 500, H * 0.058, 0.475, H * 0.612);
  fit('Net 3.3 fl. oz. 100ml', 500, H * 0.04, 0.52, H * 0.833);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAnisotropy;
  tex.generateMipmaps = true;
  tex.minFilter = THREE.LinearMipmapLinearFilter;
  tex.needsUpdate = true;
  return tex;
}

// 개발 전용: Blender 파이프라인용 라벨 PNG 내보내기 — 콘솔에서 __labelPNG() → dataURL
if (import.meta.env.DEV) {
  (window as unknown as Record<string, unknown>).__labelPNG = (aspect = 0.772) =>
    (createLabelTexture(aspect).image as HTMLCanvasElement).toDataURL('image/png');
}
