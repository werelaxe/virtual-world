/**
 * The body of the sculpted horse at rest: the trunk and the neck as one lofted skin from the buttocks to the
 * throat, the four legs growing out of it (the skin of the trunk is opened where a leg leaves and the leg is
 * lofted from the rim of that opening, so the shoulder runs into the forearm and the quarter into the gaskin
 * without a seam), the hooves, and the muscle masses raised on the whole.
 *
 * At the low and the mid level the legs are separate closed tubes sunk into the trunk: nobody stands close enough
 * to see the join. Detail steps: 0 = the mid level of the Geo, 1 = low, 2 = medium, 3 = high.
 */
import { Skin, sectionAt, poleRow, TAU, DEG, sub, add, madd, dot, cross, len, norm, clamp, smooth, mix } from './mesh.js';
import { PART, trunkAt, legAt, legRowOf } from './anatomy.js';

/**
 * Counts per detail step: `cols` round the trunk, `us` the stations of the trunk sections (see anatomy.js TRUNK),
 * `leg` points round a leg, `fore` / `hind` the rows of the leg tables that become rings, `blend` rings between
 * the trunk and the first ring of a leg, `stitch` = the legs grow out of the trunk.
 */
const seq = (a, b, step) => {
  const out = [];
  for (let u = a; u <= b + 1e-9; u += step) out.push(u);
  return out;
};
export const RES = [
  { cols: 8, us: [0, 2, 4.5, 7.5, 10.5, 13, 15.5, 18], leg: 4, stitch: false, fore: [0.3, 5.5, 8.5, 11, 13, 15], hind: [0.3, 3, 5.5, 8.5, 11, 13, 15] },
  { cols: 10, us: [0, 1, 2.5, 4, 5.5, 7, 8.5, 10, 11.5, 13, 14.5, 16, 18], leg: 6, stitch: false, fore: [0.2, 2, 4, 5.5, 6.5, 8, 10, 11, 12, 13, 15], hind: [0.2, 2, 3.5, 5, 6, 7.5, 9.5, 11, 12, 13, 15] },
  { cols: 16, us: seq(0, 18, 1), leg: 8, blend: 1, stitch: true, fore: [1.5, 2.4, 3.3, 4.3, 5.2, 6, 7, 8, 9.3, 10.3, 11, 12, 13, 14, 15], hind: [1.6, 2.4, 3.2, 4, 5, 6, 7, 8, 9.3, 10.3, 11, 12, 13, 14, 15] },
  { cols: 24, us: seq(0, 18, 0.5), leg: 12, blend: 2, stitch: true, fore: [1.45, 2, 2.5, 3, 3.5, 4, 4.6, 5.2, 6, 6.6, 7.2, 8, 8.6, 9.3, 10, 10.5, 11, 11.5, 12, 12.6, 13, 13.5, 14, 15], hind: [1.55, 2, 2.5, 3, 3.5, 4, 4.5, 5, 5.5, 6, 6.5, 7, 7.6, 8.3, 9, 9.7, 10.3, 11, 11.5, 12, 12.6, 13, 13.5, 14, 15] },
];

/** A point of a leg ring: `row` of the leg table, `th` the angle round the leg from its front towards its outside. */
function legPoint(row, th, side) {
  const s = Math.sin(th), c = Math.cos(th), ex = 2 / row[5];
  return [side * (row[3] + row[4] * Math.sign(s) * Math.pow(Math.abs(s), ex)), row[0], row[1] + row[2] * Math.sign(c) * Math.pow(Math.abs(c), ex)];
}

/**
 * Build the trunk and the legs at rest into a new skin.
 * @returns {{skin: Skin, neckRing: number[], trunkIds: number[][], legs: Object}} `neckRing` = the open ring at the
 *   throat the head is stitched to.
 */
