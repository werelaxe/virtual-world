/**
 * Lamps, lights, anchors and overhead wires of one tile (docs/style/street.md 6.2-6.6). Pure and DOM-free: runs in
 * the `lamps.tile` worker task and in the tests.
 *
 * - Every `lamp` prop gets the type of the catalogue the table of street.md 6.3 gives for its street tier and
 *   place (first match wins): the torchères of the Field of Mars, garden lanterns (one type per garden), wall
 *   brackets, pedestrian-street lanterns, the Nevsky twin post, crook posts on the squares and the Neva
 *   embankments, wire poles with a lamp on the trolleybus and tram streets, modern masts, cable-hung pendants
 *   across the narrow streets (anchored on the facades of both sides through src/world/facade/zones.js), Soviet
 *   concrete masts in the Soviet districts. Lamps on bridge decks are left to the bridges layer; the lanterns it
 *   draws on the bridge railings (bridges/types.js `lamp`, `lampPitch`) only get their light from here.
 *   Tier A stations also carry a festive light string (`WIRE.GARLAND`), shown in its season by the wires.
 * - Courtyards get one bare flood over the stair doors (tier D).
 * - Span wires cross the street every 25-35 m where trolleybus or tram contact wires run (the wire lines come
 *   from the navigation data, `opts.wires`): from a pole (a lamp pole of the street, moved opposite its partner
 *   when it was synthesised, or a plain wire pole) or an anchor plate on a facade, down to just above the
 *   contact wires, with a dropper to each wire.
 * - Roof-to-roof data cables cross the streets at the density of street.md 2.2.
 * - Every lamp gives one light (its heads merged) with the free distance in `RAYS` directions, so that its pool
 *   stops at the walls of the houses and the courtyards stay dark. The houses of the neighbouring tiles come in
 *   on the main thread: `border` lists this tile's edges they can reach, `clipRays` shortens the rays.
 *
 * Coordinates: plan metres inside the tile (x east, y north from the south-west corner) while working; the
 * outputs are WORLD metres (x east, y up, z south) so that the main thread uses them as they are.
 */
import {
  TYPE,
  TYPES,
  LIGHT,
  FLAG,
  LAMP_STRIDE,
  LIGHT_STRIDE,
  RAYS,
  SPAN_STRIDE,
  WALL_MOUNT_HEIGHT,
  FLOOD_HEIGHT,
  CABLE_ANCHOR,
  CABLE_SAG,
} from './catalog.js';
import { WIRE, PAIR_SPACING, SPAN_ABOVE } from '../wires/kinds.js';
import { hashFloat } from '../../core/rng.js';
import { tileWells } from '../roads/wells.js';
import { bridgeDeckHeight } from '../../core/geo.js';
import { bridgeStyle } from '../bridges/types.js';
import { drawDeck } from '../bridges/draw.js';
import { HEADS as BRIDGE_HEADS, FILL as BRIDGE_FILL, lampStations } from '../bridges/leaf.js';

const PAVE = 0.15;
/**
 * Floats per record of `TilePlacement.posts`: prop `x, z`, post `x, z` (world metres), `partner` (1 for a post
 * added without a prop by `_pairs`, else 0) and the compass yaw of that partner lamp (radians; 0 for the others).
 */
export const POST_STRIDE = 6;
const DEG = Math.PI / 180;
const TAU = Math.PI * 2;

/* ------------------------------------------------------------------------------------------------ tiers */

const norm = (s) =>
  String(s || '')
    .toLowerCase()
    .replace(/ё/g, 'е')
    .replace(/\s+/g, ' ')
    .trim();

/** Tier A names (street.md 2.1; the same list as the signage). */
export const TIER_A_NAMES = new Set(
  [
    'Невский проспект', 'Дворцовая площадь', 'Дворцовый проезд', 'Дворцовая набережная', 'Адмиралтейская набережная',
    'Английская набережная', 'Университетская набережная', 'Адмиралтейский проспект', 'Большая Морская улица',
    'Малая Морская улица', 'Большая Конюшенная улица', 'Малая Конюшенная улица', 'Малая Садовая улица', 'Михайловская улица',
    'Итальянская улица', 'площадь Искусств', 'Инженерная улица', 'Исаакиевская площадь', 'Сенатская площадь',
    'площадь Островского', 'улица Зодчего Росси', 'Казанская площадь', 'Миллионная улица', 'Биржевая площадь',
    'Соляной переулок', 'набережная канала Грибоедова', 'Конногвардейский бульвар',
  ].map(norm),
);
/** Tier A places that get crook posts (street.md 6.3: squares, Neva embankments, two named streets). */
const CROOK_NAMES = new Set(
  [
    'Дворцовая набережная', 'Адмиралтейская набережная', 'Английская набережная', 'Университетская набережная',
    'Адмиралтейский проспект', 'Дворцовый проезд',
  ].map(norm),
);
/**
 * Places where photographs show historic black posts though the tier of the street gives masts: planar centre and
 * radius, the type, `street` (only the lamps of that street), `d` a bearing for all of them (degrees; default: the
 * prop's own). Street lamps only: a garden inside the circle keeps its lanterns.
 */
export const HISTORIC_POSTS = [
  // the forecourt of the Mariinsky Palace: twin posts, their arms along the front (photographs of 2012-2024)
  { e: -374, n: -869, r: 40, type: TYPE.NEVSKY, d: 65.4 },
  // before the Nakhimov School and the Aurora: crook posts on both kerbs (KartaView 2016, 2018)
  { e: 1165, n: 1845, r: 135, type: TYPE.CROOK, street: norm('Петроградская набережная') },
];

/**
 * Light in the middle of squares that no post reaches. The deck of the Blue Bridge (97 m wide) is the southern half of
 * St Isaac's Square: the map has no lamp on it, the bake sets none on a deck (`tools/vw/synth.py`), and the crook posts
 * of its edges reach 40 m, so 90 x 50 m of asphalt before the Mariinsky Palace lay almost black, and the roadway between
 * it and the monument of Nicholas I with it. Photographs of autumn evenings (Wikimedia Commons, 2005-2024) show the
 * square evenly lit from the high lamps round it, with no post in the middle: sources without a lamp of their own, as
 * over the wide bridges (`FILL` of bridges/leaf.js). Planar places, height `h`, reach `R` and intensity `I` are
 * estimates: a third to a half of what the asphalt under a post gets.
 */
export const SQUARE_LIGHTS = [
  { e: -429, n: -849, h: 12, R: 42, I: 150 },
  { e: -403, n: -838, h: 12, R: 42, I: 150 },
  { e: -376, n: -827, h: 12, R: 42, I: 150 },
  { e: -386, n: -803, h: 12, R: 42, I: 120 },
  { e: -402, n: -786, h: 12, R: 42, I: 120 },
  // Palace Square: its posts stand along the edges, 60-130 m from the middle, and the light of the washed walls (landmark/frontLight.js)
  // reaches 40 m, so the setts were 67 : 1 under the palace, where photographs have 3.3-18 : 1 (life.md 10.3). What the palace, the
  // General Staff and the beams on the column throw over the whole square is drawn as high, wide sources with no pool of their own [E]
  ...[[-120, -30], [-75, 15], [-70, -60], [-30, 50], [-15, -60], [40, -55], [42, 15], [25, 80], [90, -20], [90, 45]].map(([e, n]) => ({ e, n, h: 38, R: 100, I: 470 })),
];

/** The entry of `HISTORIC_POSTS` for a street lamp at planar `(e, n)` that belongs to the street `name`. */
export function historicPost(e, n, name) {
  return HISTORIC_POSTS.find((h) => (e - h.e) ** 2 + (n - h.n) ** 2 < h.r * h.r && (!h.street || h.street === name)) || null;
}

/** Planar east of площадь Восстания: Nevsky is tier A west of it. */
const VOSSTANIYA_E = 2470;
const MAIN = new Set(['primary', 'secondary', 'trunk', 'primary_link', 'secondary_link', 'trunk_link', 'motorway', 'motorway_link']);
const ORDINARY = new Set(['tertiary', 'tertiary_link', 'residential', 'unclassified', 'road']);
const LANE = new Set(['service', 'living_street', 'track']);
const FOOT = new Set(['footway', 'path', 'pedestrian', 'steps', 'cycleway']);
const SOVIET = new Set(['khrushchev', 'soviet_modernism', 'contemporary']);

/**
 * Tier of a way (street.md 2.1), without the Soviet-district test.
 * @param {{k: string, n?: string, ln?: number, tn?: number}} way
 * @param {number} e planar east of the place (Nevsky's two halves)
 * @returns {'A'|'B'|'C'|'D'|'P'}
 */
export function wayTier(way, e) {
  const n = norm(way.n);
  if (n && TIER_A_NAMES.has(n) && !(n === 'невский проспект' && e > VOSSTANIYA_E)) return 'A';
  if (way.tn || LANE.has(way.k)) return 'D';
  if (MAIN.has(way.k) || (way.ln || 0) >= 4) return 'B';
  if (ORDINARY.has(way.k)) return 'C';
  if (FOOT.has(way.k)) return 'P';
  return 'C';
}

/* -------------------------------------------------------------------------------------------- geometry */

/** Even-odd point in polygon (array of flat rings in metres). */
function inPoly(rings, x, y) {
  let inside = false;
  for (const r of rings) {
    const n = r.length / 2;
    for (let i = 0, j = n - 1; i < n; j = i++) {
      const xi = r[i * 2];
      const yi = r[i * 2 + 1];
      const xj = r[j * 2];
      const yj = r[j * 2 + 1];
      if (yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi + 1e-12) + xi) inside = !inside;
    }
  }
  return inside;
}

/** Polygons of the data (centimetre rings) as metre rings with a bounding box. */
function polysOf(list, get) {
  const out = [];
  for (const item of list || []) {
    const poly = get(item);
    if (!Array.isArray(poly) || !poly.length) continue;
    const rings = poly.map((r) => Float64Array.from(r, (v) => v / 100));
    let x0 = Infinity;
    let y0 = Infinity;
    let x1 = -Infinity;
    let y1 = -Infinity;
    const o = rings[0];
    for (let k = 0; k < o.length; k += 2) {
      x0 = Math.min(x0, o[k]);
      x1 = Math.max(x1, o[k]);
      y0 = Math.min(y0, o[k + 1]);
      y1 = Math.max(y1, o[k + 1]);
    }
    out.push({ rings, x0, y0, x1, y1, item });
  }
  return out;
}

