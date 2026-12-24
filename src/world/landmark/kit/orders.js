/**
 * The classical orders (docs/style/landmarks.md §1.2): columns, pilasters, entablatures, pediments, colonnades,
 * porticoes, arcades and balustrades from a few numbers. Units are metres and degrees.
 *
 * Proportions are in lower diameters `D`: Greek Doric 5.5 D high without a base, Tuscan 7, Roman Doric 8,
 * Ionic 9, Corinthian and Composite 10; the shaft narrows to 0.85 D with entasis in the upper two thirds.
 */
import { box, lathe, cyl, sweep, sweepV, prism, profiles, stylobate, wallOpenings, archPoints, arch } from './solids.js';
import { PATTERN } from '../mats.js';

const DEG = Math.PI / 180;

/**
 * The orders: `ratio` = column height in lower diameters, `base` and `cap` = their heights in diameters,
 * `capW` = width of the abacus in diameters, `flutes`, `ent` = entablature height as a share of the column,
 * `parts` = shares of architrave, frieze and cornice.
 */
export const ORDERS = Object.freeze({
  greekDoric: { ratio: 5.5, base: 0, cap: 0.45, capW: 1.3, flutes: 20, fluted: true, ent: 0.33, parts: [0.36, 0.38, 0.26] },
  tuscan: { ratio: 7, base: 0.5, cap: 0.5, capW: 1.25, flutes: 0, fluted: false, ent: 0.25, parts: [0.3, 0.3, 0.4] },
  doric: { ratio: 8, base: 0.5, cap: 0.5, capW: 1.25, flutes: 20, fluted: false, ent: 0.25, parts: [0.27, 0.37, 0.36] },
  ionic: { ratio: 9, base: 0.5, cap: 0.5, capW: 1.4, flutes: 24, fluted: false, ent: 0.225, parts: [0.3, 0.3, 0.4] },
  corinthian: { ratio: 10, base: 0.5, cap: 1.15, capW: 1.5, flutes: 24, fluted: false, ent: 0.22, parts: [0.3, 0.3, 0.4] },
  composite: { ratio: 10, base: 0.5, cap: 1.15, capW: 1.5, flutes: 24, fluted: false, ent: 0.22, parts: [0.3, 0.3, 0.4] },
});

function orderOf(name) {
  return ORDERS[name] || ORDERS.tuscan;
}

/** Shaft radius at height share `t` (0 bottom, 1 top): straight in the lower third, then the entasis curve. */
export function entasis(R, rTop, t) {
  if (t <= 1 / 3) return R;
  const s = (t - 1 / 3) / (2 / 3);
  return R - (R - rTop) * (0.35 * s + 0.65 * s * s);
}

function clamp(v, a, b) {
  return v < a ? a : v > b ? b : v;
}

/** An acanthus leaf facing +z: a bent tongue `w` wide and `h` high whose tip curls `out` metres forward. */
function leaf(g, w, h, out) {
  const a = [-w / 2, 0, 0], b = [w / 2, 0, 0];
  const c = [w * 0.46, h * 0.6, out * 0.3], d = [-w * 0.46, h * 0.6, out * 0.3];
  const e = [w * 0.2, h, out], f = [-w * 0.2, h, out];
  g.quad(a, b, c, d);
  g.quad(d, c, e, f);
  // the turned-over tip and its underside
  const t0 = [w * 0.16, h * 0.86, out * 1.12], t1 = [-w * 0.16, h * 0.86, out * 1.12];
  g.quad(f, e, t0, t1);
  g.quad(t1, t0, [w * 0.3, h * 0.72, out * 0.35], [-w * 0.3, h * 0.72, out * 0.35]);
}

function capital(g, name, O, d, rTop, capH, segs) {
  const R = d / 2;
  const aw = O.capW * d; // abacus width
  if (g.far) {
    if (name === 'corinthian' || name === 'composite') lathe(g, { profile: [[rTop, 0], [aw * 0.42, capH * 0.85]], sides: 4, start: 45 });
    box(g, { w: aw, d: aw, y: capH * (name === 'corinthian' || name === 'composite' ? 0.85 : 0.5), h: capH * (name === 'corinthian' || name === 'composite' ? 0.15 : 0.5), open: 't' });
    return;
  }
  if (name === 'ionic') {
    const eh = capH * 0.38;
    lathe(g, { profile: [[rTop, 0], [rTop * 1.04, eh * 0.3], [rTop * 1.2, eh * 0.75], [rTop * 1.22, eh]], segments: segs });
    const vr = capH * 0.46, vy = capH * 0.5, vx = aw / 2 - vr * 0.55, len = rTop * 2.1;
    // the cushion between the volutes and the scrolls themselves (axes run front to back)
    box(g, { w: vx * 2, d: len, y: eh * 0.9, h: capH * 0.86 - eh * 0.9, open: 'b' });
    for (const s of [-1, 1]) {
      g.push().at(s * vx, vy, -len / 2).rotX(90);
      cyl(g, { r: vr, h: len, segments: g.seg(12, 8), capBottom: true });
      if (g.near) {
        // the eye of the volute and its rim, front and back
        cyl(g, { r: vr * 0.3, h: len + 0.04 * d, y: -0.02 * d, segments: 6, capBottom: true });
      }
      g.pop();
    }
    box(g, { w: aw * 0.86, d: aw * 0.86, y: capH * 0.86, h: capH * 0.14 });
    return;
  }
  if (name === 'corinthian' || name === 'composite') {
    const bell = capH * 0.86;
    const rb = aw * 0.36;
    if (g.mid) {
      lathe(g, { profile: [[rTop, 0], [rTop * 1.12, bell * 0.45], [rb, bell * 0.8], [rb * 1.12, bell]], segments: 8, lobes: 8, lobeDepth: 0.06 });
      box(g, { w: aw * 0.9, d: aw * 0.9, y: bell, h: capH - bell });
      return;
    }
    lathe(g, { profile: [[rTop, 0], [rTop * 1.03, bell * 0.35], [rTop * 1.12, bell * 0.7], [rb, bell * 0.93], [rb * 1.05, bell]], segments: segs });
    // two rows of eight leaves
    const lw = (2 * Math.PI * rTop) / 8;
    for (let row = 0; row < 2; row++) {
      const y0 = row * bell * 0.3, lh = bell * (row ? 0.42 : 0.36), rr = rTop * (row ? 1.02 : 1.0);
      for (let i = 0; i < 8; i++) {
        g.push().rotY((i + row * 0.5) * 45).at(0, y0, rr);
        leaf(g, lw * 0.92, lh, d * (row ? 0.17 : 0.13));
        g.pop();
      }
    }
    // corner volutes under the horns of the abacus
    const big = name === 'composite';
    const vr = capH * (big ? 0.2 : 0.11);
    for (let i = 0; i < 4; i++) {
      g.push().rotY(45 + i * 90).at(0, bell - vr * (big ? 0.9 : 0.7), aw * 0.62 - vr);
      g.rotZ(90).at(0, -vr * (big ? 0.5 : 0.4), 0);
      cyl(g, { r: vr, h: vr * (big ? 1.0 : 0.8), segments: big ? 10 : 6, capBottom: true });
      g.pop();
    }
    if (big) lathe(g, { profile: [[rb * 0.9, bell * 0.72], [rb * 1.08, bell * 0.8], [rb * 1.08, bell * 0.9], [rb * 0.95, bell * 0.94]], segments: segs });
    // abacus with concave sides
    const c = aw / 2, m = c * 0.8, k = c * 0.88;
    prism(g, { pts: [[-c, -k], [-k, -c], [0, -m], [k, -c], [c, -k], [m, 0], [c, k], [k, c], [0, m], [-k, c], [-c, k], [-m, 0]], y0: bell, y1: capH });
    return;
  }
  // Tuscan, Doric, Greek Doric: necking, echinus, square abacus
  const greek = name === 'greekDoric';
  const neck = greek ? 0 : capH * 0.3, ech = capH * (greek ? 0.55 : 0.36), ab = capH - neck - ech;
  const re = aw * (greek ? 0.5 : 0.47);
  const prof = [[rTop, 0]];
  if (neck > 0) prof.push([rTop, neck * 0.7], [rTop * 1.06, neck * 0.78], [rTop * 1.06, neck]);
  if (greek) prof.push([rTop * 1.05, ech * 0.15], [re * 0.9, ech * 0.75], [re, ech]);
  else prof.push([rTop * 1.1, neck + ech * 0.25], [re * 0.93, neck + ech * 0.75], [re, neck + ech]);
  lathe(g, { profile: prof, segments: segs });
  box(g, { w: aw, d: aw, y: neck + ech, h: ab });
}

