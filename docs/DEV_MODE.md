# DEV_MODE — 개발자 모드 추가

## 전제 조건

TIER_UPGRADE + CARD_SPAWN 완료 후 실행.
animals.js가 11tier + eng 필드 + getProgress/getTierDeco 함수 포함.
logic.js의 randomStartVal이 1~3 균등.

## 실행 모드

싱글 커맨드 자율 완료. 질문하지 않는다. 에러 시 자체 수정.

---

## 실행 순서

1. `src/dev/devConfig.js` — dev config store 생성
2. `src/dev/DevPanel.jsx` — dev 패널 UI 생성
3. `src/game/logic.js` — devConfig 연동 (randomStartVal)
4. `src/game/animals.js` — devConfig 연동 (ANIMALS 오버라이드)
5. `src/App.jsx` — dev 모드 진입 + DevPanel 렌더
6. test-gen 에이전트 위임
7. npm test → 실패 시 test-analyzer 위임 (최대 3회)
8. npm run build 확인
9. 완료 기준 체크 → "✅ DEV_MODE 완료" 출력

---

## 개요

URL에 `?dev=1` 이 있으면 dev 모드 활성화.
게임 화면 하단에 접이식 패널이 나타남.
설정값은 localStorage(`animal-merge:dev-config`)에 저장.
"URL로 내보내기" 버튼으로 현재 설정을 URL 쿼리 파라미터로 인코딩.

dev 모드가 아닐 때(`?dev=1` 없음): dev 관련 코드가 렌더링/실행되지 않음.
프로덕션 동작에 영향 없음.

---

## 1. `src/dev/devConfig.js`

zustand store로 dev 설정 관리. localStorage 자동 persist.

```js
import { create } from 'zustand';

const STORAGE_KEY = 'animal-merge:dev-config';

function loadFromStorage() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    return raw ? JSON.parse(raw) : null;
  } catch (_) {
    return null;
  }
}

function saveToStorage(config) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(config));
  } catch (_) {}
}

function loadFromURL() {
  try {
    const params = new URLSearchParams(window.location.search);
    const encoded = params.get('config');
    if (encoded) return JSON.parse(atob(encoded));
  } catch (_) {}
  return null;
}

const defaults = {
  spawnMin: 1,
  spawnMax: 3,
  // tier overrides: null이면 기본값 사용, 배열이면 해당 배열로 ANIMALS 대체
  tierOverrides: null,
};

function getInitialConfig() {
  // URL 파라미터 > localStorage > defaults
  const fromURL = loadFromURL();
  if (fromURL) {
    saveToStorage(fromURL);
    return { ...defaults, ...fromURL };
  }
  const fromStorage = loadFromStorage();
  if (fromStorage) return { ...defaults, ...fromStorage };
  return defaults;
}

export const useDevConfig = create((set, get) => ({
  enabled: false,
  ...getInitialConfig(),

  enable() {
    set({ enabled: true });
  },

  setSpawnRange(min, max) {
    const config = { spawnMin: min, spawnMax: max };
    set(config);
    saveToStorage({ ...get(), ...config, enabled: undefined });
  },

  setTierOverrides(overrides) {
    set({ tierOverrides: overrides });
    saveToStorage({ ...get(), tierOverrides: overrides, enabled: undefined });
  },

  resetTierOverrides() {
    set({ tierOverrides: null });
    const state = get();
    saveToStorage({ spawnMin: state.spawnMin, spawnMax: state.spawnMax, tierOverrides: null });
  },

  resetAll() {
    set({ ...defaults });
    localStorage.removeItem(STORAGE_KEY);
  },

  exportURL() {
    const { spawnMin, spawnMax, tierOverrides } = get();
    const config = { spawnMin, spawnMax, tierOverrides };
    const encoded = btoa(JSON.stringify(config));
    const url = new URL(window.location.href);
    url.searchParams.set('dev', '1');
    url.searchParams.set('config', encoded);
    return url.toString();
  },
}));

export function isDevMode() {
  if (typeof window === 'undefined') return false;
  return new URLSearchParams(window.location.search).has('dev');
}
```

---

## 2. `src/dev/DevPanel.jsx`

접이식 패널. 세 섹션: 스폰 설정, tier 관리, 도구.

### 기능

