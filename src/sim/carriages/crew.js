/**
 * The people of a carriage: the coachman on the box and the passengers, figures of the crowd's renderer
 * (people/aboard.js). Costumes: docs/style/life.md §5.3 (a) an 18th-century livery coat to the knee, red, green or
 * blue with gold braid, a tricorn and white stockings; (b) a black coat with a cape and a top hat; (c) a dark jacket and a
 * flat cap, in winter a sheepskin coat and felt boots. What the cold adds to (a) and (b), longer coats, gloves and in a
 * frost the fur hat, and the rugs over the passengers' knees are estimates (the document names the rugs for the winter
 * sleigh and the fur hat for the sheepskin only).
 *
 * The seats are those of vehicles.js TYPES; the body's springs move the people as they move the seats (render.js).
 */
import { ARM, KIND, LAYOUT, STRIDE, hex } from '../people/look.js';
import { FEAT, REGION } from '../people/model.js';
import { CUT, LEGS, SHOE, dressUp } from '../people/outfit.js';
import { ACT, lowSeat } from '../people/rig.js';
import { dressPerson, putAboard } from '../people/aboard.js';
import { COSTUME } from './catalog.js';
import { POSE } from './gait.js';
import { PART, headPoint } from './horse.js';
import { posePoint } from './pose.js';
import { VP, VTYPE } from './vehicles.js';

const L = LAYOUT;
const COLD = 4;
const FROST = -4;
/** What the hands or the shoulder must not hold on a seat. */
const LUGGAGE = FEAT.BACKPACK | FEAT.SHOULDERBAG | FEAT.HANDBAG | FEAT.CUP | FEAT.CHILD_BAG | FEAT.PHONE | FEAT.FLAG;
const HATS = FEAT.BEANIE | FEAT.CAP | FEAT.HOOD | FEAT.HEADSCARF;
const LIVERY = ['#8A1F2B', '#1F4A38', '#22386E'].map(hex);
const RUGS = ['#6B2226', '#2C4636', '#2B3A5C', '#7A6248'].map(hex);
const FUR = ['#3A2A1E', '#2A2320', '#57483A'].map(hex);

/** @returns {number} a number 0..1 of the turnout for the question `k` */
const ask = (seed, k) => {
  const x = Math.sin(seed * 91.7 + k * 12.9898) * 43758.5453;
  return x - Math.floor(x);
};

