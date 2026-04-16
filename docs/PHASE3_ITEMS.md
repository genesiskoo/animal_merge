# Phase 3 — 아이템 옵션

## 목표
`options.items === true`일 때 합체 시 랜덤 아이템 드롭, 아이템 슬롯 2칸,
폭탄(타일 제거)/더블(점수 2배) 사용 기능을 구현한다.

## 선행 조건
- Phase 2 완료 (options 시스템이 gameStore에 존재해야 함)

## 실행 순서

### 1. CLAUDE.md 읽기
프로젝트 루트의 CLAUDE.md를 읽고 기존 구조 확인.
특히 확인할 것:
- `src/store/gameStore.js`의 doMove 내부 합체 처리 흐름
- 합체 시 점수 계산 위치
- phase 상태 머신 (idle → slide → pop → idle)
- `src/hooks/useInput.js`의 터치/스와이프 입력 구조
- Phase 2에서 추가된 options 상태

### 2. src/game/items.js 생성

아이템 드롭 판정 순수 함수. React 의존 없음, 사이드이펙트 없음.

```javascript
// src/game/items.js
export const ITEM_TYPES = {
  BOMB: 'bomb',
  DOUBLE: 'double',
};

export const DROP_RATES = {
  [ITEM_TYPES.BOMB]: 0.15,
  [ITEM_TYPES.DOUBLE]: 0.10,
};

export const MAX_ITEM_SLOTS = 2;

/**
 * 합체 후 아이템 드롭 판정
 * @param {number} currentItemCount - 현재 보유 아이템 수
 * @param {number} [roll] - 테스트용 주입값 (0~1). 생략 시 Math.random()
 * @returns {{ type: string } | null}
 */
export function rollItemDrop(currentItemCount, roll) {
  if (currentItemCount >= MAX_ITEM_SLOTS) return null;

  const r = roll ?? Math.random();
  if (r < DROP_RATES[ITEM_TYPES.BOMB]) return { type: ITEM_TYPES.BOMB };
  if (r < DROP_RATES[ITEM_TYPES.BOMB] + DROP_RATES[ITEM_TYPES.DOUBLE]) return { type: ITEM_TYPES.DOUBLE };
  return null;
}
```

### 3. gameStore.js 수정 — 아이템 상태 추가

초기 상태에 추가:
```javascript
items: [],            // [{ type: 'bomb' }, { type: 'double' }] 최대 2개
activeItem: null,     // 'bomb' | 'double' | null
doubleActive: false,  // 더블 효과 활성 상태
```

액션 추가:

```javascript
// 아이템 활성화 (슬롯 탭)
useItem: (index) => set((state) => {
  const item = state.items[index];
  if (!item) return state;

  if (item.type === ITEM_TYPES.BOMB) {
    // 이미 폭탄 모드이면 취소
    if (state.activeItem === 'bomb') return { activeItem: null };
    return { activeItem: 'bomb', _bombItemIndex: index };
  }

  if (item.type === ITEM_TYPES.DOUBLE) {
    // 더블 활성화 + 슬롯에서 제거
    const newItems = [...state.items];
    newItems.splice(index, 1);
    return { items: newItems, doubleActive: true, activeItem: null };
  }

  return state;
}),

// 아이템 사용 취소
cancelItem: () => set({ activeItem: null }),

// 폭탄 적용 (타일 탭)
applyBomb: (row, col) => set((state) => {
  if (state.activeItem !== 'bomb') return state;

  const newGrid = state.grid.map(r => [...r]);
  if (!newGrid[row][col]) return { activeItem: null }; // 빈 칸 탭 → 취소

  newGrid[row][col] = null; // 타일 제거, 점수 없음

  const newItems = [...state.items];
  newItems.splice(state._bombItemIndex, 1);

  return {
    grid: newGrid,
    items: newItems,
    activeItem: null,
    _bombItemIndex: undefined,
  };
}),
```

⚠️ 위 코드는 참고용. gameStore의 실제 state shape(grid 구조, 타일 객체 구조)를 확인하고 맞출 것.
특히 grid가 2D 배열인지, flat 배열인지, 타일 객체가 어떤 필드를 가지는지 확인 필수.

