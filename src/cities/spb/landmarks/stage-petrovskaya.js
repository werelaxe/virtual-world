/**
 * A small landing stage under the Petrovskaya Embankment (OSM way 1177904550, 14.9 × 5.1). Style bible: docs/style/life.md
 * §8.5 — landing stages: pontoons with a glazed house, white. What stands on it is an estimate.
 * Local frame: +z along the wall (azimuth 64.5°), −x the bank.
 */
import { floatModel } from './ships/floathouse.js';

const M = floatModel(
  { id: 'stage-petrovskaya', name: 'Дебаркадер', replaces: [1177904550], at: { e: 1000.65, n: 941.49 }, facing: 64.5, height: 8 },
  { wall: '#F0EEE7', hull: '#2B3F4B', roof: '#6E7A80', boards: false },
  {
    len: 14.9, wide: 5.1, free: 0.8,
    floors: [{ z0: -4.6, z1: 3.4, w: 1.55, h: 2.6, over: 0.6, win: { w: 1.2, h: 1.4, y: 0.65, step: 1.6, lit: 0.8 } }],
    posts: true, quay: -1, quayX: 9.0, quayY: 2.4, ways: [4.8],
  },
);
export const { meta, build, collision } = M;
