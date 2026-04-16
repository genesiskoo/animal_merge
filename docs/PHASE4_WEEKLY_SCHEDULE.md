# Phase 4 — 주간 룰 스케줄

## 목표
관리자가 주간 룰 config를 설정하고, 클라이언트가 앱 시작 시 서버에서 현재 주간 룰을 받아 적용한다.
개발용 토글은 DEV_MODE에서만 표시. 프로덕션에서는 서버 config 고정.

## 선행 조건
- Phase 1 완료 (weekly-reset cron 존재)
- Phase 2 완료 (options 시스템 존재)
- Phase 3 완료 (아이템 옵션 동작)

## 실행 순서

### 1. CLAUDE.md 읽기
프로젝트 루트의 CLAUDE.md를 읽고 기존 구조 확인.
특히 확인할 것:
- `api/leaderboard.js`의 Redis 연결 패턴
- `api/cron/weekly-reset.js` (Phase 1에서 생성)
- `src/store/gameStore.js`의 options 구조 (Phase 2에서 추가)
- 앱 초기화 흐름 (App.jsx의 useEffect 등)

### 2. api/weekly-rule.js 생성 — 현재 주간 룰 조회

```javascript
// api/weekly-rule.js
import { Redis } from '@upstash/redis';

const DEFAULT_RULE = {
  items: false,
  randomSpawn: false,
  label: '클래식',
};

export default async function handler(req, res) {
  if (req.method !== 'GET') {
    return res.status(405).json({ error: 'Method not allowed' });
  }

  try {
    const redis = new Redis({
      url: process.env.UPSTASH_REDIS_REST_URL,
      token: process.env.UPSTASH_REDIS_REST_TOKEN,
    });

    const rule = await redis.get('weekly-rule:current');

    if (!rule) {
      return res.status(200).json(DEFAULT_RULE);
    }

    // Redis에서 문자열로 저장된 경우 파싱
    const parsed = typeof rule === 'string' ? JSON.parse(rule) : rule;
    return res.status(200).json(parsed);
  } catch (error) {
    console.error('[weekly-rule] Error:', error);
    // API 실패 시 기본값 반환 (방어 설계)
    return res.status(200).json(DEFAULT_RULE);
  }
}
```

### 3. api/admin/set-weekly-rule.js 생성 — 관리자 룰 설정

```javascript
// api/admin/set-weekly-rule.js
import { Redis } from '@upstash/redis';

export default async function handler(req, res) {
  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method not allowed' });
  }

  // 관리자 인증
  const authHeader = req.headers['authorization'];
  if (authHeader !== `Bearer ${process.env.ADMIN_SECRET}`) {
    return res.status(401).json({ error: 'Unauthorized' });
  }

  try {
    const { items, randomSpawn, label, week } = req.body;

    // 유효성 검증
    if (typeof items !== 'boolean' || typeof randomSpawn !== 'boolean') {
      return res.status(400).json({ error: 'items and randomSpawn must be boolean' });
    }

    const redis = new Redis({
      url: process.env.UPSTASH_REDIS_REST_URL,
      token: process.env.UPSTASH_REDIS_REST_TOKEN,
    });

    const config = {
      items,
      randomSpawn,
      label: label || '클래식',
      week: week || null,
      updatedAt: new Date().toISOString(),
    };

    // 스케줄에 저장 (다음 리셋 시 적용)
    await redis.set('weekly-rule:schedule', JSON.stringify(config));

    return res.status(200).json({
      success: true,
      message: 'Weekly rule scheduled',
      config,
    });
  } catch (error) {
    console.error('[set-weekly-rule] Error:', error);
    return res.status(500).json({ error: 'Failed to set rule' });
  }
}
```

### 4. api/cron/weekly-reset.js 수정 — 다음 주 룰 적용 추가

Phase 1에서 생성한 weekly-reset.js에 다음 주 룰 세팅 로직을 추가한다.

