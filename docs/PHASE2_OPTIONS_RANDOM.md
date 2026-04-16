# Phase 2 — 옵션 시스템 뼈대 + 랜덤숫자 옵션

## 목표
gameStore에 옵션 시스템을 도입하고, 첫 번째 옵션인 `randomSpawn`을 구현한다.
프로그레시브 바 UI까지 포함. 기존 바닐라 동작은 100% 유지.

## 선행 조건
- Phase 1 완료 (필수는 아니지만 권장)

## 실행 순서

### 1. CLAUDE.md 읽기
프로젝트 루트의 CLAUDE.md를 읽고 기존 구조 확인.
특히 확인할 것:
- `src/store/gameStore.js`의 state shape, doMove 구현
- `src/game/constants.js`의 ANIMALS 배열, getAnimalTier, canMerge
- `src/components/Tile.jsx`의 타일 렌더링 구조
- 새 타일 생성 로직 (spawn 위치 — doMove 내부 또는 별도 함수)

### 2. src/game/progress.js 생성

프로그레시브 바 계산 순수 함수. React 의존 없음, 사이드이펙트 없음.

```javascript
// src/game/progress.js
import { ANIMALS, getAnimalTier } from './constants.js';

/**
 * 타일의 진화 진행도를 계산한다.
 * @param {number} val - 타일의 현재 값
 * @returns {{ current: number, max: number, percent: number } | null}
 *   null이면 프로그레시브 바를 표시하지 않음 (최고 tier)
 */
export function getProgress(val) {
  const tier = getAnimalTier(val);
  const animal = ANIMALS[tier];
  const prevThreshold = tier === 0 ? 0 : ANIMALS[tier - 1].threshold;
  const currentThreshold = animal.threshold;

  if (currentThreshold === Infinity) return null;

  return {
    current: val - prevThreshold,
    max: currentThreshold - prevThreshold,
    percent: (val - prevThreshold) / (currentThreshold - prevThreshold),
  };
}
```

### 3. gameStore.js 수정 — options 상태 추가

state에 options 객체를 추가한다:

```javascript
// 초기 상태에 추가
options: {
  items: false,
  randomSpawn: false,
},

// 액션 추가
setOptions: (newOptions) => set((state) => ({
  options: { ...state.options, ...newOptions },
})),
```

### 4. gameStore.js 수정 — spawn 로직에 옵션 분기

새 타일 생성 시 사용하는 spawnValues를 options.randomSpawn에 따라 변경한다.

기존 코드를 찾아서 (새 타일 val 결정 부분):
```javascript
// 기존: 3 또는 6 중 랜덤
const val = Math.random() < 0.5 ? 3 : 6;
```

다음과 같이 변경:
```javascript
const spawnValues = get().options.randomSpawn ? [1, 2, 3, 4, 5, 6] : [3, 6];
const val = spawnValues[Math.floor(Math.random() * spawnValues.length)];
```

⚠️ 실제 코드의 spawn 방식을 확인한 뒤 정확한 위치에 적용할 것.
기존 spawn 로직의 구조를 최대한 유지하고, 분기만 추가한다.

### 5. Tile.jsx 수정 — 프로그레시브 바 렌더링

```jsx
// Tile.jsx에 추가
import { getProgress } from '../game/progress.js';
import { useGameStore } from '../store/gameStore.js'; // 이미 import 되어 있을 수 있음

// 컴포넌트 내부
const randomSpawn = useGameStore((s) => s.options.randomSpawn);

// 렌더링 부분에 추가 (타일 내부 하단)
{randomSpawn && (() => {
  const progress = getProgress(tile.val);
  if (!progress) return null;
  return (
    <div style={{
      position: 'absolute',
      bottom: 2,
      left: 4,
      right: 4,
      height: 3,
      borderRadius: 1.5,
      backgroundColor: `${animal.bg}88`,  // 반투명 배경
      overflow: 'hidden',
    }}>
      <div style={{
        width: `${progress.percent * 100}%`,
        height: '100%',
        backgroundColor: animal.border,
        borderRadius: 1.5,
        transition: 'width 0.2s ease',
      }} />
    </div>
  );
})()}
```

⚠️ 위 코드는 참고용. Tile.jsx의 실제 구조(CSS 방식, 스타일 패턴)를 확인하고 맞춰서 작성할 것.
특히 position: relative가 타일 컨테이너에 있는지 확인.

### 6. 개발용 토글 UI 생성

