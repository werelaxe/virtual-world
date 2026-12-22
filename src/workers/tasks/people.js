/**
 * Worker tasks of the people: the meshes of the things they bring into the street.
 */
import { buildAllGear } from '../../sim/people/gear.js';

/**
 * `people.gear`: every kind of gear (src/sim/people/gear.js), typed arrays transferred back.
 * @returns {{[kind: string]: {position: Float32Array, normal: Float32Array, color: Float32Array, ctl: Float32Array, index: Uint16Array|Uint32Array, triangles: number}}}
 */
export function gear() {
  return buildAllGear();
}
