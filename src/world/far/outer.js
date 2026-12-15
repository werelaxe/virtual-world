/**
 * The world beyond the baked data (DOM-free: runs in a worker, and in node for the unit tests).
 *
 * The data of Saint Petersburg covers the historic centre (`manifest.overview`, about 11 x 9 km). Beyond it the
 * player must still see a world without an edge, from the street and from two kilometres up:
 * - the Gulf of Finland (the Neva Bay) to the west, between the Lakhta shore in the north and the Kirovsky and
 *   Strelna shore in the south; the mouths of the Neva and the Nevkas open into it;
 * - the Neva coming from the south-east, the Bolshaya Nevka north of the data, short continuations of every
 *   other channel that crosses the edge;
 * - low land everywhere else: the Soviet housing districts of the city for the first few kilometres (towers of
 *   9 to 25 storeys standing in green yards), then forest and fields that rise gently towards the Pulkovo and
 *   Pargolovo heights, all of it melting into the haze;
 * - the Lakhta Center, 462 m, 8.9 km west-north-west of Palace Bridge (docs/style/life.md 10.2,
 *   docs/style/landmarks.md 2): the needle that closes every view down the Neva.
 *
 * `outerMap(opts)` returns the map as a texture (`r` water coverage, `g` openness of the water, `b` how much
 * city stands there, `a` 255) and a mesh of the towers in the far layout of src/world/far/build.js.
 * Geography is approximate (from the coordinates of a few places; estimates marked E in the docs' sense): it
 * only has to be right from afar. Coordinates: planar metres east and north of the city origin.
 */
import { MeshBuf } from '../geom/meshbuf.js';
import { srgbToLinearByte } from '../palette.js';
import { Rng, seedFrom } from '../../core/rng.js';
import { FAR_LAYOUT, KIND_WALL, KIND_ROOF, KIND_GLASS, FLAG_SOVIET, FLAG_MODERN, FLAG_LANDMARK } from './build.js';

/** The Neva Bay with its shores (E). Inside the data rectangle the overview decides; points there are free. */
const GULF = [
  [-90000, -9800], [-32000, -8800], [-23200, -7700], [-14800, -9900], [-9200, -9350], [-6600, -8700],
  [-5700, -7600], [-5900, -6000], [-5600, -4700], [-5200, -4100], [-4900, -3912], [-4900, 4582],
  [-5300, 4560], [-5550, 4800], [-5200, 5020], [-4600, 4960], [-4307, 4790], [-4000, 4790],
  [-3931, 4700], [-3800, 4950], [-4300, 5250], [-5000, 5420], [-6500, 5480], [-7700, 5320],
  [-9200, 6200], [-12000, 6800], [-17600, 7900], [-23000, 10100], [-32000, 10600], [-90000, 12500],
];
/** Land that reaches out of the data into the bay: the western ends of the islands and the port (E). */
const LANDS = [
  // Krestovsky (the stadium stands on its tip)
  [[-4900, 3354], [-5300, 3410], [-5620, 3580], [-5760, 3770], [-5620, 3960], [-5300, 4070], [-4900, 4098]],
  [[-4900, 4189], [-5150, 4220], [-5150, 4290], [-4900, 4313]],
  // Vasilievsky and Dekabristov islands with the new shore
  [[-4900, 2634], [-5400, 2600], [-5900, 2420], [-6250, 2080], [-6550, 1580], [-6700, 900], [-6550, 220], [-6150, -280], [-5600, -460], [-4900, -475]],
  [[-4900, -917], [-5300, -950], [-5460, -1040], [-5300, -1140], [-4900, -1164]],
  // the port
  [[-4900, -3288], [-5600, -3290], [-6250, -3430], [-6350, -3600], [-5650, -3690], [-4900, -3700]],
  // the tip of Yelagin island north of the data
  [[-4900, 4582], [-5150, 4630], [-5250, 4720], [-5050, 4830], [-4650, 4860], [-4307, 4760], [-4307, 4700], [-4900, 4700]],
];
/** Rivers outside the data as centre lines with a width (E). */
const RIVERS = [
  // the Neva upstream, from the south-east corner of the data towards Rybatskoye and on to the east
  { w: 470, pts: [[6000, -3673], [6800, -4300], [7600, -5300], [8300, -6500], [9000, -7700], [9800, -9200], [10400, -10600], [11200, -11800], [12600, -12600], [14500, -13100], [17000, -13300], [20000, -13800], [26000, -15000], [40000, -16500]] },
  // the Bolshaya Nevka north of Kamenny and Yelagin islands, into the bay
  { w: 210, pts: [[260, 4700], [0, 4860], [-900, 4880], [-1700, 4860], [-2600, 4850], [-3300, 4880], [-3900, 4960], [-4300, 5100]] },
  // the Okhta, east of the data
  { w: 60, pts: [[6200, 2833], [6900, 3020], [7600, 3420], [8300, 3700], [9100, 4300], [9800, 5100]] },
];

