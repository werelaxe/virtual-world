/**
 * The head of the sculpted horse: a long wedge lofted from the nape and the throat over the poll to the lips,
 * carved as a head: the flat forehead between the eyes, the orbital arch over each eye and the hollow above it,
 * the facial crest, the flat cheek (the masseter) down to the edge of the jaw, the bridge of the nose, the
 * nostrils with their rims, the lips and the line of the mouth (which opens: the lower jaw turns about its
 * joint under the ear), the chin, the eyes as balls between lids, and two ears that turn with the mood.
 *
 * Units inside this file: the length of the head = 1; a point is `(l, d, x)`: along the nose from the poll, towards
 * the forehead (the dorsal side), across. anatomy.js places the head on the neck (`R.head`).
 */
import { sectionAt, poleRow, TAU, DEG, add, sub, madd, dot, cross, len, norm, clamp, smooth, mix, crAt } from './mesh.js';
import { PART } from './anatomy.js';

/**
 * Sections from the nape to the lips: `[lt, dt, lb, db, w, m, eu, el]`: the point of the top line (nape, poll,
 * forehead, bridge of the nose) and of the bottom line (throat, edge of the jaw, chin, lower lip), the half
 * width, how far down it is widest and the roundness above and below. The first sections fan round the jaw from
 * the direction of the neck to the direction of the face.
 */
const HEAD = [
  [-0.07, -0.02, 0.24, -0.3, 0.14, 0.5, 2.0, 2.0], // nape, throat latch
  [-0.04, 0.09, 0.27, -0.325, 0.145, 0.42, 2.1, 1.9],
  [0.0, 0.165, 0.3, -0.335, 0.142, 0.34, 2.3, 1.8], // poll
  [0.07, 0.188, 0.34, -0.338, 0.155, 0.3, 2.6, 1.75],
  [0.16, 0.2, 0.385, -0.332, 0.168, 0.27, 2.9, 1.7], // forehead
  [0.26, 0.207, 0.43, -0.318, 0.178, 0.25, 3.0, 1.7], // across the eyes
  [0.36, 0.21, 0.48, -0.285, 0.165, 0.27, 2.8, 1.7], // the jowl
  [0.46, 0.21, 0.54, -0.238, 0.14, 0.36, 2.5, 1.75],
  [0.56, 0.207, 0.61, -0.192, 0.118, 0.42, 2.3, 1.8], // bridge of the nose
  [0.66, 0.201, 0.68, -0.152, 0.104, 0.42, 2.2, 1.9],
  [0.75, 0.192, 0.76, -0.118, 0.097, 0.44, 2.2, 2.0],
  [0.83, 0.177, 0.835, -0.097, 0.095, 0.46, 2.3, 2.1], // chin groove
  [0.89, 0.162, 0.89, -0.098, 0.1, 0.48, 2.4, 2.2], // corner of the mouth
  [0.94, 0.145, 0.94, -0.106, 0.106, 0.45, 2.6, 2.3], // nostrils, chin
  [0.98, 0.108, 0.975, -0.1, 0.098, 0.5, 2.6, 2.3],
  [1.005, 0.05, 1.0, -0.075, 0.07, 0.5, 2.4, 2.2], // lips
];
const TIP = [1.012, -0.025];

/** The line of the mouth and, behind its corner, the line the lower jaw hinges along: `d` at `l`. */
const mouthLine = (l) => (l >= 0.85 ? mix(-0.048, -0.04, (l - 0.85) / 0.15) : mix(0.0, -0.048, (l - 0.2) / 0.65));
/** Points of the head a bridle needs (l, d, x): the corner of the mouth, the eye, the joint of the jaw. */
export const MOUTH_CORNER = [0.852, -0.046, 0.094];
export const EYE = [0.3125, 0.09, 0.16];
export const TMJ = [0.2, 0.0];
const NOSTRIL = [0.925, 0.085];
/** The top line of the head (poll, forehead, bridge of the nose): `d` at `l`. */
export const topLine = (l) => crAt(HEAD.map((s) => s[1]), clamp(2 + (l <= 0.07 ? l / 0.07 : l <= 0.16 ? 1 + (l - 0.07) / 0.09 : 2 + (l - 0.16) / 0.1), 2, 15));

/**
 * Relief: `[l, d, x, rl, rd, rx, amp, cav]`: a bump (or a hollow) at a point of the side of the head, radii, height
 * and how much shade it holds. Mirrored on both sides.
 */
