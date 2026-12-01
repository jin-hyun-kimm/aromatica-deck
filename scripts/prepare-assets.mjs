// SPEC §5.0 — 에셋 전처리 (빌드 전 1회 실행: `npm run prepare-assets`)
// 원본 `assets/`는 읽기만 한다. 결과는 public/assets/ 와 src/ 의 생성 파일로 나간다.
import sharp from 'sharp';
import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { feature } from 'topojson-client';
import { geoAlbers, geoContains } from 'd3-geo';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const SRC = (p) => path.join(ROOT, 'assets', p);
const OUT = (p) => path.join(ROOT, 'public', 'assets', p);
const report = [];

async function ensureDir(p) {
  await fs.mkdir(path.dirname(p), { recursive: true });
}

// ---------------------------------------------------------------------------
// 1. 배경 제거 — 가장자리에서 시작하는 flood-fill
//    protect: [{x0,y0,x1,y1,tol}] 영역 안에서는 허용오차를 따로 적용 (달바 흰 펌프 보호용)
// ---------------------------------------------------------------------------
async function cutout(srcRel, outRel, { tol = 14, protect = [], maxSide = 2048 } = {}) {
  const img = sharp(SRC(srcRel)).ensureAlpha();
  const { data, info } = await img.raw().toBuffer({ resolveWithObject: true });
  const { width: w, height: h } = info;
  const px = (x, y) => (y * w + x) * 4;

  // 배경색 = 테두리 픽셀의 중앙값
  const border = [];
  for (let x = 0; x < w; x++) border.push(px(x, 0), px(x, h - 1));
  for (let y = 0; y < h; y++) border.push(px(0, y), px(w - 1, y));
  const med = [0, 1, 2].map((c) => {
    const v = border.map((i) => data[i + c]).sort((a, b) => a - b);
    return v[v.length >> 1];
  });

  const tolAt = (x, y) => {
    for (const r of protect) if (x >= r.x0 && x <= r.x1 && y >= r.y0 && y <= r.y1) return r.tol;
    return tol;
  };
  const isBg = (x, y) => {
    const i = px(x, y);
    const d = Math.max(
      Math.abs(data[i] - med[0]),
      Math.abs(data[i + 1] - med[1]),
      Math.abs(data[i + 2] - med[2]),
    );
    return d <= tolAt(x, y);
  };

  const bg = new Uint8Array(w * h);
  const stack = [];
  const seed = (x, y) => {
    if (!bg[y * w + x] && isBg(x, y)) {
      bg[y * w + x] = 1;
      stack.push(x, y);
    }
  };
  for (let x = 0; x < w; x++) seed(x, 0), seed(x, h - 1);
  for (let y = 0; y < h; y++) seed(0, y), seed(w - 1, y);
  while (stack.length) {
    const y = stack.pop();
    const x = stack.pop();
    if (x > 0) seed(x - 1, y);
    if (x < w - 1) seed(x + 1, y);
    if (y > 0) seed(x, y - 1);
    if (y < h - 1) seed(x, y + 1);
  }

  // 알파 + 가장자리 처리: 배경과 맞닿은 첫 줄은 alpha 0.5 + 배경색 오염 제거(decontaminate)
  const out = Buffer.from(data);
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const k = y * w + x;
      const i = k * 4;
      if (bg[k]) {
        out[i + 3] = 0;
        continue;
      }
      const edge =
        (x > 0 && bg[k - 1]) || (x < w - 1 && bg[k + 1]) || (y > 0 && bg[k - w]) || (y < h - 1 && bg[k + w]);
      if (edge) {
        const a = 0.5;
        for (let c = 0; c < 3; c++) {
          out[i + c] = Math.max(0, Math.min(255, Math.round((data[i + c] - (1 - a) * med[c]) / a)));
        }
        out[i + 3] = Math.round(a * 255);
      } else out[i + 3] = 255;
    }
  }

  const fgRatio = 1 - bg.reduce((s, v) => s + v, 0) / (w * h);
  const outPath = OUT(outRel);
  await ensureDir(outPath);
  await sharp(out, { raw: { width: w, height: h, channels: 4 } })
    .trim({ threshold: 1 })
    .resize({ width: maxSide, height: maxSide, fit: 'inside', withoutEnlargement: true })
    .webp({ quality: 90, alphaQuality: 100 })
    .toFile(outPath);
  report.push(`cutout  ${srcRel} → ${outRel}  (bg ${med.join(',')}, 전경 ${(fgRatio * 100).toFixed(1)}%)`);
  return { data, mask: bg, w, h, med };
}

