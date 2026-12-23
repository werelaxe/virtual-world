/**
 * A face built the way a sculptor builds one: a skull with its planes, and on it a nose, two lips, a chin and cheeks as bodies of
 * their own that are pressed on and smoothed. `visage` (visage.js) draws all of a face as heights over an egg: there a nose is a ridge
 * without wings and lips are a relief, and every head comes out as the sister of the last one. Here the bodies overlap, so there is a
 * groove round a wing, a shadow under a lip and a nostril that goes in from below.
 *
 * Start from a `KIND` (another person altogether, not a few millimetres), then give what the photograph shows: the heights and widths
 * from `headFrom` (photo.js), the length and shape of the nose, how full the mouth is. Frame as in `face`: origin between the ears,
 * +z out of the face, +y up, +x her left; metres for a head 0.24 m high.
 */
import { V, M3, ellipsoid, cone, tube, add, carve, smin, smax, smoothstep } from '../../horse-tamers/lib/sdf.js';
import { curve, bump } from './face.js';

const mix = (a, b, t) => a + (b - a) * t;

/** What everybody has, unless the kind or the statue says otherwise. */
const BASE = {
  high: { crown: 0.126, brow: 0.0245, eye: 0.0045, nose: -0.0455, mouth: -0.0655, chin: -0.1165 },
  wide: { temple: 0.0735, bone: 0.071, jaw: 0.062, chin: 0.0415 },
  square: 2.3, forehead: 0, cheek: 0.004, jowl: 0, bone: 0.002, hollow: 0, temple: 0, muzzle: 0.0036, age: 0, male: 0,
  chin: { out: 0.005, w: 0.019, h: 0.0145, cleft: 0, under: 0.002 },
  eye: { gap: 0.032, w: 0.016, open: 0.0118, tilt: 0.0006, lid: 0.0036, fold: 0.0028, ball: 0.0008, deep: 1, bag: 0, pupil: 0 },
  brow: { edge: 0.7, arch: 0.005, deep: 0.0105, out: 0.0018, frown: 0, tilt: 0 },
  nose: { root: 0.0125, tip: 0.0188, up: 0.0005, hump: 0, bridge: 0.0052, ball: 0.0082, wings: 0.0172, wing: 1, flank: 1, nostril: 1 },
  mouth: { w: 0.0235, upper: 0.0072, lower: 0.0094, full: 0.0034, bow: 0.0012, smile: 0.0006, part: 0.0008, under: 0.0016 },
};

/**
 * The people of the garden. Each differs from the next in what one sees from ten paces: the outline of the face, the profile of the
 * nose, how the brow sits over the eye, how full the mouth is.
 */
