/**
 * Where rats and cats live on one tile (life.md §7.2, §7.3; architecture.md §6.1–6.3; street.md §7.4).
 * Pure, DOM-free: runs in a worker (src/workers/tasks/animals.js) on the tile's JSON.
 *
 * - **Yards** (дворы-колодцы): open ground enclosed by buildings. The tile is rasterised at 1 m (buildings,
 *   water); a flood fill from every courtyard-facing wall (wall flag 0) that stays under `YARD_MAX` m² without
 *   reaching water is a yard. A fill that grows past it, or that reaches the centre line of a street, is a street or a
 *   square, never a yard: the border of a tile cuts streets into pieces small enough to pass for one.
 * - **Walls**: the courtyard and street walls (outline edges with their outward normal), along whose foot the
 *   rats run; each knows its yard and, with the facade plan, the top of belt A.
 * - **Holes**: the rats' doors. A basement vent (продух) every 8–12 m at the foot of courtyard walls, away from
 *   doors and passage mouths; a drain outlet low in the embankment wall; a burrow at the foot of a hedge.
 *   Nothing else draws these: the animals system draws them as dark decals.
 * - **Bins**: where the container enclosure of a yard stands (architecture.md §6.3: near a corner, 1 m off the
 *   wall), and the mapped litter bins in yards and gardens. Rats feed at both, but only the first are containers
 *   (`BIN` record, last field): a litter bin of the map is drawn by the street furniture as what it is.
 * - **Sills**: ground-floor window sills (from the facade plan, when it is asked for): a cat's seat.
 * - **Arches**: the mouths of carved passages (a cat in the dark of an arch at night).
 * - **Banks**: points along the walls of canals and rivers, normal towards the water.
 * - **Hedges**: points at the foot of hedges and scrub.
 * - Mapped benches and manholes.
 *
 * Every record is in world coordinates (x east, z south, metres); heights are world y when absolute, else
 * stated. Deterministic from the tile key and the OSM ids.
 */
import { rng, hashFloat } from '../../core/rng.js';

/** Hole kinds. */
export const HOLE = Object.freeze({ VENT: 1, DRAIN: 2, BURROW: 3 });
/** Wall kinds. */
export const WALL = Object.freeze({ COURT: 1, STREET: 2 });

/** Strides of the records (floats). */
export const S = Object.freeze({
  /** x, z, area, seed 0..1, cut by the tile border 0/1, first point, point count */
  YARD: 7,
  /** x, z, yard */
  PT: 3,
  /** ax, az, bx, bz, nx, nz (outward, world), yard (-1), kind, top of belt A (0 unknown), length */
  WALL: 10,
  /** x, y above the ground at the foot, z, nx, nz (facing out), kind, wall index (-1), size */
  HOLE: 8,
  /** x, z, yaw (compass, the bin's front), yard, 1 a container enclosure / 0 a mapped litter bin */
  BIN: 5,
  /** x, y (world: top of the sill), z, dx, dz (along the wall), nx, nz (outward), length, yard */
  SILL: 9,
  /** x, z (centre of the mouth), ix, iz (into the passage), width, height, street 0/1, yard */
  ARCH: 8,
  /** x, z, nx, nz (towards the water), river 0/1 */
  BANK: 5,
  /** x, z, nx, nz (away from the hedge) */
  HEDGE: 4,
  /** x, z, yaw */
  BENCH: 3,
  /** x, z */
  MANHOLE: 2,
});

/** Largest yard, m²: a bigger enclosed space is a square or a park. */
export const YARD_MAX = 6000;
const YARD_MIN = 25;
/** Ways that make the ground they cross a street (docs/data-format.md, Way `k`); a `service` way may lead into a yard. */
const STREETS = new Set(['motorway', 'trunk', 'primary', 'secondary', 'tertiary', 'primary_link', 'secondary_link', 'tertiary_link', 'unclassified', 'residential', 'living_street', 'pedestrian']);

const OPEN = 0;
const BUILT = 1;
const WATER = 2;

