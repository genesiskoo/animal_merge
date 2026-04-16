# UI_DESIGN_SPEC — 동물합치기 UI 리디자인

**상태:** CONFIRMED (목업 승인 완료)
**적용 대상:** animal-merge 프로젝트 전체 UI

---

## 1. 디자인 방향 — "아늑한 숲속"

### 톤 & 무드
따뜻하고 아늑한 크림/베이지 톤 기반. 우드 액센트로 자연스러운 질감.
nanobanana 목업 레퍼런스 기반, 카툰 캐주얼 게임 느낌.

### 절대 금지
- 보라 그라디언트 + 흰 배경 (AI 뽕짝 디자인)
- Inter, Roboto, Arial 등 범용 폰트
- 다크 네이비/블랙 배경 (이전 버전에서 변경)
- 과도한 그림자, 글로우, 네온 효과

---

## 2. 컬러 팔레트

### 배경 & 서피스
```
배경 (메인):     #faf6ee  — 크림
서피스:          #f0e6d2  — 라이트 베이지 (점수박스, 버튼 배경)
보드 프레임:     #8b7355  — 미디엄 브라운 (우드 프레임)
빈 셀:           #e8ddc8  — 밝은 카키
보드 내부 갭:    보드 프레임 색상이 갭으로 보임 (gap이 아닌 padding으로 처리)
```

### 텍스트
```
제목/강조:       #6b4c2a  — 다크 브라운
본문:            #5a4230  — 미디엄 다크 브라운
보조/힌트:       #a08c6e  — 뮤트 브라운
라벨:            #8b7355  — 미디엄 브라운
```

### 액센트
```
버튼/CTA:        #c4a882  — 웜 골드 (새 게임 버튼 등)
버튼 보더:       #b09670  — 다크 골드
Best 점수:       #c4a843  — 골드 (베스트 강조)
메달 금:         #d4a843
메달 은:         #a8a8a8
메달 동:         #c47f4a
```

### 보더 & 구분선
```
박스 보더:       #ddd0b8  — 라이트 브라운
구분선:          #e8ddc8  — 카키
```

---

## 3. 타일 배경색 (리컬러 완료)

| Tier | 동물 | 값 | 배경색 RGB | 비고 |
|------|------|-----|-----------|------|
| 1 | 햄스터 | 2 | (243,223,162) | 크림 옐로 |
| 2 | 토끼 | 4 | (247,174,174) | 핑크 |
| 3 | 여우 | 8 | (209,113,55) | 오렌지 |
| 4 | 펭귄 | 16 | (115,145,181) | 스틸 블루 |
| 5 | 판다 | 32 | (119,169,120) | 민트 그린 |
| 6 | 곰 | 64 | (145,90,62) | 초콜릿 브라운 |
| 7 | 호랑이 | 128 | (189,50,20) | 딥 레드 |
| 8 | 사자 | 256 | (192,162,48) | 골든 앰버 |
| 9 | 코끼리 | 512 | (140,130,170) | 라벤더 |
| 10 | 용 | 1024 | (45,120,110) | 틸 + 스파클 패턴 |
| 11 | 유니콘 | 2048 | 레인보우 그라디언트 | 별/반짝이 패턴 |

---

## 4. 타일 에셋

### 파일 위치
```
public/animals/
  tier01-hamster.png   (180×180)
  tier02-rabbit.png
  ...
  tier11-unicorn.png
```

### 사용법
```jsx
// constants.js
export const ANIMAL_IMAGES = {
  1: '/animals/tier01-hamster.png',
  2: '/animals/tier02-rabbit.png',
  // ...
  11: '/animals/tier11-unicorn.png',
};

export const TILE_BG_COLORS = {
  1: '#f3dfa2',
  2: '#f7aeae',
  3: '#d17137',
  4: '#7391b5',
  5: '#77a978',
  6: '#915a3e',
  7: '#bd3214',
  8: '#c0a230',
  9: '#8c82aa',
  10: '#2d7870',
  11: 'linear-gradient(135deg, #ffb3c1, #b5e8c3, #b3d4ff, #f0c6ff)',
};
```

### 타일 컴포넌트 구조
- 타일 배경 = TILE_BG_COLORS[tier]
- 이미지 = `<img src={ANIMAL_IMAGES[tier]}>`
- 숫자 = 좌상단 작은 텍스트 (흰색, text-shadow)
- border-radius: 10px
- 이미지가 타일 전체를 채움 (배경색은 이미지에 포함되어 있음)

