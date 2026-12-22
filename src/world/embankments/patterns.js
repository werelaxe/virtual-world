/**
 * The kit of railings and pedestals: every iron pattern as a list of flat primitives in the plane of one bay,
 * and builders that turn a pattern into real geometry (near the player), and the stone pedestals as stacks of
 * boxes. The same primitive lists are painted into the textures of the far cards (railings.js). DOM-free.
 *
 * Bay coordinates: x along the railing from 0 to `clear` (the nominal iron length of a bay, RAILINGS in
 * rules.js), y up from the bottom rail, z across (thickness). Instances stretch x to the real bay length:
 * the spacing of the parts stretches, their count never changes (street.md 7.3).
 *
 * Primitives: `['b', x0, y0, x1, y1, w, d]` a straight bar `w` wide in the plane and `d` thick;
 * `['a', cx, cy, rx, ry, a0, a1, w, n]` an elliptical arc drawn as a flat ribbon `w` wide with `n` segments.
 */
import { RAIL, POST, RAILINGS, PEDESTALS } from './rules.js';

const PI = Math.PI;
const TAU = PI * 2;

const bar = (p, x0, y0, x1, y1, w, d) => p.push(['b', x0, y0, x1, y1, w, d === undefined ? w : d]);
const arc = (p, cx, cy, rx, ry, a0, a1, w, n) => p.push(['a', cx, cy, rx, ry, a0, a1, w, n]);
const ring = (p, cx, cy, r, w, n) => arc(p, cx, cy, r, r, 0, TAU, w, n);

/**
 * The primitives of a railing pattern.
 * @param {number} type RAIL
 * @returns {{clear: number, height: number, prims: Array[]}}
 */