/** City districts beyond the data (E): centre and radius of the housing estates, metres. */
const DISTRICTS = [
  { e: 2500, n: 9000, r: 6000, tall: 0.25 }, // Vyborgsky, Kalininsky
  { e: -3000, n: 8800, r: 4200, tall: 0.45 }, // Primorsky (Komendantsky)
  { e: 10500, n: 2000, r: 4800, tall: 0.3 }, // Krasnogvardeisky, Rzhevka
  { e: 11000, n: -6000, r: 4800, tall: 0.3 }, // Nevsky district, Rybatskoye
  { e: 2000, n: -10500, r: 6000, tall: 0.25 }, // Moskovsky, Kupchino
  { e: -4500, n: -11000, r: 4200, tall: 0.2 }, // Kirovsky, Krasnoselsky shore
  { e: -12500, n: 7600, r: 2500, tall: 0.5 }, // Lakhta, Olgino
];

/** The Lakhta Center (life.md 10.2, landmarks.md 2). */
export const LAKHTA = { e: -7697, n: 5351, h: 462 };

/**
 * Point-in-polygon (even-odd) for a list of [e, n] points.
 * @param {number} x @param {number} y @param {number[][]} poly
 */
export function inPolygon(x, y, poly) {
  let inside = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const xi = poly[i][0];
    const yi = poly[i][1];
    const xj = poly[j][0];
    const yj = poly[j][1];
    if (yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) inside = !inside;
  }
  return inside;
}

/** Distance from a point to a polyline. */
function polylineDistance(x, y, pts) {
  let best = Infinity;
  for (let k = 0; k + 1 < pts.length; k++) {
    const ax = pts[k][0];
    const ay = pts[k][1];
    const dx = pts[k + 1][0] - ax;
    const dy = pts[k + 1][1] - ay;
    const L2 = dx * dx + dy * dy;
    let t = L2 > 0 ? ((x - ax) * dx + (y - ay) * dy) / L2 : 0;
    t = t < 0 ? 0 : t > 1 ? 1 : t;
    const d = Math.hypot(x - ax - t * dx, y - ay - t * dy);
    if (d < best) best = d;
  }
  return best;
}

/** Distance from a point outside a rectangle to it (0 inside). */
function rectDistance(x, y, r) {
  const dx = Math.max(r.minE - x, 0, x - r.maxE);
  const dy = Math.max(r.minN - y, 0, y - r.maxN);
  return Math.hypot(dx, dy);
}

/**
 * Water edges of the data: runs of water along each side of the overview, from a ground map.
 * @param {(e: number, n: number) => number} ground 2 = water
 * @param {{minE: number, minN: number, maxE: number, maxN: number}} rect
 * @param {number} [step] sampling step, metres
 * @returns {{side: string, a: number, b: number}[]} `a..b` along the side (e for north/south, n for west/east)
 */
export function edgeRuns(ground, rect, step = 5) {
  const out = [];
  const inset = 2;
  const sides = [
    { side: 'north', from: rect.minE, to: rect.maxE, at: (t) => [t, rect.maxN - inset] },
    { side: 'south', from: rect.minE, to: rect.maxE, at: (t) => [t, rect.minN + inset] },
    { side: 'west', from: rect.minN, to: rect.maxN, at: (t) => [rect.minE + inset, t] },
    { side: 'east', from: rect.minN, to: rect.maxN, at: (t) => [rect.maxE - inset, t] },
  ];
  for (const s of sides) {
    let start = null;
    for (let t = s.from; t <= s.to + 1e-6; t += step) {
      const [e, n] = s.at(t);
      const w = ground(e, n) === 2;
      if (w && start === null) start = t;
      if ((!w || t + step > s.to) && start !== null) {
        const end = w ? t : t - step;
        if (end - start >= 30) out.push({ side: s.side, a: start, b: end });
        start = null;
      }
    }
  }
  return out;
}

