/**
 * Mikhail Kutuzov before the Kazan Cathedral, by Boris Orlovsky (1829-1832, set up 1837). In clay, from photographs of the monument from all sides and of
 * Orlovsky's model in the Hermitage.
 *
 * What makes it this monument and no other: a heavy old man in the uniform of a field marshal, with a soldier's mantle worn like a toga: from under the right
 * arm across the breast to the left shoulder, thrown over it, wrapped round the big belly and the legs so that only the left boot steps out; the left arm
 * stretched out before him with the baton, the order to advance; the bare sword lowered in the right hand; French standards and an eagle under his feet.
 *
 * Frame: metres of a man 1.8 high, y = 0 on the bronze slab, +z the way the breast faces, +x his left.
 */
import { V, M3, sphere, ellipsoid as ball, cone, torus, box, union, add, carve, intersect, offset, displace, move, scale, hash, noise3, smoothstep } from '../horse-tamers/lib/sdf.js';
import { photo } from '../garden-statues/lib/photo.js';
import { trunk, arm, frame, wide } from '../garden-statues/lib/body.js';
import { limb, hold } from '../garden-statues/lib/anatomy.js';
import { visage } from '../garden-statues/lib/visage.js';
import { waveLock } from '../garden-statues/lib/hair.js';
import { column, relief, drawFrom, drawRound, hollowed } from '../garden-statues/lib/cloth.js';
import { sheet } from '../horse-tamers/lib/drape.js';
import { snap } from '../horse-tamers/lib/clay.js';
import { net as laid, mantle as draped } from '../garden-statues/lib/mantle.js';
import { RAD, ALL, E, region, onto, roundOf, azimuth, curveOf, collar, stock, epaulette, star, crossOf, boot, baton, staff, eagle, heap } from './lib/general.js';

// the cameras: kutuzov.marks.json, lib/fit.mjs
const K06 = photo({ eye: [1.342, -1.469, 4.025], yaw: 17.35, pitch: -27.24, roll: 0.69, focal: 2115.8, size: [960, 1440] });
const K03 = photo({ eye: [-3.816, -1.695, 4.19], yaw: -56.36, pitch: -30.09, roll: 0.03, focal: 1502.7, size: [960, 638] });
const K04 = photo({ eye: [-1.996, -1.611, 6.036], yaw: -22.95, pitch: -27.26, roll: -0.8, focal: 1757.5, size: [960, 638] });
const K05 = photo({ eye: [3.691, -1.556, -6.809], yaw: 168.45, pitch: -15.18, roll: -1.23, focal: 1153.8, size: [960, 720] });
const K08 = photo({ eye: [5.044, -1.633, -4.082], yaw: 131.23, pitch: -11.57, roll: -0.42, focal: 1304.3, size: [960, 1280] });
const K10 = photo({ eye: [3.416, -1.628, 5.673], yaw: 29.23, pitch: -19.17, roll: 1.65, focal: 3261.7, size: [960, 1280] });
/** The view of a photograph cut to a rectangle of its pixels. */
export const cut = (P, x0, y0, x1, y1) => { const { o, d } = P.ray((x0 + x1) / 2, (y0 + y1) / 2), t = V.dist(o, [0, 0.9, 0]); return { yaw: Math.atan2(-d[0], -d[2]) / RAD, pitch: Math.asin(-d[1]) / RAD, roll: 0, dist: t, target: V.mad(o, d, t), span: (y1 - y0) * t / P.focal, aspect: (x1 - x0) / (y1 - y0) }; };
const about = (yaw, o = {}) => ({ yaw, pitch: o.pitch ?? -14, roll: 0, dist: o.dist || 11, target: o.at || [0.06, 0.93, 0], span: o.span || 2.15, aspect: o.aspect || 0.62 });
export const VIEWS = {
  p06: cut(K06, 290, 100, 680, 1000), p03: cut(K03, 20, 220, 400, 638), p04: cut(K04, 230, 250, 570, 638), p05: cut(K05, 660, 140, 920, 440), p08: cut(K08, 320, 250, 640, 610), h06: cut(K06, 380, 290, 520, 440), h03: cut(K03, 130, 235, 210, 325), h04: cut(K04, 310, 270, 400, 355), b06: cut(K06, 300, 280, 660, 640),
  front: about(-4, { pitch: -4, at: [0.12, 0.9, 0], span: 2.1, aspect: 0.7 }), k06: about(20, { pitch: -24, aspect: 0.6 }), k03: about(-62, { pitch: -16, at: [0, 0.95, 0.25], aspect: 0.86 }), k05: about(205, { pitch: -12, at: [0.1, 0.93, 0.1], aspect: 0.72 }), k08: about(150, { pitch: -12, at: [0.1, 0.93, 0.2], aspect: 0.8 }), left: about(75, { pitch: -10, at: [0.1, 0.93, 0.2], aspect: 0.8 }),
  headk: about(-6, { pitch: 0, at: [0, 1.62, 0], span: 0.42, aspect: 0.8 }), headu: about(16, { pitch: -24, at: [0, 1.62, 0], span: 0.42, aspect: 0.8 }), headr: about(-68, { pitch: -14, at: [0, 1.62, 0], span: 0.42, aspect: 0.8 }), breast: about(-10, { pitch: -10, at: [-0.05, 1.3, 0.1], span: 0.7, aspect: 1 }), hand: about(-60, { pitch: -10, at: [0.4, 1.5, 0.65], span: 0.5, aspect: 1.3 }), feet: about(10, { pitch: 12, at: [0.1, 0.25, 0], span: 0.8, aspect: 1.5 }),
};
export const BOUNDS = [-0.62, -0.24, -0.5, 0.74, 1.86, 1.02];
export const CLOSED = true, FINE = 1.5;