export function railingPattern(type) {
  const def = RAILINGS[type];
  if (!def) return { clear: 1, height: 1, prims: [] };
  const L = def.clear;
  const H = def.ironH;
  const p = [];
  if (type === RAIL.FON) {
    // ten paired balusters: two bars 0.12 apart joined by half-circles, tied at the waist
    bar(p, 0, 0.015, L, 0.015, 0.03, 0.04);
    bar(p, 0, H - 0.015, L, H - 0.015, 0.03, 0.05);
    for (let k = 0; k < 10; k++) {
      const c = 0.125 + 0.25 * k;
      bar(p, c - 0.06, 0.09, c - 0.06, H - 0.11, 0.02);
      bar(p, c + 0.06, 0.09, c + 0.06, H - 0.11, 0.02);
      arc(p, c, H - 0.11, 0.06, 0.06, 0, PI, 0.02, 5);
      arc(p, c, 0.09, 0.06, 0.06, PI, TAU, 0.02, 5);
      bar(p, c - 0.06, 0.17, c + 0.06, 0.17, 0.04, 0.02);
    }
  } else if (type === RAIL.MOI) {
    // a frieze of 31 rings over five square cells of four concave arcs around a quatrefoil
    bar(p, 0, 0.015, L, 0.015, 0.03, 0.04);
    bar(p, 0, H - 0.015, L, H - 0.015, 0.03, 0.05);
    bar(p, 0, H - 0.115, L, H - 0.115, 0.02, 0.03);
    for (let k = 0; k < 31; k++) ring(p, (L * (k + 0.5)) / 31, H - 0.065, 0.036, 0.012, 6);
    const cw = L / 5;
    const y0 = 0.03;
    const y1 = H - 0.125;
    for (let k = 0; k <= 5; k++) bar(p, Math.min(L - 0.01, Math.max(0.01, k * cw)), y0, Math.min(L - 0.01, Math.max(0.01, k * cw)), y1, 0.02);
    for (let k = 0; k < 5; k++) {
      const cx = (k + 0.5) * cw;
      const cy = (y0 + y1) / 2;
      const hx = cw / 2;
      const hy = (y1 - y0) / 2;
      const r = Math.min(hx, hy) * 0.82;
      arc(p, cx - hx, cy - hy, r, r, 0, PI / 2, 0.016, 5);
      arc(p, cx + hx, cy - hy, r, r, PI / 2, PI, 0.016, 5);
      arc(p, cx + hx, cy + hy, r, r, PI, PI * 1.5, 0.016, 5);
      arc(p, cx - hx, cy + hy, r, r, PI * 1.5, TAU, 0.016, 5);
      for (let q = 0; q < 4; q++) ring(p, cx + Math.cos((q * PI) / 2) * 0.05, cy + Math.sin((q * PI) / 2) * 0.05, 0.05, 0.012, 6);
    }
  } else if (type === RAIL.GRI) {
    // 22 thin bars, tiny arches under the top rail, a foot band of ovals
    bar(p, 0, 0.012, L, 0.012, 0.024, 0.03);
    bar(p, 0, 0.1, L, 0.1, 0.02, 0.03);
    bar(p, 0, H - 0.01, L, H - 0.01, 0.02, 0.05);
    const pitch = 0.075;
    const x0 = (L - 21 * pitch) / 2;
    for (let k = 0; k < 22; k++) bar(p, x0 + k * pitch, 0.1, x0 + k * pitch, H - 0.02, 0.016);
    for (let k = 0; k < 21; k++) arc(p, x0 + (k + 0.5) * pitch, H - 0.075, pitch / 2, 0.045, 0, PI, 0.012, 3);
    for (let k = 0; k < 11; k++) arc(p, (L * (k + 0.5)) / 11, 0.056, 0.06, 0.032, 0, TAU, 0.012, 8);
  } else if (type === RAIL.SOV) {
    // upright ovals with small rings between their heads
    bar(p, 0, 0.02, L, 0.02, 0.04, 0.04);
    bar(p, 0, H - 0.02, L, H - 0.02, 0.04, 0.05);
    const n = 12;
    const pitch = L / n;
    for (let k = 0; k < n; k++) arc(p, (k + 0.5) * pitch, 0.04 + 0.32, 0.08, 0.3, 0, TAU, 0.018, 10);
    for (let k = 0; k <= n; k++) {
      const x = Math.min(L - 0.03, Math.max(0.03, k * pitch));
      ring(p, x, H - 0.11, 0.03, 0.012, 6);
      bar(p, x, 0.04, x, H - 0.14, 0.014);
    }
    bar(p, 0, H - 0.17, L, H - 0.17, 0.016, 0.02);
  } else if (type === RAIL.DEF) {
    // plain bars between slim iron posts
    bar(p, 0.03, 0, 0.03, H + 0.05, 0.06);
    bar(p, L - 0.03, 0, L - 0.03, H + 0.05, 0.06);
    bar(p, 0, 0.1, L, 0.1, 0.03, 0.03);
    bar(p, 0, H - 0.015, L, H - 0.015, 0.03, 0.05);
    const n = 19;
    for (let k = 1; k <= n; k++) bar(p, (L * k) / (n + 1), 0.1, (L * k) / (n + 1), H - 0.03, 0.014);
  } else if (type === RAIL.BRG) {
    // bars under a frieze of rings
    bar(p, 0, 0.07, L, 0.07, 0.03, 0.04);
    bar(p, 0, H - 0.2, L, H - 0.2, 0.024, 0.03);
    bar(p, 0, H - 0.02, L, H - 0.02, 0.04, 0.07);
    const n = 14;
    for (let k = 0; k < n; k++) {
      const x = (L * (k + 0.5)) / n;
      bar(p, x, 0.07, x, H - 0.2, 0.02);
      ring(p, x, H - 0.11, 0.062, 0.014, 8);
    }
  } else if (type === RAIL.ANI) {
    // Anichkov Bridge (Schinkel's Berlin design, landmarks.md 3.23): the left half of the bay a pair of
    // seahorses (horse front, fish tail) rearing towards a trident, the right half a pair of mermaids back to
    // back with their tails crossed; a frieze of small rings under the handrail. Drawn as thick strokes so the
    // figures read as cast silhouettes. The real panels alternate the two motifs; one bay carries both.
    bar(p, 0, 0.06, L, 0.06, 0.04, 0.05);
    bar(p, 0, H - 0.025, L, H - 0.025, 0.05, 0.08);
    bar(p, 0, H - 0.2, L, H - 0.2, 0.024, 0.03);
    bar(p, 0.012, 0.06, 0.012, H - 0.2, 0.024);
    bar(p, L - 0.012, 0.06, L - 0.012, H - 0.2, 0.024);
    bar(p, L / 2, 0.06, L / 2, H - 0.2, 0.02);
    for (let k = 0; k < 8; k++) ring(p, (L * (k + 0.5)) / 8, H - 0.11, 0.05, 0.016, 6);
    const s = L / 2.6; // the drawing below is for a 2.6 m bay, 1.2 m of iron
    const v = (H - 0.2) / 1.0;
    // a smooth stroke through [x, y, w] points (x in the half bay, mirrored by `mx`): a Catmull-Rom curve cut
    // into short bars that overlap at the joints, so a cast curve does not read as a chain of planks
    const chain = (pts, x0, mx) => {
      const P = pts.map((q) => [(x0 + mx * q[0]) * s, q[1] * v, q[2]]);
      const at = (i) => P[Math.max(0, Math.min(P.length - 1, i))];
      const sub = P.length > 2 ? 3 : 1;
      let prev = P[0];
      for (let i = 0; i + 1 < P.length; i++) {
        const p0 = at(i - 1), p1 = at(i), p2 = at(i + 1), p3 = at(i + 2);
        for (let j = 1; j <= sub; j++) {
          const t = j / sub, t2 = t * t, t3 = t2 * t;
          const cr = (k) => 0.5 * (2 * p1[k] + (p2[k] - p0[k]) * t + (2 * p0[k] - 5 * p1[k] + 4 * p2[k] - p3[k]) * t2 + (3 * p1[k] - p0[k] - 3 * p2[k] + p3[k]) * t3);
          const q = [cr(0), cr(1), p1[2] + (p2[2] - p1[2]) * t];
          const w = (prev[2] + q[2]) / 2;
          const dx = q[0] - prev[0], dy = q[1] - prev[1], len = Math.hypot(dx, dy) || 1;
          const e = Math.min(w * 0.35, len * 0.5); // overlap at both ends
          bar(p, prev[0] - (dx / len) * e, prev[1] - (dy / len) * e, q[0] + (dx / len) * e, q[1] + (dy / len) * e, w, 0.035);
          prev = q;
        }
      }
    };
    for (const mx of [1, -1]) {
      // seahorse, facing the trident in the middle of the left half (x0 = 0 or 1.3 mirrored)
      const x0 = mx > 0 ? 0 : 1.3;
      chain([[0.28, 0.5, 0.12], [0.33, 0.66, 0.095], [0.4, 0.78, 0.07], [0.44, 0.84, 0.075], [0.5, 0.87, 0.09], [0.555, 0.81, 0.065], [0.575, 0.75, 0.04]], x0, mx); // chest, neck, wedge of the head
      chain([[0.47, 0.9, 0.03], [0.45, 0.97, 0.014]], x0, mx); // ear
      for (const [ax, ay, bx, by] of [[0.31, 0.68, 0.25, 0.7], [0.34, 0.75, 0.28, 0.79], [0.39, 0.82, 0.34, 0.87]]) chain([[ax, ay, 0.035], [bx, by, 0.012]], x0, mx); // mane, swept back
      chain([[0.37, 0.62, 0.045], [0.48, 0.67, 0.035], [0.5, 0.57, 0.03], [0.56, 0.55, 0.025]], x0, mx); // raised forelegs
      chain([[0.33, 0.53, 0.045], [0.44, 0.49, 0.035], [0.45, 0.39, 0.03], [0.51, 0.36, 0.025]], x0, mx);
      chain([[0.28, 0.5, 0.12], [0.22, 0.38, 0.1], [0.2, 0.27, 0.075], [0.24, 0.18, 0.055], [0.31, 0.15, 0.04]], x0, mx); // fish body
      chain([[0.23, 0.46, 0.055], [0.15, 0.5, 0.032], [0.1, 0.56, 0.01]], x0, mx); // fins
      chain([[0.21, 0.35, 0.045], [0.13, 0.36, 0.022], [0.09, 0.4, 0.008]], x0, mx);
      arc(p, (x0 + mx * 0.31) * s, 0.22 * v, 0.07 * s, 0.07 * v, -PI / 2, mx > 0 ? PI * 0.9 : -PI * 1.9, 0.035, 9); // tail curl
      // mermaid, back to back with her sister in the middle of the right half (x0 = 1.95)
      const m0 = 1.95;
      arc(p, (m0 - mx * 0.11) * s, 0.86 * v, 0.024 * s, 0.03 * v, 0, TAU, 0.045, 8); // head
      chain([[0.09, 0.88, 0.035], [0.05, 0.76, 0.03], [0.04, 0.66, 0.02]], m0, -mx); // hair down the back
      chain([[0.1, 0.8, 0.07], [0.085, 0.67, 0.08], [0.07, 0.56, 0.075]], m0, -mx); // torso
      chain([[0.13, 0.76, 0.03], [0.21, 0.84, 0.027], [0.24, 0.95, 0.022]], m0, -mx); // raised arm
      chain([[0.125, 0.71, 0.03], [0.21, 0.65, 0.025], [0.27, 0.68, 0.02]], m0, -mx); // other arm, holding a shell
      arc(p, (m0 - mx * 0.29) * s, 0.69 * v, 0.03 * s, 0.035 * v, 0, TAU, 0.03, 6);
      chain([[0.07, 0.56, 0.075], [0.03, 0.44, 0.065], [-0.05, 0.33, 0.055], [-0.14, 0.25, 0.045], [-0.22, 0.21, 0.035], [-0.28, 0.24, 0.025]], m0, -mx); // tail, crossing her sister's
      chain([[-0.28, 0.24, 0.025], [-0.36, 0.32, 0.02]], m0, -mx); // fluke
      chain([[-0.28, 0.24, 0.025], [-0.35, 0.15, 0.02]], m0, -mx);
    }
    // the trident between the seahorses
    const tx = 0.65 * s;
    bar(p, tx, 0.08, tx, 0.94 * v, 0.024);
    bar(p, tx - 0.07 * s, 0.82 * v, tx + 0.07 * s, 0.82 * v, 0.02);
    for (const dx of [-0.07, 0.07]) bar(p, tx + dx * s, 0.82 * v, tx + dx * s, 0.93 * v, 0.018);
    bar(p, tx - 0.025, 0.94 * v, tx + 0.025, 0.94 * v, 0.03);
  } else if (type === RAIL.PAL) {
    // Palace Bridge: a framed lattice of diagonals with a wreath in the middle
    bar(p, 0, 0.08, L, 0.08, 0.04, 0.05);
    bar(p, 0, H - 0.025, L, H - 0.025, 0.05, 0.08);
    const y0 = 0.1;
    const y1 = H - 0.05;
    const hh = y1 - y0;
    const n = Math.round(L / (hh / 2));
    const cw = L / n;
    for (let k = -1; k < n; k++) {
      // rising and falling diagonals clipped to the frame
      for (const sgn of [1, -1]) {
        let xa = k * cw;
        let xb = xa + 2 * cw;
        let ya = sgn > 0 ? y0 : y1;
        let yb = sgn > 0 ? y1 : y0;
        if (xa < 0) {
          ya += ((yb - ya) * (0 - xa)) / (xb - xa);
          xa = 0;
        }
        if (xb > L) {
          yb = ya + ((yb - ya) * (L - xa)) / (xb - xa);
          xb = L;
        }
        if (xb - xa > 0.02) bar(p, xa, ya, xb, yb, 0.018, 0.02);
      }
    }
    ring(p, L / 2, (y0 + y1) / 2, 0.2, 0.03, 12);
    ring(p, L / 2, (y0 + y1) / 2, 0.11, 0.02, 8);
  } else if (type === RAIL.TRI) {
    // Trinity Bridge: three panels, each a big ring on a stem with lily scrolls, between twin uprights
    bar(p, 0, 0.06, L, 0.06, 0.04, 0.05);
    bar(p, 0, H - 0.025, L, H - 0.025, 0.05, 0.08);
    bar(p, 0, H - 0.16, L, H - 0.16, 0.022, 0.03);
    const n = 3;
    const cw = L / n;
    for (let k = 0; k < n; k++) {
      const c = (k + 0.5) * cw;
      const cy = (H - 0.16) * 0.58;
      ring(p, c, cy, 0.2, 0.026, 14);
      ring(p, c, cy, 0.09, 0.018, 8);
      bar(p, c, 0.06, c, cy - 0.2, 0.024);
      bar(p, c, cy + 0.2, c, H - 0.16, 0.024);
      for (const sgn of [-1, 1]) {
        arc(p, c + sgn * 0.3, 0.3, 0.12, 0.22, sgn > 0 ? PI / 2 : -PI / 2, sgn > 0 ? PI * 1.5 : PI / 2, 0.018, 7);
        bar(p, k * cw + (sgn > 0 ? cw - 0.04 : 0.04), 0.06, k * cw + (sgn > 0 ? cw - 0.04 : 0.04), H - 0.16, 0.02);
      }
      for (let q = 0; q < 5; q++) ring(p, k * cw + ((q + 0.5) * cw) / 5, H - 0.09, 0.04, 0.012, 6);
    }
  } else if (type === RAIL.EGY) {
    // Egyptian Bridge: lotus uprights (bars ending in a small fan) under a band of discs
    bar(p, 0, 0.05, L, 0.05, 0.04, 0.05);
    bar(p, 0, H - 0.025, L, H - 0.025, 0.05, 0.07);
    bar(p, 0, H - 0.2, L, H - 0.2, 0.024, 0.03);
    const n = 8;
    for (let k = 0; k < n; k++) {
      const x = (L * (k + 0.5)) / n;
      bar(p, x, 0.05, x, H - 0.34, 0.022);
      bar(p, x, H - 0.34, x - 0.07, H - 0.2, 0.014);
      bar(p, x, H - 0.34, x + 0.07, H - 0.2, 0.014);
      bar(p, x, H - 0.34, x, H - 0.2, 0.014);
      ring(p, x, H - 0.11, 0.055, 0.03, 8);
      if (k > 0) bar(p, (L * k) / n, 0.05, (L * k) / n, 0.45, 0.016);
    }
  } else if (type === RAIL.FAN) {
    // Bank Bridge: each bay a sunburst of bars from the middle of the bottom rail
    bar(p, 0, 0.04, L, 0.04, 0.04, 0.05);
    bar(p, 0, H - 0.02, L, H - 0.02, 0.04, 0.06);
    const n = 2;
    const cw = L / n;
    for (let k = 0; k < n; k++) {
      const cx = (k + 0.5) * cw;
      arc(p, cx, 0.04, 0.16, 0.16, 0, PI, 0.022, 7);
      const rays = 9;
      for (let r = 0; r < rays; r++) {
        const a = (PI * (r + 0.5)) / rays;
        const tx = Math.cos(a);
        const ty = Math.sin(a);
        // run each ray until it meets the frame of the panel
        const lim = Math.min(tx !== 0 ? Math.abs((cw / 2 - 0.02) / tx) : 9, (H - 0.06) / Math.max(ty, 1e-3));
        bar(p, cx + tx * 0.16, 0.04 + ty * 0.16, cx + tx * lim, 0.04 + ty * lim, 0.016);
      }
      bar(p, k * cw + 0.01, 0.04, k * cw + 0.01, H - 0.02, 0.024);
    }
    bar(p, L - 0.012, 0.04, L - 0.012, H - 0.02, 0.024);
  } else if (type === RAIL.LION) {
    // Lion Bridge: plain uprights crossed by a pair of diagonals in every panel
    bar(p, 0, 0.05, L, 0.05, 0.035, 0.05);
    bar(p, 0, H - 0.02, L, H - 0.02, 0.04, 0.06);
    bar(p, 0, H - 0.18, L, H - 0.18, 0.02, 0.03);
    const n = 12;
    for (let k = 1; k < n; k++) bar(p, (L * k) / n, 0.05, (L * k) / n, H - 0.02, 0.014);
    bar(p, 0.02, 0.05, L - 0.02, H - 0.18, 0.016);
    bar(p, 0.02, H - 0.18, L - 0.02, 0.05, 0.016);
  }
  return { clear: L, height: H, prims: p };
}

