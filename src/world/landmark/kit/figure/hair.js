/**
 * Hair, beards and moustaches of the sculpted figure (medium and high detail), cut the way a carver cuts them:
 * a mass standing off the skull, divided into strands by deep dark grooves that run the way the hair is combed
 * (from the face back to a knot, or from the crown down in overlapping locks), with separate forms on top:
 * knots and buns wound of strands, locks falling onto the shoulders, the side rolls, the queue and the bow of an
 * 18th-century wig, beards that hang from the jaw and moustaches.
 *
 * The cap is one grid: its columns are the strands (a groove, then the back of the strand), its rows run from a
 * pole (the knot, or the crown) out to the hairline, where the edge is undercut. Lengths are head units (see
 * head.js); the figure frame comes from the head frame `hf`.
 */
import { DEG, TAU, add, mul, madd, cross, dot, norm, clamp, smooth, mix, lerp3, grid, tube, blob, prng } from './mesh.js';
import { tab, jawLine, facePoint } from './head.js';

const g1 = (t) => Math.exp(-t * t);

/* ------------------------------------------------------------------------------------------- the hairline */

const LINE_RAD = [0, 25, 45, 58, 68, 75, 81, 87, 98, 106, 118, 145, 180].map((d) => d * DEG);
/** The height of the hairline (head units) by the angle from the front: forehead, temple, ear, nape. */
const LINES = {
  female: [0.6, 0.575, 0.46, 0.3, 0.14, 0.05, 0.02, 0.02, -0.02, -0.14, -0.32, -0.48, -0.55],
  male: [0.62, 0.6, 0.5, 0.36, 0.17, -0.06, -0.08, 0.06, 0.08, -0.1, -0.33, -0.47, -0.52],
  wig: [0.7, 0.675, 0.56, 0.4, 0.24, 0.12, 0.07, 0.05, 0.03, -0.1, -0.28, -0.4, -0.44],
  balding: [0.985, 0.97, 0.9, 0.72, 0.5, 0.28, 0.1, 0.06, 0.06, -0.1, -0.33, -0.47, -0.52],
  child: [0.5, 0.48, 0.4, 0.28, 0.12, -0.02, -0.04, 0.04, 0.05, -0.12, -0.3, -0.42, -0.46],
};

// direction from the centre of the head <-> (angle, height) on the skull
const EH = 0.8;
function ellDir(th, Y) {
  const s = EH * Math.sqrt(Math.max(0, 1 - Y * Y));
  return norm([s * Math.sin(th), Y, s * Math.cos(th)]);
}
function dirToSkull(d) {
  const h = Math.hypot(d[0], d[2]);
  if (h < 1e-6) return [0, d[1] > 0 ? 1 : -1];
  const k = (EH * d[1]) / h;
  return [Math.atan2(d[0], d[2]), k / Math.sqrt(1 + k * k)];
}
function slerp(a, b, t) {
  const w = Math.acos(clamp(dot(a, b), -1, 1));
  if (w < 1e-4) return a;
  const s = Math.sin(w), ka = Math.sin((1 - t) * w) / s, kb = Math.sin(t * w) / s;
  return [a[0] * ka + b[0] * kb, a[1] * ka + b[1] * kb, a[2] * ka + b[2] * kb];
}

/* ------------------------------------------------------------------------------------------------ styles */

/**
 * The hair styles. `pole` [angle°, height]: where the strands meet (the knot, or the crown); `line`: the
 * hairline; `n` strands; `T` thickness of the mass; `edge` how much of it stands at the hairline; `G` depth of
 * the grooves; `wave`, `wf` the waving of the strands; `sh` [rows of overlapping locks, their relief]; `puff`
 * the fullness over the ears; `roll` a roll of hair round the face; `part` a centre parting; then the forms on
 * top: `knot`, `falls` (locks on the shoulders), `back` (hair down the back), `sideRolls`, `queue`.
 */
