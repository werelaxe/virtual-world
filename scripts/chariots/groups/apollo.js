/** The quadriga of Apollo on the attic of the Alexandrinsky Theatre in clay (S. Pimenov, 1831-1832), the two statues of its front and the relief of the attic. */
import { union, add } from '../../horse-tamers/lib/sdf.js';
import { waved } from '../../horse-tamers/lib/man.js';
import { headstall } from '../../horse-tamers/lib/tack.js';
import { steed, fallen, heavyTail, yoke, forelock } from '../lib/steed.js';
import { soldier, hanging, across, limb, V, M3, move, scale, sphere, ellipsoid, sheet, folds, skirt, pleats, box, spline, hash, smoothstep } from '../lib/soldier.js';
import { wreath, lady, laurel } from '../lib/lady.js';
import { currus, lyre } from '../lib/parts.js';
import { flyer } from '../lib/arms.js';

export const H = 2.65, APOLLO = 4.1, CAR = { z: -2.25, floor: 2.5, rider: 0.45 };
const HEFT = { fore: 1.1, hind: 1.24, quarter: 1.26, hoof: 1.05 };
const BUILD = { base: 'parade', neckThick: 1.2, neckLen: 1.1, crest: 0.025, barrel: 1.2, belly: 0.025, chest: 1.06, quarters: 1.36, bone: 1.2, hoof: 1.38, legs: 0.97, head: 1.21, muscle: 1.3 };
const REAR = { base: 'prance', arch: 8, drop: 0.18, neck: 13 };
const HORSES = {
  // as they stand on the left of the group (+x); the right ones are their mirror images
  inner: { pose: { ...REAR, pitch: 28, FL: [84, 24, null], FR: [74, 14, null], HL: { z: 0.03, tilt: 14 }, HR: { z: 0.09, tilt: 16 }, head: 6, turn: 4 }, look: -4, open: 10, splay: { L: [31, 3], R: [-12, 0] } },
  outer: { pose: { ...REAR, pitch: 29, FL: [86, 22, null], FR: [78, 18, null], HL: { z: 0.08, tilt: 16 }, HR: { z: -0.04, tilt: 14 }, arch: 12, head: 8, turn: 24 }, look: 20, open: 10, splay: { L: [9, 0], R: [-6, 0] } },
};
export const STAGE = [
  { part: 'edge', at: [0, 0, 0] },
  { part: 'car', at: [0, 0, CAR.z] }, { part: 'apollo', at: [0, CAR.floor, CAR.z + CAR.rider] },
  { part: 'inner', at: [1.32, 0, 0], yaw: 8 }, { part: 'inner', at: [-1.32, 0, 0], yaw: -8, mirror: true },
  { part: 'outer', at: [3.25, 0, -0.35], yaw: 33 }, { part: 'outer', at: [-3.25, 0, -0.35], yaw: -33, mirror: true },
];
export const TONE = '0.62,0.72,0.66';
export const VIEWS = { photo: { target: [0, 2.79, 0], yaw: 0, pitch: -31, dist: 51.6, span: 4.86, size: [1280, 632], light: [-0.4, 0.8, 0.5], sky: 0.9, key: 1.2 } };

export function build({ part = 'outer' } = {}) {
  const own = { car: () => currus({ floor: CAR.floor, low: 1.52, rim: 3.27, tip: 3.12, wheel: 1.36, track: 1.7, axle: -0.62 }), apollo, youth, erato, glory }[part];
  if (own) return own();
  if (part === 'edge') return box([0, -0.5, -2.55], [6.5, 0.5, 2.9], 0.02);
  const q = HORSES[part], a = steed({ h: H, build: BUILD, muscle: 0.95, heft: HEFT, wide: [0.03, 0.14], ears: { L: [0.16, 1, 0.12], R: [-0.16, 1, 0.12], len: 0.18 }, ...q }), h = a.h;
  const y = yoke(h, a.body, { w: 0.115, t: 0.012, band: false, boss: 0, ring: false, chased: 1.35, apron: 1 }), tack = headstall(h, { nose: true, brow: true });
  return union(0.004, add(a.body, [[fallen(h, { side: -1, len: 0.3, w: 0.036, n: 26, fly: 0.35 }), 0.012], [forelock(h, { len: 1.15 }), 0.01], [heavyTail(h), 0.03]]), y.field, tack.field);
}