/** The point of the clay under a pixel; a mark just off its edge is moved in towards the axis. */
const under = (P, f, x, y, lift = 0) => { const c = P.project([0.02, 1.2, 0]); for (let i = 0; i < 40; i++) { const p = P.onto(f, x + (c[0] - x) * i / 80, y + (c[1] - y) * i / 80, lift); if (p) return p; } throw new Error(`no clay under the mark ${x}, ${y}`); };

/* ------------------------------------------------------------------------------------------------ the stand */
const knee = { L: [0.185, 0.51, 0.165], R: [-0.09, 0.5, 0.03] }, ankle = { L: [0.232, 0.098, 0.13], R: [-0.095, 0.09, 0.0] };
const sh = { L: [0.195, 1.45, 0.015], R: [-0.213, 1.42, -0.005] }, el = { L: [0.318, 1.415, 0.232], R: [-0.318, 1.135, -0.095] }, wr = { L: [0.412, 1.478, 0.455], R: [-0.352, 0.905, -0.015] };
const AX = [0.03, 0], armDir = V.norm(V.sub(el.L, sh.L));
const HEAD = [-0.013, 1.669, 0.028], HS = 0.97, HR = M3.mul(M3.rotY(30), M3.mul(M3.rotX(-3), M3.rotZ(-1)));

export const FACE = { at: HEAD, R: HR, s: HS, high: { eye: 0.007, mouth: -0.066, chin: -0.114, brow: 0.0265 }, gap: 0.0325 };

function coat() {
  const T = trunk([[0, 0.8, 0.0, 0.18, 0.15, 0.13, 0], [0, 0.92, 0.0, 0.19, 0.19, 0.135, 0], [0, 1.04, 0.0, 0.196, 0.212, 0.13, 0], [0, 1.16, 0.0, 0.198, 0.2, 0.128, 0], [0, 1.28, 0.0, 0.203, 0.168, 0.13, 0], [0, 1.38, -0.004, 0.196, 0.135, 0.122, 0], [-0.004, 1.455, -0.008, 0.15, 0.1, 0.102, 0], [-0.006, 1.505, -0.004, 0.085, 0.076, 0.08, 0], [-0.008, 1.55, 0.004, 0.064, 0.064, 0.064, 0]]);
  const sleeve = (q, front, s) => arm({ sh: sh[q], el: el[q], wr: wr[q], front, s, r: 1.1 }).field;
  const crease = (f, a, b, amp, n, seed) => { const d = V.norm(V.sub(b, a)), L = V.dist(a, b); return displace(f, (x, y, z) => { const t = ((x - a[0]) * d[0] + (y - a[1]) * d[1] + (z - a[2]) * d[2]) / L, g = Math.exp(-(((t - 1) / 0.3) ** 2)) + 0.6 * Math.exp(-(((t - 0.05) / 0.18) ** 2)); return amp * g * Math.sin(t * n * 6.283 + 2.2 * noise3(x * 9 + seed, y * 9, z * 9)); }, amp * 1.4, 0.014); };
  const A = { R: crease(sleeve('R', [0.4, 0.2, 1], 1.12), sh.R, el.R, 0.0034, 3.7, 3), L: crease(sleeve('L', [0, 1, 0], 1.08), sh.L, el.L, 0.003, 3.7, 8) };
  let f = add(T, [[union(0.05, cone([-0.06, 1.44, -0.01], sh.R, 0.07, 0.066), cone([0.06, 1.46, 0], sh.L, 0.07, 0.066)), 0.045], [E([-0.09, 1.36, 0.075], [0.1, 0.085, 0.055]), 0.05], [E([0.085, 1.37, 0.075], [0.1, 0.085, 0.055]), 0.05], [A.R, 0.03], [A.L, 0.03]]);
  return { f, T, A };
}

