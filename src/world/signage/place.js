/**
 * Where every sign of a tile goes (DOM-free, pure; runs in a worker): address plates on every addressed building,
 * street-name plates at corners, shop and cafe signs from the Poi data (and invented tenants on commercial fronts
 * without one), bracket signs, pharmacy crosses, awnings, memorial and heritage plaques, the wartime inscription,
 * metro signs, flag brackets, hydrant plates, intercoms and stair plates in the yards, painted numbers on panel
 * blocks. Follows docs/style/street.md 2-5 and 10.5, 10.14; reads the wall zones of the facade generator
 * (src/world/facade/zones.js) so nothing lands on a window, a door or an arch.
 *
 *     const z = facadeZones(tile, style);
 *     const out = placeTile(tile, z, { metrics, tileSize: 250, density: 1 });
 *     // out.body (MeshData), out.glyphs (instances), out.items (what hangs where, for the UI), out.stats
 *
 * Every choice is seeded from the building id, the Poi position or the prop position: the same tile gives the same
 * signs in every worker and on every visit.
 */
import { rng } from '../../core/rng.js';
import { theCity } from '../../cities/index.js';
import { pointInRings } from '../geom/poly.js';
import { drainpipeFeet } from '../geom/roofscape.js';
import { tileWells } from '../roads/wells.js';
import { BodyWriter, GlyphWriter, Frame, LIT, VIS, SPILL_STRIDE, hex, shade, lum } from './writer.js';
import { FACE } from './glyphs.js';
import { layout, fitLine, wrap, parseAddress, splitStreetName, sameStreet, signText, wordsFor, caseOf, SIGN_POI, INVENTED_TRADES } from './text.js';
import {
  COLORS, plateSize, tilt, drawPlateA, drawLanternB, drawPlateC, drawPlateD, drawPlateF, drawPlateE, drawPlateMA, drawPlateMB, drawSign, drawBracket,
  drawAwning, drawFlag, drawPlaque, drawBlockade, drawMetro, drawStairPlate, drawIntercom, drawPanelNumber, drawServicePlate,
} from './build.js';

import { ownTier } from '../facade/streets.js';
import { TRADE_FOOD, TRADE_CLOTHES, TRADE_FLOWERS, TRADE_BOOKS, TRADE_PHARMACY, TRADE_CAFE, TRADE_BANK, TRADE_VACANT, TRADE_BEAUTY, TRADE_BAKERY, TRADE_LOBBY, TRADE_SHOES, TRADE_GOODS, TRADE_GIFTS, TRADE_PHONES, SHOP_DOOR_RECESS, SHOP_GLASS_RECESS } from '../facade/trades.js';
import { shopHours, shopOn, hoursCode, hoursText, shopClock, doorSheet, DOOR_SHEET, DISPLAY } from '../facade/hours.js';
import { drawDoorHours, drawHoursPlate, drawDoorCard, drawOpenSign, drawAllDay, drawMenuCase, menuRows, drawGlassWords, drawPoster, drawTub, drawMat, drawBoard, drawLantern, drawShutter, glassWords, boardWords } from './shopfront.js';
const PAVE = 0.15;
/** Shop spill lights: metres in front of the glass, and at most this many per tile. */
const SPILL_OUT = 0.9;
const SPILL_MAX = 480;
const DEG = Math.PI / 180;

// ---------------------------------------------------------------------------------------------------------------
// Street tiers (street.md 2.1)

const norm = (s) => String(s || '').toLowerCase().replace(/ё/g, 'е').replace(/\s+/g, ' ').trim();

const MAIN = new Set(['primary', 'secondary', 'trunk', 'primary_link', 'secondary_link', 'trunk_link', 'motorway', 'motorway_link']);
const ORDINARY = new Set(['tertiary', 'tertiary_link', 'residential', 'unclassified', 'road']);
const LANE = new Set(['service', 'living_street', 'track']);
const FOOT = new Set(['footway', 'path', 'pedestrian', 'steps', 'cycleway']);
const SOVIET = new Set(['khrushchev', 'soviet_modernism', 'contemporary']);
const HISTORIC = new Set(['petrine_baroque', 'baroque', 'classicism', 'eclectic', 'brick_style', 'art_nouveau', 'neoclassical_revival']);

/**
 * Tier of a way (street.md 2.1), without the Soviet-district test.
 * @param {{k: string, n?: string, ln?: number, tn?: number}} way
 * @param {number} e @param {number} [n] planar coordinates of the place, metres (a street can change its tier on the way)
 * @returns {'A'|'B'|'C'|'D'|'P'|'E'}
 */
export function wayTier(way, e, n) {
  const own = ownTier(way.n, way.k, e, n);
  if (own) return own;
  if (way.tn || LANE.has(way.k)) return 'D';
  if (MAIN.has(way.k) || (way.ln || 0) >= 4) return 'B';
  if (ORDINARY.has(way.k)) return 'C';
  if (FOOT.has(way.k)) return 'P';
  return 'C';
}

// ---------------------------------------------------------------------------------------------------------------
// Sign look (street.md 4.2-4.4)

const SIGN_COLORS = [
  ['#F2F0EA', 0.25], ['#B8923A', 0.2], ['#1D1D1D', 0.15], ['#8C1F24', 0.1], ['#F2C230', 0.08], ['#2B5DAA', 0.07], ['#1F6B3A', 0.07], ['#5A4A36', 0.08],
].map(([c, p]) => [hex(c), p]);
const BOARDS = ['#1E1E1E', '#2A2F3A', '#3A2A22', '#1F3A2C'].map(hex);
const NEON = ['#39D98A', '#FF4A3D', '#5AA9FF'].map(hex);
const AWNINGS = [['#7A1F2B', 0.22], ['#1F4D3A', 0.2], ['#D8C9A8', 0.18], ['#A8553A', 0.12], ['#1E2B4A', 0.1], ['#1E1E1E', 0.1], ['#ECE9E0', 0.08]].map(([c, p]) => [hex(c), p]);
const LOGO_COLORS = ['#C8202E', '#1F6B3A', '#2B5DAA', '#F2C230', '#1D1D1D', '#8C1F24', '#E8622A'].map(hex);
const WHITE = hex('#F4F2EC');
const GOLD = hex('#B8923A');

/** Soviet neon survivors say these words (street.md 4.2). */
const NEON_WORDS = {
  'shop:bakery': 'Булочная', 'shop:supermarket': 'Гастроном', 'shop:convenience': 'Гастроном', 'shop:optician': 'Оптика',
  'amenity:pharmacy': 'Аптека', 'shop:hairdresser': 'Парикмахерская', 'shop:books': 'Книги', 'shop:florist': 'Цветы',
};
/** Pictograms of logos and bracket signs by trade. */
function iconFor(k) {
  if (/cafe|coffee|tea$/.test(k)) return 'cup';
  if (/bakery|pastry|confectionery/.test(k)) return 'pretzel';
  if (/optician/.test(k)) return 'glasses';
  if (/shoe/.test(k)) return 'boot';
  if (/hairdresser|beauty|tailor/.test(k)) return 'scissors';
  if (/dentist/.test(k)) return 'tooth';
  if (/locksmith|key/.test(k)) return 'key';
  if (/pharmacy/.test(k)) return 'cross';
  if (/hotel|hostel|guest_house/.test(k)) return 'star';
  return null;
}

const PUBLIC_KINDS = /^(government|public|civic|townhall|school|university|college|hospital|museum|theatre|embassy|courthouse|police|fire_station|library|conservatory)$/;
const PUBLIC_POI = /^(amenity:(townhall|courthouse|police|embassy|library|university|college|school|fire_station)|office:(government|diplomatic)|tourism:museum|amenity:theatre)/;
const MODERN_NAME = /бизнес|центр|отель|hotel|офис|офисн|\bтц\b|\bтрц\b|\bжк\b|жилой комплекс|банк|магазин|ресторан|кафе|apart|апарт|хостел|hostel|гостиниц|клиник|парковк|паркинг|гараж|склад|корпус|блок|лит\.|литер|пристройк|трансформатор|подстанц|котельн|\d/i;

// ---------------------------------------------------------------------------------------------------------------

/**
 * @typedef {Object} SignItem what hangs where, for the UI
 * @property {string} k `plate` | `name` | `sign` | `bracket` | `awning` | `plaque` | `heritage` | `blockade` |
 *   `metro` | `flag` | `hydrant` | `stair` | `panel`
 * @property {number|string} id building id (plates, plaques, flags...), `poi:<tile>:<index>` for a Poi's sign,
 *   `inv:<building id>:<u>` for an invented tenant, `prop:<tile>:<index>` for a prop
 * @property {number} x @property {number} y @property {number} z tile-local three.js position
 * @property {string} t the main text
 */

/**
 * Place every sign of a tile and build its meshes.
 * @param {Object} tile decoded Tile (data-format.md)
 * @param {import('../facade/zones.js').FacadeZones} zones
 * @param {{metrics: import('./glyphs.js').AtlasMetrics, tileSize?: number, density?: number, holiday?: boolean,
 *   isReplaced?: (id: number) => boolean, debug?: boolean}} opts `density` 0..1 scales the optional things
 *   (invented tenants, brackets, awnings, flags, heritage plaques, yard plates, service plates); `holiday` false
 *   leaves the flags out of the holders of ordinary houses (default true: drawn, shown by the material on the
 *   holidays); `debug` adds `rects`, every placed rectangle in wall coordinates
 * @returns {{body: Object|null, glyphs: Object|null, items: SignItem[], stats: Object, spill?: Float32Array}}
 *   `body.ends`, `glyphs.ends`: where the far-reading part and the close part of each quarter end (see `result`)
 */
export function placeTile(tile, zones, opts) {
  const C = new Placer(tile, zones, opts);
  C.run();
  return C.result();
}

class Placer {
  constructor(tile, zones, opts) {
    this.tile = tile;
    this.zones = zones;
    this.m = opts.metrics;
    this.T = opts.tileSize || 250;
    this.density = opts.density === undefined ? 1 : Math.max(0, Math.min(1, opts.density));
    /** draw the holiday flags in their holders (`opts.holiday`, default true); public buildings fly theirs always */
    this.holiday = opts.holiday === undefined ? true : !!opts.holiday;
    /** the warm months (`opts.summer`, default true): flowers stand in the tubs at the shop doors */
    this.summer = opts.summer === undefined ? true : !!opts.summer;
    this.isReplaced = opts.isReplaced || (() => false);
    /** `(e, n)`: a landmark model of a station at this point carries its own letter (`meta.clear` with the kind `metro`) */
    this.ownMetro = opts.ownMetro || (() => false);
    /** with `opts.debug`: every placed rectangle as `{wi, u0, u1, y0, y1, k}` (`wi` index into zones.walls) */
    this.rects = opts.debug ? [] : null;
    this.key = `${tile.i}_${tile.j}`;
    this.e0 = tile.i * this.T;
    this.n0 = tile.j * this.T;
    this.bw = new BodyWriter();
    this.gw = new GlyphWriter(this.m);
    /**
     * Small things that read only from close by (stair plates, intercoms, service plates): their own writers per
     * quarter of the tile (`q = (x >= T/2) + 2 * (north >= T/2)`), appended after the far-reading things by
     * `result`, so that the system draws them only near the camera by the length of the draw (no draw call of their
     * own).
     */
    this.close = [0, 1, 2, 3].map(() => {
      const c = { bw: new BodyWriter(), gw: new GlyphWriter(this.m) };
      c.bw.fadeClass = 1;
      c.gw.fadeClass = 1;
      return c;
    });
    this.items = [];
    /** shop spill lights, `SPILL_STRIDE` numbers each (spillOf) */
    this.spill = [];
    this.stats = { plates: 0, lanterns: 0, names: 0, signs: 0, invented: 0, brackets: 0, crosses: 0, awnings: 0, plaques: 0, heritage: 0, blockade: 0, metro: 0, flags: 0, hydrants: 0, stair: 0, intercoms: 0, panels: 0, skipped: 0 };
    // what hangs and stands at the shop doors (shopfront)
    Object.assign(this.stats, { shopHours: 0, shopPlates: 0, shopCards: 0, shopOpen: 0, shopAllDay: 0, shopMenus: 0, shopWords: 0, shopPosters: 0, shopTubs: 0, shopMats: 0, shopBoards: 0, shopLanterns: 0, shopShutters: 0 });
    /** @type {Map<Object, Array>} */
    this.occ = new Map();
    /** @type {Map<Object, Object[]>} drainpipes by volume */
    this.pipes = new Map();
    this.faces = new Map();
    this.segs = prepWays(tile);
    // buildings by id (the first object of a multipolygon carries the address as well as the others)
    this.bmap = new Map();
    for (const b of tile.buildings || []) {
      if (b && !this.bmap.has(b.id) && !this.isReplaced(b.id)) this.bmap.set(b.id, b);
    }
    // ground walls
    this.byBid = new Map();
    this.streetWalls = [];
    this.groundWalls = [];
    for (const w of zones.walls) {
      if (!(w.base < 0.6) || w.vp.raised || !this.bmap.has(w.bid)) continue;
      this.groundWalls.push(w);
      let l = this.byBid.get(w.bid);
      if (!l) this.byBid.set(w.bid, (l = []));
      l.push(w);
      if (w.kind === 'street' && !w.blank) this.streetWalls.push(w);
    }
    // share of Soviet-era buildings (street.md 2.1 tier E, per tile)
    let sov = 0;
    let all = 0;
    for (const b of this.bmap.values()) {
      if (b.nw) continue;
      all++;
      if (SOVIET.has(b.ar) || (b.ar === 'stalinist' && b.era === 'soviet')) sov++;
    }
    this.sovietTile = all > 3 && sov / all > 0.5;
    // addresses for neighbour lookups
    this.addr = [];
    for (const b of this.bmap.values()) {
      const ad = parseAddress(b.ad);
      if (!ad || !Number.isFinite(ad.n)) continue;
      const c = ringCentre(b.p && b.p[0]);
      if (c) this.addr.push({ key: norm(ad.street), n: ad.n, x: c[0], y: c[1], id: b.id });
    }
  }