const RELIEF = [
  [0.3, 0.14, 0.165, 0.085, 0.03, 0.08, 0.024, 0], // the orbital arch
  [0.3125, 0.09, 0.185, 0.055, 0.034, 0.06, -0.016, 0.4], // the socket
  [0.215, 0.155, 0.13, 0.04, 0.035, 0.07, -0.016, 0.3], // the hollow above the eye
  [0.46, 0.0, 0.14, 0.11, 0.022, 0.08, 0.016, 0], // the facial crest
  [0.33, -0.17, 0.14, 0.12, 0.13, 0.1, 0.022, 0], // the cheek
  [0.44, 0.07, 0.15, 0.08, 0.035, 0.08, -0.008, 0.1], // the hollow under the eye, above the crest
  [0.66, -0.02, 0.1, 0.1, 0.07, 0.08, -0.013, 0.15], // the hollow between the cheek and the muzzle
  [0.905, 0.105, 0.085, 0.06, 0.06, 0.05, 0.02, 0], // the rim of the nostril
  [0.925, 0.085, 0.105, 0.026, 0.036, 0.03, 0, 0], // the nostril (drawn as its own piece)
  [0.95, -0.1, 0, 0.05, 0.03, 0.07, 0.012, 0], // the chin
  [0.975, 0.12, 0, 0.03, 0.03, 0.03, -0.008, 0.15], // between the nostrils
  [0.985, 0.02, 0.04, 0.03, 0.04, 0.05, 0.01, 0], // the upper lip
  [0.2, -0.14, 0.14, 0.03, 0.12, 0.1, -0.012, 0.25], // behind the jaw
];

const HEAD_COLS = [0, 1, 2, 3, 4, 5, 6, 7].map((k) => HEAD.map((row) => row[k]));
/** The station of the HEAD table whose top point lies at `l` along the head. */
export function headStation(l) {
  for (let i = 0; i + 1 < HEAD.length; i++) {
    if (l <= HEAD[i + 1][0]) return i + clamp((l - HEAD[i][0]) / (HEAD[i + 1][0] - HEAD[i][0]), 0, 1);
  }
  return HEAD.length - 1;
}

/**
 * A point on the carved head at rest: on the section at the station `u` of the HEAD table, at the angle `a`
 * (radians, 0 = the top line, + = the horse's left, pi = under the jaw), `off` (head lengths) out from the
 * surface (the relief included). Returns `{ p, l, d, x }`: the point (h) and its place in the head.
 */
export function headPoint(R, u, a, off = 0) {
  const H = R.head, L = H.L;
  const s = new Array(8);
  for (let k = 0; k < 8; k++) s[k] = crAt(HEAD_COLS[k], clamp(u, 0, HEAD.length - 1));
  const [x, v] = sectionAt(a, s[4], s[5], s[6], s[7]);
  const l = s[2] + (s[0] - s[2]) * v;
  const d = s[3] + (s[1] - s[3]) * v;
  // out from the middle of the section
  const vm = mix(0.5, 1 - s[5], 0.5);
  const n = norm([l - (s[2] + (s[0] - s[2]) * vm), d - (s[3] + (s[1] - s[3]) * vm), x]);
  let rel = 0;
  const ax = Math.abs(x);
  for (const m of RELIEF) {
    const dl = l - m[0], dd = d - m[1], dx = ax - m[2];
    const e = (dl * dl) / (m[3] * m[3]) + (dd * dd) / (m[4] * m[4]) + (dx * dx) / (m[5] * m[5]);
    if (e < 9) rel += m[6] * Math.exp(-e);
  }
  const k = off + rel;
  const q = [l + n[0] * k, d + n[1] * k, x + n[2] * k];
  return { p: [q[2] * L, H.o[1] + L * (q[0] * H.dl[1] + q[1] * H.dd[1]), H.o[2] + L * (q[0] * H.dl[2] + q[1] * H.dd[2])], l: q[0], d: q[1], x: q[2] };
}

/** How much a point of the head `(l, d)` follows the lower jaw when the mouth opens (0..1). */
export function jawWeight(l, d) {
  if (l < 0.2) return 0;
  const sd = mouthLine(l) - d;
  const bw = l >= 0.85 ? 0.012 : mix(0.012, 0.2, (0.85 - l) / 0.65);
  return smooth(-bw, bw, sd) * smooth(0.2, 0.32, l);
}