// ---------------------------------------------------------------------------
// 2. 공식 사진 — 배경 제거 없이 리사이즈 + WebP (선택적 크롭)
// ---------------------------------------------------------------------------
async function photo(srcRel, outRel, { crop, width = 1600, quality = 82 } = {}) {
  let img = sharp(SRC(srcRel));
  if (crop) {
    const m = await img.metadata();
    img = img.extract({
      left: Math.round(crop.x0 * m.width),
      top: Math.round(crop.y0 * m.height),
      width: Math.round((crop.x1 - crop.x0) * m.width),
      height: Math.round((crop.y1 - crop.y0) * m.height),
    });
  }
  const outPath = OUT(outRel);
  await ensureDir(outPath);
  await img.resize({ width, withoutEnlargement: true }).webp({ quality }).toFile(outPath);
  report.push(`photo   ${srcRel} → ${outRel}`);
}

// ---------------------------------------------------------------------------
// 3. 병 실루엣 → bottleProfile.ts
//    750ml 펌프형 흰 배경 사진의 알파 마스크에서 행마다 반지름을 잰다.
//    펌프 노즐은 왼쪽으로 튀어나오므로 반지름은 "오른쪽 가장자리 - 중심"으로 잰다.
// ---------------------------------------------------------------------------
function extractProfile({ data, mask, w, h }) {
  const rows = [];
  for (let y = 0; y < h; y++) {
    let L = -1;
    let R = -1;
    for (let x = 0; x < w; x++) {
      if (!mask[y * w + x]) {
        if (L < 0) L = x;
        R = x;
      }
    }
    rows.push({ y, L, R });
  }
  const filled = rows.filter((r) => r.L >= 0);
  const top = filled[0].y;
  const bottom = filled[filled.length - 1].y;
  const H = bottom - top;

  // 몸통 중심 = 아래쪽 절반 행들의 (L+R)/2 중앙값
  const lower = filled.filter((r) => r.y > top + H * 0.55 && r.y < bottom - H * 0.08);
  const centers = lower.map((r) => (r.L + r.R) / 2).sort((a, b) => a - b);
  const cx = centers[centers.length >> 1];
  const bodyR = Math.max(...lower.map((r) => r.R - cx));

  const rgb = (x, y) => {
    const i = (y * w + Math.round(x)) * 4;
    return [data[i], data[i + 1], data[i + 2]];
  };
  const avg = (y, xs) => {
    const acc = [0, 0, 0];
    for (const x of xs) {
      const c = rgb(x, y);
      acc[0] += c[0];
      acc[1] += c[1];
      acc[2] += c[2];
    }
    return acc.map((v) => v / xs.length);
  };
  const isGreen = ([r, g, b]) => g > r + 25 && g > b + 10 && g < 200;
  const sat = ([r, g, b]) => Math.max(r, g, b) - Math.min(r, g, b);

  // 펌프/칼라(초록) 구간: 위에서부터 중심 근처가 초록인 마지막 행
  let collarBottom = top;
  for (let y = top; y < top + H * 0.5; y++) {
    const r = rows[y];
    if (r.L < 0) continue;
    const c = avg(y, [cx - 2, cx, cx + 2]);
    if (isGreen(c)) collarBottom = y;
  }

  // 원액 수면: 칼라 아래에서 중심 ±0.5r 지점(딥튜브 피함)의 채도가 높아지는 첫 행
  let liquidTop = collarBottom;
  for (let y = collarBottom + 5; y < bottom; y++) {
    const r = rows[y];
    if (r.L < 0) continue;
    const half = (r.R - cx) * 0.5;
    const c = avg(y, [cx - half, cx + half]);
    if (sat(c) > 38 && !isGreen(c)) {
      // 연속 6행 유지되는지 확인
      let ok = true;
      for (let k = 1; k <= 6; k++) {
        const c2 = avg(y + k, [cx - half, cx + half]);
        if (!(sat(c2) > 38)) ok = false;
      }
      if (ok) {
        liquidTop = y;
        break;
      }
    }
  }

  // 라벨: 몸통 구간에서 중심이 라벨 초록인 행 범위 + 그 행의 초록 폭
  let labelTop = -1;
  let labelBottom = -1;
  let labelW = 0;
  for (let y = liquidTop; y < bottom; y++) {
    if (isGreen(avg(y, [cx - 1, cx, cx + 1]))) {
      if (labelTop < 0) labelTop = y;
      labelBottom = y;
    }
  }
  if (labelTop > 0) {
    // 라벨 가운데에는 크림색 글자가 있으므로, 여러 행에서 초록 픽셀의 좌우 끝을 잰 뒤 중앙값을 쓴다
    const widths = [];
    for (let t = 0.1; t <= 0.9; t += 0.1) {
      const y = Math.round(labelTop + (labelBottom - labelTop) * t);
      let l = -1;
      let r = -1;
      for (let x = 0; x < w; x++) {
        if (!mask[y * w + x] && isGreen(rgb(x, y))) {
          if (l < 0) l = x;
          r = x;
        }
      }
      if (l >= 0) widths.push(r - l);
    }
    widths.sort((a, b) => a - b);
    labelW = widths[widths.length >> 1] ?? 0;
  }

  // 노즐: 칼라 위쪽 행 중 왼쪽으로 크게 튀어나온 행들
  const pumpRows = filled.filter((r) => r.y <= collarBottom);
  const actuatorR = Math.min(...pumpRows.slice(0, 30).map((r) => r.R - cx).filter((v) => v > 0));
  const nozzleRows = pumpRows.filter((r) => cx - r.L > actuatorR * 1.6);
  const nozzle = nozzleRows.length
    ? {
        top: nozzleRows[0].y,
        bottom: nozzleRows[nozzleRows.length - 1].y,
        reach: Math.max(...nozzleRows.map((r) => cx - r.L)),
      }
    : null;

  // 정규화: 병 전체 높이(펌프 포함) = 1.0, y=0 이 바닥
  const ny = (y) => +((bottom - y) / H).toFixed(4);
  const nr = (px) => +(px / H).toFixed(4);

  const sample = (y0, y1, n) => {
    const pts = [];
    for (let i = 0; i <= n; i++) {
      const y = Math.round(y0 + ((y1 - y0) * i) / n);
      // 스무딩: ±2행 평균
      let acc = 0;
      let cnt = 0;
      for (let k = -2; k <= 2; k++) {
        const r = rows[Math.min(bottom, Math.max(top, y + k))];
        if (r.R >= 0) {
          acc += r.R - cx;
          cnt++;
        }
      }
      pts.push([nr(Math.max(0, acc / Math.max(1, cnt))), ny(y)]);
    }
    return pts;
  };

  // 병(칼라 아래 ~ 바닥) — 바닥에서 위로
  const bottle = sample(bottom, collarBottom + 1, 44);
  // 맨 아래 행은 바닥 반사·안티에일리어싱이 섞여 바로 위 행보다 넓게 잡힌다 → 둥근 바닥이 되도록 보정
  bottle[0][0] = +Math.min(bottle[0][0], bottle[1][0] * 0.9).toFixed(4);
  bottle.unshift([0, 0]);
  // 펌프(칼라 바닥 ~ 꼭대기)
  const pump = sample(collarBottom, top, 26);
  pump.unshift([0, ny(collarBottom)]);
  pump.push([0, 1]);

  return {
    meta: { srcHeightPx: H, cxPx: Math.round(cx), bodyRadius: nr(bodyR) },
    bottle,
    pump,
    neckTop: ny(collarBottom),
    liquidTop: ny(liquidTop),
    label: labelTop > 0 ? { top: ny(labelTop), bottom: ny(labelBottom), width: nr(labelW) } : null,
    nozzle: nozzle ? { top: ny(nozzle.top), bottom: ny(nozzle.bottom), reach: nr(nozzle.reach) } : null,
  };
}

