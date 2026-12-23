/**
 * Chariot groups and trophies of arms of the sculpture kit (kit/sculpture.js delegates `quadriga` and `trophy` here):
 * - `quadriga`: horses abreast, each in a pose of its own and in harness (team.js), a two-wheeled car with a garland rim, a
 *   pole, a yoke, reins, and whoever stands on it;
 * - `trophy`: a cuirass with its straps and helmet on a post between shields, banners, spears and a quiver.
 *
 * The chariots of the city's own monuments are finer than this: they are baked sculpts (scripts/chariots/,
 * src/cities/spb/landmarks/chariots/). The kit's group serves small and distant ones, and stands in for a sculpt that has
 * not come. Current material; near, mid and far as everywhere in the kit.
 */
import { box, lathe, cyl, torus, tube, capsule, ball } from '../solids.js';
import { figure } from '../figure/api.js';
import { Finish, grid, DEG } from '../beast/mesh.js';
import { drawTeam } from './team.js';

/** The horses of one half from the pole outwards: how each differs from the base pose. The other half is their mirror. */
const TEMPER = [
  { turn: 6, neck: 4, head: 6, mouth: 0.4, lead: 'R' },
  { turn: -10, neck: -4, head: -4, mouth: 0.15, lead: 'L' },
  { turn: 26, neck: 0, head: 4, mouth: 0.6, lead: 'R' },
];

/** The car in the frame of the group, `h` = the withers of the horses. Its middle is at `z0`. */
function car(g, h, z0) {
  const r = h * 0.36, wheelR = h * 0.33, y0 = h * 0.4, y1 = h * 0.92, track = r + h * 0.07;
  g.push().at(0, 0, z0);
  if (g.far) {
    box(g, { w: r * 2, h: y1 - wheelR, d: r * 1.7, y: wheelR, open: 'b' });
    g.pop();
    return { rim: y1, floor: y0 + h * 0.06, r };
  }
  // the body: a cup open behind, with a moulded foot, two walls thick at the rim
  const S = { start: -112, sweep: 224, segments: g.seg(16, 8), crease: 40 };
  lathe(g, { profile: [[r * 0.5, y0 - h * 0.04], [r * 0.82, y0], [r * 0.86, y0 + h * 0.05], [r * 0.94, y0 + h * 0.2], [r * 1.0, y1 - h * 0.04], [r * 1.04, y1]], ...S });
  lathe(g, { profile: [[r * 0.96, y1], [r * 0.9, y0 + h * 0.06]], ...S });
  cyl(g, { r: r * 0.92, h: h * 0.04, y: y0 + h * 0.02, segments: g.seg(14, 7) });
  // the garland of the rim, a swag under it, a lion's mask in front
  const ring = [], rr = [];
  const n = g.near ? 26 : 8;
  for (let i = 0; i <= n; i++) {
    const a = (-112 + (224 * i) / n) * DEG;
    ring.push([Math.sin(a) * r * 1.0, y1 + h * 0.012, Math.cos(a) * r * 1.0]);
    rr.push(h * (i % 2 ? 0.034 : 0.026));
  }
  tube(g, { path: ring, radii: rr, segments: g.near ? 6 : 3 });
  if (g.near) {
    for (const s of [-1, 1]) {
      const p = [], q = [];
      for (let i = 0; i <= 8; i++) {
        const t = i / 8, a = s * (16 + 74 * t) * DEG;
        p.push([Math.sin(a) * r * 1.03, y1 - h * 0.09 - h * 0.13 * 4 * t * (1 - t), Math.cos(a) * r * 1.03]);
        q.push(h * (0.01 + 0.018 * Math.sin(Math.PI * t)));
      }
      tube(g, { path: p, radii: q, segments: 5 });
    }
    g.push().at(0, y1 - h * 0.19, r * 1.0);
    lathe(g.push().rotX(90), { profile: [[h * 0.085, 0], [h * 0.08, h * 0.03], [h * 0.05, h * 0.035]], segments: 14, lobes: 9, lobeDepth: 0.16 });
    g.pop();
    ball(g, { rx: h * 0.05, ry: h * 0.058, rz: h * 0.05, z: h * 0.03, segments: 8, rings: 5 });
    ball(g, { rx: h * 0.028, ry: h * 0.022, rz: h * 0.03, y: -h * 0.02, z: h * 0.075, segments: 6, rings: 4 });
    g.pop();
  }
  // wheels: felloe, eight turned spokes, hub
  for (const s of [-1, 1]) {
    g.push().at(s * track, wheelR, -h * 0.02).rotZ(90);
    torus(g, { R: wheelR - h * 0.026, r: h * 0.026, segments: g.seg(20, 9), tube: g.near ? 6 : 3 });
    cyl(g, { r: h * 0.05, r2: h * 0.045, h: h * 0.12, y: -h * 0.06, segments: g.near ? 8 : 4 });
    const m = g.near ? 8 : 4;
    for (let i = 0; i < m; i++) {
      g.push().rotY((i * 360) / m + 11).rotZ(-90);
      if (g.near) lathe(g, { profile: [[h * 0.012, h * 0.045], [h * 0.02, h * 0.1], [h * 0.011, h * 0.15], [h * 0.017, wheelR - h * 0.04]], segments: 5, crease: 60 });
      else box(g, { w: h * 0.03, d: h * 0.03, h: wheelR - h * 0.04, open: 'tb' });
      g.pop();
    }
    g.pop();
  }
  capsule(g, [-track, wheelR, -h * 0.02], [track, wheelR, -h * 0.02], h * 0.028, h * 0.028, { segments: g.near ? 6 : 3, caps: false });
  g.pop();
  return { rim: y1, floor: y0 + h * 0.06, r };
}

