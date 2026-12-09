// SPEC §4.6 — 발표자 창 (노트북 화면용, ?presenter=1). 3D 없이 가볍게.
// 대본은 이 창에서 바로 고칠 수 있다. 이 브라우저에 자동 저장되고, 내보내기 파일로 사이트 원문(slides.ts notes)에 반영한다.
import { useEffect, useRef, useState, type ChangeEvent } from 'react';
import { chapters, slides } from '../deck/slides';
import { openChannel, type DeckMsg } from '../engine/sync';
import type { Pos } from '../engine/store';
import { SCRIPT_KEY, builtIn, exportScripts, importScripts, loadScripts, paragraphs, saveScripts, scriptOf, withEdit, type Scripts } from './scriptStore';

const fmt = (ms: number) => {
  const s = Math.max(0, Math.floor(ms / 1000));
  return `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`;
};

const FONT_KEY = 'aromatica-deck-pv-font';
const FONT_MIN = 20;
const FONT_MAX = 44;
const loadFont = () => {
  try {
    const n = Number(localStorage.getItem(FONT_KEY));
    return n >= FONT_MIN && n <= FONT_MAX ? n : 30;
  } catch {
    return 30;
  }
};

/** 고친 대본 묶음 + 저장 상태. 다른 탭에서 고치면 따라온다. */
function useScripts() {
  const [edits, setEdits] = useState<Scripts>(loadScripts);
  const [saved, setSaved] = useState(true);
  const latest = useRef(edits);
  useEffect(() => {
    const onStorage = (e: StorageEvent) => {
      if (e.key !== SCRIPT_KEY) return;
      latest.current = loadScripts();
      setEdits(latest.current);
    };
    window.addEventListener('storage', onStorage);
    return () => window.removeEventListener('storage', onStorage);
  }, []);
  const commit = (next: Scripts) => {
    latest.current = next;
    setEdits(next);
    setSaved(saveScripts(next));
  };
  return {
    edits,
    saved,
    edit: (id: string, text: string) => commit(withEdit(latest.current, id, text)),
    merge: (more: Scripts) => commit({ ...latest.current, ...more }),
  };
}

/** 따라가기 화면의 대본: 문단 하나가 클릭 한 번. 지금 문단을 강조하고 화면 안으로 끌어온다. */
function Notes({ text, build }: { text: string; build: number }) {
  const ps = paragraphs(text);
  const active = Math.min(build, ps.length - 1);
  const box = useRef<HTMLDivElement>(null);
  useEffect(() => {
    box.current?.querySelector('.on')?.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
  }, [active, text]);
  if (!ps.length) return <div className="pv-notes pv-dim">대본 없음. ‘고치기’를 눌러 바로 적을 수 있습니다.</div>;
  return (
    <div className="pv-notes" ref={box}>
      {ps.map((p, i) => (
        <p key={i} className={i === active ? 'on' : i < active ? 'done' : ''}>
          {p}
        </p>
      ))}
    </div>
  );
}

/** 전체 대본: 메인 창 없이도 모든 화면의 대본을 읽고 고친다 */
function ScriptList({ edits, onEdit, curId, onGoto }: { edits: Scripts; onEdit: (id: string, text: string) => void; curId?: string; onGoto?: (index: number) => void }) {
  return (
    <div className="pv-all">
      {chapters.map((c) => (
        <section key={c.id}>
          <h3 className="pv-all-ch">
            CHAPTER {c.no} · {c.title}
          </h3>
          {slides.map((s, i) => {
            if (s.chapter !== c.id) return null;
            const text = scriptOf(s.id, edits);
            const changed = s.id in edits;
            return (
              <article key={s.id} className={`pv-item ${s.id === curId ? 'cur' : ''}`}>
                <header>
                  <span className="pv-id">{s.id}</span>
                  <span className="pv-item-title">{s.title}</span>
                  <span className="pv-dim">클릭 {s.builds}번</span>
                  {changed && <span className="pv-chip">수정됨</span>}
                  {changed && <button onClick={() => onEdit(s.id, builtIn(s.id))}>원래대로</button>}
                  {onGoto && <button onClick={() => onGoto(i)}>이 화면으로</button>}
                </header>
                <textarea value={text} rows={Math.max(2, text.split('\n').length)} placeholder="대본을 적으세요" onChange={(e) => onEdit(s.id, e.target.value)} />
              </article>
            );
          })}
        </section>
      ))}
    </div>
  );
}

