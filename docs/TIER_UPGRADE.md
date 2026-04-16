# TIER_UPGRADE — 동물 티어 11단계 확장

## 실행 모드

싱글 커맨드 자율 완료. 질문하지 않는다. 에러 시 자체 수정.

---

## 실행 순서

1. `src/game/animals.js` 수정
2. `src/__tests__/game/animals.test.js` 수정
3. 기존 테스트 중 animals 관련 하드코딩된 값 수정
4. npm test 전체 실행 → 실패 시 test-analyzer 에이전트 위임 (최대 3회)
5. npm run build 확인
6. 완료 기준 체크 → "✅ TIER_UPGRADE 완료" 출력

---

## 변경 파일: `src/game/animals.js`

기존 8tier(0~7) → 11tier(0~10)로 확장.
함수(`getAnimalTier`, `getAnimal`, `canMerge`)는 **수정 없음** — 배열만 변경하면 자동 동작.

### 전체 교체 (복붙)

```js
export const ANIMALS = [
  { tier: 0,  name: '햄스터', face: '🐹', bg: '#FFD6E0', border: '#FFB3C6', text: '#C2185B', threshold: 6    },
  { tier: 1,  name: '토끼',   face: '🐰', bg: '#E8DEF8', border: '#C9B8F0', text: '#6A1B9A', threshold: 12   },
  { tier: 2,  name: '여우',   face: '🦊', bg: '#FFF3E0', border: '#FFCC80', text: '#E65100', threshold: 24   },
  { tier: 3,  name: '펭귄',   face: '🐧', bg: '#BBDEFB', border: '#90CAF9', text: '#1565C0', threshold: 48   },
  { tier: 4,  name: '판다',   face: '🐼', bg: '#E0E0E0', border: '#BDBDBD', text: '#37474F', threshold: 96   },
  { tier: 5,  name: '곰',     face: '🐻', bg: '#B2EBF2', border: '#80DEEA', text: '#00838F', threshold: 192  },
  { tier: 6,  name: '사자',   face: '🦁', bg: '#FFE0B2', border: '#FFCC80', text: '#E65100', threshold: 384  },
  { tier: 7,  name: '코끼리', face: '🐘', bg: '#B2EBF2', border: '#80DEEA', text: '#006064', threshold: 768  },
  { tier: 8,  name: '고래',   face: '🐋', bg: '#E1F5FE', border: '#81D4FA', text: '#01579B', threshold: 1536 },
  { tier: 9,  name: '드래곤', face: '🐲', bg: '#FFCDD2', border: '#EF9A9A', text: '#B71C1C', threshold: 3072 },
  { tier: 10, name: '유니콘', face: '🦄', bg: '#F3E5F5', border: '#CE93D8', text: '#6A1B9A', threshold: Infinity },
];

export function getAnimalTier(val) {
  for (let i = ANIMALS.length - 1; i >= 0; i--) {
    if (val >= (i === 0 ? 0 : ANIMALS[i - 1].threshold)) {
      return i;
    }
  }
  return 0;
}

export function getAnimal(val) {
  return ANIMALS[getAnimalTier(val)];
}

export function canMerge(valA, valB) {
  return getAnimalTier(valA) === getAnimalTier(valB);
}
```

### 티어 구조

| tier | 동물 | 이모지 | val 범위 | threshold |
|---|---|---|---|---|
| 0 | 햄스터 | 🐹 | 0~5 | 6 |
| 1 | 토끼 | 🐰 | 6~11 | 12 |
| 2 | 여우 | 🦊 | 12~23 | 24 |
| 3 | 펭귄 | 🐧 | 24~47 | 48 |
| 4 | 판다 | 🐼 | 48~95 | 96 |
| 5 | 곰 | 🐻 | 96~191 | 192 |
| 6 | 사자 | 🦁 | 192~383 | 384 |
| 7 | 코끼리 | 🐘 | 384~767 | 768 |
| 8 | 고래 | 🐋 | 768~1535 | 1536 |
| 9 | 드래곤 | 🐲 | 1536~3071 | 3072 |
| 10 | 유니콘 | 🦄 | 3072+ | ∞ |

