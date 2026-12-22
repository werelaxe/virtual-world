/**
 * Sculpture (docs/style/landmarks.md §1.4): a parametric human figure in a pose with drapery and attributes,
 * wings, horses and riders, lions, sphinxes, winged lions, eagles, vases, trophies, wreaths, garlands, a chariot
 * group and bas-relief panels. Built from capsules, ellipsoids and lathes: readable at 30 m, honest at 5 m.
 *
 * Every creature stands on the origin of the current frame and faces +z. Sizes are metres. The current material
 * is used (set `M.bronze`, `M.patina`, `M.gold`, `M.marble` first). Near = full; mid = about a quarter of the
 * triangles; far = a silhouette of a few boxes. Put a crowd of roof statues in `g.withLod('mid', ...)`.
 */
import { box, lathe, ball, capsule, cyl, torus, tube, extrude } from './solids.js';
import { POSES as FIGURE_POSES, figure as carvedFigure, bust as carvedBust, wings as carvedWings } from './figure/api.js';
import * as beasts from './beast/api.js';
import { HORSE_POSES as OLD_HORSE_POSES, horse as carvedHorse, rider as carvedRider } from './horse/api.js';


const DEG = Math.PI / 180;

function norm(v) {
  const l = Math.hypot(v[0], v[1], v[2]) || 1;
  return [v[0] / l, v[1] / l, v[2] / l];
}
function add(a, d, l) {
  return [a[0] + d[0] * l, a[1] + d[1] * l, a[2] + d[2] * l];
}
/** Rotate direction `d` by `deg` towards the direction `b0` (made perpendicular to `d`). */
function bend(d, b0, deg) {
  const k = b0[0] * d[0] + b0[1] * d[1] + b0[2] * d[2];
  const b = norm([b0[0] - k * d[0], b0[1] - k * d[1], b0[2] - k * d[2]]);
  const c = Math.cos(deg * DEG), s = Math.sin(deg * DEG);
  return norm([d[0] * c + b[0] * s, d[1] * c + b[1] * s, d[2] * c + b[2] * s]);
}

function limb(g, a, b, ra, rb) {
  capsule(g, a, b, ra, rb, { segments: g.seg(7, 5, 4), rings: g.near ? 2 : 1 });
}

/**
 * The human figure lives in kit/figure/ (api.js): `figure`, `bust`, `wings` and the named `POSES` are delegated
 * there. The option lists are the JSDoc of kit/figure/api.js; the guide is src/world/landmark/README.md §3.7.
 */
export const POSES = FIGURE_POSES;

/** A human figure standing on the origin, facing +z: see `figure` in kit/figure/api.js. */
export function figure(g, o = {}) {
  return carvedFigure(g, o);
}

/** A bust on a round socle: see `bust` in kit/figure/api.js. */
export function bust(g, o = {}) {
  return carvedBust(g, o);
}

/** A pair of wings for a figure `h` tall: see `wings` in kit/figure/api.js. */
export function wings(g, o = {}) {
  return carvedWings(g, o);
}

/**
 * The horse lives in kit/horse/ (api.js): `horse`, `rider` and the named `HORSE_POSES` are delegated there. The
 * option lists are the JSDoc of kit/horse/api.js; the guide is src/world/landmark/README.md §3.7 "The horse".
 */
export const HORSE_POSES = OLD_HORSE_POSES;

/**
 * A horse, `h` metres high at the withers (a real horse 1.6; monuments 2.5 to 4.5), standing on the origin and
 * facing +z: a carved horse (kit/horse/). `pose`: a name (`stand`, `walk`, `trot`, `prance`, `levade`, `pesade`, `rear`,
 * `square`, `brace`) or `{ base, pitch, FL, FR, HL, HR, neck, arch, head, turn, mouth, ears }`; `build`:
 * `'parade'` | `'light'` | `'cob'`; `detail`: `'low'` | `'medium'` | `'high'`; `mane`, `tail` (`false` leaves it
 * out), `tack`. Returns `{ saddle, head, pitch, h }` and the other key points (bit rings, poll, withers, seat,
 * girth, hooves, tail root): see `horse` in kit/horse/api.js.
 * @param {import('./geo.js').Geo} g
 * @param {Object} o
 */
