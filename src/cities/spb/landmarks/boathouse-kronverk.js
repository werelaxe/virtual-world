/**
 * The floating boathouse in the Kronverk Strait (OSM way 173528774, 35.5 × 10). Style bible: docs/style/life.md §8.5 — landing
 * stages: pontoons with one- or two-storey houses. A wooden house of two floors with galleries, a pitched iron roof; its look
 * is an estimate. Local frame: +z along the bank (azimuth 33.5°), +x the bank.
 */
import { floatModel } from './ships/floathouse.js';

const M = floatModel(
  { id: 'boathouse-kronverk', name: 'Плавучий эллинг в Кронверкском проливе', replaces: [173528774], at: { e: -413.97, n: 1147.77 }, facing: 33.5, radius: 26, height: 13 },
  { wall: '#C9D3C4', hull: '#33424A', roof: '#7A3B30', trim: '#F4F2EA', door: '#5B3A28' },
  {
    len: 35.5, wide: 10, free: 0.85,
    floors: [{ z0: -15.4, z1: 13.2, w: 3.7, h: 2.9, over: 1.0, win: { w: 1.1, h: 1.35, y: 0.75, step: 2.0 } }, { z0: -12, z1: 9.6, w: 3.2, h: 2.5, over: 0.5, win: { w: 0.95, h: 1.15, y: 0.8, step: 1.9 } }],
    gable: { h: 1.7, over: 0.6 }, posts: true, quay: 1, quayX: 12.2, quayY: 2.4, ways: [2],
  },
);
export const { meta, build, collision } = M;
