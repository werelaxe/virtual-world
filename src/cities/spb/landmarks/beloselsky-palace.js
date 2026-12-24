/**
 * Дворец Белосельских-Белозерских (A. Stakenschneider, 1847–1848, neo-Baroque), Nevsky 41 at the corner of the
 * Fontanka: the salmon-red backdrop of the Anichkov horses. Dossier: docs/style/landmarks.md §4.3 (P1).
 *
 * The plan is the OSM outline (`-1588865`, 89 x 52.8 m, two courtyards) [M]. The fronts are drawn after street
 * panoramas of 2018 taken from the other side of Nevsky and from the bridge [P]; the places of windows and columns were
 * measured in them against the 81 m of the front, the heights the same way (about 0.3 m either way):
 *
 * - a rusticated basement with small arched windows, a banded ground floor, over them the **one** tall main floor
 *   (the palace has no third storey), a full entablature with a pink frieze, a balustrade with urns;
 * - Nevsky (81 m): in the middle three arched windows with balconies between four columns, an arched bay on each side
 *   between pilasters; over the middle an attic with three oval windows under a wide segmental pediment with the arms;
 *   29 m to the left and right of it the two entrances: an arched oak door, a balcony, a column between two pilasters
 *   on each side, a segmental pediment; pairs of plain windows between;
 * - under every column an atlas grows out of a tapering pillar (a herm) and carries the pedestal;
 * - the cut corner towards the bridge and the south end of the Fontanka front (46.3 m): one arched window between two
 *   columns with atlantes under a gable; the middle of the Fontanka front repeats that of Nevsky, narrower.
 *
 * Every window of the main floor has the rich frame the palace is known for: a moulded surround, a cartouche over it, a
 * hood with a raised middle and ears, an ornament under the sill. Wall `#D08A78` (salmon in all pictures, not crimson),
 * dressings a warm light grey. The courtyard and party walls are plain walls with the window pattern.
 *
 * Local frame: origin = the middle of the outline's box on the pavement, facing 14.7 (out of the Nevsky front):
 * +z = towards Nevsky, +x = west (the Fontanka front at x ≈ 42, the chamfered corner towards the bridge at
 * x ≈ 38, z ≈ 23), −x = east (the party wall).
 */

import { ironRail } from '../../../world/landmark/ext/south-west/common.js';

export const meta = {
  id: 'beloselsky-palace',
  name: 'Дворец Белосельских-Белозерских',
  replaces: [-1588865],
  at: { e: 1605.95, n: -704.65 },
  facing: 14.7,
  ground: 'curb',
  radius: 50,
  height: 27,
  midTo: 1000, // from there on the attic and the colour are all there is to see
  flood: { color: '#FFE4C8', strength: 0.8 },
  studio: { detail: [30, 5, 48, 26, 8, 25] },
};

/** Levels [P]: string over the basement, belt with the balconies, top of the pedestals, of the capitals, cornice. */
const Y = { base: 3.0, belt: 6.9, ped: 7.25, col: 8.8, cap: 16.5, top: 18.0 };
const BAY = 3.2;
/** Width of an entrance arch over its surround. */
const DOOR = 4.0;

/**
 * The street fronts in the local frame, left to right seen from the street [M: from the outline]; places along a front
 * in metres from its left end [P].
 * - `steps`: `[x0, x1, out]` parts of the wall standing out of the OSM line;
 * - `small`, `arched`: main-floor windows (`arched: [x, balcony?]`); `ground`: ground-floor windows; `doors`;
 * - `cols`: columns with a pilaster behind and an atlas below; `pils`: `[x, w]` pilasters;
 * - `attics`: `{ c, half, wins }` the attic storey with ovals and a segmental pediment; `arcs`: `[c, half]` segmental
 *   pediments; `gables`: `[c, half]`; `urns`: on the balustrade.
 */
function lines() {
  const c = 40.48, E = 29; // the middle of the Nevsky front; the entrances
  const both = (d) => [c - d, c + d];
  const ent = both(E), f = 21.6, s = 43.6; // the entrances; the middle and the end risalit of the Fontanka front
  const small = [19.1, 22.2, 35.8, 38.7].flatMap(both), bays = [c, ...both(6.2), ...both(13.5)];
  const pair = (x) => [x - 1.25, x + 1.25];
  const fs = [2.4, 5.4, 8.4, 34, 36.8, 39.6];
  return [
    {
      from: [-44.91, 25.09], to: [36.05, 25.17],
      steps: [[c - 17.15, c + 17.15, 0.45], [c - 10.1, c + 10.1, 0.85], ...ent.map((x) => [x - 5.6, x + 5.6, 0.2])],
      small, arched: [...bays, ...ent].map((x) => [x, true]), ground: [...small, ...bays.flatMap(pair)], doors: ent,
      cols: [...both(3.1), ...both(9.3), ...ent.flatMap((x) => [x - 3.95, x + 3.95])],
      pils: [...both(10.75).map((x) => [x, 0.75]), ...both(16.5).map((x) => [x, 1]), ...both(17.8).map((x) => [x, 0.7]), ...ent.flatMap((x) => [-5.15, -2.75, 2.75, 5.15].map((d) => [x + d, 0.7])), [0.5, 0.8], [80.4, 0.8]],
      attics: [{ c, half: 9.95, wins: [-6.2, 0, 6.2], cols: [-9.35, -3.1, 3.1, 9.35] }], arcs: ent.map((x) => [x, 5.1]), gables: [],
      urns: [c - 16.6, c + 16.6, c - 23.4, c + 23.4, c - 34.6, c + 34.6],
    },
    {
      from: [36.05, 25.17], to: [39.69, 21.61], steps: [], small: [], arched: [[2.545, true]], ground: [2.545], doors: [],
      cols: [0.72, 4.37], pils: [], attics: [], arcs: [], gables: [[2.545, 2.5]], urns: [],
    },
    {
      from: [39.69, 21.61], to: [44.97, -24.42],
      steps: [[f - 11.1, f + 11.1, 0.35], [f - 6.7, f + 6.7, 0.65]],
      small: fs, arched: [[f, true], [f - 4, true], [f + 4, true], [f - 8.3, false], [f + 8.3, false], [s, true]],
      ground: [...fs, f, f - 4, f + 4, f - 8.3, f + 8.3, s], doors: [],
      cols: [f - 6, f - 2, f + 2, f + 6, s - 1.95, s + 1.95], pils: [[0.65, 0.8], [f - 10.5, 0.9], [f + 10.5, 0.9]],
      attics: [{ c: f, half: 6.55, wins: [-4, 0, 4], cols: [-6, -2, 2, 6] }], arcs: [], gables: [[s, 2.6]], urns: [1.2, f - 10.2, f + 10.2],
    },
  ];
}
const LINES = lines();
const lineLen = (L) => Math.hypot(L.to[0] - L.from[0], L.to[1] - L.from[1]);
/** How far the wall of a front stands out at `x`. */
const outAt = (L, x) => L.steps.reduce((m, s) => (x > s[0] && x < s[1] ? Math.max(m, s[2]) : m), 0);

