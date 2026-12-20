/**
 * Pieces of the "Russian style" (Savior on the Blood): onion domes with enamel patterns and openwork crosses,
 * tent roofs of glazed tiles in a diamond pattern, window surrounds (nalichniki) with keel-shaped hoods and
 * pot-bellied colonnettes, chequered tile bands, gold-ground mosaic panels and grids of mosaic coats of arms.
 * Pure and DOM-free: runs in the landmark workers and in node.
 *
 * Every function draws in the current frame of `g`. Facade pieces lie in the plane `z` facing +z with `x` across
 * and `y` up, like the kit's `window`; rotate the frame to put them on another wall.
 */

import { DEG } from './common.js';

/** Colours of the Savior on the Blood (docs/style/landmarks.md §3.8). */
export const RU = {
  brick: '#9B4A35',
  brickDark: '#7A3829',
  trim: '#E3DCCB',
  green: '#3E8E63',
  ochre: '#C9973A',
  blue: '#2F5FA8',
  white: '#F0EEE6',
  yellow: '#E2B33C',
  granite: '#5C6064',
  redGranite: '#6E3A35',
  mosaicGold: '#C9A245',
};

/** A deterministic number in 0..1 from two integers (no `Math.random` in models). */
export function hash01(a, b = 0) {
  let h = (Math.imul(a | 0, 374761393) + Math.imul(b | 0, 668265263)) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  h ^= h >>> 16;
  return (h >>> 0) / 4294967296;
}

/* ----------------------------------------------------------------------------------------------- domes */

/**
 * Paint functions for `dome({ paint })` / `lathe({ paint })`: the enamel patterns of the Savior's domes.
 * `m` = materials `{ blue, green, white, gold }`. Each returns `(a, t, i, k) => material`.
 */
export const ENAMEL = {
  /** vertical stripes of two colours, one facet each (north-west dome) */
  stripes: (m) => (a, t, i) => (i % 2 ? m.blue : m.green),
  /** three colours twisted like a rope (central dome; give the dome a `twist`): about 6 facets a turn per colour */
  rope: (m) => (a, t, i) => {
    const segs = Math.round((i + 0.5) / a);
    const n = 3 * Math.max(1, Math.round(segs / 6));
    return [m.white, m.green, m.blue][Math.floor(a * n) % 3];
  },
  /** a blue ground with gold equal-armed crosses (north-east dome) */
  crosses: (m, na = 7, nt = 3) => (a, t) => {
    const u = (a * na) % 1, v = (t * nt + 0.2) % 1;
    const du = Math.abs(u - 0.5), dv = Math.abs(v - 0.5);
    return (du < 0.08 && dv < 0.3) || (dv < 0.1 && du < 0.26) ? m.gold : m.blue;
  },
  /** small squares of three colours running diagonally (south-west dome) */
  diagonal: (m) => (a, t, i, k) => [m.blue, m.green, m.white][(i + k) % 3],
  /** squares of three colours with gold lozenges at the crossings (south-east dome) */
  lozenges: (m) => (a, t, i, k) => (i % 4 === 0 && k % 3 === 1 ? m.gold : [m.white, m.blue, m.green][((i >> 1) + k) % 3]),
};

/**
 * An onion dome on a short collar with a gilded orthodox cross on a ball (and its chains, near).
 * `r` = radius of the neck it stands on, `bulge` (1.5), `h` (onion height), `y` = foot, `mat` = the onion,
 * `paint`, `twist` (as `dome`), `goldMat` for collar, spike and cross, `crossH` (0 = none).
 * Returns `{ top }` (top of the cross).
 * @param {import('../../kit/geo.js').Geo} g
 * @param {Object} o
 */
