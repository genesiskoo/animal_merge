import { useGameStore } from '../store/gameStore.js';

export default function GameOver() {
  const gameOver = useGameStore(s => s.gameOver);
  const score = useGameStore(s => s.score);
  const restart = useGameStore(s => s.restart);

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
        justifyContent: 'center',
        zIndex: 10,
      }}
    >
      <div className="text-3xl font-bold text-amber-900 mb-2">게임 오버</div>
      <div className="text-lg text-amber-700 mb-4">점수: {score}</div>
      <button
        onClick={restart}
        className="bg-amber-500 hover:bg-amber-600 text-white font-bold rounded-lg px-6 py-2 transition-colors"
      >
        다시 시작
      </button>
    </div>
  );
}
