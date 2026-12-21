/**
 * Drapery of the sculpted figure: cloth as real geometry with folds that catch light and shadow.
 *
 * The cloth is computed ring by ring from the top down ("ring drape"): along every direction round a hanging axis
 * it rests on the body (torso sections and the leg bones), keeps a little ease, and falls almost vertically
 * from whatever pushes it out (a forward knee, a seated lap), bridging the gaps between the legs like a curtain.
 * Folds are ridges in (angle, height) with rounded crests and sharp troughs; they are shallow where the cloth is
 * pulled taut over the body and deep where it hangs free, widen towards the hem, and lift the hem between them,
 * so it breaks over the feet. On top of that: the girdle, the diagonal mantle (a rolled sash from one shoulder
 * to the other hip, an apron of swags hanging from it, and a pleated cascade falling from the shoulder), a cloak
 * from both shoulders, and a 19th-century coat with an optional fur trim.
 */
import {
  TAU, add, sub, mul, madd, dot, cross, norm, clamp, smooth, mix, grid, tube, blob, capRing, hull2, rayHull, prng, lerp3,
} from './mesh.js';
import { torsoShape } from './body.js';

/* -------------------------------------------------------------------------------- what the cloth rests on */

/** Leg spheres of the skeleton (centres in the figure frame, radii in metres). `extra` inflates them. */
function legSpheres(S, extra = 0) {
  const H = S.H;
  const out = [];
  for (const side of [-1, 1]) {
    const l = S.legs[side];
    const seg = (a, b, r0, r1, n) => {
      for (let i = 0; i <= n; i++) {
        const t = i / n;
        out.push({ c: lerp3(a, b, t), r: (r0 + (r1 - r0) * t + extra) * H });
      }
    };
    seg(l.hip, l.knee, 0.062, 0.041, 7);
    seg(l.knee, l.ankle, 0.041, 0.022, 7);
  }
  return out;
}

/**
 * The support of the body for cloth: `at(y)` prepares a height (figure frame metres) and returns
 * `hit(ax, az, dx, dz)`: the distance from the axis point (ax, az) along the horizontal direction (dx, dz) to the
 * outside of the torso section and the leg spheres at that height (0 if none).
 */
export function bodySupport(S, o = {}) {
  const H = S.H;
  const legs = legSpheres(S, o.legExtra || 0);
  const extraArms = o.shoulders ? [-1, 1].map((s) => ({ c: [S.pivot[0] + s * S.shW, H * 0.805, 0], r: H * 0.047 })) : [];
  const spheres = legs.concat(extraArms);
  const tEase = o.torsoEase || 0;
  return (y) => {
    const yy = y / H;
    let poly = null;
    if (yy > 0.465 && yy < 0.87) {
      poly = [];
      for (let j = 0; j < 20; j++) {
        const a = (j / 20) * TAU;
        const [x, z] = torsoShape(S.fem, a, yy, S.brawn);
        const l = Math.hypot(x, z) || 1;
        poly.push([S.pivot[0] + (x + (x / l) * tEase) * H, (z + (z / l) * tEase) * H]);
      }
      // buttocks and breasts push the section out
      const bump = (bx, bz, r) => {
        for (let j = 0; j < 8; j++) {
          const a = (j / 8) * TAU;
          poly.push([S.pivot[0] + (bx + r * Math.sin(a)) * H, (bz + r * Math.cos(a)) * H]);
        }
      };
      if (yy > 0.47 && yy < 0.57) for (const s of [-1, 1]) bump(s * 0.046, -0.04, 0.045 * Math.sqrt(Math.max(0, 1 - ((yy - 0.515) / 0.055) ** 2)));
      if (S.fem && yy > 0.7 && yy < 0.77) for (const s of [-1, 1]) bump(s * 0.047, 0.035, 0.035 * Math.sqrt(Math.max(0, 1 - ((yy - 0.735) / 0.04) ** 2)));
    }
    const sl = [];
    for (const s of spheres) {
      const dy = y - s.c[1];
      if (Math.abs(dy) < s.r) sl.push([s.c[0], s.c[2], Math.sqrt(s.r * s.r - dy * dy)]);
    }
    const hull = poly ? hull2(poly) : null;
    return (ax, az, dx, dz) => {
      let best = 0;
      if (hull) {
        const local = hull.map((p) => [p[0] - ax, p[1] - az]);
        best = rayHull(local, [dx, dz]);
      }
      for (const [cx, cz, q] of sl) {
        const vx = cx - ax, vz = cz - az;
        const along = vx * dx + vz * dz;
        const p2 = vx * vx + vz * vz - along * along;
        if (p2 < q * q) {
          const e = along + Math.sqrt(q * q - p2);
          if (e > best) best = e;
        }
      }
      return best;
    };
  };
}

