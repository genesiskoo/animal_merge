# Phase 1 — 주간 리더보드 초기화

## 목표
매주 일요일 자정(KST)에 리더보드를 자동 초기화하는 Vercel Cron Job을 추가한다.

## 선행 조건
- 없음. 독립 작업.

## 실행 순서

### 1. CLAUDE.md 읽기
프로젝트 루트의 CLAUDE.md를 읽어서 기존 구조를 확인한다.
특히 `api/leaderboard.js`의 Redis 연결 방식과 환경변수를 확인한다.

### 2. api/cron/weekly-reset.js 생성

```javascript
// api/cron/weekly-reset.js
import { Redis } from '@upstash/redis';

export default async function handler(req, res) {
  // Vercel Cron 인증
  const authHeader = req.headers['authorization'];
  if (authHeader !== `Bearer ${process.env.CRON_SECRET}`) {
    return res.status(401).json({ error: 'Unauthorized' });
  }

  try {
    const redis = new Redis({
      url: process.env.UPSTASH_REDIS_REST_URL,
      token: process.env.UPSTASH_REDIS_REST_TOKEN,
    });

    // 리더보드 ZSET 삭제
    await redis.del('leaderboard');

    const timestamp = new Date().toISOString();
    console.log(`[weekly-reset] Leaderboard cleared at ${timestamp}`);

    return res.status(200).json({
      success: true,
      message: 'Leaderboard cleared',
      timestamp,
    });
  } catch (error) {
    console.error('[weekly-reset] Error:', error);
    return res.status(500).json({ error: 'Reset failed' });
  }
}
```

### 3. vercel.json 수정

기존 vercel.json을 읽고, crons 필드를 추가한다.
기존 내용을 유지하면서 아래만 추가:

```json
{
  "crons": [
    {
      "path": "/api/cron/weekly-reset",
      "schedule": "0 15 * * 0"
    }
  ]
}
```

⚠️ 기존 vercel.json에 다른 설정이 있으면 그것을 유지하고 crons만 추가할 것.

### 4. 리더보드 UI 헤더 변경

리더보드 컴포넌트를 찾아서 (Leaderboard.jsx 또는 해당 파일) 헤더 텍스트를 변경한다.
기존: "리더보드" 또는 "Leaderboard"
변경: "주간 랭킹" 또는 "Weekly Ranking"

정확한 파일명과 텍스트는 소스코드를 확인한 뒤 결정. 최소 변경만 한다.

### 5. 테스트

```bash
# 기존 테스트 전부 통과 확인
npx vitest run --reporter=verbose
```

기존 테스트에 영향을 주는 변경이 없으므로 전부 통과해야 한다.
실패 시 test-analyzer 에이전트로 진단.

### 6. weekly-reset API 테스트 작성

test-gen 에이전트로 `api/cron/weekly-reset.js`에 대한 테스트를 생성한다.

테스트 커버리지:
- CRON_SECRET 없으면 401 반환
- CRON_SECRET 틀리면 401 반환
- 정상 요청 시 200 + leaderboard 삭제 확인
- Redis 연결 실패 시 500 반환

Redis mock 전략: `vi.mock('@upstash/redis')` 사용.
기존 leaderboard.test.js가 있다면 그 mock 패턴을 따를 것.

### 7. 전체 테스트 실행

```bash
npx vitest run --reporter=verbose
```

전부 통과 확인. 실패 시 test-analyzer로 수정.

## 완료 기준
- [ ] `api/cron/weekly-reset.js` 생성됨
- [ ] `vercel.json`에 cron 스케줄 추가됨
- [ ] 리더보드 헤더에 "주간 랭킹" 표시
- [ ] weekly-reset API 테스트 작성 + 통과
- [ ] 기존 전체 테스트 통과 (기존 130개 + 신규)

## 수정 대상 파일
- 신규: `api/cron/weekly-reset.js`
- 수정: `vercel.json`
- 수정: 리더보드 컴포넌트 (헤더 텍스트)
- 신규: `src/__tests__/api/weekly-reset.test.js`

## 사람이 할 일 (Claude Code 완료 후)
- Vercel 대시보드에서 `CRON_SECRET` 환경변수 추가
- `npx vercel dev`로 로컬 테스트 → `/api/cron/weekly-reset` 수동 호출 확인
- Vercel 배포 후 Cron 탭에서 스케줄 등록 확인