function dress(F) {
  const C = frame([-0.006, 1.49, 0.055], [0, 1, -0.16], [0.03, 0.1, 1]), parts = [], on = (x, y, r) => [...onto(F.f, C.at(x, y, 0.3), C.z), r];
  parts.push(...collar({ at: [-0.008, 1.49, 0.002], up: [0, 1, 0.1], front: [0.06, 0, 1], r0: 0.081, r1: 0.079, h: 0.106, gap: 27 }), ...stock({ at: [-0.008, 1.5, 0.006], up: [0, 1, 0.12], front: [0.06, 0, 1], r: 0.061, h: 0.07 }));
  parts.push(...epaulette({ at: V.add(sh.R, [-0.012, 0.064, 0]), out: [-1, -0.32, -0.05], up: [0, 1, 0], s: 0.98, drop: -0.016 }));
  // the closed front: an edge and the buttons beside it, orders under the collar and on the breast
  parts.push([limb([[-0.012, -0.03], [-0.014, -0.09], [-0.016, -0.16], [-0.017, -0.24]].map(([x, y]) => on(x, y, 0.0036))), 0.003]);
  for (let i = 0; i < 4; i++) { const p = on(0.004, -0.055 - i * 0.042, 0); parts.push([E(p.slice(0, 3), [0.0095, 0.0095, 0.006]), 0.0015]); }
  parts.push(...crossOf(F.f, on(-0.002, -0.022, 0).slice(0, 3), 0.021), ...star(F.f, on(0.062, -0.07, 0).slice(0, 3), 0.031), ...crossOf(F.f, on(0.045, -0.03, 0).slice(0, 3), 0.015), ...star(F.f, on(-0.075, -0.09, 0).slice(0, 3), 0.026, 20));
  // the broad ribbon over the back from the left side of the neck to the right armpit
  // cuffs of the gloves
  for (const [q, a] of [['R', 0.86], ['L', 0.9]]) { const d = V.norm(V.sub(wr[q], el[q])), p = V.lerp(el[q], wr[q], a), g = displace(cone(V.mad(p, d, -0.045), V.mad(p, d, 0.028), 0.052, 0.04), (x, y, z) => 0.0028 * Math.max(0, noise3(x * 90, y * 90, z * 90)), 0.003, 0.01); parts.push([g, 0.003], [torus(V.mad(p, d, -0.047), 0.0505, 0.0055, M3.alongY(d, [0.3, 0.2, 0.9])), 0.003]); }
  return parts;
}

