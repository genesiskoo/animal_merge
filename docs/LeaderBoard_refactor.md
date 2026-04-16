# 리더보드 리팩토링 기획서

## 1. 개요

기존 리더보드를 게임 화면에 상시 노출 + 모달 확장 + 게임오버 시 Top 10 진입 판정 구조로 리팩토링한다.

### 핵심 변경점
- 게임 화면에 Top 3 상시 노출
- "전체 순위" 버튼으로 Top 10 모달
- 게임오버 시 Top 10 진입 조건으로 이름 입력 (기존: best score 갱신 조건)
- 같은 이름 중복 등록 허용 (기존: 같은 이름은 높은 점수로만 갱신)
- Header의 BEST 박스 제거 (Top 3이 대체)

---

## 2. Redis 자료구조 변경

### AS-IS
```
member = name (예: "홍길동")
zadd with GT → 같은 이름은 높은 점수만 유지
```

### TO-BE
```
member = name:timestamp (예: "홍길동:1712345678901")
zadd 무조건 추가 → 같은 이름 여러 건 가능
zadd 후 zremrangebyrank로 10위 밖 즉시 삭제
```

- `GT` 옵션 제거
- member에서 이름 추출: `member.substring(0, member.lastIndexOf(':'))`
- 10개 초과 데이터 자동 정리로 Redis 메모리 관리

---

## 3. API 변경

### 엔드포인트: `GET /api/leaderboard?top=N`

```
GET /api/leaderboard?top=3   → Top 3 반환 (앱 시작 시)
GET /api/leaderboard?top=10  → Top 10 반환 (전체 순위 버튼, 게임오버 시)
GET /api/leaderboard         → 기본값 top=10
```

응답 형식 (변경 없음):
```json
[
  { "name": "홍길동", "score": 12400, "rank": 1 },
  { "name": "김철수", "score": 8200, "rank": 2 }
]
```

member에서 timestamp 제거 후 name만 반환.

### 엔드포인트: `POST /api/leaderboard`

요청:
```json
{ "name": "홍길동", "score": 12400 }
```

응답:
```json
{
  "rank": 3,
  "score": 12400,
  "top3": [
    { "name": "홍길동", "score": 12400, "rank": 1 },
    { "name": "김철수", "score": 8200, "rank": 2 },
    { "name": "이영희", "score": 5100, "rank": 3 }
  ]
}
```

POST 응답에 갱신된 Top 3 포함 → MiniLeaderboard 즉시 업데이트, 추가 GET 불필요.

서버 처리 순서:
1. `zadd(BOARD_KEY, { score, member: name:timestamp })`
2. `zremrangebyrank(BOARD_KEY, 0, -(MAX_ENTRIES+1))` → 10위 밖 삭제
3. `zrevrank(BOARD_KEY, member)` → 등록된 엔트리의 순위
4. `zrange(BOARD_KEY, 0, 2, { rev: true, withScores: true })` → Top 3

---

## 4. 클라이언트 API (`src/api/leaderboard.js`)

### 변경사항

```js
// top 파라미터 추가
export async function fetchLeaderboard(top = 10) {
  const res = await fetch(`/api/leaderboard?top=${top}`);
  // ...
}

// submitScore 응답에서 top3 추출
export async function submitScore(name, score) {
  // ... POST 후 { rank, score, top3 } 반환
}
```

---

## 5. gameStore 변경

### 삭제할 상태
```
best, bestName, prevBest, pendingBest
```

### 추가/변경할 상태
```js
top3: [],                    // 상시 표시용 (앱 시작 시 fetch)
top3Loading: true,           // 초기 로딩 상태
top3Error: false,            // Top 3 로딩 에러

showLeaderboardModal: false, // 전체 순위 모달
modalLeaderboard: [],        // 모달에 표시할 Top 10

showNameInput: false,        // (유지) 이름 입력 모달
pendingScore: 0,             // (변경) 등록할 점수
```

### 변경할 액션

