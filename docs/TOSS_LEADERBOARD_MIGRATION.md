# 앱인토스 최종 마이그레이션 계획서

**대상:** Animal Merge (동물합치기)
**목표:** Upstash Redis 리더보드 제거 + 앱인토스 검수 체크리스트 전항목 충족
**기준 문서:** https://developers-apps-in-toss.toss.im/checklist/app-game.html

---

## Phase 1: 코드 수정 (샌드박스 테스트 전)

### 1-1. 리더보드 → 토스 SDK 전환

#### 제거 대상

| 경로 | 이유 |
|---|---|
| `api/` 디렉토리 전체 (leaderboard.js, admin/, cron/) | Serverless Function 불필요 |
| `src/api/leaderboard.js` | 클라이언트 Redis API 래퍼 |
| `src/components/LeaderboardModal.jsx` | SDK가 자체 UI 제공 |
| `src/components/MiniLeaderboard.jsx` | 동일 |
| `src/__tests__/api/` 디렉토리 전체 | 제거된 코드의 테스트 |
| `vercel.json` | Serverless Function 라우팅 설정 |
| `.env` 내 Upstash 환경변수 | UPSTASH_REDIS_REST_URL, UPSTASH_REDIS_REST_TOKEN |

#### 신규 파일: `src/lib/tossLeaderboard.js`

```js
import {
  submitGameCenterLeaderBoardScore,
  openGameCenterLeaderboard,
} from '@apps-in-toss/web-framework';
import { isTossWebView } from './tossAuth.js';

export async function submitScore(score) {
  if (!isTossWebView()) return;
  try {
    await submitGameCenterLeaderBoardScore({ score });
  } catch (e) {
    console.warn('리더보드 점수 제출 실패:', e);
  }
}

export async function openLeaderboard() {
  if (!isTossWebView()) return;
  try {
    await openGameCenterLeaderboard();
  } catch (e) {
    console.warn('리더보드 열기 실패:', e);
  }
}
```

#### gameStore.js 수정

- 제거: leaderboard 상태, fetchLeaderboard, submitScore (Redis 버전), 관련 로딩/에러 상태
- 추가: 게임오버 처리 흐름에 `tossLeaderboard.submitScore(finalScore)` 호출
- best score는 로컬 게임 세션 내에서만 관리 (SDK 리더보드가 서버 측 기록 담당)

#### UI 수정

- Header.jsx 또는 GameOver.jsx: 리더보드 버튼 클릭 → `openLeaderboard()` 호출
- 비토스 환경(로컬 브라우저): 리더보드 버튼 숨김 처리
- LeaderboardModal, MiniLeaderboard 컴포넌트 import 및 렌더링 제거

---

### 1-2. iOS 스와이프 제스처 비활성화

**체크리스트:** "운영체제의 뒤로가기 제스처는 사용할 수 없어요."

```js
// App.jsx 또는 앱 초기화 시점
import { setIosSwipeGestureEnabled } from '@apps-in-toss/web-framework';
import { isTossWebView } from './lib/tossAuth.js';

useEffect(() => {
  if (isTossWebView()) {
    setIosSwipeGestureEnabled(false);
  }
}, []);
```

iOS에서 왼쪽 엣지 스와이프 시 미니앱이 닫히는 걸 차단한다.
빠지면 검수 반려 확정급이므로 최우선 구현.

---

### 1-3. 오디오 포커스 콜백 연동

**체크리스트:** "백그라운드로 전환되면 사운드가 즉시 종료" + "돌아오면 다시 재생"

현재 `visibilitychange` 이벤트로 처리 중인데, 앱인토스 SDK는 별도 오디오 포커스 콜백(`onAudioFocusChanged`)을 제공한다. 두 가지를 병행하면 더 안정적:

```js
import { onAudioFocusChanged } from '@apps-in-toss/web-framework';

onAudioFocusChanged((focused) => {
  if (focused) {
    // 사운드 재개
    resumeBgm();
  } else {
    // 사운드 정지
    Howler.stop();
  }
});
```

인앱 광고/인앱 결제 진행 시에도 이 콜백이 호출되므로, 나중에 광고를 붙일 때 별도 처리 없이 동작한다.

---

### 1-4. 환경 감지 유틸 통합

현재 `window.ReactNativeWebView` 체크가 산발적으로 쓰이고 있을 수 있다.
`src/lib/tossAuth.js`에 `isTossWebView()` 함수가 이미 있으면 그걸 단일 진입점으로 통일. 없으면 추가:

```js
// src/lib/tossAuth.js
export function isTossWebView() {
  return typeof window !== 'undefined' && !!window.ReactNativeWebView;
}
```

