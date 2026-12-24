/**
 * Worker tasks of the people: the meshes of the things they bring into the street.
 */
import { buildAllGear } from '../../sim/people/gear.js';
import { clothSheet } from '../../sim/people/cloth.js';
import { shapeTable } from '../../sim/people/shapes.js';

/**
 * `people.gear`: every kind of gear (src/sim/people/gear.js), typed arrays transferred back.
 * @returns {{[kind: string]: {position: Float32Array, normal: Float32Array, color: Float32Array, ctl: Float32Array, index: Uint16Array|Uint32Array, triangles: number}}}
 */
export function gear() {
  return buildAllGear();
}

/**
 * `people.tables`: what the figures of the two near levels are read from: the heads and the hair (src/sim/people/shapes.js) and the folds of cloth
 * (cloth.js).
 * @returns {{shapes: {data: Float32Array, width: number, height: number}, cloth: {data: Uint8Array, size: number}}}
 */
export function tables() {
  // (a copy: the module keeps its table, and what is returned is transferred away)
  const t = shapeTable();
  return { shapes: { ...t, data: t.data.slice() }, cloth: clothSheet() };
}