export const KINDS = {
  /** A girl: round and short, big eyes far apart, a short nose that turns up, a small full mouth, a soft little chin. */
  maiden: {
    high: { brow: 0.0245, eye: 0.0025, nose: -0.0385, mouth: -0.0585, chin: -0.107 }, wide: { temple: 0.0745, bone: 0.073, jaw: 0.0655, chin: 0.042 }, square: 2.2, cheek: 0.0066, jowl: 0.003, bone: 0,
    chin: { out: 0.0052, w: 0.0165, h: 0.0125, under: 0.005 }, eye: { gap: 0.033, w: 0.0165, open: 0.0132, fold: 0.002 }, brow: { edge: 0.5, arch: 0.0058, deep: 0.0085, out: 0.0008 },
    nose: { root: 0.0108, tip: 0.0166, up: 0.0022, hump: -0.0012, bridge: 0.0048, ball: 0.0078, wings: 0.015, wing: 0.84 }, mouth: { w: 0.0208, upper: 0.0072, lower: 0.0094, full: 0.0038, bow: 0.0015, smile: 0.0009 } },
  /** A woman of rank: a broad soft oval, a straight nose of middle length with clear wings, full relaxed lips, a second chin. */
  matron: {
    high: { brow: 0.026, eye: 0.004, nose: -0.0415, mouth: -0.0655, chin: -0.1125 }, wide: { temple: 0.0722, bone: 0.0715, jaw: 0.0632, chin: 0.0385 }, square: 2.15, cheek: 0.0062, jowl: 0.004, bone: 0.0006,
    chin: { out: 0.0046, w: 0.0185, h: 0.0145, under: 0.003 }, eye: { gap: 0.0325, w: 0.0142, open: 0.0122, lid: 0.004 }, brow: { edge: 0.85, arch: 0.0068, deep: 0.0142, out: 0.0016 },
    nose: { root: 0.0112, tip: 0.0186, bridge: 0.0054, ball: 0.0086, wings: 0.0164, wing: 0.88 }, mouth: { w: 0.02, upper: 0.0066, lower: 0.0104, full: 0.0042 } },
  /** The Greek ideal: a long oval, the forehead goes on into the nose without a dent, a short upper lip, a firm round chin. */
  ideal: {
    high: { brow: 0.0215, eye: 0.0035, nose: -0.049, mouth: -0.0665, chin: -0.1175 }, wide: { temple: 0.072, bone: 0.07, jaw: 0.0615, chin: 0.041 }, cheek: 0.0042, bone: 0.0014,
    chin: { out: 0.0068, w: 0.019, h: 0.015 }, eye: { gap: 0.0325, w: 0.0165, open: 0.0122 }, brow: { edge: 0.95, arch: 0.0022, deep: 0.0128, out: 0.0026 },
    nose: { root: 0.0165, tip: 0.0192, bridge: 0.0058, ball: 0.0082, wings: 0.0158, wing: 0.86 }, mouth: { w: 0.0215, upper: 0.0068, lower: 0.0098, full: 0.0038, bow: 0.0014 } },
  /** A sharp-boned woman or a youth of the baroque: long face, high cheek bones, a thin aquiline nose, a narrow mouth. */
  keen: {
    high: { brow: 0.0225, eye: 0.003, nose: -0.0505, mouth: -0.0685, chin: -0.121 }, wide: { temple: 0.0705, bone: 0.0705, jaw: 0.0575, chin: 0.036 }, cheek: 0.0022, bone: 0.0042, hollow: 0.0022,
    chin: { out: 0.0062, w: 0.0155, h: 0.0145, under: 0 }, eye: { gap: 0.0312, w: 0.0162, open: 0.0112, tilt: 0.0016 }, brow: { edge: 0.85, arch: 0.0062, deep: 0.0118, out: 0.0022 },
    nose: { root: 0.0135, tip: 0.0212, up: -0.0008, hump: 0.0016, bridge: 0.0044, ball: 0.0075, wings: 0.0152, wing: 0.84 }, mouth: { w: 0.0222, upper: 0.006, lower: 0.0082, full: 0.0028 } },
  /** A young god: a broad low forehead, a strong brow, full curved lips, a heavy round chin. */
  youth: {
    high: { brow: 0.0215, eye: 0.003, nose: -0.0475, mouth: -0.067, chin: -0.1185 }, wide: { temple: 0.074, bone: 0.072, jaw: 0.065, chin: 0.0465 }, square: 2.45, cheek: 0.0036, bone: 0.0018, male: 0.5,
    chin: { out: 0.0072, w: 0.0215, h: 0.016, under: 0 }, eye: { gap: 0.0322, w: 0.0165, open: 0.0112 }, brow: { edge: 0.95, arch: 0.002, deep: 0.0135, out: 0.0042 },
    nose: { root: 0.0152, tip: 0.0198, bridge: 0.0064, ball: 0.0088, wings: 0.0182 }, mouth: { w: 0.0236, upper: 0.0078, lower: 0.0104, full: 0.0042, bow: 0.0016 } },
  /** A Roman in his forties: a square jaw, a bony hooked nose, a wide thin mouth, a frown. */
  man: {
    high: { brow: 0.0215, eye: 0.0035, nose: -0.0495, mouth: -0.0695, chin: -0.1205 }, wide: { temple: 0.0725, bone: 0.0725, jaw: 0.067, chin: 0.049 }, square: 2.6, cheek: 0.0012, bone: 0.0036, hollow: 0.0016, temple: 0.0018, muzzle: 0.003, male: 1, age: 0.35,
    chin: { out: 0.0078, w: 0.022, h: 0.0155, cleft: 0.0014, under: 0.001 }, eye: { gap: 0.0318, w: 0.0158, open: 0.0098, bag: 0.0008 }, brow: { edge: 1, arch: 0.0012, deep: 0.0138, out: 0.0056, frown: 0.5 },
    nose: { root: 0.0135, tip: 0.0222, up: -0.0012, hump: 0.0026, bridge: 0.0062, ball: 0.0088, wings: 0.019 }, mouth: { w: 0.0262, upper: 0.0052, lower: 0.0078, full: 0.0022, bow: 0.0006, smile: -0.0008 } },
  /** An old man: the flesh has gone and the skin hangs; deep eyes, a long drooping nose, a sunken mouth. */
  elder: {
    high: { brow: 0.0205, eye: 0.0035, nose: -0.0515, mouth: -0.0695, chin: -0.1175 }, wide: { temple: 0.0695, bone: 0.0725, jaw: 0.0615, chin: 0.041 }, square: 2.4, cheek: 0.0006, bone: 0.006, hollow: 0.0062, temple: 0.0044, muzzle: 0.0012, male: 1, age: 1,
    chin: { out: 0.0082, w: 0.0165, h: 0.0135, under: 0.003 }, eye: { gap: 0.0312, w: 0.0158, open: 0.0094, tilt: -0.001, deep: 1.5, bag: 0.002 }, brow: { edge: 1, arch: 0.0026, deep: 0.0162, out: 0.0066, frown: 1 },
    nose: { root: 0.013, tip: 0.0228, up: -0.003, hump: 0.003, bridge: 0.0052, ball: 0.0092, wings: 0.0196 }, mouth: { w: 0.0245, upper: 0.0038, lower: 0.0062, full: 0.001, bow: 0.0003, smile: -0.0022 } },
  /** A satyr: a broad low face, slanting brows, a flat snub nose with wide wings, high cheeks and a grin. */
  satyr: {
    high: { brow: 0.0235, eye: 0.0055, nose: -0.036, mouth: -0.06, chin: -0.112 }, wide: { temple: 0.0725, bone: 0.076, jaw: 0.0635, chin: 0.0385 }, square: 2.35, cheek: 0.0085, bone: 0.0042, hollow: 0.002, muzzle: 0.005, male: 0.8, age: 0.4,
    chin: { out: 0.0078, w: 0.0155, h: 0.0135, under: 0 }, eye: { gap: 0.0325, w: 0.0165, open: 0.0096, tilt: 0.003 }, brow: { edge: 0.9, arch: 0.0055, deep: 0.0122, out: 0.0058, frown: 0.6, tilt: 0.12 },
    nose: { root: 0.0088, tip: 0.0168, up: 0.0036, hump: -0.0026, bridge: 0.0066, ball: 0.0104, wings: 0.0215, wing: 1.15 }, mouth: { w: 0.0292, upper: 0.0062, lower: 0.0088, full: 0.0026, smile: 0.0052, bow: 0.0006 } },
  /** A child of two or three: everything low in the face, a high round forehead, a button of a nose, cheeks. */
  child: {
    high: { crown: 0.128, brow: 0.0095, eye: -0.0095, nose: -0.0425, mouth: -0.062, chin: -0.1035 }, wide: { temple: 0.079, bone: 0.0775, jaw: 0.069, chin: 0.042 }, square: 2.15, forehead: 0.006, cheek: 0.0115, jowl: 0.0052, bone: 0,
    chin: { out: 0.004, w: 0.0155, h: 0.0115, under: 0.008 }, eye: { gap: 0.0355, w: 0.0168, open: 0.0136, fold: 0.0014, ball: 0.005 }, brow: { edge: 0.25, arch: 0.0055, deep: 0.0062, out: 0 },
    nose: { root: 0.0055, tip: 0.0128, up: 0.0026, hump: -0.0016, bridge: 0.0062, ball: 0.0086, wings: 0.0158, flank: 0.75 }, mouth: { w: 0.0196, upper: 0.0074, lower: 0.0086, full: 0.0044, bow: 0.0016, smile: 0.0014 } },
};

