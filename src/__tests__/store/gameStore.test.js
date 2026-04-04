import { describe, it, expect, vi, beforeEach } from 'vitest';

vi.mock('../../sound/sfx.js', () => ({
  sfx: { slide: vi.fn(), merge: vi.fn(), evolve: vi.fn(), spawn: vi.fn(), gameOver: vi.fn() },
  init: vi.fn(),
}));

import { useGameStore } from '../../store/gameStore.js';

beforeEach(() => {
  // 각 테스트 전에 상태를 초기화
  useGameStore.getState().restart();
});

describe('init (restart 이후 초기 상태)', () => {
  it('tiles가 2개', () => {
    const { tiles } = useGameStore.getState();
    expect(tiles).toHaveLength(2);
  });

  it('score=0', () => {
    const { score } = useGameStore.getState();
    expect(score).toBe(0);
  });

  it('gameOver=false', () => {
    const { gameOver } = useGameStore.getState();
    expect(gameOver).toBe(false);
  });

  it('phase가 idle', () => {
    const { phase } = useGameStore.getState();
    expect(phase).toBe('idle');
  });

  it('tiles 각각 val이 3 또는 6', () => {
    const { tiles } = useGameStore.getState();
    for (const tile of tiles) {
      expect([3, 6]).toContain(tile.val);
    }
  });
});

describe('move', () => {
  it('유효한 이동 → tiles 상태가 변경됨', () => {
    // 특정 타일 배치로 이동이 반드시 발생하도록 세팅
    useGameStore.setState({
      tiles: [
        { id: 1, val: 3, r: 0, c: 3, fromR: 0, fromC: 3, merged: false, evolved: false, isNew: false },
        { id: 2, val: 3, r: 1, c: 3, fromR: 1, fromC: 3, merged: false, evolved: false, isNew: false },
      ],
      score: 0,
      gameOver: false,
      phase: 'idle',
    });

    const before = useGameStore.getState().tiles;
    useGameStore.getState().move('left');
    const after = useGameStore.getState();

    // 이동이 발생했으므로 tiles 배열이 변경되거나 타일 위치가 달라짐
    expect(after.phase).toBe('slide');
  });

  it('유효한 합체 이동 → score가 증가', () => {
    // 같은 행에 합체 가능한 돼지 두 마리 배치
    useGameStore.setState({
      tiles: [
        { id: 1, val: 3, r: 0, c: 0, fromR: 0, fromC: 0, merged: false, evolved: false, isNew: false },
        { id: 2, val: 3, r: 0, c: 1, fromR: 0, fromC: 1, merged: false, evolved: false, isNew: false },
      ],
      score: 0,
      gameOver: false,
      phase: 'idle',
    });

    useGameStore.getState().move('left');
    const { score } = useGameStore.getState();
    // 3+3=6이 합체되어 score가 6 증가
    expect(score).toBe(6);
  });

  it('phase가 idle이 아닐 때 move → 무효 (상태 변경 없음)', () => {
    useGameStore.setState({
      tiles: [
        { id: 1, val: 3, r: 0, c: 3, fromR: 0, fromC: 3, merged: false, evolved: false, isNew: false },
      ],
      score: 0,
      gameOver: false,
      phase: 'slide', // idle이 아님
    });

    const tilesBefore = useGameStore.getState().tiles;
    useGameStore.getState().move('left');
    const { tiles, score, phase } = useGameStore.getState();

    expect(phase).toBe('slide');
    expect(score).toBe(0);
    expect(tiles).toEqual(tilesBefore);
  });

  it('gameOver=true일 때 move → 무효', () => {
    useGameStore.setState({
      tiles: [
        { id: 1, val: 3, r: 0, c: 3, fromR: 0, fromC: 3, merged: false, evolved: false, isNew: false },
      ],
      score: 0,
      gameOver: true,
      phase: 'idle',
    });

    useGameStore.getState().move('left');
    const { score } = useGameStore.getState();
    expect(score).toBe(0);
  });

  it('이동이 없으면 moved=false로 상태 변경 없음', () => {
    // 이미 왼쪽에 정렬되어 있고 합체 불가인 경우
    useGameStore.setState({
      tiles: [
        { id: 1, val: 3, r: 0, c: 0, fromR: 0, fromC: 0, merged: false, evolved: false, isNew: false },
        { id: 2, val: 6, r: 0, c: 1, fromR: 0, fromC: 1, merged: false, evolved: false, isNew: false },
      ],
      score: 0,
      gameOver: false,
      phase: 'idle',
    });

    useGameStore.getState().move('left');
    const { score, phase } = useGameStore.getState();
    expect(score).toBe(0);
    expect(phase).toBe('idle'); // 이동 없으므로 phase 변화 없음
  });
});

describe('restart', () => {
  it('restart → score 리셋(0)', () => {
    useGameStore.setState({ score: 9999 });
    useGameStore.getState().restart();
    expect(useGameStore.getState().score).toBe(0);
  });

  it('restart → best는 유지', () => {
    useGameStore.setState({ best: 500 });
    useGameStore.getState().restart();
    expect(useGameStore.getState().best).toBe(500);
  });

  it('restart → gameOver=false', () => {
    useGameStore.setState({ gameOver: true });
    useGameStore.getState().restart();
    expect(useGameStore.getState().gameOver).toBe(false);
  });

  it('restart → phase=idle', () => {
    useGameStore.setState({ phase: 'slide' });
    useGameStore.getState().restart();
    expect(useGameStore.getState().phase).toBe('idle');
  });

  it('restart → tiles 2개', () => {
    useGameStore.getState().restart();
    expect(useGameStore.getState().tiles).toHaveLength(2);
  });
});
