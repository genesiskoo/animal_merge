export const SIZE = 4;
export const GAP = 8;
export const TILE_PX = 82;  // PC 기준 기본값. 모바일에서는 CSS clamp로 오버라이드
export const BOARD_PX = TILE_PX * SIZE + GAP * (SIZE + 1);
export const SLIDE_MS = 120;
export const POP_MS = 200;
