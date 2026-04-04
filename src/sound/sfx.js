// Howler.js 래퍼. public/sounds/ 에 파일이 없어도 에러 없이 동작.
// 테스트 환경에서는 모든 함수가 noop으로 동작한다.

const noop = () => {};

export const sfx = {
  slide: noop,
  merge: noop,
  evolve: noop,
  spawn: noop,
  gameOver: noop,
};

export function init() {
  if (typeof window === 'undefined') return;
  if (!window.AudioContext && !window.webkitAudioContext) return;

  const sounds = {
    slide:    '/sounds/slide.mp3',
    merge:    '/sounds/merge.mp3',
    evolve:   '/sounds/evolve.mp3',
    spawn:    '/sounds/spawn.mp3',
    gameOver: '/sounds/gameover.mp3',
  };

  import('howler').then(({ Howl }) => {
    for (const [key, src] of Object.entries(sounds)) {
      try {
        const howl = new Howl({ src: [src], volume: 0.5 });
        sfx[key] = () => { try { howl.play(); } catch (_) {} };
      } catch (_) {
        sfx[key] = noop;
      }
    }
  }).catch(() => {});
}
