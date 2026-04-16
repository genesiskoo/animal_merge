# CLAUDE.md — UI 리디자인 Phase 추가 지시

이 섹션을 기존 CLAUDE.md의 실행 순서에 **UI 리디자인 Phase**로 추가한다.

---

## UI 리디자인 Phase

### 목표
동물합치기의 전체 UI를 `UI_DESIGN_SPEC.md` 기반으로 교체한다.
기능 변경 없음. 순수 비주얼 리디자인만.

### 참조 파일
- `UI_DESIGN_SPEC.md` — 컬러, 레이아웃, 타이포, 애니메이션 전체 정의
- `public/animals/tier01-hamster.png` ~ `tier11-unicorn.png` — 새 타일 에셋

### 실행 순서

#### Step 1: 에셋 배치
- `public/animals/` 디렉토리에 타일 이미지 11장이 있는지 확인
- 없으면 중단하고 보고

#### Step 2: 디자인 토큰 파일 생성
`src/styles/design-tokens.css` 생성:
```css
:root {
  --bg-main: #faf6ee;
  --bg-surface: #f0e6d2;
  --bg-board-frame: #8b7355;
  --bg-cell-empty: #e8ddc8;

  --text-title: #6b4c2a;
  --text-body: #5a4230;
  --text-muted: #a08c6e;
  --text-label: #8b7355;

  --accent-primary: #c4a882;
  --accent-primary-border: #b09670;
  --accent-gold: #c4a843;

  --border-box: #ddd0b8;
  --border-divider: #e8ddc8;

  --radius-tile: 10px;
  --radius-box: 10px;
  --radius-frame: 14px;
  --radius-modal: 16px;

  --board-gap: 5px;
  --board-padding: 6px;
}
```

#### Step 3: 글로벌 스타일 수정
`index.css` 또는 `App.css`:
- `body` 배경을 `var(--bg-main)`으로
- 폰트: Google Fonts에서 `Jua` import (제목용)
- 기본 폰트: `'Noto Sans KR', sans-serif`

#### Step 4: 컴포넌트별 수정 (순서대로)

**4-1. Tile.jsx**
- 이모지 → `<img src={ANIMAL_IMAGES[tier]}>`로 교체
- 배경색: 이미지에 포함되어 있으므로 별도 배경색 불필요
  (단, 이미지 로딩 중 fallback으로 TILE_BG_COLORS 사용)
- 숫자: 좌상단, 흰색, text-shadow
- border-radius: var(--radius-tile)
- 합체/진화 애니메이션 keyframe 적용

**4-2. Board.jsx**
- 보드 컨테이너에 `var(--bg-board-frame)` 배경 + `var(--radius-frame)` 라운드
- padding: `var(--board-padding)` (이것이 우드 프레임 두께)
- 그리드 gap: `var(--board-gap)`
- 빈 셀: `var(--bg-cell-empty)` 배경

**4-3. ScoreBar.jsx (또는 Header)**
- Score 박스: `var(--bg-surface)` 배경, `var(--border-box)` 보더
- Best 점수: `var(--accent-gold)` 색상
- 새 게임 버튼: `var(--accent-primary)` 배경, 흰 텍스트

**4-4. Leaderboard 요약 (신규 컴포넌트)**
- Top 3를 메달 아이콘(금/은/동) + 이름 + 점수로 한 줄 표시
- "전체 순위" 버튼 → 기존 리더보드 모달 열기

**4-5. GameOver 모달**
- 반투명 오버레이: `rgba(107, 76, 42, 0.6)`
- 모달 배경: `var(--bg-main)`, 보더: `var(--border-box)`
- 점수, 버튼 레이아웃은 UI_DESIGN_SPEC 섹션 8 참조

**4-6. NameInput 모달**
- UI_DESIGN_SPEC 섹션 9 참조
- 게임오버 시점에만 표시 (게임 중 표시 금지)

**4-7. 하단 바**
- 좌: "화살표 키 또는 스와이프로 이동" 힌트
- 우: 사운드 토글 아이콘 버튼

#### Step 5: 진화 미리보기 (선택 — 시간 허용 시)
- 보드 상단에 현재 진화 단계를 시각적으로 표시
- 예: 🐹+🐹=🐰 | 🐰+🐰=🦊
- 간단한 flex 레이아웃, 타일 미니 아이콘 사용

### 디자인 원칙 (frontend-design 스킬 기반)

1. **톤 커밋**: "아늑한 숲속" — 크림/베이지/우드 일관성. 중간에 다른 톤 섞지 말 것.
2. **AI 뽕짝 금지**: 보라 그라디언트, Inter/Roboto, 뻔한 카드 레이아웃 금지.
3. **디테일에 집착**: 보더 두께, 색상 톤, 라운드 값은 UI_DESIGN_SPEC에 정의된 값을 정확히 사용.
4. **모바일 퍼스트**: 360px 화면에서 보드가 화면 대부분을 차지해야 함.
5. **감각적 피드백**: 합체/진화 시 애니메이션은 빠르고 경쾌하게 (200~300ms).

### 수정하지 않는 것
- `src/game/` 순수 로직 — 건드리지 않음
- `src/store/` zustand 스토어 — 구조 변경 없음
- 게임 규칙, 점수 계산, 리더보드 API — 그대로

### 완료 기준
- [ ] 타일이 이모지 대신 PNG 이미지로 표시됨
- [ ] 배경이 크림(#faf6ee)으로 변경됨
- [ ] 보드가 우드 프레임으로 감싸져 있음
- [ ] 빈 셀이 밝은 카키(#e8ddc8)로 표시됨
- [ ] 점수/버튼이 따뜻한 브라운 톤으로 통일됨
- [ ] 합체/진화 애니메이션이 동작함
- [ ] 게임오버 모달이 새 디자인으로 표시됨
- [ ] Galaxy S20 (360×800) 이상에서 정상 표시
- [ ] 기존 테스트 전부 통과 (UI 변경이 로직에 영향 없음 확인)

### 구현 후
1. test-gen 에이전트로 UI 관련 스냅샷 이상 없는지 확인
2. npm test 전체 실행
3. 실패 시 test-analyzer 에이전트로 수정
4. 전부 통과 확인