/** Rasterise polygons (rings of metres) into the grid with the even-odd rule. */
function fillRings(grid, N, rings, value) {
  let y0 = Infinity;
  let y1 = -Infinity;
  for (const r of rings) {
    for (let k = 1; k < r.length; k += 2) {
      if (r[k] < y0) y0 = r[k];
      if (r[k] > y1) y1 = r[k];
    }
  }
  const r0 = Math.max(0, Math.floor(y0));
  const r1 = Math.min(N - 1, Math.ceil(y1));
  const xs = [];
  for (let row = r0; row <= r1; row++) {
    const y = row + 0.5;
    xs.length = 0;
    for (const r of rings) {
      const n = r.length;
      for (let i = 0, j = n - 2; i < n; j = i, i += 2) {
        const yi = r[i + 1];
        const yj = r[j + 1];
        if (yi > y !== yj > y) xs.push(r[i] + ((y - yi) * (r[j] - r[i])) / (yj - yi));
      }
    }
    if (xs.length < 2) continue;
    xs.sort((a, b) => a - b);
    for (let k = 0; k + 1 < xs.length; k += 2) {
      const c0 = Math.max(0, Math.ceil(xs[k] - 0.5));
      const c1 = Math.min(N - 1, Math.floor(xs[k + 1] - 0.5));
      for (let c = c0; c <= c1; c++) grid[row * N + c] = value;
    }
  }
}

const toM = (ring) => Float64Array.from(ring, (v) => v / 100);

function inRings(rings, x, y) {
  let inside = false;
  for (const r of rings) {
    for (let i = 0, j = r.length - 2; i < r.length; j = i, i += 2) {
      const yi = r[i + 1];
      const yj = r[j + 1];
      if (yi > y !== yj > y && x < ((r[j] - r[i]) * (y - yi)) / (yj - yi) + r[i]) inside = !inside;
    }
  }
  return inside;
}

/**
 * @param {Object} tile decoded tile (docs/data-format.md)
 * @param {{tileSize?: number, zones?: Object|null, onYards?: Function}} [opts] `onYards({ yards, cells, yardAt, N })` gets the
 *   yards as found (cell lists of the 1 m raster, tile metres) for src/world/yards/place.js; `zones`: the result of `facadeZones(tile, style)` for
 *   sills, belt heights and the depth of risalits (optional: without it there are no sills)
 * @returns {Object<string, Float32Array>} records, see `S`
 */