/** Counts per detail step: rows (stations of HEAD), points round, features. */
const seq = (a, b, n) => {
  const out = [];
  for (let i = 0; i < n; i++) out.push(a + ((b - a) * i) / (n - 1));
  return out;
};
const RES = [
  { us: [0, 3.5, 8, 12.5, 15], cols: 6, relief: 0, eye: 0, ear: 0 },
  { us: [0, 2, 4.5, 7, 9.5, 12, 14, 15], cols: 8, relief: 0.6, eye: 0, ear: 1 },
  { us: seq(0, 15, 13), cols: 16, relief: 1, eye: 1, ear: 2 },
  { us: seq(0, 15, 23), cols: 28, relief: 1, eye: 2, ear: 3 },
];

/**
 * Build the head onto the skin and join it to the open ring of the neck.
 * @param {import('./mesh.js').Skin} skin
 * @param {Object} R the horse at rest (anatomy.js)
 * @param {number} r detail step 0..3
 * @param {number[]} neckRing vertex indices of the last ring of the neck
 * @param {{mouth?: number, ears?: number, earL?: number, earR?: number, flare?: number, q?: number}} o
 */
export function buildHead(skin, R, r, neckRing, o = {}) {
  const res = RES[r];
  const H = R.head, L = H.L, B = R.B;
  const q = o.q || 1;
  const C = Math.max(6, Math.round((res.cols * q) / 2) * 2);
  const toRest = (l, d, x) => [x * L, H.o[1] + L * (l * H.dl[1] + d * H.dd[1]), H.o[2] + L * (l * H.dl[2] + d * H.dd[2])];
  const mouth = o.mouth || 0;
  const flare = o.flare === undefined ? 0.3 : o.flare;
  const nose = (B.nose || 0) / 0.41; // h to head lengths

  const fields = (u) => {
    const out = new Array(8);
    for (let k = 0; k < 8; k++) out[k] = crAt(HEAD.map((s) => s[k]), u);
    return out;
  };
  const local = (s, a) => {
    const [x, v] = sectionAt(a, s[4], s[5], s[6], s[7]);
    const l = s[2] + (s[0] - s[2]) * v;
    let d = s[3] + (s[1] - s[3]) * v;
    // the profile of the face: a ram nose bulges the bridge, a dished face hollows it
    d += nose * Math.exp(-((l - 0.62) * (l - 0.62)) / 0.05) * smooth(0.5, 1, v);
    return [l, d, x];
  };
  // the column that runs along the mouth, with the lips above and below it
  const jm = Math.round((C * 112) / 360);
  const lip = r >= 2;
  const angles = (s) => {
    const out = new Array(C);
    const lm = (s[0] + s[2]) / 2;
    const f = lip ? smooth(0.66, 0.84, lm) : 0;
    let am = 0;
    if (f > 0) {
      // where this section crosses the line of the mouth
      let lo = Math.PI * 0.5, hi = Math.PI * 0.97;
      for (let it = 0; it < 22; it++) {
        const mid = (lo + hi) / 2;
        const p = local(s, mid);
        if (p[1] > mouthLine(p[0])) lo = mid;
        else hi = mid;
      }
      am = (lo + hi) / 2;
    }
    const dl = 5.5 * DEG;
    for (let j = 0; j <= C / 2; j++) {
      const au = (j / C) * TAU;
      let a = au;
      if (f > 0) {
        let aw;
        if (j < jm) aw = (au * (am - dl)) / (((jm - 1) / C) * TAU);
        else if (j === jm) aw = am;
        else aw = am + dl + ((au - ((jm + 1) / C) * TAU) * (Math.PI - am - dl)) / (Math.PI - ((jm + 1) / C) * TAU);
        if (j === jm - 1) aw = am - dl;
        a = mix(au, aw, f);
      }
      out[j] = a;
      if (j > 0 && j < C / 2) out[C - j] = TAU - a;
    }
    return out;
  };

  const rows = [], loc = [], cav = [], jaw = [], poll = [];
  const open = lip && mouth > 2;
  let ic = -1; // the first section in front of the corner of the mouth
  for (let i = 0; i < res.us.length; i++) {
    const s = fields(res.us[i]);
    const as = angles(s);
    const row = [], lrow = [], crow = [], jrow = [];
    const lm = (s[0] + s[2]) / 2;
    const f = lip ? smooth(0.66, 0.84, lm) : 0;
    for (let j = 0; j < C; j++) {
      const p = local(s, as[j]);
      const jj = j <= C / 2 ? j : C - j;
      let c = 0;
      // the mouth: a dark line between the lips; when it opens the line sinks into the mouth
      let jw = -1;
      if (lip && jj === jm && f > 0.5 && p[0] > 0.845) {
        c = 1.9;
        if (open) {
          // an open mouth: this column is the roof of the mouth, in the middle, and stays with the upper jaw
          if (ic < 0) ic = i;
          p[1] = mouthLine(p[0]) + 0.014;
          p[2] = 0;
          jw = 0;
        } else p[2] *= 0.86;
      }
      jrow.push(jw < 0 ? jawWeight(p[0], p[1]) : jw);
      lrow.push(p);
      crow.push(c);
      row.push(toRest(p[0], p[1], p[2]));
    }
    rows.push(row);
    loc.push(lrow);
    cav.push(crow);
    jaw.push(jrow);
    poll.push(i === 0 ? 0.75 : 1);
  }
  // an open mouth: the point between the lips draws back into it
  const tipL = TIP[0] - (lip ? 0.1 * smooth(2, 14, mouth) : 0);
  const tip = toRest(tipL, TIP[1], 0);
  rows.push(poleRow(tip, C));
  loc.push(poleRow([tipL, TIP[1], 0], C));
  cav.push(new Array(C).fill(lip ? 1.2 : 0));
  jaw.push(new Array(C).fill(0.5));
  poll.push(1);
  const axis = (c) => {
    // a point inside the head near c: on the middle line of the nearest section
    let b = null, bd = Infinity;
    for (let i = 0; i < rows.length - 1; i++) {
      const m = [0, (rows[i][0][1] + rows[i][C / 2][1]) / 2, (rows[i][0][2] + rows[i][C / 2][2]) / 2];
      const d = (m[1] - c[1]) * (m[1] - c[1]) + (m[2] - c[2]) * (m[2] - c[2]);
      if (d < bd) {
        bd = d;
        b = m;
      }
    }
    return b;
  };
  const v0 = skin.P0.length;
  const cut = open && ic >= 0;
  const hg = skin.grid(rows, { part: PART.head, cav, a1: (i) => poll[i], a2: (i, j) => jaw[i][j], inside: axis, skip: cut ? (i, j) => i >= ic && (j === jm || j === C - jm - 1) : null });
  if (cut) {
    // the inside of the open mouth: the roof is the column above; a floor that goes with the lower jaw, the wall
    // between them in the middle of the head, and both ends closed
    const P0 = skin.P0;
    const face = (a, b, c, dir) => {
      const nn = cross(sub(P0[b], P0[a]), sub(P0[c], P0[a]));
      if (dot(nn, dir) >= 0) skin.tri(a, b, c);
      else skin.tri(a, c, b);
    };
    const o0 = toRest(0, 0, 0);
    const dU = norm(sub(toRest(0, 1, 0), o0)), dL = norm(sub(toRest(1, 0, 0), o0));
    const N = res.us.length;
    const pole = hg.ids[N][0];
    for (const side of [1, -1]) {
      const jr = side > 0 ? jm : C - jm, jl = side > 0 ? jm + 1 : C - jm - 1;
      const F = [];
      for (let i = ic; i < N; i++) {
        const l = loc[i][jm][0];
        F[i] = skin.vert(toRest(l, mouthLine(l) - 0.014, 0), PART.head, 1.9, poll[i], 1);
      }
      for (let i = ic; i + 1 < N; i++) {
        face(hg.ids[i][jl], hg.ids[i + 1][jl], F[i + 1], dU);
        face(hg.ids[i][jl], F[i + 1], F[i], dU);
        face(hg.ids[i][jr], hg.ids[i + 1][jr], F[i + 1], [side, 0, 0]);
        face(hg.ids[i][jr], F[i + 1], F[i], [side, 0, 0]);
      }
      face(hg.ids[ic][jr], hg.ids[ic][jl], F[ic], dL);
      face(hg.ids[N - 1][jl], pole, F[N - 1], dU);
      face(hg.ids[N - 1][jr], pole, F[N - 1], [side, 0, 0]);
    }
  }
  // the nape and the throat: a band from the neck to the first section of the head
  if (neckRing) {
    const a = skin.P0[neckRing[0]], b = skin.P0[neckRing[neckRing.length >> 1]];
    const c0 = [0, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2];
    const c1 = axis(rows[0][0]);
    skin.stitch(neckRing, hg.ids[0], [0, (c0[1] + c1[1]) / 2, (c0[2] + c1[2]) / 2], norm(sub(c1, c0)));
  }

  /* relief */
  if (res.relief > 0) {
    const N = skin.normals();
    const seen = new Set();
    const rl = RELIEF.map((m) => m.slice());
    // flared nostrils are wider and deeper
    rl[7][6] *= 1 + flare;
    rl[8][3] *= 1 + 0.5 * flare;
    rl[8][4] *= 1 + 0.5 * flare;
    rl[8][6] *= 1 + 0.6 * flare;
    for (let i = 0; i < hg.ids.length; i++) {
      for (let j = 0; j < C; j++) {
        const v = hg.ids[i][j];
        if (seen.has(v) || !N[v]) continue;
        seen.add(v);
        const p = loc[i][j];
        const ax = Math.abs(p[2]);
        let d = 0, cv = 0;
        for (const m of rl) {
          const dl = p[0] - m[0], dd = p[1] - m[1], dx = ax - m[2];
          const e = (dl * dl) / (m[3] * m[3]) + (dd * dd) / (m[4] * m[4]) + (dx * dx) / (m[5] * m[5]);
          if (e < 9) {
            const k = Math.exp(-e);
            d += m[6] * k;
            cv += m[7] * k;
          }
        }
        if (d) {
          const n = N[v], k = d * L * res.relief;
          const p0 = skin.P0[v];
          skin.P0[v] = [p0[0] + n[0] * k, p0[1] + n[1] * k, p0[2] + n[2] * k];
        }
        if (cv) skin.cav[v] = Math.max(skin.cav[v], cv);
      }
    }
  }

  /* eyes: set on the carved surface, in the socket under the arch */
  if (res.eye > 0) {
    const N = skin.normals();
    for (const side of [1, -1]) {
      const bv = nearestVert(hg.ids, loc, C, EYE, side);
      if (bv >= 0 && N[bv]) eye(skin, skin.P0[bv], N[bv], H, L, res.eye);
    }
  }

  /* nostrils: a raised rim round a dark comma */
  if (res.eye > 0) {
    const N = skin.normals();
    for (const side of [1, -1]) {
      const v = nearestVert(hg.ids, loc, C, NOSTRIL, side);
      if (v >= 0 && N[v]) nostril(skin, skin.P0[v], N[v], H, L, side, res.eye, flare);
    }
  }

  /* ears */
  if (res.ear > 0) {
    const mood = o.ears === undefined ? 0.6 : o.ears;
    for (const side of [1, -1]) {
      const m = side > 0 ? (o.earL === undefined ? mood : o.earL) : o.earR === undefined ? mood : o.earR;
      ear(skin, toRest, L, side, clamp(m, -1, 1), res.ear);
    }
  }
  return { ids: hg.ids, toRest, v0, cols: C };
}

