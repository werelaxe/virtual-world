/**
 * The people of trams, trolleybuses and buses near the eye: figures of the crowd's renderer (people/aboard.js) in place of
 * the coarse bodies.
 *
 * - **Behind the glass** of a passing or standing vehicle (`ABOARD_GLASS` metres): the driver, who sits and who stands. The
 *   windows are painted by the fragment shader (render.js `ttInterior`), which also writes the depth of what it shows, so
 *   a figure stands among the painted seats and poles. Both sides choose the taken places by the same numbers
 *   (`placeHash`, `placesOf` here and `ttPlace` there), and the shader leaves out its painted person where the real one is:
 *   within the radius `aI3.w` of the camera. Who sits at a window stays there when the vehicle drives off.
 * - **Beside the player** in the vehicle he rides: on the seats of interior.js (`seatsOf`), and at the poles.
 * - **At the doors**: whoever gets on or off.
 *
 * Without the people system (`aboardReady` false) draw.js keeps drawing `PART.FIGURE`.
 */
import { ARM, KIND, LAYOUT, STRIDE } from '../people/look.js';
import { FEAT, REGION } from '../people/model.js';
import { ACT } from '../people/rig.js';
import { CABIN, dressPerson, putAboard } from '../people/aboard.js';
import { sectionParams } from './build.js';
import { sectionToWorld } from './trail.js';

const L = LAYOUT;
/** Real people are seen behind the glass up to this far from the eye, the close figures up to the second distance. */
export const ABOARD_GLASS = 15;
const GLASS_NEAR = 4.5;
const RIDE_NEAR = 5;
/** Most of them at a time over all vehicles: beyond it the radius shrinks. */
const GLASS_MAX = 56;

/** Metres between the rows of painted seats, and between those who stand. */
export const SEAT_PITCH = 0.78;
export const STAND_PITCH = 0.62;

/** The taken places: an integer hash that comes out the same in GLSL (`ttPlace`). @returns {number} 0..1 */
export function placeHash(ci, j, seed) {
  let h = (Math.imul(ci + 64, 0x9e3779b1) ^ Math.imul(j + 1, 0x85ebca6b) ^ Math.floor(Math.fround(seed) * 65536)) >>> 0;
  h = Math.imul(h ^ (h >>> 15), 0x2c1b3c6d) >>> 0;
  h = Math.imul(h ^ (h >>> 12), 0x297a2d39) >>> 0;
  return ((h ^ (h >>> 15)) & 0xffff) / 65536;
}

/** The same numbers for the shader of the windows. */
export const PLACE_GLSL = /* glsl */ `
float ttPlace(float ci, int j, float seed) {
  uint h = (uint(int(ci) + 64) * 0x9e3779b1u) ^ (uint(j + 1) * 0x85ebca6bu) ^ uint(floor(seed * 65536.0));
  h = (h ^ (h >> 15)) * 0x2c1b3c6du;
  h = (h ^ (h >> 12)) * 0x297a2d39u;
  return float((h ^ (h >> 15)) & 0xffffu) / 65536.0;
}
`;

const _par = new Map();
/** What the shader's windows know of a section: the row walls, the doors, where the cab ends. */
function sectionOf(m, si) {
  const key = m.id + '/' + si;
  let s = _par.get(key);
  if (!s) {
    const p = sectionParams(m, si);
    const doors = [];
    for (let k = 0; k < 4; k++) if (p[24 + k * 2] < 90) doors.push([p[24 + k * 2], p[24 + k * 2 + 1]]);
    s = { L: p[0], hw: p[1] - 0.08, fl: p[3], cab: p[8] > 0.5, zA: -0.5 * p[0] + 0.05, zB: 0.5 * p[0] - 0.12, cabEnd: p[37], doors, axles: [p[44], p[45], p[46], p[47]] };
    _par.set(key, s);
  }
  return s;
}

/** The podium over the wheels of a low floor. */
const podium = (s, z) => {
  for (const a of s.axles) if (Math.abs(a - z) < 0.7) return 0.42;
  return 0;
};

const byDoor = (s, z, pad) => {
  for (const d of s.doors) if (z > d[0] - pad && z < d[1] + pad) return true;
  return false;
};

/** What `placesOf` found last: section coordinates, whether one stands there, the number of the place and its hash. */
export const PLACES = Array.from({ length: 160 }, () => ({ id: 0, x: 0, z: 0, up: 0, stands: false, h: 0 }));
let _n = 0;
function place(id, x, z, up, stands, h) {
  if (_n >= PLACES.length) return;
  const p = PLACES[_n++];
  p.id = id;
  p.x = x;
  p.z = z;
  p.up = up;
  p.stands = stands;
  p.h = h;
}

/**
 * Every taken place of a section as the painted windows have it, into `PLACES`; returns their number.
 * @param {Object} m model @param {number} si section @param {number} seed of the vehicle @param {number} load 0..1
 */
