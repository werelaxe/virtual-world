/**
 * The mane of a carved lion. A sleeve (`Loft`) runs from a rim round the face over the skull and the neck to
 * the shoulders and down the chest. The locks are cut over it in tiers (`shingles`): rounded bands with a
 * parting groove that lie on each other like shingles, sway and end in hooked points; the last tier ends in a
 * zigzag of tips over the hide.
 *
 * Styles (`mane`): `'full'` (the default: the great mane of the Empire lions, to the withers and the brisket),
 * `'short'` (a ruff round the head and the throat), `'fringe'` (one row of curls from the ears round the jaw: the
 * winged lions of Bank Bridge), `'curls'` (rows of round snail curls: the Chinese guardian lions).
 *
 * Detail: high = locks with strands; medium = fewer, bigger, plain locks; low and the mid level = the sleeve
 * alone, rippled. Nothing sticks out of the mane and it costs the same whatever the pose.
 *
 * A tier is one closed grid written by `skin`: every cell is cut along its shorter diagonal, a vertex normal is
 * the mean of the faces round it, and a facet that folds under its neighbours where the sleeve bends (under the
 * throat) is turned to face out. A tier never ends before the one above it (`tip`), the sway of a lock follows
 * its place along the mane, and the under-lip of a lock is cut square to its run.
 */
import { Loft, TAU, add, mul, norm, mv, clamp, smooth, mix, turned, unfold } from './mesh.js';

/**
 * Per detail step: `locks` = cut locks or a rippled sleeve only, `N` locks round the mane, `cpb` columns across
 * a lock, `rpt` rows along a tier, `tiers` for the full mane, `U` x `V` the grid of the bare sleeve.
 */
const RES = [
  { locks: 0, U: 8, V: 5 },
  { locks: 0, U: 12, V: 7 },
  { locks: 1, N: 9, cpb: 4, rpt: 3, tiers: 6, U: 12, V: 7 },
  { locks: 1, N: 12, cpb: 10, rpt: 7, tiers: 7, U: 12, V: 7 },
];

/**
 * The sleeve of the mane for the skeleton `S` (cat.js) and the head frame `H`. Stations: the rim round the face,
 * the fullest ring behind the ears, the nape, then the neck, the chest and the shoulders of the trunk made
 * thicker. `phi` = 0 on top; `s` runs from the face backwards: 0 the rim, 3 the neck, 5 the chest, 6 the
 * shoulders, 7 the ribs.
 */
export function maneSleeve(S, H, o = {}) {
  const u = S.u, hs = H.hs;
  const k = o.volume === undefined ? 1 : o.volume;
  const Wp = (p) => add(H.C, mv(H.R, [p[0] * hs, p[1] * hs, p[2] * hs]));
  const hx = mv(H.R, [-1, 0, 0]);
  // (top, bottom, half width) of the head stations, in head units
  const head = [[0.9, 1.0, -0.72, 0.92], [0.1, 1.02 + 0.3 * k, -0.95 - 0.3 * k, 1.06 + 0.34 * k], [-0.6, 0.98 + 0.34 * k, -1.05 - 0.4 * k, 1.1 + 0.42 * k]];
  const st = head.map(([z, top, bot, w]) => ({ p: Wp([0, (top + bot) / 2, z]), w: w * hs, up: ((top - bot) / 2) * hs, lo: ((top - bot) / 2) * hs, x: hx }));
  const T = S.st;
  const thick = [[9, 0.11, 0.085, 0.11], [8, 0.095, 0.065, 0.12], [7, 0.07, 0.045, 0.11], [6, 0.04, 0.03, 0.08], [5, 0.012, 0.008, 0.035]];
  for (const [i, dw, du, dl] of thick) {
    const t = T[i];
    st.push({ p: t.p, w: t.w + dw * u * k, up: t.up + du * u * k, lo: t.lo + dl * u * k, x: t.x ? mul(t.x, -1) : [-1, 0, 0], e: 0.95 });
  }
  return new Loft(st);
}

/** How far back the mane reaches at `phi` (in stations of the sleeve). */
function reach(style, phi) {
  const cs = Math.cos(phi);
  if (style === 'short') return mix(2.9, 4.1, smooth(0.4, -0.85, cs));
  return mix(5.0, 6.0, smooth(0.3, -0.8, cs));
}

const hash = (a, b, c) => {
  let h = (Math.imul(a + 374761393, 668265263) ^ Math.imul(b + 1274126177, 2246822519) ^ Math.imul(c + 362437, 3266489917)) >>> 0;
  h = Math.imul(h ^ (h >>> 15), 2246822519) >>> 0;
  h = Math.imul(h ^ (h >>> 13), 3266489917) >>> 0;
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
};