/** The vertex of the head grid nearest to the point `(l, d)` of the side of the head. */
function nearestVert(ids, loc, C, at, side) {
  let bv = -1, bd = Infinity;
  for (let i = 0; i < ids.length; i++) {
    for (let j = 0; j < C; j++) {
      const p = loc[i][j];
      if (p[2] * side <= 0) continue;
      const d = (p[0] - at[0]) * (p[0] - at[0]) + (p[1] - at[1]) * (p[1] - at[1]);
      if (d < bd) {
        bd = d;
        bv = ids[i][j];
      }
    }
  }
  return bv;
}

/** One nostril at the point `c` of the muzzle: a comma open to the front and the side, its rim raised. */
function nostril(skin, c, nrm, H, L, side, level, flare) {
  const n = norm(nrm);
  // long axis: from the front of the upper lip up and back
  let u = [0, -H.dl[1] * 0.75 + H.dd[1] * 0.65, -H.dl[2] * 0.75 + H.dd[2] * 0.65];
  const k = dot(u, n);
  u = norm([u[0] - n[0] * k, u[1] - n[1] * k, u[2] - n[2] * k]);
  const w = cross(n, u);
  const at = (a, b, hgt) => [c[0] + (u[0] * a + w[0] * b + n[0] * hgt) * L, c[1] + (u[1] * a + w[1] * b + n[1] * hgt) * L, c[2] + (u[2] * a + w[2] * b + n[2] * hgt) * L];
  const m = level >= 2 ? 10 : 6;
  const A = 0.036 * (1 + 0.35 * flare), B = 0.023 * (1 + 0.5 * flare);
  const rings = [[1.7, -0.045, 0.2], [1.3, -0.006, 0.1], [1.05, 0.009 + 0.006 * flare, 0], [0.78, 0.003, 1.3], [0.42, -0.006, 2], [0, -0.008, 2]];
  const rows = [], cav = [];
  for (const [rr, hgt, cv] of rings) {
    const row = [], crow = [];
    for (let j = 0; j < m; j++) {
      const t = (j / m) * TAU;
      const ct = Math.cos(t), st = Math.sin(t);
      // a comma: round and wide below (towards the lip), drawn to a point above
      const tp = 1 - 0.45 * Math.max(0, ct);
      row.push(at(A * ct * rr, B * st * rr * tp + 0.012 * ct * ct * rr, hgt));
      crow.push(cv);
    }
    rows.push(row);
    cav.push(crow);
  }
  skin.grid(rows, { part: PART.head, cav, a1: 1, a2: 0, inside: at(0, 0, -0.06) });
}