export function horse(g, o = {}) {
  return carvedHorse(g, o);
}

/**
 * An equestrian statue: `horse` options plus a rider seated on its back. `h` = height of the horse at the
 * withers; `rider`: options of `figure` (height `1.12 h`, no long robe); the plinth under the hooves is the
 * caller's. Returns `{ horse, rider }`: see `rider` in kit/horse/api.js.
 * @param {import('./geo.js').Geo} g
 * @param {Object} o
 */
export function rider(g, o = {}) {
  return carvedRider(g, o);
}

/**
 * A lion, `h` metres high at the withers when standing, facing +z: a carved big cat (kit/beast/). `pose`:
 * `'stand'` (the watch lions of the Palace Pier: add `ball: true` for the paw on a sphere), `'lie'` (couchant,
 * head up), `'sit'`. `mane: false` for a lioness. `detail`, `open`, `turn`, `face` and the rest: kit/beast/api.js.
 * Returns key points: `{ head, crown, mouth, nose, chin, withers, back }`.
 * @param {import('./geo.js').Geo} g
 * @param {Object} o
 */
export function lion(g, o = {}) {
  return beasts.lion(g, o);
}

/**
 * A sphinx, `l` metres long, lying on the origin and facing +z: a carved lion's body and a human head in the
 * striped headcloth (kit/beast/sphinx.js). `crown: true` = the double crown of the sphinxes of the University
 * Embankment; `style: 'empire'`, `dress`, `beard`, `tail`, `detail`: kit/beast/api.js. Returns key points:
 * `{ crown, head, top, chest }`.
 * @param {import('./geo.js').Geo} g
 * @param {Object} o
 */
export function sphinx(g, o = {}) {
  return beasts.sphinx(g, o);
}

/**
 * A winged lion sitting on its haunches (the "griffins" of the Bank Bridge): `h` = height at the shoulder when
 * standing; the wings, in rows of feathers, take the material `wingMat` (gilded there). Options and key points
 * as `lion`, and `wingTips` (kit/beast/api.js).
 * @param {import('./geo.js').Geo} g
 * @param {Object} o
 */
export function griffin(g, o = {}) {
  return beasts.griffin(g, o);
}

/**
 * A heraldic eagle `h` metres high with spread wings, facing +z (kit/beast/eagle.js). `heads`: 1, 2 (the
 * imperial double-headed eagle) or 3; `crown: true`; `spread` (0 = no wings); `on: 'globe' | 'wreath'`;
 * `relief` (flattened for a gable or a fence); `detail` (by size when not given: an eagle under 0.45 m costs
 * about 150 triangles). Returns key points: `{ top, head, span, tips }`.
 * @param {import('./geo.js').Geo} g
 * @param {Object} o
 */
export function eagle(g, o = {}) {
  return beasts.eagle(g, o);
}

/**
 * A vase or urn `h` metres high on the origin. `type`: `'urn'` (the default: foot, body, neck, lid),
 * `'bowl'` (a wide tazza), `'amphora'`, `'flame'` (an urn with a flame: torch vases on parapets).
 * @param {import('./geo.js').Geo} g
 * @param {{h?: number, type?: string, flameMat?: Object, handles?: boolean}} o
 */
