/**
 * Colours of a facade (docs/style/architecture.md, section 5): wall and relief as two colours, plinth stone,
 * joinery, ground floor tone, condition, and the rule that neighbours never wear the same paint.
 * DOM-free and pure: the same building gets the same colours in every tile, level of detail and session.
 */
import { Rng, seedFrom } from '../../core/rng.js';
import { buildingColors, hexToRgb, paletteFamily, pickWeighted, MASTER } from '../palette.js';
import { PARTY } from '../geom/roofs.js';

const D1 = [241, 238, 230];
const D2 = [234, 226, 204];
const D5 = [185, 182, 173];
/** Relief colour options per style (5.3, right column). */
const RELIEF = {
  petrine_baroque: { D1: 1 },
  baroque: { D1: 0.95, D2: 0.05 },
  classicism: { D1: 0.85, D2: 0.1, D5: 0.05 },
  eclectic: { D1: 0.45, D2: 0.2, D3: 0.2, D4: 0.1, D6: 0.05 },
  art_nouveau: { D4: 0.4, D3: 0.35, D2: 0.15, D1: 0.1 },
  neoclassical_revival: { D4: 0.5, D1: 0.3, D2: 0.2 },
  stalinist: { D3: 0.45, D2: 0.25, D1: 0.2, D4: 0.1 },
  brick_style: { D4: 0.55, D2: 0.3, D6: 0.15 },
};
/** Plinth stone per style group (5.5). */
const PLINTH = {
  early: { '#8f8d82': 0.7, '#5f5f5c': 0.2, '#a8938b': 0.1 },
  eclectic: { '#7b7c7f': 0.35, '#a8938b': 0.25, '#8f8d82': 0.2, '#6a5a4e': 0.2 },
  modern: { '#8d8884': 0.4, '#8e5a4f': 0.2, '#a8938b': 0.2, '#7b7c7f': 0.2 },
  stalinist: { '#7b7c7f': 0.5, '#8c8a84': 0.5 },
  soviet: { '#77756f': 0.6, '#6a6a66': 0.4 },
  court: { '#5f5f5c': 0.4, '#6a5a4e': 0.3, '#8a867d': 0.3 },
};
const PLINTH_GROUP = {
  petrine_baroque: 'early', baroque: 'early', classicism: 'early', eclectic: 'eclectic', brick_style: 'eclectic',
  art_nouveau: 'modern', neoclassical_revival: 'modern', stalinist: 'stalinist',
};
/** Window frame colour index (the shader's table): 0 white, 1 brown, 2 dark oak, 3 dark green. */
const FRAMES = {
  historic: [0.5, 0.3, 0.2, 0],
  art_nouveau: [0.3, 0.3, 0.25, 0.15],
  soviet: [0.75, 0.2, 0.05, 0],
  modern: [0.6, 0.05, 0.35, 0],
};
export const DOOR_COLORS = ['#4a3426', '#2f4a3a', '#5c2a22', '#2e2622', '#6f7275', '#5b4a40'];
export const IRON = [28, 30, 31];
export const ZINC = [154, 160, 163];

const mix = (a, b, t) => [Math.round(a[0] + (b[0] - a[0]) * t), Math.round(a[1] + (b[1] - a[1]) * t), Math.round(a[2] + (b[2] - a[2]) * t)];
const scale = (a, k) => [Math.min(255, Math.round(a[0] * k)), Math.min(255, Math.round(a[1] * k)), Math.min(255, Math.round(a[2] * k))];

/**
 * Plaster saturation is compressed above this knee (slope `SAT_SLOPE`). The noon sun is warm (FFF5E4), the bounce
 * off the street warmer still, and the tone curve's black offset takes the little blue a yellow has: on screen a
 * plaster wall gains about 0.15-0.2 of HSV saturation, so a palette Y4 (0.62, capped 0.55) read as egg yolk and a
 * salmon R2 as terracotta. The knee keeps pale paints as they are and brings the strong ones to what a photograph
 * shows (Y3 renders about 0.6 in the sun). Estimates, tuned on the day shots (architecture.md 5.6: "if a street
 * looks like a postcard of Burano, halve the saturation").
 */
const SAT_KNEE = 0.36;
const SAT_SLOPE = 0.55;

/**
 * Pull saturation and value under the ceiling of 5.6 (0.55 and 0.92).
 * @param {number[]} c
 * @param {number} satK condition factor of the saturation
 * @param {boolean} [paint] plaster paint: also compress above `SAT_KNEE` (not brick, stone or metal)
 */
