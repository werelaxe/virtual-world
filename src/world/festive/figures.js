/**
 * The light figures of the New Year decoration, as strings (strings.js): what stands on the lamp posts of Nevsky and
 * hangs across it, the stars, the arches, the light trees. DOM-free and pure; every figure draws into the current
 * local frame of the set and leaves the clusters to the caller where a figure is part of a larger one.
 *
 * Shapes and colours follow the photographs of the winters 2024/25 and 2025/26 (docs/style/life.md 10.6); sizes
 * marked [E] are estimated from them against the lamp posts and the storeys behind.
 */
import { LIGHT, FX, HUE } from './strings.js';

const X = [1, 0, 0];
const Y = [0, 1, 0];
const Z = [0, 0, 1];
const TAU = Math.PI * 2;

/**
 * An openwork leaf of rope light, a fan about the azimuth `a`: ribs from the post up and out, and between their ends
 * the zigzag edge with its points. `w` half its width in radians; `part` 0: the ribs, 1: the edge.
 */
function fan(S, a, r0, y0, r1, y1, up, w, part) {
  const at = (q, r, y) => [Math.cos(a + q) * r, y, Math.sin(a + q) * r];
  const tip = [0, r1, y1];
  const side = [w, r1 * 0.86, y1 + up * 0.42];
  if (!part) {
    S.curve(at(0, r0, y0), at(0, r0 + (r1 - r0) * 0.2, y0 + (y1 - y0) * 0.8 + up), at(...tip));
    for (const s of [-1, 1]) S.curve(at(0, r0, y0 + 0.05), at(s * w * 0.35, r0 + (r1 - r0) * 0.14, y0 + (y1 - y0) * 0.75 + up * 0.9), at(s * side[0], side[1], side[2]));
    return;
  }
  for (const s of [-1, 1]) {
    // from the side point down to a notch, up to the tip
    const n = at(s * w * 0.5, r1 * 0.78, y1 * 0.62 + side[2] * 0.38 - up * 0.3 - 0.1);
    S.line(at(s * side[0], side[1], side[2]), n);
    S.line(n, at(...tip));
  }
}

const LOW = { n: 6, a0: 0.52, r: 1.3, y: 5.15, y0: 4.2, up: 0.75, w: 0.36 };
const TOP = { n: 5, a0: 0.3, r: 1.62, y: 7.35, y0: 5.55, up: 0.5, w: 0.4 };

/**
 * The bouquet on a lamp post of Nevsky (2025/26): ribs that hug the shaft and open into two tiers of openwork leaves,
 * the upper one round a large red ball under the globes, a red cord wound round the shaft, a collar. The frame's origin
 * is the foot of the post, `x` along the arms of the lamp. Balls: `postBalls`. Sizes [E].
 */
export function postFigure(S) {
  S.begin();
  S.pen(LIGHT.ROPE, HUE.gold);
  for (const t of [LOW, TOP]) for (let k = 0; k < t.n; k++) fan(S, (k / t.n) * TAU + t.a0, 0.13, t.y0, t.r, t.y, t.up, t.w, 0);
  // the ribs along the shaft
  for (let k = 0; k < 4; k++) {
    const a = (k / 4) * TAU;
    S.line([Math.cos(a) * 0.19, 3.1, Math.sin(a) * 0.19], [Math.cos(a) * 0.14, 5.7, Math.sin(a) * 0.14]);
  }
  S.arc([0, 3.1, 0], X, Z, 0.22, 0.22);
  S.detail();
  S.pen(LIGHT.ROPE, HUE.gold);
  for (const t of [LOW, TOP]) for (let k = 0; k < t.n; k++) fan(S, (k / t.n) * TAU + t.a0, 0.13, t.y0, t.r, t.y, t.up, t.w, 1);
  S.arc([0, 4.2, 0], X, Z, 0.2, 0.2);
  // the red cord round the shaft
  S.pen(LIGHT.MICRO, HUE.red).helix(0, 0, 3.15, 5.6, 0.22, 0.18, 3.5, 0.3, 3);
  S.end();
  return S;
}