/**
 * Real geometry of a pattern: bars as four-sided prisms, arcs as flat ribbons at z = 0 (draw double-sided).
 * @param {Array[]} prims
 * @returns {{position: Float32Array, normal: Float32Array, index: Uint16Array|Uint32Array, triangles: number}}
 */
export function patternGeometry(prims) {
  const pos = [];
  const nor = [];
  const idx = [];
  const quad = (ax, ay, az, bx, by, bz, cx, cy, cz, dx, dy, dz, nx, ny, nz) => {
    const v = pos.length / 3;
    pos.push(ax, ay, az, bx, by, bz, cx, cy, cz, dx, dy, dz);
    for (let k = 0; k < 4; k++) nor.push(nx, ny, nz);
    idx.push(v, v + 1, v + 2, v, v + 2, v + 3);
  };
  for (const q of prims) {
    if (q[0] === 'b') {
      const [, x0, y0, x1, y1, w, d] = q;
      const l = Math.hypot(x1 - x0, y1 - y0) || 1;
      const ux = (x1 - x0) / l;
      const uy = (y1 - y0) / l;
      const vx = -uy * (w / 2);
      const vy = ux * (w / 2);
      const h = d / 2;
      // front (+z), back (-z), and the two faces across the bar
      quad(x0 - vx, y0 - vy, h, x1 - vx, y1 - vy, h, x1 + vx, y1 + vy, h, x0 + vx, y0 + vy, h, 0, 0, 1);
      quad(x1 - vx, y1 - vy, -h, x0 - vx, y0 - vy, -h, x0 + vx, y0 + vy, -h, x1 + vx, y1 + vy, -h, 0, 0, -1);
      quad(x0 + vx, y0 + vy, h, x1 + vx, y1 + vy, h, x1 + vx, y1 + vy, -h, x0 + vx, y0 + vy, -h, -uy, ux, 0);
      quad(x1 - vx, y1 - vy, h, x0 - vx, y0 - vy, h, x0 - vx, y0 - vy, -h, x1 - vx, y1 - vy, -h, uy, -ux, 0);
    } else if (q[0] === 'a') {
      const [, cx, cy, rx, ry, a0, a1, w, n] = q;
      const hw = w / 2;
      const v0 = pos.length / 3;
      for (let k = 0; k <= n; k++) {
        const a = a0 + ((a1 - a0) * k) / n;
        const c = Math.cos(a);
        const s = Math.sin(a);
        // offset along the normal of the ellipse
        let nx = c / rx;
        let ny = s / ry;
        const nl = Math.hypot(nx, ny) || 1;
        nx /= nl;
        ny /= nl;
        const x = cx + rx * c;
        const y = cy + ry * s;
        pos.push(x - nx * hw, y - ny * hw, 0, x + nx * hw, y + ny * hw, 0);
        nor.push(0, 0, 1, 0, 0, 1);
      }
      for (let k = 0; k < n; k++) {
        const a = v0 + 2 * k;
        idx.push(a, a + 1, a + 3, a, a + 3, a + 2);
      }
    }
  }
  const count = pos.length / 3;
  return {
    position: new Float32Array(pos),
    normal: new Float32Array(nor),
    index: count < 65536 ? new Uint16Array(idx) : new Uint32Array(idx),
    triangles: idx.length / 3,
  };
}

