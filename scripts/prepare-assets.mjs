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
// 1. 사진 — 배경 제거 없이 리사이즈 + WebP (선택적 크롭)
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
// 2. 공식 스튜디오 패키지 컷 → 누끼
//    aromatica.co.kr 패키지 컷은 제품 주변 배경이 252로 평평하고(가장자리로 갈수록 비네팅),
//    바닥에 거울 반사가 있다. 그래서 (1) 제품 주변만 잘라 (2) 고정 배경색 기준으로 좁은 허용오차 flood-fill,
//    (3) 바닥선(baseY) 아래 반사는 버리고 (4) 가장 큰 덩어리만 남긴다.
//    흰 병·투명 병도 윤곽선의 미세한 음영에서 채우기가 멈추므로 안쪽은 그대로 남는다.
// ---------------------------------------------------------------------------
async function packshot(srcRel, outRel, { crop, bg = [252, 252, 252], tol = 4, baseY = null, maxSide = 1600 } = {}) {
  let img = sharp(SRC(srcRel)).removeAlpha();
  const meta = await img.metadata();
  const c = crop ?? { left: 0, top: 0, width: meta.width, height: meta.height };
  const { data } = await img.extract(c).raw().toBuffer({ resolveWithObject: true });
  const w = c.width;
  const h = baseY ? Math.min(c.height, baseY - c.top) : c.height;
  if (bg === 'auto') {
    const v = [0, 1, 2].map((ch) => {
      const a = [];
      for (let x = 0; x < w; x += 3) a.push(data[x * 3 + ch], data[((h - 1) * w + x) * 3 + ch]);
      for (let y = 0; y < h; y += 3) a.push(data[y * w * 3 + ch], data[(y * w + w - 1) * 3 + ch]);
      a.sort((p, q) => p - q);
      return a[a.length >> 1];
    });
    bg = v;
  }
  const dist = (k) =>
    Math.max(Math.abs(data[k * 3] - bg[0]), Math.abs(data[k * 3 + 1] - bg[1]), Math.abs(data[k * 3 + 2] - bg[2]));
  const isBg = new Uint8Array(w * h);
  const stack = [];
  const seed = (x, y) => {
    const k = y * w + x;
    if (!isBg[k] && dist(k) <= tol) {
      isBg[k] = 1;
      stack.push(x, y);
    }
  };
  for (let x = 0; x < w; x++) {
    seed(x, 0);
    if (!baseY) seed(x, h - 1);
  }
  for (let y = 0; y < h; y++) seed(0, y), seed(w - 1, y);
  while (stack.length) {
    const y = stack.pop();
    const x = stack.pop();
    if (x > 0) seed(x - 1, y);
    if (x < w - 1) seed(x + 1, y);
    if (y > 0) seed(x, y - 1);
    if (y < h - 1) seed(x, y + 1);
  }

  // 가장 큰 전경 덩어리만 남긴다 (배경 밴딩이 남긴 티끌 제거)
  const label = new Int32Array(w * h);
  let best = 0;
  let bestSize = 0;
  let cur = 0;
  for (let k0 = 0; k0 < w * h; k0++) {
    if (isBg[k0] || label[k0]) continue;
    cur++;
    let size = 0;
    const st = [k0];
    label[k0] = cur;
    while (st.length) {
      const k = st.pop();
      size++;
      const x = k % w;
      const y = (k / w) | 0;
      const push = (n) => {
        if (!isBg[n] && !label[n]) {
          label[n] = cur;
          st.push(n);
        }
      };
      if (x > 0) push(k - 1);
      if (x < w - 1) push(k + 1);
      if (y > 0) push(k - w);
      if (y < h - 1) push(k + w);
    }
    if (size > bestSize) {
      bestSize = size;
      best = cur;
    }
  }
  const fg = (x, y) => x >= 0 && x < w && y >= 0 && y < h && label[y * w + x] === best;

  // 알파: 안쪽 255, 배경과 맞닿은 1px은 "배경과의 색 차이"로 덮임 정도를 추정 + 배경색 오염 제거
  const out = Buffer.alloc(w * h * 4);
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const k = y * w + x;
      const o = k * 4;
      if (!fg(x, y)) continue;
      const edge = !fg(x - 1, y) || !fg(x + 1, y) || !fg(x, y - 1) || (y < h - 1 && !fg(x, y + 1));
      const a = edge ? Math.min(1, Math.max(0.35, dist(k) / 40)) : 1;
      for (let ch = 0; ch < 3; ch++) {
        const v = data[k * 3 + ch];
        out[o + ch] = a < 1 ? Math.max(0, Math.min(255, Math.round((v - (1 - a) * bg[ch]) / a))) : v;
      }
      out[o + 3] = Math.round(a * 255);
    }
  }
  const outPath = OUT(outRel);
  await ensureDir(outPath);
  const info = await sharp(out, { raw: { width: w, height: h, channels: 4 } })
    .trim({ threshold: 1 })
    .resize({ width: maxSide, height: maxSide, fit: 'inside', withoutEnlargement: true })
    .webp({ quality: 92, alphaQuality: 100 })
    .toFile(outPath);
  report.push(`packshot ${srcRel} → ${outRel}  (${info.width}×${info.height}, 전경 ${((bestSize / (w * h)) * 100).toFixed(1)}%)`);
}

