// 달러 → 원 환산을 한 곳에서 관리한다. 화면의 모든 원화 환산 금액은 여기 환율 하나로 계산된다.
// 환율을 바꾸려면 아래 두 줄(USD_KRW, FX_DATE)만 고치면 된다. 화면·출처 문구가 모두 따라 바뀐다.
export const USD_KRW = 1315.2;
export const FX_DATE = '2026.12.08';
const RATE = USD_KRW.toLocaleString('ko-KR');
/** 자료 출처 화면용 (자세히) */
export const FX_BASIS = '환산 기준 1달러 = ' + RATE + '원 (' + FX_DATE + ' 매매기준율)';
/** 화면 아래 출처 띠용 (짧게) */
export const FX_SHORT = '1달러 = ' + RATE + '원으로 환산';

const trim = (s: string) => s.replace(/\.?0+$/, '');

/** 원 금액을 발표 화면용 어림 표기로: 17.3조 원 · 1.05억 원 · 6,600만 원 · 2.8만 원 · 110원 */
export function won(v: number): string {
  if (v >= 1e12) return `${trim((v / 1e12).toFixed(1))}조 원`;
  if (v >= 1e8) return `${trim((v / 1e8).toFixed(2))}억 원`;
  if (v >= 1e7) return `${(Math.round(v / 1e6) * 100).toLocaleString('ko-KR')}만 원`;
  if (v >= 1e4) return `${trim((v / 1e4).toFixed(1))}만 원`;
  return `${Math.round(v).toLocaleString('ko-KR')}원`;
}

/** 달러 금액 → 원화 어림 표기 */
export const wonFromUsd = (usd: number) => won(usd * USD_KRW);

/** 달러 금액 → 조 원 단위 숫자 (KPI 카운트업용) */
export const joFromUsd = (usd: number) => Math.round((usd * USD_KRW) / 1e11) / 10;