/** The runs of equal projection of a front: `[[x0, x1, out], ...]`; `extra` steps stand out of the wall there. */
function runs(L, extra = []) {
  const len = lineLen(L);
  const cuts = [...new Set([0, len, ...[...L.steps, ...extra].flatMap((s) => [s[0], s[1]])])].filter((x) => x >= 0 && x <= len).sort((a, b) => a - b);
  const out = [];
  for (let i = 0; i + 1 < cuts.length; i++) {
    const x = (cuts[i] + cuts[i + 1]) / 2;
    const p = outAt(L, x) + extra.reduce((m, s) => (x > s[0] && x < s[1] ? Math.max(m, s[2]) : m), 0);
    const last = out[out.length - 1];
    if (last && Math.abs(last[2] - p) < 1e-6) last[1] = cuts[i + 1];
    else out.push([cuts[i], cuts[i + 1], p]);
  }
  return out;
}

/**
 * The plan path (local frame) of the street fronts; `extra(L)` adds steps (the entablature over the columns). With
 * `doors` the path is cut at the entrances: a list of paths comes back (string course and plinth stop at an arch).
 */
function streetPath(extra, doors = false) {
  const paths = [[]];
  for (const L of LINES) {
    const len = lineLen(L), tx = (L.to[0] - L.from[0]) / len, tz = (L.to[1] - L.from[1]) / len;
    const put = (x, p) => {
      const path = paths[paths.length - 1];
      const q = [L.from[0] + tx * x - tz * p, L.from[1] + tz * x + tx * p], e = path[path.length - 1];
      if (!e || Math.hypot(e[0] - q[0], e[1] - q[1]) > 0.02) path.push(q);
    };
    for (const [x0, x1, p] of runs(L, extra ? extra(L) : [])) {
      put(x0, p);
      for (const x of doors ? L.doors.filter((d) => d > x0 && d < x1) : []) {
        put(x - DOOR / 2, p);
        paths.push([]);
        put(x + DOOR / 2, p);
      }
      put(x1, p);
    }
  }
  return doors ? paths : paths[0];
}

function materials(k) {
  const K = k.KIND;
  return {
    wall: k.mat(K.plaster, '#D08A78'),
    base: k.mat(K.plaster, '#C17A69', { pattern: k.PATTERN.rustic, param: 62 }),
    rustic: k.mat(K.plaster, '#CC8474', { pattern: k.PATTERN.rustic, param: 43 }),
    plain: k.mat(K.plaster, '#CA8471', { pattern: k.PATTERN.windows, param: 5 * 16 + 9 }),
    yard: k.mat(K.plaster, '#CDB090', { pattern: k.PATTERN.windows, param: 4 * 16 + 8 }),
    trim: k.mat(K.plaster, '#CFC9BB'),
    stucco: k.mat(K.stone, '#CBC5B7'),
    balusters: k.mat(K.plaster, '#DBAFA0'),
    granite: k.mat(K.stone, '#8C857E', { pattern: k.PATTERN.ashlar, param: 45 }),
    roof: k.mat(K.roof, '#7A8488', { pattern: k.PATTERN.seams, param: 55 }),
    door: k.mat(K.wood, '#7C5130', { pattern: k.PATTERN.planks, param: 14 }),
    frame: k.mat(K.flat, '#5B5046'),
    iron: k.mat(K.iron, '#3A3D3A'),
  };
}

/** The moulded hood over a window: ears, a raised middle; `w` over the ears, `y` = the ears, `up` = the rise. */
function hood(g, w, y, up, peak, m = 0.2) {
  const e = w / 2, r = e * 0.7, n = g.seg(8, 3, 2), pts = [[-e, y], [-r, y]];
  for (let i = 1; i < n; i++) {
    const t = -1 + (2 * i) / n;
    pts.push([t * r, y + up * Math.cos((t * Math.PI) / 2) ** 0.8 + (peak ? peak * Math.max(0, 1 - Math.abs(t) * 3) : 0)]);
  }
  pts.push([r, y], [e, y]);
  g.sweepV({ path: pts, profile: g.near ? [[0, 0], [m * 0.5, m * 0.2], [m * 0.6, m * 0.5], [m * 1.5, m * 0.6], [m * 1.6, m * 1.1], [0, m * 1.3]] : [[0, 0], [m * 1.5, m * 0.6], [0, m * 1.3]], z: 0.04, caps: g.near });
  return pts;
}

