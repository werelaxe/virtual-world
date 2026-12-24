/**
 * Shared pieces of the small Baroque churches (St Andrew's on Vasilievsky Island with the Three Saints beside it,
 * St Panteleimon's, Saints Simeon and Anna): faceted onions on their necks, polygonal tiers with pilasters folded
 * round the corners, blind arches, grilles. Pure and DOM-free like every model file. Sizes in metres, angles in
 * degrees; plan paths run left to right as seen from outside.
 */
import { onRun, farCross } from '../south-west/common.js';

export { onRun, farCross };

const DEG = Math.PI / 180;

/** A regular `n`-gon by its apothem `a` round `x, z`, the first side facing the front (+z) turned by `turn`. */
export function ngon(n, a, x = 0, z = 0, turn = 0) {
  const R = a / Math.cos(Math.PI / n);
  const out = [];
  for (let i = 0; i < n; i++) {
    const t = (turn + (360 / n) * (i - 0.5)) * DEG;
    out.push([x + R * Math.sin(t), z + R * Math.cos(t)]);
  }
  return out;
}

/** A rectangle with cut corners (`c` metres off each side) round `x, z`: the front first. */
export function cutRect(w, d, c, x = 0, z = 0) {
  const a = w / 2, b = d / 2;
  return [[x - a + c, z + b], [x + a - c, z + b], [x + a, z + b - c], [x + a, z - b + c], [x + a - c, z - b], [x - a + c, z - b], [x - a, z - b + c], [x - a, z + b - c]];
}

/**
 * An open sheet over plan lines: `rings` from the bottom up, the points of each from left to right as seen from
 * outside, `[x, y, z]`. (The kit's `loft` guesses which side is out from closed rings and cannot know it here.)
 * `smooth` shades it as one curved surface.
 */
export function sheet(g, rings, { smooth = true } = {}) {
  const R = rings.length, n = rings[0].length;
  const acc = new Float64Array(R * n * 3);
  if (smooth) {
    for (let r = 0; r + 1 < R; r++) for (let i = 0; i + 1 < n; i++) {
      const a = rings[r][i], b = rings[r][i + 1], c = rings[r + 1][i + 1], d = rings[r + 1][i];
      const u = [c[0] - a[0], c[1] - a[1], c[2] - a[2]], v = [d[0] - b[0], d[1] - b[1], d[2] - b[2]];
      const m = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]];
      for (const k of [r * n + i, r * n + i + 1, (r + 1) * n + i, (r + 1) * n + i + 1]) for (let j = 0; j < 3; j++) acc[k * 3 + j] += m[j];
    }
    const v0 = g.nv;
    let up = 0;
    for (let r = 0; r < R; r++) {
      if (r) up += Math.hypot(rings[r][0][0] - rings[r - 1][0][0], rings[r][0][1] - rings[r - 1][0][1], rings[r][0][2] - rings[r - 1][0][2]);
      let along = 0;
      for (let i = 0; i < n; i++) {
        const p = rings[r][i], k = (r * n + i) * 3, l = Math.hypot(acc[k], acc[k + 1], acc[k + 2]) || 1;
        // the seams of the metal run up the sheet: measured along the lowest line
        if (i) along += Math.hypot(rings[0][i][0] - rings[0][i - 1][0], rings[0][i][2] - rings[0][i - 1][2]);
        g.vert(p[0], p[1], p[2], acc[k] / l, acc[k + 1] / l, acc[k + 2] / l, along, up);
      }
    }
    for (let r = 0; r + 1 < R; r++) for (let i = 0; i + 1 < n; i++) g.quadi(v0 + r * n + i, v0 + r * n + i + 1, v0 + (r + 1) * n + i + 1, v0 + (r + 1) * n + i);
    return;
  }
  for (let r = 0; r + 1 < R; r++) for (let i = 0; i + 1 < n; i++) g.quad(rings[r][i], rings[r][i + 1], rings[r + 1][i + 1], rings[r + 1][i]);
}

/** Points of an arc round `c`: `n` steps from azimuth `a0` to `a1` (degrees from +z towards +x). */
export function arc(c, r, angles) {
  return angles.map((t) => [c[0] + r * Math.sin(t * DEG), c[1] + r * Math.cos(t * DEG)]);
}

/** The plan ring as a loft ring at height `y`. */
export const at = (path, y) => path.map((p) => [p[0], y, p[1]]);

/** Move the points of a ring towards `c`, `s` = 1 leaves them, 0 brings them to the point. */
export const shrink = (path, c, s) => path.map((p) => [c[0] + (p[0] - c[0]) * s, c[1] + (p[1] - c[1]) * s]);