export const HAIR = Object.freeze({
  /** Short hair combed down from the crown in overlapping locks (a Roman, a man of the 19th century). */
  short: { pole: [180, 0.86], line: 'male', n: 32, T: 0.065, edge: 0.45, G: 0.03, wave: 0.07, wf: 2.4, sh: [3.2, 0.04], rings: 9 },
  /** A cap of thick round curls (Apollo, a youth, a putto). */
  curls: { pole: [180, 0.88], line: 'male', n: 22, T: 0.1, edge: 0.5, G: 0.05, wave: 0.05, wf: 3, curl: [4.4, 0.075], rings: 13, vPow: 0.85 },
  /** Hair on the temples and the back of the head only. */
  balding: { pole: [180, 0.55], line: 'balding', n: 28, T: 0.06, edge: 0.5, G: 0.03, wave: 0.08, wf: 2.2, sh: [2.6, 0.035], rings: 8 },
  /** Parted in the middle and drawn back in waves over the ears. */
  parted: { pole: [180, 0.18], line: 'female', n: 44, T: 0.09, edge: 0.4, G: 0.03, wave: 0.06, wf: 1.7, puff: 0.6, part: true, sweep: 0.5, rings: 12 },
  /** Parted, waved, and wound into a bun low at the back (`locks: 1` lets a lock fall on each shoulder). */
  bun: { pole: [180, 0.16], line: 'female', n: 44, T: 0.09, edge: 0.4, G: 0.03, wave: 0.06, wf: 1.7, puff: 0.6, part: true, sweep: 0.5, rings: 12, knot: 'bun' },
  /** The Greek knot: drawn back and tied, the knot standing out high at the back. */
  knot: { pole: [180, 0.5], line: 'female', n: 44, T: 0.085, edge: 0.4, G: 0.03, wave: 0.05, wf: 1.6, puff: 0.45, part: true, sweep: 0.45, rings: 12, knot: 'knot' },
  /** Drawn up into a bow of two loops on the crown (Apollo Belvedere, Diana, Venus). */
  topknot: { pole: [180, 0.78], line: 'female', n: 40, T: 0.09, edge: 0.45, G: 0.032, wave: 0.06, wf: 1.5, puff: 0.45, part: true, sweep: 0.3, rings: 11, knot: 'bow' },
  /** A thick roll of hair round the face and a knot at the nape (a Roman matron, Ceres, Juno). */
  roll: { pole: [180, 0.05], line: 'female', n: 40, T: 0.085, edge: 0.45, G: 0.03, wave: 0.045, wf: 1.6, puff: 0.5, roll: 0.085, part: true, sweep: 0.35, rings: 12, knot: 'bun' },
  /** Parted, with long locks falling onto the shoulders in front and hair down the back. */
  locks: { pole: [180, 0.25], line: 'female', n: 40, T: 0.095, edge: 0.4, G: 0.034, wave: 0.08, wf: 1.8, puff: 0.6, part: true, sweep: 0.5, rings: 12, falls: 2, back: true },
  /** Loose hair down the back. */
  long: { pole: [180, 0.3], line: 'female', n: 40, T: 0.09, edge: 0.4, G: 0.034, wave: 0.08, wf: 1.7, puff: 0.55, part: true, sweep: 0.5, rings: 12, falls: 1, back: true },
  /** A wig of the 18th century: combed back from a high forehead, rolls over the ears, a queue tied with a bow. */
  wig: { pole: [180, 0.2], line: 'wig', n: 30, T: 0.1, edge: 0.6, G: 0.022, wave: 0.025, wf: 2, roll: 0.03, rings: 8, sideRolls: 2, queue: true },
  /** A man's own hair of the 18th century: combed back and tied in a queue, no side rolls. */
  queue: { pole: [180, 0.1], line: 'male', n: 30, T: 0.06, edge: 0.5, G: 0.024, wave: 0.04, wf: 2.2, rings: 8, queue: true },
  /** The full-bottomed wig of about 1700: a high parted mass of curls falling over the shoulders. */
  allonge: { pole: [180, 0.6], line: 'wig', n: 22, T: 0.16, edge: 0.7, G: 0.055, wave: 0.06, wf: 3.4, curl: [4.2, 0.08], puff: 0.5, part: true, rings: 13, falls: 2, back: true, fallW: 1.5 },
});

/** What a style falls back to on the low detail step (the hair is then part of the head surface). */
const LOW = { knot: 'bun', topknot: 'bun', roll: 'bun', wig: 'parted', queue: 'short', allonge: 'long', balding: 'short' };

/**
 * The hair of a figure from its options: `hair` is a style name or `{ style, ...numbers of HAIR, locks }`.
 * Returns `{ style, low, st }` (`low` the style of the low detail step) or null for a bald head.
 */
export function hairSpec(o, S) {
  const h = typeof o.hair === 'string' ? { style: o.hair } : o.hair || {};
  const style = h.style || (S.fem ? 'bun' : 'curls');
  if (style === 'none' || style === 'bald') return null;
  const base = HAIR[style] || HAIR.curls;
  const st = { ...base, ...h };
  if (S.child && !h.line && st.line === 'male') st.line = 'child';
  const lk = h.locks !== undefined ? h.locks : o.locks;
  if (lk !== undefined) st.falls = lk === true ? 1 : lk | 0;
  return { style, low: LOW[style] || (HAIR[style] ? style : 'curls'), st };
}

/** True when the style hides the ears. */
export const hidesEars = (hs) => !!hs && (hs.st.sideRolls > 0 || hs.st.back || hs.style === 'allonge');

/* --------------------------------------------------------------------------------------------- the cap */

