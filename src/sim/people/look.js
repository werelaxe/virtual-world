/**
 * Who a person is and what they wear (docs/style/life.md 6.1, 6.3, 6.4, 6.5). Pure functions, no three.js.
 *
 * `makeLook(rng, kind, weather, out, offset)` writes the static part of one figure's instance record (body,
 * clothing, colours, accessories) into a Float32Array laid out as `LAYOUT`, and returns what the simulation
 * needs to know about the person (walking speed, umbrella, arm poses).
 *
 * Clothing follows the AIR TEMPERATURE, not the date (life.md 6.4): T-shirts and dresses above 22 °C, thin
 * jackets on the normal 15–22 °C summer day, coats, scarves and knitted hats below, long down coats with hoods
 * in frost. Residents wear black, grey and navy (life.md 14 item 16); colour comes from tourists, children and
 * the summer.
 */
import { gaitStride, runOf, strideK as gaitK } from './gait.js';
import { FEAT, REGION } from './model.js';
import { dressUp } from './outfit.js';

/** Floats per figure instance (the GPU record of render.js). */
export const STRIDE = 44;
/** Floats per umbrella instance. */
export const UMB_STRIDE = 8;

/** Offsets in the instance record. Colours: `COL + REGION.*` for the 16 slots. */
export const LAYOUT = Object.freeze({
  X: 0,
  Y: 1,
  Z: 2,
  YAW: 3, // rotation about +y: the figure faces (-sin yaw, -cos yaw) in world x, z
  PHASE: 4, // gait cycles, wraps at 1 (0 = left heel strike)
  SPEED: 5, // m/s
  SIT: 6, // 0 standing or walking .. 1 sitting
  HEAD: 7, // head turn relative to the body, radians (positive = to the left)
  H: 8, // height, metres
  BUILD: 9, // 0.85 thin .. 1 average .. 1.35 heavy
  FEM: 10, // 0 male .. 1 female shape
  CHILD: 11, // 0 adult .. 1 small child (proportions)
  FLAGS: 12, // FEAT bits
  COAT: 13, // length of skirt or coat tail below the hip joints, metres (for 1.75 m)
  ARMS: 14, // right arm pose + 16 * left arm pose (ARM.*)
  BULK: 15, // 0 shirt .. 1 down coat
  OLD: 16, // 0 .. 1 stoop of age
  SEED: 17, // 0 .. 1
  FADE: 18, // 0 .. 1 scale (draw-distance fade)
  LEAN: 19, // extra forward lean, radians
  COL: 20,
  CLOTHES: 36, // cut + 16 * pattern + 256 * how far open (0..15); next: trousers + 8 * shoes + marks (outfit.js)
  FACE: 38, // row of the head in the table of shapes.js
  HAIRDO: 39, // row of the hair, -1 a shaven head
  FEET: 40, // 40..43: where the two feet stand, packed (gait.js Steps.write); all zero: the walk is a function of the phase
});

/** Arm poses (render.js `pedArm`). */
export const ARM = Object.freeze({
  SWING: 0,
  PHONE: 1,
  EAR: 2,
  UMBRELLA: 3,
  POCKETS: 4,
  CARRY: 5,
  HOLD: 6,
  RAISED: 7,
  PHOTO: 8,
  CROSSED: 9,
  BEHIND: 10,
  SWEEP: 11,
  CUP: 12,
  HANG: 13,
  GESTURE: 14,
  /** The hand takes part in the act of the body (rig.js ACT): on an instrument, a rod, a lead, a phone held up. */
  ACT: 15,
});

/** Kinds of people (life.md 6.1 and 6.5). */
export const KIND = Object.freeze({
  RESIDENT: 0,
  TOURIST: 1,
  STUDENT: 2,
  ELDERLY: 3,
  PARENT: 4,
  CHILD: 5,
  CLEANER: 6,
  COURIER: 7,
  POLICE: 8,
  GUIDE: 9,
  PETER: 10,
  CATHERINE: 11,
  CADET: 12,
  /** Beside the pair now and then (life.md 6.5): a hussar of 1812, a courtier in a powdered wig. */
  HUSSAR: 13,
  COURTIER: 14,
});

/**
 * Stride factor of a person from the record's seed (0.92 .. 1.08), shorter with age and for a small child: the vertex shader of render.js
 * lengthens or shortens the step by it, so whoever advances the gait phase must divide by the same stride (gait.js).
 * @param {number} seed LAYOUT.SEED, 0..1 @param {number} [old] LAYOUT.OLD @param {number} [child] LAYOUT.CHILD
 */
export const strideK = gaitK;

