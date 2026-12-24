/**
 * Зимний дворец (1754–1762, Bartolomeo Francesco Rastrelli), Elizabethan Baroque. Dossier: docs/style/landmarks.md
 * §3.1; floodlighting life.md §10.2.
 *
 * The model follows the real OSM outline of relation 69424 (66 corners outside, six courtyards): every straight
 * run of the ring becomes a front of 4.2 m bays, and the class of the run decides its order. Faces of projecting
 * blocks get a three-quarter column between every pair of windows and clusters at their corners; recessed walls
 * get one on every second pier; the Great Courtyard repeats the scheme with pilasters; the four small courtyards
 * are plain. The rhythm of windows, columns and gables of every front is in `winter-palace/plan.js`, the gables, the telegraph tower and
 * the flag in `winter-palace/gables.js`; three steps of the outline are porches of one storey with a balcony. Heights (dossier, [E] split of the sourced 23.5 m): plinth to 1.2; rusticated ground floor with
 * white Ionic columns (D 0.7, H 6.4) to their entablature 7.6–9.2; first and second floors bound by Composite
 * columns (D 1.0, H 10.4) to 19.6; main entablature broken forward over every column to 22.3; balustrade to 23.5
 * with dark copper statues and vases on the pedestals over the columns (models of their own, winter-palace-roof-*.js); a low green roof with white chimneys; the
 * gilded dome of the Great Church over the south-east block. Three wrought-iron gates in the arches of the centre
 * of the square front lead through a vaulted passage into the Great Courtyard (the middle one stands open).
 *
 * Local frame: +z = the Palace Square front (144°), +x = towards the Hermitage (54°). The column stands on the
 * gate axis at x ≈ −4, z ≈ 189.
 */
import { column, pilaster, entProfile, ressaut, balusterPart, balustradeRun, ringRoof, ringEdges, area2, cutRing, notchedPanel, archReveal, inside } from '../../../world/landmark/ext/palace-square/classic.js';
import { windowParts, gate, chimney } from './winter-palace/parts.js';
import { H, GATE, layout, splitPorches, groups, gablesOf, postsOf } from './winter-palace/plan.js';
import { gable, clockGable, telegraph } from './winter-palace/gables.js';

/** A run of the outer ring the public never sees from the ground: the east front behind the Small Hermitage. */
const hiddenRun = (mx, mz, deg) => mx > 66 && mz > -80 && mz < 78 && Math.abs(deg) > 30;

export const meta = {
  id: 'winter-palace',
  name: 'Зимний дворец',
  // the second: a pavilion of one storey (9 x 5 m, OSM: building=yes, nothing else known of it) in the great court, which the
  // generic builder makes a brick shed with graffiti before the south-east wing: left out
  replaces: [-69424, 1230807517],
  at: { lat: 59.94044, lon: 30.31388 },
  facing: 144,
  ground: 'curb',
  radius: 150,
  height: 39,
  // life.md §10.2: washed evenly, 3000 K; the wall reads grey-green at night
  flood: { color: '#FFE2B8', strength: 1.0 },
  studio: { detail: [-5, 12, 90, 34, 20, 8] },
};

const WALL = '#9CC4B4', TRIM = '#F4F1E8', ORN = '#C2A15A', ROOF = '#6B8076';
/** Windows: width, height, sill. */
const W = { g: { w: 1.6, h: 3.0, sill: 2.4 }, f: { w: 1.7, h: 4.6, sill: 10.1 }, s: { w: 1.6, h: 2.6, sill: 16.35 } };
const LOW = { order: 'ionic', h: H.g1 - H.plinth, d: 0.7 };
const UP = { order: 'composite', h: H.top - H.e1, d: 1.0 };
/* ----------------------------------------------------------------------------------------------- build */

