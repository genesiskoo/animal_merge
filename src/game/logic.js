import { SIZE } from './constants.js';
import { canMerge, getAnimalTier } from './animals.js';

let nextTileId = 1;
export function nextId() {
  return nextTileId++;
}

export function randomStartVal() {
  return Math.random() < 0.8 ? 3 : 6;
}

export function buildGrid(tiles) {
  const grid = Array.from({ length: SIZE }, () => Array(SIZE).fill(null));
  for (const tile of tiles) {
    if (tile.r >= 0 && tile.r < SIZE && tile.c >= 0 && tile.c < SIZE) {
      grid[tile.r][tile.c] = tile;
    }
  }
  return grid;
}

// 한 줄(배열)을 왼쪽으로 슬라이드+합체
// returns { line: Tile[], score: number }
function slideLine(line) {
  const nonNull = line.filter(Boolean);
  const result = [];
  let score = 0;
  let i = 0;
  while (i < nonNull.length) {
    const cur = nonNull[i];
    if (i + 1 < nonNull.length && canMerge(cur.val, nonNull[i + 1].val)) {
      const next = nonNull[i + 1];
      const newVal = cur.val + next.val;
      const prevTier = getAnimalTier(cur.val);
      const newTier = getAnimalTier(newVal);
      result.push({
        ...cur,
        val: newVal,
        merged: true,
        evolved: newTier !== prevTier,
      });
      score += newVal;
      i += 2;
    } else {
      result.push({ ...cur, merged: false, evolved: false });
      i++;
    }
  }
  // 빈 칸 채우기
  while (result.length < SIZE) {
    result.push(null);
  }
  return { line: result, score };
}

// 타일 배열을 회전 없이 특정 방향으로 이동
// dir: 'left' | 'right' | 'up' | 'down'
export function doMove(tiles, dir) {
  const grid = buildGrid(tiles);
  let totalScore = 0;
  let moved = false;

  // 방향에 따라 행/열 순서 결정
  const newGrid = Array.from({ length: SIZE }, () => Array(SIZE).fill(null));

  if (dir === 'left' || dir === 'right') {
    for (let r = 0; r < SIZE; r++) {
      let row = grid[r].map(t => t);
      if (dir === 'right') row = row.reverse();
      const { line, score } = slideLine(row);
      const resultRow = dir === 'right' ? line.reverse() : line;
      totalScore += score;
      for (let c = 0; c < SIZE; c++) {
        newGrid[r][c] = resultRow[c];
      }
    }
  } else {
    // up or down
    for (let c = 0; c < SIZE; c++) {
      let col = grid.map(row => row[c]);
      if (dir === 'down') col = col.reverse();
      const { line, score } = slideLine(col);
      const resultCol = dir === 'down' ? line.reverse() : line;
      totalScore += score;
      for (let r = 0; r < SIZE; r++) {
        newGrid[r][c] = resultCol[r];
      }
    }
  }

  // 새 좌표 반영 & moved 판단
  const newTiles = [];
  for (let r = 0; r < SIZE; r++) {
    for (let c = 0; c < SIZE; c++) {
      const t = newGrid[r][c];
      if (t) {
        if (t.r !== r || t.c !== c) moved = true;
        newTiles.push({ ...t, fromR: t.r, fromC: t.c, r, c, isNew: false });
      }
    }
  }

  // merged도 moved로 카운트
  if (!moved) {
    for (const t of newTiles) {
      if (t.merged) { moved = true; break; }
    }
  }

  if (moved) {
    // 빈 칸에 새 타일 스폰
    const occupied = new Set(newTiles.map(t => `${t.r},${t.c}`));
    const empty = [];
    for (let r = 0; r < SIZE; r++) {
      for (let c = 0; c < SIZE; c++) {
        if (!occupied.has(`${r},${c}`)) empty.push({ r, c });
      }
    }
    if (empty.length > 0) {
      const { r, c } = empty[Math.floor(Math.random() * empty.length)];
      newTiles.push({
        id: nextId(),
        val: randomStartVal(),
        r, c,
        fromR: r, fromC: c,
        merged: false,
        evolved: false,
        isNew: true,
      });
    }
  }

  return { tiles: newTiles, score: totalScore, moved };
}

export function canMoveAny(tiles) {
  if (tiles.length < SIZE * SIZE) return true;
  const grid = buildGrid(tiles);
  for (let r = 0; r < SIZE; r++) {
    for (let c = 0; c < SIZE; c++) {
      if (!grid[r][c]) return true;
      if (c + 1 < SIZE && grid[r][c + 1] && canMerge(grid[r][c].val, grid[r][c + 1].val)) return true;
      if (r + 1 < SIZE && grid[r + 1][c] && canMerge(grid[r][c].val, grid[r + 1][c].val)) return true;
    }
  }
  return false;
}
