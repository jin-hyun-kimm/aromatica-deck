// 화면에 적는 바깥 주소를 한 곳에서 관리한다.
// 청중의 휴대폰이 여는 주소라서, 발표 화면을 어디서 띄우든(로컬 포함) 항상 공개 주소를 쓴다.
const SITE = 'https://jin-hyun-kimm.github.io/aromatica-deck/';

/** 결과물 시연: 병의 QR이 여는 체험 페이지 */
export const REFILL_URL = `${SITE}refill/`;
/** 핵심 수치 재계산표 (S12) */
export const CALC_URL = `${SITE}calc/`;
/** 발표 화면·체험 페이지·계산표의 코드 */
export const REPO_URL = 'https://github.com/jin-hyun-kimm/aromatica-deck';

/** 화면 표기용: 'https://' 와 끝의 '/' 를 뗀 짧은 주소 */
export const short = (url: string) => url.replace(/^https?:\/\//, '').replace(/\/$/, '');
