// Flow(잎맥) · MapCallouts · Timeline · Comparison · Bottleneck · BrandCase
import { useLayoutEffect, useMemo, useRef, useState } from 'react';
import gsap from 'gsap';
import { B, ExBadge, Header, PH, Split, Txt, useBuild, useShown } from '../components/ui';
import { IMG } from '../../assets/manifest';
import usDots from '../../assets/usDots.json';
import type { TplProps } from '../SlideView';

// ═════════════════ Flow — 잎맥을 따라 빛이 흐르며 공급망 노드가 켜짐 ═════════════════
const VEIN = 'M 150 690 C 470 560, 760 770, 1070 640 S 1560 470, 1790 520';
const NODE_T = [0.1, 0.37, 0.64, 0.92];

export function Flow({ props }: TplProps) {
  const p = props as { nodes: { title: string; en: string; hint: string }[] };
  const { build, delay } = useBuild();
  const base = useRef<SVGPathElement>(null);
  const light = useRef<SVGPathElement>(null);
  const [pts, setPts] = useState<{ x: number; y: number }[]>([]);
  const lens = useRef(0);

  useLayoutEffect(() => {
    const el = base.current!;
    const L = el.getTotalLength();
    lens.current = L;
    setPts(NODE_T.map((t) => el.getPointAtLength(L * t)));
    gsap.fromTo(el, { strokeDashoffset: 1 }, { strokeDashoffset: 0, duration: 1.8, ease: 'power2.inOut', delay: delay + 0.1 });
  }, []);

  // 빌드마다 빛이 다음 노드까지 흐른다
  const firstRun = useRef(true);
  useLayoutEffect(() => {
    const el = light.current!;
    const t = build > 0 ? NODE_T[Math.min(build, NODE_T.length) - 1] : 0;
    gsap.to(el, { strokeDashoffset: 1 - t, duration: firstRun.current ? 0 : 1.1, ease: 'power2.inOut' });
    firstRun.current = false;
  }, [build]);

  return (
    <>
      <Header />
      <svg className="flow-svg" width={1920} height={1080}>
        <defs>
          <filter id="glow" x="-20%" y="-20%" width="140%" height="140%">
            <feGaussianBlur stdDeviation="6" result="b" />
            <feMerge>
              <feMergeNode in="b" />
              <feMergeNode in="SourceGraphic" />
            </feMerge>
          </filter>
        </defs>
        <path ref={base} d={VEIN} className="vein-base" pathLength={1} strokeDasharray="1 1" strokeDashoffset={1} />
        <path ref={light} d={VEIN} className="vein-light" pathLength={1} strokeDasharray="1 1" strokeDashoffset={1} filter="url(#glow)" />
        {pts.map((q, k) => (
          <g key={k} className={`vein-node ${build > k ? 'on' : ''}`} transform={`translate(${q.x} ${q.y})`}>
            <circle r={34} className="node-halo" />
            <circle r={13} className="node-core" />
          </g>
        ))}
      </svg>
      {pts.map((q, k) => {
        const above = k % 2 === 0;
        return (
          <B
            key={k}
            n={k + 1}
            from={above ? 'down' : 'up'}
            className="glass flow-card"
            style={{ left: Math.min(1460, Math.max(120, q.x - 170)), top: above ? q.y - 330 : q.y + 60 }}
          >
            <div className="flow-step en-serif">0{k + 1}</div>
            <div className="flow-title">
              {p.nodes[k].title} <span className="flow-en">{p.nodes[k].en}</span>
            </div>
            <div className="flow-hint">
              <Txt>{p.nodes[k].hint}</Txt>
            </div>
          </B>
        );
      })}
    </>
  );
}

// ═════════════════ MapCallouts — 도트 매트릭스 미국 지도 + 채널 카드 ═════════════════
const MAP = { x: 100, y: 300, s: 1.0 };
type DotsJson = { w: number; h: number; step: number; dots: [number, number][]; pins: Record<string, [number, number]> };
const D = usDots as unknown as DotsJson;