/** The axis the skirt hangs round: from the pelvis down to between the feet (a seated figure: the pelvis). */
export function hangAxis(S) {
  const top = [S.pivot[0], S.pivot[2]];
  const a = S.legs[-1].ankle, b = S.legs[1].ankle;
  const bot = S.sitting ? top : [(a[0] + b[0]) / 2, (a[2] + b[2]) / 2 - S.H * 0.01];
  return (y) => {
    const t = clamp(y / S.hipY, 0, 1);
    return [mix(bot[0], top[0], t), mix(bot[1], top[1], t)];
  };
}

/* ------------------------------------------------------------------------------------------- folds */

/**
 * Fold ridges round a skirt: `n` main folds (deep, starting at various heights below the top) and `gathers`
 * (shallow, from the top, gone by `gatherTo` below it). Heights in metres.
 */
export function makeFolds(seed, o) {
  const rnd = prng(seed);
  const F = [];
  const range = o.range || TAU;
  const a0 = o.from || 0;
  const n = o.n;
  for (let k = 0; k < n; k++) {
    const sp = range / n;
    F.push({
      th: a0 + (k + 0.5 + (rnd() - 0.5) * 0.5) * sp,
      drift: (rnd() - 0.5) * (o.drift || 0.5),
      y0: o.yTop - (o.startMin + rnd() * (o.startMax - o.startMin)),
      grow: o.grow,
      amp: o.amp * (0.7 + 0.6 * rnd()),
      w0: sp * (0.45 + 0.25 * rnd()),
      w1: sp * (0.62 + 0.3 * rnd()),
    });
  }
  for (let k = 0; k < (o.gathers || 0); k++) {
    const sp = range / o.gathers;
    F.push({ th: a0 + (k + 0.5 + (rnd() - 0.5) * 0.3) * sp, drift: 0, y0: o.yTop + 1, grow: 0.001, yEnd: o.yTop - o.gatherTo, amp: o.gatherAmp, w0: sp * 0.55, w1: sp * 0.7 });
  }
  return F;
}

function wrapA(a) {
  a = (a + Math.PI) % TAU;
  if (a < 0) a += TAU;
  return a - Math.PI;
}

/** Ridge height at angle `th`, height `y` (`t` 0 top .. 1 hem); `ref` = typical amplitude there. */
function foldAt(F, th, y, t, H) {
  let best = 0, ref = 0;
  for (const f of F) {
    let a = f.amp * smooth(f.y0, f.y0 - f.grow, y);
    if (f.yEnd !== undefined) a *= smooth(f.yEnd, f.yEnd + (f.y0 - f.yEnd) * 0.5, y);
    if (a <= 0) continue;
    if (a > ref) ref = a;
    const c = f.th + (f.drift * (f.y0 - y)) / H;
    const d = Math.abs(wrapA(th - c));
    const w = f.w0 + (f.w1 - f.w0) * t;
    if (d < w) {
      const b = a * (0.5 + 0.5 * Math.cos((Math.PI * d) / w));
      if (b > best) best = b;
    }
  }
  return { best, ref };
}

/* ---------------------------------------------------------------------------------------- ring drape */

/**
 * Hang a skirt of rings from `yTop` down to `yBot` (metres) round `axis(y)` and draw it.
 * `o`: `U` points round, `V` rings, `range` `[a0, a1]` for an open sheet (radians from the front towards +x),
 * `ease`, `fall` (how fast the cloth comes back in below a bulge, per metre of drop), `hullK` (0..1: how much
 * it bridges hollows), `flare` (hem widening), `folds` (from `makeFolds`), `hemWave` (metres the hem lifts
 * between folds), `lift(th)` extra hem lift (where the feet come out), `support` (from `bodySupport`),
 * `under(th, y)` the radius of cloth already there (a mantle over a gown), `xform(p)` bend into the pose,
 * `cap` close the bottom, `flip`.
 * Returns `{ rows, ys, ths, radius(th, y), axis }`.
 */