/** The balls of `postFigure`: x, y, z, radius, sRGB colour as r x 65536 + g x 256 + b. */
export function postBalls() {
  const out = [[0, 6.55, 0, 0.46, 0xb5141c]];
  for (const t of [LOW, TOP]) {
    for (let k = 0; k < t.n; k++) {
      const a = (k / t.n) * TAU + t.a0;
      out.push([Math.cos(a) * t.r, t.y - 0.1, Math.sin(a) * t.r, 0.1, k % 2 ? 0xc99a3a : 0xb5141c]);
      const s = k % 2 ? 1 : -1;
      out.push([Math.cos(a + s * t.w) * t.r * 0.86, t.y + t.up * 0.42 - 0.02, Math.sin(a + s * t.w) * t.r * 0.86, 0.075, k % 2 ? 0xb5141c : 0xc99a3a]);
    }
  }
  return out;
}

/**
 * A palm of light on a cable at the frame's origin (the figures across Nevsky, 2025/26): a ribbed ball on top, plumes
 * that arch to both sides, a trunk of twisted ropes that hangs under the cable.
 */
export function hangingPalm(S, k = 1) {
  S.pen(LIGHT.ROPE, HUE.gold);
  for (const s of [-1, 1]) {
    S.smooth([[0.06 * s * k, 0.1 * k, 0], [0.45 * s * k, 0.85 * k, 0], [1.2 * s * k, 0.72 * k, 0], [1.55 * s * k, 0.02 * k, 0]]);
    S.smooth([[0.06 * s * k, 0.02 * k, 0], [0.32 * s * k, 0.5 * k, 0], [0.8 * s * k, 0.42 * k, 0], [0.98 * s * k, -0.3 * k, 0]]);
    // the trunk: two ropes that cross twice
    S.smooth([[0.16 * s * k, 0.05 * k, 0], [0.26 * s * k, -0.6 * k, 0], [-0.24 * s * k, -1.05 * k, 0], [0.2 * s * k, -1.6 * k, 0], [0.1 * s * k, -2.25 * k, 0]]);
  }
  S.arc([0, 0.82 * k, 0], X, Y, 0.27 * k, 0.27 * k);
  S.detail();
  S.pen(LIGHT.ROPE, HUE.gold).arc([0, 0.82 * k, 0], Z, Y, 0.27 * k, 0.27 * k);
  S.pen(LIGHT.MICRO, HUE.red).helix(0, 0, -2.1 * k, 0, 0.17 * k, 0.17 * k, 2.5, 0, 3);
  S.pen(LIGHT.MICRO, HUE.warm);
  for (const s of [-1, 1]) {
    // the fronds of the plumes
    for (let q = 0; q < 6; q++) {
      const t = 0.16 + q * 0.15;
      const x = 1.55 * t * s * k;
      const y = (0.1 + 2.1 * t - 2.2 * t * t) * k;
      S.curve([x, y, 0], [x + 0.18 * s * k, y - 0.08 * k, 0], [x + 0.24 * s * k, y - 0.4 * k, 0]);
    }
  }
}

/** The balls of `hangingPalm`. */
export function palmBalls(k = 1) {
  return [
    [0, 0.82 * k, 0, 0.2 * k, 0xc99a3a],
    [1.55 * k, -0.07 * k, 0, 0.1, 0xb5141c],
    [-1.55 * k, -0.07 * k, 0, 0.1, 0xb5141c],
    [0, -2.36 * k, 0, 0.1, 0xb5141c],
  ];
}

/** An upright spindle of light between the palms. */
function baton(S, x, y, k = 1) {
  S.pen(LIGHT.ROPE, HUE.gold);
  for (const s of [-1, 1]) {
    S.curve([x + s * 0.3 * k, y, 0], [x + s * 0.1 * k, y - 0.5 * k, 0], [x + s * 0.17 * k, y - 0.95 * k, 0]);
    S.curve([x + s * 0.17 * k, y - 0.95 * k, 0], [x + s * 0.14 * k, y - 1.5 * k, 0], [x, y - 2.0 * k, 0]);
  }
  S.line([x, y - 0.05 * k, 0], [x, y - 1.9 * k, 0]);
}

/** Height of a cable of span `W` and sag `sag` at `x` from its middle, below its ends. */
export const cableDrop = (x, W, sag) => sag * (1 - (4 * x * x) / (W * W));

/**
 * The figures across Nevsky on one cable: the frame's origin is the middle of the span at the height of its anchors,
 * `x` runs across the street. Three palms, spindles between, light nets in swags. `W` the span, metres.
 * @returns {number[][]} balls (x, y, z, r, colour)
 */
