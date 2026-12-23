/**
 * A diesel submarine of the museum kind: the round pressure hull with its tanks, the light casing with the deck and the rows
 * of flood slots, the sail with the periscopes, rudders, wire rails. Local frame of `ship.js`: y = 0 at the waterline, +z the
 * bow, +x to port.
 */
import { rail, scuttle } from './ship.js';

const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);

/**
 * @param {Object} o
 * @param {number} o.stern @param {number} o.bow z of the ends @param {number} o.beam @param {number} o.depth height of the
 *   round hull @param {number} o.axis its middle over the water
 * @param {(z: number) => number} o.deck height of the casing deck @param {(z: number) => number} o.half its half breadth
 */
export function subHull(o) {
  const mid = o.stern + (o.bow - o.stern) * 0.52;
  const f = (z) => {
    const fwd = z > mid, t = clamp(fwd ? (z - mid) / (o.bow - 0.6 - mid) : (mid - z) / (mid - o.stern), 0, 1);
    return Math.pow(Math.max(0, 1 - Math.pow(t, fwd ? 3.1 : 2.5)), fwd ? 0.62 : 0.8);
  };
  return {
    o, mid, f,
    /** half breadth of the round hull at a height */
    wide: (z, y) => {
      const k = f(z), v = (y - o.axis) / Math.max(0.05, (o.depth / 2) * k);
      return Math.abs(v) >= 1 ? 0 : (o.beam / 2) * k * Math.sqrt(1 - v * v);
    },
  };
}

/** @param {Object} Q hull, deck, slot, white, rail, brass, pane, ring, red (paint under the waterline) */
export function submarineBody(g, Q, S, opt = {}) {
  const o = S.o, L = o.bow - o.stern;
  // the round hull
  const nz = g.seg(30, 14, 7), nr = g.seg(20, 10, 7), rings = [];
  for (let i = 0; i <= nz; i++) {
    const a = Math.PI * (i / nz), z = o.stern + ((1 - Math.cos(a)) / 2) * (L - 0.6), k = Math.max(0.015, S.f(z));
    const ring = [];
    for (let j = 0; j < nr; j++) {
      const q = (j / nr) * Math.PI * 2;
      ring.push([Math.cos(q) * (o.beam / 2) * k, o.axis + Math.sin(q) * (o.depth / 2) * k, z]);
    }
    rings.push(ring);
  }
  g.mat(Q.hull);
  g.loft({ rings, smooth: true, capStart: true, capEnd: true });
  // the casing: its sides, the deck, the stem
  const zs = [], n = g.seg(34, 14, 6);
  for (let i = 0; i <= n; i++) zs.push(o.stern + 1.2 + ((L - 1.2) * i) / n);
  const foot = opt.foot ?? -0.8, P = zs.map((z) => ({ z, y: o.deck(z), x: Math.max(0.03, o.half(z)), rk: z > o.bow - 9 ? ((z - o.bow + 9) / 9) ** 2 * (opt.rake ?? 1.6) : 0 }));
  for (let i = 0; i < n; i++) {
    const a = P[i], b = P[i + 1], fa = Math.max(foot, Math.min(a.y - 0.2, o.axis)), fb = Math.max(foot, Math.min(b.y - 0.2, o.axis));
    for (const s of [1, -1]) {
      g.mat(Q.hull);
      const q = [[s * a.x * 1.06, fa, a.z - a.rk], [s * b.x * 1.06, fb, b.z - b.rk], [s * b.x, b.y, b.z], [s * a.x, a.y, a.z]];
      g.quad(...(s > 0 ? [q[1], q[0], q[3], q[2]] : q));
    }
    g.mat(Q.deck);
    g.quad([-a.x, a.y, a.z], [a.x, a.y, a.z], [b.x, b.y, b.z], [-b.x, b.y, b.z]);
  }
  if (!g.near) return;
  // flood slots: two rows along the casing
  g.mat(Q.slot);
  for (let z = o.stern + 6; z < o.bow - 5; z += 0.92) for (const [dy, h] of [[0.3, 0.13], [0.62, 0.2]]) {
    const y = o.deck(z) - dy, w = o.half(z) + 0.015 + dy * 0.02, e = o.half(z + 0.55) + 0.015 + dy * 0.02;
    if (S.wide(z, y - h) > w - 0.02) continue;
    for (const s of [1, -1]) {
      const q = [[s * w, y - h, z], [s * e, y - h, z + 0.55], [s * e, y, z + 0.55], [s * w, y, z]];
      g.quad(...(s > 0 ? [q[1], q[0], q[3], q[2]] : q));
    }
  }
  // hatches, bollards and cleats on the deck
  g.mat(Q.hull);
  for (const z of opt.hatches || []) {
    g.cyl({ r: 0.46, h: 0.22, y: o.deck(z), z, segments: 14 });
    g.cyl({ r: 0.5, h: 0.07, y: o.deck(z) + 0.24, z, segments: 14 });
  }
  for (const z of [o.stern + 9, o.stern + 17, o.bow - 16, o.bow - 7]) for (const s of [1, -1]) for (const d of [-0.25, 0.25]) g.cyl({ r: 0.09, h: 0.34, x: s * (o.half(z) - 0.25), y: o.deck(z), z: z + d, segments: 7 });
  // wire rails on both edges, broken at the gangways
  for (const s of [1, -1]) for (const [z0, z1] of opt.rails || []) {
    const pts = [], m = Math.max(1, Math.round((z1 - z0) / 2.4));
    for (let i = 0; i <= m; i++) {
      const z = z0 + ((z1 - z0) * i) / m;
      pts.push([s * (o.half(z) - 0.12), o.deck(z), z]);
    }
    rail(g, Q.rail, pts, { h: 1.0, r: 0.022, wires: [0.5], step: 2.4 });
  }
}

