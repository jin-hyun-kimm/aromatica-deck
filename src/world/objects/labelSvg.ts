// SPEC §5.0-3 — 라벨은 사진을 자르지 않고 벡터로 다시 그린다 (현행 라벨: "Vegan formula" + 로즈마리 아이콘)
// 기준 사진: assets/official/label-closeup.jpg. 폰트가 로드된 뒤에 호출해야 한다.
import * as THREE from 'three';

const GREEN = '#1F6B39';
const GREEN_HI = '#257542';
const INK = '#F1EEDC';

function sprigIcon(ctx: CanvasRenderingContext2D, cx: number, cy: number, r: number) {
  ctx.save();
  ctx.strokeStyle = INK;
  ctx.lineWidth = r * 0.07;
  ctx.beginPath();
  ctx.arc(cx, cy, r, 0, Math.PI * 2);
  ctx.stroke();
  // 줄기 + 바늘잎 3쌍
  ctx.lineWidth = r * 0.075;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(cx - r * 0.1, cy + r * 0.62);
  ctx.quadraticCurveTo(cx + r * 0.05, cy, cx + r * 0.08, cy - r * 0.6);
  ctx.stroke();
  for (let i = 0; i < 3; i++) {
    const t = 0.25 + i * 0.25;
    const y = cy + r * 0.5 - t * r * 1.05;
    const x = cx - r * 0.06 + t * r * 0.14;
    const len = r * (0.46 - i * 0.09);
    ctx.beginPath();
    ctx.ellipse(x - len * 0.55, y - len * 0.25, len * 0.55, len * 0.16, -0.55, 0, Math.PI * 2);
    ctx.stroke();
    ctx.beginPath();
    ctx.ellipse(x + len * 0.55, y - len * 0.25, len * 0.55, len * 0.16, 0.55, 0, Math.PI * 2);
    ctx.stroke();
  }
  ctx.restore();
}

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

  set(500, H * 0.05, H * 0.012);
  ctx.fillText('AROMATICA', cx + H * 0.006, H * 0.15);

  set(500, H * 0.098, H * 0.008);
  ctx.fillText('ROSEMARY', cx + H * 0.004, H * 0.335);

  set(400, H * 0.05, H * 0.006);
  ctx.fillText('SCALP SCALING', cx, H * 0.445);
  ctx.fillText('SHAMPOO', cx, H * 0.512);

  sprigIcon(ctx, cx, H * 0.665, H * 0.052);

  set(400, H * 0.042, H * 0.002);
  ctx.fillText('Vegan formula', cx, H * 0.86);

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
  (window as unknown as Record<string, unknown>).__labelPNG = (aspect = 0.802) =>
    (createLabelTexture(aspect).image as HTMLCanvasElement).toDataURL('image/png');
}
