/**
 * The facade composer: a palace front from a plan line, a list of storeys and a bay description, with real
 * relief (cut openings, reveals, surrounds, plinth, string courses, orders, cornice, parapet). Repeated elements
 * are built once as parts and stamped, so a front of two hundred bays costs little to build.
 */
import { sweep, wallOpenings, profiles, box } from './solids.js';
import { column, pilaster, entablature, balustrade, eachSegment, ORDERS } from './orders.js';
import { win, door } from './openings.js';
import { PATTERN } from '../mats.js';

const DEG = Math.PI / 180;

/**
 * Offset a plan path sideways by `dist` metres (positive = towards the outside, i.e. to the side of the normal
 * `(-dz, dx)`), with mitred corners.
 * @param {number[][]} path @param {boolean} closed @param {number} dist
 * @returns {number[][]}
 */
export function offsetPath(path, closed, dist) {
  const n = path.length;
  const out = [];
  const dir = (i, j) => {
    const dx = path[j][0] - path[i][0], dz = path[j][1] - path[i][1], l = Math.hypot(dx, dz) || 1;
    return [-dz / l, dx / l];
  };
  for (let i = 0; i < n; i++) {
    const hasP = closed || i > 0, hasN = closed || i < n - 1;
    const a = hasP ? dir((i + n - 1) % n, i) : null, b = hasN ? dir(i, (i + 1) % n) : null;
    let mx, mz;
    if (!a) [mx, mz] = b;
    else if (!b) [mx, mz] = a;
    else {
      let sx = a[0] + b[0], sz = a[1] + b[1];
      const l = Math.hypot(sx, sz);
      if (l < 1e-6) [mx, mz] = a;
      else {
        sx /= l;
        sz /= l;
        const k = 1 / Math.max(0.25, sx * a[0] + sz * a[1]);
        mx = sx * k;
        mz = sz * k;
      }
    }
    out.push([path[i][0] + mx * dist, path[i][1] + mz * dist]);
  }
  return out;
}

/**
 * A straight plan line with projecting blocks (risalits): returns the path with its jogs, ready for `facade`.
 * `from`, `to`: `[x, z]`, listed left to right as seen from outside; `risalits`: `[{ at, w, proj }]` with `at` =
 * distance of the middle of the risalit from `from`, `w` its width, `proj` how far it steps out.
 * @returns {number[][]}
 */
export function planLine(from, to, risalits = []) {
  const dx = to[0] - from[0], dz = to[1] - from[1], len = Math.hypot(dx, dz) || 1;
  const tx = dx / len, tz = dz / len, nx = -tz, nz = tx;
  const P = (s, o) => [from[0] + tx * s + nx * o, from[1] + tz * s + nz * o];
  const out = [P(0, 0)];
  for (const r of risalits.slice().sort((a, b) => a.at - b.at)) {
    const s0 = Math.max(0, r.at - r.w / 2), s1 = Math.min(len, r.at + r.w / 2);
    if (s0 > 1e-6) out.push(P(s0, 0));
    else out.pop();
    out.push(P(s0, r.proj), P(s1, r.proj));
    if (s1 < len - 1e-6) out.push(P(s1, 0));
  }
  const last = out[out.length - 1];
  const end = P(len, 0);
  const hasEndRisalit = risalits.some((r) => r.at + r.w / 2 >= len - 1e-6);
  if (!hasEndRisalit && Math.hypot(last[0] - end[0], last[1] - end[1]) > 1e-6) out.push(end);
  return out;
}

/**
 * A rectangle as a closed plan ring for `facade` (outside faces out): `w` along x, `d` along z, centred on
 * `x, z`. The first side is the front (+z), then the right side, the back, the left side.
 * @returns {number[][]}
 */
export function rectPath(w, d, x = 0, z = 0) {
  return [[x - w / 2, z + d / 2], [x + w / 2, z + d / 2], [x + w / 2, z - d / 2], [x - w / 2, z - d / 2]];
}

/**
 * A plain wall along a plan path: `h` high from `y`. With `PATTERN.rustic` / `ashlar` / `brick` in the material
 * the courses line up round the corners.
 * @param {import('./geo.js').Geo} g
 * @param {{path: number[][], closed?: boolean, y?: number, h: number, mat?: Object}} o
 */
