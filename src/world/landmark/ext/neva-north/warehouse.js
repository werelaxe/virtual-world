/**
 * The Exchange's two warehouses (G. Lucchini, 1826–1832 [K]): the South Warehouse (Zoological Museum,
 * `zoological-museum`) and the North Warehouse (Museum of Soil Science, `north-warehouse`). Dossier
 * docs/style/landmarks.md §3.11 "Flanking buildings": "plain two-storey blocks with Doric porticos ... pale
 * yellow-grey `#DDD3B6` with white". One composer for both, so the pair matches.
 *
 * The section [E] (OSM gives 19.6 m with a hipped roof of 3.6–4.5 m): a granite plinth 0.6 m, a rusticated ground
 * floor 6.0 m with round-headed windows under keystones, the upper floor 6.3 m with plain architrave windows, an
 * entablature 2.2 m (eaves 15.1 m), a low hipped roof of grey-green metal to 19.6 m. The end facing the Strelka
 * carries a portico of six unfluted Greek Doric columns on steps with a pediment (the Exchange's own order).
 * Blocks that step out of the walls (risalits) get a pediment on their outer face or a low hipped roof.
 */

export const PLINTH = 0.6, S1 = 6.0, S2 = 6.3, ENT = 2.2;
export const EAVES = PLINTH + S1 + S2 + ENT; // 15.1
export const RIDGE_H = 4.5, RUN = 8, PED_RISE = 2.7;
const STEP_RISE = 0.16, STEP_RUN = 0.36;

/** The materials of both warehouses: §3.11 gives the wall `#DDD3B6` (pale yellow-grey), white trim. */
export function warehousePalette(k) {
  const { KIND, PATTERN } = k;
  return {
    wall: k.mat(KIND.plaster, '#DDD3B6'),
    rustic: k.M.rustic('#D5CAAB', 0.6),
    white: k.mat(KIND.plaster, '#EEEAE0'),
    column: k.mat(KIND.plaster, '#E8E4D8'),
    granite: k.mat(KIND.stone, '#A8938B', { pattern: PATTERN.ashlar, param: 50 }),
    steps: k.mat(KIND.stone, '#9C8A83'),
    roof: k.M.roof('#6E7C77'),
  };
}

/** Index of the ring edge whose middle is nearest to `p`. */
export function edgeNear(ring, p) {
  let best = -1, bd = Infinity;
  for (let i = 0; i < ring.length; i++) {
    const a = ring[i], b = ring[(i + 1) % ring.length];
    const d = Math.hypot((a[0] + b[0]) / 2 - p[0], (a[1] + b[1]) / 2 - p[1]);
    if (d < bd) {
      bd = d;
      best = i;
    }
  }
  return best;
}

/** Push the frame of a wall face [a, b] (left to right seen from outside): x along it, z out of it. */
function faceFrame(g, a, b, y) {
  const dx = b[0] - a[0], dz = b[1] - a[1];
  g.push().at((a[0] + b[0]) / 2, y, (a[1] + b[1]) / 2).rotY((Math.atan2(dx, dz) * 180) / Math.PI - 90);
  return Math.hypot(dx, dz);
}

/** A gable roof behind a face, in the face frame: the ridge runs back from the face, `d` deep. */
function gable(g, w, h, d) {
  g.push().rotY(90);
  g.wedge({ w: d, h, d: w, x: d / 2, open: 'b' });
  g.pop();
}

/**
 * Draw a warehouse.
 * @param {import('../../kit/geo.js').Geo} g
 * @param {Object} Q `warehousePalette(k)`
 * @param {Object} o
 * @param {number[][]} o.ring the walls (kit order), near and mid
 * @param {number[][]} o.simple the walls at far and the eaves of the main roof (no risalits, no short jogs)
 * @param {{ring: number[][], front: number[][]|null}[]} [o.risalits] blocks stepping out of the walls; `front` =
 *   the outer face [a, b] that carries a pediment, null for a low hipped roof
 * @param {{at: number[], bays: number}} [o.door] the main door: the middle bay of the edge nearest to `at`
 * @param {{a: number[], b: number[], n?: number, w?: number, depth?: number, h?: number, d?: number, steps?: number}} [o.portico]
 *   on the wall face [a, b] (left to right seen from outside), centred
 */
export function warehouse(g, Q, o) {
  g.flood(1);
  const ring = g.far ? o.simple : o.ring;
  const doorSeg = !g.far && o.door ? edgeNear(ring, o.door.at) : -1;
  const doorBay = o.door ? (o.door.bays - 1) / 2 : -1;
  const W1 = { w: 1.8, h: 3.4, head: 'round', sill: 1.3, surround: { type: 'architrave', w: 0.18 }, keystone: true, lit: 0.25 };
  const W2 = { w: 1.8, h: 3.1, sill: 1.2, surround: { type: 'architrave', w: 0.2 }, lit: 0.3 };
  g.facade({
    path: ring,
    closed: true,
    y: 0,
    bay: 4.6,
    margin: 1.3,
    plinth: { h: PLINTH, proj: 0.12, mat: Q.granite },
    storeys: [
      { h: S1, mat: Q.rustic, window: W1, belt: { h: 0.35, proj: 0.14 } },
      { h: S2, mat: Q.wall, window: W2 },
    ],
    trimMat: Q.white,
    cornice: { h: ENT, proj: 0.8, entablature: true },
    segments: doorSeg >= 0 ? { [doorSeg]: { bays: o.door.bays, margin: 0.8 } } : undefined,
    each: ({ seg, bay, storey }) => (seg === doorSeg && storey === 0 && bay === doorBay ? { door: { w: 2.4, h: 4.2, head: 'round' } } : undefined),
  });
  // the lid on the walls and the low hipped roof
  g.mat(Q.roof).flood(0.35);
  g.prism({ pts: ring, y0: EAVES - 0.1, y1: EAVES, sides: false, bottom: false });
  g.roof({ path: o.simple, y: EAVES, h: RIDGE_H, run: RUN });
  g.flood(1);
  for (const r of o.risalits || []) risalit(g, Q, r);
  if (o.portico) portico(g, Q, o.portico);
  return g;
}

