# BUILD_REPORT.md — Animal Merge 2048

생성일: 2026-04-04  
실행 모델: Claude Sonnet 4.6  
작업 디렉토리: `C:\workspace\2048\animal-merge`

---

## 1. 실행 요약

| 항목 | 결과 |
|---|---|
| 실행 방식 | 싱글 커맨드 자율 완료 (CLAUDE.md 지시에 따라) |
| 총 커밋 수 | 2개 (`chore: project bootstrap`, `feat: Animal Merge 2048 complete implementation`) |
| 생성된 소스 파일 수 | 16개 (src/ 하위 신규 작성 기준) |
| 전체 테스트 수 | 63개 (4개 파일) |
| 테스트 결과 | **63/63 PASS** |
| 빌드 결과 | **성공** (에러 0) |
| 자체 수정 횟수 | 1회 (Tile.jsx 슬라이드 애니메이션) |
| 서브에이전트 위임 횟수 | 3회 (reviewer, test-gen, integrator) |
| test-analyzer 위임 횟수 | 0회 (테스트 최초 실행에서 전원 통과) |

---

## 2. 단계별 작업 로그

### Step 1 — 프로젝트 부트스트랩

**수행 작업:**
- `npm create vite@latest animal-merge -- --template react`로 React + Vite 프로젝트 생성
- `npm install zustand howler` / `npm install -D tailwindcss @tailwindcss/vite vitest @testing-library/jest-dom jsdom` 패키지 설치
- `src/game`, `src/store`, `src/components`, `src/hooks`, `src/sound`, `src/__tests__`, `public/sounds` 디렉토리 생성
- `vite.config.js` — `@tailwindcss/vite` 플러그인 추가, Vitest `jsdom` 환경 설정
- `src/test-setup.js` — `@testing-library/jest-dom` import
- `src/App.css` — 기존 템플릿 CSS를 제거하고 `@import "tailwindcss"` + 3종 keyframe 정의
- `package.json` — `"test": "vitest run"`, `"test:watch": "vitest"` 스크립트 추가
- `index.html` — viewport 메타 태그를 모바일 최적화 버전으로 교체
- `src/game/constants.js` — `SIZE=4`, `GAP=8`, `TILE_PX=82`, `BOARD_PX`, `SLIDE_MS=120`, `POP_MS=200`
- `git init && git add -A && git commit -m "chore: project bootstrap"`

**판단 사항:**
- Tailwind v4는 `tailwind.config.js` 없이 `@import "tailwindcss"` 한 줄로 동작함을 확인하고 그대로 진행
- Vite 기본 템플릿의 `index.css`는 유지하되 `main.jsx`에서 import를 제거하는 방식 선택 (파일 삭제보다 안전)

---

### Step 2 — game/ 로직 구현

**수행 작업:**

**`src/game/animals.js`**
- `ANIMALS` 배열 8개 tier 정의 (돼지~유니콘, threshold: 6/12/24/48/96/192/384/Infinity)
- `getAnimalTier(val)` — `ANIMALS`를 역순 순회하여 tier 결정 (i-1번째 threshold 이상이면 tier i)
- `getAnimal(val)` — `getAnimalTier`로 ANIMALS 항목 반환
- `canMerge(valA, valB)` — `getAnimalTier` 비교

**`src/game/logic.js`**
- `nextId()` — 전역 카운터 (모듈 스코프 변수)
- `randomStartVal()` — `Math.random() < 0.8 ? 3 : 6`
- `buildGrid(tiles)` — 4×4 null 배열에 타일 좌표 매핑
- `slideLine(line)` — 한 줄 왼쪽 정렬 + 합체. 합체 시 `merged=true`, tier 변화 시 `evolved=true`. 합체된 타일은 `i+=2`로 skip하여 재합체 방지
- `doMove(tiles, dir)` — 방향에 따라 행/열 반전 후 `slideLine` 적용, 새 좌표 반영, moved=true 시 빈 칸 중 랜덤 위치에 스폰 타일 추가
- `canMoveAny(tiles)` — 빈 칸 또는 인접 같은 tier 쌍 존재 여부