```js
// 앱 시작 시
async loadTop3() {
  set({ top3Loading: true });
  const { data, error } = await fetchLeaderboard(3);
  // top3 설정
}

// "전체 순위" 버튼
async openLeaderboardModal() {
  const { data } = await fetchLeaderboard(10);
  set({ showLeaderboardModal: true, modalLeaderboard: data || [] });
}

closeLeaderboardModal() {
  set({ showLeaderboardModal: false });
}

// 게임오버 시 (setPhase에서 호출)
async checkRanking(score) {
  const { data } = await fetchLeaderboard(10);
  const qualifies = !data || data.length < 10 || score >= data[data.length - 1].score;
  set({
    gameOver: true,
    ...(qualifies ? { showNameInput: true, pendingScore: score } : {}),
  });
}

// 이름 입력 후
async submitName(name) {
  const { pendingScore } = get();
  const trimmed = name.trim().slice(0, 10) || 'Anonymous';
  set({ showNameInput: false, pendingScore: 0 });
  const result = await submitScore(trimmed, pendingScore);
  if (result?.top3) {
    set({ top3: result.top3 });
  }
}
```

### restart 변경
```js
restart() {
  set({
    tiles: createInitialTiles(),
    score: 0,
    gameOver: false,
    phase: 'idle',
    showNameInput: false,
    pendingScore: 0,
    showLeaderboardModal: false,
  });
}
```

---

## 6. 컴포넌트 변경

### 삭제
- `Leaderboard.jsx` (기존 — GameOver 안에서 토글로 보여주던 것)

### 신규: `MiniLeaderboard.jsx`
- 위치: Header 아래, Board 위 (상시 노출)
- 내용: Top 3 한 줄씩 (🥇🥈🥉 이름 점수)
- 로딩 중: 스켈레톤 또는 "로딩 중..."
- 에러 시: "연결 불가"
- 데이터 없음: "아직 기록 없음"
- 우측에 "전체 순위" 버튼 → openLeaderboardModal 호출

### 신규: `LeaderboardModal.jsx`
- 전체화면 모달 (fixed, z-index)
- Top 10 테이블 (순위, 이름, 점수)
- 10위 미만이면 있는 만큼만 표시
- 닫기: X 버튼 + 배경 클릭

### 변경: `NameInput.jsx` → `NameInputModal.jsx`
- 조건 변경: `showNameInput` (Top 10 진입 시)
- 메시지 변경: "최고 기록 갱신!" → "Top 10 진입!"
- 나머지 동일 (이름 입력, 10자 제한)

### 변경: `GameOver.jsx`
- 리더보드 토글 버튼 제거 (별도 모달로 분리됨)
- "다시 시작" 버튼 유지
- "전체 순위" 버튼 추가 → openLeaderboardModal

### 변경: `Header.jsx`
- BEST 박스 제거
- SCORE 박스 유지
- New 버튼 유지

### 변경: `App.jsx`
- 기존 `loadLeaderboard()` → `loadTop3()`
- `<NameInput />` → `<NameInputModal />`
- `<MiniLeaderboard />` 추가 (Header 아래)
- `<LeaderboardModal />` 추가

---

## 7. 데이터 흐름 (시나리오별)

### 시나리오 A: 앱 시작
```
App mount
  → loadTop3()
  → GET /api/leaderboard?top=3
  → store.top3 = [{name, score, rank}, ...]
  → MiniLeaderboard 렌더
```

### 시나리오 B: 게임 중 "전체 순위" 버튼 클릭
```
MiniLeaderboard "전체 순위" 클릭
  → openLeaderboardModal()
  → GET /api/leaderboard?top=10
  → store.modalLeaderboard = [...]
  → LeaderboardModal 열림
```

### 시나리오 C: 게임오버 — Top 10 진입
```
setPhase('idle') → canMoveAny = false
  → checkRanking(score)
  → GET /api/leaderboard?top=10
  → score >= 10등 점수 (또는 엔트리 < 10개)
  → showNameInput = true
  → NameInputModal 렌더
  → 이름 입력 → submitName("홍길동")
  → POST /api/leaderboard {name: "홍길동", score: 1200}
  → 응답: {rank: 5, score: 1200, top3: [...]}
  → store.top3 갱신 → MiniLeaderboard 자동 업데이트
  → GameOver 오버레이 표시
```

