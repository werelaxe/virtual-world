/**
 * Roles of the street: what a person dressed by look.js needs changed to be a cyclist, a bride, a guitarist, a
 * fisherman. A role edits the figure's record (clothes, what the hands do, the pose of the body: rig.js `ACT`)
 * after `makeLook`; the crowd keeps the result like any other look.
 *
 * `applyRole(out, o, role, rng)` returns what the simulation must set beside the record:
 * `{ arms, act, lean, sit, umbrella: false }`.
 */
import { LAYOUT, ARM, KIND, hex } from './look.js';
import { FEAT, REGION } from './model.js';
import { ACT } from './rig.js';
import { dressUp, CUT } from './outfit.js';

/** Roles (life.md 6.5). */
export const ROLE = Object.freeze({
  NONE: 0,
  CYCLIST: 1,
  SCOOTERIST: 2,
  BIKE_COURIER: 3,
  DOG_WALKER: 4,
  GUITARIST: 5,
  VIOLINIST: 6,
  SAXOPHONIST: 7,
  ACCORDIONIST: 8,
  DRUMMER: 9,
  ARTIST: 10,
  SITTER: 11, // sitting for a portrait, at a cafe table
  VENDOR: 12,
  BRIDE: 13,
  GROOM: 14,
  PHOTOGRAPHER: 15,
  GUEST: 16,
  FISHER: 17,
  STEP_SITTER: 18,
  WATCHER: 19,
  QUEUER: 20,
  SMOKER: 21,
  LISTENER: 22,
  SINGER: 23,
  BARKER: 24, // sells boat trips at a bridge, with a megaphone
  PLUSH: 25, // in a full plush costume (a bear, a horse, a zebra): waves, hands out leaflets
  DOVES: 26, // with white doves for photographs (variant 1: the visitor with a dove on the arm)
  FIRE: 27, // swings burning balls on chains (the fire show of the Strelka)
  BRASS: 28, // a player of a brass quartet (variant 1: the tuba)
  // the New Year (feast.js)
  FROST: 29, // Father Frost in a long red coat (variant 1: Snegurochka in blue)
  REVELLER: 30, // stands about at the fair or the tree (variant 1: a paper cup in the hand, 2: photographed, waving, 3: takes the picture)
  SPARKLER: 31, // holds a burning sparkler before him
  SKATER: 32, // on the ice of the rink, warm hat and gloves (feast.js moves him)
  RIDER: 33, // on a horse of the carousel, both hands on the pole; variant 1: down the ice slide
});

const L = LAYOUT;
const BAGS = FEAT.BACKPACK | FEAT.SHOULDERBAG | FEAT.HANDBAG | FEAT.CUP | FEAT.CHILD_BAG;
const HANDS = FEAT.HANDBAG | FEAT.CUP | FEAT.PHONE;
const HEADGEAR = FEAT.BEANIE | FEAT.CAP | FEAT.HOOD | FEAT.HEADSCARF;
const DENIM = ['#3E5A80', '#2F4466', '#1A1B1D', '#5E6166', '#34496B'].map(hex);
const FISH = ['#4B5A3A', '#3A3F35', '#2A2D33', '#5B5F45', '#1F2A44', '#4A3325'].map(hex);
const SUIT = ['#15171C', '#1B2233', '#22252B', '#2B2D33'].map(hex);
/** Plush costumes: the fur, the paws or hooves, the belly (a bear, a horse, a zebra). */
const PLUSH_FUR = [
  ['#8A5A2B', '#4A2E14', '#D9B98A'],
  ['#B5793A', '#3A2412', '#E8D2A8'],
  ['#F2F0EA', '#1E1E22', '#F2F0EA'],
].map((row) => row.map(hex));
const HELMETS = ['#F2F2F0', '#1E1F22', '#D4342F', '#2F6FB3', '#C6E03A'].map(hex);
const VESTS = ['#F26A1B', '#C6E03A', '#2F6FB3', '#D4342F', '#F2C21E'].map(hex);
const GUEST_DRESS = ['#E58AAE', '#69A9DA', '#C9B28A', '#2E9C74', '#7A1E2B', '#1F2A44', '#E8C21E', '#B9A0C8'].map(hex);

