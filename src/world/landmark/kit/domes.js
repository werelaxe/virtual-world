/**
 * Domes, drums, lanterns, spires and their finials, tent roofs and kokoshniks. Units are metres and degrees.
 * Everything stands on `x, y, z` (centre of its foot) and is round the vertical axis.
 */
import { box, lathe, ball, tube, extrude, sweep, sweepV, wallOpenings, profiles, archPoints } from './solids.js';
import { column, pilaster, entablature, ORDERS } from './orders.js';
import { win } from './openings.js';
import { figure, eagle } from './sculpture.js';
import { PATTERN } from '../mats.js';

const DEG = Math.PI / 180;

/**
 * Profile of a dome as `[[r, y], ...]` from the springing to the top, for `lathe`.
 * `type`: `'hemisphere'` (`h` defaults to `r`; other values give a flattened or raised dome), `'pointed'`
 * (two arcs meeting in a point, `h` > `r`), `'onion'` (`r` = radius of the neck it stands on; the bulge is
 * `bulge` times wider, default 1.5; `h` default 3.3 r), `'helmet'` (old Russian: a hemisphere drawn up into a
 * point, `h` default 1.3 r), `'baroque'` (a bulbous dome with a slight waist, `h` default 1.35 r).
 * `top`: stop where the radius falls to this value (to seat a lantern), `n`: points.
 * @returns {number[][]}
 */
export function domeProfile(type, r, h, n = 12, top = 0, bulge = 1.5) {
  const out = [];
  if (type === 'onion') {
    const R = r * bulge;
    const H = h || r * 3.3;
    const phi0 = Math.acos(Math.min(1, r / R)), phi1 = 38 * DEG;
    const yc = R * Math.sin(phi0);
    const n1 = Math.max(3, Math.round(n * 0.55)), n2 = Math.max(3, n - n1);
    for (let i = 0; i <= n1; i++) {
      const p = -phi0 + ((phi0 + phi1) * i) / n1;
      out.push([R * Math.cos(p), yc + R * Math.sin(p)]);
    }
    const r1 = R * Math.cos(phi1), y1 = yc + R * Math.sin(phi1);
    for (let i = 1; i <= n2; i++) {
      const u = i / n2;
      out.push([r1 * Math.pow(1 - u, 1.9), y1 + (H - y1) * (0.55 * u + 0.45 * u * u)]);
    }
  } else if (type === 'pointed') {
    const H = h || r * 1.3;
    const e = Math.max(0, (H * H - r * r) / (2 * r));
    const pm = Math.acos(e / (r + e));
    for (let i = 0; i <= n; i++) {
      const p = (pm * i) / n;
      out.push([Math.max(0, (r + e) * Math.cos(p) - e), (r + e) * Math.sin(p)]);
    }
  } else if (type === 'helmet') {
    const H = h || r * 1.3;
    const n1 = Math.max(3, Math.round(n * 0.6)), n2 = Math.max(2, n - n1);
    const p1 = 62 * DEG, hb = H * 0.62 / Math.sin(p1);
    for (let i = 0; i <= n1; i++) {
      const p = (p1 * i) / n1;
      out.push([r * Math.cos(p), hb * Math.sin(p)]);
    }
    const r1 = r * Math.cos(p1), y1 = hb * Math.sin(p1);
    for (let i = 1; i <= n2; i++) {
      const u = i / n2;
      out.push([r1 * Math.pow(1 - u, 1.6), y1 + (H - y1) * u]);
    }
  } else if (type === 'baroque') {
    const H = h || r * 1.35;
    for (let i = 0; i <= n; i++) {
      const u = i / n;
      const rr = r * (Math.cos(u * 90 * DEG) * (1 + 0.16 * Math.sin(u * 180 * DEG)) + 0.04 * Math.sin(u * 360 * DEG));
      out.push([Math.max(0, rr), H * Math.sin(u * 90 * DEG) * (0.85 + 0.15 * u)]);
    }
  } else {
    const H = h || r;
    for (let i = 0; i <= n; i++) {
      const p = (90 * DEG * i) / n;
      out.push([r * Math.cos(p), H * Math.sin(p)]);
    }
  }
  out[out.length - 1][0] = 0;
  if (top > 0) {
    const cut = [];
    for (let i = 0; i < out.length; i++) {
      if (out[i][0] >= top || i === 0) cut.push(out[i]);
      else {
        const a = out[i - 1], b = out[i];
        const t = (a[0] - top) / Math.max(1e-9, a[0] - b[0]);
        cut.push([top, a[1] + (b[1] - a[1]) * t]);
        break;
      }
    }
    return cut;
  }
  return out;
}