export function ringDrape(g, Fi, S, o) {
  const H = S.H;
  const U = o.U, V = o.V;
  const open = !!o.range;
  const ths = [];
  for (let j = 0; j < (open ? U + 1 : U); j++) ths.push(open ? o.range[0] + ((o.range[1] - o.range[0]) * j) / U : (j / U) * TAU);
  const cols = ths.length;
  const ys = [];
  for (let i = 0; i <= V; i++) {
    const t = i / V;
    ys.push(mix(o.yTop, o.yBot, Math.pow(t, o.spacing || 0.9)));
  }
  const rad = [];
  const rows = [], cav = [];
  let prev = null;
  for (let i = 0; i <= V; i++) {
    const y = ys[i];
    const t = i / V;
    const ax = o.axis(y);
    const hit = o.support(y);
    const base = new Array(cols);
    const sup = new Array(cols);
    for (let j = 0; j < cols; j++) {
      const dx = Math.sin(ths[j]), dz = Math.cos(ths[j]);
      let s = hit(ax[0], ax[1], dx, dz);
      if (o.under) s = Math.max(s, o.under(ths[j], y));
      s = Math.max(s, (o.minR || 0.03) * H);
      sup[j] = s;
      let r = s + (i === 0 ? o.ease * 0.15 : o.ease);
      if (prev) r = Math.max(r, prev[j] - (o.fall || 0.25) * (ys[i - 1] - y));
      base[j] = r;
    }
    // a little smoothing round the ring: cloth does not follow every kink of the body
    for (let pass = 0; pass < 2; pass++) {
      const b0 = base.slice();
      for (let j = 0; j < cols; j++) {
        const jm = open ? Math.max(0, j - 1) : (j + cols - 1) % cols, jp = open ? Math.min(cols - 1, j + 1) : (j + 1) % cols;
        base[j] = Math.max(b0[j], 0.25 * b0[jm] + 0.5 * b0[j] + 0.25 * b0[jp]);
      }
    }
    if (o.hullK && !open) {
      const pts = base.map((r, j) => [r * Math.sin(ths[j]), r * Math.cos(ths[j])]);
      const h = hull2(pts);
      for (let j = 0; j < cols; j++) {
        const rh = rayHull(h, [Math.sin(ths[j]), Math.cos(ths[j])]);
        if (rh > base[j]) base[j] = mix(base[j], rh, o.hullK);
      }
    }
    prev = base.slice();
    const fl = 1 + (o.flare || 0) * smooth(o.yBot + 0.14 * H, o.yBot, y);
    const row = [], cr = [], rr = [];
    for (let j = 0; j < cols; j++) {
      const th = ths[j];
      const r0 = base[j] * fl;
      // taut where the cloth lies on the body, free where it hangs
      const taut = 1 - 0.75 * smooth(0.82, 0.985, (sup[j] + o.ease) / r0);
      const f = o.folds ? foldAt(o.folds, th, y, t, H) : { best: 0, ref: 0 };
      const ref = f.ref * taut;
      const disp = f.best * taut - 0.55 * ref;
      let r = Math.max(r0 * 0.6, r0 + disp);
      // the hem lifts between the folds and over the feet; faded in over the last rows so they never cross
      const hw = smooth(o.yBot + 0.1 * H, o.yBot, y);
      const rel = ref > 1e-6 ? (f.best * taut) / ref : 1;
      const yy = y + hw * ((o.hemWave || 0) * (1 - rel) + (o.lift ? o.lift(th) : 0));
      if (i === V) r *= 1 + 0.03 * (1 - rel);
      const p = [ax[0] + r * Math.sin(th), yy, ax[1] + r * Math.cos(th)];
      row.push(o.xform ? o.xform(p) : p);
      rr.push(r);
      cr.push(ref > 1e-6 ? clamp(1 - (f.best * taut) / ref, 0, 1) * smooth(0, 0.014 * H, ref) * 0.95 + (i === V ? 0.15 : 0) : 0);
    }
    rows.push(row);
    cav.push(cr);
    rad.push(rr);
  }
  grid(g, Fi, rows, { closed: !open, cav, flip: o.flip === undefined ? true : !o.flip });
  if (o.cap) capRing(g, Fi, rows[rows.length - 1], [0, -1, 0], 0.8);
  const radius = (th, y) => {
    // the cloth radius at (th, y), interpolated in the grid
    if (y > ys[0] || y < ys[V]) return 0;
    let i = 0;
    while (i < V && ys[i + 1] > y) i++;
    const ti = clamp((ys[i] - y) / Math.max(1e-6, ys[i] - ys[Math.min(V, i + 1)]), 0, 1);
    let a = th;
    if (open) {
      const u = clamp((a - o.range[0]) / (o.range[1] - o.range[0]), 0, 1) * U;
      const j = Math.min(U - 1, Math.floor(u)), tj = u - j;
      const r0 = mix(rad[i][j], rad[i][j + 1], tj), r1 = mix(rad[Math.min(V, i + 1)][j], rad[Math.min(V, i + 1)][j + 1], tj);
      return mix(r0, r1, ti);
    }
    a = ((a % TAU) + TAU) % TAU;
    const u = (a / TAU) * U;
    const j = Math.floor(u) % U, jn = (j + 1) % U, tj = u - Math.floor(u);
    const r0 = mix(rad[i][j], rad[i][jn], tj), r1 = mix(rad[Math.min(V, i + 1)][j], rad[Math.min(V, i + 1)][jn], tj);
    return mix(r0, r1, ti);
  };
  return { rows, ys, ths, radius, axis: o.axis };
}