/** The kind of person look.js dresses before the role is applied; `u` 0..1. */
export function roleKind(role, u = 0.5) {
  switch (role) {
    case ROLE.BIKE_COURIER:
      return KIND.COURIER;
    case ROLE.CYCLIST:
    case ROLE.SCOOTERIST:
      return u < 0.3 ? KIND.STUDENT : KIND.RESIDENT;
    case ROLE.FISHER:
      return u < 0.45 ? KIND.ELDERLY : KIND.RESIDENT;
    case ROLE.WATCHER:
    case ROLE.LISTENER:
      return u < 0.5 ? KIND.TOURIST : u < 0.75 ? KIND.STUDENT : KIND.RESIDENT;
    case ROLE.QUEUER:
      return u < 0.75 ? KIND.TOURIST : u < 0.85 ? KIND.STUDENT : KIND.RESIDENT;
    case ROLE.STEP_SITTER:
    case ROLE.SMOKER:
      return u < 0.45 ? KIND.STUDENT : u < 0.7 ? KIND.TOURIST : KIND.RESIDENT;
    case ROLE.DOG_WALKER:
      return u < 0.3 ? KIND.ELDERLY : KIND.RESIDENT;
    case ROLE.VENDOR:
      return u < 0.3 ? KIND.ELDERLY : KIND.RESIDENT;
    case ROLE.GUITARIST:
    case ROLE.DRUMMER:
    case ROLE.SINGER:
    case ROLE.FIRE:
      return u < 0.5 ? KIND.STUDENT : KIND.RESIDENT;
    case ROLE.BARKER:
      return u < 0.4 ? KIND.STUDENT : KIND.RESIDENT;
    case ROLE.PLUSH:
      return KIND.STUDENT;
    case ROLE.DOVES:
      return KIND.RESIDENT;
    case ROLE.REVELLER:
      return u < 0.4 ? KIND.TOURIST : u < 0.65 ? KIND.STUDENT : KIND.RESIDENT;
    case ROLE.SKATER:
      return u < 0.5 ? KIND.STUDENT : KIND.RESIDENT;
    default:
      return KIND.RESIDENT;
  }
}

/** The sex a role asks for: true a woman, false a man, undefined either. */
export function roleFemale(role, u = 0.5) {
  if (role === ROLE.BRIDE) return true;
  if (role === ROLE.GROOM) return false;
  if (role === ROLE.FISHER) return u < 0.06;
  if (role === ROLE.DRUMMER || role === ROLE.SAXOPHONIST || role === ROLE.ACCORDIONIST || role === ROLE.BRASS) return u < 0.15;
  if (role === ROLE.VIOLINIST) return u < 0.65;
  if (role === ROLE.BARKER) return u < 0.3;
  return undefined;
}

/** The hair of a couple getting married, where the passer-by they are made of is grey. */
const YOUNG_HAIR = ['#3B2A20', '#6B4E37', '#B8976A', '#33241B', '#7A5A40'].map(hex);

/** Young: no grey hair, no stoop. */
function young(out, o, u) {
  const C = o + L.COL;
  const h = out[C + REGION.HAIR];
  const grey = ((h >> 16) & 255) > 0x80 && ((h >> 16) & 255) - (h & 255) < 0x18;
  if (grey) out[C + REGION.HAIR] = YOUNG_HAIR[Math.floor(u * 41) % YOUNG_HAIR.length];
  out[o + L.OLD] = 0;
}

/** The cut of clothes a role puts on, where the colours alone do not tell it. */
const PLAIN = { plain: true };
const EVENING = { cut: CUT.DRESS, plain: true };
const HINT = {
  [ROLE.BRASS]: { cut: CUT.BLAZER, plain: true },
  [ROLE.GROOM]: { cut: CUT.BLAZER, plain: true },
  [ROLE.FIRE]: { cut: CUT.TEE, plain: true },
  [ROLE.PLUSH]: { cut: CUT.NONE, plain: true },
  [ROLE.PHOTOGRAPHER]: { cut: CUT.JACKET, plain: true },
  [ROLE.FISHER]: { cut: CUT.JACKET, plain: true },
  [ROLE.BRIDE]: PLAIN,
  [ROLE.FROST]: PLAIN,
  [ROLE.BARKER]: { cut: CUT.JACKET, plain: true },
};