/** The carved mass of hair over the skull. */
function cap(g, F, hf, R, st, seed) {
  const hi = R.r >= 3;
  const rnd = prng(seed);
  // strands and rings by level: the high level keeps every lock that reads from three metres, not every one
  // of the style table (a head of hair is the second dearest part of a figure after the face)
  const half = Math.max(5, Math.round(st.n * (hi ? (st.curl ? 0.5 : 0.41) : 0.25)));
  const per = hi ? 3 : 2;
  const V = Math.max(4, Math.round((st.rings || 10) * (hi ? (st.curl ? 0.92 : 0.84) : 0.5)));
  const line = LINES[st.line] || LINES.male;
  const lineY = (th) => tab(LINE_RAD, line, Math.abs(th));
  // the strands of one side from the front (0) to the back (PI), mirrored on the other side
  const w = [];
  let sum = 0;
  for (let k = 0; k < half; k++) {
    const x = 0.7 + 0.6 * rnd();
    w.push(x);
    sum += x;
  }
  const strands = [];
  let a = 0;
  for (let k = 0; k < half; k++) {
    const ww = (w[k] / sum) * Math.PI;
    strands.push({ a0: a, w: ww, ph: rnd() * TAU, up: rnd() - 0.5, k, jit: rnd() - 0.5 });
    a += ww;
  }
  for (let k = half - 1; k >= 0; k--) {
    const s0 = strands[k];
    strands.push({ a0: TAU - s0.a0 - s0.w, w: s0.w, ph: s0.ph + 1 + 2 * rnd(), up: rnd() - 0.5, k: k + 1, jit: rnd() - 0.5 });
  }
  const cols = [];
  for (const s of strands) {
    if (per === 3) cols.push({ th: s.a0, s, g: 1 }, { th: s.a0 + 0.3 * s.w, s, g: 0 }, { th: s.a0 + 0.74 * s.w, s, g: 0.1 });
    else cols.push({ th: s.a0, s, g: 1 }, { th: s.a0 + 0.52 * s.w, s, g: 0 });
  }
  const d0 = ellDir(st.pole[0] * DEG, st.pole[1]);
  const T = st.T, G = st.G, edge = st.edge === undefined ? 0.5 : st.edge;
  const vs = [];
  for (let i = 0; i <= V; i++) vs.push(Math.pow(i / V, st.vPow || 0.88));
  vs.push(1); // the edge, turned under
  const rows = [], cav = [];
  const poleP = hf.skin(st.pole[0] * DEG, st.pole[1], T * 0.9);
  for (let i = 0; i < vs.length; i++) {
    const v = vs[i];
    const under = i === vs.length - 1;
    const row = [], cr = [];
    for (const c of cols) {
      if (i === 0) {
        row.push(poleP);
        cr.push(0.2);
        continue;
      }
      const s = c.s;
      const parting = st.part && c.th === 0;
      const fade = smooth(0.03, 0.24, v);
      let th = c.th;
      if (!parting) th += (st.wave || 0) * Math.sin(TAU * (st.wf || 2) * v + s.ph) * fade;
      const side = th > Math.PI ? th - TAU : th;
      // parted hair sweeps out from the parting: over the top the strand runs nearer the middle than its end
      const mid = st.sweep ? side * (1 - st.sweep * smooth(1, 0.5, v) * smooth(0.12, 0.4, v) * smooth(2.1, 1.0, Math.abs(side))) : side;
      const [t2, Y] = dirToSkull(slerp(d0, ellDir(mid, lineY(side)), v));
      let lift, lump = 1;
      if (under) lift = -0.035;
      else {
        lift = T * (edge + (1 - edge) * smooth(1, 0.72, v)) * (1 + (st.puff || 0) * g1((Math.abs(side) - 1.45) / 0.55) * smooth(0.3, 0.8, v));
        if (st.roll) lift += st.roll * g1((v - 0.86) / 0.11) * smooth(2.2, 1.3, Math.abs(side));
        lift -= c.g * G * fade * (parting ? 1.5 : 1);
        lift += s.up * 0.022 * fade;
        if (st.sh) {
          // overlapping locks: each swells towards its free end and drops onto the next
          const x = v * st.sh[0] + s.k * 0.37 + s.jit * 0.3;
          lift += st.sh[1] * (Math.pow(x - Math.floor(x), 0.7) - 0.5) * fade * (1 - 0.5 * c.g);
        }
        if (st.curl) {
          // round curls laid like bricks: every other strand half a curl further on
          const x = v * st.curl[0] + (s.k % 2) * 0.5 + s.jit * 0.16;
          lump = Math.pow(Math.sin(Math.PI * (x - Math.floor(x))), 0.7);
          lift += st.curl[1] * (lump - 0.62) * fade * (1 - 0.4 * c.g);
        }
      }
      row.push(hf.skin(t2, Y, lift));
      cr.push(under ? 0.75 : c.g * (parting ? 1 : 0.8) * smooth(0.03, 0.2, v) + (st.sh ? 0.2 : 0.1) + 0.75 * (1 - lump) * (1 - lump) + (i === vs.length - 2 ? 0.2 : 0));
    }
    rows.push(row);
    cav.push(cr);
  }
  // rows run from the pole out and down, columns turn from the front towards +x: flipped
  grid(g, F, rows, { closed: true, cav, flip: true });
}