/**
 * The locks of the mane, cut over the sleeve in tiers that lie on each other like shingles. Each tier is its own
 * grid whose columns follow the locks and whose rows follow their tips, so every edge of the carving is an edge
 * of the mesh: a lock is a rounded band with a parting groove that rises from under the tips of the tier before
 * it, sways to one side and ends in a point hooked off its middle, with a lip tucked back under the tip.
 * @param {import('../geo.js').Geo} g
 * @param {Finish} F
 * @param {Loft} sleeve
 * @param {{N: number, cpb: number, rpt: number, tiers: number, Th: number, sEnd: (phi: number) => number, seed: number, sink: number}} o
 */
function shingles(g, F, sleeve, o) {
  const { N, cpb, rpt, tiers: NT, Th, seed } = o;
  const cols = N * cpb;
  const over = 0.85;
  const comb = o.comb || 0;
  // band coordinates of column j in tier k: [the lock, x = -1..1 across it]
  const band = (k, j) => {
    const bj = (j + (k % 2 ? cpb / 2 : 0)) / cpb;
    const b = Math.floor(bj + 1e-9);
    return [((b % N) + N) % N, (bj - b) * 2 - 1];
  };
  // the line of the tips of tier k (in t: 0 the face, 1 the last roots)
  const tipOf = (k, j) => {
    const [id, x] = band(k, j);
    const x0 = (hash(k, id, seed) - 0.5) * 1.1;
    const e = x < x0 ? (x0 - x) / (x0 + 1) : (x - x0) / (1 - x0);
    return (k + 1 + over * (1 - e ** 1.35) * (0.7 + 0.6 * hash(id, k + 31, seed))) / NT;
  };
  // a long point of the tier before may reach past the notch between two locks of this one: the tier always
  // runs on a little further than where it starts, or its rows would fold back over themselves
  const tip = (k, j) => (k < 0 ? 0 : Math.max(tipOf(k, j), tip(k - 1, j) + 0.3 / NT));
  for (let k = 0; k < NT; k++) {
    const rows = [], cav = [], along = [];
    for (let i = 0; i <= rpt + 1; i++) {
      const lip = i > rpt;
      const u = Math.min(1, i / rpt);
      const row = [], cr = [], sr = [];
      for (let j = 0; j < cols; j++) {
        const [id, x] = band(k, j);
        const t = mix(tip(k - 1, j), tip(k, j), u);
        // the sway of the lock: its edges lean, each by its own amount. It follows the place along the mane, not
        // the row of the grid: the rows are zigzags (the tips of the tier before, the tips of this one), and a
        // sway by rows would shear the cells between them inside out
        const eA = (hash(k + 3, id, seed + 1) - 0.5) * 2, eB = (hash(k + 3, (id + 1) % N, seed + 1) - 0.5) * 2;
        const place = clamp((t * NT - k) / (1 + over * 1.3), 0, 1);
        const sway = mix(eA, eB, (x + 1) / 2) * 0.42 * Math.sin(Math.PI * place) * (TAU / N);
        // combed: behind the face the locks fall to the sides and down under their weight, they do not stand
        // round it like the rays of a sun
        const phi0 = (j / cols) * TAU;
        const phi = phi0 + sway + comb * smooth(0, 1.7 / NT, t) * Math.sin(phi0);
        const prof = Math.sqrt(Math.max(0, 1 - x * x));
        // two grooves part the lock into three strands (where the grid can show them)
        const groove = cpb >= 10 ? Math.max(0, 1 - Math.abs(Math.abs(x) - 0.4) * 5.5) * smooth(0, 0.25, u) : 0;
        const level = 0.2 + 0.8 * smooth(0, 0.75, u);
        const hLock = 0.82 + 0.36 * hash(id + 9, k, seed + 5);
        let d = Th * (level * (0.16 + 0.84 * prof ** 0.8) * (1 - 0.2 * groove) * hLock - 0.42);
        let cv = 0.05 + 0.75 * (1 - prof) ** 1.5 + 0.5 * groove + 0.6 * (1 - smooth(0, 0.3, u));
        // the first row is tucked in behind the brow and the cheeks; the lip under the tips goes back into the
        // sleeve, and under the last tier into the hide
        if (k === 0 && i === 0) d = -Th * 0.7;
        if (lip) {
          d = -Th * 0.45 - (k === NT - 1 ? o.sink : 0);
          cv = 1.3;
        }
        const sAt = Math.min(t, 1 + over / NT) * o.sEnd(phi);
        row.push(sleeve.at(sAt, phi, d));
        cr.push(cv);
        sr.push(sAt);
      }
      rows.push(row);
      cav.push(cr);
      along.push(sr);
    }
    // the lip: the cut end of every lock goes down into the mane square to the way the lock runs there (straight
    // in along the radius of the sleeve it would undercut the lock where the sleeve bends, under the throat)
    const sink = k === NT - 1 ? o.sink : 0;
    for (let j = 0; j < cols; j++) {
      const tipP = rows[rpt][j], prev = rows[rpt - 1][j];
      const fr = sleeve.frame(along[rpt][j]);
      const out = norm([tipP[0] - fr.p[0], tipP[1] - fr.p[1], tipP[2] - fr.p[2]], fr.U);
      const run = norm([tipP[0] - prev[0], tipP[1] - prev[1], tipP[2] - prev[2]], fr.T);
      const across = out[0] * run[0] + out[1] * run[1] + out[2] * run[2];
      const down = norm([out[0] - run[0] * across, out[1] - run[1] * across, out[2] - run[2] * across], out);
      const [, x] = band(k, j);
      const h = Th * (0.3 + 0.75 * Math.sqrt(Math.max(0, 1 - x * x))) + sink;
      rows[rpt + 1][j] = [tipP[0] - down[0] * h + run[0] * h * 0.2, tipP[1] - down[1] * h + run[1] * h * 0.2, tipP[2] - down[2] * h + run[2] * h * 0.2];
    }
    skin(g, F, rows, cav);
  }
}

