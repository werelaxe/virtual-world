/**
 * A houseboat on the northern arms of the Neva (OSM way 1164956701, 26.3 × 8.2). Style bible: docs/style/life.md §8.5 —
 * pontoons with one-storey glazed houses. Its look is an estimate. Local frame: +z along the bank (azimuth 93°), +x the bank.
 */
import { floatModel } from './ships/floathouse.js';

const M = floatModel(
  { id: 'houseboat-petrovsky', name: 'Плавучий дом', replaces: [1164956701], at: { e: -3621.61, n: 3060.52 }, facing: 93 },
  { wall: '#DCE4E2', hull: '#34525E', roof: '#4F5D63', trim: '#FFFFFF', door: '#7A4A2E' },
  {
    len: 26.3, wide: 8.2, free: 0.8,
    floors: [{ z0: -10.6, z1: 8.4, w: 3.0, h: 2.8, over: 0.7, win: { w: 1.4, h: 1.45, y: 0.7, step: 2.1 } }],
    gable: { h: 1.4, over: 0.6 }, posts: true, quay: 1, quayX: 6.0, quayY: 1.6, ways: [-1],
  },
);
export const { meta, build, collision } = M;