/** A risalit: a pediment over its outer face and a gable roof behind it, or a low hipped roof. */
function risalit(g, Q, r) {
  if (g.far) {
    // the far walls follow the simple plan: the risalit is a block of its own
    g.mat(Q.wall);
    g.prism({ pts: r.ring, y0: 0, y1: EAVES, bottom: false });
  }
  if (!r.front) {
    g.mat(Q.roof).flood(0.35);
    g.roof({ path: r.ring, y: EAVES, h: PED_RISE, run: 2.6 });
    g.flood(1);
    return;
  }
  const [a, b] = r.front;
  const w = Math.hypot(b[0] - a[0], b[1] - a[1]);
  const nx = (b[1] - a[1]) / w, nz = -(b[0] - a[0]) / w; // inward normal
  let depth = 0;
  for (const p of r.ring) depth = Math.max(depth, (p[0] - a[0]) * nx + (p[1] - a[1]) * nz);
  faceFrame(g, a, b, EAVES);
  if (g.far) {
    g.mat(Q.roof).flood(0.35);
    gable(g, w, PED_RISE, depth);
    g.flood(1);
  } else {
    g.mat(Q.white);
    g.pediment({ w: w + 0.6, rise: PED_RISE, type: 'triangle', y: 0, z: 0.15, depth, roofMat: Q.roof, tympanumMat: Q.wall });
  }
  g.pop();
}

function porticoSize(p) {
  return { n: p.n || 6, w: p.w || 20, depth: p.depth || 3.6, h: p.h || 11.6, d: p.d || 1.5, steps: p.steps === undefined ? 5 : p.steps };
}

/** Six Greek Doric columns on steps, the entablature and a pediment, against the face [a, b]. */
function portico(g, Q, p) {
  const P = porticoSize(p);
  const floor = P.steps * STEP_RISE;
  faceFrame(g, p.a, p.b, 0);
  if (g.far) {
    g.mat(Q.steps);
    g.box({ w: P.w + 4, h: floor, d: P.depth + 2, y: 0, z: (P.depth + 2) / 2, open: 'b' });
    g.mat(Q.column);
    for (let i = 0; i < P.n; i++) {
      const x = -P.w / 2 + (P.w * i) / (P.n - 1);
      g.box({ w: P.d * 0.9, h: P.h, d: P.d * 0.9, x, y: floor, z: P.depth, open: 'tb' });
    }
    g.mat(Q.white);
    g.box({ w: P.w + 2.2, h: EAVES - floor - P.h, d: P.depth + 1.2, y: floor + P.h, z: (P.depth + 1.2) / 2, open: 'kt' });
    g.push().at(0, EAVES, P.depth + 1.2);
    g.mat(Q.roof).flood(0.35);
    gable(g, P.w + 2.2, PED_RISE + 0.4, P.depth + 1.2);
    g.flood(1);
    g.pop();
  } else {
    g.mat(Q.column);
    g.portico({
      x: 0, y: 0, z: 0,
      w: P.w, n: P.n, depth: P.depth,
      order: 'greekDoric', fluted: false, h: P.h, d: P.d,
      steps: P.steps, stepRise: STEP_RISE, stepRun: STEP_RUN, stepMat: Q.steps,
      entablature: { h: EAVES - floor - P.h, triglyphs: true },
      pediment: { rise: PED_RISE + 0.4, tympanumMat: Q.wall },
      roofMat: Q.roof,
      mat: Q.column,
    });
  }
  g.pop();
}

/**
 * Collision of a warehouse: the walls of `ring`, the portico's steps (a low box the walker climbs) and columns.
 * @param {Object} c the collision builder
 */
export function warehouseCollision(c, ring, portico) {
  c.ring(ring, 0, EAVES);
  if (!portico) return;
  const P = porticoSize(portico);
  const [a, b] = [portico.a, portico.b];
  const dx = b[0] - a[0], dz = b[1] - a[1], L = Math.hypot(dx, dz);
  const tx = dx / L, tz = dz / L, nx = -tz, nz = tx; // along the face, out of it
  const mx = (a[0] + b[0]) / 2, mz = (a[1] + b[1]) / 2;
  const deg = (Math.atan2(dx, dz) * 180) / Math.PI - 90;
  const pw = P.w + P.d + 2 * P.steps * STEP_RUN, pd = P.depth + P.d / 2 + P.steps * STEP_RUN;
  c.box({ x: mx + nx * pd / 2, z: mz + nz * pd / 2, w: pw, d: pd, deg, y0: 0, y1: P.steps * STEP_RISE });
  for (let i = 0; i < P.n; i++) {
    const s = -P.w / 2 + (P.w * i) / (P.n - 1);
    c.cylinder({ x: mx + tx * s + nx * P.depth, z: mz + tz * s + nz * P.depth, r: P.d / 2, n: 8, y0: 0, y1: P.h + 1 });
  }
}
