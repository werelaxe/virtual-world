/**
 * What a turnout looks like (life.md §5.1-5.3), picked from a seed: the vehicle type and colours, one horse or a
 * matched pair and their coats, the driver's costume. Pure and deterministic.
 */
import { VTYPE, VGROUP } from './vehicles.js';
import { GROUP } from './horse.js';

/** A small deterministic generator from a seed (any number). */
export function rand(seed) {
  let s = Math.floor(Math.abs(seed * 2654435761) % 2147483646) + 1;
  return () => {
    s = (s * 48271) % 2147483647;
    return (s - 1) / 2147483646;
  };
}

/** Pick from `[value, weight]` pairs. */
function pick(r, table) {
  let t = 0;
  for (const [, w] of table) t += w;
  let x = r() * t;
  for (const [v, w] of table) {
    x -= w;
    if (x <= 0) return v;
  }
  return table[table.length - 1][0];
}

/** Coats: 0 grey (dappled or white), 1 bay, 2 black, 3 piebald (life.md §5.2). */
export const COATS = [
  [0, 40],
  [1, 30],
  [2, 15],
  [3, 15],
];

/** Driver's costumes: 0 livery (tricorn), 1 caped coat and top hat, 2 jacket and cap, 3 winter sheepskin. */
export const COSTUME = Object.freeze({ LIVERY: 0, CAPED: 1, JACKET: 2, WINTER: 3 });

/**
 * @typedef {Object} TurnoutSpec
 * @property {number} type VTYPE
 * @property {number} n horses (1 or 2)
 * @property {number} seed
 * @property {{coat: number, scale: number, seed: number, look0: number[], look1: number[], plume: boolean}[]} horses
 * @property {number[]} col vehicle colours (VP.COL)
 * @property {number[]} look driver and passengers (VP.LOOK)
 * @property {number} costume
 */

/**
 * Pick a turnout.
 * @param {number} seed stable per carriage
 * @param {{snow?: boolean, winter?: boolean}} [season] snow lies (sleighs), winter clothes
 * @returns {TurnoutSpec}
 */
export function pickTurnout(seed, season = {}) {
  const r = rand(seed + 0.5);
  let type = pick(r, [
    [VTYPE.LANDAU, 55],
    [VTYPE.COACH, 30],
    [VTYPE.LANDAU, 15], // the light open carriages of the rest
  ]);
  const sleighRoll = r();
  if (season.snow && type === VTYPE.LANDAU && sleighRoll < 0.3 / 0.7) type = VTYPE.SLEIGH;
  let n = r() < 0.4 ? 2 : 1;
  if (type === VTYPE.COACH) n = 2;
  if (type === VTYPE.SLEIGH) n = 1;
  // colours
  let col;
  if (type === VTYPE.COACH) {
    col = r() < 0.7 ? [0, 0, 3, 0] : [2, 0, 1, 1];
  } else if (type === VTYPE.SLEIGH) {
    col = r() < 0.5 ? [4, 0, 4, 1] : [3, 0, 3, 0];
  } else {
    const k = r();
    if (k < 0.5) col = [r() < 0.6 ? 0 : 1, 0, r() < 0.5 ? 0 : 3, r() < 0.7 ? 0 : 4];
    else if (k < 0.85) col = [2, r() < 0.8 ? 0 : 1, 1, 1];
    else col = r() < 0.5 ? [3, 0, 2, 2] : [4, 0, 2, 0];
  }
  // driver
  let costume = pick(r, [
    [COSTUME.LIVERY, 50],
    [COSTUME.CAPED, 30],
    [COSTUME.JACKET, 20],
  ]);
  if (season.winter && costume === COSTUME.JACKET) costume = COSTUME.WINTER;
  const coat = Math.floor(r() * 3);
  // horses: a pair is matched
  const coatH = pick(r, COATS);
  const horses = [];
  for (let h = 0; h < n; h++) {
    const hs = r();
    const socks = r() < 0.35 ? Math.floor(r() * 16) : 0;
    const blaze = r() < 0.35 ? 1 : 0;
    horses.push({
      coat: coatH,
      scale: 0.96 + 0.08 * r(),
      seed: hs,
      look0: [r() < 0.6 ? 0 : 1, Math.floor(r() * 4), coatH === 2 || coatH === 1 ? socks : 0, blaze],
      look1: [Math.floor(r() * 4), 0.3 + 0.7 * r(), 0, 0],
      plume: type === VTYPE.COACH, // (a red or a white plume on the horses of the coaches, life.md §5.2)
    });
  }
  return { type, n, seed, horses, col, look: [costume, coat, r(), r()], costume };
}

/**
 * The groups a horse shows (horse.js GROUP bits).
 * @param {TurnoutSpec} spec @param {number} h @param {{rug?: boolean}} [state]
 */
export function horseFlags(spec, h, state = {}) {
  let f = 1 | (1 << GROUP.BLINKERS);
  if (spec.horses[h].plume) f |= 1 << GROUP.PLUME;
  if (spec.n === 1) f |= 1 << GROUP.BREECHING;
  if (state.rug) f |= 1 << GROUP.RUG;
  return f;
}

/**
 * The groups a vehicle shows (vehicles.js VGROUP bits).
 * @param {TurnoutSpec} spec
 * @param {{hood?: boolean, passengers?: number, driver?: boolean, bodies?: boolean}} [state] `bodies` false: the people are
 *   drawn as figures (crew.js), without the coarse bodies of the model
 */
export function vehicleFlags(spec, state = {}) {
  let f = 1 | (1 << VGROUP.LINES0);
  f |= spec.n === 2 ? 1 << VGROUP.PAIR : 1 << VGROUP.SINGLE;
  if (spec.type === VTYPE.LANDAU) f |= state.hood ? 1 << VGROUP.HOOD_UP : 1 << VGROUP.HOOD_DOWN;
  if (spec.type === VTYPE.SLEIGH) f |= 1 << VGROUP.RUG;
  if (state.driver !== false) f |= 1 << VGROUP.WHIP;
  if (state.bodies === false) return f;
  if (state.driver !== false) {
    f |= 1 << VGROUP.DRIVER;
    const c = spec.costume;
    if (c === COSTUME.LIVERY) f |= (1 << VGROUP.TRICORN) | (1 << VGROUP.LONGCOAT);
    else if (c === COSTUME.CAPED) f |= (1 << VGROUP.TOPHAT) | (1 << VGROUP.CAPE) | (1 << VGROUP.LONGCOAT);
    else if (c === COSTUME.JACKET) f |= 1 << VGROUP.CAP;
    else f |= (1 << VGROUP.FURHAT) | (1 << VGROUP.LONGCOAT);
  }
  const p = state.passengers || 0;
  for (let i = 0; i < Math.min(2, p); i++) f |= 1 << (VGROUP.PASS0 + i);
  return f;
}
