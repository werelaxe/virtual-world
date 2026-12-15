/**
 * A classical building on its OSM outlines, for the plainer members of the Palace Square / Hermitage ensemble
 * (docs/style/landmarks.md §4.2): every run of every ring gets a facade by what it faces.
 *
 * - `'front'` runs (a street, the river, a square) get the full wall: a stone plinth, a rusticated ground floor
 *   (when `levels.base` is set), storeys of windows in white surrounds over a white band, the entablature and an
 *   attic or parapet; columns where `spec.columns` puts them, statues where `spec.statues` puts them;
 * - `'court'` runs (courtyards, light wells) a plain wall with flat windows and a simple cornice;
 * - `'party'` runs (against another volume of the same building) nothing.
 * A low roof over every volume. Three levels of detail like the hand-built models: far = shader windows.
 *
 * ```js
 * import { buildBlock, blockCollision } from '.../ext/palace-square/block.js';
 * export function build(k, env) {
 *   const g = k.geo(env);
 *   buildBlock(k, g, env, { ids: [-270634], colors: {...}, levels: {...}, storeys: [...] });
 *   return g;
 * }
 * ```
 */
import { column, entProfile, ressaut, ringRoof, ringEdges, inside, rayHit, win, statue, DEG } from './classic.js';

/**
 * @typedef {Object} BlockSpec
 * @property {number[]} ids OSM ids of the volumes, read with `env.outline`
 * @property {number[][][]} [neighbours] other plan rings in the model frame that count for the party and street tests
 * @property {{wall: string, trim: string, plinth: string, roof: string, statue?: string}} colors
 * @property {{plinth: number, base: number, band?: number, cornice: number, entH: number, top: number}} levels
 *   heights: top of the stone plinth, top of the rusticated ground floor (0 = none), the white band between the
 *   upper storeys (0 = none), foot of the entablature, its height, top of the attic / parapet
 * @property {{sill: number, w: number, h: number, head?: string, rise?: number, sw?: number, cornice?: boolean}[]} storeys
 * @property {number} [bay] window spacing (default 4.0)
 * @property {(e: Object, xs: number[], bw: number) => ({x: number}[]|null)} [columns] column positions on a front run
 * @property {{order: string, y: number, h: number, d: number, stand?: number}} [order] the columns
 * @property {(e: Object, xs: number[], bw: number) => number[]|null} [statues] statue positions on the attic of a front run
 * @property {(e: Object) => string|null} [classOf] force a class for a run (`'front'`, `'court'`, `'party'`, `'skip'`)
 * @property {(g: *, e: Object, xs: number[], bw: number) => void} [extra] draw more in the frame of a front run
 * @property {number} [roofRise] (default 1.6) @property {number} [roofRun] (default 3.5)
 */

/**
 * Draw the building. Returns the classified rings, for the caller's own additions.
 * @param {*} k kit @param {*} g geo @param {*} env @param {BlockSpec} spec
 */
