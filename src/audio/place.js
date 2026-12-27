/**
 * What the listener's surroundings sound like, read from the baked tile data (docs/data-format.md): how loud
 * the traffic of the nearby streets is, whether the listener stands in a closed yard, under an arch, in a
 * street canyon, on a square, by the water or in a garden, and how high above the ground.
 *
 * Each tile at near LOD is reduced once to an `Acoustic` summary: a 2 m grid of bits (building, water, Neva,
 * green, square) filled by scanline from the polygons, the drivable ways as world polylines with a level, the
 * tram rails, the trees. `analyze()` then answers from at most nine of these with a few hundred grid lookups,
 * so it can run several times a second.
 */

import { theCity } from '../cities/index.js';

export const CELL = 2; // metres
export const BIT = Object.freeze({ BUILDING: 1, WATER: 2, GREEN: 4, SQUARE: 8, NEVA: 16 });

const GREEN_KINDS = new Set(['grass', 'park', 'garden', 'forest', 'scrub', 'flowerbed', 'cemetery', 'playground', 'pitch']);
const SQUARE_KINDS = new Set(['pedestrian']);

/**
 * Traffic level at the kerb by street class, dB(A) (life.md §11.2: Nevsky 72-76, tier B 70, tier C 50-62).
 * @param {Object} w a Way
 * @returns {number} 0 for ways that carry no traffic
 */
export function wayLevel(w) {
  const k = w.k || '';
  const base = k.replace(/_link$/, '');
  const main = theCity().sounds.main;
  if (main && w.n && main.name.test(w.n)) return main.level;
  if (base === 'trunk' || base === 'primary') return (w.ln || 2) >= 4 ? 73 : 70;
  if (base === 'secondary') return (w.ln || 2) >= 4 ? 71 : 68;
  if (base === 'tertiary') return 63;
  if (base === 'residential' || base === 'unclassified' || base === 'road') return 55;
  if (base === 'living_street' || base === 'service') return 45;
  return 0;
}

/** Fill grid cells inside a polygon (tile centimetres, rings of flat arrays) with `bit`, by scanlines. */
function fill(grid, G, rings, bit) {
  const cs = CELL * 100;
  let minY = Infinity;
  let maxY = -Infinity;
  for (const ring of rings) {
    for (let i = 1; i < ring.length; i += 2) {
      if (ring[i] < minY) minY = ring[i];
      if (ring[i] > maxY) maxY = ring[i];
    }
  }
  const r0 = Math.max(0, Math.floor(minY / cs - 0.5));
  const r1 = Math.min(G - 1, Math.ceil(maxY / cs - 0.5));
  const xs = [];
  for (let row = r0; row <= r1; row++) {
    const y = (row + 0.5) * cs;
    xs.length = 0;
    for (const ring of rings) {
      const n = ring.length;
      for (let i = 0, j = n - 2; i < n; j = i, i += 2) {
        const yi = ring[i + 1];
        const yj = ring[j + 1];
        if (yi > y !== yj > y) xs.push(ring[i] + ((y - yi) * (ring[j] - ring[i])) / (yj - yi));
      }
    }
    if (xs.length < 2) continue;
    xs.sort((a, b) => a - b);
    for (let k = 0; k + 1 < xs.length; k += 2) {
      const c0 = Math.max(0, Math.ceil(xs[k] / cs - 0.5));
      const c1 = Math.min(G - 1, Math.floor(xs[k + 1] / cs - 0.5));
      const base = (G - 1 - row) * G; // row 0 of the grid is the NORTH edge (world z grows southwards)
      for (let c = c0; c <= c1; c++) grid[base + c] |= bit;
    }
  }
}

/**
 * Reduce a decoded tile to its acoustic summary.
 * @param {Object} data decoded Tile (docs/data-format.md)
 * @param {number} T tile size, metres
 * @returns {Acoustic}
 *
 * @typedef {Object} Acoustic
 * @property {number} i @property {number} j
 * @property {number} x0 world x of the west edge
 * @property {number} z0 world z of the NORTH edge (the smallest z)
 * @property {number} G cells per side
 * @property {Uint8Array} grid bits per cell, row 0 at the north edge
 * @property {Array<{level: number, w: number, pts: Float32Array}>} roads world polylines (x, z pairs)
 * @property {Float32Array[]} rails tram rails, world polylines
 * @property {Float32Array} trees world x, z pairs
 * @property {Array<{k: string, x: number, z: number, d: number}>} spots things that sound (spots.js), world metres
 */
