/**
 * The roofscape and the rainwater goods: everything that stands on a roof or hangs from its eaves, written
 * into the building mesh of the tile (DOM-free: runs in the mesh worker, and in node for the unit tests).
 *
 * docs/style/architecture.md 2.5 ("Roofscape", "Drainpipes"), 5.4 (roof colours), 6.4 (firewalls), 7 (mansards):
 * chimney stacks along the ridges and on the firewalls, dormers, firewall crests, the roof-edge rail, ridge and
 * hip caps, exit hatches, aerials, snow guards, ladders and walkways; parapets, lift machine rooms and vents on
 * the flat roofs of Soviet and modern blocks; drainpipes with funnels and outlets on the street fronts and in the
 * yards (`addDrainpipes`, drawn with the relief of the facades).
 *
 * Three calls hook it into geom/buildings.js:
 *
 * ```js
 * roofscapeTile(tile, opts);                              // once per tile (every level), before its volumes
 * const roof = buildRoof(rings, { ..., b });              // roofs.js decides the shape
 * ...the volume writes its walls and the roof triangles (aSurf.x = 1)...
 * addRoofscape(mb, b, rings, flags, roof, { lod, top, base, stats, vp });   // near and mid, after its roof
 * addDrainpipes(shell, vp, { cell, seed, surfW, color, stats });            // the relief of one quarter
 * ```
 *
 * `addRoofscape` does two things.
 * 1. It finds the roof triangles the volume has just written (surface code 1) and gives them their covering:
 *    a surface code from `ROOF_SURF`, the sheet-metal colour of 5.4 (the tagged colour `rc` wins), and the
 *    parameters the roof shader needs. The geometry is not touched.
 * 2. It appends the roofscape. At `lod: 'mid'` only what is seen from the air at a distance remains: firewall
 *    crests, the larger chimney stacks, machine rooms.
 * Everything is seeded from the building id, so a building looks the same on every visit and at both levels.
 *
 * ## Vertex attributes of the surfaces written here
 *
 * `aSurf.x` is one of `ROOF_SURF` (codes 64..127 belong to the roofs), `aSurf.w` and `aSeed` are those of the
 * building, `color` is the linear base colour, `aWall` is 0. Per code:
 *
 * | code | surface | `uv` | `aSurf.y` | `aSurf.z` |
 * |---|---|---|---|---|
 * | 64 `METAL` | standing-seam sheet metal | metres along the eaves, metres up the slope | seam pitch in cm (55..70) | bits of `METAL_FLAG` |
 * | 65 `FLAT` | felt or gravel on a flat roof | plan metres | 0 felt, 1 gravel | 0 |
 * | 66 `SCALES` | zinc scales (turrets, old mansards) | as 64 | 0 | 0 |
 * | 67 `GILT` | gilding | as 64 (domes: metres around the base, metres up the meridian) | 0 | 0 |
 * | 68 `PATINA` | green copper | as 67 | 0 | 0 |
 * | 69 `DOME` | sheet metal on a dome, cone or spire, seams along the meridians | as 67 | seam pitch in cm | bits of `METAL_FLAG` |
 * | 70 `GLASS` | glass roof | as 64 | 0 | 0 |
 * | 72 `MASONRY` | chimney stacks, crests, parapets, machine rooms | metres around, metres up | 0 plaster, 1 brick, 2 panel | 1 = top face with flues |
 * | 73 `SHEET` | plain sheet metal: caps, hoods, dormer roofs, hatches | metres | 0 | 0 |
 * | 74 `PIPE` | drainpipes and funnels | metres around, metres along | 0 bare zinc, 1 painted | 0 |
 * | 75 `DORMER` | front of a dormer with its louvre or glass | 0..1 across, 0..1 up | 0 triangular, 1 round-headed | 0 |
 * | 76 `RAIL` | cut-out drawn by the shader, raised by the vertex shader | along (see below), metres up | 0 edge rail, 1 snow guard, 2 aerial | aerial: height in dm |
 * | 77 `LADDER` | cut-out lying on the roof | 0..1 across, metres along | 0 ladder, 1 walkway board | 0 |
 *
 * `RAIL` quads are stored flat (all four corners on the base line) and the roof material lifts each vertex by
 * `uv.y` metres. The shadow pass and anything else that reads the positions therefore sees nothing: a
 * cut-out must not cast the shadow of a solid quad. For the edge rail and the snow guard `uv.x` counts posts
 * (integers are post positions); for an aerial it runs -1..1 across the mast.
 */
import { Rng, seedFrom, hashFloat } from '../../core/rng.js';
import { pointInRings } from './poly.js';
import { PARTY, STREET, LINE_RIDGE, LINE_HIP, LINE_VERGE, LINE_STRIDE, EAVE_STRIDE, ROOF_STRIDE } from './roofs.js';
import { ringSegments, KIND_STREET, KIND_COURT } from '../facade/segments.js';
import { segmentZones } from '../facade/zones.js';

/** Surface codes written to `aSurf.x` (64..127 are reserved for roofs). */
export const ROOF_SURF = Object.freeze({
  METAL: 64,
  FLAT: 65,
  SCALES: 66,
  GILT: 67,
  PATINA: 68,
  DOME: 69,
  GLASS: 70,
  MASONRY: 72,
  SHEET: 73,
  PIPE: 74,
  DORMER: 75,
  RAIL: 76,
  LADDER: 77,
});

/** Bits of `aSurf.z` on `METAL` and `DOME` surfaces. */
export const METAL_FLAG = Object.freeze({
  RUST: 1, // rust streaks (weathered galvanised steel)
  PATCHES: 2, // patches of new sheets
  PAINT: 4, // painted (oxide red, brown, green, dark grey): duller, fades
  WINDOWS: 8, // steep slope of a present-day mansard: roof windows
  LOW: 16, // flat or nearly flat: no gutter, weak seams
  FRESH: 32, // new galvanised steel: bright, the most specular
});

const SURF_WALL = 0;
const SURF_ROOF = 1;
const SURF_GABLE = 3;

/* ------------------------------------------------------------------------------------------- colours */

const LIN = new Uint8Array(256);
for (let i = 0; i < 256; i++) {
  const s = i / 255;
  LIN[i] = Math.round((s <= 0.04045 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4)) * 255);
}
const clampByte = (v) => (v < 0 ? 0 : v > 255 ? 255 : Math.round(v));