/**
 * A dome.
 *
 * - `type`, `r`, `h`, `bulge`, `top`: see `domeProfile` (`r` is the radius at the foot);
 * - `sides`: a faceted dome with that many flat sides; `lobes`, `lobeDepth`: a gadrooned (melon) dome;
 *   `twist`: degrees, for twisted onion domes; `paint(a, t, i, k)`: a material per facet (stripes, chequers);
 * - `ribs`: number of raised ribs drawn as geometry near (give the material `PATTERN.ribs` for shader ribs
 *   instead, e.g. `M.goldRibs(24)`); `ribMat`;
 * - `mat`. Returns `{ top, topR }`: height of the top above `y`... as an absolute y, and the radius left open.
 * @param {import('./geo.js').Geo} g
 * @param {Object} o
 */
export function dome(g, o = {}) {
  const r = o.r || 3;
  const n = o.rings || g.seg(12, 7, 4);
  const prof = domeProfile(o.type || 'hemisphere', r, o.h, n, o.top || 0, o.bulge);
  g.push().at(o.x || 0, o.y || 0, o.z || 0);
  if (o.mat) g.mat(o.mat);
  lathe(g, { profile: prof, segments: o.segments || g.seg(28, 14, 8), sides: o.sides, lobes: o.lobes, lobeDepth: o.lobeDepth, twist: o.twist, paint: o.paint, crease: 50 });
  if (o.ribs && g.near) {
    if (o.ribMat) g.mat(o.ribMat);
    const rw = o.ribW || r * 0.03;
    for (let i = 0; i < o.ribs; i++) {
      g.push().rotY((i * 360) / o.ribs + (o.ribPhase || 0));
      tube(g, { path: prof.map((p) => [0, p[1], p[0] + rw * 0.3]), r: rw, segments: 4 });
      g.pop();
    }
  }
  g.pop();
  const last = prof[prof.length - 1];
  return { top: (o.y || 0) + last[1], topR: last[0] };
}

/**
 * A drum: the round wall under a dome, with windows between piers, pilasters or a ring of columns, and a
 * cornice.
 *
 * - `r`, `h`; `n`: number of bays (a window in each; default 12); the first window faces the front;
 * - `window`: options of `window` plus `sill` (height above the foot), or `false` for a blind drum;
 * - `pilasters`: `{ order, w }` on every pier; `columns`: `{ order, d, stand, n }` a free-standing ring
 *   (`stand` = distance of the column axes from the wall, default 1.4 d) carrying its own entablature;
 * - `cornice`: `{ h, proj, entablature?, dentils?, modillions? }` on top (default a plain cornice 0.06 h);
 * - `base`: `{ h, proj }` a plinth moulding; `mat`, `trimMat`.
 * Returns `{ top, r }`: `top` = absolute y of the top of the cornice (stand the dome there).
 * @param {import('./geo.js').Geo} g
 * @param {Object} o
 */
