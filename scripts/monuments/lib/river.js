/**
 * What the four seated rivers of the Rostral Columns share: a way to draw clay on a photograph, rough blocks, urns, falling water, long leaves,
 * the head of an old god and the head of a goddess. Every river brings its own photographs, measures and lines (scripts/monuments/river/).
 *
 * Frame of all four: x = 0 the middle of the granite pedestal behind the figure, +x to the figure's left, y = 0 the slab the seat stands on,
 * z = 0 the front of the pedestal, +z towards the viewer. Metres of a man 1.8 m high; the stones are 2.75 times that.
 */
import { V, M3, sphere, ellipsoid, cone, torus, box, tube, spline, union, add, carve, displace, intersect, plane, noise3, hash, castRay, move } from '../../horse-tamers/lib/sdf.js';
import { normalAt } from '../../horse-tamers/lib/clay.js';
import { visage } from '../../garden-statues/lib/visage.js';
import { waveLock } from '../../garden-statues/lib/hair.js';
import { man, hand } from '../../horse-tamers/lib/man.js';
import { portrait } from '../../garden-statues/lib/portrait.js';
import { net, mantle } from '../../garden-statues/lib/mantle.js';

/**
 * Drawing in the pixels of one photograph. `P(x, y, z)` is the point seen at a pixel in the plane z; lists hold `[x, y, radius in pixels, z]`;
 * `on(field)` draws on a piece of clay: there the last number is how far the line stands off the skin.
 */
export function sketch(cam) {
  const P = (x, y, z) => cam.atZ(x, y, z), k = (p) => cam.scale(p);
  const pts = (list, z = 0) => list.map(([x, y, r, w]) => { const p = P(x, y, w ?? z); return [...p, r * k(p)]; });
  const roll = (list, z, n = 5) => tube(spline(pts(list, z), Math.max(4, (list.length - 1) * n)));
  const reach = cam.reach || 9;            // metres from the camera to which the clay is looked for
  const on = (field) => {
    const far = (x, y) => { const { o, d } = cam.ray(x, y); let best = null, low = 1e9; for (let t = Math.max(1.5, reach - 7.5); t < reach; t += 0.01) { const p = V.mad(o, d, t), v = field(...p); if (v < low) { low = v; best = p; } } return V.mad(best, normalAt(field, best, 4e-3), -low); };
    const at = (x, y, lift = 0) => { const q = cam.onto(field, x, y, 0, reach) || far(x, y); return lift ? V.mad(q, normalAt(field, q, 6e-3), lift) : q; };
    const line = (list) => list.map(([x, y, r, lift = 0]) => { const p = at(x, y, lift); return [...p, r * k(p)]; });
    return { at, line, roll: (list, n = 5) => tube(spline(line(list), Math.max(4, (list.length - 1) * n))), lock: (list, o = {}) => waveLock(line(list), (p) => normalAt(field, p, 8e-3), o) };
  };
  /** A cloth through rows of `[x, y, z]` (left to right in the picture, the rows downwards) with its folds as lines of pixels. */
  const cloth = (rows, lines, o = {}) => mantle(net(rows.map((r) => r.map((p) => (p.length > 3 || p.w ? p.w : P(...p)))), { cell: o.cell || 0.012 }), { photo: cam, step: 0.0042, half: 0.009, spread: 0.07, belly: 0.2, rounds: 3, ...o, lines }).field;
  return { P, k, pts, roll, on, cloth };
}

/**
 * The athlete of the horse tamers (`man`, its joints as there), with hands of the right handedness for a figure that looks along +z: its own hands go into the
 * forearms, and `hand.L`/`hand.R` are set at the wrists, `size` times as large.
 */
export function nude(o) {
  const inner = (q) => {
    // the ball of the hidden thumb comes out where the wrist bone of the real one stands
    const h = o.hand[q], m = q === 'L' ? 1 : -1, y = V.norm(V.sub(o.el[q], o.wr[q])), yn = V.norm(h.dir), zn = V.norm(V.mad(h.back, yn, -V.dot(h.back, yn))), x = V.mul(V.cross(yn, zn), m);
    return { dir: y, back: V.cross(V.mul(x, -m), y), kind: { curl: [[2, 2, 2], [2, 2, 2], [2, 2, 2], [2, 2, 2]], spread: [-9, -3, 3, 9], thumb: [[-0.8, 0.6, 0.1], [-0.6, 0.8, 0.1], [-0.4, 0.9, 0.1]] } };
  };
  const m = man({ ...o, hand: { L: inner('L'), R: inner('R') }, head: { ...o.head, face: ellipsoid([0, 0.02, -0.01], [0.068, 0.088, 0.088]), hairField: sphere([0, 0, 0], 0.04) } });
  return add(m.field, ['L', 'R'].map((q) => { const h = o.hand[q]; return [hand(o.wr[q], h.dir, h.back, q === 'L' ? 'R' : 'L', h.kind, o.s * (h.size || 1)).field, 0.014 * o.s]; }));
}