---

## 테스트 수정: `src/__tests__/game/animals.test.js`

기존 테스트에서 동물 이름/tier 번호가 하드코딩되어 있으므로 새 tier에 맞게 수정.

### 테스트 커버 항목

**getAnimal / getAnimalTier 경계값:**
- val 0 → 햄스터 (tier 0)
- val 5 → 햄스터 (tier 0)
- val 6 → 토끼 (tier 1)
- val 11 → 토끼 (tier 1)
- val 12 → 여우 (tier 2)
- val 23 → 여우 (tier 2)
- val 24 → 펭귄 (tier 3)
- val 47 → 펭귄 (tier 3)
- val 48 → 판다 (tier 4)
- val 95 → 판다 (tier 4)
- val 96 → 곰 (tier 5)
- val 191 → 곰 (tier 5)
- val 192 → 사자 (tier 6)
- val 383 → 사자 (tier 6)
- val 384 → 코끼리 (tier 7)
- val 767 → 코끼리 (tier 7)
- val 768 → 고래 (tier 8)
- val 1535 → 고래 (tier 8)
- val 1536 → 드래곤 (tier 9)
- val 3071 → 드래곤 (tier 9)
- val 3072 → 유니콘 (tier 10)
- val 10000 → 유니콘 (tier 10)

**canMerge:**
- 같은 tier → true (val 3, val 5 → 둘 다 햄스터 → true)
- 다른 tier → false (val 5, val 6 → 햄스터 vs 토끼 → false)
- 새 tier 경계 (val 383, val 384 → 사자 vs 코끼리 → false)
- 최상위 tier (val 3072, val 5000 → 둘 다 유니콘 → true)

**ANIMALS 배열 검증:**
- 길이 11
- threshold가 오름차순
- 마지막 tier threshold === Infinity

---

## 다른 테스트 파일 영향 확인

### `src/__tests__/game/logic.test.js`
- 기존: val 3+3=6일 때 '양'으로 진화 확인 → '토끼'로 변경
- 기존: val 6이 tier 1인지 확인 → 여전히 tier 1 (토끼). 동물 이름 참조만 수정.
- `randomStartVal()` 반환값 검증은 현재 3 or 6 → 이 지시서에서는 변경하지 않음 (다음 작업에서 처리)

### `src/__tests__/store/gameStore.test.js`
- `expect([3, 6]).toContain(tile.val)` → 이 지시서에서는 변경하지 않음
- best/bestName 관련 → 리더보드 리팩토링에서 이미 변경됨

### `src/__tests__/integration.test.js`
- '돼지+돼지' → '햄스터+햄스터' 로 설명 변경
- val 3+3=6 결과 동물 이름 '양' → '토끼' 로 변경
- 체커보드 패턴 (val 3, val 6) → tier 0 vs tier 1 → canMerge false → **동일하게 동작** (수정 불필요할 수 있으나 동물 이름 참조가 있으면 수정)

**원칙: 테스트에서 동물 이름을 직접 참조하는 부분만 수정. 로직 자체는 동일.**

---

## 완료 기준

- [ ] `src/game/animals.js` — ANIMALS 배열 11개, threshold 2배씩 증가, 마지막 Infinity
- [ ] 함수 (`getAnimalTier`, `getAnimal`, `canMerge`) 동작 동일
- [ ] 기존 테스트에서 동물 이름/tier 번호 하드코딩된 부분 전부 신규 tier에 맞게 수정
- [ ] npm test 전체 통과
- [ ] npm run build 에러 없음

---

## 주의사항

1. **randomStartVal()은 이 작업에서 변경하지 않는다** — 다음 작업(CARD_SPAWN)에서 처리
2. **Tile.jsx도 이 작업에서 변경하지 않는다** — 다음 작업에서 처리
3. **gameStore의 best/bestName 관련 코드** — 리더보드 리팩토링에서 이미 변경되었을 수 있음. 현재 코드 기준으로 판단
4. **ANIMALS 배열의 tier 필드** — 배열 인덱스와 동일하지만 명시적으로 유지 (가독성)