/**
 * A chariot group facing +z: `horses` (4 = a quadriga; 2, 3, 6) abreast, fanning out from the pole, a two-wheeled car and a
 * standing figure. The halves are mirror images, as in the groups of the 1820s and 30s, but no two neighbours have the
 * same pose, turn or toss of the head. `o`:
 * - `h`: height of the horses at the withers (3);
 * - `spread`: degrees between neighbouring horses (7);
 * - `pose`: the horse pose they start from (`'prance'`; `'walk'` for a calm team) or a pose object;
 * - `figure`: options of the driver (default a winged Victory with a wreath, 1.5 h tall), `false` for an empty car;
 * - `attendants: true`: two warriors with spears lead the outer horses;
 * - `build`, `mane`, `tail`, `detail`: options of the horses; `harness: false`: no straps, no reins.
 * @param {import('../geo.js').Geo} g
 * @param {Object} o
 */
export function quadriga(g, o = {}) {
  const h = o.h || 3, n = o.horses || 4;
  const spread = o.spread === undefined ? 7 : o.spread;
  const base = typeof o.pose === 'object' ? o.pose : { base: o.pose || 'prance' };
  const list = [];
  for (let i = 0; i < n; i++) {
    const k = i - (n - 1) / 2, side = k < 0 ? -1 : 1, rank = Math.min(TEMPER.length - 1, Math.floor(Math.abs(k)));
    const T = TEMPER[n <= 4 && rank === 1 ? 2 : rank];
    const pose = { ...base, turn: T.turn };
    if (base.neck === undefined) Object.assign(pose, { neck: 18 + T.neck, arch: base.arch ?? 6 });
    // the mirrored half is drawn from the same horse, so the lead leg swaps with it
    if (T.lead === 'L' && base.FL === undefined && base.FR === undefined) Object.assign(pose, { FL: [58, 6, null], FR: [30, 46, null] });
    list.push({ x: k * h * 0.5, z: h * 0.9 - Math.abs(k) * h * 0.05, yaw: k * spread, mirror: side < 0, pose, mouth: T.mouth });
  }
  const z0 = -h * 0.58;
  const team = drawTeam(g, { h, horses: list, common: { build: o.build, mane: o.mane, tail: o.tail, detail: o.detail }, harness: o.harness === false ? false : {} });
  const c = car(g, h, z0);
  if (!g.far) {
    // the pole with the yoke over the withers of the inner pair
    const seg = g.near ? 6 : 3, tip = [0, h * 0.86, h * 1.18], yoke = [0, h * 0.84, h * 0.98];
    tube(g, { path: [[0, h * 0.42, z0 + c.r * 0.7], [0, h * 0.5, h * 0.2], yoke, tip], radii: [h * 0.03, h * 0.028, h * 0.024, h * 0.018], segments: seg });
    if (n > 1) {
      const inner = team.slice().sort((a, b) => Math.abs(a.q.x) - Math.abs(b.q.x)).slice(0, 2).map((t) => t.to(t.K.withers));
      tube(g, { path: [[inner[0][0], yoke[1] + h * 0.1, yoke[2]], [inner[0][0] * 0.4, yoke[1] + h * 0.05, yoke[2]], yoke, [inner[1][0] * 0.4, yoke[1] + h * 0.05, yoke[2]], [inner[1][0], yoke[1] + h * 0.1, yoke[2]]], r: h * 0.018, segments: seg });
    }
    if (o.harness !== false && g.near) for (const t of team) {
      // the reins: from both rings of the bit past the neck to the rim of the car
      const s = Math.sign(t.q.x) || 1, end = [s * c.r * 0.5, c.rim + h * 0.03, z0 + c.r * 0.7];
      for (const b of t.K.bit) {
        const a = t.to(b), m = t.to([b[0] < 0 ? -h * 0.16 : h * 0.16, t.K.withers[1] - h * 0.02, t.K.withers[2]]);
        tube(g, { path: [a, [(a[0] + m[0]) / 2, (a[1] + m[1]) / 2 - h * 0.03, (a[2] + m[2]) / 2], m, [(m[0] + end[0]) / 2, (m[1] + end[1]) / 2 - h * 0.04, (m[2] + end[2]) / 2], end], r: h * 0.006, segments: 3 });
      }
    }
  }
  const fo = o.figure === undefined ? { pose: 'victory', wings: { raise: 55, sweep: 50, span: 0.8 }, holdR: 'wreath' } : o.figure;
  if (fo) {
    g.push().at(0, c.floor, z0);
    figure(g, { h: h * 1.5, ...fo });
    g.pop();
  }
  if (o.attendants) for (const s of [-1, 1]) {
    const to = team.reduce((a, b) => (s * b.q.x > s * a.q.x ? b : a));
    g.push().at(to.q.x + s * h * 0.42, 0, h * 1.15).rotY(-s * 24);
    // one steps out, the other holds back
    const lead = s < 0 ? [96, 40, 20] : [112, 55, 34], low = s < 0 ? [18, 50, 14] : [30, 62, 40];
    figure(g, { h: h * 1.2, pose: { base: 'stride', armR: s < 0 ? low : lead, armL: s < 0 ? lead : low, look: -s * 20 }, robe: 'short', cloak: true, helmet: true, seed: 3 + s, [s < 0 ? 'holdR' : 'holdL']: { type: 'spear', h: 1.35 } });
    g.pop();
  }
  return g;
}