export function vase(g, o = {}) {
  const h = o.h || 1.2;
  const type = o.type || 'urn';
  g.push();
  let prof;
  if (type === 'bowl') prof = [[h * 0.2, 0], [h * 0.2, h * 0.08], [h * 0.07, h * 0.16], [h * 0.07, h * 0.42], [h * 0.3, h * 0.62], [h * 0.52, h * 0.86], [h * 0.56, h * 0.96], [h * 0.5, h], [0, h * 0.9]];
  else if (type === 'amphora') prof = [[h * 0.1, 0], [h * 0.12, h * 0.04], [h * 0.06, h * 0.1], [h * 0.2, h * 0.38], [h * 0.22, h * 0.56], [h * 0.12, h * 0.76], [h * 0.07, h * 0.86], [h * 0.11, h * 0.97], [h * 0.09, h], [0, h]];
  else prof = [[h * 0.17, 0], [h * 0.17, h * 0.06], [h * 0.07, h * 0.12], [h * 0.07, h * 0.2], [h * 0.22, h * 0.4], [h * 0.25, h * 0.56], [h * 0.14, h * 0.7], [h * 0.12, h * 0.76], [h * 0.19, h * 0.8], [h * 0.17, h * 0.84], [h * 0.06, h * 0.94], [0, h]];
  if (g.far) lathe(g, { profile: [[h * 0.12, 0], [h * 0.22, h * 0.5], [0, h]], sides: 4 });
  else lathe(g, { profile: prof, segments: g.seg(12, 6), crease: 45 });
  if (o.handles && g.near && type !== 'bowl') {
    for (const s of [-1, 1]) tube(g, { path: [[s * h * 0.2, h * 0.5, 0], [s * h * 0.34, h * 0.62, 0], [s * h * 0.3, h * 0.78, 0], [s * h * 0.13, h * 0.76, 0]], r: h * 0.02, segments: 4 });
  }
  if (type === 'flame' && !g.far) {
    if (o.flameMat) g.mat(o.flameMat);
    lathe(g, { profile: [[h * 0.05, h * 0.94], [h * 0.11, h * 1.08], [h * 0.06, h * 1.22], [0, h * 1.42]], segments: g.seg(6, 4), lobes: 3, lobeDepth: 0.25, twist: 80 });
  }
  g.pop();
  return g;
}

/**
 * A wreath: a ring of leaves of radius `r` standing upright in the x-y plane (facing +z), centred on the origin.
 * @param {import('./geo.js').Geo} g
 * @param {{r?: number, thick?: number, flat?: boolean}} o `flat: true` lays it down
 */
export function wreath(g, o = {}) {
  const r = o.r || 0.5, t = o.thick || r * 0.2;
  const n = g.seg(24, 12, 8) & ~1;
  const path = [], radii = [];
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2;
    path.push(o.flat ? [r * Math.cos(a), 0, -r * Math.sin(a)] : [r * Math.cos(a), r * Math.sin(a), 0]);
    radii.push(t * (i % 2 ? 1.25 : 0.75));
  }
  tube(g, { path, radii, closed: true, segments: g.seg(6, 4, 3) });
  return g;
}

/**
 * A garland hanging between two points `a` and `b` (`[x, y, z]`), sagging `sag` metres, `r` thick in the middle.
 * @param {import('./geo.js').Geo} g
 */
export function garland(g, a, b, sag = 0.3, r = 0.08) {
  const n = g.seg(8, 5, 3);
  const path = [], radii = [];
  for (let i = 0; i <= n; i++) {
    const t = i / n;
    path.push([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t - sag * 4 * t * (1 - t), a[2] + (b[2] - a[2]) * t]);
    radii.push(r * (0.45 + 0.55 * Math.sin(Math.PI * t)) * (1 + 0.18 * (i % 2)));
  }
  return tube(g, { path, radii, segments: g.seg(6, 4, 3) });
}

/**
 * A trophy of arms `h` metres high against a wall or on a pedestal (facing +z): cuirass and helmet on a post,
 * a round shield, crossed spears and banners.
 * @param {import('./geo.js').Geo} g
 * @param {{h?: number}} o
 */
