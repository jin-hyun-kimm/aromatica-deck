# AROMATICA — 로즈마리 한 방울의 여정

아로마티카 기업 분석 기말 발표(통계컨설팅의이해)용 인터랙티브 웹 프레젠테이션. 기획서는 [SPEC.md](SPEC.md).

## 구성

발표 순서는 **문제 → 근거 → 해결전략 → 결과물 시연 → 한계와 개선** 이다.

| 장 | 화면 | 내용 |
|---|---|---|
| 0 도입 | S01–S02 | 표지, 결론 먼저 |
| 1 문제 | S03–S06 | 왜 미국·로즈마리인가, 성장했지만 남지 않는다, 문제 선정 이유 |
| 2 근거 | S07–S12 | 가설 검증 4단계, 역량, 핵심 수치 재계산 |
| 3 해결전략 | S13–S17 | 대안 비교, 벤치마킹, 전략, 로드맵, 기대효과와 위험 |
| 4 결과물 시연 | S18 | 병의 QR → 체험 페이지(`/refill/`) → 본사 화면(예시 데이터) |
| 5 한계와 개선 | S19–S21 | 한계, Q&A, 자료 출처 |
| 부록 | A-1–A-16 | 질의응답용 상세 화면 (`O` 키 목록에서 바로 연다) |

함께 배포되는 것:

- **체험 페이지** `/refill/` — 병의 QR이 여는 화면. 서버·로그인·개인정보 입력 없이 휴대폰 안에서만 동작한다.
- **계산표** `/calc/` — 화면에 쓴 핵심 수치를 공시의 원 숫자로 다시 계산한 표 (`calc.xlsx` 포함). 페이지는 `scripts/calc.mjs` 가 만들고, 엑셀은 팀원이 수기로 재확인한 파일이다 (수치를 고치면 엑셀도 손으로 고친다).

## 실행

```bash
npm install          # 처음 한 번
npm run dev          # http://localhost:5173 — 개발용
npm run build        # dist/ 생성 (배포·USB용)
npx serve dist       # 와이파이가 안 될 때: dist 폴더를 USB에 담아 이 명령으로 실행
```

| 주소 | 용도 |
|---|---|
| `/` | 발표 화면 |
| `/refill/` | 결과물 체험 페이지 (병의 QR이 여는 주소) |
| `/calc/` | 핵심 수치 계산표 |
| `/?presenter=1` | 발표자 창 (발표 화면에서 `P`를 누르면 열림) |
| `/?check=1` | **발표 전 강의실 PC 점검** — 그래픽 가속·FPS·추천 품질 |
| `/?q=balanced` | 품질 단계 강제 (`high` / `balanced`) |
| `/?projector` | 프로젝터 보정 켜고 시작 |

## 발표 키

| 키 | 동작 |
|---|---|
| `→` `↓` `Space` `Enter` `PageDown`, 화면 클릭 | 다음 (빌드 → 슬라이드) |
| `←` `↑` `Backspace` `PageUp` | 이전 |
| `0`–`5` | 장으로 점프 (0 도입 · 1 문제 · 2 근거 · 3 해결전략 · 4 결과물 시연 · 5 한계와 개선) |
| `6` | 부록 첫 화면 |
| `Home` / `End` | 처음 / 끝 |
| `O` | 전체 화면 목록 (부록 포함 — Q&A 때 화면 바로 찾기). `Esc`로 닫기 |
| `P` | 발표자 창 열기 (노트·타이머·다음 슬라이드) |
| `B` 또는 `.` | 블랙 스크린 |
| `F` | 전체화면 |
| `Q` | 품질 HIGH ↔ BALANCED |
| `J` | 프로젝터 보정 (어두운 부분 밝게) |
| `Shift+H` | 출처 띠 옆의 "확인 필요" 표시 숨김 / 다시 보이기 |
| `Shift+D` | 원본 제품 사진 대조 (개발용) |

---

## 내용 바꾸는 법

### 1. 텍스트·숫자 — `src/deck/slides.ts` 한 파일

