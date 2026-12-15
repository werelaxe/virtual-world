/**
 * What a building is before how it looks (DOM-free, pure): the type overrides of docs/style/architecture.md 9.1,
 * the Soviet series a block belongs to (4, from its footprint, storeys and year: the data has no `design:ref`),
 * the generation of an industrial building (3.14) and the kind of a small utility building (3.15).
 *
 * `applyTypeOverrides(tile)` runs first, before colours, roofs and the facade plan read `ar`: it rewrites `ar`
 * of the buildings whose kind decides their style regardless of year, and keeps the class the data gave in
 * `arData`. It is idempotent and only touches the decoded tile it is given (every worker call decodes its own).
 */
import { hashFloat } from '../../core/rng.js';
import { signedArea } from '../geom/poly.js';

/** Kinds that are utility buildings whatever their year (9.1). */
export const UTILITY_KINDS = new Set([
  'garage', 'garages', 'shed', 'kiosk', 'service', 'roof', 'guardhouse', 'toilets', 'garbage_shed', 'carport', 'hut',
  'container', 'transformer_tower', 'substation',
]);
/** Kinds that are industrial buildings whatever their year (9.1). */
export const INDUSTRIAL_KINDS = new Set(['industrial', 'warehouse', 'factory', 'manufacture', 'hangar', 'storage_tank', 'depot']);
/** Public buildings of the Soviet modernism programme (3.12): a glazed base, ribbons, blank ends. */
export const PUBLIC_KINDS = new Set([
  'school', 'kindergarten', 'university', 'college', 'hospital', 'clinic', 'office', 'commercial', 'retail', 'public',
  'civic', 'government', 'hotel', 'sports_hall', 'sports_centre', 'theatre', 'cinema', 'supermarket', 'mall',
  'department_store', 'train_station', 'transportation', 'research', 'library', 'museum',
]);

/**
 * Oriented bounding box of the outer ring of a footprint (tile centimetres in, metres out): the long side `L`,
 * the depth `D`, the unit direction of the long side, and the area of the polygon.
 * @param {number[][]} p rings of a Building or Part (`p` of the data format)
 * @returns {{L: number, D: number, dx: number, dy: number, area: number}|null}
 */
export function orientedBox(p) {
  const r = Array.isArray(p) ? p[0] : null;
  if (!r || r.length < 6) return null;
  const n = r.length >> 1;
  let best = null;
  for (let i = 0; i < n; i++) {
    const j = (i + 1) % n;
    let ex = r[2 * j] - r[2 * i];
    let ey = r[2 * j + 1] - r[2 * i + 1];
    const el = Math.hypot(ex, ey);
    if (el < 50) continue; // edges under half a metre do not orient a box
    ex /= el;
    ey /= el;
    let a0 = Infinity, a1 = -Infinity, b0 = Infinity, b1 = -Infinity;
    for (let k = 0; k < n; k++) {
      const x = r[2 * k];
      const y = r[2 * k + 1];
      const a = x * ex + y * ey;
      const b = -x * ey + y * ex;
      if (a < a0) a0 = a;
      if (a > a1) a1 = a;
      if (b < b0) b0 = b;
      if (b > b1) b1 = b;
    }
    const area = (a1 - a0) * (b1 - b0);
    if (!best || area < best.box) best = { box: area, A: (a1 - a0) / 100, B: (b1 - b0) / 100, ex, ey };
  }
  if (!best) return null;
  let area = 0;
  for (let k = 0; k < p.length; k++) area += signedArea(p[k]);
  area = Math.abs(area) / 10000;
  const long = best.A >= best.B;
  return {
    L: long ? best.A : best.B,
    D: long ? best.B : best.A,
    dx: long ? best.ex : -best.ey,
    dy: long ? best.ey : best.ex,
    area,
  };
}

/**
 * Rewrite `ar` of the buildings whose kind decides their style (9.1): utility and industrial kinds, and small
 * one-storey `yes` buildings. Parts follow their building when it was rewritten, or their own kind.
 * @param {Object} tile decoded Tile
 * @returns {number} buildings and parts rewritten (0 on a second call)
 */
