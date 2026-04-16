# CARD_SPAWN — 카드 UI 업그레이드 + 1~3 랜덤 스폰

## 전제 조건

TIER_UPGRADE 완료 후 실행. animals.js가 11tier로 확장된 상태.

## 실행 모드

싱글 커맨드 자율 완료. 질문하지 않는다. 에러 시 자체 수정.

---

## 실행 순서

1. `src/game/logic.js` — randomStartVal 변경
2. `src/game/animals.js` — 영문 이름(eng) 필드 추가
3. `src/components/Tile.jsx` — 카드 UI 업그레이드
4. `src/App.css` — 필요한 keyframe/class 추가 (있으면)
5. test-gen 에이전트 위임 → 변경 부분 테스트 생성
6. npm test → 실패 시 test-analyzer 위임 (최대 3회)
7. npm run build 확인
8. 완료 기준 체크 → "✅ CARD_SPAWN 완료" 출력

---

## 1. `src/game/logic.js` — randomStartVal 변경

이 함수만 변경. 나머지는 그대로.

```js
// 변경 전
export function randomStartVal() {
  return Math.random() < 0.8 ? 3 : 6;
}

// 변경 후
export function randomStartVal() {
  return Math.floor(Math.random() * 3) + 1;  // 1, 2, 3 균등
}
```

---

## 2. `src/game/animals.js` — eng 필드 추가

ANIMALS 배열의 각 항목에 `eng` 필드 추가. 기존 필드는 수정 없음.

```js
export const ANIMALS = [
  { tier: 0,  name: '햄스터', eng: 'HAMSTER',  face: '🐹', bg: '#FFD6E0', border: '#FFB3C6', text: '#C2185B', threshold: 6    },
  { tier: 1,  name: '토끼',   eng: 'RABBIT',   face: '🐰', bg: '#E8DEF8', border: '#C9B8F0', text: '#6A1B9A', threshold: 12   },
  { tier: 2,  name: '여우',   eng: 'FOX',      face: '🦊', bg: '#FFF3E0', border: '#FFCC80', text: '#E65100', threshold: 24   },
  { tier: 3,  name: '펭귄',   eng: 'PENGUIN',  face: '🐧', bg: '#BBDEFB', border: '#90CAF9', text: '#1565C0', threshold: 48   },
  { tier: 4,  name: '판다',   eng: 'PANDA',    face: '🐼', bg: '#E0E0E0', border: '#BDBDBD', text: '#37474F', threshold: 96   },
  { tier: 5,  name: '곰',     eng: 'BEAR',     face: '🐻', bg: '#B2EBF2', border: '#80DEEA', text: '#00838F', threshold: 192  },
  { tier: 6,  name: '사자',   eng: 'LION',     face: '🦁', bg: '#FFE0B2', border: '#FFCC80', text: '#E65100', threshold: 384  },
  { tier: 7,  name: '코끼리', eng: 'ELEPHANT', face: '🐘', bg: '#B2EBF2', border: '#80DEEA', text: '#006064', threshold: 768  },
  { tier: 8,  name: '고래',   eng: 'WHALE',    face: '🐋', bg: '#E1F5FE', border: '#81D4FA', text: '#01579B', threshold: 1536 },
  { tier: 9,  name: '드래곤', eng: 'DRAGON',   face: '🐲', bg: '#FFCDD2', border: '#EF9A9A', text: '#B71C1C', threshold: 3072 },
  { tier: 10, name: '유니콘', eng: 'UNICORN',  face: '🦄', bg: '#F3E5F5', border: '#CE93D8', text: '#6A1B9A', threshold: Infinity },
];
```

---

## 3. `src/components/Tile.jsx` — 카드 UI 업그레이드

### 추가 요소

1. **영문 이름 라벨** — 이모지 아래, val 아래에 소형 영문 이름
2. **프로그레스 바** — 카드 하단 3px. 현재 val의 진화 진행률 표시
3. **tier 장식** — 우상단. tier 3부터 다이아몬드(✦), tier 9~10은 별(★)
4. **테두리 두께 차등** — tier 0~5: 2px, tier 6+: 3px
5. **내부 링** — 테두리 안쪽 반투명 보더 (입체감)

