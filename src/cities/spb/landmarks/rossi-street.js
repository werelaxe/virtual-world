/**
 * Улица Зодчего Росси (Carlo Rossi, 1828–1834). Dossier: docs/style/landmarks.md §4.3 (row `rossi-street`):
 * two identical facades facing each other, 220 m long, 22 m high [K] (the OSM street is 18.3 m between the
 * walls); an arcaded, rusticated ground floor, then paired white Doric half-columns through two storeys, on
 * yellow. The theatre's rear closes the north end, Lomonosov Square the south end.
 *
 * The model replaces the three buildings that line the street: `-8222552` (west side, Nos. 1–3, the former
 * Ministry of Public Education), `-6749936` (east side, No. 2, the Vaganova Academy) and `134868630` (east side,
 * No. 4). Both street fronts are drawn from one module: a bay of one window per storey between two pairs of
 * half-columns. The other fronts of the three buildings (Fontanka, Lomonosov and Ostrovsky squares) get the same
 * storeys and trims without the order; the courtyards are plain.
 *
 * Local frame: origin = the middle of the street on the axis, facing 283.1 (local +z = west, so +x runs south
 * along the street towards Lomonosov Square, −x north to the theatre). The west front is the plane z ≈ +9.37,
 * the east front z ≈ −8.9.
 *
 * Levels [E, tuned to the 22 m of the dossier]: plinth 0.5, rusticated ground floor 6.4 with arched windows,
 * two storeys of 6.2 and 5.4 under a 2.4 m Doric entablature, a 1.1 m parapet: top 22.0.
 */
import { offsetPath } from '../../../world/landmark/kit/facade.js';

export const meta = {
  id: 'rossi-street',
  name: 'Улица Зодчего Росси',
  replaces: [-8222552, -6749936, 134868630],
  at: { e: 1101.15, n: -975.13 },
  facing: 283.1,
  ground: 'curb',
  radius: 200,
  midTo: 900, // seen only along its own street and square
  height: 24,
  flood: { color: '#FFE6C4', strength: 0.55 },
  studio: { detail: [60, 12, -8.9, 26, 205, 10] },
};

const LV = { plinth: 0.5, ground: 6.4, s1: 6.2, s2: 5.4, cornice: 2.4, parapet: 1.1 };
const WALL_TOP = LV.plinth + LV.ground + LV.s1 + LV.s2; // 18.5
const EAVE = WALL_TOP + LV.cornice; // 20.9
const TOP = EAVE + LV.parapet; // 22.0
const ROOF = { run: 3.2, h: 2.0 };
const DEG = Math.PI / 180;

/** The two street fronts, left to right seen from the street. */
const WEST_FRONT = [[108.82, 9.39], [-108.83, 9.36]];
const EAST_FRONT = [[-108.55, -9.39], [111.75, -8.16]];
/** Bays of the module on each front (odd, so that a bay sits on the axis of the street's middle). */
const BAYS = 41;
/** Bays of the west front with a gate arch to the courtyard (OSM passages at 60 m and 108 m from the south). */
const WEST_GATES = [11, 20];
/** Bays with an entrance door. */
const DOORS = [6, 34];

/** Each building: its OSM id, the index of the first vertex of its street front, and of the party wall. */
const BUILDINGS = [
  { id: -8222552, street: [12, 13] },
  { id: -6749936, street: [26, 0], party: [0, 1] },
  { id: 134868630, street: [5, 0], party: [4, 5] },
];

function materials(k) {
  const K = k.KIND;
  return {
    wall: k.mat(K.plaster, '#E8CC78'),
    rustic: k.mat(K.plaster, '#E4C672', { pattern: k.PATTERN.rustic, param: 55 }),
    trim: k.mat(K.plaster, '#F3EFE4'),
    plinth: k.mat(K.stone, '#8C857D', { pattern: k.PATTERN.ashlar, param: 45 }),
    court: k.mat(K.plaster, '#E0C477'),
    roof: k.mat(K.roof, '#65706B', { pattern: k.PATTERN.seams, param: 55 }),
    gate: k.mat(K.iron, '#26292A'),
    door: k.mat(K.wood, '#5A3E2B', { pattern: k.PATTERN.planks, param: 18 }),
  };
}