/**
 * Water at a planar point beyond the data, 0 or 1.
 * @param {number} e @param {number} n
 * @param {{side: string, a: number, b: number}[]} runs water edges of the data (short continuations)
 * @param {{minE: number, minN: number, maxE: number, maxN: number}} rect
 */
export function outerWater(e, n, runs, rect) {
  for (const land of LANDS) if (inPolygon(e, n, land)) return 0;
  if (inPolygon(e, n, GULF)) return 1;
  for (const r of RIVERS) if (polylineDistance(e, n, r.pts) < r.w / 2) return 1;
  // every other channel that leaves the data runs on for a few hundred metres and ends in a rounded pool
  for (const run of runs) if (stubWater(e, n, run, rect)) return 1;
  return 0;
}

/** How much city stands at a planar point beyond the data, 0..1 (the housing estates). */
export function cityAmount(e, n, rect) {
  let c = 0;
  for (const d of DISTRICTS) {
    const r = Math.hypot(e - d.e, n - d.n) / d.r;
    c = Math.max(c, 1 - smooth(0.55, 1.0, r));
  }
  // the old city continues for a while past the edge of the data whatever the districts say
  const edge = rectDistance(e, n, rect);
  c = Math.max(c, 1 - smooth(600, 2600, edge));
  return c;
}

function smooth(a, b, x) {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
}

/**
 * Height of the land beyond the data, metres above the water... of the world: y of the far ground. 0.15 (the
 * kerb height, the level of the city) at the edge of the data, then a slow rise: Pulkovo heights in the south,
 * the Pargolovo hills in the north, flat along the bay (E).
 * @param {number} e @param {number} n
 * @param {{minE: number, minN: number, maxE: number, maxN: number}} rect
 * @param {number} [base] height at the edge of the data
 */
export function outerHeight(e, n, rect, base = 0.15) {
  const d = rectDistance(e, n, rect);
  if (d <= 0) return base;
  let h = 6 * smooth(400, 6000, d);
  // Pulkovo heights: a ridge about 14 km south of the centre, 60-70 m
  h += 62 * Math.exp(-(((n + 14500) / 2600) ** 2)) * smooth(-14000, -2000, e) * (1 - smooth(9000, 16000, e));
  // Pargolovo and the Toksovo upland to the north
  h += 45 * smooth(11000, 20000, n) * (0.6 + 0.4 * Math.sin(e / 2300));
  // flat along the bay: the shore plain of the gulf in the west
  h *= 1 - 0.85 * smooth(-4000, -9000, e);
  return base + h;
}

/** Fill a polygon into a raster (even-odd, texel centres) with `value`. */
function fillPolygon(raster, size, bounds, poly, value) {
  const px = (bounds.maxE - bounds.minE) / size;
  const xs = [];
  for (let y = 0; y < size; y++) {
    const n = bounds.maxN - (y + 0.5) * px;
    xs.length = 0;
    for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
      const yi = poly[i][1];
      const yj = poly[j][1];
      if (yi > n !== yj > n) xs.push(poly[i][0] + ((poly[j][0] - poly[i][0]) * (n - yi)) / (yj - yi));
    }
    if (xs.length < 2) continue;
    xs.sort((a, b) => a - b);
    for (let k = 0; k + 1 < xs.length; k += 2) {
      const x0 = Math.max(0, Math.ceil((xs[k] - bounds.minE) / px - 0.5));
      const x1 = Math.min(size - 1, Math.floor((xs[k + 1] - bounds.minE) / px - 0.5));
      for (let x = x0; x <= x1; x++) raster[y * size + x] = value;
    }
  }
}

