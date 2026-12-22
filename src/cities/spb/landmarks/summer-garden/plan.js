/**
 * The plan of the Summer Garden's green architecture after the 2012 restoration (landmarks.md §3.16): what stands
 * where besides the trees, the trellis walls and the statues. Local frame of `summer-garden.js` (origin = the
 * middle of the Neva fence, +z towards the Neva, +x towards the Swan Canal, metres); `gardenPlan()` hands it to
 * the vegetation system in planar metres (east, north), which builds it per tile in a worker
 * (src/world/vegetation/treillage.js) and draws it (src/world/vegetation/gardenworks.js).
 *
 * Where the things stand comes from the baked OSM data (the fountains with their radii, the hedge lines of the
 * bosquets, the gates and the fences, the paths); what they look like from photographs of the restored garden:
 * - the four squares of the main alley, each with its fountain: the Tsaritsyn square (a round basin of black
 *   stone with a chequered floor, four green cabinets in the corners of the square), the Gerbovy square (a lobed
 *   basin of pink limestone, lattice gates into the four bosquets on the diagonals), the Third square and the
 *   Pyramid;
 * - the Cross promenade (Крестовое гульбище): four berceaux, covered galleries of lattice and trained linden,
 *   meeting at a round room with the Nereid fountain; three of them end blind, the fourth opens on the gate to the
 *   Gerbovy square;
 * - the Crown fountain among the busts of the philosophers, the fountain of the Aviary, the one of the Red garden;
 * - the wooden booths at the gates.
 * [E] sizes of the timber work (heights, lattice mesh) are read off photographs: estimates.
 */
import { frameOf, toWorld } from '../../../../world/landmark/frame.js';

/** The frame of the garden model (`summer-garden.js` `meta.at` / `meta.facing`). */
export const GARDEN_FRAME = { at: { e: 1031.27, n: 909.42 }, facing: 335.71 };

/**
 * Fountains: centre, radius of the basin (mapped), kind (treillage.js `FOUNTAINS`).
 * @type {{id: string, name: string, x: number, z: number, r: number, kind: string}[]}
 */
export const FOUNTAINS = [
  { id: 'tsaritsyn', name: 'Фонтан на Царицынской площадке', x: 21.18, z: -42.73, r: 3.5, kind: 'tsaritsyn' },
  { id: 'gerbovy', name: 'Гербовый фонтан', x: 25.51, z: -93.13, r: 5.7, kind: 'gerbovy' },
  { id: 'third', name: 'Фонтан на Третьей площадке', x: 29.49, z: -139.14, r: 4.2, kind: 'octagon' },
  { id: 'pyramid', name: 'Пирамида', x: 33.62, z: -185.08, r: 4.3, kind: 'pyramid' },
  { id: 'crown', name: 'Коронный фонтан', x: 95.44, z: -87.85, r: 2.5, kind: 'crown' },
  { id: 'nereid', name: 'Нереида', x: 46.86, z: -68.31, r: 2.5, kind: 'nereid' },
  { id: 'aviary', name: 'Фонтан Птичьего двора', x: 52.59, z: -111.05, r: 2.1, kind: 'plain-dark' },
  { id: 'red', name: 'Фонтан Красного сада', x: -0.34, z: -296.56, r: 2.3, kind: 'plain' },
];

/** The middle of the Cross promenade (the round room of the Nereid). */
const CROSS = [46.7, -68.2];
/** Its four galleries: the far end of each on its path's axis; `open` where the gallery leads out. */
const CROSS_ARMS = [
  { to: [31.95, -54.35], open: false },
  { to: [61.45, -81.05], open: false },
  { to: [60.15, -52.4], open: false },
  { to: [35.3, -81.1], open: true },
];
const CROSS_ROOM = 4.45; // the trellis wall of the round room, m from the middle
/** Clear width of a berceau and the height of its walls to the spring of the vault [E]. */
export const BERCEAU = { w: 2.4, spring: 2.15 };

/**
 * Berceaux: `a` the end at the room, `b` the far end, `closed` a blind end.
 * @type {{a: number[], b: number[], closed: boolean}[]}
 */
export const BERCEAUX = CROSS_ARMS.map((arm) => {
  const dx = arm.to[0] - CROSS[0], dz = arm.to[1] - CROSS[1];
  const l = Math.hypot(dx, dz);
  return { a: [CROSS[0] + (dx / l) * CROSS_ROOM, CROSS[1] + (dz / l) * CROSS_ROOM], b: arm.to, closed: !arm.open };
});