function storeys(M, side) {
  return [
    {
      h: LV.ground,
      mat: M.rustic,
      window: { w: 2.0, h: 3.7, sill: 1.15, head: 'round', bars: [2, 3], keystone: true, surround: false, lit: 0.35 },
      belt: { h: 0.6, proj: 0.28 },
    },
    {
      h: LV.s1,
      mat: M.wall,
      window: side
        ? { w: 1.6, h: 2.9, sill: 1.2, bars: [2, 3], surround: 'band', pediment: 'cornice', lit: 0.4 }
        : { w: 1.75, h: 3.15, sill: 1.15, bars: [2, 3], surround: 'architrave', pediment: 'cornice', lit: 0.4, apron: { h: 0.45 } },
    },
    {
      h: LV.s2,
      mat: M.wall,
      window: { w: side ? 1.5 : 1.65, h: 2.3, sill: 1.05, bars: [2, 2], surround: 'band', lit: 0.4 },
    },
  ];
}

/** A street front: the module of Rossi Street. */
function streetFront(g, M, path, west) {
  const len = Math.hypot(path[1][0] - path[0][0], path[1][1] - path[0][1]);
  const margin = 2.2;
  g.facade({
    path,
    y: 0,
    bay: (len - 2 * margin) / BAYS,
    margin,
    segments: { 0: { bays: BAYS, margin } },
    plinth: { h: LV.plinth, proj: 0.1, mat: M.plinth },
    storeys: storeys(M, false),
    trimMat: M.trim,
    // the order: half-columns near, flat pilasters at mid, white strips (below) far
    orders: g.far ? [] : [{ order: 'doric', from: 1, to: 2, type: g.near ? 'half' : 'pilaster', d: 1.0, pair: true, gap: 0.74 }],
    cornice: { h: LV.cornice, proj: 1.05, entablature: true, order: 'doric', triglyphs: true },
    parapet: { type: 'solid', h: LV.parapet },
    each: ({ bay, storey }) => {
      if (storey !== 0) return undefined;
      if (west && WEST_GATES.includes(bay)) return { door: { w: 3.9, h: 5.2, head: 'round', mat: M.gate, leaves: 2, transom: 0, panels: [1, 6], keystone: true } };
      if (DOORS.includes(bay) || (!west && bay === (BAYS - 1) / 2)) return { door: { w: 2.0, h: 4.2, head: 'round', mat: M.door, leaves: 2, panels: [1, 3], keystone: true } };
      return undefined;
    },
  });
  if (g.far) {
    // the coupled columns as white strips standing proud of the wall
    const dx = path[1][0] - path[0][0], dz = path[1][1] - path[0][1];
    const bw = (len - 2 * margin) / BAYS;
    g.push().at(path[0][0], 0, path[0][1]).rotY(Math.atan2(-dz, dx) / DEG);
    g.mat(M.trim);
    const y0 = LV.plinth + LV.ground, y1 = WALL_TOP;
    for (let j = 0; j <= BAYS; j++) {
      const x = Math.min(len - 1.4, Math.max(1.4, margin + j * bw));
      g.quad([x - 1.25, y0, 0.45], [x + 1.25, y0, 0.45], [x + 1.25, y1, 0.45], [x - 1.25, y1, 0.45]);
    }
    g.pop();
  }
}

/** The outer ring of a building without its street front (and the party wall), as an open path. */
function sidePath(ring, b) {
  const n = ring.length;
  const skip = new Set([b.street[0] + ':' + b.street[1]]);
  if (b.party) skip.add(b.party[0] + ':' + b.party[1]);
  // start just after a skipped edge and walk round, splitting at the other skipped edge
  const runs = [];
  let cur = [];
  const start = b.street[1];
  for (let s = 0; s < n; s++) {
    const i = (start + s) % n, j = (i + 1) % n;
    if (!cur.length) cur.push(ring[i]);
    if (skip.has(i + ':' + j)) {
      if (cur.length > 1) runs.push(cur);
      cur = [];
      continue;
    }
    cur.push(ring[j]);
  }
  if (cur.length > 1) runs.push(cur);
  return runs;
}