/** Visit the texels of a raster inside a planar box: fn(index, e, n). */
function eachTexel(size, bounds, minE, minN, maxE, maxN, fn) {
  const px = (bounds.maxE - bounds.minE) / size;
  const x0 = Math.max(0, Math.floor((minE - bounds.minE) / px));
  const x1 = Math.min(size - 1, Math.ceil((maxE - bounds.minE) / px));
  const y0 = Math.max(0, Math.floor((bounds.maxN - maxN) / px));
  const y1 = Math.min(size - 1, Math.ceil((bounds.maxN - minN) / px));
  for (let y = y0; y <= y1; y++) {
    for (let x = x0; x <= x1; x++) fn(y * size + x, bounds.minE + (x + 0.5) * px, bounds.maxN - (y + 0.5) * px);
  }
}

/**
 * Water beyond the data as a raster of 0 / 1 at texel centres (row 0 = north): the same answer as
 * `outerWater` at every texel centre, made by filling polygons instead of testing every texel.
 */
export function waterRaster(size, bounds, runs, rect) {
  const raster = new Uint8Array(size * size);
  fillPolygon(raster, size, bounds, GULF, 1);
  for (const r of RIVERS) {
    const hw = r.w / 2;
    for (let k = 0; k + 1 < r.pts.length; k++) {
      const [ax, ay] = r.pts[k];
      const [bx, by] = r.pts[k + 1];
      const seg = [r.pts[k], r.pts[k + 1]];
      eachTexel(size, bounds, Math.min(ax, bx) - hw, Math.min(ay, by) - hw, Math.max(ax, bx) + hw, Math.max(ay, by) + hw, (i, e, n) => {
        if (!raster[i] && polylineDistance(e, n, seg) < hw) raster[i] = 1;
      });
    }
  }
  for (const run of runs) {
    const w = run.b - run.a;
    const len = Math.min(700, 150 + w * 1.5);
    let box;
    if (run.side === 'north') box = [run.a, rect.maxN - 60, run.b, rect.maxN + len];
    else if (run.side === 'south') box = [run.a, rect.minN - len, run.b, rect.minN + 60];
    else if (run.side === 'west') box = [rect.minE - len, run.a, rect.minE + 60, run.b];
    else box = [rect.maxE - 60, run.a, rect.maxE + len, run.b];
    eachTexel(size, bounds, box[0], box[1], box[2], box[3], (i, e, n) => {
      if (!raster[i] && stubWater(e, n, run, rect)) raster[i] = 1;
    });
  }
  for (const land of LANDS) fillPolygon(raster, size, bounds, land, 0);
  return raster;
}

/** The short continuation of a channel that leaves the data (see `outerWater`). */
function stubWater(e, n, run, rect) {
  const w = run.b - run.a;
  const len = Math.min(700, 150 + w * 1.5);
  const mid = (run.a + run.b) / 2;
  let along;
  let across;
  if (run.side === 'north') {
    along = n - rect.maxN;
    across = e - mid;
  } else if (run.side === 'south') {
    along = rect.minN - n;
    across = e - mid;
  } else if (run.side === 'west') {
    along = rect.minE - e;
    across = n - mid;
  } else {
    along = e - rect.maxE;
    across = n - mid;
  }
  if (along < -50 || along > len) return false;
  const taper = 1 - Math.max(0, along - (len - w / 2)) / (w / 2);
  return Math.abs(across) <= (w / 2) * Math.sqrt(Math.max(0, taper));
}

/**
 * @typedef {Object} OuterOptions
 * @property {{minE: number, minN: number, maxE: number, maxN: number}} rect the data rectangle (manifest.overview)
 * @property {number} [size] texture size, texels (default 1024)
 * @property {number} [half] half size of the mapped square, metres (default 32000)
 * @property {{side: string, a: number, b: number}[]} [runs] water edges of the data
 * @property {number} [towers] density of the housing towers, 0..1 (0: none)
 */

/**
 * @typedef {Object} OuterResult
 * @property {Uint8Array} map RGBA texels, row 0 = north
 * @property {number} size
 * @property {{minE: number, minN: number, maxE: number, maxN: number}} bounds planar bounds of the map
 * @property {import('../geom/meshbuf.js').MeshData|null} mesh towers and the Lakhta Center, planar origin
 * @property {number} towers number of towers
 */

/**
 * The map and the buildings of the world beyond the data.
 * @param {OuterOptions} opts
 * @returns {OuterResult}
 */