/**
 * A free-standing column of the given order on `x, y, z` (centre of the foot).
 *
 * - `order`: `'tuscan' | 'doric' | 'greekDoric' | 'ionic' | 'corinthian' | 'composite'`;
 * - `h`: total height with base and capital; `d`: lower diameter (default `h / ratio` of the order);
 * - `fluted`: flutes drawn by the shader (default: only Greek Doric); `taper`: upper / lower diameter (0.85);
 * - `mat`, `capMat`, `baseMat`: materials of shaft, capital, base (default: the current material);
 * - `base: false` leaves the base out; `plinth: false` only the square slab under it;
 * - `rot`: degrees about the vertical axis; `segments`: steps round the shaft.
 * @param {import('./geo.js').Geo} g
 * @param {Object} o
 * @returns {{d: number, h: number, top: number, abacus: number, baseH: number, capH: number}}
 */
export function column(g, o = {}) {
  const name = ORDERS[o.order] ? o.order : 'tuscan';
  const O = orderOf(name);
  const h = o.h || 6;
  const d = o.d || h / O.ratio;
  const R = d / 2, rTop = R * (o.taper || 0.85);
  const baseH = o.base === false ? 0 : O.base * d;
  const capH = O.cap * d;
  const shaftH = h - baseH - capH;
  const segs = o.segments || (g.near ? clamp(Math.round((9 + d * 5) * g.quality), 8, 24) : g.mid ? 8 : 4);
  g.push().at(o.x || 0, o.y || 0, o.z || 0);
  if (o.rot) g.rotY(o.rot);
  if (o.mat) g.mat(o.mat);
  const shaftMat = g.cur.slice();
  // base
  if (baseH > 0 && !g.far) {
    if (o.baseMat) g.mat(o.baseMat);
    const ph = o.plinth === false ? 0 : baseH * 0.32;
    if (ph > 0) box(g, { w: d * 1.36, d: d * 1.36, h: ph, open: 'b' });
    const b = baseH - ph;
    if (g.mid) lathe(g, { profile: [[R * 1.3, ph], [R * 1.3, ph + b * 0.45], [R * 1.05, ph + b]], segments: segs });
    else if (name === 'tuscan' || name === 'doric') {
      lathe(g, { profile: [[R * 1.28, ph], [R * 1.36, ph + b * 0.3], [R * 1.3, ph + b * 0.62], [R * 1.1, ph + b * 0.72], [R * 1.1, ph + b * 0.9], [R, ph + b]], segments: segs });
    } else {
      // Attic base: torus, scotia, torus
      lathe(g, {
        profile: [
          [R * 1.3, ph], [R * 1.37, ph + b * 0.17], [R * 1.3, ph + b * 0.36], [R * 1.16, ph + b * 0.42], [R * 1.13, ph + b * 0.58],
          [R * 1.2, ph + b * 0.64], [R * 1.24, ph + b * 0.76], [R * 1.17, ph + b * 0.9], [R, ph + b],
        ],
        segments: segs,
        crease: 50,
      });
    }
    g.cur = shaftMat.slice();
  }
  // shaft
  const y0 = g.far ? 0 : baseH;
  const sh = g.far ? shaftH + baseH : shaftH;
  const fluted = o.fluted === undefined ? O.fluted : o.fluted;
  if (fluted && !g.far) g.mat({ pattern: PATTERN.flutes, param: O.flutes || 20 });
  const rows = g.near ? [0, 1 / 3, 0.56, 0.8, 1] : g.mid ? [0, 0.45, 1] : [0, 1];
  lathe(g, { profile: rows.map((t) => [entasis(R, rTop, t), y0 + sh * t]), segments: segs, crease: 60 });
  g.cur = shaftMat.slice();
  // astragal under the capital
  if (g.near && name !== 'greekDoric') {
    lathe(g, { profile: [[rTop, baseH + shaftH - d * 0.09], [rTop * 1.07, baseH + shaftH - d * 0.07], [rTop * 1.07, baseH + shaftH - d * 0.04], [rTop, baseH + shaftH - d * 0.02]], segments: segs });
  }
  // capital
  if (o.capMat) g.mat(o.capMat);
  g.at(0, baseH + shaftH, 0);
  capital(g, name, O, d, rTop, capH, segs);
  g.pop();
  return { d, h, top: (o.y || 0) + h, abacus: O.capW * d, baseH, capH };
}

