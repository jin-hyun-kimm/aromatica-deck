// 발표자 창에서 고친 대본 저장소.
// 고친 내용은 "이 브라우저"(localStorage)에만 남는다. 다른 컴퓨터에도 뜨게 하려면
// 내보내기 파일을 받아 src/deck/slides.ts 의 notes 에 반영하고 다시 배포한다.
import { slides } from '../deck/slides';

// v5: 화면 번호가 전부 바뀌어(3-6 → S08 …) 예전에 고친 대본이 다른 화면에 붙지 않도록 저장 이름을 바꿨다
export const SCRIPT_KEY = 'aromatica-deck-script-v5';

/** 슬라이드 id → 고친 대본. 원문과 같은 화면은 들어 있지 않다. */
export type Scripts = Record<string, string>;

const builtInById = new Map(slides.map((s) => [s.id, s.notes ?? '']));

/** 사이트에 들어 있는 원문 */
export const builtIn = (id: string) => builtInById.get(id) ?? '';

/** 지금 보여줄 대본 = 고친 것이 있으면 그것, 없으면 원문 */
export const scriptOf = (id: string, edits: Scripts) => edits[id] ?? builtIn(id);

/** 빈 줄로 나눈 문단. 문단 하나가 클릭 한 번에 대응한다. */
export const paragraphs = (text: string) =>
  text
    .split(/\n\s*\n/)
    .map((p) => p.trim())
    .filter(Boolean);

/** 알 수 없는 화면 id·문자열이 아닌 값은 버린다. skipped = 버린 개수 */
function clean(raw: unknown): { scripts: Scripts; skipped: number } {
  const scripts: Scripts = {};
  let skipped = 0;
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return { scripts, skipped };
  for (const [id, v] of Object.entries(raw as Record<string, unknown>)) {
    if (builtInById.has(id) && typeof v === 'string') {
      if (v !== builtIn(id)) scripts[id] = v;
    } else skipped++;
  }
  return { scripts, skipped };
}

export function loadScripts(): Scripts {
  try {
    return clean(JSON.parse(localStorage.getItem(SCRIPT_KEY) ?? '{}')).scripts;
  } catch {
    return {}; // 저장소를 못 쓰거나 내용이 깨진 경우 — 원문으로 시작한다
  }
}

/** 저장에 실패하면 false (시크릿 창·저장소 가득 참). 호출한 쪽이 화면에 알린다. */
export function saveScripts(edits: Scripts): boolean {
  try {
    localStorage.setItem(SCRIPT_KEY, JSON.stringify(edits));
    return true;
  } catch {
    return false;
  }
}

/** 한 화면의 대본을 바꾼 새 묶음. 원문과 같아지면 수정 기록에서 뺀다. */
export function withEdit(edits: Scripts, id: string, text: string): Scripts {
  const next = { ...edits };
  if (text === builtIn(id)) delete next[id];
  else next[id] = text;
  return next;
}

const pad = (n: number) => String(n).padStart(2, '0');

/** 고친 대본을 JSON 파일로 내려받는다 */
export function exportScripts(edits: Scripts) {
  const d = new Date();
  const stamp = `${d.getFullYear()}${pad(d.getMonth() + 1)}${pad(d.getDate())}-${pad(d.getHours())}${pad(d.getMinutes())}`;
  const body = JSON.stringify({ version: 1, exportedAt: d.toISOString(), scripts: edits }, null, 2);
  const url = URL.createObjectURL(new Blob([body], { type: 'application/json' }));
  const a = document.createElement('a');
  a.href = url;
  a.download = `대본-수정본-${stamp}.json`;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

/** 내보낸 파일을 읽는다. 형식이 다르면 이유를 담아 던진다. */
export async function importScripts(file: File): Promise<{ scripts: Scripts; skipped: number }> {
  let data: unknown;
  try {
    data = JSON.parse(await file.text());
  } catch {
    throw new Error('대본 파일이 아닙니다 (JSON으로 읽을 수 없음)');
  }
  const inner = data && typeof data === 'object' ? (data as { scripts?: unknown }).scripts : undefined;
  if (!inner || typeof inner !== 'object' || Array.isArray(inner)) throw new Error('대본 파일이 아닙니다 (scripts 항목이 없음)');
  return clean(inner);
}