/** Height of the deck of a BridgePiece above its ends at a planar point. */
function deckRise(b, e, n) {
  if (!b || !b.ax || b.ax.length < 4) return 0;
  return bridgeDeckHeight({ ax: b.ax, L: b.L, rise: b.rise || 0, ramp: b.ramp > 0 ? b.ramp : 0.5 }, e, n, 0);
}

function inAny(polys, x, y) {
  for (const p of polys) {
    if (x < p.x0 || x > p.x1 || y < p.y0 || y > p.y1) continue;
    if (inPoly(p.rings, x, y)) return p;
  }
  return null;
}

/** Point in a flat planar ring (no bbox). */
function inRing(ring, x, y) {
  return inPoly([ring], x, y);
}

/**
 * Edges of the building footprints of a tile in a uniform grid, for the light rays and the cable checks.
 * @returns {{ax: Float64Array, ay: Float64Array, bx: Float64Array, by: Float64Array, h: Float32Array, n: number,
 *   x0: number, y0: number, cell: number, cols: number, rows: number, start: Uint32Array, items: Uint32Array}}
 */
export function buildingEdges(tile, isReplaced) {
  const ax = [];
  const ay = [];
  const bx = [];
  const by = [];
  const hh = [];
  for (const b of tile.buildings || []) {
    if (!b || !Array.isArray(b.p) || (b.h || 0) < 2.5) continue;
    if (isReplaced && isReplaced(b.id)) continue;
    for (const ring of b.p) {
      const n = ring.length / 2;
      for (let i = 0; i < n; i++) {
        const j = (i + 1) % n;
        ax.push(ring[i * 2] / 100);
        ay.push(ring[i * 2 + 1] / 100);
        bx.push(ring[j * 2] / 100);
        by.push(ring[j * 2 + 1] / 100);
        hh.push(b.h);
      }
    }
  }
  const n = ax.length;
  const cell = 20;
  let x0 = Infinity;
  let y0 = Infinity;
  let x1 = -Infinity;
  let y1 = -Infinity;
  for (let k = 0; k < n; k++) {
    x0 = Math.min(x0, ax[k], bx[k]);
    x1 = Math.max(x1, ax[k], bx[k]);
    y0 = Math.min(y0, ay[k], by[k]);
    y1 = Math.max(y1, ay[k], by[k]);
  }
  if (!n) {
    x0 = y0 = 0;
    x1 = y1 = 1;
  }
  const cols = Math.max(1, Math.ceil((x1 - x0) / cell + 1e-6));
  const rows = Math.max(1, Math.ceil((y1 - y0) / cell + 1e-6));
  const start = new Uint32Array(cols * rows + 1);
  const rng = new Int32Array(n * 4);
  for (let k = 0; k < n; k++) {
    const c0 = Math.min(cols - 1, Math.floor((Math.min(ax[k], bx[k]) - x0) / cell));
    const c1 = Math.min(cols - 1, Math.floor((Math.max(ax[k], bx[k]) - x0) / cell));
    const r0 = Math.min(rows - 1, Math.floor((Math.min(ay[k], by[k]) - y0) / cell));
    const r1 = Math.min(rows - 1, Math.floor((Math.max(ay[k], by[k]) - y0) / cell));
    rng[k * 4] = c0;
    rng[k * 4 + 1] = c1;
    rng[k * 4 + 2] = r0;
    rng[k * 4 + 3] = r1;
    for (let r = r0; r <= r1; r++) for (let c = c0; c <= c1; c++) start[r * cols + c + 1]++;
  }
  for (let c = 0; c < cols * rows; c++) start[c + 1] += start[c];
  const items = new Uint32Array(start[cols * rows]);
  const fill = start.slice(0, cols * rows);
  for (let k = 0; k < n; k++) {
    for (let r = rng[k * 4 + 2]; r <= rng[k * 4 + 3]; r++) {
      for (let c = rng[k * 4]; c <= rng[k * 4 + 1]; c++) items[fill[r * cols + c]++] = k;
    }
  }
  return {
    ax: Float64Array.from(ax),
    ay: Float64Array.from(ay),
    bx: Float64Array.from(bx),
    by: Float64Array.from(by),
    h: Float32Array.from(hh),
    n,
    x0,
    y0,
    cell,
    cols,
    rows,
    start,
    items,
  };
}

/** Indices of the edges whose cells touch the box (deduplicated through `stamp`). */
function edgesNear(E, x0, y0, x1, y1, out, stamp, mark) {
  out.length = 0;
  if (!E.n) return out;
  const c0 = Math.max(0, Math.floor((x0 - E.x0) / E.cell));
  const c1 = Math.min(E.cols - 1, Math.floor((x1 - E.x0) / E.cell));
  const r0 = Math.max(0, Math.floor((y0 - E.y0) / E.cell));
  const r1 = Math.min(E.rows - 1, Math.floor((y1 - E.y0) / E.cell));
  for (let r = r0; r <= r1; r++) {
    for (let c = c0; c <= c1; c++) {
      const cc = r * E.cols + c;
      for (let q = E.start[cc]; q < E.start[cc + 1]; q++) {
        const k = E.items[q];
        if (stamp[k] === mark) continue;
        stamp[k] = mark;
        out.push(k);
      }
    }
  }
  return out;
}

/** Distance along the ray `(px, py) + t (dx, dy)` to segment k of the edges, or Infinity. */
function rayEdge(E, k, px, py, dx, dy) {
  const ex = E.bx[k] - E.ax[k];
  const ey = E.by[k] - E.ay[k];
  const den = dx * ey - dy * ex;
  if (Math.abs(den) < 1e-12) return Infinity;
  const qx = E.ax[k] - px;
  const qy = E.ay[k] - py;
  const t = (qx * ey - qy * ex) / den;
  const s = (qx * dy - qy * dx) / den;
  if (t < 0 || s < 0 || s > 1) return Infinity;
  return t;
}

/**
 * Free distance from a light in `RAYS` compass directions (ray k at bearing `k / RAYS * 360°`), as bytes:
 * 255 = the full radius `R`.
 * @param {Object} E building edges (`buildingEdges`)
 * @param {number} x @param {number} y plan metres @param {number} R
 * @param {Uint8Array} out @param {number} o offset in `out`
 */
export function castRays(E, x, y, R, out, o, scratch) {
  const near = edgesNear(E, x - R, y - R, x + R, y + R, scratch.list, scratch.stamp, ++scratch.mark);
  for (let k = 0; k < RAYS; k++) {
    const a = (k / RAYS) * TAU;
    const dx = Math.sin(a);
    const dy = Math.cos(a);
    let t = R;
    for (let q = 0; q < near.length; q++) {
      const d = rayEdge(E, near[q], x, y, dx, dy);
      if (d < t) t = d;
    }
    out[o + k] = Math.max(0, Math.min(255, Math.round((t / R) * 255)));
  }
}

/** Metres round a tile in which the lights of a neighbour can reach its houses (the largest pool radius, plus). */
export const BORDER_REACH = 48;

/**
 * The building edges of a tile that the lights of its neighbours can reach: every edge that comes within
 * `BORDER_REACH` of the tile's border or lies beyond it (footprints are not clipped to their tile), in world
 * metres `ax, az, bx, bz`, followed by nothing else; with its bounding box. A light near a tile border casts its
 * rays against its own tile's houses in the worker (`castRays`); the main thread then shortens them against
 * these edges of the neighbours (`clipRays`), so that its pool stops at a house of the next tile too.
 * @param {Object} E building edges (`buildingEdges`) @param {number} T tile size
 * @param {number} ox @param {number} oz world position of the tile's south-west corner (x, z)
 * @returns {{e: Float32Array, x0: number, z0: number, x1: number, z1: number}}
 */
export function borderEdges(E, T, ox, oz) {
  const M = BORDER_REACH;
  const out = [];
  let x0 = Infinity;
  let z0 = Infinity;
  let x1 = -Infinity;
  let z1 = -Infinity;
  for (let k = 0; k < E.n; k++) {
    const ax = E.ax[k];
    const ay = E.ay[k];
    const bx = E.bx[k];
    const by = E.by[k];
    if (Math.min(ax, bx) > M && Math.max(ax, bx) < T - M && Math.min(ay, by) > M && Math.max(ay, by) < T - M) continue;
    const wax = ox + ax;
    const waz = oz - ay;
    const wbx = ox + bx;
    const wbz = oz - by;
    out.push(wax, waz, wbx, wbz);
    x0 = Math.min(x0, wax, wbx);
    x1 = Math.max(x1, wax, wbx);
    z0 = Math.min(z0, waz, wbz);
    z1 = Math.max(z1, waz, wbz);
  }
  return { e: Float32Array.from(out), x0, z0, x1, z1 };
}

/**
 * Shorten the rays of a set of lights (`LIGHT_STRIDE` records and their `RAYS` bytes, world metres) where they
 * meet one of the given edges first (`borderEdges` of a neighbouring tile). Only ever shortens.
 * @param {Float32Array} lights @param {Uint8Array} rays
 * @param {{e: Float32Array, x0: number, z0: number, x1: number, z1: number}} edges
 * @returns {number} rays shortened
 */
export function clipRays(lights, rays, edges) {
  const E = edges && edges.e;
  if (!E || !E.length || !lights || !rays) return 0;
  const n = lights.length / LIGHT_STRIDE;
  const near = [];
  let changed = 0;
  for (let k = 0; k < n; k++) {
    const o = k * LIGHT_STRIDE;
    const x = lights[o];
    const z = lights[o + 2];
    const R = lights[o + 3];
    if (!(R > 0) || x + R < edges.x0 || x - R > edges.x1 || z + R < edges.z0 || z - R > edges.z1) continue;
    near.length = 0;
    for (let q = 0; q < E.length; q += 4) {
      if (Math.max(E[q], E[q + 2]) < x - R || Math.min(E[q], E[q + 2]) > x + R) continue;
      if (Math.max(E[q + 1], E[q + 3]) < z - R || Math.min(E[q + 1], E[q + 3]) > z + R) continue;
      near.push(q);
    }
    if (!near.length) continue;
    for (let r = 0; r < RAYS; r++) {
      const a = (r / RAYS) * TAU;
      // compass bearing a: plan (sin a, cos a), world (sin a, -cos a)
      const dx = Math.sin(a);
      const dz = -Math.cos(a);
      const old = rays[k * RAYS + r];
      let t = (old / 255) * R;
      let hit = false;
      for (const q of near) {
        const ex = E[q + 2] - E[q];
        const ez = E[q + 3] - E[q + 1];
        const den = dx * ez - dz * ex;
        if (Math.abs(den) < 1e-12) continue;
        const qx = E[q] - x;
        const qz = E[q + 1] - z;
        const tt = (qx * ez - qz * ex) / den;
        const ss = (qx * dz - qz * dx) / den;
        if (tt < 0 || ss < 0 || ss > 1 || tt >= t) continue;
        t = tt;
        hit = true;
      }
      if (!hit) continue;
      const b = Math.max(0, Math.min(255, Math.round((t / R) * 255)));
      if (b < old) {
        rays[k * RAYS + r] = b;
        changed++;
      }
    }
  }
  return changed;
}