  run() {
    const steps = ['plates', 'memorials', 'blockade', 'metro', 'signs', 'heritage', 'flags', 'service', 'yards', 'panels'];
    const ms = {};
    // triangles of the body and glyph quads added by each step (budget accounting)
    const tris = {};
    for (const s of steps) {
      const t0 = now();
      const b0 = this.bodyTriangles();
      const g0 = this.glyphCount();
      this[s]();
      ms[s] = Math.round((now() - t0) * 10) / 10;
      tris[s] = this.bodyTriangles() - b0 + 2 * (this.glyphCount() - g0);
    }
    this.stats.ms = ms;
    this.stats.tris = tris;
  }

  bodyTriangles() {
    return this.close.reduce((s, c) => s + c.bw.triangles, this.bw.triangles);
  }

  glyphCount() {
    return this.close.reduce((s, c) => s + c.gw.count, this.gw.count);
  }

  /** The writers of the close things at wall `w`, `u` metres along it. */
  closeAt(w, u) {
    const x = w.a[0] + w.dir[0] * u;
    const n = w.a[1] + w.dir[1] * u;
    const h = this.T / 2;
    return this.close[(x >= h ? 1 : 0) + (n >= h ? 2 : 0)];
  }

  /**
   * The meshes of the tile: in each, the far-reading things first, then the close ones of quarters 0..3; `ends`
   * gives the end of each part (`[far, q0, q1, q2, q3]`, cumulative: index count of the body, glyph count).
   */
  result() {
    const farTris = this.bw.triangles;
    const farGlyphs = this.gw.count;
    const be = [farTris * 3];
    const ge = [farGlyphs];
    for (const c of this.close) {
      this.bw.append(c.bw);
      this.gw.append(c.gw);
      be.push(this.bw.idx.n);
      ge.push(this.gw.count);
    }
    const body = this.bw.data();
    const glyphs = this.gw.data();
    if (body) body.ends = be;
    if (glyphs) glyphs.ends = ge;
    this.stats.triangles = farTris;
    this.stats.glyphs = farGlyphs;
    this.stats.closeTriangles = this.bw.triangles - farTris;
    this.stats.closeGlyphs = this.gw.count - farGlyphs;
    this.stats.spill = this.spill.length / SPILL_STRIDE;
    const out = { body, glyphs, items: this.items, stats: this.stats };
    if (this.spill.length) out.spill = Float32Array.from(this.spill);
    if (this.rects) out.rects = this.rects;
    return out;
  }

  // -------------------------------------------------------------------------------------------------------------
  // Geometry helpers

  /** Frame on wall `w` at `u` along it and world height `y`, `c` in front of the wall surface. */
  frameAt(w, u, y, c = 0) {
    const d = w.depthAt(u) + c;
    const px = w.a[0] + w.dir[0] * u + w.normal[0] * d;
    const py = w.a[1] + w.dir[1] * u + w.normal[1] * d;
    return new Frame([px, y, -py], [w.dir[0], 0, -w.dir[1]], [w.normal[0], 0, -w.normal[1]]);
  }

  /** Occupied rectangles of a wall: risalit steps and pilasters first, then everything placed. */
  occOf(w) {
    let l = this.occ.get(w);
    if (l) return l;
    l = [];
    for (const r of w.risalits) {
      if (r.u0 > 0.01) l.push({ u0: r.u0, u1: r.u0, y0: -1, y1: 999, k: 'ris' });
      if (r.u1 < w.L - 0.01) l.push({ u0: r.u1, u1: r.u1, y0: -1, y1: 999, k: 'ris' });
      if (w.vp.B && w.vp.B.pil && w.axes.pitch > 2.2) {
        const y0 = (w.beltA ? w.beltA.y1 : w.plinthTop) - 0.05;
        for (let k = 0; k <= w.axes.count; k++) {
          const u = w.axes.m0 + k * w.axes.pitch;
          if (u >= r.u0 - 0.01 && u <= r.u1 + 0.01) l.push({ u0: u - 0.42, u1: u + 0.42, y0, y1: w.top, k: 'pil' });
        }
      }
    }
    // the shelf or canopy over a front door reaches higher than the zones say (elements/openings.js), and a drainpipe stands
    // before the wall: the big plates of a city with its own height would stand behind them
    if (theCity().signage.plateY) {
      if (w.kind === 'street') for (const g of w.ground) if (g.type === 'door') l.push({ u0: g.u0 - 0.3, u1: g.u1 + 0.3, y0: g.y1, y1: g.y1 + 0.45, k: 'hood' });
      for (const p of this.pipesOf(w.vp)) {
        if (p.nx * w.normal[0] + p.ny * w.normal[1] < 0.9) continue;
        const u = (p.x - w.a[0]) * w.dir[0] + (p.y - w.a[1]) * w.dir[1];
        const d = (p.x - w.a[0]) * w.normal[0] + (p.y - w.a[1]) * w.normal[1];
        if (u > -0.5 && u < w.L + 0.5 && Math.abs(d) < 1) l.push({ u0: u - 0.1, u1: u + 0.1, y0: 0, y1: w.top, k: 'pipe' });
      }
    }
    this.occ.set(w, l);
    return l;
  }

  /** Feet of the drainpipes of a volume (../geom/roofscape.js). */
  pipesOf(vp) {
    let l = this.pipes.get(vp);
    if (!l) this.pipes.set(vp, (l = drainpipeFeet(this.tile, [vp])));
    return l;
  }

  addOcc(w, u0, u1, y0, y1, k) {
    this.occOf(w).push({ u0, u1, y0, y1, k });
    if (this.rects) this.rects.push({ wi: this.zones.walls.indexOf(w), u0, u1, y0, y1, k });
  }

  /** True when the rectangle is free on the wall (zones and everything placed). */
  clear(w, u0, u1, y0, y1, kind, useFree = true) {
    if (u0 < 0.12 || u1 > w.L - 0.12) return false;
    if (useFree && !w.isFree(u0, u1, y0, y1)) return false;
    for (const it of this.occOf(w)) {
      if (it.k === 'pipe' && kind !== 'plate') continue;
      const g = gapOf(kind, it.k);
      const v = vgapOf(kind, it.k);
      if (u0 < it.u1 + g && u1 > it.u0 - g && y0 < it.y1 + v && y1 > it.y0 - v) return false;
    }
    return true;
  }

  /** First free centre from `u` stepping in `dir` (±1), or alternately both ways when `dir` is 0. */
  scan(w, u, dir, half, y0, y1, kind, maxDist, useFree = true) {
    for (let d = 0; d <= maxDist + 1e-6; d += 0.1) {
      const cands = dir ? [u + dir * d] : d ? [u + d, u - d] : [u];
      for (const uc of cands) {
        if (uc - half < 0.12 || uc + half > w.L - 0.12) continue;
        if (this.clear(w, uc - half, uc + half, y0, y1, kind, useFree)) return uc;
      }
    }
    return null;
  }

  /** Free stretches of [f0, f1] at heights y0..y1 for a sign (arches, bays, balconies and placed things cut it). */
  spans(w, f0, f1, y0, y1, kind) {
    let spans = [[Math.max(f0, 0.3), Math.min(f1, w.L - 0.3)]];
    const cut = (a, b) => {
      const out = [];
      for (const [s0, s1] of spans) {
        if (b <= s0 || a >= s1) out.push([s0, s1]);
        else {
          if (a > s0) out.push([s0, a]);
          if (b < s1) out.push([b, s1]);
        }
      }
      spans = out;
    };
    for (const o of w.ground) if (o.type === 'arch' && o.y1 + 0.1 > y0) cut(o.u0 - 0.2, o.u1 + 0.2);
    for (const b of w.bays) if (b.y0 < y1 + 0.05) cut(b.u0 - 0.1, b.u1 + 0.1);
    for (const b of w.balconies) if (b.y - 0.8 < y1) cut(b.u0 - 0.1, b.u1 + 0.1);
    for (const it of this.occOf(w)) {
      if (it.k === 'pipe') continue;
      const v = vgapOf(kind, it.k);
      if (it.y0 < y1 + v && it.y1 > y0 - v) {
        const g = gapOf(kind, it.k);
        cut(it.u0 - g, it.u1 + g);
      }
    }
    return spans.filter((s) => s[1] - s[0] > 0.3);
  }

  /** Facing way of a street wall: `{way, name, d, tier}` (name from the nearest named way in front). */
  face(w) {
    if (this.faces.has(w)) return this.faces.get(w);
    const mx = (w.a[0] + w.b[0]) / 2;
    const my = (w.a[1] + w.b[1]) / 2;
    let best = null;
    let bs = Infinity;
    let bestN = null;
    let bsN = Infinity;
    for (const s of this.segs) {
      if (Math.abs(s.tx * w.dir[0] + s.ty * w.dir[1]) < 0.75) continue;
      let t = (mx - s.ax) * s.tx + (my - s.ay) * s.ty;
      t = t < 0 ? 0 : t > s.len ? s.len : t;
      const vx = s.ax + s.tx * t - mx;
      const vy = s.ay + s.ty * t - my;
      const dn = vx * w.normal[0] + vy * w.normal[1];
      if (dn < 0.8 || dn > 60) continue;
      const over = Math.max(0, Math.abs(vx * w.dir[0] + vy * w.dir[1]) - w.L / 2);
      if (over > 30) continue;
      const score = dn + 2 * over + (s.foot ? 8 : 0);
      if (score < bs) {
        bs = score;
        best = s;
      }
      if (s.way.n && score < bsN) {
        bsN = score;
        bestN = s;
      }
    }
    let out = null;
    if (best) {
      const named = bestN && bsN < bs + 14 ? bestN : null;
      const e = this.e0 + mx;
      let tier = wayTier((named || best).way, e, this.n0 + my);
      if (tier === 'P') tier = 'C';
      if ((tier === 'B' || tier === 'C') && this.sovietTile && !theCity().streets.complete) tier = 'E';
      out = { way: (named || best).way, name: named ? named.way.n : '', d: named ? bsN : bs, tier, width: (named || best).way.w || 8 };
    }
    this.faces.set(w, out);
    return out;
  }

  tierOf(w) {
    const f = w.kind === 'street' ? this.face(w) : null;
    return f ? f.tier : this.sovietTile ? 'E' : 'C';
  }

  wallColor(w) {
    const c = w.vp.colors;
    return (c && (w.kind === 'court' ? c.court : c.ground || c.wall)) || [200, 190, 170];
  }

  /** World position of wall point u at height y (tile-local three.js). */
  pos(w, u, y) {
    return [w.a[0] + w.dir[0] * u, y, -(w.a[1] + w.dir[1] * u)];
  }

  /** An entry of the item list; `w` (the wall) adds the outward facing (nx, nz) in three.js axes. */
  item(k, id, p, t, w) {
    const it = { k, id, x: Math.round(p[0] * 100) / 100, y: Math.round(p[1] * 100) / 100, z: Math.round(p[2] * 100) / 100, t: t || '' };
    if (w) {
      it.nx = Math.round(w.normal[0] * 1000) / 1000;
      it.nz = Math.round(-w.normal[1] * 1000) / 1000;
    }
    this.items.push(it);
  }

  // -------------------------------------------------------------------------------------------------------------
  // Address plates (street.md 3)

  plates() {
    for (const [bid, walls] of this.byBid) {
      const b = this.bmap.get(bid);
      if (!b || b.nw) continue;
      const ad = parseAddress(b.ad);
      let sw = walls.filter((w) => w.kind === 'street' && !w.blank && w.L >= 2.4);
      // a house in a yard keeps its plates on the yard front
      if (!sw.length && ad) sw = walls.filter((w) => w.kind === 'court' && !w.blank && w.L >= 2.4);
      if (!sw.length) continue;
      const fr = sw.map((w) => ({ w, f: this.face(w) }));
      try {
        if (ad) this.addressPlates(b, ad, fr);
        else this.cornerNames(b, fr);
      } catch (err) {
        this.stats.skipped++;
        this.stats.error = String(err && err.message);
      }
    }
  }