/**
 * A pilaster on the wall plane `z` (the wall faces +z): `x` = its middle, `y` = its foot.
 * `w` = width (the "diameter"), `proj` = how far it stands out (default `w * 0.18`); the rest as for `column`.
 * `half: true` draws an engaged half-column instead of a flat pilaster.
 * @param {import('./geo.js').Geo} g
 * @param {Object} o
 * @returns {{d: number, h: number, top: number, proj: number}}
 */
export function pilaster(g, o = {}) {
  const name = ORDERS[o.order] ? o.order : 'tuscan';
  const O = orderOf(name);
  const h = o.h || 6;
  const w = o.w || o.d || h / O.ratio;
  if (o.half) {
    g.push().at(o.x || 0, o.y || 0, o.z || 0);
    column(g, { ...o, x: 0, y: 0, z: 0, d: w, h, half: undefined });
    g.pop();
    return { d: w, h, top: (o.y || 0) + h, proj: w / 2 };
  }
  const proj = o.proj || w * 0.18;
  const baseH = o.base === false ? 0 : O.base * w;
  const capH = O.cap * w;
  const shaftH = h - baseH - capH;
  g.push().at(o.x || 0, o.y || 0, o.z || 0);
  if (o.mat) g.mat(o.mat);
  const shaftMat = g.cur.slice();
  const three = (hw, p) => [[-hw, 0], [-hw, p], [hw, p], [hw, 0]];
  if (g.far) {
    box(g, { w, d: proj, z: proj / 2, h, open: 'kb' });
    g.pop();
    return { d: w, h, top: (o.y || 0) + h, proj };
  }
  if (baseH > 0) {
    if (o.baseMat) g.mat(o.baseMat);
    const e = w * 0.16;
    sweep(g, {
      path: three(w / 2, proj),
      profile: g.near
        ? [[e, 0], [e, baseH * 0.32], [e * 0.9, baseH * 0.34], [e, baseH * 0.5], [e * 0.45, baseH * 0.62], [e * 0.6, baseH * 0.8], [0, baseH]]
        : [[e, 0], [e, baseH * 0.5], [0, baseH]],
      caps: false,
    });
    g.cur = shaftMat.slice();
  }
  // shaft: front with optional flutes, two returns
  const hw = w / 2;
  const fluted = o.fluted === undefined ? O.fluted : o.fluted;
  const yb = baseH, yt = baseH + shaftH;
  g.quad([-hw, yb, 0], [-hw, yb, proj], [-hw, yt, proj], [-hw, yt, 0]);
  g.quad([hw, yb, proj], [hw, yb, 0], [hw, yt, 0], [hw, yt, proj]);
  if (fluted) g.mat({ pattern: PATTERN.flutes, param: 7 });
  g.quad([-hw, yb, proj], [hw, yb, proj], [hw, yt, proj], [-hw, yt, proj], fluted ? [[0.04, yb], [0.96, yb], [0.96, yt], [0.04, yt]] : undefined);
  g.cur = shaftMat.slice();
  // capital
  if (o.capMat) g.mat(o.capMat);
  const aw = (O.capW * w) / 2 - hw; // overhang of the abacus
  if (name === 'ionic') {
    sweep(g, { path: three(hw, proj), y: yt, profile: [[0, 0], [aw * 0.3, capH * 0.2], [aw * 0.3, capH * 0.86], [aw * 0.6, capH * 0.86], [aw * 0.6, capH], [0, capH]], caps: false });
    const vr = capH * 0.44;
    for (const s of [-1, 1]) {
      g.push().at(s * (hw + aw - vr * 0.6), yt + capH * 0.48, 0).rotX(90);
      cyl(g, { r: vr, h: proj + aw * 0.5, segments: g.seg(10, 6) });
      g.pop();
    }
  } else if (name === 'corinthian' || name === 'composite') {
    const bell = capH * 0.86;
    sweep(g, { path: three(hw, proj), y: yt, profile: [[0, 0], [w * 0.02, bell * 0.4], [w * 0.1, bell * 0.8], [aw * 0.8, bell], [aw, bell], [aw, capH], [0, capH]], caps: false });
    if (g.near) {
      for (let row = 0; row < 2; row++) {
        const n = row ? 2 : 3;
        for (let i = 0; i < n; i++) {
          g.push().at(-hw + ((i + 0.5) * w) / n, yt + row * bell * 0.3, proj + w * 0.01);
          leaf(g, (w / n) * 0.9, bell * (row ? 0.42 : 0.36), w * (row ? 0.15 : 0.11));
          g.pop();
        }
      }
      for (const s of [-1, 1]) {
        g.push().at(s * (hw + aw * 0.55), yt + bell * 0.82, proj + aw * 0.55);
        box(g, { w: capH * 0.2, d: capH * 0.2, h: capH * 0.2, y: -capH * 0.1 });
        g.pop();
      }
    }
  } else {
    const neck = name === 'greekDoric' ? 0 : capH * 0.3, ech = capH * 0.36;
    sweep(g, {
      path: three(hw, proj),
      y: yt,
      profile: [[0, 0], [0, neck], [aw * 0.3, neck + ech * 0.3], [aw * 0.9, neck + ech], [aw, neck + ech], [aw, capH], [0, capH]],
      caps: false,
    });
  }
  g.pop();
  return { d: w, h, top: (o.y || 0) + h, proj };
}

function pathOf(o) {
  if (o.path) return o.path;
  const x = o.x || 0, z = o.z || 0, w = o.w || 1;
  return [[x - w / 2, z], [x + w / 2, z]];
}

function pathLength(path, closed) {
  let L = 0;
  for (let i = 0; i + 1 < path.length; i++) L += Math.hypot(path[i + 1][0] - path[i][0], path[i + 1][1] - path[i][1]);
  if (closed) L += Math.hypot(path[0][0] - path[path.length - 1][0], path[0][1] - path[path.length - 1][1]);
  return L;
}

/** Walk the straight segments of a plan path: `fn(a, len, deg, index)` in a frame set by `g.at(a).rotY(deg)`. */
export function eachSegment(path, closed, fn) {
  const n = path.length;
  const m = closed ? n : n - 1;
  for (let i = 0; i < m; i++) {
    const a = path[i], b = path[(i + 1) % n];
    const dx = b[0] - a[0], dz = b[1] - a[1];
    const len = Math.hypot(dx, dz);
    if (len < 1e-6) continue;
    fn(a, len, Math.atan2(-dz, dx) / DEG, i, b);
  }
}