/**
 * Paint a pattern (white on transparent) for the far cards.
 * @param {CanvasRenderingContext2D|OffscreenCanvasRenderingContext2D} g
 * @param {{clear: number, height: number, prims: Array[]}} pattern
 * @param {number} width canvas width in pixels @param {number} height canvas height
 */
export function drawPattern(g, pattern, width, height) {
  const sx = width / pattern.clear;
  const sy = height / pattern.height;
  g.clearRect(0, 0, width, height);
  g.strokeStyle = '#fff';
  g.lineCap = 'butt';
  for (const q of pattern.prims) {
    if (q[0] === 'b') {
      const vertical = Math.abs(q[3] - q[1]) < Math.abs(q[4] - q[2]);
      g.lineWidth = Math.max(1.6, q[5] * (vertical ? sx : sy));
      g.beginPath();
      g.moveTo(q[1] * sx, height - q[2] * sy);
      g.lineTo(q[3] * sx, height - q[4] * sy);
      g.stroke();
    } else if (q[0] === 'a') {
      g.lineWidth = Math.max(1.4, q[7] * Math.min(sx, sy));
      g.beginPath();
      const n = Math.max(8, q[8] * 3);
      for (let k = 0; k <= n; k++) {
        const a = q[5] + ((q[6] - q[5]) * k) / n;
        const x = (q[1] + q[3] * Math.cos(a)) * sx;
        const y = height - (q[2] + q[4] * Math.sin(a)) * sy;
        if (k === 0) g.moveTo(x, y);
        else g.lineTo(x, y);
      }
      g.stroke();
    }
  }
}