/**
 * The sail. @param {Object} o `z0` after end, `z1` front, `w` half breadth, `y` its foot, `h`, `step` (z, height) of the lower
 * after part, `scopes` list of `[z, x, top, r]`
 */
export function sail(g, Q, o) {
  const plan = (z0, z1, w, m) => {
    const L = z1 - z0, half = [];
    for (let i = 0; i <= m; i++) {
      const t = i / m, z = z1 - L * t, x = w * (t < 0.3 ? Math.sqrt(1 - (1 - t / 0.3) ** 2) : 1 - 0.45 * ((t - 0.3) / 0.7) ** 2.2);
      half.push([Math.max(0.02, x), z]);
    }
    return [...half, ...half.map(([x, z]) => [-x, z]).reverse()];
  };
  const m = g.near ? 14 : g.mid ? 7 : 4;
  const body = (z0, z1, w, y, h, top) => {
    const lay = (f) => plan(z0 + 0.28 * f, z1 - 0.45 * f, w * (1 - 0.1 * f), m).map(([x, z]) => [x, y + h * f, z]);
    g.mat(Q.hull);
    g.loft({ rings: [lay(0), lay(0.5), lay(1)], smooth: true });
    g.mat(top);
    g.face(lay(1).slice().reverse(), { concave: true });
  };
  body(o.z0, o.z1, o.w, o.y, o.step[1], Q.deck);
  body(o.step[0], o.z1 - 0.3, o.w * 0.92, o.y + o.step[1] - 0.05, o.h - o.step[1] + 0.05, Q.slot);
  const y1 = o.y + o.h;
  for (const [z, x, top, r] of o.scopes || []) {
    g.mat(Q.scope);
    g.cyl({ r, r2: r * 0.7, h: top - y1 + 1.2, x, y: y1 - 1.2, z, segments: g.seg(10, 5, 4) });
    if (g.near) g.box({ w: r * 1.5, h: 0.32, d: r * 1.8, x, y: top - 0.05, z });
  }
  if (g.far) return;
  // the windows of the bridge round its front
  for (let i = 0; i < 5; i++) {
    const a = (-60 + i * 30) * (Math.PI / 180), wz = (o.z1 - o.z0) * 0.3;
    const x = Math.sin(a) * o.w * 0.87, z = o.z1 - 0.62 - wz * (1 - Math.cos(a)) * 0.72;
    const nx = Math.sin(a), nz = Math.cos(a), h = 0.4;
    g.mat(Q.pane);
    const w = 0.42, y = y1 - 0.85, rx = nz * w * 0.5, rz = -nx * w * 0.5, k = 0.1;
    g.quad([x - rx + nx * k, y, z - rz + nz * k], [x + rx + nx * k, y, z + rz + nz * k], [x + rx + nx * k, y + h, z + rz + nz * k], [x - rx + nx * k, y + h, z - rz + nz * k]);
  }
  if (!g.near) return;
  // the number on both sides
  if (o.text) for (const s of [1, -1]) {
    g.push().at(s * (o.w * 0.985 + 0.02), o.y + o.h * 0.46, o.z0 + (o.z1 - o.z0) * 0.56).rotY(s * 90);
    g.text({ text: o.text, h: o.textH || 1.0, w: 4.4, font: 'sans', bold: true, mat: Q.white, z: 0.05 });
    g.pop();
  }
  // steps up the side, a rail round the after part, side lights
  g.mat(Q.rail);
  for (const s of [1, -1]) {
    for (let y = 0.4; y < o.step[1]; y += 0.36) g.box({ w: 0.05, h: 0.03, d: 0.4, x: s * (o.w * 0.78 + 0.08), y: o.y + y, z: o.z0 + (o.z1 - o.z0) * 0.2 });
    scuttle(g, Q, s * o.w * 0.99, o.y + o.h * 0.3, o.z0 + (o.z1 - o.z0) * 0.35, s, 0, 0.16);
  }
  const ry = o.y + o.step[1], pts = plan(o.z0 + 0.5, o.step[0] + 0.4, o.w * 0.8, 5).slice(1).map(([x, z]) => [x, ry, z]).filter((p) => p[2] < o.step[0] - 0.1);
  rail(g, Q.rail, pts, { h: 0.95, r: 0.022, wires: [0.5], step: 1.4 });
}