/** Bend a skirt point into the pose: the upper part follows the torso, the hanging part stays plumb. */
export function skirtXform(S) {
  const H = S.H;
  return (p) => {
    const w = smooth(H * 0.5, H * 0.63, p[1]);
    if (w <= 0) return p;
    return lerp3(p, S.spine(p), w);
  };
}

/* ------------------------------------------------------------------------------------- the garments */

/** Where the feet come out from under a long hem: angles round the axis and the lift there. */
function footLift(S, axis, amount) {
  const H = S.H;
  const dirs = [-1, 1].map((s) => {
    const l = S.legs[s];
    const toe = madd([l.ankle[0], 0, l.ankle[2]], l.fwd, H * 0.09);
    const a = axis(H * 0.02);
    return Math.atan2(toe[0] - a[0], toe[2] - a[1]);
  });
  return (th) => {
    let v = 0;
    for (const d of dirs) v = Math.max(v, Math.exp(-((wrapA(th - d) / 0.32) ** 2)));
    return v * amount * H;
  };
}

/**
 * A skirt: `kind` 'long' (a chiton to the feet, high-waisted for a woman), 'short' (a tunic to the knees),
 * 'coat' (the skirts of a coat, open at the front). Returns the drape (for a mantle laid over it) and the top.
 */
export function skirt(g, Fi, S, R, kind, o = {}) {
  const H = S.H;
  const axis = hangAxis(S);
  const long = kind === 'long';
  const coat = kind === 'coat';
  const yTop = H * (long ? (S.fem ? 0.69 : 0.62) : 0.6);
  const yBot = coat ? H * (o.coatLen || 0.2) : long ? H * 0.008 : H * (o.hem || 0.27);
  const U = coat ? Math.max(8, Math.round(R.k(R.skirtU) * 0.75)) : R.k(R.skirtU);
  const V = Math.max(2, R.k(R.skirtV) - (long ? 0 : Math.round(R.skirtV * 0.35)));
  const seed = o.seed || 1;
  const deep = long ? 0.021 : coat ? 0.009 : 0.012;
  let folds = null;
  if (R.r >= 1) {
    const n = R.r >= 3 ? (long ? 15 : 12) : R.r === 2 ? (long ? 11 : 9) : 6;
    folds = makeFolds(seed, {
      n,
      yTop,
      startMin: 0.03 * H,
      startMax: (long ? 0.28 : 0.12) * H,
      grow: 0.1 * H,
      amp: deep * H * (R.r === 1 ? 0.7 : 1),
      drift: 0.35,
      gathers: R.r >= 2 && !coat ? Math.round(n * 1.4) : 0,
      gatherAmp: 0.0045 * H,
      gatherTo: 0.12 * H,
      range: coat ? TAU - 0.6 : TAU,
      from: coat ? 0.3 : 0,
    });
  }
  // a frock coat hangs straight from the hips, open at the front and split at the back (the vent from the waist
  // seam), so it never bridges between the legs like a skirt; a fur coat (Krylov) and a seated figure have no vent
  const vent = coat && !o.fur && !S.sitting && o.vent !== false;
  const ranges = coat ? (vent ? [[0.3, Math.PI - 0.035], [Math.PI + 0.035, TAU - 0.3]] : [[0.27, TAU - 0.27]]) : [null];
  const support = bodySupport(S, { legExtra: o.trousers || 0, torsoEase: 0.004 });
  let dr = null;
  for (const range of ranges) {
    const d = ringDrape(g, Fi, S, {
      U: range && vent ? Math.max(6, Math.round(U / 2)) : U,
      V,
      yTop,
      yBot,
      range,
      ease: (coat ? 0.012 : long ? 0.008 : 0.006) * H,
      // a long gown hangs as one skirt: it bridges between the legs completely and falls almost plumb from the
      // hips and from the advanced knee (a cloth that comes back in round the shins reads as trousers)
      fall: long ? 0.06 : coat ? 0.12 : 0.3,
      hullK: long ? 1 : 0.6,
      flare: long ? 0.17 : coat ? 0.02 : 0.08,
      folds,
      hemWave: long ? 0.02 * H : 0.008 * H,
      lift: long ? footLift(S, axis, 0.022) : null,
      support,
      axis,
      xform: skirtXform(S),
      cap: long,
      spacing: long ? 0.85 : 1,
    });
    if (!dr) dr = d;
    if (R.r >= 2) {
      // a rolled hem (thickness), on the open edges of a coat too
      const hemRow = d.rows[d.rows.length - 1];
      const ring = coat ? hemRow : hemRow.concat([hemRow[0]]);
      const rr = H * (o.fur ? 0.011 : coat ? 0.005 : 0.0045);
      tube(g, Fi, ring, ring.map((_, i) => [i, rr * (o.fur ? (i % 2 ? 1.2 : 0.85) : 1), rr * (o.fur ? (i % 2 ? 1.15 : 0.9) : 0.8)]), { seg: 4, ref: [0, 1, 0], cav: () => 0.3 });
      if (coat) {
        for (const j of [0, d.rows[0].length - 1]) {
          const edge = d.rows.map((r) => r[j]);
          // the front edges: a broad band of fur (wide across, flat against the coat), or a plain facing
          tube(g, Fi, edge, edge.map((_, i) => [i, rr * (o.fur ? (i % 2 ? 2.3 : 2.0) : 1.1), rr * (o.fur ? 0.9 : 0.9), 0, null, o.fur && R.r >= 3 ? { n: 5, a: 0.2, ph: i * 0.7 } : null]), { seg: o.fur ? 7 : 5, ref: [0, 0, 1], cav: () => 0.25 });
        }
      }
    }
  }
  return { ...dr, yTop, yBot };
}

