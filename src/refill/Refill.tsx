// 팝업 리필 부스에서 받은 병의 QR을 찍으면 열리는 화면.
// 흐름: 입장 → 두피 체크 3문항 → 추천 → 배송 주기 → 혜택과 선택 → 리필 여권
// 추천 규칙과 1회 사용량은 팀이 정한 예상치다. 아무것도 저장하거나 전송하지 않는다.
import { useEffect, useRef, useState, type CSSProperties, type ReactNode } from 'react';

// 이 페이지는 /refill/ 아래에 있어서 발표 화면과 공유하는 이미지 폴더는 한 단계 위에 있다.
const asset = (p: string) => new URL(`../assets/${p}`, document.baseURI).href;

type Step = 'enter' | 'concern' | 'scalp' | 'using' | 'routine' | 'cycle' | 'offer' | 'done';
const STEPS: Step[] = ['enter', 'concern', 'scalp', 'using', 'routine', 'cycle', 'offer', 'done'];

type Concern = 'itch' | 'loss' | 'dry' | 'oily';
type Scalp = 'oily' | 'dry' | 'sensitive' | 'unsure';
type Using = 'shampoo' | 'treatment' | 'tonic';
type Choice = 'subscribe' | 'once' | 'later';
type Offer = 'first30' | 'every15';
type ProductKey = 'shampoo' | 'root' | 'scrub' | 'serum';

const PRODUCTS: Record<ProductKey, { name: string; img: string; what: string; when: string }> = {
  shampoo: { name: '로즈마리 스칼프 스케일링 샴푸', img: 'products/shampoo-400.webp', what: '두피를 개운하게 씻어 내는 샴푸', when: '머리 감을 때마다' },
  root: { name: '로즈마리 루트 인핸서', img: 'products/root-enhancer.webp', what: '감고 나서 두피에 뿌리는 토닉', when: '머리를 말리기 전에' },
  scrub: { name: '로즈마리 스칼프 스크럽', img: 'products/scalp-scrub.webp', what: '두피를 문질러 씻어 내는 스크럽', when: '일주일에 한두 번, 샴푸 전에' },
  serum: { name: '로즈마리 PDRN 스칼프 세럼', img: 'products/pdrn-serum.webp', what: '두피에 바르는 세럼', when: '감고 난 뒤 두피에' },
};

const CONCERNS: { key: Concern; label: string; headline: string }[] = [
  { key: 'itch', label: '가려움', headline: '가려운 두피에는\n이 조합을 권해요' },
  { key: 'loss', label: '힘없이 빠지는 머리', headline: '힘없이 빠지는 머리에는\n이 조합을 권해요' },
  { key: 'dry', label: '건조함', headline: '건조한 두피에는\n이 조합을 권해요' },
  { key: 'oily', label: '기름짐', headline: '기름진 두피에는\n이 조합을 권해요' },
];
const SCALPS: { key: Scalp; label: string }[] = [
  { key: 'oily', label: '오후면 기름져요' },
  { key: 'dry', label: '당기고 각질이 일어나요' },
  { key: 'sensitive', label: '쉽게 붉어지고 따가워요' },
  { key: 'unsure', label: '잘 모르겠어요' },
];
const USINGS: { key: Using; label: string }[] = [
  { key: 'shampoo', label: '샴푸만 써요' },
  { key: 'treatment', label: '샴푸와 트리트먼트' },
  { key: 'tonic', label: '두피 토닉이나 세럼까지' },
];

/** 고민과 두피 타입으로 샴푸 + 한 가지를 고른다 (팀이 정한 규칙) */
function routineFor(concern: Concern, scalp: Scalp | null): { keys: [ProductKey, ProductKey]; swapped: boolean } {
  const companion: Record<Concern, ProductKey> = { itch: 'root', loss: 'root', dry: 'serum', oily: 'scrub' };
  let second = companion[concern];
  let swapped = false;
  if (second === 'scrub' && scalp === 'sensitive') {
    second = 'root';
    swapped = true;
  }
  return { keys: concern === 'loss' ? [second, 'shampoo'] : ['shampoo', second], swapped };
}

// 1L가 며칠 가는지 어림하는 값 (팀의 예상치)
type Len = 'short' | 'mid' | 'long';
type Wash = 'few' | 'some' | 'daily';
type People = 'one' | 'two' | 'more';
const ML_PER_WASH: Record<Len, number> = { short: 5, mid: 8, long: 12 };
const WASH_PER_WEEK: Record<Wash, number> = { few: 2.5, some: 4.5, daily: 7 };
const PEOPLE_COUNT: Record<People, number> = { one: 1, two: 2, more: 3 };
const daysFor = (len: Len, wash: Wash, people: People) => 1000 / (((ML_PER_WASH[len] * WASH_PER_WEEK[wash]) / 7) * PEOPLE_COUNT[people]);
const monthsFor = (days: number) => Math.min(6, Math.max(1, Math.round(days / 30)));
const monthsLabel = (m: number) => (m === 1 ? '한 달' : `${m}개월`);