export function placesOf(m, si, seed, load) {
  const s = sectionOf(m, si);
  const sit = Math.min(1, 0.25 + load * 1.2);
  _n = 0;
  const rows = Math.floor((s.zB - s.cabEnd) / SEAT_PITCH);
  for (let j = 0; j < 4; j += 3) {
    for (let ci = 0; ci <= rows; ci++) {
      const z = s.cabEnd + (ci + 0.5) * SEAT_PITCH;
      if (z > s.zB - 0.3 || (j === 0 && byDoor(s, z, 0.39))) continue;
      const h = placeHash(ci, j, seed);
      if (h < sit) place(j * 256 + ci, j === 0 ? s.hw - 0.42 : -s.hw + 0.42, z + 0.06, podium(s, z), false, h);
    }
  }
  const cells = Math.floor((s.zB - s.cabEnd) / STAND_PITCH);
  for (let j = 0; j < 3; j++) {
    for (let ci = 0; ci <= cells; ci++) {
      const z = s.cabEnd + (ci + 0.5) * STAND_PITCH;
      const door = byDoor(s, z, 0.25);
      if (z > s.zB - 0.3 || (j === 0 && !door)) continue;
      const h = placeHash(ci, j + 8, seed);
      if (h < standShare(load, door)) place((j + 8) * 256 + ci, j === 0 ? s.hw - 0.42 : j === 1 ? 0.24 : -0.24, z, 0, true, h);
    }
  }
  return _n;
}

/** Share of the standing places taken (render.js has the same line). */
const standShare = (load, door) => Math.min(1, Math.max(0, (load - 0.3) * 1.3)) + (door ? 0.2 * load : 0);

const HOLDS = FEAT.CUP | FEAT.FLAG | FEAT.CHILD_BAG | FEAT.BACKPACK | FEAT.PHONE;
const _w = [0, 0, 0];
const _seat = { x: 0, z: 0, up: 0 };

/** What the vehicle keeps of its people: a record of dress and arms per place, made when first seen. */
function recordOf(v, si, id, h, stands, temp, driver) {
  const c = v.crewRecs || (v.crewRecs = new Map());
  const key = si * 65536 + id;
  let r = c.get(key);
  if (r) return r;
  r = new Float32Array(STRIDE);
  c.set(key, r);
  const seed = (v.seed * 7.13 + si * 0.117 + h * 3.71 + id * 0.00113) % 1;
  const u = (h * 977.0) % 1;
  const kind = driver || u < 0.5 ? KIND.RESIDENT : u < 0.64 ? KIND.STUDENT : u < 0.8 ? KIND.ELDERLY : u < 0.92 ? KIND.RESIDENT : KIND.TOURIST;
  dressPerson(r, 0, seed, kind, { temp });
  let f = r[L.FLAGS] & ~HOLDS;
  const q = (h * 5309.0) % 1;
  if (driver) {
    // (a dark uniform jacket over a light shirt: an estimate)
    f &= ~(FEAT.SHOULDERBAG | FEAT.HANDBAG | FEAT.SKIRT | FEAT.HOOD | FEAT.HEADSCARF | FEAT.SCARF | FEAT.BEANIE);
    for (const k of [REGION.TOP, REGION.UARM, REGION.FARM]) r[L.COL + k] = 0x20262f;
    r[L.ARMS] = ARM.ACT + 16 * ARM.ACT;
  } else if (stands) {
    r[L.ARMS] = q < 0.45 ? ARM.PHONE + 16 * ARM.HANG : q < 0.7 ? ARM.POCKETS + 16 * ARM.POCKETS : ARM.HANG + 16 * ARM.HANG;
    if (q < 0.45) f |= FEAT.PHONE;
  } else if (q < 0.4) {
    r[L.ARMS] = ARM.PHONE;
    f |= FEAT.PHONE;
  } else r[L.ARMS] = ARM.SWING;
  r[L.FLAGS] = f;
  return r;
}

/**
 * The radius round the eye within which the people behind the glass of the vehicles are real: `ABOARD_GLASS`, less when
 * that would be too many. @param {Object[]} list vehicles drawn close @param {{x,y,z}} eye
 */
export function glassRadius(list, eye) {
  let R = ABOARD_GLASS;
  for (let tries = 0; tries < 6; tries++, R *= 0.8) {
    let n = 0;
    for (const v of list) {
      for (let si = 0; si < v.def.sections.length; si++) {
        const k = placesOf(v.def, si, v.seed, v.load);
        for (let i = 0; i < k; i++) if (within(v, si, PLACES[i], eye, R)) n++;
      }
    }
    if (n <= GLASS_MAX) break;
  }
  return R;
}

/** Whether a place of a section is within `R` of the eye (render.js `ttInterior` asks the same). */
function within(v, si, p, eye, R) {
  sectionToWorld(v.pose, si, p.x, v.def.floor + p.up + 1, p.z, _w);
  return (_w[0] - eye.x) ** 2 + (_w[1] - eye.y) ** 2 + (_w[2] - eye.z) ** 2 < R * R;
}

const look = (time, a) => Math.max(-1.1, Math.min(1.1, 1.5 * Math.sin(time * 0.21 + a * 40) + 0.6 * Math.sin(time * 0.57 + a * 71)));

