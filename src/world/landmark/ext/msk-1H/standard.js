/**
 * The usual tower of the Kremlin wall (dossier: docs/style-msk/landmarks-kremlin.md §2.4, §2.5): a brick cube with a row of
 * arched corbels under a parapet, a set-back storey with wide arches, a cut four-sided tent of dark tiles with brick dormers
 * and studs of light tiles on its ribs, an open look-out with twin arches, a small tent, a gilt ball and a flag.
 */
import { palette, shaft, skirt, parapet, course, lookout, tent, gilt, opening, hoodWindow, faces, lid, along, grow } from './kit.js';
import { FOOT, towerMeta, flagVane } from './tower.js';
import { drawVanes } from './star.js';

/** Height of the gilt end over the small tent: cone, ball, pole. */
const TOP = { cone: 0.95, ball: 0.22, pole: 1.15 };
const TOP_H = TOP.cone + TOP.ball * 1.5 + TOP.pole;

/** `meta` of a usual tower: the flag's place follows from the plan of its look-out; `T.vane` = metres of `height` that are only the pole. */
export function standardMeta(o, T) {
  const s = (T.look || T.store).s;
  return towerMeta({ radius: 14, ...o, vanes: [flagVane(o.height - 0.15, s.x, s.z, 1.15, 0.85)] });
}

/**
 * Build one from its table `T`:
 * - `colors`: overrides of the palette; `base: { s, y, white, slots }` the cube up to `y` (foot of the corbels), a white string at `white`;
 * - `skirt: { h, out, top, pitch, gap }`, `parapet`: height over the corbels;
 * - `store: { s, y, arches: { n, w, h, sill } }` the set-back storey up to `y`; `arches.open`: real openings, `hood`: framed windows;
 * - `tent: { to, y, rows, midRib, ... }` the cut tent up to `y`; `look: { s, y, n, aw, ah, sill }` the look-out up to `y`;
 * - `top: { a, rows, midRib }` the small tent, up to the gilt end, whose pole ends at the tower's height.
 */