/** Plain wall quads along a closed or open plan path between `y0` and `y1`; `skip(i)` leaves runs out. */
export function skirt(g, path, closed, y0, y1, skip) {
  const n = path.length;
  for (let i = 0; i < (closed ? n : n - 1); i++) {
    if (skip && skip(i)) continue;
    const a = path[i], b = path[(i + 1) % n];
    g.quad([a[0], y0, a[1]], [b[0], y0, b[1]], [b[0], y1, b[1]], [a[0], y1, a[1]]);
  }
}

/** The sheet between two rings of as many points (a skirt roof, a ledge), the outer one first. */
export function apron(g, outer, y0, inner, y1) {
  g.loft({ rings: [at(outer, y0), at(inner, y1)], closed: true, smooth: false });
}

/**
 * Pilasters folded round the corners of a plan ring: at corner `i` a strip `w` wide on both of its sides, with a base
 * and a capital of plain mouldings (the Baroque Tuscan of these churches). `corners`: indices (default all).
 */
export function cornerPilasters(g, path, { y, h, w, proj = 0.12, cap = 0.34, base = 0.24, corners, closed = true }) {
  const n = path.length;
  const list = corners || path.map((_, i) => i);
  const along = (p, q, d) => {
    const l = Math.hypot(q[0] - p[0], q[1] - p[1]) || 1, k = Math.min(1, d / l);
    return [p[0] + (q[0] - p[0]) * k, p[1] + (q[1] - p[1]) * k];
  };
  const plain = g.far || (g.mid && w < 0.5); // thin strips keep their faces only: their edges are a pixel wide by then
  for (const i of list) {
    const p = path[i], a = path[(i + n - 1) % n], b = path[(i + 1) % n];
    const line = [];
    if (closed || i > 0) line.push(along(p, a, w));
    line.push(p);
    if (closed || i < n - 1) line.push(along(p, b, w));
    if (plain) {
      g.sweep({ path: line, y, profile: [[proj, 0], [proj, h]], caps: false });
      continue;
    }
    g.sweep({ path: line, y, profile: [[proj, 0], [proj, h - cap * 0.5]], caps: true });
    if (g.near) {
      g.sweep({ path: line, y, profile: [[proj + 0.07, 0], [proj + 0.07, base * 0.6], [proj + 0.02, base], [0, base]] });
      g.sweep({ path: line, y: y + h - cap, profile: [[0, 0], [proj + 0.05, 0.02], [proj + 0.05, cap * 0.2], [proj, cap * 0.24], [proj, cap * 0.44], [proj + 0.1, cap * 0.62], [proj + 0.1, cap * 0.8], [proj + 0.15, cap * 0.84], [proj + 0.15, cap], [0, cap]] });
    } else g.sweep({ path: line, y: y + h - cap * 0.5, profile: [[0, 0], [proj + 0.12, 0], [proj + 0.12, cap * 0.5], [0, cap * 0.5]] });
  }
}

/** One flat pilaster of the same order on a wall plane: `x` its middle, `y` its foot. */
export function flatPilaster(g, { x = 0, y = 0, z = 0, h, w, proj = 0.12, cap = 0.34, base = 0.24 }) {
  g.box({ w, h, d: proj, x, y, z: z + proj / 2, open: 'kbt' });
  if (g.far) return;
  if (g.mid) {
    g.box({ w: w + 0.2, h: cap * 0.55, d: proj + 0.1, x, y: y + h - cap * 0.55, z: z + (proj + 0.1) / 2, open: 'k' });
    return;
  }
  g.box({ w: w + 0.14, h: base, d: proj + 0.07, x, y, z: z + (proj + 0.07) / 2, open: 'kb' });
  g.box({ w: w + 0.09, h: cap * 0.2, d: proj + 0.05, x, y: y + h - cap, z: z + (proj + 0.05) / 2, open: 'k' });
  g.box({ w: w + 0.18, h: cap * 0.24, d: proj + 0.09, x, y: y + h - cap * 0.4, z: z + (proj + 0.09) / 2, open: 'k' });
  g.box({ w: w + 0.28, h: cap * 0.16, d: proj + 0.14, x, y: y + h - cap * 0.16, z: z + (proj + 0.14) / 2, open: 'k' });
}

/** The entablature of these churches: the kit's near and middle, one sheet of three folds from far away. */
export function order(g, o) {
  if (g.near) return void g.entablature(o);
  const { path, closed, y, h, proj } = o;
  if (g.mid) {
    const keep = g.cur.slice(), f = o.friezeMat;
    if (!f) g.sweep({ path, closed, y, caps: false, profile: [[0.02, 0], [0.02, h * 0.6]] });
    else {
      g.sweep({ path, closed, y, caps: false, profile: [[0.03, 0], [0.03, h * 0.27]] });
      g.mat(f).sweep({ path, closed, y, caps: false, profile: [[0, h * 0.27], [0, h * 0.62]] });
      g.cur = keep;
    }
    g.sweep({ path, closed, y, caps: false, profile: [[0, h * 0.6], [proj * 0.45, h * 0.76], [proj, h * 0.84], [proj, h], [0, h]] });
    return;
  }
  g.sweep({ path, closed, y, caps: false, profile: [[0, 0], [0.03, h * 0.6], [proj, h * 0.82], [proj, h]] });
}

