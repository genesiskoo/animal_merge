import { useState } from 'react';
import { useGameStore } from '../store/gameStore.js';

export default function NameInput() {
  const showNameInput = useGameStore(s => s.showNameInput);
  const pendingBest = useGameStore(s => s.pendingBest);
  const submitName = useGameStore(s => s.submitName);
  const [name, setName] = useState('');

  if (!showNameInput) return null;

  function handleSubmit(e) {
    e.preventDefault();
    submitName(name);
    setName('');
  }

  function handleKeyDown(e) {
    e.stopPropagation();
  }

  return (
    <div
      style={{
        position: 'fixed',
        inset: 0,
        backgroundColor: 'rgba(0,0,0,0.5)',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        zIndex: 100,
      }}
    >
      <div
        style={{
          backgroundColor: '#FFF8F0',
          borderRadius: '16px',
          padding: '28px 24px',
          width: '280px',
          textAlign: 'center',
          boxShadow: '0 8px 32px rgba(0,0,0,0.2)',
        }}
      >
        <div style={{ fontSize: '32px', marginBottom: '8px' }}>🏆</div>
        <div style={{ fontSize: '18px', fontWeight: 'bold', color: '#92400e', marginBottom: '4px' }}>
          최고 기록 갱신!
        </div>
        <div style={{ fontSize: '24px', fontWeight: 'bold', color: '#b45309', marginBottom: '16px' }}>
          {pendingBest}
        </div>
        <form onSubmit={handleSubmit}>
          <input
            autoFocus
            maxLength={10}
            value={name}
            onChange={e => setName(e.target.value)}
            onKeyDown={handleKeyDown}
            placeholder="이름 입력 (최대 10자)"
            style={{
              width: '100%',
              padding: '8px 12px',
              borderRadius: '8px',
              border: '2px solid #fbbf24',
              fontSize: '15px',
              outline: 'none',
              boxSizing: 'border-box',
              marginBottom: '12px',
              backgroundColor: '#fffbeb',
              color: '#78350f',
            }}
          />
          <button
            type="submit"
            style={{
              width: '100%',
              padding: '10px',
              borderRadius: '8px',
              border: 'none',
              backgroundColor: '#f59e0b',
              color: 'white',
              fontWeight: 'bold',
              fontSize: '15px',
              cursor: 'pointer',
            }}
          >
            확인
          </button>
        </form>
      </div>
    </div>
  );
}