export function drum(g, o = {}) {
  const r = o.r || 3, h = o.h || 4;
  const n = o.n || 12;
  const y = o.y || 0;
  g.push().at(o.x || 0, y, o.z || 0);
  if (o.mat) g.mat(o.mat);
  const wallMat = g.cur.slice();
  const bay = 360 / n;
  const ws = o.window === false ? null : o.window || { w: (2 * Math.PI * r) / n * 0.42, h: h * 0.55, sill: h * 0.2, head: 'round' };
  const cols = o.columns;
  const c = o.cornice || {};
  const ch = c.h || h * 0.07, cp = c.proj === undefined ? ch * 0.8 : c.proj;
  const axis = g.point(0, 0, 0);
  if (g.far || !ws) {
    lathe(g, { profile: [[r, 0], [r, h]], segments: g.seg(24, 12, 8) });
    if (ws && g.far) {
      // dark slits stand for the windows
      g.mat({ kind: 9, rgb: [27, 36, 48], pattern: 0, aux: 0 });
      for (let i = 0; i < n; i++) {
        g.push().rotY(i * bay);
        const hw = ws.w / 2, zz = r + 0.06;
        g.quad([-hw, ws.sill || 0, zz], [hw, ws.sill || 0, zz], [hw, (ws.sill || 0) + ws.h, zz], [-hw, (ws.sill || 0) + ws.h, zz]);
        g.pop();
      }
      g.cur = wallMat.slice();
    }
  } else {
    // every bay: a flat facet with the window, then a facet for the pier; normals are made round afterwards
    const beta = Math.min(bay * 0.62, (2 * Math.asin(Math.min(1, (ws.w * 0.5 + 0.25) / r))) / DEG);
    const half = (beta / 2) * DEG;
    const cw = 2 * r * Math.sin(half), zc = r * Math.cos(half);
    const v0 = g.nv;
    const wy = ws.sill === undefined ? h * 0.2 : ws.sill;
    const hole = { x: cw / 2, y: wy, w: ws.w, h: ws.h, head: ws.head, rise: ws.rise };
    for (let i = 0; i < n; i++) {
      g.push().rotY(i * bay);
      wallOpenings(g, { x0: -cw / 2, y0: 0, w: cw, h, holes: [{ ...hole, x: 0 }], depth: 0, z: zc });
      // pier to the next bay
      const a1 = half, a2 = bay * DEG - half;
      g.quad([r * Math.sin(a1), 0, r * Math.cos(a1)], [r * Math.sin(a2), 0, r * Math.cos(a2)], [r * Math.sin(a2), h, r * Math.cos(a2)], [r * Math.sin(a1), h, r * Math.cos(a1)]);
      g.pop();
    }
    for (let i = v0; i < g.nv; i++) {
      const dx = g.pos[i * 3] - axis[0], dz = g.pos[i * 3 + 2] - axis[2];
      const l = Math.hypot(dx, dz) || 1;
      g.nrm[i * 3] = dx / l;
      g.nrm[i * 3 + 1] = 0;
      g.nrm[i * 3 + 2] = dz / l;
    }
    const part = g.part((p) => {
      p.cur = wallMat.slice();
      win(p, { trimMat: o.trimMat, ...ws, x: 0, y: 0, z: 0, sill: false });
    });
    for (let i = 0; i < n; i++) {
      g.push().rotY(i * bay);
      g.put(part, 0, wy, zc);
      g.pop();
    }
  }
  g.cur = wallMat.slice();
  if (o.trimMat) g.mat(o.trimMat);
  const trim = g.cur.slice();
  if (o.base && !g.far) {
    const bh = o.base.h || h * 0.08, bp = o.base.proj || bh * 0.5;
    lathe(g, { profile: [[r + bp, 0], [r + bp, bh * 0.7], [r, bh]], segments: g.seg(24, 12) });
  }
  if (o.pilasters && !g.far) {
    const po = o.pilasters;
    const ph = h - (c.entablature ? 0 : 0);
    const part = g.part((p) => pilaster(p, { order: po.order || 'corinthian', h: ph, w: po.w || ph / 10, fluted: po.fluted }));
    for (let i = 0; i < n; i++) {
      g.push().rotY((i + 0.5) * bay);
      g.put(part, 0, 0, r * 0.995);
      g.pop();
    }
  }
  let top = h;
  if (cols) {
    const O = ORDERS[cols.order] || ORDERS.corinthian;
    const chh = cols.h || h;
    const d = cols.d || chh / O.ratio;
    const stand = cols.stand || d * 1.4;
    const cn = cols.n || n;
    if (cols.mat) g.mat(cols.mat);
    const part = g.part((p) => column(p, { order: cols.order || 'corinthian', h: chh, d, fluted: cols.fluted, capMat: cols.capMat, baseMat: cols.baseMat }));
    for (let i = 0; i < cn; i++) {
      g.push().rotY((i + 0.5) * (360 / cn));
      g.put(part, 0, 0, r + stand);
      g.pop();
    }
    g.cur = trim.slice();
    const eh = cols.entH || chh * O.ent;
    const rt = r + stand + d * 0.43;
    const ring = [];
    const rs = g.seg(36, 18, 10);
    for (let i = 0; i < rs; i++) ring.push([rt * Math.sin((i / rs) * 2 * Math.PI), rt * Math.cos((i / rs) * 2 * Math.PI)]);
    entablature(g, { path: ring, closed: true, y: chh, h: eh, order: cols.order || 'corinthian', depth: stand + d * 0.43, dentils: cols.dentils ? 'flat' : false });
    top = Math.max(top, chh + eh);
    if (chh + eh > h) lathe(g, { profile: [[r, h], [r, chh + eh]], segments: g.seg(24, 12, 8) });
  } else {
    const prof = (g.near ? profiles.cornice(ch, cp) : profiles.corniceSimple(ch, cp)).map((p) => [r + p[0], h + p[1]]);
    prof[prof.length - 1][0] = r * 0.6;
    lathe(g, { profile: prof, segments: g.seg(28, 14, 8), crease: 30 });
    top = h + ch;
  }
  g.pop();
  return { top: y + top, r };
}