/** Driver, seats and standing places seen through the windows of a vehicle. */
function drawBehindGlass(v, R, eye, time, temp, lit) {
  const cabin = CABIN.GLASS + (lit ? CABIN.LIT : 0);
  const m = v.def;
  const g = v.glassR;
  for (let si = 0; si < m.sections.length; si++) {
    const s = sectionOf(m, si);
    const yaw = v.pose.yaw[si];
    if (s.cab) {
      _seat.x = -s.hw + 0.55;
      _seat.z = -0.5 * s.L + 1.05;
      if (within(v, si, _seat, eye, g)) {
        const r = recordOf(v, si, 1, (v.seed * 19) % 1, false, temp, true);
        sectionToWorld(v.pose, si, _seat.x, s.fl + 0.1, _seat.z, _w);
        putAboard(R, eye, r, 0, _w[0], _w[1], _w[2], yaw, ACT.WHEEL + 0.98, 0.25 * look(time, v.seed), cabin, GLASS_NEAR);
      }
    }
    const n = placesOf(m, si, v.seed, v.load);
    for (let i = 0; i < n; i++) {
      const p = PLACES[i];
      if (!within(v, si, p, eye, g)) continue;
      const r = recordOf(v, si, p.id, p.h, p.stands, temp, false);
      sectionToWorld(v.pose, si, p.x, p.stands ? s.fl : s.fl + p.up - 0.02, p.z, _w);
      const turn = p.stands ? (((p.h * 61) % 1) - 0.5) * 5 : 0;
      // (who sits looks out of the window more than at the neighbour)
      const head = 0.5 * look(time * 0.6, p.h) + (p.stands ? 0 : p.x > 0 ? -0.3 : 0.3);
      putAboard(R, eye, r, 0, _w[0], _w[1], _w[2], yaw + turn, p.stands ? 0 : 1, head, cabin, GLASS_NEAR);
    }
  }
}

/** Who sits and stands round the player (service.js `board` made the list from the seats of interior.js). */
function drawRide(v, R, eye, time, temp, lit) {
  const cabin = CABIN.INSIDE + (lit ? CABIN.LIT : 0);
  for (let i = 0; i < v.inner.length; i++) {
    const p = v.inner[i];
    if (!p.active || p.take > 0.2 + 0.8 * v.load) continue;
    const dx = p.x - eye.x;
    const dz = p.z - eye.z;
    if (dx * dx + dz * dz < (p.seated ? 0.16 : 0.5)) continue; // (the player's own place)
    const r = recordOf(v, p.si, 0x4000 + i, p.seed, !p.seated, temp, false);
    putAboard(R, eye, r, 0, p.x, p.y + (p.seated ? 0.42 : 0), p.z, p.yaw, p.seated ? 1 : 0, 0.55 * look(time * 0.6, p.seed) + (p.seated ? (p.lx > 0 ? -0.2 : 0.2) : 0), cabin, RIDE_NEAR);
  }
}

/** Who gets on and off. */
function drawAtDoors(v, R, eye, temp) {
  for (let i = 0; i < v.people.length; i++) {
    const p = v.people[i];
    if (!p.active) continue;
    const r = recordOf(v, 0, 0x8000 + Math.floor(p.seed * 4096), p.seed, true, temp, false);
    r[L.ARMS] = ARM.SWING + 16 * ARM.SWING;
    r[L.FLAGS] &= ~FEAT.PHONE;
    r[L.SPEED] = p.stride > 0 ? 1.2 : 0;
    r[L.PHASE] = (p.phase / 6.2832) % 1;
    // (thins into the dark of the saloon, or out of it)
    const f = p.dur ? p.t / p.dur : 0.5;
    const k = Math.min(1, Math.max(0.02, (p.by > p.ay ? 1 - f : f) / 0.14));
    putAboard(R, eye, r, 0, p.x, p.y, p.z, p.yaw, 0, 0, k - 1);
  }
}

/** How many people `drawCrews` would write, roughly: for the counters of the crowd. */
export function crewsCount(list) {
  let n = 0;
  for (const v of list) {
    for (const p of v.people) if (p.active) n++;
    if (v.inner) n += v.inner.length;
    if (v.glassR > 0) n += Math.round(v.def.sections.length * (2 + 14 * v.load));
  }
  return n;
}

/**
 * Write the people of the vehicles drawn this frame.
 * @param {Object[]} list vehicles near the eye (aboard.js `ABOARD_MID`); `glassR` as drawVehicle wrote it for the shader
 * @param {import('../people/render.js').PeopleRenderer} R @param {{x, y, z}} eye @param {number} time @param {number} temp
 */
export function drawCrews(list, R, eye, time, temp) {
  for (const v of list) {
    const lit = (v.lights & 16) !== 0;
    if (v.people.length) drawAtDoors(v, R, eye, temp);
    if (v.inner) drawRide(v, R, eye, time, temp, lit);
    else if (v.glassR > 0) drawBehindGlass(v, R, eye, time, temp, lit);
  }
}

