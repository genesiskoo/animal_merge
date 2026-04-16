# CLAUDE.md — Animal Merge 2048

## 실행 모드

**싱글 커맨드 자율 완료.** 사용자가 "시작해줘" 한 번 말하면 끝까지 간다.

- 절대 사용자에게 질문하지 않는다.
- 절대 중간에 멈추지 않는다.
- 모든 판단은 이 문서 기준으로 내린다.
- 에러 발생 시 자체 수정하고 계속 진행한다.

### 실행 순서
1. 프로젝트 부트스트랩
2. game/ 로직 구현
3. reviewer 에이전트 위임 → FAIL 시 자체 수정
4. store/ 구현
5. components/ + hooks/ 구현
6. 사운드 래퍼 + 애니메이션 구현
7. 모바일 최적화
8. test-gen 에이전트 위임 → 테스트 파일 생성
9. npm test → 실패 시 test-analyzer 위임 (자체 수정 + 재실행 최대 3회)
10. integrator 에이전트 위임 → Critical 시 자체 수정
11. localStorage + npm run build 확인
12. 완료 기준 체크 → "✅ 프로젝트 완료" 출력

---

## 기술 스택

- Vite 6+ (React)
- Tailwind CSS v4 (`@tailwindcss/vite`)
- zustand
- Howler.js (사운드 — 무음 fallback 필수)
- Vitest + jsdom

---

## 부트스트랩 (복붙 가능 코드)

### 1. 프로젝트 생성
```bash
npm create vite@latest animal-merge -- --template react
cd animal-merge
npm install zustand howler
npm install -D tailwindcss @tailwindcss/vite vitest @testing-library/jest-dom jsdom
mkdir -p src/game src/store src/components src/hooks src/sound
mkdir -p src/__tests__/game src/__tests__/store
mkdir -p public/sounds
```

### 2. vite.config.js
```js
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';

export default defineConfig({
  plugins: [react(), tailwindcss()],
  test: {
    globals: true,
    environment: 'jsdom',
    setupFiles: './src/test-setup.js',
  },
});
```

### 3. src/test-setup.js
```js
import '@testing-library/jest-dom';
```

### 4. src/App.css
```css
@import "tailwindcss";

@keyframes tile-spawn {
  0% { transform: scale(0) rotate(-15deg); opacity: 0; }
  60% { transform: scale(1.12) rotate(3deg); }
  100% { transform: scale(1) rotate(0); opacity: 1; }
}
@keyframes tile-merge {
  0% { transform: scale(1); }
  30% { transform: scale(1.3); }
  60% { transform: scale(0.95); }
  100% { transform: scale(1); }
}
@keyframes tile-evolve {
  0% { transform: scale(1); filter: brightness(1); }
  30% { transform: scale(1.4); filter: brightness(1.5); }
  60% { transform: scale(0.9); filter: brightness(1.1); }
  100% { transform: scale(1); filter: brightness(1); }
}
```

### 5. package.json scripts
```json
"test": "vitest run",
"test:watch": "vitest"
```

### 6. index.html
viewport 메타 태그 교체:
```html
<meta name="viewport" content="width=device-width, initial-scale=1, maximum-scale=1, user-scalable=no, viewport-fit=cover">
```

### 7. src/game/constants.js
```js
export const SIZE = 4;
export const GAP = 8;
export const TILE_PX = 82;  // PC 기준 기본값. 모바일에서는 CSS clamp로 오버라이드
export const BOARD_PX = TILE_PX * SIZE + GAP * (SIZE + 1);
export const SLIDE_MS = 120;
export const POP_MS = 200;
```

### 8. git init + 첫 커밋
```bash
git init && git add -A && git commit -m "chore: project bootstrap"
```

---

## 디렉토리 구조

```
animal-merge/
├── .claude/agents/          # 서브에이전트 (프로젝트와 함께 제공됨)
├── src/
│   ├── game/
│   │   ├── logic.js         # buildGrid, doMove, canMoveAny
│   │   ├── animals.js       # ANIMALS, getAnimal, canMerge
│   │   └── constants.js     # SIZE=4, GAP=8, TILE_PX=82, BOARD_PX, SLIDE_MS=120, POP_MS=200
│   ├── store/
│   │   └── gameStore.js     # zustand
│   ├── components/
│   │   ├── Board.jsx
│   │   ├── Tile.jsx
│   │   ├── Header.jsx
│   │   └── GameOver.jsx
│   ├── hooks/
│   │   └── useInput.js      # 키보드+터치+마우스 통합
│   ├── sound/
│   │   └── sfx.js           # Howler 래퍼 (무음 fallback)
│   ├── __tests__/            # test-gen 에이전트가 생성
│   ├── App.jsx
│   ├── App.css              # tailwind + keyframes (부트스트랩에서 생성)
│   ├── test-setup.js
│   └── main.jsx
└── public/sounds/            # 비어있어도 OK
```