/**
 * The green cabinets in the corners of the Tsaritsyn square: the mapped square alcove of the trellis (`x`, `z` its
 * middle, `half` its half size on the wall lines) under a lattice dome, `door` the two ends of the walls its
 * entrance lies between.
 */
export const CABINETS = [
  { x: 29.8, z: -34.0, half: 1.55, door: [[28.3, -34.3], [29.7, -35.4]] },
  { x: 12.5, z: -34.45, half: 1.6, door: [[14.2, -34.6], [12.6, -36.0]] },
  { x: 13.2, z: -51.05, half: 1.65, door: [[13.3, -49.4], [14.8, -51.0]] },
  { x: 29.9, z: -50.4, half: 1.7, door: [[29.6, -48.7], [28.1, -50.3]] },
];

/**
 * Lattice gates of the bosquets on the diagonals of the Gerbovy square: the mapped gate (`x`, `z`), the two ends
 * of the short fence it stands in (`ends`, the wings of the gate reach them).
 */
export const GATES = [
  { x: 33.85, z: -82.74, ends: [[31.8, -81.6], [35.7, -84.7]] },
  { x: 15.74, z: -84.73, ends: [[14.2, -86.2], [17.4, -83.0]] },
  { x: 35.4, z: -101.75, ends: [[36.8, -100.0], [34.1, -103.3]] },
  { x: 17.31, z: -102.87, ends: [[18.8, -104.0], [15.8, -101.8]] },
];

/** The wooden booths at the gates (the mapped little buildings; ids in `summer-garden.js` `meta.replaces`). */
export const BOOTHS = [
  { id: 1086062770, ring: [[26.53, -2.88], [26.51, -5.31], [24.18, -5.32], [24.19, -2.89]] },
  { id: 1086062766, ring: [[11.36, -2.83], [11.32, -5.14], [9.02, -5.08], [9.06, -2.78]] },
  { id: 1086062748, ring: [[113.91, -2.36], [113.92, -5.14], [111.28, -5.13], [111.27, -2.33]] },
  { id: 1086062753, ring: [[-110.4, -3.15], [-110.44, -5.52], [-112.77, -5.44], [-112.73, -3.09]] },
  { id: 1090301743, ring: [[-68.28, -59.8], [-68.18, -62.09], [-70.35, -62.18], [-70.43, -59.88]] },
  { id: 592178587, ring: [[-6.05, -420.44], [-5.12, -422.89], [-7.55, -423.8], [-8.48, -421.35]] },
  { id: 307653069, ring: [[107.59, -598.47], [107.35, -600.61], [105.21, -600.37], [105.45, -598.23]] },
];

/**
 * The plan in planar metres (east, north) for the vegetation system: `works` (treillage.js `buildWorks`) and
 * `openings`, the stretches of mapped trellis the works replace (classify.js `cutOpening`: x0, y0, x1, y1, half
 * width, 0).
 * @returns {{works: Object[], openings: number[]}}
 */
export function gardenPlan() {
  const frame = frameOf(GARDEN_FRAME);
  const P = (p) => {
    const [X, Z] = toWorld(frame, p[0], p[1]);
    return [X, -Z];
  };
  const works = [];
  const openings = [];
  for (const f of FOUNTAINS) works.push({ t: 'fountain', id: f.id, kind: f.kind, c: P([f.x, f.z]), r: f.r });
  for (const b of BERCEAUX) {
    works.push({ t: 'berceau', a: P(b.a), b: P(b.b), w: BERCEAU.w, spring: BERCEAU.spring, closed: b.closed });
    // the mapped hedge lines either side of the gallery's path and round its blind end
    const dx = b.b[0] - b.a[0], dz = b.b[1] - b.a[1];
    const l = Math.hypot(dx, dz);
    const a0 = [b.a[0] - (dx / l) * 0.9, b.a[1] - (dz / l) * 0.9];
    const b1 = [b.b[0] + (dx / l) * (b.closed ? 1.2 : 0.2), b.b[1] + (dz / l) * (b.closed ? 1.2 : 0.2)];
    openings.push(...P(a0), ...P(b1), BERCEAU.w / 2 + 0.3, 0);
  }
  for (const c of CABINETS) works.push({ t: 'cabinet', c: P([c.x, c.z]), ax: P([c.x + 1, c.z]), half: c.half, door: c.door.map(P) });
  for (const g of GATES) works.push({ t: 'gate', c: P([g.x, g.z]), ends: g.ends.map(P), w: 2.6 });
  for (const b of BOOTHS) works.push({ t: 'booth', ring: b.ring.map(P) });
  return { works, openings };
}