/** `#rrggbb` -> sRGB bytes, or null. */
function hexRgb(hex) {
  if (typeof hex !== 'string' || !/^#[0-9a-fA-F]{6}$/.test(hex)) return null;
  const v = parseInt(hex.slice(1), 16);
  return [(v >> 16) & 255, (v >> 8) & 255, v & 255];
}
/** sRGB bytes -> linear bytes (what the `color` attribute holds). */
const toLinear = (c) => [LIN[clampByte(c[0])], LIN[clampByte(c[1])], LIN[clampByte(c[2])]];
const lin = (hex) => toLinear(hexRgb(hex));

function hsv(c) {
  const r = c[0] / 255;
  const g = c[1] / 255;
  const b = c[2] / 255;
  const mx = Math.max(r, g, b);
  const mn = Math.min(r, g, b);
  const d = mx - mn;
  let h = 0;
  if (d > 1e-6) {
    if (mx === r) h = ((g - b) / d + 6) % 6;
    else if (mx === g) h = (b - r) / d + 2;
    else h = (r - g) / d + 4;
  }
  return [h * 60, mx > 0 ? d / mx : 0, mx];
}

/** Value and saturation jitter around a palette entry (5.6): value +-`amount`, saturation +-8 %. */
function jitter(c, r, amount) {
  const k = 1 + (r.next() - 0.5) * 2 * amount;
  const g = (c[0] + c[1] + c[2]) / 3;
  const sat = 1 + (r.next() - 0.5) * 0.16;
  return [clampByte((g + (c[0] - g) * sat) * k), clampByte((g + (c[1] - g) * sat) * k), clampByte((g + (c[2] - g) * sat) * k)];
}

const F = METAL_FLAG;
/** Sheet-metal roofs of 5.4: hex, weight on pre-1917 and Stalinist houses, flags. */
const METALS = [
  ['#a7adb0', 0.27, F.FRESH], // roof.galv: new galvanised steel
  ['#8b9195', 0.28, 0], // roof.zinc: weathered galvanised (rust streaks on 30 %)
  ['#8a4636', 0.18, F.PAINT], // roof.red: oxide red
  ['#6e4b3b', 0.1, F.PAINT], // roof.brown
  ['#5a5e61', 0.1, F.PAINT], // roof.dark
  ['#4f6b57', 0.07, F.PAINT], // roof.green
];
/** Weights of the same six for later pitched roofs: mostly bare steel. */
const W_SOVIET = [0.34, 0.44, 0.06, 0.05, 0.09, 0.02];
const W_INDUSTRIAL = [0.15, 0.5, 0.1, 0.1, 0.15, 0];
const W_OLD = METALS.map((m) => m[1]);

const C_BITUMEN = '#3c3d3e';
const C_BITUMEN_OLD = '#4a4b4c';
const C_GRAVEL = '#8d8c86';
const C_GILT = '#d4af37';
const C_PATINA = '#6fa28f';
const C_SCALES = '#5b6166';
const C_ZINC = '#8b9195';
const C_GALV = '#a7adb0';
const C_CEMENT = '#9e9a91';
const C_OCHRE = '#b9a276';
const C_BRICK = '#84493a';
const C_BRICK_OLD = '#6b3d33';
const C_SILICATE = '#cfcdc5';
const C_PANEL = '#bebdb6';
const C_WOOD = '#6b6257';
const C_IRON = '#33363a';

const PRE_1917 = new Set(['petrine_baroque', 'baroque', 'classicism', 'eclectic', 'brick_style', 'art_nouveau', 'neoclassical_revival']);
const SOVIET_STYLES = new Set(['constructivism', 'stalinist', 'khrushchev', 'soviet_modernism']);
const RELIGIOUS = new Set(['church', 'cathedral', 'chapel', 'temple', 'mosque', 'synagogue', 'monastery', 'bell_tower', 'campanile']);
/** Volumes that carry nothing on the roof and no pipes: sheds, canopies, technical structures. */
const BARE_KINDS = new Set([
  'garage', 'garages', 'shed', 'roof', 'carport', 'transformer_tower', 'service', 'container', 'ruins', 'bunker', 'storage_tank',
  'silo', 'chimney', 'gasometer', 'cooling_tower', 'hut', 'toilets', 'kiosk', 'greenhouse', 'tower', 'water_tower',
  'communications_tower', 'lighthouse', 'canopy', 'porch', 'balcony', 'bridge', 'tent', 'guardhouse', 'hangar',
]);
const RADIAL = new Set(['dome', 'onion', 'cone', 'pyramidal']);

/**
 * @typedef {Object} RoofLook
 * @property {number} code `ROOF_SURF` code of the covering
 * @property {number} y value of `aSurf.y`
 * @property {number} z value of `aSurf.z`
 * @property {number[]} color linear bytes
 * @property {number[]} srgb the same colour in sRGB bytes
 * @property {number[]|null} color2 a second colour for a re-roofed part of the roof (linear bytes)
 * @property {number} z2 flags of the second colour
 * @property {boolean} metal standing-seam metal
 * @property {boolean} fresh re-roofed with new galvanised steel
 */

/**
 * The covering of a roof (5.4): surface code, colour and shader parameters.
 * @param {Object} b Building or Part of the data format
 * @param {import('./roofs.js').RoofResult} roof
 * @returns {RoofLook}
 */
export function roofLook(b, roof) {
  // Parts of one building share the choice; with p = 0.15 a part was re-roofed in another colour (5.4).
  const own = b.b !== undefined ? b.b : b.id;
  const r = new Rng(seedFrom('roof', own));
  const rPart = new Rng(seedFrom('roof-part', b.id, Math.round((Number(b.h) || 0) * 10)));
  const tagged = hexRgb(b.rc);
  const rm = b.rm;
  const era = b.era || 'historic';
  const shape = roof.shape;
  const isFlat = roof.built === 'flat';
  const radial = RADIAL.has(shape) || (RADIAL.has(b.rs) && roof.built !== 'flat');
  const pitchCm = 55 + Math.floor(r.next() * 16);
  /** @type {RoofLook} */
  const look = { code: ROOF_SURF.METAL, y: pitchCm, z: 0, color: [0, 0, 0], srgb: [0, 0, 0], color2: null, z2: 0, metal: true, fresh: false };
  const set = (code, c, y, z) => {
    look.code = code;
    look.srgb = [Math.min(c[0], 228), Math.min(c[1], 228), Math.min(c[2], 228)];
    look.color = toLinear(look.srgb);
    look.y = y;
    look.z = z;
    look.metal = code === ROOF_SURF.METAL;
    return look;
  };
  const taggedFlags = () => {
    const [, s, v] = hsv(tagged);
    return s < 0.14 && v > 0.42 ? (v > 0.62 ? F.FRESH : 0) : F.PAINT;
  };

  if (rm === 'gold' || (tagged && (radial || b.nw) && isGold(tagged))) return set(ROOF_SURF.GILT, hexRgb(C_GILT), 0, 0);
  if (rm === 'copper') return set(ROOF_SURF.PATINA, tagged || hexRgb(C_PATINA), 0, 0);
  if (rm === 'glass') return set(ROOF_SURF.GLASS, tagged || [96, 122, 134], 0, 0);

  if (radial) {
    if (tagged) {
      const [h, s] = hsv(tagged);
      if (s > 0.2 && h > 140 && h < 185) return set(ROOF_SURF.PATINA, tagged, 0, 0);
      return set(ROOF_SURF.DOME, tagged, pitchCm, taggedFlags());
    }
    // 5.4: turrets and domes are zinc grey, dark scales or green patina; some church domes are gilded
    const u = r.next();
    if (RELIGIOUS.has(b.k) && (shape === 'onion' || shape === 'dome') && u < 0.25) return set(ROOF_SURF.GILT, hexRgb(C_GILT), 0, 0);
    if (u < 0.4) return set(ROOF_SURF.PATINA, jitter(hexRgb(C_PATINA), r, 0.05), 0, 0);
    if (u < 0.62) return set(ROOF_SURF.SCALES, jitter(hexRgb(C_SCALES), r, 0.05), 0, 0);
    if (u < 0.88) return set(ROOF_SURF.DOME, jitter(hexRgb(C_ZINC), r, 0.05), pitchCm, 0);
    return set(ROOF_SURF.DOME, jitter(hexRgb(C_GALV), r, 0.04), pitchCm, F.FRESH);
  }

  if (isFlat) {
    const old = era === 'historic' && !SOVIET_STYLES.has(b.ar) && b.ar !== 'contemporary' && b.ar !== 'utility' && b.ar !== 'industrial';
    if (rm === 'tar_paper' || rm === 'concrete' || (!old && rm !== 'metal' && rm !== 'stal')) {
      if (tagged) return set(ROOF_SURF.FLAT, tagged, 0, 0);
      const u = r.next();
      if (era === 'modern' || b.ar === 'contemporary') {
        return u < 0.6 ? set(ROOF_SURF.FLAT, jitter(hexRgb(C_GRAVEL), r, 0.05), 1, 0) : set(ROOF_SURF.FLAT, jitter(hexRgb(u < 0.85 ? C_BITUMEN : '#77777a'), r, 0.05), 0, 0);
      }
      return set(ROOF_SURF.FLAT, jitter(hexRgb(u < 0.7 ? C_BITUMEN : C_BITUMEN_OLD), r, 0.06), 0, 0);
    }
    // a flat top on an old house is a low sheet-metal roof
    if (tagged) return set(ROOF_SURF.METAL, tagged, pitchCm, taggedFlags() | F.LOW);
    const k = r.weighted(W_OLD);
    return set(ROOF_SURF.METAL, jitter(hexRgb(METALS[k][0]), r, 0.05), pitchCm, metalFlags(k, r) | F.LOW);
  }

  if (tagged) {
    set(ROOF_SURF.METAL, tagged, pitchCm, taggedFlags());
  } else {
    const weights = b.ar === 'industrial' ? W_INDUSTRIAL : SOVIET_STYLES.has(b.ar) && b.ar !== 'stalinist' && b.ar !== 'constructivism' ? W_SOVIET : era === 'modern' ? W_SOVIET : W_OLD;
    let k = r.weighted(weights);
    const mansardAdded = roof.mansard && PRE_1917.has(b.ar) && b.ar !== 'petrine_baroque' && b.rs !== 'mansard' && b.rs !== 'gambrel';
    if (mansardAdded && k > 1 && r.next() < 0.7) k = r.next() < 0.6 ? 0 : 4; // present-day mansards are grey sheet metal (7)
    // oxide red fades towards #9a5f4c (5.4): from the air a city of fresh minium reads as a field of brick red
    const base = k === 2 ? fadeRed(r.next()) : hexRgb(METALS[k][0]);
    set(ROOF_SURF.METAL, jitter(base, r, 0.08), pitchCm, metalFlags(k, r));
    look.fresh = k === 0;
    // One house may have two colours: a re-roofed half (5.4, p = 0.15).
    if (rPart.next() < 0.15) {
      let k2 = rPart.weighted(weights);
      if (k2 === k) k2 = k === 0 ? 1 : 0;
      look.color2 = toLinear(jitter(k2 === 2 ? fadeRed(rPart.next()) : hexRgb(METALS[k2][0]), rPart, 0.05));
      look.z2 = metalFlags(k2, rPart);
    }
  }
  return look;
}

/** Oxide red after `t` of its fading (0.3..1 of the way from #8a4636 to the faded #9a5f4c, and a little greyer). */
function fadeRed(t) {
  const a = hexRgb('#8a4636');
  const b = hexRgb('#9a5f4c');
  const k = 0.3 + 0.7 * t;
  const c = a.map((v, i) => v + (b[i] - v) * k);
  const g = (c[0] + c[1] + c[2]) / 3;
  return c.map((v) => Math.round(g + (v - g) * (0.92 - 0.12 * t)));
}

function metalFlags(k, r) {
  let z = METALS[k][2];
  if (k === 1 && r.next() < 0.3) z |= F.RUST;
  else if (k !== 0 && r.next() < 0.12) z |= F.RUST;
  if (k !== 0 && r.next() < 0.3) z |= F.PATCHES;
  return z;
}

function isGold(c) {
  const [h, s, v] = hsv(c);
  return h >= 36 && h <= 62 && s > 0.55 && v > 0.7;
}

/* -------------------------------------------------------------------------------------- tile context */

/**
 * What `addRoofscape` knows about the rest of the tile: the mouths of carved passages (no drainpipe in an
 * arch) and the other volumes (nothing is put on a roof where another volume stands).
 * @type {{mouths: Map<any, number[]>, volumes: Array<{b: Object, x0: number, y0: number, x1: number, y1: number, lo: number, hi: number, rings: number[][]|null}>}|null}
 */
let tileCtx = null;
/** False while a tile is built with `roofscape: false`: `addRoofscape` then leaves the volumes plain. */
let enabled = true;

/**
 * Tell the roofscape which tile is being built. Call it once per tile before the volumes; `addRoofscape`
 * works without it, only less well (pipes may hang in an arch, a chimney may stand inside a tower).
 * @param {Object|null} tile decoded Tile of the data format, or null to forget the last one
 * @param {{roofscape?: boolean}} [opts] the options of `buildBuildings`: `roofscape: false` switches everything
 *   off until the next call (plain volumes with the roof code 1, as the mesher wrote them)
 */
export function roofscapeTile(tile, opts) {
  tileCtx = null;
  enabled = !(opts && opts.roofscape === false);
  if (!tile || !enabled) return;
  const mouths = new Map();
  const volumes = [];
  const add = (b, drawn) => {
    if (!b || !Array.isArray(b.p) || !Array.isArray(b.p[0])) return;
    if (Array.isArray(b.ao) && b.ao.length) {
      const list = [];
      for (const m of b.ao) {
        const ring = b.p[m[0]];
        if (!ring) continue;
        const n = ring.length >> 1;
        const k = m[1];
        if (!(k >= 0 && k < n)) continue;
        const k1 = (k + 1) % n;
        const ax = ring[2 * k] / 100;
        const ay = ring[2 * k + 1] / 100;
        const ex = ring[2 * k1] / 100 - ax;
        const ey = ring[2 * k1 + 1] / 100 - ay;
        const l = Math.hypot(ex, ey) || 1;
        list.push(ax + (ex / l) * (m[2] / 100), ay + (ey / l) * (m[2] / 100), ax + (ex / l) * (m[3] / 100), ay + (ey / l) * (m[3] / 100));
      }
      if (list.length) mouths.set(b.id, list);
    }
    if (!drawn) return;
    const o = b.p[0];
    let x0 = Infinity;
    let y0 = Infinity;
    let x1 = -Infinity;
    let y1 = -Infinity;
    for (let i = 0; i < o.length; i += 2) {
      if (o[i] < x0) x0 = o[i];
      if (o[i] > x1) x1 = o[i];
      if (o[i + 1] < y0) y0 = o[i + 1];
      if (o[i + 1] > y1) y1 = o[i + 1];
    }
    const h = Number(b.h) || 0;
    const rh = b.rs === 'flat' ? 0 : Math.max(0, Number(b.rh) || 0);
    volumes.push({ b, x0: x0 / 100, y0: y0 / 100, x1: x1 / 100, y1: y1 / 100, lo: b.mh > 0 ? Number(b.mh) : 0, hi: h - Math.min(rh, h), rings: null });
  };
  for (const b of tile.buildings || []) add(b, !(b && b.hp));
  for (const b of tile.parts || []) add(b, true);
  tileCtx = { mouths, volumes };
}

/** True when the point at height `y` (metres above the ground) lies inside the walls of another volume. */
function insideOther(self, x, y, h) {
  if (!tileCtx) return false;
  const vs = tileCtx.volumes;
  for (let i = 0; i < vs.length; i++) {
    const v = vs[i];
    if (v.b === self || x < v.x0 || x > v.x1 || y < v.y0 || y > v.y1) continue;
    if (h < v.lo - 0.05 || h > v.hi - 0.1) continue;
    if (!v.rings) v.rings = v.b.p.map((ring) => ring.map((c) => c / 100));
    if (pointInRings(x, y, v.rings)) return true;
  }
  return false;
}

/* ------------------------------------------------------------------------------------------ helpers */

const q8 = (v) => {
  const r = Math.round(v * 127);
  return r < -127 ? -127 : r > 127 ? 127 : r;
};

/** Heights of a roof soup under a point, through a coarse grid of its triangles. */
class RoofSurface {
  /** @param {number[]} soup roof triangles of roofs.js (`ROOF_STRIDE` numbers per vertex) */
  constructor(soup) {
    this.soup = soup;
    const S = ROOF_STRIDE;
    let x0 = Infinity;
    let y0 = Infinity;
    let x1 = -Infinity;
    let y1 = -Infinity;
    for (let i = 0; i < soup.length; i += S) {
      if (soup[i] < x0) x0 = soup[i];
      if (soup[i] > x1) x1 = soup[i];
      if (soup[i + 1] < y0) y0 = soup[i + 1];
      if (soup[i + 1] > y1) y1 = soup[i + 1];
    }
    const nt = soup.length / (3 * S);
    const cell = Math.max(2, Math.sqrt(((x1 - x0) * (y1 - y0)) / Math.max(1, nt)) * 1.5);
    this.x0 = x0;
    this.y0 = y0;
    this.cell = cell;
    this.nx = Math.max(1, Math.ceil((x1 - x0) / cell));
    this.ny = Math.max(1, Math.ceil((y1 - y0) / cell));
    const cells = new Array(this.nx * this.ny);
    for (let t = 0; t < nt; t++) {
      const o = t * 3 * S;
      const ax = Math.min(soup[o], soup[o + S], soup[o + 2 * S]);
      const bx = Math.max(soup[o], soup[o + S], soup[o + 2 * S]);
      const ay = Math.min(soup[o + 1], soup[o + S + 1], soup[o + 2 * S + 1]);
      const by = Math.max(soup[o + 1], soup[o + S + 1], soup[o + 2 * S + 1]);
      const i0 = Math.max(0, Math.floor((ax - x0) / cell));
      const i1 = Math.min(this.nx - 1, Math.floor((bx - x0) / cell));
      const j0 = Math.max(0, Math.floor((ay - y0) / cell));
      const j1 = Math.min(this.ny - 1, Math.floor((by - y0) / cell));
      for (let j = j0; j <= j1; j++) {
        for (let i = i0; i <= i1; i++) {
          const c = j * this.nx + i;
          (cells[c] || (cells[c] = [])).push(o);
        }
      }
    }
    this.cells = cells;
  }

  /** Highest roof surface above the point, or NaN outside the roof. */
  at(x, y) {
    const i = Math.floor((x - this.x0) / this.cell);
    const j = Math.floor((y - this.y0) / this.cell);
    if (i < 0 || j < 0 || i >= this.nx || j >= this.ny) return NaN;
    const list = this.cells[j * this.nx + i];
    if (!list) return NaN;
    const s = this.soup;
    const S = ROOF_STRIDE;
    let best = NaN;
    for (let k = 0; k < list.length; k++) {
      const o = list[k];
      const ax = s[o];
      const ay = s[o + 1];
      const bx = s[o + S];
      const by = s[o + S + 1];
      const cx = s[o + 2 * S];
      const cy = s[o + 2 * S + 1];
      const d = (bx - ax) * (cy - ay) - (cx - ax) * (by - ay);
      if (Math.abs(d) < 1e-9) continue;
      const u = ((x - ax) * (cy - ay) - (cx - ax) * (y - ay)) / d;
      const v = ((bx - ax) * (y - ay) - (x - ax) * (by - ay)) / d;
      if (u < -1e-6 || v < -1e-6 || u + v > 1 + 1e-6) continue;
      const h = s[o + 2] + u * (s[o + S + 2] - s[o + 2]) + v * (s[o + 2 * S + 2] - s[o + 2]);
      if (!(h <= best)) best = h;
    }
    return best;
  }
}

/** Last vertex count seen per mesh buffer: where the vertices of the current volume begin. */
const LAST = new WeakMap();

/**
 * Writes roofscape geometry into a MeshBuf. Points are given in the plan frame of roofs.js: x east, y north,
 * h metres above the eaves line; triangles counter-clockwise seen from outside.
 */
class Emitter {
  constructor(mb, top, seed, surfW) {
    this.mb = mb;
    this.top = top;
    this.seed = seed;
    this.surfW = surfW;
    this.code = 0;
    this.py = 0;
    this.pz = 0;
    this.c = [128, 128, 128];
    this.tris = 0;
    const a = mb.a;
    this.has = { color: !!a.color, uv: !!a.uv, aSurf: !!a.aSurf, aSeed: !!a.aSeed, normal: !!a.normal };
  }

  /** Material of the faces that follow. */
  mat(code, color, y = 0, z = 0) {
    this.code = code;
    this.c = color;
    this.py = y;
    this.pz = z;
  }

  vert(x, y, h, nx, ny, nh, u, v) {
    const mb = this.mb;
    const i = mb.vertex();
    const a = mb.a;
    const has = this.has;
    a.position[i * 3] = x;
    a.position[i * 3 + 1] = this.top + h;
    a.position[i * 3 + 2] = -y;
    if (has.normal) {
      a.normal[i * 3] = q8(nx);
      a.normal[i * 3 + 1] = q8(nh);
      a.normal[i * 3 + 2] = q8(-ny);
    }
    if (has.color) {
      a.color[i * 3] = this.c[0];
      a.color[i * 3 + 1] = this.c[1];
      a.color[i * 3 + 2] = this.c[2];
    }
    if (has.uv) {
      a.uv[i * 2] = u;
      a.uv[i * 2 + 1] = v;
    }
    if (has.aSurf) {
      a.aSurf[i * 4] = this.code;
      a.aSurf[i * 4 + 1] = this.py;
      a.aSurf[i * 4 + 2] = this.pz;
      a.aSurf[i * 4 + 3] = this.surfW;
    }
    if (has.aSeed) a.aSeed[i] = this.seed;
    return i;
  }

  /** A flat triangle a, b, c with texture coordinates. */
  tri(ax, ay, ah, bx, by, bh, cx, cy, ch, ua, va, ub, vb, uc, vc) {
    const ux = bx - ax;
    const uy = by - ay;
    const uh = bh - ah;
    const vx = cx - ax;
    const vy = cy - ay;
    const vh = ch - ah;
    let nx = uy * vh - uh * vy;
    let ny = uh * vx - ux * vh;
    let nh = ux * vy - uy * vx;
    const l = Math.hypot(nx, ny, nh) || 1;
    nx /= l;
    ny /= l;
    nh /= l;
    const i = this.vert(ax, ay, ah, nx, ny, nh, ua, va);
    this.vert(bx, by, bh, nx, ny, nh, ub, vb);
    this.vert(cx, cy, ch, nx, ny, nh, uc, vc);
    this.mb.tri(i, i + 1, i + 2);
    this.tris++;
  }

  /** A flat quad a, b, c, d; uv (u0, v0) at a, (u1, v0) at b, (u1, v1) at c, (u0, v1) at d. */
  quad(ax, ay, ah, bx, by, bh, cx, cy, ch, dx, dy, dh, u0, v0, u1, v1) {
    const ux = bx - ax;
    const uy = by - ay;
    const uh = bh - ah;
    const vx = dx - ax;
    const vy = dy - ay;
    const vh = dh - ah;
    let nx = uy * vh - uh * vy;
    let ny = uh * vx - ux * vh;
    let nh = ux * vy - uy * vx;
    const l = Math.hypot(nx, ny, nh) || 1;
    nx /= l;
    ny /= l;
    nh /= l;
    const i = this.vert(ax, ay, ah, nx, ny, nh, u0, v0);
    this.vert(bx, by, bh, nx, ny, nh, u1, v0);
    this.vert(cx, cy, ch, nx, ny, nh, u1, v1);
    this.vert(dx, dy, dh, nx, ny, nh, u0, v1);
    this.mb.quad(i, i + 1, i + 2, i + 3);
    this.tris += 2;
  }

  /**
   * An upright box: centre, unit axis (ux, uy), half length along it, half width across, from `hb` to `ht`.
   * Four sides and the top. `topMat` switches the material for the top face: `[code, color, y, z]`.
   */
  box(cx, cy, ux, uy, hl, hw, hb, ht, topMat) {
    const px = -uy;
    const py = ux;
    const x = [cx - ux * hl - px * hw, cx + ux * hl - px * hw, cx + ux * hl + px * hw, cx - ux * hl + px * hw];
    const y = [cy - uy * hl - py * hw, cy + uy * hl - py * hw, cy + uy * hl + py * hw, cy - uy * hl + py * hw];
    let u = 0;
    for (let k = 0; k < 4; k++) {
      const k1 = (k + 1) & 3;
      const w = k & 1 ? 2 * hw : 2 * hl;
      this.quad(x[k], y[k], hb, x[k1], y[k1], hb, x[k1], y[k1], ht, x[k], y[k], ht, u, 0, u + w, ht - hb);
      u += w;
    }
    if (topMat) this.mat(topMat[0], topMat[1], topMat[2], topMat[3]);
    this.quad(x[0], y[0], ht, x[1], y[1], ht, x[2], y[2], ht, x[3], y[3], ht, -hl, -hw, hl, hw);
  }

  /**
   * A wall strip standing on the line a -> b with the roof on its left: outer face on the line, inner face
   * `t` to the left, a cap on top. `ca` / `cb` are the heights of the strip at the two ends.
   * @param {number} ends bit 1: close the end at a, bit 2: at b
   * @param {number[]} capMat `[code, color, y, z]` of the cap
   */
  curb(ax, ay, ah, bx, by, bh, ca, cb, t, sink, ends, capMat, inner = true) {
    const dx = bx - ax;
    const dy = by - ay;
    const len = Math.hypot(dx, dy);
    if (len < 0.05) return;
    const nx = (-dy / len) * t;
    const ny = (dx / len) * t;
    const code = this.code;
    const col = this.c;
    const py = this.py;
    const pz = this.pz;
    // outer
    this.quad(ax, ay, ah, bx, by, bh, bx, by, bh + cb, ax, ay, ah + ca, 0, 0, len, cb);
    // inner
    if (inner) this.quad(bx + nx, by + ny, bh - sink, ax + nx, ay + ny, ah - sink, ax + nx, ay + ny, ah + ca, bx + nx, by + ny, bh + cb, 0, -sink, len, cb);
    if (ends & 1) this.quad(ax + nx, ay + ny, ah - sink, ax, ay, ah - sink, ax, ay, ah + ca, ax + nx, ay + ny, ah + ca, 0, -sink, t, ca);
    if (ends & 2) this.quad(bx, by, bh - sink, bx + nx, by + ny, bh - sink, bx + nx, by + ny, bh + cb, bx, by, bh + cb, 0, -sink, t, cb);
    this.mat(capMat[0], capMat[1], capMat[2], capMat[3]);
    this.quad(ax, ay, ah + ca, bx, by, bh + cb, bx + nx, by + ny, bh + cb, ax + nx, ay + ny, ah + ca, 0, 0, len, t);
    this.mat(code, col, py, pz);
  }

  /**
   * A tube between two points with smooth normals; `r0`, `r1` are the radii at the ends. No end caps.
   * uv: metres around, metres along (starting at `v0`).
   */
  tube(ax, ay, ah, bx, by, bh, r0, r1, sides, v0 = 0) {
    let dx = bx - ax;
    let dy = by - ay;
    let dh = bh - ah;
    const len = Math.hypot(dx, dy, dh);
    if (len < 1e-4) return;
    dx /= len;
    dy /= len;
    dh /= len;
    // e1 = helper x d, e2 = d x e1
    let e1x;
    let e1y;
    let e1h;
    if (Math.abs(dh) > 0.9) {
      // helper = x axis: (1,0,0) x d
      e1x = 0;
      e1y = -dh;
      e1h = dy;
    } else {
      // helper = up: (0,0,1) x d
      e1x = -dy;
      e1y = dx;
      e1h = 0;
    }
    const l1 = Math.hypot(e1x, e1y, e1h) || 1;
    e1x /= l1;
    e1y /= l1;
    e1h /= l1;
    const e2x = dy * e1h - dh * e1y;
    const e2y = dh * e1x - dx * e1h;
    const e2h = dx * e1y - dy * e1x;
    const first = this.mb.count;
    const circ = Math.PI * (r0 + r1);
    for (let k = 0; k <= sides; k++) {
      const a = (k / sides) * Math.PI * 2;
      const c = Math.cos(a);
      const s = Math.sin(a);
      const ox = e1x * c + e2x * s;
      const oy = e1y * c + e2y * s;
      const oh = e1h * c + e2h * s;
      const u = (k / sides) * circ;
      this.vert(ax + ox * r0, ay + oy * r0, ah + oh * r0, ox, oy, oh, u, v0);
      this.vert(bx + ox * r1, by + oy * r1, bh + oh * r1, ox, oy, oh, u, v0 + len);
    }
    for (let k = 0; k < sides; k++) {
      const i = first + 2 * k;
      this.mb.quad(i, i + 2, i + 3, i + 1);
    }
    this.tris += 2 * sides;
  }

  /**
   * A quad of the `RAIL` kind: stored flat on its base line a -> b and raised by the roof material by
   * `lift` metres (see the file header), drawn from both sides.
   */
  lifted(ax, ay, ah, bx, by, bh, lift, u0, u1) {
    const dx = bx - ax;
    const dy = by - ay;
    const len = Math.hypot(dx, dy) || 1;
    const nx = -dy / len;
    const ny = dx / len;
    for (let side = 0; side < 2; side++) {
      const s = side ? -1 : 1;
      const i = this.vert(ax, ay, ah, nx * s, ny * s, 0, u0, 0);
      this.vert(bx, by, bh, nx * s, ny * s, 0, u1, 0);
      this.vert(bx, by, bh, nx * s, ny * s, 0, u1, lift);
      this.vert(ax, ay, ah, nx * s, ny * s, 0, u0, lift);
      if (side) this.mb.quad(i, i + 1, i + 2, i + 3);
      else this.mb.quad(i + 1, i, i + 3, i + 2);
    }
    this.tris += 4;
  }
}

/* --------------------------------------------------------------------------------------- the builder */

/**
 * @typedef {Object} RoofscapeOptions
 * @property {'near'|'mid'} [lod] default `near`
 * @property {number} [top] height of the eaves line above the ground, metres (default `h - rh` of the record)
 * @property {number} [base] where the volume starts (default `mh`)
 * @property {number} [from] index of the first vertex of this volume in `mb` (default: where the previous call
 *   for the same buffer ended)
 * @property {{street?: number[], court?: number[], party?: number[]}} [colors] wall colours of the volume in
 *   linear bytes (default: read from the wall vertices the volume has written)
 * @property {number[]} [segs] collision walls of the tile: stacks and machine rooms add theirs
 *   (`x0, z0, x1, z1, y0, y1` in the world frame, as in `BuildingSolids.segs`)
 * @property {number[]} [tris] walkable triangles of the tile: stacks and machine rooms add their tops
 *   (nine numbers per triangle, world frame)
 * @property {Object} [stats] counters are added to `stats.roofscape` (triangles per feature, item counts)
 * @property {Object} [vp] the volume plan of the facade (src/world/facade/plan.js) this volume was drawn from:
 *   drainpipes then go on the piers of the drawn facade (facade/zones.js), round its belts, under its cornice
 */

/**
 * Dress the roof of one volume: recolour its roof triangles and append the roofscape and the drainpipes.
 * Never throws: a failure leaves the volume as it was (and is counted in `stats.roofscape.errors`).
 * @param {import('./meshbuf.js').MeshBuf} mb the mesh of the tile; the volume's own vertices are already in it
 * @param {Object} b Building or Part of the data format
 * @param {number[][]} rings cleaned footprint in metres (outer ring counter-clockwise, holes clockwise)
 * @param {ArrayLike<number>[]} flags wall flags per ring, per edge
 * @param {import('./roofs.js').RoofResult} roof result of `buildRoof` for this volume
 * @param {RoofscapeOptions} [opts]
 * @returns {number} triangles added
 */
export function addRoofscape(mb, b, rings, flags, roof, opts = {}) {
  let from = opts.from;
  if (!(from >= 0)) from = LAST.get(mb) || 0;
  let added = 0;
  if (!enabled) return 0;
  const st = opts.stats ? opts.stats.roofscape || (opts.stats.roofscape = {}) : null;
  try {
    added = dress(mb, b, rings, flags, roof, opts, from, st);
  } catch (err) {
    if (st) {
      st.errors = (st.errors || 0) + 1;
      st.error = String(err && err.message);
    }
  }
  LAST.set(mb, mb.count);
  return added;
}

function dress(mb, b, rings, flags, roof, opts, from, st) {
  if (!b || !roof || !rings || !rings.length) return 0;
  if (b.tn === 1) return 0; // the lower half of a carved building: its top is under the upper half
  const near = opts.lod !== 'mid';
  const h = Number(b.h) || 0;
  const base = opts.base !== undefined ? opts.base : b.mh > 0 ? Number(b.mh) : 0;
  let rh = roof.top > 0 ? roof.top : 0;
  if (rh > h - base) rh = h - base;
  const top = opts.top !== undefined ? opts.top : h - (b.rs === 'flat' ? 0 : Math.min(Math.max(0, Number(b.rh) || 0), h - base));
  const H = top - base;
  const a = mb.a;
  const own = b.b !== undefined ? b.b : b.id;

  // --- what the volume has written: its seed and style, the colours of its walls, its roof triangles
  let seed = Math.floor(hashFloat('bld', own) * 1024) / 1024;
  let surfW = 0;
  const given = opts.colors || {};
  let cStreet = given.street || null;
  let cCourt = given.court || null;
  let cParty = given.party || null;
  const roofVerts = [];
  if (a.aSurf) {
    // A volume that failed before it reached this call has left vertices behind: they are not ours.
    if (a.aSeed && opts.from === undefined) {
      let k = mb.count;
      while (k > from && a.aSeed[k - 1] === seed) k--;
      if (k < mb.count) from = k;
    }
    let anyWall = null;
    for (let v = from; v < mb.count; v++) {
      const code = a.aSurf[v * 4];
      if (code === SURF_ROOF) roofVerts.push(v);
      else if (a.color && code !== 2 && code < 64 && (!a.normal || Math.abs(a.normal[v * 3 + 1]) < 20)) {
        const c = [a.color[v * 3], a.color[v * 3 + 1], a.color[v * 3 + 2]];
        if (code === SURF_WALL || code === SURF_GABLE) {
          const f = a.aSurf[v * 4 + 2];
          if (f & PARTY) cParty = cParty || c;
          else if (f & STREET) cStreet = cStreet || c;
          else cCourt = cCourt || c;
        } else anyWall = anyWall || c;
      }
    }
    if (!cStreet && !cCourt && !cParty && anyWall) cStreet = cCourt = anyWall;
    if (mb.count > from) {
      surfW = a.aSurf[from * 4 + 3];
      if (a.aSeed) seed = a.aSeed[from];
    }
  }

  // --- 1. the covering
  const look = roofLook(b, roof);
  const steepBelow = roof.mansard && roof.breakH > 0 ? roof.breakH + 1e-3 : -1;
  const addedMansard = roof.mansard && b.rs !== 'mansard' && b.rs !== 'gambrel' && b.ar !== 'petrine_baroque';
  if (roofVerts.length) {
    // seams of a flat metal roof run across its longest side
    let fu = 1;
    let fv = 0;
    if (roof.built === 'flat' && look.code === ROOF_SURF.METAL) {
      const o = rings[0];
      let best = -1;
      for (let i = 0, n = o.length, j = n - 2; i < n; j = i, i += 2) {
        const l = Math.hypot(o[i] - o[j], o[i + 1] - o[j + 1]);
        if (l > best) {
          best = l;
          fu = (o[i] - o[j]) / l;
          fv = (o[i + 1] - o[j + 1]) / l;
        }
      }
    }
    for (let k = 0; k < roofVerts.length; k += 3) {
      const n = Math.min(3, roofVerts.length - k);
      let lower = steepBelow > 0;
      let east = 0;
      for (let q = 0; q < n; q++) {
        const v = roofVerts[k + q];
        if (a.position[v * 3 + 1] - top > steepBelow) lower = false;
        if (a.normal) east += a.normal[v * 3] + a.normal[v * 3 + 2] * 0.61;
      }
      const second = look.color2 && east > 0;
      let code = look.code;
      let y = look.y;
      let z = second ? look.z2 : look.z;
      let col = second ? look.color2 : look.color;
      if (lower && look.code === ROOF_SURF.METAL) {
        if (addedMansard) z |= F.WINDOWS;
        else if (!hexRgb(b.rc) && b.ar !== 'petrine_baroque') {
          // the steep slope of an old mansard is clad in zinc scales (2.5, 5.4)
          code = ROOF_SURF.SCALES;
          y = 0;
          z = 0;
          col = lin(C_SCALES);
        }
      }
      for (let q = 0; q < n; q++) {
        const v = roofVerts[k + q];
        a.aSurf[v * 4] = code;
        a.aSurf[v * 4 + 1] = y;
        a.aSurf[v * 4 + 2] = z;
        if (a.color) {
          a.color[v * 3] = col[0];
          a.color[v * 3 + 1] = col[1];
          a.color[v * 3 + 2] = col[2];
        }
        if (fv !== 0 && a.uv) {
          const px = a.position[v * 3];
          const py = -a.position[v * 3 + 2];
          a.uv[v * 2] = px * fu + py * fv;
          a.uv[v * 2 + 1] = -px * fv + py * fu;
        }
      }
    }
  }

  // --- 2. what stands on the roof
  if (b.nw || BARE_KINDS.has(b.k) || H < 2.4) return 0;
  let area = 0;
  for (const ring of rings) for (let i = 0, n = ring.length, j = n - 2; i < n; j = i, i += 2) area += (ring[j] * ring[i + 1] - ring[i] * ring[j + 1]) / 2;
  if (area < 28) return 0;

  const em = new Emitter(mb, top, seed, surfW);
  const rnd = new Rng(seedFrom('roofscape', own, b.id === own ? 0 : b.id));
  const count = (name, t0, n = 1) => {
    if (!st) return;
    st[name] = (st[name] || 0) + (em.tris - t0);
    if (n) st[name + 'N'] = (st[name + 'N'] || 0) + n;
  };

  // edge flags by global edge index
  const edgeFlag = [];
  for (let r = 0; r < rings.length; r++) {
    const n = rings[r].length >> 1;
    for (let k = 0; k < n; k++) edgeFlag.push(flags && flags[r] ? flags[r][k] & 7 : 0);
  }
  const wallColor = (f) => (f & PARTY ? cParty || cCourt || cStreet : f & STREET ? cStreet || cCourt : cCourt || cStreet) || lin(C_CEMENT);

  const era = b.era || 'historic';
  const old = PRE_1917.has(b.ar) || (!b.ar && era === 'historic');
  const stalin = b.ar === 'stalinist' || b.ar === 'constructivism';
  const sovietBlock = b.ar === 'khrushchev' || b.ar === 'soviet_modernism' || (!b.ar && era === 'soviet');
  const modern = b.ar === 'contemporary' || (!b.ar && era === 'modern');
  const industrial = b.ar === 'industrial' || b.ar === 'utility';
  const special = RELIGIOUS.has(b.k);
  const isFlat = roof.built === 'flat';
  const radial = !!roof.apex || RADIAL.has(roof.shape);
  const pitched = !isFlat && !radial && roof.lines.length + roof.eaves.length > 0;
  const lines = roof.lines;
  const eaves = roof.eaves;
  const surf = pitched ? new RoofSurface(roof.roof) : null;
  const yAbs = (hh) => top + hh;
  const free = (x, y, hh) => !insideOther(b, x, y, yAbs(hh));

  // collision of a box standing on the roof: four walls and a top to land on
  const segs = near ? opts.segs : null;
  const tris = near ? opts.tris : null;
  const solid = (cx, cy, ux, uy, hl, hw, hb, ht) => {
    if (!segs && !tris) return;
    const px = -uy;
    const py = ux;
    const x = [cx - ux * hl - px * hw, cx + ux * hl - px * hw, cx + ux * hl + px * hw, cx - ux * hl + px * hw];
    const y = [cy - uy * hl - py * hw, cy + uy * hl - py * hw, cy + uy * hl + py * hw, cy - uy * hl + py * hw];
    if (segs) for (let k = 0; k < 4; k++) segs.push(x[k], -y[k], x[(k + 1) & 3], -y[(k + 1) & 3], top + hb, top + ht);
    if (tris) {
      tris.push(x[0], top + ht, -y[0], x[1], top + ht, -y[1], x[2], top + ht, -y[2]);
      tris.push(x[0], top + ht, -y[0], x[2], top + ht, -y[2], x[3], top + ht, -y[3]);
    }
  };

  const capSheet = [ROOF_SURF.SHEET, look.metal && !(look.z & F.PAINT) ? look.color : lin(C_ZINC), 0, 0];
  const roofSheet = [ROOF_SURF.SHEET, look.metal ? look.color : lin(C_ZINC), 0, 0];

  // ---------------------------------------------------------------- firewall crests and parapets (2.5, 6.4)
  {
    const t0 = em.tris;
    let n = 0;
    const crestH = 0.3 + 0.3 * rnd.next();
    const crestT = 0.4 + 0.12 * rnd.next();
    const ends = new Map();
    const key = (x, y) => Math.round(x * 20) * 100003 + Math.round(y * 20);
    if (!radial) {
      for (let i = 0; i < lines.length; i += LINE_STRIDE) {
        if (lines[i] !== LINE_VERGE || !(edgeFlag[lines[i + 7]] & PARTY)) continue;
        const ka = key(lines[i + 1], lines[i + 2]);
        const kb = key(lines[i + 4], lines[i + 5]);
        ends.set(ka, (ends.get(ka) || 0) + 1);
        ends.set(kb, (ends.get(kb) || 0) + 1);
      }
      for (let i = 0; i < lines.length; i += LINE_STRIDE) {
        if (lines[i] !== LINE_VERGE) continue;
        const f = edgeFlag[lines[i + 7]];
        if (!(f & PARTY)) continue;
        const ax = lines[i + 1];
        const ay = lines[i + 2];
        const bx = lines[i + 4];
        const by = lines[i + 5];
        const len = Math.hypot(bx - ax, by - ay);
        if (len < (near ? 0.3 : 3)) continue;
        let e = 0;
        if (near) {
          if (ends.get(key(ax, ay)) === 1) e |= 1;
          if (ends.get(key(bx, by)) === 1) e |= 2;
        }
        em.mat(ROOF_SURF.MASONRY, wallColor(f), 0, 0);
        em.curb(ax, ay, lines[i + 3], bx, by, lines[i + 6], crestH, crestH, crestT, 0.35, e, capSheet, near);
        n++;
      }
    }
    // A party edge that carries an eave (a flat roof, or a roof that could not be given a firewall) gets the
    // same strip; a flat roof of a later block gets a parapet on its free edges.
    const parapet = isFlat && (sovietBlock || modern || stalin || industrial) && H >= 4 && area >= 60;
    const parH = modern ? 0.5 + 0.4 * rnd.next() : b.ar === 'soviet_modernism' ? 0.4 + 0.35 * rnd.next() : 0.3 + 0.2 * rnd.next();
    for (let i = 0; i < eaves.length; i += EAVE_STRIDE) {
      const f = edgeFlag[eaves[i]];
      const ax = eaves[i + 1];
      const ay = eaves[i + 2];
      const bx = eaves[i + 3];
      const by = eaves[i + 4];
      const len = Math.hypot(bx - ax, by - ay);
      if (f & PARTY) {
        if (radial || len < (near ? 0.6 : 3)) continue;
        em.mat(ROOF_SURF.MASONRY, wallColor(f), 0, 0);
        em.curb(ax, ay, 0, bx, by, 0, crestH, crestH, crestT, 0.05, near ? 3 : 0, capSheet, near);
        n++;
      } else if (parapet && near && len >= 0.4) {
        em.mat(ROOF_SURF.MASONRY, wallColor(f), sovietBlock ? 2 : 0, 0);
        em.curb(ax, ay, 0, bx, by, 0, parH, parH, 0.25, 0.02, 0, [ROOF_SURF.SHEET, lin(C_ZINC), 0, 0]);
        n++;
      }
    }
    count('crest', t0, n);
  }

  // ---------------------------------------------------------------------------------- chimney stacks (2.5)
  /** @type {Array<{x: number, y: number, ux: number, uy: number, hl: number, hw: number, hb: number, ht: number, kind: number, hood: boolean, big: boolean}>} */
  const stacks = [];
  const chimneyStyle = old ? 0 : stalin ? 1 : sovietBlock || modern || industrial ? 2 : 0;
  if (!radial && !special) {
    const r = rnd.fork('stacks');
    // one stack per 4-6 m of building length on a house with stoves; fewer vent shafts on later ones
    const pitch0 = chimneyStyle === 0 ? 4 : chimneyStyle === 1 ? 6.5 : industrial ? 22 : 11;
    const pitch1 = chimneyStyle === 0 ? 6 : chimneyStyle === 1 ? 9 : industrial ? 34 : 15;
    const finishes = [lin(C_CEMENT), lin(C_OCHRE), lin(C_BRICK), lin(C_BRICK_OLD), lin(C_SILICATE)];
    const fin0 = chimneyStyle === 2 ? (r.next() < 0.5 ? 4 : 0) : r.weighted([0.34, 0.18, 0.28, 0.2, 0]);
    const side0 = r.next() < 0.5 ? 1 : -1;
    const alternate = r.next() < 0.3;
    const make = (x, y, ux, uy, ridgeH, wallSide) => {
      const vent = chimneyStyle === 2 || (chimneyStyle === 1 && r.next() < 0.6);
      let hl = vent ? 0.45 : 0.45 + 0.8 * r.next() * r.next() + 0.15 * r.next();
      let hw = vent ? 0.3 : 0.25 + 0.15 * r.next();
      const up = vent ? 0.9 + 0.3 * r.next() : 0.8 + 1.2 * r.next();
      const fin = r.next() < 0.25 ? r.int(0, 3) : fin0;
      const hood = vent || r.next() < 0.3;
      if (r.next() < 0.25 && !wallSide) {
        const t = hl;
        hl = hw;
        hw = t;
      }
      // the four corners stand on the roof
      const px = -uy;
      const py = ux;
      let lo = Infinity;
      let hi = -Infinity;
      for (let q = 0; q < 4; q++) {
        const sx = q & 1 ? hl : -hl;
        const sy = q & 2 ? hw : -hw;
        const qx = x + ux * sx + px * sy;
        const qy = y + uy * sx + py * sy;
        const hq = surf ? surf.at(qx, qy) : pointInRings(qx, qy, rings) ? 0 : NaN;
        if (!(hq === hq)) return;
        if (hq < lo) lo = hq;
        if (hq > hi) hi = hq;
      }
      const ht = Math.max(hi + up, ridgeH + 0.3 + 0.3 * r.next());
      if (!free(x, y, ht - 0.2)) return;
      stacks.push({ x, y, ux, uy, hl, hw, hb: lo - 0.12, ht, kind: fin, hood, big: hl * hw > 0.2 || ht - hi > 1.4 });
    };
    if (pitched) {
      // along the ridges
      for (let i = 0; i < lines.length; i += LINE_STRIDE) {
        if (lines[i] !== LINE_RIDGE) continue;
        const ax = lines[i + 1];
        const ay = lines[i + 2];
        const dx = lines[i + 4] - ax;
        const dy = lines[i + 5] - ay;
        const len = Math.hypot(dx, dy);
        const want = len / r.range(pitch0, pitch1);
        let n = Math.floor(want);
        if (r.next() < want - n) n++;
        if (n < 1) continue;
        const ux = dx / len;
        const uy = dy / len;
        for (let k = 0; k < n; k++) {
          const s = ((k + 0.5 + (r.next() - 0.5) * 0.6) / n) * len;
          const side = alternate && k & 1 ? -side0 : side0;
          const off = side * (0.45 + 1.0 * r.next());
          make(ax + ux * s - uy * off, ay + uy * s + ux * off, ux, uy, lines[i + 3], false);
        }
      }
      // on the firewalls: 2-6 stacks grow out of the top edge of every party wall (6.4)
      if (chimneyStyle < 2) {
        const walls = new Map();
        for (let i = 0; i < lines.length; i += LINE_STRIDE) {
          if (lines[i] !== LINE_VERGE || !(edgeFlag[lines[i + 7]] & PARTY)) continue;
          const e = lines[i + 7];
          const w = walls.get(e) || { len: 0, segs: [] };
          const l = Math.hypot(lines[i + 4] - lines[i + 1], lines[i + 5] - lines[i + 2]);
          w.len += l;
          w.segs.push(i, l);
          walls.set(e, w);
        }
        for (const w of walls.values()) {
          if (w.len < 3) continue;
          const n = Math.max(1, Math.min(6, Math.round(w.len / (chimneyStyle === 0 ? 4.5 : 7) + (r.next() - 0.5))));
          for (let k = 0; k < n; k++) {
            let s = ((k + 0.5 + (r.next() - 0.5) * 0.5) / n) * w.len;
            for (let q = 0; q < w.segs.length; q += 2) {
              const l = w.segs[q + 1];
              if (s > l && q + 2 < w.segs.length) {
                s -= l;
                continue;
              }
              const i = w.segs[q];
              const ux = (lines[i + 4] - lines[i + 1]) / l;
              const uy = (lines[i + 5] - lines[i + 2]) / l;
              const f = Math.min(1, s / l);
              const hw = 0.42;
              make(lines[i + 1] + ux * l * f - uy * hw, lines[i + 2] + uy * l * f + ux * hw, ux, uy, 0, true);
              break;
            }
          }
        }
      }
    } else if (isFlat && (old || (stalin && !sovietBlock))) {
      // a flat top on an old house still has its stacks: along the middle of its longest side
      const fr = flatFrame(rings[0]);
      const n = Math.round((fr.u1 - fr.u0) / r.range(pitch0 + 1, pitch1 + 2));
      for (let k = 0; k < n; k++) {
        const u = fr.u0 + ((k + 0.5 + (r.next() - 0.5) * 0.5) / n) * (fr.u1 - fr.u0);
        const v = fr.v0 + (0.3 + 0.4 * r.next()) * (fr.v1 - fr.v0);
        make(fr.ux * u - fr.uy * v, fr.uy * u + fr.ux * v, fr.ux, fr.uy, 0, false);
      }
    }
    const t0 = em.tris;
    let n = 0;
    for (let k = 0; k < stacks.length; k++) {
      const s = stacks[k];
      if (!near && !(s.big && k % 4 === 0)) continue;
      const brick = s.kind === 2 || s.kind === 3;
      em.mat(ROOF_SURF.MASONRY, finishes[s.kind], brick ? 1 : 0, 0);
      em.box(s.x, s.y, s.ux, s.uy, s.hl, s.hw, s.hb, s.ht, [ROOF_SURF.MASONRY, finishes[s.kind], brick ? 1 : 0, s.hood ? 0 : 1]);
      if (near && s.hood) {
        // a sheet-metal hood: two slopes on legs over the flues
        em.mat(ROOF_SURF.SHEET, lin(C_ZINC), 0, 0);
        const px = -s.uy;
        const py = s.ux;
        const hl = s.hl + 0.08;
        const hw = s.hw + 0.1;
        const e = s.ht + 0.14;
        const rg = e + 0.22 + 0.25 * s.hw;
        const x0 = s.x - s.ux * hl;
        const y0 = s.y - s.uy * hl;
        const x1 = s.x + s.ux * hl;
        const y1 = s.y + s.uy * hl;
        em.quad(x0 - px * hw, y0 - py * hw, e, x1 - px * hw, y1 - py * hw, e, x1, y1, rg, x0, y0, rg, 0, 0, 2 * hl, hw);
        em.quad(x1 + px * hw, y1 + py * hw, e, x0 + px * hw, y0 + py * hw, e, x0, y0, rg, x1, y1, rg, 0, 0, 2 * hl, hw);
      }
      n++;
      if (near && s.hl >= 0.4) solid(s.x, s.y, s.ux, s.uy, s.hl, s.hw, s.hb, s.ht);
    }
    count('chimney', t0, n);
  }

  // ---------------------------------------------- flat roofs of later blocks: machine rooms, vents (3.12)
  const boxes = [];
  if (isFlat && (sovietBlock || modern) && area >= 120 && H >= 5) {
    const r = rnd.fork('plant');
    const fr = flatFrame(rings[0]);
    const len = fr.u1 - fr.u0;
    const dep = fr.v1 - fr.v0;
    const lv = Number(b.lv) || 1;
    const put = (u, v, hl, hw, hh, kind) => {
      const x = fr.ux * u - fr.uy * v;
      const y = fr.uy * u + fr.ux * v;
      for (let q = 0; q < 4; q++) {
        const qx = x + fr.ux * (q & 1 ? hl : -hl) - fr.uy * (q & 2 ? hw : -hw);
        const qy = y + fr.uy * (q & 1 ? hl : -hl) + fr.ux * (q & 2 ? hw : -hw);
        if (!pointInRings(qx, qy, rings)) return;
      }
      if (!free(x, y, hh * 0.5)) return;
      boxes.push({ x, y, hl, hw, hh, kind });
    };
    if (lv >= 6 && dep >= 7) {
      // a lift machine room 3 x 4 x 2.8 above each stair
      const n = Math.max(1, Math.round(len / 24));
      const v = fr.v0 + dep * (0.3 + 0.4 * r.next());
      for (let k = 0; k < n; k++) put(fr.u0 + ((k + 0.5) / n) * len, v, 1.5 + 0.3 * r.next(), 2 + 0.3 * r.next(), 2.5 + 0.5 * r.next(), 0);
    }
    const nv = Math.round(len / r.range(9, 13));
    for (let k = 0; k < nv; k++) {
      const v = fr.v0 + dep * (k & 1 ? 0.22 + 0.1 * r.next() : 0.68 + 0.1 * r.next());
      put(fr.u0 + ((k + 0.5 + (r.next() - 0.5) * 0.4) / nv) * len, v, 0.45, 0.3, 0.9 + 0.3 * r.next(), 1);
    }
    if (modern) {
      const np = Math.min(8, Math.round(area / 260));
      for (let k = 0; k < np; k++) put(fr.u0 + r.range(0.12, 0.88) * len, fr.v0 + r.range(0.25, 0.75) * dep, 0.9 + 0.6 * r.next(), 0.6 + 0.3 * r.next(), 1.1 + 0.5 * r.next(), 2);
    }
    const t0 = em.tris;
    let n = 0;
    const cRoom = sovietBlock ? lin(r.next() < 0.5 ? C_SILICATE : C_PANEL) : lin('#b9b7b0');
    for (const q of boxes) {
      if (!near && q.kind !== 0) continue;
      if (q.kind === 2) em.mat(ROOF_SURF.SHEET, lin('#9a9da0'), 0, 0);
      else em.mat(ROOF_SURF.MASONRY, cRoom, q.kind === 0 && sovietBlock ? 2 : 0, 0);
      const topMat = q.kind === 0 ? [ROOF_SURF.FLAT, lin(C_BITUMEN), 0, 0] : q.kind === 1 ? [ROOF_SURF.SHEET, lin(C_ZINC), 0, 0] : null;
      em.box(q.x, q.y, fr.ux, fr.uy, q.hl, q.hw, -0.05, q.hh, topMat);
      if (near && q.kind !== 1) solid(q.x, q.y, fr.ux, fr.uy, q.hl, q.hw, 0, q.hh);
      n++;
    }
    count('plant', t0, n);
  }

  if (!near) return em.tris;

  // -------------------------------------------------------------------------------------- dormers (2.5)
  const allowDormers = pitched && !addedMansard && !industrial && !modern && !special;
  if (allowDormers) {
    const r = rnd.fork('dormers');
    const t0 = em.tris;
    let n = 0;
    const round = r.next() < 0.4;
    const w0 = 0.8 + 0.4 * r.next();
    const h0 = 0.7 + 0.3 * r.next();
    const sp0 = sovietBlock ? 13 : 6;
    const sp1 = sovietBlock ? 20 : 10;
    // dormers are sheet metal, painted with the roof (a little lighter where the paint is newer)
    const cFront = look.metal ? [Math.min(255, look.color[0] + 8), Math.min(255, look.color[1] + 8), Math.min(255, look.color[2] + 8)] : lin(C_ZINC);
    for (let i = 0; i < eaves.length; i += EAVE_STRIDE) {
      const rise = eaves[i + 5];
      const run = eaves[i + 6];
      if (edgeFlag[eaves[i]] & PARTY || rise < 0.2 || rise > 1.2 || run < 2.6) {
        r.next();
        continue;
      }
      const ax = eaves[i + 1];
      const ay = eaves[i + 2];
      const dx = eaves[i + 3] - ax;
      const dy = eaves[i + 4] - ay;
      const len = Math.hypot(dx, dy);
      const want = len / r.range(sp0, sp1);
      let m = Math.floor(want);
      if (r.next() < want - m) m++;
      if (m < 1) continue;
      const tx = dx / len;
      const ty = dy / len;
      const nx = -ty;
      const ny = tx;
      const df = Math.min(3.2, Math.max(0.9, run * (0.25 + 0.08 * r.next())));
      for (let k = 0; k < m; k++) {
        const s = ((k + 0.5 + (r.next() - 0.5) * 0.3) / m) * len;
        const w = w0 * (0.95 + 0.1 * r.next());
        const hd = Math.min(h0, w * 0.95);
        const back = hd / rise;
        if (back > 4.2 || df + back > run - 0.15) continue;
        const hf = rise * df;
        const cx = ax + tx * s + nx * df;
        const cy = ay + ty * s + ny * df;
        const p1x = cx - tx * w * 0.5;
        const p1y = cy - ty * w * 0.5;
        const p2x = cx + tx * w * 0.5;
        const p2y = cy + ty * w * 0.5;
        const bx = cx + nx * back;
        const by = cy + ny * back;
        // the whole dormer has to sit on the slope of this eave
        const s1 = surf.at(p1x, p1y);
        const s2 = surf.at(p2x, p2y);
        const sb = surf.at(bx - nx * 0.05, by - ny * 0.05);
        if (!(Math.abs(s1 - hf) < 0.08 && Math.abs(s2 - hf) < 0.08 && Math.abs(sb - (hf + hd - rise * 0.05)) < 0.12)) continue;
        if (!free(cx, cy, hf + 0.3)) continue;
        const f0 = hf - 0.03;
        const ht = hf + hd;
        if (!round) {
          em.mat(ROOF_SURF.DORMER, cFront, 0, 0);
          em.tri(p1x, p1y, f0, p2x, p2y, f0, cx, cy, ht, 0, 0, 1, 0, 0.5, 1);
          em.mat(roofSheet[0], roofSheet[1], 0, 0);
          em.tri(p1x, p1y, f0, cx, cy, ht, bx, by, ht, 0, 0, 0.6, 0, 0.6, back);
          em.tri(p2x, p2y, f0, bx, by, ht, cx, cy, ht, 0, 0, 0.6, back, 0.6, 0);
        } else {
          // round-headed: a five-sided front and a half cone running back into the slope
          const ex = tx * w * 0.36;
          const ey = ty * w * 0.36;
          const hm = f0 + (ht - f0) * 0.72;
          em.mat(ROOF_SURF.DORMER, cFront, 1, 0);
          em.tri(cx, cy, f0, p2x, p2y, f0, cx + ex, cy + ey, hm, 0.5, 0, 1, 0, 0.86, 0.72);
          em.tri(cx, cy, f0, cx + ex, cy + ey, hm, cx, cy, ht, 0.5, 0, 0.86, 0.72, 0.5, 1);
          em.tri(cx, cy, f0, cx, cy, ht, cx - ex, cy - ey, hm, 0.5, 0, 0.5, 1, 0.14, 0.72);
          em.tri(cx, cy, f0, cx - ex, cy - ey, hm, p1x, p1y, f0, 0.5, 0, 0.14, 0.72, 0, 0);
          em.mat(roofSheet[0], roofSheet[1], 0, 0);
          em.tri(p1x, p1y, f0, cx - ex, cy - ey, hm, bx, by, ht, 0, 0, 0.3, 0, 0.3, back);
          em.tri(cx - ex, cy - ey, hm, cx, cy, ht, bx, by, ht, 0.3, 0, 0.6, 0, 0.6, back);
          em.tri(cx, cy, ht, cx + ex, cy + ey, hm, bx, by, ht, 0.6, 0, 0.9, 0, 0.9, back);
          em.tri(cx + ex, cy + ey, hm, p2x, p2y, f0, bx, by, ht, 0.9, 0, 1.2, 0, 1.2, back);
        }
        n++;
      }
    }
    count('dormer', t0, n);
  }

  // --------------------------------------------------- ridge and hip caps, walkway, ladder, hatch (2.5)
  if (pitched) {
    const r = rnd.fork('ridge');
    const t0 = em.tris;
    const cCap = look.metal ? [Math.min(255, look.color[0] + 10), Math.min(255, look.color[1] + 10), Math.min(255, look.color[2] + 10)] : lin(C_ZINC);
    em.mat(ROOF_SURF.SHEET, cCap, 0, 0);
    let longest = -1;
    let longLen = 0;
    for (let i = 0; i < lines.length; i += LINE_STRIDE) {
      const kind = lines[i];
      if (kind !== LINE_RIDGE && kind !== LINE_HIP) continue;
      const ax = lines[i + 1];
      const ay = lines[i + 2];
      const bx = lines[i + 4];
      const by = lines[i + 5];
      const len = Math.hypot(bx - ax, by - ay);
      if (len < 0.5) continue;
      if (kind === LINE_RIDGE && len > longLen) {
        longLen = len;
        longest = i;
      }
      const wx = (-(by - ay) / len) * 0.11;
      const wy = ((bx - ax) / len) * 0.11;
      const ha = lines[i + 3] + 0.05;
      const hb = lines[i + 6] + 0.05;
      em.quad(ax - wx, ay - wy, ha, bx - wx, by - wy, hb, bx + wx, by + wy, hb, ax + wx, ay + wy, ha, 0, 0, len, 0.22);
    }
    count('cap', t0, 0);
    // a walkway board along the ridge and a ladder up to it on 30 % of the roofs
    const access = r.next() < 0.3;
    if (access && longest >= 0 && longLen > 5) {
      const t1 = em.tris;
      const i = longest;
      const ax = lines[i + 1];
      const ay = lines[i + 2];
      const ux = (lines[i + 4] - ax) / longLen;
      const uy = (lines[i + 5] - ay) / longLen;
      const s0 = 0.4;
      const s1 = longLen - 0.4;
      const hr = lines[i + 3] + 0.2;
      em.mat(ROOF_SURF.LADDER, lin(C_WOOD), 1, 0);
      em.quad(ax + ux * s0 + uy * 0.2, ay + uy * s0 - ux * 0.2, hr, ax + ux * s1 + uy * 0.2, ay + uy * s1 - ux * 0.2, hr, ax + ux * s1 - uy * 0.2, ay + uy * s1 + ux * 0.2, hr, ax + ux * s0 - uy * 0.2, ay + uy * s0 + ux * 0.2, hr, 0, 0, s1 - s0, 1);
      // the ladder lies on the slope under a random point of the ridge, on the yard side when there is one
      const sm = longLen * (0.2 + 0.6 * r.next());
      const mx = ax + ux * sm;
      const my = ay + uy * sm;
      for (let side = -1; side <= 1; side += 2) {
        const px = -uy * side;
        const py = ux * side;
        // walk down the slope until the eave
        let d = 0.3;
        let last = NaN;
        let lastD = 0;
        const first = surf.at(mx + px * d, my + py * d);
        if (!(first === first)) continue;
        for (; d < 14; d += 0.5) {
          const hq = surf.at(mx + px * d, my + py * d);
          if (!(hq === hq) || hq > (last === last ? last : Infinity) + 0.02) break;
          last = hq;
          lastD = d;
        }
        if (!(last === last) || lastD < 2) continue;
        const x0 = mx + px * lastD;
        const y0 = my + py * lastD;
        const x1 = mx + px * 0.3;
        const y1 = my + py * 0.3;
        const l3 = Math.hypot(lastD - 0.3, first - last);
        em.mat(ROOF_SURF.LADDER, lin(C_IRON), 0, 0);
        em.quad(x0 - ux * side * 0.2, y0 - uy * side * 0.2, last + 0.07, x0 + ux * side * 0.2, y0 + uy * side * 0.2, last + 0.07, x1 + ux * side * 0.2, y1 + uy * side * 0.2, first + 0.07, x1 - ux * side * 0.2, y1 - uy * side * 0.2, first + 0.07, 0, 0, 1, l3);
        break;
      }
      count('access', t1, 1);
    }
    // exit hatches from the attic stairs: a low box with a lid parallel to the slope, on the yard side under the
    // ridge, one per 18-28 m of the longest ridge on 60 % of the roofs (near only)
    if (near && longest >= 0 && longLen > 6 && r.next() < 0.6) {
      const t1 = em.tris;
      let n = 0;
      const i = longest;
      const ax = lines[i + 1];
      const ay = lines[i + 2];
      const ux = (lines[i + 4] - ax) / longLen;
      const uy = (lines[i + 5] - ay) / longLen;
      const m = Math.max(1, Math.round(longLen / r.range(18, 28)));
      const cHatch = look.metal ? [Math.max(0, look.color[0] - 6), Math.max(0, look.color[1] - 6), Math.max(0, look.color[2] - 6)] : lin(C_ZINC);
      for (let k = 0; k < m; k++) {
        const sm = ((k + 0.5 + (r.next() - 0.5) * 0.5) / m) * longLen;
        const down = 0.9 + 0.8 * r.next();
        // the yard side: the slope whose eave is not on the street
        let best = null;
        for (let side = -1; side <= 1; side += 2) {
          const px = -uy * side;
          const py = ux * side;
          const x = ax + ux * sm + px * down;
          const y = ay + uy * sm + py * down;
          const street = nearestEaveFlag(eaves, edgeFlag, x, y) & STREET;
          if (!best || (best.street && !street)) best = { x, y, px, py, street };
        }
        const { x, y, px, py } = best;
        const hl = 0.4 + 0.1 * r.next();
        const hw = 0.45 + 0.1 * r.next();
        // corners: along the ridge +-hl, down the slope +-hw
        const cs = [];
        for (const [a, c] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) {
          const qx = x + ux * a * hl + px * c * hw;
          const qy = y + uy * a * hl + py * c * hw;
          cs.push([qx, qy, surf.at(qx, qy)]);
        }
        if (cs.some((c) => !(c[2] === c[2]))) continue;
        if (Math.abs(cs[0][2] + cs[2][2] - cs[1][2] - cs[3][2]) > 0.06) continue; // not on one plane
        if (!free(x, y, Math.max(cs[0][2], cs[3][2]) + 0.6)) continue;
        // the corners run b (-,-), (+,-), (+,+), (-,+): uphill side first; px points downhill
        const up = 0.42;
        const lo = (c) => c[2] - 0.04;
        const hi = (c) => c[2] + up;
        em.mat(ROOF_SURF.SHEET, cHatch, 0, 0);
        // counter-clockwise seen from above, so the lid faces up and the sides out
        const ccw = (cs[1][0] - cs[0][0]) * (cs[3][1] - cs[0][1]) - (cs[1][1] - cs[0][1]) * (cs[3][0] - cs[0][0]) > 0;
        const q4 = ccw ? cs : [cs[0], cs[3], cs[2], cs[1]];
        const [c0, c1, c2, c3] = q4;
        em.quad(c0[0], c0[1], hi(c0), c1[0], c1[1], hi(c1), c2[0], c2[1], hi(c2), c3[0], c3[1], hi(c3), 0, 0, 2 * hl, 2 * hw);
        for (let q = 0; q < 4; q++) {
          const a = q4[q];
          const b = q4[(q + 1) % 4];
          em.quad(a[0], a[1], lo(a), b[0], b[1], lo(b), b[0], b[1], hi(b), a[0], a[1], hi(a), 0, 0, Math.hypot(b[0] - a[0], b[1] - a[1]), up);
        }
        n++;
      }
      count('hatch', t1, n);
    }
  }

  // --------------------------------------------------------------- roof-edge rail and snow guards (2.5)
  if (pitched) {
    const r = rnd.fork('rail');
    const t0 = em.tris;
    let n = 0;
    const guards = look.fresh && r.next() < 0.6;
    for (let i = 0; i < eaves.length; i += EAVE_STRIDE) {
      const f = edgeFlag[eaves[i]];
      const rise = eaves[i + 5];
      if (f & PARTY || rise < 0.21) continue; // always present on roofs steeper than 12 degrees
      const ax = eaves[i + 1];
      const ay = eaves[i + 2];
      const dx = eaves[i + 3] - ax;
      const dy = eaves[i + 4] - ay;
      const len = Math.hypot(dx, dy);
      if (len < 1.6) continue;
      const tx = dx / len;
      const ty = dy / len;
      const nx = -ty;
      const ny = tx;
      if (f & STREET) {
        const d = 0.22;
        const posts = Math.max(1, Math.round((len - 0.3) / 1.35));
        em.mat(ROOF_SURF.RAIL, lin(C_IRON), 0, 0);
        em.lifted(ax + tx * 0.15 + nx * d, ay + ty * 0.15 + ny * d, rise * d, ax + tx * (len - 0.15) + nx * d, ay + ty * (len - 0.15) + ny * d, rise * d, 0.62, 0, posts);
        n++;
      }
      if (guards && eaves[i + 6] > 2) {
        const d = 0.75;
        em.mat(ROOF_SURF.RAIL, lin('#8f9498'), 1, 0);
        em.lifted(ax + tx * 0.3 + nx * d, ay + ty * 0.3 + ny * d, rise * d, ax + tx * (len - 0.3) + nx * d, ay + ty * (len - 0.3) + ny * d, rise * d, 0.16, 0, Math.max(1, Math.round(len / 0.9)));
        n++;
      }
    }
    count('rail', t0, n);
  }

  // -------------------------------------------------------------------------------------- aerials (2.5)
  if (!modern && !special && !radial && (pitched || isFlat) && area >= 90) {
    const r = rnd.fork('aerial');
    const t0 = em.tris;
    let n = r.next() < 0.55 ? 1 : 0;
    if (area > 300 && r.next() < 0.6) n++;
    if (area > 700 && r.next() < 0.5) n++;
    let done = 0;
    for (let k = 0; k < n; k++) {
      let x;
      let y;
      let hb;
      if (stacks.length) {
        // strapped to a chimney
        const s = stacks[r.int(0, stacks.length - 1)];
        x = s.x + s.ux * (s.hl + 0.04);
        y = s.y + s.uy * (s.hl + 0.04);
        hb = s.ht - 0.6;
      } else if (boxes.length) {
        const q = boxes[r.int(0, boxes.length - 1)];
        x = q.x;
        y = q.y;
        hb = q.hh;
      } else if (isFlat) {
        const fr = flatFrame(rings[0]);
        const u = fr.u0 + r.range(0.2, 0.8) * (fr.u1 - fr.u0);
        const v = fr.v0 + r.range(0.3, 0.7) * (fr.v1 - fr.v0);
        x = fr.ux * u - fr.uy * v;
        y = fr.uy * u + fr.ux * v;
        if (!pointInRings(x, y, rings)) continue;
        hb = 0;
      } else continue;
      const hgt = 2.4 + 2.2 * r.next();
      if (!free(x, y, hb + 1)) continue;
      const ang = r.next() * Math.PI;
      em.mat(ROOF_SURF.RAIL, lin('#5a5d60'), 2, Math.round(hgt * 10));
      for (let q = 0; q < 2; q++) {
        const cx = Math.cos(ang + (q * Math.PI) / 2) * 0.7;
        const cy = Math.sin(ang + (q * Math.PI) / 2) * 0.7;
        em.lifted(x - cx, y - cy, hb, x + cx, y + cy, hb, hgt, -1, 1);
      }
      done++;
    }
    count('aerial', t0, done);
  }

  // ----------------------------------------------------------------------------------- drainpipes (2.5)
  // Street fronts and courtyard walls of houses with an outside gutter; flat roofs of later blocks drain inside.
  const innerDrain = isFlat && (sovietBlock || modern || industrial);
  if (opts.pipes && !radial && !innerDrain && H >= 3.2 && (base < 0.5 || b.tn === 2)) {
    const t0 = em.tris;
    const n = drainpipes(em, rnd.fork('pipes'), b, rings, flags, opts.vp, {
      top, base, own, old: old || stalin, sovietBlock, cStreet: cStreet || lin(C_CEMENT), st,
    });
    count('pipe', t0, n);
  }

  return em.tris;
}

/** Wall flags of the eave nearest to the plan point (x, y). */
function nearestEaveFlag(eaves, edgeFlag, x, y) {
  let best = Infinity;
  let flag = 0;
  for (let i = 0; i < eaves.length; i += EAVE_STRIDE) {
    const ax = eaves[i + 1];
    const ay = eaves[i + 2];
    const dx = eaves[i + 3] - ax;
    const dy = eaves[i + 4] - ay;
    const l2 = dx * dx + dy * dy || 1;
    let t = ((x - ax) * dx + (y - ay) * dy) / l2;
    t = t < 0 ? 0 : t > 1 ? 1 : t;
    const d = Math.hypot(x - ax - dx * t, y - ay - dy * t);
    if (d < best) {
      best = d;
      flag = edgeFlag[eaves[i]] | 0;
    }
  }
  return flag;
}

/**
 * Frame of a flat roof along its longest side: unit axis `(ux, uy)` and the extent of the outline along it
 * (`u0..u1`) and across it (`v0..v1`). A point `(u, v)` of the frame is `(ux*u - uy*v, uy*u + ux*v)`.
 */
function flatFrame(ring) {
  let best = -1;
  let ux = 1;
  let uy = 0;
  for (let i = 0, n = ring.length, j = n - 2; i < n; j = i, i += 2) {
    const l = Math.hypot(ring[i] - ring[j], ring[i + 1] - ring[j + 1]);
    if (l > best) {
      best = l;
      ux = (ring[i] - ring[j]) / l;
      uy = (ring[i + 1] - ring[j + 1]) / l;
    }
  }
  let u0 = Infinity;
  let u1 = -Infinity;
  let v0 = Infinity;
  let v1 = -Infinity;
  for (let i = 0; i < ring.length; i += 2) {
    const u = ring[i] * ux + ring[i + 1] * uy;
    const v = -ring[i] * uy + ring[i + 1] * ux;
    if (u < u0) u0 = u;
    if (u > u1) u1 = u;
    if (v < v0) v0 = v;
    if (v > v1) v1 = v;
  }
  return { ux, uy, u0, u1, v0, v1 };
}

/* ------------------------------------------------------------------------------------------- drainpipes */

/**
 * Into how many equal intervals a stretch of `len` metres is cut so that each is `lo..hi` long: a seeded
 * choice among the counts that fit, else the fewest intervals that are not longer than `hi`.
 * @param {number} len
 * @param {number} lo
 * @param {number} hi
 * @param {{next(): number}} r
 * @returns {number} at least 1
 */
export function intervals(len, lo, hi, r) {
  if (!(len > hi)) return 1;
  const nMin = Math.ceil(len / hi - 1e-9);
  const nMax = Math.floor(len / lo + 1e-9);
  if (nMax < nMin) return nMin;
  return nMin + Math.min(nMax - nMin, Math.floor(r.next() * (nMax - nMin + 1)));
}

/** Air between a pipe and the wall, metres (2.5: 0.10-0.15). */
const PIPE_GAP = 0.12;
/** Height of the pavement above the roadway (README 4.1). */
const PAVEMENT = 0.15;

/**
 * The drainpipes of one volume (architecture.md 2.5 "Drainpipes", 6.2; README rule 12).
 *
 * Street fronts: a pipe at each end of every front 0.3-0.6 m from the party line, beside every outer corner (both
 * sides of a chamfer), then every 12-20 m; Ø 0.20; bare galvanised 55 %, the wall colour 30 %, brown or dark
 * 15 %. Courtyard walls: every 10-15 m and in every inner corner, Ø 0.16, bare zinc, 6 sides. A conical funnel just
 * under the cornice fed by a branch through it, an S-bend round every belt that stands out further than the
 * pipe's clearance, an angled outlet 0.2-0.4 above the pavement.
 *
 * With the volume plan of the facade (`vp`, src/world/facade/plan.js) every pipe is moved to the nearest pier
 * that is free from the outlet to the funnel (`segmentZones(...).isFree`): never across a window, a door, a
 * shop window or an arch, never on the middle of a risalit, at the risalit's depth when it stands on one.
 * Without the plan the pipes follow the party-line rule alone and keep clear of carved passages.
 * @returns {number} pipes drawn
 */
function drainpipes(em, r, b, rings, flags, vp, P) {
  const top = P.top;
  let runs = null;
  /** @type {(i: number) => Object|null} */
  let zoneOf = () => null;
  if (vp && Array.isArray(vp.segs) && vp.segs.length && vp.segs[0].N !== undefined) {
    runs = vp.segs;
    const cache = new Map();
    zoneOf = (i) => {
      if (!cache.has(i)) {
        let z = null;
        try {
          z = segmentZones(vp, runs[i]);
        } catch {
          z = null;
        }
        cache.set(i, z);
      }
      return cache.get(i);
    };
  } else {
    runs = ringSegments(rings, flags);
  }
  const mouths = tileCtx ? tileCtx.mouths.get(P.own) : null;
  const pipeKind = (run) => (run.kind === KIND_STREET ? 1 : run.kind === KIND_COURT ? 2 : 0);

  // colours: one choice for the street pipes of the house, bare zinc in the yard
  const u = r.next();
  const cFront = u < 0.55 ? jitter(hexRgb('#9aa0a3'), r, 0.05) : u < 0.85 ? null : hexRgb(r.next() < 0.5 ? '#4a3a30' : '#3a3c3e');
  const colFront = cFront ? toLinear(cFront) : P.cStreet;
  const paintedFront = u >= 0.55;
  const colCourt = toLinear(jitter(hexRgb('#8f9599'), r, 0.06));

  let drawn = 0;
  // chains of runs of one kind, ring by ring
  const byRing = new Map();
  for (let i = 0; i < runs.length; i++) {
    const ri = runs[i].ring;
    if (!byRing.has(ri)) byRing.set(ri, []);
    byRing.get(ri).push(i);
  }
  for (const list of byRing.values()) {
    const m = list.length;
    for (const kind of [1, 2]) {
      const kAt = (q) => pipeKind(runs[list[((q % m) + m) % m]]);
      let start = -1;
      for (let q = 0; q < m; q++) {
        if (kAt(q) === kind && kAt(q - 1) !== kind) {
          start = q;
          break;
        }
      }
      const closed = start < 0 && kAt(0) === kind;
      if (start < 0 && !closed) continue;
      let q = closed ? 0 : start;
      let visited = 0;
      while (visited < m) {
        if (kAt(q) !== kind) {
          q++;
          visited++;
          continue;
        }
        const chain = [];
        do {
          chain.push(list[((q % m) + m) % m]);
          q++;
          visited++;
        } while (visited < m && kAt(q) === kind);
        drawn += chainPipes(chain, closed, kind === 1);
        if (closed) break;
      }
    }
  }
  return drawn;

  function chainPipes(chain, closed, street) {
    const offs = [];
    let Lc = 0;
    for (const i of chain) {
      offs.push(Lc);
      Lc += runs[i].L;
    }
    if (Lc < 2.5) return 0;
    const lo = street ? 12 : 10;
    const hi = street ? 20 : 15;
    /** candidates: chain distance, how far it may move and in which direction (+1 forward, -1 back, 0 both), role */
    const cand = [];
    if (closed) {
      const cnt = Math.max(2, intervals(Lc, lo, hi, r));
      const s0 = r.next();
      for (let j = 0; j < cnt; j++) cand.push({ s: ((j + s0) / cnt) * Lc, shift: 2.5, dir: 0, fixed: false });
    } else {
      const e0 = 0.3 + 0.3 * r.next();
      const e1 = 0.3 + 0.3 * r.next();
      if (Lc < 6) {
        if (r.next() < 0.5) cand.push({ s: e0, shift: 1.2, dir: 1, fixed: true });
        else cand.push({ s: Lc - e1, shift: 1.2, dir: -1, fixed: true });
      } else {
        cand.push({ s: e0, shift: 1.2, dir: 1, fixed: true });
        cand.push({ s: Lc - e1, shift: 1.2, dir: -1, fixed: true });
      }
    }
    // corners inside the chain: outer ones on the street, inner ones in the yard
    // (the facets of an apse are one round wall: a church has a pipe at its square corners only)
    const bend = vp && vp.sacral ? 1.2 : 0.3;
    for (let k = 0; k + 1 < chain.length || (closed && k < chain.length); k++) {
      const a = runs[chain[k]];
      const nb = runs[chain[(k + 1) % chain.length]];
      const turn = a.turn1;
      const at = k + 1 < chain.length ? offs[k + 1] : Lc;
      if (street ? turn > bend && a.L >= 1.2 && nb.L >= 1.2 : turn < -0.5) {
        const fwd = nb.L >= a.L;
        cand.push({ s: fwd ? at + 0.45 : at - 0.45, shift: 1.0, dir: fwd ? 1 : -1, fixed: true });
      }
    }
    // then every lo..hi metres between them
    const fixedS = cand.filter((c) => c.fixed).map((c) => c.s);
    if (!closed) {
      const pts = [0, ...fixedS, Lc].sort((x, y) => x - y);
      for (let k = 0; k + 1 < pts.length; k++) {
        const gap = pts[k + 1] - pts[k];
        const cnt = intervals(gap, lo, hi, r);
        for (let j = 1; j < cnt; j++) cand.push({ s: pts[k] + (gap * j) / cnt, shift: 2.5, dir: 0, fixed: false });
      }
    }
    const near = street ? 4 : 3;
    let n = 0;
    const mine = [];
    cand.sort((x, y) => (x.fixed === y.fixed ? x.s - y.s : x.fixed ? -1 : 1));
    for (const c of cand) {
      if (!c.fixed && fixedS.some((s) => Math.abs(s - c.s) < near)) continue;
      // the run that carries the candidate
      let k = 0;
      while (k + 1 < chain.length && c.s > offs[k] + runs[chain[k]].L) k++;
      const ri = chain[k];
      const run = runs[ri];
      if (run.L < 0.6) continue;
      // a run lies in one quarter, and nothing below looks at other runs: skip what another quarter draws
      if (P.cell && !P.cell(run)) continue;
      const u0 = Math.min(run.L - 0.25, Math.max(0.25, c.s - offs[k]));
      const z = zoneOf(ri);
      const yTop = z ? z.cornice.y0 - 0.08 : top - (street && P.old ? 0.9 : 0.35);
      const ok = (uu) => {
        if (uu < 0.25 || uu > run.L - 0.25) return false;
        for (const p of mine) if (p.run === ri && Math.abs(p.u - uu) < 1.2) return false;
        // a wall against another volume (the next part of the same building) has nothing hanging on it
        const qx = run.ax + run.tx * uu + run.ty * 0.5;
        const qy = run.ay + run.ty * uu - run.tx * 0.5;
        if (insideOther(b, qx, qy, top - 1.5) || insideOther(b, qx, qy, PAVEMENT + 2.5)) return false;
        // nor where the wall goes on up as another volume: its funnel would hang in the middle of the wall
        const ix = run.ax + run.tx * uu - run.ty * 0.3;
        const iy = run.ay + run.ty * uu + run.tx * 0.3;
        if (insideOther(b, ix, iy, top + 0.8)) return false;
        if (z) {
          if (!z.isFree(uu - 0.14, uu + 0.14, PAVEMENT + 0.25, yTop)) return false;
          for (const rs of z.risalits) {
            if (Math.abs(uu - rs.u0) < 0.3 || Math.abs(uu - rs.u1) < 0.3) return false;
            const w = rs.u1 - rs.u0;
            if (!c.fixed && uu > rs.u0 + 0.3 * w && uu < rs.u1 - 0.3 * w) return false;
          }
          return true;
        }
        if (mouths) {
          const px = run.ax + run.tx * uu;
          const py = run.ay + run.ty * uu;
          for (let q = 0; q < mouths.length; q += 4) {
            const mx = mouths[q + 2] - mouths[q];
            const my = mouths[q + 3] - mouths[q + 1];
            const ml = mx * mx + my * my || 1;
            let t = ((px - mouths[q]) * mx + (py - mouths[q + 1]) * my) / ml;
            t = t < 0 ? 0 : t > 1 ? 1 : t;
            if (Math.hypot(px - mouths[q] - mx * t, py - mouths[q + 1] - my * t) < 0.6) return false;
          }
        }
        return true;
      };
      let uu = NaN;
      for (let d = 0; d <= c.shift + 1e-6; d += 0.1) {
        if ((c.dir >= 0 || d === 0) && ok(u0 + d)) {
          uu = u0 + d;
          break;
        }
        if (c.dir <= 0 && d > 0 && ok(u0 - d)) {
          uu = u0 - d;
          break;
        }
      }
      if (!(uu === uu)) continue;
      mine.push({ run: ri, u: uu });
      pipeAt(run, uu, z, street, yTop);
      n++;
      if (P.st) {
        const key = street ? 'pipeStreetN' : 'pipeCourtN';
        P.st[key] = (P.st[key] || 0) + 1;
      }
    }
    return n;
  }

  function pipeAt(run, uu, z, street, yTop) {
    const R = street ? 0.1 : 0.08;
    const ox = run.ty;
    const oy = -run.tx;
    const depth = z ? z.depthAt(uu) : 0;
    const wx = run.ax + run.tx * uu + ox * depth;
    const wy = run.ay + run.ty * uu + oy * depth;
    const o0 = PIPE_GAP + R;
    const h = (y) => y - top;
    // funnel just under the cornice, outlet 0.2-0.4 above the pavement
    const yF1 = yTop;
    const yF0 = yF1 - (street ? 0.4 : 0.32);
    const ys = PAVEMENT + 0.55;
    if (yF0 - ys < 1.5) return;
    // the route: straight up, with an S-bend round every line that stands out further than the clearance
    const pts = [[ys, o0]];
    const lines = z ? z.lines : [];
    for (const L of lines) {
      if (!(L.proj > PIPE_GAP - 0.015) || L.y1 >= yF0 - 0.3 || L.y0 <= ys + 0.3) continue;
      const o1 = L.proj + 0.04 + R;
      const a0 = L.y0 - 0.38;
      const a1 = L.y0 - 0.1;
      const b0 = L.y1 + 0.1;
      const b1 = L.y1 + 0.38;
      const last = pts[pts.length - 1];
      if (a0 <= last[0] + 0.05) continue;
      pts.push([a0, o0], [a1, o1], [b0, o1], [b1, o0]);
    }
    pts.push([yF0, o0]);
    if (P.sink) {
      P.sink(wx, wy, ox, oy, o0, street);
      return;
    }
    em.mat(ROOF_SURF.PIPE, street ? colFront : colCourt, street && paintedFront ? 1 : 0, 0);
    let v = 0;
    for (let k = 0; k + 1 < pts.length; k++) {
      const [y0, a] = pts[k];
      const [y1, c] = pts[k + 1];
      const sides = (a === c ? 8 : 6) - (street ? 0 : 2);
      em.tube(wx + ox * a, wy + oy * a, h(y0), wx + ox * c, wy + oy * c, h(y1), R, R, sides, v);
      v += Math.hypot(y1 - y0, c - a);
    }
    // the funnel and the branch through the cornice from the gutter at the eave
    const fr = street ? 0.2 : 0.15;
    em.tube(wx + ox * o0, wy + oy * o0, h(yF0), wx + ox * o0, wy + oy * o0, h(yF1), R, fr, 6, v);
    const proj = z ? Math.max(0.15, z.cornice.proj - 0.3) : street && P.old ? 0.25 : 0.1;
    em.tube(wx + ox * (o0 - 0.02), wy + oy * (o0 - 0.02), h(yF1) - 0.04, wx + ox * proj, wy + oy * proj, -0.05, 0.07, 0.07, 4, 0);
    // the outlet, pointing to the street
    em.tube(wx + ox * o0, wy + oy * o0, h(ys) + 0.06, wx + ox * (o0 + 0.3), wy + oy * (o0 + 0.3), h(PAVEMENT + 0.27), R, R, 6, 0);
  }
}

/**
 * Drainpipes of one volume, for the relief of the facade: pipes are tubes only near the player (architecture.md
 * 2.7, priority 8), so they are drawn with the walls of the quarter that is shown as relief, not with the roof.
 * A wall run lies in one quarter and the pipes of a run depend on that run alone (the random choices are made
 * for the whole volume first), so each quarter draws the pipes of the runs that pass `cell`, the same ones
 * whichever quarters are built, each once.
 * Call `roofscapeTile(tile)` for the tile first (pipes keep out of other volumes and carved passages).
 * @param {import('./meshbuf.js').MeshBuf} mb the relief mesh of the quarter (facade layout)
 * @param {Object} vp the volume plan (src/world/facade/plan.js), planned
 * @param {Object} [opts]
 * @param {(seg: Object) => boolean} [opts.cell] which wall runs belong to this mesh (default all)
 * @param {number} [opts.seed] `aSeed` of the volume (default from the building id)
 * @param {number} [opts.surfW] `aSurf.w` of the volume
 * @param {number[]} [opts.color] wall colour of the street front, linear bytes (painted pipes)
 * @param {(x: number, y: number, nx: number, ny: number, off: number, street: boolean) => void} [opts.sink] draw nothing
 *   and tell where each pipe stands: plan point on the wall, outward normal, distance of its axis from the wall
 *   (`drainpipeFeet`)
 * @param {Object} [opts.stats] counters are added to `stats.roofscape`
 * @returns {number} triangles added
 */
export function addDrainpipes(mb, vp, opts = {}) {
  if (!enabled || !vp || !vp.v) return 0;
  const b = vp.v;
  if (b.nw || BARE_KINDS.has(b.k) || vp.passageOnly || vp.drum) return 0;
  const shape = vp.shape || 'flat';
  if (RADIAL.has(shape)) return 0;
  const isFlat = shape === 'flat' || !(vp.rh >= 0.05);
  const era = b.era || 'historic';
  const sovietBlock = b.ar === 'khrushchev' || b.ar === 'soviet_modernism' || (!b.ar && era === 'soviet');
  const modern = b.ar === 'contemporary' || (!b.ar && era === 'modern');
  const industrial = b.ar === 'industrial' || b.ar === 'utility';
  if (isFlat && (sovietBlock || modern || industrial)) return 0;
  const base = vp.base;
  if (!(vp.H >= 3.2) || !(base < 0.5 || b.tn === 2)) return 0;
  if (opts.cell && Array.isArray(vp.segs) && !vp.segs.some(opts.cell)) return 0;
  const own = b.b !== undefined ? b.b : b.id;
  const st = opts.stats ? opts.stats.roofscape || (opts.stats.roofscape = {}) : null;
  const seed = opts.seed !== undefined ? opts.seed : Math.floor(hashFloat('bld', own) * 1024) / 1024;
  const em = new Emitter(mb, vp.top, seed, opts.surfW || 0);
  const rnd = new Rng(seedFrom('roofscape', own, b.id === own ? 0 : b.id));
  const old = PRE_1917.has(b.ar) || (!b.ar && era === 'historic') || b.ar === 'stalinist' || b.ar === 'constructivism';
  try {
    const n = drainpipes(em, rnd.fork('pipes'), b, vp.rings, vp.flags, vp, {
      top: vp.top, base, own, old, sovietBlock, cStreet: opts.color || lin(C_CEMENT), st, cell: opts.cell, sink: opts.sink,
    });
    if (st) {
      st.pipe = (st.pipe || 0) + em.tris;
      st.pipeN = (st.pipeN || 0) + n;
    }
  } catch (err) {
    if (st) {
      st.errors = (st.errors || 0) + 1;
      st.error = String(err && err.message);
    }
  }
  return em.tris;
}

/**
 * Where the drainpipes of a tile end over the pavement and the yards: the same pipes `addDrainpipes` draws.
 * @param {Object} tile decoded Tile
 * @param {Iterable<Object>} volumes the planned volumes (`vp` of the walls of facade/zones.js)
 * @returns {{x: number, y: number, nx: number, ny: number, off: number, street: boolean, vp: Object}[]} plan points on the walls
 */
export function drainpipeFeet(tile, volumes) {
  const feet = [];
  roofscapeTile(tile);
  for (const vp of volumes) addDrainpipes({ a: {} }, vp, { sink: (x, y, nx, ny, off, street) => feet.push({ x, y, nx, ny, off, street, vp }) });
  return feet;
}
