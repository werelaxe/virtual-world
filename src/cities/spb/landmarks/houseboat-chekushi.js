/**
 * A houseboat at the seaward end of Vasilievsky Island (OSM way 1385391734, 21 × 7.9, rounded ends). Style bible:
 * docs/style/life.md §8.5 — pontoons with one- or two-storey glazed houses. Its look is an estimate.
 * Local frame: +z along the bank (azimuth 174°), +x the bank.
 */
import { floatModel } from './ships/floathouse.js';

const M = floatModel(
  { id: 'houseboat-chekushi', name: 'Плавучий дом', replaces: [1385391734], at: { e: -4960.71, n: -1066.52 }, facing: 174 },
  { wall: '#5C4634', hull: '#20282D', roof: '#3E474B', trim: '#E9E4D8', door: '#2E4A5A', deck: '#7F6A52' },
  {
    len: 21, wide: 7.9, free: 0.8, chamfer: 2,
    floors: [{ z0: -7.4, z1: 6.2, w: 2.9, h: 2.7, over: 0.5, win: { w: 1.5, h: 1.5, y: 0.7, step: 2.1 } }, { z0: -6.2, z1: 1.8, w: 2.5, h: 2.5, over: 0.4, win: { w: 1.5, h: 1.6, y: 0.5, step: 1.9 } }],
    quay: 1, quayX: 10.4, quayY: 2.4, ways: [0.5],
  },
);
export const { meta, build, collision } = M;