export function MapCallouts({ props }: TplProps) {
  const p = props as { channels: { name: string; pin: string; hint: string }[] };
  const { build } = useBuild();
  const dotPath = useMemo(() => {
    const r = 3.1;
    return D.dots.map(([x, y]) => `M${x - r},${y}a${r},${r} 0 1,0 ${r * 2},0a${r},${r} 0 1,0 ${-r * 2},0`).join('');
  }, []);
  const cardY = (k: number) => 270 + k * 236;
  return (
    <>
      <Header />
      <B n={0} i={1} from="none" className="usmap" style={{ left: MAP.x, top: MAP.y }}>
        <svg width={D.w} height={D.h}>
          <path d={dotPath} fill="rgba(168,184,160,0.42)" />
        </svg>
        <div className="caption map-cap">도트 매트릭스 — 미국 본토 (핀 위치는 예시)</div>
      </B>
      <svg className="leader-svg" width={1920} height={1080}>
        {p.channels.map((c, k) => {
          const pin = D.pins[c.pin] ?? [500, 300];
          const px = MAP.x + pin[0];
          const py = MAP.y + pin[1];
          const on = build >= k + 1;
          const cy = cardY(k) + 100;
          return (
            <g key={c.name} className={`pin-g ${on ? 'on' : ''}`}>
              <path
                className="leader"
                d={`M${px},${py} C ${px + 260},${py} ${1240 - 260},${cy} 1240,${cy}`}
                pathLength={1}
              />
              <circle cx={px} cy={py} r={26} className="pin-pulse" />
              <circle cx={px} cy={py} r={10} className="pin-core" />
            </g>
          );
        })}
      </svg>
      {p.channels.map((c, k) => (
        <B key={c.name} n={k + 1} from="right" className="glass channel-card" style={{ left: 1240, top: cardY(k), width: 560, height: 200 }}>
          <ExBadge />
          <div className="channel-name en-serif">{c.name}</div>
          <div className="channel-hint">
            <Txt>{c.hint}</Txt>
          </div>
        </B>
      ))}
    </>
  );
}

// ═════════════════ Timeline ═════════════════
export function Timeline({ props }: TplProps) {
  const p = props as { items: { year: string; title: string; n: number }[] };
  const { build } = useBuild();
  const x0 = 180;
  const x1 = 1740;
  const xs = p.items.map((_, i) => x0 + ((x1 - x0) * i) / (p.items.length - 1));
  const lastVisible = p.items.reduce((acc, it, i) => (build >= it.n ? i : acc), -1);
  const lineW = lastVisible < 0 ? 0 : xs[lastVisible] - x0;
  return (
    <>
      <Header />
      <div className="tl-track" style={{ left: x0, width: x1 - x0 }} />
      <div className="tl-progress" style={{ left: x0, width: lineW }} />
      {p.items.map((it, i) => (
        <B key={i} n={it.n} i={i % 2} className="tl-item" style={{ left: xs[i] - 130 }}>
          <div className="tl-year en-serif">
            <Txt>{it.year}</Txt>
          </div>
          <div className="tl-dot" />
          <div className="tl-title">
            <Txt>{it.title}</Txt>
          </div>
          <div className="tl-hint caption">[설명 한 줄]</div>
        </B>
      ))}
    </>
  );
}

// ═════════════════ Comparison — 3사 비교표 ═════════════════
const BRANDS = [
  { key: 'aveda', name: 'AVEDA', product: 'Rosemary Mint Purifying Shampoo', img: IMG.avedaCutout, color: 'var(--c-aveda)' },
  { key: 'dalba', name: "d'Alba", product: 'Scalp Therapy Serum Shampoo', img: IMG.dalbaCutout, color: 'var(--c-dalba)' },
  { key: 'aromatica', name: 'AROMATICA', product: 'Rosemary Root Enhancer', img: IMG.rootEnhancer, color: 'var(--c-aromatica)' },
];

export function Comparison({ props }: TplProps) {
  const p = props as { rows: { label: string; n: number }[] };
  return (
    <>
      <Header />
      <div className="cmp">
        <div className="cmp-head-row">
          <div className="cmp-corner caption">비교 항목</div>
          {BRANDS.map((b, k) => (
            <B key={b.key} n={0} i={k + 1} from="up" className={`cmp-head ${b.key === 'aromatica' ? 'ours' : ''}`}>
              <img className="product cmp-img" src={b.img} alt="" />
              <div className="cmp-brand en-serif" style={{ color: b.color }}>
                {b.name}
              </div>
              <div className="cmp-product caption">{b.product}</div>
            </B>
          ))}
        </div>
        {p.rows.map((r, ri) => (
          <B key={r.label} n={r.n} i={ri % 2} from="left" className="cmp-row">
            <div className="cmp-label">{r.label}</div>
            {BRANDS.map((b) => (
              <div key={b.key} className={`cmp-cell ${b.key === 'aromatica' ? 'ours' : ''}`}>
                <Txt>[내용]</Txt>
              </div>
            ))}
          </B>
        ))}
        <div className="cmp-ours-frame" />
      </div>
    </>
  );
}