/* ------------------------------------------------------------------------------------------ pedestals */

/** Linear RGB bytes of granite and iron tones used by the kit. */
const TONE = {
  granite: [0.33, 0.27, 0.235], // weathered #A89C92, linear
  pink: [0.45, 0.3, 0.25],
  iron: [0.012, 0.013, 0.014],
  white: [1, 1, 1],
  gold: [0.66, 0.43, 0.04], // #D4AF37
  glass: [0.9, 0.75, 0.45],
};

/**
 * Stone and iron kinds of the granite shader (`aEmb.y`): see materials.js.
 */
export const KIND = Object.freeze({ CANAL: 0, NEVA: 1, ASHLAR: 2, PLAIN: 3, IRON: 4, GRASS: 5, SAND: 6, LAMP: 7, GOLD: 8, STEP: 9, STEEL: 10, DECK: 11, FOOT: 12, PLANK: 13 });

class Solid {
  constructor() {
    this.pos = [];
    this.nor = [];
    this.col = [];
    this.emb = [];
    this.idx = [];
  }

  quad(a, b, c, d, n, col, kind) {
    const v = this.pos.length / 3;
    this.pos.push(a[0], a[1], a[2], b[0], b[1], b[2], c[0], c[1], c[2], d[0], d[1], d[2]);
    for (let k = 0; k < 4; k++) {
      this.nor.push(n[0], n[1], n[2]);
      this.col.push(col[0], col[1], col[2]);
    }
    // u runs along the horizontal extent of the face so that block patterns have something to hold on to
    this.emb.push(0, kind, 0, 1, kind, 0, 1, kind, 0, 0, kind, 0);
    this.idx.push(v, v + 1, v + 2, v, v + 2, v + 3);
  }

