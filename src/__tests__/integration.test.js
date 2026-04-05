import { describe, it, expect, vi, beforeEach } from 'vitest';
import { doMove, canMoveAny } from '../game/logic.js';
import { getAnimal } from '../game/animals.js';

vi.mock('../sound/sfx.js', () => ({
  sfx: { slide: vi.fn(), merge: vi.fn(), evolve: vi.fn(), spawn: vi.fn(), gameOver: vi.fn() },
  init: vi.fn(),
}));

import { useGameStore } from '../store/gameStore.js';

// 타일 생성 헬퍼
let tileIdCounter = 9000;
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

describe('Integration: 돼지+돼지 합체', () => {
  it('val=3 + val=3 합체 → 결과 val=6, evolved=true', () => {
    const tiles = [
      makeTile(0, 0, 3),
      makeTile(0, 1, 3),
    ];
    const result = doMove(tiles, 'left');
    const mergedTile = result.tiles.find(t => t.merged);

    expect(mergedTile).toBeDefined();
    expect(mergedTile.val).toBe(6);
    expect(mergedTile.evolved).toBe(true);

    const animal = getAnimal(mergedTile.val);
    expect(animal.name).toBe('양'); // val=6 → 양
  });
});

describe('Integration: 10회 랜덤 이동 → 타일 겹침 없음', () => {
  it('랜덤 이동 10회 후 같은 (r,c)를 가진 타일 없음', () => {
    const DIRS = ['left', 'right', 'up', 'down'];

    // 초기 타일 2개 배치
    let tiles = [
      makeTile(0, 0, 3),
      makeTile(1, 1, 3),
    ];

    for (let i = 0; i < 10; i++) {
      const dir = DIRS[Math.floor(Math.random() * DIRS.length)];
      const result = doMove(tiles, dir);
      if (result.moved) {
        tiles = result.tiles;
      }

      // 매 이동 후 타일 겹침 확인
      const posSet = new Set();
      for (const tile of tiles) {
        const key = `${tile.r},${tile.c}`;
        expect(posSet.has(key)).toBe(false);
        posSet.add(key);
      }
    }
  });
});

describe('Integration: 꽉 찬 이동 불가 상태', () => {
  it('수동 배치로 꽉 차고 이동 불가 상태 → canMoveAny false', () => {
    // 4x4를 체커보드 패턴: tier 0(val=3)과 tier 1(val=6) 교차 배치
    // 인접 타일이 항상 다른 tier이므로 합체 불가
    const tiles = [];
    let id = 8000;
    for (let r = 0; r < 4; r++) {
      for (let c = 0; c < 4; c++) {
        const val = (r + c) % 2 === 0 ? 3 : 6; // tier 0과 tier 1 교차
        tiles.push({
          id: id++,
          val,
          r,
          c,
          fromR: r,
          fromC: c,
          merged: false,
          evolved: false,
          isNew: false,
        });
      }
    }

    // 16개로 꽉 참
    expect(tiles).toHaveLength(16);

    // 이동 불가 확인
    expect(canMoveAny(tiles)).toBe(false);
  });

  it('꽉 찬 상태에서 doMove 후 moved=false이면 새 타일 스폰 없음', () => {
    // 위와 동일한 체커보드 배치
    const tiles = [];
    let id = 7000;
    for (let r = 0; r < 4; r++) {
      for (let c = 0; c < 4; c++) {
        const val = (r + c) % 2 === 0 ? 3 : 6;
        tiles.push({
          id: id++,
          val,
          r,
          c,
          fromR: r,
          fromC: c,
          merged: false,
          evolved: false,
          isNew: false,
        });
      }
    }

    const result = doMove(tiles, 'left');
    expect(result.moved).toBe(false);

    // moved=false이면 새 타일이 스폰되지 않음
    const newTile = result.tiles.find(t => t.isNew);
    expect(newTile).toBeUndefined();
  });
});

describe('Integration: 이름 입력 플로우', () => {
  beforeEach(() => {
    useGameStore.getState().restart();
  });

  it('게임오버 시 score > prevBest → showNameInput=true', () => {
    // 체커보드: 이동 불가 상태
    const tiles = [];
    let id = 9000;
    for (let r = 0; r < 4; r++)
      for (let c = 0; c < 4; c++)
        tiles.push({ id: id++, val: (r + c) % 2 === 0 ? 3 : 6, r, c, fromR: r, fromC: c, merged: false, evolved: false, isNew: false });

    useGameStore.setState({ tiles, score: 200, prevBest: 100, gameOver: false, phase: 'idle', showNameInput: false });
    useGameStore.getState().setPhase('idle');

    const { showNameInput, pendingBest } = useGameStore.getState();
    expect(showNameInput).toBe(true);
    expect(pendingBest).toBe(200);
  });

  it('submitName 후 showNameInput=false, bestName 갱신', () => {
    useGameStore.setState({
      showNameInput: true,
      pendingBest: 50,
      best: 50,
    });

    useGameStore.getState().submitName('테스트유저');
    const { showNameInput, bestName } = useGameStore.getState();

    expect(showNameInput).toBe(false);
    expect(bestName).toBe('테스트유저');
  });
});