/** A triangular pediment; from far away its gable in one tone and the two slopes behind it. Options of `g.pediment`. */
export function gable(g, o) {
  if (!g.far) {
    // the kit lays its roof into the very plane of the raking cornice's top (they flicker); this one lies on it
    const { w, x = 0, y, z = 0, rise, depth, cornice: c } = o, hw = w / 2 + c.proj, l = Math.hypot(hw, rise), off = c.h + 0.025;
    g.pediment({ type: 'triangle', ...o, depth: 0, roofMat: undefined });
    const top = [x, y + rise + (off * l) / hw];
    for (const s of [-1, 1]) {
      const lo = [x + s * hw, y], up = [x + s * (hw + (rise * off) / l), y + (hw * off) / l], zb = z - depth, zf = z + c.proj + 0.02;
      const p = [[...lo, zb], [...lo, z], [...up, z], [...up, zb]], q = [[...up, zb], [...up, zf], [...top, zf], [...top, zb]];
      g.mat(o.mat).quad(...(s < 0 ? p : p.reverse()));
      g.mat(o.roofMat).quad(...(s < 0 ? q : q.reverse()));
    }
    return;
  }
  const { w, x = 0, y, z = 0, rise, depth, cornice: c } = o, a = w / 2 + c.proj, z1 = z + c.proj, y1 = y + rise + c.h * 0.6;
  g.mat(o.mat).face([[x - a, y, z1], [x + a, y, z1], [x, y1, z1]]);
  g.mat(o.roofMat).quad([x - a, y, z - depth], [x - a, y, z1], [x, y1, z1], [x, y1, z - depth]);
  g.quad([x + a, y, z1], [x + a, y, z - depth], [x, y1, z - depth], [x, y1, z1]);
}

/** The band and keystone round an arched opening, its foot at `y`: `w` the opening, `h` to the crown. */
export function archTrim(g, { x = 0, y = 0, z = 0, w, h, t = 0.24, d = 0.1, key = true, impost = false, jambs = true }) {
  if (g.far) return;
  const s = y + h - w / 2;
  if (g.near) {
    const pts = [];
    if (jambs) pts.push([x - w / 2, y]);
    const n = 10;
    for (let i = 0; i <= n; i++) pts.push([x - (w / 2) * Math.cos((i / n) * Math.PI), s + (w / 2) * Math.sin((i / n) * Math.PI)]);
    if (jambs) pts.push([x + w / 2, y]);
    g.sweepV({ path: pts, z, profile: [[0, 0], [d * 0.7, 0], [d * 0.7, t * 0.6], [d, t * 0.7], [d, t], [0, t]] });
  } else {
    g.arch({ w, rise: w / 2, thick: t, depth: d, x, y: s, z: z + d, faces: 'f' });
    if (key) g.box({ w: t * 1.4, h: t + 0.3, d: d + 0.06, x, y: y + h - 0.06, z: z + (d + 0.06) / 2, open: 'kb' });
    if (t < 0.2) return;
    impost = false;
    key = false;
  }
  if (impost) for (const k of [-1, 1]) g.box({ w: t + 0.16, h: 0.2, d: d + 0.08, x: x + k * (w / 2 + t / 2), y: s - 0.2, z: z + (d + 0.08) / 2, open: 'k' });
  if (key) {
    const y0 = y + h - 0.06, kh = t + 0.3, a = t * 0.55, b = t * 0.85;
    g.extrude({ pts: [[x - a, y0], [x + a, y0], [x + b, y0 + kh], [x - b, y0 + kh]], z0: z, z1: z + d + 0.1, back: false });
  }
}