  addressPlates(b, ad, fr) {
    const r = rng('signage.plate', b.id);
    // the main front: the longest run facing the address street, else the longest run
    let main = null;
    for (const q of fr) if (q.f && q.f.name && sameStreet(q.f.name, ad.street) && (!main || q.w.L > main.w.L)) main = q;
    if (!main) for (const q of fr) if (!main || q.w.L > main.w.L) main = q;
    const w = main.w;
    const tier = main.f ? main.f.tier : this.sovietTile ? 'E' : 'C';
    const c = ringCentre(b.p && b.p[0]) || [w.a[0], w.a[1]];
    const historic = HISTORIC.has(b.ar) || (b.yr > 0 && b.yr < 1917);
    const soviet = b.ar === 'khrushchev' || b.ar === 'soviet_modernism';
    const S = theCity().signage;
    const type = S.plate(r, { tier, soviet, historic, yr: b.yr, ar: b.ar, e: this.e0 + c[0], n: this.n0 + c[1] });
    if (!type) return;
    const street = splitStreetName(ad.street);
    let business = '';
    let ptype = type;
    if (ptype === 'F') {
      business = b.n && b.n.length <= 32 ? b.n : this.businessIn(b);
      if (!business) ptype = 'A';
    }
    const numeric = /^\d+[А-ЯЁA-Z]?$/i.test(ad.number) && Number.isFinite(ad.n);
    const sideOfLower = this.lowerSide(b, ad, w, r);
    // what the number plate says
    const o = { street, number: ad.number, faded: r.chance(0.15), business, wall: this.wallColor(w) };
    if (ptype === 'A') {
      if (numeric && r.chance(0.4)) {
        const nb = this.neighbours(ad, c);
        const lo = nb.prev !== null ? nb.prev : ad.n > 2 ? ad.n - 2 : null;
        const hi = nb.next !== null ? nb.next : ad.n + 2;
        o.strip = sideOfLower < 0 ? { left: lo ? String(lo) : '', right: String(hi) } : { left: String(hi), right: lo ? String(lo) : '' };
      } else {
        const sub = [];
        if (ad.korpus) sub.push(`КОРП. ${ad.korpus}`);
        if (ad.litera) sub.push(`ЛИТ. ${ad.litera}`);
        else if (!ad.korpus && r.chance(0.5)) sub.push('ЛИТ. А');
        if (sub.length) o.sub = sub.join(' ');
      }
    } else if (ptype === 'D' && ad.korpus) o.sub = `корп. ${ad.korpus}`;
    else if (ptype === 'MA' || ptype === 'MB') {
      if (ad.korpus || ad.stroenie) o.sub = [ad.korpus ? `корп. ${ad.korpus}` : '', ad.stroenie ? `стр. ${ad.stroenie}` : ''].filter(Boolean).join(' ');
      o.dead = r.chance(0.05);
    }
    if (ptype === 'C') {
      o.inverse = r.chance(0.4);
      o.round = r.chance(0.3);
      o.spots = [];
      const ns = r.int(2, 4);
      for (let k = 0; k < ns; k++) o.spots.push([r.next(), r.next(), r.range(0.006, 0.014)]);
    }
    const wear = r.chance(0.1) ? (r.chance(0.5) ? 1 : -1) * r.range(2, 5) * DEG : 0;
    const size = plateSize(ptype, this.m, o);
    const half = size.w / 2 + 0.05;
    // which end: the corner, else the end nearer the lower numbers (street.md 3.5)
    const sides = fr.filter((q) => q !== main && q.f && q.f.name && !sameStreet(q.f.name, ad.street));
    let end = null;
    let cornerD = Infinity;
    for (const q of sides) {
      for (const [eu, ep] of [[0, w.a], [1, w.b]]) {
        const d = Math.min(dist(ep, q.w.a), dist(ep, q.w.b));
        if (d < cornerD) {
          cornerD = d;
          end = eu;
        }
      }
    }
    const corner = cornerD < 8;
    if (!corner) end = sideOfLower < 0 ? 0 : 1;
    const edge = corner ? r.range(0.8, 1.8) : r.range(0.9, 1.5);
    let u = end === 0 ? edge + half : w.L - edge - half;
    const dir = end === 0 ? 1 : -1;
    if (!corner) {
      const arch = w.ground.find((g) => g.type === 'arch' && (end === 0 ? g.u0 < 4 : w.L - g.u1 < 4));
      if (arch && r.chance(0.4)) u = end === 0 ? arch.u1 + 0.3 + half : arch.u0 - 0.3 - half;
    }
    const yMain = this.hangPlate(w, u, dir, half, size.h, ptype, o, wear, b, 8);
    // fronts longer than 60 m: a set at both ends
    if (!corner && w.L > 60) {
      const u2 = end === 0 ? w.L - edge - half : edge + half;
      this.hangPlate(w, u2, -dir, half, size.h, ptype, o, wear, b, 8);
    }
    // the other fronts of a corner building: the side street's name (and the fraction number when there is one)
    const done = new Set();
    for (const q of sides) {
      const key = norm(q.f.name);
      if (done.has(key)) continue;
      let best = null;
      for (const s of sides) if (norm(s.f.name) === key && (!best || s.w.L > best.w.L)) best = s;
      done.add(key);
      const sw = best.w;
      const sEnd = Math.min(dist(sw.a, w.a), dist(sw.a, w.b)) < Math.min(dist(sw.b, w.a), dist(sw.b, w.b)) ? 0 : 1;
      const so = { ...o, street: splitStreetName(q.f.name), number: ad.number.includes('/') ? ad.number : '', strip: null, sub: null };
      const st = S.sidePlate(ptype);
      const ss = plateSize(st, this.m, so);
      const sh = ss.w / 2 + 0.05;
      const su = sEnd === 0 ? r.range(0.8, 1.8) + sh : sw.L - r.range(0.8, 1.8) - sh;
      this.hangPlate(sw, su, sEnd === 0 ? 1 : -1, sh, ss.h, st, so, wear, b, 6, yMain);
    }
  }

  /** Street-name plates on both fronts of an unaddressed corner building. */
  cornerNames(b, fr) {
    const named = fr.filter((q) => q.f && q.f.name);
    if (named.length < 2) return;
    const r = rng('signage.corner', b.id);
    if (!r.chance(0.8)) return;
    const pairs = [];
    for (let i = 0; i < named.length; i++) {
      for (let j = i + 1; j < named.length; j++) {
        const p = named[i];
        const q = named[j];
        if (sameStreet(p.f.name, q.f.name)) continue;
        let d = Infinity;
        let ep = 0;
        let eq = 0;
        for (const [ia, pa] of [[0, p.w.a], [1, p.w.b]]) {
          for (const [ib, pb] of [[0, q.w.a], [1, q.w.b]]) {
            const dd = dist(pa, pb);
            if (dd < d) [d, ep, eq] = [dd, ia, ib];
          }
        }
        if (d < 8) pairs.push([p, ep, q, eq]);
      }
    }
    if (!pairs.length) return;
    const [p, ep, q, eq] = pairs[0];
    const type = theCity().signage.cornerPlate(r, { sovietTile: this.sovietTile, yr: b.yr, ar: b.ar, e: this.e0 + p.w.a[0], n: this.n0 + p.w.a[1] });
    let y = null;
    for (const [s, e] of [[p, ep], [q, eq]]) {
      const o = { street: splitStreetName(s.f.name), number: '', wall: this.wallColor(s.w), inverse: r.chance(0.4), spots: [] };
      const size = plateSize(type, this.m, o);
      const half = size.w / 2 + 0.05;
      const u = e === 0 ? r.range(0.8, 1.8) + half : s.w.L - r.range(0.8, 1.8) - half;
      const got = this.hangPlate(s.w, u, e === 0 ? 1 : -1, half, size.h, type, o, 0, b, 6, y);
      if (got !== null && y === null) y = got;
    }
  }

  /**
   * Find room for a plate set near `u` (stepping in `dir`) and draw it. Returns the height used, or null.
   * `yWant`: the height of the set on the other front of a corner (street.md 3.5: both at the same height).
   */
  hangPlate(w, u, dir, half, h, type, o, wear, b, maxDist, yWant = null) {
    const ys = plateHeights(w, h, yWant);
    let uc = null;
    let y = null;
    // near the wanted end first, then anywhere on the front (street.md 3.5: height and pier beat the exact spot)
    for (const [from, d, dist] of [[u, dir, maxDist], [w.L / 2, 0, w.L / 2]]) {
      for (const c of ys) {
        uc = this.scan(w, from, d, half, c.y, c.top, 'plate', dist);
        if (uc !== null) {
          y = c.y;
          break;
        }
      }
      if (uc !== null) break;
    }
    if (uc === null) {
      // last resort: the widest ground-floor pier, ignoring the surrounds of the openings beside it
      const p = groundPierFor(w, half, h, u);
      if (p && this.clear(w, p.u - half, p.u + half, p.y, p.y + h, 'plate', false)) {
        uc = p.u;
        y = p.y;
      }
    }
    if (uc === null) {
      this.stats.skipped++;
      return null;
    }
    let f = this.frameAt(w, uc, y);
    if (wear) f = tilt(f, wear);
    const { bw, gw, m } = this;
    switch (type) {
      case 'B':
        o.conduit = this.conduit(w, uc);
        drawLanternB(bw, gw, m, f, o);
        this.stats.lanterns++;
        break;
      case 'C':
        drawPlateC(bw, gw, m, f, o);
        break;
      case 'D':
        drawPlateD(bw, gw, m, f, o);
        break;
      case 'E':
        drawPlateE(bw, gw, m, f, o);
        break;
      case 'F':
        drawPlateF(bw, gw, m, f, o);
        break;
      case 'MA':
        drawPlateMA(bw, gw, m, f, o);
        break;
      case 'MB':
        drawPlateMB(bw, gw, m, f, o);
        break;
      default:
        drawPlateA(bw, gw, m, f, o);
    }
    this.addOcc(w, uc - half, uc + half, y, y + h, 'plate');
    if (o.number) this.stats.plates++;
    else this.stats.names++;
    this.item(o.number ? 'plate' : 'name', b.id, this.pos(w, uc, y + h / 2), `${o.street.name}${o.street.type ? ' ' + o.street.type : ''}${o.number ? ', ' + o.number : ''}`, w);
    return y;
  }

  /** Signed distance to the nearest opening edge for a lantern's cable (0: none within 3 m). */
  conduit(w, u) {
    let best = 0;
    for (const g of w.ground) {
      for (const e of [g.u0 - 0.05, g.u1 + 0.05]) {
        const d = e - u;
        if (Math.abs(d) > 0.4 && Math.abs(d) < 3 && (!best || Math.abs(d) < Math.abs(best))) best = d;
      }
    }
    return best;
  }

  /** -1 when the lower house numbers of the street lie towards u = 0 of the wall, +1 otherwise. */
  lowerSide(b, ad, w, r) {
    if (!Number.isFinite(ad.n)) return r.chance(0.5) ? -1 : 1;
    const key = norm(ad.street);
    const mx = (w.a[0] + w.b[0]) / 2;
    const my = (w.a[1] + w.b[1]) / 2;
    let best = null;
    let bd = 150;
    for (const q of this.addr) {
      if (q.id === b.id || q.key !== key || q.n === ad.n) continue;
      const d = Math.hypot(q.x - mx, q.y - my);
      if (d < bd) {
        bd = d;
        best = q;
      }
    }
    if (!best) return r.chance(0.5) ? -1 : 1;
    const s = (best.x - mx) * w.dir[0] + (best.y - my) * w.dir[1];
    const toward = s < 0 ? -1 : 1;
    return best.n < ad.n ? toward : -toward;
  }

  /** The nearest numbers of the same parity on the same street (for the strip plate's arrows). */
  neighbours(ad, c) {
    const key = norm(ad.street);
    let prev = null;
    let next = null;
    for (const q of this.addr) {
      if (q.key !== key || q.n % 2 !== ad.n % 2 || Math.hypot(q.x - c[0], q.y - c[1]) > 200) continue;
      if (q.n < ad.n && (prev === null || q.n > prev)) prev = q.n;
      if (q.n > ad.n && (next === null || q.n < next)) next = q.n;
    }
    return { prev, next };
  }

  /** A named Poi inside the building (the owner's plate, type F). */
  businessIn(b) {
    const rings = b.p;
    if (!rings) return '';
    for (const p of this.tile.pois || []) {
      if (!p.n || p.n.length > 32 || !/^(office|shop|tourism)/.test(p.k)) continue;
      if (pointInRings(p.x, p.y, rings)) return p.n;
    }
    return '';
  }

  // -------------------------------------------------------------------------------------------------------------
  // Memorial plaques (street.md 5.1): every mapped `memorial` prop with `t: plaque`, on the nearest wall