/** One eye: a ball between two lids, at the point `c` of the head at rest, looking along `nrm`. */
function eye(skin, c, nrm, H, L, level) {
  // the frame of the eye: `u` along the head towards the nose, a little down; `w` up the head
  const n = norm([nrm[0], nrm[1] + 0.1 * H.dd[1] + 0.12 * H.dl[1], nrm[2] + 0.1 * H.dd[2] + 0.12 * H.dl[2]]);
  let u = [0, H.dl[1] - 0.2 * H.dd[1], H.dl[2] - 0.2 * H.dd[2]];
  const k = dot(u, n);
  u = norm([u[0] - n[0] * k, u[1] - n[1] * k, u[2] - n[2] * k]);
  let w = cross(n, u);
  if (dot(w, H.dd) < 0) w = [-w[0], -w[1], -w[2]];
  const at = (a, b, hgt) => [c[0] + (u[0] * a + w[0] * b + n[0] * hgt) * L, c[1] + (u[1] * a + w[1] * b + n[1] * hgt) * L, c[2] + (u[2] * a + w[2] * b + n[2] * hgt) * L];
  const n8 = level >= 2 ? 12 : 8;
  const A = 0.062, Bh = 0.04;
  // rings from the skin outside the lids to the middle of the ball: [radius, height, cavity]
  const rings = level >= 2
    ? [[1.6, -0.04, 0.4], [1.3, -0.006, 0.3], [1.08, 0.01, 0.05], [0.92, 0.011, 0.1], [0.82, -0.007, 2], [0.5, 0.008, 0.9], [0, 0.018, 0.5]]
    : [[1.5, -0.035, 0.4], [1.04, 0.009, 0.05], [0.82, -0.006, 2], [0, 0.016, 0.6]];
  const rows = [], cav = [];
  for (const [rr, hgt, cv] of rings) {
    const row = [], crow = [];
    for (let j = 0; j < n8; j++) {
      const t = (j / n8) * TAU;
      const ct = Math.cos(t), st = Math.sin(t);
      // an almond: pointed corners, the upper lid heavier and higher than the lower
      const b = Bh * st * (1 - 0.35 * ct * ct) * (st > 0 ? 1.1 : 0.85);
      const lid = rr > 0.87 && rr < 1.2 ? (st > 0 ? 1.7 : 0.6) : 1;
      row.push(at(A * ct * rr, b * rr, hgt > 0 ? hgt * lid : hgt));
      crow.push(cv);
    }
    rows.push(row);
    cav.push(crow);
  }
  skin.grid(rows, { part: PART.head, cav, a1: 1, a2: 0, inside: at(0, 0, -0.06) });
}