/**
 * A cross on a ball, `h` metres high in all (ball included), in the current material (usually `M.gold`).
 * `type`: `'latin'`, `'orthodox'` (eight-pointed, slanted foot-bar), `'greek'`, `'trefoil'` (ball ends).
 * `ball`: radius of the ball under it (default 0.09 h; 0 = none). The arms lie along x.
 * @param {import('./geo.js').Geo} g
 * @param {{h?: number, type?: string, ball?: number, w?: number, thick?: number, x?: number, y?: number, z?: number}} o
 */
export function cross(g, o = {}) {
  const h = o.h || 2;
  const type = o.type || 'latin';
  const br = o.ball === undefined ? h * 0.09 : o.ball;
  const t = o.thick || h * 0.035;
  g.push().at(o.x || 0, o.y || 0, o.z || 0);
  let y0 = 0;
  if (br > 0) {
    if (g.far) box(g, { w: br * 1.6, d: br * 1.6, h: br * 1.6 });
    else ball(g, { r: br, y: br, segments: g.seg(10, 6), rings: g.seg(6, 4) });
    y0 = br * 1.9;
  }
  const ch = h - y0;
  const w = o.w || ch * (type === 'greek' ? 1 : 0.56);
  const dz = g.far ? t * 2 : t;
  box(g, { w: g.far ? t * 2 : t, d: dz, h: ch, y: y0 });
  const ay = y0 + ch * (type === 'greek' ? 0.5 : 0.7);
  box(g, { w, d: dz, h: g.far ? t * 2 : t, y: ay - t / 2 });
  if (type === 'orthodox' && !g.far) {
    box(g, { w: w * 0.45, d: t, h: t, y: y0 + ch * 0.88 });
    g.push().at(0, y0 + ch * 0.3, 0).rotZ(-18);
    box(g, { w: w * 0.6, d: t, h: t, y: -t / 2 });
    g.pop();
  }
  if (type === 'trefoil' && !g.far) {
    for (const p of [[-w / 2, ay], [w / 2, ay], [0, y0 + ch]]) ball(g, { r: t * 1.3, x: p[0], y: p[1], segments: 6, rings: 4 });
  }
  g.pop();
  return { top: (o.y || 0) + h };
}

/**
 * The little ship of the Admiralty weathervane: a three-masted ship `l` metres long, sailing towards +x, its
 * keel on the origin. In the current material (gold).
 * @param {import('./geo.js').Geo} g
 * @param {{l?: number}} o
 */
