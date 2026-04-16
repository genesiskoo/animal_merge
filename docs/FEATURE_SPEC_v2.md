# Animal Merge — 기능 업데이트 스펙 v2

**작성일:** 2026-04-08
**범위:** 주간 리더보드 초기화 + 옵션 시스템 + 랜덤숫자 옵션 + 아이템 옵션 + 주간 룰 스케줄

---

## 0. 설계 원칙 (game_design_1.md 기반)

이번 업데이트의 목표는 현재 게임에 부족한 두 가지를 보강하는 것이다:
- **최적화 여지** — 내 판단이 결과에 영향을 주는 구조
- **랜덤 보상** — 예측 못한 보너스가 터지는 잭팟 순간

금지 사항:
- 첫 화면 기능 폭탄 금지
- 튜토리얼 없이 이해 가능해야 함
- 기존 바닐라 룰(core 로직)은 절대 수정하지 않음

---

## 1. 주간 리더보드 초기화

### 1.1 개요
매주 일요일 자정(KST) 리더보드를 초기화하여 주간 경쟁 사이클을 만든다.

### 1.2 기술 구현

**Vercel Cron Job**
- `vercel.json`에 cron 스케줄 추가
- 엔드포인트: `api/cron/weekly-reset.js`
- 스케줄: `0 15 * * 0` (UTC 15:00 일요일 = KST 월요일 00:00)
  - ⚠️ 일요일 저녁 12시 = 월요일 00:00 KST = 일요일 15:00 UTC

**Redis 작업**
- 리더보드 ZSET 삭제: `DEL leaderboard`
- 다음 주 룰 config 세팅: `SET weekly-rule:current {JSON}` (Phase 4에서 추가)
- 아카이빙 없음 (완전 삭제). 추후 유저 규모에 따라 아카이빙 추가 검토.

**API**
- `api/cron/weekly-reset.js` 신규 생성
  - Vercel Cron 전용 (CRON_SECRET 환경변수로 인증)
  - Redis ZSET 삭제 실행
  - (Phase 4에서) 다음 주 룰 config 세팅 추가
  - 실행 로그 응답
- 기존 `api/leaderboard.js`는 변경 없음

**환경변수 추가**
- `CRON_SECRET` — Vercel Cron 인증용 시크릿 (Vercel 대시보드에서 설정)

### 1.3 UI 변경
- 최소한으로: 리더보드 헤더에 "주간 랭킹" 텍스트 추가
- 리셋 타이밍 표시(카운트다운 vs 텍스트)는 추후 결정

---

## 2. 옵션 시스템 (아키텍처)

### 2.1 개요 — v1에서 변경된 점

**v1 설계 (폐기):** 독립 룰셋 파일 방식. vanilla.js / itemMode.js / variantMode.js 각각 별도 모듈.
**v2 설계 (확정):** 바닐라를 베이스로, 아이템/랜덤숫자를 ON/OFF 토글하는 옵션 방식.

변경 이유:
- 옵션이 늘어나면 독립 룰셋은 조합 수만큼 파일이 필요 (확장성 문제)
- 주간 스케줄 연동 시 `{ items: true, randomSpawn: false }` config 하나로 끝남
- 유저/관리자 모두 직관적

### 2.2 옵션 구조

```javascript
// gameStore.js에 추가되는 옵션 상태
options: {
  items: false,        // 아이템 드롭 ON/OFF
  randomSpawn: false,  // 랜덤 숫자(1~6) 생성 ON/OFF
},
```

- `items: false, randomSpawn: false` → 바닐라 (클래식)
- `items: true, randomSpawn: false` → 아이템 모드
- `items: false, randomSpawn: true` → 믹스 모드
- `items: true, randomSpawn: true` → 풀옵션

### 2.3 옵션이 영향을 주는 코드 지점

| 옵션 | 영향 받는 부분 | 변경 내용 |
|---|---|---|
| `randomSpawn` | 새 타일 생성 (spawn) | spawnValues [3,6] → [1,2,3,4,5,6] |
| `randomSpawn` | Tile.jsx 렌더링 | 프로그레시브 바 표시 (getProgress 사용) |
| `items` | 합체 후 처리 (doMove) | 아이템 드롭 판정 |
| `items` | UI | ItemSlots 컴포넌트 표시 |
| `items` | 입력 처리 | 폭탄 타겟 모드 (탭 vs 스와이프 구분) |

