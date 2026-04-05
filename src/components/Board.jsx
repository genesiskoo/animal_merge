import { useEffect, useRef } from 'react';
import { useGameStore } from '../store/gameStore.js';
import { GAP, TILE_PX, SLIDE_MS, POP_MS } from '../game/constants.js';
import { useInput } from '../hooks/useInput.js';
import Tile from './Tile.jsx';

export default function Board() {
  const tiles = useGameStore(s => s.tiles);
  const phase = useGameStore(s => s.phase);
  const move = useGameStore(s => s.move);
  const setPhase = useGameStore(s => s.setPhase);
  const gameOver = useGameStore(s => s.gameOver);
  const showNameInput = useGameStore(s => s.showNameInput);
  const timerRef = useRef(null);

  const { onPointerDown, onPointerUp } = useInput(move, phase === 'idle' && !gameOver && !showNameInput);

  useEffect(() => {
    if (phase === 'slide') {
      timerRef.current = setTimeout(() => {
        setPhase('pop');
      }, SLIDE_MS);
    } else if (phase === 'pop') {
      timerRef.current = setTimeout(() => {
        setPhase('idle');
      }, POP_MS);
    }
    return () => clearTimeout(timerRef.current);
  }, [phase, setPhase]);

  const boardSize = `calc(4 * clamp(58px, calc((100vw - 5 * ${GAP}px) / 4), ${TILE_PX}px) + 5 * ${GAP}px)`;

  return (
    <div
      style={{
        position: 'relative',
        width: boardSize,
        height: boardSize,
        backgroundColor: '#BBADA0',
        borderRadius: '8px',
        touchAction: 'none',
      }}
      onPointerDown={onPointerDown}
      onPointerUp={onPointerUp}
    >
      {/* 빈 셀 배경 */}
      {Array.from({ length: 4 }, (_, r) =>
        Array.from({ length: 4 }, (_, c) => (
          <div
            key={`cell-${r}-${c}`}
            style={{
              position: 'absolute',
              top: `calc(${r} * (clamp(58px, calc((100vw - 5 * ${GAP}px) / 4), ${TILE_PX}px) + ${GAP}px) + ${GAP}px)`,
              left: `calc(${c} * (clamp(58px, calc((100vw - 5 * ${GAP}px) / 4), ${TILE_PX}px) + ${GAP}px) + ${GAP}px)`,
              width: `clamp(58px, calc((100vw - 5 * ${GAP}px) / 4), ${TILE_PX}px)`,
              height: `clamp(58px, calc((100vw - 5 * ${GAP}px) / 4), ${TILE_PX}px)`,
              backgroundColor: 'rgba(238,228,218,0.35)',
              borderRadius: '6px',
            }}
          />
        ))
      )}
      {/* 타일 */}
      {tiles.map(tile => (
        <Tile key={tile.id} tile={tile} phase={phase} />
      ))}
    </div>
  );
}