export function onion(g, o) {
  const r = o.r, y = o.y || 0, bulge = o.bulge || 1.5;
  const h = o.h || r * 3.4;
  g.push().at(o.x || 0, 0, o.z || 0);
  const keep = g.cur.slice();
  if (o.goldMat) g.mat(o.goldMat);
  // a collar where the onion sits on its drum
  if (!g.far) g.torus({ R: r * 1.0, r: r * 0.07, y: y + r * 0.04, segments: g.seg(20, 10), tube: 4, half: true });
  g.cur = keep.slice();
  if (o.mat) g.mat(o.mat);
  const d = g.dome({ type: 'onion', r, h, bulge, y, paint: o.paint, twist: o.twist, segments: o.segments || g.seg(28, 14, 8), rings: o.rings || g.seg(13, 7, 4) });
  let top = d.top;
  if (o.crossH) {
    if (o.goldMat) g.mat(o.goldMat);
    // a spike above the point of the onion, then the cross on its ball
    const sh = o.crossH * 0.22;
    if (!g.far) g.lathe({ profile: [[r * 0.16, top - r * 0.25], [r * 0.09, top + sh * 0.4], [r * 0.05, top + sh]], segments: g.seg(8, 5) });
    const ch = o.crossH - sh;
    g.cross({ h: ch, type: 'orthodox', y: top + sh, thick: Math.max(0.06, ch * 0.045) });
    if (g.near && o.chains !== false) {
      // four chains from the ends of the bars down to the shoulder of the onion
      const ay = top + sh + ch * 0.1 + (ch - ch * 0.19) * 0.7, aw = (ch - ch * 0.19) * 0.28;
      for (const s of [-1, 1]) {
        g.tube({ path: [[s * aw, ay, 0], [s * r * 0.55, top - r * 0.35, r * 0.3]], r: 0.022, segments: 3 });
        g.tube({ path: [[s * aw, ay, 0], [s * r * 0.55, top - r * 0.35, -r * 0.3]], r: 0.022, segments: 3 });
      }
    }
    top += o.crossH;
  }
  g.cur = keep;
  g.pop();
  return { top };
}

/* ------------------------------------------------------------------------------------------ tile tents */

/**
 * A steep tent roof of glazed tiles in a diamond pattern (the porches of the Savior; with `sides: 8` the octagonal
 * central tent). Four-sided: base `w` (x) by `d` (z), the top a square of half-size `top`. Many-sided: `sides`,
 * `r` (radius to the corners at the foot) and `rTop`, one face towards +z. `y` = foot, `h` = height.
 * `mats`: four tile colours in a rotated chequer, `edgeMat`: rolls on the hips (near and mid).
 * `cols` x `rows` cells a face near (8 x 10), half of each mid, one quad a face far (in `farMat`, default
 * `mats[0]`: give the average colour of the tiles), or with `farRows` one column of that many cells a face far
 * (a flat average reads grey on the skyline where the tiles read red and white).
 * @param {import('../../kit/geo.js').Geo} g
 * @param {Object} o
 */