/** The girdle under the breasts (or a belt at the waist): a band round the bodice. */
export function girdle(g, Fi, S, R, y, o = {}) {
  const H = S.H;
  if (R.r < 2) return;
  const n = R.k(R.r >= 3 ? 22 : 14);
  const pts = [];
  for (let j = 0; j <= n; j++) {
    const a = (j / n) * TAU;
    const [x, z] = torsoShape(S.fem, a, y / H, S.brawn);
    const l = Math.hypot(x, z) || 1;
    const e = (o.ease || 0.012) * H;
    pts.push(S.spine([S.pivot[0] + x * H + (x / l) * e, y, z * H + (z / l) * e]));
  }
  const r = H * (o.r || 0.006);
  tube(g, Fi, pts, pts.map((_, i) => [i, r * 1.4, r]), { seg: 5, ref: [0, 1, 0], cav: () => 0.2 });
  if (o.knot) {
    // a knot in front
    const k = pts[0];
    blob(g, Fi, madd(k, [0, 0, 1], H * 0.004), [H * 0.012, H * 0.009, H * 0.007], { seg: 6, rings: 3 });
  }
}

/**
 * The cloth of the bodice for `torso({ cloth })`: ease, a neckline, folds from the shoulders gathered towards
 * the girdle. Returns `(a, yRel) => [offset, cavity]` in figure heights.
 */
export function bodiceCloth(S, R, o = {}) {
  const yG = o.girdle || 0.69;
  const coat = !!o.coat;
  const ease = coat ? 0.009 : 0.0045;
  const n = R.r >= 3 ? 12 : 8;
  const rnd = prng(o.seed || 7);
  const ridges = [];
  for (let k = 0; k < n; k++) ridges.push({ a: ((k + 0.5 + (rnd() - 0.5) * 0.4) / n) * TAU, w: (TAU / n) * (0.35 + 0.2 * rnd()), amp: 0.0032 * (0.7 + 0.6 * rnd()) });
  return (a, y) => {
    const aw = wrapA(a);
    const neck = coat ? 0.86 : mix(S.fem ? 0.79 : 0.808, 0.828, smooth(0.35, 1.4, Math.abs(aw)));
    const on = smooth(neck + 0.004, neck - 0.004, y);
    if (on <= 0) return [0, 0];
    let d = 0, cv = 0;
    if (!coat && R.r >= 2) {
      // folds converging on the girdle from the shoulders, and fine gathers just over it
      const t = clamp((neck - y) / Math.max(0.01, neck - yG), 0, 1);
      for (const r of ridges) {
        const c = r.a * mix(1, 0.75, t) + (r.a > Math.PI ? TAU * 0.25 * t * 0 : 0);
        const dd = Math.abs(wrapA(aw - wrapA(c)));
        if (dd < r.w) {
          const b = r.amp * (0.5 + 0.5 * Math.cos((Math.PI * dd) / r.w)) * smooth(0, 0.4, t);
          if (b > d) d = b;
        }
      }
      if (y < yG + 0.035 && y > yG - 0.02) d += 0.0025 * (0.5 + 0.5 * Math.sin(aw * 22));
      cv = clamp(1 - d / 0.003, 0, 1) * 0.35 * smooth(0, 0.3, t);
    }
    return [(ease + d - 0.0015) * on, cv * on];
  };
}

/* --------------------------------------------------------------------------------------- the mantle */

/** The path of the mantle's rolled upper edge over shoulder `sO` (+1 left): [angle (rad), height (H)]. */
function sashPath(sO) {
  const P = [[2.9, 0.745], [1.95, 0.812], [1.05, 0.79], [0.42, 0.718], [-0.3, 0.648], [-0.95, 0.585], [-1.6, 0.548], [-2.35, 0.558]];
  return P.map(([a, y]) => [a * sO, y]);
}