function ceiling(c, satK, paint = false) {
  let mx = Math.max(c[0], c[1], c[2]);
  const mn = Math.min(c[0], c[1], c[2]);
  let out = c;
  if (mx > 0) {
    const sat = (mx - mn) / mx;
    let want = Math.min(0.55, sat * satK);
    if (paint && want > SAT_KNEE) want = SAT_KNEE + (want - SAT_KNEE) * SAT_SLOPE;
    if (Math.abs(want - sat) > 1e-3 && sat > 0) {
      const k = want / sat;
      out = c.map((v) => Math.round(mx - (mx - v) * k));
    }
    if (mx > 235) {
      out = scale(out, 235 / mx);
      mx = 235;
    }
  }
  return out;
}

/**
 * @typedef {Object} FacadeColors
 * @property {number[]} wall street wall, sRGB bytes
 * @property {number[]} trim relief: cornices, belts, surrounds, pilasters
 * @property {number[]} ground ground floor (rustication is never white)
 * @property {number[]} plinth
 * @property {number[]} court courtyard walls and the passage
 * @property {number[]} courtPlinth
 * @property {number[]} party exposed party walls
 * @property {number} partyBrick 1 when the firewall is bare brick
 * @property {number[]} roof
 * @property {number[]} door
 * @property {number} frame window frame colour index 0..3
 * @property {number} cond condition: 0 fresh, 0.5 normal, 1 tired
 * @property {string|null} key palette id of the wall
 */

/** How much of the saturation of its paint a yard wall or a firewall keeps (measured, see `facadeColors`). */
export const COURT_SAT = 0.68;

/**
 * @param {Object} b Building or Part (parts take the colours of their building through `b.b`)
 * @param {Object} cityStyle `manifest.style`
 * @param {Object} [opts]
 * @param {number} [opts.rank] alternative wall choice (see `tileColorRanks`)
 * @param {number} [opts.fresh] probability of a fresh front (0.25; by the street in plan.js `wearShares`)
 * @param {number} [opts.tired] probability of a tired front (default: what `fresh` and a half of normal ones leave)
 * @returns {FacadeColors}
 */
export function facadeColors(b, cityStyle, opts = {}) {
  const base = buildingColors(b, cityStyle, opts.rank || 0);
  const bid = b.b !== undefined ? b.b : b.id;
  const r = new Rng(seedFrom('facade-colors', bid));
  const ar = b.ar;
  const era = b.era || 'historic';
  const fresh = opts.fresh !== undefined ? opts.fresh : 0.25;
  const cr = r.next();
  const tired = opts.tired !== undefined ? opts.tired : Math.max(0, 0.5 - fresh);
  const cond = cr < fresh ? 0 : cr < 1 - tired ? 0.5 : 1;
  const tagged = hexToRgb(b.c);
  // plaster: a palette paint (`Y3`, `C1`...), or a tagged colour on a plastered style
  const paintKey = (k) => /^[A-Z]\d$/.test(k || '');
  const plastered = !!RELIEF[ar] && ar !== 'brick_style';
  // How faded the paint is belongs to the house, not to the street: the same number decides it at every level of detail (the
  // far level knows no streets), so a house never changes its colour when it comes near. Dirt is the business of `cond`.
  const faded = cr < 0.25 ? 1.05 : cr < 0.75 ? 1 : 0.8;
  let wall = tagged ? ceiling(base.wall, 1, plastered) : ceiling(base.wall, faded, paintKey(base.key));

  const relKey = pickWeighted(RELIEF[ar] || { D4: 1 }, r);
  let trim;
  if (relKey === 'D1') trim = D1;
  else if (relKey === 'D2') trim = D2;
  else if (relKey === 'D5') trim = D5;
  else if (relKey === 'D3') trim = mix(wall, D1, 0.6);
  else if (relKey === 'D6') trim = scale(wall, 0.8);
  else trim = scale(wall, 1.04);
  // A pale wall with white relief reads as one flat sheet: darken the wall a little rather than lose the relief.
  const lum = (c) => 0.3 * c[0] + 0.59 * c[1] + 0.11 * c[2];
  if (RELIEF[ar] && relKey !== 'D4' && relKey !== 'D6' && lum(trim) - lum(wall) < 18 && !tagged) wall = scale(wall, 0.88);

  const gr = r.next();
  let ground = wall;
  if (RELIEF[ar] && ar !== 'brick_style') {
    if (gr > 0.6 && gr <= 0.85) ground = mix(hexToRgb(r.chance(0.5) ? MASTER.N3 : MASTER.N4), wall, 0.25);
    else if (gr > 0.85) ground = lum(trim) > 215 ? mix(trim, wall, 0.45) : trim;
    else ground = scale(wall, 0.94);
  }
  const group = PLINTH_GROUP[ar] || 'soviet';
  let plinth = hexToRgb(pickWeighted(PLINTH[group], r));
  if (ar === 'contemporary') plinth = scale(wall, 0.6);
  if (ar === 'utility' || ar === 'industrial') plinth = scale(wall, 0.7);
  const courtPlinth = hexToRgb(pickWeighted(PLINTH.court, r));
  const ft = ar === 'art_nouveau' ? FRAMES.art_nouveau : FRAMES[era] || FRAMES.historic;
  const frame = r.weighted(ft);
  const door = hexToRgb(DOOR_COLORS[era === 'historic' ? r.int(0, 3) : r.int(3, 5)]);
  const partyBrick = base.fireKey === 'brickDark' && !tagged ? 1 : 0;
  // Courtyard ochre and the yellow of firewalls are faded, sooty paint. Measured on three photographs of yards in the sun
  // (2022): saturation 0.34 to 0.41 where the palette's #d9b45f has 0.56, so they keep 68 % of their saturation
  // (architecture.md 6.2; it was 80 %, and the yards read as egg yolk).
  const court = tagged ? wall : ceiling(base.court, COURT_SAT, paintKey(base.courtKey));
  const party = partyBrick ? base.party : tagged ? wall : ceiling(base.party, COURT_SAT, paintKey(base.fireKey === 'street' ? base.key : base.fireKey));
  return {
    wall, trim, ground, plinth, court, courtPlinth, party, partyBrick, roof: base.roof,
    door, frame, cond, key: base.key,
  };
}