// ── 발표 화면(S18)의 휴대폰 미리보기 안에서 열렸을 때 (?demo=1) ──
// 발표 화면이 보내는 신호(play / reset)에 맞춰 버튼을 스스로 눌러 여섯 단계를 처음부터 끝까지 보여 준다.
// 휴대폰으로 QR을 찍어 들어온 사람에게는 해당 없다 (주소에 demo 가 없고, 다른 화면 안에 들어 있지도 않다).
const DEMO = window.parent !== window && new URLSearchParams(location.search).has('demo');
/** wait(ms)만큼 기다렸다가 화면 안의 sel 을 누른다 — 합계 약 13초 (2026-12-10 팀 요청으로 약 44초 → 31초 → 13초로 단축) */
const DEMO_SCRIPT: { wait: number; sel: string }[] = [
  { wait: 1300, sel: '.rf-btn' }, // 입장 → 두피 체크
  { wait: 900, sel: '.rf-options button:nth-child(1)' }, // 가려움
  { wait: 800, sel: '.rf-options button:nth-child(1)' }, // 오후면 기름져요
  { wait: 800, sel: '.rf-options button:nth-child(2)' }, // 샴푸와 트리트먼트
  { wait: 2000, sel: '.rf-btn' }, // 추천 → 배송 주기
  { wait: 800, sel: 'fieldset:nth-of-type(1) button:nth-child(3)' }, // 머리 길이: 길어요
  { wait: 700, sel: 'fieldset:nth-of-type(3) button:nth-child(2)' }, // 같이 쓰는 사람: 둘이서
  { wait: 1100, sel: '.rf-btn' }, // 배송 주기 → 혜택
  { wait: 1800, sel: '.rf-btn' }, // 구독 시작하기 → 리필 여권
];

const dateFmt = new Intl.DateTimeFormat('ko-KR', { year: 'numeric', month: 'long', day: 'numeric' });
const daysFromNow = (d: number) => dateFmt.format(new Date(Date.now() + d * 86400000));