/** The mantle: a mass round belly and legs, folds drawn on it, cut to its edges, hollow under the hem; the free ends are sheets. */
function mantle(F) {
  const skirt = column([[-0.02, 0.045, -0.05, 0.225, 0.19], [0.25, 0.042, -0.045, 0.24, 0.205], [0.55, 0.035, -0.022, 0.256, 0.23], [0.85, 0.022, 0.004, 0.26, 0.247], [1.05, 0.008, 0.014, 0.25, 0.246], [1.2, 0.0, 0.01, 0.238, 0.215], [1.35, 0.0, -0.008, 0.222, 0.172], [1.48, 0.03, -0.02, 0.16, 0.12]]);
  const over = V.lerp(sh.L, el.L, 0.86), hull = union(0.05, skirt, offset(F.T, 0.02), cone([0.09, 0.9, 0.06], V.add(knee.L, [0, 0.02, 0.0]), 0.135, 0.1), cone([0.05, 1.45, 0], sh.L, 0.09, 0.09), cone(sh.L, over, 0.084, 0.076));
  const at = azimuth(AX), r = drawRound(hull, 0, AX[0], AX[1]), by = (P) => Object.assign((x, y) => P.onto(hull, x, y), { field: hull }), p5 = by(K05), W = 0.034;
  const fold = (draw, pts, w, h, sharp = 0.5, ends = [0.35, 0.5]) => ({ draw, sharp, knots: pts.map(([x, y, k = 1], i) => { const e = i === 0 ? ends[0] : i === pts.length - 1 ? ends[1] : 1; return [x, y, w * (0.6 + 0.4 * e), w * (0.6 + 0.4 * e), h * e * k]; }) });
  const strokes = [
    // the back under the cape: three broad tubes and a deep hollow
    fold(p5, [[801, 262], [801, 340], [800, 404]], 0.055, 0.045, 0.35, [0.5, 1]), fold(p5, [[822, 268], [827, 345], [828, 404]], 0.045, 0.036, 0.4, [0.5, 1]), fold(p5, [[846, 285], [853, 350], [856, 404]], 0.045, 0.034, 0.4, [0.5, 1]),
    fold(p5, [[786, 262], [789, 345], [788, 400]], 0.03, -0.024, 0.3, [0.5, 1]), fold(p5, [[770, 262], [776, 345], [782, 392]], 0.035, 0.036, 0.4, [0.6, 1]), fold(p5, [[812, 266], [814, 345], [814, 404]], 0.022, -0.016, 0.3, [0.4, 1]), fold(p5, [[836, 275], [840, 350], [842, 404]], 0.02, -0.014, 0.3, [0.4, 1]),
  ];
  // the right side and the back: folds that hang to the ground, uneven, some die out
  for (const i of [5, 6, 7, 11, 12, 13, 14]) {
    const a = -62 - i * 15.4 + 4 * (hash(i, 1) - 0.5) * 2, top = 1.12 + 0.1 * hash(i, 2), w = 0.03 + 0.014 * hash(i, 3), h = 0.024 + 0.022 * hash(i, 4), b = a + (hash(i, 5) - 0.5) * 9;
    strokes.push({ draw: r, sharp: 0.45, knots: [[a - 3, top, 0.02, 0.02, 0.004], [a, top - 0.28, w, w, h * 0.7], [b, 0.5, w, w, h], [b + 2, 0.02, w * 1.1, w * 1.1, h * 1.15]] });
  }
  const topF = (x) => 1.408 + 0.74 * x - 0.03 * Math.sin(Math.min(1, Math.max(0, (x + 0.2) / 0.4)) * Math.PI), topB = (x) => 1.47 + 0.95 * x;
  const hem = curveOf([[-180, 0.02], [-60, 0.015], [-20, 0.02], [-2, 0.035], [8, 0.08], [15, 0.22], [22, 0.42], [30, 0.56], [40, 0.63], [48, 0.61], [58, 0.5], [70, 0.36], [88, 0.24], [112, 0.12], [145, 0.03], [180, 0.02]]);
  // under the cloth of the front the lining ends sooner than the cloth; `steep` keeps the field a distance where the edge climbs almost upright beside the leg
  const open = (a) => a > 60 ? hem(a) : Math.max(hem(a), 0.66 * smoothstep(-66, -50, a) * smoothstep(62, 52, a)), steep = (a) => 0.85 / Math.hypot(1, (open(a + 1.5) - open(a - 1.5)) / 3 / (0.24 * RAD));
  const edge = (x, y, z) => { const k = smoothstep(0.05, -0.05, z), t = topF(x) * (1 - k) + topB(x) * k, d = V.dot(V.sub([x, y, z], sh.L), armDir), free = smoothstep(0.12, 0.2, x + 0.3 * Math.max(0, z)); return Math.max((y - t) * 0.72 - free * 0.6, (open(at(x, z)) - y) * steep(at(x, z)), x > 0.1 && y > 1.2 ? d - 0.215 : -1); };
  let m = intersect(relief(hull, strokes), region(edge), 0.008);
  m = hollowed(m, 0.022, region((x, y, z) => (y - 0.05 - Math.max(0.6, hem(at(x, z)))) * 0.8), 0.006);
  const list = [];
  // the edge over the back, from the shoulder to the right armpit
  list.push([limb([[0.13, 1.545, -0.02], [0.05, 1.525, -0.085], [-0.06, 1.42, -0.135], [-0.16, 1.315, -0.12], [-0.215, 1.265, -0.05]].map((p, i) => [...snap(offset(hull, 0.004), p), 0.027 - 0.002 * i])), 0.006]);
  list.push([limb([[0.12, 1.5, -0.075], [0.04, 1.44, -0.14], [-0.07, 1.33, -0.16], [-0.17, 1.235, -0.13], [-0.225, 1.19, -0.05]].map((p, i) => [...snap(offset(hull, 0.001), p), 0.02 - 0.002 * i])), 0.01]);

  const ridge = (q) => 1 - Math.abs(2 * (q - Math.floor(q)) - 1) ** 1.5, guard = union(0.02, offset(F.T, 0.035), hull);
  const pleat = (n, amp, seed, slant = 0) => (u, v) => { const q = u * n + 0.22 * Math.sin(v * 3 + seed) + 0.18 * Math.sin(u * 7 + seed * 2) + slant * v, k = Math.floor(q); return amp * (0.65 + 0.7 * hash(k, seed)) * (0.08 + 0.92 * smoothstep(0, 0.4, v)) * (ridge(q) - 0.45); };
  const net = (rows, n = 10) => Array.from({ length: n + 1 }, (_, j) => { const q = j / n * (rows.length - 1), a = Math.min(rows.length - 2, Math.floor(q)), t = q - a, R = (k) => rows[Math.max(0, Math.min(rows.length - 1, k))]; return rows[0].map((_p, i) => [0, 1, 2].map((c) => { const [A, B, C, D] = [R(a - 1)[i][c], R(a)[i][c], R(a + 1)[i][c], R(a + 2)[i][c]]; return 0.5 * (2 * B + (C - A) * t + (2 * A - 5 * B + 4 * C - D) * t * t + (3 * B - A - 3 * C + D) * t * t * t); })); });
  // The cloth itself, one piece from under the right arm over the belly and both legs [k04, k06]: it is held at the left shoulder, and from there the folds run
  // down in long narrow rolls with broad smooth cloth between them: the upper ones to the right armpit, the next in the shape of a J round the belly to the
  // right hip, the last steeply past the hem to the right foot. The front edge climbs over the left knee; from there down the leg is free.
  const skin = roundOf(hull, AX), brim = curveOf([[-128, 1.27], [-90, 1.225], [-60, 1.25], [-30, 1.325], [0, 1.415], [30, 1.505], [54, 1.535]]), roll = (points, h, up = [0, -1], cam = K04) => ({ lap: points, h, up, in: cam, ends: [0.05, 0.03] });
  const rows = Array.from({ length: 15 }, (_, j) => Array.from({ length: 19 }, (_, i) => { const a = -128 + 182 * i / 18, t = j / 14, y = brim(a) + (hem(a) - 0.004 - brim(a)) * t, p = skin(a, y), d = [Math.sin(a * RAD), 0, Math.cos(a * RAD)]; return V.mad(p, d, 0.013 + 0.012 * smoothstep(0.75, 1, t)); }));
  const cloth = draped(laid(rows, { cell: 0.012 }), { photo: K04, half: 0.0062, step: 0.0042, spread: 0.075, belly: 0.2, close: 0.008, against: hull, lines: [
    roll([[290.7, 401.3], [300.4, 396.1], [322.8, 372.2], [360.0, 360.7], [397.3, 351.3], [426.3, 348.4]], [0.014, 0.024, 0.026, 0.024, 0.02]),
    roll([[288.9, 416.5], [298.6, 408.3], [319.0, 386.0], [356.3, 374.8], [397.3, 363.6], [429.3, 355.4]], [0.012, 0.02, 0.022, 0.016]),
    roll([[292.2, 428.5], [303.4, 419.5], [330.2, 403.5], [363.8, 394.6], [397.3, 380.4], [427.1, 364.0]], [0.01, 0.018, 0.022, 0.016]),
    roll([[302.3, 410.2], [317.2, 411.0], [356.3, 413.9], [386.1, 408.3], [408.5, 391.6], [428.6, 371.1]], [0.008, 0.013, 0.02, 0.016]),
    roll([[296.7, 438.2], [322.8, 429.6], [356.3, 426.6], [382.4, 419.2], [404.7, 403.5], [423.4, 381.1]], [0.007, 0.012, 0.015, 0.013]),
    roll([[287.0, 456.4], [296.7, 466.1], [319.0, 480.3], [348.9, 477.3], [374.9, 454.9], [397.3, 425.1], [415.9, 395.3], [428.6, 374.8]], [0.014, 0.02, 0.02, 0.016]),
    roll([[286.3, 481.0], [295.9, 492.2], [322.8, 507.1], [352.6, 503.4], [378.7, 478.0], [404.7, 438.2], [421.9, 399.0]], [0.013, 0.02, 0.022, 0.016]),
    roll([[284.0, 507.1], [296.7, 523.8], [322.8, 525.7], [348.9, 515.3], [371.2, 492.2], [393.6, 458.6], [412.2, 425.1]], [0.01, 0.012, 0.012, 0.008]),
    roll([[284.0, 500.0], [293.0, 512.7], [315.3, 536.1], [337.7, 538.7], [363.8, 519.0], [386.1, 488.5], [408.5, 445.6], [424.9, 406.5]], [0.014, 0.024, 0.026, 0.018]),
// the long ones, from the front photograph: from the shoulder down before the thighs to the right foot and to the edge above the left knee
    roll([[473.3, 484.6], [442.8, 535.5], [404.6, 599.1], [372.7, 659.6], [347.3, 716.9], [334.6, 748.7]], [0.01, 0.018, 0.022, 0.024, 0.022], [1, 0], K06),
    roll([[484.8, 497.3], [456.8, 560.9], [423.7, 631.0], [388.7, 704.2], [358.7, 774.2], [339.6, 821.9]], [0.01, 0.02, 0.026, 0.028, 0.026], [1, 0], K06),
    roll([[491.1, 510.0], [469.5, 580.0], [440.2, 650.1], [412.2, 720.1], [388.0, 796.5], [374.0, 872.8], [368.9, 944.1]], [0.01, 0.02, 0.028, 0.032, 0.034, 0.032], [1, 0], K06),
    roll([[497.5, 516.4], [486.1, 580.0], [467.0, 650.1], [446.6, 707.3], [427.5, 758.3], [412.2, 796.5]], [0.008, 0.016, 0.022, 0.024, 0.018], [1, 0], K06),
    roll([[405.8, 828.3], [393.1, 879.2], [385.5, 944.1]], [0.01, 0.02, 0.022], [1, 0], K06),
    roll([[350.5, 828.3], [346.0, 885.6], [344.1, 942.9]], [0.008, 0.018, 0.02], [1, 0], K06),
    // the right side: it hangs from the hip to the slab
    { lap: [{ u: 0.050, v: 0.20 }, { u: 0.062, v: 0.62 }, { u: 0.052, v: 1 }], h: [0.008, 0.02, 0.026], up: [1, 0], ends: [0.08, 0] },
    { lap: [{ u: 0.130, v: 0.30 }, { u: 0.150, v: 0.62 }, { u: 0.142, v: 1 }], h: [0.008, 0.02, 0.026], up: [1, 0], ends: [0.08, 0] },
    { lap: [{ u: 0.215, v: 0.36 }, { u: 0.235, v: 0.62 }, { u: 0.240, v: 1 }], h: [0.008, 0.02, 0.026], up: [1, 0], ends: [0.08, 0] }] });
  list.push([cloth.field, 0.004]);
  // over the arm: it hangs outside to the hip, a corner of it lowest; behind, the hem climbs to the shoulder blade in a zigzag
  list.push([sheet(net([
    [[0.318, 1.482, 0.215], [0.282, 1.512, 0.15], [0.245, 1.53, 0.08], [0.2, 1.535, 0.0], [0.145, 1.54, -0.055], [0.09, 1.545, -0.08]],
    [[0.4, 1.34, 0.225], [0.376, 1.32, 0.14], [0.346, 1.31, 0.05], [0.3, 1.33, -0.045], [0.225, 1.37, -0.115], [0.14, 1.42, -0.145]],
    [[0.43, 1.12, 0.2], [0.41, 1.1, 0.12], [0.38, 1.11, 0.025], [0.33, 1.17, -0.075], [0.25, 1.26, -0.15], [0.165, 1.34, -0.175]],
    [[0.47, 0.88, 0.14], [0.425, 0.91, 0.09], [0.395, 0.94, 0.0], [0.345, 1.04, -0.095], [0.265, 1.17, -0.17], [0.185, 1.28, -0.19]]]), { nu: 100, nv: 80, thick: 0.012, body: guard, gap: 0.004, side: -1, hem: 1.35, fold: pleat(5.6, 0.045, 3) }), 0.006]);
  // before the left hip: the end that falls from the shoulder, its edge waves down to the knee
  list.push([sheet(net([
    [[0.205, 1.44, 0.144], [0.222, 1.446, 0.143], [0.24, 1.448, 0.146], [0.256, 1.444, 0.156], [0.27, 1.432, 0.172]],
    [[0.206, 1.2, 0.216], [0.232, 1.2, 0.208], [0.26, 1.2, 0.196], [0.288, 1.2, 0.178], [0.31, 1.2, 0.15]],
    [[0.2, 0.93, 0.262], [0.236, 0.945, 0.25], [0.272, 0.965, 0.23], [0.306, 1.0, 0.196], [0.332, 1.04, 0.15]],
    [[0.18, 0.64, 0.3], [0.225, 0.69, 0.29], [0.272, 0.76, 0.262], [0.316, 0.85, 0.212], [0.342, 0.94, 0.15]]]), { nu: 110, nv: 100, thick: 0.0105, body: guard, gap: 0.002, side: -1, hem: 1.3, fold: (u, v) => { const q = u * 3.1 - 0.35 * v + 0.12 * Math.sin(v * 5 + u * 3), k = Math.floor(q); return (0.006 + 0.06 * smoothstep(0.05, 0.9, v) * smoothstep(0.1, 0.7, u)) * (0.75 + 0.5 * hash(k, 6)) * (ridge(q) - 0.45); } }), 0.006]);
  // his left side: the mantle falls from the hip behind the left leg, its front edge climbs in a zigzag
  list.push([sheet(net([
    [[0.262, 1.0, 0.17], [0.29, 1.0, 0.1], [0.297, 1.0, 0.02], [0.28, 1.0, -0.07], [0.23, 1.0, -0.15]],
    [[0.285, 0.7, 0.15], [0.315, 0.68, 0.08], [0.32, 0.66, 0.0], [0.295, 0.64, -0.09], [0.23, 0.62, -0.17]],
    [[0.29, 0.45, 0.13], [0.325, 0.38, 0.06], [0.325, 0.32, -0.02], [0.295, 0.27, -0.11], [0.225, 0.22, -0.19]],
    [[0.285, 0.36, 0.12], [0.32, 0.27, 0.05], [0.32, 0.18, -0.03], [0.285, 0.1, -0.12], [0.215, 0.03, -0.2]]]), { nu: 100, nv: 90, thick: 0.013, body: hull, gap: 0.004, side: -1, hem: 1.4, fold: pleat(3.8, 0.07, 5) }), 0.006]);
  const b5 = (list, zs) => list.map(([x, y], i) => K05.atZ(x, y, zs[i]));
  // the end thrown over the shoulder: it hangs down the back in three deep tubes, the hem steps down to the right hip
  list.push([sheet(net([
    [[0.17, 1.545, -0.01], [0.145, 1.553, -0.03], [0.12, 1.555, -0.05], [0.09, 1.552, -0.07], [0.06, 1.545, -0.085]],
    b5([[773, 240], [785, 240], [798, 240], [811, 240], [822, 242]], [-0.19, -0.215, -0.225, -0.225, -0.21]), b5([[773, 268], [789, 270], [806, 272], [823, 276], [838, 282]], [-0.215, -0.25, -0.265, -0.255, -0.22]),
    b5([[775, 285], [793, 287], [813, 291], [834, 302], [853, 330]], [-0.23, -0.27, -0.285, -0.265, -0.2])]), { nu: 100, nv: 80, thick: 0.013, body: guard, gap: 0.004, side: -1, hem: 1.4, fold: pleat(3.3, 0.07, 11) }), 0.006]);
  return { m, list };
}