/**
 * Which wall choice every building of a tile takes so that neighbours differ (architecture.md 5.6 and 10):
 * a building whose party-wall neighbour with a smaller id picked the same palette id (or, mostly, the same hue
 * family) takes its next alternative. Pure and local: the result depends only on the buildings that touch.
 * @param {Object[]} buildings `tile.buildings`
 * @param {Object} cityStyle
 * @returns {Map<number, number>} building id -> rank for `facadeColors` / `buildingColors` (absent = 0)
 */
export function tileColorRanks(buildings, cityStyle) {
  const cell = new Map();
  const touching = new Map();
  const put = (id, x, y) => {
    const k = `${Math.round(x / 150)},${Math.round(y / 150)}`;
    let s = cell.get(k);
    if (!s) cell.set(k, (s = new Set()));
    s.add(id);
  };
  for (const b of buildings) {
    if (!b || !Array.isArray(b.p) || !b.wf) continue;
    for (let ri = 0; ri < b.p.length; ri++) {
      const ring = b.p[ri];
      const wf = b.wf[ri];
      if (!ring || !wf) continue;
      const n = ring.length >> 1;
      for (let k = 0; k < n; k++) {
        if (!(wf[k] & PARTY)) continue;
        const k1 = (k + 1) % n;
        const ax = ring[2 * k];
        const ay = ring[2 * k + 1];
        const dx = ring[2 * k1] - ax;
        const dy = ring[2 * k1 + 1] - ay;
        const steps = Math.max(1, Math.min(40, Math.round(Math.hypot(dx, dy) / 150)));
        for (let s = 0; s <= steps; s++) put(b.id, ax + (dx * s) / steps, ay + (dy * s) / steps);
      }
    }
  }
  for (const set of cell.values()) {
    if (set.size < 2) continue;
    for (const a of set) {
      let t = touching.get(a);
      if (!t) touching.set(a, (t = new Set()));
      for (const c of set) if (c !== a) t.add(c);
    }
  }
  const byId = new Map();
  for (const b of buildings) if (b) byId.set(b.id, b);
  const ranks = new Map();
  const ids = [...touching.keys()].sort((a, b) => a - b);
  const keyOf = (id) => buildingColors(byId.get(id), cityStyle, ranks.get(id) || 0).key;
  for (const id of ids) {
    const b = byId.get(id);
    if (!b || hexToRgb(b.c)) continue;
    const lower = [...touching.get(id)].filter((o) => o < id && byId.has(o)).map(keyOf).filter(Boolean);
    if (!lower.length) continue;
    const famP = new Rng(seedFrom('colour-family', id)).next() < 0.8;
    for (let rank = 0; rank < 3; rank++) {
      const key = buildingColors(b, cityStyle, rank).key;
      const clash = lower.some((k) => k === key || (famP && paletteFamily(k) === paletteFamily(key)));
      if (!clash || rank === 2) {
        if (rank > 0) ranks.set(id, rank);
        break;
      }
    }
  }
  return ranks;
}