export function summarize(data, T) {
  const G = Math.round(T / CELL);
  const grid = new Uint8Array(G * G);
  const i = data.i | 0;
  const j = data.j | 0;
  const ox = i * T;
  const on = j * T;
  const { river } = theCity().sounds;
  for (const w of data.water || []) {
    if (!w || !w.p) continue;
    fill(grid, G, w.p, BIT.WATER | (w.n && river && river.test(w.n) ? BIT.NEVA : 0));
  }
  for (const a of data.areas || []) {
    if (!a || !a.p) continue;
    if (GREEN_KINDS.has(a.k)) fill(grid, G, a.p, BIT.GREEN);
    else if (SQUARE_KINDS.has(a.k)) fill(grid, G, a.p, BIT.SQUARE);
  }
  for (const b of data.buildings || []) {
    if (!b || !b.p || b.k === 'roof' || b.nw || (b.mh || 0) > 3) continue;
    fill(grid, G, b.p, BIT.BUILDING);
  }
  const toWorld = (pl) => {
    const out = new Float32Array(pl.length);
    for (let k = 0; k < pl.length; k += 2) {
      out[k] = ox + pl[k] / 100;
      out[k + 1] = -(on + pl[k + 1] / 100);
    }
    return out;
  };
  const roads = [];
  for (const w of data.ways || []) {
    if (!w || !w.pl || w.tn) continue;
    const level = wayLevel(w);
    if (level > 0) roads.push({ level, w: w.w || 6, pts: toWorld(w.pl) });
  }
  const rails = [];
  for (const r of data.rails || []) if (r && r.pl && r.k === 'tram') rails.push(toWorld(r.pl));
  const tr = [];
  const spots = [];
  for (const p of data.props || []) {
    if (!p) continue;
    if (p.k === 'tree') tr.push(ox + p.x / 100, -(on + p.y / 100));
    else if (p.k === 'subway' || p.k === 'flagpole' || (p.k === 'crossing' && p.sg)) spots.push({ k: p.k, x: ox + p.x / 100, z: -(on + p.y / 100), d: p.d || 0 });
  }
  for (const a of data.areas || []) {
    if (!a || a.k !== 'playground' || !a.p || !a.p[0] || a.p[0].length < 6) continue;
    const r = a.p[0];
    let e = 0;
    let n = 0;
    for (let k = 0; k < r.length; k += 2) {
      e += r[k];
      n += r[k + 1];
    }
    spots.push({ k: 'playground', x: ox + e / (r.length * 50), z: -(on + n / (r.length * 50)), d: 0 });
  }
  return { i, j, x0: ox, z0: -(on + T), G, T, grid, roads, rails, trees: new Float32Array(tr), spots };
}

/**
 * Metres from a point to the first building in a direction (radians from north, clockwise); Infinity when there is
 * none within `max`.
 */
export function wallAhead(tiles, T, x, z, angle, max) {
  const dx = Math.sin(angle);
  const dz = -Math.cos(angle);
  for (let d = CELL; d <= max; d += CELL) {
    const c = cellAt(tiles, T, x + dx * d, z + dz * d);
    if (c < 0) return Infinity;
    if (c & BIT.BUILDING) return d;
  }
  return Infinity;
}

/** Distance from a point to a polyline (x, z pairs). */
function distToPolyline(px, pz, pts, out) {
  let best = Infinity;
  for (let k = 0; k + 3 < pts.length; k += 2) {
    const ax = pts[k];
    const az = pts[k + 1];
    const dx = pts[k + 2] - ax;
    const dz = pts[k + 3] - az;
    const l2 = dx * dx + dz * dz;
    let t = l2 > 0 ? ((px - ax) * dx + (pz - az) * dz) / l2 : 0;
    t = t < 0 ? 0 : t > 1 ? 1 : t;
    const qx = ax + t * dx;
    const qz = az + t * dz;
    const d = Math.hypot(px - qx, pz - qz);
    if (d < best) {
      best = d;
      if (out) {
        out.x = qx;
        out.z = qz;
      }
    }
  }
  return best;
}

/**
 * The bits of the grid cell at a world point, looking the tile up in `tiles` (Map key `"i_j"` -> Acoustic).
 * Returns -1 where no summary is loaded.
 */