모든 SDK 호출 지점에서 이 함수로 분기:
- `setIosSwipeGestureEnabled` → isTossWebView일 때만
- `submitScore` / `openLeaderboard` → isTossWebView일 때만
- `onAudioFocusChanged` → isTossWebView일 때만
- 로컬 브라우저에서는 전부 noop → 개발 환경 에러 방지

---

### 1-5. 네비게이션 바 / 닫기 버튼 점검

**체크리스트:** "우측 상단의 닫기 버튼이 정상적으로 노출되고 동작해요."

`granite.config.ts`에서 `type: 'game'` 설정 시 네비게이션 바 동작을 확인.
게임 UI 최상단 요소(점수 표시, SoundToggle 등)가 닫기 버튼 영역과 겹치지 않도록 레이아웃 점검.

확인 사항:
- Safe Area 상단 inset 안에 게임 UI 요소가 없는지
- 닫기 버튼이 투명 배경 위에 뜨는 경우 배경색과 구분되는지
- Dynamic Island 영역(iOS) 침범 여부

---

### 1-6. 풀스크린 레이아웃 보정

**체크리스트:** "인게임 화면은 풀스크린으로 구현돼 있어요."

현재 4×4 보드가 화면 중앙에 고정 크기로 배치되어 있을 수 있다.
게임 보드 자체를 늘리라는 게 아니라, **배경이 화면 전체를 채우고 빈 공간이 UI 요소로 활용**되어야 한다는 의미.

확인/수정 사항:
- `body`, `#root` → `min-height: 100dvh` + 배경색 설정
- 보드 바깥 영역: 점수, 리더보드 버튼, 사운드 토글 등 UI 배치
- 상하좌우 흰색/빈 영역이 눈에 띄지 않도록 배경 처리

---

## Phase 2: 테스트 정리

### 2-1. 제거된 파일 참조 테스트 삭제

- `src/__tests__/api/` 전체 삭제 (Redis 리더보드 테스트)
- gameStore 테스트에서 leaderboard 관련 테스트 케이스 삭제 또는 SDK mock으로 교체
- LeaderboardModal, MiniLeaderboard 관련 컴포넌트 테스트 삭제

### 2-2. 신규 테스트 추가

| 대상 | 테스트 내용 |
|---|---|
| `tossLeaderboard.js` | 비토스 환경에서 noop 확인, SDK 함수 mock 호출 확인 |
| `isTossWebView()` | window.ReactNativeWebView 유무에 따른 반환값 |
| gameStore 게임오버 | submitScore가 호출되는지 (mock) |

### 2-3. 전체 테스트 실행

```bash
npm test
```

기존 130개에서 Redis 관련 테스트 삭제 + 신규 추가 후 전체 통과 확인.

---

## Phase 3: 샌드박스 실기기 검증

코드 수정 완료 후 `.ait` 빌드 → 샌드박스 앱에서 아래 항목 하나씩 체크.

| # | 체크리스트 항목 | 판정 기준 | 실패 시 |
|---|---|---|---|
| 1 | 종료 확인 모달 | 닫기/뒤로가기 시 "종료하시겠습니까?" 모달 뜸 | `type:'game'` 자동 처리 안 되면 수동 구현 |
| 2 | iOS 스와이프 차단 | 왼쪽 엣지 스와이프해도 앱 안 닫힘 | import 경로 수정 후 재빌드 |
| 3 | 닫기 버튼 | 우측 상단에 보이고 누르면 종료 | 네비게이션 바 Config 수정 |
| 4 | 풀스크린 | 빈 공간 없이 화면 전체 활용 | CSS 보정 |
| 5 | 10초 로딩 | 진입 후 10초 안에 게임 화면 표시 | 비동기 로딩 최적화 |
| 6 | 리더보드 점수 제출 | 게임오버 → SDK 리더보드에 점수 기록 | SDK API 파라미터 수정 |
| 7 | 리더보드 열기 | 버튼 클릭 → SDK 리더보드 UI 표시 | SDK API 호출 확인 |
| 8 | 재접속 데이터 유지 | 종료 후 재진입 → 리더보드 기록 유지 | SDK 자동 처리 (유저키 기반) |
| 9 | 사운드 On/Off | 토글 동작 + 설정 유지 | SoundToggle 로직 확인 |
| 10 | 백그라운드 사운드 | 홈 전환 시 정지, 복귀 시 재생 | onAudioFocusChanged 확인 |
| 11 | 무음모드 | 무음모드에서 게임 정상 동작 (크래시 없음) | Howler noop 확인 |
| 12 | 인터랙션 지연 | 터치/스와이프 반응 2초 미만 | 비동기 처리 확인 |
| 13 | 진입 직후 팝업 없음 | 앱 열자마자 모달/바텀시트 안 뜸 | 초기 렌더링 흐름 확인 |
| 14 | 바텀시트 행동 강제 없음 | 화면 전환 시 바텀시트로 유도 안 함 | UI 흐름 확인 |
| 15 | CTA 예측 가능 | 버튼 라벨이 동작을 정확히 설명 | 라벨 수정 |