/** Apollo: nude, the mantle over both shoulders falls from the arm that holds out the wreath and is gathered at the thigh; the lyre stands on his left forearm. */
export function apollo() {
  const topknot = (() => { const list = []; for (let i = 0; i < 9; i++) { const a = i * 0.7, r = 0.032 + 0.006 * (i % 3); list.push(limb([[Math.sin(a) * 0.016, 0.115, 0.04 + Math.cos(a) * 0.014, 0.017], [Math.sin(a) * r * 1.4, 0.158 + 0.016 * (i % 2), 0.04 + Math.cos(a) * r, 0.019], [Math.sin(a + 0.8) * r * 1.8, 0.146, 0.04 + Math.cos(a + 0.8) * r * 1.4, 0.011]])); } return union(0.003, ...list); })();
  const band = limb(Array.from({ length: 25 }, (_, i) => { const a = i * 15 * Math.PI / 180; return [Math.sin(a) * 0.09, 0.066 + 0.012 * Math.cos(a), Math.cos(a) * 0.106 - 0.008, 0.008]; }));
  const m = soldier({
    pelvis: [-0.035, 0.915, 0], turn: 4, twist: -8, lean: [0.045, -0.005], girth: 2.5,
    legs: { R: { ankle: [-0.1, 0.075, 0.0], front: [-0.28, 0, 1] }, L: { ankle: [0.12, 0.09, -0.12], front: [0.3, 0, 1], bend: 10 } },
    arms: { R: { at: [-0.46, 1.27, 0.38], dir: [-0.5, 0.45, 0.75], back: [-0.3, -0.9, 0.3], hint: [-0.5, -1, 0], kind: 'rest', lift: 0.03 }, L: { at: [0.35, 0.99, 0.2], dir: [0.05, 0.0, 1], back: [0.85, -0.5, 0], hint: [0.4, -0.6, -1], kind: 'rest' } },
    head: { yaw: -10, pitch: -5, roll: -3, helmet: union(0.003, waved({ seed: 11, thick: 5.5, amp: 0.007, pitch: 0.026, wave: 0.016, loose: 60, wind: [0, -0.8, -0.5], len: 0.1, r: 0.0125 }), topknot, band), features: { brow: 0.45, cheek: 0.75, lidU: 22, lidL: 13 } },
  });
  let f = m.field;
  // the mantle: across the breast, over the right arm down to the knee
  const a = V.lerp(m.sh.R, m.neck, 0.5), T = [[0, 0.0], [0.3, 0.05], [0.62, 0.05], [1, 0.04]].map(([t, u]) => V.add(t < 0.4 ? V.lerp(a, m.sh.R, t * 1.6) : V.lerp(m.sh.R, V.lerp(m.el.R, m.wr.R, 0.55), (t - 0.35) / 0.65), [0, 0.055 + u * 0.3, 0]));
  const back = hanging(T, [[-0.03, 0.4, -0.2], [-0.12, 0.38, -0.25], [-0.23, 0.54, -0.18], [-0.38, 0.88, 0.04]], { n: 6, amp: 0.05, seed: 6, start: 0.45, mid: T.map((p) => [p[0], p[1] - 0.06, p[2] - 0.15]) });
  const front = hanging(T.slice(1), [[-0.25, 0.98, 0.08], [-0.34, 0.82, 0.15], [-0.42, 0.9, 0.26]], { n: 4.6, amp: 0.044, seed: 2, side: -1, start: 0.5, mid: T.slice(1).map((p) => [p[0], p[1] + 0.02, p[2] + 0.1]) });
  f = add(f, [[across(m, { from: 'R', sag: [0.06, 0.15], n: 4, amp: 0.018 }), 0.008], [union(0.012, back, front), 0.01]]);
  // from the left forearm a roll of it runs down to the loins; from the roll it is wound round the left thigh in slanting folds, and its end falls behind the leg
  const L0 = V.lerp(m.el.L, m.wr.L, 0.35), hipL = [[-0.045, 0.775, 0.17], [0.04, 0.845, 0.2], [0.14, 0.9, 0.18], [0.235, 0.945, 0.1], [0.255, 0.98, -0.05]];
  const slant = (u, v) => { const q = u * 4.4 + v * 4.1 + 0.2 * Math.sin(u * 5 + v * 3) + 0.08 * Math.sin(v * 9 - u * 4) + 0.4, i = Math.floor(q); return 0.003 + 0.036 * (0.4 + 0.8 * hash(5, i)) * (1 - Math.abs(2 * (q - i) - 1) ** 1.25) * (0.35 + 0.65 * smoothstep(0.02, 0.35, v)) * (1 - 0.4 * smoothstep(0.85, 1, v)); };
  const wrap = sheet([
    hipL,
    [[-0.035, 0.7, 0.17], [0.05, 0.735, 0.2], [0.15, 0.76, 0.18], [0.24, 0.78, 0.08], [0.24, 0.79, -0.09]],
    [[-0.005, 0.6, 0.17], [0.07, 0.6, 0.2], [0.165, 0.59, 0.17], [0.245, 0.57, 0.05], [0.235, 0.56, -0.14]],
    [[0.03, 0.51, 0.16], [0.09, 0.48, 0.18], [0.18, 0.43, 0.15], [0.255, 0.38, 0.0], [0.23, 0.35, -0.19]],
    [[0.06, 0.45, 0.14], [0.11, 0.4, 0.15], [0.19, 0.32, 0.12], [0.265, 0.22, -0.04], [0.23, 0.18, -0.23]],
  ], { nu: 120, nv: 120, thick: 0.017, body: f, gap: 0.012, side: -1, hem: 1.4, hold: (u, v) => 0.75 * (1 - smoothstep(0.75, 1, u)) * (1 - 0.6 * v), fold: slant });
  // (the roll: seven folds that fan out over the loins and are gathered in the hand)
  const roll = spline([...hipL.slice(0, 4), [L0[0] + 0.02, L0[1] + 0.02, L0[2]]], 30);
  const twist = Array.from({ length: 7 }, (_, k) => limb(roll.map((p, i) => {
    const t = i / 30, g = k * 0.9 + t * 3.4, c = hash(31, k), fan = (1 - smoothstep(0, 0.55, t)) * (k / 6 - 0.35), w = 0.55 + 0.45 * Math.sin(Math.PI * Math.min(1, t * 1.6 + 0.2));
    return [p[0] + 0.02 * Math.cos(g) - 0.03 * fan, p[1] + 0.026 * Math.sin(g) - 0.085 * fan + 0.006 * Math.sin(9 * t + 6 * c), p[2] + 0.014 + 0.016 * Math.cos(g + 1), (0.0125 + 0.006 * c) * w];
  })));
  const behind = hanging([[0.18, 1.5, -0.1], [0.24, 1.4, -0.12], [0.3, 1.24, -0.12], [L0[0] + 0.03, L0[1] + 0.04, L0[2] - 0.05]], [[0.16, 0.5, -0.24], [0.28, 0.44, -0.2], [0.38, 0.5, -0.12], [0.42, 0.62, 0.0]], { n: 5, amp: 0.034, seed: 8 });
  f = add(f, [[union(0.012, wrap, ...twist), 0.01], [behind, 0.012]]);
  const ly = move(lyre(0.52), M3.euler(-4, -10, -21), V.add(m.wr.L, [-0.075, -0.08, 0.08]));
  f = union(0.004, f, ly, wreath(V.add(m.wr.R, [-0.13, 0.075, 0.07]), [0.05, 1, -0.1], 0.118, 0.024, 20));
  return scale(f, APOLLO / 1.85);
}