### 4. gameStore.js 수정 — doMove에 아이템 드롭 + 더블 적용

doMove 내부, 합체 처리 후 아래 로직을 추가:

```javascript
// 합체가 발생한 경우 (moved === true이고 합체가 있었을 때)
if (get().options.items && mergeOccurred) {
  const currentItems = get().items;
  const drop = rollItemDrop(currentItems.length);
  if (drop) {
    set({ items: [...currentItems, drop] });
    // TODO: 드롭 사운드 (sfx.js, 나중에 추가)
  }
}

// 더블 효과 적용
if (get().doubleActive && mergeOccurred) {
  // 첫 번째 합체의 점수를 2배로
  // 점수 계산 위치를 확인해서 정확한 곳에 적용
  scoreGained *= 2;
  set({ doubleActive: false });
}
```

⚠️ mergeOccurred 변수가 기존 코드에 있는지 확인.
없으면 합체 발생 여부를 추적하는 로직을 추가해야 함.
doMove의 실제 흐름을 완전히 파악한 뒤 정확한 위치에 삽입할 것.

### 5. gameStore.js 수정 — 게임 리셋 시 아이템 초기화

init 또는 reset 함수에 아이템 상태 초기화 추가:
```javascript
items: [],
activeItem: null,
doubleActive: false,
```

### 6. src/components/ItemSlots.jsx 생성

```jsx
// src/components/ItemSlots.jsx
import { useGameStore } from '../store/gameStore.js';

const ITEM_EMOJI = {
  bomb: '💣',
  double: '✨',
};

export default function ItemSlots() {
  const items = useGameStore((s) => s.items);
  const activeItem = useGameStore((s) => s.activeItem);
  const doubleActive = useGameStore((s) => s.doubleActive);
  const useItem = useGameStore((s) => s.useItem);
  const options = useGameStore((s) => s.options);

  if (!options.items) return null;

  const slots = [0, 1]; // 2칸 고정

  return (
    <div style={{
      display: 'flex',
      gap: 8,
      justifyContent: 'center',
      padding: '8px 0',
    }}>
      {slots.map((i) => {
        const item = items[i];
        const isActive = item && activeItem === item.type;

        return (
          <button
            key={i}
            onClick={() => item && useItem(i)}
            style={{
              width: 48,
              height: 48,
              border: item
                ? isActive ? '2px solid #FF6B6B' : '2px solid #CCC'
                : '2px dashed #DDD',
              borderRadius: 8,
              backgroundColor: isActive ? '#FFF0F0' : '#FFF',
              fontSize: 24,
              cursor: item ? 'pointer' : 'default',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              transition: 'all 0.15s ease',
            }}
          >
            {item ? ITEM_EMOJI[item.type] : ''}
          </button>
        );
      })}
      {doubleActive && (
        <span style={{ fontSize: 12, color: '#FF6B6B', alignSelf: 'center' }}>
          ×2 활성!
        </span>
      )}
    </div>
  );
}
```

⚠️ 스타일은 기존 프로젝트의 패턴(Tailwind vs inline)을 확인하고 맞출 것.

### 7. Board.jsx 수정 — 폭탄 타겟 모드

activeItem === 'bomb'일 때 타일 탭 처리를 추가한다.

기존 Board.jsx에서 타일/셀 클릭 이벤트를 확인하고:
- activeItem === 'bomb'이면 스와이프 입력을 차단하고, 타일 탭 시 applyBomb(row, col) 호출
- 빈 셀 또는 보드 바깥 탭 시 cancelItem() 호출

⚠️ 스와이프(useInput.js)와 탭의 구분이 핵심.
기존 useInput이 pointerdown/pointerup 기반이면:
- 이동 거리가 10px 미만이면 탭으로 판정
- activeItem === 'bomb'일 때만 탭 처리 활성
- 그 외에는 기존 스와이프 동작 유지

정확한 구현은 useInput.js의 현재 코드를 확인한 뒤 결정.