export function cellAt(tiles, T, x, z) {
  const i = Math.floor(x / T);
  const j = Math.floor(-z / T);
  const a = tiles.get(`${i}_${j}`);
  if (!a) return -1;
  const c = Math.floor((x - a.x0) / CELL);
  const r = Math.floor((z - a.z0) / CELL);
  if (c < 0 || r < 0 || c >= a.G || r >= a.G) return -1;
  return a.grid[r * a.G + c];
}

const DIRS = 16;
const _p = { x: 0, z: 0 };

/**
 * @typedef {Object} PlaceInfo
 * @property {boolean} known false when no tile data is loaded around the listener
 * @property {number} traffic dB(A) of the street traffic at the listener (before the time of day)
 * @property {number} roadDist metres to the nearest street with traffic
 * @property {number} roadLevel kerb level of that street
 * @property {{x: number, z: number}|null} roadPoint nearest point of the loudest nearby street
 * @property {number} tram metres to the nearest tram rail (Infinity if none within 150 m)
 * @property {number} water metres to the nearest water (Infinity beyond 120 m)
 * @property {{x: number, z: number}|null} waterPoint
 * @property {boolean} neva the nearest water is the Neva
 * @property {number} green 0..1 share of gardens and lawns within 30 m
 * @property {number} trees trees within 30 m
 * @property {number} enclosed 0..1 share of directions closed by a building within 30 m
 * @property {number} open 0..1 share of directions free for 60 m
 * @property {number} width metres between the walls across the narrowest pair of opposite directions
 * @property {boolean} inside the listener's cell is inside a building footprint (a passage, an arch)
 * @property {boolean} square the listener stands on a pedestrian square
 * @property {'yard'|'arch'|'street'|'wide'|'square'|'open'} space reverberation preset
 * @property {number} muffle 0..1 how closed off the street is
 */

/**
 * Analyse the surroundings of a world point at ground level.
 * @param {Map<string, Acoustic>} tiles
 * @param {number} T tile size
 * @param {number} x @param {number} z
 * @returns {PlaceInfo}
 */