  memorials() {
    const props = this.tile.props || [];
    for (let pi = 0; pi < props.length; pi++) {
      const p = props[pi];
      if (!p || p.k !== 'memorial' || p.t !== 'plaque') continue;
      const x = p.x / 100;
      const y = p.y / 100;
      const hit = this.nearestWall(x, y, 6, (w) => !w.blank && (w.kind === 'street' || w.kind === 'court'));
      if (!hit) continue;
      const { w, u } = hit;
      const r = rng('signage.plaque', p.x, p.y);
      const name = String(p.n || '').replace(/\s+/g, ' ').trim().toUpperCase();
      const lines = name ? wrap(name, 22).slice(0, 5) : [];
      const cap = lines.length <= 2 ? 0.045 : lines.length <= 3 ? 0.04 : 0.034;
      const longest = lines.reduce((s, l) => Math.max(s, l.length), 0);
      const portrait = !name || r.chance(0.35);
      let W = Math.min(0.9, Math.max(0.6, longest * cap * 0.72 + 0.16));
      let H = Math.min(0.7, Math.max(0.45, lines.length * cap * 1.75 + 0.18));
      if (portrait && W < H * 1.2) H = Math.min(0.7, H + 0.32);
      if (portrait && W >= H * 1.2) W = Math.min(0.95, W + 0.2);
      const yc = PAVE + r.range(2.45, 3.05);
      const uc = this.scan(w, u, 0, W / 2 + 0.05, yc - H / 2, yc + H / 2, 'plaque', 4);
      if (uc === null) {
        this.stats.skipped++;
        continue;
      }
      const mats = ['granite', 'red', 'marble', 'gabbro', 'bronze'];
      const mat = mats[r.weighted([0.35, 0.2, 0.25, 0.1, 0.1])];
      drawPlaque(this.bw, this.gw, this.m, this.frameAt(w, uc, yc), {
        W, H, mat, portrait, shelf: r.chance(0.3), flowers: r.chance(0.2),
        lines: lines.map((t) => ({ text: t, cap, face: FACE.serif })),
      });
      this.addOcc(w, uc - W / 2, uc + W / 2, yc - H / 2 - (0.16), yc + H / 2, 'plaque');
      this.stats.plaques++;
      this.item('plaque', `prop:${this.key}:${pi}`, this.pos(w, uc, yc), p.n || '', w);
    }
  }

  /** The nearest ground wall to a plan point within `maxD`, with the point's projection on it. */
  nearestWall(x, y, maxD, ok) {
    let best = null;
    let bd = maxD;
    for (const w of this.groundWalls) {
      if (!ok(w)) continue;
      const px = x - w.a[0];
      const py = y - w.a[1];
      const s = px * w.dir[0] + py * w.dir[1];
      if (s < -0.5 || s > w.L + 0.5) continue;
      const d = Math.abs(px * w.normal[0] + py * w.normal[1]);
      if (d < bd) {
        bd = d;
        best = { w, u: Math.max(0, Math.min(w.L, s)), d };
      }
    }
    return best;
  }

  // -------------------------------------------------------------------------------------------------------------
  // The wartime inscription (street.md 5.3): exactly at the addresses of the city's list

  blockade() {
    const places = theCity().signage.inscription;
    if (!places.length) return;
    for (const [bid, walls] of this.byBid) {
      const b = this.bmap.get(bid);
      const ad = b && parseAddress(b.ad);
      if (!ad) continue;
      const hit = places.some(([street, number]) => sameStreet(ad.street, street) && ad.number === number);
      if (!hit) continue;
      const sw = walls.filter((w) => w.kind === 'street' && !w.blank);
      if (!sw.length) continue;
      let w = null;
      for (const q of sw) {
        const f = this.face(q);
        if (f && f.name && sameStreet(f.name, ad.street) && (!w || q.L > w.L)) w = q;
      }
      if (!w) w = sw.reduce((a, q) => (q.L > a.L ? q : a));
      const W = 1.75;
      const y0 = PAVE + 1.6;
      // a plain stretch of the ground floor: the rectangle and the marble plaque under it
      let uc = this.scan(w, w.L / 2, 0, W / 2 + 0.05, y0 - 0.65, y0 + 0.95, 'plaque', w.L / 2);
      if (uc === null) {
        // the widest pier, the paint may run over a surround
        let bestP = null;
        for (const p of w.groundPiers) if (!bestP || p[1] - p[0] > bestP[1] - bestP[0]) bestP = p;
        if (!bestP) continue;
        uc = Math.max(W / 2 + 0.15, Math.min(w.L - W / 2 - 0.15, (bestP[0] + bestP[1]) / 2));
      }
      drawBlockade(this.bw, this.gw, this.m, this.frameAt(w, uc - W / 2, y0));
      this.addOcc(w, uc - W / 2, uc + W / 2, y0 - 0.65, y0 + 0.95, 'plaque');
      this.stats.blockade++;
      this.item('blockade', b.id, this.pos(w, uc, y0 + 0.5), 'Граждане! При артобстреле эта сторона улицы наиболее опасна', w);
    }
  }

  // -------------------------------------------------------------------------------------------------------------
  // Metro (street.md 10.5): the "М" on a pole at the kerb and over the doors

  metro() {
    const props = this.tile.props || [];
    const seen = [];
    const wells = props.some((p) => p && p.k === 'subway') ? tileWells(this.tile) : [];
    for (let pi = 0; pi < props.length; pi++) {
      const p = props[pi];
      if (!p || p.k !== 'subway') continue;
      const x = p.x / 100;
      const y = p.y / 100;
      if (this.ownMetro(this.e0 + x, this.n0 + y)) continue;
      if (seen.some((q) => Math.hypot(q[0] - x, q[1] - y) < 15)) continue;
      seen.push([x, y]);
      const name = String(p.n || '').trim();
      // the stairs of an underpass: the pole stands beside the parapet, not before the first step
      const well = wells.find((w) => Math.hypot(w.x - x, w.y - y) < 14);
      if (well) {
        const at = (t) => [well.x + well.dx * 0.7 - well.dy * t, well.y + well.dy * 0.7 + well.dx * t];
        const t = well.half + 0.78;
        const road = ([a, b]) => (this.tile.roads || []).some((r) => r && r.p && pointInRings(a * 100, b * 100, r.p));
        const [px, py] = road(at(t)) ? at(-t) : at(t);
        const pf = new Frame([px, PAVE, -py], [well.dx, 0, -well.dy], [well.dy, 0, well.dx]);
        drawMetro(this.bw, this.gw, this.m, pf, { pole: true, y: 5.2, size: 0.9, name, look: theCity().signage.metro });
        this.stats.metro++;
        this.item('metro', `prop:${this.key}:${pi}`, [px, 5.2, -py], name);
        continue;
      }
      const hit = this.nearestWall(x, y, 14, (w) => w.kind === 'street' && !w.blank);
      if (hit) {
        const { w, u } = hit;
        const f = this.face(w);
        // pole at the kerb, in front of the entrance
        const kerb = f ? Math.max(1.2, Math.min(6, f.d - (f.width || 8) / 2 - 0.6)) : 2.5;
        const off = Math.max(kerb, hit.d);
        const px = w.a[0] + w.dir[0] * u + w.normal[0] * off;
        const py = w.a[1] + w.dir[1] * u + w.normal[1] * off;
        const pf = new Frame([px, PAVE, -py], [w.normal[0], 0, -w.normal[1]], [-w.dir[0], 0, w.dir[1]]);
        drawMetro(this.bw, this.gw, this.m, pf, { pole: true, y: 5.2, size: 0.9, name, look: theCity().signage.metro });
        // over the doors: the letter box and the station name on the frieze
        if (w.signBand) {
          const band = w.signBand;
          const yc = (band.y0 + band.y1) / 2;
          const l = name ? fitLine(this.m, name.toUpperCase(), { face: FACE.serifBold, cap: Math.min(0.3, band.y1 - band.y0 - 0.12), maxW: Math.min(6, w.L - 2), minCap: 0.15 }) : null;
          const lw = (l ? l.w : 0) + 0.8;
          const sp = this.spans(w, u - lw / 2 - 1, u + lw / 2 + 1, yc - 0.35, yc + 0.35, 'sign');
          const s = sp.find((q) => q[1] - q[0] >= lw) || null;
          if (s) {
            const uc = Math.max(s[0] + lw / 2, Math.min(s[1] - lw / 2, u));
            const box = 0.5;
            drawMetro(this.bw, this.gw, this.m, this.frameAt(w, uc - lw / 2 + box / 2, yc - box / 2), { pole: false, y: box / 2, size: box, look: theCity().signage.metro });
            if (l) {
              const st = { col: hex('#8A6E48'), lit: LIT.NIGHT, layers: 3, depth: 0.03, side: hex('#4A3A26') };
              this.gw.line(this.frameAt(w, uc - lw / 2 + box + 0.3, 0), l, 0, yc - l.cap / 2, 0.05, st);
            }
            this.addOcc(w, uc - lw / 2, uc + lw / 2, yc - 0.25, yc + 0.25, 'sign');
          }
        }
        this.stats.metro++;
        this.item('metro', `prop:${this.key}:${pi}`, [px, 5.2, -py], name);
      } else {
        const pf = new Frame([x, PAVE, -y], [1, 0, 0], [0, 0, 1]);
        drawMetro(this.bw, this.gw, this.m, pf, { pole: true, y: 5.2, size: 0.9, name, look: theCity().signage.metro });
        this.stats.metro++;
        this.item('metro', `prop:${this.key}:${pi}`, [x, 5.2, -y], name);
      }
    }
  }

  // -------------------------------------------------------------------------------------------------------------
  // Shop and cafe signs (street.md 4)

  signs() {
    const pois = this.tile.pois || [];
    const perWall = new Map();
    const inside = new Map();
    for (let pi = 0; pi < pois.length; pi++) {
      const p = pois[pi];
      if (!p || !SIGN_POI.test(p.k || '')) continue;
      const x = p.x / 100;
      const y = p.y / 100;
      let best = null;
      let bd = 14;
      let bu = 0;
      for (const w of this.streetWalls) {
        const bb = w.vp.bbox;
        if (bb && (x < bb[0] - 4 || x > bb[2] + 4 || y < bb[1] - 4 || y > bb[3] + 4)) continue;
        let ins = inside.get(w.vp);
        if (ins === undefined || ins.pi !== pi) {
          ins = { pi, v: pointInRings(x, y, w.vp.rings) };
          inside.set(w.vp, ins);
        }
        const px = x - w.a[0];
        const py = y - w.a[1];
        const s = px * w.dir[0] + py * w.dir[1];
        if (s < 0 || s > w.L) continue;
        const d = Math.abs(px * w.normal[0] + py * w.normal[1]) + (ins.v ? 0 : 6);
        if (d < bd) {
          bd = d;
          best = w;
          bu = s;
        }
      }
      if (!best) continue;
      let l = perWall.get(best);
      if (!l) perWall.set(best, (l = []));
      l.push({ p, pi, u: bu });
    }
    // every street front: tenants from the Poi data, then invented ones on the shop runs nobody claimed
    for (const w of this.streetWalls) {
      try {
        this.signWall(w, perWall.get(w) || []);
      } catch (err) {
        this.stats.skipped++;
        this.stats.error = String(err && err.message);
      }
      this.spillOf(w);
    }
  }

  /**
   * The light a lit shop window or glazed shop door throws on the pavement (life.md 10.3: 3-4 m in front of it): one
   * source for each on a street front, `SPILL_OUT` in front of the glass at the height of its sill, `SPILL_STRIDE` numbers:
   * `x, y, z, width` in tile-local three.js coordinates, then who trades there (facade/trades.js) for facade/hours.js:
   * the trade, + 16 on a first-class street, and the number of the tenant 0..1 (`result().spill`).
   */
  spillOf(w) {
    for (const o of w.ground) {
      if ((o.type !== 'shop' && o.type !== 'shopdoor') || this.spill.length >= SPILL_MAX * SPILL_STRIDE) continue;
      const u = (o.u0 + o.u1) / 2;
      const f = this.frameAt(w, u, Math.max(w.base, o.y0) + 0.3, SPILL_OUT);
      const t = w.seg.open.find((q) => Math.abs(q.x0 - o.u0) < 1e-3 && q.trade !== undefined);
      this.spill.push(f.o[0], f.o[1], f.o[2], o.u1 - o.u0, (t ? t.trade : 0) + (w.seg.flood ? 16 : 0), t ? t.tenant / 255 : 0.5);
    }
  }

  /** Shop fronts of a wall: runs of shop windows and shop doors with narrow piers between them. */
  shopRuns(w) {
    const runs = [];
    for (const o of w.ground) {
      if (o.type !== 'shop' && o.type !== 'shopdoor') continue;
      const last = runs[runs.length - 1];
      if (last && o.u0 - last.u1 < 1.8) {
        last.u1 = Math.max(last.u1, o.u1);
        last.open.push(o);
      } else runs.push({ u0: o.u0, u1: o.u1, open: [o], used: false });
    }
    return runs;
  }