/**
 * Entablature: architrave, frieze and cornice with a real section, swept along a plan path with mitred corners.
 *
 * - `path` (`[[x, z], ...]`, left to right seen from outside, `closed` for a ring) or a straight run `w` wide
 *   centred on `x` in the plane `z`; `y` = its underside; `h` = total height;
 * - `order`: sets the shares of architrave / frieze / cornice (override with `parts: [a, f, c]`);
 * - `proj`: projection of the cornice (default 0.42 h);
 * - `depth`: thickness of a free-standing beam (over a colonnade): adds soffit, back and top; 0 = against a wall;
 * - `dentils`: `true` real blocks near (a shader row when the run is longer than 150 m), `'flat'` always the
 *   shader row; `modillions: true` brackets under the corona; `triglyphs: true` on a Doric frieze;
 * - `mat`, `friezeMat`, `corniceMat`.
 * @param {import('./geo.js').Geo} g
 * @param {Object} o
 * @returns {{top: number, h: number, proj: number, friezeY: number, friezeH: number, architraveH: number}}
 */
export function entablature(g, o = {}) {
  const O = orderOf(o.order || 'ionic');
  const path = pathOf(o);
  const closed = !!o.closed;
  const y = o.y || 0, h = o.h || 1.2;
  const parts = o.parts || O.parts;
  const ha = h * parts[0], hf = h * parts[1], hc = h * parts[2];
  const proj = o.proj === undefined ? h * 0.42 : o.proj;
  const depth = o.depth || 0;
  const pa = Math.min(0.06 * h, proj * 0.3);
  g.push();
  if (o.mat) g.mat(o.mat);
  const base = g.cur.slice();
  const caps = o.caps !== false;
  if (g.near) {
    sweep(g, { path, closed, y, caps, profile: [[0, 0], [0, ha * 0.45], [pa * 0.4, ha * 0.47], [pa * 0.4, ha * 0.84], [pa, ha * 0.9], [pa, ha], [0, ha]] });
    if (o.friezeMat) g.mat(o.friezeMat);
    sweep(g, { path, closed, y: y + ha, caps: false, profile: [[0, 0], [0, hf]] });
    g.cur = base.slice();
    if (o.corniceMat) g.mat(o.corniceMat);
    sweep(g, { path, closed, y: y + ha + hf, caps, profile: profiles.cornice(hc, proj) });
  } else {
    sweep(g, { path, closed, y, caps: false, profile: [[0, 0], [0, ha]] });
    if (o.friezeMat) g.mat(o.friezeMat);
    sweep(g, { path, closed, y: y + ha, caps: false, profile: [[0, 0], [0, hf]] });
    g.cur = base.slice();
    if (o.corniceMat) g.mat(o.corniceMat);
    sweep(g, { path, closed, y: y + ha + hf, caps, profile: g.mid ? profiles.corniceSimple(hc, proj) : [[0, 0], [proj, hc * 0.5], [proj, hc], [0, hc]] });
  }
  if (depth > 0) {
    g.cur = base.slice();
    const keep = g.cur[7];
    g.cur[7] = Math.round(keep * 0.62);
    sweep(g, { path, closed, y, caps: false, profile: [[-depth, 0], [0, 0]] });
    g.cur[7] = Math.round(keep * 0.8);
    sweep(g, { path, closed, y, caps: false, profile: [[-depth, h], [-depth, 0]] });
    g.cur[7] = keep;
    sweep(g, { path, closed, y, caps: false, profile: [[0, h], [-depth, h]] });
    if (!closed && caps) {
      const n = path.length;
      const end = (p, from, to, start) => {
        const dx = to[0] - from[0], dz = to[1] - from[1], l = Math.hypot(dx, dz) || 1;
        const nx = -dz / l, nz = dx / l;
        const pts = [[p[0] - nx * depth, y, p[1] - nz * depth], [p[0], y, p[1]], [p[0], y + h, p[1]], [p[0] - nx * depth, y + h, p[1] - nz * depth]];
        g.face(start ? pts : pts.reverse());
      };
      end(path[0], path[0], path[1], true);
      end(path[n - 1], path[n - 2], path[n - 1], false);
    }
  }
  // ornaments
  const total = pathLength(path, closed);
  const yc = y + ha + hf;
  const dent = o.dentils;
  if (dent && !g.far) {
    g.cur = base.slice();
    if (o.corniceMat) g.mat(o.corniceMat);
    const dh = hc * 0.2, dw = hc * 0.13, pitch = hc * 0.21;
    if (g.near && dent !== 'flat' && total < 150) {
      eachSegment(path, closed, (a, len, deg) => {
        g.push().at(a[0], yc + hc * 0.14, a[1]).rotY(deg);
        const n = Math.max(1, Math.floor((len + proj * 0.5) / pitch));
        const start = (len - (n - 1) * pitch) / 2;
        const one = g.part((p) => box(p, { w: dw, h: dh, d: proj * 0.2, z: proj * 0.22, open: 'kt' }));
        for (let i = 0; i < n; i++) g.put(one, start + i * pitch, 0, 0);
        g.pop();
      });
    } else {
      g.mat({ pattern: PATTERN.dentils, param: Math.max(4, pitch * 100) });
      sweep(g, { path, closed, y: yc, caps: false, profile: [[proj * 0.31, hc * 0.14], [proj * 0.31, hc * 0.34]] });
    }
  }
  if (o.modillions && g.near) {
    g.cur = base.slice();
    if (o.corniceMat) g.mat(o.corniceMat);
    const mw = hc * 0.16, pitch = hc * 0.62;
    eachSegment(path, closed, (a, len, deg) => {
      g.push().at(a[0], yc + hc * 0.3, a[1]).rotY(deg);
      const n = Math.max(1, Math.round(len / pitch));
      const one = g.part((p) => box(p, { w: mw, h: hc * 0.14, d: proj * 0.44, z: proj * 0.56, open: 'kt' }));
      for (let i = 0; i < n; i++) g.put(one, ((i + 0.5) * len) / n, 0, 0);
      g.pop();
    });
  }
  if (o.triglyphs && !g.far) {
    g.cur = base.slice();
    const tw = hf * 0.62, pitch = o.triglyphPitch || hf * 1.55;
    eachSegment(path, closed, (a, len, deg) => {
      g.push().at(a[0], y + ha, a[1]).rotY(deg);
      const n = Math.max(1, Math.round(len / pitch));
      const one = g.part((p) => {
        p.mat({ pattern: PATTERN.dentils, param: Math.max(3, (tw / 3) * 100) });
        box(p, { w: tw, h: hf, d: 0.035, z: 0.0175, open: 'kb' });
      });
      for (let i = 0; i < n; i++) g.put(one, ((i + 0.5) * len) / n, 0, 0);
      g.pop();
    });
  }
  g.pop();
  return { top: y + h, h, proj, friezeY: y + ha, friezeH: hf, architraveH: ha };
}