/**
 * A stucco cartouche about `(x, y)` on the plane `z`: a raised oval in a rim on a lobed bed, two pairs of scrolls that
 * curl outwards, a shell on top.
 */
function cartouche(g, { w, h, x = 0, y, z }) {
  g.push().at(x, y, z);
  if (!g.near) {
    g.push().scale(w * 0.45, h * 0.45, 0.16);
    g.ball({ r: 1, segments: 6, rings: 3 });
    g.pop();
    g.pop();
    return;
  }
  const bed = [];
  for (let i = 0; i < 28; i++) {
    const a = (i / 28) * Math.PI * 2, r = 0.82 + 0.18 * Math.abs(Math.cos(a * 3.5 + 0.4));
    bed.push([(Math.cos(a) * r * w) / 2, (Math.sin(a) * r * h) / 2]);
  }
  g.extrude({ pts: bed, z0: 0, z1: 0.07, back: false });
  g.push().at(0, -h * 0.03, 0.06).scale(w * 0.24, h * 0.29, 0.15);
  g.ball({ r: 1, segments: 12, rings: 5 });
  g.pop();
  for (const s of [-1, 1]) {
    for (const [cx, cy, r, from, turn] of [[0.36, 0.2, 0.17, 250, 400], [0.33, -0.24, 0.15, 100, -400]]) {
      const pts = [];
      for (let i = 0; i <= 9; i++) {
        const t = i / 9, a = ((from + turn * t) * Math.PI) / 180, q = r * w * (1.25 - 0.95 * t);
        pts.push([s * (cx * w + q * Math.cos(a)), cy * h + q * Math.sin(a), 0.09 + 0.05 * t]);
      }
      g.tube({ path: pts, r: 0.045 * w + 0.012, segments: 5 });
    }
  }
  for (const d of [-40, -20, 0, 20, 40]) {
    g.push().at(0, h * 0.24, 0.08).rotZ(d).at(0, h * 0.17, 0);
    g.ball({ rx: w * 0.05, ry: h * 0.13, rz: 0.08, segments: 6, rings: 3 });
    g.pop();
  }
  g.pop();
}

/** The carved ornament under a sill (or the point of a hood): a scalloped plate with a boss and two curls. */
function apron(g, w, y, h) {
  if (g.near) {
    g.extrude({ pts: [[-w / 2, y], [-w / 2, y - h * 0.45], [-w * 0.32, y - h * 0.3], [-w * 0.2, y - h * 0.65], [0, y - h], [w * 0.2, y - h * 0.65], [w * 0.32, y - h * 0.3], [w / 2, y - h * 0.45], [w / 2, y]], z0: 0, z1: 0.07, back: false });
    g.ball({ rx: w * 0.13, ry: h * 0.34, rz: 0.12, y: y - h * 0.45, z: 0.07, segments: 8, rings: 4 });
    for (const s of [-1, 1]) g.ball({ rx: w * 0.12, ry: h * 0.16, rz: 0.09, x: s * w * 0.28, y: y - h * 0.22, z: 0.07, segments: 6, rings: 3 });
  } else g.quad([-w / 2, y - h * 0.5, 0.05], [w / 2, y - h * 0.5, 0.05], [w / 2, y, 0.05], [-w / 2, y, 0.05]);
}