  signWall(w, list) {
    const runs = this.shopRuns(w);
    list.sort((a, b) => a.u - b.u);
    // one sign per tenant: drop repeats of the same name close together
    const ten = [];
    for (const q of list) {
      const t = signText(q.p, rng('signage.text', q.p.x, q.p.y));
      if (!t) continue;
      const prev = ten[ten.length - 1];
      if (prev && Math.abs(prev.u - q.u) < 1.5 && (prev.text === t.text || prev.p.n === q.p.n)) continue;
      ten.push({ ...q, text: t.text, named: t.named, k: q.p.k });
    }
    // frontage of every tenant: its shop run (shared runs are split at the midpoints), else 3.2 m around it
    const byRun = new Map();
    for (const t of ten) {
      let run = null;
      let rd = 3;
      for (const r of runs) {
        const d = t.u < r.u0 ? r.u0 - t.u : t.u > r.u1 ? t.u - r.u1 : 0;
        if (d < rd) {
          rd = d;
          run = r;
        }
      }
      t.run = run;
      if (run) {
        let l = byRun.get(run);
        if (!l) byRun.set(run, (l = []));
        l.push(t);
      } else {
        t.f0 = Math.max(0.4, t.u - 1.6);
        t.f1 = Math.min(w.L - 0.4, t.u + 1.6);
      }
    }
    for (const [run, l] of byRun) {
      run.used = true;
      for (let i = 0; i < l.length; i++) {
        l[i].f0 = i === 0 ? run.u0 : (l[i - 1].u + l[i].u) / 2;
        l[i].f1 = i === l.length - 1 ? run.u1 : (l[i].u + l[i + 1].u) / 2;
      }
    }
    // offices last: they lose the room to shops and cafes
    ten.sort((a, b) => (/^office/.test(a.k) ? 1 : 0) - (/^office/.test(b.k) ? 1 : 0) || a.u - b.u);
    for (const t of ten) {
      if (t.f1 - t.f0 < 1.0) continue;
      const r = rng('signage.sign', t.p.x, t.p.y, t.k);
      this.tenant(w, t.f0, t.f1, t, r, `poi:${this.key}:${t.pi}`, t.run ? t.run.open : null);
    }
    // invented tenants (street.md 4.3)
    const { chains } = theCity().signage;
    const tier = this.tierOf(w);
    for (const run of runs) {
      if (run.used || run.u1 - run.u0 < 1.2) continue;
      const r = rng('signage.invent', w.bid, Math.round(run.u0 * 10));
      if (!r.chance(0.9 * this.density)) continue;
      const weights = INVENTED_TRADES.map(([k, p]) => (tier === 'A' && /books|gift/.test(k) ? p * 2.5 : p));
      const k = INVENTED_TRADES[r.weighted(weights)][0];
      let text;
      let named = false;
      if (k === 'vacant') text = 'АРЕНДА';
      else if (chains[k] && r.chance(0.3)) {
        text = r.pick(chains[k]);
        named = true;
      } else {
        const words = wordsFor(k);
        if (!words.length) continue;
        text = r.pick(words);
      }
      const t = { k, text, named, u: (run.u0 + run.u1) / 2, invented: true };
      if (this.tenant(w, run.u0, run.u1, t, r, `inv:${w.bid}:${Math.round(run.u0 * 10)}`, run.open)) this.stats.invented++;
    }
  }

  /**
   * One tenant's signage on frontage [f0, f1] of wall w: the wall sign, and in their shares a bracket sign (the
   * pharmacy cross), awnings over its windows.
   * @returns {boolean} something was hung
   */
  tenant(w, f0, f1, t, r, id, openings) {
    const tier = this.tierOf(w);
    const wall = this.wallColor(w);
    const lightWall = lum(wall) > 175;
    const darkWall = lum(wall) < 95;
    const historic = HISTORIC.has(w.ar);
    const k = t.k;
    const pharmacy = k === 'amenity:pharmacy';
    const post = k === 'amenity:post_office';
    const vacant = t.text === 'АРЕНДА';
    const S = theCity().signage;
    let hung = false;
    const band = w.signBand;
    let yc = band ? (band.y0 + band.y1) / 2 : PAVE + 3.2;
    let capHi = tier === 'B' ? r.range(0.35, 0.55) : r.range(0.25, 0.45);
    if (tier === 'D') capHi = r.range(0.2, 0.3);
    if (band) {
      const room = band.y1 - band.y0 - 0.15;
      if (capHi > room) capHi = room;
    }
    if (band && capHi >= 0.15) {
      // kind (street.md 4.2): letters 0.75 (+0.08 of the glass lettering), panel 0.12, fascia 0.03, neon 0.02
      let kind = ['letters', 'panel', 'fascia', 'neon'][r.weighted([0.83, 0.12, historic ? 0.03 : 0, (tier === 'A' || tier === 'B') && NEON_WORDS[k] ? 0.02 : 0])];
      if (post || vacant) kind = 'panel';
      const old = !!S.oldTrades && S.oldTrades.test(k);
      if (old && kind === 'letters' && r.chance(0.25)) kind = 'panel';
      let text = t.text;
      let face = FACE.sansBold;
      const caseRoll = r.next();
      let mode = caseRoll < 0.7 ? 'upper' : caseRoll < 0.9 ? 'title' : 'script';
      if (kind === 'neon') {
        text = NEON_WORDS[k];
        face = FACE.script;
        mode = 'keep';
      } else if (vacant || (t.named && /[A-ZА-ЯЁ]/.test(text) && text === text.toUpperCase())) mode = 'upper';
      if (mode === 'script') {
        face = FACE.script;
        text = caseOf(text, 'title');
      } else if (mode === 'title') {
        face = r.chance(0.5) ? FACE.sansBold : FACE.serif;
        text = caseOf(text, 'title');
      } else if (mode === 'upper') {
        text = caseOf(text, 'upper');
        face = old && r.chance(0.5) ? FACE.serifBold : text.length > 12 && r.chance(0.5) ? FACE.condBold : r.chance(0.12) ? FACE.sans : FACE.sansBold;
      }
      const y0 = yc - 0.35;
      const y1 = yc + 0.35;
      const sp = this.spans(w, f0, f1, y0, y1, 'sign');
      // the stretch around the frontage's centre, else the longest
      const cMid = (f0 + f1) / 2;
      let s = sp.find((q) => q[0] <= cMid && q[1] >= cMid);
      for (const q of sp) if (!s || q[1] - q[0] > s[1] - s[0] + 1.5) s = q;
      if (s && s[1] - s[0] >= 0.9) {
        const front = f1 - f0;
        const logo = kind === 'letters' && r.chance(0.3) && !vacant;
        let target = Math.min(front * r.range(0.4, 0.75), s[1] - s[0] - 0.1);
        target = Math.max(target, Math.min(s[1] - s[0] - 0.1, 1.2));
        let cap = kind === 'neon' ? Math.min(capHi, 0.45) : kind === 'panel' || kind === 'fascia' ? Math.min(capHi * 0.75, 0.32) : capHi;
        const logoW = logo ? cap * 1.5 : 0;
        let l = fitLine(this.m, text, { face, cap, maxW: target - logoW, minCap: Math.max(0.12, cap * 0.45), minSx: 0.78, track: face === FACE.script ? 0 : 0.02 });
        if (!l && t.named && !t.invented) {
          // a name that will not fit: the trade's word
          const words = wordsFor(k);
          if (words.length) {
            text = caseOf(r.pick(words), mode === 'upper' ? 'upper' : 'title');
            l = fitLine(this.m, text, { face: face === FACE.script ? FACE.sansBold : face, cap, maxW: target - logoW, minCap: Math.max(0.12, cap * 0.45), minSx: 0.78 });
          }
        }
        if (l) {
          cap = l.cap;
          // colours (street.md 4.2)
          const cols = SIGN_COLORS.filter(([c]) => !(lightWall && lum(c) > 200) && !(darkWall && lum(c) < 60));
          let col = cols[r.weighted(cols.map((q) => q[1]))][0];
          let board = null;
          if (kind === 'panel') {
            board = r.pick(BOARDS);
            col = r.chance(0.55) ? GOLD : WHITE;
            if (post) {
              board = COLORS.post;
              col = WHITE;
            }
            if (vacant) {
              board = hex('#F4F2EC');
              col = hex('#C8202E');
            }
            if (pharmacy) col = r.chance(0.5) ? WHITE : hex('#3CC46E');
          } else if (kind === 'fascia') col = r.chance(0.5) ? shade(wall, 0.42) : GOLD;
          else if (kind === 'neon') col = r.pick(NEON);
          else if (pharmacy && r.chance(0.5)) col = COLORS.pharmacy;
          // the sign of a bank burns all night over its dark windows (facade/hours.js)
          const lit = !vacant && kind !== 'fascia' && (r.chance(S.lit[tier] || S.litElse) || k === 'amenity:bank');
          const halo = kind === 'letters' && lit && lum(col) < 90;
          const depth = r.range(0.04, 0.08);
          const standoff = r.chance(0.5) ? 0.03 : 0;
          let lg = null;
          if (logo) {
            const letter = text.replace(/[^A-Za-zА-Яа-яЁё0-9]/g, '').charAt(0).toUpperCase();
            const icon = iconFor(k);
            // a white P (or Р) on blue reads as a parking sign: no blue behind those letters
            const parking = !icon && (letter === 'P' || letter === 'Р');
            const lcols = LOGO_COLORS.filter((c) => Math.abs(lum(c) - lum(wall)) > 40 && !(parking && c[2] > c[0] + 40));
            const lc = lcols.length ? r.pick(lcols) : LOGO_COLORS[0];
            lg = { shape: r.chance(0.6) ? 'disc' : 'square', col: lc, fg: lum(lc) > 150 ? hex('#1D1D1D') : WHITE, icon, letter };
          }
          const total = l.w + (lg ? cap * 1.15 + cap * 0.35 : 0) + (kind === 'panel' ? 2 * Math.max(0.15, cap * 0.6) : kind === 'fascia' ? 2 * Math.max(0.2, cap * 0.8) : 0.1);
          const half = total / 2;
          const uc = Math.max(s[0] + half, Math.min(s[1] - half, cMid));
          const f = this.frameAt(w, uc, 0);
          drawSign(this.bw, this.gw, this.m, f, yc, {
            kind, line: l, col, side: kind === 'letters' ? (halo ? shade(col, 0.8) : shade(col, 0.55)) : null, lit: lit ? LIT.NIGHT : LIT.NONE,
            halo, depth, layers: depth > 0.06 ? 4 : 3, standoff, board, trim: board ? (r.chance(0.5) ? GOLD : shade(board, 1.8)) : null, wall, logo: lg,
          });
          const hh = Math.max(cap, kind === 'panel' ? Math.min(0.62, cap + Math.max(0.16, cap * 0.7)) : cap) / 2;
          this.addOcc(w, uc - half, uc + half, yc - hh, yc + hh, 'sign');
          this.stats.signs++;
          this.item('sign', id, this.pos(w, uc, yc), text, w);
          hung = true;
        }
      }
    }
    // bracket sign (street.md 4.2): the pharmacy cross in nearly every pharmacy, others by tier
    const pBr = { A: 0.25, B: 0.2, C: 0.12, D: 0, E: 0.06 }[tier] || 0.12;
    if (!vacant && (pharmacy ? r.chance(0.8) : r.chance(pBr * this.density))) {
      const size = pharmacy ? 0.6 : r.range(0.5, 0.7);
      const top = size / 2 + 0.12;
      // the arm at the top of the sign band, the panel's bottom at least 2.6 above the pavement
      const yb = Math.max(PAVE + 2.6 + size / 2, (band ? band.y1 : yc + 0.4) - top);
      for (const ue of [f1 + 0.25, f0 - 0.25, f1 - 0.25, f0 + 0.25]) {
        const ub = this.scan(w, ue, 0, 0.08, yb + top - 0.16, yb + top + 0.08, 'bracket', 0.5);
        if (ub === null) continue;
        const ic = iconFor(k);
        let o;
        if (pharmacy) o = { shape: 'cross', size: 0.6, col: COLORS.pharmacy };
        else {
          const col = r.pick(['#1E1E1E', '#2A2F3A', '#7A1F2B', '#1F4D3A', '#F2F0EA', '#B8923A', '#2B5DAA'].map(hex));
          const fg = lum(col) > 150 ? hex('#1D1D1D') : r.chance(0.5) ? GOLD : WHITE;
          const word = caseOf(t.text, 'upper');
          o = { shape: ['disc', 'square', 'shield'][r.weighted([0.45, 0.4, 0.15])], size, col, fg, icon: ic && r.chance(0.7) ? ic : null, text: word.length <= 10 ? word : wordsFor(k)[0] || word.split(' ')[0], lit: r.chance(0.6) ? LIT.NIGHT : LIT.NONE };
        }
        drawBracket(this.bw, this.gw, this.m, this.frameAt(w, ub, yb), o);
        this.addOcc(w, ub - 0.06, ub + 0.06, yb - size / 2, yb + top + 0.06, 'bracket');
        if (pharmacy) this.stats.crosses++;
        else this.stats.brackets++;
        this.item('bracket', id, this.pos(w, ub, yb), t.text, w);
        hung = true;
        break;
      }
    }
    // awnings over every window of the tenant (street.md 4.4)
    const pAw = /cafe|restaurant|ice_cream/.test(k) ? 0.35 : /bakery|pastry|confectionery/.test(k) ? 0.25 : /^shop/.test(k) ? 0.08 : 0;
    if (openings && !vacant && tier !== 'D' && r.chance(pAw * this.density)) {
      const col = AWNINGS[r.weighted(AWNINGS.map((q) => q[1]))][0];
      const fg = lum(col) > 170 ? hex('#3A2A22') : r.chance(0.5) ? GOLD : WHITE;
      const scallop = r.chance(0.4);
      const words = r.chance(0.5) ? caseOf(t.text, 'upper') : '';
      const proj = r.range(0.9, 1.3);
      const slope = r.range(20, 30) * DEG;
      let n = 0;
      for (const o of openings) {
        if (o.u1 < f0 - 0.1 || o.u0 > f1 + 0.1) continue;
        const top = o.y1 + 0.08;
        const room = top - 0.2 - (PAVE + 2.3);
        if (room < 0.25) continue;
        let s2 = slope;
        if (proj * Math.tan(s2) > room) s2 = Math.atan(room / proj);
        const wdt = o.u1 - o.u0 + 0.2;
        const uc = (o.u0 + o.u1) / 2;
        drawAwning(this.bw, this.gw, this.m, this.frameAt(w, uc, 0), { w: wdt, top, proj, slope: s2, col, scallop, text: words && wdt > 1.4 ? words : '', fg });
        n++;
      }
      if (n) {
        this.stats.awnings += n;
        this.item('awning', id, this.pos(w, (f0 + f1) / 2, 2.8), t.text, w);
        hung = true;
      }
    }
    if (!vacant) this.shopfront(w, f0, f1, t, openings);
    return hung;
  }