/** A surface of the parameters `u` (0..1 round, the front at 0.5) and `v` (0..1 up) with smooth normals. */
function skin(g, F, nu, nv, fn, closed = true, flip = false) {
  const P = [], C = [];
  for (let i = 0; i <= nv; i++) {
    const row = [], c = [];
    for (let j = 0; j < nu + (closed ? 0 : 1); j++) {
      const q = fn(j / nu, i / nv);
      row.push(q);
      c.push(q[3] || 0);
    }
    P.push(row);
    C.push(c);
  }
  grid(g, F, P, { closed, flip, cav: C });
}

const bump = (x, y, cx, cy, sx, sy) => Math.exp(-(((x - cx) / sx) ** 2) - ((y - cy) / sy) ** 2);

/** An oval shield leaning on the trophy: a rim, a domed field, a boss with rays. */
function shield(g, h, w) {
  const n = g.near ? 20 : 8;
  g.push().scale(w / h, 1, 1).rotX(90);
  lathe(g, { profile: g.near ? [[h * 0.5, -h * 0.02], [h * 0.5, h * 0.02], [h * 0.455, h * 0.035], [h * 0.44, h * 0.015], [h * 0.24, h * 0.055], [h * 0.12, h * 0.065]] : [[h * 0.5, 0], [h * 0.46, h * 0.03], [0, h * 0.07]], segments: n, crease: 40 });
  if (g.near) {
    lathe(g, { profile: [[h * 0.26, h * 0.05], [h * 0.12, h * 0.085], [h * 0.1, h * 0.12], [0, h * 0.15]], segments: 16, lobes: 8, lobeDepth: 0.2, crease: 50 });
    cyl(g, { r: h * 0.49, h: 0.001, y: -h * 0.02, segments: n });
  }
  g.pop();
}