### 시나리오 D: 게임오버 — Top 10 밖
```
setPhase('idle') → canMoveAny = false
  → checkRanking(score)
  → GET /api/leaderboard?top=10
  → score < 10등 점수
  → showNameInput = false
  → GameOver 오버레이만 표시 (이름 입력 없음)
```

### 시나리오 E: API 실패
```
어떤 fetch든 실패 시:
  → 게임은 정상 동작
  → MiniLeaderboard: "연결 불가" 표시
  → 이름 입력: 표시하지 않음 (판정 불가이므로 skip)
  → GameOver: 정상 표시
```

---

## 8. 동점 / 엣지케이스 정책

| 상황 | 처리 |
|---|---|
| 10등과 동점 | 진입 허용 (`>=`) |
| 같은 이름 중복 | 허용 (별개 엔트리) |
| 0점 게임오버 | 0점도 Top 10 진입 가능 (데이터 < 10건이면) |
| API 실패 시 게임오버 | 이름 입력 skip, GameOver만 표시 |
| 이름 미입력 | "Anonymous" |
| 이름 10자 초과 | 10자로 잘림 |
| Top 3에 데이터 0건 | "아직 기록 없음" |

---

## 9. 파일 변경 요약

### 서버
| 파일 | 변경 |
|---|---|
| `api/leaderboard.js` | `?top=N` 파라미터, member→name:ts, zremrangebyrank, POST 응답에 top3 |

### 클라이언트
| 파일 | 변경 |
|---|---|
| `src/api/leaderboard.js` | fetchLeaderboard(top) 파라미터, submitScore 응답 확장 |
| `src/store/gameStore.js` | best/bestName/prevBest 삭제, top3/top3Loading/top3Error 추가, checkRanking 추가 |
| `src/components/Header.jsx` | BEST 박스 제거 |
| `src/components/MiniLeaderboard.jsx` | 신규 — 상시 Top 3 + 전체 순위 버튼 |
| `src/components/LeaderboardModal.jsx` | 신규 — Top 10 모달 |
| `src/components/NameInput.jsx` | 조건/메시지 변경 (리네이밍 선택적) |
| `src/components/GameOver.jsx` | 리더보드 토글 제거, 전체 순위 버튼 추가 |
| `src/components/Leaderboard.jsx` | 삭제 |
| `src/App.jsx` | loadTop3, MiniLeaderboard/LeaderboardModal 추가 |

### 테스트 (변경 필요)
| 파일 | 변경 |
|---|---|
| `src/__tests__/api/leaderboard-handler.test.js` | ?top 파라미터, member 포맷, zremrangebyrank mock |
| `src/__tests__/api/leaderboard.test.js` | fetchLeaderboard(top) 파라미터 |
| `src/__tests__/store/gameStore.test.js` | best/prevBest 관련 제거, top3/checkRanking 테스트 추가 |
| `src/__tests__/integration.test.js` | 필요 시 수정 |

---

## 10. Redis 데이터 마이그레이션

기존 `animal-merge:leaderboard` 키에 member가 이름만(timestamp 없음)인 데이터가 있음.
리팩토링 후 member 포맷이 `name:timestamp`로 바뀌므로:

**방법: 기존 키 삭제 후 새로 시작**
- Upstash 콘솔에서 `animal-merge:leaderboard` 키 삭제
- 다음 zadd 시 자동 재생성
- 기존 데이터가 소량이고 테스트 데이터이므로 마이그레이션 불필요

---

## 11. 구현 시 주의사항

1. **gameStore.move()에서 best 갱신 로직 제거**: best는 더 이상 클라이언트에서 추적하지 않음
2. **setPhase('idle')에서 게임오버 시 checkRanking 호출**: async 처리 주의
3. **submitName 후 top3 갱신**: POST 응답에서 top3을 받아 즉시 반영
4. **Board.jsx에서 showNameInput 체크**: 이름 입력 중 입력 차단은 기존과 동일
5. **leaderboardModal 열린 상태에서 게임 입력 차단 여부**: 모달이 Board 위에 fixed로 덮으므로 자연스럽게 차단됨