```jsx
// src/components/OptionToggles.jsx
import { useGameStore } from '../store/gameStore.js';

export default function OptionToggles() {
  const options = useGameStore((s) => s.options);
  const setOptions = useGameStore((s) => s.setOptions);
  const phase = useGameStore((s) => s.phase);

  // 게임 진행 중에는 변경 불가
  const disabled = phase !== 'idle' || useGameStore((s) => s.score) > 0;
  // ↑ 게임이 시작된 후에는 비활성. 정확한 조건은 기존 상태 구조 확인 후 조정.

  return (
    <div style={{ display: 'flex', gap: 8, padding: '8px 0', fontSize: 14 }}>
      <label style={{ opacity: disabled ? 0.5 : 1, cursor: disabled ? 'default' : 'pointer' }}>
        <input
          type="checkbox"
          checked={options.randomSpawn}
          disabled={disabled}
          onChange={(e) => setOptions({ randomSpawn: e.target.checked })}
        />
        {' '}랜덤숫자
      </label>
      <label style={{ opacity: disabled ? 0.5 : 1, cursor: disabled ? 'default' : 'pointer' }}>
        <input
          type="checkbox"
          checked={options.items}
          disabled={disabled}
          onChange={(e) => setOptions({ items: e.target.checked })}
        />
        {' '}아이템
      </label>
    </div>
  );
}
```

이 컴포넌트를 App.jsx 또는 게임 화면 상단에 배치한다.
기존 레이아웃을 확인하고 자연스러운 위치에 넣을 것.

⚠️ 아이템 체크박스는 Phase 3까지는 기능 없음. UI만 노출.

### 7. reviewer 에이전트 실행

```bash
claude --agent reviewer
```

검증 대상:
- progress.js의 순수성 (React 의존 없음, 사이드이펙트 없음)
- getProgress 경계값 (tier 0 최소값, threshold 직전/직후, 최고 tier)
- gameStore의 options 기본값이 기존 동작에 영향 없는지

reviewer FAIL 시 메인이 직접 수정.

### 8. test-gen 에이전트 실행

```bash
claude --agent test-gen
```

생성할 테스트:
- `src/__tests__/game/progress.test.js`
  - getProgress 기본 동작
  - tier 0 경계값 (val=0, val=5, val=6)
  - tier 전환 시 percent 계산
  - 최고 tier(Infinity) → null 반환
  - 각 tier별 current/max/percent 정확성

- `src/__tests__/store/gameStore.test.js`에 추가 (기존 파일에 describe 블록 추가)
  - options 기본값 확인 (items: false, randomSpawn: false)
  - setOptions 동작
  - randomSpawn: true일 때 spawn 값이 1~6 범위인지
  - randomSpawn: false일 때 spawn 값이 3 또는 6인지

### 9. 전체 테스트 실행

```bash
npx vitest run --reporter=verbose
```

기존 130개 + 신규 전부 통과 확인.
실패 시 test-analyzer 에이전트로 수정 (최대 3회).

### 10. integrator 에이전트 실행

```bash
claude --agent integrator
```

특히 확인할 것:
- options 상태가 Tile.jsx selector까지 올바르게 전달되는지
- randomSpawn 토글 시 리렌더링 범위
- 프로그레시브 바 CSS가 기존 타일 애니메이션(slide, pop)과 충돌하지 않는지

Critical 있으면 메인이 수정.

## 완료 기준
- [ ] `src/game/progress.js` 생성, 순수 함수
- [ ] gameStore에 options 상태 + setOptions 액션 추가
- [ ] spawn 로직에 randomSpawn 옵션 분기 적용
- [ ] Tile.jsx에 프로그레시브 바 렌더링 (randomSpawn일 때만)
- [ ] OptionToggles.jsx 생성, 게임 화면에 배치
- [ ] reviewer PASS
- [ ] 기존 130개 테스트 전부 통과 (바닐라 동작 동일 검증)
- [ ] 신규 테스트 전부 통과
- [ ] integrator Critical 없음

## 수정 대상 파일
- 신규: `src/game/progress.js`
- 신규: `src/components/OptionToggles.jsx`
- 신규: `src/__tests__/game/progress.test.js`
- 수정: `src/store/gameStore.js`
- 수정: `src/components/Tile.jsx`
- 수정: `src/__tests__/store/gameStore.test.js` (추가)
- 수정: App.jsx 또는 게임 레이아웃 (OptionToggles 배치)

## 절대 수정하지 않는 파일
- `src/game/constants.js` — ANIMALS, getAnimalTier, canMerge 등 그대로
