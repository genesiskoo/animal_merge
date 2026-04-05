import { useState } from 'react';
import { useGameStore } from '../store/gameStore.js';
import Leaderboard from './Leaderboard.jsx';

export default function GameOver() {
  const gameOver = useGameStore(s => s.gameOver);
  const score = useGameStore(s => s.score);
  const bestName = useGameStore(s => s.bestName);
  const restart = useGameStore(s => s.restart);
  const [showBoard, setShowBoard] = useState(false);

  if (!gameOver) return null;

  return (
    <div
      style={{
        position: 'absolute',
        inset: 0,
        backgroundColor: 'rgba(238,228,218,0.73)',
        borderRadius: '8px',
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        justifyContent: 'flex-start',
        paddingTop: '20px',
        zIndex: 10,
        overflowY: 'auto',
      }}
    >
      <div className="text-3xl font-bold text-amber-900 mb-2">게임 오버</div>
      <div className="text-lg text-amber-700 mb-4">점수: {score}</div>
      <div style={{ display: 'flex', gap: '8px', marginBottom: '12px' }}>
        <button
          onClick={restart}
          className="bg-amber-500 hover:bg-amber-600 text-white font-bold rounded-lg px-6 py-2 transition-colors"
        >
          다시 시작
        </button>
        <button
          onClick={() => setShowBoard(v => !v)}
          style={{
            backgroundColor: showBoard ? '#d97706' : '#e8d5c0',
            color: showBoard ? 'white' : '#92400e',
            fontWeight: 'bold',
            borderRadius: '8px',
            padding: '8px 14px',
            border: 'none',
            cursor: 'pointer',
          }}
        >
          {showBoard ? '리더보드 닫기' : '🏆 리더보드'}
        </button>
      </div>
      {showBoard && (
        <div style={{ width: '85%', maxWidth: '320px' }}>
          <Leaderboard currentName={bestName} />
        </div>
      )}
    </div>
  );
}
