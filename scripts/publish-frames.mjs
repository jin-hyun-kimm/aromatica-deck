// Blender 렌더 PNG → 웹용 WebP 시퀀스 (SPEC §5.7, §6.3)
// usage: npm run frames -- squeeze            (scripts/blender/render/squeeze → public/assets/frames/squeeze)
//        npm run frames -- squeeze --remove   (발표에서 빼기 = 실시간 3D 연출로 되돌리기)
import sharp from 'sharp';
import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const shot = process.argv[2];
if (!shot) {
  console.error('usage: npm run frames -- <shot> [--remove]');
  process.exit(1);
}
const dst = path.join(ROOT, 'public/assets/frames', shot);

// public/assets/frames/sequences.json — 앱이 어떤 시퀀스를 불러올지 아는 목록
const listPath = path.join(ROOT, 'public/assets/frames/sequences.json');
async function updateList(add) {
  const cur = JSON.parse(await fs.readFile(listPath, 'utf8').catch(() => '{"sequences":[]}')).sequences ?? [];
  const next = add ? [...new Set([...cur, shot])] : cur.filter((s) => s !== shot);
  await fs.mkdir(path.dirname(listPath), { recursive: true });
  await fs.writeFile(listPath, JSON.stringify({ sequences: next }));
}

if (process.argv.includes('--remove')) {
  await fs.rm(dst, { recursive: true, force: true });
  await updateList(false);
  console.log(`[frames] ${shot} 제거 → 실시간 3D 연출로 폴백`);
  process.exit(0);
}

const src = path.join(ROOT, 'scripts/blender/render', shot);
const files = (await fs.readdir(src)).filter((f) => f.endsWith('.png')).sort();
if (!files.length) {
  console.error(`[frames] ${src} 에 PNG가 없습니다. 먼저 blender로 렌더하세요.`);
  process.exit(1);
}
await fs.mkdir(dst, { recursive: true });
let bytes = 0;
for (const [i, f] of files.entries()) {
  const out = path.join(dst, `${String(i + 1).padStart(4, '0')}.webp`);
  const info = await sharp(path.join(src, f)).resize({ width: 1920, withoutEnlargement: true }).webp({ quality: 80 }).toFile(out);
  bytes += info.size;
}
const idx = JSON.parse(await fs.readFile(path.join(src, 'index.json'), 'utf8').catch(() => '{}'));
await fs.writeFile(path.join(dst, 'index.json'), JSON.stringify({ count: files.length, ext: 'webp', pad: 4, fps: idx.fps ?? 30 }));
await updateList(true);
console.log(`[frames] ${shot}: ${files.length} frames, ${(bytes / 1024 / 1024).toFixed(1)}MB → public/assets/frames/${shot}`);