export function build(k, env) {
  const g = k.geo(env);
  const M = k.M;
  const K = k.KIND;
  const o = env.outline(-69424);
  // three steps of the outline are porches of one storey: the walls run on behind them
  const { ring: outer, porches } = splitPorches(o.ring);
  const holes = o.holes.slice();
  const areas = holes.map((h) => Math.abs(area2(h)));
  const mainIdx = areas.indexOf(Math.max(...areas));
  const court = holes[mainIdx];
  const small = holes.filter((_, i) => i !== mainIdx);

  const mat = {
    wall: M.plaster(WALL),
    rustic: M.rustic(WALL, 0.42),
    trim: k.mat(K.plaster, TRIM),
    orn: k.mat(K.plaster, ORN),
    plinth: k.mat(K.stone, '#8D918C', { pattern: 'ashlar', param: 40 }),
    roof: M.roof(ROOF),
  };
  const capMat = { ...mat.orn };

  /* parts drawn once */
  const winShow = g.far ? null : windowParts(k, g, W, mat, false);
  const winSide = g.far ? null : windowParts(k, g, W, mat, true);
  const colParts = {};
  // round enough for the fronts; the courtyard has a coarser cut of the same column
  const colPart = (tier, kind, side) => {
    const key = tier + kind + (side ? 'c' : '');
    if (!colParts[key]) {
      const spec = tier === 'low' ? LOW : UP;
      g.push().mat(mat.trim);
      colParts[key] = g.part((p) => {
        if (kind === 'flat') {
          pilaster(k, p, { h: spec.h, w: spec.d, proj: spec.d * 0.16, leafy: spec.order !== 'ionic', capMat });
        } else {
          column(k, p, { ...spec, stand: spec.d * 0.3, capMat, segments: side && p.near ? 6 : undefined });
        }
      });
      g.pop();
    }
    return colParts[key];
  };
  const pedestalPart = g.far
    ? null
    : (() => {
        g.push().mat(mat.trim);
        const p = g.part((q) => {
          // the pedestal under a lower column: the plinth breaks forward
          k.box(q, { w: 1.05, h: H.plinth, d: 0.75, z: 0.375, open: 'kb' });
          if (q.near) k.box(q, { w: 1.15, h: 0.12, d: 0.85, y: H.plinth - 0.12, z: 0.425, open: 'k' });
        });
        g.pop();
        return p;
      })();
  const bal = g.near ? balusterPart(k, g, 0.8) : null;

  const lowProf = entProfile(H.e1 - H.g1, 0.42, g.mid);
  const upProf = entProfile(H.cor - H.top, 1.0, g.mid);
  const lowRes = entProfile(H.e1 - H.g1, 0.42, true);
  // the block over a column: architrave, frieze and a cornice that comes out in three steps
  const uh = H.cor - H.top, upRes = g.mid ? entProfile(uh, 1.0, true) : [[0, 0], [0.05, 0], [0.05, 0.24], [0.13, 0.28], [0.13, 0.31], [0.04, 0.32], [0.04, 0.57], [0.12, 0.6], [0.12, 0.64], [0.33, 0.66], [0.33, 0.73], [0.65, 0.76], [0.65, 0.82], [0.98, 0.85], [0.98, 0.93], [1.06, 1], [0, 1]].map(([q, y]) => [q, y * uh]);
  // the sheet iron on the cornice: a green line along every edge
  const sheet = [[1.05, -0.03], [1.12, 0.04], [0.1, 0.1]];

  /** world x of the three gate arches, on the square front and on the courtyard side of the passage */
  const gateX = { outer: [], court: [] };

  /* ------------------------------------------------------------------------------- a ring of facades */
  const facadeRing = (ring, isCourt) => {
    const edges = ringEdges(ring);
    let gateEdge = -1;
    const gaps = [];
    for (const e of edges) {
      g.push().at(e.a[0], 0, e.a[1]).rotY(e.deg);
      const mx = (e.a[0] + e.b[0]) / 2, mz = (e.a[1] + e.b[1]) / 2;
      let special = null;
      if (e.cls !== 'return' && e.len > 60 && Math.abs(mx + 5) < 8 && (mz > 60 || (!isCourt && mz > 80))) special = 'gate';
      const side = isCourt || hiddenRun(mx, mz, e.deg);
      const L = layout(e, isCourt ? 'great' : side, special);
      if (!isCourt) hideBehind(e, L);
      if (special === 'gate') {
        gateEdge = e.i;
        for (const b of L.bays) {
          if (b.kind !== 'gate') continue;
          gaps.push([b.x - GATE.w / 2, b.x + GATE.w / 2]);
          (isCourt ? gateX.court : gateX.outer).push(e.a[0] + ((e.b[0] - e.a[0]) * b.x) / e.len);
        }
      }
      drawEdge(e, L, isCourt, side);
      g.pop();
    }
    if (g.far) return;
    /* continuous mouldings along the ring */
    g.push().mat(mat.plinth);
    const plinthProf = g.far ? [[0.12, 0], [0.12, H.plinth], [0, H.plinth]] : [[0.12, 0], [0.12, H.plinth - 0.2], [0.18, H.plinth - 0.12], [0.18, H.plinth], [0, H.plinth]];
    const ringE = edges.map((e) => e.a);
    if (gateEdge >= 0 && gaps.length) {
      const ei = edges.findIndex((e) => e.i === gateEdge);
      for (const p of cutRing(ringE, ei, gaps)) k.sweep(g, { path: p, profile: plinthProf, caps: true });
    } else k.sweep(g, { path: ringE, closed: true, profile: plinthProf });
    g.pop();
    g.push().mat(mat.trim);
    k.sweep(g, { path: ringE, closed: true, y: H.g1, profile: lowProf });
    if (g.near) k.sweep(g, { path: ringE, closed: true, y: H.band - 0.22, profile: [[0, 0], [0.08, 0], [0.08, 0.16], [0.12, 0.22], [0, 0.22]] });
    k.sweep(g, { path: ringE, closed: true, y: H.top, profile: upProf });
    g.mat(mat.roof).flood(0.2);
    k.sweep(g, { path: ringE, closed: true, y: H.cor, profile: sheet });
    g.pop();
  };

  /* --------------------------------------------------------------------------------------- one run */
  const drawEdge = (e, L, isCourt, side) => {
    const len = e.len;
    const win = side ? winSide : winShow;
    const low = e.low, tall = !low;
    /* walls */
    if (g.far) {
      if (low) {
        g.push().mat(mat.wall); g.quad([0, 0, 0], [len, 0, 0], [len, H.g1, 0], [0, H.g1, 0]); g.mat(mat.trim); g.quad([0, H.g1, 0.3], [len, H.g1, 0.3], [len, H.e1 + 1, 0.3], [0, H.e1 + 1, 0.3]); g.pop();
        return;
      }
      // two bands of shader windows and the white cornice
      const nb = L.bays.length;
      const storey = (k0, y0, y1, rows, w, m) => {
        g.push().mat(m);
        if (nb > 0) {
          const x0 = L.bays[0].x - L.bays[0].w / 2, x1 = L.bays[nb - 1].x + L.bays[nb - 1].w / 2;
          const bw = (x1 - x0) / nb;
          const hs = (y1 - y0) / rows, wsh = Math.min(0.9, w.w / bw), hsh = Math.min(0.9, w.h / hs), sill = Math.min(0.9, (w.sill - y0) / hs);
          if (x0 > 0.01) g.quad([0, y0, 0], [x0, y0, 0], [x0, y1, 0], [0, y1, 0]);
          if (x1 < len - 0.01) g.quad([x1, y0, 0], [len, y0, 0], [len, y1, 0], [x1, y1, 0]);
          g.mat({ pattern: k.PATTERN.windows, param: Math.round(wsh * 15) * 16 + Math.round(hsh * 15) });
          const v0 = k0 * 4 + Math.max(0, Math.min(0.4, 0.5 - sill - hsh / 2)), v1 = v0 + rows;
          g.quad([x0, y0, 0], [x1, y0, 0], [x1, y1, 0], [x0, y1, 0], [[0, v0], [nb, v0], [nb, v1], [0, v1]]);
        } else g.quad([0, y0, 0], [len, y0, 0], [len, y1, 0], [0, y1, 0]);
        g.pop();
      };
      storey(0, 0, H.e1, 1, { w: W.g.w, h: W.g.h, sill: W.g.sill }, mat.rustic);
      storey(1, H.e1, H.top, 2, { w: W.f.w, h: 3.6, sill: W.f.sill }, mat.wall);
      g.push().mat(mat.trim);
      g.quad([0, H.top, 0], [len, H.top, 0], [len, H.cor - 0.6, 0.9], [0, H.cor - 0.6, 0.9]);
      g.quad([0, H.cor - 0.6, 0.9], [len, H.cor - 0.6, 0.9], [len, H.bal, -0.2], [0, H.bal, -0.2]);
      g.pop();
      return;
    }
    const arches = L.bays.filter((b) => b.kind === 'gate').map((b) => ({ x: b.x, w: GATE.w, top: GATE.h }));
    const doors = L.bays.filter((b) => b.kind === 'door').map((b) => ({ x: b.x, w: 2.6, top: H.plinth + 5.4 }));
    const winBays = L.bays.filter((b) => b.kind === 'win');
    // plinth panel
    g.push().mat(mat.plinth);
    if (arches.length) {
      let x = 0;
      for (const a of arches) {
        g.quad([x, 0, 0], [a.x - a.w / 2, 0, 0], [a.x - a.w / 2, H.plinth, 0], [x, H.plinth, 0]);
        x = a.x + a.w / 2;
      }
      g.quad([x, 0, 0], [len, 0, 0], [len, H.plinth, 0], [x, H.plinth, 0]);
    } else g.quad([0, 0, 0], [len, 0, 0], [len, H.plinth, 0], [0, H.plinth, 0]);
    g.pop();
    // ground floor
    const near = g.near;
    const holes = (sill, wd, ht, head, rise, bays) => (near ? bays.map((b) => ({ x: b.x, y: sill, w: wd, h: ht, head, rise })) : []);
    const gHoles = holes(W.g.sill, W.g.w, W.g.h, 'segment', 0.32, winBays);
    g.push().mat(mat.rustic);
    if (arches.length) {
      notchedPanel(k, g, 0, len, H.plinth, H.g1, arches, gHoles);
      // the arches cut through the plinth too: their reveals run from the ground
      g.mat(mat.trim);
      for (const a of arches) archReveal(k, g, a.x, 0, a.w, a.top, 1.4);
      g.mat(mat.rustic);
    } else if (doors.length) {
      notchedPanel(k, g, 0, len, H.plinth, H.g1, doors, gHoles);
      g.mat(mat.trim);
      for (const d of doors) archReveal(k, g, d.x, H.plinth, d.w, d.top, 0.5);
      g.mat(mat.rustic);
    }
    if (!arches.length && !doors.length) k.wallOpenings(g, { x0: 0, y0: H.plinth, w: len, h: H.g1 - H.plinth, holes: gHoles, depth: 0 });
    g.pop();
    // upper floors
    if (tall) {
    g.push().mat(mat.wall);
    k.wallOpenings(g, { x0: 0, y0: H.e1, w: len, h: H.band - H.e1, holes: holes(W.f.sill, W.f.w, W.f.h, 'round', 0, L.bays), depth: 0 });
    k.wallOpenings(g, { x0: 0, y0: H.band, w: len, h: H.top - H.band, holes: holes(W.s.sill, W.s.w, W.s.h, 'segment', 0.45, L.bays), depth: 0 });
    g.pop();
    }
    /* windows, doors */
    for (const b of tall ? L.bays : []) {
      if (b.kind === 'win') g.put(win.ground, b.x, W.g.sill, 0);
      g.put(win.first, b.x, W.f.sill, 0);
      g.put(win.second, b.x, W.s.sill, 0);
    }
    for (const d of doors) {
      g.push().mat(mat.wall);
      k.door(g, { w: d.w, h: d.top - H.plinth, head: 'round', x: d.x, y: H.plinth, z: -0.5, reveal: 0, leaves: 2, panels: [2, 4], transom: 1.3, surround: false, mat: k.mat(K.wood, '#2F6B58') });
      g.pop();
      if (g.near) {
        g.push().mat(mat.orn);
        k.ball(g, { rx: 0.3, ry: 0.36, rz: 0.14, x: d.x, y: d.top + 0.35, z: 0.1, segments: 7, rings: 4 });
        g.pop();
      }
      g.push().mat(M.granitePink).flood(0.4);
      k.stairs(g, { w: d.w + 1.6, n: 4, rise: H.plinth / 4, run: 0.36, x: d.x, y: 0, z: 4 * 0.36 });
      g.pop();
    }
    for (const a of arches) {
      g.push().at(a.x, 0, -0.7);
      if (!isCourt) gate(k, g, M, a.w, a.top, Math.abs(a.x - len / 2) < 1);
      g.pop();
      if (g.near) {
        // keystone mask over the gate
        g.push().mat(mat.orn);
        k.ball(g, { rx: 0.4, ry: 0.5, rz: 0.18, x: a.x, y: a.top + 0.15, z: 0.12, segments: 8, rings: 5 });
        g.pop();
      }
    }
    /* the order */
    const lowD = LOW.d * 0.3 + LOW.d * 0.43, upD = UP.d * 0.3 + UP.d * 0.43;
    for (const c of L.cols) {
      if (!c.behind) {
        g.put(colPart('low', c.kind, side), c.x, H.plinth, 0);
        if (c.kind === 'full' && pedestalPart) g.put(pedestalPart, c.x, 0, 0);
      }
      if (tall) g.put(colPart('up', c.kind, side), c.x, H.e1, 0);
    }
    // the entablature breaks forward over every column, over two that stand close in one piece
    const G = tall ? gablesOf(L) : [];
    for (const p of groups(L)) {
      const s = p.b - p.a;
      g.push().mat(mat.trim);
      if (g.near && !L.cols.some((c) => c.behind && c.x === p.a)) ressaut(k, g, { x: p.x, w: s + LOW.d * 1.28 + 0.24, dz: lowD, y: H.g1, prof: lowRes });
      if (tall) {
        ressaut(k, g, { x: p.x, w: s + UP.d * 1.42 + 0.24, dz: upD, y: H.top, prof: upRes });
        g.mat(mat.roof).flood(0.2);
        if (!side) ressaut(k, g, { x: p.x, w: s + UP.d * 1.42 + 0.24, dz: upD, y: H.cor, prof: sheet });
      }
      g.pop();
    }
    /* the gables; the figures on them are models of their own (winter-palace/roof.js) */
    for (const q of G) {
      g.push().at(q.x, H.cor + q.up, 0);
      if (q.kind === 'clock') clockGable(k, g, q, mat); else gable(k, g, q, mat);
      g.pop();
    }
    /* the balustrade; the statues and vases on its posts are models of their own too */
    const posts = tall && !isCourt ? postsOf(L) : [], y = tall ? H.cor : H.e1, cuts = [0, ...G.flatMap((q) => [q.x - q.w / 2 + 0.1, q.x + q.w / 2 - 0.1]), len];
    g.push().mat(mat.trim);
    for (let i = 0; i < cuts.length; i += 2) balustradeRun(k, g, { x0: cuts[i], x1: cuts[i + 1], y, h: H.bal - H.cor, posts: low ? groups(L).map((p) => ({ x: p.x, w: p.w })) : posts, bal: side ? null : bal, inset: 0.05, pitch: 0.48, postZ: low ? undefined : 0.45, postD: low ? 0.7 : 1.3 });
    if (g.near) { g.mat(mat.wall); for (const p of posts) g.quad([p.x - p.w / 2 + 0.24, y + 0.3, 1.106], [p.x + p.w / 2 - 0.24, y + 0.3, 1.106], [p.x + p.w / 2 - 0.24, y + 1.0, 1.106], [p.x - p.w / 2 + 0.24, y + 1.0, 1.106]); }
    g.pop();
  };

  /** Windows and columns of the ground floor that a porch covers are left out. */
  const hideBehind = (e, L) => {
    for (const p of porches) {
      const at = (q) => (q[0] - e.a[0]) * e.dx + (q[1] - e.a[1]) * e.dz, off = Math.abs((p[0][0] - e.a[0]) * -e.dz + (p[0][1] - e.a[1]) * e.dx);
      if (off > 0.6 || at(p[0]) < 0 || at(p[3]) > e.len) continue;
      for (const b of L.bays) if (b.x > at(p[0]) && b.x < at(p[3])) b.kind = 'up';
      for (const c of L.cols) if (c.x > at(p[0]) - 0.3 && c.x < at(p[3]) + 0.3) c.behind = true;
    }
  };

  /* the porches: a door in an arch between coupled columns, over it a balcony; three doors at the Jordan entrance */
  for (const p of porches) {
    const E = ringEdges(p).filter((e) => e.i < 3);
    for (const e of E) {
      e.low = true;
      const n = e.len > 15 ? 3 : 1, m = e.len / 2, front = e.i === 1, pitch = 6.4;
      const L = { bays: front ? Array.from({ length: n }, (_, i) => ({ x: m + (i - (n - 1) / 2) * pitch, w: 4, kind: 'door' })) : [], cols: [] };
      const xs = front ? (n === 1 ? [0.55, 1.5, e.len - 1.5, e.len - 0.55] : [0.6, 1.7, m - pitch / 2 - 0.55, m - pitch / 2 + 0.55, m + pitch / 2 - 0.55, m + pitch / 2 + 0.55, e.len - 1.7, e.len - 0.6]) : [0.75, e.len - 0.75];
      L.cols = xs.map((x) => ({ x, kind: 'full' }));
      g.push().at(e.a[0], 0, e.a[1]).rotY(e.deg);
      drawEdge(e, L, false, false);
      if (front && g.near) { g.mat(mat.orn); g.ball({ rx: 1.0, ry: 0.75, rz: 0.2, x: m, y: H.g1 + 0.75, z: 0.5, segments: 9, rings: 5 }); for (const s of [-1, 1]) g.ball({ rx: 0.5, ry: 0.3, rz: 0.15, x: m + s * 1.15, y: H.g1 + 0.6, z: 0.45, segments: 6, rings: 4 }); }
      g.pop();
    }
    g.push().mat(mat.trim);
    if (!g.far) { k.sweep(g, { path: p, y: H.g1, profile: lowProf, caps: true }); g.mat(mat.plinth); k.sweep(g, { path: p, y: 0, profile: [[0.12, 0], [0.12, H.plinth - 0.2], [0.18, H.plinth - 0.12], [0.18, H.plinth], [0, H.plinth]], caps: true }); }
    g.mat(mat.roof).flood(0.2);
    g.face(p.map((q) => [q[0], H.e1 + 0.02, q[1]]));
    g.pop();
  }

  /* ------------------------------------------------------------------------------------------ the rings */
  facadeRing(outer, false);
  facadeRing(court, true);

  // the four small courtyards: plain walls with flat windows and a simple cornice
  for (const h of small) {
    const edges = ringEdges(h, 3);
    g.push().mat(mat.wall);
    for (const e of edges) {
      g.push().at(e.a[0], 0, e.a[1]).rotY(e.deg);
      g.quad([0, 0, 0], [e.len, 0, 0], [e.len, H.cor, 0], [0, H.cor, 0]);
      if (!g.far && e.len > 4) {
        const n = Math.max(1, Math.round((e.len - 1) / 4));
        g.withLod('mid', () => {
          for (let i = 0; i < n; i++) {
            const x = ((i + 0.5) * e.len) / n;
            for (const [w, s] of [[W.g, W.g.sill], [W.f, W.f.sill - 0.3], [W.s, W.s.sill]]) g.window({ w: w.w * 0.9, h: w.h * 0.8, x, y: s, lit: 0.3, surround: false });
          }
        });
      }
      g.pop();
    }
    g.mat(mat.trim);
    k.sweep(g, { path: h, closed: true, y: H.top + 1.2, profile: [[0, 0], [0.3, 0.5], [0.45, 1.1], [0, 1.1]] });
    g.pop();
  }

  /* ------------------------------------------------------------------------------------- the passage */
  if (!g.far) {
    // the vaulted passage from the gates to the Great Courtyard: x −16 .. 5.5, z 63.7 .. 88 (OSM ground part)
    const xl = -16, xr = 5.5, zf = 88 - 1.4, zb = 63.7 + 1.4, top = 6.6;
    g.push().mat(mat.wall).flood(0.5);
    // the side walls face into the passage
    g.quad([xl, 0, zf], [xl, 0, zb], [xl, top, zb], [xl, top, zf]);
    g.quad([xr, 0, zb], [xr, 0, zf], [xr, top, zf], [xr, top, zb]);
    g.mat(k.withPattern(mat.trim, 'coffers', 12));
    k.vault(g, { w: xr - xl, rise: 1.2, z0: zf, z1: zb, x: (xl + xr) / 2, y: top });
    g.pop();
    // the inner faces of the two arcaded walls
    const cx = (xl + xr) / 2, def = [cx - GATE.bay, cx, cx + GATE.bay];
    for (const [zz, ry, xs] of [[zf, 180, gateX.outer], [zb, 0, gateX.court]]) {
      g.push().at(cx, 0, zz).rotY(ry).mat(mat.wall);
      const ax = (xs.length === 3 ? xs : def).map((x) => x - cx);
      notchedPanel(k, g, -(xr - xl) / 2, (xr - xl) / 2, 0, top + 1.2, ax.map((x) => ({ x: ry ? -x : x, w: GATE.w, top: GATE.h })));
      g.pop();
    }
  }

  /* ----------------------------------------------------------------------------------------- the roof */
  g.push().mat(mat.roof).flood(0);
  ringRoof(k, g, { outer, holes, y: H.cor, rise: 1.5, run: 3.2, inset: 0.55 });
  g.pop();
  if (!g.far) {
    // chimney stacks along the wings
    const edges = ringEdges(outer);
    let n = 0;
    for (const e of edges) {
      if (e.len < 14) continue;
      const m = Math.floor(e.len / 15);
      for (let i = 0; i < m; i++) {
        const t = (i + 0.5 + ((n * 0.37) % 0.3)) / m;
        const px = e.a[0] + (e.b[0] - e.a[0]) * t, pz = e.a[1] + (e.b[1] - e.a[1]) * t;
        const nx = -e.dz, nz = e.dx; // outward normal
        const d = 6.5 + (n % 3) * 1.5;
        const p = [px - nx * d, pz - nz * d];
        n++;
        if (!inside(p, outer) || holes.some((h) => inside(p, h))) continue;
        chimney(k, g, M, p[0], H.cor + 1.4, p[1], e.deg, { ...mat, n });
      }
    }
  }

  g.push().at(-106.6, H.cor + 0.6, -59.6);
  telegraph(k, g, mat, M);
  g.pop();

  /* ------------------------------------------------------------------------- the Great Church dome */
  const DX = 65.9, DZ = 72.5, roofTop = H.cor + 1.5;
  g.push().at(DX, roofTop, DZ);
  g.mat(mat.wall).flood(0.8);
  // octagonal drum with round-headed windows between white pilasters
  k.cyl(g, { r: 4.3, h: 0.8, sides: 8, caps: true });
  g.push().at(0, 0.8, 0);
  if (g.far) k.cyl(g, { r: 4.0, h: 5.2, sides: 8, caps: false });
  else {
    k.drum(g, { r: 4.0, h: 5.2, n: 8, window: { w: 1.1, h: 2.6, head: 'round', sill: 1.2, lit: 0.1 }, pilasters: { order: 'corinthian', w: 0.5 }, cornice: { h: 0.7, proj: 0.4 }, trimMat: mat.trim, mat: mat.wall });
  }
  g.pop();
  g.mat(M.goldRibs(16)).flood(1.8);
  // dome functions return the absolute y of their top in the frame they are drawn in
  const dm = k.dome(g, { type: 'baroque', r: 4.15, h: 4.6, top: 0.9, y: 6.0, mat: M.goldRibs(16) });
  g.mat(M.gold);
  k.cyl(g, { r: 0.9, h: 1.3, y: dm.top, sides: 8, caps: false });
  const on = k.dome(g, { type: 'onion', r: 0.75, h: 2.1, y: dm.top + 1.3, mat: M.gold });
  k.cross(g, { h: 2.0, type: 'latin', ball: 0.18, y: on.top });
  g.pop();
  // the belfry cupola of the church, nearer the square front
  g.push().at(DX - 9, roofTop, DZ + 6);
  g.mat(mat.wall).flood(0.7);
  k.cyl(g, { r: 1.5, h: 2.4, sides: 8, caps: false });
  g.mat(mat.trim);
  k.cyl(g, { r: 1.7, h: 0.3, y: 2.4, sides: 8 });
  g.mat(M.gold).flood(1.6);
  g.push().at(0, 2.7, 0);
  const bc = k.dome(g, { type: 'onion', r: 1.3, h: 3.4, bulge: 1.25, mat: M.gold });
  g.pop();
  k.cross(g, { h: 1.4, type: 'latin', ball: 0.12, y: bc.top + 2.7 });
  g.pop();

  return g;
}