/** A wall panel with a sunk blind opening: `path` run given as the local x from 0 to `len`; recess `depth` deep. */
export function blindWall(g, { len, y, h, mat, back, w, nh, sill, head = 'round', depth = 0.14, x }) {
  const cx = x === undefined ? len / 2 : x;
  g.mat(mat);
  if (g.far) {
    g.quad([0, y, 0], [len, y, 0], [len, y + h, 0], [0, y + h, 0]);
    return;
  }
  if (g.mid && w < 1) {
    // from the middle distance a painted field does for the recess
    const r = head === 'round' ? w / 2 : 0, t = y + sill + nh - r, f = [[cx - w / 2, y + sill, 0.03], [cx + w / 2, y + sill, 0.03], [cx + w / 2, t, 0.03]];
    if (r) f.push([cx + r * 0.7, t + r * 0.7, 0.03], [cx, t + r, 0.03], [cx - r * 0.7, t + r * 0.7, 0.03]);
    f.push([cx - w / 2, t, 0.03]);
    g.quad([0, y, 0], [len, y, 0], [len, y + h, 0], [0, y + h, 0]);
    g.mat(back || mat).face(f);
    return;
  }
  const outs = g.wallOpenings({ x0: 0, y0: y, w: len, h, holes: [{ x: cx, y: y + sill, w, h: nh, head }], depth, z: 0 });
  g.mat(back || mat);
  for (const o of outs || []) g.face(o.map((p) => [p[0], p[1], -depth]));
}

/** Upright and level iron bars before an arched window, foot at `y`. */
export function grille(g, { w, h, z = 0.03, nx = 7, ny = 6, mat }) {
  if (!g.near) return;
  g.mat(mat);
  const s = h - w / 2;
  for (let i = 1; i < nx; i++) {
    const x = -w / 2 + (w * i) / nx;
    const top = s + Math.sqrt(Math.max(0, (w * w) / 4 - x * x));
    g.box({ w: 0.028, h: top, d: 0.028, x, z, open: 'btk' });
  }
  for (let j = 1; j <= ny; j++) g.box({ w, h: 0.035, d: 0.035, y: (s * j) / ny, z, open: 'lrk' });
}

/**
 * A faceted onion: a neck from `y0` to `y1`, a bulb `r` wide at `yw`, drawn up into a spindle to the ball at `ball`
 * (radius `br`), an Orthodox cross to `top`; `up`: the line over the bulb as `[share of the height to the ball, share of r]`. `metal` and `gold` are materials; `neckMat` that of the neck.
 */
export function facetOnion(g, { neck, y0, y1, r, yw, ball, br, top, sides = 8, metal, neckMat, gold, foot = 1.25, ring = true, up }) {
  const n = g.far ? Math.min(sides || 6, 6) : sides;
  const S = n ? { sides: n } : { segments: g.seg(24, 12, 6) };
  g.mat(neckMat || metal);
  if (y1 > y0) {
    g.lathe({ ...S, profile: g.near ? [[neck * foot, y0], [neck * foot * 0.97, y0 + 0.12], [neck, y0 + 0.2], [neck, y1 - 0.18]] : [[neck, y0], [neck, y1]] });
    if (g.near && ring) g.lathe({ ...S, profile: [[neck, y1 - 0.2], [neck * 1.18, y1 - 0.16], [neck * 1.18, y1 - 0.05], [neck, y1]] });
  }
  g.mat(metal);
  const prof = [];
  const lo = g.near ? 6 : g.mid ? 3 : 1;
  for (let i = 0; i <= lo; i++) {
    const t = (i / lo) * 90 * DEG;
    prof.push([neck * 0.96 + (r - neck * 0.96) * Math.sin(t), yw - (yw - y1) * Math.cos(t)]);
  }
  const H = Math.max(0.1, ball - br * 0.6 - yw);
  const line = up || [[0.07, 0.97], [0.14, 0.87], [0.21, 0.72], [0.29, 0.53], [0.38, 0.37], [0.5, 0.26], [0.7, 0.19], [1, 0.16]];
  line.forEach(([t, k], i) => {
    if (g.near || (g.mid && i % 2 === 1) || (g.far && (i === 3 || i === line.length - 1))) prof.push([r * k, yw + H * t]);
  });
  g.lathe({ ...S, profile: prof, crease: 60 });
  g.mat(gold).flood(1.5);
  g.ball({ r: br, y: ball, segments: g.seg(16, 8, 5), rings: g.seg(10, 5, 3) });
  g.push().at(0, ball + br * 0.9, 0);
  const ch = top - ball - br * 0.9;
  if (g.far) farCross(g, ch);
  else g.cross({ h: ch, type: 'orthodox', ball: 0, w: ch * 0.44, thick: ch * 0.034 });
  g.pop();
  g.flood(1);
}

/** A bell hanging from `y` (its crown), `d` wide at the lip. */
export function bell(g, { x = 0, y, z = 0, d }) {
  const r = d / 2, h = d * 0.92;
  g.lathe({ x, z, segments: g.seg(14, 7, 5), crease: 50, profile: [[r, y - h], [r * 0.98, y - h * 0.94], [r * 0.76, y - h * 0.72], [r * 0.6, y - h * 0.4], [r * 0.53, y - h * 0.16], [r * 0.32, y - h * 0.04], [r * 0.12, y]] });
}
