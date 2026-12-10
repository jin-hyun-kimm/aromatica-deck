#!/usr/bin/env node
// 핵심 수치 재계산표 — 이 파일 하나가 원본이다.
//
//   node scripts/calc.mjs
//
// 발표 화면에 나오는 수치를 구성 수치(입력값)와 식으로 다시 계산해서 아래 다섯 파일을 만든다.
//   src/deck/calc.json        발표 화면(S12)이 읽는 요약과 표
//   public/calc/index.html    누구나 열어 볼 수 있는 계산표 페이지
//   public/calc/calc.csv      같은 표 (엑셀에서 한글이 깨지지 않도록 BOM 포함)
//   public/calc/calc.xlsx     입력값·수식이 살아 있는 엑셀 파일 (scripts/calc_xlsx.py 가 만든다)
//
// 결과(일치 / 불일치 / 확인 필요)는 손으로 적지 않는다. 아래 judge() 가 계산해서 정한다.
//
// 화면 수치를 고쳤을 때:  ROWS 에서 해당 행의 shown(화면에 적힌 글자)과 target(그 숫자)을 고치고 다시 실행한다.
// 원문 값을 더 확인했을 때: V 의 값을 q(…)(원문 확인) 로 바꾸고 다시 실행한다.

import { mkdirSync, writeFileSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const OUT_JSON = join(ROOT, 'src/deck/calc.json');
const OUT_DIR = join(ROOT, 'public/calc');
const PYTHON = process.env.PYTHON || '/usr/bin/python3';

// ───────────────────────── 원문(공시) 위치 ─────────────────────────
// 2026-12-10 에 DART(dart.fss.or.kr)에서 실제로 연 보고서와 목차. 열지 않은 것은 여기에 없다.
const DOC = {
  Q3: { title: '분기보고서(2026.09)', rcp: '20261113000758', filed: '2026.11.13' },
  H1: { title: '반기보고서(2026.06, 기재정정)', rcp: '20260818000129', filed: '2026.08.18' },
  AR: { title: '사업보고서(2025.12)', rcp: '20260320001362', filed: '2026.03.20' },
  DQ3: { title: '달바글로벌 분기보고서(2026.09)', rcp: '20261116000110', filed: '2026.11.16' },
};
const LOC = {
  q3seg: { doc: 'Q3', sec: '연결재무제표 주석 33.3 지역별 정보', unit: '천 원' },
  q3sga: { doc: 'Q3', sec: '연결재무제표 주석 26. 판매비와 관리비', unit: '천 원' },
  q3sub: { doc: 'Q3', sec: '연결재무제표 주석 1.2 종속기업의 요약재무제표', unit: '천 원' },
  q3is: { doc: 'Q3', sec: '연결 포괄손익계산서', unit: '원' },
  q3isSep: { doc: 'Q3', sec: '포괄손익계산서(별도)', unit: '원' },
  q3bs: { doc: 'Q3', sec: '연결 재무상태표', unit: '원' },
  q3cf: { doc: 'Q3', sec: '연결 현금흐름표', unit: '원' },
  q3prod: { doc: 'Q3', sec: 'II.2 가. 주요 제품 등의 현황', unit: '백만 원' },
  q3rev: { doc: 'Q3', sec: 'II.4 가. 매출실적', unit: '백만 원' },
  q3cust: { doc: 'Q3', sec: 'II.4 라. 주요 매출처', unit: '백만 원' },
  q3cap: { doc: 'Q3', sec: 'II.3 나. (1) 생산능력 및 생산실적', unit: '천 개' },
  h1seg: { doc: 'H1', sec: '연결재무제표 주석 33.3 지역별 정보', unit: '천 원' },
  arprod: { doc: 'AR', sec: 'II.3 생산능력 및 생산실적', unit: '천 개' },
  arsup: { doc: 'AR', sec: 'II.3 주요 원재료(에센셜오일) 공급처 현황', unit: '백만 원' },
  arsga: { doc: 'AR', sec: '재무제표 주석 26. 판매비와 관리비', unit: '천 원' },
  dq3is: { doc: 'DQ3', sec: '연결 포괄손익계산서', unit: '원' },
  dq3sga: { doc: 'DQ3', sec: '연결재무제표 주석 27. 판매비와 관리비', unit: '천 원' },
  dq3rev: { doc: 'DQ3', sec: 'II.4 가. 매출실적', unit: '백만 원' },
};
const locText = (k) => `${DOC[LOC[k].doc].title} ${LOC[k].sec}`;
// 공시가 아닌 자료. 2026-12-10 에 발행처가 공개한 원문을 실제로 열어 해당 줄을 확인했다.
const WEB = {
  spate: {
    title: 'Spate, 2025 Hair Report: Care & Styling Products (2025.08)',
    sec: "8쪽 'Top hair care product trends by popularity YoY growth' 표",
    url: 'https://storage.googleapis.com/spate-186619/reports/us/beauty/2025-08-Hair%20Care%20&%20Styling%20Trends%20Report/Spate%202025%20Hair%20Report_%20Care%20&%20Styling%20Products.pdf',
    seen: '2026.12.10 확인',
  },
  tbc: {
    title: 'The Benchmarking Company, 2025년 8월 조사 (여성 뷰티·퍼스널케어 구매자 3,460명)',
    sec: "발행처 게시글 'What Consumers Want from Scalp Care – New Data' (2025.10.08) · 'Scalp & Skin SOS: Infographic Series #4' (2025.10.10)",
    url: 'https://benchmarkingcompany.com/news/gci-what-consumers-want-from-scalp-care-new-data/',
    seen: '2026.12.10 확인',
  },
  gvr: {
    title: 'Grand View Research, U.S. Hair And Scalp Care Market Outlook (2026–2033)',
    sec: "요약표 'Revenue, 2025 (US$M) $13,170.4' · 'CAGR, 2026 - 2033 6.0%'",
    url: 'https://www.grandviewresearch.com/horizon/outlook/hair-and-scalp-care-market/united-states',
    seen: '2026.12.10 확인',
  },
};
const dartUrl = (rcp) => `https://dart.fss.or.kr/dsaf001/main.do?rcpNo=${rcp}`;

// 원문 대조를 누가 했는지. 팀원이 같은 위치를 다시 열어 확인하면 true 로 바꾼다 (페이지 문구가 바뀐다).
const HUMAN_RECHECKED = false;
const CHECK_DATE = '2026-12-10';

// ───────────────────────── 입력값 ─────────────────────────
// q    : DART 원문에서 직접 확인한 값 (loc = 위치)
// w    : 공시가 아닌 자료의 원문에서 직접 확인한 값 (web = WEB 의 키)
// deck : 발표 자료(화면 데이터·팀원 대본)에만 있는 값. 원문은 사람이 확인해야 한다
// team : 팀이 정한 가정
// fx   : 환율
// k    : 식에 들어가는 상수
// none : 자료에 없는 값
// r    : 그 값이 어느 단위로 반올림돼 있는지 (예: 백만 원 표의 값이면 1). 다시 계산한 값이 화면과 다를 때
//        "반올림 때문에 생길 수 있는 차이인지"를 가리는 데 쓴다.
const q = (v, label, u, loc, o = {}) => ({ v, label, u, loc, kind: 'dart', ...o });
const w = (v, label, u, web, o = {}) => ({ v, label, u, web, kind: 'web', ...o });
const deck = (v, label, u, o = {}) => ({ v, label, u, kind: 'deck', ...o });
const team = (v, label, u, o = {}) => ({ v, label, u, kind: 'team', ...o });
const k = (v, label, u = '', o = {}) => ({ v, label, u, kind: 'const', ...o });
const none = (label, u = '') => ({ v: null, label, u, kind: 'deck' });

const V = {
  // 분기보고서(2026.09) 연결 주석 33.3 지역별 정보 — 천 원, 1~3분기 누적
  dom26: q(31833611, '국내 매출 2026년 1~3분기', '천 원', 'q3seg'),
  dom25: q(25749205, '국내 매출 2025년 1~3분기', '천 원', 'q3seg'),
  us26: q(5995737, '미주 매출 2026년 1~3분기', '천 원', 'q3seg'),
  us25: q(2981346, '미주 매출 2025년 1~3분기', '천 원', 'q3seg'),
  jp26: q(4014578, '일본 매출 2026년 1~3분기', '천 원', 'q3seg'),
  jp25: q(3274236, '일본 매출 2025년 1~3분기', '천 원', 'q3seg'),
  ot26: q(7027115, '기타 지역 매출 2026년 1~3분기', '천 원', 'q3seg'),
  ot25: q(5433096, '기타 지역 매출 2025년 1~3분기', '천 원', 'q3seg'),
  tot26: q(48871041, '전체 매출 2026년 1~3분기', '천 원', 'q3seg'),
  tot25: q(37437883, '전체 매출 2025년 1~3분기', '천 원', 'q3seg'),

  // 분기보고서(2026.09) 연결 포괄손익계산서 — 원
  rev3q26: q(17128697673, '매출액 2026년 3분기(석 달)', '원', 'q3is'),
  rev3q25: q(12977868158, '매출액 2025년 3분기(석 달)', '원', 'q3is'),
  op3q26: q(2055029794, '영업이익 2026년 3분기(석 달)', '원', 'q3is'),
  op3q25: q(1907680437, '영업이익 2025년 3분기(석 달)', '원', 'q3is'),
  revCum26: q(48871040541, '매출액 2026년 1~3분기', '원', 'q3is'),
  revCum25: q(37437883217, '매출액 2025년 1~3분기', '원', 'q3is'),
  opCum26: q(5636078003, '영업이익 2026년 1~3분기', '원', 'q3is'),
  opCum25: q(4144859396, '영업이익 2025년 1~3분기', '원', 'q3is'),

  // 분기보고서(2026.09) 별도 포괄손익계산서 — 원 (2025년 3분기는 종속기업이 없어 연결과 같다)
  sRev3q26: q(17283047335, '별도 매출액 2026년 3분기(석 달)', '원', 'q3isSep'),
  sOp3q26: q(2292131998, '별도 영업이익 2026년 3분기(석 달)', '원', 'q3isSep'),
  sGp3q26: q(12007311814, '별도 매출총이익 2026년 3분기(석 달)', '원', 'q3isSep'),
  sSga3q26: q(9715179816, '별도 판매비와관리비 2026년 3분기(석 달)', '원', 'q3isSep'),
  gp3q25: q(9042790492, '매출총이익 2025년 3분기(석 달)', '원', 'q3isSep'),
  sga3q25: q(7135110055, '판매비와관리비 2025년 3분기(석 달)', '원', 'q3isSep'),

  // 분기보고서(2026.09) 연결 주석 26. 판매비와 관리비 — 천 원
  ad3q26: q(2676122, '광고선전비 2026년 3분기(석 달)', '천 원', 'q3sga'),
  ad3q25: q(1170772, '광고선전비 2025년 3분기(석 달)', '천 원', 'q3sga'),
  adCum26: q(6437575, '광고선전비 2026년 1~3분기', '천 원', 'q3sga'),
  adCum25: q(4160113, '광고선전비 2025년 1~3분기', '천 원', 'q3sga'),

  // 분기보고서(2026.09) 연결 재무상태표·현금흐름표 — 원
  inv26: q(13123444532, '재고자산 2026년 9월 말', '원', 'q3bs'),
  inv25: q(8571686382, '재고자산 2025년 말', '원', 'q3bs'),
  cfo26: q(2690017045, '영업활동으로 인한 현금흐름 2026년 1~3분기', '원', 'q3cf'),
  cfo25: q(4108731860, '영업활동으로 인한 현금흐름 2025년 1~3분기', '원', 'q3cf'),
  cgo26: q(2707073482, '영업에서 창출된 현금흐름 2026년 1~3분기', '원', 'q3cf'),
  cgo25: q(4319019554, '영업에서 창출된 현금흐름 2025년 1~3분기', '원', 'q3cf'),

  // 분기보고서(2026.09) 연결 주석 1.2 — 천 원
  usCorpRev: q(21824, '미국 법인(AROMATICA USA INC.) 매출액', '천 원', 'q3sub'),

  // 분기보고서(2026.09) II.4 가. 매출실적 — 백만 원
  exp26: q(17037, '수출 매출 2026년 1~3분기', '백만 원', 'q3rev', { r: 1 }),
  rev26m: q(48871, '전체 매출 2026년 1~3분기', '백만 원', 'q3rev', { r: 1 }),
  exp25: q(15760, '수출 매출 2025년', '백만 원', 'q3rev', { r: 1 }),
  rev25m: q(51187, '전체 매출 2025년', '백만 원', 'q3rev', { r: 1 }),
  exp24: q(14475, '수출 매출 2024년', '백만 원', 'q3rev', { r: 1 }),
  rev24m: q(52596, '전체 매출 2024년', '백만 원', 'q3rev', { r: 1 }),

  // 분기보고서(2026.09) II.4 라. 주요 매출처 — 백만 원
  amz26: q(5171, '미주 Amazon 매출 2026년 1~3분기', '백만 원', 'q3cust', { r: 1 }),
  ret26: q(825, '미주 리테일 매출 2026년 1~3분기', '백만 원', 'q3cust', { r: 1 }),
  amz25: q(4026, '미주 Amazon 매출 2025년', '백만 원', 'q3cust', { r: 1 }),
  ret25: q(400, '미주 리테일 매출 2025년', '백만 원', 'q3cust', { r: 1 }),
  amz24: q(3303, '미주 Amazon 매출 2024년', '백만 원', 'q3cust', { r: 1 }),
  ret24: q(259, '미주 리테일 매출 2024년', '백만 원', 'q3cust', { r: 1 }),

  // 분기보고서(2026.09) II.2 가. 주요 제품 등의 현황 — 백만 원
  re26: q(8001, '루트 인핸서 매출 2026년 1~3분기', '백만 원', 'q3prod', { r: 1 }),
  sh26: q(5362, '스칼프 스케일링 샴푸 매출 2026년 1~3분기', '백만 원', 'q3prod', { r: 1 }),
  sc26: q(2925, '스칼프 스크럽 매출 2026년 1~3분기', '백만 원', 'q3prod', { r: 1 }),
  re25: q(6375, '루트 인핸서 매출 2025년', '백만 원', 'q3prod', { r: 1 }),
  sh25: q(4488, '스칼프 스케일링 샴푸 매출 2025년', '백만 원', 'q3prod', { r: 1 }),
  sc25: q(2106, '스칼프 스크럽 매출 2025년', '백만 원', 'q3prod', { r: 1 }),
  re24: q(4480, '루트 인핸서 매출 2024년', '백만 원', 'q3prod', { r: 1 }),
  sh24: q(5483, '스칼프 스케일링 샴푸 매출 2024년', '백만 원', 'q3prod', { r: 1 }),
  sc24: q(2523, '스칼프 스크럽 매출 2024년', '백만 원', 'q3prod', { r: 1 }),

  // 분기보고서(2026.09) II.3 나. (1) 생산능력 및 생산실적 — 천 개, 1~3분기 (원문 표의 가동율 표기는 50.89%)
  cap26: q(17496, '생산능력 2026년 1~3분기', '천 개', 'q3cap', { r: 1 }),
  prod26: q(8905, '생산실적 2026년 1~3분기', '천 개', 'q3cap', { r: 1 }),

  // 반기보고서(2026.06) 연결 주석 33.3 지역별 정보 — 천 원, 상반기 누적 (원문 표의 이름은 '미국')
  usH126: q(3587178, '미국 매출 2026년 상반기', '천 원', 'h1seg'),
  usH125: q(2040206, '미국 매출 2025년 상반기', '천 원', 'h1seg'),

  // 사업보고서(2025.12) II.3 — 천 개, 백만 원
  cap: q(23328, '연간 생산능력 (2023~2025년 동일)', '천 개', 'arprod', { r: 1 }),
  prod25: q(8312, '생산실적 2025년', '천 개', 'arprod', { r: 1 }),
  prod24: q(7258, '생산실적 2024년', '천 개', 'arprod', { r: 1 }),
  prod23: q(7585, '생산실적 2023년', '천 개', 'arprod', { r: 1 }),
  eoB: q(1363, '에센셜오일 B사 매입액 2025년', '백만 원', 'arsup', { r: 1 }),
  eoAll: q(1460, '에센셜오일 매입액 합계 2025년', '백만 원', 'arsup', { r: 1 }),
  eoShare: q(93.39, '에센셜오일 매입액 중 B사 비중 2025년 (원문 표의 비중 칸)', '%', 'arsup', { d: 2 }),

  // 사업보고서(2025.12) 재무제표 주석 26. 판매비와 관리비 — 천 원
  ad25: q(5792656, '광고선전비 2025년', '천 원', 'arsga'),
  ad24: q(6955839, '광고선전비 2024년', '천 원', 'arsga'),

  // 달바글로벌 분기보고서(2026.09) — 연결 포괄손익계산서(원, 1~3분기 누적), 연결 주석 27(천 원, 누적), II.4 가. 매출실적(백만 원)
  dRev26: q(513694175286, '달바글로벌 연결 매출액 2026년 1~3분기', '원', 'dq3is'),
  dRev25: q(356298324020, '달바글로벌 연결 매출액 2025년 1~3분기', '원', 'dq3is'),
  dAd26: q(77254714, '달바글로벌 광고선전비 2026년 1~3분기', '천 원', 'dq3sga'),
  dAd25: q(68391230, '달바글로벌 광고선전비 2025년 1~3분기', '천 원', 'dq3sga'),
  dPr26: q(13999423, '달바글로벌 판매촉진비 2026년 1~3분기', '천 원', 'dq3sga'),
  dPr25: q(11655251, '달바글로벌 판매촉진비 2025년 1~3분기', '천 원', 'dq3sga'),
  dalba25: q(519735, '달바글로벌 연결 매출 2025년', '백만 원', 'dq3rev', { r: 1 }),
  dalba24: q(309063, '달바글로벌 연결 매출 2024년', '백만 원', 'dq3rev', { r: 1 }),

  // Spate 2025 Hair Report 8쪽 표의 'rosemary shampoo' 줄: Popularity Index 2.2M · Increase YoY 796.1K · YoY 58.5%
  spateYoy: w(58.5, "'rosemary shampoo' 인기도 지수 증가율 (원문 표의 YoY 칸)", '%', 'spate', { d: 1 }),
  spateInc: w(796.1, "'rosemary shampoo' 전년 대비 늘어난 지수 (원문 표의 Increase YoY 칸)", '천', 'spate', { d: 1 }),
  // The Benchmarking Company 2025년 8월 조사: "In the past 6 months, females have experienced itchy scalp (45%), thinning hair/hair loss (41%), dry scalp (41%) …"
  tbcItchy: w(45, '최근 6개월 동안 가려운 두피를 겪은 여성 응답자 (원문 문장)', '%', 'tbc'),
  tbcThin: w(41, '최근 6개월 동안 모발 가늘어짐·탈모를 겪은 여성 응답자 (원문 문장)', '%', 'tbc'),
  tbcDry: w(41, '최근 6개월 동안 건조한 두피를 겪은 여성 응답자 (원문 문장)', '%', 'tbc'),

  // 발표 자료에만 있는 값 (원문은 사람이 확인)
  rev23: deck(445.5, '전체 매출 2023년', '억 원', { r: 0.01, d: 2 }),
  exp23: deck(111.75, '해외(수출) 매출 2023년', '억 원', { r: 0.01, d: 2 }),
  re23: deck(25.74, '루트 인핸서 매출 2023년', '억 원', { r: 0.01, d: 2 }),
  sh23: deck(42.08, '스칼프 스케일링 샴푸 매출 2023년', '억 원', { r: 0.01, d: 2 }),
  sc23: deck(15.54, '스칼프 스크럽 매출 2023년', '억 원', { r: 0.01, d: 2 }),
  dalba23: deck(2008, '달바글로벌 연결 매출 2023년', '억 원', { r: 1 }),
  aveda250: deck(21, '아베다 샴푸 250ml 미국 판매가', '달러'),
  aveda1L: deck(67, '아베다 샴푸 1L 미국 판매가', '달러'),
  marketUsd: w(131.704, '미국 헤어·두피케어 시장 규모 2025년 (13,170.4백만 달러)', '억 달러', 'gvr', { r: 0.001, d: 1 }),

  // 팀 가정과 환율
  popLow: team(50000, '팝업 1회 운영비 가정 (낮은 쪽)', '달러'),
  popHigh: team(80000, '팝업 1회 운영비 가정 (높은 쪽)', '달러'),
  recover: team(0.9, '회복 목표 비율', '', { d: 1 }),
  adBase: k(5.0, '1~3분기 누적 추가 광고 1원당 매출 (화면 수치)', '원', { d: 1 }),
  fx: { v: 1315.2, label: '환율 (1달러, 2026.12.08 매매기준율)', u: '원', kind: 'fx', d: 1 },
};

// ───────────────────────── 표시 도구 ─────────────────────────
const MINUS = '−';
const num = (v, d = 0) => v.toLocaleString('en-US', { minimumFractionDigits: Math.max(d, 0), maximumFractionDigits: Math.max(d, 0) });
const signed = (v, d = 0) => (v < 0 ? MINUS : '') + num(Math.abs(v), d);
const decimalsOf = (v) => (Number.isInteger(v) ? 0 : String(v).split('.')[1].length);
const showInput = (i) => num(i.v, i.d ?? decimalsOf(i.v));
/** 만 원 단위 숫자 → "6,600만 원" · "1억 500만 원" */
const manWon = (v) => {
  const eok = Math.floor(v / 10000);
  const man = Math.round(v - eok * 10000);
  if (eok === 0) return `${num(man)}만 원`;
  return man === 0 ? `${num(eok)}억 원` : `${num(eok)}억 ${num(man)}만 원`;
};

/** 엑셀의 ROUND 와 같은 방식(5 이상 올림)으로 dp 자리까지 반올림. dp 가 음수면 십·백 단위. */
function roundTo(x, dp) {
  const p = 10 ** Math.abs(dp);
  const y = dp >= 0 ? x * p : x / p;
  const frac = Math.abs(y) - Math.floor(Math.abs(y));
  if (Math.abs(frac - 0.5) < 1e-7) throw new Error(`반올림 경계에 걸린 값: ${x} (dp ${dp})`);
  const r = Math.sign(y) * Math.floor(Math.abs(y) + 0.5);
  return dp >= 0 ? r / p : r * p;
}
const same = (a, b) => Math.abs(a - b) < 1e-9;

// ───────────────────────── 식 ─────────────────────────
// expr 하나로 세 가지를 만든다: 자바스크립트 계산, 엑셀 수식, (text 가 없으면) 읽기용 식.
const FN = { MIN: Math.min, MAX: Math.max, ABS: Math.abs };
function evalExpr(expr, vals) {
  const keys = Object.keys(vals);
  return new Function(...keys, ...Object.keys(FN), `return (${expr});`)(...keys.map((x) => vals[x]), ...Object.values(FN));
}
/** 읽기용 식. {키} = 입력값, {=식:자릿수} = 입력값으로 계산한 중간값 */
function renderText(tpl, inputs) {
  const vals = Object.fromEntries(Object.entries(inputs).map(([key, i]) => [key, i.v]));
  return tpl
    .replace(/\{=([^:}]+):(\d+)\}/g, (_, e, d) => num(evalExpr(e, vals), Number(d)))
    .replace(/\{([a-zA-Z0-9_]+)\}/g, (_, key) => showInput(inputs[key]));
}
/** 읽기용 식에 적힌 숫자만으로 다시 계산한다 (읽기용 식이 실제 계산과 어긋나지 않는지 검사용) */
function evalText(text) {
  const s = text
    .replace(/−/g, '-')
    .replace(/×/g, '*')
    .replace(/÷/g, '/')
    .replace(/(\d),(?=\d{3})/g, '$1')
    .replace(/[^0-9.+\-*/() ]/g, '');
  return new Function(`return (${s});`)();
}
/** 엑셀 수식용: 입력 키를 {0}, {1} … 자리 표시로 바꾼다 */
function excelExpr(expr, keys) {
  return expr.replace(/\b[a-zA-Z_][a-zA-Z0-9_]*\b/g, (id) => (keys.includes(id) ? `{${keys.indexOf(id)}}` : id));
}

