/**
 * What of a landing pontoon the player walks on and bumps into: the deck, the rails, the kiosk, the waiting room
 * (the shapes of models.js `pontoon`). DOM-free. Registered with the tile query store by boats.js:
 *
 * ```js
 * const s = pontoonSolids(landing, waterLevel);
 * ctx.world.tiles.query.addSolids(id, landing.x, landing.z, s.segs, s.segGrid, s.tris, s.triGrid);
 * ```
 */
import { buildItemGrid } from '../../world/geom/grid.js';

/** Deck over the water, metres (models.js). */
export const PONTOON_DECK = 0.55;

/**
 * @param {{hx: number, hz: number, length: number, beam: number, type: string}} L
 * @param {number} water level of the water
 */
export function pontoonSolids(L, water) {
  const H = L.beam / 2;
  const E = L.length / 2;
  const y = water + PONTOON_DECK;
  const stage = L.type === 'stage';
  // local (x to the water, z towards the stern) to world offsets: -z is the heading, +x its right
  const at = (x, z) => [-L.hz * x - L.hx * z, L.hx * x - L.hz * z];
  const tris = [];
  const quad = (a, b, c, d) => {
    for (const [p, q, r] of [[a, b, c], [a, c, d]]) for (const v of [p, q, r]) tris.push(v[0], y, v[1]);
  };
  quad(at(-H - 0.15, -E), at(H, -E), at(H, E), at(-H - 0.15, E));
  const segs = [];
  const wall = (pts, h) => {
    for (let i = 0; i < pts.length - 1; i++) {
      const a = at(...pts[i]);
      const b = at(...pts[i + 1]);
      segs.push(a[0], a[1], b[0], b[1], y - 0.05, y + h);
    }
  };
  const gap = stage ? 1.7 : 2.2;
  wall([[-H + 0.08, -gap], [-H + 0.08, -E + 0.08], [H - 0.55, -E + 0.08]], 1);
  if (stage) wall([[-H + 0.08, gap], [-H + 0.08, E - 0.08], [H - 0.55, E - 0.08]], 1);
  else wall([[-H + 0.5, E - 0.08], [H - 0.55, E - 0.08]], 1);
  const box = (x0, z0, x1, z1, h) => wall([[x0, z0], [x1, z0], [x1, z1], [x0, z1], [x0, z0]], h);
  if (stage) {
    box(-1.75, -8.25, 1.75, 5.05, 2.4);
    box(-1.35, 6.2, 0.15, 8.2, 2.2);
  } else box(-H + 0.2, -E + 0.35, -H + 1.7, -E + 2.35, 2.2);
  const S = new Float32Array(segs);
  const T = new Float32Array(tris);
  return {
    segs: S,
    segGrid: buildItemGrid(S, S.length / 6, 6, 0, 1, 2, 2, 8),
    tris: T,
    triGrid: buildItemGrid(T, T.length / 9, 9, 0, 2, 3, 3, 8),
  };
}

/** Is a point on the pontoon (or within `m` metres of it)? */
export function onPontoon(L, x, z, m = 0) {
  const dx = x - L.x;
  const dz = z - L.z;
  return Math.abs(dx * L.hx + dz * L.hz) < L.length / 2 + m && Math.abs(dx * L.nx + dz * L.nz) < L.beam / 2 + m;
}