const merge = (...list) => { const out = {}; for (const o of list) for (const [k, v] of Object.entries(o || {})) if (v != null) out[k] = v && typeof v === 'object' && !Array.isArray(v) ? merge(out[k], v) : v; return out; };

/**
 * @param {keyof KINDS | [string, string, number]} kind a name of `KINDS`, or two and a share: `['maiden', 'matron', 0.4]` is a maiden, two fifths on the way to the matron
 * @param {object} [o] what this face has of its own, over the kind. All lengths in metres:
 *   `high` heights: `crown`, `brow`, `eye`, `nose` (under it), `mouth` (the parting), `chin`   ·   `wide` half widths: `temple`, `bone` (cheek bones), `jaw` (at the mouth), `chin`   ·   `square` 2 an egg … 2.8 a block
 *   `cheek` the apple of the cheek, `jowl` flesh beside the mouth, `bone` the cheek bone, `hollow` under it, `temple` how far the temples fall in, `forehead` its bulge, `muzzle` the mound under the lips, `age` 0..1, `male` 0..1
 *   `chin` { out, w, h, cleft, under (second chin) }   ·   `eye` { gap, w, open, tilt, lid, fold, ball, deep, bag, pupil } as in visage   ·   `brow` { edge, arch, deep, out, frown, tilt (slant: rise per metre outwards) }
 *   `nose` { root, tip: how far it stands out at the eyes and at the tip, up: metres the tip is lifted, hump (- : hollow, a snub nose), bridge, ball, wings: half widths, wing: size of the wings, flank: steepness of its sides, nostril }
 *   `mouth` { w, upper, lower: height of the lips, full: how far they stand out, bow, smile, part: depth of the parting, under: the hollow below the lower lip }
 * @returns {Function & {measures: object}} the field; without ears (`ear` of face.js)
 */