/**
 * Pediment over a front `w` wide: raking cornices with a real section, a recessed tympanum and (optionally) the
 * roof behind. `x` = middle, `y` = top of the horizontal cornice, `z` = plane of the frieze below.
 *
 * - `rise`: height of the apex (default `w * 0.125`... landmarks.md §1.2); `type`: `'triangle'` | `'segment'`;
 * - `cornice`: `{ h, proj }` of the raking cornice (default 0.045 w and the same projection);
 * - `recess`: how far the tympanum sits behind the frieze plane (default 0.1); `tympanumMat`, `mat`;
 * - `depth`: length of the roof behind the pediment (0 = none), drawn in `roofMat`.
 * Returns `{ apex, rise, tympanum }`, `tympanum` being the triangle `[[x, y], ...]` for a relief.
 * @param {import('./geo.js').Geo} g
 * @param {Object} o
 */
export function pediment(g, o = {}) {
  const w = o.w || 6;
  const rise = o.rise === undefined ? w * 0.125 : o.rise;
  const x = o.x || 0, y = o.y || 0, z = o.z || 0;
  const ch = (o.cornice && o.cornice.h) || w * 0.045;
  const cp = (o.cornice && o.cornice.proj) || ch;
  const recess = o.recess === undefined ? 0.1 : o.recess;
  const seg = o.type === 'segment';
  g.push();
  if (o.mat) g.mat(o.mat);
  const base = g.cur.slice();
  // the line the raking cornice stands on: from the eaves (the tips of the horizontal cornice) to the apex
  const hw = w / 2 + cp;
  let line;
  if (seg) {
    const n = g.seg(14, 8, 4);
    line = archPoints(hw * 2, rise, n).map((p) => [x + p[0], y + p[1]]);
  } else line = [[x - hw, y], [x, y + rise], [x + hw, y]];
  const prof = g.near ? profiles.cornice(ch, cp) : [[0, 0], [cp, ch * 0.5], [cp, ch], [0, ch]];
  sweepV(g, { path: line, profile: prof.map((p) => [p[0] + 0.001, p[1]]), z, caps: true });
  // the top of the rake back to the wall plane is part of the profile; tympanum
  if (o.tympanumMat) g.mat(o.tympanumMat);
  const keep = g.cur[7];
  g.cur[7] = Math.round(keep * 0.85);
  // it runs up behind the raking cornice: seen from below, the sky would show through the recess
  const up = Math.min(ch * 0.6, recess * 5), zt = z - recess;
  if (seg) g.face(line.slice().reverse().map((p) => [p[0], p[1], zt]), { concave: true });
  else g.face([[x - hw, y, zt], [x + hw, y, zt], [x + hw, y + up, zt], [x, y + rise + up, zt], [x - hw, y + up, zt]]);
  g.cur[7] = keep;
  g.cur = base.slice();
  const depth = o.depth || 0;
  if (depth > 0) {
    // roof planes follow the top of the raking cornice
    const off = ch;
    // the cheeks: the eaves lie a cornice's height above the horizontal cornice, seen from the side the sky would show between
    for (const [a, b, s] of [[line[0], line[1], -1], [line[line.length - 1], line[line.length - 2], 1]]) {
      const l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, tx = a[0] + (s * Math.abs(b[1] - a[1]) * off) / l, ty = a[1] + (Math.abs(b[0] - a[0]) * off) / l;
      const lo = [a[0], a[1], z - depth], lf = [a[0], a[1], z], tf = [tx, ty, z], tb = [tx, ty, z - depth];
      if (s < 0) g.quad(lo, lf, tf, tb);
      else g.quad(lf, lo, tb, tf);
    }
    if (o.roofMat) g.mat(o.roofMat);
    for (let i = 0; i + 1 < line.length; i++) {
      const a = line[i], b = line[i + 1];
      const dx = b[0] - a[0], dy = b[1] - a[1], l = Math.hypot(dx, dy) || 1;
      const ox = (-dy / l) * off, oy = (dx / l) * off;
      g.quad([a[0] + ox, a[1] + oy, z + cp], [b[0] + ox, b[1] + oy, z + cp], [b[0] + ox, b[1] + oy, z - depth], [a[0] + ox, a[1] + oy, z - depth]);
    }
  }
  g.pop();
  return { apex: y + rise + ch, rise, tympanum: [[x - w / 2, y], [x + w / 2, y], [x, y + rise]] };
}

/**
 * Points on a circle or an arc, in plan, listed left to right as seen from outside (ready for `colonnade`,
 * `entablature`, `sweep`, `balustrade`). Angles in degrees from local +z (the front) towards +x.
 * A full circle leaves out the repeated end point: pass `closed: true` with it.
 * @param {{r: number, n?: number, from?: number, to?: number, x?: number, z?: number}} o
 * @returns {number[][]}
 */
export function arcPath(o) {
  const r = o.r, x = o.x || 0, z = o.z || 0;
  const from = o.from || 0, to = o.to === undefined ? 360 : o.to;
  const full = Math.abs(to - from) >= 359.999;
  const n = Math.max(2, o.n || Math.ceil(Math.abs(to - from) / 10));
  const out = [];
  const count = full ? n : n + 1;
  for (let i = 0; i < count; i++) {
    const a = (from + ((to - from) * i) / n) * DEG;
    out.push([x + r * Math.sin(a), z + r * Math.cos(a)]);
  }
  return out;
}