export function nevskySpan(S, W, sag = 0.6) {
  const balls = [];
  const inner = Math.min(W - 4, 26);
  const step = inner / 3;
  const at = (x) => -cableDrop(x, W, sag);
  S.begin();
  S.pen(LIGHT.WIRE, HUE.none).sag([-W / 2, 0, 0], [W / 2, 0, 0], sag);
  S.line([-W / 2, 0.5, 0], [-W / 2, 0, 0]);
  // nets in swags from palm to palm
  const nodes = [-1.45, -0.95, -0.475, 0, 0.475, 0.95, 1.45];
  for (let k = 0; k < 6; k++) {
    const x0 = nodes[k] * step;
    const x1 = nodes[k + 1] * step;
    S.pen(LIGHT.NET, HUE.warm, FX.SPARKLE, 0.62).sag([x0, at(x0) - 0.05, 0], [x1, at(x1) - 0.05, 0], 0.62);
  }
  for (const k of [-0.475, 0.475]) baton(S, k * step, at(k * step) + 0.55);
  for (const k of [-1.45, 1.45]) baton(S, k * step, at(k * step) + 0.35, 0.8);
  S.end();
  const o = S._o.slice();
  for (const k of [-0.95, 0, 0.95]) {
    const x = k * step;
    const p = S.p(x, at(x), 0);
    S.begin();
    S._o = [p[0], p[1], p[2], o[3], o[4], 1];
    hangingPalm(S, k ? 1 : 1.15);
    S.end();
    S._o = o;
    for (const b of palmBalls(k ? 1 : 1.15)) balls.push([x + b[0], at(x) + b[1], b[2], b[3], b[4]]);
  }
  return balls;
}

/** The figures a city can hang on its cables (`spans.figure` in src/cities/<id>/festive.js). */
export const SPANS = Object.freeze({ palms: nevskySpan });

/** A five-pointed star about the frame's origin in the x-y plane, `r` metres to a point; `depth` gives it two faces. */
export function star(S, r, style = LIGHT.ROPE, color = HUE.white, depth = 0, inner = 0.42) {
  const ring = (z) => {
    const pts = [];
    for (let k = 0; k < 10; k++) {
      const a = Math.PI / 2 + (k / 10) * TAU;
      const q = k % 2 ? r * inner : r;
      pts.push([Math.cos(a) * q, Math.sin(a) * q, z * (k % 2 ? 1 : 0.15)]);
    }
    return pts;
  };
  S.pen(style, color);
  if (depth > 0) {
    const f = ring(depth);
    const b = ring(-depth);
    S.poly(f, true);
    S.poly(b, true);
    for (let k = 0; k < 10; k++) {
      S.line([0, 0, depth * 1.4], f[k]);
      S.line([0, 0, -depth * 1.4], b[k]);
    }
  } else S.poly(ring(0), true);
}

/** A star over the street (Liteyny, Vladimirsky 2024/25) with rays and a net of strings to both sides. */
export function starSpan(S, W, sag = 0.7, r = 1.25) {
  S.begin();
  S.pen(LIGHT.WIRE, HUE.none).sag([-W / 2, 0, 0], [W / 2, 0, 0], sag);
  const o = S._o.slice();
  const c = S.p(0, -sag - r * 0.92, 0);
  S._o = [c[0], c[1], c[2], o[3], o[4], 1];
  star(S, r, LIGHT.ROPE, HUE.white);
  star(S, r * 0.62, LIGHT.ROPE, HUE.warm);
  S.detail();
  S.pen(LIGHT.MICRO, HUE.cool, FX.TWINKLE);
  for (let k = 0; k < 10; k++) {
    const a = Math.PI / 2 + ((k + 0.5) / 10) * TAU;
    S.line([Math.cos(a) * r * 0.75, Math.sin(a) * r * 0.75, 0], [Math.cos(a) * r * 1.3, Math.sin(a) * r * 1.3, 0]);
  }
  S._o = o;
  S.end();
  S.begin();
  for (const s of [-1, 1]) {
    const x0 = s * r * 0.9;
    const x1 = s * (W / 2 - 0.6);
    const at = (x) => -cableDrop(x, W, sag);
    S.pen(LIGHT.MICRO, HUE.white).sag([x0, at(x0) - 0.05, 0], [x1, at(x1) - 0.05, 0], 0.55);
    S.pen(LIGHT.MICRO, HUE.white).sag([x0, at(x0) - 0.1, 0], [x1 * 0.7, at(x1 * 0.7) - 0.05, 0], 0.95);
  }
  S.end();
}