export function applyTypeOverrides(tile) {
  if (!tile || tile._typesApplied) return 0;
  tile._typesApplied = true;
  let n = 0;
  const changed = new Map();
  const rewrite = (b, ar) => {
    if (b.ar === ar) return false;
    if (b.arData === undefined) b.arData = b.ar === undefined ? null : b.ar;
    b.ar = ar;
    n++;
    return true;
  };
  for (const b of tile.buildings || []) {
    if (!b) continue;
    const ar = overrideOf(b, false);
    if (ar && rewrite(b, ar)) changed.set(b.id, ar);
  }
  for (const p of tile.parts || []) {
    if (!p) continue;
    const own = p.k && p.k !== 'yes' ? overrideOf(p, true) : null;
    const ar = own || changed.get(p.b);
    if (ar) rewrite(p, ar);
  }
  return n;
}

/** The style a kind imposes, or null. */
function overrideOf(b, part) {
  const k = b.k;
  if (UTILITY_KINDS.has(k)) return 'utility';
  if (INDUSTRIAL_KINDS.has(k)) return 'industrial';
  if (!part && (k === 'yes' || !k) && (Math.round(b.lv) || 1) <= 1 && Number(b.h) < 6.5 && b.ar !== 'utility' && !b.c) {
    let area = 0;
    for (const r of b.p || []) area += signedArea(r);
    if (Math.abs(area) / 10000 < 60) return 'utility';
  }
  return null;
}

/**
 * @typedef {Object} Series a Soviet series of 4 (or the family of a contemporary or industrial building)
 * @property {string} id short id, e.g. `1-335`, `1-528KP-10`, `1LG-606`
 * @property {string} family `panel`, `brick`, `block`, `frame`, `tower`, `point`
 * @property {number[]} pitch axis pitches the series repeats (metres)
 * @property {boolean} [shops] a parade variant with shops on the ground floor
 */

/**
 * The Soviet series of a khrushchev or soviet_modernism block, from its footprint, storeys and year (4.1, 4.2).
 * @param {Object} b Building or Part
 * @param {{L: number, D: number, area: number}} box from `orientedBox`
 * @param {Object} [house] the Building of a Part
 * @returns {Series}
 */
export function seriesOf(b, box, house) {
  const ar = b.ar;
  const lv = Math.max(1, Math.round(b.lv) || 1);
  const yr = Number(b.yr || (house && house.yr)) || 0;
  const bid = b.b !== undefined ? b.b : b.id;
  const u = (name) => hashFloat('series', name, bid);
  const L = box ? box.L : 40;
  const D = box ? box.D : 12;
  if (ar === 'khrushchev') {
    if (lv >= 11) return { id: '1LG-600-tower', family: 'tower', pitch: [3.0, 3.2], brick: 'white' };
    if (lv >= 8) {
      if (D > 14.5 && L < 32) return { id: '1-528KP-40', family: 'point', pitch: [3.2, 2.6] };
      return { id: '1-335-9', family: 'panel', pitch: [3.2, 2.6] };
    }
    if (lv <= 3 && L <= 40 && D >= 12.5 && (!yr || yr <= 1955)) return { id: 'german', family: 'cottage', pitch: [3.0] };
    // The parade variant on the avenues: long, with shops; decided later by the street (khrushchev.js).
    if (D <= 11.4) return { id: 'GI', family: 'panel', pitch: [3.2, 2.6] };
    if (D <= 12.3) {
      // 1-335 (12.0 deep, the commonest) or 1LG-507 (wider pitch) or the OD with blank ends
      const t = u('panel');
      if (t < 0.55) return { id: '1-335', family: 'panel', pitch: [3.2, 2.6] };
      if (t < 0.8) return { id: '1LG-507', family: 'panel', pitch: [3.2, 3.2, 2.6] };
      return { id: 'OD', family: 'panel', pitch: [2.6, 3.2] };
    }
    if (D <= 13.4) {
      if (u('brick') < 0.75) return { id: '1-528KP-10', family: 'brick', pitch: [3.2, 2.6] };
      return { id: '1-335', family: 'panel', pitch: [3.2, 2.6] };
    }
    return { id: '1-528KP-10', family: 'brick', pitch: [3.2, 2.6] };
  }
  if (ar === 'soviet_modernism') {
    if (lv >= 13 && L < 45) return { id: '1-528KP-80', family: 'tower', pitch: [3.2, 3.2], brick: 'pink' };
    if (lv >= 12) return { id: '137', family: 'panel', pitch: [3.6, 3.0] };
    if (lv >= 9 && L >= 120) return { id: '1LG-606', family: 'panel', pitch: [3.2, 3.2], ship: false };
    if (lv >= 9 && u('ship') < 0.25 && (!yr || yr >= 1968)) return { id: '1LG-600', family: 'panel', pitch: [3.0, 3.0], ship: true };
    if (lv >= 9) return { id: '1LG-504', family: 'panel', pitch: [3.2, 3.2] };
    return { id: '1-506', family: 'panel', pitch: [3.2, 3.0] };
  }
  return { id: ar || 'generic', family: 'generic', pitch: [3.0] };
}