  /**
   * A box, or a frustum when the top is smaller: x0..x1 along, z0..z1 across, y0..y1, top inset `t`.
   * `top`: also close the top (the bottom is never seen).
   */
  box(x0, x1, y0, y1, z0, z1, col, kind, t = 0, top = true) {
    const a0 = [x0, y0, z1];
    const b0 = [x1, y0, z1];
    const c0 = [x1, y0, z0];
    const d0 = [x0, y0, z0];
    const a1 = [x0 + t, y1, z1 - t];
    const b1 = [x1 - t, y1, z1 - t];
    const c1 = [x1 - t, y1, z0 + t];
    const d1 = [x0 + t, y1, z0 + t];
    const s = t / Math.max(y1 - y0, 1e-3);
    const k = 1 / Math.hypot(1, s);
    this.quad(a0, b0, b1, a1, [0, s * k, k], col, kind);
    this.quad(b0, c0, c1, b1, [k, s * k, 0], col, kind);
    this.quad(c0, d0, d1, c1, [0, s * k, -k], col, kind);
    this.quad(d0, a0, a1, d1, [-k, s * k, 0], col, kind);
    if (top) this.quad(a1, b1, c1, d1, [0, 1, 0], col, kind);
  }

  finish() {
    const count = this.pos.length / 3;
    return {
      position: new Float32Array(this.pos),
      normal: new Float32Array(this.nor),
      color: new Float32Array(this.col),
      aEmb: new Float32Array(this.emb),
      index: count < 65536 ? new Uint16Array(this.idx) : new Uint32Array(this.idx),
      triangles: this.idx.length / 3,
    };
  }
}

/**
 * Geometry of a pedestal: origin at its centre on the ground, x along the railing, z across (+z towards the
 * water).
 * @param {number} type POST
 */