/** A banner on a staff leaning by `lean` degrees, its cloth in folds on the outer side `s`. */
function banner(g, F, h, s, lean) {
  g.push().rotZ(-s * lean);
  capsule(g, [0, 0, 0], [0, h, 0], h * 0.012, h * 0.01, { segments: g.near ? 5 : 3, caps: false });
  g.push().at(0, h, 0);
  if (g.near) lathe(g, { profile: [[h * 0.011, 0], [h * 0.022, h * 0.012], [h * 0.012, h * 0.025], [h * 0.032, h * 0.05], [0, h * 0.13]], sides: 4 });
  else lathe(g, { profile: [[h * 0.03, 0], [0, h * 0.12]], sides: 4 });
  g.pop();
  const w = h * 0.3, H = h * 0.4, nu = g.near ? 10 : 4, nv = g.near ? 4 : 1;
  // the cloth seen from the front and from behind
  for (const side of [1, -1]) {
    skin(g, F, nu, nv, (u, v) => {
      const x = u * w, fold = Math.sin(u * 9.5 + v * 1.4) * h * 0.022 * (0.35 + u);
      return [s * x, h * 0.93 - (1 - v) * H * (1 + 0.05 * Math.sin(u * 7)) - u * u * h * 0.1, fold + side * h * 0.004, side > 0 ? 0.35 - 0.35 * Math.sin(u * 9.5 + v * 1.4) : 0.4];
    }, false, s * side < 0);
  }
  g.pop();
}

/**
 * A trophy of arms `h` metres high against a wall or on a pedestal (facing +z): a muscle cuirass with two rows of straps and
 * a plumed helmet on a post, two oval shields leaning at its foot, two banners, spears, an axe and a quiver behind it.
 * `spears: false`, `banners: false`, `shields: false` leave them out; `detail`: `'low'` makes the near level a third as
 * heavy (the default under 1.2 m).
 * @param {import('../geo.js').Geo} g
 * @param {{h?: number, spears?: boolean, banners?: boolean, shields?: boolean, detail?: string}} o
 */