export function wall(g, o) {
  const y = o.y || 0;
  g.push();
  if (o.mat) g.mat(o.mat);
  const n = o.path.length, m = o.closed ? n : n - 1;
  for (let i = 0; i < m; i++) {
    const a = o.path[i], b = o.path[(i + 1) % n];
    g.quad([a[0], y, a[1]], [b[0], y, b[1]], [b[0], y + o.h, b[1]], [a[0], y + o.h, a[1]]);
  }
  return g.pop();
}

/**
 * A low hipped roof over a closed plan ring (the same ring as the facade): the planes rise `h` over a run of
 * `run` metres from the eaves, the middle is flat. `inset` moves the eaves in from the ring (behind a parapet).
 * @param {import('./geo.js').Geo} g
 * @param {{path: number[][], y?: number, h?: number, run?: number, inset?: number, mat?: Object}} o
 */
export function roof(g, o) {
  const y = o.y || 0, h = o.h === undefined ? 1.5 : o.h;
  // the ring must run with the outside on the normal side; offset inwards
  const eaves = o.inset ? offsetPath(o.path, true, -o.inset) : o.path;
  const run = o.run || h * 2.5;
  const top = offsetPath(eaves, true, -run);
  g.push();
  if (o.mat) g.mat(o.mat);
  const n = eaves.length;
  for (let i = 0; i < n; i++) {
    const j = (i + 1) % n;
    g.quad([eaves[i][0], y, eaves[i][1]], [eaves[j][0], y, eaves[j][1]], [top[j][0], y + h, top[j][1]], [top[i][0], y + h, top[i][1]]);
  }
  g.face(top.map((p) => [p[0], y + h, p[1]]), { concave: true });
  return g.pop();
}

/** The hole a window needs in its wall at the level being built (see `facade`). */
export function windowHole(g, ws, cx, y) {
  const s = ws.surround;
  if (g.mid && s) {
    const sw = (typeof s === 'object' && s.w) || 0.2;
    return { x: cx, y: y - 0.08, w: ws.w + 2 * sw, h: ws.h + sw + 0.08, head: 'flat' };
  }
  return { x: cx, y, w: ws.w, h: ws.h, head: ws.head, rise: ws.rise };
}