/** Dress the coachman of a turnout. @param {Float32Array} out @param {number} o */
export function dressCoachman(out, o, spec, temp) {
  const seed = spec.look[3];
  dressPerson(out, o, seed + 0.001 * spec.type, KIND.RESIDENT, { temp }, false);
  const C = o + L.COL;
  const set = (r, c) => { out[C + r] = c; };
  const coat = (c) => { for (const r of [REGION.TOP, REGION.UARM, REGION.FARM, REGION.HIPS, REGION.SKIRT]) set(r, c); };
  const cold = temp < COLD;
  const frost = temp < FROST;
  const beard = out[o + L.FLAGS] & FEAT.BEARD || ask(seed, 1) < 0.35 ? FEAT.BEARD : 0;
  let f = FEAT.HAIR_SHORT | beard;
  let cut;
  let shoe = SHOE.BOOT;
  out[o + L.H] = 1.7 + 0.12 * ask(seed, 2);
  out[o + L.BUILD] = 0.98 + 0.2 * ask(seed, 3);
  out[o + L.OLD] = 0.04 + 0.3 * ask(seed, 7); // (men from thirty to sixty)
  out[o + L.BULK] = cold ? 0.58 : 0.3;
  set(REGION.HAT, hex('#121212'));
  set(REGION.SOLE, hex('#141210'));
  set(REGION.SHOES, hex('#17140F'));
  if (spec.costume === COSTUME.LIVERY) {
    coat(LIVERY[Math.floor(spec.look[1]) % 3]);
    set(REGION.INNER, hex('#E6DFCB'));
    set(REGION.THIGH, hex('#DDD4BC'));
    set(REGION.SHIN, hex('#ECEAE2'));
    set(REGION.HANDS, hex('#E9E7DF'));
    f |= FEAT.SKIRT | (frost ? FEAT.FURHAT : FEAT.TRICORN);
    if (frost) { set(REGION.HAT, FUR[1]); cut = CUT.COAT; f |= FEAT.SCARF; }
    shoe = SHOE.LEATHER;
    if (cold) set(REGION.THIGH, LIVERY[Math.floor(spec.look[1]) % 3]); // (hidden by the long tails)
    out[o + L.COAT] = cold ? 0.66 : 0.5;
  } else if (spec.costume === COSTUME.CAPED) {
    coat(hex('#141518'));
    set(REGION.INNER, hex('#E9E8E3'));
    set(REGION.THIGH, hex('#1A1B1E'));
    set(REGION.SHIN, hex('#141414'));
    set(REGION.HANDS, hex(cold ? '#1C1A18' : '#E9E7DF'));
    f |= FEAT.SKIRT | FEAT.TOPHAT | (cold ? FEAT.SCARF : FEAT.COLLAR);
    cut = CUT.COAT;
    out[o + L.COAT] = 0.64;
    out[o + L.BULK] = cold ? 0.58 : 0.42;
  } else if (spec.costume === COSTUME.JACKET && !frost) {
    const c = hex(ask(seed, 4) < 0.5 ? '#1D1F24' : '#2B2A28');
    coat(c);
    set(REGION.HIPS, c);
    set(REGION.THIGH, hex('#2A2826'));
    set(REGION.SHIN, hex('#1A1714')); // boots to the knee
    set(REGION.HAT, hex(ask(seed, 5) < 0.5 ? '#45423C' : '#23252B'));
    if (cold) set(REGION.HANDS, hex('#241E1A'));
    f |= FEAT.FLATCAP | FEAT.COLLAR;
    cut = CUT.JACKET;
    out[o + L.COAT] = 0;
  } else {
    coat(hex(ask(seed, 4) < 0.6 ? '#7E5A36' : '#5B4330')); // the tanned side of a sheepskin
    set(REGION.INNER, hex('#C9BCA2'));
    set(REGION.THIGH, hex('#26241F'));
    set(REGION.SHIN, hex('#66625C')); // felt boots
    set(REGION.SHOES, hex('#605C56'));
    set(REGION.SOLE, hex('#2A2826'));
    set(REGION.HAT, FUR[Math.floor(ask(seed, 6) * 3)]);
    set(REGION.HANDS, hex('#3A2C20'));
    f |= FEAT.SKIRT | FEAT.FURHAT | FEAT.SCARF; // (the collar and its flaps in the fur of the hat)
    cut = CUT.COAT;
    out[o + L.COAT] = 0.6;
    out[o + L.BULK] = 0.6;
  }
  out[o + L.FLAGS] = f;
  out[o + L.CLOTHES] = -1;
  dressUp(out, o, cut === undefined ? undefined : { cut, plain: true });
  out[o + L.CLOTHES] %= 256; // (buttoned up)
  out[o + L.CLOTHES + 1] = (spec.costume === COSTUME.CAPED ? LEGS.FORMAL : LEGS.CHINO) + 8 * shoe;
  out[o + L.ARMS] = ARM.ACT + 16 * ARM.ACT;
}

/** Dress passenger `i`; `rug`: a rug lies over the knees. */
export function dressPassenger(out, o, spec, i, temp, rug) {
  const seed = spec.look[2] + 0.37 * i;
  // (mostly couples, mostly visitors)
  const pair = ask(spec.look[2], 11) < 0.8;
  dressPerson(out, o, seed, ask(seed, 12) < 0.75 ? KIND.TOURIST : KIND.RESIDENT, { temp, sun: temp > 15 ? 1 : 0 }, pair ? i % 2 === 1 : undefined);
  let f = out[o + L.FLAGS] & ~LUGGAGE;
  const u = ask(seed, 13);
  let right = ARM.SWING;
  if (!rug && u < 0.22) { right = ARM.PHOTO; f |= FEAT.PHONE; }
  out[o + L.ARMS] = right;
  if (temp < COLD && !(f & HATS)) f |= FEAT.BEANIE;
  out[o + L.FLAGS] = f;
  if (rug) {
    // a rug from the waist over the knees to the shins: the skirt of the figure in the rug's own colour
    out[o + L.FLAGS] = f | FEAT.SKIRT;
    out[o + L.COAT] = 0.74;
    out[o + L.CLOTHES] %= 256;
    out[o + L.COL + REGION.SKIRT] = RUGS[Math.floor(ask(spec.look[2], 14) * RUGS.length)];
  }
}

const TURN = (t, a, b) => Math.max(-1, Math.min(1, 1.6 * Math.sin(t * a) + 0.7 * Math.sin(t * b)));