/** The Glory of the attic, left of the lyre: she flies to the middle with a wreath. */
export const glory = () => flyer({ h: 3.4, tilt: 33, yaw: 46, seed: 5, blow: 0.95, reach: { at: [0.46, 1.91, 0.3], dir: [0.4, 0.8, 0.4], back: [0.5, 0.2, -0.8], hint: [0.3, -1, 0.1] }, second: { at: [-0.34, 1.02, 0.24], dir: [-0.1, -0.8, 0.6], hint: [-0.8, 0, -0.6] }, wing: { kind: 'raised', len: 1.15, up: [-0.99, 0.06, 0.02], trail: [-0.06, -0.99, 0], s: 1.15 }, spread: { up: [0.72, 0.5, -0.05], trail: [0.5, -0.85, 0], s: 0.48 }, scarf: true, deep: 0.62, head: { pitch: 4, yaw: -4 } });

/** The left niche: a youth in a belted tunic, his right hand held out, the left on the hip, the mantle hanging behind. */
export function youth() {
  const m = soldier({
    pelvis: [0.03, 0.915, 0], turn: -4, twist: 6, lean: [-0.03, 0], girth: 1.5,
    legs: { L: { ankle: [0.08, 0.075, 0.0], front: [0.25, 0, 1] }, R: { ankle: [-0.15, 0.08, 0.06], front: [-0.4, 0, 1], bend: 6 } },
    arms: { R: { at: [-0.5, 1.13, 0.27], dir: [-0.75, 0.45, 0.4], back: [0.1, -0.9, 0.3], hint: [-0.1, -1, -0.5], kind: 'rest' }, L: { at: [0.26, 1.0, -0.02], el: [0.43, 1.23, -0.08], dir: [-0.6, -0.75, 0.2], back: [0.85, -0.5, 0.1], kind: 'rest' } },
    head: { yaw: -6, pitch: -3, helmet: union(0.003, waved({ seed: 4, thick: 4.5, amp: 0.006, pitch: 0.024, wave: 0.013, loose: 40, wind: [0, -0.8, -0.4], len: 0.07, r: 0.011 }), laurel({ size: 0.9 })), features: { brow: 0.3, cheek: 0.85 } },
    kilt: { y1: 0.17, y0: 0.56, ease: 0.02, flare: [0.05, 0.06], pleats: { n: 17, amp: 0.026, seed: 5 } }, sleeves: { L: 0.8, R: 0.8 },
  });
  let f = m.field;
  const blouse = skirt([[1.07, m.pel[0] - 0.008, m.pel[2], 0.172, 0.13], [1.13, m.pel[0] - 0.008, m.pel[2] + 0.002, 0.185, 0.145], [1.26, m.pel[0] - 0.01, 0.01, 0.186, 0.142], [1.38, m.pel[0] - 0.012, 0.012, 0.176, 0.13], [1.46, m.pel[0] - 0.014, 0.0, 0.12, 0.1]], pleats({ n: 19, amp: 0.024, seed: 9, from: 0.75 }), { hollow: 0, soft: 0.75, lid: 0.02 });
  f = add(f, [[blouse, 0.012], [limb(Array.from({ length: 25 }, (_, i) => { const a = i * 15 * Math.PI / 180; return [m.pel[0] - 0.008 + Math.sin(a) * 0.176, 1.085, m.pel[2] + Math.cos(a) * 0.135, 0.015]; }), 60), 0.004]]);
  const T = [[-0.17, 1.51, -0.06], [-0.04, 1.53, -0.09], [0.1, 1.52, -0.09], [0.2, 1.48, -0.07]], L = [[-0.18, 0.5, -0.2], [0.0, 0.36, -0.24], [0.2, 0.28, -0.2], [0.34, 0.3, -0.06]];
  f = add(f, [[hanging(T, L, { n: 6, amp: 0.034, seed: 3, mid: T.map((p) => [p[0] * 1.1, p[1] - 0.1, p[2] - 0.14]) }), 0.012], [across(m, { from: 'L', sag: [0.05, 0.13], n: 4, amp: 0.02 }), 0.008]]);
  return scale(f, 2.9 / 1.83);
}
/** The right niche: Erato, the lyre lifted on her left arm, the other hand on its strings, the mantle drawn round the hips. */
export function erato() {
  const g = lady({
    hip: { x: 0.03, turn: 6 }, legs: { R: { knee: [-0.11, 0.56, 0.14], ankle: [-0.1, 0.1, 0.0], toe: [-0.2, 0, 1] } },
    arms: { L: { at: [0.33, 1.32, 0.26], dir: [0.25, 0.9, 0.35], back: [0.9, -0.1, -0.3], hint: [0.6, -1, -0.3], pose: 'hold' }, R: { at: [0.02, 1.27, 0.3], dir: [0.9, 0.25, 0.35], back: [-0.1, 0.4, 0.9], hint: [-0.6, -1, 0.1], pose: 'hold' } },
    head: { yaw: 16, pitch: 0, roll: 3 }, bust: { hair: { knot: [0.1, 1, 1] } },
    dress: { belt: 1.22, rays: 5, layers: [{ y1: 1.23, y0: 0.05, ease: [0.012, 0.045], flare: [0.05, 0.06], pleats: { n: 19, amp: 0.034, seed: 21, from: 0.3 }, cling: 0.018, soft: 0.04 }] },
  });
  const T = [[-0.24, 1.5, 0.04], [-0.13, 1.54, -0.08], [0.02, 1.53, -0.12], [0.16, 1.5, -0.1]], L = [[-0.3, 0.34, 0.04], [-0.26, 0.24, -0.16], [-0.04, 0.2, -0.26], [0.2, 0.3, -0.22]];
  const W = [[-0.2, 1.16, 0.06], [-0.08, 1.14, 0.17], [0.08, 1.1, 0.18], [0.2, 1.08, 0.08]], Q = [[-0.26, 0.66, 0.1], [-0.12, 0.6, 0.2], [0.08, 0.72, 0.21], [0.23, 0.9, 0.1]];
  let f = g.field;
  f = add(f, [[hanging(T, L, { n: 6, amp: 0.034, seed: 15, mid: T.map((p) => [p[0] * 1.1, p[1] - 0.1, p[2] - 0.1]) }), 0.012], [hanging(W, Q, { n: 4, amp: 0.026, seed: 5, body: f, gap: 0.02 }), 0.014]]);
  f = union(0.004, f, move(lyre(0.5), M3.euler(20, 6, -14), V.add(g.A.L.wr, [-0.03, -0.02, 0.05])));
  return scale(f, 2.9 / 1.86);
}
void sphere; void ellipsoid; void sheet; void folds;

export const SCALE = { apollo: APOLLO / 1.85, youth: 2.9 / 1.83, erato: 2.9 / 1.86 };