/**
 * Compose a facade.
 *
 * ```js
 * const f = g.facade({
 *   path: [[-30, 0], [30, 0]],            // plan line, left to right seen from outside; `closed: true` for a ring
 *   y: 0,
 *   bay: 3.2,                             // target bay width; every straight run is divided into equal bays
 *   plinth: { h: 0.9, proj: 0.12, mat: M.granitePinkBlocks },
 *   storeys: [
 *     { h: 5, mat: M.rustic('#E8CC78'), window: { w: 1.3, h: 2.4, sill: 1.1, head: 'round', keystone: true } },
 *     { h: 6, mat: M.yellow, window: { w: 1.4, h: 3, sill: 0.9, surround: 'architrave', pediment: 'triangle' },
 *       belt: { h: 0.35, proj: 0.2 } },
 *     { h: 4, window: { w: 1.4, h: 1.8, sill: 0.8, surround: 'band' } },
 *   ],
 *   trimMat: M.trim,                      // surrounds, belts, cornice, order
 *   order: { order: 'corinthian', from: 1, to: 2, type: 'pilaster' },
 *   cornice: { h: 1.6, proj: 0.9, entablature: true, dentils: true },
 *   parapet: { type: 'balustrade', h: 1.1 },
 *   each: ({ seg, bay, bays, storey }) => (storey === 0 && bay === (bays - 1) / 2 ? { door: { w: 2, h: 3.4 } } : undefined),
 * });
 * ```
 *
 * - **storeys** (bottom to top): `h`, `mat`, `window` (options of `window` plus `sill` = height of the sill
 *   above the storey floor), `belt: { h, proj, mat, entablature? }` a string course at the **top** of the storey
 *   (with `entablature: true` a full entablature of that height, which an order can carry);
 * - **bay**: target width; `margin`: blank wall kept at both ends of every run; runs shorter than 0.75 of a bay
 *   stay blank (the returns of risalits). `segments: { [index]: { bays, bay, margin, blank } }` overrides a run;
 * - **each**(`{ seg, bay, bays, storey }`): return `undefined` for the storey's window, `null` for blank wall,
 *   a window options object, `{ door: {...} }` (its threshold is the storey floor: `door.y` lifts it), or
 *   `{ hole: { w, h, head, y } }`: the wall is cut and nothing put in (a passage; near and mid); a window with
 *   `open: true` is painted without glass at the far level (the arch of a gallery);
 * - **order** (or `orders: [...]`): columns or pilasters at the bay boundaries, spanning storeys `from`..`to`:
 *   `type: 'pilaster' | 'half' | 'column'`, `d`, `stand` (distance of a column axis from the wall), `where(j, bays,
 *   seg)` to choose the boundaries (`j` = 0..bays), `pair: true` for coupled columns, `pedestal: h`,
 *   `fluted`, `mat`, `capMat`;
 * - **cornice**: `{ h, proj, entablature?, dentils?, modillions?, order?, mat }` on top of the wall;
 * - **parapet**: `{ type: 'balustrade' | 'solid', h, inset, pedestals, mat }` above the cornice.
 *
 * Levels: near = everything; mid = walls with cut openings, glass, flat trims, simple cornice, orders as mid
 * columns; far = plain walls whose windows are drawn by the shader, cornice as one moulding.
 *
 * Returns `{ top, wallTop, levels, segments, posts }`: `top` = highest point drawn, `levels[k].y` = floor of
 * storey k, `segments[i] = { a, b, len, deg, bays, bw, centres, frame(fn) }` (`frame` runs `fn` in the frame of
 * that run: x along the wall from its left end, z outwards, y as in the model), `posts` = parapet pedestals
 * `[[x, z, deg], ...]` for statues and vases.
 * @param {import('./geo.js').Geo} g
 * @param {Object} spec
 */