export function ship(g, o = {}) {
  const l = o.l || 1.9;
  g.push();
  const th = l * 0.07;
  // hull: a silhouette with a raised stern and a bowsprit
  extrude(g, {
    pts: [[-l * 0.5, l * 0.16], [-l * 0.47, l * 0.03], [-l * 0.3, 0], [l * 0.28, 0], [l * 0.45, l * 0.08], [l * 0.62, l * 0.17], [l * 0.42, l * 0.13], [-l * 0.2, l * 0.1], [-l * 0.36, l * 0.2]],
    z0: -th,
    z1: th,
  });
  if (!g.far) {
    const masts = [[-l * 0.26, l * 0.62], [l * 0.02, l * 0.78], [l * 0.28, l * 0.6]];
    for (const [mx, mh] of masts) {
      box(g, { w: l * 0.016, d: l * 0.016, h: mh, x: mx, y: l * 0.1 });
      // two square sails per mast, bellied towards the bow, seen from both sides
      for (const [sy, sw, sh] of [[0.2, 0.2, 0.22], [0.48, 0.15, 0.2]]) {
        const y0 = l * 0.1 + mh * sy, y1 = y0 + mh * sh * 1.2, hw = l * sw * 0.5;
        const a = [mx + l * 0.03, y0, -hw], b = [mx + l * 0.03, y0, hw], c = [mx + l * 0.05, y1, hw * 0.8], d = [mx + l * 0.05, y1, -hw * 0.8];
        g.quad(a, b, c, d);
        g.quad(b, a, d, c);
      }
      // pennant
      g.face([[mx, l * 0.1 + mh, 0], [mx - l * 0.14, l * 0.1 + mh - l * 0.02, 0], [mx, l * 0.1 + mh - l * 0.04, 0]]);
      g.face([[mx, l * 0.1 + mh, 0], [mx, l * 0.1 + mh - l * 0.04, 0], [mx - l * 0.14, l * 0.1 + mh - l * 0.02, 0]]);
    }
  }
  g.pop();
  return g;
}

/**
 * A finial by name, standing on the origin: `'cross'` (options of `cross`), `'ball'`, `'angel'` (a flying angel
 * with a cross on a ball: the Peter and Paul spire), `'ship'` (the Admiralty), `'eagle'` (double-headed),
 * `'star'`, `'pike'`. `h` = its height. Or pass a function `(g) => {}` that draws your own.
 * @param {import('./geo.js').Geo} g
 * @param {string|Function|Object} what @param {Object} [o]
 */
export function finial(g, what, o = {}) {
  if (typeof what === 'function') {
    g.push();
    what(g);
    g.pop();
    return g;
  }
  const spec = typeof what === 'object' ? what : { type: what, ...o };
  const h = spec.h || 2;
  g.push();
  if (spec.mat) g.mat(spec.mat);
  switch (spec.type) {
    case 'ball':
      ball(g, { r: h / 2, y: h / 2, segments: g.seg(12, 8, 5), rings: g.seg(8, 5, 3) });
      break;
    case 'angel': {
      const br = h * 0.09;
      ball(g, { r: br, y: br, segments: g.seg(10, 6, 4), rings: g.seg(6, 4, 3) });
      // the angel flies level, one arm raised, with the cross beside it
      const fh = h * 0.62;
      g.push().at(0, br * 2 + fh * 0.2, 0);
      g.withLod('mid', () => figure(g, { h: fh, pose: { base: 'pointUp', lean: 18 }, wings: { raise: 30, sweep: 40, span: 0.8 }, robe: 'long' }));
      g.pop();
      cross(g, { h: h - br * 1.5, y: br * 1.5, x: h * 0.16, ball: 0, w: h * 0.3 });
      break;
    }
    case 'ship': {
      const l = spec.l || h * 0.9;
      ball(g, { r: h * 0.08, y: h * 0.08, segments: g.seg(10, 6, 4), rings: g.seg(6, 4, 3) });
      box(g, { w: h * 0.02, d: h * 0.02, h: h * 0.2, y: h * 0.14 });
      g.push().at(0, h * 0.3, 0);
      ship(g, { l });
      g.pop();
      break;
    }
    case 'eagle':
      ball(g, { r: h * 0.1, y: h * 0.1, segments: g.seg(10, 6, 4), rings: g.seg(6, 4, 3) });
      g.push().at(0, h * 0.18, 0);
      eagle(g, { h: h * 0.82, heads: spec.heads || 2, crown: true });
      g.pop();
      break;
    case 'star': {
      const pts = [];
      for (let i = 0; i < 10; i++) {
        const a = (i * 36 + 90) * DEG, rr = (i % 2 ? 0.19 : 0.5) * h * 0.8;
        pts.push([rr * Math.cos(a), h * 0.6 + rr * Math.sin(a)]);
      }
      box(g, { w: h * 0.03, d: h * 0.03, h: h * 0.3 });
      extrude(g, { pts, z0: -h * 0.03, z1: h * 0.03 });
      break;
    }
    case 'pike':
      lathe(g, { profile: [[h * 0.05, 0], [h * 0.09, h * 0.08], [h * 0.03, h * 0.2], [0, h]], segments: g.seg(8, 5, 4) });
      break;
    default:
      cross(g, { ...spec, h });
  }
  g.pop();
  return g;
}