---

## 게임 규칙

- 4x4 그리드
- **같은 동물(같은 tier)끼리만** 합체
- 합체 = 숫자 **덧셈**
- 합산 결과가 threshold **이상**이면 → 다음 동물로 진화
- 새 타일: 3 (80%) 또는 6 (20%)

### 동물 티어
```
tier 0: 돼지 🐷  val 0~5    threshold 6    bg:#FFD6E0 border:#FFB3C6 text:#C2185B
tier 1: 양 🐑    val 6~11   threshold 12   bg:#E8DEF8 border:#C9B8F0 text:#6A1B9A
tier 2: 판다 🐼  val 12~23  threshold 24   bg:#E0E0E0 border:#BDBDBD text:#37474F
tier 3: 펭귄 🐧  val 24~47  threshold 48   bg:#BBDEFB border:#90CAF9 text:#1565C0
tier 4: 코끼리 🐘 val 48~95  threshold 96   bg:#B2EBF2 border:#80DEEA text:#00838F
tier 5: 사자 🦁  val 96~191 threshold 192  bg:#FFE0B2 border:#FFCC80 text:#E65100
tier 6: 드래곤 🐲 val 192~383 threshold 384 bg:#FFCDD2 border:#EF9A9A text:#B71C1C
tier 7: 유니콘 🦄 val 384+   MAX            bg:#F3E5F5 border:#CE93D8 text:#6A1B9A
```

### 타일 객체 구조
**logic.js → store → Tile.jsx 전체에서 이 구조를 통일한다.**
```js
{
  id: number,       // nextId() 전역 카운터
  val: number,      // 숫자 값
  r: number,        // 현재 행
  c: number,        // 현재 열
  fromR: number,    // 이동 전 행 (slide 애니메이션용)
  fromC: number,    // 이동 전 열
  merged: boolean,  // 이번 턴 합체 여부
  evolved: boolean, // 이번 턴 합체로 tier가 변경됨 (evolve 애니메이션용)
  isNew: boolean,   // 이번 턴 스폰 여부
}
```

### 함수 시그니처

**logic.js:**
```js
export function buildGrid(tiles) → grid[4][4] (null | tile)
export function doMove(tiles, dir) → { tiles: Tile[], score: number, moved: boolean }
// doMove 내부에서:
//   합체 시 merged=true
//   합체 결과의 tier가 합체 전과 다르면 evolved=true
//   moved=true일 때만 새 타일 스폰 (isNew=true)
export function canMoveAny(tiles) → boolean
export function randomStartVal() → 3 | 6
```

**animals.js:**
```js
export const ANIMALS = [{ tier, name, face, bg, border, text, threshold }, ...]
export function getAnimal(val) → ANIMALS 항목
export function getAnimalTier(val) → number
export function canMerge(valA, valB) → boolean  // 같은 tier면 true
```

---

## 사운드 설계

### sfx.js 구현 규칙
```js
// Howler.js 래퍼. public/sounds/ 에 파일이 없어도 에러 없이 동작.
// 각 사운드를 try-catch로 로드. 실패하면 noop 함수로 대체.
// 테스트 환경(typeof window === 'undefined' || !window.AudioContext)에서는
// 모든 함수가 noop으로 동작해야 한다.

export const sfx = {
  slide: () => {},    // 타일 이동
  merge: () => {},    // 합체
  evolve: () => {},   // 진화 (합체 + tier 변경)
  spawn: () => {},    // 새 타일
  gameOver: () => {}, // 게임오버
}
// init() 호출 시 실제 Howl 객체로 교체 시도
```

**사운드 파일은 만들지 않는다.** 빈 public/sounds/ 폴더만 두고,
sfx.js가 파일 부재 시 무음으로 동작하는 것만 보장하면 된다.
나중에 사용자가 mp3/wav 파일을 넣으면 자동으로 재생된다.

### 테스트에서 사운드 mock
gameStore.js가 sfx를 import하면 jsdom에서 Howler가 터질 수 있다.
**sfx.js 자체가 환경 감지로 noop fallback하므로 별도 mock 불필요하도록 설계한다.**
만약 그래도 문제가 생기면 vitest의 vi.mock()으로 sfx 모듈을 mock한다:
```js
vi.mock('../../sound/sfx.js', () => ({
  sfx: { slide: vi.fn(), merge: vi.fn(), evolve: vi.fn(), spawn: vi.fn(), gameOver: vi.fn() }
}));
```