/** A bare white tree of light tubes, `h` metres high, branching from the frame's origin. `rng`: core/rng.js `Rng`. */
export function lightTree(S, h, rng, color = HUE.white) {
  S.begin();
  S.pen(LIGHT.TUBE, color);
  const grow = (a, dir, len, level) => {
    const b = [a[0] + dir[0] * len, a[1] + dir[1] * len, a[2] + dir[2] * len];
    const bend = len * 0.12;
    if (level === 2) S.pen(LIGHT.MICRO, color, FX.SPARKLE);
    S.curve(a, [(a[0] + b[0]) / 2 + (rng.next() - 0.5) * bend, (a[1] + b[1]) / 2 + bend * 0.4, (a[2] + b[2]) / 2 + (rng.next() - 0.5) * bend], b);
    if (level === 2) S.pen(LIGHT.TUBE, color);
    if (level >= 2) return;
    const n = level === 0 ? 4 : 3;
    const a0 = rng.next() * TAU;
    for (let k = 0; k < n; k++) {
      const az = a0 + (k / n) * TAU + (rng.next() - 0.5) * 0.6;
      const sp = level === 0 ? 0.62 : 0.72;
      let d = [dir[0] + Math.cos(az) * sp, dir[1] * 0.9 + 0.15, dir[2] + Math.sin(az) * sp];
      const l = Math.hypot(d[0], d[1], d[2]) || 1;
      d = [d[0] / l, d[1] / l, d[2] / l];
      grow(b, d, len * (0.62 + 0.12 * rng.next()), level + 1);
    }
  };
  grow([0, 0, 0], [0, 1, 0], h * 0.42, 0);
  S.end();
}

/** A great flower of light on its podium: two whorls of white petals, `r` metres wide (Blue Bridge). */
export function lotus(S, r, y) {
  S.begin();
  S.pen(LIGHT.TUBE, HUE.white);
  const whorl = (n, a0, r1, y1, up) => {
    for (let k = 0; k < n; k++) {
      const a = a0 + (k / n) * TAU;
      const w = (Math.PI / n) * 0.9;
      const at = (ang, q, h) => [Math.cos(ang) * q, y + h, Math.sin(ang) * q];
      S.curve(at(a, r * 0.12, 0.05), at(a - w * 1.3, r1 * 0.75, up * 0.25), at(a, r1, y1));
      S.curve(at(a, r1, y1), at(a + w * 1.3, r1 * 0.75, up * 0.25), at(a, r * 0.12, 0.05));
    }
  };
  whorl(8, 0, r, r * 0.5, r * 0.6);
  whorl(6, 0.3, r * 0.6, r * 0.95, r * 1.2);
  S.end();
}

/** An arch of white branches with wire balls hung in it (Blue Bridge): `w` wide, `h` high, across `x`. */
export function branchArch(S, w, h, rng) {
  S.begin();
  S.pen(LIGHT.TUBE, HUE.white);
  for (const q of [0, 0.18]) {
    S.curve([-w / 2 - q, 0, q], [-w / 2 - q * 0.4, h * 0.95 + q, q], [0, h + q, q]);
    S.curve([0, h + q, q], [w / 2 + q * 0.4, h * 0.95 + q, q], [w / 2 + q, 0, q]);
  }
  S.detail();
  S.pen(LIGHT.MICRO, HUE.white, FX.SPARKLE);
  for (let k = 0; k < 18; k++) {
    const t = (k + 0.5) / 18;
    const a = Math.PI * t;
    const x = -Math.cos(a) * (w / 2);
    const y = Math.pow(Math.max(0, Math.sin(a)), 0.7) * h;
    const d = 0.35 + 0.45 * rng.next();
    const out = rng.next() < 0.65 ? 1 : -0.7;
    S.line([x, y, 0.08], [x - Math.cos(a) * d * out, y + Math.sin(a) * d * out, 0.08 + (rng.next() - 0.5) * 0.5]);
  }
  S.end();
  for (const [x, y, r] of [[-w * 0.2, h * 0.62, 0.24], [0, h * 0.72, 0.32], [w * 0.2, h * 0.58, 0.24]]) {
    S.begin();
    S.pen(LIGHT.WIRE, HUE.none).line([x, y + r, 0], [x, h * 0.93, 0]);
    wireBall(S, x, y, 0, r, HUE.gold);
    S.end();
  }
}

/** A ball woven of light wire. */
export function wireBall(S, x, y, z, r, color = HUE.warm) {
  S.pen(LIGHT.MICRO, color, FX.SPARKLE);
  S.arc([x, y, z], X, Y, r, r);
  S.arc([x, y, z], Z, Y, r, r);
  S.arc([x, y, z], X, Z, r, r);
}