리더보드 삭제 후:
```javascript
// 다음 주 룰 적용
const scheduledRule = await redis.get('weekly-rule:schedule');
if (scheduledRule) {
  const rule = typeof scheduledRule === 'string'
    ? JSON.parse(scheduledRule)
    : scheduledRule;

  // 현재 룰로 승격
  await redis.set('weekly-rule:current', JSON.stringify({
    ...rule,
    appliedAt: new Date().toISOString(),
  }));

  // 스케줄 소비 (삭제)
  await redis.del('weekly-rule:schedule');

  console.log(`[weekly-reset] Applied scheduled rule: ${rule.label}`);
} else {
  // 스케줄 없으면 기본값(바닐라)으로 리셋
  await redis.set('weekly-rule:current', JSON.stringify({
    items: false,
    randomSpawn: false,
    label: '클래식',
    appliedAt: new Date().toISOString(),
  }));

  console.log('[weekly-reset] No schedule found, reset to default');
}
```

### 5. gameStore.js 수정 — 주간 룰 fetch + 적용

앱 시작 시 주간 룰을 서버에서 받아 options에 적용하는 액션을 추가한다.

```javascript
// 액션 추가
fetchWeeklyRule: async () => {
  try {
    const res = await fetch('/api/weekly-rule');
    if (!res.ok) throw new Error('Failed to fetch');
    const rule = await res.json();

    set({
      options: {
        items: rule.items ?? false,
        randomSpawn: rule.randomSpawn ?? false,
      },
      weeklyLabel: rule.label || '클래식',
    });
  } catch (error) {
    console.warn('[fetchWeeklyRule] Failed, using defaults:', error);
    // 실패 시 바닐라 기본값 유지 (방어 설계)
  }
},
```

초기 상태에 추가:
```javascript
weeklyLabel: '클래식',
```

### 6. App.jsx 수정 — 앱 시작 시 주간 룰 fetch

```jsx
// App.jsx (또는 게임 최상위 컴포넌트)
import { useEffect } from 'react';
import { useGameStore } from './store/gameStore.js';

// 컴포넌트 내부
useEffect(() => {
  useGameStore.getState().fetchWeeklyRule();
}, []);
```

### 7. OptionToggles.jsx 수정 — DEV_MODE 분기

Phase 2에서 만든 OptionToggles를 DEV_MODE에서만 표시하도록 변경:

```jsx
// src/components/OptionToggles.jsx 수정
const DEV_MODE = import.meta.env.DEV; // Vite: 개발 서버에서는 true, 빌드 후에는 false

export default function OptionToggles() {
  const weeklyLabel = useGameStore((s) => s.weeklyLabel);

  if (!DEV_MODE) {
    // 프로덕션: 현재 주간 룰 라벨만 표시
    return (
      <div style={{ textAlign: 'center', fontSize: 12, color: '#888', padding: '4px 0' }}>
        이번 주: {weeklyLabel}
      </div>
    );
  }

  // 개발: 기존 토글 UI (Phase 2 그대로)
  // ...
}
```

⚠️ `import.meta.env.DEV`는 Vite 내장 변수. 개발 서버(`npm run dev`)에서는 true, 빌드(`npm run build`) 후에는 false.
별도 환경변수 없이 자동으로 동작하므로 가장 깔끔한 방법.

### 8. 주간 룰 라벨 UI

게임 화면 어딘가에 현재 주간 룰 라벨을 표시한다.
OptionToggles 컴포넌트에서 처리하거나, 리더보드 헤더 옆에 표시.

예: "주간 랭킹 — 아이템 위크"

정확한 위치와 스타일은 기존 레이아웃을 확인한 뒤 결정.

### 9. test-gen 에이전트 실행

```bash
claude --agent test-gen
```

생성할 테스트:

