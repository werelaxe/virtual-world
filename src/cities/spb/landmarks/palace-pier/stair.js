/**
 * The stair of the Palace Pier down to the Neva, its landing and the two porphyry vases (docs/style/street.md §7.4 `D-PIER`).
 * Used by `palace-pier-lions.js` in its frame: +z to the river, x = 0 on the axis, y = 0 on the pavement.
 *
 * What the map gives: the mapped pier is the whole opening between the two lions, 28.9 m wide, from the top of the steps
 * (z = -1.6) to the line of the embankment (z = 10.25); the steps end at z = 7.2 and a walk runs along their foot, with an
 * arm out to the boats. So the stair fills the opening from wall to wall: two flights of seven steps with a broad landing
 * between them, and the pier itself, which stands out past the embankment and ends in three more steps into the water.
 * Heights, treads, the stand of the vases and their shape (a Medici krater of dark red Swedish porphyry, the present
 * of Charles XIV John of Sweden) are estimates [E]: no photograph of the stair as a whole was at hand.
 *
 * The map paves the ground over all this; `meta.basin` of the model opens it to the river (world/landmark/basin.js), and the
 * embankment leaves the outline of the opening alone, so the side walls and their parapet are drawn here too.
 */

/** Half the width; the top edge; the line of the embankment; where the pier ends; water and river bed; the pier. */
export const STAIR = Object.freeze({ hw: 14.45, z0: -1.6, river: 10.25, nose: 13.6, water: -2.75, bed: -4.1, y: -2.1 });
/** Rise and tread of the 2 × 7 steps, the landing between the flights. */
const RISE = 0.15, RUN = 0.42, N = 7, REST = 2.7;
/** The parapet of the Neva (the same measures as world/embankments/rules.js `WALLS`). */
const PAR = { w: 0.45, h: 1.0, cap: 0.1, out: 0.035, foot: 0.25 };
/** The ledge of land the map leaves east of the opening, before the wall of the embankment begins: how far it goes. */
const LEDGE = 18.1;
/** The pedestals of the vases: middle, side of the die, height over the pier. */
const VASE = { x: 13.2, z: 9.3, w: 1.36, h: 2.42 };

/** The opening in the land, `meta.basin`. */
export const BASIN = [[[-STAIR.hw, STAIR.z0], [STAIR.hw, STAIR.z0], [STAIR.hw, STAIR.river], [LEDGE, STAIR.river], [LEDGE, STAIR.nose + 2], [-STAIR.hw, STAIR.nose + 2]]];

/** The edges of the treads from the top down: `[z of the riser, height under it]`, both flights. */
const TREADS = [];
for (let f = 0; f < 2; f++) for (let i = 0; i < N; i++) TREADS.push([STAIR.z0 + f * ((N - 1) * RUN + REST) + i * RUN, -RISE * (f * N + i + 1)]);
/** The steps from the pier into the water. */
const DIP = [1, 2, 3].map((i) => [STAIR.nose + (i - 1) * 0.4, STAIR.y - i * 0.17]);

/**
 * @param {Object} g @param {Object} k kit @param {{stone: Object, wall: Object, porphyry: Object}} m materials: smooth granite, coursed granite, porphyry
 */