/** A block split from the quarry: `[x0, x1, y0, y1, z0, z1]`, its faces uneven, its edges knocked off. `turn` degrees about the vertical. */
export function block([x0, x1, y0, y1, z0, z1], { turn = 0, tip = 0, rough = 0.012, edge = 0.014, seed = 1 } = {}) {
  const c = [(x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2], h = [(x1 - x0) / 2, (y1 - y0) / 2, (z1 - z0) / 2];
  return displace(box(c, h, edge, M3.euler(tip, turn, 0)), (x, y, z) => rough * (noise3(x * 7 + seed, y * 9, z * 7 - seed) + 0.5 * noise3(x * 19 - seed, y * 21, z * 19) - 0.35), rough * 1.6, 0.03);
}

/** A field cut off flat below `y`. */
export const footed = (f, y) => intersect(f, plane([0, y, 0], [0, -1, 0]), 0.003);

/**
 * An urn lying on its side: `mouth` the middle of its rim, `dir` out of it, `r` the radius of the rim. The rim is a band of eggs, the belly is round.
 */
export function urn({ mouth, dir, r, long = 2.1, belly = 1.12, eggs = 22 }) {
  const d = V.norm(dir), at = (t) => V.mad(mouth, d, -t * r), R = M3.fromAxes(...(() => { const x = V.norm(V.cross([0, 1, 0], d)); return [x, d, V.cross(x, d)]; })()), A = (a, q, t) => V.add(at(t), M3.apply(R, [Math.cos(a) * q * r, 0, Math.sin(a) * q * r]));
  let f = union(0.012, ellipsoid(at(long * 0.62), [r * belly, r * long * 0.52, r * belly], R), cone(at(0.45), at(0.12), r * 0.78, r * 0.86));
  f = add(f, [[torus(at(0.16), r * 0.9, r * 0.17, R), 0.004], [torus(at(0.42), r * 0.83, r * 0.06, R), 0.003]]);
  f = carve(f, [[cone(at(0.8), at(-0.2), r * 0.5, r * 0.74), 0.006]]);
  const eg = []; for (let i = 0; i < eggs; i++) { const a = (i / eggs) * Math.PI * 2; eg.push(ellipsoid(A(a, 1.03, 0.16), [r * 0.13, r * 0.17, r * 0.1], M3.fromAxes(...(() => { const o = V.norm(V.sub(A(a, 1, 0.16), at(0.16))); return [V.cross(d, o), d, o]; })()))); }
  return add(f, [[union(0.0015, ...eg), 0.0025], [union(0.001, ...[0.75, 0.9].map((t) => torus(at(t), r * (belly - 0.02 - 0.06 * (0.9 - t) * 4), r * 0.035, R))), 0.003]]);
}

/**
 * A board (the blade of an oar) drawn on the photograph: its outline `list` in pixels on the plane through `o` square to `n`, `half` as thick. `at(px, py, d)` is
 * the point of the plane at a pixel, `d` in front of it; `bar(list, d)` a roll of `[px, py, radius in pixels]` on it.
 */
export function board(cam, { o, n, half }) {
  const N = V.norm(n), X = V.norm(V.cross([0, 1, 0], N)), Y = V.cross(N, X), at = (px, py, d = 0) => { const { o: e, d: r } = cam.ray(px, py), t = V.dot(V.sub(o, e), N) / V.dot(r, N); return V.mad(V.mad(e, r, t), N, d); };
  const bar = (list, d = 0, seg = 28) => tube(spline(list.map(([x, y, r, e = 0]) => { const p = at(x, y, d + e); return [...p, r * cam.scale(p)]; }), seg));
  const plate = (list, seg = 70) => {
    const pts = spline(list.map(([x, y]) => [x, y, 0, 0]), seg).map(([x, y]) => { const p = V.sub(at(x, y), o); return [V.dot(p, X), V.dot(p, Y)]; }), m = pts.length;
    const field = (x, y, z) => {
      const p = V.sub([x, y, z], o), a = V.dot(p, X), b = V.dot(p, Y), w = Math.abs(V.dot(p, N)) - half; let d = 1e9, inside = false;
      for (let i = 0, j = m - 1; i < m; j = i++) { const [x1, y1] = pts[i], [x2, y2] = pts[j], ex = x2 - x1, ey = y2 - y1, t = Math.max(0, Math.min(1, ((a - x1) * ex + (b - y1) * ey) / (ex * ex + ey * ey || 1e-9))), u = a - x1 - ex * t, v = b - y1 - ey * t; d = Math.min(d, u * u + v * v); if ((y1 > b) !== (y2 > b) && a < ex * (b - y1) / ey + x1) inside = !inside; }
      d = Math.sqrt(d) * (inside ? -1 : 1); const k = Math.max(d, w); return k < 0 ? k : Math.hypot(Math.max(d, 0), Math.max(w, 0));
    };
    const all = pts.flatMap(([a, b]) => [-half, half].map((e) => V.mad(V.add(o, V.add(V.mul(X, a), V.mul(Y, b))), N, e)));
    field.b = [...[0, 1, 2].map((i) => Math.min(...all.map((q) => q[i]))), ...[0, 1, 2].map((i) => Math.max(...all.map((q) => q[i])))]; return field;
  };
  return { at, bar, plate };
}

/** A tress of two strands wound about each other along `list` (points as for `pts`). */
export function tress(S, list, turns, phase = 0) {
  const n = 14 * (list.length - 1), c = spline(S.pts(list), n);
  const strand = (e) => tube(c.map((p, i) => { const d = V.norm(V.sub(c[Math.min(c.length - 1, i + 1)], c[Math.max(0, i - 1)])), x = V.norm([1, 0, 0].map((v, k) => v - d[k] * d[0])), y = V.cross(d, x), a = phase + e * Math.PI + (i / n) * turns * 2 * Math.PI, w = p[3] * 0.42; return [...V.add(p.slice(0, 3), V.add(V.mul(x, w * Math.cos(a)), V.mul(y, w * Math.sin(a)))), p[3] * 0.72]; }));
  return union(0.0022, strand(0), strand(1));
}

/** Long pointed leaves: a lock of two halves with the rib between them. `list` as for `on().lock`. */
export const leaf = (S, list, o = {}) => S.lock(list, { strands: 2, wind: 0.14, k: 0.0014, thin: 0.68, flat: 0.5, ...o });

/**
 * Eyes that hold at ten metres: the ball sunk behind two lids that stand off it, a line cut over the upper one. `f` a face in the frame of the head,
 * `y` the middle of the eyes, `gap` half their distance, `w` half their width, `open` the height of the opening, `lid` its thickness.
 */
export function eyes(f, { y, gap, w = 0.0175, open = 0.0145, lid = 0.0034, tilt = 0, deep = 0.0085, sink = 0.0046, crease = 0.0018 }) {
  const z = (px, py) => { const t = castRay(f, [px, py, 0.3], [0, 0, -1], 0.4); return 0.3 - (t < 0 ? 0.23 : t); }, cuts = [], balls = [], lids = [], lines = [];
  for (const s of [1, -1]) {
    const c = z(s * gap, y), at = (u, v, d) => { const px = s * (gap + u * w), py = y + v + tilt * u; return [px, py, 0.65 * z(px, py) + 0.35 * (c - 0.0035 * u * u) + d]; }, arc = (h, n = 8, ext = 1.04) => Array.from({ length: n + 1 }, (_, i) => { const u = (-1 + 2 * i / n) * ext; return [u, h * Math.max(0, 1 - (u / ext) ** 2) ** 0.8]; });
    cuts.push([ellipsoid([s * gap, y + open * 0.06, c + 0.0035], [w * 0.98, open * 0.52, 0.0035 + deep], M3.rotZ(Math.atan2(s * tilt, w) * 57.3)), 0.0012]);
    balls.push(ellipsoid([s * gap, y + open * 0.04, c - 0.0128 - sink], [w * 0.98, open * 0.92, 0.0128]));
    const up = arc(open * 0.56), lo = arc(-open * 0.44), taper = (u, r) => r * (1 - 0.45 * u * u);
    lids.push(tube(spline(up.map(([u, v]) => [...at(u, v, 0.0004), taper(u, lid)]), 24)), tube(spline(lo.map(([u, v]) => [...at(u, v, -0.0004), taper(u, lid * 0.72)]), 24)));
    lines.push([tube(spline(arc(open * 0.56, 8, 1.1).map(([u, v]) => [...at(u, v + lid * 1.9, 0.0008), taper(u, crease)]), 24)), 0.0022]);
  }
  return add(add(carve(f, [...cuts, ...lines]), balls.map((b) => [b, 0.0006])), lids.map((l) => [l, 0.0014]));
}

/** The face of an old god in the frame of the head: deep eyes under a heavy brow, hollow cheeks, the mouth a little open. The beard is laid over it. */
export function elder(o = {}) {
  let f = visage({ male: 1, age: 0.85, width: 1.0, jaw: 1.0, cheek: 0.001, bone: 0.0048, chin: 0.004, ...o,
    eye: { w: 0.0178, open: 0.0128, lid: 0.0042, fold: 0.0038, deep: 1.2, ball: -0.0016, ...o.eye }, brow: { edge: 0.95, arch: 0.003, deep: 0.0152, out: 0.0062, ...o.brow },
    nose: { root: 0.0155, tip: 0.0285, hump: 0.0022, bridge: 0.0078, ball: 0.0102, wings: 0.0178, ...o.nose }, mouth: { w: 0.0225, upper: 0.006, lower: 0.0105, full: 0.0066, part: 0.004, smile: -0.0014, ...o.mouth } });
  f = add(f, [[ellipsoid([0, 0.03, -0.018], [0.078, 0.094, 0.098]), 0.02], ...[1, -1].map((s) => [ellipsoid([0.074 * s, -0.004, -0.006], [0.008, 0.031, 0.018], M3.euler(-18 * s, 0, 8 * s)), 0.004])]);
  f = eyes(f, { y: o.high?.eye ?? 0.004, gap: o.eye?.gap ?? 0.031, w: o.eye?.w ?? 0.0178, open: o.eye?.open ?? 0.0136, tilt: o.eye?.tilt ?? 0, ...o.lids });
  const M = (o.high?.mouth ?? -0.0655), gape = o.gape ?? 0.0036;
  // the parted lips: a dark slit with the lower lip hanging
  return carve(f, [[tube(spline([[-0.017, M - 0.0015, 0.081, 0.0012], [-0.008, M, 0.0935, gape], [0, M + 0.0004, 0.0965, gape * 1.1], [0.008, M, 0.0935, gape], [0.017, M - 0.0015, 0.081, 0.0012]], 12)), 0.0016]]);
}

/** A face of `portrait` (its kinds and measures) on a skull with ears, for a head that wears hair or a wreath; `gape` parts the lips on a dark slit. */
export function face(kind, o = {}) {
  let f = portrait(kind, o);
  const { wide, high } = f.measures || o, w = (wide?.temple ?? 0.072), M = high?.mouth ?? -0.0655;
  f = add(f, [[ellipsoid([0, 0.03, -0.018], [w + 0.005, 0.094, 0.098]), 0.02], ...[1, -1].map((s) => [ellipsoid([(w + 0.001) * s, -0.004, -0.006], [0.008, 0.031, 0.018], M3.euler(-18 * s, 0, 8 * s)), 0.004])]);
  if (o.eyes) f = eyes(f, o.eyes);
  if (!o.gape) return f;
  const g = o.gape, half = o.gapeWide ?? 0.0165, z = (x) => { const t = castRay(f, [x, M + 0.001, 0.3], [0, 0, -1], 0.4); return t < 0 ? 0.08 : 0.3 - t; };
  return carve(f, [[tube(spline([-1, -0.5, 0, 0.5, 1].map((u) => [u * half, M - 0.001 * u * u, z(u * half) - 0.001, g * (1 - 0.65 * u * u)]), 12)), 0.0016]]);
}

/** Hair or a beard behind and beside what the photograph shows: wavy locks down a cap from one bearing to another. Bearings in degrees from the face, + to her left. */
export function fall(cap, R, at, s, { from, to, n, top, low, r = 0.015, seed = 1, wave = 0.55, lift = 0.35, strands = 3, spread = 0 }) {
  const out = [], W = (p) => V.add(at, M3.apply(R, V.mul(p, s))), D = (p) => M3.apply(R, p);
  for (let i = 0; i < n; i++) {
    const u = n === 1 ? 0.5 : i / (n - 1), a = (from + (to - from) * u) * Math.PI / 180, h = (k) => hash(seed, i, k), path = [];
    for (let j = 0; j <= 5; j++) {
      const t = j / 5, y = top + (low + 0.02 * (h(1) - 0.5) - top) * t, b = a + (spread + 0.1 * Math.sin(t * 6 + 6 * h(2))) * t, d = D([Math.sin(b), 0, Math.cos(b)]), o = W([0, y, -0.01]), q = V.mad(o, d, 0.5), t0 = castRay(cap, q, V.mul(d, -1), 0.7);
      const p = t0 < 0 ? V.mad(o, d, 0.05) : V.mad(q, d, -t0);
      path.push([...V.mad(p, d, r * s * lift), r * s * (1.05 - 0.45 * t * t) * (0.85 + 0.3 * h(3))]);
    }
    out.push(waveLock(path, () => D([Math.sin(a), 0, Math.cos(a)]), { strands, wave, waves: 1.3 + 0.6 * h(4), phase: 6 * h(5), wind: 0.8 }));
  }
  return union(0.002, ...out);
}

export { V, M3, sphere, ellipsoid, cone, torus, box, tube, spline, union, add, carve, displace, intersect, plane, noise3, hash, move };
