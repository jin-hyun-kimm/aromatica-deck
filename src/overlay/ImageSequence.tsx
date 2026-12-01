// SPEC §6.3 — 이미지 시퀀스 (애플식 영상 컷). L1 레이어.
// public/assets/frames/{name}/index.json 이 있으면 프레임을 ImageBitmap으로 미리 디코딩해 두고,
// 전환 타임라인이 움직이는 진행값(driver 0..1)에 맞춰 프레임을 그린다 → 역재생·스킵이 자동으로 맞는다.
// 폴더가 없으면 아무것도 그리지 않는다 (= 실시간 3D 연출이 그대로 보임: 폴백).
import { useEffect, useRef } from 'react';
import { asset } from '../assets/manifest';

type SeqIndex = { count: number; ext?: string; pad?: number; fps?: number };

/** 시퀀스가 있는지 / 준비됐는지 다른 곳(3D 폴백 숨김 등)에서 확인 */
export const sequenceReady: Record<string, boolean> = {};

/** 어떤 시퀀스가 배포돼 있는지 목록 (npm run frames 가 갱신). 없는 시퀀스는 요청하지 않아 404가 콘솔에 찍히지 않는다 */
export async function availableSequences(): Promise<string[]> {
  try {
    const r = await fetch(asset('frames/sequences.json'), { cache: 'no-cache' });
    if (!r.ok || !r.headers.get('content-type')?.includes('json')) return [];
    return ((await r.json()) as { sequences?: string[] }).sequences ?? [];
  } catch {
    return [];
  }
}

async function loadSequence(name: string): Promise<ImageBitmap[] | null> {
  if (!(await availableSequences()).includes(name)) return null;
  try {
    const res = await fetch(asset(`frames/${name}/index.json`), { cache: 'no-cache' });
    // 없으면 조용히 폴백 (개발 서버는 없는 경로에 index.html을 200으로 돌려준다)
    if (!res.ok || !res.headers.get('content-type')?.includes('json')) return null;
    const idx = (await res.json()) as SeqIndex;
    const ext = idx.ext ?? 'webp';
    const pad = idx.pad ?? 4;
    const urls = Array.from({ length: idx.count }, (_, i) => asset(`frames/${name}/${String(i + 1).padStart(pad, '0')}.${ext}`));
    // 프레임은 순서대로 몇 개씩 병렬로 받는다
    const out: ImageBitmap[] = new Array(urls.length);
    let next = 0;
    const worker = async () => {
      while (next < urls.length) {
        const i = next++;
        const blob = await (await fetch(urls[i])).blob();
        out[i] = await createImageBitmap(blob);
      }
    };
    await Promise.all(Array.from({ length: 6 }, worker));
    return out;
  } catch (e) {
    console.warn(`[sequence] ${name} 로드 실패 — 실시간 폴백 사용`, e);
    return null;
  }
}

export function ImageSequence({
  name,
  driver,
  loop = false,
  fadeIn = 0.06,
}: {
  name: string;
  /** 매 프레임 호출. 0..1 진행값 (0 또는 1이면 숨김). loop=true면 무시하고 자체 재생 */
  driver: () => number;
  loop?: boolean;
  /** 진행값 앞부분에서 3D 화면 위로 서서히 겹쳐짐 (이음새 완화) */
  fadeIn?: number;
}) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    let frames: ImageBitmap[] | null = null;
    let raf = 0;
    let alive = true;
    let lastDrawn = -1;
    const t0 = performance.now();
    loadSequence(name).then((f) => {
      if (!alive || !f) return;
      frames = f;
      sequenceReady[name] = true;
      console.info(`[sequence] ${name}: ${f.length} frames 준비됨`);
    });
    const c = ref.current!;
    const ctx = c.getContext('2d')!;
    const loopFn = () => {
      raf = requestAnimationFrame(loopFn);
      if (!frames) return;
      const p = loop ? (((performance.now() - t0) / 1000) * 30) / frames.length % 1 : driver();
      const show = loop || (p > 0 && p < 1);
      c.style.opacity = show ? String(loop ? 1 : Math.min(1, p / Math.max(0.001, fadeIn))) : '0';
      if (!show) return;
      const i = Math.min(frames.length - 1, Math.floor(p * frames.length));
      const W = window.innerWidth;
      const H = window.innerHeight;
      if (c.width !== W || c.height !== H) {
        c.width = W;
        c.height = H;
        lastDrawn = -1;
      }
      if (i === lastDrawn) return;
      lastDrawn = i;
      const img = frames[i];
      // cover-fit
      const s = Math.max(W / img.width, H / img.height);
      const w = img.width * s;
      const h = img.height * s;
      ctx.drawImage(img, (W - w) / 2, (H - h) / 2, w, h);
    };
    loopFn();
    return () => {
      alive = false;
      cancelAnimationFrame(raf);
    };
  }, [name]);
  return <canvas ref={ref} className="layer seq-layer" style={{ opacity: 0 }} />;
}