export function stair(g, k, m) {
  const { hw, z0, river, nose, bed, y } = STAIR, sg = (s, a, b) => (s > 0 ? [a, b] : [b, a]);
  g.mat(m.stone);
  const flat = (a, b, h, w = hw) => g.quad([-w, h, b], [w, h, b], [w, h, a], [-w, h, a], uv(w, b - a));
  const riser = (z, h0, h1, w = hw) => g.quad([-w, h0, z], [w, h0, z], [w, h1, z], [-w, h1, z], uv(w, h1 - h0));
  const all = [...TREADS, ...DIP];
  const steps = k.withPattern(m.stone, k.PATTERN.ashlar, 72), slabs = k.withPattern(m.stone, k.PATTERN.ashlar, 95);
  if (g.far) {
    g.quad([-hw, y, z0 + 2 * N * RUN + REST], [hw, y, z0 + 2 * N * RUN + REST], [hw, 0, z0], [-hw, 0, z0]);
    flat(z0 + 2 * N * RUN + REST, nose, y);
    riser(nose, STAIR.water - 0.4, y);
  } else {
    // a step: the tread with a slightly rounded nose, the riser set back under it
    for (let i = 0; i < all.length; i++) {
      g.mat(steps);
      const [z, h] = all[i], top = i ? all[i - 1][1] : 0, next = i === all.length - 1 ? z + 0.6 : all[i + 1][0], w = i < TREADS.length ? hw : hw + 0.01;
      if (g.near) {
        g.quad([-w, top - 0.045, z + 0.02], [w, top - 0.045, z + 0.02], [w, top, z], [-w, top, z]);
        g.quad([-w, top - 0.05, z - 0.012], [w, top - 0.05, z - 0.012], [w, top - 0.045, z + 0.02], [-w, top - 0.045, z + 0.02]);
        g.ao(0.8); riser(z - 0.012, h, top - 0.05, w); g.ao(1);
      } else riser(z, h, top, w);
      g.mat(next - z > 1 ? slabs : steps);
      if (!g.near) { flat(z, next, h, w); continue; }
      // worn pale at the nose, dirty towards the riser: from above, where the risers are out of sight, this is what tells one step from the next
      const t = Math.min(next - z, RUN), at = [z - 0.012, z + 0.3 * t, z + 0.55 * t, z + 0.78 * t];
      [0.3, 0.52, 0.76].forEach((v, j) => { g.ao(v); flat(at[j], at[j + 1], h, w); });
      g.ao(1);
      flat(at[3], next, h, w);
    }
    riser(all[all.length - 1][0] + 0.6, bed, all[all.length - 1][1]);
  }
  for (const s of [-1, 1]) {
    // the side wall under the lion and on to the corner; from the river it is the end of the embankment
    const x = s * (hw - 0.012), [a, b] = sg(s, river + 0.02, z0);
    g.mat(m.wall);
    g.quad([x, bed, b], [x, bed, a], [x, 0, a], [x, 0, b], [[0, 0], [Math.abs(a - b), 0], [Math.abs(a - b), -bed], [0, -bed]]);
    // the side of the pier where it stands out past the embankment
    const [c, d] = sg(s, river - 0.05, nose), X = s * hw;
    g.quad([X, bed, d], [X, bed, c], [X, y, c], [X, y, d], [[0, 0], [nose - river, 0], [nose - river, y - bed], [0, y - bed]]);
    // the ends of the steps into the water
    if (!g.far) {
      DIP.forEach(([z, h], i) => {
        const [e, f] = sg(s, z - 0.02, i === DIP.length - 1 ? z + 0.6 : DIP[i + 1][0]);
        g.quad([X + s * 0.01, bed, f], [X + s * 0.01, bed, e], [X + s * 0.01, h, e], [X + s * 0.01, h, f]);
      });
    }
    // the face of the wall under the ledge east of the opening
    if (s > 0) g.quad([hw - 0.012, bed, river], [LEDGE, bed, river], [LEDGE, 0, river], [hw - 0.012, 0, river], [[0, 0], [LEDGE - hw, 0], [LEDGE - hw, -bed], [0, -bed]]);
    parapet(g, m, s);
    vaseOn(g, k, m, s);
  }
  if (g.near) rings(g, k);
}

const uv = (w, h) => [[0, 0], [2 * w, 0], [2 * w, h], [0, h]];

/** The parapet beside the stair: from the pedestal of the lion to the corner at the river and on to the wall of the embankment. */
function parapet(g, m, s) {
  const { hw, river } = STAIR, t = PAR.w / 2, z1 = 3.0, x = s * (hw + t);
  const run = (w, d, cx, cz) => {
    g.mat(m.wall).box({ w, d, h: PAR.h - PAR.cap, x: cx, z: cz, open: 'bt' });
    g.mat(m.stone).box({ w: w + 2 * PAR.out, d: d + 2 * PAR.out, h: PAR.cap, y: PAR.h - PAR.cap, x: cx, z: cz });
    if (g.near) g.box({ w: w + 0.08, d: d + 0.08, h: PAR.foot, x: cx, z: cz, open: 'b' });
  };
  run(PAR.w, river - z1, x, (z1 + river) / 2);
  if (s > 0) run(LEDGE - hw - PAR.w, PAR.w, (LEDGE + hw + PAR.w) / 2, river - t);
  // a pier closes the corner, as at every end of the parapet
  g.mat(m.wall).box({ w: 0.66, d: 1.2, h: 1.06, x: s * (hw + 0.33), z: river - 0.58, open: 'bt' });
  g.mat(m.stone).box({ w: 0.74, d: 1.28, h: 0.1, y: 1.06, x: s * (hw + 0.33), z: river - 0.58 });
}