function pathAt(P, s) {
  const u = clamp(s, 0, 1) * (P.length - 1);
  const i = Math.min(P.length - 2, Math.floor(u)), t = u - i;
  return [mix(P[i][0], P[i + 1][0], t), mix(P[i][1], P[i + 1][1], t)];
}

/**
 * The radius of what the figure already wears at (angle, height) from the hanging axis: the bodice above the
 * top of the skirt, the skirt below it. Shoulders (deltoids) included.
 */
function outerAt(S, sk) {
  const H = S.H;
  const sup = bodySupport(S, { shoulders: true, torsoEase: 0.006 });
  const cache = new Map();
  return (a, y) => {
    let r = 0;
    if (sk && y <= sk.yTop && y >= sk.yBot) r = sk.radius(a, y);
    const key = Math.round(y / (H * 0.004));
    let hit = cache.get(key);
    if (!hit) {
      hit = sup(key * H * 0.004);
      cache.set(key, hit);
    }
    const ax = sk ? sk.axis(y) : [S.pivot[0], 0];
    return Math.max(r, hit(ax[0], ax[1], Math.sin(a), Math.cos(a)));
  };
}

/**
 * The mantle (himation): over shoulder `over` ('L' | 'R'), across the chest to the other hip, with an apron of
 * swags hanging from it to a slanting hem, and a pleated cascade falling behind the shoulder. `sk` = the skirt
 * it lies over (from `skirt`), or null over bare legs.
 */
export function mantle(g, Fi, S, R, sk, o = {}) {
  const H = S.H;
  if (R.r < 1) return;
  const sO = o.over === 'R' ? -1 : 1;
  const P = sashPath(sO);
  const outer = outerAt(S, sk);
  const axisAt = (y) => (sk ? sk.axis(y) : [S.pivot[0], 0]);
  const place = (a, y, off) => {
    const ax = axisAt(y);
    const r = outer(a, y) + off;
    const p = [ax[0] + r * Math.sin(a), y, ax[1] + r * Math.cos(a)];
    return lerp3(p, S.spine(p), smooth(H * 0.5, H * 0.63, y));
  };
  // the apron: from the sash (front of the shoulder .. back of the far hip) down to a slanting hem
  const s0 = 0.27, s1 = 1;
  const hemHi = (o.hem !== undefined ? o.hem : 0.34) + 0.12, hemLo = o.hem !== undefined ? o.hem : 0.34;
  const nS = R.r >= 3 ? 34 : R.r === 2 ? 20 : 8, nT = R.r >= 3 ? 14 : R.r === 2 ? 9 : 4;
  const rnd = prng(o.seed || 11);
  const swags = [];
  const nF = R.r >= 3 ? 6 : R.r === 2 ? 4 : 2;
  for (let k = 0; k < nF; k++) swags.push({ t: (k + 0.6 + (rnd() - 0.5) * 0.3) / (nF + 0.2), sag: 0.12 + 0.12 * rnd(), w: 0.6 / nF, amp: (0.011 + 0.006 * rnd()) * H });
  const rows = [], cav = [];
  let prev = null;
  for (let i = 0; i <= nT; i++) {
    const t = i / nT;
    const row = [], cr = [], rr = [];
    for (let j = 0; j <= nS; j++) {
      const s = s0 + ((s1 - s0) * j) / nS;
      const [a, ys] = pathAt(P, s);
      const sj = (s - s0) / (s1 - s0);
      // the hem dips in the middle of the front and rises to the knot at the hip
      const yh = H * (mix(hemHi, hemLo, Math.min(1, sj * 1.4)) - 0.05 * Math.sin(Math.PI * Math.min(1, sj * 1.2)) + 0.12 * smooth(0.75, 1, sj));
      const y = mix(ys * H, Math.min(yh, ys * H - 0.05 * H), Math.pow(t, 0.95));
      const ax = axisAt(y);
      let r = outer(a, y) + H * mix(0.016, 0.03, t);
      if (prev) r = Math.max(r, prev[j] - 0.28 * H * 0.0 - 0.25 * Math.abs(rows[i - 1][j][1] - y));
      rr.push(r);
      // swags: ridges across the apron, sagging between the shoulder and the hip
      let best = 0, ref = 0;
      for (const f of swags) {
        const tc = f.t + f.sag * Math.sin(Math.PI * sj) * (1 - f.t * 0.5);
        const d = Math.abs(t - tc);
        const fade = smooth(0, 0.12, sj) * smooth(1, 0.82, sj);
        const amp = f.amp * fade * smooth(0, 0.15, t);
        if (amp > ref) ref = amp;
        if (d < f.w) best = Math.max(best, amp * (0.5 + 0.5 * Math.cos((Math.PI * d) / f.w)));
      }
      const rad = r + best - 0.5 * ref;
      const p = [ax[0] + rad * Math.sin(a), y, ax[1] + rad * Math.cos(a)];
      row.push(lerp3(p, S.spine(p), smooth(H * 0.5, H * 0.63, y)));
      cr.push(ref > 0 ? clamp(1 - best / ref, 0, 1) * 0.8 : 0);
    }
    prev = rr;
    rows.push(row);
    cav.push(cr);
  }
  grid(g, Fi, rows, { closed: false, flip: sO < 0, cav });
  // its edges: the hem and the free edge at the shoulder, rolled
  if (R.r >= 2) {
    const hem = rows[rows.length - 1];
    tube(g, Fi, hem, hem.map((_, i) => [i, H * 0.006, H * 0.0045]), { seg: 4, ref: [0, 1, 0], cav: () => 0.35 });
    const edge = rows.map((r) => r[0]);
    tube(g, Fi, edge, edge.map((_, i) => [i, H * 0.007, H * 0.005]), { seg: 4, ref: [0, 0, 1], cav: () => 0.3 });
  }
  // the rolled sash on top
  const nP = R.r >= 3 ? 30 : R.r === 2 ? 18 : 8;
  const sash = [];
  for (let k = 0; k <= nP; k++) {
    const [a, y] = pathAt(P, -0.02 + (1.04 * k) / nP);
    sash.push(place(a, y * H, H * 0.012));
  }
  tube(g, Fi, sash, sash.map((_, i) => [i, H * 0.024, H * 0.014, 0, null, R.r >= 2 ? { n: 3, a: 0.22, ph: i * 0.7 } : null]), {
    seg: R.r >= 3 ? 9 : R.r === 2 ? 7 : 4,
    refAt: (u) => {
      const k = Math.round(clamp(u, 0, nP));
      const p = sash[k];
      const ax = axisAt(p[1]);
      return norm([p[0] - ax[0], 0, p[2] - ax[1]]);
    },
    startCap: true,
    endCap: true,
    capRings: 1,
    cav: (u, a) => 0.2 + 0.25 * smooth(0.3, 1, -Math.cos(a)),
  });
  if (o.cascade !== false && R.r >= 2) cascade(g, Fi, S, R, outer, axisAt, { a: sO * 2.35, yTop: 0.79 * H, yEnd: (o.cascadeTo || 0.3) * H, seed: o.seed });
}