/* ------------------------------------------------------------------------------------------ forms on top */

/**
 * A form wound of strands round an axis: `c` the foot, `ax` = [u, axis, w] (right-handed, unit), `prof` rows of
 * [distance along the axis, radius], `o`: `n` strands, `twist` (radians from foot to top), `G` groove depth,
 * `flat` (the width along u against w).
 */
function coil(g, F, R, c, ax, prof, o = {}) {
  const hi = R.r >= 3;
  const n = hi ? o.n || 9 : Math.max(5, Math.round((o.n || 9) * 0.6));
  const offs = hi ? [0, 0.3, 0.74] : [0, 0.52];
  const m = prof.length;
  const rows = [], cav = [];
  for (let i = 0; i < m; i++) {
    const [t, r] = prof[i];
    const row = [], cr = [];
    const foot = madd(c, ax[1], t);
    for (let k = 0; k < n; k++) {
      for (let q = 0; q < offs.length; q++) {
        const a = ((k + offs[q]) / n) * TAU + (o.twist || 0) * (i / (m - 1));
        const rr = r <= 0 ? 0 : Math.max(0, r - (q === 0 ? o.G || 0 : 0));
        row.push(r <= 0 ? foot : madd(madd(foot, ax[0], rr * Math.sin(a) * (o.flat || 1)), ax[2], rr * Math.cos(a)));
        cr.push((q === 0 ? 0.8 : 0) + 0.15 + (i === 0 ? 0.4 : 0));
      }
    }
    rows.push(row);
    cav.push(cr);
  }
  const rh = dot(cross(ax[0], ax[1]), ax[2]) > 0;
  grid(g, F, rows, { closed: true, cav, flip: !rh });
}

/** A frame for a form standing on the head at (th°, Y): the foot point, and axes with the middle one along `dir`. */
function standOn(hf, thDeg, Y, dir, lift = 0) {
  const p = hf.skin(thDeg * DEG, Y, lift);
  const ax1 = norm(hf.dir(dir));
  let ax0 = hf.dir([1, 0, 0]);
  const k = dot(ax0, ax1);
  ax0 = norm([ax0[0] - ax1[0] * k, ax0[1] - ax1[1] * k, ax0[2] - ax1[2] * k], hf.dir([0, 0, 1]));
  return { p, ax: [ax0, ax1, cross(ax0, ax1)] };
}

/** The knot of a style: a low bun, the Greek knot standing out at the back, a bow of two loops on the crown. */
function knot(g, F, hf, R, st) {
  const hu = hf.hu;
  const sc = (prof) => prof.map(([t, r]) => [t * hu, r * hu]);
  const [pth, pY] = st.pole;
  if (st.knot === 'bun') {
    const f = standOn(hf, pth, pY, [0, 0.25, -1], 0.02);
    coil(g, F, R, f.p, f.ax, sc([[-0.06, 0.2], [0.03, 0.3], [0.13, 0.335], [0.23, 0.28], [0.3, 0.16], [0.33, 0]]), { n: 9, twist: 2.4, G: 0.035 * hu, flat: 1.12 });
  } else if (st.knot === 'knot') {
    const f = standOn(hf, pth, pY, [0, 0.45, -1], 0.0);
    coil(g, F, R, f.p, f.ax, sc([[-0.06, 0.19], [0.05, 0.155], [0.13, 0.24], [0.26, 0.3], [0.4, 0.26], [0.49, 0.13], [0.52, 0]]), { n: 9, twist: 1.6, G: 0.035 * hu });
    // the band that ties it
    if (R.r >= 3) coil(g, F, R, madd(f.p, f.ax[1], 0.02 * hu), f.ax, sc([[0, 0.15], [0.01, 0.185], [0.05, 0.185], [0.06, 0.15]]), { n: 4, G: 0 });
  } else if (st.knot === 'bow') {
    for (const s of [-1, 1]) {
      const f = standOn(hf, pth, pY, [s * 0.95, 0.75, -0.25], 0.0);
      const c = madd(f.p, hf.dir([s, 0, 0]), 0.05 * hu);
      coil(g, F, R, c, f.ax, sc([[-0.08, 0.1], [0.04, 0.19], [0.17, 0.215], [0.29, 0.15], [0.34, 0]]), { n: 6, twist: 1.2 * s, G: 0.03 * hu, flat: 0.8 });
    }
    const f = standOn(hf, pth, pY, [0, 1, -0.3], 0.02);
    coil(g, F, R, f.p, f.ax, sc([[-0.04, 0.12], [0.05, 0.13], [0.1, 0.09], [0.12, 0]]), { n: 4, G: 0.015 * hu });
  }
}