/** The people of a turnout, dressed for the temperature (again when it crosses a step). */
export function crewOf(t, temp) {
  const spec = t.spec;
  const step = temp < FROST ? 0 : temp < COLD ? 1 : temp < 15 ? 2 : temp < 22 ? 3 : 4;
  let c = t.crew;
  if (c && c.step === step && c.costume === spec.costume) return c;
  const n = t.T.pass.length;
  c = t.crew = { step, costume: spec.costume, rec: new Float32Array(STRIDE * (1 + n)), seat: new Float32Array(4), rug: t.type !== VTYPE.COACH && step < 2 };
  const at = [-8, 1, 10, 18, 25][step];
  dressCoachman(c.rec, 0, spec, at);
  for (let i = 0; i < n; i++) dressPassenger(c.rec, STRIDE * (1 + i), spec, i, at, c.rug);
  return c;
}

/** World place of a point of the body on its springs (render.js vpPose): out x, y, z. */
export function bodyPoint(vp, x, y, z, out) {
  const a = -vp[VP.PITCH];
  const c = Math.cos(a);
  const s = Math.sin(a);
  // (render.js vpRot: about z 0.6, y 1.0)
  const dz = z - 0.6;
  const dy = y - 1.0;
  const py = 1.0 - dz * s + dy * c + vp[VP.BOB] + x * vp[VP.ROLL];
  const pz = 0.6 + dz * c + dy * s;
  const cy = Math.cos(vp[VP.BYAW]);
  const sy = Math.sin(vp[VP.BYAW]);
  out[0] = vp[VP.BX] + x * cy + pz * sy;
  out[1] = vp[VP.BY] + py;
  out[2] = vp[VP.BZ] - x * sy + pz * cy;
  return out;
}

/** The people one sees on a turnout: the coachman and the passengers of an open carriage (a coach hides its own). */
export function crewCount(t) {
  return (t.state.driver !== false ? 1 : 0) + (t.type === VTYPE.COACH ? 0 : Math.min(2, t.state.passengers || 0));
}

const _p = [0, 0, 0];

/**
 * Write the people of a turnout; `t.vpose` must be packed for this frame.
 * @param {import('./turnout.js').Turnout} t
 * @param {import('../people/render.js').PeopleRenderer} R
 * @param {{x: number, y: number, z: number}} eye @param {number} temp degrees outdoors
 */
export function drawCrew(t, R, eye, temp) {
  const c = crewOf(t, temp);
  const vp = t.vpose;
  const T = t.T;
  const yaw = vp[VP.BYAW] + Math.PI;
  const time = t._t || 0;
  const seed = t.spec.look[3] * 40;
  if (t.state.driver !== false) {
    const k = c.rec[L.H] / 1.75;
    bodyPoint(vp, T.seat[0], T.seat[1] - (t.type === VTYPE.LANDAU ? 0.41 : 0.44), T.seat[2] + 0.02 * k, _p);
    putAboard(R, eye, c.rec, 0, _p[0], _p[1], _p[2], yaw, ACT.REINS + 0.98, 0.3 * TURN(time + seed, 0.23, 0.61));
  }
  if (t.type === VTYPE.COACH) return;
  const n = Math.min(T.pass.length, t.state.passengers || 0);
  const drop = t.type === VTYPE.SLEIGH ? 0.3 : 0.32;
  for (let i = 0; i < n; i++) {
    const p = T.pass[i];
    const o = STRIDE * (1 + i);
    bodyPoint(vp, p[0], p[1] - drop, p[2], _p);
    // (they look about, and now and then at each other)
    const other = i ? 1 : -1;
    const head = 0.75 * TURN(time * 0.8 + seed + 9 * i, 0.31, 0.17) + 0.15 * other;
    putAboard(R, eye, c.rec, o, _p[0], _p[1], _p[2], p[3] < 0 ? yaw + Math.PI : yaw, lowSeat(drop), head);
  }
}

const HEAD_RIG = [PART.HEAD, 0, 0, 0];
const NOSE = headPoint(0.6, 0.04, 0);
const BROW = headPoint(0.2, 0.04, 0);
const _q = [0, 0, 0];

/** The breath of the horses in the cold. @param {import('../people/breath.js').Breath} B */
export function horseBreath(t, B) {
  for (let h = 0; h < t.n; h++) {
    posePoint(t.hpose, h * POSE, HEAD_RIG, NOSE, _p);
    posePoint(t.hpose, h * POSE, HEAD_RIG, BROW, _q);
    const dx = _p[0] - _q[0];
    const dz = _p[2] - _q[2];
    const l = Math.hypot(dx, dz) || 1;
    B.add(_p[0], _p[1], _p[2], dx / l, dz / l, t.v, (t.spec.horses[h].seed + 0.31 * h) % 1, 1.9);
  }
}