/**
 * A pleated cascade of cloth hanging at angle `a` round the body (from the shoulder, or the end of a mantle
 * over the forearm when `at` gives the top point and `dir` the side): zigzag pleats widening downwards, its
 * hem stepping down diagonally.
 */
export function cascade(g, Fi, S, R, outer, axisAt, o) {
  const H = S.H;
  const np = R.r >= 3 ? 4 : 3;
  const K = 4 * np; // four points to a pleat: rounded crests and troughs
  const nT = R.r >= 3 ? 10 : 6;
  const thick = 0.007 * H;
  const rows = [], cav = [];
  const pts = [];
  for (let k = 0; k <= K; k++) pts.push([k, 0]);
  for (let k = K; k >= 0; k--) pts.push([k, 1]);
  for (let i = 0; i <= nT; i++) {
    const t = i / nT;
    const row = [], cr = [];
    for (const [k, back] of pts) {
      const u = k / K - 0.5;
      const dep = 0.5 - 0.5 * Math.cos((k * Math.PI) / 2);
      // the hem steps down from the inner edge to the outer, each crest hanging lower than its trough
      const yb = o.yEnd + (1 - dep) * 0.03 * H + (k / K) * 0.1 * H;
      const y = mix(o.yTop, yb, t);
      let p, d;
      if (o.at) {
        const w = mix(0.035, 0.1, t) * H;
        p = add(add(o.at, [0, y - o.yTop, 0]), mul(o.dir, u * w));
        d = norm(cross(o.dir, [0, 1, 0]));
      } else {
        const a = o.a + u * mix(0.35, 0.85, t);
        const ax = axisAt(y);
        const r = outer(a, y) + H * 0.008;
        p = [ax[0] + r * Math.sin(a), y, ax[1] + r * Math.cos(a)];
        d = [Math.sin(a), 0, Math.cos(a)];
      }
      const depth = dep * mix(0.006, 0.02, t) * H;
      const q = madd(p, d, depth + (back ? 0 : thick));
      row.push(lerp3(q, S.spine(q), smooth(H * 0.5, H * 0.63, y)));
      cr.push(0.6 * (1 - dep));
    }
    rows.push(row);
    cav.push(cr);
  }
  grid(g, Fi, rows, { closed: true, flip: true, cav });
}

/**
 * A cloak (paludamentum) from both shoulders down the back, fastened on the right shoulder: an open sheet of
 * deep vertical folds outside everything else, with rolled edges and a clasp.
 */