  /**
   * A free place for a small thing on the pier beside a shop opening: `half` wide round the first centre from `u`
   * stepping in `dir`, clear of the openings themselves (a shop window has no surround, the door of the house has)
   * and of everything placed. Null when the pier has no room within `maxDist`.
   */
  pierSpot(w, u, dir, half, y0, y1, maxDist) {
    for (let d = 0; d <= maxDist + 1e-6; d += 0.05) {
      const uc = u + dir * d;
      const u0 = uc - half;
      const u1 = uc + half;
      if (u0 < 0.15 || u1 > w.L - 0.15) return null;
      const hit = w.ground.some((g) => {
        const m = g.type === 'shop' || g.type === 'shopdoor' ? 0.05 : 0.28;
        return u0 < g.u1 + m && u1 > g.u0 - m && y0 < g.y1 + m && y1 > g.y0 - m;
      });
      if (!hit && this.clear(w, u0, u1, y0, y1, 'misc', false)) return uc;
    }
    return null;
  }

  /** True when a thing `half` wide may stand on the pavement at `u`: before no other door or archway, at no drainpipe. */
  footFree(w, u, half, own) {
    if (u - half < 0.3 || u + half > w.L - 0.3) return false;
    for (const g of w.ground) {
      if (g === own || g.type === 'shop' || g.type === 'window') continue;
      if (u + half > g.u0 - 0.3 && u - half < g.u1 + 0.3) return false;
    }
    for (const p of this.pipesOf(w.vp)) {
      if (p.nx * w.normal[0] + p.ny * w.normal[1] < 0.9) continue;
      const pu = (p.x - w.a[0]) * w.dir[0] + (p.y - w.a[1]) * w.dir[1];
      const pd = (p.x - w.a[0]) * w.normal[0] + (p.y - w.a[1]) * w.normal[1];
      if (Math.abs(pd) < 1 && Math.abs(pu - u) < half + 0.15) return false;
    }
    return true;
  }

  /**
   * What hangs and stands at the door and the windows of one tenant (street.md 4.5 "At the door"; shopfront.js): the
   * hours of the shop as its lamps keep them (facade/hours.js) on the sheet of the door or a plate beside it, the
   * card and the sign of light that say «Открыто» by the game clock, «24 часа», a menu, words on the glass, a
   * poster, a mat, tubs, a board on the pavement, lanterns, a roller shutter. Small things are close things (they
   * fade at the close distance); none is built at a density under 0.45 (the «low» preset).
   * @param {Object} w wall @param {number} f0 @param {number} f1 frontage @param {Object} t tenant (`k`, `text`)
   * @param {Object[]|null} openings the shop openings of its run
   */
  shopfront(w, f0, f1, t, openings) {
    const D = this.density;
    if (!openings || D < 0.45) return;
    const ops = openings.filter((o) => (o.u0 + o.u1) / 2 >= f0 - 0.05 && (o.u0 + o.u1) / 2 <= f1 + 0.05);
    if (!ops.length) return;
    const door = ops.find((o) => o.type === 'shopdoor');
    const lead = door || ops[0];
    const q0 = w.seg.open.find((q) => Math.abs(q.x0 - lead.u0) < 1e-3 && q.trade !== undefined);
    if (!q0 || q0.trade === TRADE_VACANT) return;
    const trade = q0.trade;
    const ten = q0.tenant / 255;
    const first = w.seg.flood ? 1 : 0;
    const H = shopHours(trade, ten, first);
    if (H.never) return;
    const code = hoursCode(H);
    const R = rng('signage.shopfront', w.bid, Math.round(f0 * 10), q0.tenant);
    const tier = this.tierOf(w);
    const lobby = trade === TRADE_LOBBY;
    const k = t.k || '';
    // a bank, a post office or an office keeps the working week; a parcel counter or a cobbler does not
    const office = trade === TRADE_BANK && /^(amenity:(bank|post_office)|office)/.test(k);
    const counter = trade === TRADE_BANK;
    const st = this.stats;
    const wins = ops.filter((o) => o.type === 'shop');
    const face = this.face(w);
    // free pavement before the wall: to the kerb of the street it faces, all of a pedestrian street
    const room = !face ? 0 : FOOT.has(face.way.k) ? 9 : face.d - face.width / 2;
    const gzDoor = -SHOP_DOOR_RECESS + 0.006;
    const gzGlass = -SHOP_GLASS_RECESS + 0.006;

    if (door) {
      const dw = door.u1 - door.u0;
      const two = dw > 1.25;
      const dc = (door.u0 + door.u1) / 2;
      const cw = this.closeAt(w, dc);
      const days = office ? 'пн–пт' : 'ежедневно';
      const note = H.all ? '' : office ? 'сб, вс – выходной' : 'без выходных';
      const sheet = doorSheet(ten);
      let plateSide = 0;
      if (sheet) {
        const us = door.u0 + (two ? 0.75 : 0.5) * dw;
        drawDoorHours(cw.gw, this.m, this.frameAt(w, us, door.y0 + DOOR_SHEET.y, gzDoor), { days, open: shopClock(H.open), close: shopClock(H.close), all: H.all, note });
        st.shopHours++;
      } else if (R.chance(0.75)) {
        const big = R.chance(0.5);
        const pw = big ? 0.3 : 0.21;
        const ph = big ? 0.4 : 0.3;
        const y0 = PAVE + 1.3;
        const style = tier === 'A' || lobby || counter ? R.weighted([0.2, 0.5, 0.2, 0.1]) : R.weighted([0.5, 0.12, 0.2, 0.18]);
        for (const sgn of R.chance(0.5) ? [1, -1] : [-1, 1]) {
          const up = this.pierSpot(w, sgn > 0 ? door.u1 + 0.1 + pw / 2 : door.u0 - 0.1 - pw / 2, sgn, pw / 2, y0, y0 + ph, 0.5);
          if (up === null) continue;
          const pc = this.closeAt(w, up);
          drawHoursPlate(pc.bw, pc.gw, this.m, this.frameAt(w, up, y0 + ph / 2), { w: pw, h: ph, style, name: t.text, days, hours: hoursText(H), note });
          this.addOcc(w, up - pw / 2, up + pw / 2, y0, y0 + ph, 'misc');
          plateSide = sgn;
          st.shopPlates++;
          break;
        }
      }
      // the card on the glass: «Открыто» or «Закрыто»
      if (!lobby && !counter && R.chance(0.45)) {
        const uc = two ? door.u0 + (sheet ? 0.25 : 0.75) * dw : dc;
        const top = Math.min(door.y1 - door.y0, 2.15) - 0.15;
        const yc = door.y0 + Math.min(sheet && !two ? 1.72 : 1.5, top - 0.18);
        drawDoorCard(cw.bw, cw.gw, this.m, this.frameAt(w, uc, yc, gzDoor), { code, inverse: R.chance(0.35) });
        st.shopCards++;
      }
      // «24 часа» on an arm, burning day and night: read from far, so not a close thing
      if (H.all && !lobby) {
        const yb = Math.max(PAVE + 2.6 + 0.17, Math.min((w.signBand ? w.signBand.y0 : PAVE + 3.2) - 0.22, PAVE + 3.0));
        for (const sgn of [1, -1]) {
          const ub = this.pierSpot(w, sgn > 0 ? door.u1 + 0.2 : door.u0 - 0.2, sgn, 0.06, yb - 0.17, yb + 0.17, 0.4);
          if (ub === null) continue;
          const col = trade === TRADE_PHARMACY ? hex('#18A558') : R.pick(['#C8202E', '#1F4FB0', '#F2F0EA', '#18A558'].map(hex));
          drawAllDay(this.bw, this.gw, this.m, this.frameAt(w, ub, yb), { col, fg: lum(col) > 170 ? hex('#C8202E') : hex('#F6F4EE') });
          this.addOcc(w, ub - 0.06, ub + 0.06, yb - 0.17, yb + 0.17, 'bracket');
          st.shopAllDay++;
          break;
        }
      }
      // the menu in its case by the door of a cafe
      if (trade === TRADE_CAFE && R.chance(0.5)) {
        const y0 = PAVE + 1.18;
        for (const sgn of plateSide ? [-plateSide] : [1, -1]) {
          const um = this.pierSpot(w, sgn > 0 ? door.u1 + 0.29 : door.u0 - 0.29, sgn, 0.17, y0, y0 + 0.48, 0.5);
          if (um === null) continue;
          const mc = this.closeAt(w, um);
          drawMenuCase(mc.bw, mc.gw, this.m, this.frameAt(w, um, y0 + 0.24), { frame: R.pick(['#2A2420', '#1C1E1F', '#5C4A32', '#3B1F1A'].map(hex)), code, lit: R.chance(0.6), rows: menuRows(R, 7) });
          this.addOcc(w, um - 0.17, um + 0.17, y0, y0 + 0.48, 'misc');
          st.shopMenus++;
          break;
        }
      }
      // lanterns at the door of a restaurant or a hotel on a first-class street
      if ((trade === TRADE_CAFE || lobby) && (tier === 'A' || tier === 'B') && R.chance(0.3)) {
        const yl = PAVE + 2.25;
        for (const sgn of [-1, 1]) {
          const ul = this.pierSpot(w, sgn > 0 ? door.u1 + 0.22 : door.u0 - 0.22, sgn, 0.05, yl - 0.2, yl + 0.2, 0.3);
          if (ul === null) continue;
          drawLantern(this.bw, this.frameAt(w, ul, yl), {});
          this.addOcc(w, ul - 0.05, ul + 0.05, yl - 0.2, yl + 0.2, 'misc');
          st.shopLanterns++;
        }
      }
      if (room >= 1.2 && R.chance(0.5)) {
        const col = R.pick(['#1B1B1B', '#26282B', '#2E5E34', '#6B5236', '#5A1F1F'].map(hex));
        drawMat(cw.bw, this.frameAt(w, dc, PAVE, door.y0 > PAVE + 0.03 ? 0.33 : 0.03), { w: Math.min(dw - 0.1, 1.2), d: 0.5, col });
        st.shopMats++;
      }
      // tubs with a thuja, a ball of box or, in the warm months, flowers
      const pTub = lobby || trade === TRADE_CAFE ? 0.4 : trade === TRADE_FLOWERS ? 0.5 : trade === TRADE_BAKERY || trade === TRADE_BEAUTY ? 0.2 : trade === TRADE_CLOTHES || trade === TRADE_SHOES ? 0.12 : 0.04;
      if (room >= 2.4 && R.chance(pTub * D)) {
        const plant = R.chance(0.55) ? (R.chance(0.6) ? 'thuja' : 'ball') : this.summer ? 'flowers' : '';
        const s = R.range(0.36, 0.46);
        const o = {
          s, h: R.range(0.38, 0.5), round: R.chance(0.35), plant, ph: R.range(0.85, 1.25),
          col: R.pick(['#3A2C22', '#2B2D30', '#8A8C8A', '#A0553A', '#5C4A32', '#E4E0D6'].map(hex)),
          leaf: R.pick(['#2F4A2A', '#27452E', '#3A5530'].map(hex)),
          bloom: R.pick(['#C2377A', '#7A3FA8', '#D8402E', '#EDE7DA', '#E0A020'].map(hex)),
        };
        for (const sgn of plant ? [-1, 1] : []) {
          const u = sgn < 0 ? door.u0 - 0.2 - s / 2 : door.u1 + 0.2 + s / 2;
          if (!this.footFree(w, u, s / 2 + 0.05, door)) continue;
          drawTub(this.closeAt(w, u).bw, this.frameAt(w, u, PAVE, s / 2 + 0.08), o);
          st.shopTubs++;
        }
      }
      // a board on the pavement while the shop trades: against the rules of street.md 4.1, so none on a first-class
      // street and few elsewhere
      const sets = boardWords(k);
      const pBoard = tier === 'A' ? 0 : tier === 'B' ? 0.05 : tier === 'C' ? 0.14 : 0.08;
      if (sets && room >= 3 && R.chance(pBoard * D)) {
        const u = R.chance(0.5) ? door.u1 + 0.6 : door.u0 - 0.6;
        if (this.footFree(w, u, 0.35, door)) {
          const chalk = R.chance(0.6);
          const bc = this.closeAt(w, u);
          drawBoard(bc.bw, bc.gw, this.m, this.frameAt(w, u, PAVE, 0.95), {
            code, lines: R.pick(sets), col: chalk ? hex('#1E211F') : hex('#F1EFE8'), fg: chalk ? R.pick(['#F1EFE8', '#F2D060', '#F4B6C2'].map(hex)) : R.pick(['#B3261E', '#1F3E7A', '#26282B'].map(hex)),
            frame: R.pick(['#6B4A2E', '#2A2A2A', '#8E9296'].map(hex)),
          });
          st.shopBoards++;
        }
      }
    }

    // words on the glass along the top of the first windows
    const words = glassWords(k);
    let lettered = 0;
    if (words && wins.length && R.chance(0.4)) {
      const col = R.chance(0.7) ? [244, 242, 236, 235] : [201, 162, 74, 240];
      const cap = R.range(0.06, 0.085);
      const s0 = R.int(0, words.length - 1);
      const left = R.chance(0.4);
      lettered = Math.min(wins.length, 2);
      for (let i = 0; i < lettered; i++) {
        const o = wins[i];
        const n = Math.min(words.length - (i ? 2 : 0), o.u1 - o.u0 > 1.5 ? 2 : 1);
        const lines = [];
        for (let j = 0; j < n; j++) lines.push(words[(s0 + i * 2 + j) % words.length]);
        if (!lines.length || o.y1 - o.y0 < 1.4) continue;
        const uc = (o.u0 + o.u1) / 2;
        // under the head of the window, and never above the reach of a sign writer on a step ladder
        const yw = Math.min(o.y1 - 0.26 - cap, Math.max(o.y0 + 1.1, PAVE + 2.3)) - o.y0;
        drawGlassWords(this.closeAt(w, uc).gw, this.m, this.frameAt(w, uc, o.y0, gzGlass), { w: o.u1 - o.u0, lines, cap, y: yw, col, left });
        st.shopWords++;
      }
    }
    // a sign of light «Открыто» in a window of a small shop
    if (tier !== 'A' && !lobby && !counter && wins.length > lettered && R.chance(0.16)) {
      const o = wins[wins.length - 1];
      const uc = (o.u0 + o.u1) / 2;
      if (o.u1 - o.u0 > 0.8 && o.y1 - o.y0 > 1.2) {
        const pair = R.pick([['#2D6BFF', '#FF3B30'], ['#FF3B30', '#2D6BFF'], ['#22C55E', '#FF3B30'], ['#FF3B30', '#F2D060']]);
        const sc = this.closeAt(w, uc);
        // at the height of the eyes of the street, whatever the height of the window
        drawOpenSign(sc.bw, sc.gw, this.m, this.frameAt(w, uc, Math.min(o.y1 - 0.34, Math.max(o.y0 + 0.9, PAVE + 2.05)), gzGlass), { code, ring: hex(pair[0]), col: hex(pair[1]) });
        st.shopOpen++;
      }
    }
    if ((trade === TRADE_CLOTHES || trade === TRADE_SHOES) && wins.length && R.chance(0.2)) {
      const o = wins[R.int(0, wins.length - 1)];
      if (o.u1 - o.u0 > 1.3 && o.y1 - o.y0 > 1.7) {
        const uc = o.u0 + (R.chance(0.5) ? 0.4 : o.u1 - o.u0 - 0.4);
        const pc = this.closeAt(w, uc);
        drawPoster(pc.bw, pc.gw, this.m, this.frameAt(w, uc, o.y0 + 0.95, gzGlass), { col: R.pick(['#C8202E', '#1D1D1D', '#B3261E'].map(hex)), pct: R.pick([20, 30, 50, 70]) });
        st.shopPosters++;
      }
    }
    // a roller shutter over the door and the windows of a shop that is dark once it has closed
    const shut = trade === TRADE_GOODS || trade === TRADE_FOOD || trade === TRADE_BOOKS || trade === TRADE_PHARMACY || trade === TRADE_BEAUTY || trade === TRADE_SHOES || trade === TRADE_GIFTS || trade === TRADE_PHONES;
    if (shut && !H.all && shopOn(trade, ten, Math.min(23.9, H.close + 0.25), first) < DISPLAY * 0.7 && R.chance(tier === 'A' ? 0.12 : 0.3)) {
      const col = R.pick(['#B8BCBE', '#E6E6E2', '#5A4032', '#3A3D40', '#8E9296'].map(hex));
      for (const o of ops) {
        drawShutter(this.bw, this.frameAt(w, (o.u0 + o.u1) / 2, o.y0), { w: o.u1 - o.u0 - 0.02, h: o.y1 - o.y0, depth: o.type === 'shopdoor' ? SHOP_DOOR_RECESS : SHOP_GLASS_RECESS, col, code });
        st.shopShutters++;
      }
    }
  }