---

## Phase 4: 사운드 파일 추가

**체크리스트:** "배경음, 효과음 등 필요한 사운드 기능이 적용돼 있어요."

사운드 코드(sfx.js, SoundToggle)는 구현 완료 상태. 실제 mp3 파일만 추가하면 됨.

| 파일 | 용도 | 방향 |
|---|---|---|
| `public/sounds/merge.mp3` | 동물 합체 시 효과음 | ElevenLabs — "very soft, quiet pop" |
| `public/sounds/evolve.mp3` | 티어 진화 시 효과음 | ElevenLabs — "gentle sparkle chime" |
| `public/sounds/slide.mp3` | 타일 이동 시 효과음 | ElevenLabs — "minimal soft whoosh" |
| `public/sounds/gameover.mp3` | 게임오버 시 효과음 | ElevenLabs — "soft descending tone" |
| `public/sounds/bgm.mp3` | 배경음악 | Calm Lo-Fi 또는 8-Bit (AI 생성 또는 로열티프리) |

SFX는 무음 fallback이 동작하므로 사운드 파일 없이도 게임은 정상 동작하지만, 검수 시 "사운드 기능이 적용돼 있어요" 항목에서 **실제 재생되는 사운드가 있어야** 통과할 가능성이 높다.

---

## Phase 5: 검수 제출

1. `npx ait build` → `.ait` 번들 생성
2. 앱인토스 콘솔에서 `.ait` 업로드
3. 등급 정보 입력 (게임위 증명서 번호: SC-OM-260407-001)
4. 검수 요청 제출

---

## 제거 후 프로젝트 구조 변화

```
삭제:
  api/                          ← Serverless Function 전체
  src/api/leaderboard.js        ← Redis 클라이언트
  src/components/LeaderboardModal.jsx
  src/components/MiniLeaderboard.jsx
  src/__tests__/api/            ← Redis 테스트
  vercel.json                   ← Serverless 라우팅

추가:
  src/lib/tossLeaderboard.js    ← SDK 리더보드 래퍼

수정:
  src/store/gameStore.js        ← Redis → SDK 전환
  src/components/Header.jsx     ← 리더보드 버튼 → openLeaderboard()
  src/components/GameOver.jsx   ← submitScore() 호출
  src/App.jsx                   ← setIosSwipeGestureEnabled + onAudioFocusChanged
  src/lib/tossAuth.js           ← isTossWebView() 통합
  src/lib/sfx.js                ← onAudioFocusChanged 연동

유지:
  granite.config.ts             ← type: 'game' (변경 없음)
  src/lib/tossAuth.js           ← getUserKeyForGame (변경 없음)
```

---

## 의존성 변화

```
제거:
  - @upstash/redis (package.json에서 삭제)
  - .env 내 UPSTASH_REDIS_REST_URL, UPSTASH_REDIS_REST_TOKEN

유지:
  - @apps-in-toss/web-framework (이미 설치됨)

Vercel 배포:
  - Serverless Function 없어지므로 순수 정적 사이트로 변경
  - vercel.json 삭제 후에도 Vite 빌드 결과물 자동 서빙
```

---

## 체크리스트 커버리지 매핑

| 체크리스트 섹션 | 항목 수 | 이 계획서에서 커버 | 해당 없음 |
|---|---|---|---|
| 접속 및 사운드 | 5 | 5 (Phase 1-3, 4) | 0 |
| UX 및 내비게이션 바 | 7 | 7 (Phase 1-2, 1-5, 1-6, Phase 3) | 0 |
| 게임 로그인 | 3 | 3 (기존 완료 + Phase 1-1) | 0 |
| 서비스 이용 동작 | 12 | 12 (Phase 1 전체 + Phase 3) | 0 |
| 인앱 결제 | 9 | 0 | 9 (미사용) |
| 인앱 광고 | 7 | 0 | 7 (미사용) |
| 공유 리워드 | 3 | 0 | 3 (미사용) |
| 웹보드 게임 | 3 | 0 | 3 (해당 없음) |