// ---------------------------------------------------------------------------
// 4. 미국 본토 도트 매트릭스 → src/assets/usDots.json
// ---------------------------------------------------------------------------
async function usDots() {
  const topo = JSON.parse(await fs.readFile(path.join(ROOT, 'node_modules/us-atlas/nation-10m.json'), 'utf8'));
  const nation = feature(topo, topo.objects.nation);
  const geom = nation.features ? nation.features[0].geometry : nation.geometry;
  const lower48 = {
    type: 'Feature',
    properties: {},
    geometry: {
      type: 'MultiPolygon',
      coordinates: geom.coordinates.filter((poly) => {
        const [lon, lat] = poly[0][0];
        return lon > -126 && lon < -65 && lat > 23 && lat < 50;
      }),
    },
  };
  const W = 1000;
  const H = 620;
  const proj = geoAlbers().fitExtent(
    [
      [10, 10],
      [W - 10, H - 10],
    ],
    lower48,
  );
  const step = 11;
  const dots = [];
  for (let y = step / 2; y < H; y += step) {
    for (let x = step / 2; x < W; x += step) {
      const ll = proj.invert([x, y]);
      if (ll && geoContains(lower48, ll)) dots.push([Math.round(x), Math.round(y)]);
    }
  }
  const cities = {
    'Los Angeles': [-118.24, 34.05],
    'San Francisco': [-122.42, 37.77],
    Seattle: [-122.33, 47.61],
    Dallas: [-96.8, 32.78],
    Chicago: [-87.63, 41.88],
    Atlanta: [-84.39, 33.75],
    'New York': [-74.0, 40.71],
    Miami: [-80.19, 25.76],
    Denver: [-104.99, 39.74],
  };
  const pins = Object.fromEntries(Object.entries(cities).map(([k, v]) => [k, proj(v).map(Math.round)]));
  const outPath = path.join(ROOT, 'src/assets/usDots.json');
  await ensureDir(outPath);
  await fs.writeFile(outPath, JSON.stringify({ w: W, h: H, step, dots, pins }));
  report.push(`usDots  ${dots.length}개 점 → src/assets/usDots.json`);
}