/** A plan path moved sideways by `dist` (positive = outwards), mitred. */
function offsetLine(path, closed, dist) {
  const n = path.length;
  const out = [];
  for (let i = 0; i < n; i++) {
    const p = path[i];
    const prev = closed ? path[(i - 1 + n) % n] : path[Math.max(0, i - 1)];
    const next = closed ? path[(i + 1) % n] : path[Math.min(n - 1, i + 1)];
    let ax = p[0] - prev[0], az = p[1] - prev[1], bx = next[0] - p[0], bz = next[1] - p[1];
    const la = Math.hypot(ax, az), lb = Math.hypot(bx, bz);
    if (la < 1e-9) (ax = bx), (az = bz);
    if (lb < 1e-9) (bx = ax), (bz = az);
    const l1 = Math.hypot(ax, az) || 1, l2 = Math.hypot(bx, bz) || 1;
    const n1x = -az / l1, n1z = ax / l1, n2x = -bz / l2, n2z = bx / l2;
    let mx = n1x + n2x, mz = n1z + n2z;
    const ml = Math.hypot(mx, mz) || 1;
    mx /= ml;
    mz /= ml;
    const k = Math.min(4, 1 / Math.max(0.25, mx * n1x + mz * n1z));
    out.push([p[0] + mx * dist * k, p[1] + mz * dist * k]);
  }
  return out;
}

/**
 * A row of columns with its entablature.
 *
 * - the line: `path: [[x, z], [x, z]]` (left to right seen from outside) or `w` centred on `x` in the plane `z`
 *   (`z` = axis of the columns); `y` = the floor they stand on;
 * - a curved or bent row: a `path` of more points (`arcPath` for a circle or an arc), `closed: true` for a ring
 *   (a peristyle round a drum, a rotunda): the columns are spaced evenly along it and face outwards;
 * - `n` columns (or `spacing` between axes); `inset`: distance of the end columns from the ends of the line
 *   (default half a column);
 * - `order`, `h` (column height), `d`, `fluted`, `mat`, `capMat`, `baseMat` as for `column`;
 * - `entablature`: options for `entablature` (`false` = none; its `h` defaults to the order's share of `h`);
 * - `skip(i)`: return true to leave a column out (a wider middle bay);
 * - `pilasters: zWall`... not here: use `portico` for a front against a wall.
 * Returns `{ xs, top, d, entTop }`: positions along the line, top of the columns, top of the entablature.
 * @param {import('./geo.js').Geo} g
 * @param {Object} o
 */
export function colonnade(g, o = {}) {
  const path = pathOf(o);
  if (path.length > 2 || o.closed) return colonnadeAlong(g, o, path, !!o.closed);
  const a = path[0], b = path[path.length - 1];
  const dx = b[0] - a[0], dz = b[1] - a[1];
  const len = Math.hypot(dx, dz);
  const O = orderOf(o.order);
  const h = o.h || 6;
  const d = o.d || h / O.ratio;
  const inset = o.inset === undefined ? (O.capW * d) / 2 : o.inset;
  const n = o.n || Math.max(2, Math.round((len - 2 * inset) / (o.spacing || d * 3)) + 1);
  const y = o.y || 0;
  g.push().at(a[0], 0, a[1]).rotY(Math.atan2(-dz, dx) / DEG);
  const one = g.part((p) => column(p, { order: o.order, h, d, fluted: o.fluted, mat: o.mat, capMat: o.capMat, baseMat: o.baseMat, base: o.base, segments: o.segments }));
  const xs = [];
  for (let i = 0; i < n; i++) {
    const x = n === 1 ? len / 2 : inset + ((len - 2 * inset) * i) / (n - 1);
    if (o.skip && o.skip(i, n)) continue;
    xs.push(x);
    g.put(one, x, y, 0);
  }
  let entTop = y + h;
  if (o.entablature !== false) {
    const e = o.entablature || {};
    const eh = e.h || h * O.ent;
    const dep = e.depth === undefined ? d * 0.85 : e.depth;
    if (o.mat && !e.mat) g.mat(o.mat);
    entablature(g, { order: o.order, ...e, h: eh, depth: dep, y: y + h, path: [[0, dep / 2], [len, dep / 2]] });
    entTop = y + h + eh;
  }
  g.pop();
  return { xs, top: y + h, d, entTop, n };
}

/** `colonnade` along a polyline or a ring: columns evenly spaced by length, each turned to face outwards. */
function colonnadeAlong(g, o, path, closed) {
  const O = orderOf(o.order);
  const h = o.h || 6;
  const d = o.d || h / O.ratio;
  const L = pathLength(path, closed);
  const inset = closed ? 0 : o.inset === undefined ? (O.capW * d) / 2 : o.inset;
  const span = L - 2 * inset;
  const n = o.n || Math.max(2, Math.round(span / (o.spacing || d * 3)) + (closed ? 0 : 1));
  const y = o.y || 0;
  const segs = [];
  let cum = 0;
  eachSegment(path, closed, (a, len, deg, i, b) => {
    segs.push({ a, b, len, deg, s0: cum });
    cum += len;
  });
  const one = g.part((p) => column(p, { order: o.order, h, d, fluted: o.fluted, mat: o.mat, capMat: o.capMat, baseMat: o.baseMat, base: o.base, segments: o.segments }));
  const xs = [];
  const step = closed ? L / n : n === 1 ? 0 : span / (n - 1);
  let k = 0;
  for (let i = 0; i < n; i++) {
    const s = closed ? i * step + (o.offset || 0) * step : n === 1 ? L / 2 : inset + i * step;
    if (o.skip && o.skip(i, n)) continue;
    while (k + 1 < segs.length && segs[k].s0 + segs[k].len < s - 1e-9) k++;
    const sg = segs[k];
    const t = Math.min(1, Math.max(0, (s - sg.s0) / sg.len));
    const px = sg.a[0] + (sg.b[0] - sg.a[0]) * t, pz = sg.a[1] + (sg.b[1] - sg.a[1]) * t;
    g.push().at(px, 0, pz).rotY(sg.deg);
    g.put(one, 0, y, 0);
    g.pop();
    xs.push(s);
  }
  let entTop = y + h;
  if (o.entablature !== false) {
    const e = o.entablature || {};
    const eh = e.h || h * O.ent;
    const dep = e.depth === undefined ? d * 0.85 : e.depth;
    if (o.mat && !e.mat) g.mat(o.mat);
    entablature(g, { order: o.order, ...e, h: eh, depth: dep, y: y + h, path: offsetLine(path, closed, dep / 2), closed });
    entTop = y + h + eh;
  }
  return { xs, top: y + h, d, entTop, n };
}