/**
 * A spire or needle: a tall cone or pyramid with a ball and a finial.
 *
 * - `r`: radius at the foot, `h`: height of the needle itself; `sides`: 0 = round, 4 or 8 = a pyramid (one side
 *   facing the front); `rTop`: radius at the top (default `r * 0.04`);
 * - `ball`: radius of the ball ("apple") on top (0 = none); `finial`: see `finial` (`finialH` its height);
 * - `bands`: heights (0..1) of raised rings round the needle; `mat` (the needle), `finialMat`.
 * Returns `{ top }`: absolute y of the very top.
 * @param {import('./geo.js').Geo} g
 * @param {Object} o
 */
export function spire(g, o = {}) {
  const r = o.r || 1, h = o.h || 20;
  const rt = o.rTop === undefined ? r * 0.04 : o.rTop;
  const y = o.y || 0;
  g.push().at(o.x || 0, y, o.z || 0);
  if (o.mat) g.mat(o.mat);
  lathe(g, { profile: [[r, 0], [rt, h]], sides: o.sides, segments: g.seg(12, 8, 5), capTop: !o.ball });
  if (o.bands && !g.far) {
    for (const t of o.bands) {
      const rr = r + (rt - r) * t;
      lathe(g, { profile: [[rr, h * t - rr * 0.3], [rr * 1.3, h * t], [rr, h * t + rr * 0.3]], sides: o.sides, segments: g.seg(12, 8) });
    }
  }
  let top = h;
  if (o.finialMat) g.mat(o.finialMat);
  if (o.ball) {
    if (g.far) box(g, { w: o.ball * 1.6, d: o.ball * 1.6, h: o.ball * 1.6, y: h - o.ball * 0.2 });
    else ball(g, { r: o.ball, y: h + o.ball * 0.8, segments: g.seg(12, 8), rings: g.seg(8, 5) });
    top = h + o.ball * 1.7;
  }
  if (o.finial) {
    const fh = o.finialH || h * 0.12;
    g.push().at(0, top, 0);
    finial(g, o.finial, { h: fh });
    g.pop();
    top += typeof o.finial === 'object' && o.finial.h ? o.finial.h : fh;
  }
  g.pop();
  return { top: y + top };
}

/**
 * A lantern on a dome: a small drum with windows, a little dome and a finial.
 * `r`, `h` (of the drum), `n` windows (8), `dome`: options of `dome` (default a hemisphere), `finial` and
 * `finialH` (default a cross 1.2 h high), `mat`, `domeMat`, `finialMat`. Returns `{ top }`.
 * @param {import('./geo.js').Geo} g
 * @param {Object} o
 */
export function lantern(g, o = {}) {
  const r = o.r || 1, h = o.h || 2.4;
  const y = o.y || 0;
  g.push().at(o.x || 0, 0, o.z || 0);
  if (o.mat) g.mat(o.mat);
  const n = o.n || 8;
  const d = drum(g, { r, h, y, n, window: o.window === undefined ? { w: (2 * Math.PI * r) / n * 0.45, h: h * 0.62, sill: h * 0.16, head: 'round', frame: 0.04, bars: [1, 2], lit: o.lit === undefined ? 0.5 : o.lit, reveal: 0.12 } : o.window, cornice: { h: h * 0.1, proj: h * 0.08 }, trimMat: o.trimMat });
  if (o.domeMat) g.mat(o.domeMat);
  const dm = dome(g, { r: r * 1.04, y: d.top, type: 'hemisphere', ...(o.dome || {}) });
  let top = dm.top;
  const f = o.finial === undefined ? 'cross' : o.finial;
  if (f) {
    if (o.finialMat) g.mat(o.finialMat);
    const fh = o.finialH || h * 1.2;
    g.push().at(0, top - 0.02, 0);
    finial(g, f, { h: fh });
    g.pop();
    top += fh;
  }
  g.pop();
  return { top };
}