### 호출 위치 (gameStore.js)
- move(): moved=true → sfx.slide()
- 합체 발생 → sfx.merge() (evolved=true면 sfx.evolve()로 대체)
- 새 타일 스폰 → sfx.spawn()
- gameOver 판정 → sfx.gameOver()

---

## 애니메이션 설계

### Phase 상태머신
```
"idle"  → move(dir) → "slide"    (CSS transition: SLIDE_MS=120ms)
"slide" → setTimeout  → "pop"    (keyframe 애니메이션: POP_MS=200ms)
"pop"   → setTimeout  → "idle"   (lockRef 해제)
```

### Tile.jsx 애니메이션 적용
```
phase="slide" 동안:
  - 기존 타일: CSS transition으로 fromR,fromC → r,c 슬라이드
  - isNew 타일: opacity: 0 (아직 안 보임)

phase="pop" 이후:
  - isNew=true   → tile-spawn 애니메이션
  - merged=true + evolved=false → tile-merge 애니메이션
  - merged=true + evolved=true  → tile-evolve 애니메이션 (brightness 포함)
```

keyframes는 부트스트랩 단계에서 App.css에 이미 포함됨.

---

## 코딩 규칙

- game/ 순수 함수: React import 없음, 사이드이펙트 없음
- 스토어: zustand 단일 소스
- Tailwind 클래스 우선, 동적 값만 inline style
- console.log 커밋 금지
- 전역 변수: tileId counter만

---

## 모바일 대응

- 타일: `calc((100vw - 5 * gap) / 4)`, clamp(58px, -, 82px)
- `touch-action: none` 보드만
- `overscroll-behavior: none` body
- viewport: 부트스트랩에서 설정됨
- safe-area: `env(safe-area-inset-*)` padding
- useInput.js: 키보드(Arrow) + 터치(swipe 20px threshold) + 마우스(pointerdown/up)

---

## 서브에이전트

`.claude/agents/` 에 4개 정의. 메인 에이전트가 적절한 시점에 자동 위임.

| 에이전트 | 역할 | tools | 위임 시점 |
|---|---|---|---|
| reviewer | game/ 리뷰 | Read | 로직 구현 후 |
| test-gen | 테스트 파일 생성 | Read+Write | 전체 구현 후 |
| test-analyzer | 테스트 실행+진단+수정 | Read+Edit+Write+Bash | 테스트 실패 시 |
| integrator | 통합 검증 | Read | 빌드 직전 |

### 자체 수정 규칙
- reviewer FAIL → 메인이 수정, 재리뷰 안 함
- test 실패 → test-analyzer가 직접 수정+재실행 (최대 3회)
- integrator Critical → 메인이 수정, 재검증 안 함

---

## 테스트 커버 항목

### logic.test.js
- buildGrid: 빈 배열 → 4x4 null, 타일 좌표 정확성
- doMove: 4방향 각각, 같은 동물 합체(val 합산), 다른 동물 불가
- doMove: [3,3,3,0] left → [6,3,0,0], [3,3,3,3] left → [6,6,0,0]
- doMove: 같은 턴 재합체 금지, moved=false 정확성
- doMove: 합체 시 evolved 플래그 정확성
- doMove: 스폰 val은 3 or 6, 빈 칸에 위치
- canMoveAny: 빈 칸 true, 인접 같은 동물 true, 꽉차고 불가 false

### animals.test.js
- getAnimal: 모든 tier 경계값 (5→돼지, 6→양, 11→양, 12→판다, ..., 384→유니콘)
- canMerge: 같은 tier true, 다른 tier false

### gameStore.test.js
- init: 타일 2개, score 0, gameOver false
- move: 유효 이동 → 상태 변경, 무효 → 불변
- restart: score 리셋, best 유지
- **sfx mock 필요 시 vi.mock 사용**

### integration.test.js
- 돼지(3)+돼지(3)=양(6), evolved=true 확인
- 10회 랜덤 이동 → 타일 겹침 없음
- 수동 배치 → canMoveAny false

---

## 완료 기준

모든 조건 충족 시 **"✅ 프로젝트 완료"** 출력:
- [ ] npm test 전체 통과
- [ ] npm run build 에러 없음
- [ ] 4방향 이동 + 합체 + 진화 동작
- [ ] 애니메이션 3종 (slide transition, spawn, merge/evolve keyframes)
- [ ] 사운드 래퍼 (sfx.js — 파일 없이 무음 동작)
- [ ] 모바일 터치/스와이프
- [ ] 마우스 드래그
- [ ] localStorage 하이스코어
- [ ] integrator Critical 없음

**배포는 완료 기준에 포함하지 않는다.** (Vercel 로그인 상태에 의존하므로)
빌드 성공까지만 보장. 배포는 사용자가 `npx vercel --prod` 수동 실행.