// 이미 투명 배경인 PNG: 반투명 그림자/후광만 걷어내고 다듬는다 (달바 공식몰 원본)
async function alphaClean(srcRel, outRel, { lo = 150, hi = 235, maxSide = 1600 } = {}) {
  const { data, info } = await sharp(SRC(srcRel)).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  for (let i = 3; i < data.length; i += 4) {
    const t = Math.min(1, Math.max(0, (data[i] - lo) / (hi - lo)));
    data[i] = Math.round(t * t * (3 - 2 * t) * 255);
  }
  const outPath = OUT(outRel);
  await ensureDir(outPath);
  const r = await sharp(data, { raw: { width: info.width, height: info.height, channels: 4 } })
    .trim({ threshold: 1 })
    .resize({ width: maxSide, height: maxSide, fit: 'inside', withoutEnlargement: true })
    .webp({ quality: 92, alphaQuality: 100 })
    .toFile(outPath);
  report.push(`alpha   ${srcRel} → ${outRel}  (${r.width}×${r.height})`);
}

// 같은 스튜디오에서 찍은 패키지 컷들을 가로로 이어 붙여 "라인업" 한 장으로 (배경·바닥 반사 그대로)
async function lineup(parts, outRel, { top = 230, bottom = 1880, height = 1100 } = {}) {
  const tiles = [];
  let x = 0;
  for (const p of parts) {
    const buf = await sharp(SRC(p.src))
      .extract({ left: p.x0, top, width: p.x1 - p.x0, height: bottom - top })
      .toBuffer();
    tiles.push({ input: buf, left: x, top: 0 });
    x += p.x1 - p.x0;
  }
  const outPath = OUT(outRel);
  await ensureDir(outPath);
  const joined = await sharp({ create: { width: x, height: bottom - top, channels: 3, background: '#fcfcfc' } })
    .composite(tiles)
    .png()
    .toBuffer();
  const r = await sharp(joined).resize({ height }).webp({ quality: 88 }).toFile(outPath);
  report.push(`lineup  ${parts.length}컷 → ${outRel}  (${r.width}×${r.height})`);
}