**스폰 설정:**
- spawn 최소값 슬라이더 (1~100)
- spawn 최대값 슬라이더 (최소값~100)
- 현재 설정 실시간 표시

**tier 관리:**
- tier별 threshold 편집 (input number)
- tier별 이름/이모지 편집
- "기본값으로 리셋" 버튼

**도구:**
- "URL로 내보내기" → 클립보드 복사
- "설정 초기화" → 전부 리셋
- 현재 설정 JSON 표시 (read-only textarea)

### 구현 코드 (복붙)

```jsx
import { useState } from 'react';
import { useDevConfig } from './devConfig.js';
import { ANIMALS as DEFAULT_ANIMALS } from '../game/animals.js';

export default function DevPanel() {
  const config = useDevConfig();
  const [open, setOpen] = useState(false);
  const [copied, setCopied] = useState(false);

  if (!config.enabled) return null;

  const animals = config.tierOverrides || DEFAULT_ANIMALS;

  function handleSpawnMin(e) {
    const min = Number(e.target.value);
    const max = Math.max(min, config.spawnMax);
    config.setSpawnRange(min, max);
  }

  function handleSpawnMax(e) {
    const max = Number(e.target.value);
    const min = Math.min(max, config.spawnMin);
    config.setSpawnRange(min, max);
  }

  function handleThreshold(index, value) {
    const updated = animals.map((a, i) =>
      i === index ? { ...a, threshold: value === '' ? a.threshold : Number(value) } : a
    );
    config.setTierOverrides(updated);
  }

  function handleExport() {
    const url = config.exportURL();
    navigator.clipboard.writeText(url).then(() => {
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    });
  }

  return (
    <div
      style={{
        position: 'fixed',
        bottom: 0,
        left: 0,
        right: 0,
        backgroundColor: '#1a1a2e',
        color: '#e0e0e0',
        fontSize: '12px',
        zIndex: 9999,
        fontFamily: 'monospace',
      }}
    >
      <button
        onClick={() => setOpen(v => !v)}
        style={{
          width: '100%',
          padding: '6px',
          background: '#16213e',
          color: '#e94560',
          border: 'none',
          cursor: 'pointer',
          fontWeight: 'bold',
          fontSize: '12px',
          fontFamily: 'monospace',
        }}
      >
        {open ? '▼ DEV PANEL' : '▲ DEV PANEL'}
      </button>

      {open && (
        <div style={{ padding: '12px', maxHeight: '50vh', overflowY: 'auto' }}>
          {/* 스폰 설정 */}
          <div style={{ marginBottom: '12px' }}>
            <div style={{ color: '#e94560', fontWeight: 'bold', marginBottom: '6px' }}>
              SPAWN RANGE
            </div>
            <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '4px' }}>
              <span style={{ width: '32px' }}>Min</span>
              <input
                type="range"
                min={1}
                max={100}
                value={config.spawnMin}
                onChange={handleSpawnMin}
                style={{ flex: 1 }}
              />
              <span style={{ width: '28px', textAlign: 'right' }}>{config.spawnMin}</span>
            </div>
            <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
              <span style={{ width: '32px' }}>Max</span>
              <input
                type="range"
                min={1}
                max={100}
                value={config.spawnMax}
                onChange={handleSpawnMax}
                style={{ flex: 1 }}
              />
              <span style={{ width: '28px', textAlign: 'right' }}>{config.spawnMax}</span>
            </div>
          </div>

          {/* tier 관리 */}
          <div style={{ marginBottom: '12px' }}>
            <div style={{ color: '#e94560', fontWeight: 'bold', marginBottom: '6px' }}>
              TIER THRESHOLDS
            </div>
            {animals.map((a, i) => (
              <div
                key={i}
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: '6px',
                  marginBottom: '3px',
                  padding: '2px 4px',
                  borderRadius: '4px',
                  backgroundColor: 'rgba(255,255,255,0.05)',
                }}
              >
                <span style={{ fontSize: '14px', width: '20px' }}>{a.face}</span>
                <span style={{ width: '56px', color: '#a0a0a0' }}>T{i} {a.name}</span>
                <span style={{ color: '#666', width: '10px' }}>→</span>
                {a.threshold === Infinity ? (
                  <span style={{ color: '#e94560' }}>MAX</span>
                ) : (
                  <input
                    type="number"
                    value={a.threshold}
                    onChange={(e) => handleThreshold(i, e.target.value)}
                    style={{
                      width: '64px',
                      padding: '2px 4px',
                      background: '#0f3460',
                      color: '#e0e0e0',
                      border: '1px solid #333',
                      borderRadius: '3px',
                      fontSize: '11px',
                      fontFamily: 'monospace',
                    }}
                  />
                )}
              </div>
            ))}
            <button
              onClick={config.resetTierOverrides}
              style={{
                marginTop: '6px',
                padding: '4px 10px',
                background: '#0f3460',
                color: '#e0e0e0',
                border: '1px solid #333',
                borderRadius: '4px',
                cursor: 'pointer',
                fontSize: '11px',
              }}
            >
              기본값으로 리셋
            </button>
          </div>

          {/* 도구 */}
          <div style={{ display: 'flex', gap: '8px' }}>
            <button
              onClick={handleExport}
              style={{
                padding: '6px 12px',
                background: '#e94560',
                color: 'white',
                border: 'none',
                borderRadius: '4px',
                cursor: 'pointer',
                fontSize: '11px',
                fontWeight: 'bold',
              }}
            >
              {copied ? '복사됨!' : 'URL로 내보내기'}
            </button>
            <button
              onClick={config.resetAll}
              style={{
                padding: '6px 12px',
                background: '#333',
                color: '#e0e0e0',
                border: '1px solid #555',
                borderRadius: '4px',
                cursor: 'pointer',
                fontSize: '11px',
              }}
            >
              전체 초기화
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
```

