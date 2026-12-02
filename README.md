# AROMATICA — 로즈마리 한 방울의 여정

통계 캡스톤 기말 발표(아로마티카 기업 분석)용 인터랙티브 웹 프레젠테이션. 기획서는 [SPEC.md](SPEC.md).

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
| `/?presenter=1` | 발표자 창 (발표 화면에서 `P`를 누르면 열림) |
| `/?check=1` | **발표 전 강의실 PC 점검** — 그래픽 가속·FPS·추천 품질 |
| `/?q=balanced` | 품질 단계 강제 (`high` / `balanced`) |
| `/?projector` | 프로젝터 보정 켜고 시작 |

## 발표 키

| 키 | 동작 |
|---|---|
| `→` `↓` `Space` `Enter` `PageDown`, 화면 클릭 | 다음 (빌드 → 슬라이드) |
| `←` `↑` `Backspace` `PageUp` | 이전 |
| `0`–`5` | 챕터로 점프 (0 인트로, 5 아웃트로) |
| `Home` / `End` | 처음 / 끝 |
| `O` | 오버뷰 (Q&A 때 슬라이드 바로 찾기). `Esc`로 닫기 |
| `P` | 발표자 창 열기 (노트·타이머·다음 슬라이드) |
| `B` 또는 `.` | 블랙 스크린 |
| `F` | 전체화면 |
| `Q` | 품질 HIGH ↔ BALANCED |
| `J` | 프로젝터 보정 (어두운 부분 밝게) |
| `Shift+H` | "내용 들어갈 자리" 테두리 숨김 (완성본 미리보기) |
| `Shift+D` | 원본 제품 사진 대조 (개발용) |

---

## 내용 바꾸는 법 (회의 후 여기만 고치면 됩니다)

### 1. 텍스트·숫자 — `src/deck/slides.ts` 한 파일

- **챕터 정보**: 파일 위쪽 `chapters` 배열 → 제목, 영문 부제, **발표자 이름**, 질문 한 줄, 마키 키워드
- **슬라이드**: `slides` 배열의 각 항목 → `title`, `notes`(발표자 창에 크게 표시), `props`(템플릿 내용)
- 규칙
  - `'[ ... ]'` 처럼 대괄호로 감싼 문장 = 아직 안 채운 자리 (회색 이탤릭). **대괄호를 지우면 정식 텍스트**가 됩니다.
  - `'**강조**'` = 강조색(연두)으로 표시, `'\n'` = 줄바꿈
  - 차트 숫자는 지금 전부 **예시 데이터**입니다. 실제 값으로 바꾼 뒤 배지를 없애려면 `ExBadge`를 지우거나 `Shift+H`로 숨기세요.
  - `later: true` = 재무·기업 분석 자리 ("회의 후 결정" 태그). 내용을 채우면 `later`를 지우세요.

예) 2-2 재무 현황 표의 숫자 바꾸기:
```ts
rows: [
  { label: '매출액', values: [390, 446, 511, 588, 684], strong: true },  // ← 숫자만 교체
  ...
],
highlight: { row: 3, col: 4, note: '판관비 증가율이 매출 증가율을 앞섬' }, // 강조할 칸 (0부터 셈)
```

### 2. 슬라이드 추가·삭제·순서 변경

`slides` 배열에서 항목을 복사·삭제·이동하면 끝입니다. 진행바·슬라이드 번호·오버뷰·발표자 창이 전부 이 배열을 따라갑니다.
- `id`는 겹치지 않게 (`'2-8'` 등)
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