/* ---------------------------------------------------------------------------------------- the placement */

/**
 * @typedef {Object} WireLines contact wires over the tile (and a margin), from the navigation data
 * @property {Float32Array} pts world `x, y, z` of the points (y: the height of the contact wire)
 * @property {Int32Array|number[]} offs start of each line in points, plus the end
 * @property {Uint8Array|number[]} pair 1: a trolleybus pair (two wires `PAIR_SPACING` apart), 0: one tram wire
 * @property {Uint8Array|number[]} primary 1: this line seeds span stations (one direction of each street edge)
 * @property {Int32Array|number[]} [bridge] id of the bridge a line runs over when `pts` has it at the height of a flat
 *   deck still (wires/contact.js `linesForTile`): it is lifted here by the profile in the tile
 */

/**
 * @typedef {Object} PlaceOptions
 * @property {number} [tileSize] 250
 * @property {WireLines|null} [wires]
 * @property {Array<{id: string, ring: number[]}>} [gardens] named gardens, planar rings (city gardens)
 * @property {(id: number) => boolean} [isReplaced] buildings a landmark model replaces
 * @property {number} [cableDensity] multiplier of the data cable density (0: none)
 * @property {boolean} [floods] courtyard floods (default true)
 */

/**
 * @typedef {Object} TilePlacement
 * @property {Float32Array} lamps `LAMP_STRIDE` floats per lamp (catalog.js), world metres
 * @property {Float32Array} lights `LIGHT_STRIDE` floats per light, world metres
 * @property {Uint8Array} rays `RAYS` bytes per light
 * @property {Float32Array} spans `SPAN_STRIDE` floats per wire span, world metres
 * @property {Float32Array} posts `POST_STRIDE` floats per lamp post (the flower baskets of the vegetation hang on
 *   these): world `x, z` of the lamp prop where the data put it, then world `x, z` where the post stands (the same
 *   unless the post was moved: `_align`, a pole walking to its span wire); posts added without a prop (the
 *   partners of `_pairs`) carry their own position twice, the flag `partner` and their yaw (`POST_STRIDE`)
 * @property {{e: Float32Array, x0: number, z0: number, x1: number, z1: number}} border the building edges the
 *   lights of the neighbouring tiles can reach (`borderEdges`)
 * @property {Object} stats
 */

/**
 * Place the lamps of one tile.
 * @param {Object} tile decoded Tile (docs/data-format.md)
 * @param {Object|null} zones `facadeZones(tile, style)` (src/world/facade/zones.js), or null
 * @param {PlaceOptions} [opts]
 * @returns {TilePlacement}
 */
export function placeTile(tile, zones, opts = {}) {
  return new Placer(tile, zones, opts).run();
}

class Placer {
  constructor(tile, zones, opts) {
    this.tile = tile;
    this.T = opts.tileSize || 250;
    this.i = tile.i | 0;
    this.j = tile.j | 0;
    this.ox = this.i * this.T;
    this.oz = -this.j * this.T;
    this.key = `${this.i}_${this.j}`;
    this.opts = opts;
    this.isReplaced = opts.isReplaced || null;
    this.lamps = [];
    this.spans = [];
    this.stats = { props: 0, bridge: 0, byType: {}, cables: 0, dataCables: 0, spanWires: 0, wirePoles: 0, anchors: 0, floods: 0, fallback: 0 };
    this._prepWays();
    this._prepWalls(zones);
    this.E = buildingEdges(tile, this.isReplaced);
    this.scratch = { list: [], stamp: new Uint32Array(this.E.n), mark: 0 };
    this.bridges = polysOf(tile.bridges, (b) => b.p);
    this.land = polysOf(tile.land, (p) => p);
    this.wells = tileWells(tile, this.T);
    this.gardens = (opts.gardens || []).map((g) => ({ id: g.id, ring: g.ring }));
    this._prepWires(opts.wires);
    this._soviet();
  }

  /* --------------------------------------------------------------------------------------- preparation */

  _prepWays() {
    this.ways = [];
    for (const w of this.tile.ways || []) {
      const pl = w.pl;
      if (!Array.isArray(pl) || pl.length < 4) continue;
      const pts = Float64Array.from(pl, (v) => v / 100);
      const mid = Math.floor(pts.length / 4) * 2;
      const way = {
        id: w.id,
        k: w.k,
        name: norm(w.n),
        raw: w,
        w: w.w || 6,
        ln: w.ln || 0,
        pts,
        s0: w.s0 || 0,
        foot: FOOT.has(w.k),
        ped: w.k === 'pedestrian',
        br: w.br,
        tier: wayTier(w, this.ox + pts[mid]),
      };
      this.ways.push(way);
    }
  }

  _prepWalls(zones) {
    this.streetWalls = [];
    this.courtWalls = [];
    this.allWalls = [];
    if (!zones || !Array.isArray(zones.walls)) return;
    for (const w of zones.walls) {
      if (this.isReplaced && (this.isReplaced(w.bid) || this.isReplaced(w.id))) continue;
      if (!(w.L > 0.5)) continue;
      this.allWalls.push(w);
      const ground = w.base < 0.8 && !(w.vp && w.vp.raised);
      if (w.kind === 'street' && ground) this.streetWalls.push(w);
      else if (w.kind === 'court' && ground && !w.blank) this.courtWalls.push(w);
    }
  }

  _prepWires(W) {
    this.wires = [];
    if (!W || !W.pts || !W.offs) return;
    const n = W.offs.length - 1;
    for (let l = 0; l < n; l++) {
      const a = W.offs[l];
      const b = W.offs[l + 1];
      if (b - a < 2) continue;
      const x = new Float64Array(b - a);
      const y = new Float64Array(b - a);
      const h = new Float64Array(b - a);
      let x0 = Infinity;
      let y0 = Infinity;
      let x1 = -Infinity;
      let y1 = -Infinity;
      const over = W.bridge && W.bridge[l] ? (this.tile.bridges || []).find((q) => q.id === W.bridge[l]) : null;
      for (let k = a; k < b; k++) {
        x[k - a] = W.pts[k * 3] - this.ox;
        y[k - a] = this.oz - W.pts[k * 3 + 2];
        h[k - a] = W.pts[k * 3 + 1] + (over ? deckRise(over, W.pts[k * 3], -W.pts[k * 3 + 2]) : 0);
        x0 = Math.min(x0, x[k - a]);
        x1 = Math.max(x1, x[k - a]);
        y0 = Math.min(y0, y[k - a]);
        y1 = Math.max(y1, y[k - a]);
      }
      this.wires.push({ x, y, h, pair: !!W.pair[l], primary: !!W.primary[l], x0, y0, x1, y1, idx: l });
    }
  }

  /** Street tier E: the tile is mostly Soviet housing (signage uses the same rule). */
  _soviet() {
    let sov = 0;
    let all = 0;
    for (const b of this.tile.buildings || []) {
      if (!b || b.nw) continue;
      all++;
      if (SOVIET.has(b.ar) || (b.ar === 'stalinist' && b.era === 'soviet')) sov++;
    }
    this.sovietTile = all > 3 && sov / all > 0.5;
  }

  /* --------------------------------------------------------------------------------------------- queries */

  /**
   * Nearest way to a point. `filter(way)` chooses the candidates; `bearing` (radians, optional) prefers the ways
   * in front of a lamp. Returns the foot point, the tangent, the side and the distance along the way.
   */
  nearestWay(px, py, filter, bearing) {
    let best = null;
    let bestScore = Infinity;
    const bx = bearing === undefined ? 0 : Math.sin(bearing);
    const by = bearing === undefined ? 0 : Math.cos(bearing);
    for (const w of this.ways) {
      if (filter && !filter(w)) continue;
      const p = w.pts;
      let s = w.s0;
      for (let k = 0; k + 3 < p.length; k += 2) {
        const ax = p[k];
        const ay = p[k + 1];
        const ex = p[k + 2] - ax;
        const ey = p[k + 3] - ay;
        const L2 = ex * ex + ey * ey;
        const L = Math.sqrt(L2);
        if (L < 1e-6) continue;
        let t = ((px - ax) * ex + (py - ay) * ey) / L2;
        t = Math.max(0, Math.min(1, t));
        const fx = ax + ex * t;
        const fy = ay + ey * t;
        const d = Math.hypot(px - fx, py - fy);
        let score = d;
        if (bearing !== undefined && d > 1) {
          const dot = ((fx - px) * bx + (fy - py) * by) / d;
          if (dot < 0.3) score += 8;
        }
        if (score < bestScore) {
          bestScore = score;
          const tx = ex / L;
          const ty = ey / L;
          best = { way: w, d, fx, fy, tx, ty, s: s + t * L, side: tx * (py - fy) - ty * (px - fx) >= 0 ? 1 : -1 };
        }
        s += L;
      }
    }
    return best;
  }

  /**
   * First street (or given) wall hit by the ray `(px, py) + t (dx, dy)`, facing the ray, `t <= tMax`.
   * @returns {{w: Object, t: number, u: number}|null}
   */
  castWall(px, py, dx, dy, tMax, list = this.streetWalls) {
    let best = null;
    let bt = tMax;
    for (const w of list) {
      if (w.normal[0] * dx + w.normal[1] * dy > -0.25) continue;
      const ex = w.b[0] - w.a[0];
      const ey = w.b[1] - w.a[1];
      const den = dx * ey - dy * ex;
      if (Math.abs(den) < 1e-9) continue;
      const qx = w.a[0] - px;
      const qy = w.a[1] - py;
      const t = (qx * ey - qy * ex) / den;
      const s = (qx * dy - qy * dx) / den;
      if (t <= 0.05 || t >= bt || s < 0 || s > 1) continue;
      bt = t;
      best = { w, t, u: s * w.L };
    }
    return best;
  }