export function tiledTent(g, o) {
  const h = o.h, y = o.y || 0;
  const n = o.sides || 4;
  const mats = o.mats;
  const C = o.cols || 8, R = o.rows || 10;
  // far: one quad a face, or with `farRows` a coarse lattice so a patterned tent keeps its colours on the skyline
  const farPat = g.far && o.farRows > 0;
  const cols = g.far ? 1 : g.mid ? Math.max(1, Math.round(C / 2)) : C, rows = farPat ? o.farRows : g.far ? 1 : g.mid ? Math.max(2, Math.round(R / 2)) : R;
  g.push().at(o.x || 0, 0, o.z || 0);
  const keep = g.cur.slice();
  let B, T;
  if (n === 4 && !o.r) {
    const w = o.w, d = o.d || o.w, t = o.top === undefined ? 0.3 : o.top;
    // corners of the faces: front (+z), right (+x), back, left; each face runs left to right seen from outside
    B = [[-w / 2, d / 2], [w / 2, d / 2], [w / 2, -d / 2], [-w / 2, -d / 2]];
    T = [[-t, t], [t, t], [t, -t], [-t, -t]];
  } else {
    const r0 = o.r, r1 = o.rTop === undefined ? o.r * 0.06 : o.rTop;
    B = [];
    T = [];
    for (let f = 0; f < n; f++) {
      const a = ((f - 0.5) * 2 * Math.PI) / n;
      B.push([r0 * Math.sin(a), r0 * Math.cos(a)]);
      T.push([r1 * Math.sin(a), r1 * Math.cos(a)]);
    }
  }
  const lerp = (p, q, s) => [p[0] + (q[0] - p[0]) * s, p[1] + (q[1] - p[1]) * s, p[2] + (q[2] - p[2]) * s];
  // diamond lattice index of an edge midpoint (2i+1, 2j) or (2i, 2j+1)
  const col = (X, Y) => mats[(((X + Y - 1) >> 1) & 1) * 2 + (((X - Y - 1) >> 1) & 1)];
  for (let f = 0; f < n; f++) {
    const A = [B[f][0], y, B[f][1]], Bb = [B[(f + 1) % n][0], y, B[(f + 1) % n][1]];
    const Cc = [T[(f + 1) % n][0], y + h, T[(f + 1) % n][1]], D = [T[f][0], y + h, T[f][1]];
    const P = (u, v) => lerp(lerp(A, Bb, u), lerp(D, Cc, u), v);
    if (g.far && !farPat) {
      g.mat(o.farMat || mats[0]);
      g.quad(A, Bb, Cc, D);
      continue;
    }
    for (let j = 0; j < rows; j++) {
      for (let i = 0; i < cols; i++) {
        const u0 = i / cols, u1 = (i + 1) / cols, v0 = j / rows, v1 = (j + 1) / rows;
        const p00 = P(u0, v0), p10 = P(u1, v0), p11 = P(u1, v1), p01 = P(u0, v1), c = P((u0 + u1) / 2, (v0 + v1) / 2);
        // four triangles round the middle of the cell; each belongs to the diamond on its edge
        const I = i + f * cols;
        g.mat(col(2 * I + 1, 2 * j));
        g.face([p00, p10, c]);
        g.mat(col(2 * I + 2, 2 * j + 1));
        g.face([p10, p11, c]);
        g.mat(col(2 * I + 1, 2 * j + 2));
        g.face([p11, p01, c]);
        g.mat(col(2 * I, 2 * j + 1));
        g.face([p01, p00, c]);
      }
    }
  }
  if (o.edgeMat && !g.far) {
    g.mat(o.edgeMat);
    const er = o.edgeR || 0.07;
    for (let f = 0; f < n; f++) g.tube({ path: [[B[f][0], y, B[f][1]], [T[f][0], y + h, T[f][1]]], r: er, segments: g.seg(5, 3) });
  }
  g.cur = keep;
  g.pop();
  return { top: y + h };
}

/**
 * A kokoshnik (keel gable) that costs little away from the viewer: near = the kit's `kokoshnik` (rim, sunk
 * field), mid = the outline in `mat` and the field in `fieldMat` as two flat faces (and a back face with
 * `back`), far = the outline only. Options as the kit's `kokoshnik`.
 * @param {import('../../kit/geo.js').Geo} g
 * @param {Object} k the kit
 */
export function kok(g, k, o) {
  if (g.near) return g.kokoshnik(o);
  const w = o.w || 2, h = o.h || 1.6, x = o.x || 0, y = o.y || 0, z = o.z || 0;
  const pts = k.kokoshnikOutline(w, h, o.type || 'keel', g.mid ? 6 : 3).map((p) => [x + p[0], y + p[1]]);
  const keep = g.cur.slice();
  if (o.mat) g.mat(o.mat);
  g.face(pts.map((p) => [p[0], p[1], z]).reverse(), { concave: true });
  if (o.back) g.face(pts.map((p) => [p[0], p[1], z - (o.depth || 0.3)]), { concave: true });
  if (g.mid && o.fieldMat) {
    const cy = y + h * 0.36, s = 0.76;
    g.mat(o.fieldMat);
    g.face(pts.map((p) => [x + (p[0] - x) * s, cy + (p[1] - cy) * s, z + 0.02]).reverse(), { concave: true });
  }
  g.cur = keep;
  return g;
}