export function buildBody(R, r, q = 1) {
  const res = RES[r];
  const skin = new Skin();
  const C = Math.max(6, Math.round((res.cols * q) / 2) * 2);
  const sy = R.sy;
  const J = R.J;

  /* trunk and neck */
  const rows = [poleRow([0, R.rearPole[1], R.rearPole[0]], C)];
  const centres = [[0, R.rearPole[1], R.rearPole[0]]];
  for (const u of res.us) {
    const s = trunkAt(R, u);
    const ring = [];
    for (let j = 0; j < C; j++) {
      const [x, v] = sectionAt((j / C) * TAU, s[4], s[5], s[6], s[7]);
      ring.push([x, s[3] + (s[1] - s[3]) * v, s[2] + (s[0] - s[2]) * v]);
    }
    rows.push(ring);
    centres.push([0, (s[1] + s[3]) / 2, (s[0] + s[2]) / 2]);
  }
  const xF = J.fRoot[0], xH = J.hHip[0];
  // the two openings of a pair of legs must not share the points of the midline under the belly
  const xin = C <= 18 ? 0.045 : 0.03;
  const hole = res.stitch
    ? (i, j, c) => {
        const qx = Math.abs(c[0]);
        if (i < 2) return false;
        // never the quads that touch the midline under the belly, whatever the build's width
        const mid = j === C / 2 - 1 || j === C / 2;
        if (c[2] > 0) {
          const dz = (c[2] - 0.305) / 0.085, dx = (qx - xF) / 0.062;
          return dz * dz + dx * dx < 1 && c[1] < sy(0.7) && qx > xin && !mid;
        }
        const dz = (c[2] + 0.32) / 0.165, dx = (qx - xH) / 0.09;
        return dz * dz + dx * dx < 1 && c[1] < sy(0.745) && qx > xin - 0.002 && !mid && c[2] > -0.462;
      }
    : null;
  const nearest = (c) => {
    let b = centres[0], bd = Infinity;
    for (const p of centres) {
      const d = (p[1] - c[1]) * (p[1] - c[1]) + (p[2] - c[2]) * (p[2] - c[2]);
      if (d < bd) {
        bd = d;
        b = p;
      }
    }
    return b;
  };
  // one opening for each leg: of the quads that qualify, only those joined to the one nearest the leg's axis
  let skip = null;
  if (hole) {
    const Rn = rows.length;
    const cand = new Set(), cen = new Map();
    for (let i = 0; i + 1 < Rn; i++) {
      for (let j = 0; j < C; j++) {
        const jn = (j + 1) % C;
        const a = rows[i][j], b = rows[i][jn], c = rows[i + 1][jn], d = rows[i + 1][j];
        const c0 = [(a[0] + b[0] + c[0] + d[0]) / 4, (a[1] + b[1] + c[1] + d[1]) / 4, (a[2] + b[2] + c[2] + d[2]) / 4];
        if (hole(i, j, c0)) {
          cand.add(i * C + j);
          cen.set(i * C + j, c0);
        }
      }
    }
    const keep = new Set();
    for (const [sx, zc, xc] of [[1, 0.305, xF], [-1, 0.305, xF], [1, -0.32, xH], [-1, -0.32, xH]]) {
      let seed = -1, bd = Infinity;
      for (const key of cand) {
        const c0 = cen.get(key);
        if (c0[0] * sx <= 0 || (c0[2] > 0) !== (zc > 0)) continue;
        const d = (c0[2] - zc) * (c0[2] - zc) + (c0[0] * sx - xc) * (c0[0] * sx - xc) + c0[1] * c0[1] * 0.25;
        if (d < bd) {
          bd = d;
          seed = key;
        }
      }
      if (seed < 0) continue;
      const stack = [seed];
      keep.add(seed);
      while (stack.length) {
        const key = stack.pop();
        const i = Math.floor(key / C), j = key % C;
        for (const nb of [(i - 1) * C + j, (i + 1) * C + j, i * C + ((j + 1) % C), i * C + ((j + C - 1) % C)]) {
          if (cand.has(nb) && !keep.has(nb)) {
            keep.add(nb);
            stack.push(nb);
          }
        }
      }
    }
    skip = (i, j) => keep.has(i * C + j);
  }
  const tg = skin.grid(rows, { part: PART.trunk, skip, inside: nearest });
  const neckRing = tg.ids[tg.ids.length - 1];

  /* legs */
  const legs = {};
  const names = ['FL', 'FR', 'HL', 'HR'];
  const loops = {};
  for (const loop of tg.holes) {
    let cx = 0, cz = 0;
    for (const v of loop) {
      cx += skin.P0[v][0];
      cz += skin.P0[v][2];
    }
    loops[(cz > 0 ? 'F' : 'H') + (cx > 0 ? 'L' : 'R')] = loop;
  }
  for (const name of names) {
    const side = name[1] === 'L' ? 1 : -1, front = name[0] === 'F';
    const table = front ? R.fore : R.hind;
    const part = PART[name];
    const us = front ? res.fore : res.hind;
    const inside = (c) => {
      const row = legAt(table, legRowOf(table, c[1]));
      return [side * row[3], c[1], row[1]];
    };
    const m = Math.max(3, Math.round(res.leg * q));
    const ring = (u, n, th0, dir) => {
      const row = legAt(table, u);
      const out = [];
      for (let j = 0; j < n; j++) out.push(legPoint(row, th0 + (dir * TAU * j) / n, side));
      return out;
    };
    let last;
    const loop = loops[name];
    if (res.stitch && loop && loop.length >= 4) {
      // the leg grows from the rim of the opening: the same number of points round, turned to match
      const n = loop.length;
      const top = legAt(table, us[0]);
      const th = loop.map((v) => Math.atan2(side * skin.P0[v][0] - top[3], skin.P0[v][2] - top[1]));
      let turn = 0;
      for (let j = 0; j < n; j++) {
        let d = th[(j + 1) % n] - th[j];
        while (d > Math.PI) d -= TAU;
        while (d < -Math.PI) d += TAU;
        turn += d;
      }
      const dir = turn >= 0 ? 1 : -1;
      let sn = 0, cs = 0;
      for (let j = 0; j < n; j++) {
        sn += Math.sin(th[j] - (dir * TAU * j) / n);
        cs += Math.cos(th[j] - (dir * TAU * j) / n);
      }
      const th0 = Math.atan2(sn, cs);
      const first = ring(us[0], n, th0, dir);
      const lrows = [loop.map((v) => skin.P0[v])];
      const K = res.blend;
      for (let k = 1; k <= K; k++) {
        const t = k / (K + 1);
        lrows.push(first.map((p, j) => {
          const a = skin.P0[loop[j]];
          return [mix(a[0], p[0], t), mix(a[1], p[1], t), mix(a[2], p[2], t)];
        }));
      }
      lrows.push(first);
      if (n > m + 2) {
        // too many points for a cannon bone: one band of triangles takes the count down below the first ring
        const ga = skin.grid(lrows, { part, first: loop, inside });
        const lrows2 = [];
        for (let k = 1; k < us.length; k++) lrows2.push(ring(us[k], m, th0, dir));
        const gb = skin.grid(lrows2, { part, inside });
        const c0 = inside([0, (first[0][1] + lrows2[0][0][1]) / 2, 0]);
        skin.stitch(ga.ids[ga.ids.length - 1], gb.ids[0], c0, [0, -1, 0]);
        last = gb.ids[gb.ids.length - 1];
      } else {
        for (let k = 1; k < us.length; k++) lrows.push(ring(us[k], n, th0, dir));
        const ga = skin.grid(lrows, { part, first: loop, inside });
        last = ga.ids[ga.ids.length - 1];
      }
    } else {
      // a closed tube sunk into the trunk
      const top = legAt(table, 0);
      const lrows = [poleRow([side * top[3], top[0], top[1]], m)];
      for (const u of us) lrows.push(ring(u, m, 0, 1));
      const ga = skin.grid(lrows, { part, inside });
      last = ga.ids[ga.ids.length - 1];
    }
    // the sole: flat at a distance; close to, the wall of the hoof stands round a hollow sole
    if (r >= 3) {
      const c0 = [0, 0, 0];
      for (const v of last) for (let k = 0; k < 3; k++) c0[k] += skin.P0[v][k] / last.length;
      const rim = last.map((v) => skin.P0[v]);
      const inner = rim.map((p) => [c0[0] + (p[0] - c0[0]) * 0.8, p[1], c0[2] + (p[2] - c0[2]) * 0.8]);
      const dish = rim.map((p) => [c0[0] + (p[0] - c0[0]) * 0.7, p[1] + 0.011, c0[2] + (p[2] - c0[2]) * 0.7]);
      const nr = rim.length;
      skin.grid([rim, inner, dish, poleRow([c0[0], c0[1] + 0.013, c0[2]], nr)], { part, cav: [new Array(nr).fill(0.3), new Array(nr).fill(0.4), new Array(nr).fill(0.9), new Array(nr).fill(0.9)], inside: [c0[0], c0[1] + 0.05, c0[2]] });
    } else skin.cap(last, [0, -1, 0], part, 0.5);
    legs[name] = { last };
  }

  if (r >= 1) muscles(skin, R, r);
  return { skin, neckRing, trunkIds: tg.ids, legs, cols: C };
}