### 2.4 기존 코드 영향 최소화
- `constants.js`의 `ANIMALS`, `getAnimalTier`, `getAnimal`, `canMerge`는 **변경 없음**
- `gameStore.js`의 `doMove`에서 옵션을 확인하는 분기만 추가
- 옵션이 전부 false면 기존 동작과 100% 동일

### 2.5 룰 선택 UI

**개발 단계:** UI에 토글 노출하여 각 옵션을 빠르게 테스트
- 게임 화면 상단 또는 설정에 토글 스위치 2개 (아이템 ON/OFF, 랜덤숫자 ON/OFF)
- 게임 진행 중에는 변경 불가 (게임 시작 전 또는 게임오버 후에만)
- `DEV_MODE` 플래그로 표시/숨김 제어

**프로덕션 단계:** 토글 UI 숨김. 서버에서 주간 룰 config를 내려받아 적용
- 앱 시작 시 `api/weekly-rule.js` 호출 → options에 적용
- 토글 로직 자체는 그대로 유지, 입력 소스만 서버로 변경

### 2.6 프로그레시브 바 유틸 함수

`randomSpawn` 옵션이 켜지면 Tile.jsx에서 프로그레시브 바를 표시한다.
계산 로직은 순수 함수로 분리:

```javascript
// src/game/progress.js (신규)
import { ANIMALS, getAnimalTier } from './constants.js';

export function getProgress(val) {
  const tier = getAnimalTier(val);
  const animal = ANIMALS[tier];
  const prevThreshold = tier === 0 ? 0 : ANIMALS[tier - 1].threshold;
  const currentThreshold = animal.threshold;

  if (currentThreshold === Infinity) return null; // 최고 tier (유니콘)

  return {
    current: val - prevThreshold,
    max: currentThreshold - prevThreshold,
    percent: (val - prevThreshold) / (currentThreshold - prevThreshold),
  };
}
```

프로그레시브 바 동작 예시:
```
햄스터(val=2) + 햄스터(val=3) = 햄스터(val=5)  → 바: 5/6 (83%)
햄스터(val=5) + 햄스터(val=4) = 토끼(val=9)    → 바: 3/6 (50%)
토끼(val=9) + 토끼(val=8) = 여우(val=17)       → 바: 5/12 (42%)
```

프로그레시브 바 UI:
```
┌────────────────┐
│    🐹          │
│     3          │
│   HAMSTER      │
│ ████████░░░░░░ │  ← 3/6 = 50%
└────────────────┘
```
- 바 높이: 3~4px, 타일 하단 내부
- 바 색상: 해당 동물의 `border` 컬러
- 바 배경: 반투명 (동물의 `bg` 컬러 어둡게)
- 최고 tier(유니콘)는 바 없음
- `options.randomSpawn === false`이면 렌더링 안 함

---

## 3. 아이템 옵션

### 3.1 개요
`options.items === true`일 때 합체 시 랜덤으로 아이템이 드롭된다.
아이템 슬롯 2칸. 전략적 사용 타이밍이 핵심.

### 3.2 아이템 종류

| 아이템 | 이모지 | 효과 | 드롭 확률 |
|---|---|---|---|
| 폭탄 | 💣 | 지정한 타일 1개 제거 (점수 없음) | 합체 시 15% |
| 더블 | ✨ | 다음 1회 합체 점수 2배 | 합체 시 10% |

- 합산 드롭 확률: 25% (합체 1회당)
- 드롭 판정: 합체 성공 후 `Math.random()` → 0~0.15 폭탄, 0.15~0.25 더블, 0.25~ 없음
- 아이템 슬롯이 가득 찬 상태(2/2)에서 드롭 시: 무시 (슬롯 비워야 받을 수 있음)
- `options.items === false`이면 드롭 판정 자체를 건너뜀

### 3.3 아이템 사용 흐름