/** Clothes one can ride, crouch or sit low in: no skirt or coat tail, nothing held in the hands. */
function practical(out, o, pick) {
  const C = o + L.COL;
  let flags = out[o + L.FLAGS];
  if (flags & FEAT.SKIRT) {
    flags &= ~FEAT.SKIRT;
    if (out[C + REGION.THIGH] === out[C + REGION.SKIN]) {
      const d = DENIM[Math.floor(pick * DENIM.length) % DENIM.length];
      out[C + REGION.THIGH] = d;
      out[C + REGION.SHIN] = d;
    }
    out[C + REGION.HIPS] = out[C + REGION.THIGH];
  }
  flags &= ~(HANDS | FEAT.WIG);
  out[o + L.FLAGS] = flags;
  out[o + L.COAT] = 0;
}

/**
 * Put another colour on the torso (a vest, a jacket). A jacket that covers the hips keeps doing so: the hips take
 * the new colour too, otherwise its old hem shows as a torn edge under the new top (render.js `pedLong`).
 * @param {Float32Array} out @param {number} o offset of the record @param {number} colour as look.js `hex`
 */
export function wearTop(out, o, colour) {
  const C = o + L.COL;
  if (!(out[o + L.FLAGS] & FEAT.SKIRT) && out[C + REGION.HIPS] === out[C + REGION.TOP]) out[C + REGION.HIPS] = colour;
  out[C + REGION.TOP] = colour;
}

/**
 * Turn the record at `o` into a role's figure.
 * @param {Float32Array} out @param {number} o offset of the record
 * @param {number} role ROLE.*
 * @param {{next: () => number}} rng seeded from the person's id
 * @param {{temp?: number, seat?: number}} [w] the weather (for furs and coats), a low seat's SIT value
 * @returns {{arms: number, act: number, lean: number, sit: boolean}}
 */