/**
 * A lock of hair along a path: a flat strand of several strands. `w`, `t` half width and half thickness (m),
 * `o.ref` the direction the flat side faces.
 */
function lock(g, F, R, pts, w, t, o = {}) {
  const hi = R.r >= 3;
  const n = pts.length - 1;
  const m = hi ? Math.max(6, n * 3) : Math.max(3, n + 1);
  const ph = o.ph || 0;
  const stn = [];
  for (let q = 0; q <= m; q++) {
    const f = q / m;
    const k = (o.taper === false ? 1 : 1 - 0.45 * f * f) * (q === 0 ? 0.6 : 1);
    stn.push([n * f, w * k, t * k, 0, null, { n: 4, a: 0.24, ph: ph + (o.twist || 0) * f }]);
  }
  tube(g, F, pts, stn, { seg: hi ? 12 : 8, ref: o.ref || [0, 0, 1], startCap: 'pole', endCap: true, capRings: 1, cav: (u, a) => 0.18 + 0.6 * Math.max(0, -Math.cos(4 * a + ph + ((o.twist || 0) * u) / n)) });
}

/** Locks falling from behind the ears along the neck onto the collar bones: thick waving tresses. */
function falls(g, F, hf, S, R, st, rnd) {
  const H = S.H, hu = hf.hu;
  const n = st.falls | 0;
  const fw = st.fallW || 1;
  for (const s of [-1, 1]) {
    for (let i = 0; i < n; i++) {
      const top = hf.skin(s * (1.9 + 0.3 * i), -0.3 - 0.08 * i, 0.04);
      const sh = S.spine([S.pivot[0] + s * (0.04 + 0.018 * i) * H, H * (0.822 - 0.008 * i), H * (0.036 - 0.04 * i)]);
      const end = add(sh, [s * H * (0.004 + 0.006 * i), -H * (0.03 + 0.022 * (n - i)), H * (0.03 - 0.012 * i)]);
      const wv = 0.011 * H * (0.7 + 0.6 * rnd());
      const pts = [top];
      const m = 5;
      for (let q = 1; q <= m; q++) {
        const f = q / m;
        const p = f < 0.72 ? lerp3(top, sh, f / 0.72) : lerp3(sh, end, (f - 0.72) / 0.28);
        // the tress snakes as it falls, and keeps to the neck
        pts.push(add(p, [s * wv * Math.sin(q * 2.2 + i) - s * 0.006 * H * Math.sin(Math.PI * Math.min(1, f / 0.72)), 0, wv * 0.5 * Math.cos(q * 2.2 + i)]));
      }
      lock(g, F, R, pts, 0.1 * hu * fw, 0.062 * hu * fw, { ref: hf.dir([s * 0.5, 0, 1]), ph: rnd() * TAU, twist: 2.5 + rnd() });
    }
  }
}

/** Hair falling down the back from the nape: a sheet of waving strands lying on the shoulders. */
function backFall(g, F, hf, S, R, st, rnd) {
  const H = S.H;
  const hi = R.r >= 3;
  const n = hi ? 8 : 5, offs = hi ? [0, 0.3, 0.74] : [0, 0.52];
  const V = hi ? 6 : 3;
  const spread = 1.25 * (st.fallW || 1) ** 0.3;
  const len = st.backLen || 0.115;
  const cols = [];
  for (let k = 0; k < n; k++) for (const q of offs) cols.push({ f: (k + q) / n, g: q === 0 ? 1 : 0, ph: k * 2.1 });
  cols.push({ f: 1, g: 1, ph: 0 });
  const rows = [], cav = [];
  for (let i = 0; i <= V; i++) {
    const t = i / V;
    const row = [], cr = [];
    for (const c of cols) {
      const f = c.f * 2 - 1; // -1 .. 1 across the back, from the figure's left to its right
      const th = Math.PI - f * spread;
      const top = hf.skin(th, -0.3 - 0.1 * (1 - f * f), st.T * 0.9 - c.g * st.G);
      const x = -f * (0.07 + 0.035 * t) * H * (st.fallW || 1) ** 0.4;
      const edgeIn = smooth(0.75, 1, Math.abs(f));
      const bot = S.spine([S.pivot[0] + x, H * (0.83 - len * t - 0.012 * (1 - f * f) * t), H * (-0.07 - 0.012 * Math.sin(Math.PI * Math.min(1, t * 1.2)) + 0.03 * edgeIn + c.g * 0.006 + 0.0)]);
      const p = lerp3(top, bot, smooth(0, 0.55, t));
      // waves across the strands, growing down the fall
      const wv = 0.004 * H * Math.sin(t * 7 + c.ph) * t;
      row.push([p[0] + wv, p[1], p[2] - (i === V ? -0.012 * H : 0)]);
      cr.push(c.g * 0.8 + 0.15 + (i === V ? 0.3 : 0));
    }
    rows.push(row);
    cav.push(cr);
  }
  // rows fall, columns run from the figure's left to its right seen from behind: the outside faces back
  grid(g, F, rows, { closed: false, cav, flip: false });
  void rnd;
}