**폭탄 💣**
1. 아이템 슬롯에서 폭탄 탭
2. 보드가 "타겟 선택" 모드로 전환 (시각적 표시: 타일 흔들림 or 테두리 강조)
3. 타일 탭 → 해당 타일 제거, 빈칸 됨 (점수 없음, 주변 타일 이동 없음)
4. 취소: 폭탄 슬롯 다시 탭 or 보드 바깥 탭

**더블 ✨**
1. 아이템 슬롯에서 더블 탭 → 활성화 표시 (글로우 이펙트)
2. 다음 스와이프에서 발생하는 첫 번째 합체의 점수가 2배
3. 합체가 없는 스와이프 → 더블 유지 (낭비 안 됨)
4. 사용 후 슬롯에서 제거

### 3.4 상태 구조

```javascript
// gameStore 추가 상태 (options.items === true일 때만 활성)
items: [],              // [{ type: 'bomb' }, { type: 'double' }] 최대 2개
activeItem: null,       // 'bomb' | 'double' | null (사용 대기 중인 아이템)
doubleActive: false,    // 더블 효과 활성 상태

// 액션
useItem: (index) => {},       // 아이템 활성화
cancelItem: () => {},         // 아이템 사용 취소
applyBomb: (row, col) => {},  // 폭탄 적용
```

### 3.5 아이템 드롭 로직 (순수 함수)

```javascript
// src/game/items.js (신규)
export const ITEM_TYPES = {
  BOMB: 'bomb',
  DOUBLE: 'double',
};

export const DROP_RATES = {
  [ITEM_TYPES.BOMB]: 0.15,    // 0 ~ 0.15
  [ITEM_TYPES.DOUBLE]: 0.10,  // 0.15 ~ 0.25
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

### 3.6 UI 컴포넌트

```
src/components/
  ItemSlots.jsx         ← 아이템 슬롯 2칸 UI (보드 아래 배치)
```

- 보드 하단에 2칸 가로 배치
- 비어있으면 빈 슬롯 표시 (점선 테두리)
- 아이템 있으면 이모지 + 미세한 바운스 애니메이션
- `options.items === false`이면 컴포넌트 자체를 렌더링하지 않음
- 폭탄 타겟 모드는 Board.jsx 내부에서 처리 (별도 컴포넌트 불필요)

---

## 4. 주간 룰 스케줄

### 4.1 개요
관리자가 주간 룰 config를 설정하면, 매주 리셋 시 해당 룰이 적용된다.
개발 단계에서는 클라이언트 토글로 테스트하고, 프로덕션에서는 서버 config를 따른다.

### 4.2 Redis 데이터 구조

```javascript
// key: "weekly-rule:current"
// value (JSON string):
{
  "week": "2026-W16",
  "items": true,
  "randomSpawn": false,
  "label": "아이템 위크"
}
```

### 4.3 API

**`api/weekly-rule.js` (신규) — 현재 주간 룰 조회**
- GET: Redis에서 `weekly-rule:current` 읽어서 JSON 반환
- 키가 없으면 기본값 반환: `{ items: false, randomSpawn: false, label: "클래식" }`

**`api/cron/weekly-reset.js` (수정) — 리셋 시 다음 주 룰 세팅**
- 리더보드 초기화 + 다음 주 룰 config 세팅
- 다음 주 룰은 `weekly-rule:schedule` 키에서 읽거나, 없으면 기본값(바닐라)
- 관리자가 `weekly-rule:schedule`에 미리 다음 주 config를 넣어둠

**`api/admin/set-weekly-rule.js` (신규) — 관리자 룰 설정**
- POST: `ADMIN_SECRET` 환경변수로 인증
- body: `{ week: "2026-W17", items: true, randomSpawn: true, label: "풀옵션 위크" }`
- Redis `weekly-rule:schedule`에 저장

### 4.4 클라이언트 흐름

```
앱 시작
  → api/weekly-rule.js GET
  → 응답의 options를 gameStore.options에 적용
  → DEV_MODE일 때만 토글 UI 표시 (서버 값 오버라이드 가능)
  → 프로덕션에서는 서버 값 고정