/** Monograms of Peter I and Catherine II in rope light, about 1 m high, the frame's origin in their middle. */
export function monogram(S, who) {
  S.pen(LIGHT.ROPE, HUE.gold);
  if (who === 'peter') {
    // two mirrored P crossed, the numeral between them
    for (const s of [-1, 1]) {
      S.line([0.34 * s, -0.5, 0], [0.12 * s, 0.5, 0]);
      S.curve([0.12 * s, 0.5, 0], [0.62 * s, 0.52, 0], [0.5 * s, 0.18, 0]);
      S.curve([0.5 * s, 0.18, 0], [0.4 * s, -0.06, 0], [0.2 * s, 0.05, 0]);
    }
    S.line([0, -0.42, 0], [0, 0.12, 0]);
  } else {
    // the E with the numeral II inside
    S.smooth([[0.34, 0.38, 0], [0.1, 0.62, 0], [-0.36, 0.42, 0], [-0.2, 0.02, 0], [0.08, 0, 0]]);
    S.smooth([[0.08, 0, 0], [-0.44, -0.04, 0], [-0.4, -0.56, 0], [0.12, -0.6, 0], [0.4, -0.34, 0]]);
    S.line([0.08, -0.32, 0], [0.08, 0.3, 0]);
    S.line([0.22, -0.32, 0], [0.22, 0.3, 0]);
  }
  // the crown
  S.pen(LIGHT.ROPE, HUE.warm);
  S.curve([-0.22, 0.66, 0], [-0.34, 1.0, 0], [0, 0.98, 0]);
  S.curve([0, 0.98, 0], [0.34, 1.0, 0], [0.22, 0.66, 0]);
  S.line([-0.22, 0.66, 0], [0.22, 0.66, 0]);
}

/** One arch of the light tunnels of Konnogvardeysky Boulevard: across `x`, `w` wide, `h` to the crown. */
export function tunnelArch(S, w, h, color = HUE.warm) {
  const r = w / 2;
  const spring = h - r;
  S.begin();
  for (const q of [0, 0.32]) {
    S.pen(LIGHT.ROPE, q ? HUE.gold : color);
    S.line([-r + q, 0, 0], [-r + q, spring, 0]);
    S.arc([0, spring, 0], X, Y, r - q, r - q, Math.PI, 0);
    S.line([r - q, spring, 0], [r - q, 0, 0]);
  }
  S.detail();
  // the lace between the two lines
  S.pen(LIGHT.MICRO, HUE.white, FX.TWINKLE);
  const n = 10;
  for (let k = 0; k < n; k++) {
    const a0 = Math.PI - (k / n) * Math.PI;
    const a1 = Math.PI - ((k + 1) / n) * Math.PI;
    const m = (a0 + a1) / 2;
    const at = (a, q) => [Math.cos(a) * q, spring + Math.sin(a) * q, 0];
    S.curve(at(a0, r - 0.32), at(m, r + 0.25), at(a1, r - 0.32));
  }
  for (const s of [-1, 1]) S.helix(s * (r - 0.16), 0, 0.1, spring, 0.15, 0.15, Math.max(1, Math.round(spring / 0.7)), 0, 3);
  S.end();
}

/** An arch with a comet at its crown («Дорога звездопадов», Alexander Garden). */
export function cometArch(S, w, h) {
  S.begin();
  S.pen(LIGHT.ROPE, HUE.cool);
  S.curve([-w / 2, 0, 0], [-w / 2, h, 0], [0, h, 0]);
  S.curve([0, h, 0], [w / 2, h, 0], [w / 2, 0, 0]);
  const o = S._o.slice();
  const c = S.p(-w * 0.2, h + 0.25, 0);
  S._o = [c[0], c[1], c[2], o[3], o[4], 1];
  star(S, 0.55, LIGHT.ROPE, HUE.white);
  S._o = o;
  S.pen(LIGHT.MICRO, HUE.white, FX.METEOR, 0.1);
  for (let k = 0; k < 4; k++) S.curve([-w * 0.2, h + 0.4 - k * 0.12, 0], [w * 0.2, h + 0.3 - k * 0.2, 0], [w * 0.5, h * (0.72 - k * 0.09), 0]);
  S.detail();
  S.pen(LIGHT.MICRO, HUE.cool, FX.TWINKLE);
  for (let k = 0; k < 5; k++) {
    const x = -w * 0.4 + k * w * 0.2;
    const y = h * (0.99 - 0.55 * Math.pow(Math.abs(x) / (w / 2), 3));
    S.line([x, y, 0], [x, y - 0.4 - 0.25 * ((k * 7) % 3), 0]);
  }
  S.end();
}

