// SPEC §5.0-3 — 라벨은 사진을 자르지 않고 벡터로 다시 그린다 (로즈마리 루트 인핸서 100ml 라벨)
// 기준 사진: assets/official-v3/root-enhancer-100-main.jpg. 폰트가 로드된 뒤에 호출해야 한다.
import * as THREE from 'three';

const GREEN = '#1C7439';
const GREEN_HI = '#237D42';
const INK = '#EDEFE4';

type Ctx = CanvasRenderingContext2D & { letterSpacing: string };

/** 라벨 캔버스: 초록 바탕 + 세로 스트라이프 + 종이 결. fit = 글자 간격을 조절해 라벨 폭 대비 비율에 맞춰 쓰기 */
function labelCanvas(aspect: number) {
  const H = 2048;
  const W = Math.round(H * aspect);
  const c = document.createElement('canvas');
  c.width = W;
  c.height = H;
  const ctx = c.getContext('2d')! as Ctx;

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
    ctx.letterSpacing = `${spacing}px`;
  };

  /** 글자 간격을 조절해 실물 라벨과 같은 폭(라벨 폭 대비 비율)에 맞춘다 */
  const fit = (text: string, weight: number, size: number, frac: number, y: number) => {
    set(weight, size, 0);
    const base = ctx.measureText(text).width;
    const sp = (W * frac - base) / Math.max(1, text.length - 1);
    set(weight, size, sp);
    ctx.fillText(text, cx + sp / 2, y);
  };
  return { c, ctx, W, H, fit };
}

function toTexture(c: HTMLCanvasElement, maxAnisotropy: number) {
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAnisotropy;
  tex.generateMipmaps = true;
  tex.minFilter = THREE.LinearMipmapLinearFilter;
  tex.needsUpdate = true;
  return tex;
}

/** aspect = 가로/세로 (원통에 감기는 호 길이 / 라벨 높이) */
export function createLabelTexture(aspect: number, maxAnisotropy = 8): THREE.CanvasTexture {
  const { c, H, fit } = labelCanvas(aspect);

  // 실물 라벨(루트 인핸서 100ml) 실측 배치: 브랜드 → 라인 → 제품명 2줄 → 용량
  fit('AROMATICA', 500, H * 0.06, 0.63, H * 0.208);
  fit('ROSEMARY', 500, H * 0.102, 0.84, H * 0.417);
  fit('ROOT', 500, H * 0.058, 0.235, H * 0.54);
  fit('ENHANCER', 500, H * 0.058, 0.475, H * 0.612);
  fit('Net 3.3 fl. oz. 100ml', 500, H * 0.04, 0.52, H * 0.833);

  return toTexture(c, maxAnisotropy);
}

/** 뒷면 라벨에서 QR이 놓이는 자리: top = 라벨 높이 대비 위 여백, side = 라벨 폭 대비 한 변 */
export const BACK_QR = { top: 0.2, side: 0.72 } as const;

/**
 * 뒷면 라벨 — 팝업 리필 부스에서 병에 붙여 주는 QR (v5 시연 화면).
 * qr = 모듈 행렬. null 이면 QR이 떨어져 나간 빈 자리(점선)만 그린다.
 * 3D 위의 QR은 연출용이다. 곡면이라 잘 안 찍히므로 실제로 찍는 것은 화면의 평면 QR 카드다.
 */
export function createBackLabelTexture(aspect: number, qr: boolean[][] | null, maxAnisotropy = 8): THREE.CanvasTexture {
  const { c, ctx, W, H, fit } = labelCanvas(aspect);
  fit('ROSEMARY REFILL BAR', 500, H * 0.04, 0.72, H * 0.125);

  const side = W * BACK_QR.side;
  const x0 = (W - side) / 2;
  const y0 = H * BACK_QR.top;
  const r = side * 0.045;
  ctx.beginPath();
  ctx.roundRect(x0, y0, side, side, r);
  if (qr) {
    ctx.fillStyle = '#FBFAF3';
    ctx.fill();
    const quiet = 3; // 흰 여백 (모듈 수)
    const cell = side / (qr.length + quiet * 2);
    ctx.fillStyle = '#0D2A1B';
    qr.forEach((row, yy) =>
      row.forEach((dark, xx) => {
        if (dark) ctx.fillRect(x0 + (xx + quiet) * cell - 0.4, y0 + (yy + quiet) * cell - 0.4, cell + 0.8, cell + 0.8);
      }),
    );
  } else {
    ctx.strokeStyle = 'rgba(237, 239, 228, 0.55)';
    ctx.lineWidth = H * 0.004;
    ctx.setLineDash([H * 0.018, H * 0.014]);
    ctx.stroke();
    ctx.setLineDash([]);
  }
  ctx.fillStyle = INK;
  fit('SCAN TO REFILL', 500, H * 0.05, 0.62, y0 + side + H * 0.1);
  fit('REORDER IN ONE TAP', 500, H * 0.03, 0.56, y0 + side + H * 0.16);

  return toTexture(c, maxAnisotropy);
}

// 개발 전용: Blender 파이프라인용 라벨 PNG 내보내기 — 콘솔에서 __labelPNG() → dataURL
if (import.meta.env.DEV) {
  (window as unknown as Record<string, unknown>).__labelPNG = (aspect = 0.772) =>
    (createLabelTexture(aspect).image as HTMLCanvasElement).toDataURL('image/png');
}
