import { useEffect } from 'react';
import './App.css';
import Header from './components/Header.jsx';
import Board from './components/Board.jsx';
import GameOver from './components/GameOver.jsx';
import NameInput from './components/NameInput.jsx';
import { init } from './sound/sfx.js';
import { useGameStore } from './store/gameStore.js';

function App() {
  const loadLeaderboard = useGameStore(s => s.loadLeaderboard);

  useEffect(() => {
    init();
    loadLeaderboard();
  }, []);

  return (
    <div
      style={{
        minHeight: '100dvh',
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        justifyContent: 'center',
        backgroundColor: '#FAF8EF',
        padding: 'env(safe-area-inset-top) env(safe-area-inset-right) env(safe-area-inset-bottom) env(safe-area-inset-left)',
        boxSizing: 'border-box',
      }}
    >
      <div style={{ width: '100%', maxWidth: '420px', padding: '0 8px' }}>
        <Header />
        <div style={{ position: 'relative' }}>
          <Board />
          <GameOver />
        </div>
        <NameInput />
        <p
          style={{
            textAlign: 'center',
            marginTop: '12px',
            fontSize: '12px',
            color: '#8d7d6b',
          }}
        >
          화살표 키 또는 스와이프로 이동
        </p>
      </div>
    </div>
  );
}

export default App;