/** A tent of light strings (Arts Square): `n` strings from a mast top to a ring cable, a few down to the ground. */
export function lightTent(S, r, top, eave, n = 20) {
  S.begin();
  S.pen(LIGHT.BULB, HUE.warm);
  for (let k = 0; k < n; k++) {
    const a = (k / n) * TAU;
    S.sag([0, top, 0], [Math.cos(a) * r, eave, Math.sin(a) * r], 0.35);
  }
  S.pen(LIGHT.BULB, HUE.white);
  for (let k = 0; k < 8; k++) {
    const a = (k / 8) * TAU;
    const b = ((k + 1) / 8) * TAU;
    S.sag([Math.cos(a) * r, eave, Math.sin(a) * r], [Math.cos(b) * r, eave, Math.sin(b) * r], 0.25);
  }
  S.pen(LIGHT.FRAME, [0.3, 0.3, 0.32]);
  for (let k = 0; k < 8; k++) {
    const a = (k / 8) * TAU;
    S.line([Math.cos(a) * r, 0, Math.sin(a) * r], [Math.cos(a) * r, eave, Math.sin(a) * r]);
  }
  S.end();
}

/**
 * Strings wound round a trunk and hung from its boughs: `R` the trunk's radius, `h` the tree's height, `stem` the
 * crown has a middle stem that is wound too. (The boughs are turned by the shader of the trees: nothing follows them.)
 */
export function wrappedTree(S, R, h, seed, color = HUE.warm, stem = false) {
  const top = Math.min(5.2, h * 0.42);
  S.begin();
  S.pen(LIGHT.MICRO, color, FX.SPARKLE, seed);
  S.helix(0, 0, 0.25, top, R + 0.03, R * 0.74 + 0.02, top / 0.38, seed * TAU, 3);
  if (stem) {
    // on up the middle stem of the crown
    const y = Math.min(8, h * 0.6);
    S.helix(0, 0, top, y, R * 0.62 + 0.02, R * 0.3 + 0.02, (y - top) / 0.4, seed * 5, 3);
  }
  S.detail();
  // strings that hang from the boughs through the crown
  for (let k = 0; k < 7; k++) {
    const q = (seed * 7.3 + k * 0.618) % 1;
    const a = (seed + k / 7) * TAU + q * 0.5;
    const r = h * (0.07 + 0.11 * q);
    const y = h * (0.5 + 0.16 * ((q * 5.1) % 1));
    const l = Math.min(y - 3.1, 1.3 + 1.7 * ((q * 9.7) % 1));
    if (l < 0.6) continue;
    S.pen(LIGHT.MICRO, k % 3 ? color : HUE.white, FX.METEOR, q);
    S.line([Math.cos(a) * r, y, Math.sin(a) * r], [Math.cos(a) * r, y - l, Math.sin(a) * r]);
  }
  S.end();
}

/** The tiered light fountain (Malaya Sadovaya 2024/25), `h` metres. */
export function lightFountain(S, h) {
  S.begin();
  for (const [y0, y1, r, n, c] of [[0.45, 0.62, 0.36, 12, HUE.white], [0.62, 0.82, 0.24, 9, HUE.pink], [0.8, 1.0, 0.14, 7, HUE.white]]) {
    S.pen(LIGHT.ROPE, c);
    for (let k = 0; k < n; k++) {
      const a = (k / n) * TAU;
      const R = r * h * 0.62;
      const ca = Math.cos(a);
      const sa = Math.sin(a);
      S.curve([ca * 0.1, y0 * h * 0.5, sa * 0.1], [ca * R * 0.35, y1 * h * 1.12, sa * R * 0.35], [ca * R * 0.72, y1 * h * 0.9, sa * R * 0.72]);
      S.pen(LIGHT.MICRO, c, FX.METEOR, (k * 0.37) % 1);
      S.curve([ca * R * 0.72, y1 * h * 0.9, sa * R * 0.72], [ca * R, y1 * h * 0.72, sa * R], [ca * R * 1.04, y0 * h * 0.55, sa * R * 1.04]);
      S.pen(LIGHT.ROPE, c);
    }
  }
  S.end();
}