/**
 * Generation of an industrial building (3.14): `mill` red-brick works before 1917, `frame` Soviet concrete
 * frame with strip glazing, `shed` 1990s+ sandwich panels. The data gives most factories no year and the era
 * `soviet` by default, so without a year the material and the neighbourhood decide: a district of pre-1917
 * houses (`prior`, the share of them around) is a district of red-brick mills.
 * @param {Object} b Building or Part
 * @param {Object} [house]
 * @param {number} [prior] share 0..1 of pre-1917 houses around the building
 */
export function industrialGeneration(b, house, prior = 0.5) {
  const yr = Number(b.yr || (house && house.yr)) || 0;
  const from = b.arData !== undefined ? b.arData : house && house.arData;
  const m = String(b.m || (house && house.m) || '');
  const bid = b.b !== undefined ? b.b : b.id;
  if (yr && yr < 1918) return 'mill';
  if (from && /baroque|classicism|eclectic|brick_style|art_nouveau|neoclassical/.test(from)) return 'mill';
  if (yr >= 1992) return 'shed';
  if (yr >= 1918) return 'frame';
  if (/metal|sandwich|steel/.test(m)) return 'shed';
  if (/concrete|panel|glass/.test(m)) return 'frame';
  const u = hashFloat('industrial-gen', bid);
  if (/brick/.test(m)) return u < 0.8 ? 'mill' : 'frame';
  if ((b.era || (house && house.era)) === 'modern') return 'shed';
  const pMill = 0.3 + 0.55 * Math.max(0, Math.min(1, prior));
  if (u < pMill) return 'mill';
  return u < pMill + (1 - pMill) * 0.85 ? 'frame' : 'shed';
}

/**
 * Kind of a utility building (3.15) from its kind, size and storeys.
 * @returns {'substation'|'garages'|'garage'|'shell'|'kiosk'|'booth'|'shed'|'boiler'|'block'}
 */
export function utilityKind(b, box) {
  const k = b.k;
  const L = box ? box.L : 4;
  const D = box ? box.D : 3;
  const area = box ? box.area : L * D;
  const h = Number(b.h) || 3;
  const u = hashFloat('utility-kind', b.b !== undefined ? b.b : b.id);
  if (k === 'transformer_tower' || k === 'substation') return 'substation';
  if (k === 'kiosk') return 'kiosk';
  if (k === 'guardhouse' || k === 'toilets') return 'booth';
  if (k === 'garages') return 'garages';
  if (k === 'garage') return L >= 6.5 && D >= 5 ? 'garages' : u < 0.35 ? 'shell' : 'garage';
  if (k === 'shed' || k === 'hut' || k === 'garbage_shed' || k === 'container') return 'shed';
  // Untyped and `service`: by shape. A row of boxes is long and about 6 m deep.
  if (D >= 5 && D <= 7.5 && L >= 9 && h <= 4) return 'garages';
  if (area <= 9 && h <= 3.5) return u < 0.5 ? 'kiosk' : 'shed';
  if (area >= 25 && area <= 80 && h >= 3.2 && h <= 5.5 && D >= 4.5) return u < 0.55 ? 'substation' : 'block';
  if (area <= 22) return u < 0.4 ? 'shell' : u < 0.7 ? 'garage' : 'shed';
  if (h > 5.5) return 'boiler';
  return 'block';
}