/**
 * Gait stride in metres (one full cycle, two steps) at speed v for height h and seed (render.js `S`, gait.js `gaitStride`).
 * @param {number} h @param {number} v m/s @param {number} seed @param {number} [old] LAYOUT.OLD @param {number} [child] LAYOUT.CHILD
 * @param {number} [k] the stride factor of the weather (render.js `uPedStep`)
 */
export function strideOf(h, v, seed, old = 0, child = 0, k = 1) {
  return gaitStride(h, v, gaitK(seed, old, child) * k, runOf(v));
}

/** '#RRGGBB' -> 0xRRGGBB */
export const hex = (s) => parseInt(s.slice(1), 16);
const H = (...a) => a.map(hex);

// life.md 6.4: colours of the outer layer. [weight autumn-winter-spring, weight summer, colours]
const OUTER = [
  [38, 20, H('#17181A', '#1C1D20', '#222326')],
  [14, 10, H('#4A4D52', '#8A8D91', '#5F6267')],
  [12, 14, H('#1F2A44', '#4F6D93', '#2A3756')],
  [10, 8, H('#C8B391', '#B08D5E', '#BFA27A')],
  [7, 4, H('#5B5F45', '#4E5240')],
  [5, 22, H('#EDEBE4', '#E4E1D8')],
  [4, 2, H('#5A4030', '#4A3325')],
  [4, 5, H('#7A1E2B', '#C22A2A')],
  // (the loud dye of a new raincoat beside the same colour washed out: a crowd is not a box of paints)
  [6, 12, H('#E8C21E', '#E58AAE', '#69A9DA', '#2E9C74', '#E8742A', '#C4A95A', '#C694A4', '#86A4BA', '#5E8A78', '#B5714A')],
  [0, 3, H('#F2F2F0')], // the sailor stripe: white body, navy inner
];
const TROUSERS = [
  [40, H('#3E5A80', '#2F4466', '#5B7BA3', '#34496B')],
  [35, H('#1A1B1D', '#202124')],
  [10, H('#5E6166', '#77797D')],
  [8, H('#B9A486', '#A89272')],
  [7, H('#4B5A3A', '#6B4A3A', '#5A3B4A')],
];
const SHOES = [
  [50, H('#151515', '#1C1A19')],
  [30, H('#E8E8E6')], // white trainers (15 % in winter)
  [12, H('#4A3324', '#5C3E2A')],
  [8, H('#7D8086', '#2B3A5A', '#8A2A2A')],
];
/** Fur trims of hoods [E]. */
const FUR = H('#B9A88C', '#8E867A', '#6B5B4A', '#D6CDBE', '#4A4038');
const HAIR = [
  [35, H('#3B2A20', '#33241B')],
  [35, H('#6B4E37', '#7A5A40')],
  [15, H('#B8976A', '#C9AE80')],
  [8, H('#151210')],
  [4, H('#A8A5A0')],
  [3, H('#8A4A2A')],
];
const SKIN = [
  [30, H('#F1D3BF')],
  [30, H('#E8C1A5')],
  [22, H('#DDB195')],
  [12, H('#D2A27F')],
  [4, H('#B07F5C')],
  [2, H('#7E5238')],
];
const SHIRTS = H('#E9E8E3', '#A9C1DB', '#9EA2A6', '#1B1C1E', '#D8CBB5', '#E7C9CF', '#F2F2F0');
const KNIT = H('#17181A', '#5F6267', '#1F2A44', '#7A1E2B', '#A98A45', '#D8D3C6', '#A97C8A', '#4E5240', '#2A2B2E', '#8A8D91');
const CAPS = H('#151515', '#1F2A44', '#E4E1D8', '#B02A2A', '#5F6267');
const SCARVES = H('#5F6267', '#17181A', '#7A1E2B', '#C8B391', '#1F2A44', '#8C6E4E', '#9E3D2C');
const BAGS = [
  [50, H('#151515', '#1E1E20')],
  [18, H('#5A3A28', '#6E4A30')],
  [10, H('#B9A486', '#C8B391')],
  [10, H('#1F2A44', '#4A4D52')],
  [12, H('#B02A2A', '#C79A2E', '#2E6C54', '#6A3F7A')],
];
const GLOVES = H('#151515', '#2A2B2E', '#3A2A20');
const TIGHTS = H('#1A1A1C', '#2A2622');
const UMBRELLAS = [
  [40, H('#141416')],
  [15, H('#1F2A44')],
  [10, H('#C9D3DB')], // the transparent dome
  [20, H('#6B4E3E', '#5C4B6E', '#40566A')], // checked and patterned: their average
  [15, H('#C22A2A', '#E8C21E', '#2E9C74', '#E58AAE')],
];
const PONCHOS = H('#F2D21B', '#3B8FE0', '#F06FA8', '#58B86B');
const COURIER = [
  [55, hex('#FFDD2D')],
  [25, hex('#FF335F')],
  [10, hex('#21A038')],
  [10, hex('#2D7FE0')],
];
const CHILD_BRIGHT = H('#D9763A', '#69A9DA', '#DC92AE', '#3F9474', '#DDBB3C', '#B5322F', '#7B5AA6', '#3E5A80', '#4F6D93', '#8E6BA0', '#2A3756');

