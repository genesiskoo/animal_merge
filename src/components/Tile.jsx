import { getAnimal } from '../game/animals.js';
import { GAP, TILE_PX, SLIDE_MS } from '../game/constants.js';

const tileUnit = `(clamp(58px, calc((100vw - 5 * ${GAP}px) / 4), ${TILE_PX}px) + ${GAP}px)`;
const tileSize = `clamp(58px, calc((100vw - 5 * ${GAP}px) / 4), ${TILE_PX}px)`;
const pos = (idx) => `calc(${idx} * ${tileUnit} + ${GAP}px)`;

export default function Tile({ tile, phase }) {
  const { val, r, c, fromR, fromC, merged, evolved, isNew } = tile;
  const animal = getAnimal(val);

  const dr = fromR - r;
  const dc = fromC - c;

  let animationClass = '';
  let extraStyle = {};

  if (phase === 'slide') {
    if (!isNew && (dr !== 0 || dc !== 0)) {
      animationClass = 'tile-slide-anim';
      extraStyle = {
        '--from-x': `calc(${dc} * ${tileUnit})`,
        '--from-y': `calc(${dr} * ${tileUnit})`,
        '--slide-ms': `${SLIDE_MS}ms`,
      };
    }
  } else if (phase === 'pop' || phase === 'idle') {
    if (isNew) animationClass = 'tile-spawn-anim';
    else if (merged && evolved) animationClass = 'tile-evolve-anim';
    else if (merged) animationClass = 'tile-merge-anim';
  }

  const opacity = phase === 'slide' && isNew ? 0 : 1;

  const style = {
    position: 'absolute',
    top: pos(r),
    left: pos(c),
    width: tileSize,
    height: tileSize,
    opacity,
    backgroundColor: animal.bg,
    border: `2px solid ${animal.border}`,
    color: animal.text,
    borderRadius: '8px',
    display: 'flex',
    flexDirection: 'column',
    alignItems: 'center',
    justifyContent: 'center',
    userSelect: 'none',
    fontWeight: 'bold',
    boxSizing: 'border-box',
    zIndex: merged ? 2 : 1,
    ...extraStyle,
  };

  return (
    <div style={style} className={animationClass}>
      <span style={{ fontSize: 'clamp(20px, 4vw, 30px)', lineHeight: 1 }}>{animal.face}</span>
      <span style={{ fontSize: 'clamp(10px, 2vw, 14px)', lineHeight: 1, marginTop: 2 }}>{val}</span>
    </div>
  );
}