```

### 4.5 환경변수 추가
- `ADMIN_SECRET` — 관리자 API 인증용 (Vercel 대시보드에서 설정)
- `DEV_MODE` — 클라이언트 토글 표시 여부 (Vite define 또는 환경변수)

---

## 5. 구현 순서

### Phase 1: 주간 리더보드 초기화
독립 작업. 다른 Phase에 의존성 없음.

### Phase 2: 옵션 시스템 뼈대 + 랜덤숫자 옵션
- gameStore에 options 구조 추가
- randomSpawn 옵션 구현 (spawnValues 변경 + 프로그레시브 바)
- 개발용 토글 UI
- 기존 130개 테스트 전부 통과 확인

### Phase 3: 아이템 옵션
- items.js 순수 함수
- gameStore에 아이템 상태/액션 추가
- ItemSlots.jsx 컴포넌트
- 폭탄/더블 사용 로직
- 테스트 추가

### Phase 4: 주간 룰 스케줄
- api/weekly-rule.js (조회)
- api/admin/set-weekly-rule.js (설정)
- api/cron/weekly-reset.js 수정 (리셋 시 다음 주 룰 적용)
- 클라이언트 시작 시 주간 룰 fetch
- DEV_MODE 토글 분기

---

## 6. 리스크 & 미결정 사항

### 리스크
- **Vercel Cron Hobby 플랜**: 1일 1회 제한, 주 1회는 문제 없음. ±수분 오차 존재.
- **옵션 시스템 도입 시 기존 테스트**: gameStore 변경으로 기존 테스트가 깨질 수 있음.
  options 기본값을 전부 false로 설정하여 기존 동작 100% 유지.
- **아이템 + 모바일 UX**: 폭탄 타겟 선택(탭)과 스와이프 충돌 가능.
  탭(터치 후 즉시 떼기)과 스와이프(터치 후 드래그)를 구분해야 함.
- **주간 룰 API 실패**: 방어 설계 — fetch 실패 시 바닐라(기본값)로 fallback.

### 미결정
- [ ] 리더보드 UI에 주간 리셋 정보 표시 방식 (카운트다운 vs 텍스트)
- [ ] 랜덤숫자 생성 블록 확률 분포 (균등? 가중치?)
- [ ] 아이템 드롭 확률 밸런싱 (15%/10%는 초기값, 플레이테스트 후 조정)
- [ ] 개발용 토글 UI 위치 (게임 화면 상단? 설정 패널?)
- [ ] 사운드 (아이템 드롭/사용 효과음)
- [ ] 주간 룰 라벨을 게임 UI에 어떻게 표시할지 ("이번 주: 아이템 위크")

---

## 7. 파일 변경 요약

### 신규 생성
| 파일 | Phase | 설명 |
|---|---|---|
| `api/cron/weekly-reset.js` | 1, 4 | Vercel Cron 주간 리셋 (Phase 4에서 룰 세팅 추가) |
| `src/game/progress.js` | 2 | 프로그레시브 바 계산 순수 함수 |
| `src/game/items.js` | 3 | 아이템 드롭 판정 순수 함수 |
| `src/components/ItemSlots.jsx` | 3 | 아이템 슬롯 UI |
| `src/components/OptionToggles.jsx` | 2 | 개발용 옵션 토글 UI |
| `api/weekly-rule.js` | 4 | 주간 룰 조회 API |
| `api/admin/set-weekly-rule.js` | 4 | 관리자 룰 설정 API |

### 수정
| 파일 | Phase | 변경 내용 |
|---|---|---|
| `vercel.json` | 1 | cron 스케줄 추가 |
| `src/store/gameStore.js` | 2, 3, 4 | options 상태, 아이템 상태/액션, 주간룰 fetch |
| `src/components/Tile.jsx` | 2 | 프로그레시브 바 렌더링 (options.randomSpawn일 때만) |
| `src/components/Board.jsx` | 3 | 폭탄 타겟 모드 |

### 변경 없음
| 파일 | 이유 |
|---|---|
| `src/game/constants.js` | ANIMALS, threshold, getAnimalTier 등 그대로 유지 |
| `api/leaderboard.js` | 기존 API 변경 없음 |

---

*v2 — 2026-04-08. 독립 룰셋 방식(v1)에서 옵션 토글 방식으로 변경. 주간 스케줄 관리 추가.*