export function cloak(g, Fi, S, R, sk, o = {}) {
  const H = S.H;
  const outer = outerAt(S, sk);
  const axisAt = (y) => (sk ? sk.axis(y) : hangAxis(S)(y));
  const U = R.r >= 3 ? 40 : R.r === 2 ? 24 : R.r === 1 ? 10 : 6;
  const V = R.r >= 3 ? 16 : R.r === 2 ? 10 : R.r === 1 ? 4 : 2;
  const yTop = 0.815 * H, yBot = (o.to || 0.2) * H;
  const range = [1.55, TAU - 1.55];
  const folds = R.r >= 1 ? makeFolds(o.seed || 5, { n: R.r >= 3 ? 9 : R.r === 2 ? 7 : 4, yTop, startMin: 0.05 * H, startMax: 0.25 * H, grow: 0.12 * H, amp: 0.02 * H, drift: 0.2, range: range[1] - range[0], from: range[0] }) : null;
  const dr = ringDrape(g, Fi, S, {
    U,
    V,
    yTop,
    yBot,
    range,
    ease: 0.02 * H,
    fall: 0.12,
    folds,
    hemWave: 0.015 * H,
    support: (y) => {
      const hit = bodySupport(S, { shoulders: true, torsoEase: 0.008 })(y);
      return (ax, az, dx, dz) => Math.max(hit(ax, az, dx, dz), sk && y <= sk.yTop && y >= sk.yBot ? sk.radius(Math.atan2(dx, dz), y) : 0);
    },
    axis: axisAt,
    xform: (p) => {
      const w = smooth(H * 0.5, H * 0.7, p[1]);
      return lerp3(p, S.spine(p), w);
    },
    spacing: 1,
  });
  void outer;
  if (R.r >= 2) {
    const top = dr.rows[0];
    tube(g, Fi, top, top.map((_, i) => [i, H * 0.012, H * 0.01]), { seg: 5, ref: [0, 1, 0], startCap: true, endCap: true, capRings: 1, cav: () => 0.25 });
    for (const j of [0, top.length - 1]) {
      const edge = dr.rows.map((r) => r[j]);
      tube(g, Fi, edge, edge.map((_, i) => [i, H * 0.007, H * 0.006]), { seg: 4, ref: [0, 0, 1], cav: () => 0.25 });
    }
    // the clasp on the right shoulder
    blob(g, Fi, S.spine([S.pivot[0] - S.shW * 0.75, H * 0.81, H * 0.045]), [H * 0.013, H * 0.013, H * 0.007], { seg: 8, rings: 4 });
  }
  return dr;
}

/** The fur (or cloth) collar of a coat round the neck and over the shoulders; lapels and buttons. */
export function coatTop(g, Fi, S, R, o = {}) {
  const H = S.H;
  if (R.r < 1) return;
  const n = R.r >= 3 ? 26 : R.r === 2 ? 16 : 8;
  const pts = [];
  for (let j = 0; j <= n; j++) {
    const a = 0.5 + ((TAU - 1.0) * j) / n;
    const front = Math.cos(a);
    const y = mix(0.83, 0.765, smooth(0.2, 0.95, front));
    const [x, z] = torsoShape(S.fem, a, y, S.brawn);
    const l = Math.hypot(x, z) || 1;
    const e = 0.016 * H;
    pts.push(S.spine([S.pivot[0] + x * H + (x / l) * e, y * H, z * H + (z / l) * e]));
  }
  const fur = !!o.fur;
  const r = H * (fur ? 0.024 : 0.013);
  tube(g, Fi, pts, pts.map((_, i) => [i, r * (fur ? 1.1 + 0.25 * Math.sin(i * 2.3) : 1.3), r * (fur ? 1 + 0.2 * Math.cos(i * 1.7) : 0.7), 0, null, fur && R.r >= 2 ? { n: 6, a: 0.18, ph: i } : null]), {
    seg: R.r >= 3 ? 9 : 6,
    refAt: (u) => {
      const p = pts[Math.round(clamp(u, 0, n))];
      return norm([p[0] - S.pivot[0], 0.6, p[2]]);
    },
    startCap: true,
    endCap: true,
    capRings: 1,
    cav: () => (fur ? 0.3 : 0.15),
  });
  if (R.r >= 2) {
    // buttons down the front
    for (const y of [0.735, 0.7, 0.665, 0.63]) {
      const [x, z] = torsoShape(S.fem, 0, y, S.brawn);
      blob(g, Fi, S.spine([S.pivot[0] + x * H, y * H, z * H + 0.011 * H]), [H * 0.0055, H * 0.0055, H * 0.003], { seg: 6, rings: 3 });
    }
    // a neckcloth at the throat
    blob(g, Fi, S.spine([S.pivot[0], 0.81 * H, 0.04 * H]), [H * 0.022, H * 0.016, H * 0.012], { seg: 8, rings: 4, cav: 0.2 });
  }
}