---

## 3. `src/game/logic.js` — devConfig 연동

randomStartVal이 devConfig의 spawnMin/spawnMax를 참조하도록 변경.

**문제: logic.js는 순수 함수 모듈이다. zustand store를 직접 import하면 순수성이 깨진다.**

**해결: randomStartVal에 옵션 파라미터 추가. 호출부(gameStore)가 dev 설정을 주입.**

```js
// logic.js
export function randomStartVal(min = 1, max = 3) {
  return Math.floor(Math.random() * (max - min + 1)) + min;
}
```

```js
// gameStore.js — createInitialTiles, doMove 호출부
// devConfig가 enabled면 spawnMin/spawnMax 전달, 아니면 기본값
import { useDevConfig, isDevMode } from '../dev/devConfig.js';

// createInitialTiles 내부:
const spawnMin = isDevMode() ? useDevConfig.getState().spawnMin : 1;
const spawnMax = isDevMode() ? useDevConfig.getState().spawnMax : 3;
// randomStartVal(spawnMin, spawnMax)
```

**단, doMove 내부에서도 randomStartVal을 호출한다.** doMove는 순수 함수여야 하므로:

```js
// doMove 시그니처 확장
export function doMove(tiles, dir, spawnMin = 1, spawnMax = 3) {
  // ... 내부에서 randomStartVal(spawnMin, spawnMax) 사용
}
```

gameStore의 move()에서:
```js
const spawnMin = isDevMode() ? useDevConfig.getState().spawnMin : 1;
const spawnMax = isDevMode() ? useDevConfig.getState().spawnMax : 3;
const result = doMove(tiles, dir, spawnMin, spawnMax);
```

이렇게 하면 **logic.js는 여전히 순수 함수**, dev 의존성은 gameStore에서만 처리.

---

## 4. `src/game/animals.js` — devConfig 연동

ANIMALS 배열을 직접 수정하지 않고, **getAnimal/getAnimalTier가 참조하는 배열을 교체 가능**하게.

```js
// animals.js 하단에 추가

let activeAnimals = ANIMALS;

export function setActiveAnimals(animals) {
  activeAnimals = animals || ANIMALS;
}

export function getActiveAnimals() {
  return activeAnimals;
}

// getAnimalTier, getAnimal, canMerge가 activeAnimals를 참조하도록 변경
export function getAnimalTier(val) {
  for (let i = activeAnimals.length - 1; i >= 0; i--) {
    if (val >= (i === 0 ? 0 : activeAnimals[i - 1].threshold)) {
      return i;
    }
  }
  return 0;
}

export function getAnimal(val) {
  return activeAnimals[getAnimalTier(val)];
}

export function canMerge(valA, valB) {
  return getAnimalTier(valA) === getAnimalTier(valB);
}
```