  /** Nearest ground wall run to a point within `r` (any kind), with the parameter `u` of the foot point. */
  nearestWall(px, py, r, list = this.allWalls) {
    let best = null;
    let bd = r;
    for (const w of list) {
      if (!(w.base < 0.8)) continue;
      const ex = w.dir[0];
      const ey = w.dir[1];
      let u = (px - w.a[0]) * ex + (py - w.a[1]) * ey;
      u = Math.max(0, Math.min(w.L, u));
      const fx = w.a[0] + ex * u;
      const fy = w.a[1] + ey * u;
      const d = Math.hypot(px - fx, py - fy);
      if (d < bd) {
        bd = d;
        best = { w, u, d };
      }
    }
    return best;
  }

  /** Distance from a point to the nearest contact wire line, with its foot, tangent and height. */
  nearestWire(px, py, maxD) {
    let best = null;
    let bd = maxD;
    for (const L of this.wires) {
      if (px < L.x0 - maxD || px > L.x1 + maxD || py < L.y0 - maxD || py > L.y1 + maxD) continue;
      for (let k = 0; k + 1 < L.x.length; k++) {
        const ax = L.x[k];
        const ay = L.y[k];
        const ex = L.x[k + 1] - ax;
        const ey = L.y[k + 1] - ay;
        const L2 = ex * ex + ey * ey;
        if (L2 < 1e-8) continue;
        let t = ((px - ax) * ex + (py - ay) * ey) / L2;
        t = Math.max(0, Math.min(1, t));
        const fx = ax + ex * t;
        const fy = ay + ey * t;
        const d = Math.hypot(px - fx, py - fy);
        if (d < bd) {
          bd = d;
          const l = Math.sqrt(L2);
          best = { line: L, k, d, fx, fy, tx: ex / l, ty: ey / l, h: L.h[k] + (L.h[k + 1] - L.h[k]) * t };
        }
      }
    }
    return best;
  }

  inTile(x, y) {
    return x >= 0 && x < this.T && y >= 0 && y < this.T;
  }

  /** True when a plan point is on raised land (pavement), not on the roadway, in water or inside a house. */
  onLand(x, y) {
    if (!this.inTile(x, y)) return false;
    // (nor in the open stairs of an underpass, with their parapets)
    for (const w of this.wells) {
      const along = (x - w.x) * w.dx + (y - w.y) * w.dy;
      if (along > -0.6 && along < w.L + 0.6 && Math.abs((y - w.y) * w.dx - (x - w.x) * w.dy) < w.half + 0.6) return false;
    }
    return !!inAny(this.land, x, y) && !this.insideBuilding(x, y);
  }

  insideBuilding(x, y) {
    // a vertical ray to the north crosses an odd number of footprint edges inside a footprint
    const E = this.E;
    const near = edgesNear(E, x - 0.01, y, x + 0.01, y + 400, this.scratch.list, this.scratch.stamp, ++this.scratch.mark);
    let n = 0;
    for (const k of near) {
      const ax = E.ax[k];
      const bx = E.bx[k];
      if (ax > x === bx > x) continue;
      const yy = E.ay[k] + ((x - ax) / (bx - ax)) * (E.by[k] - E.ay[k]);
      if (yy > y) n++;
    }
    return (n & 1) === 1;
  }

  /* ---------------------------------------------------------------------------------------------- output */

  /** Where the foot of a wire pole stands: the pavement, or the deck of the bridge it is on. */
  _footAt(x, y) {
    let rise = 0;
    for (const p of this.bridges) if (inAny([p], x, y)) rise = Math.max(rise, deckRise(p.item, this.ox + x, y - this.oz));
    return PAVE + rise;
  }

  /**
   * Add a lamp. `x, y` plan metres, `h` height of the origin (world y), `yaw` compass radians.
   * @returns {Object} the record (still editable until the end of `run`)
   */
  addLamp(type, x, y, h, yaw, light, on, flags, extra = {}) {
    const rec = { type, x, y, h, yaw, light, on, flags, ...extra };
    this.lamps.push(rec);
    const name = TYPES[type].name;
    this.stats.byType[name] = (this.stats.byType[name] || 0) + 1;
    return rec;
  }

  /** Add a wire span between two plan points at world heights. */
  addSpan(ax, ay, ha, bx, by, hb, sag, kind) {
    this.spans.push(this.ox + ax, ha, this.oz - ay, this.ox + bx, hb, this.oz - by, sag, kind);
  }

  /* -------------------------------------------------------------------------------------------- the run */

  run() {
    const props = (this.tile.props || []).filter((p) => p && p.k === 'lamp' && Number.isFinite(p.x) && Number.isFinite(p.y));
    this.posts = [];
    /** Partner posts of `_pairs`: index into `posts` -> yaw. */
    this.partners = new Map();
    props.forEach((p, idx) => this._lamp(p, idx));
    this._pairs();
    if (this.opts.floods !== false) this._floods();
    this._bridgeLights();
    this._squareLights();
    this._overhead();
    if ((this.opts.cableDensity ?? 1) > 0) this._dataCables(this.opts.cableDensity ?? 1);
    return this._finish();
  }

  /* --------------------------------------------------------------------------------------- lamp props */

  _lamp(p, idx) {
    this.stats.props++;
    let x = p.x / 100;
    let y = p.y / 100;
    // a post set out over the open stairs of an underpass goes behind the wall at their foot (or beside their head)
    for (const w of this.wells) {
      const along = (x - w.x) * w.dx + (y - w.y) * w.dy;
      const across = Math.abs((y - w.y) * w.dx - (x - w.x) * w.dy);
      if (along < -0.6 || along > w.L + 0.6 || across > w.half + 0.6) continue;
      const to = (along < 2 && across > w.half - 0.5 ? -0.8 : w.L + 0.9) - along;
      x += w.dx * to;
      y += w.dy * to;
    }
    const e = this.ox + x;
    const n = this.j * this.T + y;
    if (inAny(this.bridges, x, y)) {
      this.stats.bridge++;
      return;
    }
    const d = (Number.isFinite(p.d) ? p.d : 0) * DEG;
    const seed = hashFloat('lamp', this.key, idx, p.x, p.y);
    const flags = (seed < 0.025 ? FLAG.DEAD : seed > 0.975 ? FLAG.FLICKER : 0) + hashFloat('lamp-seed', this.key, idx) * 0.99;
    const synth = !!p.g;

    // park lamps
    if (p.t === 'park') {
      let type = TYPE.PARK;
      let key = `park:${Math.floor(e / 400)}:${Math.floor(n / 400)}`;
      let g = null;
      for (const gd of this.gardens) {
        if (inRing(gd.ring, e, n)) {
          g = gd;
          break;
        }
      }
      if (g && g.id === 'field-of-mars') {
        type = TYPE.TORCH;
        key = g.id;
      } else {
        if (g) key = g.id;
        type = hashFloat('lamps-garden', key) < 0.7 ? TYPE.PARK : TYPE.GLOBE;
      }
      this.addLamp(type, x, y, PAVE, d, LIGHT.WARM, this._onOf(key), flags, { synth });
      this.posts.push(x, y);
      return;
    }

    // A street lamp belongs to the street it was set out along: a carriageway or a pedestrian street, not the
    // sidewalk or crossing footway drawn a metre from it (that made Nevsky's own posts into park lanterns).
    // Footways and paths decide only where no street is near (a mapped lamp on a footway in a square).
    let near = this.nearestWay(x, y, (w) => !w.br && (!w.foot || w.ped), d);
    if (!near || near.d > (p.t === 'street' ? 30 : 12)) {
      const any = this.nearestWay(x, y, (w) => !w.br, d);
      if (any && (!near || any.d < near.d)) near = any;
    }
    const way = near && near.d < 40 ? near.way : null;
    let tier = way ? way.tier : 'C';
    if ((tier === 'B' || tier === 'C') && this.sovietTile) tier = 'E';
    const street = way ? (way.name ? way.name : `w${way.id}`) : `t${this.key}`;
    const on = this._onOf(street);

    // mapped (or synthesised) wall lamps
    if (p.m === 'wall') {
      if (this._wallLamp(x, y, d, this._colour(TYPE.WALL, tier, street), on, flags, null)) return;
      this.stats.fallback++;
    }

    const old = historicPost(e, n, way ? way.name : '');
    if (old) {
      this.addLamp(old.type, x, y, PAVE, old.d === undefined ? d : old.d * DEG, LIGHT.WARM, on, flags, { synth });
      this.posts.push(x, y);
      return;
    }

    if (way && (way.ped || way.foot)) {
      this.addLamp(TYPE.PARK, x, y, PAVE, d, LIGHT.WARM, on, flags, { synth });
      this.posts.push(x, y);
      return;
    }

    const wire = this.wires.length ? this.nearestWire(x, y, way ? way.w / 2 + 6 : 12) : null;
    // a lamp on the median of a dual carriageway (the data puts one row there) gets a mast with two arms
    const median = !!way && tier !== 'A' && tier !== 'D' && this._onMedian(x, y, d, way);
    if (median) this.stats.median = (this.stats.median || 0) + 1;
    let type;
    if (tier === 'A') {
      if (way && way.name === 'невский проспект') type = TYPE.NEVSKY;
      else if (way && (way.name.includes('площадь') || CROOK_NAMES.has(way.name))) type = TYPE.CROOK;
      else if (way && way.w < 14) {
        if (this._wallLamp(x, y, d, LIGHT.WARM, on, flags, near)) return;
        type = TYPE.CROOK;
      } else type = TYPE.CROOK;
    } else if (tier === 'D') {
      const hit = this.castWall(x, y, -Math.sin(d), -Math.cos(d), 6, this.allWalls.filter((w) => w.base < 0.8));
      if (hit) {
        this._mountOnWall(TYPE.FLOOD, hit.w, hit.u, FLOOD_HEIGHT, LIGHT.NEUTRAL, on, flags);
        return;
      }
      type = TYPE.CONCRETE;
    } else if (tier === 'B') {
      // a narrow lane classed secondary (переулок Гривцова, street.md P10) is lit like tier C
      if (!wire && !median && way && way.w < 11 && this._narrowLamp(near, x, y, d, on, flags, street, 16)) return;
      type = wire ? TYPE.POLE : median || (way && way.w >= 16) ? TYPE.MAST2 : TYPE.MAST;
    } else if (tier === 'E') {
      type = wire ? TYPE.POLE : median ? TYPE.MAST2 : hashFloat('lamps-e', street) < 0.6 ? TYPE.MAST : TYPE.CONCRETE;
    } else {
      // tier C: cables or wall brackets in the narrow streets, masts elsewhere
      if (!median && near && this._narrowLamp(near, x, y, d, on, flags, street, 18)) return;
      type = wire ? TYPE.POLE : median ? TYPE.MAST2 : TYPE.MAST;
    }
    this.addLamp(type, x, y, PAVE, d, this._colour(type, tier, street), on, flags, {
      synth,
      movable: synth && type === TYPE.POLE && tier !== 'A',
      wire,
    });
    this.posts.push(x, y);
  }

