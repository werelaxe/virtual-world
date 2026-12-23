/**
 * A landing stage of the river cruises at the English Embankment (OSM way 1157131302, 25.4 × 15.8 with cut corners).
 * Style bible: docs/style/life.md §8.5 — landing stages: pontoons with one- or two-storey glazed houses, white, lit warm at
 * night. What stands on this pontoon is an estimate. Local frame: +z upstream along the wall, −x the quay.
 */
import { floatModel } from './ships/floathouse.js';

const M = floatModel(
  { id: 'english-stage-west', name: 'Причал «Английская набережная»', replaces: [1157131302], at: { e: -986.85, n: -348.32 }, facing: 53.5 },
  { wall: '#F1EFE8', hull: '#2C4252', roof: '#6E7A80', boards: false },
  {
  len: 25.4, wide: 15.8, free: 0.95, chamfer: 3.6,
  floors: [{ z0: -8.6, z1: 8.6, w: 5.4, h: 3.0, over: 1.1, win: { w: 1.45, h: 1.75, y: 0.55, step: 1.75, lit: 0.85 } }, { z0: -4.6, z1: 4.6, w: 3.4, h: 2.5, over: 0.7, win: { w: 1.3, h: 1.5, y: 0.55, step: 1.6, lit: 0.8 } }],
  posts: true, quay: -1, quayX: 19.2, quayY: 2.75, ways: [-1.2], name: 'АНГЛИЙСКАЯ НАБ.' },
);
export const { meta, build, collision } = M;
