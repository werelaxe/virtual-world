// A draped figure in sixty lines, to copy from (it is no statue of the garden): node scripts/garden-statues/draft.mjs _example x.png --clay=ground,nude,head --views=museum,back
// Frame: y up, +z in front, +x her left, metres; the slab stands on y = 0
import { V, M3, cone, union, add, move, offset } from '../../horse-tamers/lib/sdf.js';
import { frame, trunk, leg, arm, shoulders, breast } from '../lib/body.js';
import { foot } from '../lib/anatomy.js';
import { portrait } from '../lib/portrait.js';
import { wrap, mantle, fall } from '../lib/mantle.js';
import { slab } from '../lib/plinth.js';
import { photo } from '../lib/photo.js';

export const CLOSED = true, FINE = 1.5, BOUNDS = [-0.42, -0.01, -0.36, 0.42, 1.86, 0.36];
export const CLOSE = [{ box: [-0.06, 1.65, 0.02, 0.06, 1.7, 0.2], rounds: 2 }];            // the eyes; the lips in a box of their own
export const MUSEUM = photo({ eye: [0, 0.95, 4], yaw: 0, pitch: 0, focal: 2300, size: [800, 1200] });       // the line that match.mjs prints
export const VIEWS = { museum: MUSEUM.view(), back: { yaw: 180, target: [0, 0.93, 0], span: 2, dist: 7, aspect: 0.5 }, left: { yaw: 90, target: [0, 0.93, 0], span: 2, dist: 7, aspect: 0.5 } };

const EDGE = 0.07, HEAD = [0, 1.665, 0.03], TURN = M3.euler(12, 4, 0);          // euler(turn to her left, nod, lean)
const J = { hipL: [0.095, 0.93, 0], kneeL: [0.12, 0.52, 0.06], ankleL: [0.12, 0.15, 0], hipR: [-0.085, 0.93, 0], kneeR: [-0.09, 0.51, 0.02], ankleR: [-0.09, 0.15, -0.02],
  shL: [0.165, 1.43, -0.01], elL: [0.255, 1.18, -0.02], wrL: [0.3, 0.95, 0.06], shR: [-0.165, 1.43, -0.01], elR: [-0.255, 1.18, -0.02], wrR: [-0.3, 0.95, 0.07] };      // clear of the cloth
const skull = (p) => M3.apply(TURN, p), legs = () => ['L', 'R'].map((q) => leg({ hip: J['hip' + q], knee: J['knee' + q], ankle: J['ankle' + q], side: q === 'L' ? 1 : -1 }).field);

function body() {
  // sections [x, y, z, half width, depth in front, depth behind, turn]; the last ones run out inside the neck
  let f = trunk([[0, 0.84, 0, 0.09, 0.07, 0.08], [0, 0.93, 0, 0.168, 0.105, 0.12], [0, 1.1, 0, 0.13, 0.095, 0.08], [0, 1.25, 0, 0.132, 0.1, 0.09], [0, 1.38, -0.005, 0.15, 0.1, 0.095], [0, 1.47, -0.01, 0.1, 0.06, 0.07], [0, 1.52, 0, 0.04, 0.03, 0.03], [0, 1.57, 0.01, 0.006, 0.006, 0.006]]);
  const C = frame([0, 1.475, 0.045], [0, 1, 0.02], [0, 0, 1]);                   // the pit of the neck, up, front
  f = shoulders(f, { C, head: HEAD, skull, sh: { L: J.shL, R: J.shR }, el: { L: J.elL, R: J.elR } });
  f = add(f, [...['L', 'R'].map((q) => [arm({ sh: J['sh' + q], el: J['el' + q], wr: J['wr' + q] }).field, 0.034]), [union(0.02, ...legs()), 0.045]]);
  f = add(f, [-1, 1].map((d) => [breast([0.07 * d, 1.325, 0.085], M3.rotY(18 * d), 0.052).field, 0.02]));
  return add(f, [-1, 1].map((d) => [foot(d > 0 ? J.ankleL : J.ankleR, [0.25 * d, 0, 1], d, EDGE + 0.004), 0.024]));
}

function skirt(on) {
  // the hull stands off the body by half the deepest fold; the cloth hangs from the hips straight down
  const hull = union(0.06, ...legs().map((f) => offset(f, 0.016)), cone([0, 1.0, 0], [0, 0.88, 0], 0.13, 0.17), cone([0, 0.9, -0.03], [0, 0.05, -0.06], 0.14, 0.17));
  const lap = (points, h, up, o = {}) => ({ lap: points, h, up, ends: [0, 0], ...o });                 // heights in metres along the line: they rise from 0 and go back to 0
  return mantle(wrap(hull, { axis: [[0, 1.06, 0], [0, 0.05, -0.02]], reach: 0.45, cell: 0.008, soft: 6 }), {
    photo: MUSEUM, against: on, belly: 0.12, close: 0.0075,
    top: [[330, 556], [400, 590], [470, 548], { t: 120, y: 1.06 }, { t: 180, y: 1.09 }, { t: 240, y: 1.07 }], bottom: [[300, 1010], [400, 1080], [500, 1100], { t: 120, y: 0.075 }, { t: 180, y: 0.072 }, { t: 240, y: 0.09 }],
    hem: { bottom: { r: 0.007, turn: 150 }, top: { r: 0.008, turn: 170 } },
    lines: [
      lap([[325, 600], [370, 655], [430, 672], [490, 640], [520, 590]], [0, 0.018, 0.026, 0.019, 0], [0, -1]),        // a swag over the belly: the upper cloth lies above the line
      lap([[340, 640], [385, 760], [440, 880], [490, 985], [520, 1060]], [0, 0.02, 0.03, 0.026, 0.014], [1, -1]),    // one long pull from the hip to the other foot
      lap([[330, 740], [345, 850], [375, 940], [405, 1010]], [0, 0.012, 0.018, 0], [-1, 0]),
      { ridge: [[460, 720], [478, 800], [492, 880]], h: 0.008, w: 0.03, ends: [0.05, 0.05] },
      ...fall({ t: [115, 250], y: [1.0, 0.075], n: 4, seed: 2, h: 0.03, r: 0.18, hold: 110, spread: 2.2 }),
    ],
  });
}

export const sheets = () => ({ skirt: skirt(body()) });                                    // for draft.mjs
export function build({ parts = null } = {}) {
  const want = (n) => !parts || parts.includes(n), on = body(), list = [];
  if (want('ground')) list.push([slab({ half: [0.25, 0.25], h: EDGE }), 0.004]);
  if (want('nude')) list.push([on, 0.004]);
  if (want('skirt')) list.push([skirt(on).field, 0.003]);                                    // cloth over skin: a join of 2 to 4 mm keeps the black line
  if (want('head')) list.push([move(portrait('keen', { wide: { jaw: 0.06 } }), TURN, HEAD), 0.02]);
  return add(list[0][0], list.slice(1));
}