/**
 * A ring of `n` kokoshniks (`rows` 1 or 2) round an axis at radius `r` (to their faces), cheap away from the
 * viewer like `kok`. Options as the kit's `kokoshnikRing`; mid and far draw them with `back` faces.
 * @param {import('../../kit/geo.js').Geo} g
 * @param {Object} k the kit
 */
export function kokRing(g, k, o) {
  if (g.near) return g.kokoshnikRing(o);
  const r = o.r || 3, n = o.n || 8, h = o.h || 1.5;
  const w = o.w || 2 * r * Math.tan(Math.PI / n);
  const rows = g.far ? 1 : o.rows || 1;
  g.push().at(o.x || 0, o.y || 0, o.z || 0);
  for (let j = 0; j < rows; j++) {
    const s = 1 - j * 0.22;
    for (let i = 0; i < n; i++) {
      g.push().rotY((i + j * 0.5) * (360 / n)).at(0, j * h * 0.7, r * (1 - j * 0.16));
      kok(g, k, { w: w * s, h: h * s, mat: o.mat, fieldMat: o.fieldMat, back: true, depth: w * 0.2 * s });
      g.pop();
    }
  }
  g.pop();
  return g;
}

/* ------------------------------------------------------------------------------------- facade pieces */

/** Outline of a round-headed opening `w` x `h` with its sill at `y` (front view, counter-clockwise). */
function roundOpening(k, x, y, w, h, n) {
  return k.openingOutline({ x, y, w, h, head: 'round' }, n);
}

/**
 * A pot-bellied colonnette (kubyshka) `h` high, radius `r` at the neck, standing at `x, y, z`.
 * @param {import('../../kit/geo.js').Geo} g
 */
export function kubyshka(g, o) {
  const r = o.r || 0.14, h = o.h || 2;
  if (!g.near) {
    // mid and far: a plain shaft
    g.lathe({ x: o.x || 0, y: o.y || 0, z: o.z || 0, profile: [[r * 1.35, 0], [r * 1.2, h * 0.3], [r * 1.3, h]], segments: g.seg(8, 4, 3) });
    return g;
  }
  g.lathe({
    x: o.x || 0,
    y: o.y || 0,
    z: o.z || 0,
    profile: [
      [r * 1.35, 0],
      [r * 1.35, h * 0.05],
      [r * 1.05, h * 0.08],
      [r * 1.6, h * 0.24],
      [r * 1.05, h * 0.42],
      [r, h * 0.8],
      [r * 1.3, h * 0.86],
      [r * 1.45, h * 0.93],
      [r * 1.45, h],
      [0, h],
    ],
    segments: o.segments || g.seg(8, 5),
    crease: 40,
  });
  return g;
}

/**
 * A window in a Russian surround (nalichnik): a round-headed opening `w` x `h` (sill at `y`) with a frame band
 * `frame` wide standing `proj` off the wall, a keel-shaped hood with a coloured tympanum, two pot-bellied
 * colonnettes and a sill. The wall is not cut: the glass lies on the wall face and the frame gives the depth.
 * `mats`: `{ trim, glass, field }` (`field` = tympanum, optional). `hood: false` leaves the keel out,
 * `cols: false` the colonnettes. Near ~350 triangles, mid ~50, far nothing.
 * @param {import('../../kit/geo.js').Geo} g
 * @param {Object} k the kit
 * @param {Object} o
 */