  /**
   * Nevsky's posts stand in opposite pairs on both kerbs (street.md 6.3). The synthesised rows of the data are
   * staggered by half a step (docs/data-format.md, "Synthesised trees and lamps"), so first the posts facing each
   * other are matched and one of each pair walks along its kerb to stand opposite the other (`_align`); where
   * the data has a post on one kerb only, its partner is then added on the other
   * kerb, mirrored across the centre line of the avenue (never onto the far side of a canal or a square).
   */
  _pairs() {
    this._align();
    const own = this.lamps.filter((l) => l.type === TYPE.NEVSKY);
    const margin = 10;
    for (const l of own) {
      // the mirror image across the centre line of the avenue: the rows stand `w / 2 + 0.6` from it on both sides
      const near = this.nearestWay(l.x, l.y, (w) => w.name === 'невский проспект' && !w.br && !w.foot);
      if (!near || near.d < 6 || near.d > 30) continue;
      const x = 2 * near.fx - l.x;
      const y = 2 * near.fy - l.y;
      if (x < margin || y < margin || x > this.T - margin || y > this.T - margin) continue;
      if (!this.onLand(x, y) || inAny(this.bridges, x, y)) continue;
      let free = true;
      for (const o of this.lamps) {
        if (o.type === TYPE.FLOOD || o.type === TYPE.ANCHOR) continue;
        if ((o.x - x) ** 2 + (o.y - y) ** 2 < 12 * 12) {
          free = false;
          break;
        }
      }
      if (!free) continue;
      const seed = hashFloat('lamp-pair', this.key, Math.round(x * 10), Math.round(y * 10));
      const flags = (seed < 0.025 ? FLAG.DEAD : 0) + hashFloat('lamp-pair-seed', this.key, Math.round(x)) * 0.99;
      const wire = this.wires.length ? this.nearestWire(x, y, 20) : null;
      this.addLamp(TYPE.NEVSKY, x, y, PAVE, l.yaw + Math.PI, l.light, l.on, flags, { synth: true, paired: true, wire });
      // no prop stands here, so no flower basket of the data either: the post says so (vegetation hangs its own)
      this.partners.set(this.posts.length, l.yaw + Math.PI);
      this.posts.push(x, y);
      this.stats.paired = (this.stats.paired || 0) + 1;
    }
  }

  /**
   * Opposite pairs out of two staggered rows: every post of one kerb is matched with the nearest post facing it
   * from the other kerb within half a step along the avenue (closest pairs first), and one of the two walks along
   * its own kerb to stand opposite the other: a synthesised post rather than a mapped one (mapped beats
   * generated), of two synthesised ones the post of the kerb facing north (the south kerb of Nevsky: the same
   * choice in every tile). Two mapped posts stay as they are; a post that would leave the pavement or the tile, or
   * come within 3 m of another lamp, stays too. A moved post leaves its prop spot: `posts` reports where it stands now
   * (`moved`, `origX`, `origY`), so that its flower baskets go with it.
   */
  _align() {
    const own = this.lamps.filter((l) => l.type === TYPE.NEVSKY && !l.paired);
    const cand = [];
    for (const a of own) {
      if (Math.cos(a.yaw) >= 0) continue; // a: faces south (north kerb)
      const fx = Math.sin(a.yaw);
      const fy = Math.cos(a.yaw);
      for (const b of own) {
        if (Math.cos(b.yaw) < 0) continue;
        if (fx * Math.sin(b.yaw) + fy * Math.cos(b.yaw) > -0.9) continue; // facing each other
        const dx = b.x - a.x;
        const dy = b.y - a.y;
        const across = dx * fx + dy * fy;
        const along = dx * fy - dy * fx;
        if (across < 12 || across > 70 || Math.abs(along) > 17) continue;
        cand.push({ a, b, along });
      }
    }
    cand.sort((p, q) => Math.abs(p.along) - Math.abs(q.along));
    const used = new Set();
    for (const { a, b, along } of cand) {
      if (used.has(a) || used.has(b)) continue;
      if (Math.abs(along) < 0.3 || (!a.synth && !b.synth)) {
        used.add(a);
        used.add(b);
        continue;
      }
      const [mover, fixed] = b.synth ? [b, a] : [a, b];
      // walk along the mover's kerb (tangent (cos, -sin) of its yaw) onto the normal line of the fixed post
      const tx = Math.cos(fixed.yaw);
      const ty = -Math.sin(fixed.yaw);
      const ltx = Math.cos(mover.yaw);
      const lty = -Math.sin(mover.yaw);
      const off = (mover.x - fixed.x) * tx + (mover.y - fixed.y) * ty;
      const den = ltx * tx + lty * ty;
      if (Math.abs(den) < 0.5) continue;
      const x = mover.x - (ltx * off) / den;
      const y = mover.y - (lty * off) / den;
      if (!this.inTile(x, y) || !this.onLand(x, y) || inAny(this.bridges, x, y)) continue;
      let free = true;
      for (const o of this.lamps) {
        if (o === mover || o.type === TYPE.ANCHOR) continue;
        if ((o.x - x) ** 2 + (o.y - y) ** 2 < 9) {
          free = false;
          break;
        }
      }
      if (!free) continue;
      used.add(a);
      used.add(b);
      mover.origX = mover.x;
      mover.origY = mover.y;
      mover.x = x;
      mover.y = y;
      mover.moved = true;
      if (this.wires.length) mover.wire = this.nearestWire(x, y, 20) || mover.wire;
      this.stats.aligned = (this.stats.aligned || 0) + 1;
    }
  }

  /**
   * True when the lamp at `(x, y)` facing bearing `d` stands on the median of a dual carriageway: behind it, within
   * half its width and 4 m, runs the other carriageway of the same street (docs/data-format.md: the data puts one
   * row of lamps on such a median). street.md 6.3: tier B without wires, "a single row on a central reserve".
   */
  _onMedian(x, y, d, way) {
    if (!way.name) return false;
    const back = this.nearestWay(x, y, (w) => w !== way && w.name === way.name && !w.foot && !w.br, d + Math.PI);
    if (!back || back.d > back.way.w / 2 + 4) return false;
    return (back.fx - x) * Math.sin(d) + (back.fy - y) * Math.cos(d) < 0;
  }

  /** Switching threshold of a street on `uLampsOn` (street.md 6.4: all at once along a street). */
  _onOf(key) {
    return 0.04 + 0.5 * hashFloat('lamps-on', key);
  }

  /** Colour group of a lamp (street.md 6.4: mixed street by street). */
  _colour(type, tier, street) {
    if (tier === 'A') return LIGHT.WARM;
    if (type === TYPE.NEVSKY || type === TYPE.CROOK || type === TYPE.TORCH || type === TYPE.PARK || type === TYPE.GLOBE || type === TYPE.CLUSTER || type === TYPE.WALL) return LIGHT.WARM;
    if (type === TYPE.FLOOD) return hashFloat('lamps-col', street) < 0.8 ? LIGHT.NEUTRAL : LIGHT.WARM;
    const r = hashFloat('lamps-col', street);
    if (type === TYPE.CONCRETE) return r < 0.7 ? LIGHT.SODIUM : LIGHT.NEUTRAL;
    if (tier === 'E' || type === TYPE.MAST2) return r < 0.35 ? LIGHT.SODIUM : r < 0.6 ? LIGHT.WARM : LIGHT.NEUTRAL;
    return r < 0.4 ? LIGHT.SODIUM : r < 0.8 ? LIGHT.WARM : LIGHT.NEUTRAL;
  }

  /**
   * The lamp of a narrow street (facades at most `maxWidth` apart): a cable pendant (65 % of the streets) or a
   * wall bracket, alternating sides. @returns {boolean} placed
   */
  _narrowLamp(near, x, y, d, on, flags, street, maxWidth) {
    const width = this._facadeWidth(near);
    if (this.opts.debug) this.opts.debug.push({ street, width, x, y });
    if (!(width <= maxWidth)) return false;
    const cable = hashFloat('lamps-cable', street) < 0.65;
    if (cable && this._cableLamp(near, on, flags, street)) return true;
    const alt = Math.floor(near.s / 28) % 2 === 1;
    return this._wallLamp(x, y, d, LIGHT.WARM, on, flags, near, alt);
  }

  /** Distance between the facades on both sides of a way at its foot point, or Infinity when one is missing. */
  _facadeWidth(near) {
    const nx = -near.ty;
    const ny = near.tx;
    const a = this.castWall(near.fx, near.fy, nx, ny, 20);
    const b = this.castWall(near.fx, near.fy, -nx, -ny, 20);
    if (a && b) return a.t + b.t;
    // one side only, the other ray leaves the tile (the houses there belong to the next tile): a symmetric street
    const one = a || b;
    if (!one || one.t > 10) return Infinity;
    const s = a ? -1 : 1;
    const ex = near.fx + nx * s * 20;
    const ey = near.fy + ny * s * 20;
    return this.inTile(ex, ey) ? Infinity : 2 * one.t;
  }