/** Windows and doors as parts (drawn once, put many times), their openings, and the holes they need in the wall. */
function openings(g, M) {
  const glazed = { frameMat: M.frame, trimMat: M.trim, reveal: 0.32, frame: 0.09, sill: false };
  // the transom two thirds up and the three lights over it
  const transom = (w, y, top) => {
    if (!g.near) return;
    g.push().mat(M.frame);
    g.box({ w, h: 0.13, d: 0.08, y, z: -0.26, open: 'k' });
    for (const s of [-1, 1]) g.box({ w: 0.05, h: top, d: 0.05, x: (s * w) / 6, y, z: -0.28, open: 'ktb' });
    g.pop();
  };
  const O = {
    small: { w: 1.5, h: 3.75, y: 8.1, head: 'segment', rise: 0.28 },
    arched: { w: 2.3, h: 6.05, y: 7.3, head: 'round' },
    sill: { w: 2.3, h: 5.25, y: 8.1, head: 'round' }, // an arched window without a balcony
    ground: { w: 1.35, h: 2.35, y: 3.55, head: 'segment', rise: 0.16 },
    base: { w: 1.1, h: 0.95, y: 0.95, head: 'segment', rise: 0.2 },
    door: { w: 3.0, h: 5.65, y: 0.2, head: 'round' },
  };
  const arched = (o) => g.part((p) => {
    const top = o.y + o.h;
    p.mat(M.wall);
    p.window({ ...o, ...glazed, bars: g.near ? [2, 1] : [2, 3], surround: { type: 'architrave', w: 0.36, proj: 0.15 }, lit: 0.4 });
    transom(o.w, o.y + o.h * 0.68, o.h * 0.28);
    p.mat(M.trim);
    if (p.near) {
      for (const s of [-1, 1]) {
        p.box({ w: 0.26, h: o.h + 0.5, d: 0.08, x: s * 1.6, y: o.y, z: 0.04, open: 'k' });
        p.ball({ rx: 0.3, ry: 0.55, rz: 0.12, x: s * 1.24, y: top + 0.05, z: 0.08, segments: 8, rings: 4 }); // foliage in the spandrels
        p.ball({ rx: 0.42, ry: 0.24, rz: 0.13, x: s * 0.86, y: top + 0.72, z: 0.1, segments: 8, rings: 4 });
      }
      p.extrude({ pts: [[-1.7, top - 0.5], ...p_arch(2.95, 1.45, 8).map(([x, y]) => [x, top - 0.95 + y]), [1.7, top - 0.5], [1.55, top + 1.35], [0.75, top + 1.9], [-0.75, top + 1.9], [-1.55, top + 1.35]], z0: 0, z1: 0.07, back: false });
    } else p.quad([-1.6, top + 0.15, 0.05], [1.6, top + 0.15, 0.05], [1.1, top + 1.8, 0.05], [-1.1, top + 1.8, 0.05]);
    p.mat(M.stucco);
    cartouche(p, { w: 1.35, h: 1.25, y: top + 0.95, z: 0.1 });
    if (p.near) { // the mask in the middle of the cartouche
      p.ball({ rx: 0.23, ry: 0.32, rz: 0.24, y: top + 1.0, z: 0.26, segments: 10, rings: 6 });
      p.ball({ rx: 0.3, ry: 0.16, rz: 0.2, y: top + 1.28, z: 0.24, segments: 8, rings: 4 });
    }
    hood(p, 3.7, top + 1.36, 0.72, 0.2, 0.24);
    if (o.y > 8) {
      p.mat(M.trim).box({ w: 3.4, h: 0.14, d: 0.24, y: o.y - 0.14, z: 0.12, open: 'k' });
      apron(p, 2.8, o.y - 0.14, 0.62);
    }
  });
  const P = {
    small: g.part((p) => {
      const o = O.small, top = o.y + o.h;
      p.mat(M.wall);
      p.window({ ...o, ...glazed, bars: g.near ? [2, 1] : [2, 2], surround: { type: 'architrave', w: 0.3, proj: 0.13 }, lit: 0.35 });
      transom(o.w, o.y + o.h * 0.68, o.h * 0.29);
      p.mat(M.trim);
      if (p.near) {
        for (const s of [-1, 1]) p.box({ w: 0.2, h: o.h + 0.55, d: 0.07, x: s * 1.14, y: o.y, z: 0.035, open: 'k' }); // the outer strips
        p.extrude({ pts: [[-1.05, top + 0.16], [1.05, top + 0.16], [0.98, top + 1.1], [0.6, top + 1.42], [-0.6, top + 1.42], [-0.98, top + 1.1]], z0: 0, z1: 0.08, back: false });
        p.box({ w: 2.55, h: 0.14, d: 0.24, y: o.y - 0.14, z: 0.12, open: 'k' });
      } else p.quad([-1.05, top + 0.1, 0.05], [1.05, top + 0.1, 0.05], [0.8, top + 1.4, 0.05], [-0.8, top + 1.4, 0.05]);
      p.mat(M.stucco);
      cartouche(p, { w: 1.0, h: 0.95, y: top + 0.82, z: 0.08 });
      if (p.near) for (const s of [-1, 1]) p.ball({ rx: 0.24, ry: 0.4, rz: 0.12, x: s * 0.72, y: top + 0.62, z: 0.08, segments: 8, rings: 4 });
      hood(p, 2.6, top + 1.2, 0.42, 0);
      apron(p, 2.1, o.y - 0.14, 0.62);
    }),
    arched: arched(O.arched),
    sill: arched(O.sill),
    balcony: g.part((p) => {
      p.mat(M.trim);
      const pts = [[-1.75, 0], [-1.75, 0.62], [-1.1, 0.86], [1.1, 0.86], [1.75, 0.62], [1.75, 0]];
      p.sweep({ path: pts, y: Y.belt, profile: [[-0.12, 0], [0, 0.1], [0.08, 0.2], [0.08, 0.34], [-0.1, 0.36]], caps: false });
      p.prism({ pts: pts.slice().reverse(), y0: Y.belt + 0.05, y1: Y.belt + 0.355, sides: false });
      p.mat(M.iron);
      for (let i = 0; i + 1 < pts.length; i++) {
        const a = pts[i], b = pts[i + 1], l = Math.hypot(b[0] - a[0], b[1] - a[1]);
        p.push().at(a[0], Y.belt + 0.34, a[1]).rotY((Math.atan2(a[1] - b[1], b[0] - a[0]) * 180) / Math.PI);
        ironRail(p, { x1: l, h: 1.0, scrolls: l > 1.5 });
        p.pop();
      }
    }),
    ground: g.part((p) => {
      const o = O.ground;
      p.mat(M.rustic);
      p.window({ ...o, ...glazed, bars: [2, 2], surround: { type: 'architrave', w: 0.27, proj: 0.12 }, lit: 0.45 });
      if (!p.near) return;
      p.mat(M.trim);
      for (const s of [-1, 1]) p.box({ w: 0.16, h: 0.5, d: 0.1, x: s * 0.98, y: o.y + o.h - 0.32, z: 0.05, open: 'k' }); // ears
      p.box({ w: 2.2, h: 0.13, d: 0.22, y: o.y - 0.13, z: 0.11, open: 'k' });
      apron(p, 1.7, o.y - 0.13, 0.36);
    }),
    base: g.part((p) => {
      const o = O.base;
      p.mat(M.base);
      p.window({ ...o, frameMat: M.iron, trimMat: M.trim, reveal: 0.3, frame: 0.04, bars: [5, 4], sill: false, glass: 'none', surround: { type: 'band', w: 0.24, proj: 0.09 }, lit: 0 });
      if (!p.near) return;
      p.mat(M.trim);
      p.box({ w: 0.36, h: 0.62, d: 0.2, y: o.y + o.h - 0.04, z: 0.1, open: 'k' });
      for (const s of [-1, 1]) p.box({ w: 0.3, h: 0.22, d: 0.12, x: s * 0.72, y: o.y - 0.02, z: 0.06, open: 'k' });
    }),
    door: g.part((p) => {
      const o = O.door;
      p.mat(M.rustic);
      p.door({ ...o, mat: M.door, leaves: 2, panels: [2, 3], transom: 2.2, reveal: 0.55, surround: { type: 'architrave', w: 0.5, proj: 0.16 }, trimMat: M.trim, lit: 1 });
      if (p.near) {
        p.mat(M.door);
        for (const s of [-0.75, 0, 0.75]) p.box({ w: 0.09, h: 2.15, d: 0.08, x: s, y: o.y + 3.45, z: -0.5, open: 'k' }); // the glazing bars of the fanlight
        p.box({ w: 3.0, h: 0.16, d: 0.14, y: o.y + 3.4, z: -0.46, open: 'k' });
        p.mat(M.granite);
        p.box({ w: 3.6, h: 0.2, d: 0.9, y: 0, z: 0.05 });
        p.mat(M.stucco);
        cartouche(p, { w: 0.75, h: 0.8, y: o.y + o.h + 0.42, z: 0.16 });
      }
    }),
  };
  return { O, P };
}
/** (points of a segmental arch, left to right) */
function p_arch(w, rise, n) {
  const out = [];
  for (let i = 0; i <= n; i++) {
    const a = Math.PI * (1 - i / n);
    out.push([(w / 2) * Math.cos(a), rise * Math.sin(a)]);
  }
  return out;
}