export function trophy(g, o = {}) {
  const h = o.h || 2.5, low = o.detail ? o.detail === 'low' : h < 1.2;
  if (g.far) {
    // a cross of two slabs, narrow at the foot and the helmet
    g.push();
    box(g, { w: h * 0.5, h: h * 0.62, d: h * 0.16, y: 0 });
    box(g, { w: h * 0.2, h: h * 0.34, d: h * 0.14, y: h * 0.62, open: 'b' });
    g.pop();
    return g;
  }
  const near = g.near && !low;
  g.push();
  {
    const F = new Finish(g, h * 1.3);
    // what crosses behind
    if (o.spears !== false) for (const s of [-1, 1]) {
      for (const [x, a, l] of near ? [[0.1, 24, 1.02], [0.16, 38, 0.86]] : [[0.12, 28, 1.0]]) {
        g.push().at(-s * h * x, h * 0.08, -h * 0.05).rotZ(-s * a);
        capsule(g, [0, 0, 0], [0, h * l * 0.92, 0], h * 0.011, h * 0.009, { segments: g.near ? 5 : 3, caps: false });
        g.push().at(0, h * l * 0.92, 0);
        lathe(g, { profile: g.near ? [[h * 0.01, 0], [h * 0.02, h * 0.01], [h * 0.012, h * 0.022], [h * 0.028, h * 0.045], [0, h * 0.12]] : [[h * 0.026, 0], [0, h * 0.1]], sides: 4 });
        g.pop();
        g.pop();
      }
    }
    if (o.banners !== false) for (const s of [-1, 1]) {
      g.push().at(s * h * 0.05, h * 0.12, -h * 0.03);
      banner(g, F, h * 0.82, s, 30);
      g.pop();
    }
    // the post
    box(g, { w: h * 0.05, h: h * 0.3, d: h * 0.05 });
    // the cuirass: waist, belly, breast, shoulders, neck
    const R = [[0, 0.112, 0.082], [0.12, 0.118, 0.088], [0.3, 0.118, 0.085], [0.55, 0.148, 0.102], [0.72, 0.158, 0.1], [0.86, 0.146, 0.08], [0.95, 0.09, 0.062], [1, 0.062, 0.055]];
    const at = (v, k) => { let i = 0; while (i < R.length - 2 && v > R[i + 1][0]) i++; const t = (v - R[i][0]) / (R[i + 1][0] - R[i][0]), e = t * t * (3 - 2 * t); return R[i][k] + (R[i + 1][k] - R[i][k]) * e; };
    skin(g, F, near ? 26 : g.near ? 14 : 7, near ? 16 : g.near ? 9 : 4, (u, v) => {
      const a = (u - 0.5) * 2 * Math.PI, x = Math.sin(a), front = Math.max(0, Math.cos(a));
      let d = 0, c = 0;
      if (g.near) {
        // breast, the arch of the ribs, the belly in blocks
        d += 0.03 * (bump(x, v, 0.42, 0.68, 0.3, 0.13) + bump(x, v, -0.42, 0.68, 0.3, 0.13)) * front;
        d += 0.012 * (bump(x, v, 0.2, 0.42, 0.15, 0.06) + bump(x, v, -0.2, 0.42, 0.15, 0.06) + bump(x, v, 0.19, 0.27, 0.14, 0.055) + bump(x, v, -0.19, 0.27, 0.14, 0.055)) * front;
        d -= 0.012 * bump(x, v, 0, 0.45, 0.05, 0.3) * front;
        d += 0.012 * bump(0, v, 0, 0.03, 1, 0.045);
        c = 0.8 * bump(x, v, 0, 0.45, 0.07, 0.28) * front + 0.5 * bump(0, v, 0, 0.09, 1, 0.03) + 0.6 * front * bump(0, v - 0.56 + 0.12 * Math.abs(x), 0, 0, 1, 0.025);
      }
      return [x * h * (at(v, 1) + d * 0.6), h * (0.345 + v * 0.31), Math.cos(a) * h * (at(v, 2) + d), Math.min(1, c)];
    });
    // the stumps of the sleeves with their straps
    for (const s of [-1, 1]) {
      g.push().at(s * h * 0.142, h * 0.585, 0).rotZ(s * 62);
      lathe(g, { profile: [[h * 0.075, -h * 0.075], [h * 0.066, -h * 0.02], [h * 0.05, h * 0.02]], segments: g.near ? 12 : 5, lobes: g.near ? 6 : 0, lobeDepth: 0.14 });
      g.pop();
    }
    // two rows of straps under the waist
    const rows = near ? [[0.35, 0.1, 0.118, 0.13, 11], [0.3, 0.15, 0.11, 0.142, 12]] : [[0.35, 0.18, 0.112, 0.145, 8]];
    for (const [y, l, r0, r1, m] of rows) {
      if (!g.near) { lathe(g, { profile: [[h * r1, h * (y - l)], [h * r0, h * y]], segments: 6 }); continue; }
      for (let i = 0; i < m; i++) {
        const a = ((i + 0.5) / m) * 2 * Math.PI, q = 0.74, w = (Math.PI * r1 * h) / m * 0.9, d = [Math.sin(a), Math.cos(a) * q], t = [Math.cos(a), -Math.sin(a) * q];
        if (d[1] < -0.5) continue;
        const P = (k, yy, r, o1 = 0) => [d[0] * h * (r + o1) + t[0] * w * k, h * yy, d[1] * h * (r + o1) + t[1] * w * k];
        const e = 0.01;
        // a strap with a raised middle and a rounded end
        g.quad(P(-1, y - l * 0.82, r1), P(0, y - l * 0.86, r1, e), P(0, y, r0, e), P(-1, y, r0));
        g.quad(P(0, y - l * 0.86, r1, e), P(1, y - l * 0.82, r1), P(1, y, r0), P(0, y, r0, e));
        g.face([P(-1, y - l * 0.82, r1), P(0, y - l, r1), P(0, y - l * 0.86, r1, e)]);
        g.face([P(0, y - l * 0.86, r1, e), P(0, y - l, r1), P(1, y - l * 0.82, r1)]);
      }
    }
    // the helmet: bowl, brow, neck guard, cheek pieces, a crest of horsehair
    const y = h * 0.665, r = h * 0.072;
    skin(g, F, g.near ? (near ? 18 : 10) : 6, g.near ? (near ? 10 : 6) : 3, (u, v) => {
      const a = (u - 0.5) * 2 * Math.PI, c = Math.cos(a), t = v * Math.PI * 0.5;
      const lip = v < 0.12 ? 1.16 - v * 1.2 : 1;
      const drop = v < 0.3 ? (c > 0.25 ? 0.03 * (c - 0.25) : -0.05 * (0.25 - c)) * (1 - v / 0.3) : 0;
      return [Math.sin(a) * r * 0.86 * Math.cos(t) * lip, y + r * 0.65 + (Math.sin(t) * 1.05 + drop * 14) * r, c * r * 1.08 * Math.cos(t) * lip, v > 0.1 && v < 0.2 ? 0.6 : 0];
    });
    lathe(g, { profile: [[r * 0.72, y - r * 0.2], [r * 0.62, y + r * 0.4], [r * 0.66, y + r * 0.75]], segments: g.near ? 10 : 4 });
    if (g.near) for (const s of [-1, 1]) {
      const X = s * r * 0.72;
      g.quad(...(s > 0 ? [[X, y - r * 0.35, r * 0.62], [X * 1.05, y - r * 0.1, r * 0.1], [X * 1.1, y + r * 0.75, r * 0.05], [X * 1.02, y + r * 0.75, r * 0.72]] : [[X * 1.05, y - r * 0.1, r * 0.1], [X, y - r * 0.35, r * 0.62], [X * 1.02, y + r * 0.75, r * 0.72], [X * 1.1, y + r * 0.75, r * 0.05]]));
    }
    const m = near ? 12 : 5, path = [], radii = [];
    for (let i = 0; i <= m; i++) {
      const t = i / m, a = (52 + 150 * t) * DEG;
      path.push([0, y + r * 0.62 + Math.sin(a) * r * (1.38 + 0.06 * Math.sin(t * 40)), Math.cos(a) * r * 1.5]);
      radii.push(r * (0.14 + 0.24 * Math.sin(Math.PI * Math.min(1, t * 1.15 + 0.05))) * (i % 2 && near ? 1.1 : 0.92));
    }
    tube(g, { path, radii, segments: g.near ? (near ? 6 : 4) : 3 });
    // the shields at the foot
    if (o.shields !== false) for (const s of [-1, 1]) {
      g.push().at(s * h * 0.185, h * 0.205, h * 0.1).rotZ(s * 17).rotY(s * 16).rotX(-9);
      shield(g, h * 0.42, h * 0.29);
      g.pop();
    }
    if (near) {
      // an axe on one side, a quiver with arrows on the other
      g.push().at(-h * 0.22, h * 0.3, -h * 0.01).rotZ(20);
      capsule(g, [0, -h * 0.2, 0], [0, h * 0.24, 0], h * 0.01, h * 0.01, { segments: 5 });
      g.face([[-h * 0.02, h * 0.12, h * 0.014], [h * 0.0, h * 0.13, h * 0.014], [0, h * 0.21, h * 0.014], [-h * 0.02, h * 0.22, h * 0.014], [-h * 0.09, h * 0.245, h * 0.002], [-h * 0.1, h * 0.17, h * 0.002], [-h * 0.09, h * 0.1, h * 0.002]], { concave: true });
      g.pop();
      g.push().at(h * 0.2, h * 0.28, -h * 0.01).rotZ(-26);
      cyl(g, { r: h * 0.026, r2: h * 0.036, h: h * 0.26, y: -h * 0.06, segments: 8 });
      for (let i = 0; i < 4; i++) capsule(g, [h * (i - 1.5) * 0.013, h * 0.19, (i % 2) * h * 0.012], [h * (i - 1.5) * 0.02, h * 0.27, (i % 2) * h * 0.012], h * 0.006, h * 0.011, { segments: 4 });
      g.pop();
    }
  }
  g.pop();
  return g;
}