  // -------------------------------------------------------------------------------------------------------------
  // Heritage plaques (street.md 5.2) on named historic buildings: the name as the data gives it, nothing invented

  heritage() {
    const P = { petrine_baroque: 0.85, baroque: 0.85, classicism: 0.85, art_nouveau: 0.5, eclectic: 0.35, neoclassical_revival: 0.45, constructivism: 0.5, stalinist: 0.1 };
    for (const [bid, walls] of this.byBid) {
      const b = this.bmap.get(bid);
      if (!b || !b.n || b.nw || MODERN_NAME.test(b.n) || b.n.length > 60) continue;
      const p = P[b.ar] || (b.yr > 0 && b.yr < 1917 ? 0.3 : 0);
      const r = rng('signage.heritage', b.id);
      if (!r.chance(p * this.density)) continue;
      const sw = walls.filter((w) => w.kind === 'street' && !w.blank && w.L > 4);
      if (!sw.length) continue;
      const w = sw.reduce((a, q) => (q.L > a.L ? q : a));
      // next to the main door
      let door = null;
      for (const g of w.ground) if ((g.type === 'door' || g.type === 'arch') && (!door || Math.abs((g.u0 + g.u1) / 2 - w.L / 2) < Math.abs((door.u0 + door.u1) / 2 - w.L / 2))) door = g;
      const kind = ['info', 'marble', 'iron'][r.weighted([0.35, 0.25, 0.1])];
      const name = b.n.replace(/\s+/g, ' ').trim();
      const { year, century, arcs } = plaqueFacts(b);
      let lines;
      let W = 0.6;
      let H = 0.4;
      if (kind === 'info') {
        const nm = wrap(`«${name.toUpperCase()}»`, 26).slice(0, 2);
        lines = [
          { text: 'ОБЪЕКТ КУЛЬТУРНОГО НАСЛЕДИЯ', cap: 0.024, face: FACE.sans },
          ...nm.map((t) => ({ text: t, cap: 0.026, face: FACE.sansBold })),
          ...plaqueDateLine(year, arcs).map((t) => ({ text: t, cap: 0.022, face: FACE.sans })),
          { text: 'ПОДЛЕЖИТ ГОСУДАРСТВЕННОЙ ОХРАНЕ', cap: 0.02, face: FACE.sans },
        ];
      } else {
        const nm = wrap(name.toUpperCase(), 24).slice(0, 2);
        const arcLine = arcs.length ? `${arcs.length > 1 ? 'АРХИТЕКТОРЫ' : 'АРХИТЕКТОР'} ${arcs[0].toUpperCase()}${arcs.length > 1 ? ' И ДР.' : ''}` : '';
        lines = [
          { text: 'ПАМЯТНИК АРХИТЕКТУРЫ', cap: 0.03 },
          ...(century ? [{ text: `${century} ВЕКА`, cap: 0.026 }] : []),
          ...nm.map((t) => ({ text: t, cap: 0.026 })),
          ...(arcLine ? [{ text: arcLine, cap: 0.024 }] : []),
          { text: 'ОХРАНЯЕТСЯ ГОСУДАРСТВОМ', cap: 0.026 },
        ];
        W = kind === 'iron' ? 0.55 : 0.6;
      }
      const yc = PAVE + r.range(2.2, 2.7);
      const start = door ? (r.chance(0.5) ? door.u1 + 0.3 + W / 2 : door.u0 - 0.3 - W / 2) : w.L / 2;
      const uc = this.scan(w, start, 0, W / 2 + 0.05, yc - H / 2, yc + H / 2, 'heritage', 6);
      if (uc === null) continue;
      drawPlaque(this.bw, this.gw, this.m, this.frameAt(w, uc, yc), { W, H, mat: kind === 'info' ? 'graphite' : kind === 'iron' ? 'iron' : 'marble', lines, qr: kind === 'info' });
      this.addOcc(w, uc - W / 2, uc + W / 2, yc - H / 2, yc + H / 2, 'heritage');
      this.stats.heritage++;
      this.item('heritage', b.id, this.pos(w, uc, yc), name, w);
    }
  }

  // -------------------------------------------------------------------------------------------------------------
  // Flag brackets (street.md 5.4): flanking the main door or arch; tricolours on holidays, always on public buildings

  flags() {
    const publicIds = new Set();
    for (const p of this.tile.pois || []) {
      if (!PUBLIC_POI.test(p.k || '')) continue;
      const hit = this.nearestWall(p.x / 100, p.y / 100, 10, (w) => w.kind === 'street');
      if (hit) publicIds.add(hit.w.bid);
    }
    for (const [bid, walls] of this.byBid) {
      const b = this.bmap.get(bid);
      if (!b || b.nw) continue;
      const sw = walls.filter((w) => w.kind === 'street' && !w.blank && w.L > 5);
      if (!sw.length) continue;
      const w = sw.reduce((a, q) => (q.L > a.L ? q : a));
      const tier = this.tierOf(w);
      const pub = PUBLIC_KINDS.test(b.k || '') || publicIds.has(bid);
      const count = pub ? 2 : { A: 2, B: 2, C: 1, D: 0, E: 1 }[tier] || 0;
      const r = rng('signage.flag', b.id);
      if (!count || !(pub || r.chance(0.75 * this.density))) continue;
      let door = null;
      for (const g of w.ground) {
        if (g.type !== 'arch' && g.type !== 'door') continue;
        const sc = Math.abs((g.u0 + g.u1) / 2 - w.L / 2) - (g.type === 'arch' ? 3 : 0);
        if (!door || sc < door.sc) door = { ...g, sc };
      }
      const y = PAVE + r.range(3.0, 3.5);
      const spots = door ? [door.u0 - 0.45, door.u1 + 0.45] : [w.L / 2 - 2, w.L / 2 + 2];
      let n = 0;
      for (const u of count === 1 ? [spots[r.int(0, 1)]] : spots) {
        const uc = this.scan(w, u, 0, 0.08, y - 0.14, y + 0.14, 'flag', 1.2);
        if (uc === null) continue;
        // outside the holidays an empty holder (its flag would cost 150 triangles that the shader hides)
        drawFlag(this.bw, this.frameAt(w, uc, y), { flag: pub || this.holiday, vis: pub ? VIS.ALWAYS : VIS.HOLIDAY });
        this.addOcc(w, uc - 0.08, uc + 0.08, y - 0.14, y + 0.14, 'flag');
        n++;
      }
      if (n) {
        this.stats.flags += n;
        this.item('flag', b.id, this.pos(w, spots[0], y), pub ? 'флаг' : 'флагодержатель', w);
      }
    }
  }

  // -------------------------------------------------------------------------------------------------------------
  // Hydrant plates and gas marks (street.md 10.14)

  service() {
    const props = this.tile.props || [];
    for (let pi = 0; pi < props.length; pi++) {
      const p = props[pi];
      if (!p || p.k !== 'hydrant') continue;
      const hit = this.nearestWall(p.x / 100, p.y / 100, 15, (w) => w.kind === 'street' && !w.blank);
      if (!hit) continue;
      this.servicePlate(hit.w, hit.u, 'hydrant', hit.d, rng('signage.hydrant', p.x, p.y), `prop:${this.key}:${pi}`);
    }
    for (const w of this.streetWalls) {
      if (w.L < 6) continue;
      const r = rng('signage.service', w.bid, Math.round(w.a[0] * 10), Math.round(w.a[1] * 10));
      const nh = Math.floor((w.L / 125) * this.density + r.next());
      for (let k = 0; k < nh; k++) this.servicePlate(w, r.range(1, w.L - 1), 'hydrant', r.range(1, 6), r, `wall:${w.bid}`);
      const ng = Math.floor((w.L / 60) * 0.5 * this.density + r.next());
      for (let k = 0; k < ng; k++) this.servicePlate(w, r.range(1, w.L - 1), 'gas', r.range(1, 4), r, `wall:${w.bid}`);
    }
  }