/* ------------------------------------------------------------------------------------------------ the head: broad and fleshy, one eye was blind */
function headClay() {
  let f = visage({ high: { crown: 0.124, brow: 0.0265, eye: 0.007, nose: -0.0445, mouth: -0.066, chin: -0.114 }, width: 0.97, jaw: 0.99, taper: 1.12, cheek: 0.0076, bone: 0.0024, chin: 0.0048, under: 0.013, male: 1, age: 0.5, eye: { gap: 0.0325, w: 0.0182, open: 0.0132, lid: 0.0032, fold: 0.0026, deep: 1.4, pupil: 0.0036, tilt: -0.001 }, brow: { edge: 0.8, arch: 0.0036, deep: 0.0132, out: 0.0066 }, nose: { root: 0.0145, tip: 0.031, hump: 0.0034, bridge: 0.0082, ball: 0.0117, wings: 0.0193 }, mouth: { w: 0.0238, upper: 0.0078, lower: 0.0096, full: 0.0058, smile: -0.0003, part: 0.0022 } });
  // jowls and the roll under the chin
  f = add(f, [[E([0.034, -0.08, 0.04], [0.019, 0.023, 0.027]), 0.034], [E([-0.034, -0.08, 0.04], [0.019, 0.023, 0.027]), 0.034], [E([0, -0.111, 0.036], [0.042, 0.017, 0.034]), 0.024], [E([0, 0.03, -0.028], [0.08, 0.095, 0.097]), 0.02], [limb([[0, -0.05, -0.03, 0.066], [0, -0.11, -0.03, 0.064], [0, -0.16, -0.035, 0.064]]), 0.03]]);
  const parts = [];
  for (const s of [-1, 1]) parts.push([E([0.0815 * s, -0.008, -0.008], [0.0075, 0.027, 0.0155], M3.rotX(-12)), 0.006], [torus([0.088 * s, -0.003, -0.01], 0.0145, 0.0038, M3.mul(M3.rotX(-12), M3.rotZ(90))), 0.003]);
  // hair: thin on the crown, brushed forward and up from the brow, thick waves over the ears to the nape
  const K = [0, 0.03, -0.022], R = [0.0865, 0.1035, 0.102], skin = (a, e, o = 0) => { const d = [Math.sin(a) * Math.cos(e), Math.sin(e), Math.cos(a) * Math.cos(e)]; return [K[0] + d[0] * (R[0] + o), K[1] + d[1] * (R[1] + o), K[2] + d[2] * (R[2] + o)]; };
  let n = 0;
  const lock = (a, e, da, de, r, up = 0, wave = 0.22) => { const seed = n++, p = [0, 0.3, 0.65, 1].map((t) => [...skin((a + da * t) * RAD, (e + de * t) * RAD, up * (1 - t) + 0.003 + 0.007 * Math.sin(t * 2.6)), r * [0.75, 1, 0.92, 0.35][Math.round(t * 3)]]); parts.push([waveLock(p, (q) => { void q; const m = p[2]; return V.norm([m[0] / R[0], (m[1] - K[1]) / R[1], (m[2] - K[2]) / R[2]]); }, { strands: 4, wave, waves: 1.5, phase: seed * 1.9, flat: 0.55 }), 0.003]); };
  for (let i = 0; i < 12; i++) { const a = -61 + i * 11; lock(a, 40 + 8 * Math.cos(a * RAD * 1.5) + 2.5 * Math.sin(i * 2.7), 6 * Math.sin(i * 2.1) + a * 0.12, 34, 0.0122, 0.004, 0.24); }          // brushed up and back from the brow
  for (let row = 0; row < 3; row++) for (let i = 0; i < 13; i++) lock(-172 + i * 27.7 + row * 12, 84 - row * 19, 12, -28, 0.0138, 0, 0.27);                                                      // the crown
  for (const s of [-1, 1]) for (let row = 0; row < 6; row++) for (let i = 0; i < 5; i++) lock(s * (57 + row * 4 + i * 24 + 9 * (row % 2)), 44 - row * 13 - (i > 1 ? 4 : 0) + 3 * hash(i, row + 9), s * 32, -13 - 9 * hash(i, row), 0.0134, 0, 0.27);     // the sides, swept back over the ears
  for (let i = 0; i < 9; i++) lock(-150 + i * 37, -30, 10, -22, 0.0145);                                                                                                                   // the nape
  return add(f, parts);
}