**판단 사항:**
- `slideLine` 내부에서 `fromR/fromC` 대신 좌표 변환은 `doMove`에서 일괄 처리하는 구조로 관심사 분리
- `moved` 판단 기준: 좌표 변경뿐 아니라 합체(merged)도 moved로 간주 (합체만 발생하고 위치 불변인 경우 처리)
- `nextTileId`를 모듈 레벨 변수로 두어 전역 고유성 보장

---

### Step 3 — reviewer 에이전트 위임

**결과: PASS**

reviewer 에이전트(Explore 타입)가 `animals.js`와 `logic.js` 전체를 검토.  
모든 명세(ANIMALS 배열 정확성, 함수 시그니처, 타일 객체 구조, React import 없음, 사이드이펙트 없음) 충족 확인.  
수정 없이 즉시 다음 단계 진행.

---

### Step 4 — sound/ + store/ 구현

**수행 작업:**

**`src/sound/sfx.js`**
- 5개 함수(`slide/merge/evolve/spawn/gameOver`) 기본값 `noop`으로 초기화
- `init()` 함수: `typeof window === 'undefined'` 또는 `AudioContext` 미지원 환경에서 early return
- `import('howler')` dynamic import로 lazy 로딩, 각 사운드 `try-catch`로 실패 시 noop 유지

**`src/store/gameStore.js`**
- `zustand`의 `create()` 사용, 단일 스토어
- `createInitialTiles()` — 중복 없는 랜덤 2칸에 돼지 타일 스폰
- `loadBest()` / `saveBest()` — localStorage try-catch 래퍼
- `move(dir)` — `phase !== 'idle'` 또는 `gameOver`이면 무시. 이동 후 evolved/merged 여부에 따라 sfx 분기 호출. `phase: 'slide'` 전환
- `setPhase(phase)` — 'idle' 전환 시 `canMoveAny` 체크 → false면 `gameOver: true` + `sfx.gameOver()`
- `restart()` — score 초기화, best 유지, 새 타일 2개

**판단 사항:**
- sfx는 `gameStore`에서만 호출하여 컴포넌트 레벨 사운드 호출을 방지
- merged인 타일에서 evolved가 true이면 `sfx.evolve()`, 아니면 `sfx.merge()` — 두 사운드를 동시에 재생하지 않음

---

### Step 5 — components/ + hooks/ 구현

**수행 작업:**

**`src/hooks/useInput.js`**
- `useEffect`로 `window`에 `keydown` 리스너 등록 (ArrowLeft/Right/Up/Down → `onMove`)
- `onPointerDown` / `onPointerUp` 핸들러 반환 — pointer 이벤트로 마우스·터치·펜 통합 처리
- 스와이프 임계값 20px, `Math.abs(dx) vs Math.abs(dy)` 비교로 방향 결정

**`src/components/Tile.jsx`**
- `getAnimal(val)`로 tier별 배경색/테두리/텍스트 색상 적용
- 타일 크기: `clamp(58px, calc((100vw - 5 * 8px) / 4), 82px)` — 모바일~PC 반응형
- `phase === 'slide'`: CSS 커스텀 변수(`--from-x`, `--from-y`, `--slide-ms`)로 keyframe 슬라이드 애니메이션
- `phase === 'pop'/'idle'`: `isNew` → `tile-spawn-anim`, `merged && evolved` → `tile-evolve-anim`, `merged` → `tile-merge-anim`
- `isNew` 타일은 slide 중 `opacity: 0`

**`src/components/Board.jsx`**
- `useEffect`로 phase 상태머신 타이머 관리: slide→pop(SLIDE_MS), pop→idle(POP_MS)
- `touch-action: none` Board div에만 적용
- 4×4 빈 셀 배경 + 타일 레이어 분리

**`src/components/Header.jsx`**
- SCORE / BEST 표시, "New" 버튼 (restart 호출)

**`src/components/GameOver.jsx`**
- `gameOver === true`일 때만 반투명 오버레이 렌더링

**`src/App.jsx`**
- `useEffect`에서 `init()` 호출로 Howler 사운드 초기화
- `env(safe-area-inset-*)` padding으로 노치/홈바 대응
- `overscroll-behavior: none` body에 적용 (App.css)

---

### Step 6 — test-gen 에이전트 위임