export function portrait(kind, o = {}) {
  const [a, b, t] = Array.isArray(kind) ? kind : [kind, kind, 0];
  if (!KINDS[a] || !KINDS[b]) throw new Error(`no such face: ${a}/${b}. There are ${Object.keys(KINDS).join(', ')}`);
  const A = merge(BASE, KINDS[a]), Q = merge(BASE, KINDS[b]), blend = (p, q) => (typeof p === 'number' ? mix(p, q, t) : Object.fromEntries(Object.keys(p).map((k) => [k, blend(p[k], q[k])])));
  const m = merge(blend(A, Q), o), { high, wide, eye, brow, nose, mouth, chin, age, male } = m;
  const B = high.nose, E = high.eye, R = high.brow, M = high.mouth, C = high.chin, Y0 = -0.17, Y1 = 0.17, tab = (k, n = 512) => curve(k, Y0, Y1, n);

  // the skull: every section a superellipse; its front and back are those of face.js with the rows moved to the heights of this head
  const std = { chin: -0.118, mouth: -0.0658, nose: -0.05, eye: 0.0034, brow: 0.0235, crown: 0.13 }, lift = tab([[-0.16, std.chin - C], ...Object.keys(std).map((n) => [high[n], std[n] - high[n]])]);
  const F0 = curve([[-0.125, 0.060], [-0.116, 0.0765], [-0.106, 0.0855], [-0.095, 0.0885], [-0.084, 0.0885], [-0.072, 0.0895], [-0.06, 0.0905], [-0.046, 0.0895], [-0.03, 0.087], [-0.012, 0.0855], [0.004, 0.0862], [0.02, 0.0895], [0.036, 0.0925 - 0.002 * male], [0.052, 0.0918 - 0.003 * male], [0.07, 0.0865 - 0.003 * male], [0.088, 0.0755], [0.104, 0.0595], [0.118, 0.038], [0.126, 0.018], [0.13, 0.004]], -0.14, 0.14);
  const G0 = curve([[-0.13, 0.03], [-0.08, 0.05], [-0.04, 0.074], [0.0, 0.092], [0.04, 0.1], [0.075, 0.092], [0.1, 0.07], [0.118, 0.04], [0.13, 0.004]], -0.14, 0.14), T = wide.temple / 0.0738, top = high.crown;
  const W = tab([[C - 0.009, wide.chin * 0.45], [C + 0.001, wide.chin * 0.78], [C + 0.011, wide.chin], [mix(C + 0.011, M, 0.33), mix(wide.chin, wide.jaw, 0.42)], [mix(C + 0.011, M, 0.66), mix(wide.chin, wide.jaw, 0.77)], [M, wide.jaw], [mix(M, E, 0.27), mix(wide.jaw, wide.bone, 0.5)], [mix(M, E, 0.52), mix(wide.jaw, wide.bone, 0.85)], [E - 0.016, wide.bone], [E + 0.008, mix(wide.bone, wide.temple, 0.6)], [R + 0.012, wide.temple],
    [mix(R, top, 0.32), 0.0725 * T], [mix(R, top, 0.5), 0.067 * T], [mix(R, top, 0.67), 0.0565 * T], [mix(R, top, 0.8), 0.044 * T], [mix(R, top, 0.91), 0.028 * T], [top - 0.002, 0.01], [top, 0.004]]);
  const N = m.square, iN = 1 / N, front = (y) => F0(y + lift(y)), loft = (x, y) => { const w = W(y), q = Math.abs(x) / w; return q < 1 ? front(y) * Math.pow(1 - Math.pow(q, N), iN) : 0; };

  // the soft relief of the flesh over it
  const browAt = (ax) => R + brow.arch * (1 - ((ax - eye.gap * 1.02) / 0.021) ** 2) - brow.arch * 0.5 + brow.tilt * (ax - eye.gap);
  const relief = (ax, y) => {
    let h = m.cheek * bump((ax - 0.0345) / 0.034, (y - B - 0.012) / 0.04) + m.jowl * bump((ax - 0.041) / 0.03, (y - M + 0.006) / 0.036);
    h += m.bone * bump((ax - 0.05) / 0.022, (y - E + 0.0175) / 0.0155) - m.hollow * bump((ax - 0.0465) / 0.019, (y - M - 0.007) / 0.03) - m.temple * bump((ax - 0.06) / 0.016, (y - R - 0.014) / 0.03);
    h += m.forehead * bump(ax / 0.05, (y - R - 0.032) / 0.04) + 0.0011 * bump((ax - 0.021) / 0.017, (y - R - 0.026) / 0.02);
    h += m.muzzle * bump(ax / 0.034, (y - M - 0.001) / 0.027) - mouth.under * bump(ax / 0.019, (y - M + 0.0172) / 0.0085);
    // the hollow of the eye under the edge of the brow
    const by = browAt(ax), up = (by - y) / mix(0.016, 0.0085, brow.edge);
    if (up > -0.6 && y > E - 0.036 && ax < 0.068) {
      const e = smoothstep(-0.15, 1, up), side = bump((ax - eye.gap * 0.9) / 0.036, (y - E - 0.002) / (y > E + 0.002 ? 0.027 : 0.037)) ** 1.4, inner = bump((ax - eye.gap * 0.5) / 0.0125, (y - E - 0.0075) / 0.015);
      h -= e * (brow.deep * 0.95 * side + brow.deep * 0.6 * eye.deep * inner);
    }
    h += brow.out * bump((ax - eye.gap * 1.0) / 0.03, (y - by - 0.003) / 0.0095);
    if (male) h += male * 0.0018 * bump(ax / 0.014, (y - R - 0.001) / 0.012);
    if (brow.frown) h += brow.frown * (0.0016 * bump((ax - 0.0125) / 0.008, (y - R - 0.0015) / 0.009) - 0.0018 * bump((ax - 0.0052) / 0.0036, (y - R - 0.002) / 0.012));
    h += chin.out * 1.5 * bump(ax / (chin.w * 1.65), (y - C - 0.0135) / (chin.h * 1.75));
    if (chin.cleft) h -= chin.cleft * bump(ax / 0.0042, (y - C - 0.0165) / 0.0115);
    if (eye.bag) h += eye.bag * (bump((ax - eye.gap) / 0.018, (y - E + 0.0175) / 0.0078) - 0.9 * bump((ax - eye.gap - 0.001) / 0.02, (y - E + 0.0252) / 0.006));
    if (age) {
      // from the wing of the nose round the corner of the mouth, and the lines of the forehead
      const d = B + 0.004 - y, f = (ax - nose.wings - 0.001 - 0.62 * d + 7 * d * d) / 0.0075, v = (y - M - 0.001) / 0.031;
      h += age * (0.0022 * bump((f - 1.25) / 1.3, v) - 0.0026 * bump(f, v) - 0.0022 * bump((ax - 0.0265) / 0.006, (y - M + 0.017) / 0.016));
      h += age * age * 0.0012 * Math.cos((y - R - 0.024 + 6 * ax * ax + 0.0012 * Math.sin(ax * 160)) * 640) * bump(ax / 0.046, (y - R - 0.027) / 0.024);
      h -= age * 0.0011 * Math.max(0, Math.sin((y - E - 0.4 * (ax - eye.gap)) * 900)) * bump((ax - eye.gap - 0.0245) / 0.008, (y - E) / 0.011);
    }
    return h;
  };
  const skinAt = (x, y) => loft(x, y) + relief(Math.abs(x), y);

  // the eye as a height of its own: ball, two lids, the fold above the upper one
  const zc = loft(eye.gap, E) - 0.006 - 0.62 * Math.max(0, brow.deep - 0.009) + eye.ball, slope = (loft(eye.gap - 0.006, E) - loft(eye.gap + 0.01, E)) / 0.016;
  const eyeAt = (ax, y) => {
    const dx = ax - eye.gap, dy = y - E - eye.tilt * dx / eye.w, u = dx / eye.w;
    if (Math.abs(u) > 1.35 || dy > 0.019 || dy < -0.016) return -1;
    const q = 1 - (dx / (eye.w * 1.32)) ** 2 - (dy / 0.0158) ** 2; if (q <= 0) return -1;
    const l = Math.max(0, 1 - u * u), upper = eye.open * 0.62 * Math.pow(l, 0.62) * (1 - 0.14 * u), lower = -eye.open * 0.38 * Math.pow(l, 0.8) * (1 + 0.14 * u);
    const ball = 0.0098 * Math.sqrt(q), p = smoothstep(-0.0012, 0.0015, dy - upper), s = smoothstep(-0.0013, 0.0019, lower - dy);
    const crest = eye.lid * (1.12 + 0.35 * Math.exp(-(((dy - upper - 0.0016) / 0.0015) ** 2))), fold = eye.fold * Math.exp(-(((dy - upper - 0.0052) / 0.0016) ** 2)) * Math.sqrt(l);
    const meet = smoothstep(0.7, 1.02, Math.abs(u)), rim = smoothstep(0, dy < 0 ? 0.62 : 0.34, q), thin = 1 - 0.72 * smoothstep(-0.5, -1.02, u);
    let z = zc - 0.0098 + ball - slope * Math.max(dx, -eye.w) + rim * (p * mix(crest, eye.lid * 0.85, meet) - fold + s * eye.lid * mix(0.5, 0.8, meet)) * thin - 0.016 * (1 - rim);
    z -= 0.0016 * (bump((u - 1.0) / 0.24, dy / 0.0036) + bump((u + 1.02) / 0.26, (dy + 0.0005) / 0.0036));
    if (eye.pupil) z -= eye.pupil * bump((dx - 0.0006) / 0.0032, (dy - 0.0008) / 0.0034) + eye.pupil * 0.35 * Math.exp(-(((Math.hypot(dx, dy - 0.0008) - 0.0056) / 0.0007) ** 2));
    return z;
  };

  const Y1c = 0.042, R1c = 0.9 * Math.min(wide.temple, top - Y1c, 0.08), R2c = 0.8 * wide.jaw;
  const jl = Math.hypot(0.085, 0.056), jy = -0.085 / jl, jz = -0.056 / jl, jd = jy * (C + 0.0065) + jz * 0.066;
  const head = (x, y, z) => {
    const v = y + lift(y), w = W(y), F = F0(v), ax = x < 0 ? -x : x;
    let zz = z, eyes = 0;
    if (z > 0.015 && ax < 0.075) {
      let h = relief(ax, y);
      if (ax > eye.gap - 0.026 && ax < eye.gap + 0.026 && y > E - 0.02 && y < E + 0.023) {
        const ez = eyeAt(ax, y); if (ez > 0) h = smax(h, ez - (ax < w ? F * Math.pow(1 - Math.pow(ax / w, N), iN) : 0), 0.0045 + 0.0055 * smoothstep(E - 0.004, E - 0.013, y));
        eyes = smoothstep(0, 0.45, Math.min((0.026 - Math.abs(ax - eye.gap)) / 0.026, (0.0215 - Math.abs(y - E - 0.0015)) / 0.0215));
      }
      const fade = z > 0.045 ? 1 : (z - 0.015) / 0.03;
      zz = z - h * fade * fade * (3 - 2 * fade);
    }
    const B0 = G0(v), D = zz > 0.014 ? F : zz < -0.014 ? B0 : B0 + (F - B0) * smoothstep(-0.014, 0.014, zz), g = Math.pow(Math.pow(ax / w, N) + Math.pow(Math.abs(zz) / D, N), iN);
    let d = (g - 1) * (w < D ? w : D);
    if (y - top > d) d = y - top;
    d = smax(d, jy * y + jz * z - jd - chin.under * 0.5, 0.03) * (0.72 - 0.3 * eyes);
    // far off the ratio of a superellipse says too much (over the crown twice as much): never more than the way to a ball that is inside the head
    return d > 0.014 ? Math.min(d, Math.max(0.014, Math.min(Math.hypot(x, y - Y1c, z + 0.006) - R1c, Math.hypot(x, y - M - 0.018, z - 0.022) - R2c))) : d;
  };
  head.b = [-Math.max(wide.temple, wide.bone) * 1.3, C - 0.03, -0.12, Math.max(wide.temple, wide.bone) * 1.3, top + 0.015, 0.15];
  head.slack = 0;

  // the nose: a wedge with a flat back, rounded over its edges; its tip and its wings are bodies of their own
  const yT = B + 0.0105 + nose.up, zB = skinAt(0, B), zT = zB + nose.tip, yN = E + 0.0025, zN = skinAt(0, yN) + nose.root, line = (s) => [mix(yT, yN, s), mix(zT - 0.0008, zN, s) + nose.hump * Math.sin(Math.PI * Math.min(1, s ** 0.8))];
  const back = tab([[B - 0.004, zT - 0.0095], [yT - 0.0045, zT - 0.0036], [yT, zT - 0.0008], line(0.25), line(0.5), line(0.75), [yN, zN], [mix(yN, R, 0.55), mix(zN, skinAt(0, R) + 0.001, 0.5)], [R + 0.003, skinAt(0, R + 0.003) - 0.0002], [R + 0.013, skinAt(0, R + 0.013) - 0.005], [R + 0.03, skinAt(0, R + 0.03) - 0.016]], 1024);
  const flat = tab([[B, nose.ball * 0.4], [yT, nose.ball * 0.42], [mix(yT, yN, 0.35), nose.bridge * 0.8], [mix(yT, yN, 0.6), nose.bridge], [yN, nose.bridge * 0.9], [mix(yN, R, 0.7), nose.bridge * 1.3], [R + 0.01, nose.bridge * 1.8]], 1024);
  const side = tab([[B, 2.1], [yT, 1.9], [mix(yT, yN, 0.3), 1.45], [mix(yT, yN, 0.65), 1.3 * nose.flank], [yN, 1.15 * nose.flank], [R, 0.95], [R + 0.014, 0.9]]);
  const bz = zT - nose.ball - zB, by = yT - nose.ball * 0.8 - B, bl = Math.hypot(by, bz) || 1, k = nose.wing;
  const wedge = (x, y, z) => {
    const ax = Math.abs(x), h = z - back(y), s = side(y);
    let d = smax(h * 0.92, ((ax - flat(y)) * s + h) / Math.sqrt(1 + s * s), 0.0052);
    d = smax(d, ((ax - flat(y) - 0.0062) * 2.8 + h) / 2.973, 0.006);                                   // it is a nose, not a roof: further down its sides drop into the cheek and the corner of the eye
    d = smax(d, (-(y - B) * bz + (z - zB) * by) / bl, 0.004);
    return Math.max(d, y - R - 0.03, 0.05 - z);
  };
  wedge.b = [-0.042, B - 0.006, 0.045, 0.042, R + 0.03, zT + 0.004]; wedge.slack = 0;
  const both = (f) => [1, -1].map(f), sx = skinAt(nose.wings, B + 0.007), lean = Math.atan2(nose.wings - nose.ball * 0.8, nose.tip + zB - sx) * 180 / Math.PI, wx = nose.wings - 0.0062 * k, long = (zT - nose.ball * 0.9 - sx) / 2;
  const tip = [ellipsoid([0, yT, zT - nose.ball], [nose.ball * 1.05, nose.ball * 0.88, nose.ball]), 0.006], post = [cone([0, yT - nose.ball * 0.55, zT - nose.ball * 0.9], [0, B + 0.0014, zB - 0.0004], 0.0034, 0.0042), 0.003];
  const wing = both((s) => [add(ellipsoid([(wx + 0.0004) * s, B + 0.0068 * k, sx + long * 0.62], [0.0049 * k, 0.0068 * k, long + 0.0035], M3.mul(M3.rotY(-lean * s), M3.rotX(9))), [[ellipsoid([(wx + 0.0010) * s, B + 0.0066 * k, sx + 0.0030], [0.0050 * k, 0.0066 * k, 0.0062], M3.rotY(-lean * 0.5 * s)), 0.004]]), 0.0044]);
  const nosed = add(wedge, [tip, post, ...wing]);
  // it lands softly on the cheek and the brow, but the wings keep their crease
  const withNose = (x, y, z) => {
    const d = head(x, y, z); if (Math.abs(x) > 0.045 || y < B - 0.014 || y > R + 0.034 || z < 0.04) return d;
    return smin(d, nosed(x, y, z), 0.0034 + 0.0066 * smoothstep(B + 0.009, B + 0.0215, y));
  };
  withNose.b = head.b; withNose.slack = 0;

  const parts = [];
  if (chin.under > 0.001) parts.push([ellipsoid([0, C + 0.015 - chin.under, 0.044], [0.031, 0.0125, 0.03], M3.rotX(24)), 0.03]);

  // the mouth: across every place of it an ellipse for the upper and one for the lower lip, that come out of the skin at a flat angle; where they meet is the line
  const w = mouth.w, ym = (x) => { const u = Math.abs(x) / w; return M + mouth.smile * u * u * 1.6 - 0.0009 * Math.exp(-((x / 0.0055) ** 2)) + 0.0006 * Math.exp(-(((Math.abs(x) - w * 0.45) / (w * 0.25)) ** 2)); };
  const sunk = 0.0024, lipTop = (x, l) => mouth.upper * l ** 0.95 * (1 + 0.06 * Math.exp(-(((Math.abs(x) - 0.0052) / 0.0045) ** 2))) - mouth.bow * Math.exp(-((x / 0.0034) ** 2)), S = tab([-1.3, -1.1, -0.9, -0.7, -0.5, -0.3, -0.1, 0.1, 0.3, 0.5, 0.7, 0.9, 1.1, 1.3].map((u) => [u * w, skinAt(u * w, ym(u * w))]));
  const lips = (x, y, z) => {
    const u = Math.min(1.2, Math.abs(x) / w), l = Math.max(0, 1 - (u / 1.06) ** 1.9), y0 = ym(x), out = mouth.full * l ** 0.75, s0 = S(x) + (skinAt(0, y) - skinAt(0, M)) * 0.75;
    const ha = Math.max(0.0012, lipTop(x, l)) / 2, hb = Math.max(0.0012, mouth.lower * l ** 1.05) / 2, ra = out + sunk + 0.0006 * Math.exp(-((x / 0.0045) ** 2)) * mouth.full / 0.0034, rb = out * 1.06 + sunk, dive = 0.0065 * (1 - l) ** 3;
    const ya = y - y0 - ha * 0.92, yb = y - y0 + hb * 0.92, za = z - s0 + sunk + dive, zb = za + 0.0004, ea = Math.max(1e-3, Math.hypot(ya / (ha * 1.12), za / ra)), eb = Math.max(1e-3, Math.hypot(yb / (hb * 1.12), zb / rb));
    return smin(Math.hypot(ya, za) * (1 - 1 / ea), Math.hypot(yb, zb) * (1 - 1 / eb), 0.0009) * 0.85;
  };
  lips.b = [-w * 1.15, M - mouth.lower - 0.004, S(w) - 0.01, w * 1.15, M + mouth.upper + 0.006, skinAt(0, M) + mouth.full + 0.004]; lips.slack = 0;
  const seam = []; for (let i = 0; i <= 20; i++) { const x = (i / 10 - 1) * w * 1.06, u = Math.abs(x) / w, l = Math.max(0, 1 - (u / 1.06) ** 1.9), rs = 0.0006 + mouth.part * 0.65 * (1 - 0.4 * u); seam.push([x, ym(x) - 0.0004 * u * u, S(x) + mouth.full * l ** 0.75 * 0.86 + 0.0003 + rs * 0.9 * smoothstep(0.72, 1.06, u), rs]); }
  const cuts = [[tube(seam), 0.0016],
    [cone([0, B - 0.004, zB + 0.0026], [0, M + mouth.upper + 0.0018, skinAt(0, M + mouth.upper) + 0.0036], 0.0022, 0.0028), 0.0036],                       // the groove under the nose, and the nostrils
    ...both((s) => [ellipsoid([s * (wx * 0.6 + 0.0002), B + 0.0006, zB + nose.tip * 0.42], [0.003 * nose.nostril, 0.0036 * nose.nostril, 0.0058 * nose.nostril], M3.mul(M3.rotY(-lean * 0.8 * s), M3.rotX(-8))), 0.0014])];
  const f = carve(add(withNose, [...parts, [lips, 0.0052]]), cuts);
  f.measures = m;
  return f;
}