/** The side rolls of a wig: curls lying over the ears, their hollow ends to the front. */
function sideRolls(g, F, hf, R, st) {
  const hu = hf.hu;
  const n = st.sideRolls | 0;
  const seg = R.r >= 3 ? 10 : 7;
  for (const s of [-1, 1]) {
    for (let i = 0; i < n; i++) {
      const Y = 0.0 - 0.215 * i;
      const r = (0.112 - 0.006 * i) * hu;
      const a = hf.skin(s * (1.02 + 0.05 * i), Y, 0.09), b = hf.skin(s * 2.0, Y - 0.03, 0.075);
      const mid = hf.skin(s * 1.5, Y - 0.01, 0.1);
      tube(g, F, [a, mid, b], [[0, r * 0.34, r * 0.34], [0.004, r * 0.92, r * 0.92], [0.3, r, r], [1.7, r * 0.96, r * 0.96], [1.996, r * 0.85, r * 0.85], [2, r * 0.3, r * 0.3]], {
        seg, ref: hf.dir([0, 1, 0]), startCap: 'pole', endCap: 'pole', cav: (u) => (u <= 0 || u >= 2 ? 1.25 : 0.2),
      });
    }
  }
}

/** The queue of a wig or of a soldier's own hair: a tail down the back, tied at the nape with a bow. */
function queue(g, F, hf, S, R, st) {
  const H = S.H, hu = hf.hu;
  const hi = R.r >= 3;
  const top = hf.skin(Math.PI, -0.36, st.T * 0.8);
  const back = hf.dir([0, 0, -1]), down = [0, -1, 0];
  const p1 = madd(madd(top, down, 0.2 * hu), back, 0.07 * hu);
  const p2 = S.spine([S.pivot[0], H * 0.82, -H * 0.066]);
  const p3 = S.spine([S.pivot[0], H * 0.765, -H * 0.076]);
  const r = 0.09 * hu;
  const stn = [];
  const m = hi ? 9 : 4;
  for (let q = 0; q <= m; q++) {
    const f = q / m;
    stn.push([3 * f, r * (1 - 0.45 * f) * (q === 0 ? 0.7 : 1), r * (0.85 - 0.4 * f) * (q === 0 ? 0.7 : 1), 0, null, { n: 2, a: 0.22, ph: f * 9 }]);
  }
  tube(g, F, [top, p1, p2, p3], stn, { seg: hi ? 8 : 6, ref: back, startCap: 'pole', endCap: true, capRings: 1, cav: () => 0.25 });
  // the bow: two loops and two ends of ribbon
  const c = madd(p1, back, 0.03 * hu);
  const right = hf.dir([1, 0, 0]), up = hf.dir([0, 1, 0]);
  for (const s of [-1, 1]) {
    const axU = norm(madd(mul(right, s), up, 0.25));
    const axV = norm(cross(back, axU));
    blob(g, F, madd(c, axU, 0.17 * hu), [0.17 * hu, 0.1 * hu, 0.04 * hu], { seg: hi ? 8 : 6, rings: hi ? 4 : 3, axes: [axU, axV, cross(axU, axV)], cav: 0.2 });
    const e0 = madd(c, down, 0.02 * hu);
    const e1 = madd(madd(e0, down, 0.3 * hu), right, s * 0.13 * hu);
    tube(g, F, [e0, e1], [[0, 0.04 * hu, 0.014 * hu], [1, 0.065 * hu, 0.012 * hu]], { seg: 4, ref: back, endCap: true, capRings: 0 });
  }
  blob(g, F, c, [0.05 * hu, 0.05 * hu, 0.04 * hu], { seg: 6, rings: 3, cav: 0.25 });
}

/* ------------------------------------------------------------------------------------------------ beards */

const BD = [0, 9, 13, 17, 23, 34, 55, 72, 82].map((d) => d * DEG);