export function buildBlock(k, g, env, spec) {
  const K = k.KIND;
  const Lv = spec.levels;
  const BAY = spec.bay || 4.0;
  const outlines = spec.ids.map((id) => env.outline(id)).filter((o) => o && o.h > 0);
  const obstacles = [...(spec.neighbours || [])];
  for (const o of outlines) obstacles.push(o.ring, ...o.holes);
  const wings = classify(outlines, obstacles, spec);

  const mat = {
    wall: k.M.plaster(spec.colors.wall),
    rustic: k.M.rustic(spec.colors.wall, 0.5),
    trim: k.mat(K.plaster, spec.colors.trim),
    plinth: k.mat(K.stone, spec.colors.plinth, { pattern: 'ashlar', param: 40 }),
    roof: k.M.roof(spec.colors.roof),
    statue: k.mat(K.bronze, spec.colors.statue || '#3A3A36'),
  };

  /* parts */
  const winParts = g.far
    ? null
    : ['front', 'court'].reduce((acc, kind) => {
        acc[kind] = spec.storeys.map((s) =>
          g.part((p) => {
            const draw = () => {
              win(k, p, { w: s.w, h: s.h, head: s.head || 'flat', rise: s.rise, sw: s.sw === undefined ? 0.16 : s.sw, sp: 0.07, trimMat: mat.trim, bars: [2, s.h > 2.6 ? 3 : 2], lit: 0.35, sill: s.sw !== 0 });
              if (s.cornice && p.near && kind === 'front') {
                p.push().mat(mat.trim);
                const sw = s.sw === undefined ? 0.16 : s.sw;
                k.box(p, { w: s.w + 2 * sw + 0.3, h: 0.18, d: 0.3, y: s.h + sw + 0.1, z: 0.15, open: 'k' });
                p.pop();
              }
            };
            if (kind === 'court') p.withLod('mid', draw);
            else draw();
          }),
        );
        return acc;
      }, {});
  const colPart = g.far || !spec.order
    ? null
    : (() => {
        g.push().mat(mat.trim);
        const o = spec.order;
        const p = g.part((q) => column(k, q, { order: o.order, h: o.h, d: o.d, stand: o.stand === undefined ? o.d * 0.32 : o.stand, capMat: mat.trim }));
        g.pop();
        return p;
      })();
  const statueParts = g.far
    ? null
    : [{ raise: 140, hold: 'wreath' }, { raise: 40, hold: 'torch' }, { raise: 90, hold: 'spear', helmet: true }].map((o) =>
        g.part((q) => {
          q.mat(mat.statue);
          k.box(q, { w: 0.9, h: 0.4, d: 0.9, open: 'b' });
          q.push().at(0, 0.4, 0);
          statue(k, q, 2.4, o);
          q.pop();
        }),
      );

  const nicheStatue = g.far
    ? null
    : g.part((q) => {
        q.mat({ kind: K.marble, rgb: [222, 218, 206], pattern: 0, param: 0 });
        statue(k, q, 2.4, { raise: 60, hold: 'wreath' });
      });

  const entProf = entProfile(Lv.entH, Math.min(0.9, Lv.entH * 0.4), !g.near);
  const holesOf = (xs, s) => (g.near ? xs.map((x) => ({ x, y: s.sill, w: s.w, h: s.h, head: s.head || 'flat', rise: s.rise })) : []);
  const base = Lv.base || 0;

  const drawRun = (e) => {
    const cls = e.cls2;
    if (cls === 'party' || cls === 'skip') return;
    const len = e.len;
    const B = bayList(e, BAY);
    const xs = B.list;
    g.push().at(e.a[0], 0, e.a[1]).rotY(e.deg);
    if (g.far) {
      g.mat(mat.wall);
      if (xs.length && cls !== 'court') {
        const x0 = xs[0] - B.bw / 2, x1 = xs[xs.length - 1] + B.bw / 2;
        if (x0 > 0.05) g.quad([0, 0, 0], [x0, 0, 0], [x0, Lv.cornice, 0], [0, Lv.cornice, 0]);
        if (x1 < len - 0.05) g.quad([x1, 0, 0], [len, 0, 0], [len, Lv.cornice, 0], [x1, Lv.cornice, 0]);
        const rows = spec.storeys.length;
        const st = spec.storeys[Math.min(1, rows - 1)];
        const hs = Lv.cornice / rows;
        g.mat({ pattern: k.PATTERN.windows, param: Math.round(Math.min(0.9, st.w / B.bw) * 15) * 16 + Math.round(Math.min(0.9, st.h / hs) * 15) });
        g.quad([x0, 0, 0], [x1, 0, 0], [x1, Lv.cornice, 0], [x0, Lv.cornice, 0], [[0, 0.1], [xs.length, 0.1], [xs.length, rows + 0.1], [0, rows + 0.1]]);
      } else g.quad([0, 0, 0], [len, 0, 0], [len, Lv.cornice, 0], [0, Lv.cornice, 0]);
      g.mat(mat.trim);
      g.quad([0, Lv.cornice, 0], [len, Lv.cornice, 0], [len, Lv.cornice + Lv.entH, 0.6], [0, Lv.cornice + Lv.entH, 0.6]);
      g.mat(mat.wall);
      g.quad([0, Lv.cornice + Lv.entH, 0.6], [len, Lv.cornice + Lv.entH, 0.6], [len, Lv.top, 0], [0, Lv.top, 0]);
      g.pop();
      return;
    }
    g.mat(mat.plinth);
    g.quad([0, 0, 0], [len, 0, 0], [len, Lv.plinth, 0], [0, Lv.plinth, 0]);
    if (cls === 'court') {
      g.mat(mat.wall);
      g.quad([0, Lv.plinth, 0], [len, Lv.plinth, 0], [len, Lv.cornice, 0], [0, Lv.cornice, 0]);
    }
    // a bay may hold a niche with a statue instead of a window, or nothing
    const skipWin = cls === 'front' && spec.skipWindows ? spec.skipWindows(e, xs, B.bw) : null;
    const what = (i, j) => (skipWin ? skipWin(i, j) || 'window' : 'window');
    const holesFor = (j) => {
      const s = spec.storeys[j];
      const out = [];
      xs.forEach((x, i) => {
        const w = what(i, j);
        if (w === 'window') out.push(...holesOf([x], s));
        else if (w === 'niche' && g.near) out.push({ x, y: s.sill, w: s.w, h: s.h, head: 'round' });
      });
      return out;
    };
    if (cls !== 'court') {
      const js = spec.storeys.map((_, j) => j);
      const lower = js.filter((j) => spec.storeys[j].sill < base), upper = js.filter((j) => spec.storeys[j].sill >= base);
      if (base > Lv.plinth) {
        g.mat(mat.rustic);
        k.wallOpenings(g, { x0: 0, y0: Lv.plinth, w: len, h: base - Lv.plinth, holes: lower.flatMap(holesFor) });
      }
      const y0 = Math.max(base, Lv.plinth);
      g.mat(mat.wall);
      k.wallOpenings(g, { x0: 0, y0, w: len, h: Lv.cornice - y0, holes: upper.flatMap(holesFor) });
    }
    const set = winParts[cls === 'front' ? 'front' : 'court'];
    xs.forEach((x, i) => {
      spec.storeys.forEach((s, j) => {
        const w = what(i, j);
        if (w === 'window') g.put(set[j], x, s.sill, 0);
        else if (w === 'niche') {
          g.push().mat(mat.wall);
          if (g.near) k.niche(g, { w: s.w, h: s.h, x, y: s.sill, z: 0, floor: true });
          else {
            g.mat({ kind: K.flat, rgb: [120, 120, 110], pattern: 0, param: 0 });
            g.face(k.openingOutline({ x, y: s.sill, w: s.w, h: s.h, head: 'round' }, 4).map((p) => [p[0], p[1], 0.03]));
          }
          g.pop();
          if (statueParts) g.put(nicheStatue, x, s.sill + 0.05, g.near ? -s.w * 0.22 : 0.05, 0, Math.min(1, (s.h * 0.78) / 2.4));
        }
      });
    });
    if (cls === 'front') {
      const cols = spec.columns ? spec.columns(e, xs, B.bw) : null;
      if (cols && cols.length && colPart) {
        for (const c of cols) g.put(colPart, c.x, spec.order.y, 0);
        if (g.near) {
          g.mat(mat.trim);
          const x0 = Math.min(...cols.map((c) => c.x)), x1 = Math.max(...cols.map((c) => c.x));
          ressaut(k, g, { x: (x0 + x1) / 2, w: x1 - x0 + spec.order.d * 1.6, dz: (spec.order.stand === undefined ? spec.order.d * 0.32 : spec.order.stand) + spec.order.d * 0.4, y: Lv.cornice, prof: entProfile(Lv.entH, Math.min(0.9, Lv.entH * 0.4), true) });
        }
      }
      const st = spec.statues ? spec.statues(e, xs, B.bw) : null;
      if (st && statueParts) st.forEach((x, i) => g.put(statueParts[i % statueParts.length], x, Lv.top, -0.3));
      if (spec.extra) spec.extra(g, e, xs, B.bw, mat);
    }
    g.pop();
  };

  for (const w of wings) {
    for (const e of w.outer) drawRun(e);
    for (const h of w.holes) for (const e of h) drawRun(e);
  }

  /* mouldings along the rings */
  if (!g.far) {
    for (const w of wings) {
      for (const p of paths(w.outer)) {
        const sw = (y, profile, m) => {
          g.push().mat(m);
          k.sweep(g, { path: p.pts, closed: p.closed, caps: !p.closed, y, profile });
          g.pop();
        };
        if (base > Lv.plinth) sw(base - 0.25, [[0, 0], [0.1, 0], [0.1, 0.25], [0.18, 0.32], [0.18, 0.42], [0, 0.42]], mat.trim);
        if (Lv.band) sw(Lv.band - 0.2, [[0, 0], [0.08, 0], [0.08, 0.2], [0, 0.24]], mat.trim);
        sw(Lv.cornice, entProf, mat.trim);
        const at = Lv.cornice + Lv.entH;
        if (Lv.top > at + 0.1) {
          sw(at, [[0, 0], [0.02, 0], [0.02, Lv.top - at - 0.14], [-0.45, Lv.top - at - 0.14], [-0.45, 0]], mat.wall);
          sw(Lv.top - 0.14, [[0.08, 0], [0.08, 0.14], [-0.5, 0.14], [-0.5, 0]], mat.trim);
        }
      }
      for (const h of w.holes) {
        g.push().mat(mat.trim);
        k.sweep(g, { path: h.map((e) => e.a), closed: true, y: Lv.cornice, profile: entProfile(Lv.entH, 0.5, true) });
        g.pop();
      }
    }
  }

  /* roofs */
  g.push().mat(mat.roof).flood(0);
  const yR = Math.max(Lv.cornice + Lv.entH, Lv.top - 0.6);
  for (const o of outlines) {
    if (g.far) g.face(o.ring.map((p) => [p[0], Lv.top - 0.2, p[1]]), { concave: true, holes: o.holes.map((h) => h.map((p) => [p[0], Lv.top - 0.2, p[1]])) });
    else ringRoof(k, g, { outer: o.ring, holes: o.holes, y: yR, rise: spec.roofRise || 1.6, run: spec.roofRun || 3.5, inset: 0.5 });
  }
  g.pop();
  return { wings, mat, outlines };
}