export function analyze(tiles, T, x, z) {
  const here = cellAt(tiles, T, x, z);
  const info = {
    known: here >= 0,
    traffic: 0,
    roadDist: Infinity,
    roadLevel: 0,
    roadPoint: null,
    tram: Infinity,
    water: Infinity,
    waterPoint: null,
    neva: false,
    green: 0,
    trees: 0,
    enclosed: 0,
    open: 1,
    width: Infinity,
    inside: here > 0 && (here & BIT.BUILDING) !== 0,
    square: here > 0 && (here & BIT.SQUARE) !== 0,
    space: 'open',
    muffle: 0,
  };
  if (!info.known) return info;

  // rays: how far to the first wall in 16 directions; water and green along the way
  const hits = new Float32Array(DIRS);
  let closed = 0;
  let closedFar = 0;
  let closed80 = 0;
  let open = 0;
  for (let d = 0; d < DIRS; d++) {
    const a = (d / DIRS) * Math.PI * 2;
    const sx = Math.sin(a);
    const sz = -Math.cos(a);
    let hit = Infinity;
    // start outside the listener's own cell when standing inside a footprint (an arch): look along the passage
    for (let s = 1; s <= 120; s += 1.5) {
      const c = cellAt(tiles, T, x + sx * s, z + sz * s);
      if (c < 0) break;
      if (c & BIT.BUILDING && !(info.inside && s < 4)) {
        hit = s;
        break;
      }
      if (c & BIT.WATER && s < info.water) {
        info.water = s;
        info.waterPoint = { x: x + sx * s, z: z + sz * s };
        info.neva = (c & BIT.NEVA) !== 0;
      }
    }
    hits[d] = hit;
    if (hit <= 30) closed++;
    if (hit <= 45) closedFar++;
    if (hit <= 80) closed80++;
    if (hit > 60) open++;
  }
  info.enclosed = closed / DIRS;
  info.open = open / DIRS;
  for (let d = 0; d < DIRS / 2; d++) {
    const w = hits[d] + hits[d + DIRS / 2];
    if (w < info.width) info.width = w;
  }

  // green: 3 rings of 8 samples within 30 m
  let g = 0;
  let gn = 0;
  for (const r of [0, 10, 20, 30]) {
    const n = r === 0 ? 1 : 8;
    for (let k = 0; k < n; k++) {
      const a = (k / n) * Math.PI * 2;
      const c = cellAt(tiles, T, x + Math.sin(a) * r, z - Math.cos(a) * r);
      if (c < 0) continue;
      gn++;
      if (c & BIT.GREEN) g++;
    }
  }
  info.green = gn ? g / gn : 0;

  // streets, rails, trees of the 3 x 3 tiles around
  const ti = Math.floor(x / T);
  const tj = Math.floor(-z / T);
  const best = new Map(); // level -> distance (one per class: a long avenue is one source, not many)
  const bestPt = new Map();
  for (let dj = -1; dj <= 1; dj++) {
    for (let di = -1; di <= 1; di++) {
      const a = tiles.get(`${ti + di}_${tj + dj}`);
      if (!a) continue;
      for (const road of a.roads) {
        const d = distToPolyline(x, z, road.pts, _p);
        if (d > 300) continue;
        const kerb = Math.max(1, d - road.w / 2);
        const prev = best.get(road.level);
        if (prev === undefined || kerb < prev) {
          best.set(road.level, kerb);
          bestPt.set(road.level, { x: _p.x, z: _p.z });
        }
      }
      for (const rail of a.rails) info.tram = Math.min(info.tram, distToPolyline(x, z, rail, null));
      const t = a.trees;
      for (let k = 0; k < t.length; k += 2) if ((t[k] - x) ** 2 + (t[k + 1] - z) ** 2 < 900) info.trees++;
    }
  }
  if (info.tram > 150) info.tram = Infinity;
  let energy = 0;
  let loudest = -Infinity;
  for (const [level, kerb] of best) {
    // a stream of traffic falls 3 dB per doubling of distance (life.md §11.4), from 3 m off the kerb
    let L = level - 10 * Math.log10(Math.max(1, kerb / 3));
    const pt = bestPt.get(level);
    // a building between the listener and the street: the street is round a corner or behind a block
    if (pt && blocked(tiles, T, x, z, pt.x, pt.z, info.inside)) L -= 15;
    energy += Math.pow(10, L / 10);
    if (L > loudest) {
      loudest = L;
      info.roadPoint = pt;
      info.roadLevel = level;
    }
    if (kerb < info.roadDist) info.roadDist = kerb;
  }
  if (info.tram < 150) {
    const L = 66 - 10 * Math.log10(Math.max(1, info.tram / 3));
    energy += Math.pow(10, L / 10);
  }
  info.traffic = energy > 0 ? 10 * Math.log10(energy) : 30;

  // the space
  const nearStreet = info.roadDist < 10 && info.roadLevel >= 55;
  if (info.inside) info.space = 'arch';
  else if (info.enclosed >= 0.8 && !nearStreet) info.space = 'yard';
  else if (info.square && info.enclosed < 0.3) info.space = 'square';
  else if (info.water < 25 || info.green > 0.5 || info.open > 0.7) info.space = 'open';
  else if (info.width < 26 && info.enclosed >= 0.3) info.space = 'street';
  // an avenue or a crossing between tall fronts (Nevsky is 25-60 m wide): walls on a good part of the horizon
  else if (info.enclosed >= 0.15 || (info.width < 90 && closedFar / DIRS >= 0.25) || (info.width < 130 && closed80 / DIRS >= 0.4)) {
    info.space = 'wide';
  }
  else info.space = 'open';
  // muffling of the street: total in a closed yard, partial in a half-open one, a little under an arch
  if (info.space === 'yard') info.muffle = Math.min(1, (info.enclosed - 0.6) / 0.3);
  else if (info.space === 'arch') info.muffle = 0.25;
  else if (info.enclosed > 0.6 && info.roadDist > 15) info.muffle = 0.4 * ((info.enclosed - 0.6) / 0.4);
  return info;
}

/** True when the straight line between two points crosses a building cell (ignoring the first 4 m in a passage). */
export function blocked(tiles, T, x0, z0, x1, z1, inside = false) {
  const d = Math.hypot(x1 - x0, z1 - z0);
  if (d < 3) return false;
  const n = Math.min(150, Math.ceil(d / 1.5));
  for (let s = 1; s < n; s++) {
    const t = s / n;
    if (inside && t * d < 4) continue;
    if (t * d > d - 2) break; // the far end lies on the street itself
    const c = cellAt(tiles, T, x0 + (x1 - x0) * t, z0 + (z1 - z0) * t);
    if (c > 0 && c & BIT.BUILDING) return true;
  }
  return false;
}