export function PresenterView() {
  const ch = useRef<BroadcastChannel | null>(null);
  const [st, setSt] = useState<{ target: Pos; started: boolean; transitioning: boolean; black: boolean } | null>(null);
  const [now, setNow] = useState(Date.now());
  const t0 = useRef<number | null>(null);
  const chapterT0 = useRef<{ c: number; t: number } | null>(null);
  const [linked, setLinked] = useState(false);
  const scripts = useScripts();
  const [mode, setMode] = useState<'follow' | 'all'>('follow');
  const [editing, setEditing] = useState(false);
  const [msg, setMsg] = useState('');
  const [font, setFont] = useState(loadFont);
  const fileInput = useRef<HTMLInputElement>(null);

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
      // 대본을 치는 중이거나 전체 대본을 보는 중에는 화면을 넘기지 않는다
      const tag = (e.target as HTMLElement | null)?.tagName;
      if (tag === 'TEXTAREA' || tag === 'INPUT' || mode === 'all') return;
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
  }, [st?.started, mode]);

  // 화면이 넘어가면 고치기 상태를 닫는다 (다른 화면의 대본을 실수로 고치지 않게)
  const curIndex = st?.target.index;
  useEffect(() => setEditing(false), [curIndex]);

  const changeFont = (d: number) => {
    const n = Math.min(FONT_MAX, Math.max(FONT_MIN, font + d));
    setFont(n);
    try {
      localStorage.setItem(FONT_KEY, String(n));
    } catch {
      // 글자 크기는 저장 못 해도 이번 창에서는 그대로 쓴다
    }
  };

  const onFile = async (e: ChangeEvent<HTMLInputElement>) => {
    const f = e.target.files?.[0];
    e.target.value = '';
    if (!f) return;
    try {
      const r = await importScripts(f);
      scripts.merge(r.scripts);
      const n = Object.keys(r.scripts).length;
      setMsg(`${n}개 화면의 대본을 가져왔습니다${r.skipped ? ` · 지금 사이트에 없는 화면이거나 읽을 수 없는 항목 ${r.skipped}개는 건너뜀` : ''}`);
    } catch (err) {
      setMsg(err instanceof Error ? err.message : '파일을 읽지 못했습니다');
    }
  };

  const editCount = Object.keys(scripts.edits).length;
  const tools = (
    <div className="pv-tools">
      <button className={mode === 'all' ? 'on' : ''} onClick={() => setMode(mode === 'all' ? 'follow' : 'all')}>
        {mode === 'all' ? '따라가기로' : '전체 대본'}
      </button>
      <button disabled={!editCount} onClick={() => exportScripts(scripts.edits)}>
        내보내기{editCount ? ` (${editCount})` : ''}
      </button>
      <button onClick={() => fileInput.current?.click()}>가져오기</button>
      <input ref={fileInput} type="file" accept="application/json,.json" hidden onChange={onFile} />
      {!scripts.saved && <span className="pv-warn">이 브라우저에 저장되지 않습니다. 내보내기로 보관하세요</span>}
      {msg && <span className="pv-msg">{msg}</span>}
    </div>
  );

  if (mode === 'all')
    return (
      <div className="pv">
        <header className="pv-top">
          <div className="pv-ch">전체 대본 · 고치면 이 브라우저에 자동 저장됩니다</div>
          {tools}
        </header>
        <p className="pv-dim pv-all-help">
          빈 줄로 문단을 나누면 문단 하나가 클릭 한 번에 맞춰 강조됩니다. 다른 컴퓨터에서도 보이게 하려면 ‘내보내기’ 파일을 전달하세요.
        </p>
        <ScriptList edits={scripts.edits} onEdit={scripts.edit} curId={st ? slides[st.target.index].id : undefined} onGoto={st?.started ? (index) => send({ type: 'cmd', cmd: 'goto', index }) : undefined} />
      </div>
    );

  if (!st)
    return (
      <div className="pv pv-wait">
        <div className="pv-big">메인 창을 찾는 중…</div>
        <p>
          메인 발표 창에서 <kbd>P</kbd>를 눌러 이 창을 열면 자동으로 연결됩니다. (같은 브라우저여야 합니다)
        </p>
        <button className="pv-wait-btn" onClick={() => setMode('all')}>
          연결 없이 대본만 보기 · 고치기
        </button>
      </div>
    );

  const cur = slides[st.target.index];
  const nxt = slides[st.target.index + 1];
  const chap = chapters[cur.chapter];
  const total = t0.current ? now - t0.current : 0;
  const chapT = chapterT0.current ? now - chapterT0.current.t : 0;
  const clock = new Date(now).toLocaleTimeString('ko-KR', { hour: '2-digit', minute: '2-digit' });
  const text = scriptOf(cur.id, scripts.edits);
  const changed = cur.id in scripts.edits;

  return (
    <div className="pv">
      <header className="pv-top">
        <div className="pv-ch">
          CHAPTER {chap.no} · {chap.title}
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
      {tools}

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
            <span className="pv-notes-tools">
              {changed && <span className="pv-chip">수정됨</span>}
              {changed && <button onClick={() => scripts.edit(cur.id, builtIn(cur.id))}>원래대로</button>}
              <button onClick={() => changeFont(-2)} aria-label="대본 글자 작게">
                가−
              </button>
              <button onClick={() => changeFont(2)} aria-label="대본 글자 크게">
                가+
              </button>
              <button className={editing ? 'on' : ''} onClick={() => setEditing(!editing)}>
                {editing ? '완료' : '고치기'}
              </button>
            </span>
          </div>
          <div className="pv-notes-wrap" style={{ fontSize: font }}>
            {editing ? (
              <textarea
                className="pv-edit"
                autoFocus
                value={text}
                placeholder="대본을 적으세요. 빈 줄로 문단을 나누면 문단 하나가 클릭 한 번에 맞춰 강조됩니다."
                onChange={(e) => scripts.edit(cur.id, e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Escape') setEditing(false);
                }}
              />
            ) : (
              <Notes text={text} build={st.target.build} />
            )}
          </div>
        </section>
        <aside className="pv-side">
          <div className="pv-label">다음</div>
          {nxt ? (
            <div className="pv-next">
              <div className="pv-id">
                {nxt.id} <span className="pv-tpl">{nxt.template}</span>
              </div>
              <div className="pv-next-title">{nxt.title}</div>
              {nxt.chapter !== cur.chapter && <div className="pv-chapter-change">챕터 전환 → {chapters[nxt.chapter].title}</div>}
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