**결과: 63개 테스트 생성, 초회 실행 전원 PASS**

test-gen 에이전트(general-purpose 타입)가 소스 파일 분석 후 4개 테스트 파일 생성:

| 파일 | 테스트 수 |
|---|---|
| `src/__tests__/game/animals.test.js` | 21개 |
| `src/__tests__/game/logic.test.js` | 22개 |
| `src/__tests__/store/gameStore.test.js` | 15개 |
| `src/__tests__/integration.test.js` | 4개 (예외적으로 루트 `__tests__/`에 배치) |

`gameStore.test.js`에는 `vi.mock('../../sound/sfx.js', ...)` 포함.  
`npm test` 최초 실행 결과: **63/63 PASS** — test-analyzer 위임 없이 통과.

---

### Step 7 — integrator 에이전트 위임

**Critical 이슈 1건 발견**

integrator 에이전트(Explore 타입)가 16개 파일 전체 검토.

**Critical:**
- **Tile.jsx 슬라이드 애니메이션 로직 오류** — 원래 구현에서 `phase === 'slide'` 시 타일을 `pos(fromR/fromC)`에 배치했다가 즉시 `pos(r/c)`로 덮어씌워 CSS transition이 실제로 동작하지 않는 문제

**Warning (모두 정상):**
- localStorage best score: try-catch 안전 처리 ✓
- touch-action: 보드 div에만 적용 ✓
- useInput: keyboard + pointer(touch+mouse) 통합 ✓
- sfx noop fallback: AudioContext 체크 존재 ✓
- phase 상태머신: idle→slide→pop→idle 정확 ✓

---

## 3. 서브에이전트 결과 요약

| 에이전트 | 위임 시점 | 판정 | 발견 이슈 |
|---|---|---|---|
| reviewer (Explore) | game/ 구현 직후 | **PASS** | 없음 |
| test-gen (general-purpose) | 전체 구현 후 | **완료** | — (63개 테스트 생성, 초회 전원 통과) |
| test-analyzer | — | **위임 없음** | 테스트 실패 없어 호출 불필요 |
| integrator (Explore) | 빌드 직전 | **Critical 1건** | Tile.jsx 슬라이드 애니메이션 로직 오류 |

---

## 4. 자체 수정 이력

### 수정 1 — Tile.jsx 슬라이드 애니메이션 (integrator Critical 대응)

**원인:**  
초기 구현에서 슬라이드 애니메이션을 CSS `top/left` transition으로 설계했으나, React의 단일 렌더 사이클에서 `fromR/fromC` 위치를 먼저 그린 뒤 `r/c` 위치로 transition하는 것이 불가능했음. 같은 렌더에서 두 값을 모두 설정하므로 브라우저가 transition의 시작점을 인식하지 못함.

**수정 내용:**  
CSS `top/left` transition → **CSS keyframe + CSS 커스텀 변수** 방식으로 전환.

```css
/* App.css에 추가 */
@keyframes tile-slide {
  from { transform: translate(var(--from-x, 0), var(--from-y, 0)); }
  to   { transform: translate(0, 0); }
}
.tile-slide-anim { animation: tile-slide var(--slide-ms, 120ms) ease forwards; }
```

```jsx
// Tile.jsx — phase === 'slide' && 이동한 타일
animationClass = 'tile-slide-anim';
extraStyle = {
  '--from-x': `calc(${dc} * ${tileUnit})`,
  '--from-y': `calc(${dr} * ${tileUnit})`,
  '--slide-ms': `${SLIDE_MS}ms`,
};
```

타일은 항상 `pos(r), pos(c)` (목적지)에 위치하고, keyframe `from`에서 `translate(dc, dr)` 오프셋을 적용해 시각적으로 출발지에서 시작하는 효과를 구현. CSS 커스텀 변수가 동적 값을 keyframe에 주입하므로 별도 useLayoutEffect나 requestAnimationFrame 불필요.

---

## 5. 테스트 결과

**총 63개 / 63개 PASS — 수정 루프 0회**

### animals.test.js (21개)