### 프로그레스 계산 헬퍼 (Tile.jsx 내부 또는 animals.js에 추가)

```js
function getProgress(val) {
  const tier = getAnimalTier(val);
  const animal = ANIMALS[tier];
  if (animal.threshold === Infinity) return 1;
  const low = tier === 0 ? 0 : ANIMALS[tier - 1].threshold;
  const range = animal.threshold - low;
  return range > 0 ? (val - low) / range : 0;
}
```

### tier 장식 헬퍼

```js
function getTierDeco(tier) {
  if (tier <= 2) return null;
  if (tier <= 5) return '✦'.repeat(tier - 2);        // T3: ✦, T4: ✦✦, T5: ✦✦✦
  if (tier <= 8) return '✦✦✦' + '★'.repeat(tier - 5); // T6: ✦✦✦★, T7: ✦✦✦★★, T8: ✦✦✦★★★
  return '★'.repeat(tier - 6);                         // T9: ★★★, T10: ★★★★
}
```

### Tile.jsx 최종 코드 (복붙)

```jsx
import { getAnimal, getAnimalTier, ANIMALS } from '../game/animals.js';
import { GAP, TILE_PX, SLIDE_MS } from '../game/constants.js';

const tileUnit = `(clamp(58px, calc((100vw - 5 * ${GAP}px) / 4), ${TILE_PX}px) + ${GAP}px)`;
const tileSize = `clamp(58px, calc((100vw - 5 * ${GAP}px) / 4), ${TILE_PX}px)`;
const pos = (idx) => `calc(${idx} * ${tileUnit} + ${GAP}px)`;

function getProgress(val) {
  const tier = getAnimalTier(val);
  const animal = ANIMALS[tier];
  if (animal.threshold === Infinity) return 1;
  const low = tier === 0 ? 0 : ANIMALS[tier - 1].threshold;
  const range = animal.threshold - low;
  return range > 0 ? (val - low) / range : 0;
}

function getTierDeco(tier) {
  if (tier <= 2) return null;
  if (tier <= 5) return '\u2726'.repeat(tier - 2);
  if (tier <= 8) return '\u2726\u2726\u2726' + '\u2605'.repeat(tier - 5);
  return '\u2605'.repeat(tier - 6);
}

export default function Tile({ tile, phase }) {
  const { val, r, c, fromR, fromC, merged, evolved, isNew } = tile;
  const animal = getAnimal(val);
  const tier = getAnimalTier(val);
  const progress = getProgress(val);
  const deco = getTierDeco(tier);

  const dr = fromR - r;
  const dc = fromC - c;

  let animationClass = '';
  let extraStyle = {};

  if (phase === 'slide') {
    if (!isNew && (dr !== 0 || dc !== 0)) {
      animationClass = 'tile-slide-anim';
      extraStyle = {
        '--from-x': `calc(${dc} * ${tileUnit})`,
        '--from-y': `calc(${dr} * ${tileUnit})`,
        '--slide-ms': `${SLIDE_MS}ms`,
      };
    }
  } else if (phase === 'pop' || phase === 'idle') {
    if (isNew) animationClass = 'tile-spawn-anim';
    else if (merged && evolved) animationClass = 'tile-evolve-anim';
    else if (merged) animationClass = 'tile-merge-anim';
  }

  const opacity = phase === 'slide' && isNew ? 0 : 1;
  const borderWidth = tier >= 6 ? 3 : 2;

  const style = {
    position: 'absolute',
    top: pos(r),
    left: pos(c),
    width: tileSize,
    height: tileSize,
    opacity,
    backgroundColor: animal.bg,
    border: `${borderWidth}px solid ${animal.border}`,
    color: animal.text,
    borderRadius: '8px',
    display: 'flex',
    flexDirection: 'column',
    alignItems: 'center',
    justifyContent: 'center',
    userSelect: 'none',
    fontWeight: 'bold',
    boxSizing: 'border-box',
    zIndex: merged ? 2 : 1,
    overflow: 'hidden',
    ...extraStyle,
  };

  return (
    <div style={style} className={animationClass}>
      {/* 내부 링 */}
      <div
        style={{
          position: 'absolute',
          inset: 0,
          borderRadius: '6px',
          border: `1px solid ${animal.border}44`,
          pointerEvents: 'none',
        }}
      />
      {/* tier 장식 */}
      {deco && (
        <div
          style={{
            position: 'absolute',
            top: '2px',
            right: '3px',
            fontSize: 'clamp(6px, 1.2vw, 8px)',
            opacity: 0.5,
            color: animal.text,
            lineHeight: 1,
            letterSpacing: '-1px',
            zIndex: 2,
          }}
        >
          {deco}
        </div>
      )}
      {/* 이모지 */}
      <span style={{ fontSize: 'clamp(20px, 4vw, 28px)', lineHeight: 1, position: 'relative', zIndex: 2 }}>
        {animal.face}
      </span>
      {/* 숫자 */}
      <span style={{ fontSize: 'clamp(10px, 2vw, 13px)', lineHeight: 1, marginTop: '1px', position: 'relative', zIndex: 2 }}>
        {val}
      </span>
      {/* 영문 이름 */}
      <span
        style={{
          fontSize: 'clamp(6px, 1.2vw, 8px)',
          lineHeight: 1,
          marginTop: '0px',
          opacity: 0.6,
          position: 'relative',
          zIndex: 2,
          letterSpacing: '0.5px',
        }}
      >
        {animal.eng}
      </span>
      {/* 프로그레스 바 */}
      <div style={{ position: 'absolute', bottom: 0, left: 0, right: 0, height: '3px', zIndex: 2 }}>
        <div style={{ position: 'absolute', inset: 0, backgroundColor: animal.text, opacity: 0.15 }} />
        <div
          style={{
            position: 'absolute',
            top: 0,
            bottom: 0,
            left: 0,
            width: `${Math.round(progress * 100)}%`,
            backgroundColor: animal.text,
            opacity: 0.5,
          }}
        />
      </div>
    </div>
  );
}
```