export function outerMap(opts) {
  const rect = opts.rect;
  const size = opts.size || 1024;
  const half = opts.half || 32000;
  const runs = opts.runs || [];
  const ce = (rect.minE + rect.maxE) / 2;
  const cn = (rect.minN + rect.maxN) / 2;
  const bounds = { minE: ce - half, maxE: ce + half, minN: cn - half, maxN: cn + half };
  const px = (2 * half) / size;
  const map = new Uint8Array(size * size * 4);
  // water at twice the resolution, then 2 x 2 samples per texel
  const fine = waterRaster(size * 2, bounds, runs, rect);
  const water = new Float32Array(size * size);
  const S2 = size * 2;
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const o = 2 * y * S2 + 2 * x;
      water[y * size + x] = (fine[o] + fine[o + 1] + fine[o + S2] + fine[o + S2 + 1]) / 4;
    }
  }
  const open = openness(water, size, Math.max(1, Math.round(900 / px)));
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const k = y * size + x;
      const e = bounds.minE + (x + 0.5) * px;
      const n = bounds.maxN - (y + 0.5) * px;
      map[k * 4] = Math.round(water[k] * 255);
      map[k * 4 + 1] = Math.round(open[k] * 255);
      map[k * 4 + 2] = Math.round(cityAmount(e, n, rect) * 255);
      map[k * 4 + 3] = 255;
    }
  }
  const built = buildOuterMesh(rect, runs, opts.towers === undefined ? 1 : opts.towers);
  return { map, size, bounds, mesh: built.mesh, towers: built.towers };
}

/** Openness of water texels: how far the open water reaches around, 0 narrow .. 1 open bay. */
function openness(water, size, r) {
  const out = new Float32Array(size * size);
  // a cheap separable box blur of the water coverage, twice
  const tmp = new Float32Array(size * size);
  const blur = (src, dst, horizontal) => {
    for (let a = 0; a < size; a++) {
      let sum = 0;
      for (let b = -r; b <= r; b++) {
        const bb = Math.min(size - 1, Math.max(0, b));
        sum += horizontal ? src[a * size + bb] : src[bb * size + a];
      }
      for (let b = 0; b < size; b++) {
        if (horizontal) dst[a * size + b] = sum / (2 * r + 1);
        else dst[b * size + a] = sum / (2 * r + 1);
        const add = Math.min(size - 1, b + r + 1);
        const sub = Math.max(0, b - r);
        sum += horizontal ? src[a * size + add] - src[a * size + sub] : src[add * size + a] - src[sub * size + a];
      }
    }
  };
  blur(water, tmp, true);
  blur(tmp, out, false);
  for (let k = 0; k < out.length; k++) out[k] = smooth(0.55, 0.95, out[k]);
  return out;
}

const q8 = (v) => {
  const r = Math.round(v * 127);
  return r < -127 ? -127 : r > 127 ? 127 : r;
};
const lin = (hex) => {
  const v = parseInt(hex.slice(1), 16);
  return [srgbToLinearByte((v >> 16) & 255), srgbToLinearByte((v >> 8) & 255), srgbToLinearByte(v & 255)];
};
/** Panel and brick colours of the Soviet estates (architecture.md 5.5, `panel*`, `silicate`). */
const TOWER_WALLS = ['#bebdb6', '#cfc6b2', '#d8cf9e', '#afc3cf', '#b4c8b5', '#cfcdc5', '#b9b6ad', '#d6bfb3', '#e6e5e0', '#8e9196'].map(lin);
const TOWER_ROOF = lin('#4a4b4c');

function put(mb, v, x, y, z, nx, ny, nz, c, u, s, kind, lv, seed, flags) {
  const a = mb.a;
  a.position[v * 3] = x;
  a.position[v * 3 + 1] = y;
  a.position[v * 3 + 2] = z;
  a.normal[v * 3] = q8(nx);
  a.normal[v * 3 + 1] = q8(ny);
  a.normal[v * 3 + 2] = q8(nz);
  a.color[v * 3] = c[0];
  a.color[v * 3 + 1] = c[1];
  a.color[v * 3 + 2] = c[2];
  a.uv[v * 2] = u;
  a.uv[v * 2 + 1] = s;
  a.aFar[v * 4] = kind;
  a.aFar[v * 4 + 1] = lv;
  a.aFar[v * 4 + 2] = seed;
  a.aFar[v * 4 + 3] = flags;
}