// ───────────────────────── 행 ─────────────────────────
// screen  : v5 화면 번호. 그 수치를 구성 수치와 함께 처음 근거로 내놓는 화면 (S02 결론 한 장은 뒤 화면의 수치를 다시 적는 화면이라 also 에 넣는다)
// also    : 같은 수치가 다시 나오는 화면
// shown   : 화면에 적힌 글자 그대로 / target : 그 숫자 / dp : 화면의 소수 자릿수 (−2 = 백 단위 어림)
// cmp     : 'gte' 이면 "target 이상"인지 본다 (예: 매년 50% 이상)
// caveat  : 계산은 되지만 식·기준을 팀이 확정해야 하는 경우의 설명 → 결과는 항상 '확인 필요'
// onScreen: 화면에 함께 적힌 (반올림된) 구성 수치로 계산했을 때 값이 달라지는지 메모용
// alts    : 다른 기준으로 계산한 값 (메모에 붙는다)
// fix     : 화면을 어떻게 고치면 되는지 (메모의 맨 끝에 붙는다)
const pct = (f) => (f * 100).toFixed(2);
const PCT_CHANGE = '(cur - prev) / prev * 100';
const EOK_K = 100000; // 천 원 → 억 원
const EOK_W = 100000000; // 원 → 억 원
const SRC_SEG = `${locText('q3seg')} · 천 원`;

