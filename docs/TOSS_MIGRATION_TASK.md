# Animal Merge → 앱인토스 입점 작업 지시서

> Claude Code 작업 지시서. 기존 animal-merge 프로젝트에 앱인토스 SDK를 래핑한다.
> 게임 로직은 건드리지 않는다. 추가/수정만 한다.

---

## 설치

```bash
npm install @apps-in-toss/web-framework
npx ait init
# 프레임워크: web-framework
# appName: animal-merge (콘솔 등록 후 변경 가능)
# dev: vite
# build: vite build
# port: 5173
```

---

## 파일 추가/수정

### 1. granite.config.ts (신규)

```ts
import { defineConfig } from '@apps-in-toss/web-framework/config';

export default defineConfig({
  appName: 'animal-merge',
  brand: {
    displayName: '동물 합체',
    primaryColor: '#FF6B35',
    icon: '',
  },
  web: {
    host: 'localhost',
    port: 5173,
    commands: {
      dev: 'vite',
      build: 'vite build',
    },
  },
  permissions: [],
  outdir: 'dist',
  webViewProps: {
    type: 'game',
    bounces: false,
    pullToRefreshEnabled: false,
    overScrollMode: 'never',
  },
});
```

### 2. index.html (수정)

viewport meta 교체:
```html
<meta name="viewport" content="width=device-width, initial-scale=1, maximum-scale=1, user-scalable=no" />
```

### 3. src/styles/index.css (수정 — 추가)

```css
:root {
  --safe-top: env(safe-area-inset-top, 0px);
  --safe-bottom: env(safe-area-inset-bottom, 0px);
  --safe-left: env(safe-area-inset-left, 0px);
  --safe-right: env(safe-area-inset-right, 0px);
}

#root {
  padding-top: var(--safe-top);
  padding-bottom: var(--safe-bottom);
  padding-left: var(--safe-left);
  padding-right: var(--safe-right);
}
```

### 4. src/lib/tossAuth.js (신규)

```js
export async function getUserKey() {
  try {
    const { getUserKeyForGame } = await import('@apps-in-toss/web-framework');
    const result = await getUserKeyForGame();
    if (result && result.type === 'HASH') return result.hash;
    return null;
  } catch {
    return null;
  }
}
```

### 5. src/components/SoundToggle.jsx (신규)

사운드 On/Off 토글 버튼. gameStore의 `soundEnabled` 상태를 읽고 `toggleSound()` 호출.
아이콘: 🔊 / 🔇. 게임 화면 우측 상단에 배치.

### 6. src/store/gameStore.js (수정 — 추가)

기존 상태에 추가:
```js
soundEnabled: true,
toggleSound: () => set(s => ({ soundEnabled: !s.soundEnabled })),
userKey: null,
setUserKey: (key) => set({ userKey: key }),
```

### 7. src/lib/sfx.js (수정)

`play()` 함수에서 `useGameStore.getState().soundEnabled` 체크 추가.
false면 재생하지 않음.

### 8. src/App.jsx (수정)

앱 마운트 시:
```js
import { getUserKey } from './lib/tossAuth';

useEffect(() => {
  getUserKey().then(key => {
    if (key) useGameStore.getState().setUserKey(key);
  });
}, []);
```

SoundToggle 컴포넌트를 게임 화면에 추가.

### 9. 사운드 파일 (수동)

`public/sounds/`에 mp3 파일 추가 — 이 작업은 코드로 하지 않음.
최소: merge.mp3 (합체), move.mp3 (이동), gameover.mp3 (종료), bgm.mp3 (배경).
파일 없어도 sfx.js가 무음 fallback하므로 게임은 정상 동작.

---

## 심사 체크리스트 대응

| 요건 | 대응 | 위치 |
|---|---|---|
| 10초 이내 로딩 | Vite 빌드 — 이미 충족 | — |
| 사운드 적용 | sfx.js — 파일 추가만 하면 동작 | public/sounds/ |
| 사운드 On/Off | SoundToggle.jsx | components/ |
| 백그라운드 사운드 정지 | `document.addEventListener('visibilitychange')` → sfx.stopAll() | App.jsx |
| 닫기 버튼 | SDK가 자동 제공 (webViewProps.type: 'game') | granite.config.ts |
| Safe Area | CSS env() | index.css |
| 종료 확인 모달 | `window.addEventListener('beforeunload')` 또는 SDK API | App.jsx |
| 유저 식별 | getUserKeyForGame() | tossAuth.js |
| 데이터 유지 | 기존 Upstash Redis 리더보드 — 이미 충족 | api/leaderboard.js |
| 풀스크린 | 이미 충족 (CSS 100dvh) | — |
| 세로 모드 고정 | granite.config.ts 또는 SDK API | 확인 필요 |
| 뒤로가기 제스처 차단 | SDK `setIosSwipeGestureEnabled(false)` | App.jsx |
| user-scalable=no | viewport meta | index.html |
| 게임위 등급 | 코드 밖 작업 | — |

---

## 실행 순서

1. 위 파일 추가/수정
2. `npm test` — 기존 94개 테스트 전부 통과 확인
3. 새로 추가한 부분(soundEnabled, toggleSound, tossAuth)에 대한 테스트 추가
4. `npm run build` 성공 확인
5. 완료 보고

---

## 건드리지 않는 것

- game/ 디렉토리 (로직)
- 기존 컴포넌트 렌더링 로직
- Upstash Redis / api/leaderboard.js
- .claude/agents/
- 기존 테스트 파일 내용

---

## 완료 기준

- [ ] @apps-in-toss/web-framework 설치됨
- [ ] granite.config.ts 생성됨 (type: 'game')
- [ ] Safe Area CSS 적용
- [ ] viewport user-scalable=no
- [ ] getUserKeyForGame 래퍼 (tossAuth.js)
- [ ] SoundToggle UI + soundEnabled 상태
- [ ] 백그라운드 전환 시 사운드 정지
- [ ] 기존 테스트 전부 통과
- [ ] 신규 테스트 추가 + 통과
- [ ] npm run build 성공
