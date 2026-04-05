import { useGameStore } from '../store/gameStore.js';

export default function Header() {
  const score = useGameStore(s => s.score);
  const best = useGameStore(s => s.best);
  const bestName = useGameStore(s => s.bestName);
  const leaderboardError = useGameStore(s => s.leaderboardError);
  const restart = useGameStore(s => s.restart);

  return (
    <div className="flex items-center justify-between w-full mb-4">
      <div>
        <h1 className="text-2xl font-bold text-amber-800">Animal Merge</h1>
        <p className="text-sm text-amber-600">같은 동물끼리 합체!</p>
      </div>
      <div className="flex gap-2 items-center">
        <div className="bg-amber-100 rounded-lg px-3 py-1 text-center min-w-[64px]">
          <div className="text-xs text-amber-600 font-semibold">SCORE</div>
          <div className="text-lg font-bold text-amber-800">{score}</div>
        </div>
        <div className="bg-amber-200 rounded-lg px-3 py-1 text-center min-w-[72px]">
          <div className="text-xs text-amber-700 font-semibold">BEST</div>
          {leaderboardError ? (
            <div style={{ fontSize: '9px', color: '#b45309', lineHeight: 1.2, marginTop: '2px' }}>
              정보를 가져올<br />수 없습니다
            </div>
          ) : (
            <>
              {bestName && (
                <div className="text-[10px] text-amber-600 truncate max-w-[72px]">{bestName}</div>
              )}
              <div className="text-lg font-bold text-amber-900">{best}</div>
            </>
          )}
        </div>
        <button
          onClick={restart}
          className="bg-amber-500 hover:bg-amber-600 text-white font-bold rounded-lg px-3 py-2 ml-1 transition-colors"
        >
          New
        </button>
      </div>
    </div>
  );
}