- **장 정보**: 파일 위쪽 `chapters` 배열 → 제목, 영문 부제
- **화면**: `slides` 배열의 각 항목 → `title`, `props`(화면 내용), `notes`(발표자 창 대본), `source`(화면 아래 출처 띠), `check`(아직 확인이 안 된 점 — 출처 띠 옆에 "확인 필요"로 표시)
- 규칙
  - `'**강조**'` = 강조색으로 표시, `'\n'` = 줄바꿈
  - `notes`는 빈 줄로 문단을 나눈다. **문단 수 = `builds` + 1** (첫 문단은 화면에 들어왔을 때, 그다음부터 클릭 한 번에 한 문단)
  - 달러 금액은 화면에 원화로만 적는다. 환산은 `src/deck/money.ts`의 환율 하나를 쓴다.
  - 바깥 주소(체험 페이지·계산표·코드)는 `src/deck/links.ts` 한 곳에서 관리한다.

### 1-1. 숫자를 바꿨다면 — 계산표도 같이

화면의 핵심 수치는 `scripts/calc.mjs`가 공시의 원 숫자로 다시 계산해 `일치 / 불일치 / 확인 필요`로 판정한다. S12 화면이 그 결과(`src/deck/calc.json`)를 읽는다.

```bash
npm run calc    # src/deck/calc.json, public/calc/index.html 다시 만들기
```

화면 수치를 고쳤으면 `calc.mjs`의 `ROWS`에서 그 행의 `shown`·`target`을 같이 고치고 다시 돌린다. 원문 대조를 사람이 다시 마쳤으면 `HUMAN_RECHECKED`를 `true`로 바꾼다.

### 2. 슬라이드 추가·삭제·순서 변경

`slides` 배열에서 항목을 복사·삭제·이동하면 끝입니다. 진행바·슬라이드 번호·오버뷰·발표자 창이 전부 이 배열을 따라갑니다.
- `id`는 겹치지 않게 (본문 `'S22'`, 부록 `'A-17'` 등). `chapter`가 6이면 부록이다.
- `template` = 화면 모양 (아래 표), `builds` = 클릭 단계 수, `scene`/`shot` = 뒤의 3D 장면과 카메라 위치
- `dim` (0~1) = 3D 배경을 얼마나 어둡게 덮을지 (글자가 많을수록 크게)

| template | 모양 | 빌드 |
|---|---|---|
| `Title` | 메인 타이틀 / `variant:'qa'` Q&A | 1 |
| `ChapterCover` | 챕터 표지 / `variant:'toc'` 목차 | 0 / 4 |
| `KPIGrid` | 벤토 카드 (`cells`: kpi·chart·image·photo·gauge·ph·strategy) | 칸마다 `n` |
| `LineChart` `BarChart` `StackedShare` `ComboChart` | 차트 + 해석 카드 | 2~3 |
| `ReviewCards` | 리뷰 카드 + 키워드 빈도 | 3 |
| `Flow` | 잎맥 공급망 4단계 | 4 |
| `MapCallouts` | 미국 도트 지도 + 채널 카드 | 3 |
| `Timeline` | 가로 연혁 (`items[].n`으로 단계) | 3 |
| `Comparison` | 3사 비교표 | 3 |
| `Bottleneck` | 병목 핵심 장면 | 4 |
| `KeyMessage` | 핵심 문장 / `list` 있으면 3개 카드 | 1 / 3 |
| `BrandCase` | 경쟁사 사례 (`brand: 'aveda' \| 'dalba'`) | 3 |
| `FinancialTable` | 재무제표 요약표 | 2 |
| `RatioDashboard` | 재무비율 4그룹 | 4 |
| `Waterfall` | 이익 구조 폭포 차트 (`steps[].n`으로 단계) | 4 |
| `Framework` | `variant: 'forces'` 5 Forces / `'swot'` / `'grid'` 자유 칸 | 칸 수 |
| `Sources` | 출처 (이미지 출처는 `src/assets/manifest.ts`의 `IMAGE_SOURCES`) | 0 |
| `Verdict` | 결론 먼저: 문제·원인·제안·목표 네 줄 + 발표 순서 | 3 |
| `Matrix` | 기준별 비교표 (`plain: true`면 머리글을 작은 본문체로) | 1 |
| `Verify` | 핵심 수치 재계산 결과 (`calc.json`을 읽는다) | 1 |
| `Bench2` | 벤치마킹 두 브랜드 카드 | 2 |
| `O2O` `Roadmap` `Targets` | 전략 구조 / 로드맵과 가정 / 목표 지표와 위험 | 2 |
| `Demo` | 결과물 시연: 병의 QR → 평면 QR → 휴대폰 자동 재생 → 본사 화면 | 3 |
| `Limits` | 한계와 다음에 할 일 | 1 |

