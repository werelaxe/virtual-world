/**
 * Юсуповский дворец на Мойке (Moika 94): the palace of the Yusupovs, 1770s by J.-B. Vallin de la Mothe, rebuilt in
 * the 1830s; Rasputin was killed here in 1916. Dossier: docs/style/landmarks.md §4.6 (P3).
 *
 * A blocked-out model on the OSM outline `123243367` (133 × 87 m, 16.6 m): a long three-storey yellow front
 * `#EAD27A` on the Moika with white trim, a rusticated ground floor over a low basement, and in the middle of the
 * main block the six-column white portico standing on a rusticated base [K]. The other runs get the plain
 * classical wall of the palace-square block builder.
 *
 * What is estimated [E]: storey heights and window sizes (from the 16.6 m height), the order of the portico
 * (Ionic), the portico's size (six columns at 3.2 m, standing 2.6 m out), and its place: the middle of the
 * longer of the two runs on the Moika (56.6 m), taken for the main block.
 *
 * Local frame: facing 316 (the Moika front, its outward normal 314–317°), +z = out over the Moika, ground 'curb'.
 */
import { buildBlock, blockCollision } from '../../../world/landmark/ext/palace-square/block.js';
import { column, entProfile } from '../../../world/landmark/ext/palace-square/classic.js';

export const meta = {
  id: 'yusupov-palace',
  name: 'Юсуповский дворец',
  replaces: [123243367],
  at: { lat: 59.92935, lon: 30.2991 },
  facing: 316,
  ground: 'curb',
  radius: 80,
  height: 18,
  flood: { color: '#FFF1DC', strength: 1.0 },
  studio: { detail: [0, 9, 40, 30, 0, 10] },
};

const LV = { plinth: 1.0, base: 5.4, cornice: 14.6, entH: 1.2, top: 16.6 };
const COLORS = { wall: '#EAD27A', trim: '#F4F1E8', plinth: '#8D918C', roof: '#6E7478' };
/** The portico: six columns, spacing, axis distance from the wall, lower diameter. */
const POR = { n: 6, step: 3.2, stand: 2.6, d: 0.95 };

/** Is this run the main front on the Moika (the longer of the two runs that face the river)? */
const isMain = (e) => e.normal[1] > 0.9 && e.len > 45;

function portico(k, g, e, mat) {
  const cx = e.len / 2;
  const w = (POR.n - 1) * POR.step + POR.d * 2.2;
  const deep = POR.stand + POR.d * 0.9;
  // the rusticated base the columns stand on, with three arched doors
  g.mat(mat.rustic);
  if (g.near) {
    k.wallOpenings(g, { x0: cx - w / 2, y0: LV.plinth, w, h: LV.base - LV.plinth, z: deep, holes: [-1, 0, 1].map((i) => ({ x: cx + i * POR.step * 1.6, y: LV.plinth, w: 2.0, h: 3.4, head: 'round' })), depth: 0.5 });
  } else g.quad([cx - w / 2, LV.plinth, deep], [cx + w / 2, LV.plinth, deep], [cx + w / 2, LV.base, deep], [cx - w / 2, LV.base, deep]);
  for (const s of [-1, 1]) g.box({ w: 0.6, h: LV.base - LV.plinth, d: deep, x: cx + s * (w / 2 - 0.3), y: LV.plinth, z: deep / 2, open: 'bt' });
  g.mat(mat.plinth);
  g.box({ w, h: LV.plinth, d: deep, x: cx, z: deep / 2, open: 'b' });
  // the terrace slab over the base
  g.mat(mat.trim);
  g.box({ w: w + 0.3, h: 0.35, d: deep + 0.15, x: cx, y: LV.base - 0.1, z: (deep + 0.15) / 2, open: 'b' });
  // the columns
  const h = LV.cornice - LV.base - 0.25;
  for (let i = 0; i < POR.n; i++) {
    g.push().at(cx + (i - (POR.n - 1) / 2) * POR.step, LV.base + 0.25, 0);
    column(k, g, { order: 'ionic', h, d: POR.d, stand: POR.stand, capMat: mat.trim });
    g.pop();
  }
  // the entablature carried forward over the columns, and a low attic
  g.mat(mat.trim);
  g.box({ w: w + 0.4, h: LV.entH, d: deep + 0.3, x: cx, y: LV.cornice, z: (deep + 0.3) / 2, open: 'b' });
  if (g.near) k.sweep(g, { path: [[cx - w / 2 - 0.2, deep + 0.3], [cx + w / 2 + 0.2, deep + 0.3]], y: LV.cornice, profile: entProfile(LV.entH, 0.5, true) });
  g.mat(mat.wall);
  g.box({ w: w + 0.2, h: LV.top - LV.cornice - LV.entH, d: deep, x: cx, y: LV.cornice + LV.entH, z: deep / 2 });
}