export function buildStandard(k, env, T) {
  const g = k.geo(env), H = env.meta.height;
  const P = palette(k, T.colors);
  const ribs = T.ribs || [P.stud, P.rib], midMat = k.mat('roof', T.midRib || '#8C978A', { flood: 0.5 });
  const lace = T.lace === false ? null : k.mat('metal', '#B98F3A', { flood: 0.7 });
  const B = T.base;
  // the cube
  g.mat(P.brick);
  if (B.batter) shaft(g, grow(B.s, B.batter[1]), FOOT, B.batter[0], { to: B.s });
  shaft(g, B.s, B.batter ? B.batter[0] : FOOT, B.y);
  if (B.white && !g.far) {
    g.mat(P.white);
    course(g, B.batter ? grow(B.s, B.batter[1] * 0.75) : B.s, B.white, 0.2, 0.12);
  }
  if (!g.far) faces(g, B.s, (w, i) => {
    if (B.strips) {
      g.mat(P.brick);
      for (const s of [-1, 1]) g.box({ w: B.strips, h: B.y, d: 0.18, x: s * (w / 2 - B.strips / 2), z: 0.09, open: 'kb' });
    }
    if (T.skirt) {
      g.mat(P.white);
      for (const s of [-1, 1]) g.box({ w: 1.1, h: 0.2, d: 0.34, x: s * (w / 2 - 0.4), y: B.y - 0.12, z: 0.08, open: 'k' });
    }
    if (B.windows && (B.windows.only === undefined || B.windows.only.includes(i))) for (const x of B.windows.x) opening(g, P, { w: 0.9, h: 2.1, sill: P.eaves, glass: true, ...B.windows, x });
    if (B.gate && i === (B.gate.face || 0)) blindGate(g, P, B.gate);
    if (g.near && B.slots) for (const [x, y] of B.slots) opening(g, P, { w: 0.26, h: 1, x: x * w, y, frame: null });
  });
  // corbels and parapet
  let y = B.y, S = B.s;
  if (T.skirt) {
    S = skirt(g, P, B.s, y, T.skirt);
    y += T.skirt.h + (T.skirt.top === undefined ? 0.4 : T.skirt.top);
  }
  let deck = y;
  if (T.parapet) {
    parapet(g, P, S, y, T.parapet, { cap: T.cap });
    deck = y + T.parapet - Math.min(1, T.parapet * 0.8);
  } else {
    g.mat(P.floor);
    lid(g, S, y);
  }
  // the set-back storey
  const st = T.store;
  if (st) {
    const a = st.arches;
    if (a && a.open && !g.far) lookout(g, P, st.s, deck, st.y - deck, { n: a.n, aw: a.w, ah: a.h, sill: a.sill, step: a.step, trim: a.trim, glaze: a.glaze });
    else {
      g.mat(P.brick);
      shaft(g, st.s, deck, st.y);
      if (a && !g.far) faces(g, st.s, (w, i) => {
        const n = Array.isArray(a.n) ? a.n[i & 1] : a.n, step = a.step || w / (n + 0.4);
        for (let j = 0; j < n; j++) (a.hood ? hoodWindow : opening)(g, P, { w: a.w, h: a.h, x: (j - (n - 1) / 2) * step, y: deck + a.sill, glass: a.glass !== false, fw: 0.24, sill: P.eaves });
        if (g.near) {
          // a row of small sunk panels and strips by the corners
          g.mat(P.piece);
          for (const s of [-1, 1]) g.box({ w: 0.4, h: st.y - deck, d: 0.12, x: s * (w / 2 - 0.2), y: deck, z: 0.06, open: 'kbt' });
        }
      });
    }
    y = st.y;
  }
  // the cut tent
  const te = T.tent, body = st ? st.s : S;
  if (te) {
    if (lace && g.near) eavesLace(g, grow(body, 0.3), y - 0.02, lace);
    tent(g, P, { a: grow(body, 0.12), b: te.to, y, h: te.y - y, ribs, midMat, midRib: te.midRib, rows: te.rows, flecks: te.flecks, eaves: { mat: P.trim, out: 0.3, h: 0.22 }, ...te.skin });
    y = te.y;
    g.mat(P[te.collar] || P.brick);
    if (!g.far) course(g, grow(te.to, 0.02), y - 0.1, 0.3, 0.16);
  }
  // the look-out
  const lo = T.look;
  if (lo) {
    if (!te && st) {
      // no tent between the two storeys: a narrow green cornice with the same lace
      if (lace && g.near) eavesLace(g, grow(st.s, 0.26), y - 0.02, lace);
      g.mat(P.eaves);
      if (!g.far) course(g, st.s, y - 0.05, 0.14, 0.3, false);
      lid(g, grow(st.s, g.far ? 0.1 : 0.28), y + 0.08);
    }
    lookout(g, P, lo.s, y, lo.y - y, lo);
    y = lo.y;
  }
  // the small tent
  const to = T.top, yt = H - (T.vane || 0) - TOP_H;
  const under = lo ? lo.s : body;
  g.mat(P.eaves);
  if (lace && g.near) eavesLace(g, grow(under, 0.3), y - 0.02, lace);
  if (!g.far) course(g, under, y - 0.05, 0.16, 0.36, false);
  lid(g, grow(under, 0.3), y + 0.1);
  const a = to.a;
  tent(g, P, { a, b: { ...a, ...(a.n ? { r: 0.2 } : { w: 0.36, d: 0.36 }) }, y: y + 0.08, h: yt - y - 0.08, ribs, ribW: to.ribW || 0.22, midMat, midRib: to.midRib, rows: to.rows, flecks: to.flecks, ...to.skin });
  gilt(g, P, { x: a.x, y: yt - 0.05, z: a.z, r: 0.24, ...TOP, pole: TOP.pole + (T.vane || 0) });
  drawVanes(g, k, env);
  return g;
}

/** The gilt cut-out lace under the eaves. */
export function eavesLace(g, s, y, mat) {
  const t = g.part((p) => {
    p.mat(mat).face([[-0.13, 0, 0], [-0.09, -0.16, 0], [0, -0.24, 0], [0.09, -0.16, 0], [0.13, 0, 0]]);
  });
  along(g, s, 0.27, t, { y });
}

/** The arch of a gate long bricked up, a shallow sunk field under an archivolt. */
function blindGate(g, P, o) {
  opening(g, P, { w: o.w, h: o.h, x: o.x || 0, y: 0, blind: true, fw: 0.3, fp: 0.12, frame: P.piece });
  if (!g.near) return;
  for (const [x, y] of [[-0.8, o.h * 0.35], [0.8, o.h * 0.35], [-0.8, o.h * 0.58], [0.8, o.h * 0.58]]) opening(g, P, { w: 0.4, h: 0.95, x: (o.x || 0) + x, y, z: 0.03, head: 'flat', frame: null });
}