| 테스트 | 결과 |
|---|---|
| getAnimal: val=0 → 돼지 (tier 0) | PASS |
| getAnimal: val=5 → 돼지 (tier 0) | PASS |
| getAnimal: val=6 → 양 (tier 1) | PASS |
| getAnimal: val=11 → 양 (tier 1) | PASS |
| getAnimal: val=12 → 판다 (tier 2) | PASS |
| getAnimal: val=23 → 판다 (tier 2) | PASS |
| getAnimal: val=24 → 펭귄 (tier 3) | PASS |
| getAnimal: val=47 → 펭귄 (tier 3) | PASS |
| getAnimal: val=48 → 코끼리 (tier 4) | PASS |
| getAnimal: val=95 → 코끼리 (tier 4) | PASS |
| getAnimal: val=96 → 사자 (tier 5) | PASS |
| getAnimal: val=191 → 사자 (tier 5) | PASS |
| getAnimal: val=192 → 드래곤 (tier 6) | PASS |
| getAnimal: val=383 → 드래곤 (tier 6) | PASS |
| getAnimal: val=384 → 유니콘 (tier 7) | PASS |
| canMerge: 같은 tier → true (돼지+돼지) | PASS |
| canMerge: 같은 tier → true (양+양) | PASS |
| canMerge: 같은 tier → true (판다+판다) | PASS |
| canMerge: 다른 tier → false (돼지+양) | PASS |
| canMerge: 다른 tier → false (양+판다) | PASS |
| canMerge: 다른 tier → false (돼지+코끼리) | PASS |

### logic.test.js (22개)

| 테스트 | 결과 |
|---|---|
| buildGrid: 빈 배열 → 4x4 all null | PASS |
| buildGrid: 타일이 올바른 좌표에 배치됨 | PASS |
| buildGrid: 범위 밖 타일은 무시됨 | PASS |
| doMove: left 이동 | PASS |
| doMove: right 이동 | PASS |
| doMove: up 이동 | PASS |
| doMove: down 이동 | PASS |
| doMove: [3,3,3,0] left → [6,3,0,0] | PASS |
| doMove: [3,3,3,3] left → [6,6,0,0] | PASS |
| doMove: 같은 tier만 합체 (돼지+돼지) | PASS |
| doMove: 다른 tier 합체 불가 (돼지+양) | PASS |
| doMove: 같은 턴 재합체 금지 | PASS |
| doMove: moved=false (이동 없음) | PASS |
| doMove: moved=true (이동 있음) | PASS |
| doMove: moved=true (합체) | PASS |
| doMove: 3+3=6 → evolved=true | PASS |
| doMove: tier 변화 없는 합체 → evolved=false | PASS |
| doMove: 이동 시 isNew=true 타일 스폰 | PASS |
| doMove: 스폰 타일 val은 3 또는 6 | PASS |
| doMove: moved=false → 스폰 없음 | PASS |
| canMoveAny: 빈 칸 있으면 true | PASS |
| canMoveAny: 인접 같은 동물 있으면 true | PASS |
| canMoveAny: 꽉 차고 이동불가 → false | PASS |

### gameStore.test.js (15개)

| 테스트 | 결과 |
|---|---|
| init: tiles 2개 | PASS |
| init: score=0 | PASS |
| init: gameOver=false | PASS |
| init: phase=idle | PASS |
| init: tiles val이 3 또는 6 | PASS |
| move: 유효 이동 → tiles 변경 | PASS |
| move: 합체 이동 → score 증가 | PASS |
| move: phase≠idle → 무효 | PASS |
| move: gameOver=true → 무효 | PASS |
| move: 이동 없으면 상태 불변 | PASS |
| restart: score 리셋 | PASS |
| restart: best 유지 | PASS |
| restart: gameOver=false | PASS |
| restart: phase=idle | PASS |
| restart: tiles 2개 | PASS |

### integration.test.js (4개)

| 테스트 | 결과 |
|---|---|
| 돼지(3)+돼지(3) → val=6, evolved=true | PASS |
| 10회 랜덤 이동 → 타일 겹침 없음 | PASS |
| 꽉 찬 이동불가 배치 → canMoveAny false | PASS |
| 꽉 찬 상태 doMove → moved=false, 스폰 없음 | PASS |

---

## 6. 최종 상태 — 완료 기준 체크리스트