const ROWS = [
  // ── S02 결론 한 장 ──
  {
    id: 'americas-double',
    screen: 'S02',
    also: ['S04'],
    label: '미주 매출 배수',
    shown: '2배',
    target: 2,
    dp: 0,
    unit: '배',
    inputs: { cur: V.us26, prev: V.us25 },
    expr: 'cur / prev',
    text: `{=cur/${EOK_K}:2} ÷ {=prev/${EOK_K}:2}`,
    source: SRC_SEG,
    alts: [() => `소수 둘째 자리까지는 ${num(V.us26.v / V.us25.v, 2)}배다.`],
  },

  // ── S03 왜 미국, 왜 로즈마리인가 ──
  {
    id: 'rosemary-sum-2025',
    screen: 'S03',
    also: ['부록'],
    label: '로즈마리 3개 제품 매출 합계 (2025년)',
    shown: '129.69억 원',
    target: 129.69,
    dp: 2,
    unit: '억 원',
    inputs: { a: V.re25, b: V.sh25, c: V.sc25 },
    expr: '(a + b + c) / 100',
    text: '{=a/100:2} + {=b/100:2} + {=c/100:2}',
    source: `${locText('q3prod')} (2025년 열) · 백만 원`,
  },
  {
    id: 'rosemary-share-2025',
    screen: 'S03',
    also: ['부록'],
    label: '로즈마리 3개 제품의 전체 매출 비중 (2025년)',
    shown: '25.34%',
    target: 25.34,
    dp: 2,
    unit: '%',
    inputs: { a: V.re25, b: V.sh25, c: V.sc25, rev: V.rev25m },
    expr: '(a + b + c) / rev * 100',
    text: '{=(a+b+c)/100:2} ÷ {=rev/100:2}',
    source: `${locText('q3prod')} (2025년 열) · 백만 원`,
  },
  {
    id: 'rosemary-index-growth',
    screen: 'S03',
    also: ['부록'],
    label: "'로즈마리 샴푸' 인기도 지수 증가율",
    shown: '+58.5%',
    target: 58.5,
    dp: 1,
    unit: '%',
    inputs: { g: V.spateYoy },
    expr: 'g',
    text: '원문 표의 증가율 {g}%',
    textScale: 1,
    source: `${WEB.spate.title} ${WEB.spate.sec} · 미국, 2024.07–2025.06 과 그 전 1년 비교`,
    note: "원문 표의 'rosemary shampoo' 줄(Popularity Index 2.2M · Increase YoY 796.1K · YoY 58.5%)에 적힌 증가율을 그대로 옮긴 수치다. 지수는 Google 검색량과 TikTok 조회수를 더한 값이다.",
    alts: [
      () => {
        const prev = V.spateInc.v / (V.spateYoy.v / 100);
        return `같은 줄의 증가분 ${num(V.spateInc.v, 1)}천으로 거꾸로 계산하면 전년 지수 약 ${num(prev / 10, 1)}만, 올해 약 ${num((prev + V.spateInc.v) / 10, 1)}만이라 표의 2.2M(화면의 220만)과 맞는다.`;
      },
    ],
  },
  {
    id: 'scalp-concern-itchy',
    screen: 'S03',
    also: ['부록'],
    label: '두피 고민 응답 비율 — 가려운 두피 (여성)',
    shown: '45%',
    target: 45,
    dp: 0,
    unit: '%',
    inputs: { a: V.tbcItchy },
    expr: 'a',
    text: '원문 문장의 값 {a}%',
    textScale: 1,
    source: `${WEB.tbc.title}`,
    note: '원문 문장("In the past 6 months, females have experienced itchy scalp (45%), thinning hair/hair loss (41%), dry scalp (41%) …")의 값을 그대로 옮긴 수치다. 응답자 수가 아니라 비율만 공개돼 있어 다시 계산할 것은 없다.',
  },
  {
    id: 'scalp-concern-thinning',
    screen: 'S03',
    also: ['부록'],
    label: '두피 고민 응답 비율 — 탈모·가늘어짐 (여성)',
    shown: '41%',
    target: 41,
    dp: 0,
    unit: '%',
    inputs: { a: V.tbcThin },
    expr: 'a',
    text: '원문 문장의 값 {a}%',
    textScale: 1,
    source: `${WEB.tbc.title}`,
    note: '위와 같은 원문 문장의 "thinning hair/hair loss (41%)"를 그대로 옮긴 수치다.',
  },
  {
    id: 'scalp-concern-dry',
    screen: 'S03',
    also: ['부록'],
    label: '두피 고민 응답 비율 — 건조한 두피 (여성)',
    shown: '41%',
    target: 41,
    dp: 0,
    unit: '%',
    inputs: { a: V.tbcDry },
    expr: 'a',
    text: '원문 문장의 값 {a}%',
    textScale: 1,
    source: `${WEB.tbc.title}`,
    note: '위와 같은 원문 문장의 "dry scalp (41%)"를 그대로 옮긴 수치다.',
  },

  // ── S04 미주는 실제로 크게 성장했다 ──
  {
    id: 'americas-growth',
    screen: 'S04',
    also: ['S02', 'S08', 'S09', 'S10'],
    label: '미주 매출 성장률',
    shown: '+101.1%',
    target: 101.1,
    dp: 1,
    unit: '%',
    inputs: { cur: V.us26, prev: V.us25 },
    expr: PCT_CHANGE,
    text: `({=cur/${EOK_K}:2} − {=prev/${EOK_K}:2}) ÷ {=prev/${EOK_K}:2}`,
    source: SRC_SEG,
    headline: true,
  },
  {
    id: 'americas-increase',
    screen: 'S04',
    also: [],
    label: '미주 매출 증가액',
    shown: '30.14억 원',
    target: 30.14,
    dp: 2,
    unit: '억 원',
    inputs: { cur: V.us26, prev: V.us25 },
    expr: `(cur - prev) / ${EOK_K}`,
    text: '{cur} − {prev}',
    textScale: 1 / EOK_K,
    source: SRC_SEG,
    note: '천 원 단위 원문 값으로 뺀 3,014,391천 원이다. 억 단위로 반올림한 두 값(59.96 − 29.81)을 빼면 30.15가 되므로 화면에는 원문 값으로 계산한 30.14를 적었다.',
  },
  {
    id: 'total-increase',
    screen: 'S04',
    also: [],
    label: '전체 매출 증가액',
    shown: '114.33억 원',
    target: 114.33,
    dp: 2,
    unit: '억 원',
    inputs: { cur: V.tot26, prev: V.tot25 },
    expr: `(cur - prev) / ${EOK_K}`,
    text: `{=cur/${EOK_K}:2} − {=prev/${EOK_K}:2}`,
    source: SRC_SEG,
  },
  {
    id: 'americas-contribution',
    screen: 'S04',
    also: [],
    label: '전체 성장 기여도',
    shown: '26.4%',
    target: 26.4,
    dp: 1,
    unit: '%',
    inputs: { cur: V.us26, prev: V.us25, tcur: V.tot26, tprev: V.tot25 },
    expr: '(cur - prev) / (tcur - tprev) * 100',
    text: `{=(cur-prev)/${EOK_K}:2} ÷ {=(tcur-tprev)/${EOK_K}:2}`,
    source: SRC_SEG,
    headline: true,
  },
  {
    id: 'domestic-growth',
    screen: 'S04',
    also: [],
    label: '국내 매출 증감률',
    shown: '+23.6%',
    target: 23.6,
    dp: 1,
    unit: '%',
    inputs: { cur: V.dom26, prev: V.dom25 },
    expr: PCT_CHANGE,
    text: `({=cur/${EOK_K}:2} − {=prev/${EOK_K}:2}) ÷ {=prev/${EOK_K}:2}`,
    source: SRC_SEG,
  },
  {
    id: 'other-overseas-growth',
    screen: 'S04',
    also: [],
    label: '기타 해외 매출 증감률',
    shown: '+26.8%',
    target: 26.8,
    dp: 1,
    unit: '%',
    inputs: { jp: V.jp26, ot: V.ot26, jpPrev: V.jp25, otPrev: V.ot25 },
    expr: '((jp + ot) - (jpPrev + otPrev)) / (jpPrev + otPrev) * 100',
    text: `({=(jp+ot)/${EOK_K}:2} − {=(jpPrev+otPrev)/${EOK_K}:2}) ÷ {=(jpPrev+otPrev)/${EOK_K}:2}`,
    source: SRC_SEG,
    note: "기타 해외는 원문 표의 '일본'과 '기타'를 더한 값이다.",
  },
  {
    id: 'domestic-contribution',
    screen: 'S04',
    also: [],
    label: '국내의 성장 기여도',
    shown: '53.2%',
    target: 53.2,
    dp: 1,
    unit: '%',
    inputs: { cur: V.dom26, prev: V.dom25, tcur: V.tot26, tprev: V.tot25 },
    expr: '(cur - prev) / (tcur - tprev) * 100',
    text: `{=(cur-prev)/${EOK_K}:2} ÷ {=(tcur-tprev)/${EOK_K}:2}`,
    source: SRC_SEG,
  },
  {
    id: 'other-overseas-contribution',
    screen: 'S04',
    also: [],
    label: '기타 해외의 성장 기여도',
    shown: '20.4%',
    target: 20.4,
    dp: 1,
    unit: '%',
    inputs: { jp: V.jp26, ot: V.ot26, jpPrev: V.jp25, otPrev: V.ot25, tcur: V.tot26, tprev: V.tot25 },
    expr: '((jp + ot) - (jpPrev + otPrev)) / (tcur - tprev) * 100',
    text: `{=(jp+ot-jpPrev-otPrev)/${EOK_K}:2} ÷ {=(tcur-tprev)/${EOK_K}:2}`,
    source: SRC_SEG,
  },
  {
    id: 'americas-growth-2026h1',
    screen: 'S04',
    also: ['부록'],
    label: '미국 매출 성장률 (2026년 상반기)',
    note: "반기보고서의 지역별 정보 표에는 지역 이름이 '미주'가 아니라 '미국'으로 적혀 있어 화면에도 '미국'으로 적었다. 연간(2025년) 비교는 사업·분기보고서 표의 '미주' 값이다.",
    shown: '+75.8%',
    target: 75.8,
    dp: 1,
    unit: '%',
    inputs: { cur: V.usH126, prev: V.usH125 },
    expr: PCT_CHANGE,
    text: `({=cur/${EOK_K}:2} − {=prev/${EOK_K}:2}) ÷ {=prev/${EOK_K}:2}`,
    source: `${locText('h1seg')} · 천 원`,
    onScreen: { label: '20.40억 → 35.87억 원', expr: '(35.87 - 20.40) / 20.40 * 100' },
  },

  // ── S05 그런데 남지 않는다 ──
  {
    id: 'opm-3q-change',
    screen: 'S05',
    also: ['S06', 'S07', 'S10', '부록'],
    label: '3분기 영업이익률 변화',
    shown: '−2.70%p',
    target: -2.7,
    dp: 2,
    unit: '%p',
    inputs: { op: V.op3q26, rev: V.rev3q26, opPrev: V.op3q25, revPrev: V.rev3q25 },
    expr: '(op / rev - opPrev / revPrev) * 100',
    text: '{=op/rev*100:2}% − {=opPrev/revPrev*100:2}%',
    textScale: 1,
    source: `${locText('q3is')} (3개월 열) · 원`,
    note: '3분기 석 달(7~9월)의 영업이익 ÷ 매출액을 전년 같은 석 달과 비교한 값이다.',
    alts: [
      () =>
        `1~3분기 누적으로는 ${pct(V.opCum25.v / V.revCum25.v)}% → ${pct(V.opCum26.v / V.revCum26.v)}%로 ${num((V.opCum26.v / V.revCum26.v - V.opCum25.v / V.revCum25.v) * 100, 2)}%p 올랐다.`,
    ],
  },
  {
    id: 'ad-efficiency-3q',
    screen: 'S05',
    also: ['S02', 'S08', 'S10', 'S17', '부록'],
    label: '광고비 1원을 더 써서 얻는 매출 (2026년 3분기)',
    shown: '2.8원',
    target: 2.8,
    dp: 1,
    unit: '원',
    inputs: { rev: V.rev3q26, revPrev: V.rev3q25, ad: V.ad3q26, adPrev: V.ad3q25 },
    expr: '(rev - revPrev) / 1000 / (ad - adPrev)',
    text: `{=(rev-revPrev)/${EOK_W}:2} ÷ {=(ad-adPrev)/${EOK_K}:2}`,
    source: `${locText('q3is')} · ${LOC.q3sga.sec}`,
    note: "화면에 적은 식 '늘어난 매출 ÷ 늘어난 광고선전비'를 3분기 석 달(전년 3분기 대비)에 적용한 값이다. 대본의 '광고 효율'을 이 식으로 정의하고, 화면에도 식을 함께 적었다.",
    alts: [
      () =>
        `'매출 ÷ 광고선전비'로 계산하면 2026년 3분기 ${num(V.rev3q26.v / 1000 / V.ad3q26.v, 1)}원, 2025년 3분기 ${num(V.rev3q25.v / 1000 / V.ad3q25.v, 1)}원이다. 화면의 수치는 이 평균값이 아니라 늘어난 몫끼리 나눈 값이다.`,
    ],
  },
  {
    id: 'ad-efficiency-base',
    screen: 'S05',
    also: ['S02', 'S08', 'S10', 'S17', '부록'],
    label: '광고비 1원을 더 써서 얻는 매출 (2026년 1~3분기 누적)',
    shown: '5.0원',
    target: 5.0,
    dp: 1,
    unit: '원',
    inputs: { rev: V.tot26, revPrev: V.tot25, ad: V.adCum26, adPrev: V.adCum25 },
    expr: '(rev - revPrev) / (ad - adPrev)',
    text: `{=(rev-revPrev)/${EOK_K}:2} ÷ {=(ad-adPrev)/${EOK_K}:2}`,
    source: `${locText('q3seg')} · ${LOC.q3sga.sec} · 천 원`,
    note: "같은 식(늘어난 매출 ÷ 늘어난 광고선전비)을 2026년 1~3분기 누적(전년 같은 기간 대비)에 적용한 값이다. 3분기가 포함된 기간이라 화면에도 '1~3분기 누적'으로 적었다.",
    alts: [
      () => {
        const dRev = V.tot26.v - V.tot25.v - (V.rev3q26.v - V.rev3q25.v) / 1000;
        const dAd = V.adCum26.v - V.ad3q26.v - (V.adCum25.v - V.ad3q25.v);
        return `같은 식으로 상반기(1~2분기)만 계산하면 ${num(dRev / dAd, 1)}원이다.`;
      },
    ],
  },

  // ── S06 왜 이 문제를 골랐나 ──
  {
    id: 'supplier-share',
    screen: 'S06',
    also: ['부록'],
    label: '에센셜오일 매입액 중 B사 비중 (2025년)',
    shown: '93.39%',
    target: 93.39,
    dp: 2,
    unit: '%',
    inputs: { p: V.eoShare },
    expr: 'p',
    text: '원문 표의 비중 {p}%',
    textScale: 1,
    source: `${locText('arsup')} · 비중 칸`,
    note: '원문 표의 비중 칸에 적힌 값을 그대로 옮긴 수치다.',
    alts: [
      () =>
        `같은 표의 금액(${num(V.eoB.v)} ÷ ${num(V.eoAll.v)}백만 원)으로 계산하면 ${num((V.eoB.v / V.eoAll.v) * 100, 2)}%인데, 금액이 백만 원 단위로 반올림돼 있어 ${num(((V.eoB.v - 0.5) / (V.eoAll.v + 0.5)) * 100, 2)}~${num(((V.eoB.v + 0.5) / (V.eoAll.v - 0.5)) * 100, 2)}% 범위로만 확인되고, 93.39%는 그 안에 있다.`,
      () => '분기보고서(2026.09)의 같은 표에는 2025년 93.37%, 2026년 1~3분기 89.55%로 적혀 있다. 화면은 사업보고서(2025.12)의 2025년 값이다.',
    ],
  },
  {
    id: 'shampoo-2026',
    screen: 'S06',
    also: [],
    label: '스칼프 스케일링 샴푸 매출 (2026년 1~3분기)',
    shown: '53.62억 원',
    target: 53.62,
    dp: 2,
    unit: '억 원',
    inputs: { a: V.sh26 },
    expr: 'a / 100',
    text: '{a}백만 원 ÷ 100',
    source: `${locText('q3prod')} · 백만 원`,
    note: '원문 표의 값을 그대로 옮긴 수치다(단위만 억 원으로 바꿈).',
  },

  // ── S07 검증 ① 전사 ──
  {
    id: 'opm-split-hq',
    screen: 'S07',
    also: ['S10'],
    label: '영업이익률 하락 중 본사 몫',
    shown: '−1.44%p',
    target: -1.44,
    dp: 2,
    unit: '%p',
    inputs: { op: V.sOp3q26, rev: V.sRev3q26, opPrev: V.op3q25, revPrev: V.rev3q25 },
    expr: '(op / rev - opPrev / revPrev) * 100',
    text: '{=op/rev*100:2}% − {=opPrev/revPrev*100:2}%',
    textScale: 1,
    source: `${locText('q3isSep')} (3개월 열) · 원`,
    note: '별도(본사) 재무제표의 3분기 영업이익률 변화다.',
    alts: [
      () =>
        `이 가운데 판매비와관리비 비율이 오른 몫은 ${signed(-(V.sSga3q26.v / V.sRev3q26.v - V.sga3q25.v / V.rev3q25.v) * 100, 2)}%p, 매출총이익률이 내린 몫은 ${signed((V.sGp3q26.v / V.sRev3q26.v - V.gp3q25.v / V.rev3q25.v) * 100, 2)}%p다. 그래서 화면에는 '본사 (별도 기준)'으로 적었다.`,
    ],
  },
  {
    id: 'opm-split-us',
    screen: 'S07',
    also: ['S10'],
    label: '영업이익률 하락 중 미국 법인·연결 조정 몫',
    shown: '−1.26%p',
    target: -1.26,
    dp: 2,
    unit: '%p',
    inputs: { op: V.op3q26, rev: V.rev3q26, sop: V.sOp3q26, srev: V.sRev3q26 },
    expr: '(op / rev - sop / srev) * 100',
    text: '{=op/rev*100:2}% − {=sop/srev*100:2}%',
    textScale: 1,
    source: `${locText('q3is')} · ${LOC.q3isSep.sec} (3개월 열) · 원`,
    note: '2026년 3분기의 연결 영업이익률에서 별도(본사) 영업이익률을 뺀 값이다.',
  },
  {
    id: 'opm-split-half',
    screen: 'S07',
    also: [],
    label: '하락분 중 본사 몫의 비율',
    shown: '절반 이상',
    target: 50,
    dp: 1,
    unit: '%',
    cmp: 'gte',
    inputs: { sop: V.sOp3q26, srev: V.sRev3q26, opPrev: V.op3q25, revPrev: V.rev3q25, op: V.op3q26, rev: V.rev3q26 },
    expr: '(sop / srev - opPrev / revPrev) / (op / rev - opPrev / revPrev) * 100',
    text: '{=-(sop/srev-opPrev/revPrev)*100:3} ÷ {=-(op/rev-opPrev/revPrev)*100:3}',
    source: `${locText('q3is')} · ${LOC.q3isSep.sec} (3개월 열) · 원`,
    note: '본사(별도) 영업이익률 하락 전체(1.44%p)를 연결 하락폭(2.70%p)으로 나눈 값이다.',
    alts: [
      () => {
        const sga = (V.sSga3q26.v / V.sRev3q26.v - V.sga3q25.v / V.rev3q25.v) * 100;
        const all = -(V.op3q26.v / V.rev3q26.v - V.op3q25.v / V.rev3q25.v) * 100;
        return `판매비와관리비 비율이 오른 몫(${num(sga, 2)}%p)만 보면 ${num((sga / all) * 100, 1)}%로 절반에 못 미친다.`;
      },
    ],
  },
  {
    id: 'opm-split-sga',
    screen: 'S07',
    also: [],
    label: '본사 몫 중 판매비와관리비 비율이 오른 몫',
    shown: '−1.23%p',
    target: -1.23,
    dp: 2,
    unit: '%p',
    inputs: { sga: V.sSga3q26, rev: V.sRev3q26, sgaPrev: V.sga3q25, revPrev: V.rev3q25 },
    expr: '-(sga / rev - sgaPrev / revPrev) * 100',
    text: '{=sgaPrev/revPrev*100:2}% − {=sga/rev*100:2}%',
    textScale: 1,
    source: `${locText('q3isSep')} (3개월 열) · 원`,
    note: '별도(본사) 판매비와관리비 ÷ 매출액이 전년 3분기보다 오른 폭이다. 비율이 오른 만큼 영업이익률이 내려가므로 음수로 적었다.',
  },
  {
    id: 'ad-change-2025',
    screen: 'S07',
    also: [],
    label: '광고비 증감률 (2025년)',
    shown: '−16.7%',
    target: -16.7,
    dp: 1,
    unit: '%',
    inputs: { cur: V.ad25, prev: V.ad24 },
    expr: PCT_CHANGE,
    text: `({=cur/${EOK_K}:2} − {=prev/${EOK_K}:2}) ÷ {=prev/${EOK_K}:2}`,
    source: `${locText('arsga')} · 천 원`,
  },
  {
    id: 'revenue-change-2025',
    screen: 'S07',
    also: [],
    label: '전사 매출 증감률 (2025년)',
    shown: '−2.7%',
    target: -2.7,
    dp: 1,
    unit: '%',
    inputs: { cur: V.rev25m, prev: V.rev24m },
    expr: PCT_CHANGE,
    text: '({=cur/100:2} − {=prev/100:2}) ÷ {=prev/100:2}',
    source: `${locText('q3rev')} (2025년·2024년 열) · 백만 원`,
  },
  {
    id: 'ad-change-2026',
    screen: 'S07',
    also: [],
    label: '광고비 증감률 (2026년 1~3분기)',
    shown: '+54.7%',
    target: 54.7,
    dp: 1,
    unit: '%',
    inputs: { cur: V.adCum26, prev: V.adCum25 },
    expr: PCT_CHANGE,
    text: '({cur} − {prev}) ÷ {prev}',
    source: `${locText('q3sga')} (누적 열) · 천 원`,
  },
  {
    id: 'revenue-change-2026',
    screen: 'S07',
    also: [],
    label: '전사 매출 증감률 (2026년 1~3분기)',
    shown: '+30.5%',
    target: 30.5,
    dp: 1,
    unit: '%',
    inputs: { cur: V.tot26, prev: V.tot25 },
    expr: PCT_CHANGE,
    text: `({=cur/${EOK_K}:2} − {=prev/${EOK_K}:2}) ÷ {=prev/${EOK_K}:2}`,
    source: SRC_SEG,
  },

  // ── S08 검증 ② 미국 ──
  {
    id: 'amazon-share',
    screen: 'S08',
    also: ['S02', 'S10', 'S17', '부록'],
    label: '미주 매출 중 Amazon 비중',
    shown: '86.2%',
    target: 86.2,
    dp: 1,
    unit: '%',
    inputs: { amz: V.amz26, ret: V.ret26 },
    expr: 'amz / (amz + ret) * 100',
    text: '{=amz/100:2} ÷ {=(amz+ret)/100:2}',
    source: `${locText('q3cust')} · 백만 원`,
    headline: true,
  },
  {
    id: 'ad-growth-3q',
    screen: 'S08',
    also: ['S09', '부록'],
    label: '3분기 광고비 증가율',
    shown: '+128.6%',
    target: 128.6,
    dp: 1,
    unit: '%',
    inputs: { cur: V.ad3q26, prev: V.ad3q25 },
    expr: PCT_CHANGE,
    text: '({cur} − {prev}) ÷ {prev}',
    source: `${locText('q3sga')} (3개월 열) · 천 원`,
    note: '3분기 석 달의 광고선전비를 전년 같은 석 달과 비교한 값이다.',
  },

  // ── S09 검증 ③④ ──
  {
    id: 'us-corp-share',
    screen: 'S09',
    also: ['S02', 'S10', '부록'],
    label: '미국 법인 매출 ÷ 미주 매출',
    shown: '0.4%',
    target: 0.4,
    dp: 1,
    unit: '%',
    inputs: { corp: V.usCorpRev, us: V.us26 },
    expr: 'corp / us * 100',
    text: '{corp} ÷ {us}',
    source: `${locText('q3sub')} · ${LOC.q3seg.sec} · 천 원`,
    note: '미주 매출(59.96억 원)에 대한 비중이다. 화면에도 "미주의 0.4%"로 적었다.',
    alts: [
      () =>
        `전체 매출 대비로는 ${num((V.usCorpRev.v / V.tot26.v) * 100, 2)}%, 해외 매출 대비로는 ${num((V.usCorpRev.v / (V.exp26.v * 1000)) * 100, 2)}%다.`,
    ],
  },
  {
    id: 'inventory-growth',
    screen: 'S09',
    also: ['S06', 'S10', 'S13', 'S17', '부록'],
    label: '재고자산 증가율',
    shown: '+53.1%',
    target: 53.1,
    dp: 1,
    unit: '%',
    inputs: { cur: V.inv26, prev: V.inv25 },
    expr: PCT_CHANGE,
    text: `({=cur/${EOK_W}:2} − {=prev/${EOK_W}:2}) ÷ {=prev/${EOK_W}:2}`,
    source: `${locText('q3bs')} · 원`,
    note: '2025년 말 대비 2026년 9월 말이다.',
  },
  {
    id: 'ocf-change',
    screen: 'S09',
    also: ['S06', 'S10', '부록'],
    label: '영업에서 창출된 현금흐름 증감률',
    shown: '−37.3%',
    target: -37.3,
    dp: 1,
    unit: '%',
    inputs: { cur: V.cgo26, prev: V.cgo25 },
    expr: PCT_CHANGE,
    text: `({=cur/${EOK_W}:2} − {=prev/${EOK_W}:2}) ÷ {=prev/${EOK_W}:2}`,
    source: `${locText('q3cf')} · 원`,
    note: "현금흐름표의 '영업에서 창출된 현금흐름' 줄(이자·법인세 반영 전)로 계산한 값이다. 화면에도 이 이름으로 적었다.",
    alts: [
      () =>
        `그 아래의 '영업활동으로 인한 현금흐름'(이자·법인세 반영 후, ${num(V.cfo25.v / EOK_W, 2)}억 → ${num(V.cfo26.v / EOK_W, 2)}억 원)으로 계산하면 ${signed(((V.cfo26.v - V.cfo25.v) / V.cfo25.v) * 100, 1)}%다.`,
    ],
  },

  // ── S11 역량은 있다 ──
  {
    id: 'utilization',
    screen: 'S11',
    also: ['부록'],
    label: '공장 가동률',
    shown: '35.63%',
    target: 35.63,
    dp: 2,
    unit: '%',
    inputs: { prod: V.prod25, cap: V.cap },
    expr: 'prod / cap * 100',
    text: '{=prod/10:1} ÷ {=cap/10:1}',
    source: `${locText('arprod')} · 천 개`,
    headline: true,
  },

  // ── S13 대안 비교 ──
  {
    id: 'popup-cost-low',
    screen: 'S13',
    also: ['S16'],
    label: '팝업 1회 운영비 (낮은 쪽)',
    shown: '6,600만 원',
    target: 6600,
    dp: -2,
    fmt: manWon,
    inputs: { usd: V.popLow, fx: V.fx },
    expr: 'usd * fx / 10000',
    text: '{usd}달러 × {fx}원',
    textScale: 1 / 10000,
    source: '팀 가정 (5만~8만 달러) · 환율 1달러 = 1,315.2원 (2026.12.08)',
    alts: [() => `환산값은 ${manWon(Math.round((V.popLow.v * V.fx.v) / 10000))}이고 화면은 백만 원 단위로 어림했다.`],
  },
  {
    id: 'popup-cost-high',
    screen: 'S13',
    also: ['S16'],
    label: '팝업 1회 운영비 (높은 쪽)',
    shown: '1.05억 원',
    target: 10500,
    dp: -2,
    fmt: manWon,
    inputs: { usd: V.popHigh, fx: V.fx },
    expr: 'usd * fx / 10000',
    text: '{usd}달러 × {fx}원',
    textScale: 1 / 10000,
    source: '팀 가정 (5만~8만 달러) · 환율 1달러 = 1,315.2원 (2026.12.08)',
    alts: [() => `환산값은 ${manWon(Math.round((V.popHigh.v * V.fx.v) / 10000))}이고 화면은 백만 원 단위로 어림했다.`],
  },

  // ── S14 벤치마킹 ──
  {
    id: 'aveda-1l-discount',
    screen: 'S14',
    also: ['S15', '부록'],
    label: '아베다 1L의 1ml당 가격 차이 (250ml 대비)',
    shown: '약 20%',
    target: 20,
    dp: 0,
    unit: '%',
    inputs: { p250: V.aveda250, ml250: k(250, '용량', 'ml'), p1l: V.aveda1L, ml1l: k(1000, '용량', 'ml') },
    expr: '(p250 / ml250 - p1l / ml1l) / (p250 / ml250) * 100',
    text: '({p250}달러 ÷ {ml250}ml − {p1l}달러 ÷ {ml1l}ml) ÷ ({p250}달러 ÷ {ml250}ml)',
    source: '아베다 미국 판매가 (팀 조사)',
    alts: [() => `1ml당 ${num(V.aveda250.v / 250, 3)}달러 → ${num(V.aveda1L.v / 1000, 3)}달러, 소수 첫째 자리까지는 ${num(((V.aveda250.v / 250 - V.aveda1L.v / 1000) / (V.aveda250.v / 250)) * 100, 1)}%다.`],
  },
  {
    id: 'dalba-revenue-growth',
    screen: 'S14',
    also: ['부록'],
    label: '달바글로벌 매출 증가율 (2026년 1~3분기)',
    shown: '+44.2%',
    target: 44.2,
    dp: 1,
    unit: '%',
    inputs: { cur: V.dRev26, prev: V.dRev25 },
    expr: PCT_CHANGE,
    text: `({=cur/${EOK_W}:0} − {=prev/${EOK_W}:0}) ÷ {=prev/${EOK_W}:0}`,
    source: `${locText('dq3is')} (누적 열) · 원`,
    note: '연결 매출액의 1~3분기 누적을 전년 같은 기간과 비교한 값이다.',
  },
  {
    id: 'dalba-ad-growth',
    screen: 'S14',
    also: ['부록'],
    label: '달바글로벌 광고·판촉비 증가율 (2026년 1~3분기)',
    shown: '+14.0%',
    target: 14.0,
    dp: 1,
    unit: '%',
    inputs: { ad26: V.dAd26, pr26: V.dPr26, ad25: V.dAd25, pr25: V.dPr25 },
    expr: '((ad26 + pr26) - (ad25 + pr25)) / (ad25 + pr25) * 100',
    text: `({=(ad26+pr26)/${EOK_K}:1} − {=(ad25+pr25)/${EOK_K}:1}) ÷ {=(ad25+pr25)/${EOK_K}:1}`,
    source: `${locText('dq3sga')} (누적 열) · 천 원`,
    note: "화면의 '광고·판촉비'는 판매비와관리비 가운데 광고선전비와 판매촉진비를 더한 값이다. 둘을 더해야 화면과 같다.",
    alts: [
      () =>
        `광고선전비만 보면 ${signed(((V.dAd26.v - V.dAd25.v) / V.dAd25.v) * 100, 1)}%, 판매촉진비만 보면 ${signed(((V.dPr26.v - V.dPr25.v) / V.dPr25.v) * 100, 1)}%다.`,
    ],
  },

  // ── S17 기대효과와 위험 관리 ──
  {
    id: 'opm-3q',
    screen: 'S17',
    also: ['부록'],
    label: '전사 영업이익률 (2026년 3분기)',
    shown: '12.0%',
    target: 12.0,
    dp: 1,
    unit: '%',
    inputs: { op: V.op3q26, rev: V.rev3q26 },
    expr: 'op / rev * 100',
    text: `{=op/${EOK_W}:2} ÷ {=rev/${EOK_W}:2}`,
    source: `${locText('q3is')} (3개월 열) · 원`,
    note: '3분기 석 달 기준이다.',
    alts: [() => `1~3분기 누적 영업이익률은 ${pct(V.opCum26.v / V.revCum26.v)}%다.`],
  },
  {
    id: 'ad-efficiency-target',
    screen: 'S17',
    also: ['S02'],
    label: '추가 광고 1원당 매출 목표',
    shown: '4.5원',
    target: 4.5,
    dp: 1,
    unit: '원',
    inputs: { base: V.adBase, rate: V.recover },
    expr: 'base * rate',
    text: '{base}원 × 90%',
    textScale: 1 / 100,
    source: '팀 제안 (목표치)',
    note: '기준값 5.0원(1~3분기 누적)은 S05의 같은 항목에서 계산한 값이다.',
  },

  // ── 부록 ──
  {
    id: 'overseas-share-2023',
    screen: '부록',
    also: [],
    label: '해외 매출 비중 (2023년)',
    shown: '25.1%',
    target: 25.1,
    dp: 1,
    unit: '%',
    inputs: { a: V.exp23, b: V.rev23 },
    expr: 'a / b * 100',
    text: '{a} ÷ {b}',
    source: '사업보고서(2025.12) 내수·수출 매출',
  },
  {
    id: 'overseas-share-2024',
    screen: '부록',
    also: [],
    label: '해외 매출 비중 (2024년)',
    shown: '27.5%',
    target: 27.5,
    dp: 1,
    unit: '%',
    inputs: { a: V.exp24, b: V.rev24m },
    expr: 'a / b * 100',
    text: '{=a/100:2} ÷ {=b/100:2}',
    source: `${locText('q3rev')} (2024년 열) · 백만 원`,
  },
  {
    id: 'overseas-share-2025',
    screen: '부록',
    also: [],
    label: '해외 매출 비중 (2025년)',
    shown: '30.8%',
    target: 30.8,
    dp: 1,
    unit: '%',
    inputs: { a: V.exp25, b: V.rev25m },
    expr: 'a / b * 100',
    text: '{=a/100:2} ÷ {=b/100:2}',
    source: `${locText('q3rev')} (2025년 열) · 백만 원`,
  },
  {
    id: 'overseas-share-2026',
    screen: '부록',
    also: [],
    label: '해외 매출 비중 (2026년 1~3분기)',
    shown: '34.9%',
    target: 34.9,
    dp: 1,
    unit: '%',
    inputs: { a: V.exp26, b: V.rev26m },
    expr: 'a / b * 100',
    text: '{=a/100:2} ÷ {=b/100:2}',
    source: `${locText('q3rev')} · 백만 원`,
  },
  {
    id: 'overseas-share-change',
    screen: '부록',
    also: [],
    label: '해외 매출 비중 변화 (2023년 → 2026년 1~3분기)',
    shown: '+9.8%p',
    target: 9.8,
    dp: 1,
    unit: '%p',
    inputs: { a: V.exp26, b: V.rev26m, c: V.exp23, d: V.rev23 },
    expr: '(a / b - c / d) * 100',
    text: '{=a/b*100:1}% − {=c/d*100:1}%',
    textScale: 1,
    source: `${locText('q3rev')} · 2023년 값은 사업보고서(2025.12) 내수·수출 매출`,
  },
  {
    id: 'rosemary-sum-2023',
    screen: '부록',
    also: [],
    label: '로즈마리 3개 제품 매출 합계 (2023년)',
    shown: '83.36억 원',
    target: 83.36,
    dp: 2,
    unit: '억 원',
    inputs: { a: V.re23, b: V.sh23, c: V.sc23 },
    expr: 'a + b + c',
    text: '{a} + {b} + {c}',
    source: '사업보고서(2025.12) 주요 제품 매출',
  },
  {
    id: 'rosemary-share-2023',
    screen: '부록',
    also: [],
    label: '로즈마리 3개 제품의 전체 매출 비중 (2023년)',
    shown: '18.71%',
    target: 18.71,
    dp: 2,
    unit: '%',
    inputs: { a: V.re23, b: V.sh23, c: V.sc23, rev: V.rev23 },
    expr: '(a + b + c) / rev * 100',
    text: '{=a+b+c:2} ÷ {rev}',
    source: '사업보고서(2025.12) 주요 제품 매출',
  },
  {
    id: 'rosemary-share-change',
    screen: '부록',
    also: [],
    label: '로즈마리 3개 제품 비중 변화 (2023년 → 2025년)',
    shown: '+6.6%p',
    target: 6.6,
    dp: 1,
    unit: '%p',
    inputs: {
      s25: q(129.69, '로즈마리 3개 제품 매출 2025년 (위 합계)', '억 원', 'q3prod', { r: 0.01, d: 2 }),
      r25: q(511.87, '전체 매출 2025년', '억 원', 'q3prod', { r: 0.01, d: 2 }),
      s23: deck(83.36, '로즈마리 3개 제품 매출 2023년 (위 합계)', '억 원', { r: 0.01, d: 2 }),
      r23: V.rev23,
    },
    expr: '(s25 / r25 - s23 / r23) * 100',
    text: '{s25} ÷ {r25} − {s23} ÷ {r23}',
    source: `${locText('q3prod')} (2025년 열) · 2023년 값은 사업보고서(2025.12) 주요 제품 매출`,
    note: '반올림한 두 비중을 빼면 6.63, 금액으로 바로 계산하면 6.62라서 화면에는 +6.6%p로 적었다.',
  },
  {
    id: 'rosemary-sum-2024',
    screen: '부록',
    also: [],
    label: '로즈마리 3개 제품 매출 합계 (2024년)',
    shown: '124.9억 원',
    target: 124.9,
    dp: 1,
    unit: '억 원',
    inputs: { a: V.re24, b: V.sh24, c: V.sc24 },
    expr: '(a + b + c) / 100',
    text: '{=a/100:2} + {=b/100:2} + {=c/100:2}',
    source: `${locText('q3prod')} (2024년 열) · 백만 원`,
  },
  {
    id: 'rosemary-share-2024',
    screen: '부록',
    also: [],
    label: '로즈마리 3개 제품의 전체 매출 비중 (2024년)',
    shown: '23.7%',
    target: 23.7,
    dp: 1,
    unit: '%',
    inputs: { a: V.re24, b: V.sh24, c: V.sc24, rev: V.rev24m },
    expr: '(a + b + c) / rev * 100',
    text: '{=(a+b+c)/100:2} ÷ {=rev/100:2}',
    source: `${locText('q3prod')} (2024년 열) · 백만 원`,
  },
  {
    id: 'rosemary-sum-2026',
    screen: '부록',
    also: [],
    label: '로즈마리 3개 제품 매출 합계 (2026년 1~3분기)',
    shown: '162.9억 원',
    target: 162.9,
    dp: 1,
    unit: '억 원',
    inputs: { a: V.re26, b: V.sh26, c: V.sc26 },
    expr: '(a + b + c) / 100',
    text: '{=a/100:2} + {=b/100:2} + {=c/100:2}',
    source: `${locText('q3prod')} · 백만 원`,
  },
  {
    id: 'rosemary-share-2026',
    screen: '부록',
    also: [],
    label: '로즈마리 3개 제품의 전체 매출 비중 (2026년 1~3분기)',
    shown: '33.3%',
    target: 33.3,
    dp: 1,
    unit: '%',
    inputs: { a: V.re26, b: V.sh26, c: V.sc26, rev: V.rev26m },
    expr: '(a + b + c) / rev * 100',
    text: '{=(a+b+c)/100:2} ÷ {=rev/100:2}',
    source: `${locText('q3prod')} · 백만 원`,
  },
  {
    id: 'americas-growth-2025',
    screen: '부록',
    also: [],
    label: '미주 매출 성장률 (2025년)',
    shown: '+24.3%',
    target: 24.3,
    dp: 1,
    unit: '%',
    inputs: { amz: V.amz25, ret: V.ret25, amzPrev: V.amz24, retPrev: V.ret24 },
    expr: '((amz + ret) - (amzPrev + retPrev)) / (amzPrev + retPrev) * 100',
    text: '({=(amz+ret)/100:2} − {=(amzPrev+retPrev)/100:2}) ÷ {=(amzPrev+retPrev)/100:2}',
    source: `${locText('q3cust')} (2025년·2024년 열) · 백만 원`,
    note: '미주 매출 = 원문 표의 미주 Amazon + 미주 리테일.',
    onScreen: { label: '35.62억 → 44.26억 원', expr: '(44.26 - 35.62) / 35.62 * 100' },
  },
  {
    id: 'americas-retail',
    screen: '부록',
    also: [],
    label: '미주 리테일 매출 (2026년 1~3분기)',
    shown: '8.25억 원',
    target: 8.25,
    dp: 2,
    unit: '억 원',
    inputs: { us: V.us26, amz: V.amz26 },
    expr: '(us / 1000 - amz) / 100',
    text: `{=us/${EOK_K}:2} − {=amz/100:2}`,
    source: `${locText('q3seg')} · ${LOC.q3cust.sec}`,
    note: '지역별 정보의 미주 매출에서 주요 매출처 표의 Amazon 매출을 뺀 값이다. 주요 매출처 표의 미주 리테일(825백만 원)과 같다.',
  },
  {
    id: 'amazon-share-2025',
    screen: '부록',
    also: ['S08'],
    label: '미주 매출 중 Amazon 비중 (2025년)',
    shown: '91.0%',
    target: 91.0,
    dp: 1,
    unit: '%',
    inputs: { amz: V.amz25, ret: V.ret25 },
    expr: 'amz / (amz + ret) * 100',
    text: '{=amz/100:2} ÷ {=(amz+ret)/100:2}',
    source: `${locText('q3cust')} (2025년 열) · 백만 원`,
  },
  {
    id: 'amazon-share-2024',
    screen: '부록',
    also: [],
    label: '미주 매출 중 Amazon 비중 (2024년)',
    shown: '92.7%',
    target: 92.7,
    dp: 1,
    unit: '%',
    inputs: { amz: V.amz24, ret: V.ret24 },
    expr: 'amz / (amz + ret) * 100',
    text: '{=amz/100:2} ÷ {=(amz+ret)/100:2}',
    source: `${locText('q3cust')} (2024년 열) · 백만 원`,
  },
  {
    id: 'utilization-2023',
    screen: '부록',
    also: [],
    label: '공장 가동률 (2023년)',
    shown: '32.5%',
    target: 32.5,
    dp: 1,
    unit: '%',
    inputs: { prod: V.prod23, cap: V.cap },
    expr: 'prod / cap * 100',
    text: '{=prod/10:1} ÷ {=cap/10:1}',
    source: `${locText('arprod')} · 천 개`,
    note: '원문 표에는 32.50%로 적혀 있지만 같은 표의 생산실적 ÷ 생산능력은 32.51%다. 화면에는 둘 다와 맞는 32.5%로 적었다.',
  },
  {
    id: 'utilization-2024',
    screen: '부록',
    also: [],
    label: '공장 가동률 (2024년)',
    shown: '31.1%',
    target: 31.1,
    dp: 1,
    unit: '%',
    inputs: { prod: V.prod24, cap: V.cap },
    expr: 'prod / cap * 100',
    text: '{=prod/10:1} ÷ {=cap/10:1}',
    source: `${locText('arprod')} · 천 개`,
    note: '원문 표에는 31.10%로 적혀 있지만 같은 표의 생산실적 ÷ 생산능력은 31.11%다. 화면에는 둘 다와 맞는 31.1%로 적었다.',
  },
  {
    id: 'utilization-2026',
    screen: '부록',
    also: [],
    label: '공장 가동률 (2026년 1~3분기)',
    shown: '50.9%',
    target: 50.9,
    dp: 1,
    unit: '%',
    inputs: { prod: V.prod26, cap: V.cap26 },
    expr: 'prod / cap * 100',
    text: '{=prod/10:1} ÷ {=cap/10:1}',
    source: `${locText('q3cap')} · 천 개`,
    note: '원문 표에는 50.89%로 적혀 있지만 같은 표의 생산실적 ÷ 생산능력은 50.90%다. 화면의 50.9%는 둘 다와 맞는다. 원문의 1~3분기 생산능력 17,496천 개는 연간 23,328천 개의 9/12다.',
  },
  {
    id: 'dalba-growth-floor',
    screen: '부록',
    also: [],
    label: '달바글로벌 매출 성장률 (2024년 · 2025년)',
    shown: '매년 50% 이상',
    target: 50,
    dp: 1,
    unit: '%',
    cmp: 'gte',
    inputs: { y23: V.dalba23, y24: V.dalba24, y25: V.dalba25 },
    expr: '(MIN(y24 / 100 / y23, y25 / y24) - 1) * 100',
    text: '{=y24/100:0} ÷ {y23} − 1 과 {=y25/100:0} ÷ {=y24/100:0} − 1 중 작은 값',
    textCheck: false,
    source: `${locText('dq3rev')} (2025년·2024년 열) · 백만 원 · 2023년 값은 달바글로벌 사업보고서(2025.12)`,
    alts: [() => `2024년 +${num((V.dalba24.v / 100 / V.dalba23.v - 1) * 100, 1)}%, 2025년 +${num((V.dalba25.v / V.dalba24.v - 1) * 100, 1)}%다.`],
  },
  {
    id: 'market-size-krw',
    screen: '부록',
    also: [],
    label: '미국 헤어·두피케어 시장 규모 원화 환산',
    shown: '17.3조 원',
    target: 17.3,
    dp: 1,
    unit: '조 원',
    inputs: { usd: V.marketUsd, fx: V.fx },
    expr: 'usd * fx / 10000',
    text: '{usd}억 달러 × {fx}원',
    textScale: 1 / 10000,
    source: `${WEB.gvr.title} ${WEB.gvr.sec} · 환율 1달러 = 1,315.2원 (2026.12.08)`,
    note: '시장 규모는 발행처 페이지의 요약표 값(2025년 13,170.4백만 달러)이다. 원화 환산은 발표의 환율 가정을 적용했다.',
  },
];