export function applyRole(out, o, role, rng, w) {
  const C = o + L.COL;
  const u = rng.next();
  const v = rng.next();
  const res = { arms: out[o + L.ARMS], act: 0, lean: 0, sit: false };
  const flags0 = out[o + L.FLAGS];
  const cold = w && w.temp !== undefined && w.temp < 8;
  switch (role) {
    case ROLE.CYCLIST:
    case ROLE.BIKE_COURIER:
      practical(out, o, u);
      out[o + L.FLAGS] &= ~(FEAT.SHOULDERBAG | FEAT.HOOD);
      if (role === ROLE.CYCLIST && v < 0.35) out[o + L.FLAGS] |= FEAT.BACKPACK;
      // a third of the cyclists in helmets (life.md 6.5): a close shell in white, black or a bright colour
      if (role === ROLE.CYCLIST && (v * 7) % 1 < 0.33) {
        out[o + L.FLAGS] = (out[o + L.FLAGS] & ~(HEADGEAR | FEAT.TRICORN)) | FEAT.BEANIE;
        out[C + REGION.HAT] = HELMETS[Math.floor(v * 97) % HELMETS.length];
      }
      res.arms = 0;
      res.act = ACT.BIKE;
      res.lean = role === ROLE.BIKE_COURIER ? 0.5 : 0.34 + 0.14 * u;
      break;
    case ROLE.SCOOTERIST:
      out[o + L.FLAGS] &= ~(HANDS | FEAT.WIG);
      res.arms = 0;
      res.act = ACT.SCOOTER;
      res.lean = 0.05;
      break;
    case ROLE.DOG_WALKER:
      out[o + L.FLAGS] &= ~(FEAT.HANDBAG | FEAT.CUP);
      res.arms = (v < 0.25 ? ARM.POCKETS : ARM.SWING) + 16 * ARM.ACT;
      res.act = ACT.LEAD;
      break;
    case ROLE.GUITARIST:
    case ROLE.VIOLINIST:
    case ROLE.SAXOPHONIST:
    case ROLE.ACCORDIONIST:
    case ROLE.DRUMMER: {
      practical(out, o, u);
      out[o + L.FLAGS] &= ~(BAGS | FEAT.HOOD | FEAT.SCARF);
      res.arms = ARM.ACT + 16 * ARM.ACT;
      const sitting = w && w.sitting !== undefined ? !!w.sitting : role === ROLE.DRUMMER || (role === ROLE.ACCORDIONIST && v < 0.6);
      res.act = { [ROLE.GUITARIST]: ACT.GUITAR, [ROLE.VIOLINIST]: ACT.VIOLIN, [ROLE.SAXOPHONIST]: ACT.SAX, [ROLE.ACCORDIONIST]: ACT.ACCORDION, [ROLE.DRUMMER]: ACT.DRUM }[role] + (sitting ? 0.97 : 0);
      res.sit = sitting;
      // (variant 1 of the wind player: a flute held to the right of the mouth)
      if (role === ROLE.SAXOPHONIST && w && w.variant === 1) res.act = ACT.FLUTE;
      break;
    }
    case ROLE.BRASS: {
      // a quartet plays in black with white shirts, in coats when it is cold
      practical(out, o, u);
      out[o + L.FLAGS] &= ~(BAGS | HANDS | FEAT.HOOD | FEAT.SCARF | (cold ? 0 : HEADGEAR));
      const suit = SUIT[Math.floor(u * SUIT.length) % SUIT.length];
      for (const r of [REGION.TOP, REGION.UARM, REGION.FARM, REGION.HIPS, REGION.THIGH, REGION.SHIN]) out[C + r] = suit;
      out[C + REGION.INNER] = hex('#F4F2EC');
      out[C + REGION.SHOES] = out[C + REGION.SOLE] = hex('#0E0E0E');
      out[C + REGION.HANDS] = cold ? hex('#1A1A1C') : out[C + REGION.SKIN];
      res.arms = ARM.ACT + 16 * ARM.ACT;
      res.act = w && w.variant === 1 ? ACT.SAX : ACT.BRASS;
      break;
    }
    case ROLE.FIRE: {
      // plain dark clothes that do not catch: a sleeveless top, black trousers
      practical(out, o, u);
      out[o + L.FLAGS] &= ~(BAGS | HANDS | FEAT.HOOD | FEAT.SCARF | FEAT.CAP | FEAT.COLLAR);
      const black = v < 0.6 ? hex('#17161A') : hex('#3A1518');
      for (const r of [REGION.TOP, REGION.INNER]) out[C + r] = black;
      for (const r of [REGION.HIPS, REGION.THIGH, REGION.SHIN]) out[C + r] = hex('#141417');
      out[C + REGION.SHOES] = out[C + REGION.SOLE] = hex('#0E0E0E');
      out[C + REGION.UARM] = cold ? black : out[C + REGION.SKIN];
      out[C + REGION.FARM] = cold ? black : out[C + REGION.SKIN];
      out[C + REGION.HANDS] = out[C + REGION.SKIN];
      out[o + L.BULK] = 0.05;
      res.arms = ARM.ACT + 16 * ARM.ACT;
      res.act = ACT.FIRE;
      break;
    }
    case ROLE.SINGER:
      out[o + L.FLAGS] &= ~BAGS;
      res.arms = ARM.CUP + 16 * ARM.GESTURE;
      break;
    case ROLE.ARTIST:
      practical(out, o, u);
      out[o + L.FLAGS] &= ~BAGS;
      res.arms = ARM.GESTURE + 16 * ARM.HANG;
      res.sit = true;
      break;
    case ROLE.SITTER:
      out[o + L.FLAGS] &= ~(FEAT.HANDBAG | FEAT.BACKPACK | FEAT.CUP);
      // (the cup is in the left hand, the phone in the right: model.js accessories)
      res.arms = v < 0.3 ? ARM.HANG + 16 * ARM.CUP : (v < 0.5 ? ARM.PHONE : ARM.HANG) + 16 * ARM.HANG;
      if (v < 0.3) out[o + L.FLAGS] |= FEAT.CUP;
      res.sit = true;
      break;
    case ROLE.VENDOR:
      out[o + L.FLAGS] &= ~(BAGS | FEAT.PHONE);
      res.arms = v < 0.35 ? ARM.CROSSED + 16 * ARM.CROSSED : v < 0.6 ? ARM.POCKETS + 16 * ARM.POCKETS : v < 0.8 ? ARM.BEHIND + 16 * ARM.BEHIND : ARM.GESTURE + 16 * ARM.HANG;
      break;
    case ROLE.BRIDE: {
      const white = cold && u < 0.5 ? hex('#EFECE4') : hex('#F6F4EE');
      let f = (flags0 & ~(BAGS | HEADGEAR | HANDS | FEAT.SCARF | FEAT.COLLAR | FEAT.GLASSES | FEAT.TRICORN | FEAT.PONYTAIL | FEAT.HAIR_SHORT)) | FEAT.SKIRT;
      if (!(f & (FEAT.HAIR_LONG | FEAT.HAIR_BUN))) f |= FEAT.HAIR_BUN;
      out[o + L.FLAGS] = f;
      young(out, o, u);
      out[o + L.COAT] = 0.86;
      for (const r of [REGION.TOP, REGION.INNER, REGION.HIPS, REGION.SKIRT, REGION.SHOES, REGION.SOLE]) out[C + r] = white;
      // bare arms in summer, a white fur wrap over the shoulders when it is cold
      out[C + REGION.UARM] = cold ? white : out[C + REGION.SKIN];
      out[C + REGION.FARM] = cold ? white : out[C + REGION.SKIN];
      out[C + REGION.THIGH] = out[C + REGION.SHIN] = out[C + REGION.SKIN];
      out[C + REGION.HANDS] = out[C + REGION.SKIN];
      out[o + L.BULK] = cold ? 0.55 : 0.05;
      res.arms = ARM.HOLD + 16 * ARM.ACT;
      res.act = ACT.BOUQUET;
      break;
    }
    case ROLE.GROOM: {
      const suit = SUIT[Math.floor(u * SUIT.length) % SUIT.length];
      young(out, o, u);
      out[o + L.FLAGS] = (flags0 & ~(BAGS | HEADGEAR | HANDS | FEAT.SCARF | FEAT.SKIRT | FEAT.HAIR_LONG | FEAT.HAIR_BUN | FEAT.PONYTAIL | FEAT.TRICORN)) | FEAT.HAIR_SHORT | FEAT.COLLAR;
      out[o + L.COAT] = 0;
      for (const r of [REGION.TOP, REGION.UARM, REGION.FARM, REGION.HIPS, REGION.THIGH, REGION.SHIN]) out[C + r] = suit;
      out[C + REGION.INNER] = hex('#F4F2EC');
      out[C + REGION.SHOES] = out[C + REGION.SOLE] = hex('#0E0E0E');
      out[C + REGION.HANDS] = out[C + REGION.SKIN];
      out[o + L.BULK] = cold ? 0.45 : 0.2;
      res.arms = ARM.HANG + 16 * ARM.HOLD;
      break;
    }
    case ROLE.GUEST:
      // (dressed up: no caps over an evening dress, no trainers under it)
      out[o + L.FLAGS] &= ~(FEAT.BACKPACK | FEAT.CUP | (cold ? FEAT.HOOD : HEADGEAR));
      out[C + REGION.SHOES] = out[C + REGION.SOLE] = out[o + L.FEM] > 0.5 ? (v < 0.4 ? hex('#1A1718') : v < 0.75 ? hex('#C9A98C') : hex('#8A1E2B')) : hex('#141213');
      if (out[o + L.FEM] > 0.5 && !cold) {
        const d = GUEST_DRESS[Math.floor(u * GUEST_DRESS.length) % GUEST_DRESS.length];
        out[o + L.FLAGS] |= FEAT.SKIRT;
        out[o + L.COAT] = 0.45 + 0.3 * v;
        for (const r of [REGION.TOP, REGION.HIPS, REGION.SKIRT, REGION.UARM]) out[C + r] = d;
        out[C + REGION.THIGH] = out[C + REGION.SHIN] = out[C + REGION.FARM] = out[C + REGION.SKIN];
        out[C + REGION.INNER] = d;
        out[o + L.BULK] = 0.05;
      } else if (out[o + L.FEM] <= 0.5) {
        const suit = SUIT[Math.floor(u * SUIT.length) % SUIT.length];
        for (const r of [REGION.TOP, REGION.UARM, REGION.FARM, REGION.HIPS, REGION.THIGH, REGION.SHIN]) out[C + r] = suit;
        out[C + REGION.INNER] = v < 0.7 ? hex('#F4F2EC') : hex('#BFD3EA');
        out[o + L.FLAGS] &= ~FEAT.SKIRT;
        out[o + L.COAT] = 0;
      }
      // a third photograph, a third hold a glass (a plastic cup of sparkling wine, in the left hand)
      res.arms = v < 0.35 ? ARM.PHOTO + 16 * ARM.PHOTO : v < 0.65 ? (v < 0.5 ? ARM.HANG : ARM.GESTURE) + 16 * ARM.CUP : v < 0.8 ? ARM.GESTURE + 16 * ARM.HANG : ARM.HANG + 16 * ARM.HANG;
      if (v >= 0.35 && v < 0.65) out[o + L.FLAGS] |= FEAT.CUP;
      break;
    case ROLE.PHOTOGRAPHER:
      out[o + L.FLAGS] = (out[o + L.FLAGS] & ~(FEAT.HANDBAG | FEAT.CUP | FEAT.SKIRT)) | FEAT.BACKPACK;
      out[o + L.COAT] = 0;
      wearTop(out, o, hex('#1C1D20'));
      for (const r of [REGION.UARM, REGION.FARM]) out[C + r] = hex('#1C1D20');
      res.arms = ARM.PHOTO + 16 * ARM.PHOTO;
      break;
    case ROLE.FISHER: {
      practical(out, o, u);
      const c = FISH[Math.floor(u * FISH.length) % FISH.length];
      let f = out[o + L.FLAGS] & ~(BAGS | FEAT.HEADSCARF | FEAT.SCARF);
      if (!(f & (FEAT.BEANIE | FEAT.HOOD))) f |= v < 0.5 ? FEAT.CAP : FEAT.BEANIE;
      out[o + L.FLAGS] = f;
      for (const r of [REGION.TOP, REGION.UARM, REGION.FARM]) out[C + r] = c;
      out[C + REGION.HIPS] = out[C + REGION.THIGH] = out[C + REGION.SHIN] = FISH[Math.floor(v * FISH.length) % FISH.length];
      out[C + REGION.SHOES] = hex('#2A2B25');
      out[o + L.BULK] = Math.max(out[o + L.BULK], 0.45);
      res.arms = ARM.ACT + 16 * (v < 0.6 ? ARM.POCKETS : ARM.ACT);
      res.act = ACT.ROD;
      break;
    }
    case ROLE.BARKER: {
      // a bright vest over the clothes, or a captain's dark jacket and white-topped peaked cap (life.md 6.5);
      // `w.variant` 1: the megaphone before the mouth, otherwise lowered in the right hand
      practical(out, o, u);
      let f = out[o + L.FLAGS] & ~(BAGS | HEADGEAR | FEAT.TRICORN | FEAT.SCARF);
      if (u < 0.4) {
        const navy = hex('#1B2540');
        for (const r of [REGION.TOP, REGION.UARM, REGION.FARM, REGION.HIPS]) out[C + r] = navy;
        out[C + REGION.INNER] = hex('#F0EEE8');
        out[C + REGION.HAT] = hex('#F2F2F0');
        f = (f & ~(FEAT.HAIR_LONG | FEAT.HAIR_BUN | FEAT.PONYTAIL)) | FEAT.PEAKED | FEAT.HAIR_SHORT;
      } else {
        const vest = VESTS[Math.floor(v * VESTS.length) % VESTS.length];
        wearTop(out, o, vest);
        if ((v * 7) % 1 < 0.5) {
          f |= FEAT.CAP;
          out[C + REGION.HAT] = (v * 13) % 1 < 0.5 ? vest : hex('#1E1F22');
        }
      }
      out[o + L.FLAGS] = f;
      res.arms = (w && w.variant === 1 ? ARM.PHOTO : ARM.HANG) + 16 * (v < 0.6 ? ARM.GESTURE : ARM.HANG);
      break;
    }
    case ROLE.PLUSH: {
      // the whole body in plush of one colour (the head is a thing worn over the head, gear.js); `w.variant`
      // 0 a bear, 1 a horse, 2 a zebra: white with black sleeves, legs and hooves in bands
      practical(out, o, u);
      const kind = w && w.variant ? w.variant : 0;
      const fur = PLUSH_FUR[kind] || PLUSH_FUR[0];
      for (const r of [REGION.SKIN, REGION.HAIR, REGION.TOP, REGION.INNER, REGION.UARM, REGION.FARM, REGION.HIPS, REGION.THIGH, REGION.SHIN, REGION.HANDS, REGION.SKIRT]) out[C + r] = fur[0];
      out[C + REGION.SHOES] = out[C + REGION.SOLE] = fur[1];
      if (kind === 2) out[C + REGION.FARM] = out[C + REGION.SHIN] = out[C + REGION.HIPS] = fur[1];
      else out[C + REGION.INNER] = fur[2];
      out[o + L.FLAGS] = FEAT.HAIR_SHORT;
      out[o + L.BULK] = 1;
      out[o + L.COAT] = 0;
      res.arms = ARM.GESTURE + 16 * ARM.HOLD;
      break;
    }
    case ROLE.FROST: {
      // the generic costume of every New Year: a long coat of one colour, white fur (gear.js), boots of felt
      const snow = !!(w && w.variant === 1);
      const coat = snow ? hex('#5B93C9') : hex('#B3161F');
      out[o + L.FLAGS] = FEAT.SKIRT | (snow ? FEAT.HAIR_LONG : FEAT.HAIR_SHORT);
      out[o + L.COAT] = snow ? 0.5 : 0.7;
      out[o + L.OLD] = 0;
      for (const r of [REGION.TOP, REGION.INNER, REGION.HIPS, REGION.SKIRT, REGION.UARM, REGION.FARM, REGION.THIGH]) out[C + r] = coat;
      out[C + REGION.SHIN] = out[C + REGION.SHOES] = out[C + REGION.SOLE] = snow ? hex('#EDEBE4') : hex('#8E1218');
      out[C + REGION.HANDS] = snow ? hex('#EDEBE4') : hex('#A3141C');
      out[C + REGION.HAIR] = snow ? hex('#C9A266') : hex('#EDEBE4');
      out[o + L.BULK] = snow ? 0.55 : 1;
      if (!snow) out[o + L.BUILD] = Math.max(out[o + L.BUILD], 1.18);
      // (his right hand is round the staff, as round the stick of an umbrella)
      res.arms = snow ? ARM.GESTURE + 16 * ARM.HANG : ARM.UMBRELLA + 16 * ARM.HANG;
      break;
    }
    case ROLE.REVELLER: {
      const how = w && w.variant ? w.variant : 0;
      out[o + L.FLAGS] &= ~(FEAT.CUP | (how === 1 ? HANDS : 0));
      if (how === 1) {
        // (the cup is in the left hand: model.js accessories)
        out[o + L.FLAGS] |= FEAT.CUP;
        res.arms = (v < 0.45 ? ARM.GESTURE : v < 0.75 ? ARM.POCKETS : ARM.HANG) + 16 * ARM.CUP;
      } else if (how === 2) res.arms = (v < 0.4 ? ARM.RAISED : v < 0.7 ? ARM.HOLD : ARM.HANG) + 16 * (v < 0.25 ? ARM.RAISED : ARM.HANG);
      else if (how === 3) {
        out[o + L.FLAGS] |= FEAT.PHONE;
        res.arms = ARM.PHOTO + 16 * ARM.PHOTO;
      } else res.arms = v < 0.3 ? ARM.PHONE + 16 * ARM.POCKETS : v < 0.55 ? ARM.GESTURE + 16 * ARM.HANG : v < 0.8 ? ARM.POCKETS + 16 * ARM.POCKETS : ARM.CROSSED + 16 * ARM.CROSSED;
      break;
    }
    case ROLE.SPARKLER:
      out[o + L.FLAGS] &= ~HANDS;
      res.arms = ARM.CUP + 16 * ARM.HANG;
      break;
    case ROLE.SKATER:
      practical(out, o, u);
      out[o + L.FLAGS] &= ~(BAGS | FEAT.HOOD);
      if (cold && !(out[o + L.FLAGS] & HEADGEAR)) out[o + L.FLAGS] |= FEAT.BEANIE;
      res.arms = ARM.SWING + 16 * ARM.SWING;
      break;
    case ROLE.RIDER:
      practical(out, o, u);
      out[o + L.FLAGS] &= ~BAGS;
      res.arms = w && w.variant === 1 ? (v < 0.4 ? ARM.RAISED + 16 * ARM.RAISED : ARM.HOLD + 16 * ARM.HOLD) : ARM.CUP + 16 * ARM.CUP;
      res.sit = true;
      break;
    case ROLE.DOVES: {
      // the right forearm held level for a dove to sit on; the handler in plain clothes with a shoulder bag
      const guest = w && w.variant === 1;
      if (!guest) {
        practical(out, o, u);
        out[o + L.FLAGS] = (out[o + L.FLAGS] & ~(BAGS | FEAT.SCARF)) | FEAT.SHOULDERBAG;
      } else {
        out[o + L.FLAGS] = out[o + L.FLAGS] & ~HANDS;
      }
      res.arms = ARM.UMBRELLA + 16 * (guest ? ARM.HANG : v < 0.5 ? ARM.GESTURE : ARM.HANG);
      break;
    }
    case ROLE.STEP_SITTER:
      practical(out, o, u);
      out[o + L.FLAGS] &= ~(FEAT.SHOULDERBAG | FEAT.CUP);
      // (every fourth with a phone, every fifth with a cup: life.md 6.5 "cups and bottles beside them")
      res.arms = v < 0.25 ? ARM.PHONE + 16 * ARM.HANG : v < 0.45 ? ARM.HANG + 16 * ARM.CUP : ARM.HANG + 16 * ARM.HANG;
      if (v >= 0.25 && v < 0.45) out[o + L.FLAGS] |= FEAT.CUP;
      res.act = (w && w.seat) || 1.6;
      res.sit = true;
      break;
    case ROLE.WATCHER:
      out[o + L.FLAGS] &= ~(FEAT.HANDBAG | FEAT.CUP);
      // (one who looks at the water photographs it with the phone before the face, in both hands; `w.variant` 1: in
      // the crowd at a raised bridge the phones go up over the heads in front)
      if (v < 0.42 && !(w && w.variant === 1)) res.arms = ARM.PHOTO + 16 * ARM.PHOTO;
      else if (v < 0.42) {
        res.arms = ARM.ACT + 16 * ARM.HANG;
        res.act = ACT.PHONE_UP;
        out[o + L.FLAGS] |= FEAT.PHONE;
      } else res.arms = v < 0.6 ? ARM.PHOTO + 16 * ARM.PHOTO : v < 0.75 ? ARM.CROSSED + 16 * ARM.CROSSED : v < 0.9 ? ARM.POCKETS + 16 * ARM.POCKETS : ARM.HANG + 16 * ARM.HANG;
      break;
    case ROLE.QUEUER:
      res.arms = v < 0.3 ? ARM.PHONE + 16 * ARM.HANG : v < 0.45 ? ARM.CROSSED + 16 * ARM.CROSSED : v < 0.6 ? ARM.POCKETS + 16 * ARM.POCKETS : v < 0.68 ? ARM.PHOTO + 16 * ARM.PHOTO : ARM.HANG + 16 * ARM.HANG;
      break;
    case ROLE.SMOKER:
      out[o + L.FLAGS] &= ~(FEAT.HANDBAG | FEAT.CUP);
      res.arms = (v < 0.55 ? ARM.CUP : ARM.PHONE) + 16 * (u < 0.5 ? ARM.POCKETS : ARM.CROSSED);
      break;
    case ROLE.LISTENER:
      res.arms = v < 0.22 ? ARM.PHOTO + 16 * ARM.PHOTO : v < 0.45 ? ARM.CROSSED + 16 * ARM.CROSSED : v < 0.65 ? ARM.POCKETS + 16 * ARM.POCKETS : v < 0.75 ? ARM.PHONE + 16 * ARM.HANG : ARM.HANG + 16 * ARM.HANG;
      break;
    default:
  }
  out[o + L.ARMS] = res.arms;
  out[o + L.LEAN] = res.lean;
  // how the new clothes are cut (the face and the hair follow the changed age and hairstyle)
  dressUp(out, o, role === ROLE.GUEST ? (out[o + L.FEM] <= 0.5 ? HINT[ROLE.GROOM] : cold ? undefined : EVENING) : HINT[role]);
  return res;
}