/** How far the muscles raise (or the grooves sink) the skin at the point `p` of the horse at rest (h). */
export function muscleAt(R, p) {
  if (!R.muscleCS) {
    R.muscleCS = R.muscles.map((m) => {
      const a = (m[7] || 0) * DEG;
      return [Math.cos(a), Math.sin(a)];
    });
  }
  const qx = Math.abs(p[0]);
  let d = 0;
  for (let i = 0; i < R.muscles.length; i++) {
    const m = R.muscles[i], c = R.muscleCS[i][0], s = R.muscleCS[i][1];
    const dz = p[2] - m[0], dy = p[1] - m[1];
    // the long axis `ry` leans forward by the turn
    const a = dz * c - dy * s, b = dz * s + dy * c;
    const dx = qx - m[2];
    const e = (a * a) / (m[3] * m[3]) + (b * b) / (m[4] * m[4]) + (dx * dx) / (m[5] * m[5]);
    if (e < 9) d += m[6] * Math.exp(-e);
  }
  return d;
}

/** Raise the muscle masses (and sink the grooves) on the skin at rest, along its own normals. */
function muscles(skin, R, r) {
  const N = skin.normals();
  const P0 = skin.P0;
  const k = r === 1 ? 0.6 : 1;
  for (let v = 0; v < P0.length; v++) {
    const n = N[v];
    if (!n || skin.part[v] > PART.HR) continue;
    const p = P0[v];
    const d = muscleAt(R, p);
    if (d) P0[v] = [p[0] + n[0] * d * k, p[1] + n[1] * d * k, p[2] + n[2] * d * k];
  }
}

/**
 * A point of the trunk or the neck at rest: on the section at the station `u` (anatomy.js TRUNK), at the angle
 * `a` (radians) round it from the top line towards the horse's left, `off` (h) out from the skin (the muscles
 * included). Cloths, straps and the mane are laid on the body with this.
 */
export function trunkPoint(R, u, a, off = 0) {
  const s = trunkAt(R, u);
  const [x, v] = sectionAt(a, s[4], s[5], s[6], s[7]);
  const p = [x, s[3] + (s[1] - s[3]) * v, s[2] + (s[0] - s[2]) * v];
  const n = norm(sub(p, [0, (s[1] + s[3]) / 2 + (s[1] - s[3]) * (0.5 - s[5]) * 0.5, (s[0] + s[2]) / 2]));
  const d = off + muscleAt(R, p);
  return [p[0] + n[0] * d, p[1] + n[1] * d, p[2] + n[2] * d];
}