export function trophy(g, o = {}) {
  const h = o.h || 2.5;
  g.push();
  if (g.far) {
    box(g, { w: h * 0.5, h, d: h * 0.2 });
    g.pop();
    return g;
  }
  // cuirass and helmet
  g.push().scale(1, 1, 0.6);
  lathe(g, { profile: [[h * 0.11, h * 0.28], [h * 0.13, h * 0.4], [h * 0.16, h * 0.56], [h * 0.06, h * 0.64]], segments: g.seg(8, 5) });
  g.pop();
  ball(g, { r: h * 0.075, y: h * 0.72, segments: g.seg(8, 5), rings: g.seg(5, 3) });
  box(g, { w: h * 0.02, h: h * 0.1, d: h * 0.16, y: h * 0.76, z: -h * 0.01 });
  // skirt of straps
  lathe(g, { profile: [[h * 0.15, h * 0.14], [h * 0.11, h * 0.28]], segments: g.seg(8, 5), lobes: 8, lobeDepth: 0.12 });
  box(g, { w: h * 0.06, h: h * 0.3, d: h * 0.06 });
  // shield
  g.push().at(-h * 0.16, h * 0.36, h * 0.1).rotX(78).rotZ(12);
  lathe(g, { profile: [[h * 0.17, 0], [h * 0.14, h * 0.025], [0, h * 0.045]], segments: g.seg(12, 7), capBottom: true });
  g.pop();
  // crossed spears and a banner
  for (const s of [-1, 1]) {
    const a = [s * h * 0.2, 0, -h * 0.03], b = [-s * h * 0.26, h, -h * 0.03];
    capsule(g, a, b, h * 0.012, h * 0.01, { segments: 4, caps: false });
    g.push().at(b[0], b[1], b[2]).aim(b[0] - a[0], b[1] - a[1], 0);
    lathe(g, { profile: [[h * 0.012, 0], [h * 0.03, h * 0.03], [0, h * 0.11]], sides: 4 });
    g.pop();
  }
  g.quad([h * 0.22, h * 0.6, -h * 0.02], [h * 0.42, h * 0.5, -h * 0.02], [h * 0.36, h * 0.82, -h * 0.02], [h * 0.24, h * 0.9, -h * 0.02]);
  g.pop();
  return g;
}

/**
 * A chariot group facing +z: `horses` (4 = quadriga, 6 = the General Staff arch) abreast, fanning out, a
 * two-wheeled chariot and a standing figure. `h` = height of the horses at the withers; `figure`: options of the
 * driver (default a winged Victory holding a wreath, 1.5 h tall); `spread`: degrees between neighbouring horses;
 * `pose`: horse pose (default `'prance'`); `attendants: true` adds two warriors leading the outer horses.
 * @param {import('./geo.js').Geo} g
 * @param {Object} o
 */