/** An atlas: a heavy half-figure growing out of a tapering pillar on a scroll, a cushion on his neck, arms up. */
function atlasPart(g, M, seed) {
  return g.part((p) => {
    const Z = 0.42;
    p.mat(M.stucco);
    // the console the pillar stands on, and the pillar (deep enough for the legs of the kit's figure)
    const ring = (y, w, d, z = Z) => {
      const n = p.near ? 12 : 6, r = [];
      for (let i = 0; i < n; i++) {
        const a = (i / n) * Math.PI * 2, c = Math.cos(a), s = Math.sin(a);
        r.push([(Math.sign(c) * Math.abs(c) ** 0.6 * w) / 2, y, z - (Math.sign(s) * Math.abs(s) ** 0.6 * d) / 2]);
      }
      return r;
    };
    p.loft({ rings: [ring(2.15, 0.3, 0.3, 0.12), ring(2.35, 0.62, 0.6, 0.25), ring(2.6, 0.7, 0.92, Z), ring(2.95, 0.66, 0.92, Z), ring(3.05, 0.6, 0.62, Z), ring(4.3, 0.92, 0.8, Z), ring(4.62, 0.98, 0.84, Z)], closed: true, smooth: true, capStart: true, capEnd: true });
    if (p.near) {
      for (const s of [-1, 1]) { // the scrolls of the console, a swag down the pillar
        p.push().at(s * 0.36, 2.72, 0.62).rotZ(90);
        p.cyl({ r: 0.2, h: 0.1, y: -0.05, segments: 10 });
        p.pop();
      }
      p.ball({ rx: 0.2, ry: 0.42, rz: 0.14, y: 3.75, z: Z + 0.36, segments: 8, rings: 5 });
      p.ball({ rx: 0.13, ry: 0.3, rz: 0.12, y: 3.25, z: Z + 0.33, segments: 8, rings: 4 });
      // the cloth knotted round the hips: folds hanging over the pillar
      for (let i = 0; i < 9; i++) {
        const t = -1 + i / 4;
        p.ball({ rx: 0.11, ry: 0.34 - 0.12 * Math.abs(t), rz: 0.13, x: t * 0.47, y: 4.5 + 0.1 * Math.abs(t), z: Z + 0.43 - 0.2 * t * t, segments: 6, rings: 4 });
      }
    }
    p.push().at(0, 4.72, Z).scale(0.56, 0.2, 0.5);
    p.ball({ r: 1, segments: p.seg(12, 6), rings: p.seg(5, 3) });
    p.pop();
    p.push().at(0, 2.7, Z).scale(1.24, 1, 1.02);
    p.figure({ h: 4.0, pose: { base: 'atlas', armR: [150, 58, 92], armL: [150, 58, 92], legR: [0, 0, 1], legL: [0, 0, 1], bow: 22, lean: 6 }, robe: 'none', build: 'heroic', hair: 'curls', beard: 'full', face: 'mature', detail: 'medium', seed, finish: false }); // painted plaster: no dark patina in the locks
    p.pop();
    // the block over his neck and hands, under the pedestal of the column
    p.mat(M.trim);
    p.sweep({ path: [[-0.6, 0], [-0.6, 1.0], [0.6, 1.0], [0.6, 0]], y: 6.45, profile: [[-0.12, 0], [0, 0.14], [0.06, 0.3], [0.06, 0.46]], caps: false });
    p.quad([-0.6, 6.45, 0], [0.6, 6.45, 0], [0.6, 6.45, 0.9], [-0.6, 6.45, 0.9]);
  });
}

