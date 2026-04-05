import { create } from 'zustand';
import { doMove, canMoveAny, nextId, randomStartVal } from '../game/logic.js';
import { sfx } from '../sound/sfx.js';
import { fetchLeaderboard, submitScore } from '../api/leaderboard.js';

function createInitialTiles() {
  const positions = [];
  while (positions.length < 2) {
    const r = Math.floor(Math.random() * 4);
    const c = Math.floor(Math.random() * 4);
    const key = `${r},${c}`;
    if (!positions.find(p => `${p.r},${p.c}` === key)) {
      positions.push({ r, c });
    }
  }
  return positions.map(({ r, c }) => ({
    id: nextId(),
    val: randomStartVal(),
    r, c,
    fromR: r, fromC: c,
    merged: false,
    evolved: false,
    isNew: true,
  }));
}

export const useGameStore = create((set, get) => ({
  tiles: createInitialTiles(),
  score: 0,
  best: 0,
  bestName: '',
  prevBest: 0, // 현재 게임 시작 시점의 best (게임오버 비교용)
  gameOver: false,
  phase: 'idle', // 'idle' | 'slide' | 'pop'
  showNameInput: false,
  pendingBest: 0,
  leaderboard: [],
  leaderboardLoading: false,
  leaderboardError: false,

  move(dir) {
    const { tiles, score, best, phase, gameOver } = get();
    if (phase !== 'idle' || gameOver) return;

    const result = doMove(tiles, dir);
    if (!result.moved) return;

    const newScore = score + result.score;
    const newBest = Math.max(best, newScore);

    // 사운드
    const hasMerge = result.tiles.some(t => t.merged);
    const hasEvolve = result.tiles.some(t => t.evolved);
    if (hasEvolve) sfx.evolve();
    else if (hasMerge) sfx.merge();
    else sfx.slide();

    const newTile = result.tiles.find(t => t.isNew);
    if (newTile) sfx.spawn();

    set({ tiles: result.tiles, score: newScore, best: newBest, phase: 'slide' });
  },

  async submitName(name) {
    const { pendingBest } = get();
    const trimmed = name.trim().slice(0, 10) || 'Anonymous';
    set({ bestName: trimmed, showNameInput: false, pendingBest: 0 });
    // 리더보드 제출 (실패해도 게임에 영향 없음)
    await submitScore(trimmed, pendingBest);
    get().loadLeaderboard();
  },

  async loadLeaderboard() {
    set({ leaderboardLoading: true });
    const { data, error } = await fetchLeaderboard();
    if (error) {
      set({ leaderboard: [], leaderboardLoading: false, leaderboardError: true });
    } else {
      set({ leaderboard: data, leaderboardLoading: false, leaderboardError: false });
    }
  },

  setPhase(phase) {
    set({ phase });
    if (phase === 'idle') {
      const { tiles, score, prevBest } = get();
      if (!canMoveAny(tiles)) {
        sfx.gameOver();
        const beatPrev = score > prevBest;
        set({
          gameOver: true,
          ...(beatPrev ? { showNameInput: true, pendingBest: score } : {}),
        });
        get().loadLeaderboard();
      }
    }
  },

  restart() {
    const { best } = get();
    set({
      tiles: createInitialTiles(),
      score: 0,
      gameOver: false,
      phase: 'idle',
      prevBest: best,
      showNameInput: false,
      pendingBest: 0,
    });
  },
}));