const spec = (k) => ({
  ids: [123243367],
  colors: COLORS,
  levels: LV,
  storeys: [
    { sill: 1.7, w: 1.4, h: 2.4, head: 'flat', sw: 0 },
    { sill: 6.4, w: 1.6, h: 3.4, head: 'flat', sw: 0.16, cornice: true },
    { sill: 11.2, w: 1.4, h: 2.3, head: 'flat', sw: 0.14 },
  ],
  bay: 4.0,
  courtMin: 10,
  extra: (g, e, xs, bw, mat) => {
    if (k && isMain(e)) portico(k, g, e, mat);
  },
});

export function build(k, env) {
  const g = k.geo(env);
  buildBlock(k, g, env, spec(k));
  if (g.far) {
    // the portico as a block on the far level
    const o = env.outline(123243367);
    if (o) {
      const run = longestFacing(o.ring);
      if (run) {
        // the rusticated base, the columns as a fluted white screen, the entablature and the yellow attic
        g.push().at(run.a[0], 0, run.a[1]).rotY(run.deg);
        const cx = run.len / 2, w = 17.6, d = 3.4;
        g.mat(k.mat(k.KIND.plaster, COLORS.wall));
        g.box({ w, h: LV.base, d, x: cx, z: d / 2, open: 'bk' });
        g.box({ w: w + 0.2, h: LV.top - LV.cornice - LV.entH, d, x: cx, y: LV.cornice + LV.entH, z: d / 2, open: 'k' });
        g.mat(k.withPattern(k.M.trim, k.PATTERN.flutes, POR.n * 2));
        g.box({ w: w - 1.2, h: LV.cornice - LV.base, d: d - 0.6, x: cx, y: LV.base, z: (d - 0.6) / 2, open: 'bkt' });
        g.mat(k.M.trim);
        g.box({ w: w + 0.4, h: LV.entH, d: d + 0.3, x: cx, y: LV.cornice, z: (d + 0.3) / 2, open: 'k' });
        g.pop();
      }
    }
  }
  return g;
}

/** The main run on the Moika in the model frame (for the far level and the collision). */
function longestFacing(ring) {
  let best = null;
  for (let i = 0; i < ring.length; i++) {
    const a = ring[i], b = ring[(i + 1) % ring.length];
    const dx = b[0] - a[0], dz = b[1] - a[1], len = Math.hypot(dx, dz);
    if (len < 45) continue;
    // outside normal of a kit-order ring: (-dz, dx)
    if (dx / len < 0.9) continue;
    if (!best || len > best.len) best = { a, len, deg: (Math.atan2(-dz, dx) * 180) / Math.PI };
  }
  return best;
}

export function collision(c, env) {
  blockCollision(c, env, spec(null));
  const o = env.outline(123243367);
  const run = o && longestFacing(o.ring);
  if (run) {
    const r = (run.deg * Math.PI) / 180;
    const x = run.a[0] + Math.cos(r) * (run.len / 2) + Math.sin(r) * 1.7;
    const z = run.a[1] - Math.sin(r) * (run.len / 2) + Math.cos(r) * 1.7;
    c.box({ x, z, w: 17.6, d: 3.4, deg: run.deg, y0: 0, y1: LV.base });
  }
}