/** The wall of one front with its holes, its windows, orders and atlantes, in the frame of the front (x, z out). */
function front(g, k, M, L, D) {
  const { O, P } = D;
  const list = [
    ...L.small.map((x) => ['small', x]), ...L.arched.map(([x, rail]) => [rail ? 'arched' : 'sill', x]), ...L.ground.map((x) => ['ground', x]),
    ...L.ground.map((x) => ['base', x]), ...L.doors.map((x) => ['door', x]),
  ];
  if (g.far) {
    for (const [x0, x1, p] of runs(L)) {
      g.mat(M.plain).push().at(0, 0, p);
      g.quad([x0, 0, 0], [x1, 0, 0], [x1, Y.cap, 0], [x0, Y.cap, 0], [[0, 0], [Math.round((x1 - x0) / BAY), 0], [Math.round((x1 - x0) / BAY), 3], [0, 3]]);
      g.pop();
    }
    g.mat(M.trim);
    for (const x of L.cols) g.box({ w: 0.9, h: Y.cap - Y.ped, d: 0.8, x, y: Y.ped, z: outAt(L, x) + 0.4, open: 'kbt' });
    return;
  }
  for (const [x0, x1, p] of runs(L)) {
    // a door goes through two floors: its piece of wall is one panel
    const doors = L.doors.filter((x) => x > x0 && x < x1).map((x) => [x - 2, x + 2]);
    const cuts = [x0, ...doors.flat(), x1];
    const panel = (a, b, y0, y1, mat, kinds) => {
      const holes = g.near ? list.filter(([t, x]) => kinds.includes(t) && x > a && x < b).map(([t, x]) => ({ ...O[t], x })) : [];
      g.mat(mat);
      g.wallOpenings({ w: b - a, h: y1 - y0, x0: a, y0, holes });
    };
    g.push().at(0, 0, p);
    for (let i = 0; i + 1 < cuts.length; i++) {
      if (i % 2) panel(cuts[i], cuts[i + 1], 0, Y.belt, M.rustic, ['door']);
      else {
        panel(cuts[i], cuts[i + 1], 0, Y.base, M.base, ['base']);
        panel(cuts[i], cuts[i + 1], Y.base, Y.belt, M.rustic, ['ground']);
      }
    }
    panel(x0, x1, Y.belt, Y.cap, M.wall, ['small', 'arched', 'sill']);
    g.pop();
  }
  // the returns of the steps
  const R = runs(L);
  for (let i = 0; i + 1 < R.length; i++) {
    const x = R[i][1], a = R[i][2], b = R[i + 1][2];
    for (const [y0, y1, m] of [[0, Y.base, M.base], [Y.base, Y.belt, M.rustic], [Y.belt, Y.cap, M.wall]]) g.mat(m).quad([x, y0, a], [x, y0, b], [x, y1, b], [x, y1, a]);
  }
  for (const [t, x] of list) g.put(P[t], x, 0, outAt(L, x));
  for (const [x, rail] of L.arched) if (rail) g.put(P.balcony, x, 0, outAt(L, x));
  // columns: a pedestal with a cap, a three-quarter Corinthian column before a pilaster, an atlas below
  const column = g.part((p) => {
    p.mat(M.trim);
    p.quad([-0.64, Y.cap, 0], [0.64, Y.cap, 0], [0.64, Y.cap, 0.92], [-0.64, Y.cap, 0.92]); // the soffit of the entablature
    const s = [[-0.62, 0], [-0.62, 1.02], [0.62, 1.02], [0.62, 0]];
    p.sweep({ path: s, y: Y.belt, profile: [[0.1, 0], [0.16, 0.12], [0.16, 0.3], [0.04, 0.42], [0, 0.44], [0, 1.6], [0.08, 1.68], [0.12, 1.78], [0.12, 1.9], [-0.1, 1.9]], caps: false });
    p.quad([-0.62, Y.belt, 0], [0.62, Y.belt, 0], [0.62, Y.belt, 1.02], [-0.62, Y.belt, 1.02]);
    p.quad([-0.62, Y.col, 1.02], [0.62, Y.col, 1.02], [0.62, Y.col, 0], [-0.62, Y.col, 0]);
    p.pilaster({ order: 'corinthian', w: 1.0, proj: 0.16, y: Y.col, h: Y.cap - Y.col, fluted: false });
    p.column({ order: 'corinthian', d: 0.82, y: Y.col, h: Y.cap - Y.col, z: 0.5, fluted: false });
  });
  L.cols.forEach((x, i) => {
    g.put(column, x, 0, outAt(L, x));
    g.put(D.atlas[i % 2], x, 0, outAt(L, x));
  });
  g.mat(M.trim);
  for (const [x, w] of L.pils) {
    g.push().at(x, 0, outAt(L, x));
    g.sweep({ path: [[-w / 2, 0], [-w / 2, 0.24], [w / 2, 0.24], [w / 2, 0]], y: Y.ped, profile: [[0.06, 0], [0.06, 0.16], [0, 0.22], [0, 1.3], [0.08, 1.4], [0.08, 1.55], [-0.1, 1.55]], caps: false });
    g.pilaster({ order: 'corinthian', w: w * 0.86, proj: 0.2, y: Y.col, h: Y.cap - Y.col, fluted: false });
    g.pop();
  }
}

