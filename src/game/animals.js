export const ANIMALS = [
  { tier: 0, name: '돼지',   face: '🐷', bg: '#FFD6E0', border: '#FFB3C6', text: '#C2185B', threshold: 6   },
  { tier: 1, name: '양',     face: '🐑', bg: '#E8DEF8', border: '#C9B8F0', text: '#6A1B9A', threshold: 12  },
  { tier: 2, name: '판다',   face: '🐼', bg: '#E0E0E0', border: '#BDBDBD', text: '#37474F', threshold: 24  },
  { tier: 3, name: '펭귄',   face: '🐧', bg: '#BBDEFB', border: '#90CAF9', text: '#1565C0', threshold: 48  },
  { tier: 4, name: '코끼리', face: '🐘', bg: '#B2EBF2', border: '#80DEEA', text: '#00838F', threshold: 96  },
  { tier: 5, name: '사자',   face: '🦁', bg: '#FFE0B2', border: '#FFCC80', text: '#E65100', threshold: 192 },
  { tier: 6, name: '드래곤', face: '🐲', bg: '#FFCDD2', border: '#EF9A9A', text: '#B71C1C', threshold: 384 },
  { tier: 7, name: '유니콘', face: '🦄', bg: '#F3E5F5', border: '#CE93D8', text: '#6A1B9A', threshold: Infinity },
];

export function getAnimalTier(val) {
  for (let i = ANIMALS.length - 1; i >= 0; i--) {
    if (val >= (i === 0 ? 0 : ANIMALS[i - 1].threshold)) {
      return i;
    }
  }
  return 0;
}

export function getAnimal(val) {
  return ANIMALS[getAnimalTier(val)];
}

export function canMerge(valA, valB) {
  return getAnimalTier(valA) === getAnimalTier(valB);
}