// ───────────────────────── 계산과 판정 ─────────────────────────
const RESULT = { OK: '일치', NG: '불일치', CHECK: '확인 필요' };
const UNIT_SCALE = { '%': 100, '%p': 100 };

function judge(row) {
  const keys = Object.keys(row.inputs);
  const ins = keys.map((key) => row.inputs[key]);
  const missing = ins.some((i) => i.v === null);
  const fmt = (v) => (row.fmt ? row.fmt(v) : `${signed(v, row.dp)}${row.unit}`);
  const out = {
    keys,
    formula: missing ? row.text : renderText(row.text, row.inputs),
    xl: excelExpr(row.expr, keys),
    recalc: '계산 불가',
    value: null,
    lo: null,
    hi: null,
    notes: [],
  };
  if (row.caveat) out.notes.push(row.caveat);
  if (row.note) out.notes.push(row.note);

  if (missing) {
    out.result = RESULT.CHECK;
    if (!row.note) throw new Error(`${row.id}: 입력값이 없는 행은 note 가 필요하다`);
    return out;
  }

  const vals = Object.fromEntries(keys.map((key) => [key, row.inputs[key].v]));
  const value = evalExpr(row.expr, vals);
  const rounded = roundTo(value, row.dp);
  out.value = value;
  out.recalc = fmt(rounded);

  // 읽기용 식이 실제 계산과 같은 값을 내는지 확인한다
  if (row.textCheck !== false) {
    const scale = row.textScale ?? UNIT_SCALE[row.unit] ?? 1;
    const fromText = roundTo(evalText(out.formula) * scale, row.dp);
    if (!same(fromText, rounded)) throw new Error(`${row.id}: 읽기용 식 "${out.formula}" 의 값(${fromText})이 계산값(${rounded})과 다르다`);
  }

  // 반올림된 입력값이 있으면, 반올림 전 값의 범위에서 결과가 어디까지 움직이는지 계산한다
  const rIdx = keys.map((key, i) => (row.inputs[key].r ? i : -1)).filter((i) => i >= 0);
  let lo = value;
  let hi = value;
  for (let mask = 0; mask < 1 << rIdx.length; mask += 1) {
    const corner = { ...vals };
    rIdx.forEach((i, bit) => {
      const half = row.inputs[keys[i]].r / 2;
      corner[keys[i]] += mask & (1 << bit) ? half : -half;
    });
    const v = evalExpr(row.expr, corner);
    lo = Math.min(lo, v);
    hi = Math.max(hi, v);
  }
  out.lo = lo;
  out.hi = hi;

  const match = row.cmp === 'gte' ? value >= row.target : same(rounded, row.target);
  // 화면 수치로 반올림될 수 있는 값의 구간 [target − h, target + h) 이 [lo, hi] 와 겹치면 "반올림 범위 안"
  const h = 0.5 * 10 ** -row.dp;
  const inRange = rIdx.length > 0 && lo <= row.target + h + 1e-9 && hi >= row.target - h - 1e-9;
  if (row.caveat) out.result = RESULT.CHECK;
  else if (match) out.result = RESULT.OK;
  else if (inRange) out.result = RESULT.CHECK;
  else out.result = RESULT.NG;

  if (!match && !row.cmp) {
    const diffUnit = row.unit === '%' ? '%p' : row.unit;
    const diff = roundTo(rounded - row.target, Math.max(row.dp, 0));
    const diffText = row.fmt ? row.fmt(Math.abs(diff)) : `${num(Math.abs(diff), row.dp)}${diffUnit}`;
    out.notes.push(`다시 계산한 값(${out.recalc})이 화면 표기(${row.shown})보다 ${diffText} ${diff > 0 ? '크다' : '작다'}.`);
    if (inRange && !row.caveat) {
      const wide = (v) => `${signed(v, Math.max(row.dp, 0) + 1)}${row.unit}`;
      out.notes.push(`입력값이 반올림된 수치라 결과가 ${wide(lo)}~${wide(hi)} 사이로만 확인된다(화면 표기는 이 범위 안). 반올림 전 값이 있어야 일치 여부를 정할 수 있다.`);
    }
  }
  if (row.onScreen) {
    const v = roundTo(evalExpr(row.onScreen.expr, {}), row.dp);
    if (!same(v, row.target)) out.notes.push(`화면에 함께 적힌 ${row.onScreen.label}(반올림된 값)으로 계산하면 ${fmt(v)}가 나온다. 원문 값으로 계산해야 화면과 같다.`);
  }
  for (const alt of row.alts ?? []) out.notes.push(alt());
  if (row.fix) out.notes.push(row.fix);
  return out;
}