/**
 * Write a tier of locks: a grid closed round the mane, wound like `grid` with `flip`. Its rows are zigzags, so
 * the cells are sheared and the normals `grid` takes from the neighbours along the rows and the columns point
 * anywhere; here every point gets the mean of the faces that meet in it (weighted by their size), which is what
 * a chisel leaves: flat facets rounded at their edges. Degenerate faces (rows that meet at a capped end) add
 * nothing and are left out.
 */
function skin(g, F, rows, cav) {
  const R = rows.length, C = rows[0].length;
  const N = new Float64Array(R * C * 3);
  const face = (a, b, c) => {
    const pa = rows[(a / C) | 0][a % C], pb = rows[(b / C) | 0][b % C], pc = rows[(c / C) | 0][c % C];
    const ux = pb[0] - pa[0], uy = pb[1] - pa[1], uz = pb[2] - pa[2];
    const vx = pc[0] - pa[0], vy = pc[1] - pa[1], vz = pc[2] - pa[2];
    const nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx;
    for (const q of [a, b, c]) {
      N[q * 3] += nx;
      N[q * 3 + 1] += ny;
      N[q * 3 + 2] += nz;
    }
  };
  const cells = [];
  for (let i = 0; i + 1 < R; i++) {
    for (let j = 0; j < C; j++) {
      const jn = (j + 1) % C;
      const a = i * C + j, b = i * C + jn, c = (i + 1) * C + jn, d = (i + 1) * C + j;
      // a sheared cell is cut along its shorter diagonal: the long one would bridge the hollow between a tip and
      // the notch next to it with a sliver
      const pa = rows[i][j], pb = rows[i][jn], pc = rows[i + 1][jn], pd = rows[i + 1][j];
      const ac = (pc[0] - pa[0]) ** 2 + (pc[1] - pa[1]) ** 2 + (pc[2] - pa[2]) ** 2;
      const bd = (pd[0] - pb[0]) ** 2 + (pd[1] - pb[1]) ** 2 + (pd[2] - pb[2]) ** 2;
      const tris = ac <= bd ? [a, c, b, a, d, c] : [a, d, b, d, c, b];
      face(tris[0], tris[1], tris[2]);
      face(tris[3], tris[4], tris[5]);
      cells.push(...tris);
    }
  }
  const v0 = g.nv;
  const W = new Float64Array(R * C * 3);
  for (let i = 0; i < R; i++) {
    // where every face round a point is a sliver: straight out from the middle of its row
    let mid = null;
    for (let j = 0; j < C; j++) {
      const q = (i * C + j) * 3;
      const l = Math.hypot(N[q], N[q + 1], N[q + 2]);
      let n;
      if (l > 1e-12) n = [N[q] / l, N[q + 1] / l, N[q + 2] / l];
      else {
        if (!mid) {
          mid = [0, 0, 0];
          for (const p of rows[i]) {
            mid[0] += p[0] / C;
            mid[1] += p[1] / C;
            mid[2] += p[2] / C;
          }
        }
        n = norm([rows[i][j][0] - mid[0], rows[i][j][1] - mid[1], rows[i][j][2] - mid[2]], [0, 1, 0]);
      }
      W[q] = n[0];
      W[q + 1] = n[1];
      W[q + 2] = n[2];
      F.vert(rows[i][j], n, cav[i][j], j / Math.max(1, C - 1), i);
    }
  }
  // a facet folded under its neighbours (the locks cross where the sleeve bends under the throat) is turned to
  // face out like them: seen from outside it closes the fold instead of leaving a hole in it
  const P = (q) => rows[(q / C) | 0][q % C];
  for (let t = 0; t < cells.length; t += 3) {
    const a = cells[t], b = cells[t + 1], c = cells[t + 2];
    const pa = P(a), pb = P(b), pc = P(c);
    const ux = pb[0] - pa[0], uy = pb[1] - pa[1], uz = pb[2] - pa[2];
    const vx = pc[0] - pa[0], vy = pc[1] - pa[1], vz = pc[2] - pa[2];
    const nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx;
    const sx = W[a * 3] + W[b * 3] + W[c * 3], sy = W[a * 3 + 1] + W[b * 3 + 1] + W[c * 3 + 1], sz = W[a * 3 + 2] + W[b * 3 + 2] + W[c * 3 + 2];
    if (nx * sx + ny * sy + nz * sz < 0) g.tri(v0 + a, v0 + c, v0 + b);
    else g.tri(v0 + a, v0 + b, v0 + c);
  }
}