export function nalichnik(g, k, o) {
  if (g.far) return g;
  const w = o.w || 1.4, h = o.h || 3, x = o.x || 0, y = o.y || 0, z = o.z || 0;
  const f = o.frame || Math.max(0.16, w * 0.16), proj = o.proj || 0.16;
  const n = g.seg(10, 6);
  const m = o.mats;
  g.push();
  const keep = g.cur.slice();
  // glass and glazing bars on the wall face
  g.mat({ ...m.glass, aux: g.litAux(o.lit === undefined ? 0.25 : o.lit) });
  const hole = roundOpening(k, x, y, w, h, n);
  g.face(hole.map((p) => [p[0], p[1], z + 0.01]));
  const outer = roundOpening(k, x, y - f, w + 2 * f, h + 2 * f, n);
  g.mat(m.trim);
  if (g.mid) {
    g.face(outer.map((p) => [p[0], p[1], z + proj]), { concave: true, holes: [hole.map((p) => [p[0], p[1], z + proj])] });
  } else {
    // bars: a mullion and a transom
    const bw = 0.05, ys = y + h - w / 2;
    g.quad([x - bw, y, z + 0.03], [x + bw, y, z + 0.03], [x + bw, ys + w / 2, z + 0.03], [x - bw, ys + w / 2, z + 0.03]);
    g.quad([x - w / 2, ys - bw, z + 0.03], [x + w / 2, ys - bw, z + 0.03], [x + w / 2, ys + bw, z + 0.03], [x - w / 2, ys + bw, z + 0.03]);
    g.extrude({ pts: outer, holes: [hole], z0: z, z1: z + proj, back: false });
  }
  const spring = y + h - w / 2;
  if (o.hood !== false) {
    // keel hood: a band following the keel outline above the springing line, and a coloured tympanum
    const W = w + 2 * f + 0.5, H = w / 2 + f + Math.max(0.6, W * 0.42);
    const kn = g.seg(10, 6);
    const ko = k.kokoshnikOutline(W, H, 'keel', kn).map((p) => [x + p[0], spring + p[1]]);
    const s = 0.8, cy = spring + H * 0.3;
    const ki = ko.map((p) => [x + (p[0] - x) * s, cy + (p[1] - cy) * s]);
    if (g.mid) {
      g.face(ko.map((p) => [p[0], p[1], z + proj * 0.6]).reverse(), { concave: true });
    } else {
      // close the band along the springing line so the extrusion has a bottom
      const band = ko.concat(ki.slice().reverse());
      g.extrude({ pts: band, z0: z, z1: z + proj * 0.7, back: false });
      if (m.field) {
        g.mat(m.field);
        const arc = outer.slice(2); // the round head of the frame, right to left
        const tym = ki.concat(arc.filter((p) => p[1] >= spring - 1e-6).map((p) => [p[0], p[1]]));
        g.face(tym.map((p) => [p[0], p[1], z + 0.015]).reverse(), { concave: true });
        g.mat(m.trim);
      }
    }
  }
  if (g.near) {
    if (o.cols !== false) {
      const ch = spring - (y - f) + 0.1;
      for (const s of [-1, 1]) kubyshka(g, { x: x + s * (w / 2 + f * 0.5), y: y - f, z: z + proj + 0.1, h: ch, r: Math.min(0.12, f * 0.45) });
    }
    if (o.sill !== false) g.box({ w: w + 2 * f + 0.4, h: 0.14, d: proj + 0.16, x, y: y - f - 0.14, z: z + (proj + 0.16) / 2, open: 'k' });
  }
  g.cur = keep;
  g.pop();
  return g;
}

/**
 * A chequered band of glazed tiles on the wall plane `z` from `x0` to `x1`, `y` to `y + h`, `rows` tiles high,
 * colours `mats` taking turns. Near only (mid: one strip in the first colour; far: nothing).
 * @param {import('../../kit/geo.js').Geo} g
 */
export function tileBand(g, o) {
  if (g.far) return g;
  const z = (o.z || 0) + 0.025, x0 = o.x0, x1 = o.x1, y = o.y, h = o.h;
  const keep = g.cur.slice();
  if (g.mid) {
    g.mat(o.mats[0]);
    g.quad([x0, y, z], [x1, y, z], [x1, y + h, z], [x0, y + h, z]);
    g.cur = keep;
    return g;
  }
  const rows = o.rows || 2;
  const th = h / rows;
  const n = Math.max(1, Math.round((x1 - x0) / th));
  const tw = (x1 - x0) / n;
  for (let j = 0; j < rows; j++) {
    for (let i = 0; i < n; i++) {
      g.mat(o.mats[(i + j) % o.mats.length]);
      const a = x0 + i * tw, b = a + tw, c = y + j * th, d = c + th;
      g.quad([a, c, z], [b, c, z], [b, d, z], [a, d, z]);
    }
  }
  g.cur = keep;
  return g;
}