/* ------------------------------------------------------------------------------------------------ what he holds and stands on */
const SWORD = { hilt: [-0.366, 0.835, 0.025], tip: [-0.3, 0.045, 0.285] };
function hands() {
  const parts = [], d = V.norm(V.sub(SWORD.hilt, SWORD.tip)), grip = V.mad(SWORD.hilt, d, 0.0);
  parts.push([hold({ wrist: wr.R, at: grip, dir: V.mul(d, 1), r: 0.0145, side: -1, back: [-0.75, 0.25, -0.5], s: 1.08, fat: 1.12 }).field, 0.006]);
  // the hilt: grip, pommel, bow of the guard over the fingers, a small shell
  parts.push([limb([[...V.mad(grip, d, -0.055), 0.0125], [...grip, 0.0145], [...V.mad(grip, d, 0.058), 0.0125]]), 0.003], [sphere(V.mad(grip, d, 0.068), 0.0175), 0.003], [E(V.mad(grip, d, -0.06), [0.034, 0.006, 0.044], M3.alongY(d, [0, 0, 1])), 0.003]);
  const o = V.norm(V.sub([0.35, 0.1, 0.9], V.mul(d, V.dot([0.35, 0.1, 0.9], d))));
  parts.push([limb([[...V.mad(grip, d, 0.066), 0.0055], [...V.add(V.mad(grip, d, 0.055), V.mul(o, 0.04)), 0.0055], [...V.add(V.mad(grip, d, 0.0), V.mul(o, 0.056)), 0.0055], [...V.add(V.mad(grip, d, -0.045), V.mul(o, 0.045)), 0.0055], [...V.mad(grip, d, -0.058), 0.006]]), 0.003]);
  const a = [0.443, 1.489, 0.475], b = [0.532, 1.578, 0.802], q = V.norm(V.sub(b, a)), g = V.mad(a, q, 0.045);
  parts.push([hold({ wrist: wr.L, at: g, dir: q, r: 0.021, side: 1, back: [0.35, 0.75, -0.55], s: 1.08, fat: 1.12 }).field, 0.006], [baton(V.mad(a, q, -0.045), b, 0.0205), 0.003]);
  return parts;
}
/** The blade by itself is thin: a flat bar here, for the cast is seen from far below. */
function sword() { const d = V.norm(V.sub(SWORD.tip, SWORD.hilt)), a = V.mad(SWORD.hilt, d, 0.06), side = V.norm(V.cross(d, [1, 0, 0.1])), R = M3.fromAxes(V.cross(d, side), d, side), L = V.dist(a, SWORD.tip); return box(V.mad(a, d, L / 2), [0.0058, L / 2, 0.0145], 0.004, R); }