/**
 * A portico against a wall: steps, a row of columns, the entablature round three sides, a ceiling, a pediment.
 * `x` = middle, `y` = ground at the foot of the steps, `z` = the wall plane (the wall faces +z).
 *
 * - `w`: width between the axes of the outer columns; `n`: columns across the front; `depth`: wall to column axis;
 * - `order`, `h` (column height), `d`, `fluted`, materials as for `column`;
 * - `steps`: number of steps (0 = none), `stepRise`, `stepRun`; stairs run along the front and both sides;
 * - `sideColumns`: extra columns on each return between the front row and the wall (default 0);
 * - `pilasters`: pilasters on the wall behind the columns (default true);
 * - `entablature`: options (`h`, `dentils`, `modillions`, ...); `pediment`: `false`, `true` or its options;
 * - `attic`: `{ h }` a plain blocking course instead of / above the pediment; `roofMat`.
 * Returns `{ floor, colTop, entTop, apex, xs, front }` (`front` = z of the column axes).
 * @param {import('./geo.js').Geo} g
 * @param {Object} o
 */
export function portico(g, o = {}) {
  const O = orderOf(o.order);
  const h = o.h || 8;
  const d = o.d || h / O.ratio;
  const n = o.n || 6;
  const w = o.w || (n - 1) * d * 3;
  const depth = o.depth || d * 3;
  const x = o.x || 0, y = o.y || 0, z = o.z || 0;
  const steps = o.steps === undefined ? 5 : o.steps;
  const rise = o.stepRise || 0.16, run = o.stepRun || 0.34;
  const aw = (O.capW * d) / 2;
  const half = w / 2 + aw; // half-width of the platform
  const front = z + depth;
  g.push();
  if (o.mat) g.mat(o.mat);
  const base = g.cur.slice();
  // platform and steps
  let floor = y;
  if (steps > 0) {
    if (o.stepMat) g.mat(o.stepMat);
    const pw = (half + steps * run) * 2, pd = depth + aw + steps * run;
    const top = stylobate(g, { w: pw, d: pd, x, z: z + pd / 2, y, n: steps, rise, run, sides: 'flr' });
    floor = top.y;
    g.cur = base.slice();
  }
  // columns
  const one = g.part((p) => column(p, { order: o.order, h, d, fluted: o.fluted, mat: o.mat, capMat: o.capMat, baseMat: o.baseMat, segments: o.segments }));
  const xs = [];
  for (let i = 0; i < n; i++) {
    const cx = x - w / 2 + (n === 1 ? w / 2 : (w * i) / (n - 1));
    if (o.skip && o.skip(i, n)) continue;
    xs.push(cx);
    g.put(one, cx, floor, front);
  }
  const side = o.sideColumns || 0;
  for (let k = 1; k <= side; k++) {
    const cz = front - (depth * k) / (side + 1);
    g.put(one, x - w / 2, floor, cz);
    g.put(one, x + w / 2, floor, cz);
  }
  if (o.pilasters !== false && !g.far) {
    const pl = g.part((p) => pilaster(p, { order: o.order, h, w: d * 0.92, fluted: o.fluted, mat: o.mat, capMat: o.capMat, baseMat: o.baseMat }));
    for (const cx of xs) g.put(pl, cx, floor, z);
  }
  // entablature round three sides
  const e = o.entablature || {};
  const eh = e.h || h * O.ent;
  const rT = (d * 0.85) / 2; // the frieze plane sits over the top of the shafts
  const xl = x - w / 2 - rT, xr = x + w / 2 + rT, zf = front + rT;
  const ent = entablature(g, { order: o.order, ...e, h: eh, y: floor + h, depth: rT * 2, path: [[xl, z], [xl, zf], [xr, zf], [xr, z]], caps: false });
  // ceiling
  g.ao(0.55);
  g.quad([xl + rT * 2, floor + h, z], [xr - rT * 2, floor + h, z], [xr - rT * 2, floor + h, zf - rT * 2], [xl + rT * 2, floor + h, zf - rT * 2]);
  g.cur = base.slice();
  let apex = ent.top;
  const ped = o.pediment === undefined ? true : o.pediment;
  const roofMat = o.roofMat;
  if (ped) {
    const p = ped === true ? {} : ped;
    const r = pediment(g, { w: xr - xl, x, y: ent.top, z: zf, cornice: { h: eh * O.parts[2], proj: ent.proj }, depth: zf - z + 0.01, roofMat, ...p });
    apex = r.apex;
  } else {
    // flat roof slab
    if (roofMat) g.mat(roofMat);
    g.quad([xl, ent.top, zf], [xr, ent.top, zf], [xr, ent.top, z], [xl, ent.top, z]);
    g.cur = base.slice();
    if (o.attic) {
      const ah = o.attic.h || eh;
      if (o.attic.mat) g.mat(o.attic.mat);
      box(g, { w: xr - xl, d: zf - z, x, z: (z + zf) / 2, y: ent.top, h: ah, open: 'bk' });
      apex = ent.top + ah;
    }
  }
  g.pop();
  return { floor, colTop: floor + h, entTop: ent.top, apex, xs, front, d, half };
}

/**
 * Arcade: a wall `w` wide and `h` high in the plane `z` with `n` round-headed openings between piers.
 * `x` = middle, `y` = floor.
 *
 * - `open`: width of an opening (default from `pier`); `pier`: width of a pier (default `w / n * 0.3`);
 * - `openH`: height of the openings to the crown (default `h * 0.75`); `head`: `'round'` | `'segment'` | `'flat'`;
 * - `depth`: thickness of the wall (reveals and, with `through: true`, the back face too);
 * - `archivolt`: `{ w, proj }` a moulded band round every arch; `imposts`: blocks at the springing;
 *   `keystones`: true.
 * Returns `{ xs }`, the middles of the openings.
 * @param {import('./geo.js').Geo} g
 * @param {Object} o
 */