export function extractSites(tile, opts = {}) {
  const T = opts.tileSize || 250;
  const N = Math.round(T);
  const ti = tile.i | 0;
  const tj = tile.j | 0;
  const ox = ti * T;
  const oy = tj * T;
  const R = rng('animals-sites', ti, tj);
  const grid = new Uint8Array(N * N);
  const wx = (x) => ox + x;
  const wz = (y) => -(oy + y);
  const cell = (x, y) => {
    const c = Math.floor(x);
    const r = Math.floor(y);
    if (c < 0 || r < 0 || c >= N || r >= N) return -1;
    return r * N + c;
  };
  const at = (x, y) => {
    const i = cell(x, y);
    return i < 0 ? -1 : grid[i];
  };

  const buildings = (tile.buildings || []).filter((b) => b && b.p && b.p[0] && b.p[0].length >= 6);
  const ringsM = buildings.map((b) => b.p.map(toM));
  for (let k = 0; k < buildings.length; k++) fillRings(grid, N, ringsM[k], BUILT);
  const water = tile.water || [];
  for (const w of water) if (w && w.p && w.p[0]) fillRings(grid, N, w.p.map(toM), WATER);

  // ---- the centre lines of the streets above ground
  const street = new Uint8Array(N * N);
  for (const w of tile.ways || []) {
    if (!w || !w.pl || w.tn || !STREETS.has(w.k)) continue;
    const l = toM(w.pl);
    for (let k = 0; k + 3 < l.length; k += 2) {
      const dx = l[k + 2] - l[k];
      const dy = l[k + 3] - l[k + 1];
      const n = Math.max(1, Math.ceil(Math.max(Math.abs(dx), Math.abs(dy)) * 2));
      for (let q = 0; q <= n; q++) {
        const i = cell(l[k] + (dx * q) / n, l[k + 1] + (dy * q) / n);
        if (i >= 0) street[i] = 1;
      }
    }
  }

  // ---- courtyard walls: the outward normal is checked against the raster (rings may run either way)
  /** @type {Array<{b: number, ring: number, e: number, ax: number, ay: number, bx: number, by: number, nx: number, ny: number, L: number, flag: number}>} */
  const edges = [];
  for (let k = 0; k < buildings.length; k++) {
    const b = buildings[k];
    for (let ri = 0; ri < ringsM[k].length; ri++) {
      const r = ringsM[k][ri];
      const n = r.length >> 1;
      const wf = b.wf && b.wf[ri];
      for (let e = 0; e < n; e++) {
        const flag = wf ? wf[e] | 0 : 0;
        if (flag & 1 || flag & 4) continue;
        const e1 = (e + 1) % n;
        const ax = r[2 * e];
        const ay = r[2 * e + 1];
        const bx = r[2 * e1];
        const by = r[2 * e1 + 1];
        const L = Math.hypot(bx - ax, by - ay);
        if (L < 1.5) continue;
        let nx = (by - ay) / L;
        let ny = -(bx - ax) / L;
        const mx = (ax + bx) / 2;
        const my = (ay + by) / 2;
        const out = at(mx + nx * 0.8, my + ny * 0.8);
        const inn = at(mx - nx * 0.8, my - ny * 0.8);
        if (out === BUILT && inn !== BUILT) {
          nx = -nx;
          ny = -ny;
        } else if (out === BUILT) continue;
        edges.push({ b: k, ring: ri, e, ax, ay, bx, by, nx, ny, L, flag });
      }
    }
  }

  // ---- yards: flood fill from the courtyard walls
  const comp = new Int32Array(N * N).fill(-1);
  const queue = new Int32Array(N * N);
  const yards = [];
  const yardCells = [];
  const fill = (start, id) => {
    let head = 0;
    let tail = 0;
    queue[tail++] = start;
    comp[start] = id;
    let area = 0;
    let border = 0;
    let wet = false;
    let sx = 0;
    let sy = 0;
    while (head < tail) {
      const i = queue[head++];
      area++;
      const r = (i / N) | 0;
      const c = i - r * N;
      sx += c + 0.5;
      sy += r + 0.5;
      if (r === 0 || c === 0 || r === N - 1 || c === N - 1) border = 1;
      if (area > YARD_MAX || street[i]) return { area, big: true, tail };
      const nb = [r > 0 ? i - N : -1, r < N - 1 ? i + N : -1, c > 0 ? i - 1 : -1, c < N - 1 ? i + 1 : -1];
      for (const j of nb) {
        if (j < 0) continue;
        // what an earlier fill already found to be open ground: this is the rest of the same street
        if (comp[j] === -2) return { area, big: true, tail };
        if (comp[j] !== -1) continue;
        const g = grid[j];
        if (g === BUILT) continue;
        if (g === WATER) {
          wet = true;
          continue;
        }
        comp[j] = id;
        queue[tail++] = j;
      }
    }
    return { area, big: false, wet, border, sx, sy, tail };
  };
  for (const ed of edges) {
    if (ed.flag & 2) continue;
    const s = cell((ed.ax + ed.bx) / 2 + ed.nx * 1.2, (ed.ay + ed.by) / 2 + ed.ny * 1.2);
    if (s < 0 || grid[s] !== OPEN || comp[s] !== -1) continue;
    const id = yards.length;
    const f = fill(s, id);
    if (f.big || f.wet || f.area < YARD_MIN) {
      // not a yard: everything it reached is open ground (-2) so no other wall fills it again
      for (let q = 0; q < f.tail; q++) comp[queue[q]] = -2;
      continue;
    }
    yardCells.push(queue.slice(0, f.tail));
    yards.push({ x: f.sx / f.area, y: f.sy / f.area, area: f.area, border: f.border });
  }
  const yardAt = (x, y) => {
    const i = cell(x, y);
    return i < 0 ? -1 : comp[i] >= 0 ? comp[i] : -1;
  };

  // ---- yard points: open cells at least 1.5 m from any building
  const yardRec = [];
  const pts = [];
  const RING = [1, 0, -1, 0, 0, 1, 0, -1, 0.7, 0.7, -0.7, 0.7, 0.7, -0.7, -0.7, -0.7];
  const clear = (x, y, m) => {
    for (let k = 0; k < RING.length; k += 2) if (at(x + RING[k] * m, y + RING[k + 1] * m) !== OPEN) return false;
    return true;
  };
  for (let id = 0; id < yards.length; id++) {
    const Y = yards[id];
    const cells = yardCells[id];
    const first = pts.length / 3;
    const want = Math.min(12, Math.max(2, Math.round(Y.area / 60)));
    for (let tries = 0; tries < want * 6 && pts.length / 3 - first < want; tries++) {
      const i = cells[(R.next() * cells.length) | 0];
      const r = (i / N) | 0;
      const c = i - r * N;
      const x = c + 0.2 + R.next() * 0.6;
      const y = r + 0.2 + R.next() * 0.6;
      if (!clear(x, y, 1.5)) continue;
      pts.push(wx(x), wz(y), id);
    }
    yardRec.push(wx(Y.x), wz(Y.y), Y.area, hashFloat('animals-yard', ti, tj, Math.round(Y.x), Math.round(Y.y)), Y.border, first, pts.length / 3 - first);
  }

  // ---- walls (with the facade plan: belt A and the depth of risalits)
  const zones = opts.zones || null;
  const wallRec = [];
  const holeRec = [];
  const binRec = [];
  const zoneOf = (ed) => {
    if (!zones || typeof zones.forEdge !== 'function') return null;
    try {
      return zones.forEdge(buildings[ed.b], ed.ring, ed.e);
    } catch (err) {
      return null;
    }
  };
  const near = (list, x, y, r) => {
    for (let k = 0; k < list.length; k += 2) if ((list[k] - x) ** 2 + (list[k + 1] - y) ** 2 < r * r) return true;
    return false;
  };
  // doors and passage mouths, where no vent goes
  const keep = [];
  for (const b of buildings) {
    for (const en of b.en || []) keep.push(en[0] / 100, en[1] / 100);
    for (const m of b.ao || []) {
      const r = b.p[m[0]];
      if (!r) continue;
      const n = r.length >> 1;
      const e1 = (m[1] + 1) % n;
      const ax = r[2 * m[1]] / 100;
      const ay = r[2 * m[1] + 1] / 100;
      const bx = r[2 * e1] / 100;
      const by = r[2 * e1 + 1] / 100;
      const L = Math.hypot(bx - ax, by - ay) || 1;
      const u = (m[2] + m[3]) / 200;
      keep.push(ax + ((bx - ax) * u) / L, ay + ((by - ay) * u) / L);
    }
  }
  const yardBins = new Map();
  for (const ed of edges) {
    const court = !(ed.flag & 2);
    const yard = yardAt((ed.ax + ed.bx) / 2 + ed.nx * 1.2, (ed.ay + ed.by) / 2 + ed.ny * 1.2);
    const z = zoneOf(ed);
    const wi = wallRec.length / S.WALL;
    const belt = z && z.beltA ? z.beltA.y1 : 0;
    wallRec.push(wx(ed.ax), wz(ed.ay), wx(ed.bx), wz(ed.by), ed.nx, -ed.ny, yard, court ? WALL.COURT : WALL.STREET, belt, ed.L);
    if (!court || ed.L < 2.5) continue;
    const dx = (ed.bx - ed.ax) / ed.L;
    const dy = (ed.by - ed.ay) / ed.L;
    // vents: one every 8-12 m, the first 1.5-6 m from the start
    const hr = rng('animals-vent', ti, tj, buildings[ed.b].id, ed.ring, ed.e);
    for (let u = 1.5 + hr.next() * 4.5; u < ed.L - 1; u += 8 + hr.next() * 4) {
      const x = ed.ax + dx * u;
      const y = ed.ay + dy * u;
      if (near(keep, x, y, 1.6)) continue;
      if (at(x + ed.nx * 0.6, y + ed.ny * 0.6) !== OPEN) continue;
      let depth = 0;
      if (z && z.depthAt && z.a) {
        // u along the facade run: the run starts at its own `a`
        const ur = (x - z.a[0]) * z.dir[0] + (y - z.a[1]) * z.dir[1];
        depth = Math.max(0, z.depthAt(ur) || 0);
      }
      const size = 0.24 + hr.next() * 0.08;
      // on the face of the plinth and under its top, not half behind it
      const plinth = z && z.plinthTop > 0.32 ? z.plinthTop : 0;
      const out = depth + (plinth ? 0.04 : 0.012);
      holeRec.push(wx(x + ed.nx * out), plinth ? Math.min(0.26, plinth - 0.03 - size * 0.275) : 0.26, wz(y + ed.ny * out), ed.nx, -ed.ny, HOLE.VENT, wi, size);
    }
    // a bin enclosure near the start of the wall, 1.2 m from the corner and 0.9 m out
    if (yard >= 0 && ed.L > 4) {
      const x = ed.ax + dx * 1.4 + ed.nx * 1.0;
      const y = ed.ay + dy * 1.4 + ed.ny * 1.0;
      if (clear(x, y, 0.7) && yardAt(x, y) === yard) {
        let list = yardBins.get(yard);
        if (!list) yardBins.set(yard, (list = []));
        list.push([x, y, Math.atan2(ed.nx, ed.ny)]);
      }
    }
  }
  for (const [yard, list] of yardBins) {
    const area = yardRec[yard * S.YARD + 2];
    const want = area > 800 ? 2 : 1;
    const br = rng('animals-bins', ti, tj, yard);
    br.shuffle(list);
    for (let k = 0; k < Math.min(want, list.length); k++) binRec.push(wx(list[k][0]), wz(list[k][1]), list[k][2], yard, 1);
  }

  // ---- props: mapped litter bins (in yards and gardens), benches, manholes
  const benchRec = [];
  const manRec = [];
  const areas = (tile.areas || []).filter((a) => a && a.p && a.p[0]);
  const green = areas.filter((a) => a.k === 'garden' || a.k === 'park' || a.k === 'grass' || a.k === 'scrub').map((a) => a.p.map(toM));
  const inGreen = (x, y) => green.some((rings) => inRings(rings, x, y));
  for (const p of tile.props || []) {
    if (!p) continue;
    const x = p.x / 100;
    const y = p.y / 100;
    if (p.k === 'bin') {
      const yard = yardAt(x, y);
      if (yard >= 0 || inGreen(x, y)) binRec.push(wx(x), wz(y), 0, yard, 0);
    } else if (p.k === 'bench') {
      benchRec.push(wx(x), wz(y), ((p.d || 0) * Math.PI) / 180);
    } else if (p.k === 'manhole') {
      manRec.push(wx(x), wz(y));
    }
  }

  // ---- passage mouths
  const archRec = [];
  for (const b of buildings) {
    for (const m of b.ao || []) {
      const r = b.p[m[0]];
      if (!r) continue;
      const n = r.length >> 1;
      const e1 = (m[1] + 1) % n;
      const ax = r[2 * m[1]] / 100;
      const ay = r[2 * m[1] + 1] / 100;
      const bx = r[2 * e1] / 100;
      const by = r[2 * e1 + 1] / 100;
      const L = Math.hypot(bx - ax, by - ay);
      if (L < 0.5) continue;
      const dx = (bx - ax) / L;
      const dy = (by - ay) / L;
      const u = (m[2] + m[3]) / 200;
      const x = ax + dx * u;
      const y = ay + dy * u;
      // into the passage: the side of the mouth inside the outline (the raster has the whole outline built)
      let ix = -dy;
      let iy = dx;
      if (at(x + ix * 1.5, y + iy * 1.5) !== BUILT) {
        ix = -ix;
        iy = -iy;
      }
      if (at(x + ix * 1.5, y + iy * 1.5) !== BUILT) continue;
      const flag = b.wf && b.wf[m[0]] ? b.wf[m[0]][m[1]] | 0 : 0;
      const yard = yardAt(x - ix * 1.5, y - iy * 1.5);
      archRec.push(wx(x), wz(y), ix, -iy, (m[3] - m[2]) / 100, (m[4] || 300) / 100, flag & 2 ? 1 : 0, yard);
    }
  }

  // ---- banks of canals and rivers
  const bankRec = [];
  // an edge of the clip along the tile's own border is no bank (both ends on the same side)
  const side = (x, y) => (x < 0.05 ? 1 : 0) | (y < 0.05 ? 2 : 0) | (x > T - 0.05 ? 4 : 0) | (y > T - 0.05 ? 8 : 0);
  const onBorder = (ax, ay, bx, by) => (side(ax, ay) & side(bx, by)) !== 0;
  for (const w of water) {
    if (!w || !w.p) continue;
    const river = w.k === 'river' ? 1 : 0;
    if (!(w.k === 'river' || w.k === 'canal' || w.k === 'stream' || w.k === 'water' || !w.k)) continue;
    for (const ring of w.p) {
      const r = toM(ring);
      const n = r.length >> 1;
      for (let e = 0; e < n; e++) {
        const e1 = (e + 1) % n;
        const ax = r[2 * e];
        const ay = r[2 * e + 1];
        const bx = r[2 * e1];
        const by = r[2 * e1 + 1];
        if (onBorder(ax, ay, bx, by)) continue;
        const L = Math.hypot(bx - ax, by - ay);
        if (L < 3) continue;
        const dx = (bx - ax) / L;
        const dy = (by - ay) / L;
        let nx = dy;
        let ny = -dx;
        const mx = (ax + bx) / 2;
        const my = (ay + by) / 2;
        if (at(mx + nx * 1.0, my + ny * 1.0) !== WATER) {
          nx = -nx;
          ny = -ny;
        }
        if (at(mx + nx * 1.0, my + ny * 1.0) !== WATER || at(mx - nx * 1.0, my - ny * 1.0) === WATER) continue;
        for (let u = 2 + hashFloat('animals-bank', ti, tj, e, Math.round(ax)) * 5; u < L - 1; u += 7) {
          bankRec.push(wx(ax + dx * u), wz(ay + dy * u), nx, -ny, river);
        }
      }
    }
  }

  // ---- hedges and scrub
  const hedgeRec = [];
  for (const bar of tile.barriers || []) {
    if (!bar || bar.k !== 'hedge' || !bar.pl || bar.pl.length < 4) continue;
    const pl = toM(bar.pl);
    for (let k = 0; k + 3 < pl.length; k += 2) {
      const ax = pl[k];
      const ay = pl[k + 1];
      const bx = pl[k + 2];
      const by = pl[k + 3];
      const L = Math.hypot(bx - ax, by - ay);
      if (L < 2) continue;
      const dx = (bx - ax) / L;
      const dy = (by - ay) / L;
      for (let u = 1 + R.next() * 4; u < L; u += 6) {
        const side = R.next() < 0.5 ? 1 : -1;
        const x = ax + dx * u + dy * side * 0.7;
        const y = ay + dy * u - dx * side * 0.7;
        if (at(x, y) !== OPEN) continue;
        hedgeRec.push(wx(x), wz(y), dy * side, dx * side);
      }
    }
  }
  for (const a of areas) {
    if (a.k !== 'scrub') continue;
    const rings = a.p.map(toM);
    const r = rings[0];
    const n = r.length >> 1;
    for (let e = 0; e < n; e++) {
      const e1 = (e + 1) % n;
      const ax = r[2 * e];
      const ay = r[2 * e + 1];
      const bx = r[2 * e1];
      const by = r[2 * e1 + 1];
      const L = Math.hypot(bx - ax, by - ay);
      if (L < 3) continue;
      const dx = (bx - ax) / L;
      const dy = (by - ay) / L;
      for (let u = 1.5 + R.next() * 5; u < L - 1; u += 9) {
        let nx = dy;
        let ny = -dx;
        const px = ax + dx * u;
        const py = ay + dy * u;
        if (inRings(rings, px + nx * 0.8, py + ny * 0.8)) {
          nx = -nx;
          ny = -ny;
        }
        const x = px + nx * 0.5;
        const y = py + ny * 0.5;
        if (at(x, y) !== OPEN) continue;
        hedgeRec.push(wx(x), wz(y), nx, -ny);
      }
    }
  }

  // ---- window sills of the ground floor (facade plan)
  const sillRec = [];
  if (zones && Array.isArray(zones.walls)) {
    for (const w of zones.walls) {
      if (!w || w.blank || (w.kind !== 'court' && w.kind !== 'street') || !w.ground) continue;
      for (const o of w.ground) {
        if (o.type !== 'window') continue;
        const h = o.y0 - (w.base || 0);
        if (h < 0.45 || h > 2.6) continue;
        const len = o.u1 - o.u0;
        if (len < 0.7) continue;
        const u = (o.u0 + o.u1) / 2;
        const depth = w.depthAt ? Math.max(0, w.depthAt(u) || 0) : 0;
        const px = w.a[0] + w.dir[0] * u + w.normal[0] * (depth - 0.03);
        const py = w.a[1] + w.dir[1] * u + w.normal[1] * (depth - 0.03);
        if (px < 0 || py < 0 || px > T || py > T) continue;
        if (at(px + w.normal[0] * 1.0, py + w.normal[1] * 1.0) !== OPEN) continue;
        const yard = w.kind === 'court' ? yardAt(px + w.normal[0] * 1.5, py + w.normal[1] * 1.5) : -1;
        sillRec.push(wx(px), o.y0, wz(py), w.dir[0], -w.dir[1], w.normal[0], -w.normal[1], len, yard);
      }
    }
  }

  if (opts.onYards) opts.onYards({ yards, cells: yardCells, yardAt, N });
  return {
    yards: Float32Array.from(yardRec),
    pts: Float32Array.from(pts),
    walls: Float32Array.from(wallRec),
    holes: Float32Array.from(holeRec),
    bins: Float32Array.from(binRec),
    sills: Float32Array.from(sillRec),
    arches: Float32Array.from(archRec),
    banks: Float32Array.from(bankRec),
    hedges: Float32Array.from(hedgeRec),
    benches: Float32Array.from(benchRec),
    manholes: Float32Array.from(manRec),
  };
}
