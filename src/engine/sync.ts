// SPEC §4.6 — 발표자 창 동기화 (BroadcastChannel 'aromatica-deck'). 메인 창이 기준이고, 발표자 창에서 넘겨도 메인이 따라온다.
import { useDeck, type Pos } from './store';

export type DeckMsg =
  | { type: 'state'; target: Pos; view: Pos; started: boolean; transitioning: boolean; black: boolean }
  | { type: 'hello' }
  | { type: 'cmd'; cmd: 'next' | 'prev' | 'black' | 'start' }
  | { type: 'cmd'; cmd: 'goto'; index: number; build?: number };

export const CHANNEL = 'aromatica-deck';

export function openChannel(): BroadcastChannel | null {
  try {
    return new BroadcastChannel(CHANNEL);
  } catch {
    return null; // 아주 오래된 브라우저
  }
}

/** 메인 창: 상태가 바뀔 때마다 방송하고, 발표자 창의 명령을 실행한다 */
export function startMainSync(handlers: {
  next: () => void;
  prev: () => void;
  goTo: (i: number, b?: number) => void;
  start: () => void;
}) {
  const ch = openChannel();
  if (!ch) return () => undefined;
  const send = () => {
    const s = useDeck.getState();
    ch.postMessage({ type: 'state', target: s.target, view: s.view, started: s.started, transitioning: s.transitioning, black: s.black } satisfies DeckMsg);
  };
  ch.onmessage = (e: MessageEvent<DeckMsg>) => {
    const m = e.data;
    if (m.type === 'hello') send();
    if (m.type !== 'cmd') return;
    const s = useDeck.getState();
    if (m.cmd === 'start') handlers.start();
    if (m.cmd === 'black') s.set({ black: !s.black });
    if (!s.started) return;
    if (s.black && m.cmd !== 'black') s.set({ black: false });
    if (m.cmd === 'next') handlers.next();
    if (m.cmd === 'prev') handlers.prev();
    if (m.cmd === 'goto') handlers.goTo(m.index, m.build);
  };
  const unsub = useDeck.subscribe((s, p) => {
    if (s.target !== p.target || s.view !== p.view || s.started !== p.started || s.transitioning !== p.transitioning || s.black !== p.black) send();
  });
  send();
  return () => {
    unsub();
    ch.close();
  };
}

export function openPresenterWindow() {
  const url = new URL(location.href);
  url.search = '?presenter=1';
  url.hash = '';
  window.open(url.toString(), 'aromatica-presenter', 'width=1280,height=800');
}