export function postGeometry(type) {
  const s = new Solid();
  const G = TONE.granite;
  if (type === POST.FON) {
    s.box(-0.3, 0.3, 0, 0.12, -0.25, 0.25, G, KIND.PLAIN);
    s.box(-0.275, 0.275, 0.12, 0.9, -0.225, 0.225, G, KIND.PLAIN, 0, false);
    s.box(-0.3, 0.3, 0.9, 0.98, -0.25, 0.25, G, KIND.PLAIN, 0.03);
  } else if (type === POST.MOI) {
    s.box(-0.33, 0.33, 0, 0.25, -0.255, 0.255, G, KIND.PLAIN);
    s.box(-0.3, 0.3, 0.25, 0.88, -0.225, 0.225, G, KIND.PLAIN, 0.03, false);
    s.box(-0.3, 0.3, 0.88, 0.95, -0.225, 0.225, G, KIND.PLAIN, 0.04);
  } else if (type === POST.GRI) {
    s.box(-0.25, 0.25, 0, 0.18, -0.25, 0.25, G, KIND.PLAIN);
    s.box(-0.18, 0.18, 0.18, 0.97, -0.18, 0.18, G, KIND.PLAIN, 0, false);
    s.box(-0.2, 0.2, 0.97, 1.05, -0.2, 0.2, G, KIND.PLAIN, 0.03);
  } else if (type === POST.SOV) {
    s.box(-0.125, 0.125, 0, 0.97, -0.125, 0.125, G, KIND.PLAIN, 0, false);
    s.box(-0.125, 0.125, 0.97, 1.05, -0.125, 0.125, G, KIND.PLAIN, 0.11);
  } else if (type === POST.CORNER) {
    s.box(-0.45, 0.45, 0, 0.2, -0.45, 0.45, G, KIND.PLAIN);
    s.box(-0.4, 0.4, 0.2, 1.08, -0.4, 0.4, G, KIND.PLAIN, 0, false);
    s.box(-0.44, 0.44, 1.08, 1.2, -0.44, 0.44, G, KIND.PLAIN, 0.06);
  } else if (type === POST.BRG) {
    // white: the iron colour comes per instance
    const I = TONE.white;
    s.box(-0.07, 0.07, 0, 1.14, -0.07, 0.07, I, KIND.IRON, 0, false);
    s.box(-0.09, 0.09, 1.14, 1.2, -0.09, 0.09, I, KIND.IRON, 0.05);
    s.box(-0.09, 0.09, 0, 0.1, -0.09, 0.09, I, KIND.IRON);
  } else if (type === POST.OBELISK) {
    // street.md 8.2: pedestal 0.9 x 0.9 x 1.2, shaft 0.55 -> 0.35 x 3.0, gilded ball 0.35, two lanterns
    s.box(-0.5, 0.5, 0, 0.18, -0.5, 0.5, G, KIND.PLAIN);
    s.box(-0.45, 0.45, 0.18, 1.1, -0.45, 0.45, G, KIND.PLAIN, 0, false);
    s.box(-0.5, 0.5, 1.1, 1.2, -0.5, 0.5, G, KIND.PLAIN, 0.05);
    s.box(-0.275, 0.275, 1.2, 4.2, -0.275, 0.275, G, KIND.PLAIN, 0.1);
    s.box(-0.1, 0.1, 4.2, 4.3, -0.1, 0.1, TONE.gold, KIND.GOLD, 0, false);
    s.box(-0.175, 0.175, 4.3, 4.65, -0.175, 0.175, TONE.gold, KIND.GOLD, 0.04);
    for (const sgn of [-1, 1]) {
      // bracket and lantern on either side, along the railing
      s.box(sgn > 0 ? 0.2 : -0.62, sgn > 0 ? 0.62 : -0.2, 2.86, 2.9, -0.02, 0.02, TONE.iron, KIND.IRON);
      s.box(sgn * 0.6 - 0.16, sgn * 0.6 + 0.16, 2.35, 2.85, -0.16, 0.16, TONE.glass, KIND.LAMP, -0.03);
      s.box(sgn * 0.6 - 0.19, sgn * 0.6 + 0.19, 2.85, 2.93, -0.19, 0.19, TONE.iron, KIND.IRON, 0.12);
    }
  } else if (type === POST.TORCHERE) {
    // lantern on a granite pillar 0.7 x 0.7 x 1.3
    s.box(-0.39, 0.39, 0, 0.16, -0.39, 0.39, G, KIND.PLAIN);
    s.box(-0.35, 0.35, 0.16, 1.2, -0.35, 0.35, G, KIND.PLAIN, 0, false);
    s.box(-0.39, 0.39, 1.2, 1.3, -0.39, 0.39, G, KIND.PLAIN, 0.05);
    s.box(-0.12, 0.12, 1.3, 1.55, -0.12, 0.12, TONE.iron, KIND.IRON, 0.07, false);
    s.box(-0.045, 0.045, 1.55, 3.3, -0.045, 0.045, TONE.iron, KIND.IRON, 0, false);
    s.box(-0.17, 0.17, 3.3, 3.85, -0.17, 0.17, TONE.glass, KIND.LAMP, -0.04);
    s.box(-0.21, 0.21, 3.85, 3.98, -0.21, 0.21, TONE.iron, KIND.IRON, 0.16);
  } else if (type === POST.RING) {
    // a mooring ring hanging from a staple in the wall face: origin at the staple, +z out of the wall
    const I = TONE.white;
    const r = 0.13;
    const n = 10;
    for (let k = 0; k < n; k++) {
      const a0 = (k / n) * TAU;
      const a1 = ((k + 1) / n) * TAU;
      const p = (a, rr, z) => [Math.cos(a) * rr, -r + Math.sin(a) * rr, z];
      s.quad(p(a0, r - 0.02, 0.05), p(a1, r - 0.02, 0.05), p(a1, r + 0.02, 0.05), p(a0, r + 0.02, 0.05), [0, 0, 1], I, KIND.IRON);
    }
    s.box(-0.03, 0.03, -0.03, 0.03, 0, 0.07, I, KIND.IRON);
  } else if (type === POST.NEVALAMP) {
    // street.md 8.2: cast-iron column on a pedestal, two lanterns on a cross-arm along the railing, one on top
    const I = TONE.iron;
    s.box(-0.36, 0.36, 0, 0.2, -0.36, 0.36, I, KIND.IRON);
    s.box(-0.3, 0.3, 0.2, 1.1, -0.3, 0.3, I, KIND.IRON, 0.06, false);
    s.box(-0.34, 0.34, 1.1, 1.22, -0.34, 0.34, I, KIND.IRON, 0.12);
    s.box(-0.1, 0.1, 1.22, 4.6, -0.1, 0.1, I, KIND.IRON, 0.035, false);
    s.box(-0.14, 0.14, 4.6, 4.75, -0.14, 0.14, I, KIND.IRON, 0.05);
    s.box(-0.75, 0.75, 4.75, 4.82, -0.035, 0.035, I, KIND.IRON);
    for (const x of [-0.7, 0.7]) {
      s.box(x - 0.17, x + 0.17, 4.9, 5.4, -0.17, 0.17, TONE.glass, KIND.LAMP, -0.04);
      s.box(x - 0.21, x + 0.21, 5.4, 5.52, -0.21, 0.21, I, KIND.IRON, 0.17);
      s.box(x - 0.04, x + 0.04, 4.82, 4.9, -0.04, 0.04, I, KIND.IRON);
    }
    s.box(-0.04, 0.04, 4.82, 5.1, -0.04, 0.04, I, KIND.IRON, 0, false);
    s.box(-0.19, 0.19, 5.1, 5.7, -0.19, 0.19, TONE.glass, KIND.LAMP, -0.05);
    s.box(-0.23, 0.23, 5.7, 5.84, -0.23, 0.23, I, KIND.IRON, 0.19);
  } else if (type === POST.CANDELABRA) {
    // Trinity Bridge: fluted column with four lanterns on scrolls around a fifth
    const I = TONE.iron;
    s.box(-0.4, 0.4, 0, 0.25, -0.4, 0.4, I, KIND.IRON);
    s.box(-0.32, 0.32, 0.25, 1.3, -0.32, 0.32, I, KIND.IRON, 0.08, false);
    s.box(-0.36, 0.36, 1.3, 1.42, -0.36, 0.36, I, KIND.IRON, 0.14);
    s.box(-0.11, 0.11, 1.42, 5.2, -0.11, 0.11, I, KIND.IRON, 0.04, false);
    for (const [x, z] of [[-0.62, 0], [0.62, 0], [0, -0.62], [0, 0.62]]) {
      s.box(Math.min(0, x) - 0.03, Math.max(0, x) + 0.03, 5.15, 5.2, Math.min(0, z) - 0.03, Math.max(0, z) + 0.03, I, KIND.IRON);
      s.box(x - 0.14, x + 0.14, 5.2, 5.6, z - 0.14, z + 0.14, TONE.glass, KIND.LAMP, -0.03);
      s.box(x - 0.17, x + 0.17, 5.6, 5.7, z - 0.17, z + 0.17, I, KIND.IRON, 0.14);
    }
    s.box(-0.16, 0.16, 5.3, 5.85, -0.16, 0.16, TONE.glass, KIND.LAMP, -0.04);
    s.box(-0.2, 0.2, 5.85, 5.98, -0.2, 0.2, I, KIND.IRON, 0.16);
  } else if (type === POST.ROUND_OBELISK) {
    // granite obelisk on a pedestal with a lantern on top (the Fontanka bridges)
    s.box(-0.5, 0.5, 0, 0.2, -0.5, 0.5, G, KIND.PLAIN);
    s.box(-0.44, 0.44, 0.2, 1.15, -0.44, 0.44, G, KIND.PLAIN, 0, false);
    s.box(-0.5, 0.5, 1.15, 1.27, -0.5, 0.5, G, KIND.PLAIN, 0.06);
    // eight-sided shaft as two crossed boxes
    s.box(-0.3, 0.3, 1.27, 3.7, -0.16, 0.16, G, KIND.PLAIN, 0.06);
    s.box(-0.16, 0.16, 1.27, 3.7, -0.3, 0.3, G, KIND.PLAIN, 0.06);
    s.box(-0.07, 0.07, 3.7, 4.0, -0.07, 0.07, TONE.iron, KIND.IRON, 0, false);
    s.box(-0.17, 0.17, 4.0, 4.5, -0.17, 0.17, TONE.glass, KIND.LAMP, -0.04);
    s.box(-0.21, 0.21, 4.5, 4.62, -0.21, 0.21, TONE.iron, KIND.IRON, 0.17);
  } else if (type === POST.PED_HORSE) {
    // one plain block: its granite skin, with the scars of the shell, is the landmark model's (anichkov-bridge.js); this is the core
    const { top, along, across } = PEDESTALS[type], q = 0.2;
    s.box(-along / 2 + q, along / 2 - q, 0, top - q, -across / 2 + q, across / 2 - q, G, KIND.PLAIN);
  } else if (PEDESTALS[type]) {
    // sculpture pedestals: plinth, die, cornice; the sculpture itself is the landmark builders' (anchors)
    const { top, along, across } = PEDESTALS[type];
    const a = along / 2;
    const c = across / 2;
    const p = Math.min(0.25, top * 0.12);
    s.box(-a, a, 0, p, -c, c, G, KIND.PLAIN);
    s.box(-a + 0.12, a - 0.12, p, top - 0.22, -c + 0.12, c - 0.12, G, KIND.PLAIN, 0, false);
    s.box(-a + 0.05, a - 0.05, top - 0.22, top - 0.1, -c + 0.05, c - 0.05, G, KIND.PLAIN, 0);
    s.box(-a, a, top - 0.1, top, -c, c, G, KIND.PLAIN, 0.02);
  }
  return s.finish();
}

/**
 * Everything instanced, built once (in a worker).
 * @returns {{rails: Object<number, Object>, posts: Object<number, Object>}} geometry arrays by RAIL / POST id;
 *   rails also carry `clear`, `height` and their `prims` for the card textures
 */
export function buildKit() {
  const rails = {};
  for (const key of Object.keys(RAIL)) {
    const type = RAIL[key];
    if (!type) continue;
    const pat = railingPattern(type);
    rails[type] = { ...patternGeometry(pat.prims), clear: pat.clear, height: pat.height, prims: pat.prims };
  }
  const posts = {};
  for (const key of Object.keys(POST)) {
    const type = POST[key];
    if (!type) continue;
    posts[type] = postGeometry(type);
  }
  return { rails, posts };
}