/** 원문 대조 칸: 입력값을 어디서 확인했는지 */
function verifyText(row) {
  const ins = Object.values(row.inputs);
  const locs = [...new Set(ins.filter((i) => i.kind === 'dart').map((i) => i.loc))];
  const webs = [...new Set(ins.filter((i) => i.kind === 'web').map((i) => i.web))];
  const unverified = ins.some((i) => i.kind === 'deck');
  const hasFx = ins.some((i) => i.kind === 'fx');
  if (webs.length && !locs.length && !unverified) return `원문 대조: ${webs.map((k) => `${WEB[k].title} ${WEB[k].sec}`).join(' · ')}`;
  const where = locs.map((l) => `${locText(l)} [접수번호 ${DOC[LOC[l].doc].rcp}]`).join(' · ');
  if (locs.length && !unverified) return `DART 원문 대조: ${where}`;
  if (locs.length) return `일부만 대조: ${where} · 나머지 값은 사람 확인 필요`;
  if (unverified) return '사람 확인 필요';
  if (hasFx) return '사람 확인 필요 (환율 기준일) · 금액은 팀 가정';
  return '해당 없음 (팀이 정한 값으로 한 계산)';
}

const isVerified = (v) => /^(DART )?원문 대조/.test(v);
const inputList = (row) =>
  Object.values(row.inputs)
    .map((i) => `${i.label} = ${i.v === null ? '자료에 없음' : `${showInput(i)}${i.u}`}`)
    .join('; ');