export function arcade(g, o = {}) {
  const w = o.w || 10, h = o.h || 5, n = o.n || 3;
  const x = o.x || 0, y = o.y || 0, z = o.z || 0;
  const bay = w / n;
  const pier = o.pier || (o.open ? bay - o.open : bay * 0.3);
  const ow = bay - pier;
  const oh = o.openH || h * 0.75;
  const head = o.head || 'round';
  const depth = o.depth === undefined ? 0.6 : o.depth;
  g.push().at(x - w / 2, y, z);
  if (o.mat) g.mat(o.mat);
  const base = g.cur.slice();
  const holes = [], xs = [];
  for (let i = 0; i < n; i++) {
    const cx = (i + 0.5) * bay;
    xs.push(x - w / 2 + cx);
    if (!g.far) holes.push({ x: cx, y: 0, w: ow, h: oh, head });
  }
  if (g.far) {
    g.quad([0, 0, 0], [w, 0, 0], [w, h, 0], [0, h, 0]);
    g.mat({ kind: 9, rgb: [22, 26, 30], pattern: 0 });
    for (let i = 0; i < n; i++) {
      const cx = (i + 0.5) * bay;
      g.quad([cx - ow / 2, 0, 0.05], [cx + ow / 2, 0, 0.05], [cx + ow / 2, oh * 0.9, 0.05], [cx - ow / 2, oh * 0.9, 0.05]);
    }
    g.pop();
    return { xs, open: ow, pier };
  }
  wallOpenings(g, { w, h, holes, depth, z: 0 });
  if (o.through) {
    g.push().at(w, 0, -depth).rotY(180);
    wallOpenings(g, { w, h, holes: holes.map((q) => ({ ...q, x: w - q.x })), depth: 0, z: 0 });
    g.pop();
  }
  const rise = head === 'round' ? ow / 2 : head === 'segment' ? ow / 6 : 0;
  const spring = oh - rise;
  for (let i = 0; i < n; i++) {
    const cx = (i + 0.5) * bay;
    if (o.archivolt && rise > 0 && g.near) {
      const aw = o.archivolt.w || 0.25, ap = o.archivolt.proj || 0.06;
      if (o.archivolt.mat) g.mat(o.archivolt.mat);
      const pts = archPoints(ow, rise, g.seg(14, 8)).map((p) => [cx + p[0], spring + p[1]]);
      sweepV(g, { path: pts, profile: [[0, 0], [ap, 0], [ap, aw * 0.7], [ap * 0.4, aw], [0, aw]], z: 0, caps: true });
      g.cur = base.slice();
    }
    if (o.keystones && rise > 0 && g.near) {
      const kw = ow * 0.09;
      box(g, { w: kw * 2, h: kw * 3.2, d: 0.1, x: cx, y: oh - kw * 0.4, z: 0.05, open: 'k' });
    }
  }
  if (o.imposts && g.near) {
    for (let i = 0; i <= n; i++) {
      const px = i * bay;
      const half = i === 0 || i === n ? pier / 4 : pier / 2;
      box(g, { w: half * 2 + 0.1, h: 0.18, d: 0.08, x: px, y: spring - 0.18, z: 0.04, open: 'k' });
    }
  }
  g.pop();
  return { xs, open: ow, pier };
}

/**
 * Balustrade along a plan path: plinth rail, turned balusters, handrail, pedestals.
 *
 * - `path` (`[[x, z], ...]`, left to right seen from outside; `closed`) or `w` centred on `x` in the plane `z`;
 * - `y` = what it stands on; `h` = height (1.05); `spacing` = baluster pitch (0.30);
 * - `pedestals`: distance between pedestals in metres (default 3; 0 = only at the corners); `pedestalW`;
 * - `thick`: thickness of the rails (0.22); `mat`.
 * Near: real balusters. Mid: a slotted panel. Far: a low solid band.
 * Returns `{ posts }`: `[[x, z, deg], ...]` middles of the pedestals (stand statues and vases on them).
 * @param {import('./geo.js').Geo} g
 * @param {Object} o
 */
export function balustrade(g, o = {}) {
  const path = pathOf(o);
  const closed = !!o.closed;
  const y = o.y || 0, h = o.h || 1.05;
  const pitch = o.spacing || 0.3;
  const th = o.thick || 0.22;
  const pw = o.pedestalW || th * 1.7;
  const every = o.pedestals === undefined ? 3 : o.pedestals;
  const posts = [];
  g.push();
  if (o.mat) g.mat(o.mat);
  const base = g.cur.slice();
  const railB = h * 0.14, railT = h * 0.13;
  const bh = h - railB - railT;
  const r = Math.min(th * 0.36, pitch * 0.34);
  const one = g.near
    ? g.part((p) =>
        lathe(p, {
          profile: [[r * 0.7, 0], [r * 0.7, bh * 0.08], [r, bh * 0.22], [r * 0.92, bh * 0.38], [r * 0.45, bh * 0.62], [r * 0.45, bh * 0.86], [r * 0.75, bh * 0.92], [r * 0.75, bh]],
          segments: Math.max(4, Math.round(5 * g.quality)),
          crease: 50,
        }),
      )
    : null;
  eachSegment(path, closed, (a, len, deg, i, b) => {
    g.push().at(a[0], y, a[1]).rotY(deg);
    if (g.far) {
      box(g, { w: len, h, d: th * 0.6, x: len / 2, z: -th / 2, open: 'b' });
      g.pop();
      return;
    }
    // pedestals at both ends and in between
    const nSpan = every > 0 ? Math.max(1, Math.round(len / every)) : 1;
    const span = len / nSpan;
    for (let k = 0; k <= nSpan; k++) {
      if (k === nSpan && (closed || i < path.length - 2)) continue; // the next segment draws the corner
      const px = k * span;
      box(g, { w: pw, d: pw, h: h * 1.04, x: px, z: -th / 2, open: 'b' });
      const dx = b[0] - a[0], dz = b[1] - a[1];
      posts.push([a[0] + (dx * px) / len - (-dz / len) * (th / 2), a[1] + (dz * px) / len - (dx / len) * (th / 2), deg]);
    }
    for (let k = 0; k < nSpan; k++) {
      const x0 = k * span + pw / 2, x1 = (k + 1) * span - pw / 2;
      const w = x1 - x0;
      if (w < 0.05) continue;
      box(g, { w, h: railB, d: th, x: (x0 + x1) / 2, z: -th / 2, open: 'blr' });
      box(g, { w, h: railT, d: th * 1.15, x: (x0 + x1) / 2, y: h - railT, z: -th / 2, open: 'lr' });
      if (one) {
        const nb = Math.max(1, Math.round(w / pitch));
        for (let j = 0; j < nb; j++) g.put(one, x0 + ((j + 0.5) * w) / nb, railB, -th / 2);
      } else {
        g.push();
        g.mat({ pattern: PATTERN.dentils, param: Math.max(6, pitch * 100) });
        g.quad([x0, railB, -th / 2 + 0.03], [x1, railB, -th / 2 + 0.03], [x1, h - railT, -th / 2 + 0.03], [x0, h - railT, -th / 2 + 0.03]);
        g.quad([x1, railB, -th / 2 - 0.03], [x0, railB, -th / 2 - 0.03], [x0, h - railT, -th / 2 - 0.03], [x1, h - railT, -th / 2 - 0.03]);
        g.pop();
      }
    }
    g.pop();
  });
  g.cur = base;
  g.pop();
  return { posts, h };
}

export { arch };
