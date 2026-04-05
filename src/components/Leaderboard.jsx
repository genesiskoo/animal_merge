import { useGameStore } from '../store/gameStore.js';

export default function Leaderboard({ currentName }) {
  const leaderboard = useGameStore(s => s.leaderboard);
  const leaderboardLoading = useGameStore(s => s.leaderboardLoading);
  const leaderboardError = useGameStore(s => s.leaderboardError);

  if (leaderboardLoading) {
    return (
      <div style={{ marginTop: '12px', textAlign: 'center' }}>
        {[...Array(5)].map((_, i) => (
          <div
            key={i}
            style={{
              height: '28px',
              borderRadius: '6px',
              backgroundColor: 'rgba(180,160,140,0.2)',
              marginBottom: '6px',
              animation: 'tile-spawn 0.4s ease forwards',
            }}
          />
        ))}
      </div>
    );
  }

  if (leaderboardError) {
    return (
      <div style={{ marginTop: '12px', fontSize: '12px', color: '#b45309', textAlign: 'center' }}>
        서버에 연결할 수 없습니다
      </div>
    );
  }

  if (leaderboard.length === 0) {
    return (
      <div style={{ marginTop: '12px', width: '100%' }}>
        <div style={{ fontSize: '12px', fontWeight: 'bold', color: '#92400e', marginBottom: '6px', textAlign: 'center' }}>
          🏆 글로벌 리더보드
        </div>
        <div style={{ fontSize: '12px', color: '#a0907e', textAlign: 'center', padding: '8px' }}>
          아직 기록이 없습니다 — 0점
        </div>
      </div>
    );
  }

  return (
    <div style={{ marginTop: '12px', width: '100%' }}>
      <div style={{ fontSize: '12px', fontWeight: 'bold', color: '#92400e', marginBottom: '6px', textAlign: 'center' }}>
        🏆 글로벌 리더보드
      </div>
      {leaderboard.map((entry) => {
        const isMe = currentName && entry.name === currentName;
        return (
          <div
            key={entry.rank}
            style={{
              display: 'flex',
              alignItems: 'center',
              padding: '4px 8px',
              borderRadius: '6px',
              marginBottom: '3px',
              backgroundColor: isMe ? '#fef3c7' : 'rgba(180,160,140,0.12)',
              border: isMe ? '1px solid #fbbf24' : '1px solid transparent',
              fontSize: '13px',
            }}
          >
            <span style={{ width: '24px', color: entry.rank <= 3 ? '#d97706' : '#a0907e', fontWeight: 'bold' }}>
              {entry.rank === 1 ? '🥇' : entry.rank === 2 ? '🥈' : entry.rank === 3 ? '🥉' : `${entry.rank}.`}
            </span>
            <span style={{ flex: 1, color: '#78350f', fontWeight: isMe ? 'bold' : 'normal', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
              {entry.name}
            </span>
            <span style={{ color: '#b45309', fontWeight: 'bold' }}>
              {entry.score.toLocaleString()}
            </span>
          </div>
        );
      })}
    </div>
  );
}
