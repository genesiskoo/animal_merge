import { create } from 'zustand';
import { doMove, canMoveAny, nextId, randomStartVal } from '../game/logic.js';
import { sfx } from '../sound/sfx.js';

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

function loadBest() {
  try {
    return parseInt(localStorage.getItem('animal-merge-best') || '0', 10);
  } catch (_) {
    return 0;
  }
}

function saveBest(val) {
  try {
    localStorage.setItem('animal-merge-best', String(val));
  } catch (_) {}
}

export const useGameStore = create((set, get) => ({
  tiles: createInitialTiles(),
  score: 0,
  best: loadBest(),
  gameOver: false,
  phase: 'idle', // 'idle' | 'slide' | 'pop'

  move(dir) {
    const { tiles, score, best, phase, gameOver } = get();
    if (phase !== 'idle' || gameOver) return;

    const result = doMove(tiles, dir);
    if (!result.moved) return;

    const newScore = score + result.score;
    const newBest = Math.max(best, newScore);
    if (newBest > best) saveBest(newBest);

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

  setPhase(phase) {
    set({ phase });
    if (phase === 'idle') {
      const { tiles } = get();
      if (!canMoveAny(tiles)) {
        sfx.gameOver();
        set({ gameOver: true });
      }
    }
  },

  restart() {
    set({
      tiles: createInitialTiles(),
      score: 0,
      gameOver: false,
      phase: 'idle',
    });
  },
}));