---

## 테스트 변경

### `src/__tests__/game/logic.test.js`

randomStartVal 관련 테스트:

```js
// 변경 전
expect([3, 6]).toContain(randomStartVal());

// 변경 후
expect([1, 2, 3]).toContain(randomStartVal());
```

doMove 스폰 관련 테스트도 동일하게 수정:

```js
// 새 타일의 val이 1, 2, 3 중 하나
expect([1, 2, 3]).toContain(newTile.val);
```

### `src/__tests__/store/gameStore.test.js`

init 테스트:

```js
// 변경 전
expect([3, 6]).toContain(tile.val);

// 변경 후
expect([1, 2, 3]).toContain(tile.val);
```

### test-gen에 추가 지시

Tile.jsx의 `getProgress`, `getTierDeco` 함수에 대한 유닛 테스트 추가:

**getProgress:**
- val 0 → 0 (tier 0 시작)
- val 3 → 0.5 (tier 0의 50%)
- val 5 → 0.833... (tier 0의 83%)
- val 6 → 0 (tier 1 시작)
- val 3072 → 1 (최종 tier, threshold Infinity)

**getTierDeco:**
- tier 0~2 → null
- tier 3 → '✦'
- tier 5 → '✦✦✦'
- tier 9 → '★★★'
- tier 10 → '★★★★'

이 함수들이 Tile.jsx 내부에 있으면 별도 export하거나, 테스트에서 직접 복제하여 테스트.
**권장: `getProgress`와 `getTierDeco`를 `animals.js`로 이동하고 export.** 순수 함수이므로 game/ 디렉토리가 적합.

---

## 완료 기준

- [ ] `src/game/logic.js` — randomStartVal이 1, 2, 3 균등 반환
- [ ] `src/game/animals.js` — eng 필드 추가, getProgress/getTierDeco 함수 추가 (export)
- [ ] `src/components/Tile.jsx` — 영문 이름, 프로그레스 바, tier 장식, 테두리 차등, 내부 링
- [ ] 기존 테스트의 val 3/6 참조 → 1/2/3으로 수정
- [ ] getProgress, getTierDeco 테스트 추가
- [ ] npm test 전체 통과
- [ ] npm run build 에러 없음