/**
 * A frieze of small blind arches (stone on brick) on the wall plane `z` from `x0` to `x1`, springing at `y`:
 * arches `w` wide (spacing `w`), each with a hanging drop between them. Near only.
 * @param {import('../../kit/geo.js').Geo} g
 */
export function arcadeFrieze(g, o) {
  if (!g.near) return g;
  const w = o.w || 0.8, z = o.z || 0;
  const n = Math.max(1, Math.floor((o.x1 - o.x0) / w));
  const x0 = (o.x0 + o.x1) / 2 - (n * w) / 2;
  for (let i = 0; i < n; i++) {
    const x = x0 + (i + 0.5) * w;
    g.arch({ w: w - 0.12, rise: (w - 0.12) / 2, thick: 0.07, depth: 0.08, x, y: o.y, z: z + 0.08, segments: 6, faces: 'fe' });
    // the drop between two arches
    const xd = x0 + i * w;
    g.box({ w: 0.1, h: 0.28, d: 0.08, x: xd, y: o.y - 0.18, z: z + 0.04, open: 'k' });
  }
  return g;
}

/**
 * Glazed insets: little squares set on their point, `mats` taking turns, along a line on the plane `z`
 * (`pts` = `[[x, y], ...]` their middles), `s` = half-diagonal. Near only.
 * @param {import('../../kit/geo.js').Geo} g
 */
export function insets(g, o) {
  if (!g.near) return g;
  const keep = g.cur.slice();
  const s = o.s || 0.18, z = (o.z || 0) + 0.02;
  o.pts.forEach((p, i) => {
    g.mat(o.mats[i % o.mats.length]);
    g.face([[p[0], p[1] - s, z], [p[0] + s, p[1], z], [p[0], p[1] + s, z], [p[0] - s, p[1], z]]);
  });
  g.cur = keep;
  return g;
}

/* --------------------------------------------------------------------------------------------- mosaics */

function disc(g, x, y, z, r, n = 8) {
  const pts = [];
  for (let i = 0; i < n; i++) pts.push([x + r * Math.cos((i / n) * 2 * Math.PI), y + r * Math.sin((i / n) * 2 * Math.PI), z]);
  g.face(pts);
}

/**
 * A standing figure of a mosaic icon, flat on the plane `z`: halo, head, robe and a mantle over it.
 * `s` = height, `x, y` = feet. `m` = `{ halo, skin, robe, mantle }`. 12 triangles.
 */
export function iconFigure(g, x, y, z, s, m, arms = 0) {
  g.mat(m.halo);
  disc(g, x, y + s * 0.88, z, s * 0.12);
  g.mat(m.robe);
  g.face([[x - s * 0.17, y, z + 0.01], [x + s * 0.17, y, z + 0.01], [x + s * 0.12, y + s * 0.8, z + 0.01], [x - s * 0.12, y + s * 0.8, z + 0.01]]);
  g.mat(m.mantle);
  g.face([[x - s * 0.15, y + s * 0.18, z + 0.02], [x + s * 0.06, y + s * 0.3, z + 0.02], [x + s * 0.12, y + s * 0.78, z + 0.02], [x - s * 0.12, y + s * 0.8, z + 0.02]]);
  if (arms) {
    // raised arms (orant, blessing)
    g.face([[x - s * 0.12, y + s * 0.62, z + 0.02], [x - s * 0.1, y + s * 0.72, z + 0.02], [x - s * 0.3, y + s * 0.95, z + 0.02], [x - s * 0.33, y + s * 0.9, z + 0.02]]);
    g.face([[x + s * 0.1, y + s * 0.72, z + 0.02], [x + s * 0.12, y + s * 0.62, z + 0.02], [x + s * 0.33, y + s * 0.9, z + 0.02], [x + s * 0.3, y + s * 0.95, z + 0.02]]);
  }
  g.mat(m.skin);
  disc(g, x, y + s * 0.88, z + 0.03, s * 0.065, 6);
  return g;
}