/**
 * Draw the mane. `o`: `{ mane: style, seed, volume, lockSize, comb }`. `R` = the resolution table of cat.js. Returns
 * the sleeve.
 */
export function drawMane(g, F, S, H, R, o = {}) {
  const style = o.mane === true || o.mane === undefined ? 'full' : o.mane;
  if (!style || style === 'none') return null;
  const u = S.u, hs = H.hs;
  const res = RES[R.r];
  const sleeve = maneSleeve(S, H, o);
  if (style === 'fringe') {
    fringe(g, F, S, H, R, o);
    return sleeve;
  }
  if (res.locks && style !== 'curls') {
    const size = o.lockSize || 1;
    const tiers = Math.max(2, Math.round(((style === 'short' ? 0.6 : 1) * res.tiers) / size));
    shingles(g, F, sleeve, { N: Math.max(6, Math.round(res.N / size)), cpb: res.cpb, rpt: res.rpt, tiers, Th: 0.3 * hs * size, sEnd: (phi) => reach(style, phi), seed: (o.seed | 0) + 17, sink: 0.06 * u, comb: o.comb === undefined ? 0.5 : o.comb });
    return sleeve;
  }
  // no locks at this detail: the sleeve itself, rippled into long tufts (or smooth under the curls)
  const nphi = R.k(res.U, 6) & ~1, ns = R.k(res.V, 4);
  const rows = [], cav = [];
  for (let i = 0; i <= ns; i++) {
    const t = i / ns;
    const row = [], cr = [];
    for (let j = 0; j < nphi; j++) {
      const phi = (j / nphi) * TAU;
      const s = t * (reach(style, phi) + 0.3);
      let d = -smooth(0.8, 1, t) * 0.05 * u;
      let cv = 0.12;
      if (style !== 'curls') {
        const rip = Math.cos(phi * 9 + s * 2.2 + Math.sin(s * 3) * 0.8) * Math.cos(s * 2.6 + phi * 2);
        d += 0.022 * u * rip * smooth(0, 0.15, t) * smooth(1, 0.8, t);
        cv = 0.12 + 0.4 * clamp(-rip, 0, 1);
      } else d -= 0.02 * u;
      if (i === 0) d -= 0.06 * hs;
      row.push(sleeve.at(s, phi, d));
      cr.push(cv);
    }
    rows.push(row);
    cav.push(cr);
  }
  // under the throat, where the sleeve bends from the head into the neck, its rings would cross
  unfold(rows);
  skin(g, F, rows, cav);
  if (style === 'curls') curls(g, F, S, sleeve, R, o);
  return sleeve;
}

/**
 * A beard of small curls from under the ears down the edge of the cheeks and along the jaw to the chin, in two
 * staggered rows lying on the head (a lioness with a beard: the winged lions of Bank Bridge). `o.at` = the surface
 * accessors of the head (head.js `skullAt`, `jawAt`).
 */