/** What stands over the cornice of a front: attic with ovals, segmental pediments, gables, balustrade and urns. */
function crown(g, k, M, L) {
  const len = lineLen(L), y = Y.top;
  const solid = [...L.attics.map((a) => [a.c - a.half - 0.9, a.c + a.half + 0.9]), ...L.arcs.map(([c, h]) => [c - h, c + h]), ...L.gables.map(([c, h]) => [c - h, c + h])].sort((a, b) => a[0] - b[0]);
  // the balustrade between them, along the steps of the wall
  let from = 0;
  for (const [a, b] of [...solid, [len, len]]) {
    if (a - from > 0.8) {
      const pts = [];
      for (const [x0, x1, p] of runs(L)) if (x1 > from && x0 < a) pts.push([Math.max(x0, from), p - 0.1], [Math.min(x1, a), p - 0.1]);
      g.balustrade({ path: pts, y, h: 1.05, spacing: 0.34, pedestals: 5, mat: M.balusters });
    }
    from = b;
  }
  if (!g.far) for (const x of L.urns) {
    g.push().at(x, y + 1.05, outAt(L, x) - 0.2).mat(M.stucco);
    g.withLod(g.near ? 'near' : 'mid', () => g.vase({ h: 1.15 }));
    g.pop();
  }
  for (const [c, half] of L.arcs) {
    g.push().at(c, y, outAt(L, c)).mat(M.trim);
    g.pediment({ w: half * 2, rise: 2.0, type: 'segment', recess: 0.12, depth: 5, cornice: { h: 0.42, proj: 0.5 }, tympanumMat: M.wall, roofMat: M.roof });
    trophyRelief(g, M, 0.85, 1);
    g.pop();
  }
  for (const [c, half] of L.gables) {
    g.push().at(c, y, outAt(L, c)).mat(M.trim);
    g.pediment({ w: half * 2, rise: 2.4, type: 'triangle', recess: 0.1, depth: 5, cornice: { h: 0.36, proj: 0.45 }, tympanumMat: M.wall, roofMat: M.roof });
    if (!g.far) g.push().scale(1.25, 1, 1).oculus({ r: 0.46, y: 0.95, z: -0.05, ring: 0.2, proj: 0.16, lit: 0, trimMat: M.trim }).pop();
    g.pop();
  }
  for (const A of L.attics) attic(g, M, A, outAt(L, A.c), y);
}

/** Carved trophies round a shield in the field of a pediment: a mass of leaves and scrolls about `y`. */
function trophyRelief(g, M, y, s) {
  if (g.far) return;
  g.push().at(0, y, -0.1).scale(s, s, 1).mat(M.stucco);
  cartouche(g, { w: 1.1, h: 1.25, y: 0.05, z: 0.1 });
  if (g.near) {
    for (const d of [-1, 1]) {
      for (const [x, yy, rx, ry, tilt] of [[0.9, 0.1, 0.45, 0.2, 20], [1.35, -0.2, 0.5, 0.18, -8], [1.0, -0.5, 0.6, 0.16, 5], [1.95, -0.48, 0.5, 0.13, -6], [0.7, 0.5, 0.3, 0.14, 45]]) {
        g.push().at(d * x, yy, 0.06).rotZ(d * tilt);
        g.ball({ rx, ry, rz: 0.13, segments: 8, rings: 4 });
        g.pop();
      }
    }
  }
  g.pop();
}

/** The attic storey: oval windows between consoles, an entablature, a wide segmental pediment with the arms. */
function attic(g, M, A, out, y) {
  const h = 4.55, hw = A.half, D = 5, s = hw / 9.95;
  g.push().at(A.c, y, out);
  g.mat(M.wall);
  g.box({ w: hw * 2, h: h + 1.1, d: D, z: -D / 2, open: 'bk' });
  // the curved shoulders at both sides
  for (const d of [-1, 1]) {
    g.mat(M.trim);
    const pts = [[0, 0], [1.1, 0], [1.1, 0.35], [0.85, 0.55], [0.75, 1.1], [0.35, 1.5], [0.25, 2.3], [0, 2.5]].map(([x, yy]) => [d * (hw + x), yy]);
    g.extrude({ pts: d > 0 ? pts : pts.reverse(), z0: -0.6, z1: -0.05 });
  }
  g.mat(M.trim);
  if (!g.far) {
    g.box({ w: hw * 2 + 0.1, h: 0.18, d: 0.1, y: 0.62, z: 0.05, open: 'k' });
    for (const x of A.wins) {
      g.push().at(x, 2.35, 0);
      g.push().scale(1.6, 1, 1).oculus({ r: 0.55, ring: 0.17, proj: 0.13, lit: 0.25, trimMat: M.trim }).pop();
      if (g.near) g.mat(M.frame).box({ w: 0.07, h: 1.06, d: 0.03, y: -0.53, z: 0.05, open: 'k' });
      g.mat(M.trim);
      g.push().scale(0.95, 0.95, 1).at(0, 0.62, 0);
      hood(g, 2.7, 0.08, 0.5, 0.2, 0.17);
      g.pop();
      g.mat(M.stucco);
      cartouche(g, { w: 0.62, h: 0.5, y: 0.95, z: 0.06 });
      if (g.near) apron(g, 1.3, -0.68, 0.6);
      g.pop();
    }
    // consoles with a mask between the ovals
    const con = g.part((p) => {
      p.mat(M.trim);
      p.box({ w: 0.62, h: h, d: 0.16, z: 0.08, open: 'kb' });
      if (!p.near) return;
      p.box({ w: 0.78, h: 0.62, d: 0.3, z: 0.15, open: 'kb' });
      p.mat(M.stucco);
      p.ball({ rx: 0.32, ry: 0.5, rz: 0.24, y: h - 0.75, z: 0.2, segments: 10, rings: 5 });
      p.ball({ rx: 0.24, ry: 0.34, rz: 0.18, y: h - 1.5, z: 0.18, segments: 8, rings: 4 });
      p.ball({ rx: 0.14, ry: 0.6, rz: 0.1, y: h - 2.4, z: 0.16, segments: 6, rings: 4 });
    });
    for (const x of A.cols) g.put(con, x, 0, 0);
  }
  g.mat(M.trim);
  g.entablature({ path: [[-hw, -D], [-hw, 0], ...A.cols.flatMap((x) => [[x - 0.42, 0], [x - 0.42, 0.26], [x + 0.42, 0.26], [x + 0.42, 0]]).filter((p) => Math.abs(p[0]) < hw), [hw, 0], [hw, -D]], y: h, h: 1.05, order: 'corinthian', proj: 0.42, friezeMat: M.wall, caps: false });
  g.pediment({ w: hw * 2, y: h + 1.05, rise: 2.7 * s + 0.2, type: 'segment', recess: 0.1, depth: D, cornice: { h: 0.46, proj: 0.5 }, tympanumMat: M.wall, roofMat: M.roof });
  // the arms under a mantle in the middle of the pediment
  g.push().at(0, h + 1.05, 0);
  trophyRelief(g, M, 1.35 * s + 0.1, 0.75 + 0.45 * s);
  g.pop();
  g.pop();
}