export function Refill() {
  const [step, setStep] = useState<Step>('enter');
  const [concern, setConcern] = useState<Concern | null>(null);
  const [scalp, setScalp] = useState<Scalp | null>(null);
  const [using, setUsing] = useState<Using | null>(null);
  const [len, setLen] = useState<Len>('mid');
  const [wash, setWash] = useState<Wash>('daily');
  const [people, setPeople] = useState<People>('one');
  const [choice, setChoice] = useState<Choice | null>(null);
  // 팝업에서는 두 가지 혜택을 무작위로 나눠 준다
  const [offer] = useState<Offer>(() => (Math.random() < 0.5 ? 'first30' : 'every15'));
  const [bottleNo] = useState(() => String(Math.floor(Math.random() * 9000) + 1000));

  const idx = STEPS.indexOf(step);
  const heading = useRef<HTMLHeadingElement>(null);
  const timer = useRef<number | undefined>(undefined);

  // 화면이 바뀌면 맨 위로 올리고 제목으로 초점을 옮긴다 (화면 읽기 프로그램이 새 화면을 읽도록)
  useEffect(() => {
    window.scrollTo(0, 0);
    // 발표 화면 안의 미리보기에서는 초점을 가져오지 않는다 (발표자의 방향키가 계속 발표 화면으로 가야 한다)
    if (!DEMO) heading.current?.focus({ preventScroll: true });
  }, [step]);
  useEffect(() => () => window.clearTimeout(timer.current), []);

  const go = (s: Step) => {
    window.clearTimeout(timer.current);
    setStep(s);
  };
  /** 보기를 고르면 고른 표시를 잠깐 보여 주고 다음 질문으로 넘어간다 */
  const pick = (set: () => void, next: Step) => {
    set();
    window.clearTimeout(timer.current);
    timer.current = window.setTimeout(() => setStep(next), 240);
  };
  const restart = () => {
    setConcern(null);
    setScalp(null);
    setUsing(null);
    setChoice(null);
    go('enter');
  };

  // 발표 화면의 미리보기: 신호를 받으면 처음부터 스스로 넘어간다
  const demoTimer = useRef<number | undefined>(undefined);
  const demoRun = useRef(0);
  useEffect(() => {
    if (!DEMO) return;
    const toParent = (data: object) => window.parent.postMessage({ source: 'refill-demo', ...data }, location.origin);
    const stop = () => {
      demoRun.current++;
      window.clearTimeout(demoTimer.current);
      document.querySelector('.is-tap')?.classList.remove('is-tap');
    };
    const reset = () => {
      stop();
      setLen('mid');
      setWash('daily');
      setPeople('one');
      restart();
    };
    const play = () => {
      reset();
      const run = demoRun.current;
      let k = 0;
      const step = () => {
        const act = DEMO_SCRIPT[k++];
        if (!act) return;
        demoTimer.current = window.setTimeout(() => {
          if (run !== demoRun.current) return;
          const el = document.querySelector<HTMLElement>(`.rf-screen ${act.sel}`);
          if (!el) return step();
          // 누르는 자리를 잠깐 보여 준 뒤 실제로 누른다
          el.classList.add('is-tap');
          demoTimer.current = window.setTimeout(() => {
            if (run !== demoRun.current) return;
            el.classList.remove('is-tap');
            el.click();
            step();
          }, 250);
        }, act.wait);
      };
      step();
    };
    const onMessage = (e: MessageEvent) => {
      if (e.origin !== location.origin || e.source !== window.parent) return;
      const d = e.data as { source?: string; cmd?: string } | null;
      if (!d || d.source !== 'aromatica-deck') return;
      if (d.cmd === 'play') play();
      else if (d.cmd === 'reset') reset();
    };
    window.addEventListener('message', onMessage);
    toParent({ ready: true });
    return () => {
      stop();
      window.removeEventListener('message', onMessage);
    };
  }, []);
  useEffect(() => {
    if (DEMO) window.parent.postMessage({ source: 'refill-demo', step }, location.origin);
  }, [step]);

  const days = daysFor(len, wash, people);
  const months = monthsFor(days);
  // 첫 배송은 추천 주기에 맞춘다 (주기는 최대 6개월로 묶여 있어서 실제 소진일과 다를 수 있다)
  const firstDelivery = daysFromNow(months * 30 - 5);
  const routine = routineFor(concern ?? 'itch', scalp);
  const stampDate = new Intl.DateTimeFormat('en-US', { month: '2-digit', day: '2-digit' }).format(new Date()).replace('/', '.');
  const offerTitle = offer === 'first30' ? '첫 배송 30% 할인' : '매번 15% 할인';

  const H = ({ children }: { children: ReactNode }) => (
    <h1 className="rf-h" ref={heading} tabIndex={-1}>
      {children}
    </h1>
  );

  return (
    <div className="rf" style={{ '--fill': (idx + 1) / STEPS.length, '--logo': `url(${asset('logo/aromatica.svg')})` } as CSSProperties}>
      {/* 화면이 넘어갈수록 로즈마리 원액이 차오른다 */}
      <div className="rf-liquid" aria-hidden="true">
        <div className="rf-level">
          <svg className="rf-wave rf-wave--back" viewBox="0 0 1200 24" preserveAspectRatio="none">
            <path d="M0 12 Q150 2 300 12 T600 12 T900 12 T1200 12 V24 H0Z" />
          </svg>
          <svg className="rf-wave" viewBox="0 0 1200 24" preserveAspectRatio="none">
            <path d="M0 14 Q150 4 300 14 T600 14 T900 14 T1200 14 V24 H0Z" />
          </svg>
        </div>
      </div>

      <header className="rf-top">
        {idx > 0 && step !== 'done' ? (
          <button type="button" className="rf-back" onClick={() => go(STEPS[idx - 1])}>
            이전
          </button>
        ) : (
          <span />
        )}
        <span className="rf-logo" role="img" aria-label="AROMATICA" />
        <span className="rf-no">No. {bottleNo}</span>
      </header>

      <main className="rf-screen" key={step}>
        {step === 'enter' && (
          <>
            <div className="rf-photo">
              <img src={asset('photos/refill-tap-hand.webp')} alt="리필 바에서 병에 샴푸를 채우는 손" />
            </div>
            <H>{'오늘 채운 병이\n등록됐어요'}</H>
            <p className="rf-lead">이 병의 QR은 다시 찍을 때마다 여기로 이어집니다. 두피에 맞는 루틴부터 찾아 드릴게요.</p>
            <dl className="rf-label">
              <div>
                <dt>담긴 것</dt>
                <dd>로즈마리 스칼프 스케일링 샴푸</dd>
              </div>
              <div>
                <dt>채운 곳</dt>
                <dd className="rf-latin">Rosemary Refill Bar, New York</dd>
              </div>
            </dl>
            <div className="rf-actions">
              <button type="button" className="rf-btn" onClick={() => go('concern')}>
                내 두피에 맞는 루틴 찾기
              </button>
              <p className="rf-hint">질문 세 개, 1분이면 끝나요</p>
            </div>
          </>
        )}

        {step === 'concern' && (
          <>
            <p className="rf-count">1 / 3</p>
            <H>{'요즘 두피에서 가장\n신경 쓰이는 건 뭔가요?'}</H>
            <div className="rf-options">
              {CONCERNS.map((o) => (
                <button key={o.key} type="button" className="rf-opt" aria-pressed={concern === o.key} onClick={() => pick(() => setConcern(o.key), 'scalp')}>
                  {o.label}
                </button>
              ))}
            </div>
          </>
        )}

        {step === 'scalp' && (
          <>
            <p className="rf-count">2 / 3</p>
            <H>{'내 두피는\n어느 쪽에 가까운가요?'}</H>
            <div className="rf-options">
              {SCALPS.map((o) => (
                <button key={o.key} type="button" className="rf-opt" aria-pressed={scalp === o.key} onClick={() => pick(() => setScalp(o.key), 'using')}>
                  {o.label}
                </button>
              ))}
            </div>
          </>
        )}

        {step === 'using' && (
          <>
            <p className="rf-count">3 / 3</p>
            <H>{'지금은 무엇을\n쓰고 계세요?'}</H>
            <div className="rf-options">
              {USINGS.map((o) => (
                <button key={o.key} type="button" className="rf-opt" aria-pressed={using === o.key} onClick={() => pick(() => setUsing(o.key), 'routine')}>
                  {o.label}
                </button>
              ))}
            </div>
          </>
        )}

        {step === 'routine' && (
          <>
            <H>{CONCERNS.find((c) => c.key === concern)?.headline ?? CONCERNS[0].headline}</H>
            <p className="rf-lead">
              {routine.swapped
                ? '민감한 두피라 스크럽 대신 토닉을 골랐어요.'
                : using === 'shampoo'
                  ? '두피 제품이 처음이어도 괜찮아요. 샴푸 다음에 하나만 더하면 됩니다.'
                  : using === 'tonic'
                    ? '지금 쓰는 두피 제품은 다 쓴 뒤에 바꿔 보세요.'
                    : '트리트먼트는 쓰던 것을 그대로 쓰셔도 됩니다.'}
            </p>
            <ul className="rf-products">
              {routine.keys.map((k) => (
                <li key={k} className={`rf-product ${k !== 'shampoo' ? 'is-pick' : ''}`}>
                  {k === 'shampoo' && <span className="rf-tag">오늘 채운 병</span>}
                  {k !== 'shampoo' && (
                    <span className="rf-pick" aria-label="추천">
                      <b>추천</b>
                      <small>PICK</small>
                    </span>
                  )}
                  <img src={asset(PRODUCTS[k].img)} alt="" />
                  <strong>{PRODUCTS[k].name}</strong>
                  <span>{PRODUCTS[k].what}</span>
                  <em>{PRODUCTS[k].when}</em>
                </li>
              ))}
            </ul>
            <div className="rf-actions">
              <button type="button" className="rf-btn" onClick={() => go('cycle')}>
                샴푸를 얼마나 자주 받을지 정하기
              </button>
            </div>
          </>
        )}

        {step === 'cycle' && (
          <>
            <H>{'1L 한 병,\n얼마나 쓰실까요?'}</H>
            <Segment legend="머리 길이" value={len} onChange={setLen} options={[['short', '짧아요'], ['mid', '어깨쯤'], ['long', '길어요']]} />
            <Segment legend="일주일에 감는 횟수" value={wash} onChange={setWash} options={[['few', '2~3번'], ['some', '4~5번'], ['daily', '매일']]} />
            <Segment legend="같이 쓰는 사람" value={people} onChange={setPeople} options={[['one', '혼자'], ['two', '둘이서'], ['more', '셋 이상']]} />
            <div className="rf-result" aria-live="polite">
              <p className="rf-big">약 {monthsLabel(months)}</p>
              <p className="rf-lead">떨어지기 닷새 전에 도착하도록 {monthsLabel(months)}마다 보내 드릴게요.</p>
            </div>
            <div className="rf-actions">
              <button type="button" className="rf-btn" onClick={() => go('offer')}>
                {monthsLabel(months)}마다 받기
              </button>
            </div>
          </>
        )}

        {step === 'offer' && (
          <>
            <H>{'팝업에서 병을 채운 분께\n드리는 혜택'}</H>
            <div className="rf-offer">
              <p className="rf-offer-title">{offerTitle}</p>
              <p className="rf-offer-sub">{offer === 'first30' ? '정기구독을 시작하면 첫 1L에 적용됩니다.' : '정기구독을 하는 동안 매번 적용됩니다.'}</p>
            </div>
            <dl className="rf-label">
              <div>
                <dt>받는 것</dt>
                <dd>로즈마리 스칼프 스케일링 샴푸 1L</dd>
              </div>
              <div>
                <dt>주기</dt>
                <dd>{monthsLabel(months)}마다</dd>
              </div>
              <div>
                <dt>첫 배송</dt>
                <dd>{firstDelivery}쯤</dd>
              </div>
            </dl>
            <p className="rf-hint rf-hint--left">주기 변경, 건너뛰기, 해지는 언제든 병의 QR에서 할 수 있어요.</p>
            <div className="rf-actions">
              <button
                type="button"
                className="rf-btn"
                onClick={() => {
                  setChoice('subscribe');
                  go('done');
                }}
              >
                구독 시작하기
              </button>
              <button
                type="button"
                className="rf-btn rf-btn--line"
                onClick={() => {
                  setChoice('once');
                  go('done');
                }}
              >
                이번 한 번만 사기
              </button>
              <button
                type="button"
                className="rf-btn rf-btn--text"
                onClick={() => {
                  setChoice('later');
                  go('done');
                }}
              >
                다음에 할게요
              </button>
            </div>
          </>
        )}

        {step === 'done' && (
          <>
            <H>{choice === 'subscribe' ? '구독이 시작됐어요' : choice === 'once' ? '주문이 완료됐어요' : '혜택을 병에\n담아 뒀어요'}</H>
            <p className="rf-lead">
              {choice === 'subscribe'
                ? `첫 1L는 ${firstDelivery}쯤 도착합니다. 그 뒤로는 ${monthsLabel(months)}마다 보내 드려요.`
                : choice === 'once'
                  ? '1L 한 병을 보내 드립니다. 떨어질 때쯤 병의 QR을 찍으면 같은 주문이 한 번에 다시 들어가요.'
                  : `병의 QR을 다시 찍으면 오늘의 추천과 ${offerTitle} 혜택이 그대로 열립니다.`}
            </p>

            <section className="rf-pass" aria-label="리필 여권">
              <div className="rf-pass-head">
                <span>리필 여권</span>
                <span className="rf-latin">No. {bottleNo}</span>
              </div>
              <ol className="rf-stamps">
                <li className="is-on">
                  <span className="rf-stamp">
                    <small>NYC</small>
                    <b>리필</b>
                    <small>{stampDate}</small>
                  </span>
                  <span>오늘 채운 병</span>
                </li>
                <li>
                  <span className="rf-stamp">2</span>
                  <span>{choice === 'subscribe' ? '첫 배송' : '다음 리필'}</span>
                </li>
                <li>
                  <span className="rf-stamp">3</span>
                  <span>스칼프 브러쉬 선물</span>
                </li>
              </ol>
              <ul className="rf-pass-routine" aria-label="나의 루틴">
                {routine.keys.map((k) => (
                  <li key={k}>
                    <img src={asset(PRODUCTS[k].img)} alt="" />
                    <span>{PRODUCTS[k].name}</span>
                  </li>
                ))}
              </ul>
            </section>
            <p className="rf-hint rf-hint--left">다음부터는 병의 QR만 찍으면 됩니다. 재주문도, 주기 변경도 여기서 한 번에 돼요.</p>

            <div className="rf-actions">
              <a className="rf-btn" href="https://global.aromatica.co" target="_blank" rel="noopener noreferrer">
                아로마티카 공식몰 둘러보기
              </a>
              <button type="button" className="rf-btn rf-btn--text" onClick={restart}>
                처음으로
              </button>
            </div>
            <p className="rf-foot">수업 발표를 위해 만든 시안입니다. 아로마티카 공식 서비스가 아니며, 실제 주문이나 결제는 이뤄지지 않고 어떤 정보도 저장하지 않습니다.</p>
          </>
        )}
      </main>
    </div>
  );
}

function Segment<T extends string>({ legend, value, onChange, options }: { legend: string; value: T; onChange: (v: T) => void; options: [T, string][] }) {
  return (
    <fieldset className="rf-field">
      <legend>{legend}</legend>
      <div className="rf-seg">
        {options.map(([key, label]) => (
          <button key={key} type="button" aria-pressed={value === key} onClick={() => onChange(key)}>
            {label}
          </button>
        ))}
      </div>
    </fieldset>
  );
}
