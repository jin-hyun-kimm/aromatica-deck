// SPEC §4.6 — 발표자 창 (노트북 화면용, ?presenter=1). 3D 없이 가볍게.
import { useEffect, useRef, useState } from 'react';
import { chapters, slides } from '../deck/slides';
import { openChannel, type DeckMsg } from '../engine/sync';
import type { Pos } from '../engine/store';

const fmt = (ms: number) => {
  const s = Math.max(0, Math.floor(ms / 1000));
  return `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`;
};

export function PresenterView() {
  const ch = useRef<BroadcastChannel | null>(null);
  const [st, setSt] = useState<{ target: Pos; started: boolean; transitioning: boolean; black: boolean } | null>(null);
  const [now, setNow] = useState(Date.now());
  const t0 = useRef<number | null>(null);
  const chapterT0 = useRef<{ c: number; t: number } | null>(null);
  const [linked, setLinked] = useState(false);

  useEffect(() => {
    document.title = '발표자 창 — AROMATICA';
    const c = openChannel();
    ch.current = c;
    if (!c) return;
    c.onmessage = (e: MessageEvent<DeckMsg>) => {
      const m = e.data;
      if (m.type !== 'state') return;
      setLinked(true);
      setSt({ target: m.target, started: m.started, transitioning: m.transitioning, black: m.black });
      if (m.started && t0.current === null) t0.current = Date.now();
      const chap = slides[m.target.index].chapter;
      if (!chapterT0.current || chapterT0.current.c !== chap) chapterT0.current = { c: chap, t: Date.now() };
    };
    c.postMessage({ type: 'hello' } satisfies DeckMsg);
    const iv = setInterval(() => setNow(Date.now()), 500);
    const ping = setInterval(() => c.postMessage({ type: 'hello' } satisfies DeckMsg), 3000);
    return () => {
      clearInterval(iv);
      clearInterval(ping);
      c.close();
    };
  }, []);

  const send = (m: DeckMsg) => ch.current?.postMessage(m);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (['ArrowRight', 'ArrowDown', 'PageDown', ' ', 'Enter'].includes(e.key)) {
        e.preventDefault();
        if (!e.repeat) send({ type: 'cmd', cmd: st?.started ? 'next' : 'start' });
      } else if (['ArrowLeft', 'ArrowUp', 'PageUp', 'Backspace'].includes(e.key)) {
        e.preventDefault();
        if (!e.repeat) send({ type: 'cmd', cmd: 'prev' });
      } else if (e.key === 'b' || e.key === 'B' || e.key === '.') send({ type: 'cmd', cmd: 'black' });
      else if (e.key === 'r' || e.key === 'R') {
        t0.current = Date.now();
        if (chapterT0.current) chapterT0.current.t = Date.now();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [st?.started]);

  if (!st)
    return (
      <div className="pv pv-wait">
        <div className="pv-big">메인 창을 찾는 중…</div>
        <p>메인 발표 창에서 <kbd>P</kbd>를 눌러 이 창을 열면 자동으로 연결됩니다. (같은 브라우저여야 합니다)</p>
      </div>
    );

  const cur = slides[st.target.index];
  const nxt = slides[st.target.index + 1];
  const chap = chapters[cur.chapter];
  const total = t0.current ? now - t0.current : 0;
  const chapT = chapterT0.current ? now - chapterT0.current.t : 0;
  const clock = new Date(now).toLocaleTimeString('ko-KR', { hour: '2-digit', minute: '2-digit' });

  return (
    <div className="pv">
      <header className="pv-top">
        <div className="pv-ch">
          CHAPTER {chap.no} · {chap.title}
          <span className="pv-presenter">발표 {chap.presenter}</span>
        </div>
        <div className="pv-timers">
          <span>
            전체 <b>{fmt(total)}</b>
          </span>
          <span>
            챕터 <b>{fmt(chapT)}</b>
          </span>
          <span className="pv-clock">{clock}</span>
          <span className={`pv-link ${linked ? 'on' : ''}`}>{st.black ? '블랙 스크린' : linked ? '연결됨' : '연결 끊김'}</span>
        </div>
      </header>

      <main className="pv-main">
        <section className="pv-now">
          <div className="pv-label">지금</div>
          <div className="pv-id">{cur.id}</div>
          <div className="pv-title">{cur.title}</div>
          <div className="pv-builds">
            {Array.from({ length: cur.builds }, (_, i) => (
              <i key={i} className={i < st.target.build ? 'on' : ''} />
            ))}
            {cur.builds > 0 && (
              <span>
                클릭 {st.target.build} / {cur.builds}
              </span>
            )}
          </div>
          <div className="pv-notes">{cur.notes ?? <span className="pv-dim">발표 노트 없음 — slides.ts 의 notes 에 적으면 여기 크게 나옵니다</span>}</div>
        </section>
        <aside className="pv-side">
          <div className="pv-label">다음</div>
          {nxt ? (
            <div className="pv-next">
              <div className="pv-id">
                {nxt.id} <span className="pv-tpl">{nxt.template}</span>
              </div>
              <div className="pv-next-title">{nxt.title}</div>
              {nxt.chapter !== cur.chapter && <div className="pv-chapter-change">챕터 전환 → {chapters[nxt.chapter].title} · {chapters[nxt.chapter].presenter}</div>}
            </div>
          ) : (
            <div className="pv-next pv-dim">마지막 슬라이드</div>
          )}
          <div className="pv-buttons">
            <button onClick={() => send({ type: 'cmd', cmd: 'prev' })}>← 이전</button>
            <button className="primary" onClick={() => send({ type: 'cmd', cmd: st.started ? 'next' : 'start' })}>
              {st.started ? '다음 →' : '시작'}
            </button>
          </div>
          <div className="pv-jump">
            {chapters.map((c) => {
              const i = slides.findIndex((s) => s.chapter === c.id);
              return (
                <button key={c.id} className={c.id === cur.chapter ? 'on' : ''} onClick={() => send({ type: 'cmd', cmd: 'goto', index: i })}>
                  {c.no}
                </button>
              );
            })}
          </div>
          <div className="pv-dim pv-help">→ / ← 이동 · B 블랙 · R 타이머 초기화</div>
        </aside>
      </main>
    </div>
  );
}