---

## 5. 레이아웃 구조

### 화면 구성 (위에서 아래)
```
1. [진화 미리보기]  — 2+2=4, 4+4=8 등 현재 가능한 진화 시각화
2. [타이틀 배너]    — "동물합치기" + 부제 "같은 동물끼리 합체!"
3. [점수 바]        — Score(좌) + Best(우) + 새 게임 버튼(우측 끝)
4. [리더보드 요약]  — Top 3 메달 + "전체 순위" 버튼
5. [게임 보드]      — 4×4 그리드, 우드 프레임으로 감쌈
6. [하단 바]        — 조작 힌트(좌) + 사운드 토글(우)
```

### 보드 프레임
```css
.board-frame {
  background: #8b7355;     /* 우드 브라운 */
  border-radius: 14px;
  padding: 6px;            /* 이 패딩이 "프레임 두께"가 됨 */
}

.board-grid {
  display: grid;
  grid-template-columns: repeat(4, 1fr);
  gap: 5px;                /* 셀 간 간격 (프레임 색상이 보임) */
}
```

### 빈 셀
```css
.cell-empty {
  background: #e8ddc8;     /* 밝은 카키 */
  border-radius: 10px;
}
```

### 점수 박스
```css
.score-box {
  background: #f0e6d2;
  border: 1.5px solid #ddd0b8;
  border-radius: 10px;
  padding: 6px 14px;
}
```

### 버튼 (새 게임, 전체 순위 등)
```css
.btn-primary {
  background: #c4a882;
  border: 1.5px solid #b09670;
  border-radius: 10px;
  color: #fff;
  font-weight: 500;
}

.btn-secondary {
  background: #f0e6d2;
  border: 1.5px solid #ddd0b8;
  border-radius: 8px;
  color: #6b4c2a;
}
```

---

## 6. 타이포그래피

### 한국어 제목
- Google Fonts: `Jua` 또는 `Gamja Flower` (둥근 카툰 느낌)
- fallback: `'Noto Sans KR', sans-serif`

### 점수/숫자
- monospace 계열 (`'Noto Sans Mono', monospace`)

### 본문/라벨
- `'Noto Sans KR', sans-serif` weight 400/500

---

## 7. 애니메이션

### 타일 등장
```css
@keyframes tile-pop {
  0% { transform: scale(0); opacity: 0; }
  70% { transform: scale(1.1); }
  100% { transform: scale(1); opacity: 1; }
}
```

### 합체 시
```css
@keyframes merge-flash {
  0% { transform: scale(1); }
  50% { transform: scale(1.2); filter: brightness(1.3); }
  100% { transform: scale(1); }
}
```

### 진화 시 (새 동물 등장)
```css
@keyframes evolve {
  0% { transform: scale(0) rotate(-15deg); opacity: 0; }
  60% { transform: scale(1.15) rotate(3deg); }
  100% { transform: scale(1) rotate(0); opacity: 1; }
}
```

### 점수 증가
```css
@keyframes score-bump {
  0% { transform: scale(1); }
  50% { transform: scale(1.15); color: #c4a843; }
  100% { transform: scale(1); }
}
```

---

## 8. 게임오버 화면

### 구조
보드 위에 반투명 오버레이 + 중앙 모달.

```
배경 오버레이: rgba(107, 76, 42, 0.6)  — 브라운 반투명

모달:
  배경: #faf6ee
  보더: 2px solid #ddd0b8
  border-radius: 16px
  padding: 24px

내용:
  - "게임 오버" 타이틀
  - 최종 점수 (크게)
  - Best 갱신 시 "NEW BEST!" 배지
  - [다시하기] 버튼 (primary)
  - [리더보드] 버튼 (secondary)
```

---

## 9. 이름 입력 모달

### 트리거
게임오버 시 최종 점수가 best를 넘었을 때만 표시.
(게임 중에는 절대 표시하지 않음)

### 구조
```
모달:
  "새 기록!" 타이틀 (골드 색상)
  점수 표시
  이름 입력 필드:
    background: #fff
    border: 1.5px solid #ddd0b8
    border-radius: 8px
    placeholder: "이름을 입력하세요"
  [등록] 버튼 (primary)
  [건너뛰기] 링크 (보조 텍스트 색상)
```
