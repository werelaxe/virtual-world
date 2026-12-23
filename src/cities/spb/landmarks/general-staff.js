/**
 * The General Staff building and its arch (Carlo Rossi, 1819–1829), docs/style/landmarks.md §3.3.
 *
 * Four OSM volumes make the 580 m front: the two wings bending round Palace Square in a concave arc with
 * straight ends, joined by the triumphal arch. The wall is the calm yellow backdrop of the square: a granite
 * plinth, two lower floors as one rusticated base with plain openings, a white band, the main floor with tall
 * windows under cornices on brackets, the nearly square windows of the top floor, a white entablature with
 * wreaths in the frieze and a plain parapet; one portico of twelve Corinthian columns in the middle of each half
 * of the arc. The facade of every run follows the real outline: runs on the square get the full order, street runs
 * the same windows without ornament, courtyards and light wells plain walls. The arches: `general-staff/arch.js`.
 */
import { column, entProfile, ressaut, ringRoof, ringEdges, inside, rayHit, DEG } from '../../../world/landmark/ext/palace-square/classic.js';
import { gsWindows } from './general-staff/parts.js';
import { ARCH, buildArch, archCollision, behindSecond } from './general-staff/arch.js';
import { STAFF_COPPER } from './chariots/layout.js';

export const meta = {
  id: 'general-staff',
  name: 'Главный штаб',
  replaces: [-1453436, 309796655, -1453435, 102253360, 100016301, 102048766],
  at: { lat: 59.93807, lon: 30.31729 },
  facing: 324,
  ground: 'curb',
  radius: 290,
  height: 36,
  // life.md §10.2 (facade washed, warm). The yellow wall under the full 3000 K light rose to the soft cap with
  // its blue all but gone (sRGB 0.92 0.75 0.44): a neon yellow beside the cream and grey-green Winter Palace.
  // The yellow of the paint is warm enough by itself: a neutral 4000 K light (the column's, still in the city's
  // 3000-4000 K) and a lower wash keep it a warm yellow a step under the palace. [E], tuned on the night
  // pictures.
  flood: { color: '#FFF1DC', strength: 0.6 },
  studio: { detail: [1.5, 16, 6, 62, 12, 6] },
};

const WALL = '#E8D08C', TRIM = '#F1EDE2', PLINTH = '#A8938B', ROOF = '#6E7478';
/** The wings and the two arches (drawn by hand). */
const WINGS = [-1453436, 309796655, -1453435, 102253360];
const FIRST_ARCH = 100016301, SECOND_ARCH = 102048766;
/** Levels, metres above the pavement. */
const H = { plinth: 0.8, band: 8.75, upper: 9.0, colBase: 9.25, ent: 18.5, entH: 2.5, cor: 21.0, par: 22.0 };
/** Windows: ground and second floor of the rusticated base, main floor, top floor. */
const W = {
  g: { w: 1.5, h: 2.6, sill: 1.7 },
  s: { w: 1.5, h: 2.0, sill: 6.0 },
  m: { w: 1.5, h: 3.2, sill: 10.4 },
  t: { w: 1.5, h: 1.7, sill: 16.0 },
};
const BAY = 4.0;
const COL = { order: 'corinthian', h: H.ent - H.colBase, d: 0.95 };

/* ---------------------------------------------------------------------------------------------- layout */

/**
 * Classify the runs of every wing: `'front'` on the square, `'street'`, `'court'` (a light well or a courtyard)
 * or `'party'` (against another wing, not drawn). Returns per wing `{ o, edges }` with `edges[i].cls2`.
 */
function classify(outlines, obstacles) {
  return outlines.map((o, wi) => {
    const others = outlines.filter((_, j) => j !== wi);
    const runs = (ring, hole) =>
      ringEdges(ring, 2.5).map((e, i, all) => {
        const nx = -e.dz, nz = e.dx;
        const m = [(e.a[0] + e.b[0]) / 2, (e.a[1] + e.b[1]) / 2];
        const prev = all[(i + all.length - 1) % all.length], next = all[(i + 1) % all.length];
        e.flatA = e.dx * prev.dx + e.dz * prev.dz > Math.cos(25 * DEG);
        e.flatB = e.dx * next.dx + e.dz * next.dz > Math.cos(25 * DEG);
        if (hole) e.cls2 = 'court';
        else {
          const p = [m[0] + nx * 0.6, m[1] + nz * 0.6];
          if (others.some((q) => inside(p, q.ring) && !q.holes.some((h) => inside(p, h)))) e.cls2 = 'party';
          else {
            const t = rayHit([m[0] + nx * 0.05, m[1] + nz * 0.05], [nx, nz], obstacles);
            e.cls2 = nz > 0.3 && t > 80 ? 'front' : t > 11 ? 'street' : 'court';
          }
        }
        return e;
      });
    return { o, outer: runs(o.ring, false), holes: o.holes.map((h) => runs(h, true)) };
  });
}