function sideFronts(g, M, o, b) {
  for (const path of sidePath(o.ring, b)) {
    if (g.far) {
      // far: plain walls up to the cornice
      g.mat(M.wall);
      for (let i = 0; i + 1 < path.length; i++) {
        const a = path[i], c = path[i + 1];
        g.quad([a[0], 0, a[1]], [c[0], 0, c[1]], [c[0], EAVE, c[1]], [a[0], EAVE, a[1]]);
      }
      continue;
    }
    g.facade({
      path,
      y: 0,
      bay: 4.6,
      margin: 1.2,
      plinth: { h: LV.plinth, proj: 0.1, mat: M.plinth },
      storeys: storeys(M, true),
      trimMat: M.trim,
      cornice: { h: LV.cornice, proj: 0.9, entablature: true },
      parapet: { type: 'solid', h: LV.parapet },
    });
  }
}

function courtyards(g, M, o) {
  if (!o.holes.length) return;
  if (g.far) {
    g.mat(M.court);
    // the holes run with the courtyard on their outer side, like a facade path
    for (const h of o.holes) {
      for (let i = 0; i < h.length; i++) {
        const p = h[i], q = h[(i + 1) % h.length];
        g.quad([p[0], 0, p[1]], [q[0], 0, q[1]], [q[0], EAVE, q[1]], [p[0], EAVE, p[1]]);
      }
    }
    return;
  }
  g.withLod('far', () => {
    g.mat(M.court);
    const st = [
      { h: LV.plinth + LV.ground, window: { w: 1.5, h: 2.4, sill: 1.6 } },
      { h: LV.s1, window: { w: 1.5, h: 2.6, sill: 1.1 } },
      { h: LV.s2 + LV.cornice, window: { w: 1.4, h: 2.2, sill: 1.0 } },
    ];
    for (const h of o.holes) g.facade({ path: h, closed: true, y: 0, bay: 3.9, storeys: st, trimMat: M.trim, cornice: { h: 0.5, proj: 0.3 } });
  });
}

/** Low hipped roof behind the parapet: sloping bands from the outer ring and the courtyards, flat between. */
function roof(g, M, o) {
  g.mat(M.roof);
  const y = EAVE - 0.05, yt = EAVE + ROOF.h;
  const band = (eave, top) => {
    const n = eave.length;
    for (let i = 0; i < n; i++) {
      const j = (i + 1) % n;
      g.quad([eave[i][0], y, eave[i][1]], [eave[j][0], y, eave[j][1]], [top[j][0], yt, top[j][1]], [top[i][0], yt, top[i][1]]);
    }
  };
  const outer = offsetPath(o.ring, true, -0.35);
  const top = offsetPath(outer, true, -ROOF.run);
  band(outer, top);
  const holes = [];
  for (const h of o.holes) {
    const e = offsetPath(h, true, -0.3);
    const t = offsetPath(e, true, -ROOF.run);
    band(e, t);
    holes.push(t);
  }
  g.prism({ pts: top, holes, y0: yt - 0.01, y1: yt, sides: false, bottom: false });
}

export function build(k, env) {
  const g = k.geo(env);
  const M = materials(k);
  streetFront(g, M, WEST_FRONT, true);
  streetFront(g, M, EAST_FRONT, false);
  for (const b of BUILDINGS) {
    const o = env.outline(b.id);
    if (!o) continue;
    sideFronts(g, M, o, b);
    courtyards(g, M, o);
    roof(g, M, o);
  }
  return g;
}

export function collision(c, env) {
  for (const b of BUILDINGS) {
    const o = env.outline(b.id);
    if (!o) continue;
    c.ring(o.ring, 0, TOP);
    for (const h of o.holes) c.ring(h, 0, TOP, { inside: true });
    c.floor(o.ring, EAVE + 1.0, o.holes);
  }
}