/**
 * A box tower: footprint centre (e, n) planar, length L, depth D, height H, rotation `rot` (radians).
 * World coordinates: x = e, z = -n.
 */
function tower(mb, e, n, L, D, H, base, rot, storey, c, seed, flags, kind = KIND_WALL) {
  const cs = Math.cos(rot);
  const sn = Math.sin(rot);
  const corners = [
    [-L / 2, -D / 2],
    [L / 2, -D / 2],
    [L / 2, D / 2],
    [-L / 2, D / 2],
  ].map(([a, b]) => [e + a * cs - b * sn, n + a * sn + b * cs]);
  const lv = Math.min(255, Math.round(H / storey));
  let along = 0;
  for (let k = 0; k < 4; k++) {
    const [ax, ay] = corners[k];
    const [bx, by] = corners[(k + 1) % 4];
    const len = Math.hypot(bx - ax, by - ay);
    const nx = (by - ay) / len;
    const ny = -(bx - ax) / len;
    const v = mb.vertices(4);
    const s0 = (base - Math.max(base, 0)) / storey;
    put(mb, v, ax, base, -ay, nx, 0, -ny, c, along, s0, kind, lv, seed, flags);
    put(mb, v + 1, bx, base, -by, nx, 0, -ny, c, along + len, s0, kind, lv, seed, flags);
    put(mb, v + 2, bx, H, -by, nx, 0, -ny, c, along + len, H / storey, kind, lv, seed, flags);
    put(mb, v + 3, ax, H, -ay, nx, 0, -ny, c, along, H / storey, kind, lv, seed, flags);
    mb.tri(v, v + 1, v + 2);
    mb.tri(v, v + 2, v + 3);
    along += len;
  }
  const v = mb.vertices(4);
  for (let k = 0; k < 4; k++) put(mb, v + k, corners[k][0], H, -corners[k][1], 0, 1, 0, TOWER_ROOF, 0, -1, KIND_ROOF, lv, seed, flags);
  mb.tri(v, v + 1, v + 2);
  mb.tri(v, v + 2, v + 3);
}

/** The Lakhta Center: a five-sided glass needle that twists by 90 degrees as it tapers to a point. */
function lakhta(mb, base) {
  const { e, n, h } = LAKHTA;
  const sides = 5;
  const rings = 24;
  const r0 = 40;
  const c = lin('#9fb6c8');
  const seed = 77;
  const pts = [];
  for (let k = 0; k <= rings; k++) {
    const t = k / rings;
    const y = base + t * (h - base);
    // tapers slowly, then fast into the spire above the last floor (about 360 m)
    const r = t < 0.78 ? r0 * (1 - 0.55 * t) : r0 * 0.571 * Math.max(0.02, (1 - t) / 0.22);
    const twist = t * Math.PI / 2;
    const ring = [];
    for (let s = 0; s < sides; s++) {
      const a = twist + (s / sides) * Math.PI * 2;
      ring.push([e + Math.cos(a) * r, n + Math.sin(a) * r, y]);
    }
    pts.push(ring);
  }
  for (let k = 0; k < rings; k++) {
    for (let s = 0; s < sides; s++) {
      const a = pts[k][s];
      const b = pts[k][(s + 1) % sides];
      const cc = pts[k + 1][(s + 1) % sides];
      const d = pts[k + 1][s];
      // world positions
      const P = [a, b, cc, d].map((p) => [p[0], p[2], -p[1]]);
      const ux = P[1][0] - P[0][0], uy = P[1][1] - P[0][1], uz = P[1][2] - P[0][2];
      const wx = P[3][0] - P[0][0], wy = P[3][1] - P[0][1], wz = P[3][2] - P[0][2];
      let nx = uy * wz - uz * wy;
      let ny = uz * wx - ux * wz;
      let nz = ux * wy - uy * wx;
      const L = Math.hypot(nx, ny, nz) || 1;
      nx /= L;
      ny /= L;
      nz /= L;
      const v = mb.vertices(4);
      const st = 4.2;
      for (let q = 0; q < 4; q++) put(mb, v + q, P[q][0], P[q][1], P[q][2], nx, ny, nz, c, (s + (q === 1 || q === 2 ? 1 : 0)) * 20, (P[q][1] - base) / st, KIND_GLASS, 87, seed, FLAG_MODERN | FLAG_LANDMARK);
      // counter-clockwise from outside: a, b, c, d go round the ring counter-clockwise seen from above
      mb.tri(v, v + 2, v + 1);
      mb.tri(v, v + 3, v + 2);
    }
  }
}