for (const row of ROWS) if (row.headline) row.also = [...(row.also ?? []), 'S12'];

const computed = ROWS.map((row) => {
  const j = judge(row);
  const note = row.headline && j.result === RESULT.OK ? '' : j.notes.join(' ');
  return { row, j, note, verify: verifyText(row), inputsText: inputList(row) };
});

// ───────────────────────── 검사 ─────────────────────────
{
  const ids = new Set();
  for (const { row, j, note } of computed) {
    if (!/^[a-z0-9]+(-[a-z0-9]+)*$/.test(row.id)) throw new Error(`id 는 kebab-case 여야 한다: ${row.id}`);
    if (ids.has(row.id)) throw new Error(`id 중복: ${row.id}`);
    ids.add(row.id);
    if (!/^(S(0[2-9]|1[0-7])|부록)$/.test(row.screen)) throw new Error(`${row.id}: 화면 번호가 이상하다 (${row.screen})`);
    if (!Object.values(RESULT).includes(j.result)) throw new Error(`${row.id}: 결과 값이 이상하다`);
    if (j.result !== RESULT.OK && !note) throw new Error(`${row.id}: 일치가 아닌 행은 메모가 필요하다`);
  }
  const heads = computed.filter((c) => c.row.headline);
  if (heads.length !== 4) throw new Error(`핵심(headline) 행은 4개여야 한다: 지금 ${heads.length}개`);
}