/** A vase on its pedestal at the outer corner of the pier. */
function vaseOn(g, k, m, s) {
  const { w, h } = VASE;
  g.push().at(s * VASE.x, STAIR.y, VASE.z);
  g.mat(m.stone);
  g.box({ w: w + 0.3, d: w + 0.3, h: 0.34, open: 'b' });
  if (g.near) g.loft({ rings: [[w + 0.3, 0.34], [w + 0.16, 0.42], [w, 0.46]].map(([a, y]) => sq(a / 2, y)), closed: true });
  g.box({ w, d: w, h: h - 0.46 - 0.26, y: 0.46, open: 'bt' });
  if (g.near) g.loft({ rings: [[w, h - 0.26], [w + 0.1, h - 0.2], [w + 0.22, h - 0.17]].map(([a, y]) => sq(a / 2, y)), closed: true });
  g.box({ w: w + 0.22, d: w + 0.22, h: 0.17, y: h - 0.17, open: g.near ? '' : 'b' });
  g.at(0, h, 0).mat(m.porphyry);
  krater(g);
  g.pop();
}

const sq = (r, y) => [[-r, y, r], [r, y, r], [r, y, -r], [-r, y, -r]];

/** The krater: a square plinth, a waisted foot, a gadrooned bowl, a drum and a wide turned lip; 1.62 m high. */
function krater(g) {
  g.box({ w: 0.62, d: 0.62, h: 0.1, open: 'b' });
  const p = [[0.285, 0.1], [0.285, 0.15], [0.25, 0.165], [0.17, 0.22], [0.135, 0.3], [0.135, 0.34], [0.175, 0.355], [0.175, 0.385], [0.15, 0.4], [0.24, 0.42], [0.36, 0.47], [0.445, 0.55], [0.475, 0.63],
    [0.475, 0.655], [0.445, 0.665], [0.43, 0.7], [0.425, 0.8], [0.435, 0.95], [0.465, 1.1], [0.52, 1.24], [0.6, 1.36], [0.66, 1.42], [0.7, 1.44], [0.715, 1.475], [0.7, 1.505], [0.655, 1.515], [0.6, 1.47], [0.52, 1.36], [0.45, 1.2], [0.4, 1.0], [0, 0.98]];
  const prof = g.near ? p : p.filter((_, i) => i % 3 === 0 || i > p.length - 3);
  g.lathe({ profile: prof, segments: g.near ? 40 : g.far ? 8 : 14, crease: 40 });
  if (g.near) {
    // the gadroons of the bowl
    for (let i = 0; i < 24; i++) {
      const a = (i / 24) * 2 * Math.PI, at = (r, y) => [Math.sin(a) * r, y, Math.cos(a) * r];
      g.tube({ path: [at(0.21, 0.425), at(0.35, 0.475), at(0.44, 0.56), at(0.472, 0.63)], radii: [0.02, 0.036, 0.046, 0.03], segments: 6 });
    }
    // two handles from the bowl to the drum, on masks
    for (const q of [-1, 1]) {
      g.tube({ path: Array.from({ length: 11 }, (_, i) => { const t = (i / 10) * Math.PI; return [q * (0.42 + 0.17 * Math.sin(t)), 0.635 - 0.115 * Math.cos(t), 0]; }), r: 0.032, segments: 8 });
      g.push().at(q * 0.43, 0.77, 0).scale(0.6, 1, 1); g.ball({ r: 0.075, segments: 10 }); g.pop();
    }
  }
}

/** Iron mooring rings along the edge of the pier. */
function rings(g, k) {
  g.mat(k.M.iron);
  for (const x of [-10.5, -5.25, 0, 5.25, 10.5]) {
    g.push().at(x, STAIR.y + 0.012, STAIR.nose - 0.55).rotX(90);
    g.torus({ R: 0.11, r: 0.017, segments: 20 });
    g.pop();
    g.box({ w: 0.09, d: 0.05, h: 0.03, x, y: STAIR.y, z: STAIR.nose - 0.67 });
  }
}

/** The stair is walked down to the pier; the walls, the parapet and the pedestals stop the walker. */
export function stairCollision(c) {
  const { hw, z0, river, nose, y } = STAIR, rect = (a, b, w = hw) => [[-w, a], [w, a], [w, b], [-w, b]];
  const all = [...TREADS, ...DIP];
  all.forEach(([z, h], i) => c.floor(rect(z, i === all.length - 1 ? z + 0.6 : all[i + 1][0]), h));
  c.wall([-hw, river], [-hw, z0], y - 1, 0).wall([hw, z0], [hw, river], y - 1, 0);
  for (const s of [-1, 1]) {
    c.box({ x: s * (hw + PAR.w / 2), z: (3 + river) / 2, w: PAR.w, d: river - 3, y0: 0, y1: PAR.h + 0.1 });
    c.box({ x: s * VASE.x, z: VASE.z, w: VASE.w + 0.2, d: VASE.w + 0.2, y0: y, y1: y + VASE.h + 1.5 });
  }
  c.box({ x: (LEDGE + hw) / 2, z: river - PAR.w / 2, w: LEDGE - hw, d: PAR.w, y0: 0, y1: PAR.h + 0.1 });
}