/** Draw in the frame of a front: x along it from its left end, z outwards. */
function onLine(g, L, fn) {
  g.push().at(L.from[0], 0, L.from[1]).rotY((Math.atan2(L.from[1] - L.to[1], L.to[0] - L.from[0]) * 180) / Math.PI);
  fn();
  g.pop();
}

/** Is a plan run (by its middle) one of the street fronts or the corner? */
function isStreetRun(mid) {
  return mid[1] > 20 || mid[0] > 39;
}

export function build(k, env) {
  const g = k.geo(env);
  const M = materials(k);
  const o = env.outline();

  const D = g.far ? { O: {}, P: {} } : { ...openings(g, M), atlas: [atlasPart(g, M, 3), atlasPart(g, M, 8)] };
  for (const L of LINES) onLine(g, L, () => {
    front(g, k, M, L, D);
    crown(g, k, M, L);
  });
  // the mouldings that run along all three fronts
  const path = streetPath();
  if (!g.far) {
    const cut = streetPath(null, true);
    g.mat(M.granite);
    for (const q of cut) g.sweep({ path: q, y: 0, profile: [[0, 0], [0.12, 0], [0.12, 0.66], [0, 0.72]] });
    g.mat(M.trim);
    for (const q of cut) g.sweep({ path: q, y: Y.base - 0.1, profile: [[0, 0], [0.1, 0.04], [0.16, 0.12], [0.16, 0.24], [0, 0.3]] });
    g.sweep({ path, y: Y.belt, profile: [[0, 0], [0.08, 0.04], [0.14, 0.12], [0.3, 0.16], [0.3, 0.3], [0, 0.36]] });
  }
  g.mat(M.trim);
  const over = (L) => L.cols.map((x) => [x - 0.64, x + 0.64, 0.92]);
  g.entablature({ path: g.far ? path : streetPath(over), y: Y.cap, h: Y.top - Y.cap, order: 'corinthian', proj: 0.72, mat: M.trim, friezeMat: M.wall, modillions: true, parts: [0.26, 0.3, 0.44] });

  if (o) {
    // the other outside walls (party walls and the back): plain, with the window pattern; slightly inside the
    // street fronts so the corners close behind their returns
    const ring = o.ring;
    g.mat(M.plain);
    for (let i = 0; i < ring.length; i++) {
      const a = ring[i], b = ring[(i + 1) % ring.length];
      const mid = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
      if (isStreetRun(mid)) continue; // the street fronts and the corner
      const dx = b[0] - a[0], dz = b[1] - a[1], L = Math.hypot(dx, dz);
      if (L < 0.5) continue;
      g.push().at(a[0], 0, a[1]).rotY((Math.atan2(-dz, dx) * 180) / Math.PI);
      g.quad([0, 0, 0], [L, 0, 0], [L, Y.top + 0.4, 0], [0, Y.top + 0.4, 0], [[0, 0], [L / 3.6, 0], [L / 3.6, 4], [0, 4]]);
      g.pop();
    }
    // the courtyards: walls facing in, the ground-floor roof over the covered yard, the flat main roof
    g.mat(M.yard);
    for (const h of o.holes || []) {
      for (let i = 0; i < h.length; i++) {
        const a = h[i], b = h[(i + 1) % h.length];
        const dx = b[0] - a[0], dz = b[1] - a[1], L = Math.hypot(dx, dz);
        if (L < 0.3) continue;
        g.push().at(a[0], 0, a[1]).rotY((Math.atan2(-dz, dx) * 180) / Math.PI);
        // both faces: the hole's winding is not fixed by the data
        g.quad([0, 0, 0], [L, 0, 0], [L, Y.top, 0], [0, Y.top, 0], [[0, 0], [L / 3.6, 0], [L / 3.6, 4], [0, 4]]);
        g.quad([L, 0, 0], [0, 0, 0], [0, Y.top, 0], [L, Y.top, 0], [[0, 0], [L / 3.6, 0], [L / 3.6, 4], [0, 4]]);
        g.pop();
      }
    }
    g.mat(M.roof);
    const ground = (o.parts || []).find((p) => p.h < 6);
    if (ground) g.prism({ pts: ground.ring, holes: ground.holes, y0: 4.12, y1: 4.17, sides: false, bottom: false });
    const inner = k.offsetPath(ring, true, -0.6);
    g.prism({ pts: inner, holes: o.holes, y0: Y.top + 0.3, y1: Y.top + 0.4, sides: false, bottom: false });
  }
  return g;
}

/**
 * Walls along the real fronts (with the risalits standing out of the OSM line), the other outside walls, the
 * courtyard walls, and the roof to walk on.
 */
export function collision(c, env) {
  const path = streetPath();
  for (let i = 0; i + 1 < path.length; i++) c.wall(path[i], path[i + 1], 0, Y.top + 1.0);
  const o = env && env.outline ? env.outline() : null;
  if (!o) return;
  const ring = o.ring;
  for (let i = 0; i < ring.length; i++) {
    const a = ring[i], b = ring[(i + 1) % ring.length];
    if (!isStreetRun([(a[0] + b[0]) / 2, (a[1] + b[1]) / 2])) c.wall(a, b, 0, Y.top + 0.4);
  }
  for (const h of o.holes || []) c.ring(h, 0, Y.top + 0.4);
  c.floor(ring, Y.top + 0.4, o.holes);
}