const count = (r) => computed.filter((c) => c.j.result === r).length;
const summary = { match: count(RESULT.OK), mismatch: count(RESULT.NG), check: count(RESULT.CHECK), total: computed.length };
if (summary.match + summary.mismatch + summary.check !== summary.total) throw new Error('요약 합계가 맞지 않는다');

const today = new Date();
const generatedAt = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, '0')}-${String(today.getDate()).padStart(2, '0')}`;

// ───────────────────────── 1. calc.json ─────────────────────────
const json = {
  generatedAt,
  summary,
  rows: computed.map(({ row, j, note }) => ({
    id: row.id,
    screen: row.screen,
    label: row.label,
    shown: row.shown,
    formula: j.formula,
    recalc: j.recalc,
    source: row.source,
    result: j.result,
    note,
    headline: Boolean(row.headline),
  })),
};
mkdirSync(dirname(OUT_JSON), { recursive: true });
writeFileSync(OUT_JSON, `${JSON.stringify(json, null, 2)}\n`);

// ───────────────────────── 2. calc.csv ─────────────────────────
mkdirSync(OUT_DIR, { recursive: true });
const csvCell = (s) => `"${String(s).replace(/"/g, '""')}"`;
const csvHead = ['화면', '수치', '화면 표기', '다시 계산한 식', '입력값', '다시 계산한 값', '결과', '출처', '원문 대조', '같은 수치가 나오는 다른 화면', '메모', 'S12 핵심 4건', 'id'];
const csvRows = computed.map(({ row, j, note, verify, inputsText }) => [
  row.screen,
  row.label,
  row.shown,
  j.formula,
  inputsText,
  j.recalc,
  j.result,
  row.source,
  verify,
  (row.also ?? []).join(' · '),
  note,
  row.headline ? '예' : '',
  row.id,
]);
writeFileSync(join(OUT_DIR, 'calc.csv'), `﻿${[csvHead, ...csvRows].map((r) => r.map(csvCell).join(',')).join('\r\n')}\r\n`);

// ───────────────────────── 3. index.html ─────────────────────────
const SCREENS = [
  ['S02', '결론 한 장'],
  ['S03', '왜 미국, 왜 로즈마리인가'],
  ['S04', '미주는 실제로 크게 성장했다'],
  ['S05', '그런데 남지 않는다'],
  ['S06', '왜 이 문제를 골랐나'],
  ['S07', '검증 ① 전사: 광고비를 써야 매출이 움직인다'],
  ['S08', '검증 ② 미국: 채널 쏠림과 광고 효율 하락'],
  ['S09', '검증 ③④ 운영의 부재가 재무 과부하로'],
  ['S10', '근거 종합'],
  ['S11', '역량은 있다 — 문제는 통로다'],
  ['S12', '핵심 수치 검증'],
  ['S13', '대안 비교'],
  ['S14', '벤치마킹: 무엇이 통했나'],
  ['S15', '선택한 전략: 병이 채널이 된다'],
  ['S16', '실행 로드맵과 핵심 가정'],
  ['S17', '기대효과와 위험 관리'],
  ['부록', '질의응답용 화면'],
];
const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const badge = (r) => `<span class="badge ${r === RESULT.OK ? 'ok' : r === RESULT.NG ? 'ng' : 'ck'}">${r}</span>`;

const sections = SCREENS.map(([sid, title]) => {
  const own = computed.filter((c) => c.row.screen === sid);
  const again = computed.filter((c) => (c.row.also ?? []).includes(sid) && c.row.screen !== sid);
  if (!own.length && !again.length) return '';
  const againLine = again.length
    ? `<p class="again">${own.length ? '이 화면에 다시 나오는 수치' : '이 화면의 수치는 모두 다른 화면에서 계산했다'}: ${again
        .map((c) => `<a href="#${c.row.id}">${esc(c.row.label)} ${esc(c.row.shown)}</a> <span class="at">(${c.row.screen})</span>`)
        .join(' · ')}</p>`
    : '';
  const table = own.length
    ? `<div class="scroll"><table>
<thead><tr><th>수치</th><th>화면 표기</th><th>다시 계산</th><th>결과</th><th>출처와 원문 대조</th><th>메모</th></tr></thead>
<tbody>
${own
  .map(
    ({ row, j, note, verify, inputsText }) => `<tr id="${row.id}"${row.headline ? ' class="head"' : ''}>
<td data-th="수치"><b>${esc(row.label)}</b>${row.headline ? '<span class="tag">발표 화면 S12</span>' : ''}</td>
<td data-th="화면 표기" class="n">${esc(row.shown)}</td>
<td data-th="다시 계산"><span class="f">${esc(j.formula)}</span>${j.value === null ? '' : ` <span class="eq">= <b>${esc(j.recalc)}</b></span>`}<details><summary>입력값</summary>${esc(inputsText)}</details></td>
<td data-th="결과">${badge(j.result)}</td>
<td data-th="출처와 원문 대조">${esc(row.source)}<span class="v ${isVerified(verify) ? 'vok' : ''}">${esc(verify)}</span></td>
<td data-th="메모">${esc(note)}</td>
</tr>`,
  )
  .join('\n')}
</tbody></table></div>`
    : '';
  return `<section>
<h2><span class="sid">${sid}</span> ${esc(title)}</h2>
${table}
${againLine}
</section>`;
}).join('\n');

const webList = Object.values(WEB)
  .map((d) => `<li><a href="${esc(d.url)}" rel="noopener">${esc(d.title)}</a> · ${d.seen}<br><span class="secs">${esc(d.sec)}</span></li>`)
  .join('\n');