/**
 * The beards. `from`..`to`: the part of the face they grow on (degrees from the front); `len` how far they hang
 * below the jaw at the chin (head units); `T` thickness; `sh` overlapping curls, `wave` flowing strands;
 * `fork` a forked end.
 */
export const BEARD = Object.freeze({
  /** A close curly beard with the moustache. */
  short: { from: 0, to: 82, len: 0.1, T: 0.065, n: 18, curl: 0.05, wave: 0.03, moustache: true },
  /** A full beard to the breast bone (a river god, a philosopher, a patriarch). */
  long: { from: 0, to: 82, len: 0.85, T: 0.09, n: 16, wave: 0.11, moustache: 'long' },
  /** A long beard ending in two points (Moses, Neptune). */
  forked: { from: 0, to: 82, len: 0.8, T: 0.09, n: 16, wave: 0.12, fork: 0.5, moustache: 'long' },
  /** A broad beard of middle length (a merchant, a tsar of the 19th century). */
  full: { from: 0, to: 82, len: 0.4, T: 0.1, n: 16, wave: 0.07, curl: 0.03, moustache: true },
  /** A pointed beard on the chin only, with a moustache. */
  goatee: { from: 0, to: 17, len: 0.3, T: 0.06, n: 6, wave: 0.05, moustache: true },
  /** Side whiskers down the cheeks, the chin shaven (the 1820s to the 1860s). */
  sideburns: { from: 46, to: 82, len: 0.05, T: 0.05, n: 5, curl: 0.035, wave: 0.03 },
});

/** The beard of a figure from its options (`beard` true = 'short', a name of BEARD, or `{ style, ...numbers }`). */
export function beardSpec(o) {
  const b = o.beard === true ? { style: 'short' } : typeof o.beard === 'string' ? { style: o.beard } : o.beard || null;
  if (!b) return null;
  const style = BEARD[b.style] ? b.style : 'short';
  return { style, low: style === 'long' || style === 'forked' || style === 'full' ? 'long' : style === 'sideburns' ? null : 'short', st: { ...BEARD[style], ...b } };
}

/** A beard: strands growing from a line on the cheeks and under the lip, over the jaw, and hanging from it. */
function beard(g, F, hf, R, st, seed) {
  const fp = hf.fp;
  const hi = R.r >= 3;
  const rnd = prng(seed);
  const mY = fp.mouthY;
  // where it starts on the face, by angle
  const lineA = [mY - 0.165, mY - 0.165, mY - 0.1, mY + 0.005, mY + 0.07, -0.39, -0.25, -0.1, -0.02];
  const full = st.from === 0;
  const sheets = full ? [[-st.to, st.to]] : [[-st.to, -st.from], [st.from, st.to]];
  for (const [a0, a1] of sheets) {
    const n = Math.max(3, Math.round((full ? st.n : st.n) * (hi ? 1 : 0.6)));
    const offs = hi ? [0, 0.3, 0.74] : [0, 0.52];
    const cols = [];
    for (let k = 0; k < n; k++) {
      const ph = rnd() * TAU, up = rnd() - 0.5;
      for (const q of offs) cols.push({ f: (k + q) / n, g: q === 0 ? 1 : 0, ph, up, k });
    }
    cols.push({ f: 1, g: 1, ph: 0, up: 0, k: n });
    const K = st.len > 0.5 ? (hi ? 6 : 4) : st.len > 0.2 ? (hi ? 4 : 3) : 2;
    const nRows = 4 + K + 1;
    const rows = [], cav = [];
    for (let i = 0; i < nRows; i++) {
      const row = [], cr = [];
      for (const c of cols) {
        const thD = mix(a0, a1, c.f);
        const th = thD * DEG, at = Math.abs(th);
        const Ya = tab(BD, lineA, at), Yj = jawLine(fp, at) + 0.03;
        // the edge of the beard thins out towards the ear and (side whiskers) towards the chin
        const edgeK = smooth(st.to + 2, st.to - 12, Math.abs(thD)) * (full ? 1 : smooth(st.from - 1, st.from + 9, Math.abs(thD)));
        const T = st.T * (0.35 + 0.65 * edgeK);
        const fade = i === 0 ? 0 : 1;
        let relief = -c.g * 0.034 * fade + c.up * 0.016 * fade;
        let lump = 1;
        if (st.curl && i > 0) {
          // round curls laid like bricks
          const x = i / 2 + (c.k % 2) * 0.5;
          lump = Math.pow(Math.abs(Math.sin(Math.PI * x)), 0.7);
          relief += st.curl * (lump - 0.6) * (1 - 0.4 * c.g);
        }
        const wv = (st.wave || 0) * Math.sin(i * 1.7 + c.ph) * (i > 1 ? 1 : 0);
        let p;
        if (i === 0) p = facePoint(fp, th, Ya + 0.012, -0.014);
        else if (i === 1) p = facePoint(fp, th + wv * 0.2, Ya - 0.02, T * 0.6 + relief);
        else if (i === 2) p = facePoint(fp, th + wv * 0.3, mix(Ya, Yj, 0.55), T + relief);
        else {
          const B = facePoint(fp, th, Yj, T + relief);
          if (i === 3) p = B;
          else {
            const u = Math.min(1, (i - 3) / K);
            const tuck = i === nRows - 1;
            // how far this strand hangs: longest at the chin (or at the two points of a forked beard)
            const fx = Math.abs(thD) / st.to;
            let L = st.len * (full ? Math.pow(Math.max(0, 1 - fx * fx), 0.8) * 0.92 + 0.08 : 1);
            if (st.fork) L *= 1 - st.fork * 0.45 * g1((fx - 0.0) / 0.1) ;
            const narrow = full ? 1 - (st.len > 0.25 ? 0.5 : 0.12) * Math.pow(u, 1.2) : 1;
            const fwd = st.len > 0.25 ? 0.13 * st.len * Math.sin(Math.PI * Math.min(1, u * 0.9)) : 0.02;
            p = [B[0] * narrow + wv * 0.5 * (1 + L), B[1] - L * u, B[2] + fwd - 0.1 * L * u * u + relief * 0.5];
            if (st.fork && full) p[0] += Math.sign(thD || 1) * st.fork * 0.1 * u * smooth(0.25, 0, fx);
            if (tuck) p = [p[0] * 0.6, p[1] + 0.035 + 0.04 * L, p[2] - 0.13 - 0.08 * L];
          }
        }
        row.push(hf.at(p));
        cr.push(i === 0 ? 0.6 : c.g * 0.85 + 0.15 + 0.7 * (1 - lump) * (1 - lump) + (i === nRows - 1 ? 0.5 : 0));
      }
      rows.push(row);
      cav.push(cr);
    }
    // rows run down the face, columns from the figure's right to its left: (dP/dcol) x (dP/drow) = (+x) x (-y) = -z
    grid(g, F, rows, { closed: false, cav, flip: true });
  }
}