### 3. 이미지 바꾸기

1. 원본을 `assets/`에 넣는다 (원본은 수정하지 않음)
2. `scripts/prepare-assets.mjs`의 `main()`에서 해당 줄의 파일 이름을 바꾸고 `npm run prepare-assets`
3. 경로는 `src/assets/manifest.ts`의 `IMG` 한 곳에서 관리

### 4. 색·글꼴

- 색: `src/styles/tokens.css` (강조 연두 `--accent`, 브랜드 색 `--c-aveda` / `--c-dalba` 등)
- 템플릿 배치(위치·크기): `src/styles/templates.css`

---

## 3D · 프리렌더

- 실시간 3D: `src/world/` (장면 `scenes.tsx`, 카메라 `cameraShots.ts`, 병 `objects/Bottle.tsx`)
- 병(로즈마리 루트 인핸서 100ml) 모양은 공식 사진을 실측해 손으로 적은 `objects/bottleProfile.ts` — 자동 생성이 아니므로 `prepare-assets`가 덮어쓰지 않는다
- 여러 제품을 함께 보여줄 때는 `ProductLineup`(`src/overlay/components/ui.tsx`) — 순서·이름은 `src/assets/manifest.ts`의 `LINEUP`
- **Blender 프리렌더 (선택)**: 학교 PC가 느릴 때 대비용. 같은 병·라벨·카메라로 렌더한다.
  ```bash
  npm run render -- --shot hero --preview      # 정면 스틸로 룩 확인 (960×540, 약 10초)
  npm run render -- --shot squeeze --preview   # 인트로→1 짜기 연출 (53프레임)
  npm run render -- --shot squeeze             # 본 렌더 1920×1080
  npm run frames -- squeeze                    # → public/assets/frames/squeeze (있으면 자동 재생)
  npm run frames -- squeeze --remove           # 빼기 = 실시간 3D 연출로 되돌리기
  ```
  라벨 이미지(`scripts/blender/label.png`)는 개발 서버 콘솔에서 `__labelPNG()`로 다시 뽑을 수 있다.

## 배포 (GitHub Pages)

1. GitHub에 새 레포를 만들고 이 폴더를 push (`main` 브랜치)
   ```bash
   git init && git add . && git commit -m "init"
   git branch -M main
   git remote add origin https://github.com/<계정>/<레포>.git
   git push -u origin main
   ```
2. 레포 **Settings → Pages → Source** 를 **GitHub Actions** 로 선택
3. 이후 `main`에 push할 때마다 `.github/workflows/deploy.yml`이 빌드·배포 → `https://<계정>.github.io/<레포>/`
   (`vite.config.ts`의 `base: './'` 덕분에 레포 이름과 무관하게 동작)

`public/assets/`(전처리된 이미지)와 `src/world/objects/bottleProfile.ts`, `src/assets/usDots.json`은 **커밋해야 합니다** (배포 서버는 `assets/` 원본 전처리를 다시 하지 않음).

## 발표 전날 체크리스트

1. 강의실 PC·프로젝터에서 `/?check=1` → 추천 품질 확인 (`BALANCED`면 주소에 `?q=balanced`)
2. "하드웨어 가속 꺼짐"이 나오면 Chrome 설정 → 시스템 → 그래픽 가속 사용 켜기
3. 프로젝터에서 어두우면 `J`
4. `P`로 발표자 창 → 노트북 화면으로 이동, 발표 화면은 프로젝터에서 `F`
5. 와이파이 대비: `npm run build` 후 `dist/`를 USB에