  /**
   * Mount a wall bracket (L9) on the facade behind a lamp spot (or, with `other`, on the facade across the
   * street). @returns {boolean} placed
   */
  _wallLamp(x, y, d, light, on, flags, near, other = false) {
    let hit = null;
    if (other && near) {
      const nx = near.side * -near.ty;
      const ny = near.side * near.tx;
      hit = this.castWall(near.fx, near.fy, -nx, -ny, 20);
    }
    if (!hit) hit = this.castWall(x, y, -Math.sin(d), -Math.cos(d), 7);
    if (!hit && near) {
      const nx = near.side * -near.ty;
      const ny = near.side * near.tx;
      hit = this.castWall(near.fx, near.fy, nx, ny, near.d + 7);
    }
    if (!hit) {
      const w = this.nearestWall(x, y, 2.5, this.streetWalls);
      if (w) hit = { w: w.w, u: w.u, t: w.d };
    }
    if (!hit) return false;
    const w = hit.w;
    const want = Math.min(8.3, Math.max(6.9, (w.groundTop || 5) + 1.9));
    if (want > w.top - 0.3) return false;
    this._mountOnWall(TYPE.WALL, w, hit.u, want, light, on, flags);
    return true;
  }

  /** Put a wall-mounted type on a wall run at `u`, sliding to a free pier when the spot is busy. */
  _mountOnWall(type, w, u, h, light, on, flags) {
    const half = type === TYPE.ANCHOR ? 0.14 : 0.16;
    const y0 = h - (type === TYPE.WALL ? 0.45 : 0.2);
    const y1 = h + 0.15;
    let best = u;
    if (typeof w.isFree === 'function') {
      best = NaN;
      for (let k = 0; k <= 12; k++) {
        const du = Math.ceil(k / 2) * 0.35 * (k % 2 ? 1 : -1);
        const uu = u + du;
        if (uu < half + 0.1 || uu > w.L - half - 0.1) continue;
        if (w.isFree(uu - half, uu + half, y0, y1)) {
          best = uu;
          break;
        }
      }
      if (!Number.isFinite(best)) best = Math.max(half, Math.min(w.L - half, u));
    }
    const dep = typeof w.depthAt === 'function' ? w.depthAt(best) || 0 : 0;
    const x = w.a[0] + w.dir[0] * best + w.normal[0] * (dep + 0.01);
    const y = w.a[1] + w.dir[1] * best + w.normal[1] * (dep + 0.01);
    const yaw = Math.atan2(w.normal[0], w.normal[1]);
    if (type === TYPE.ANCHOR) this.stats.anchors++;
    if (type === TYPE.FLOOD) this.stats.floods++;
    return this.addLamp(type, x, y, h, yaw, light, on, flags, { wall: w });
  }

  /**
   * A cable-hung pendant (L10) over the roadway at a lamp spot: a steel cable from facade to facade (anchor
   * plates at 9-11 m) with the lamp over the centre line. @returns {boolean} placed
   */
  _cableLamp(near, on, flags, street) {
    const nx = -near.ty;
    const ny = near.tx;
    const a = this.castWall(near.fx, near.fy, nx, ny, 16);
    const b = this.castWall(near.fx, near.fy, -nx, -ny, 16);
    if (!a || !b || a.t + b.t < 6) return false;
    const r = hashFloat('lamps-cable-h', this.key, near.fx, near.fy);
    const yOf = (hit) => Math.min(hit.w.top - 0.45, CABLE_ANCHOR[0] + (CABLE_ANCHOR[1] - CABLE_ANCHOR[0]) * r);
    const ya = yOf(a);
    const yb = yOf(b);
    if (Math.min(ya, yb) < 6.8) return false;
    const A = this._mountOnWall(TYPE.ANCHOR, a.w, a.u, ya, LIGHT.WARM, on, 0);
    const B = this._mountOnWall(TYPE.ANCHOR, b.w, b.u, yb, LIGHT.WARM, on, 0);
    const span = Math.hypot(A.x - B.x, A.y - B.y);
    const sag = CABLE_SAG * span;
    // the lamp over the centre line: where the chord passes the foot point
    const lam = Math.max(0.15, Math.min(0.85, Math.hypot(A.x - near.fx, A.y - near.fy) / Math.max(span, 1e-3)));
    const lx = A.x + (B.x - A.x) * lam;
    const ly = A.y + (B.y - A.y) * lam;
    const lh = ya + (yb - ya) * lam - 4 * sag * lam * (1 - lam);
    const yaw = Math.atan2(B.x - A.x, B.y - A.y);
    this.addLamp(TYPE.CABLE, lx, ly, lh, yaw, this._colour(TYPE.CABLE, 'C', street), on, flags);
    // the cable in two pieces, each with its own sag, so that it kinks at the lamp
    const mid1 = (ya + lh) / 2;
    const chordMid1 = ya + (yb - ya) * (lam / 2) - 4 * sag * (lam / 2) * (1 - lam / 2);
    const mid2t = (1 + lam) / 2;
    const chordMid2 = ya + (yb - ya) * mid2t - 4 * sag * mid2t * (1 - mid2t);
    this.addSpan(A.x, A.y, ya, lx, ly, lh, Math.max(0, mid1 - chordMid1), WIRE.LAMP);
    this.addSpan(lx, ly, lh, B.x, B.y, yb, Math.max(0, (lh + yb) / 2 - chordMid2), WIRE.LAMP);
    this.stats.cables++;
    return true;
  }

  /* ---------------------------------------------------------------------------------------- courtyards */

  /** One bare flood over each stair door of the courtyards and over the courtyard mouth of the arches (tier D). */
  _floods() {
    let n = 0;
    for (const w of this.courtWalls) {
      if (!Array.isArray(w.ground)) continue;
      for (const op of w.ground) {
        if (n >= 48) return;
        const isDoor = op.type === 'door';
        const isArch = op.type === 'arch';
        if (!isDoor && !isArch) continue;
        if (isDoor && hashFloat('lamps-flood', w.id, op.u0) > 0.45) continue; // (the lamp over an arch shows the way out: always)
        const h = Math.min(op.y1 + 0.35, w.top - 0.3);
        if (h < 2.2) continue;
        const u = (op.u0 + op.u1) / 2;
        const key = `yard:${w.bid}`;
        const x = w.a[0] + w.dir[0] * u;
        const y = w.a[1] + w.dir[1] * u;
        if (!this.inTile(x, y)) continue;
        const seed = hashFloat('lamps-flood-f', w.id, u);
        const flags = (seed < 0.04 && isDoor ? FLAG.DEAD : seed > 0.97 ? FLAG.FLICKER : 0) + seed * 0.99;
        const dep = typeof w.depthAt === 'function' ? w.depthAt(u) || 0 : 0;
        const yaw = Math.atan2(w.normal[0], w.normal[1]);
        this.addLamp(TYPE.FLOOD, x + w.normal[0] * (dep + 0.01), y + w.normal[1] * (dep + 0.01), h, yaw, hashFloat('lamps-flood-c', w.bid) < 0.75 ? LIGHT.NEUTRAL : LIGHT.WARM, this._onOf(key), flags);
        this.stats.floods++;
        n++;
      }
    }
  }

  /* --------------------------------------------------------------------------- trolleybus / tram overhead */

  /** Contact wires crossing the line `(fx, fy) + t (nx, ny)`, roughly parallel to the street. */
  _crossings(fx, fy, nx, ny, tx, ty, tMax) {
    const out = [];
    for (const L of this.wires) {
      if (fx + tMax < L.x0 || fx - tMax > L.x1 || fy + tMax < L.y0 || fy - tMax > L.y1) continue;
      for (let k = 0; k + 1 < L.x.length; k++) {
        const ax = L.x[k];
        const ay = L.y[k];
        const ex = L.x[k + 1] - ax;
        const ey = L.y[k + 1] - ay;
        const len = Math.hypot(ex, ey);
        if (len < 1e-6) continue;
        if (Math.abs((ex * tx + ey * ty) / len) < 0.75) continue;
        const den = nx * ey - ny * ex;
        if (Math.abs(den) < 1e-9) continue;
        const qx = ax - fx;
        const qy = ay - fy;
        const t = (qx * ey - qy * ex) / den;
        const s = (qx * ny - qy * nx) / den;
        if (s < 0 || s > 1 || Math.abs(t) > tMax) continue;
        out.push({ t, h: L.h[k] + (L.h[k + 1] - L.h[k]) * s, pair: L.pair });
      }
    }
    return out;
  }

  _overhead() {
    if (!this.wires.length) return;
    const spans = []; // accepted crossing lines, for the spacing
    const tooClose = (x, y) => {
      for (const s of spans) {
        const ex = s.bx - s.ax;
        const ey = s.by - s.ay;
        const L2 = ex * ex + ey * ey || 1;
        const t = Math.max(0, Math.min(1, ((x - s.ax) * ex + (y - s.ay) * ey) / L2));
        if (Math.hypot(x - s.ax - ex * t, y - s.ay - ey * t) < 14) return true;
      }
      return false;
    };
    const poles = this.lamps.filter((l) => (l.type === TYPE.POLE || l.type === TYPE.NEVSKY) && l.wire);
    // 1. stations at the lamp poles of the wired streets
    poles.sort((a, b) => a.wire.line.idx - b.wire.line.idx || a.wire.k - b.wire.k || a.x - b.x);
    for (const pole of poles) {
      if (pole.claimed) continue;
      const w = pole.wire;
      if (!this.inTile(w.fx, w.fy) || tooClose(w.fx, w.fy)) continue;
      this._station(w.fx, w.fy, w.tx, w.ty, pole, spans);
    }
    // 2. stations every 30 m along the wires where no pole made one
    for (const L of this.wires) {
      if (!L.primary) continue;
      let s = 0;
      let next = 12 + 6 * hashFloat('lamps-span', L.idx);
      for (let k = 0; k + 1 < L.x.length; k++) {
        const ex = L.x[k + 1] - L.x[k];
        const ey = L.y[k + 1] - L.y[k];
        const len = Math.hypot(ex, ey);
        if (len < 1e-6) continue;
        while (next <= s + len) {
          const f = (next - s) / len;
          const fx = L.x[k] + ex * f;
          const fy = L.y[k] + ey * f;
          next += 30;
          if (!this.inTile(fx, fy) || tooClose(fx, fy)) continue;
          this._station(fx, fy, ex / len, ey / len, null, spans);
        }
        s += len;
      }
    }
  }