/* --------------------------------------------------------------------------------------------- collision */

/**
 * The outer walls and courtyards as walls, the roof walkable, the passage open through the middle gate (the
 * side gates are closed), steps of the Jordan entrance.
 */
export function collision(c, env) {
  const o = env.outline(-69424);
  const { ring, porches } = splitPorches(o.ring);
  for (const p of porches) { for (let i = 0; i < 3; i++) c.wall(p[i], p[i + 1], 0, H.e1 + 1.2); c.floor(p, H.e1); }
  // kit-order rings (the outer one and the courtyards seen from inside): walls block from the outside
  const walls = (r, minZ) => {
    const n = r.length;
    for (let i = 0; i < n; i++) {
      const a = r[i], b = r[(i + 1) % n];
      const mx = (a[0] + b[0]) / 2, mz = (a[1] + b[1]) / 2, len = Math.hypot(b[0] - a[0], b[1] - a[1]);
      if (len > 60 && Math.abs(mx + 5) < 8 && mz > minZ) {
        // the gate front and the courtyard side of the passage: leave the middle arch open
        const ux = (b[0] - a[0]) / len, uz = (b[1] - a[1]) / len;
        const P = (x) => [a[0] + ux * x, a[1] + uz * x];
        const mid = len / 2;
        c.wall(a, P(mid - GATE.w / 2), 0, H.bal);
        c.wall(P(mid + GATE.w / 2), b, 0, H.bal);
        c.wall(P(mid - GATE.w / 2), P(mid + GATE.w / 2), GATE.h, H.bal);
        continue;
      }
      c.wall(a, b, 0, H.bal);
    }
  };
  walls(ring, 80);
  for (const h of o.holes) walls(h, 60);
  // the passage hall
  const xl = -16, xr = 5.5;
  c.wall([xl, 88], [xl, 63.7], 0, 7);
  c.wall([xr, 63.7], [xr, 88], 0, 7);
  c.floor(ring, H.bal + 0.5, o.holes);
}