/**
 * Towers of the housing estates beyond the data and the Lakhta Center, in planar-origin world coordinates.
 * @param {{minE: number, minN: number, maxE: number, maxN: number}} rect
 * @param {Object[]} runs
 * @param {number} density 0..1
 */
export function buildOuterMesh(rect, runs, density) {
  const mb = new MeshBuf(FAR_LAYOUT, 4096);
  let towers = 0;
  if (density > 0) {
    // one candidate per cell of a 260 m grid, kept by the amount of city there
    const cell = 260;
    const reach = 17000;
    for (let gy = Math.floor((rect.minN - reach) / cell); gy <= Math.ceil((rect.maxN + reach) / cell); gy++) {
      for (let gx = Math.floor((rect.minE - reach) / cell); gx <= Math.ceil((rect.maxE + reach) / cell); gx++) {
        const r = new Rng(seedFrom('outer-tower', gx, gy));
        const e = (gx + 0.15 + 0.7 * r.next()) * cell;
        const n = (gy + 0.15 + 0.7 * r.next()) * cell;
        if (rectDistance(e, n, rect) < 350) continue;
        const city = cityAmount(e, n, rect);
        if (r.next() > city * 0.9 * density) continue;
        // keep off the water and its banks
        let wet = false;
        for (const [de, dn] of [[0, 0], [60, 0], [-60, 0], [0, 60], [0, -60], [110, 110], [-110, -110]]) {
          if (outerWater(e + de, n + dn, runs, rect)) {
            wet = true;
            break;
          }
        }
        if (wet) continue;
        const base = outerHeight(e, n, rect) - 1.5;
        let district = DISTRICTS[0];
        let best = Infinity;
        for (const d of DISTRICTS) {
          const dd = Math.hypot(e - d.e, n - d.n) / d.r;
          if (dd < best) {
            best = dd;
            district = d;
          }
        }
        const tall = r.next() < district.tall;
        const slab = !tall && r.next() < 0.6;
        const storeys = tall ? r.int(16, 25) : slab ? (r.next() < 0.5 ? 9 : 12) : r.int(5, 14);
        const storey = 2.8;
        const H = base + 1.5 + storeys * storey + 1.2;
        const L = slab ? r.int(60, 150) : tall ? r.int(20, 30) : r.int(14, 36);
        const D = slab ? 12 + r.int(0, 2) : tall ? r.int(16, 24) : r.int(12, 16);
        // estates follow the street grid of their district: a few orientations, not random
        const rot = (Math.floor(r.next() * 3) * Math.PI) / 2 + seedFrom('grid', Math.floor(e / 1500), Math.floor(n / 1500)) % 7 * 0.11;
        const c = TOWER_WALLS[r.int(0, TOWER_WALLS.length - 1)];
        tower(mb, e, n, L, D, H, base, rot, storey, c, seedFrom('tower', gx, gy) & 255, tall ? FLAG_MODERN : FLAG_SOVIET);
        towers++;
        // a second slab in the same yard
        if (slab && r.next() < 0.5) {
          const off = D + 22 + r.int(0, 20);
          const e2 = e - Math.sin(rot) * off;
          const n2 = n + Math.cos(rot) * off;
          if (!outerWater(e2, n2, runs, rect)) {
            tower(mb, e2, n2, L, D, H, base, rot, storey, TOWER_WALLS[r.int(0, TOWER_WALLS.length - 1)], (seedFrom('tower2', gx, gy) & 255), FLAG_SOVIET);
            towers++;
          }
        }
      }
    }
  }
  lakhta(mb, outerHeight(LAKHTA.e, LAKHTA.n, rect) - 2);
  return { mesh: mb.finish(), towers };
}