| 항목 | 상태 | 비고 |
|---|---|---|
| npm test 전체 통과 | ✅ | 63/63 PASS |
| npm run build 에러 없음 | ✅ | dist 생성 완료 |
| 4방향 이동 + 합체 + 진화 동작 | ✅ | logic.js, 63개 테스트 검증 |
| 애니메이션 3종 | ✅ | tile-slide (keyframe), tile-spawn, tile-merge, tile-evolve |
| 사운드 래퍼 (파일 없이 무음 동작) | ✅ | sfx.js — AudioContext 체크 + noop fallback |
| 모바일 터치/스와이프 | ✅ | useInput.js pointer 이벤트, 20px threshold |
| 마우스 드래그 | ✅ | pointer 이벤트로 터치와 동일 처리 |
| localStorage 하이스코어 | ✅ | gameStore.js loadBest/saveBest |
| integrator Critical 없음 | ✅ | 발견된 Critical 1건 자체 수정 완료 |

---

## 7. 알려진 제한사항

### 미구현

- **실제 사운드 파일 없음** — `public/sounds/` 폴더가 비어 있음. `sfx.js`는 파일 부재 시 무음으로 동작하도록 설계되어 있으나, 게임 내 사운드 피드백은 없는 상태.
- **최고 점수 공유/리더보드** — localStorage 로컬 저장만 구현. 서버 연동 없음.
- **되돌리기(Undo)** — 기획에 없었으므로 미구현.
- **애니메이션 연속성** — 슬라이드 중 추가 입력을 받으면 lock으로 무시. 큐잉 없음.

### 나중에 튜닝 필요한 부분

- **슬라이드 타이밍** — `SLIDE_MS=120`, `POP_MS=200`은 constants.js에서 조정 가능. 디바이스 성능에 따라 더 짧게 줄여도 무방.
- **스폰 확률** — 현재 3(80%) / 6(20%). 난이도 조정 시 `randomStartVal()` 수정.
- **보드 크기** — `TILE_PX=82`, `clamp(58px, ..., 82px)`. 태블릿 등 중간 화면에서 더 크게 표시하려면 clamp 상한값 조정.
- **색상 팔레트** — `animals.js`의 `bg/border/text` 값을 수정하면 전체 테마 변경 가능.
- **접근성** — 타일에 `aria-label` 미적용. 스크린 리더 지원이 필요하다면 추가 필요.

---

## 8. 다음 단계 제안

### 사운드 추가 (즉시 적용 가능)

`public/sounds/` 폴더에 아래 파일을 넣으면 자동으로 재생됨:

```
public/sounds/
├── slide.mp3       # 타일 이동 효과음
├── merge.mp3       # 합체 효과음
├── evolve.mp3      # 진화 (tier 변화) 효과음
├── spawn.mp3       # 새 타일 등장 효과음
└── gameover.mp3    # 게임 오버 효과음
```

mp3 대신 wav/ogg도 동작함 (Howler가 다중 포맷 지원).

### 배포 (Vercel)

```bash
cd animal-merge
npx vercel --prod
```

빌드 설정:
- Framework: Vite
- Build Command: `npm run build`
- Output Directory: `dist`

### 기능 확장 아이디어

| 기능 | 난이도 | 설명 |
|---|---|---|
| 다크 모드 | 낮음 | `prefers-color-scheme` 미디어 쿼리 + CSS 변수 |
| 최고 동물 표시 | 낮음 | Header에 현재 보드에서 가장 높은 tier 표시 |
| 애니메이션 설정 | 낮음 | `SLIDE_MS/POP_MS`를 localStorage로 사용자 설정 |
| Undo (되돌리기) | 중간 | 이전 상태를 zustand에 스택으로 저장 |
| 5×5 모드 | 중간 | `SIZE` 상수 변경 + 보드 크기 재계산 |
| 커스텀 캐릭터 팩 | 중간 | `animals.js`의 `ANIMALS` 배열을 외부 JSON으로 분리 |
| 온라인 리더보드 | 높음 | Supabase/Firebase + 점수 제출 API |
| PWA 오프라인 지원 | 중간 | `vite-plugin-pwa`로 Service Worker 추가 |