/**
 * A mosaic panel on a gold ground: the ground polygon `outline` (front view, `[[x, y], ...]`) on the plane `z`,
 * and a scene: `'glory'` (Christ in a mandorla between two saints), `'resurrection'` (Christ rising with two
 * angels), `'crucifixion'` (the cross with the Mother of God and St John), `'saint'` (one figure). `box` =
 * `[x0, y0, x1, y1]` where the figures go. `m` = `{ ground, halo, skin, white, red, blue, green, dark }`.
 * Near and mid draw the figures (about 60 triangles), far only the ground.
 * @param {import('../../kit/geo.js').Geo} g
 */
export function mosaic(g, o) {
  const z = o.z || 0, m = o.m;
  const keep = g.cur.slice();
  g.mat(m.ground);
  g.face(o.outline.map((p) => [p[0], p[1], z]).reverse(), { concave: true });
  if (g.far) {
    g.cur = keep;
    return g;
  }
  const [x0, y0, x1, y1] = o.box;
  const W = x1 - x0, H = y1 - y0, cx = (x0 + x1) / 2;
  const zf = z + 0.02;
  const saint = (x, s, robe, mantle, arms) => iconFigure(g, x, y0, zf, s, { halo: m.halo, skin: m.skin, robe, mantle }, arms);
  switch (o.scene) {
    case 'glory': {
      // mandorla: two blue ellipses, Christ in white and gold
      const ell = (rx, ry, mat, dz) => {
        g.mat(mat);
        const pts = [];
        for (let i = 0; i < 14; i++) pts.push([cx + rx * Math.cos((i / 14) * 2 * Math.PI), y0 + H * 0.5 + ry * Math.sin((i / 14) * 2 * Math.PI), z + dz]);
        g.face(pts);
      };
      ell(W * 0.2, H * 0.47, m.blue, 0.01);
      ell(W * 0.15, H * 0.4, m.green, 0.015);
      iconFigure(g, cx, y0 + H * 0.1, z + 0.025, H * 0.75, { halo: m.halo, skin: m.skin, robe: m.white, mantle: m.halo }, 1);
      saint(cx - W * 0.33, H * 0.62, m.blue, m.red);
      saint(cx + W * 0.33, H * 0.62, m.red, m.green);
      break;
    }
    case 'resurrection': {
      iconFigure(g, cx, y0 + H * 0.16, z + 0.025, H * 0.78, { halo: m.halo, skin: m.skin, robe: m.white, mantle: m.white }, 1);
      // the open tomb: a dark slab under the feet
      g.mat(m.dark);
      g.quad([cx - W * 0.18, y0, zf], [cx + W * 0.18, y0, zf], [cx + W * 0.15, y0 + H * 0.12, zf], [cx - W * 0.15, y0 + H * 0.12, zf]);
      saint(cx - W * 0.32, H * 0.55, m.white, m.blue);
      saint(cx + W * 0.32, H * 0.55, m.white, m.red);
      break;
    }
    case 'crucifixion': {
      g.mat(m.dark);
      const cw = Math.max(0.12, W * 0.035);
      g.quad([cx - cw, y0, zf], [cx + cw, y0, zf], [cx + cw, y1 - H * 0.04, zf], [cx - cw, y1 - H * 0.04, zf]);
      g.quad([cx - W * 0.3, y0 + H * 0.68, zf], [cx + W * 0.3, y0 + H * 0.68, zf], [cx + W * 0.3, y0 + H * 0.68 + 2 * cw, zf], [cx - W * 0.3, y0 + H * 0.68 + 2 * cw, zf]);
      // the body: white, arms along the bar
      g.mat(m.white);
      const zb = zf + 0.02, bt = y0 + H * 0.7;
      g.quad([cx - W * 0.05, y0 + H * 0.3, zb], [cx + W * 0.05, y0 + H * 0.3, zb], [cx + W * 0.06, bt, zb], [cx - W * 0.06, bt, zb]);
      g.quad([cx - W * 0.27, bt, zb], [cx + W * 0.27, bt, zb], [cx + W * 0.27, bt + cw * 1.4, zb], [cx - W * 0.27, bt + cw * 1.4, zb]);
      g.mat(m.halo);
      disc(g, cx, bt + H * 0.07, zb, W * 0.07);
      g.mat(m.skin);
      disc(g, cx, bt + H * 0.06, zb + 0.01, W * 0.035, 6);
      saint(cx - W * 0.3, H * 0.5, m.blue, m.red);
      saint(cx + W * 0.3, H * 0.5, m.green, m.white);
      break;
    }
    default:
      saint(cx, H * 0.9, o.robe || m.red, o.mantle || m.blue, o.arms);
  }
  g.cur = keep;
  return g;
}