function pickW(rng, table, col = 0) {
  let total = 0;
  for (const row of table) total += row[col];
  let x = rng.next() * total;
  for (const row of table) {
    x -= row[col];
    if (x < 0) return row;
  }
  return table[table.length - 1];
}

function pickCol(rng, table, col = 0) {
  const row = pickW(rng, table, col);
  const list = row[row.length - 1];
  return list[(rng.next() * list.length) | 0];
}

const pick = (rng, list) => list[(rng.next() * list.length) | 0];

/**
 * The hair under a peaked service cap (police, naval cadets): tied back as the regulations want. Women wear a low
 * bun at the nape (render.js lowers the bun under the cap) or short hair; men short hair, or none when bald.
 */
function serviceHair(flags, female) {
  if (female) return flags & FEAT.HAIR_SHORT ? FEAT.HAIR_SHORT : FEAT.HAIR_BUN;
  return flags & FEAT.HAIR_SHORT;
}

/** Darken or lighten a packed colour. */
export function shade(c, k) {
  const r = Math.min(255, Math.round(((c >> 16) & 255) * k));
  const g = Math.min(255, Math.round(((c >> 8) & 255) * k));
  const b = Math.min(255, Math.round((c & 255) * k));
  return (r << 16) | (g << 8) | b;
}

/**
 * @typedef {Object} Weather what the clothing depends on
 * @property {number} temp air temperature, °C
 * @property {number} rain 0..1 (drizzle 0.15, rain 0.5, shower 1)
 * @property {number} snow 0..1 snowfall
 * @property {number} sun 0..1 direct sunshine
 * @property {boolean} [school] a school day in term time (children carry school bags)
 */

/**
 * @typedef {Object} LookInfo what the simulation keeps from the look (reuse one object)
 * @property {number} speed preferred walking speed, m/s
 * @property {number} umbrella packed colour of an open umbrella, -1 without
 * @property {number} arms arm poses while walking (ARM codes, right + 16 * left)
 * @property {number} height metres
 * @property {number} kind
 * @property {boolean} female
 * @property {boolean} phone has a phone (may hold it up while walking alone)
 */

/** @returns {LookInfo} */
export function createLookInfo() {
  return { speed: 1.34, umbrella: -1, arms: 0, height: 1.7, kind: 0, female: false, phone: false };
}

/**
 * Dress one person.
 * @param {import('../../core/rng.js').Rng} rng seeded from the person's stable id
 * @param {number} kind KIND.*
 * @param {Weather} w
 * @param {Float32Array} out instance records
 * @param {number} o offset of this record (multiple of STRIDE)
 * @param {LookInfo} info filled in
 * @returns {LookInfo} info
 */