/**
 * One ear. `mood`: 1 pricked forward, 0 at ease (turned a little out), -1 laid flat back along the neck.
 * A pointed leaf rolled into a cone, open to the front and the outside.
 */
function ear(skin, toRest, L, side, mood, level) {
  const base = [-0.012, 0.12, side * 0.082];
  // the axis of the ear in the (l, d) plane, measured from the forehead side: pricked it carries on the line of
  // the neck, laid back it lies along the nape
  const tilt = (mood >= 0 ? mix(-60, -44, mood) : mix(-60, -128, -mood)) * DEG;
  const splay = (mood >= 0 ? mix(22, 6, mood) : mix(22, 10, -mood)) * DEG;
  const ax = norm([Math.sin(tilt) * Math.cos(splay), Math.cos(tilt) * Math.cos(splay), side * Math.sin(splay)]);
  // the opening looks forward when pricked, outward at ease, outward and back when laid back
  const fwd = [Math.cos(tilt), -Math.sin(tilt), 0];
  const out = [0, 0, side];
  const openDir = mood >= 0 ? mix(0.5, 0.92, mood) : mix(0.5, 0.1, -mood);
  let op = norm([fwd[0] * openDir + out[0] * (1 - openDir), fwd[1] * openDir + out[1] * (1 - openDir), fwd[2] * openDir + out[2] * (1 - openDir)]);
  // make it square to the axis
  const k = dot(op, ax);
  op = norm([op[0] - ax[0] * k, op[1] - ax[1] * k, op[2] - ax[2] * k]);
  const sd = cross(ax, op);
  const len0 = 0.235;
  const n = level >= 3 ? 10 : level === 2 ? 6 : 4;
  // stations up the ear: [t, radius, dent of the opening]: a leaf, narrow at the root, widest below the middle
  const st = level >= 3
    ? [[-0.06, 0.034, 0], [0.06, 0.04, 0.15], [0.2, 0.054, 0.6], [0.38, 0.062, 0.85], [0.56, 0.057, 0.9], [0.74, 0.043, 0.8], [0.88, 0.025, 0.6], [0.96, 0.011, 0.3]]
    : level === 2
      ? [[-0.06, 0.034, 0], [0.15, 0.05, 0.5], [0.42, 0.061, 0.9], [0.75, 0.04, 0.75]]
      : [[-0.06, 0.034, 0], [0.4, 0.056, 0]];
  const rows = [], cav = [];
  const bend = (t) => 0.03 * t * t;
  for (const [t, rad, dent] of st) {
    const row = [], crow = [];
    // the ear curves a little towards its tip, and the tips lean towards each other
    const c = [base[0] + ax[0] * len0 * t + op[0] * bend(t), base[1] + ax[1] * len0 * t + op[1] * bend(t), base[2] + ax[2] * len0 * t + op[2] * bend(t) - side * 0.035 * t * t];
    for (let j = 0; j < n; j++) {
      const a = (j / n) * TAU;
      const ca = Math.cos(a), sa = Math.sin(a);
      // the side that faces `op` is pressed in to the back wall: the hollow of the ear
      const open = Math.max(0, ca);
      const rr = rad * (ca < 0 ? 1.05 : 1 - dent * open * open * 1.6);
      const p = [c[0] + (op[0] * ca * rr + sd[0] * sa * rad), c[1] + (op[1] * ca * rr + sd[1] * sa * rad), c[2] + (op[2] * ca * rr + sd[2] * sa * rad)];
      row.push(toRest(p[0], p[1], p[2]));
      crow.push(dent * open * 1.6);
    }
    rows.push(row);
    cav.push(crow);
  }
  const tipL = [base[0] + ax[0] * len0 + op[0] * bend(1), base[1] + ax[1] * len0 + op[1] * bend(1), base[2] + ax[2] * len0 + op[2] * bend(1) - side * 0.035];
  rows.push(poleRow(toRest(tipL[0], tipL[1], tipL[2]), n));
  cav.push(new Array(n).fill(0));
  const mid = toRest(base[0] + ax[0] * 0.05, base[1] + ax[1] * 0.05, base[2] + ax[2] * 0.05);
  const tipR = toRest(tipL[0], tipL[1], tipL[2]);
  const inside = (c) => {
    // on the axis of the ear, level with c
    const t = clamp(dot(sub(c, mid), norm(sub(tipR, mid))) / (len(sub(tipR, mid)) || 1e-9), 0, 1);
    return [mid[0] + (tipR[0] - mid[0]) * t, mid[1] + (tipR[1] - mid[1]) * t, mid[2] + (tipR[2] - mid[2]) * t];
  };
  skin.grid(rows, { part: PART.head, cav, a1: 1, a2: 0, inside });
}