/** A moustache: a wing of strands to each side from under the nose, over the lip, drooping past the corners. */
function moustache(g, F, hf, R, kind) {
  const fp = hf.fp;
  const hu = hf.hu;
  const mY = fp.mouthY, mw = 0.168 * fp.mouthW;
  const long = kind === 'long';
  const hi = R.r >= 3;
  for (const s of [-1, 1]) {
    const xs = [0.012, 0.07, mw * 0.8, mw * 1.2, mw * 1.42];
    const ys = [mY + 0.1, mY + 0.092, mY + 0.062, mY + 0.005, mY - (long ? 0.2 : 0.085)];
    const pts = xs.map((x, i) => hf.face(s * Math.asin(clamp(x / 0.84, -1, 1)), ys[i], 0.024 + (i === 4 ? 0.02 : 0)));
    const r = 0.034 * hu;
    const stn = [[0, r * 0.75, r * 0.55], [1, r * 1.1, r * 0.75], [2, r * 1.05, r * 0.7], [3, r * 0.8, r * 0.55], [4, r * 0.28, r * 0.22]].map((q, i) => [...q, 0, null, { n: 3, a: 0.2, ph: i * 0.6 }]);
    tube(g, F, pts, stn, { seg: hi ? 8 : 6, ref: hf.dir([0, 0.2, 1]), startCap: 'pole', endCap: 'pole', cav: (u, a) => 0.15 + 0.5 * Math.max(0, -Math.cos(3 * a + u * 0.6)) });
  }
}

/* ------------------------------------------------------------------------------------------------ entry */

/**
 * Draws the hair, the beard and the moustache of a head at medium or high detail. `hs` from `hairSpec`, `bs`
 * from `beardSpec`, `o.moustache` true | 'long' (a beard brings its own), `o.seed`.
 */
export function carvedHair(g, F, S, R, hf, hs, bs, o = {}) {
  const seed = (o.seed >>> 0) + 91;
  if (hs) {
    const st = hs.st;
    const rnd = prng(seed + 5);
    cap(g, F, hf, R, st, seed);
    if (st.knot) knot(g, F, hf, R, st);
    if (st.back) backFall(g, F, hf, S, R, st, rnd);
    if (st.falls) falls(g, F, hf, S, R, st, rnd);
    if (st.sideRolls) sideRolls(g, F, hf, R, st);
    if (st.queue) queue(g, F, hf, S, R, st);
  }
  if (bs) beard(g, F, hf, R, bs.st, seed + 17);
  const m = o.moustache !== undefined ? o.moustache : bs ? bs.st.moustache : null;
  if (m) moustache(g, F, hf, R, m);
}