  servicePlate(w, u, kind, d, r, id) {
    const hyd = kind === 'hydrant';
    const W = hyd ? 0.2 : 0.16;
    const H = hyd ? 0.2 : 0.2;
    const y0 = PAVE + (hyd ? r.range(2.0, 2.3) : r.range(1.5, 2.2));
    const uc = this.scan(w, u, 0, W / 2 + 0.03, y0, y0 + H, 'misc', 2);
    if (uc === null) return;
    const num = (v) => v.toFixed(1).replace('.', ',');
    const o = hyd
      ? { w: W, h: H, bg: r.chance(0.6) ? hex('#C8202E') : hex('#F2F2EE'), fg: null, lines: [{ text: 'ПГ', cap: 0.05 }, { text: `К-${r.pick(['100', '150', '200'])}`, cap: 0.022 }, { text: `${num(r.range(0.5, 3))}  ${num(d)}`, cap: 0.022 }] }
      : { w: W, h: H, bg: hex('#E8C21A'), fg: hex('#1D1D1D'), lines: [{ text: 'Г', cap: 0.06 }, { text: num(d), cap: 0.025 }] };
    if (!o.fg) o.fg = lum(o.bg) > 150 ? hex('#C8202E') : hex('#F2F2EE');
    const cw = this.closeAt(w, uc);
    drawServicePlate(cw.bw, cw.gw, this.m, this.frameAt(w, uc, y0), o);
    this.addOcc(w, uc - W / 2, uc + W / 2, y0, y0 + H, 'misc');
    this.stats.hydrants++;
    if (hyd) this.item('hydrant', id, this.pos(w, uc, y0 + H / 2), 'ПГ', w);
  }

  // -------------------------------------------------------------------------------------------------------------
  // Yards: stair plates over every stair door and intercoms beside it (street.md 3.4, 5.4); intercoms at the
  // street doors and gate wickets of houses

  yards() {
    for (const [bid, walls] of this.byBid) {
      const b = this.bmap.get(bid);
      if (!b || b.nw) continue;
      const resid = /^(apartments|residential|house|yes|dormitory|detached|terrace)$/.test(b.k || 'yes');
      const r = rng('signage.yard', b.id);
      let stair = 0;
      const order = walls.filter((w) => !w.blank && (w.kind === 'court' || (w.kind === 'street' && resid)));
      order.sort((p, q) => (p.kind === q.kind ? 0 : p.kind === 'court' ? 1 : -1));
      for (const w of order) {
        for (const g of w.ground) {
          const isDoor = g.type === 'door';
          const isGate = g.type === 'arch' && w.kind === 'street';
          if (!isDoor && !isGate) continue;
          const court = w.kind === 'court' || this.tierOf(w) === 'E';
          if (isDoor && court) {
            stair++;
            if (r.chance(0.7 * this.density)) {
              const yp = g.y1 + 0.1;
              const uc = (g.u0 + g.u1) / 2;
              const up = w.floors[1] && w.floors[1].win ? w.floors[1].win.y0 - 0.15 : g.y1 + 1;
              if (yp + 0.2 < up && this.clear(w, uc - 0.16, uc + 0.16, yp, yp + 0.2, 'misc', false)) {
                const cw = this.closeAt(w, uc);
                drawStairPlate(cw.bw, cw.gw, this.m, this.frameAt(w, uc, yp, 0.03), { n: stair, inverse: r.chance(0.3), word: theCity().signage.stair });
                this.addOcc(w, uc - 0.16, uc + 0.16, yp, yp + 0.2, 'misc');
                this.stats.stair++;
                this.item('stair', b.id, this.pos(w, uc, yp + 0.1), `${theCity().signage.stair} № ${stair}`, w);
              }
            }
          }
          if (!r.chance((isGate ? 0.6 : 0.85) * this.density)) continue;
          const y = PAVE + 1.4;
          const c = y - 0.13 < w.plinthTop + 0.05 ? 0.07 : 0;
          for (const ue of [g.u1 + 0.28, g.u0 - 0.28]) {
            if (this.clear(w, ue - 0.07, ue + 0.07, y - 0.13, y + 0.13, 'misc', false) && !w.ground.some((o) => o !== g && ue + 0.07 > o.u0 - 0.05 && ue - 0.07 < o.u1 + 0.05)) {
              drawIntercom(this.closeAt(w, ue).bw, this.frameAt(w, ue, y, c));
              this.addOcc(w, ue - 0.07, ue + 0.07, y - 0.13, y + 0.13, 'misc');
              this.stats.intercoms++;
              break;
            }
          }
        }
      }
    }
  }

  // -------------------------------------------------------------------------------------------------------------
  // Painted numbers on the ends of panel blocks (street.md 3.4, "panel number")

  panels() {
    for (const [bid, walls] of this.byBid) {
      const b = this.bmap.get(bid);
      if (!b || (b.ar !== 'khrushchev' && b.ar !== 'soviet_modernism')) continue;
      const ad = parseAddress(b.ad);
      if (!ad) continue;
      const r = rng('signage.panel', b.id);
      if (!r.chance(0.35)) continue;
      const longest = walls.reduce((a, q) => Math.max(a, q.L), 0);
      const ends = walls.filter((w) => (w.kind === 'street' || w.kind === 'court') && w.L >= 5 && w.L < longest * 0.45 && w.top > 8);
      if (!ends.length) continue;
      const w = ends.reduce((a, q) => (q.kind === 'street' && a.kind !== 'street' ? q : a));
      const text = `${ad.number}${ad.korpus ? ' к.' + ad.korpus : ''}`;
      const cap = r.range(1.0, 1.4);
      const l = layout(this.m, text, { face: FACE.condBold, cap });
      if (l.w > w.L - 1) continue;
      const y = Math.min(w.top - cap - 0.5, PAVE + r.range(5, 6.5));
      if (y < 3) continue;
      const uc = this.scan(w, w.L / 2, 0, l.w / 2 + 0.1, y, y + cap, 'misc', w.L / 2);
      if (uc === null) continue;
      drawPanelNumber(this.gw, this.m, this.frameAt(w, uc, y), { text, cap, col: r.chance(0.6) ? hex('#1D1D1D') : hex('#22305A') });
      this.addOcc(w, uc - l.w / 2, uc + l.w / 2, y, y + cap, 'misc');
      this.stats.panels++;
      this.item('panel', b.id, this.pos(w, uc, y + cap / 2), text, w);
    }
  }
}

// ---------------------------------------------------------------------------------------------------------------

/**
 * Heights to try for an address-plate set of height `h` on wall `w`, best first (street.md 3.5): the height of the
 * set on the other front of a corner, the zones' plate height, just under belt A, then on belt A beside a
 * first-floor window. A set never straddles belt A (it would hide the number plate). Above the ground floor the
 * rectangle to keep free (`top`) reaches the first-floor sill, so the set lands on a pier beside the window, not on
 * the apron under it; the last entries drop that rule.
 * @param {import('../facade/zones.js').WallZones} w
 * @param {number} h height of the set
 * @param {number|null} [yWant]
 * @returns {Array<{y: number, top: number}>}
 */
export function plateHeights(w, h, yWant = null) {
  const belt = w.beltA;
  // a city that hangs its plates lower than the pier of the zones says how high above the pavement
  const own = theCity().signage.plateY;
  const out = [];
  const late = [];
  const sillAbove = (yy) => {
    for (const f of w.floors) if (f.role !== 'g' && f.win && f.win.y0 > yy + 0.05) return f.win.y0;
    return null;
  };
  const add = (yy) => {
    if (!Number.isFinite(yy) || yy < PAVE + (own ? 2.8 : 2.9) || yy > PAVE + 5.0) return;
    if (belt && yy < belt.y1 - 0.01 && yy + h > belt.y0 + 0.01) return;
    if (out.some((c) => Math.abs(c.y - yy) < 0.02)) return;
    let top = yy + h;
    if (yy >= w.groundTop - 0.1) {
      const s = sillAbove(yy);
      if (s !== null && s < yy + h + 1.2 && s + 0.05 > top) {
        late.push({ y: yy, top });
        top = s + 0.05;
      }
    }
    out.push({ y: yy, top });
  };
  if (yWant !== null) add(yWant);
  if (own) add(PAVE + own);
  add(w.plateY);
  if (belt) add(belt.y0 - h - 0.02);
  if (belt && belt.y1 > 2.9 && belt.y1 < 4.9) add(belt.y1);
  else if (w.groundTop > 2.9 && w.groundTop < 4.7) add(w.groundTop + 0.05);
  // (over the shelf of a front door)
  if (own) for (const g of w.ground) if (g.type === 'door') add(g.y1 + 0.52);
  return out.concat(late);
}

/**
 * Last resort for a plate set: the ground-floor pier nearest `u` that is at least about as wide as the set (it may
 * overlap the surrounds of the openings beside it by 0.15), at the zones' plate height or just under belt A.
 * @param {import('../facade/zones.js').WallZones} w
 * @param {number} half half width of the set with its margin
 * @param {number} h height of the set
 * @param {number} u wanted centre
 * @returns {{u: number, y: number}|null}
 */
export function groundPierFor(w, half, h, u) {
  const ceil = (w.beltA ? w.beltA.y0 : w.groundTop) - 0.02;
  const y = Math.min(w.plateY, ceil - h);
  if (y < PAVE + 2.6) return null;
  const ops = w.ground.filter((g) => g.y1 > y && g.y0 < y + h).sort((p, q) => p.u0 - q.u0);
  let best = null;
  let bs = Infinity;
  let x = 0.15;
  for (let k = 0; k <= ops.length; k++) {
    const e = k < ops.length ? ops[k].u0 : w.L - 0.15;
    if (e - x >= 2 * half - 0.3) {
      const c = (x + e) / 2;
      const s = Math.abs(c - u) - 2 * (e - x);
      if (s < bs) {
        bs = s;
        best = { u: c, y };
      }
    }
    if (k < ops.length) x = Math.max(x, ops[k].u1);
  }
  return best;
}

/** Horizontal clearance between two kinds of things on a wall (street.md 3.5, 4.1, 5.1). */
function gapOf(a, b) {
  if ((a === 'sign' && b === 'plaque') || (a === 'plaque' && b === 'sign')) return 2;
  if (b === 'hood' || b === 'pipe') return 0.04;
  if (a === 'plate' || b === 'plate') return 0.3;
  if (b === 'ris') return 0.1;
  if (b === 'pil') return 0.05;
  return 0.12;
}
function vgapOf(a, b) {
  if ((a === 'sign' && b === 'plaque') || (a === 'plaque' && b === 'sign')) return 1;
  return 0.05;
}

/** Way segments of a tile in plan metres. */
function prepWays(tile) {
  const segs = [];
  for (const w of tile.ways || []) {
    const pl = w && w.pl;
    if (!pl || pl.length < 4 || w.tn || w.br) continue;
    const foot = FOOT.has(w.k);
    for (let k = 0; k + 3 < pl.length; k += 2) {
      const ax = pl[k] / 100;
      const ay = pl[k + 1] / 100;
      const bx = pl[k + 2] / 100;
      const by = pl[k + 3] / 100;
      const len = Math.hypot(bx - ax, by - ay);
      if (len < 0.5) continue;
      segs.push({ ax, ay, tx: (bx - ax) / len, ty: (by - ay) / len, len, way: w, foot });
    }
  }
  return segs;
}

/** Centre of a ring given in centimetres, metres. */
function ringCentre(ring) {
  if (!ring || ring.length < 6) return null;
  let x = 0;
  let y = 0;
  const n = ring.length >> 1;
  for (let k = 0; k < ring.length; k += 2) {
    x += ring[k];
    y += ring[k + 1];
  }
  return [x / n / 100, y / n / 100];
}

const dist = (p, q) => Math.hypot(p[0] - q[0], p[1] - q[1]);
const now = () => (typeof performance !== 'undefined' ? performance.now() : Date.now());

/**
 * What a heritage plaque may say about when and by whom a building was built (street.md 5.2), from its data
 * (docs/data-format.md Building `yr`, `ys`, `arc`). An exact year (`ys` 1..4, or none) is printed as it is. An
 * approximate one (`ys` >= 5: a registry year or one derived from a range) is never printed: the plaque gives
 * only its century, and only when the year lies 25 years or more from the turn of a century, so that the
 * estimate cannot fall into the next one.
 * @param {{yr?: number, ys?: number, arc?: string}} b
 * @returns {{year: string, century: string, arcs: string[]}} `year` «1834 г.» or «XIX в.» or '', `century`
 *   the Roman numeral or '', `arcs` the architects, first named first
 */
export function plaqueFacts(b) {
  const yr = b.yr > 0 ? b.yr : 0;
  const approx = b.ys >= 5;
  const pos = (yr - 1) % 100;
  const century = yr > 1600 && yr < 2000 && (!approx || (pos >= 25 && pos <= 74)) ? roman(Math.floor((yr - 1) / 100) + 1) : '';
  const year = !yr ? '' : approx ? (century ? `${century} в.` : '') : `${yr} г.`;
  const arcs = String(b.arc || '')
    .split(';')
    .map((t) => t.replace(/\s+/g, ' ').trim())
    .filter(Boolean);
  return { year, century, arcs };
}

/** The date line of an info plaque: «1900 г., арх. Ф. М. Вержбицкий», «арх. И. И. Цим и др.», or none. */
export function plaqueDateLine(year, arcs) {
  const arc = arcs.length ? `арх. ${arcs[0]}${arcs.length > 1 ? ' и др.' : ''}` : '';
  const t = [year, arc].filter(Boolean).join(', ');
  return t ? [t] : [];
}

function roman(n) {
  const R = [[10, 'X'], [9, 'IX'], [5, 'V'], [4, 'IV'], [1, 'I']];
  let s = '';
  for (const [v, t] of R) {
    while (n >= v) {
      s += t;
      n -= v;
    }
  }
  return s;
}