  /**
   * One span wire across the street through `(fx, fy)` perpendicular to the wire tangent `(tx, ty)`.
   * @returns {boolean} made
   */
  _station(fx, fy, tx, ty, pole, spans) {
    const nx = -ty;
    const ny = tx;
    const raw = this._crossings(fx, fy, nx, ny, tx, ty, 26).sort((p, q) => p.t - q.t);
    const cr = [];
    for (const c of raw) if (!cr.length || Math.abs(c.t - cr[cr.length - 1].t) > 0.15) cr.push(c);
    if (!cr.length) return false;
    let tMin = Infinity;
    let tMax = -Infinity;
    let hMax = -Infinity;
    for (const c of cr) {
      const half = c.pair ? PAIR_SPACING / 2 : 0;
      tMin = Math.min(tMin, c.t - half);
      tMax = Math.max(tMax, c.t + half);
      hMax = Math.max(hMax, c.h);
    }
    const ySpan = hMax + SPAN_ABOVE;
    const ends = [];
    for (const side of [-1, 1]) {
      const tOut = side < 0 ? tMin : tMax;
      const end = this._anchor(fx, fy, nx, ny, tx, ty, side, tOut, ySpan, pole);
      if (!end) return false;
      ends.push(end);
    }
    // commit: claim and move poles, add the new ones and the anchor plates
    for (const end of ends) end.commit();
    const [A, B] = ends;
    const c1x = fx + nx * tMin;
    const c1y = fy + ny * tMin;
    const c2x = fx + nx * tMax;
    const c2y = fy + ny * tMax;
    const lA = Math.hypot(A.x - c1x, A.y - c1y);
    const lB = Math.hypot(B.x - c2x, B.y - c2y);
    this.addSpan(A.x, A.y, A.h, c1x, c1y, ySpan, 0.015 * lA, WIRE.SPAN);
    if (tMax - tMin > 0.2) this.addSpan(c1x, c1y, ySpan, c2x, c2y, ySpan, 0.004 * (tMax - tMin), WIRE.SPAN);
    this.addSpan(c2x, c2y, ySpan, B.x, B.y, B.h, 0.015 * lB, WIRE.SPAN);
    for (const c of cr) {
      const offs = c.pair ? [-PAIR_SPACING / 2, PAIR_SPACING / 2] : [0];
      for (const o of offs) {
        const t = c.t + o;
        const x = fx + nx * t;
        const y = fy + ny * t;
        this.addSpan(x, y, ySpan - 0.005, x, y, c.h + 0.01, 0, WIRE.DROPPER);
      }
    }
    // tier A streets: a festive light string under the span (shown in its season by the wire renderer)
    const way = this.nearestWay(fx, fy, (w) => !w.br && !w.foot);
    if ((pole && pole.type === TYPE.NEVSKY) || (way && way.d < 20 && way.way.tier === 'A')) {
      const L = Math.hypot(B.x - A.x, B.y - A.y);
      this.addSpan(A.x, A.y, A.h - 0.25, B.x, B.y, B.h - 0.25, 0.45 + 0.03 * L, WIRE.GARLAND);
      this.stats.garlands = (this.stats.garlands || 0) + 1;
    }
    spans.push({ ax: A.x, ay: A.y, bx: B.x, by: B.y });
    this.stats.spanWires++;
    return true;
  }

  /**
   * Where one end of a span wire is fixed: the station's own pole, a lamp pole near the line on that side (a
   * synthesised wire pole is moved onto the line), an anchor plate on a facade within 6.5 m of the outer
   * contact wire, or a new plain wire pole at the kerb. Returns `{x, y, h, commit()}` or null.
   */
  _anchor(fx, fy, nx, ny, tx, ty, side, tOut, ySpan, pole) {
    const proj = (l) => {
      const dx = l.x - fx;
      const dy = l.y - fy;
      return { t: dx * nx + dy * ny, a: dx * tx + dy * ty };
    };
    const eyeOf = (l) => l.h + (l.type === TYPE.NEVSKY ? 7.75 : 8.62);
    const atPole = (l) => {
      const toward = -side * 0.13;
      return { x: l.x + nx * toward, y: l.y + ny * toward, h: eyeOf(l) };
    };
    // over the ramp of a bridge the wires climb with the deck: what stands beside it on the street is too low
    const low = ySpan + 0.2;
    if (pole && eyeOf(pole) > low) {
      const p = proj(pole);
      if (Math.sign(p.t) === side && side * (p.t - tOut) > 0.6) {
        const at = atPole(pole);
        return { ...at, commit: () => (pole.claimed = true) };
      }
    }
    // another pole on this side
    let best = null;
    let bestScore = Infinity;
    for (const l of this.lamps) {
      if (l.claimed || l === pole) continue;
      if (l.type !== TYPE.POLE && l.type !== TYPE.NEVSKY && l.type !== TYPE.WIREPOLE) continue;
      if (eyeOf(l) < low) continue;
      const p = proj(l);
      const beyond = side * (p.t - tOut);
      if (beyond < 0.6 || beyond > 14) continue;
      // a movable synthesised pole walks to the span; a Nevsky post takes a skewed span (pairs are rarely exact)
      const reach = l.movable ? 17 : l.type === TYPE.NEVSKY ? 10 : 6;
      if (Math.abs(p.a) > reach) continue;
      const score = Math.abs(p.a) + 0.3 * beyond;
      if (score < bestScore) {
        bestScore = score;
        best = { l, p };
      }
    }
    if (best) {
      const { l, p } = best;
      if (l.movable && Math.abs(p.a) > 0.4) {
        const x = fx + nx * p.t;
        const y = fy + ny * p.t;
        if (this.onLand(x, y)) {
          return {
            x: x + nx * -side * 0.13,
            y: y + ny * -side * 0.13,
            h: eyeOf(l),
            commit: () => {
              l.origX = l.x;
              l.origY = l.y;
              l.x = x;
              l.y = y;
              l.moved = true;
              l.claimed = true;
            },
          };
        }
      }
      if (Math.abs(p.a) <= (l.type === TYPE.NEVSKY ? 10 : 6)) {
        const at = atPole(l);
        return { ...at, commit: () => (l.claimed = true) };
      }
    }
    // a facade close to the kerb
    const ox = fx + nx * tOut;
    const oy = fy + ny * tOut;
    const hit = this.castWall(ox, oy, nx * side, ny * side, 9);
    if (hit && hit.t <= 6.5) {
      const w = hit.w;
      const h = Math.max(ySpan + 0.5, Math.min(w.top - 0.8, Math.max(w.base + 7.5, 8.2)));
      if (h < w.top - 0.3) {
        const placed = { rec: null };
        const x = ox + nx * side * hit.t;
        const y = oy + ny * side * hit.t;
        return {
          x,
          y,
          h,
          commit: () => {
            placed.rec = this._mountOnWall(TYPE.ANCHOR, w, hit.u, h, LIGHT.WARM, 0, 0);
          },
        };
      }
    }
    // a new wire pole at the kerb
    for (const off of [2.4, 3.0, 3.6, 4.4]) {
      const t = tOut + side * off;
      const x = fx + nx * t;
      const y = fy + ny * t;
      if (hit && hit.t < off + 0.5) break;
      if (!this.onLand(x, y)) continue;
      const foot = this._footAt(x, y);
      // too low for wires on a ramp, or on the deck of a bridge the wires pass under
      if (foot + 8.62 < low || foot > ySpan - 4) continue;
      const rec = { type: TYPE.WIREPOLE, x, y, h: foot };
      return {
        x: x - nx * side * 0.13,
        y: y - ny * side * 0.13,
        h: foot + 8.62,
        commit: () => {
          const l = this.addLamp(TYPE.WIREPOLE, rec.x, rec.y, foot, Math.atan2(-nx * side, -ny * side), LIGHT.WARM, 0, 0);
          l.claimed = true;
          this.stats.wirePoles++;
        },
      };
    }
    return null;
  }

  /* --------------------------------------------------------------------------------------- data cables */

  _dataCables(density) {
    const PER100 = { A: 1, B: 2, C: 5, D: 2, E: 0, P: 1 };
    const scr = this.scratch;
    let made = 0;
    for (const w of this.streetWalls) {
      if (w.blank || !(w.top > 7) || w.L < 4) continue;
      // each street is crossed from one side only: the walls that face north-east-ish cast
      if (w.normal[0] * 0.8 + w.normal[1] * 0.6 <= 0) continue;
      const mx = w.a[0] + w.dir[0] * w.L * 0.5 + w.normal[0] * 6;
      const my = w.a[1] + w.dir[1] * w.L * 0.5 + w.normal[1] * 6;
      const near = this.nearestWay(mx, my, (q) => !q.foot || q.ped);
      let tier = near && near.d < 25 ? near.way.tier : 'C';
      if ((tier === 'B' || tier === 'C') && this.sovietTile) tier = 'E';
      const rate = (PER100[tier] || 0) * density;
      const expect = (w.L / 100) * rate;
      let count = Math.floor(expect);
      if (hashFloat('lamps-data-n', w.id, w.a[0], w.a[1]) < expect - count) count++;
      for (let c = 0; c < count; c++) {
        const r = (k) => hashFloat('lamps-data', w.id, w.a[0], c, k);
        const u = w.L * (0.08 + 0.84 * r(0));
        let ang = (r(1) - 0.5) * 24 * DEG;
        if (r(2) < 0.15) ang = (r(1) < 0.5 ? -1 : 1) * (25 + 15 * r(3)) * DEG;
        const ca = Math.cos(ang);
        const sa = Math.sin(ang);
        const dx = w.normal[0] * ca - w.normal[1] * sa;
        const dy = w.normal[0] * sa + w.normal[1] * ca;
        const px = w.a[0] + w.dir[0] * u + w.normal[0] * 0.05;
        const py = w.a[1] + w.dir[1] * u + w.normal[1] * 0.05;
        const hit = this.castWall(px, py, dx, dy, 40);
        if (!hit || hit.t < 6 || !(hit.w.top > 7)) continue;
        const ya = w.top - 0.12 - 0.5 * r(4);
        const yb = hit.w.top - 0.12 - 0.5 * r(5);
        const qx = px + dx * hit.t;
        const qy = py + dy * hit.t;
        // no house in between taller than the cable
        const lo = Math.min(ya, yb);
        const list = edgesNear(this.E, Math.min(px, qx), Math.min(py, qy), Math.max(px, qx), Math.max(py, qy), scr.list, scr.stamp, ++scr.mark);
        let blocked = false;
        for (const k of list) {
          const t = rayEdge(this.E, k, px + dx * 0.3, py + dy * 0.3, dx, dy);
          if (t < hit.t - 0.6 && this.E.h[k] > lo - 0.5) {
            blocked = true;
            break;
          }
        }
        if (blocked) continue;
        const span = hit.t;
        const nb = r(6) < 0.55 ? 1 : r(6) < 0.85 ? 2 + Math.floor(r(7) * 2) : 4 + Math.floor(r(7) * 3);
        for (let b = 0; b < nb; b++) {
          const o = (b - (nb - 1) / 2) * 0.09;
          const sag = span * (0.02 + 0.03 * hashFloat('lamps-data-s', w.id, c, b));
          const ex = w.dir[0] * o;
          const ey = w.dir[1] * o;
          this.addSpan(px + ex, py + ey, ya + 0.04 * b, qx + ex, qy + ey, yb + 0.03 * b, sag, WIRE.DATA);
          made++;
        }
      }
    }
    this.stats.dataCables = made;
  }

