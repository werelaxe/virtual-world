/**
 * People who sit or stand in something that moves: the coachman and his passengers (carriages/crew.js), the driver and
 * the passengers of a bus or a tram (transit/crew.js). They are figures of the crowd's own renderer (render.js), written
 * after the crowd's in the same buffers, so they cost no draw call; pure, no three.js.
 *
 * Who has such people puts `{ count, draw(R, eye), breath?(B) }` into `ctx.world.crews`; pedestrians.js calls them every
 * frame after its own figures, so their system must update before `pedestrians` does (its `after` names them). While the
 * people system is missing or its heads are not made yet (`aboardReady`), the owners keep their coarse bodies.
 */
import { seedFrom, Rng } from '../../core/rng.js';
import { LAYOUT, STRIDE, createLookInfo, makeLook } from './look.js';

const L = LAYOUT;
const _info = createLookInfo();

/** Within this distance of the eye a person aboard is the close level, within the next one the middle level (metres). */
export const ABOARD_NEAR = 13;
export const ABOARD_MID = 60;

/** Whether people aboard will be drawn this frame. */
export function aboardReady(ctx) {
  const p = ctx.world && ctx.world.pedestrians;
  return !!(p && p.drawsCrews && p.renderer && p.renderer.lods[0].ready);
}

/** The air outdoors, degrees; 15 when nobody tells. */
export function airTemperature(ctx) {
  const w = ctx.world && ctx.world.weather;
  const t = w && typeof w.temperature === 'number' ? w.temperature : ctx.env && ctx.env.temperature;
  return Number.isFinite(t) ? t : 15;
}

/** The list of the owners. */
export function crewsOf(ctx) {
  return ctx.world.crews || (ctx.world.crews = []);
}

/**
 * Dress a person as look.js does, of the wanted sex (`female` undefined: as it comes).
 * @param {Float32Array} out @param {number} o offset of the record
 * @param {number} kind KIND.* @param {{temp: number, sun?: number}} weather
 */
export function dressPerson(out, o, seed, kind, weather, female) {
  const w = { temp: weather.temp, rain: 0, snow: 0, sun: weather.sun || 0, school: false };
  for (let k = 0; k < 24; k++) {
    makeLook(new Rng(seedFrom('aboard', Math.round(seed * 1e6), k)), kind, w, out, o, _info);
    if (female === undefined || _info.female === female) break;
  }
  out[o + L.SPEED] = 0;
  out[o + L.PHASE] = 0;
  return _info;
}

/**
 * Write one person into the renderer's buffers.
 * @param {import('./render.js').PeopleRenderer} R
 * @param {{x: number, y: number, z: number}} eye the camera
 * @param {Float32Array} rec @param {number} o their record (dress, arms)
 * @param {number} x @param {number} y the feet of a chair 0.45 m high (or of who stands) @param {number} z
 * @param {number} yaw figure yaw: faces (-sin yaw, -cos yaw)
 * @param {number} sit sitting channel (rig.js) @param {number} head turn of the head, radians
 * @param {number} [cabin] 0 in the open air; see `CABIN`
 * @returns {boolean} false when there was no room
 */
export function putAboard(R, eye, rec, o, x, y, z, yaw, sit, head, cabin = 0, near = ABOARD_NEAR) {
  const dx = x - eye.x;
  const dy = y + 0.9 - eye.y;
  const dz = z - eye.z;
  const d = Math.sqrt(dx * dx + dy * dy + dz * dz);
  let l = R.lods[d < near ? 0 : 1];
  if (l.count >= l.capacity) l = R.lods[1];
  if (l.count >= l.capacity) return false;
  const out = l.data;
  const p = l.count * STRIDE;
  for (let k = 0; k < STRIDE; k++) out[p + k] = rec[o + k];
  out[p + L.X] = x;
  out[p + L.Y] = y;
  out[p + L.Z] = z;
  out[p + L.YAW] = yaw;
  out[p + L.SIT] = sit;
  out[p + L.HEAD] = head;
  out[p + L.FADE] = 1 + cabin;
  l.count++;
  return true;
}

/**
 * How a person aboard a closed vehicle is lit, carried by the fade channel of the record (`1 + CABIN`, render.js): inside
 * with the watcher, or behind tinted glass; `LIT` is added while the lamps of the saloon burn.
 */
export const CABIN = Object.freeze({ OPEN: 0, INSIDE: 1, GLASS: 2, LIT: 0.5 });