/**
 * A grid of small mosaic coats of arms (the provinces on the bell tower): `cols` x `rows` shields between
 * `x0..x1` and `y0..y1` on the plane `z`, each a thin frame of its own shape, a field and a charge in deterministic colours
 * (`seed`). `m` = `{ frame, fields: [...], charges: [...] }`. Near and mid; far nothing.
 * @param {import('../../kit/geo.js').Geo} g
 */
export function coatsOfArms(g, o) {
  if (g.far) return g;
  const z = o.z || 0, m = o.m;
  const keep = g.cur.slice();
  const cw = (o.x1 - o.x0) / o.cols, rh = (o.y1 - o.y0) / o.rows;
  const sw = cw * (o.sw || 0.5), sh = rh * (o.sh || 0.62);
  /** The shield: square top, pointed foot, grown by `d` on every side. */
  const shield = (x, y, d, zz) => [[x - sw / 2 - d, y + sh / 2 + d, zz], [x - sw / 2 - d, y - sh * 0.15, zz], [x, y - sh / 2 - d * 1.4, zz], [x + sw / 2 + d, y - sh * 0.15, zz], [x + sw / 2 + d, y + sh / 2 + d, zz]];
  for (let j = 0; j < o.rows; j++) {
    for (let i = 0; i < o.cols; i++) {
      const x = o.x0 + (i + 0.5) * cw, y = o.y0 + (j + 0.5) * rh;
      const r = hash01(o.seed + i * 31, j * 17 + 5);
      const fm = m.fields[Math.floor(r * m.fields.length)];
      const cm = m.charges[Math.floor(hash01(o.seed + 7, i * 13 + j * 29) * m.charges.length)];
      // a thin frame of the shield's own shape
      g.mat(m.frame);
      g.face(shield(x, y, 0.05, z + 0.02));
      g.mat(fm);
      g.face(shield(x, y, 0, z + 0.04));
      if (g.near) {
        g.mat(cm);
        const c = sw * 0.2;
        g.face([[x, y + c * 1.4, z + 0.06], [x - c, y, z + 0.06], [x, y - c * 1.4, z + 0.06], [x + c, y, z + 0.06]]);
      }
    }
  }
  g.cur = keep;
  return g;
}

/**
 * Keel-shaped barrel roof (the arm of the cross under the tent): the kokoshnik outline `w` x `h` with its foot
 * at `y`, run back from `z1` to `z0` (`z0 < z1`). Only the curved roof is drawn, not the gable ends.
 * @param {import('../../kit/geo.js').Geo} g
 * @param {Object} k the kit
 */
export function keelArm(g, k, o) {
  const n = g.seg(10, 6, 3);
  const pts = k.kokoshnikOutline(o.w, o.h, 'keel', n).map((p) => [(o.x || 0) + p[0], o.y + p[1]]);
  g.extrude({ pts, z0: o.z0, z1: o.z1, front: false, back: false });
  return g;
}

/** Degrees to radians (re-exported for the models). */
export { DEG };
