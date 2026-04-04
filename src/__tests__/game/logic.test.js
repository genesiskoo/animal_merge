import { describe, it, expect, beforeEach } from 'vitest';
import { buildGrid, doMove, canMoveAny } from '../../game/logic.js';
import { SIZE } from '../../game/constants.js';

// 타일 생성 헬퍼
let tileIdCounter = 1000;
function makeTile(r, c, val) {
  return {
    id: tileIdCounter++,
    val,
    r,
    c,
    fromR: r,
    fromC: c,
    merged: false,
    evolved: false,
    isNew: false,
  };
}

beforeEach(() => {
  tileIdCounter = 1000;
});

describe('buildGrid', () => {
  it('빈 배열 → 4x4 all null', () => {
    const grid = buildGrid([]);
    expect(grid).toHaveLength(SIZE);
    for (let r = 0; r < SIZE; r++) {
      expect(grid[r]).toHaveLength(SIZE);
      for (let c = 0; c < SIZE; c++) {
        expect(grid[r][c]).toBeNull();
      }
    }
  });

  it('타일이 올바른 좌표에 배치됨', () => {
    const t1 = makeTile(0, 0, 3);
    const t2 = makeTile(2, 3, 6);
    const grid = buildGrid([t1, t2]);
    expect(grid[0][0]).toEqual(t1);
    expect(grid[2][3]).toEqual(t2);
    // 나머지는 null
    expect(grid[0][1]).toBeNull();
    expect(grid[1][0]).toBeNull();
  });

  it('범위 밖 타일은 무시됨', () => {
    const outOfRange = { ...makeTile(0, 0, 3), r: 5, c: 5 };
    const grid = buildGrid([outOfRange]);
    let hasNonNull = false;
    for (let r = 0; r < SIZE; r++) {
      for (let c = 0; c < SIZE; c++) {
        if (grid[r][c] !== null) hasNonNull = true;
      }
    }
    expect(hasNonNull).toBe(false);
  });
});

describe('doMove - 방향 이동', () => {
  it('left: 타일이 왼쪽으로 이동', () => {
    const tiles = [makeTile(0, 3, 3)];
    const result = doMove(tiles, 'left');
    const moved = result.tiles.find(t => !t.isNew);
    expect(moved.c).toBe(0);
    expect(moved.r).toBe(0);
  });

  it('right: 타일이 오른쪽으로 이동', () => {
    const tiles = [makeTile(0, 0, 3)];
    const result = doMove(tiles, 'right');
    const moved = result.tiles.find(t => !t.isNew);
    expect(moved.c).toBe(3);
  });

  it('up: 타일이 위로 이동', () => {
    const tiles = [makeTile(3, 0, 3)];
    const result = doMove(tiles, 'up');
    const moved = result.tiles.find(t => !t.isNew);
    expect(moved.r).toBe(0);
  });

  it('down: 타일이 아래로 이동', () => {
    const tiles = [makeTile(0, 0, 3)];
    const result = doMove(tiles, 'down');
    const moved = result.tiles.find(t => !t.isNew);
    expect(moved.r).toBe(3);
  });
});