// ═════════════════ Bottleneck — 3-7 핵심 장면 (§5.4) ═════════════════
export function Bottleneck({ props }: TplProps) {
  const p = props as { body: { label: string; hint: string }[]; neck: { label: string; hint: string }[]; sentence: string };
  const { build } = useBuild();
  const s4 = useShown(4);
  return (
    <>
      <Header />
      <svg className="leader-svg" width={1920} height={1080}>
        {/* 3D 병(루트 인핸서) 화면 좌표 (cameraShots.bottleneck.neck 기준): 몸통 왼쪽 가장자리 ≈ (854, 678), 목(칼라 바로 아래) 오른쪽 ≈ (1002, 438) */}
        <path className={`leader ${build >= 1 ? 'on' : ''}`} d="M 640 640 C 740 640, 780 678, 850 678" pathLength={1} />
        <path className={`leader alert ${build >= 3 ? 'on' : ''}`} d="M 1180 330 C 1110 330, 1090 438, 1006 438" pathLength={1} />
      </svg>

      <B n={1} from="left" className="bn-group" style={{ left: 120, top: 400, width: 520 }}>
        <div className="bn-label">
          <span className="bn-dot" /> 내부 역량 <span className="bn-en">Body</span>
        </div>
        {p.body.map((m, k) => (
          <div key={k} className="glass bn-card">
            <Txt>{m.label}</Txt>
            <span className="caption">{m.hint}</span>
          </div>
        ))}
      </B>

      <B n={3} from="right" className={`bn-group neck ${build >= 3 ? 'alert' : ''}`} style={{ left: 1180, top: 250, width: 560 }}>
        <div className="bn-label">
          <span className="bn-dot" /> 미국 성과 <span className="bn-en">Neck</span>
        </div>
        {p.neck.map((m, k) => (
          <div key={k} className="glass bn-card">
            <Txt>{m.label}</Txt>
            <span className="caption">{m.hint}</span>
          </div>
        ))}
      </B>

      <div className="bn-status" style={{ left: 1030, top: 486 }}>
        <span className={`bn-chip ${build === 2 ? 'on' : ''}`}>흐름 시작 ↑</span>
        <span className={`bn-chip alert ${build >= 3 ? 'on' : ''}`}>정체</span>
      </div>

      <B n={4} from="up" className="bn-sentence" style={{ left: 1180, top: 760, width: 620 }}>
        <div className="eyebrow">
          <b>Core Problem</b>
        </div>
        <p className="bn-sentence-text">
          <Split text={p.sentence} active={s4} stagger={0.028} />
        </p>
      </B>
    </>
  );
}

// ═════════════════ BrandCase — 4-1 아베다 / 4-2 달바 ═════════════════
export function BrandCase({ props }: TplProps) {
  const p = props as { brand: 'aveda' | 'dalba'; name: string; product: string; img: keyof typeof IMG; cards: { title: string; hint: string }[] };
  const color = p.brand === 'aveda' ? 'var(--c-aveda)' : 'var(--c-dalba)';
  return (
    <>
      <Header />
      <B n={0} i={1} from="scale" className="brand-hero" style={{ left: 150, top: 232, width: 640, height: 560, ['--brand' as string]: color }}>
        <div className="brand-halo" />
        <div className="brand-ring" />
        <img className="brand-hero-img" src={IMG[p.img]} alt={p.product} />
      </B>
      <B n={0} i={2} from="up" className="brand-name-block" style={{ left: 120, top: 800 }}>
        <div className="brand-name en-serif" style={{ color }}>
          {p.name}
        </div>
        <div className="brand-product">{p.product}</div>
      </B>
      <div className="brand-cards" style={{ left: 960, top: 250, width: 840 }}>
        {p.cards.map((c, k) => (
          <B key={k} n={k + 1} from="right" className="glass brand-card">
            <div className="brand-card-no en-serif" style={{ color }}>
              0{k + 1}
            </div>
            <div className="brand-card-body">
              <div className="brand-card-title">
                <Txt>{c.title}</Txt>
              </div>
              <PH hint={c.hint} className="brand-ph" />
            </div>
          </B>
        ))}
      </div>
    </>
  );
}