/** The rudder and the after planes that stand out of the water, or the whole tail and two screws of a boat on land. */
export function tail(g, Q, S, whole) {
  const o = S.o, z = o.stern;
  g.mat(Q.hull);
  if (!whole) {
    g.box({ w: 0.24, h: 1.5, d: 2.2, y: -0.9, z: z + 0.6 });
    return;
  }
  g.box({ w: 0.3, h: 3.6, d: 2.2, y: o.axis - 1.8, z: z - 0.3 });
  g.box({ w: 5.4, h: 0.22, d: 1.8, y: o.axis - 0.1, z: z + 0.6 });
  g.box({ w: 5.6, h: 0.22, d: 1.5, y: o.axis + 0.9, z: o.bow - 9.5 });
  for (const s of [1, -1]) {
    g.tube({ path: [[s * 1.5, o.axis - 0.7, z + 8], [s * 1.35, o.axis - 0.7, z + 1.4]], r: 0.16, segments: g.seg(8, 5, 4) });
    if (!g.near) continue;
    g.mat(Q.brass);
    g.push().at(s * 1.35, o.axis - 0.7, z + 1.3).rotX(90);
    g.cyl({ r: 0.24, r2: 0.12, h: 0.5, y: -0.25, segments: 10 });
    for (let i = 0; i < 3; i++) {
      g.push().rotY(i * 120).rotX(24);
      g.ball({ rx: 0.3, ry: 0.035, rz: 0.5, z: 0.55, segments: 10, rings: 4 });
      g.pop();
    }
    g.pop();
    g.mat(Q.hull);
  }
}