**`src/__tests__/api/weekly-rule.test.js` (신규)**
- GET 요청 시 200 + 기본값 반환 (Redis 키 없을 때)
- GET 요청 시 200 + 저장된 config 반환
- Redis 에러 시 200 + 기본값 반환 (방어 설계 검증)
- POST 요청 시 405

**`src/__tests__/api/admin-set-weekly-rule.test.js` (신규)**
- ADMIN_SECRET 없으면 401
- ADMIN_SECRET 틀리면 401
- 정상 요청 시 200 + schedule에 저장
- items/randomSpawn이 boolean 아니면 400

**`src/__tests__/store/gameStore.test.js`에 추가**
- fetchWeeklyRule 성공 시 options 업데이트
- fetchWeeklyRule 실패 시 기본값 유지 (방어 설계)
- weeklyLabel 업데이트

### 10. 전체 테스트 실행

```bash
npx vitest run --reporter=verbose
```

전부 통과 확인. 실패 시 test-analyzer 에이전트로 수정 (최대 3회).

### 11. integrator 에이전트 실행

```bash
claude --agent integrator
```

특히 확인할 것:
- fetchWeeklyRule이 앱 시작 시 1회만 호출되는지 (StrictMode 중복 호출 주의)
- fetch 실패 시 게임이 정상 동작하는지 (바닐라 fallback)
- DEV_MODE 토글로 options를 변경하면 weeklyLabel과 불일치 — 개발 중 의도된 동작인지 확인
- api/admin/set-weekly-rule.js의 인증이 우회 불가능한지
- weekly-reset cron에서 schedule → current 승격 흐름에 race condition 없는지

Critical 있으면 메인이 수정.

## 완료 기준
- [ ] `api/weekly-rule.js` 생성 (GET)
- [ ] `api/admin/set-weekly-rule.js` 생성 (POST, 인증)
- [ ] `api/cron/weekly-reset.js` 수정 (다음 주 룰 적용)
- [ ] gameStore에 fetchWeeklyRule 액션 + weeklyLabel 상태
- [ ] App.jsx에서 앱 시작 시 fetchWeeklyRule 호출
- [ ] OptionToggles가 DEV_MODE에서만 토글 표시, 프로덕션에서는 라벨만
- [ ] fetch 실패 시 바닐라 fallback (방어 설계)
- [ ] 전체 테스트 통과 (기존 + 신규)
- [ ] integrator Critical 없음

## 수정 대상 파일
- 신규: `api/weekly-rule.js`
- 신규: `api/admin/set-weekly-rule.js`
- 신규: `src/__tests__/api/weekly-rule.test.js`
- 신규: `src/__tests__/api/admin-set-weekly-rule.test.js`
- 수정: `api/cron/weekly-reset.js` (다음 주 룰 적용 추가)
- 수정: `src/store/gameStore.js` (fetchWeeklyRule, weeklyLabel)
- 수정: `src/components/OptionToggles.jsx` (DEV_MODE 분기)
- 수정: App.jsx (fetchWeeklyRule 호출)
- 수정: `src/__tests__/store/gameStore.test.js` (추가)

## 절대 수정하지 않는 파일
- `src/game/constants.js`
- `src/game/progress.js`
- `src/game/items.js`

## 사람이 할 일 (Claude Code 완료 후)
- Vercel 대시보드에서 `ADMIN_SECRET` 환경변수 추가
- 첫 주간 룰 설정 테스트:
  ```bash
  curl -X POST https://your-app.vercel.app/api/admin/set-weekly-rule \
    -H "Authorization: Bearer YOUR_ADMIN_SECRET" \
    -H "Content-Type: application/json" \
    -d '{"items": true, "randomSpawn": false, "label": "아이템 위크", "week": "2026-W16"}'
  ```
- 주간 룰 조회 테스트:
  ```bash
  curl https://your-app.vercel.app/api/weekly-rule
  ```
- Vercel 배포 후 Cron 동작 확인 (다음 일요일 자정)