/**
 * A tent roof (shatyor): a tall faceted pyramid with rolls on its edges and rows of little dormers.
 * `r` = radius at the foot (to the corners), `h`, `sides` (8), `ribs: false` to leave the edge rolls out,
 * `dormers`: rows as heights 0..1 (e.g. `[0.2, 0.5]`), `finial`, `finialH`, `mat`, `ribMat`, `finialMat`.
 * Returns `{ top }`.
 * @param {import('./geo.js').Geo} g
 * @param {Object} o
 */
export function tentRoof(g, o = {}) {
  const r = o.r || 3, h = o.h || 9, sides = o.sides || 8;
  const y = o.y || 0;
  const rt = o.rTop === undefined ? r * 0.06 : o.rTop;
  g.push().at(o.x || 0, y, o.z || 0);
  if (o.mat) g.mat(o.mat);
  const base = g.cur.slice();
  lathe(g, { profile: [[r, 0], [rt, h]], sides, capTop: true, paint: o.paint });
  const ph = 180 / sides;
  if (o.ribs !== false && !g.far) {
    if (o.ribMat) g.mat(o.ribMat);
    for (let i = 0; i < sides; i++) {
      g.push().rotY(ph + i * 2 * ph);
      tube(g, { path: [[0, 0, r], [0, h, rt]], r: r * 0.035, segments: 4 });
      g.pop();
    }
    g.cur = base.slice();
  }
  if (o.dormers && !g.far) {
    const ap = Math.cos(ph * DEG); // apothem factor
    for (const t of o.dormers) {
      const rr = (r + (rt - r) * t) * ap;
      const dw = Math.min(rr * 0.6, r * 0.28), dh = dw * 1.5;
      for (let i = 0; i < sides; i++) {
        g.push().rotY(i * 2 * ph).at(0, h * t, rr - dw * 0.35);
        box(g, { w: dw, h: dh, d: dw * 0.8, z: dw * 0.4, open: 'kb' });
        g.push().at(0, dh, dw * 0.4);
        // little gable
        g.face([[-dw * 0.6, 0, dw * 0.42], [dw * 0.6, 0, dw * 0.42], [0, dw * 0.7, dw * 0.42]]);
        g.quad([-dw * 0.6, 0, dw * 0.42], [0, dw * 0.7, dw * 0.42], [0, dw * 0.7, -dw * 0.5], [-dw * 0.6, 0, -dw * 0.5]);
        g.quad([0, dw * 0.7, dw * 0.42], [dw * 0.6, 0, dw * 0.42], [dw * 0.6, 0, -dw * 0.5], [0, dw * 0.7, -dw * 0.5]);
        g.pop();
        g.push();
        g.mat({ kind: 9, rgb: [27, 36, 48], pattern: 0, aux: 0 });
        g.quad([-dw * 0.25, dh * 0.2, dw * 0.81], [dw * 0.25, dh * 0.2, dw * 0.81], [dw * 0.25, dh * 0.85, dw * 0.81], [-dw * 0.25, dh * 0.85, dw * 0.81]);
        g.pop();
        g.pop();
      }
    }
  }
  let top = h;
  if (o.finial) {
    if (o.finialMat) g.mat(o.finialMat);
    const fh = o.finialH || h * 0.2;
    g.push().at(0, h, 0);
    finial(g, o.finial, { h: fh });
    g.pop();
    top += fh;
  }
  g.pop();
  return { top: y + top };
}