// ---------------------------------------------------------------------------
// 3. 미국 본토 도트 매트릭스 → src/assets/usDots.json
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
  // 아로마티카 — 공식몰(aromatica.co.kr) 패키지 컷 1500×2000. 주인공은 루트 인핸서, 나머지는 로즈마리 스칼프 라인업.
  // (3D 병 실루엣 src/world/objects/bottleProfile.ts 는 루트 인핸서 사진을 실측해 손으로 적은 파일이다 — 자동 생성 아님)
  const V3 = { left: 250, top: 100, width: 1000, height: 1800 };
  await packshot('official-v3/root-enhancer-100-main.jpg', 'products/root-enhancer.webp', { crop: V3, baseY: 1701 });
  await packshot('official-v3/scalp-scrub-165-main.jpg', 'products/scalp-scrub.webp', { crop: V3, baseY: 1696 });
  await packshot('official-v3/conditioner-400-main.jpg', 'products/conditioner.webp', { crop: V3, baseY: 1703 });
  await packshot('official-v3/ampoule-20-main.jpg', 'products/ampoule.webp', { crop: V3, baseY: 1702 });
  await packshot('official-v3/pdrn-serum-100-main.jpg', 'products/pdrn-serum.webp', { crop: V3, baseY: 1708 });
  await lineup(
    [
      { src: 'official-v3/ampoule-20-main.jpg', x0: 560, x1: 940 },
      { src: 'official-v3/scalp-scrub-165-main.jpg', x0: 440, x1: 1060 },
      { src: 'official-v3/root-enhancer-100-main.jpg', x0: 440, x1: 1060 },
      { src: 'official-v3/conditioner-400-main.jpg', x0: 440, x1: 1060 },
      { src: 'official-v3/pdrn-serum-100-main.jpg', x0: 380, x1: 1120 },
    ],
    'photos/lineup.webp',
  );

  // 대본(1장 리뷰·4장 비교)에 나오는 스칼프 스케일링 샴푸 — 주인공은 아니고 사진으로만 쓴다. 같은 스튜디오 컷.
  await packshot('official/shampoo-400-front.jpg', 'products/shampoo-400.webp', { crop: V3, baseY: 1703 });
  await packshot('official/shampoo-750-pump-front.jpg', 'products/shampoo-750-pump.webp', { crop: V3, baseY: 1692, tol: 6 });
  // 2장 업사이클링: 추출 후 남은 로즈마리 잎을 넣은 바디 스크럽 (인스피릿 슈가 바디 스크럽 바질&버가못 300g)
  await packshot('v4/aromatica-products/sugar-body-scrub-basil-bergamot-300g-main.jpg', 'products/body-scrub.webp', { crop: V3, baseY: 1688 });

  // 경쟁사 — 원본 색 그대로 (색 보정 금지)
  await packshot('brands-v3/aveda-lf-250ml.jpg', 'brands/aveda-rosemary-mint-cutout.webp', { bg: 'auto', tol: 5 });
  await packshot('brands-v3/aveda-lf-1000ml.jpg', 'brands/aveda-rosemary-mint-1l.webp', { bg: 'auto', tol: 5 });
  await packshot('v4/aveda/aveda-rosemary-mint-shampoo-50ml-lf.jpg', 'brands/aveda-rosemary-mint-50ml.webp', { bg: 'auto', tol: 5, baseY: 1948 });
  await alphaClean('brands-v3/dalba-official-main.png', 'brands/dalba-cutout.webp');
  // 대본의 달바 제품 = 화이트 트러플 퍼스트 스프레이 세럼. 공식몰 컷(2026 리뉴얼 전 라벨), 흰 배경
  await packshot('v4/dalba/dalba-first-spray-serum-100ml-official.jpg', 'brands/dalba-first-spray-serum.webp', { bg: 'auto', tol: 5 });

  // 원료·질감 사진
  await photo('official/rosemary-sprig-macro.jpg', 'photos/rosemary-sprig.webp');
  await photo('official/foam-macro.jpg', 'photos/foam.webp');

  // 2장 원료 조달 — 스페인 토타나 산지 방문(공식 매거진). 튀니지 사진은 공식 자료에 없다: 튀니지산이라고 캡션 달지 말 것.
  await photo('v4/sourcing/totana-rosemary-harvest-by-hand.jpg', 'photos/sourcing-harvest.webp');
  await photo('v4/sourcing/totana-wild-rosemary-bushes.jpg', 'photos/sourcing-wild-rosemary.webp');
  await photo('v4/sourcing/totana-distillery-rosemary-in-still.jpg', 'photos/sourcing-still.webp');
  await photo('v4/sourcing/totana-distillery-worker-wood-fuel.jpg', 'photos/sourcing-distillery-worker.webp');
  await photo('v4/sourcing/totana-rosemary-products-on-ground.jpg', 'photos/sourcing-products-in-field.webp');
  // 2장 자체 추출·제조 — 공식 스마트팩토리 페이지 (세로 컷), 달임 추출 연출 컷
  await photo('v4/factory/factory-production-mixing-tanks.jpg', 'photos/factory-mixing-tanks.webp');
  await photo('v4/factory/factory-rnd-lab.jpg', 'photos/factory-lab.webp');
  await photo('v4/factory/factory-solar-roof.jpg', 'photos/factory-solar-roof.webp');
  await photo('v4/factory/extraction-decoction-rosemary-flask.jpg', 'photos/extraction-flask.webp');
  // 5장 팝업 리필 부스의 근거 — 한국에서 실제 운영하는 리필 스테이션. 신사 컷은 두 장을 붙인 이미지라 반씩 자른다.
  await photo('v4/refill/sinsa-refill-station-taps.jpg', 'photos/refill-station.webp', { crop: { x0: 0, y0: 0, x1: 0.579, y1: 1 } });
  await photo('v4/refill/sinsa-refill-station-taps.jpg', 'photos/refill-tap-hand.webp', { crop: { x0: 0.581, y0: 0, x1: 1, y1: 1 } });
  await photo('v4/refill/hanam-store-interior-refill-station.jpg', 'photos/refill-store.webp');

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