function fringe(g, F, S, H, R, o) {
  if (R.r < 1 || !o.at) return;
  const hs = H.hs;
  const size = 0.105 * hs * (o.lockSize || 1);
  const seg = R.r >= 3 ? 8 : R.r === 2 ? 6 : 5;
  const bun = (q, k) => {
    const sz = size * k;
    // a snail: a low dome with the eye of its spiral
    const prof = R.r >= 2
      ? [[sz * 1.02, -sz * 0.2, 0.6], [sz * 0.96, sz * 0.3, 0.15], [sz * 0.62, sz * 0.58, 0.3], [sz * 0.34, sz * 0.6, 0.5], [sz * 0.26, sz * 0.74, 0.1], [0.001, sz * 0.78, 0]]
      : [[sz * 1.02, -sz * 0.2, 0.5], [sz * 0.8, sz * 0.5, 0.15], [0.001, sz * 0.75, 0]];
    turned(g, F, q.p, q.n, prof, seg);
  };
  const rows = R.r >= 2 ? 2 : 1;
  for (const sd of [-1, 1]) {
    for (let row = 0; row < rows; row++) {
      // down the back edge of the cheek, from under the ear to the angle of the jaw (on the cranium)
      const nc = R.r >= 2 ? 4 : 2;
      for (let i = 0; i < nc; i++) {
        const t = (i + row * 0.5) / nc;
        bun(o.at.skullAt(4.1 + row * 0.42, sd * mix(1.62, 2.28, t)), 1 - 0.12 * row);
      }
      // along the jaw to the chin
      const nj = R.r >= 2 ? 7 : 4;
      for (let i = 0; i < nj; i++) {
        const t = (i + row * 0.5 + 0.3) / nj;
        if (sd > 0 && t > 0.97) continue;
        bun(o.at.jawAt(mix(0.35, 6.2, t), sd * (2.0 + 0.5 * row + 0.5 * t), -0.02 * hs), (1 - 0.1 * row) * mix(1, 0.8, t));
      }
    }
  }
}

/** Rows of round snail curls over the sleeve (the Chinese guardian lions). */
function curls(g, F, S, sleeve, R, o) {
  if (R.r < 1) return;
  const u = S.u;
  const size = (o.curl || 0.085) * u;
  const seg = R.r >= 3 ? 9 : R.r === 2 ? 7 : 5;
  // the rows: one curl apart where the sleeve runs fastest (over the crown, down the side or down the throat),
  // so that no part of it is left bare
  const pitch = size * (R.r >= 2 ? 1.75 : 2.3), maxRows = R.r >= 2 ? 14 : 6;
  const at3 = (s) => [0, Math.PI / 2, Math.PI].map((phi) => sleeve.at(s, phi));
  const rowsAt = [];
  for (let s = 0.2; s <= 6 && rowsAt.length < maxRows; ) {
    rowsAt.push(s);
    const a = at3(s);
    let step = 0.1;
    for (; step < 2; step += 0.1) {
      const b = at3(s + step);
      if (Math.max(...a.map((p, i) => Math.hypot(b[i][0] - p[0], b[i][1] - p[1], b[i][2] - p[2]))) >= pitch) break;
    }
    s += step;
  }
  for (let j = 0; j < rowsAt.length; j++) {
    const fr = sleeve.frame(Math.min(6, rowsAt[j]));
    const circ = (TAU * (fr.w + fr.up + fr.lo)) / 3;
    const n = Math.max(6, Math.round(circ / (size * 1.9)));
    for (let i = 0; i < n; i++) {
      const phi = ((i + (j % 2) * 0.5) / n) * TAU;
      if (rowsAt[j] > reach('full', phi) - 0.3 + 0.45) continue;
      const s = Math.min(reach('full', phi) - 0.3, rowsAt[j]);
      if (s < 0) continue;
      const c = sleeve.at(s, phi, -size * 0.25);
      const nrm = sleeve.normal(s, phi);
      // a bun: a low dome with a button in the middle (the eye of the spiral); a plain dome at the low step
      if (R.r < 2) turned(g, F, c, nrm, [[size * 1.02, 0, 0.5], [size * 0.8, size * 0.5, 0.2], [0.001, size * 0.8, 0]], seg);
      else turned(g, F, c, nrm, [[size * 1.02, 0, 0.5], [size * 0.95, size * 0.35, 0.15], [size * 0.6, size * 0.62, 0.3], [size * 0.3, size * 0.64, 0.45], [size * 0.24, size * 0.78, 0.1], [0.001, size * 0.82, 0]], seg);
    }
  }
}

export { RES as MANE_RES };