/** Outline of a kokoshnik `w` wide and `h` high as `[[x, y], ...]` from the left foot over the tip to the right. */
export function kokoshnikOutline(w, h, type = 'keel', n = 8) {
  if (type === 'round') return archPoints(w, Math.min(h, w / 2), n).map((p) => [p[0], p[1]]);
  const left = [];
  const p1 = 70 * DEG;
  const n1 = Math.max(2, Math.round(n * 0.3)), n2 = Math.max(2, Math.round(n * 0.3));
  const hb = (h * 0.6) / Math.sin(p1);
  for (let i = 0; i <= n1; i++) {
    const p = (p1 * i) / n1;
    left.push([-(w / 2) * Math.cos(p), hb * Math.sin(p)]);
  }
  const xa = (w / 2) * Math.cos(p1), ya = hb * Math.sin(p1);
  for (let i = 1; i <= n2; i++) {
    const u = i / n2;
    left.push([-xa * Math.pow(1 - u, 1.7), ya + (h - ya) * u]);
  }
  const right = left.slice(0, -1).reverse().map((p) => [-p[0], p[1]]);
  return left.concat(right);
}

/**
 * A kokoshnik: a keel-shaped (ogee) or round gable `w` wide and `h` high standing on the wall plane `z`,
 * `depth` thick, with a raised rim and a sunk field (`rim: false` = flat). `x` = middle, `y` = foot.
 * `fieldMat`: the sunk field; `type`: `'keel'` (default) or `'round'`.
 * @param {import('./geo.js').Geo} g
 * @param {Object} o
 */
export function kokoshnik(g, o = {}) {
  const w = o.w || 2, h = o.h || 1.6, depth = o.depth || 0.3;
  const x = o.x || 0, y = o.y || 0, z = o.z || 0;
  const pts = kokoshnikOutline(w, h, o.type, g.seg(10, 6, 3)).map((p) => [x + p[0], y + p[1]]);
  g.push();
  if (o.mat) g.mat(o.mat);
  const rimmed = !g.far && o.rim !== false;
  extrude(g, { pts, z0: z - depth, z1: z, back: !!o.back, front: !rimmed });
  if (rimmed) {
    // a raised rim: the outline again, shrunk towards the middle, with the field sunk between
    const cy = y + h * 0.36, s = 0.78, rd = Math.min(depth * 0.4, 0.12);
    const inner = pts.map((p) => [x + (p[0] - x) * s, cy + (p[1] - cy) * s]);
    const n = pts.length;
    for (let i = 0; i < n; i++) {
      const j = (i + 1) % n;
      g.quad([pts[j][0], pts[j][1], z], [pts[i][0], pts[i][1], z], [inner[i][0], inner[i][1], z], [inner[j][0], inner[j][1], z]);
      g.quad([inner[j][0], inner[j][1], z], [inner[i][0], inner[i][1], z], [inner[i][0], inner[i][1], z - rd], [inner[j][0], inner[j][1], z - rd]);
    }
    if (o.fieldMat) g.mat(o.fieldMat);
    g.face(inner.slice().reverse().map((p) => [p[0], p[1], z - rd]), { concave: true });
  }
  g.pop();
  return g;
}

/**
 * A ring of `n` kokoshniks round a drum or under a tent roof, at radius `r` (to their faces), each `h` high.
 * `rows: 2` adds a second, smaller row above, set in the gaps.
 * @param {import('./geo.js').Geo} g
 * @param {Object} o
 */
export function kokoshnikRing(g, o = {}) {
  const r = o.r || 3, n = o.n || 8, h = o.h || 1.5;
  const w = o.w || 2 * r * Math.tan(Math.PI / n) * 1.0;
  g.push().at(o.x || 0, o.y || 0, o.z || 0);
  if (o.mat) g.mat(o.mat);
  const part = g.part((p) => kokoshnik(p, { w, h, depth: o.depth || w * 0.2, type: o.type, fieldMat: o.fieldMat }));
  const rows = o.rows || 1;
  for (let k = 0; k < rows; k++) {
    const s = 1 - k * 0.22;
    for (let i = 0; i < n; i++) {
      g.push().rotY((i + k * 0.5) * (360 / n)).at(0, k * h * 0.7, r * (1 - k * 0.16));
      if (s !== 1) g.scale(s);
      g.stamp(part);
      g.pop();
    }
  }
  g.pop();
  return g;
}

export { PATTERN, sweep };