/** Bays of a run: margins at the corners (none where the run continues the curve), bays of about 4 m. */
function bays(e, portico) {
  const mA = e.flatA ? 0.3 : e.convexA ? 1.4 : 0.9;
  const mB = e.flatB ? 0.3 : e.convexB ? 1.4 : 0.9;
  const run = e.len - mA - mB;
  if (run < 2.2) return { list: [], bw: 0, x0: mA };
  const n = portico ? Math.max(11, Math.round(run / BAY)) : Math.max(1, Math.round(run / BAY));
  const bw = run / n;
  const list = [];
  for (let i = 0; i < n; i++) list.push(mA + (i + 0.5) * bw);
  return { list, bw, x0: mA };
}

/** Open paths along a ring that leave out the `party` runs (one closed path when there are none). */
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

/** Centre, long axis `u`, cross axis `v` and the extent along `u` of a plan polygon (principal axes). */
function axisOf(pts) {
  let cx = 0, cz = 0;
  for (const p of pts) (cx += p[0]), (cz += p[1]);
  cx /= pts.length;
  cz /= pts.length;
  let sxx = 0, szz = 0, sxz = 0;
  for (const p of pts) {
    const dx = p[0] - cx, dz = p[1] - cz;
    sxx += dx * dx;
    szz += dz * dz;
    sxz += dx * dz;
  }
  const a = 0.5 * Math.atan2(2 * sxz, sxx - szz);
  const u = [Math.cos(a), Math.sin(a)], v = [-u[1], u[0]];
  let t0 = Infinity, t1 = -Infinity;
  for (const p of pts) {
    const t = (p[0] - cx) * u[0] + (p[1] - cz) * u[1];
    t0 = Math.min(t0, t);
    t1 = Math.max(t1, t);
  }
  return [[cx, cz], u, v, t0, t1];
}

/** Where the line through `o` along `d` crosses the polygon: `[min, max]` along `d`, or null. */
function chord(pts, o, d) {
  const ts = [];
  for (let i = 0; i < pts.length; i++) {
    const a = pts[i], b = pts[(i + 1) % pts.length];
    const ex = b[0] - a[0], ez = b[1] - a[1];
    const den = d[0] * ez - d[1] * ex;
    if (Math.abs(den) < 1e-9) continue;
    const wx = a[0] - o[0], wz = a[1] - o[1];
    const t = (wx * ez - wz * ex) / den, s = (wx * d[1] - wz * d[0]) / den;
    if (s >= 0 && s <= 1) ts.push(t);
  }
  return ts.length >= 2 ? [Math.min(...ts), Math.max(...ts)] : null;
}

/* ----------------------------------------------------------------------------------------------- build */