export function makeLook(rng, kind, w, out, o, info) {
  const L = LAYOUT;
  const C = o + L.COL;
  const T = w.temp;
  const rain = w.rain || 0;
  const cold = T < 5;
  const frost = T < -5;
  const summer = T >= 15;
  const hot = T >= 22;

  // body
  const child = kind === KIND.CHILD;
  const elderly = kind === KIND.ELDERLY;
  let female = rng.chance(kind === KIND.POLICE || kind === KIND.CADET || kind === KIND.COURIER || kind === KIND.CLEANER ? 0.15 : kind === KIND.PARENT ? 0.7 : 0.54);
  if (kind === KIND.PETER || kind === KIND.HUSSAR || kind === KIND.COURTIER) female = false;
  if (kind === KIND.CATHERINE) female = true;
  let h;
  let chi = 0;
  if (child) {
    h = rng.range(0.95, 1.5);
    chi = Math.max(0, Math.min(1, (1.55 - h) / 0.6));
  } else {
    h = female ? rng.gauss(1.65, 0.06) : rng.gauss(1.76, 0.07);
    h = Math.max(female ? 1.5 : 1.6, Math.min(female ? 1.82 : 1.97, h));
    if (elderly) h -= 0.03;
    if (kind === KIND.STUDENT) h -= 0.01;
    if (kind === KIND.PETER) h = rng.range(1.92, 2.02);
    if (kind === KIND.HUSSAR || kind === KIND.COURTIER) h = rng.range(1.74, 1.86);
  }
  let build = child ? rng.range(0.9, 1.02) : Math.max(0.86, Math.min(1.36, rng.gauss(elderly ? 1.08 : 1.01, 0.11)));
  if (kind === KIND.STUDENT) build = Math.min(build, 1.05);
  const old = elderly ? rng.range(0.45, 1.0) : !child && rng.chance(0.12) ? rng.range(0.1, 0.3) : 0;
  out[o + L.H] = h;
  out[o + L.BUILD] = build;
  out[o + L.FEM] = female ? (child ? 0.35 : rng.range(0.85, 1.0)) : 0;
  out[o + L.CHILD] = chi;
  out[o + L.OLD] = old;
  out[o + L.SEED] = rng.next();
  out[o + L.FADE] = 1;
  out[o + L.LEAN] = 0;

  let flags = 0;
  let coat = 0;
  const bulk = hot ? 0 : summer ? 0.25 : T >= 5 ? 0.5 : frost ? 1 : 0.78;

  // skin and hair
  const skin = pickCol(rng, SKIN);
  let hair = elderly && rng.chance(0.65) ? pick(rng, H('#A8A5A0', '#C4C1BB', '#8E8B86')) : pickCol(rng, HAIR);
  out[C + REGION.SKIN] = skin;
  out[C + REGION.HANDS] = skin;
  if (female) {
    // long hair, a ponytail, a bun or short; older women mostly short or a bun
    const r = rng.next();
    const [pl, pp, pb] = elderly ? [0.12, 0.16, 0.5] : child ? [0.5, 0.85, 0.92] : [0.42, 0.62, 0.76];
    flags |= r < pl ? FEAT.HAIR_LONG : r < pp ? FEAT.PONYTAIL : r < pb ? FEAT.HAIR_BUN : FEAT.HAIR_SHORT;
  } else flags |= rng.chance(elderly ? 0.75 : 0.93) || child || kind === KIND.STUDENT || kind === KIND.CADET ? FEAT.HAIR_SHORT : 0; // bald men, no bald boys
  if (!female && !child && rng.chance(elderly ? 0.2 : 0.14)) flags |= FEAT.BEARD;
  if (!child && rng.chance(elderly ? 0.5 : 0.12)) flags |= FEAT.GLASSES;
  let sun = false;
  if (!child && w.sun > 0.5 && summer && rng.chance(kind === KIND.TOURIST ? 0.35 : 0.2)) {
    flags |= FEAT.GLASSES;
    sun = true;
  }
  out[C + REGION.HAIR] = hair;

  // the outer layer
  const tourist = kind === KIND.TOURIST || kind === KIND.GUIDE;
  const colourful = tourist || kind === KIND.STUDENT;
  const outerCol = () => {
    if (child) return rng.chance(0.7) ? pick(rng, CHILD_BRIGHT) : pickCol(rng, OUTER, summer ? 1 : 0);
    if (elderly && rng.chance(0.4)) return pick(rng, H('#5A4030', '#C8B391', '#4A4D52', '#1F2A44', '#6B5A48'));
    let c = pickCol(rng, OUTER, summer ? 1 : 0);
    // tourists and students carry more colour
    if (colourful && rng.chance(0.14)) c = pickCol(rng, [[1, 0, OUTER[8][2]]]);
    return c;
  };
  let top = outerCol();
  let inner = top;
  let uarm = top;
  let farm = top;
  let hips;
  let trousers = pickCol(rng, TROUSERS);
  let thigh = trousers;
  let shin = trousers;
  let shoes = pickCol(rng, SHOES);
  if (!summer && shoes === hex('#E8E8E6') && rng.chance(0.5)) shoes = hex('#151515');
  let sole = shoes === hex('#E8E8E6') ? hex('#F0F0EE') : rng.chance(0.3) ? hex('#E0E0DC') : shade(shoes, 0.6);
  let hat = pick(rng, KNIT);
  let skirtCol = top;

  if (hot) {
    // T-shirts, shirts, summer dresses; shorts and skirts
    const dress = female && !elderly && rng.chance(0.3);
    top = pickCol(rng, OUTER, 1);
    if (top === hex('#F2F2F0')) inner = hex('#1E3A6E');
    else inner = top;
    uarm = top;
    farm = rng.chance(0.75) ? skin : top;
    if (dress) {
      flags |= FEAT.SKIRT;
      coat = rng.range(0.35, 0.55);
      skirtCol = top;
      hips = top;
      thigh = shin = skin;
    } else {
      const r = rng.next();
      if (r < 0.28) {
        // shorts
        thigh = rng.chance(0.5) ? trousers : pick(rng, H('#B9A486', '#5E6166', '#1F2A44', '#E4E1D8'));
        shin = skin;
      } else if (female && r < 0.5) {
        flags |= FEAT.SKIRT;
        coat = rng.range(0.3, 0.52);
        skirtCol = rng.chance(0.5) ? pickCol(rng, OUTER, 1) : trousers;
        thigh = shin = skin;
      }
      hips = thigh === skin ? skirtCol : thigh;
    }
    if (rng.chance(0.12)) {
      // a light shirt-jacket over the shoulders
      uarm = farm = top = pickCol(rng, OUTER, 1);
    }
    if (rng.chance(tourist ? 0.18 : 0.08)) flags |= FEAT.CAP;
    hat = pick(rng, CAPS);
    if (shoes === hex('#151515') && rng.chance(0.3)) shoes = sole = hex('#E8E8E6');
  } else if (summer) {
    // thin jacket, denim jacket, hoodie, trench coat, windbreaker over a shirt
    const jacket = rng.chance(0.65);
    if (jacket) {
      if (rng.chance(0.5)) flags |= FEAT.COLLAR;
      inner = rng.chance(0.6) ? pick(rng, SHIRTS) : pickCol(rng, OUTER, 1);
      if (rng.chance(0.25)) top = uarm = farm = pick(rng, H('#4F6D93', '#3E5A80')); // denim
      if (rng.chance(0.15) && !child) {
        // trench coat
        top = uarm = farm = pick(rng, H('#C8B391', '#B08D5E', '#17181A', '#5B5F45'));
        flags |= FEAT.SKIRT;
        coat = rng.range(0.38, 0.5);
        skirtCol = top;
      }
    } else {
      top = uarm = farm = inner = pickCol(rng, OUTER, 1);
    }
    if (female && !(flags & FEAT.SKIRT) && rng.chance(0.15)) {
      flags |= FEAT.SKIRT;
      coat = rng.range(0.32, 0.5);
      skirtCol = rng.chance(0.5) ? trousers : pickCol(rng, OUTER, 0);
      thigh = shin = rng.chance(0.5) ? skin : pick(rng, TIGHTS);
    }
    hips = jacket && rng.chance(0.6) ? top : thigh === skin || (flags & FEAT.SKIRT && coat < 0.6 && skirtCol !== top) ? skirtCol : trousers;
    if (rng.chance(0.06)) flags |= FEAT.CAP;
    hat = pick(rng, CAPS);
  } else {
    // coats and jackets; the colder, the longer and the more hats
    top = uarm = farm = outerCol();
    inner = rng.chance(0.5) ? top : rng.chance(0.5) ? pick(rng, SCARVES) : shade(top, 0.7);
    const coatP = frost ? (female ? 0.65 : 0.45) : cold ? 0.45 : 0.35;
    if (rng.chance(coatP)) {
      flags |= FEAT.SKIRT;
      coat = frost && female ? rng.range(0.58, 0.72) : rng.range(0.36, 0.56);
      skirtCol = top;
    }
    hips = rng.chance(0.8) ? top : trousers;
    if (female && rng.chance(0.18)) {
      // a skirt under the coat: dark tights
      thigh = shin = pick(rng, TIGHTS);
      if (!(flags & FEAT.SKIRT) && hips === trousers) hips = thigh;
    }
    const hatP = frost ? 0.85 : cold ? 0.6 : 0.25;
    const hoodP = frost ? 0.3 : cold ? 0.2 : rain > 0.1 ? 0.25 : 0.04;
    if (rng.chance(hoodP)) flags |= FEAT.HOOD;
    else if (rng.chance(hatP)) flags |= elderly && female && rng.chance(0.3) ? FEAT.HEADSCARF : FEAT.BEANIE;
    if (rng.chance(frost ? 0.75 : cold ? 0.7 : 0.4)) {
      flags |= FEAT.SCARF;
      hat = rng.chance(0.5) ? pick(rng, SCARVES) : hat;
    } else if (!(flags & FEAT.HOOD) && rng.chance(0.75)) flags |= FEAT.COLLAR; // a turned-up collar instead
    if (rng.chance(frost ? 0.8 : cold ? 0.4 : 0.05)) out[C + REGION.HANDS] = pick(rng, GLOVES);
    if (shoes === hex('#E8E8E6') && rng.chance(cold ? 0.6 : 0.3)) {
      shoes = hex('#151515');
      sole = hex('#2A2A2A');
    }
  }
  if (child) {
    const plain = trousers;
    trousers = rng.chance(0.72) ? trousers : pick(rng, CHILD_BRIGHT);
    if (!(flags & FEAT.SKIRT) && thigh !== skin) {
      thigh = shin = trousers;
      if (hips === plain) hips = trousers;
    }
  }

  // accessories: bags (life.md 6.3: a bag or backpack 70 %), phones, cups
  let right = 0;
  let left = 0;
  let phone = !child && rng.chance(0.8);
  const bagR = rng.next();
  let bag = pickCol(rng, BAGS);
  if (child) {
    if (w.school && rng.chance(0.7)) flags |= FEAT.CHILD_BAG;
  } else if (kind === KIND.TOURIST) {
    if (bagR < 0.45) flags |= FEAT.BACKPACK;
    else if (bagR < 0.7) flags |= FEAT.SHOULDERBAG;
    else if (bagR < 0.78) {
      flags |= FEAT.HANDBAG;
      left = ARM.CARRY;
    }
  } else if (kind === KIND.STUDENT) {
    if (bagR < 0.6) flags |= FEAT.BACKPACK;
    else if (bagR < 0.8) flags |= FEAT.SHOULDERBAG;
  } else if (kind === KIND.ELDERLY) {
    if (bagR < 0.45) {
      flags |= FEAT.HANDBAG;
      left = ARM.CARRY;
    } else if (bagR < 0.6) flags |= FEAT.SHOULDERBAG;
    else if (bagR < 0.75) right = left = ARM.BEHIND;
  } else if (kind === KIND.RESIDENT || kind === KIND.PARENT) {
    if (bagR < 0.3) flags |= FEAT.BACKPACK;
    else if (bagR < 0.55) flags |= FEAT.SHOULDERBAG;
    else if (bagR < 0.7) {
      flags |= FEAT.HANDBAG;
      left = ARM.CARRY;
    }
  }
  if (!(flags & FEAT.HANDBAG) && !child && left === 0 && rng.chance(0.05)) {
    flags |= FEAT.CUP;
    left = ARM.CUP;
  }
  if (cold && right === 0 && left === 0 && !child && rng.chance(0.3)) right = left = ARM.POCKETS;
  else if (cold && right === 0 && rng.chance(0.2)) right = ARM.POCKETS;

  // the figures of the street (life.md 6.5)
  if (kind === KIND.POLICE) {
    const navy = hex('#1B2233');
    top = uarm = farm = hips = skirtCol = navy;
    inner = navy;
    // in the light blue shirt of the summer: long sleeves, short ones on a hot day
    if (hot || summer) top = uarm = farm = inner = hex('#9DB8D6');
    if (hot) farm = skin;
    thigh = shin = navy;
    shoes = sole = hex('#111111');
    // the peaked service cap (model.js FEAT.PEAKED); the hair tied back under it as the regulations want: a low
    // bun at the nape for the women (render.js lowers it under the cap), short for the men (or bald)
    // below zero the ushanka takes the place of the cap
    flags = serviceHair(flags, female) | (T < 0 ? FEAT.FURHAT : FEAT.PEAKED) | (summer ? 0 : FEAT.COLLAR);
    hat = navy;
    right = left = cold ? ARM.SWING : ARM.SWING;
    phone = false;
  } else if (kind === KIND.CADET) {
    const black = hex('#15161A');
    top = uarm = farm = hips = thigh = shin = skirtCol = black;
    inner = hex('#E9E8E3');
    // the peaked cap, its crown white in summer (life.md 6.5), the band and the peak black
    flags = serviceHair(flags, female) | (T < 0 ? FEAT.FURHAT : FEAT.PEAKED) | (cold ? FEAT.SKIRT | FEAT.COLLAR : 0);
    coat = 0.5;
    hat = summer ? hex('#F2F2F0') : black;
    shoes = sole = hex('#0E0E0E');
    phone = false;
  } else if (kind === KIND.COURIER) {
    const c = pickW(rng, COURIER)[1];
    top = uarm = farm = c;
    out[C + REGION.BAG] = c;
    flags = (flags & ~(FEAT.BACKPACK | FEAT.SHOULDERBAG | FEAT.HANDBAG | FEAT.CUP | FEAT.SKIRT)) | FEAT.CUBE;
    hips = trousers;
    left = right = 0;
  } else if (kind === KIND.CLEANER) {
    const vest = rng.chance(0.6) ? hex('#F26A1B') : hex('#C6E03A');
    const dark = pick(rng, H('#2A2D33', '#1F2A44', '#3A3A36'));
    top = vest;
    inner = dark;
    uarm = farm = dark;
    hips = thigh = shin = dark;
    flags = (flags & ~(FEAT.BACKPACK | FEAT.SHOULDERBAG | FEAT.HANDBAG | FEAT.CUP | FEAT.SKIRT | FEAT.CAP | FEAT.COLLAR)) | FEAT.BROOM;
    out[C + REGION.ACC] = hex('#6E5A3A');
    right = ARM.SWEEP;
    left = ARM.SWEEP;
    phone = false;
  } else if (kind === KIND.GUIDE) {
    flags |= FEAT.FLAG;
    flags &= ~(FEAT.HANDBAG | FEAT.CUP);
    out[C + REGION.ACC] = pick(rng, H('#C22A2A', '#E8C21E', '#2E9C74', '#69A9DA', '#E8742A'));
    right = ARM.RAISED;
    left = 0;
  } else if (kind === KIND.PETER) {
    const green = hex('#254B36');
    top = uarm = farm = hips = skirtCol = green; // the red cuffs: render.js (the forearm's colour reaches above the elbow)
    inner = hex('#F0EEE8'); // the jabot
    thigh = hex('#2A3A2E');
    shin = shoes = sole = hex('#101010'); // boots to the knee
    hat = hex('#111111');
    flags = FEAT.HAIR_LONG | FEAT.TRICORN | FEAT.SKIRT;
    hair = hex('#2A1E16');
    out[C + REGION.HAIR] = hair;
    coat = 0.5;
    right = ARM.GESTURE;
    left = ARM.HANG;
    phone = false;
  } else if (kind === KIND.CATHERINE) {
    const gown = pick(rng, H('#9FC1DE', '#E6D9B0', '#EDEBE4'));
    top = uarm = hips = skirtCol = gown;
    farm = hex('#EDEBE4');
    inner = hex('#F2EEE6');
    flags = FEAT.HAIR_BUN | FEAT.SKIRT | FEAT.WIG;
    out[C + REGION.HAIR] = hex('#E6E2DA'); // a powdered wig
    coat = 0.86;
    thigh = shin = gown;
    shoes = sole = hex('#D8CFC0');
    right = ARM.GESTURE;
    left = ARM.HANG;
    phone = false;
  } else if (kind === KIND.HUSSAR) {
    // the Life Guard Hussars: a scarlet dolman with gold cords (render.js), blue breeches, a black shako
    top = inner = uarm = farm = hex('#B3202A');
    hips = thigh = skirtCol = hex('#23407E');
    shin = shoes = sole = hex('#101010');
    hat = hex('#16161A');
    bag = hex('#23407E'); // the sabretache, on its strap over the shoulder
    flags = FEAT.HAIR_SHORT | FEAT.SHAKO | FEAT.COLLAR | FEAT.SHOULDERBAG;
    hair = pick(rng, H('#2A1E16', '#4A3220'));
    out[C + REGION.HAIR] = hair;
    build = Math.min(build, 1.02);
    out[o + L.BUILD] = build;
    out[o + L.OLD] = 0;
    coat = 0;
    right = ARM.GESTURE;
    left = ARM.HANG;
    phone = false;
  } else if (kind === KIND.COURTIER) {
    // a coat of silk to the knee with gold embroidery (render.js), an ivory waistcoat, white stockings
    top = uarm = farm = hips = skirtCol = pick(rng, H('#8E2436', '#7FA6C8', '#6E5A8E'));
    inner = hex('#F2EEE2');
    thigh = hex('#E6DEC8');
    shin = hex('#F0EEE8');
    shoes = sole = hex('#141414');
    hat = hex('#E6E2DA');
    flags = FEAT.PONYTAIL | FEAT.SKIRT | FEAT.COURT;
    out[C + REGION.HAIR] = hat; // a powdered wig with its queue
    coat = 0.42;
    right = ARM.GESTURE;
    left = ARM.HANG;
    phone = false;
  }

  // rain: umbrellas for 65 % in rain and 30 % in drizzle, the rest raise hoods; tourists' ponchos
  let umbrella = -1;
  const special = kind === KIND.POLICE || kind === KIND.CADET || kind >= KIND.PETER || kind === KIND.CLEANER || kind === KIND.COURIER;
  if (rain > 0.08 && !special && !child) {
    const p = rain >= 0.4 ? 0.65 : 0.3;
    if (tourist && rain >= 0.3 && rng.chance(0.15)) {
      const pc = pick(rng, PONCHOS);
      top = uarm = farm = hips = skirtCol = inner = pc;
      flags = (flags & ~(FEAT.BEANIE | FEAT.CAP | FEAT.HEADSCARF)) | FEAT.HOOD | FEAT.SKIRT;
      coat = Math.max(coat, 0.45);
    } else if (rng.chance(p)) {
      umbrella = pickCol(rng, UMBRELLAS);
      right = ARM.UMBRELLA;
    } else if (!(flags & (FEAT.BEANIE | FEAT.CAP | FEAT.HEADSCARF)) && rng.chance(0.6)) {
      flags |= FEAT.HOOD;
    }
  }

  // what a hat or a hood leaves of the hair: a bun or a ponytail would poke through, so it falls loose
  if (flags & FEAT.HOOD && flags & (FEAT.PONYTAIL | FEAT.HAIR_BUN)) flags = (flags & ~(FEAT.PONYTAIL | FEAT.HAIR_BUN)) | FEAT.HAIR_LONG;
  // (not under the peaked service cap: there the bun is worn low, at the nape)
  if (flags & (FEAT.BEANIE | FEAT.HEADSCARF | FEAT.CAP) && flags & FEAT.HAIR_BUN && (flags & FEAT.PEAKED) !== FEAT.PEAKED) {
    // (in uniform it is tucked up under the ushanka)
    flags = (flags & ~FEAT.HAIR_BUN) | (kind === KIND.POLICE || kind === KIND.CADET ? FEAT.HAIR_SHORT : FEAT.HAIR_LONG);
  }
  // a scarf under a raised hood shows only its two ends, a patch on the chest: the hood is worn without one
  if (flags & FEAT.HOOD) flags &= ~FEAT.SCARF;
  if (flags & (FEAT.SCARF | FEAT.HOOD)) flags &= ~FEAT.COLLAR;

  out[C + REGION.TOP] = top;
  out[C + REGION.INNER] = inner;
  out[C + REGION.UARM] = uarm;
  out[C + REGION.FARM] = farm;
  out[C + REGION.HIPS] = hips === undefined ? trousers : hips;
  out[C + REGION.THIGH] = thigh;
  out[C + REGION.SHIN] = shin;
  out[C + REGION.SHOES] = shoes;
  out[C + REGION.HAT] = hat;
  if (kind !== KIND.COURIER) out[C + REGION.BAG] = bag;
  out[C + REGION.SKIRT] = skirtCol;
  if (kind !== KIND.CLEANER && kind !== KIND.GUIDE) out[C + REGION.ACC] = pick(rng, H('#C22A2A', '#E8C21E', '#2E6C54'));
  // the rim of a raised hood (model.js): the coat's own cloth, or fur on the coldest days (life.md 6.4)
  if (flags & FEAT.HOOD) out[C + REGION.ACC] = frost && rng.chance(0.55) ? pick(rng, FUR) : shade(top, 0.92);
  out[C + REGION.SOLE] = sole;
  out[C + REGION.HANDS] = out[C + REGION.HANDS] || skin;
  out[o + L.FLAGS] = flags;
  out[o + L.COAT] = coat;
  out[o + L.BULK] = special && kind >= KIND.PETER && kind !== KIND.CADET ? 0.3 : bulk;
  out[o + L.ARMS] = right + 16 * left;
  // the cut of the clothes, the face and the hair
  out[o + L.CLOTHES] = -1;
  out[o + L.CLOTHES + 1] = 0;
  dressUp(out, o, { sun });

  // walking speed (life.md 6.3): commuters 1.4–1.6, tourists 0.8–1.1, elderly 0.8–1.0, with children 0.9–1.1
  let v;
  switch (kind) {
    case KIND.TOURIST:
      v = rng.range(0.85, 1.15);
      break;
    case KIND.GUIDE:
      v = 0.8;
      break;
    case KIND.ELDERLY:
      v = rng.range(0.75, 1.0);
      break;
    case KIND.PARENT:
    case KIND.CHILD:
      v = rng.range(0.9, 1.1);
      break;
    case KIND.STUDENT:
      v = rng.gauss(1.4, 0.15);
      break;
    case KIND.COURIER:
      v = rng.range(1.6, 1.8);
      break;
    case KIND.POLICE:
    case KIND.CADET:
      v = rng.range(1.0, 1.2);
      break;
    case KIND.CLEANER:
      v = 0.9;
      break;
    default:
      v = rng.gauss(1.42, 0.17);
  }
  if (T < -10) v *= 1.1;
  if (w.snow > 0.3) v *= 0.85;
  info.speed = Math.max(0.6, Math.min(2.1, v));
  info.umbrella = umbrella;
  info.arms = right + 16 * left;
  info.height = h;
  info.kind = kind;
  info.female = female;
  info.phone = phone;
  return info;
}

/** Packed colour -> [r, g, b] 0..1 sRGB (for tests and the far dots). */
export function unpack(c) {
  return [((c >> 16) & 255) / 255, ((c >> 8) & 255) / 255, (c & 255) / 255];
}