const docList = Object.values(DOC)
  .map((d) => {
    const secs = Object.values(LOC)
      .filter((l) => DOC[l.doc] === d)
      .map((l) => l.sec);
    return `<li><a href="${dartUrl(d.rcp)}" rel="noopener">${esc(d.title)}</a> · 접수번호 ${d.rcp} · ${d.filed} 제출<br><span class="secs">${esc(secs.join(' / '))}</span></li>`;
  })
  .join('\n');

const verifiedCount = computed.filter((c) => isVerified(c.verify)).length;
const partialCount = computed.filter((c) => c.verify.startsWith('일부')).length;

const html = `<!doctype html>
<html lang="ko">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>아로마티카 발표 — 핵심 수치 재계산표</title>
<style>
:root{--ink:#1f2a24;--sub:#5b6660;--line:#dfe4df;--bg:#f7f8f5;--card:#fff;--ok:#1d6b45;--okbg:#e4f2ea;--ng:#a3271f;--ngbg:#fbe6e3;--ck:#7a5300;--ckbg:#fbf0d3;--accent:#2f5d46}
*{box-sizing:border-box}
html{-webkit-text-size-adjust:100%}
body{margin:0;background:var(--bg);color:var(--ink);font:16px/1.65 -apple-system,BlinkMacSystemFont,"Apple SD Gothic Neo","Malgun Gothic","Noto Sans KR","Segoe UI",sans-serif;word-break:keep-all;overflow-wrap:anywhere}
main{max-width:1180px;margin:0 auto;padding:32px 20px 64px}
h1{font-size:1.7rem;line-height:1.3;margin:0 0 6px;text-wrap:balance}
.lead{color:var(--sub);margin:0 0 22px}
.sum{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:10px;margin:0 0 22px}
.sum div{background:var(--card);border:1px solid var(--line);border-radius:10px;padding:12px 14px}
.sum span{display:block;font-size:.85rem;color:var(--sub)}
.sum b{font-size:1.7rem;font-variant-numeric:tabular-nums;line-height:1.2}
.sum .ok b{color:var(--ok)}.sum .ng b{color:var(--ng)}.sum .ck b{color:var(--ck)}
.box{background:var(--card);border:1px solid var(--line);border-radius:10px;padding:16px 18px;margin:0 0 14px}
.box h2{font-size:1.05rem;margin:0 0 6px;border:0;padding:0}
.box p{margin:0 0 8px}.box p:last-child{margin:0}
.box ul{margin:6px 0 8px;padding-left:1.2em}.box li{margin:0 0 6px}
.secs{font-size:.88rem;color:var(--sub)}
.dl a{display:inline-block;margin:0 8px 6px 0;padding:7px 14px;border:1px solid var(--accent);border-radius:8px;color:var(--accent);text-decoration:none;font-weight:600}
a{color:var(--accent)}
section{margin:30px 0 0}
section h2{font-size:1.15rem;margin:0 0 10px;padding:0 0 6px;border-bottom:2px solid var(--ink)}
.sid{display:inline-block;min-width:3.2em;font-variant-numeric:tabular-nums}
.scroll{overflow-x:auto;background:var(--card);border:1px solid var(--line);border-radius:10px}
table{border-collapse:collapse;width:100%;font-size:.92rem}
th,td{padding:10px 12px;border-bottom:1px solid var(--line);text-align:left;vertical-align:top}
thead th{font-size:.82rem;color:var(--sub);font-weight:600;white-space:nowrap;background:#fbfcfa}
tbody tr:last-child td{border-bottom:0}
td:nth-child(1){min-width:150px}td:nth-child(2){white-space:nowrap}td:nth-child(3){min-width:230px}td:nth-child(5){min-width:200px}td:nth-child(6){min-width:240px}
.n{font-variant-numeric:tabular-nums;font-weight:600}
.f{font-variant-numeric:tabular-nums}
.eq{white-space:nowrap}
tr.head{background:#f4f9f5}
.tag{display:inline-block;margin-left:6px;padding:0 7px;border-radius:99px;background:var(--accent);color:#fff;font-size:.72rem;font-weight:600;vertical-align:middle;white-space:nowrap}
.badge{display:inline-block;padding:2px 9px;border-radius:99px;font-size:.82rem;font-weight:700;white-space:nowrap}
.badge.ok{background:var(--okbg);color:var(--ok)}.badge.ng{background:var(--ngbg);color:var(--ng)}.badge.ck{background:var(--ckbg);color:var(--ck)}
.v{display:block;margin-top:4px;font-size:.84rem;color:var(--ck)}.v.vok{color:var(--ok)}
details{margin-top:4px;font-size:.84rem;color:var(--sub)}summary{cursor:pointer;width:max-content}
.again{font-size:.9rem;color:var(--sub);margin:8px 2px 0}.at{white-space:nowrap}
footer{margin-top:36px;padding-top:14px;border-top:1px solid var(--line);font-size:.86rem;color:var(--sub)}
@media (max-width:760px){
main{padding:22px 14px 48px}h1{font-size:1.4rem}
.sum{grid-template-columns:repeat(2,minmax(0,1fr))}
.scroll{overflow:visible;border:0;background:none}
table,tbody,tr,td{display:block;width:100%}thead{display:none}
tr{background:var(--card);border:1px solid var(--line);border-radius:10px;margin:0 0 10px;padding:6px 0}
tr.head{background:#f4f9f5}
td{border:0;padding:5px 14px;min-width:0!important;white-space:normal!important}
td::before{content:attr(data-th);display:block;font-size:.74rem;color:var(--sub)}
td:empty{display:none}
}
</style>
</head>
<body>
<main>
<h1>아로마티카 발표 — 핵심 수치 재계산표</h1>
<p class="lead">발표 화면에 나오는 수치를 원문 수치로 다시 계산해 맞춰 본 기록이다. 만든 날 ${generatedAt}.</p>

<div class="sum">
<div class="ok"><span>일치</span><b>${summary.match}</b></div>
<div class="ng"><span>불일치</span><b>${summary.mismatch}</b></div>
<div class="ck"><span>확인 필요</span><b>${summary.check}</b></div>
<div><span>전체</span><b>${summary.total}</b></div>
</div>

<div class="box">
<h2>읽는 법</h2>
<p>'화면 표기'는 발표 화면에 적힌 값이고, '다시 계산'은 입력값을 식에 넣어 계산한 값을 화면과 같은 자릿수로 반올림한 것이다. 식에는 읽기 쉽게 억 원 단위로 줄인 숫자를 적었고, 실제 계산에 쓴 원문 값은 '입력값'을 누르면 보인다. <b>일치</b>는 다시 계산한 값이 화면과 같다는 뜻이다. <b>불일치</b>는 입력값이 있는데 다시 계산한 값이 화면과 다르다는 뜻이고, 차이를 메모에 적었다. <b>확인 필요</b>는 입력값이나 기준이 자료에 없거나, 반올림된 값으로만 계산할 수 있어 반올림 전 값이 더 필요하거나, 계산은 되지만 어떤 식으로 만든 수치인지 팀이 확정해야 하는 경우다. 보고서의 문장이나 표에서 그대로 옮겨 적은 수치(설문 응답 비율, 인기도 지수 증가율 등)는 다시 계산할 것이 없어, 원문에 그 값이 적혀 있는지를 확인해 적었다. 행사 실적처럼 계산표에 넣지 않은 인용 수치도 있다. 화면 번호는 그 수치를 근거와 함께 처음 내놓는 화면이고, 같은 수치가 다시 나오는 화면은 각 화면 아래에 적었다.</p>
</div>

<div class="box">
<h2>원문 대조</h2>
<p>${CHECK_DATE}에 금융감독원 전자공시(DART)에서 아래 보고서의 해당 목차를 열어 입력값을 원문 숫자와 맞춰 보았다. 공시가 아닌 자료 두 건은 발행처가 공개한 원문을 열어 확인했다. 전체 ${summary.total}건 가운데 ${verifiedCount}건은 입력값을 모두 원문에서 확인했고, ${partialCount}건은 일부만 확인했다.</p>
<ul>
${docList}
${webList}
</ul>
<p>${
  HUMAN_RECHECKED
    ? '원문 대조는 팀원이 같은 위치를 다시 열어 확인했다.'
    : '이 대조는 계산표를 만들면서 AI 도구로 했다. 발표 전에 팀원이 같은 위치를 열어 한 번 더 확인한다.'
} '원문 대조' 칸이 <b>사람 확인 필요</b>인 항목은 원문을 열어 보지 못한 것이다: 2023년 수치, 아베다 판매가, 시장조사 자료, 환율 기준일.</p>
</div>

<div class="box dl">
<h2>내려받기</h2>
<p><a href="calc.xlsx">calc.xlsx (수식이 살아 있는 엑셀)</a><a href="calc.csv">calc.csv</a></p>
<p>엑셀 파일은 입력값을 고치면 다시 계산한 값과 결과가 따라 바뀐다. 이 페이지와 두 파일은 모두 계산 스크립트 scripts/calc.mjs 하나에서 만들어진다.</p>
</div>

${sections}

<footer>
<p>아로마티카 기업분석 팀 발표 자료의 부속 계산표. 수업 발표용이며 아로마티카 공식 자료가 아니다.</p>
</footer>
</main>
</body>
</html>
`;
writeFileSync(join(OUT_DIR, 'index.html'), html);

// ───────────────────────── 4. calc.xlsx ─────────────────────────
const xlsxData = {
  generatedAt,
  summary,
  docs: [
    ...Object.values(DOC).map((d) => ({
      title: d.title,
      rcp: d.rcp,
      filed: d.filed,
      url: dartUrl(d.rcp),
      sections: Object.values(LOC)
        .filter((l) => DOC[l.doc] === d)
        .map((l) => l.sec),
    })),
    ...Object.values(WEB).map((d) => ({ title: d.title, rcp: '', filed: d.seen, url: d.url, sections: [d.sec] })),
  ],
  checkNote: HUMAN_RECHECKED ? '원문 대조는 팀원이 같은 위치를 다시 열어 확인했다.' : `원문 대조는 ${CHECK_DATE}에 AI 도구로 했다. 발표 전에 팀원이 같은 위치를 열어 한 번 더 확인한다.`,
  rows: computed.map(({ row, j, note, verify }) => ({
    id: row.id,
    screen: row.screen,
    label: row.label,
    shown: row.shown,
    formula: j.formula,
    inputs: j.keys.map((key) => {
      const i = row.inputs[key];
      return { label: `${i.label}${i.u ? ` (${i.u})` : ''}`, value: i.v, half: i.r ? i.r / 2 : 0 };
    }),
    xl: j.xl,
    target: row.target,
    dp: row.dp,
    bin: 0.5 * 10 ** -row.dp,
    cmp: row.cmp ?? 'eq',
    caveat: row.caveat ? '식·기준 확인 필요' : '',
    value: j.value,
    recalc: j.recalc,
    result: j.result,
    source: row.source,
    verify,
    also: (row.also ?? []).join(' · '),
    note,
    headline: Boolean(row.headline),
  })),
};
try {
  const log = execFileSync(PYTHON, [join(ROOT, 'scripts/calc_xlsx.py'), join(OUT_DIR, 'calc.xlsx')], { input: JSON.stringify(xlsxData), encoding: 'utf8' });
  if (log.trim()) console.log(log.trim());
} catch (e) {
  console.error('calc.xlsx 를 만들지 못했다 (python3 와 openpyxl 이 필요하다).');
  console.error(e.stderr || e.message);
  process.exit(1);
}

// ───────────────────────── 요약 출력 ─────────────────────────
console.log(`재계산표 ${summary.total}건: 일치 ${summary.match} · 불일치 ${summary.mismatch} · 확인 필요 ${summary.check}`);
for (const { row, j } of computed) if (j.result !== RESULT.OK) console.log(`  [${j.result}] ${row.screen} ${row.id}: 화면 ${row.shown} / 다시 계산 ${j.recalc}`);
console.log(`쓴 파일: src/deck/calc.json, public/calc/index.html, public/calc/calc.csv, public/calc/calc.xlsx`);