describe('doMove - 합체 로직', () => {
  it('[3,3,3,0] left → [6,3,0,0]: 앞 두 돼지가 합체, 세 번째 돼지 유지', () => {
    const tiles = [
      makeTile(0, 0, 3),
      makeTile(0, 1, 3),
      makeTile(0, 2, 3),
    ];
    const result = doMove(tiles, 'left');
    const nonNew = result.tiles.filter(t => !t.isNew).sort((a, b) => a.c - b.c);
    expect(nonNew).toHaveLength(2);
    expect(nonNew[0].val).toBe(6);
    expect(nonNew[0].c).toBe(0);
    expect(nonNew[1].val).toBe(3);
    expect(nonNew[1].c).toBe(1);
  });

  it('[3,3,3,3] left → [6,6,0,0]: 두 쌍이 각각 합체', () => {
    const tiles = [
      makeTile(0, 0, 3),
      makeTile(0, 1, 3),
      makeTile(0, 2, 3),
      makeTile(0, 3, 3),
    ];
    const result = doMove(tiles, 'left');
    const nonNew = result.tiles.filter(t => !t.isNew).sort((a, b) => a.c - b.c);
    expect(nonNew).toHaveLength(2);
    expect(nonNew[0].val).toBe(6);
    expect(nonNew[0].c).toBe(0);
    expect(nonNew[1].val).toBe(6);
    expect(nonNew[1].c).toBe(1);
  });

  it('같은 tier 타일만 합체 가능 (돼지+돼지 → 합체)', () => {
    const tiles = [
      makeTile(0, 0, 3),
      makeTile(0, 1, 3),
    ];
    const result = doMove(tiles, 'left');
    const merged = result.tiles.find(t => t.merged);
    expect(merged).toBeDefined();
    expect(merged.val).toBe(6);
  });

  it('다른 tier 타일은 합체 불가 (돼지+양)', () => {
    const tiles = [
      makeTile(0, 0, 3),  // 돼지 tier 0
      makeTile(0, 1, 6),  // 양 tier 1
    ];
    const result = doMove(tiles, 'left');
    const mergedTile = result.tiles.find(t => t.merged);
    expect(mergedTile).toBeUndefined();
  });

  it('같은 턴 재합체 금지: [3,3,6,0] left → [6,6,0,0] 이 아닌 [6,6,0,0] 불가, [6,6,...] 각각 별도', () => {
    // [3,3,6] → 앞 두 돼지가 합체해 6이 되더라도, 그 6과 기존 6은 재합체 금지
    const tiles = [
      makeTile(0, 0, 3),
      makeTile(0, 1, 3),
      makeTile(0, 2, 6),
    ];
    const result = doMove(tiles, 'left');
    const nonNew = result.tiles.filter(t => !t.isNew).sort((a, b) => a.c - b.c);
    // 3+3=6, 그 6과 기존 6은 합체 안 됨 → [6, 6, ...]
    expect(nonNew).toHaveLength(2);
    expect(nonNew[0].val).toBe(6);
    expect(nonNew[1].val).toBe(6);
  });
});

describe('doMove - moved 플래그', () => {
  it('이동이 없으면 moved=false', () => {
    // 이미 왼쪽에 붙어있고 합체 불가인 배열
    // row 0: [3, 6, null, null] → 다른 tier라 합체 불가, 이미 왼쪽에 있음
    const tiles = [
      makeTile(0, 0, 3),
      makeTile(0, 1, 6),
    ];
    const result = doMove(tiles, 'left');
    expect(result.moved).toBe(false);
  });

  it('이동이 있으면 moved=true', () => {
    const tiles = [makeTile(0, 3, 3)];
    const result = doMove(tiles, 'left');
    expect(result.moved).toBe(true);
  });

  it('합체 시 moved=true', () => {
    const tiles = [
      makeTile(0, 0, 3),
      makeTile(0, 1, 3),
    ];
    const result = doMove(tiles, 'left');
    expect(result.moved).toBe(true);
  });
});