  /* ------------------------------------------------------------------------------------------- finishing */

  /**
   * The lanterns of the bridges are drawn by the bridges layer (bridges/build.js); here they only get their light:
   * one source per lamp column of the bridge style, on both railings, every `lampPitch` metres along the part of
   * the axis that is over the water, at the lantern height above the deck profile of docs/data-format.md.
   */
  _bridgeLights() {
    this.bridgeLights = [];
    for (const poly of this.bridges) {
      const b = poly.item;
      if (!b || !Array.isArray(b.ax) || b.ax.length < 4 || !(b.L > 0) || b.of) continue;
      let st;
      try {
        st = bridgeStyle(b, undefined, b.wt ? b.L : 0, 20);
      } catch {
        continue;
      }
      const head = BRIDGE_HEADS[st.lamp];
      if (!head) continue;
      const pitch = Math.max(10, st.lampPitch || 30);
      // the columns of a drawbridge stand where its builders put them (bridges/leaf.js), on both sides of the joint
      const dd = drawDeck(b);
      const stations = dd ? lampStations(dd, pitch) : [];
      if (!dd) for (let s = pitch / 2; s < b.L - 2; s += pitch) stations.push(s);
      // between two columns there is only the light over the middle of a wide roadway (BRIDGE_FILL)
      const steps = [];
      for (const s of stations) steps.push(s, -(s + pitch / 2));
      const on = this._onOf(`bridge:${b.id}`);
      const ax = b.ax;
      let seg = 0;
      let segS = 0;
      for (let q = 0; q < steps.length; q++) {
        const s = Math.abs(steps[q]);
        const k = q >> 1;
        const column = steps[q] > 0;
        if (s > b.L - 0.5) continue;
        // the point of the axis polyline at length s
        let dx = 0;
        let dy = 0;
        let len = 0;
        for (;;) {
          dx = ax[seg * 2 + 2] - ax[seg * 2];
          dy = ax[seg * 2 + 3] - ax[seg * 2 + 1];
          len = Math.hypot(dx, dy);
          if (segS + len >= s || seg * 2 + 4 >= ax.length) break;
          segS += len;
          seg++;
        }
        if (!(len > 1e-6)) continue;
        const f = Math.min(1, (s - segS) / len);
        const px = ax[seg * 2] + dx * f - this.ox;
        const py = ax[seg * 2 + 1] + dy * f - this.j * this.T;
        if (!this.inTile(px, py) || !inPoly(poly.rings, px, py) || this.onLand(px, py)) continue;
        const tx = dx / len;
        const ty = dy / len;
        const t = Math.min(s / b.L, 1 - s / b.L);
        const ramp = b.ramp > 0 ? b.ramp : 0.5;
        const u = Math.max(0, Math.min(1, t / ramp));
        const deck = PAVE + (b.rise || 0) * u * u * (3 - 2 * u);
        const edge = [0, 0];
        for (const side of [-1, 1]) {
          // walk out to the edge of the deck
          let d = 0;
          while (d < 40 && inPoly(poly.rings, px - ty * side * (d + 0.25), py + tx * side * (d + 0.25))) d += 0.25;
          edge[side > 0 ? 1 : 0] = d;
          if (d < 2 || !column) continue;
          const lx = px - ty * side * (d - 0.6);
          const ly = py + tx * side * (d - 0.6);
          const flags = hashFloat('bridge-light', b.id, k, side) * 0.99;
          this.bridgeLights.push({ x: lx, y: ly, h: deck + head[0], R: head[2], I: head[1], light: LIGHT.WARM, on, flags, glow: true });
        }
        // the light over the middle of the roadway: `edge[1] - edge[0]` is twice how far the middle is off the axis
        if (edge[0] + edge[1] >= 2 * BRIDGE_FILL.minHalf) {
          const off = (edge[1] - edge[0]) / 2;
          const mx = px - ty * off;
          const my = py + tx * off;
          this.bridgeLights.push({ x: mx, y: my, h: deck + head[0] + BRIDGE_FILL.lift, R: BRIDGE_FILL.reach, I: head[1] * BRIDGE_FILL.gain, light: LIGHT.WARM, on, flags: 0.5, glow: false });
        }
      }
    }
    this.stats.bridgeLights = this.bridgeLights.filter((l) => l.glow).length;
  }

  /** The light over the middle of the squares of `SQUARE_LIGHTS`. */
  _squareLights() {
    for (const [k, l] of SQUARE_LIGHTS.entries()) {
      const x = l.e - this.ox;
      const y = l.n - this.j * this.T;
      if (!this.inTile(x, y)) continue;
      this.bridgeLights.push({ x, y, h: PAVE + l.h, R: l.R, I: l.I, light: LIGHT.WARM, on: this._onOf(`square:${k}`), flags: 0.5, glow: false });
    }
  }

  _finish() {
    const nL = this.lamps.length;
    const lamps = new Float32Array(nL * LAMP_STRIDE);
    const lightRecs = [];
    const head = [0, 0, 0];
    for (let k = 0; k < nL; k++) {
      const l = this.lamps[k];
      const wx = this.ox + l.x;
      const wz = this.oz - l.y;
      const o = k * LAMP_STRIDE;
      lamps[o] = wx;
      lamps[o + 1] = l.h;
      lamps[o + 2] = wz;
      lamps[o + 3] = l.yaw;
      lamps[o + 4] = l.type;
      lamps[o + 5] = l.light;
      lamps[o + 6] = l.on;
      lamps[o + 7] = l.flags;
      const T = TYPES[l.type];
      if (!T.heads.length || Math.floor(l.flags) & FLAG.DEAD) continue;
      let sx = 0;
      let sy = 0;
      let sz = 0;
      for (let h = 0; h < T.heads.length; h++) {
        const p = T.heads[h];
        const c = Math.cos(l.yaw);
        const s = Math.sin(l.yaw);
        // plan coordinates (y north) of headWorld (catalog.js)
        head[0] = l.x - p[0] * c + p[2] * s;
        head[1] = l.h + p[1];
        head[2] = l.y + p[0] * s + p[2] * c;
        sx += head[0];
        sy += head[1];
        sz += head[2];
      }
      const n = T.heads.length;
      lightRecs.push({ x: sx / n, y: sz / n, h: sy / n, R: T.light.R, I: T.light.I * n, light: l.light, on: l.on, flags: l.flags });
    }
    // the lights without a lamp first: the lanterns of the bridges are the last `stats.bridgeLights` records
    for (const r of this.bridgeLights || []) if (!r.glow) lightRecs.push(r);
    for (const r of this.bridgeLights || []) if (r.glow) lightRecs.push(r);
    // the lanterns of the bridges for the glow sprites (the columns themselves belong to the railing kit)
    const glow = (this.bridgeLights || []).filter((l) => l.glow);
    const bridgeGlow = new Float32Array(glow.length * GLOW_STRIDE);
    glow.forEach((l, k) => bridgeGlow.set([this.ox + l.x, l.h, this.oz - l.y, l.light, l.on, l.flags], k * GLOW_STRIDE));
    const nLi = lightRecs.length;
    const lights = new Float32Array(nLi * LIGHT_STRIDE);
    const rays = new Uint8Array(nLi * RAYS);
    for (let k = 0; k < nLi; k++) {
      const r = lightRecs[k];
      const o = k * LIGHT_STRIDE;
      lights[o] = this.ox + r.x;
      lights[o + 1] = r.h;
      lights[o + 2] = this.oz - r.y;
      lights[o + 3] = r.R;
      lights[o + 4] = r.I;
      lights[o + 5] = r.light;
      lights[o + 6] = r.on;
      lights[o + 7] = r.flags;
      castRays(this.E, r.x, r.y, r.R, rays, k * RAYS, this.scratch);
    }
    // the posts the flower baskets hang on: the prop spot and where the post stands now (a Nevsky post that
    // walked to face its partner, `_align`, or a pole that walked to its span wire stands elsewhere)
    const posts = [];
    for (let k = 0; k < this.posts.length; k += 2) {
      const x = this.ox + this.posts[k];
      const z = this.oz - this.posts[k + 1];
      const pyaw = this.partners.get(k);
      posts.push(x, z, x, z, pyaw === undefined ? 0 : 1, pyaw === undefined ? 0 : pyaw);
    }
    for (const l of this.lamps) {
      if (!l.moved) continue;
      const px = this.ox + l.origX;
      const pz = this.oz - l.origY;
      for (let k = 0; k < posts.length; k += POST_STRIDE) {
        if (Math.abs(posts[k] - px) < 0.01 && Math.abs(posts[k + 1] - pz) < 0.01) {
          posts[k + 2] = this.ox + l.x;
          posts[k + 3] = this.oz - l.y;
        }
      }
    }
    this.stats.lamps = nL;
    this.stats.lights = nLi;
    this.stats.spans = this.spans.length / SPAN_STRIDE;
    const border = borderEdges(this.E, this.T, this.ox, this.oz);
    this.stats.borderEdges = border.e.length / 4;
    return { lamps, lights, rays, bridgeGlow, spans: new Float32Array(this.spans), posts: new Float32Array(posts), border, stats: this.stats };
  }
}

export { WALL_MOUNT_HEIGHT };
/** Floats per lantern of `bridgeGlow`: world x, y, z, light, on, flags (as in a lamp record). */
export const GLOW_STRIDE = 6;