export function facade(g, spec) {
  const path = spec.path;
  const closed = !!spec.closed;
  const y0 = spec.y || 0;
  const storeys = spec.storeys || [];
  const plinth = spec.plinth;
  const trim = spec.trimMat;
  g.push();
  const start = g.cur.slice();
  const levels = [];
  let y = y0 + (plinth ? plinth.h : 0);
  for (const s of storeys) {
    levels.push({ y, h: s.h });
    y += s.h;
  }
  const wallTop = y;
  const orders = spec.orders || (spec.order ? [spec.order] : []);
  const parts = new Map();
  const partOf = (key, fn) => {
    let p = parts.get(key);
    if (!p) {
      p = g.part(fn);
      parts.set(key, p);
    }
    return p;
  };
  const segments = [];
  eachSegment(path, closed, (a, len, deg, si, b) => {
    const so = (spec.segments && spec.segments[si]) || {};
    const bayW = so.bay || spec.bay || 3;
    const margin = so.margin !== undefined ? so.margin : spec.margin || 0;
    let nb = so.blank ? 0 : so.bays !== undefined ? so.bays : len - 2 * margin < bayW * 0.75 ? 0 : Math.max(1, Math.round((len - 2 * margin) / bayW));
    const bw = nb ? (len - 2 * margin) / nb : 0;
    const centres = [];
    for (let i = 0; i < nb; i++) centres.push(margin + (i + 0.5) * bw);
    const frame = (fn) => {
      g.push().at(a[0], 0, a[1]).rotY(deg);
      try {
        fn(g);
      } finally {
        g.pop();
      }
    };
    segments.push({ a, b, len, deg, bays: nb, bw, margin, centres, frame, index: si });
    g.push().at(a[0], 0, a[1]).rotY(deg);
    for (let k = 0; k < storeys.length; k++) {
      const s = storeys[k], lev = levels[k];
      g.cur = start.slice();
      if (s.mat) g.mat(s.mat);
      const wallMat = g.cur.slice();
      const holes = [], puts = [];
      let cells = 0, share = 0;
      for (let i = 0; i < nb; i++) {
        let ws = s.window;
        if (spec.each) {
          const r = spec.each({ seg: si, bay: i, bays: nb, storey: k });
          if (r === null) ws = null;
          else if (r !== undefined) ws = r;
        }
        if (!ws) continue;
        const cx = centres[i];
        if (ws.hole) {
          if (!g.far) holes.push({ x: cx, y: lev.y + (ws.hole.y || 0), w: ws.hole.w, h: ws.hole.h, head: ws.hole.head, rise: ws.hole.rise });
          continue;
        }
        if (ws.door) {
          const d = ws.door;
          const dy = lev.y + (d.y || 0);
          if (!g.far) holes.push({ x: cx, y: dy, w: d.w || 1.6, h: d.h || 2.8, head: d.head, rise: d.rise });
          puts.push([d, cx, dy, true]);
        } else {
          const wy = lev.y + (ws.sill === undefined ? 0.9 : ws.sill);
          if (!g.far) holes.push(windowHole(g, ws, cx, wy));
          puts.push([ws, cx, wy, false]);
          cells++;
          share += (ws.w || 1.2) / bw;
        }
      }
      // the wall of this storey on this run
      if (g.far) {
        if (cells > 0 && nb > 0) {
          const ws = s.window || puts[0][0];
          const wsh = Math.min(0.9, share / cells), hsh = Math.min(0.9, (ws.h || 2) / s.h), sill = Math.min(0.9, (ws.sill === undefined ? 0.9 : ws.sill) / s.h);
          const yb = lev.y, yt = lev.y + s.h;
          if (margin > 0) {
            g.quad([0, yb, 0], [margin, yb, 0], [margin, yt, 0], [0, yt, 0]);
            g.quad([len - margin, yb, 0], [len, yb, 0], [len, yt, 0], [len - margin, yt, 0]);
          }
          g.mat({ pattern: PATTERN.windows + (ws.open ? 6 : 0), param: Math.round(wsh * 15) * 16 + Math.round(hsh * 15) });
          // uv: bays across, storeys up; the fraction of v carries the sill height
          const v0 = k * 4 + Math.max(0, Math.min(0.4, 0.5 - sill - hsh / 2)), v1 = v0 + 1;
          g.quad([margin, yb, 0], [len - margin, yb, 0], [len - margin, yt, 0], [margin, yt, 0], [[0, v0], [nb, v0], [nb, v1], [0, v1]]);
        } else g.quad([0, lev.y, 0], [len, lev.y, 0], [len, lev.y + s.h, 0], [0, lev.y + s.h, 0]);
      } else {
        wallOpenings(g, { x0: 0, y0: lev.y, w: len, h: s.h, holes, depth: 0, z: 0 });
      }
      if (!g.far) {
        for (const [ws, cx, wy, isDoor] of puts) {
          const key = (isDoor ? 'd' : 'w') + k + ':' + JSON.stringify(ws);
          g.cur = wallMat.slice();
          const p = partOf(key, (pp) => {
            pp.cur = wallMat.slice();
            const tm = ws.trimMat || trim;
            if (isDoor) door(pp, { trimMat: tm, ...ws, x: 0, y: 0, z: 0 });
            else win(pp, { trimMat: tm, ...ws, x: 0, y: 0, z: 0 });
          });
          g.put(p, cx, wy, 0);
        }
      }
    }
    // orders at the bay boundaries
    for (const od of orders) {
      const from = od.from || 0, to = od.to === undefined ? storeys.length - 1 : od.to;
      const yb = levels[from].y;
      const topBelt = storeys[to].belt;
      let oh = levels[to].y + levels[to].h - yb - (topBelt && topBelt.entablature ? topBelt.h : 0);
      const ped = od.pedestal || 0;
      oh -= ped;
      const O = ORDERS[od.order] || ORDERS.tuscan;
      const d = od.d || oh / O.ratio;
      const type = od.type || 'pilaster';
      const stand = type === 'column' ? od.stand || d * 0.9 : type === 'half' ? d * 0.1 : 0;
      g.cur = start.slice();
      if (trim) g.mat(trim);
      if (od.mat) g.mat(od.mat);
      const key = 'o' + JSON.stringify(od) + oh.toFixed(3);
      const one = partOf(key, (pp) => {
        if (ped > 0) box(pp, { w: d * 1.45, d: type === 'pilaster' ? d * 0.3 : d * 1.45, z: type === 'pilaster' ? d * 0.15 : stand, h: ped, open: 'b' });
        if (type === 'pilaster') pilaster(pp, { order: od.order, h: oh, w: d, y: ped, z: 0, fluted: od.fluted, capMat: od.capMat, baseMat: od.baseMat, proj: od.proj });
        else column(pp, { order: od.order, h: oh, d, y: ped, z: stand, fluted: od.fluted, capMat: od.capMat, baseMat: od.baseMat });
      });
      if (nb > 0) {
        for (let j = 0; j <= nb; j++) {
          if (od.where && !od.where(j, nb, si)) continue;
          let px = margin + j * bw;
          // keep the end ones on the wall
          const half = d * 0.75;
          if (px < half) px = half;
          if (px > len - half) px = len - half;
          if (od.pair) {
            const gap = od.gap || d * 0.85;
            g.put(one, px - gap, yb, 0);
            g.put(one, px + gap, yb, 0);
          } else g.put(one, px, yb, 0);
        }
      }
    }
    g.pop();
  });
  // mouldings along the whole line
  g.cur = start.slice();
  if (trim) g.mat(trim);
  const trimMat = g.cur.slice();
  if (plinth && plinth.h > 0) {
    g.cur = start.slice();
    if (plinth.mat) g.mat(plinth.mat);
    const pp = plinth.proj === undefined ? 0.1 : plinth.proj;
    sweep(g, { path, closed, y: y0, profile: g.far ? [[pp, 0], [pp, plinth.h]] : [[pp, 0], [pp, plinth.h * 0.9], [0, plinth.h]], caps: true });
  }
  for (let k = 0; k < storeys.length; k++) {
    const belt = storeys[k].belt;
    if (!belt) continue;
    g.cur = trimMat.slice();
    if (belt.mat) g.mat(belt.mat);
    const by = levels[k].y + levels[k].h - belt.h;
    if (belt.entablature) entablature(g, { path, closed, y: by, h: belt.h, proj: belt.proj, order: belt.order, dentils: belt.dentils, modillions: belt.modillions, triglyphs: belt.triglyphs });
    else if (!g.far) sweep(g, { path, closed, y: by, profile: profiles.band(belt.h, belt.proj === undefined ? 0.12 : belt.proj) });
  }
  let top = wallTop;
  const c = spec.cornice;
  let cproj = 0;
  if (c) {
    g.cur = trimMat.slice();
    if (c.mat) g.mat(c.mat);
    const ch = c.h || 1, cp = c.proj === undefined ? ch * 0.6 : c.proj;
    cproj = cp;
    if (c.entablature) entablature(g, { path, closed, y: wallTop, h: ch, proj: cp, order: c.order, dentils: c.dentils, modillions: c.modillions, triglyphs: c.triglyphs, friezeMat: c.friezeMat, parts: c.parts });
    else sweep(g, { path, closed, y: wallTop, profile: g.near ? profiles.cornice(ch, cp) : g.mid ? profiles.corniceSimple(ch, cp) : [[0, 0], [cp, ch * 0.5], [cp, ch], [0, ch]] });
    top += ch;
  }
  let posts = [];
  const par = spec.parapet;
  if (par) {
    g.cur = trimMat.slice();
    if (par.mat) g.mat(par.mat);
    const ph = par.h || 1.05;
    const inset = par.inset === undefined ? 0 : par.inset;
    const pp = inset ? offsetPath(path, closed, -inset) : path;
    if (par.type === 'solid') {
      const th = par.thick || 0.3;
      sweep(g, { path: pp, closed, y: top, profile: [[0, 0], [0, ph * 0.85], [0.05, ph * 0.88], [0.05, ph], [-th, ph], [-th, 0]] });
    } else {
      const r = balustrade(g, { path: pp, closed, y: top, h: ph, pedestals: par.pedestals, spacing: par.spacing, thick: par.thick });
      posts = r.posts;
    }
    top += ph;
  }
  g.pop();
  return { top, wallTop, levels, segments, posts, corniceProj: cproj };
}

export { DEG };
