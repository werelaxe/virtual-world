/**
 * A floating house at a jetty of the northern islands (OSM way 513008699, 34.2 × 10). Style bible: docs/style/life.md §8.5 —
 * pontoons with one- or two-storey glazed houses. Its look is an estimate. The baked data has the jetty as land under it, so its
 * deck lies at the height of the jetty. Local frame: +z along the jetty (azimuth 108°).
 */
import { floatModel } from './ships/floathouse.js';

const M = floatModel(
  { id: 'houseboat-krestovsky', name: 'Плавучий дом', replaces: [513008699], at: { e: -3413.43, n: 4037.9 }, facing: 108, height: 13 },
  { wall: '#E7DDC6', hull: '#3A4247', roof: '#3F5A4E', trim: '#FBF8EF', door: '#5E3B27' },
  {
    len: 34.2, wide: 10, free: 3.05,
    floors: [{ z0: -14, z1: 12, w: 3.6, h: 2.8, over: 0.9, win: { w: 1.3, h: 1.5, y: 0.65, step: 2.0 } }],
    gable: { h: 1.8, over: 0.7 }, posts: true,
  },
);
export const { meta, build, collision } = M;