/** Walls of every ring (courtyards from inside) and the roofs walkable. */
export function blockCollision(c, env, spec) {
  for (const id of spec.ids) {
    const o = env.outline(id);
    if (!o || !(o.h > 0)) continue;
    for (const r of [o.ring, ...o.holes]) for (let i = 0; i < r.length; i++) c.wall(r[i], r[(i + 1) % r.length], 0, spec.levels.top);
    c.floor(o.ring, spec.levels.top, o.holes);
  }
}

/* ------------------------------------------------------------------------------------------ internals */

function classify(outlines, obstacles, spec) {
  return outlines.map((o, wi) => {
    const others = outlines.filter((_, j) => j !== wi);
    const runs = (ring, hole) =>
      ringEdges(ring, 2.5).map((e, i, all) => {
        const nx = -e.dz, nz = e.dx;
        const m = [(e.a[0] + e.b[0]) / 2, (e.a[1] + e.b[1]) / 2];
        const prev = all[(i + all.length - 1) % all.length], next = all[(i + 1) % all.length];
        e.flatA = e.dx * prev.dx + e.dz * prev.dz > Math.cos(25 * DEG);
        e.flatB = e.dx * next.dx + e.dz * next.dz > Math.cos(25 * DEG);
        e.mid = m;
        e.normal = [nx, nz];
        const forced = spec.classOf ? spec.classOf(e, hole) : null;
        if (forced) e.cls2 = forced;
        else if (hole) e.cls2 = 'court';
        else {
          const p = [m[0] + nx * 0.6, m[1] + nz * 0.6];
          if (others.some((q) => inside(p, q.ring) && !q.holes.some((h) => inside(p, h))) || (spec.neighbours || []).some((r) => inside(p, r))) e.cls2 = 'party';
          else {
            const t = rayHit([m[0] + nx * 0.05, m[1] + nz * 0.05], [nx, nz], obstacles);
            e.cls2 = t > (spec.courtMin || 11) ? 'front' : 'court';
          }
        }
        return e;
      });
    return { o, outer: runs(o.ring, false), holes: o.holes.map((h) => runs(h, true)) };
  });
}

function bayList(e, BAY) {
  const mA = e.flatA ? 0.3 : e.convexA ? 1.3 : 0.9;
  const mB = e.flatB ? 0.3 : e.convexB ? 1.3 : 0.9;
  const run = e.len - mA - mB;
  if (run < 2.2) return { list: [], bw: 0 };
  const n = Math.max(1, Math.round(run / BAY));
  const bw = run / n;
  const list = [];
  for (let i = 0; i < n; i++) list.push(mA + (i + 0.5) * bw);
  return { list, bw };
}

function paths(edges) {
  const n = edges.length;
  const start = edges.findIndex((e) => e.cls2 === 'party');
  if (start < 0) return [{ pts: edges.map((e) => e.a), closed: true }];
  const out = [];
  let cur = null;
  for (let s = 1; s <= n; s++) {
    const e = edges[(start + s) % n];
    if (e.cls2 === 'party') {
      if (cur) out.push({ pts: cur, closed: false });
      cur = null;
    } else {
      if (!cur) cur = [e.a];
      cur.push(e.b);
    }
  }
  if (cur) out.push({ pts: cur, closed: false });
  return out.filter((p) => p.pts.length > 1);
}