export function quadriga(g, o = {}) {
  const h = o.h || 3;
  const n = o.horses || 4;
  const spread = o.spread === undefined ? 7 : o.spread;
  g.push();
  for (let i = 0; i < n; i++) {
    const k = i - (n - 1) / 2;
    g.push().at(k * h * 0.5, 0, h * 0.9).rotY(k * spread);
    // alternate the poses a little so the team does not look stamped
    const base = o.pose || 'prance';
    const P = HORSE_POSES[base] || HORSE_POSES.prance;
    horse(g, { h, pose: i % 2 ? { ...P, FL: P.FR, FR: P.FL } : P });
    g.pop();
  }
  // chariot: floor, curved front, wheels
  const cw = h * 0.62;
  box(g, { w: cw, h: h * 0.06, d: h * 0.6, y: h * 0.42, z: -h * 0.55 });
  if (!g.far) {
    lathe(g, { profile: [[cw * 0.52, h * 0.48], [cw * 0.56, h * 0.75], [cw * 0.5, h * 0.95]], z: -h * 0.6, segments: g.seg(10, 6), start: -100, sweep: 200 });
    for (const s of [-1, 1]) {
      g.push().at(s * (cw / 2 + h * 0.04), h * 0.4, -h * 0.6).rotZ(90);
      torus(g, { R: h * 0.36, r: h * 0.03, segments: g.seg(14, 8), tube: 4 });
      cyl(g, { r: h * 0.06, h: h * 0.08, y: -h * 0.04, segments: 6, capBottom: true });
      if (g.near) for (let a = 0; a < 4; a++) {
        g.push().rotY(a * 45);
        box(g, { w: h * 0.7, h: h * 0.03, d: h * 0.03, y: -h * 0.015 });
        g.pop();
      }
      g.pop();
    }
    // pole
    capsule(g, [0, h * 0.44, -h * 0.3], [0, h * 0.6, h * 0.9], h * 0.025, h * 0.02, { segments: 4, caps: false });
  }
  const fo = o.figure === undefined ? { pose: 'victory', wings: { raise: 55, sweep: 50, span: 0.8 }, holdR: 'wreath' } : o.figure;
  if (fo) {
    g.push().at(0, h * 0.48, -h * 0.58);
    figure(g, { h: h * 1.5, ...fo });
    g.pop();
  }
  if (o.attendants) {
    for (const s of [-1, 1]) {
      g.push().at(s * ((n / 2) * h * 0.5 + h * 0.45), 0, h * 1.2).rotY(-s * 20);
      figure(g, { h: h * 1.25, pose: { base: 'stride', armR: s < 0 ? [20, 60, 20] : [110, 60, 30], armL: s < 0 ? [110, 60, 30] : [20, 60, 20] }, robe: 'short', helmet: true, [s < 0 ? 'holdR' : 'holdL']: { type: 'spear', h: 1.35 } });
      g.pop();
    }
  }
  g.pop();
  return g;
}

/**
 * A bas-relief panel `w` x `h` on the wall plane `z` (facing +z): a framed slab with a frieze of flattened
 * figures. `x` = middle, `y` = bottom. `figures`: how many (default by width); `seed` varies their poses;
 * `frame`: width of the moulded border (0 = none); `depth`: how far the figures stand out (0.12 h at most).
 * Far and mid: the slab only (mid keeps the frame).
 * @param {import('./geo.js').Geo} g
 * @param {Object} o
 */
export function relief(g, o = {}) {
  const w = o.w || 3, h = o.h || 1.5;
  const x = o.x || 0, y = o.y || 0, z = o.z || 0;
  const fr = o.frame === undefined ? Math.min(w, h) * 0.06 : o.frame;
  g.push().at(x, y, z);
  if (o.mat) g.mat(o.mat);
  box(g, { w, h, d: 0.03, y: 0, z: 0.015, open: 'k' });
  if (fr > 0 && !g.far) {
    for (const [bw, bh, bx, by] of [[w, fr, 0, 0], [w, fr, 0, h - fr], [fr, h - 2 * fr, -w / 2 + fr / 2, fr], [fr, h - 2 * fr, w / 2 - fr / 2, fr]]) box(g, { w: bw, h: bh, d: 0.07, x: bx, y: by, z: 0.035, open: 'k' });
  }
  if (g.near) {
    const ih = h - 2 * fr - 0.04 * h;
    const n = o.figures || Math.max(1, Math.round((w - 2 * fr) / (ih * 0.5)));
    const names = ['stand', 'contrapposto', 'blessing', 'victory', 'stride', 'orant'];
    let s = (o.seed || 7) >>> 0;
    const rnd = () => ((s = (Math.imul(s, 1664525) + 1013904223) >>> 0) / 4294967296);
    g.withLod('mid', () => {
      for (let i = 0; i < n; i++) {
        const fx = -w / 2 + fr + ((i + 0.5) * (w - 2 * fr)) / n;
        g.push().at(fx, fr, 0.03).scale(1, 1, o.depth ? o.depth / (ih * 0.2) : 0.3).rotY((rnd() - 0.5) * 50);
        figure(g, { h: ih * (0.9 + rnd() * 0.1), pose: names[Math.floor(rnd() * names.length)], robe: rnd() > 0.4 ? 'long' : 'short', helmet: rnd() > 0.7 });
        g.pop();
      }
    });
  }
  g.pop();
  return g;
}