### 8. ItemSlots를 게임 레이아웃에 배치

App.jsx 또는 게임 레이아웃에서 Board 아래에 ItemSlots 배치:
```jsx
<Board />
<ItemSlots />
```

### 9. reviewer 에이전트 실행

```bash
claude --agent reviewer
```

검증 대상:
- items.js의 순수성
- rollItemDrop 경계값 (roll=0, roll=0.149, roll=0.15, roll=0.249, roll=0.25, roll=1)
- 슬롯 가득 찬 상태에서 드롭 시도
- applyBomb의 grid 불변성 (원본 grid 수정하지 않는지)
- doubleActive가 합체 없는 스와이프에서 소모되지 않는지

reviewer FAIL 시 메인이 직접 수정.

### 10. test-gen 에이전트 실행

```bash
claude --agent test-gen
```

생성할 테스트:

**`src/__tests__/game/items.test.js` (신규)**
- rollItemDrop 기본 동작
- roll=0 → 폭탄
- roll=0.14 → 폭탄
- roll=0.15 → 더블
- roll=0.24 → 더블
- roll=0.25 → null
- roll=0.99 → null
- currentItemCount=2 → 항상 null
- currentItemCount=0, 1에서는 정상 판정

**`src/__tests__/store/gameStore.test.js`에 아이템 describe 블록 추가**
- items 초기값 빈 배열
- useItem으로 폭탄 활성화
- useItem으로 더블 활성화 → doubleActive true + 슬롯에서 제거
- cancelItem으로 폭탄 취소
- applyBomb으로 타일 제거 → 해당 셀 null
- 빈 셀에 applyBomb → 취소만 됨
- 게임 리셋 시 아이템 초기화 확인
- options.items=false일 때 합체해도 드롭 안 됨
- options.items=true일 때 합체하면 드롭 판정 실행됨

### 11. 전체 테스트 실행

```bash
npx vitest run --reporter=verbose
```

전부 통과 확인. 실패 시 test-analyzer 에이전트로 수정 (최대 3회).

### 12. integrator 에이전트 실행

```bash
claude --agent integrator
```

특히 확인할 것:
- activeItem='bomb'일 때 스와이프 입력이 차단되는지
- 폭탄 모드에서 빠른 연타 시 race condition
- doubleActive 상태에서 연속 합체 시 첫 번째만 2배인지
- 아이템 드롭이 phase 상태 머신(idle→slide→pop→idle)과 충돌하지 않는지
- 모바일에서 탭 vs 스와이프 구분이 정확한지

Critical 있으면 메인이 수정.

## 완료 기준
- [ ] `src/game/items.js` 생성, 순수 함수
- [ ] gameStore에 items/activeItem/doubleActive 상태 + 액션 추가
- [ ] doMove에 아이템 드롭 + 더블 점수 2배 로직 적용
- [ ] `src/components/ItemSlots.jsx` 생성, 게임 화면에 배치
- [ ] Board.jsx에 폭탄 타겟 모드 (탭 vs 스와이프 구분)
- [ ] 게임 리셋 시 아이템 상태 초기화
- [ ] options.items=false일 때 아이템 관련 동작 전부 비활성
- [ ] reviewer PASS
- [ ] 전체 테스트 통과 (기존 + 신규)
- [ ] integrator Critical 없음

## 수정 대상 파일
- 신규: `src/game/items.js`
- 신규: `src/components/ItemSlots.jsx`
- 신규: `src/__tests__/game/items.test.js`
- 수정: `src/store/gameStore.js` (아이템 상태/액션, doMove 수정)
- 수정: `src/components/Board.jsx` (폭탄 타겟 모드)
- 수정: `src/__tests__/store/gameStore.test.js` (아이템 테스트 추가)
- 수정: App.jsx 또는 레이아웃 (ItemSlots 배치)
- 수정 가능: `src/hooks/useInput.js` (탭 vs 스와이프 구분이 필요한 경우)

## 절대 수정하지 않는 파일
- `src/game/constants.js`
- `src/game/progress.js` (Phase 2에서 완성)