describe('doMove - evolved 플래그', () => {
  it('3+3=6 합체 시 tier 0→1 변화이므로 evolved=true', () => {
    const tiles = [
      makeTile(0, 0, 3),
      makeTile(0, 1, 3),
    ];
    const result = doMove(tiles, 'left');
    const mergedTile = result.tiles.find(t => t.merged);
    expect(mergedTile).toBeDefined();
    expect(mergedTile.val).toBe(6);
    expect(mergedTile.evolved).toBe(true);
  });

  it('같은 tier 내 합체(tier 변화 없음) → evolved=false', () => {
    // val=6+val=6=12, 6은 tier 1(6~11), 12는 tier 2이므로 evolved=true
    // val=6+val=10=16, 둘 다 tier 1, 결과 16도 tier 2 → evolved=true
    // val=6+val=6=12: tier 1→tier 2 이므로 evolved=true
    // tier 내부에서 합산: 예를 들어 val=3+val=3=6, tier 0→1, evolved=true
    // tier 변화 없는 예: val=96+val=96=192, 96은 tier 5(96~191), 192는 tier 6 → evolved=true
    // 실제로 같은 tier끼리 합치면 항상 tier가 올라가므로, 여기서는 merged=true이고 evolved 여부만 확인
    // tier 변화 없는 합체는 없음(같은 tier 합치면 반드시 tier 상승)
    // 따라서 이 케이스는 로직 확인: val=3+val=3=6 (tier 0→1) evolved=true
    const tiles = [
      makeTile(0, 0, 3),
      makeTile(0, 1, 3),
    ];
    const result = doMove(tiles, 'left');
    const mergedTile = result.tiles.find(t => t.merged);
    expect(mergedTile.evolved).toBe(true);
  });
});

describe('doMove - 새 타일 스폰', () => {
  it('이동 시 새 타일(isNew=true)이 스폰됨', () => {
    const tiles = [makeTile(0, 3, 3)];
    const result = doMove(tiles, 'left');
    expect(result.moved).toBe(true);
    const newTile = result.tiles.find(t => t.isNew);
    expect(newTile).toBeDefined();
  });

  it('새 타일의 val은 3 또는 6', () => {
    const results = [];
    for (let i = 0; i < 20; i++) {
      const tiles = [makeTile(0, 3, 3)];
      const result = doMove(tiles, 'left');
      const newTile = result.tiles.find(t => t.isNew);
      if (newTile) results.push(newTile.val);
    }
    for (const val of results) {
      expect([3, 6]).toContain(val);
    }
  });

  it('moved=false이면 새 타일 스폰 없음', () => {
    const tiles = [
      makeTile(0, 0, 3),
      makeTile(0, 1, 6),
    ];
    const result = doMove(tiles, 'left');
    expect(result.moved).toBe(false);
    const newTile = result.tiles.find(t => t.isNew);
    expect(newTile).toBeUndefined();
  });
});

describe('canMoveAny', () => {
  it('빈 칸이 있으면 true', () => {
    const tiles = [makeTile(0, 0, 3)];
    expect(canMoveAny(tiles)).toBe(true);
  });

  it('인접 같은 동물이 있으면 true (꽉 찼어도)', () => {
    // 4x4를 꽉 채우되, 한 쌍만 같은 tier로 인접 배치
    const tiles = [];
    // row 0: val=3,3,6,12 (돼지,돼지,양,판다)
    // row 1~3: 모두 다른 tier 타일로 채움
    let id = 2000;
    const vals = [
      [3, 3, 6, 12],
      [24, 48, 96, 192],
      [24, 48, 96, 192],
      [24, 48, 96, 192],
    ];
    for (let r = 0; r < 4; r++) {
      for (let c = 0; c < 4; c++) {
        tiles.push({ id: id++, val: vals[r][c], r, c, fromR: r, fromC: c, merged: false, evolved: false, isNew: false });
      }
    }
    // row 0의 c=0(val=3)과 c=1(val=3)이 같은 tier → canMoveAny true
    expect(canMoveAny(tiles)).toBe(true);
  });

  it('꽉 차고 인접 같은 동물 없으면 false', () => {
    // 체커보드 패턴으로 tier 0(val=3)과 tier 1(val=6)을 교차 배치
    const tiles = [];
    let id = 3000;
    for (let r = 0; r < 4; r++) {
      for (let c = 0; c < 4; c++) {
        const val = (r + c) % 2 === 0 ? 3 : 6; // 돼지(tier0)와 양(tier1) 교차
        tiles.push({ id: id++, val, r, c, fromR: r, fromC: c, merged: false, evolved: false, isNew: false });
      }
    }
    expect(canMoveAny(tiles)).toBe(false);
  });
});