export function build(k, env) {
  const g = k.geo(env);
  const K = k.KIND;
  const M = k.M;
  const outlines = WINGS.map((id) => env.outline(id)).filter(Boolean);
  const arch1 = env.outline(FIRST_ARCH), arch2 = env.outline(SECOND_ARCH);
  const obstacles = [];
  for (const o of [...outlines, arch1, arch2].filter(Boolean)) obstacles.push(o.ring, ...o.holes);
  const wings = classify(outlines, obstacles);

  const mat = {
    wall: M.plaster(WALL),
    rustic: M.rustic(WALL, 0.55),
    trim: k.mat(K.plaster, TRIM),
    plinth: k.mat(K.stone, PLINTH, { pattern: 'ashlar', param: 40 }),
    // the hammered copper of the chariot, the Glories, the warriors and the trophies: dark green-brown patina,
    // greener in the folds (a dull patina, not polished metal, so that it is not a black cut-out against the sky)
    copper: k.mat(K.patina, STAFF_COPPER),
    roof: M.roof(ROOF),
  };
  // the vault of the arch brighter than the walls at night (life.md §10.2) [E]
  mat.coffers = { ...k.withPattern(mat.trim, 'coffers', 14), aux: Math.round(1.35 * 127.5) };

  const win = g.far
    ? null
    : { front: gsWindows(k, g, W, mat, 'front'), street: gsWindows(k, g, W, mat, 'street'), court: gsWindows(k, g, W, mat, 'court') };
  const colPart = g.far
    ? null
    : (() => {
        g.push().mat(mat.trim);
        const p = g.part((q) => column(k, q, { ...COL, stand: COL.d * 0.32, capMat: mat.trim }));
        g.pop();
        return p;
      })();
  const wreath = g.near
    ? g.part((q) => {
        q.mat(mat.trim);
        q.push().rotX(90);
        k.torus(q, { R: 0.3, r: 0.07, segments: 8, tube: 3 });
        q.pop();
      })
    : null;

  const entProf = entProfile(H.entH, 0.75, !g.near);
  // under the vault of the second arch the walls of the wings have no upper windows, and none behind its piers: they would be cut
  const out = (e, x) => [e.a[0] + e.dx * x - e.dz * 0.6, e.a[1] + e.dz * x + e.dx * 0.6];
  const vaulted = (e, x) => arch2 && inside(out(e, x), arch2.ring);
  const holesOf = (list, sz) => (g.near ? list.map((x) => ({ x, y: sz.sill, w: sz.w, h: sz.h, head: 'flat' })) : []);

  /* ------------------------------------------------------------------------------------------ one run */
  const drawRun = (e) => {
    const cls = e.cls2;
    if (cls === 'party') return;
    const len = e.len;
    // the long straight run nearest the middle of each half of the arc
    const portico = cls === 'front' && len > 35 && len < 55 && Math.hypot(e.a[0] + e.b[0], e.a[1] + e.b[1]) / 2 < 95;
    const B = bays(e, portico);
    g.push().at(e.a[0], 0, e.a[1]).rotY(e.deg);
    if (g.far) {
      // windows in the shader, white entablature
      if (B.list.length && cls !== 'court') {
        const x0 = B.list[0] - B.bw / 2, x1 = B.list[B.list.length - 1] + B.bw / 2;
        g.mat(mat.wall);
        if (x0 > 0.05) g.quad([0, 0, 0], [x0, 0, 0], [x0, H.ent, 0], [0, H.ent, 0]);
        if (x1 < len - 0.05) g.quad([x1, 0, 0], [len, 0, 0], [len, H.ent, 0], [x1, H.ent, 0]);
        const hsh = 0.55, wsh = Math.min(0.9, W.m.w / B.bw);
        g.mat({ pattern: k.PATTERN.windows, param: Math.round(wsh * 15) * 16 + Math.round(hsh * 15) });
        g.quad([x0, 0, 0], [x1, 0, 0], [x1, H.ent, 0], [x0, H.ent, 0], [[0, 0.1], [B.list.length, 0.1], [B.list.length, 4.1], [0, 4.1]]);
      } else {
        g.mat(mat.wall);
        g.quad([0, 0, 0], [len, 0, 0], [len, H.ent, 0], [0, H.ent, 0]);
      }
      g.mat(mat.trim);
      g.quad([0, H.ent, 0], [len, H.ent, 0], [len, H.cor, 0.7], [0, H.cor, 0.7]);
      g.mat(mat.wall);
      g.quad([0, H.cor, 0.7], [len, H.cor, 0.7], [len, H.par, 0], [0, H.par, 0]);
      g.pop();
      return;
    }
    const xs = B.list.filter((x) => !vaulted(e, x) || !behindSecond(arch2.ring, out(e, x))), up = xs.filter((x) => !vaulted(e, x));
    // plinth, the rusticated base, the upper wall
    g.mat(mat.plinth);
    g.quad([0, 0, 0], [len, 0, 0], [len, H.plinth, 0], [0, H.plinth, 0]);
    if (cls === 'court') {
      g.mat(mat.wall);
      g.quad([0, H.plinth, 0], [len, H.plinth, 0], [len, H.ent, 0], [0, H.ent, 0]);
    } else {
      g.mat(mat.rustic);
      k.wallOpenings(g, { x0: 0, y0: H.plinth, w: len, h: H.upper - H.plinth, holes: [...holesOf(xs, W.g), ...holesOf(xs, W.s)] });
      g.mat(mat.wall);
      k.wallOpenings(g, { x0: 0, y0: H.upper, w: len, h: H.ent - H.upper, holes: [...holesOf(up, W.m), ...holesOf(up, W.t)] });
    }
    const set = win[cls === 'front' ? 'front' : cls === 'street' ? 'street' : 'court'];
    for (const x of xs) {
      g.put(set.g, x, W.g.sill, 0);
      g.put(set.s, x, W.s.sill, 0);
      if (!up.includes(x)) continue;
      g.put(set.m, x, W.m.sill, 0);
      g.put(set.t, x, W.t.sill, 0);
    }
    if (portico && xs.length >= 11) {
      // twelve three-quarter columns on the boundaries of the eleven middle bays
      const n = xs.length, i0 = Math.floor((n - 11) / 2);
      const c0 = xs[i0] - B.bw / 2;
      for (let j = 0; j <= 11; j++) g.put(colPart, c0 + j * B.bw, H.colBase, 0);
      if (g.near) {
        g.mat(mat.trim);
        ressaut(k, g, { x: c0 + 5.5 * B.bw, w: 11 * B.bw + 1.4, dz: 0.75, y: H.ent, prof: entProfile(H.entH, 0.75, true) });
      }
    }
    if (wreath && cls === 'front') for (const x of xs) g.put(wreath, x, H.ent + H.entH * 0.45, 0.12);
    g.pop();
  };

  for (const w of wings) {
    for (const e of w.outer) drawRun(e);
    for (const h of w.holes) for (const e of h) drawRun(e);
  }

  /* ------------------------------------------------------------------------- mouldings along the rings */
  if (!g.far) {
    for (const w of wings) {
      for (const p of paths(w.outer)) {
        const sw = (y, profile, m) => {
          g.push().mat(m);
          k.sweep(g, { path: p.pts, closed: p.closed, caps: !p.closed, y, profile });
          g.pop();
        };
        sw(H.band, [[0, 0], [0.1, 0], [0.1, 0.32], [0.2, 0.4], [0.2, 0.5], [0, 0.5]], mat.trim);
        sw(H.ent, entProf, mat.trim);
        sw(H.cor, [[0, 0], [0.02, 0], [0.02, 0.86], [-0.45, 0.86], [-0.45, 0]], mat.wall);
        sw(H.par - 0.14, [[0.08, 0], [0.08, 0.14], [-0.5, 0.14], [-0.5, 0]], mat.trim);
      }
      for (const h of w.holes) {
        g.push().mat(mat.trim);
        k.sweep(g, { path: h.map((e) => e.a), closed: true, y: H.ent, profile: entProfile(H.entH, 0.5, true) });
        g.pop();
      }
    }
  }

  /* ---------------------------------------------------------------------------------------- the roofs */
  g.push().mat(mat.roof).flood(0);
  for (const o of outlines) {
    if (g.far) {
      g.face(o.ring.map((p) => [p[0], H.par - 0.3, p[1]]), { concave: true, holes: o.holes.map((h) => h.map((p) => [p[0], H.par - 0.3, p[1]])) });
      continue;
    }
    ringRoof(k, g, { outer: o.ring, holes: o.holes, y: H.cor, rise: 1.4, run: 3.5, inset: 0.5 });
  }
  g.pop();
  // the glass roofs over the east wing's courtyards
  const east = outlines.find((o) => o.id === 309796655);
  if (east && !g.far) {
    // the space inside the wings, split by four cross wings into five glazed courtyards
    const glass = k.offsetPath(east.ring, true, -17);
    const yG = H.cor + 1.75; // (glazing over white halls: from the air a pale grey sheet, not a dark hole)
    g.push().mat({ kind: K.glass, rgb: [116, 128, 134], pattern: k.PATTERN.seams, param: 120, aux: g.litAux(0) }).flood(0);
    g.face(glass.map((p) => [p[0], yG, p[1]]), { concave: true });
    g.mat(mat.roof);
    const [c, u, v, t0, t1] = axisOf(glass);
    for (let i = 1; i < 5; i++) {
      const t = t0 + ((t1 - t0) * i) / 5;
      const o = [c[0] + u[0] * t, c[1] + u[1] * t];
      const span = chord(glass, o, v);
      if (!span) continue;
      const hw = 6;
      const P = (s, d) => [o[0] + v[0] * s + u[0] * d, yG + 0.5, o[1] + v[1] * s + u[1] * d];
      g.quad(P(span[0], -hw), P(span[1], -hw), P(span[1], hw), P(span[0], hw));
      g.quad(P(span[0], hw), P(span[1], hw), P(span[1], -hw), P(span[0], -hw));
    }
    g.pop();
  }

  /* ---------------------------------------------------------------------------------------- the arches */
  buildArch(k, g, mat, arch2);
  return g;
}

/* ------------------------------------------------------------------------------------------- collision */

/**
 * The wings' walls (courtyards from inside), their roofs walkable, the arch piers and tops; the passage under
 * both arches stays open.
 */
export function collision(c, env) {
  for (const id of WINGS) {
    const o = env.outline(id);
    if (!o) continue;
    for (const r of [o.ring, ...o.holes]) for (let i = 0; i < r.length; i++) c.wall(r[i], r[(i + 1) % r.length], 0, H.par);
    c.floor(o.ring, H.par, o.holes);
  }
  archCollision(c, env.outline(SECOND_ARCH));
}

export { ARCH };