gameStore 또는 App.jsx에서 dev 모드 시:
```js
if (isDevMode()) {
  const { tierOverrides } = useDevConfig.getState();
  if (tierOverrides) setActiveAnimals(tierOverrides);
}
```

---

## 5. `src/App.jsx` — dev 모드 연결

```jsx
import { useEffect } from 'react';
import DevPanel from './dev/DevPanel.jsx';
import { useDevConfig, isDevMode } from './dev/devConfig.js';
import { setActiveAnimals } from './game/animals.js';

function App() {
  // ... 기존 코드 ...

  useEffect(() => {
    if (isDevMode()) {
      useDevConfig.getState().enable();
      const { tierOverrides } = useDevConfig.getState();
      if (tierOverrides) setActiveAnimals(tierOverrides);
    }
  }, []);

  // dev config 변경 감지 → activeAnimals 업데이트
  useEffect(() => {
    if (!isDevMode()) return;
    const unsub = useDevConfig.subscribe((state) => {
      setActiveAnimals(state.tierOverrides);
    });
    return unsub;
  }, []);

  return (
    <div /* 기존 wrapper */>
      {/* 기존 컴포넌트들 */}
      <DevPanel />
    </div>
  );
}
```

---

## 디렉토리 구조 (추가분)

```
src/
  dev/
    devConfig.js      — zustand dev store + localStorage + URL export
    DevPanel.jsx      — 접이식 패널 UI
```

---

## 테스트

### devConfig.test.js (신규)
- isDevMode: URL에 ?dev=1 있으면 true, 없으면 false
- setSpawnRange: min/max 설정 → 상태 반영
- setSpawnRange: min > max → max를 min으로 조정
- resetAll: defaults로 복원
- exportURL: ?dev=1&config=base64 형식 반환

### logic.js 테스트 수정
- randomStartVal(): 기본값(1~3) 동작 확인
- randomStartVal(5, 10): 5~10 범위 반환 확인
- doMove(tiles, dir, 5, 10): 스폰 타일의 val이 5~10 범위

### animals.js 테스트 추가
- setActiveAnimals: 커스텀 배열 적용 시 getAnimal 결과 변경 확인
- setActiveAnimals(null): 기본 ANIMALS로 복원 확인
- getActiveAnimals: 현재 활성 배열 반환

---

## 완료 기준

- [ ] `src/dev/devConfig.js` — zustand store, localStorage persist, URL export
- [ ] `src/dev/DevPanel.jsx` — 접이식 패널, spawn 슬라이더, tier threshold 편집
- [ ] `src/game/logic.js` — randomStartVal(min, max) 파라미터 추가, doMove에 전달
- [ ] `src/game/animals.js` — setActiveAnimals/getActiveAnimals 추가, 함수들이 activeAnimals 참조
- [ ] `src/App.jsx` — isDevMode() 체크, DevPanel 렌더, tierOverrides 적용
- [ ] `?dev=1` 없으면 프로덕션 동작에 영향 없음
- [ ] dev 패널에서 spawn 범위 변경 → 즉시 반영
- [ ] dev 패널에서 tier threshold 변경 → 즉시 반영
- [ ] URL 내보내기 → 해당 URL로 접속 시 같은 설정 적용
- [ ] npm test 전체 통과
- [ ] npm run build 에러 없음

---

## 주의사항

1. **logic.js 순수성 유지** — dev store를 직접 import하지 않는다. 파라미터로 주입.
2. **dev 모드가 아닐 때 성능 영향 없음** — isDevMode() false면 DevPanel 렌더 안 함, dev store 구독 안 함.
3. **localStorage 키 분리** — `animal-merge:dev-config` 사용. 점수 관련 키와 충돌 없음.
4. **tierOverrides 적용 시 기존 게임 상태** — tier가 바뀌면 보드의 타일 외형이 즉시 변경됨. 게임 로직(canMerge)도 새 threshold 기준으로 동작. 진행 중인 게임이 있으면 restart 권장 — 하지만 강제하지 않음.
5. **DevPanel의 input 이벤트와 게임 입력 충돌** — DevPanel 내부의 input/range에 `onKeyDown stopPropagation` 적용하여 화살표 키가 게임으로 전달되지 않도록.
