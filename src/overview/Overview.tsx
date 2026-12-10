// SPEC §4.5 — 오버뷰 모드 (O). Q&A 때 "아까 그 그래프" 바로 찾기.
// 챕터별 열 + 슬라이드 카드. 클릭/Enter → 빠른 리퀴드 와이프로 이동 후 닫힘. 화살표로 선택, 숫자로 챕터 점프.
import { chapters, slides } from '../deck/slides';
import { LAST_MAIN_CHAPTER } from '../deck/types';
import { useDeck } from '../engine/store';
import { goTo } from '../engine/transitions';
import { Stage } from '../overlay/Stage';

const ORB: Record<number, string> = {
  0: 'var(--sage)',
  1: 'var(--accent)',
  2: 'var(--leaf)',
  3: 'var(--alert)',
  4: 'var(--c-dalba)',
  5: 'var(--cream)',
  6: 'var(--sage-dim)',
};

export function Overview() {
  const open = useDeck((s) => s.overview);
  const sel = useDeck((s) => s.ovSel);
  const cur = useDeck((s) => s.target.index);
  const set = useDeck((s) => s.set);
  if (!open) return null;
  return (
    <div className="ov-backdrop" data-interactive>
      <Stage className="ov-layer">
        <div className="ov" data-interactive>
          <div className="ov-head">
            <div className="eyebrow">
              <b>Overview</b>&nbsp;&nbsp;·&nbsp;&nbsp;{slides.length} slides
            </div>
            <div className="ov-help caption">클릭 또는 ←→ + Enter 로 이동 · 숫자 0–5 장 · 6 부록 · O / Esc 닫기</div>
          </div>
          <div className="ov-cols">
            {chapters.map((c) => {
              const list = slides.map((s, i) => ({ s, i })).filter(({ s }) => s.chapter === c.id);
              return (
                <div className={`ov-col ${c.id > LAST_MAIN_CHAPTER ? 'appendix' : ''}`} key={c.id}>
                  <div className="ov-col-head">
                    <span className="ov-orb" style={{ background: ORB[c.id] }}>
                      <span className="en-serif">{c.no}</span>
                    </span>
                    <div>
                      <div className="ov-col-title">{c.title}</div>
                      <div className="ov-col-sub">{c.en}</div>
                    </div>
                  </div>
                  <div className="ov-cards">
                    {list.map(({ s, i }) => (
                      <button
                        key={s.id}
                        data-interactive
                        className={`ov-card ${i === cur ? 'cur' : ''} ${i === sel ? 'sel' : ''}`}
                        onMouseEnter={() => set({ ovSel: i })}
                        onClick={(e) => {
                          e.stopPropagation();
                          set({ overview: false });
                          goTo(i, s.chapter > LAST_MAIN_CHAPTER ? s.builds : 0, true);
                        }}
                      >
                        <span className="ov-meta">
                          <span className="ov-id">{s.id}</span>
                          {s.template}
                          {s.builds > 0 && ` · ${s.builds}단계`}
                          {s.later && <i className="ov-later">회의 후 결정</i>}
                        </span>
                        <span className="ov-title">{s.title}</span>
                      </button>
                    ))}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </Stage>
    </div>
  );
}