function trophies() {
  const Y = 0.012, parts = [];
  // two staffs, the cloth of the standards crumpled between them and hanging over the edge at his left, the eagle
  parts.push([staff([-0.42, 0.018, -0.2], [0.48, 0.028, 0.06]), 0.003], [staff([-0.05, 0.02, -0.3], [0.52, 0.045, 0.22]), 0.003], [staff([-0.44, 0.02, -0.02], [-0.02, 0.016, -0.2], 0.012), 0.003]);
  parts.push([heap([[[0.1, Y, -0.12, 0.034], [0.2, Y + 0.012, -0.06, 0.04], [0.31, Y + 0.018, -0.03, 0.036], [0.42, Y + 0.012, 0.0, 0.034]], [[0.12, Y, -0.04, 0.026], [0.24, Y + 0.012, 0.02, 0.031], [0.35, Y + 0.016, 0.05, 0.03], [0.46, Y, 0.1, 0.028]], [[0.1, Y, 0.08, 0.018], [0.0, Y + 0.004, 0.16, 0.026], [-0.05, Y, 0.21, 0.022], [0.03, Y, 0.25, 0.018], [0.12, Y, 0.25, 0.014]], [[-0.02, Y - 0.004, 0.08, 0.03], [0.1, Y, 0.0, 0.032], [0.2, Y, -0.12, 0.03]]], 0.02), 0.012]);
  parts.push([eagle([0.415, 0.062, 0.125], M3.mul(M3.rotY(66), M3.mul(M3.rotX(82), M3.rotZ(0))), 0.95), 0.008]);
  // the cloth of a standard, hung over the edge of the slab at his left
  const lie = box([0.02, -0.12, -0.01], [0.47, 0.125, 0.37], 0.01);
  parts.push([sheet([[[0.13, 0.03, 0.2], [0.12, 0.035, 0.1], [0.12, 0.03, 0.0], [0.13, 0.03, -0.1]], [[0.28, 0.035, 0.24], [0.27, 0.04, 0.11], [0.27, 0.04, -0.01], [0.28, 0.035, -0.13]], [[0.42, 0.035, 0.27], [0.43, 0.045, 0.13], [0.43, 0.04, 0.0], [0.42, 0.035, -0.14]], [[0.5, 0.0, 0.28], [0.515, 0.0, 0.14], [0.515, 0.0, 0.0], [0.5, 0.0, -0.12]], [[0.51, -0.09, 0.27], [0.52, -0.13, 0.13], [0.52, -0.1, 0.0], [0.505, -0.07, -0.09]], [[0.51, -0.15, 0.25], [0.525, -0.21, 0.12], [0.52, -0.16, 0.0], [0.505, -0.11, -0.07]]],
    { nu: 90, nv: 90, thick: 0.011, body: lie, gap: 0.008, side: -1, hem: 1.4, fold: (u, v) => 0.026 * Math.sin(u * 15 + 2.4 * Math.sin(v * 5 + u * 3)) * (0.5 + 0.5 * v) + 0.012 * Math.sin(v * 17 + u * 8) }), 0.004]);
  // the slab they lie on, thin: the bronze plinth is a box of the model
  parts.push([box([0.02, -0.02, -0.01], [0.46, 0.024, 0.36], 0.004), 0.006]);
  return parts;
}

export function build({ parts: only } = {}) {
  const head = move(scale(headClay(), HS), HR, HEAD);
  if (only === 'head') return add(head, [[E([0, 1.45, 0], [0.1, 0.06, 0.08]), 0.05]]);
  const F = coat(), M = mantle(F);
  let f = add(F.f, dress(F));
  f = add(f, [[head, 0.006], [M.m, 0.004], ...M.list, ...hands(), [sword(), 0.002]]);
  f = add(f, [[boot({ knee: knee.L, ankle: ankle.L, toe: [0.32, 0, 1], s: 1.06, seed: 2, ground: 0.0 }), 0.01], [boot({ knee: knee.R, ankle: ankle.R, toe: [-0.3, 0, 1], s: 1.06, seed: 5 }), 0.01], [cone([0.13, 0.85, 0.07], V.add(knee.L, [0, 0.03, 0]), 0.09, 0.063), 0.02], ...trophies()]);
  void V; void ball; void wide; void carve; void ALL; void roundOf;
  return f;
}
