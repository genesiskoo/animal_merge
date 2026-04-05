import { describe, it, expect, vi, beforeEach } from 'vitest';

vi.mock('../../api/leaderboard.js', () => ({
  fetchLeaderboard: vi.fn().mockResolvedValue({ data: [], error: false }),
  submitScore: vi.fn().mockResolvedValue(null),
}));

vi.mock('../../sound/sfx.js', () => ({
  sfx: { slide: vi.fn(), merge: vi.fn(), evolve: vi.fn(), spawn: vi.fn(), gameOver: vi.fn() },
  init: vi.fn(),
}));

import { useGameStore } from '../../store/gameStore.js';
import { fetchLeaderboard, submitScore } from '../../api/leaderboard.js';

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

describe('bestName / showNameInput', () => {
  it('초기 bestName은 빈 문자열', () => {
    const { bestName } = useGameStore.getState();
    expect(bestName).toBe('');
  });

  it('초기 showNameInput은 false', () => {
    const { showNameInput } = useGameStore.getState();
    expect(showNameInput).toBe(false);
  });

  it('게임오버 시 score > prevBest → showNameInput=true, pendingBest가 최종 점수', () => {
    // 체커보드: 이동 불가 상태
    const tiles = [];
    let id = 5000;
    for (let r = 0; r < 4; r++)
      for (let c = 0; c < 4; c++)
        tiles.push({ id: id++, val: (r + c) % 2 === 0 ? 3 : 6, r, c, fromR: r, fromC: c, merged: false, evolved: false, isNew: false });

    useGameStore.setState({ tiles, score: 100, prevBest: 50, gameOver: false, phase: 'idle', showNameInput: false });
    useGameStore.getState().setPhase('idle');

    const { showNameInput, pendingBest, gameOver } = useGameStore.getState();
    expect(gameOver).toBe(true);
    expect(showNameInput).toBe(true);
    expect(pendingBest).toBe(100);
  });

  it('게임오버 시 score <= prevBest → showNameInput=false 유지', () => {
    const tiles = [];
    let id = 6000;
    for (let r = 0; r < 4; r++)
      for (let c = 0; c < 4; c++)
        tiles.push({ id: id++, val: (r + c) % 2 === 0 ? 3 : 6, r, c, fromR: r, fromC: c, merged: false, evolved: false, isNew: false });

    useGameStore.setState({ tiles, score: 30, prevBest: 50, gameOver: false, phase: 'idle', showNameInput: false });
    useGameStore.getState().setPhase('idle');

    const { showNameInput, gameOver } = useGameStore.getState();
    expect(gameOver).toBe(true);
    expect(showNameInput).toBe(false);
  });

  it('submitName → bestName 저장, showNameInput=false, pendingBest=0', () => {
    useGameStore.setState({ showNameInput: true, pendingBest: 50 });

    useGameStore.getState().submitName('홍길동');
    const { bestName, showNameInput, pendingBest } = useGameStore.getState();

    expect(bestName).toBe('홍길동');
    expect(showNameInput).toBe(false);
    expect(pendingBest).toBe(0);
  });

  it('submitName 빈 값 → bestName이 Anonymous', () => {
    useGameStore.setState({ showNameInput: true, pendingBest: 50 });

    useGameStore.getState().submitName('');
    const { bestName } = useGameStore.getState();

    expect(bestName).toBe('Anonymous');
  });

  it('submitName 10자 초과 → 10자로 잘림', () => {
    useGameStore.setState({ showNameInput: true, pendingBest: 50 });

    useGameStore.getState().submitName('abcdefghijk'); // 11자
    const { bestName } = useGameStore.getState();

    expect(bestName).toBe('abcdefghij'); // 10자로 잘림
  });

  it('submitName 후 best state 유지', () => {
    useGameStore.setState({ showNameInput: true, pendingBest: 999, best: 999 });

    useGameStore.getState().submitName('test');
    const { best } = useGameStore.getState();

    expect(best).toBe(999);
  });
});

describe('leaderboard state', () => {
  it('초기 leaderboard는 빈 배열', () => {
    useGameStore.getState().restart();
    const { leaderboard } = useGameStore.getState();
    expect(leaderboard).toEqual([]);
  });

  it('초기 leaderboardLoading은 false', () => {
    useGameStore.getState().restart();
    const { leaderboardLoading } = useGameStore.getState();
    expect(leaderboardLoading).toBe(false);
  });

  it('loadLeaderboard 성공 → leaderboard 갱신, leaderboardError=false', async () => {
    const mockData = [{ name: 'A', score: 100, rank: 1 }];
    fetchLeaderboard.mockResolvedValueOnce({ data: mockData, error: false });

    await useGameStore.getState().loadLeaderboard();

    const { leaderboard, leaderboardError } = useGameStore.getState();
    expect(leaderboard).toEqual(mockData);
    expect(leaderboardError).toBe(false);
  });

  it('loadLeaderboard 실패 → leaderboard 빈 배열, leaderboardError=true', async () => {
    fetchLeaderboard.mockResolvedValueOnce({ data: null, error: true });

    await useGameStore.getState().loadLeaderboard();

    const { leaderboard, leaderboardError } = useGameStore.getState();
    expect(leaderboard).toEqual([]);
    expect(leaderboardError).toBe(true);
  });

  it('submitName → submitScore 호출', async () => {
    useGameStore.setState({ showNameInput: true, pendingBest: 50 });

    await useGameStore.getState().submitName('테스터');

    expect(submitScore).toHaveBeenCalledWith('테스터', 50);
  });
});