// ---------------------------------------------------------------------------
async function main() {
  // 아로마티카 750ml 펌프형 — 실루엣 기준 + 컷아웃
  const pump750 = await cutout('스크린샷 2026-12-01 오후 2.50.01.png', 'products/shampoo-750-cutout.webp', { tol: 10 });
  const profile = extractProfile(pump750);
  const profPath = path.join(ROOT, 'src/world/objects/bottleProfile.ts');
  await ensureDir(profPath);
  await fs.writeFile(
    profPath,
    `// 자동 생성 파일 — scripts/prepare-assets.mjs (원본: assets/스크린샷 2026-12-01 오후 2.50.01.png, 750ml 펌프형)\n` +
      `// 단위: 병 전체 높이(펌프 포함) = 1.0, y=0 바닥. 점은 [반지름, 높이].\n` +
      `export const bottleProfile = ${JSON.stringify(profile, null, 2)} as const;\n`,
  );
  await fs.mkdir(path.join(ROOT, 'scripts/blender'), { recursive: true });
  await fs.writeFile(path.join(ROOT, 'scripts/blender/bottleProfile.json'), JSON.stringify(profile, null, 2));
  report.push(
    `profile 병 ${profile.bottle.length}점 / 펌프 ${profile.pump.length}점, 수면 ${profile.liquidTop}, 라벨 ${JSON.stringify(profile.label)}, 노즐 ${JSON.stringify(profile.nozzle)}`,
  );

  // 아로마티카 400ml 캡형 컷아웃 (2-1 카드)
  await cutout('스크린샷 2026-12-01 오후 2.30.51.png', 'products/shampoo-400-cutout.webp', { tol: 14 });

  // 경쟁사 컷아웃 (원본 색 그대로)
  await cutout('aveda-rosemary-mint.png', 'brands/aveda-rosemary-mint-cutout.webp', { tol: 10 });
  // 달바: 흰 펌프 헤드가 배경과 함께 지워지므로 상단 영역은 순백(255)만 지운다
  await cutout('dalba.png', 'brands/dalba-cutout.webp', {
    tol: 14,
    protect: [{ x0: 0, y0: 0, x1: 356, y1: 140, tol: 2 }],
  });

  // 공식 사진
  await photo('official/rosemary-sprig-macro.jpg', 'photos/rosemary-sprig.webp');
  await photo('official/foam-macro.jpg', 'photos/foam.webp');
  await photo('official/shampoo-400-pour.jpg', 'photos/pour.webp');
  await photo('official/label-closeup.jpg', 'photos/label-closeup.webp');
  await photo('official/shampoo-400-front.jpg', 'photos/shampoo-400-front.webp', {
    crop: { x0: 0.2, y0: 0.1, x1: 0.8, y1: 0.88 },
  });
  await photo('official/shampoo-750-pump-front.jpg', 'photos/shampoo-750-front.webp', {
    crop: { x0: 0.2, y0: 0.06, x1: 0.8, y1: 0.88 },
  });
  await photo('스크린샷 2026-12-01 오후 2.31.09.png', 'photos/cap-top.webp', {
    crop: { x0: 0.25, y0: 0.04, x1: 0.8, y1: 0.62 },
    width: 900,
  });
  await photo('스크린샷 2026-12-01 오후 3.00.59.png', 'photos/dalba-mood.webp', { width: 600 });

  // 로고
  const logoOut = OUT('logo/aromatica.svg');
  await ensureDir(logoOut);
  await fs.copyFile(SRC('AROMATICA_logo/aromatica-logo.svg'), logoOut);
  report.push('logo    AROMATICA_logo/aromatica-logo.svg → logo/aromatica.svg');

  await usDots();

  console.log('\n[prepare-assets] 완료\n' + report.map((l) => '  · ' + l).join('\n'));
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
