import { useEffect, useRef } from 'react';

const SWIPE_THRESHOLD = 20;

export function useInput(onMove, enabled = true) {
  const pointerStart = useRef(null);

  useEffect(() => {
    if (!enabled) return;

    function handleKeyDown(e) {
      const dirMap = {
        ArrowLeft: 'left',
        ArrowRight: 'right',
        ArrowUp: 'up',
        ArrowDown: 'down',
      };
      const dir = dirMap[e.key];
      if (dir) {
        e.preventDefault();
        onMove(dir);
      }
    }

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [onMove, enabled]);

  function onPointerDown(e) {
    if (!enabled) return;
    pointerStart.current = { x: e.clientX, y: e.clientY };
  }

  function onPointerUp(e) {
    if (!enabled || !pointerStart.current) return;
    const dx = e.clientX - pointerStart.current.x;
    const dy = e.clientY - pointerStart.current.y;
    pointerStart.current = null;

    const absDx = Math.abs(dx);
    const absDy = Math.abs(dy);
    if (Math.max(absDx, absDy) < SWIPE_THRESHOLD) return;

    if (absDx > absDy) {
      onMove(dx > 0 ? 'right' : 'left');
    } else {
      onMove(dy > 0 ? 'down' : 'up');
    }
  }

  return { onPointerDown, onPointerUp };
}
