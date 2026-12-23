/**
 * An obelisk at the left-bank end of Trinity Bridge, as the photographs show it: a pedestal of pale pink granite with a deep cornice, four prows of
 * galleys in dark bronze that carry crowned lanterns with white globes, a shaft of dark red granite, and on its green bronze cap, on a small ball, the
 * imperial eagle in green bronze, narrow, its wings raised nearly upright.
 *
 * Measures from a photograph of the pair (Commons) in which a traffic light and the people give the scale, about 90 pixels to the metre: shaft 5.1 m tall,
 * 1.17 to 0.76 m wide; the lanterns 1.7 m from the axis, their globes 0.52 m; the eagle with its ball and crown 1.65 m; 13.3 m in all [E].
 *
 * The bronzes are carved offline (scripts/beasts/eagles.js, trinity.js); without their files the kit's eagle and plain prows stand in. A model that
 * draws the obelisk exports `sculpts = (q) => obeliskSculpts(q)` and calls `obelisk(g, k, env)` at the middle of its foot, the front (+z) to the square.
 */
import { drawSculpt, sculptFiles } from '../../../../world/landmark/sculpt.js';
import { ownLight } from '../../../../world/landmark/kit/beast/light.js';
import eagleFar from '../eagles/trinity-eagle.far.js';
import prowFar from '../eagles/trinity-prow.far.js';
import armsFar from '../eagles/trinity-arms.far.js';

/** Heights: the die, its cornice, the tapered block, the block of the prows, the shaft, its cap, the ball. */
const Y = { base: 0.42, die: 1.12, cornice: 2.6, step: 3.0, neck: 3.62, prows: 4.7, shaft: 6.12, cap: 11.17, ball: 11.55, eagle: 11.86 };
/** The gunwale of a prow at the wall, its size against the sculpture, and where its lantern stands (scripts/beasts/trinity.js `LAMP`). */
const PROW = { y: 5.5, z: 0.72, s: 0.86, lamp: [0.56, 1.2] };
export const OBELISK = Object.freeze({ top: 13.42, foot: 2.5, lamps: [0, 90, 180, 270].map((a) => ({ x: Math.sin((a * Math.PI) / 180) * (PROW.z + PROW.lamp[1] * PROW.s), y: PROW.y + PROW.lamp[0] * PROW.s + 0.5, z: Math.cos((a * Math.PI) / 180) * (PROW.z + PROW.lamp[1] * PROW.s) })) });

export const obeliskSculpts = (q) => sculptFiles(['trinity-eagle', 'trinity-prow', 'trinity-arms'], q, (name) => new URL(`../eagles/${name}.vws`, import.meta.url));

/** The lantern on its foot: a white globe in a cage of four ribs under a canopy with a crown. */
function lantern(g, k, bronze) {
  if (g.far) {
    g.mat(k.M.lamp).box({ w: 0.42, h: 0.5, d: 0.42, y: 0.25 }).mat(bronze).box({ w: 0.4, h: 0.45, d: 0.4, y: 0.75 });
    return;
  }
  const n = g.seg(14, 8), C = 0.5, R = 0.26;
  g.mat({ ...k.M.lamp, aux: g.litAux(1) }).ball({ r: R, y: C, segments: n, rings: g.seg(9, 5) });
  g.mat(bronze);
  g.lathe({ profile: [[0.07, -0.02], [0.05, 0.05], [0.08, 0.1], [0.045, 0.15], [0.12, 0.22], [0.13, 0.25], [0.05, 0.27]], segments: g.seg(10, 6), capTop: true });
  g.lathe({ profile: [[0.2, C + 0.18], [0.35, C + 0.2], [0.38, C + 0.24], [0.33, C + 0.27], [0.29, C + 0.34], [0.18, C + 0.42], [0.11, C + 0.46], [0.13, C + 0.49], [0.1, C + 0.52], [0.13, C + 0.55], [0.15, C + 0.68], [0.12, C + 0.68], [0.1, C + 0.6], [0.001, C + 0.6]], segments: n });
  if (g.near) {
    for (let i = 0; i < 4; i++) {
      const a = (i + 0.5) * 90 * (Math.PI / 180), p = [[0.1, 0.24], [0.27, C - 0.18], [0.315, C], [0.3, C + 0.21]].map(([r, y]) => [Math.sin(a) * r, y, Math.cos(a) * r]);
      g.tube({ path: p, r: 0.018, segments: 5 });
      // a boss where the rib meets the band, a drop under the canopy
      g.ball({ r: 0.036, x: Math.sin(a) * 0.33, y: C, z: Math.cos(a) * 0.33, segments: 6, rings: 4 });
      g.ball({ r: 0.032, x: Math.sin(a) * 0.38, y: C + 0.2, z: Math.cos(a) * 0.38, segments: 6, rings: 4 });
    }
    g.torus({ R: 0.275, r: 0.012, y: C, segments: 20, tube: 4 });
    // the points of the crown, and its arches seen as a small dome
    for (let i = 0; i < 8; i++) { const a = (i * Math.PI) / 4; g.ball({ r: 0.026, x: Math.sin(a) * 0.145, y: C + 0.7, z: Math.cos(a) * 0.145, segments: 5, rings: 3 }); }
    g.lathe({ profile: [[0.1, C + 0.66], [0.06, C + 0.74], [0.001, C + 0.77]], segments: 8 });
  }
}

/** A square moulding `[half width, y]` round the axis. */
function courses(g, rows) {
  g.loft({ rings: rows.map(([w, y]) => [[w, y, w], [w, y, -w], [-w, y, -w], [-w, y, w]]), closed: true });
}

export function obelisk(g, k, env) {
  const { KIND, PATTERN } = k, from = g.nv;
  const pale = k.mat(KIND.stone, '#C49C89', { pattern: PATTERN.ashlar, param: 60, flood: 0.8 }), red = k.mat(KIND.polished, '#8E4E41', { flood: 0.9 });
  const green = k.mat(KIND.patina, '#4A5E54', { flood: 1.1 }), dark = k.mat(KIND.patina, '#38433C', { flood: 1.0 });
  g.mat(pale);
  if (g.far) {
    courses(g, [[1.22, 0], [0.86, Y.base], [0.86, Y.cornice], [1.05, Y.step], [0.72, Y.neck], [0.72, Y.shaft], [0.58, Y.shaft]]);
  } else {
    courses(g, [[1.25, 0], [1.25, Y.base - 0.06], [1.2, Y.base]]);
    courses(g, [[1.2, Y.base], [1.08, Y.base + 0.02], [1.08, Y.die - 0.3], [1.0, Y.die - 0.22], [0.95, Y.die - 0.1], [0.86, Y.die], [0.86, Y.cornice], [0.88, Y.cornice + 0.03], [0.9, Y.cornice + 0.1], [1.0, Y.cornice + 0.16], [1.07, Y.cornice + 0.18], [1.07, Y.cornice + 0.33], [1.04, Y.cornice + 0.36], [0.9, Y.step], [0.87, Y.step], [0.87, Y.step + 0.36], [0.82, Y.step + 0.4], [0.8, Y.step + 0.5], [0.8, Y.neck], [0.77, Y.neck + 0.03], [0.68, Y.neck + 0.5], [0.66, Y.prows - 0.12], [0.7, Y.prows - 0.06], [0.72, Y.prows], [0.72, Y.shaft - 0.24], [0.66, Y.shaft - 0.16], [0.6, Y.shaft], [0.5, Y.shaft]]);
  }
  // the shaft, a hair of shade where it meets the pedestal
  g.mat(red);
  courses(g, [[0.585, Y.shaft], [0.38, Y.cap]]);
  g.mat(green);
  if (g.far) courses(g, [[0.41, Y.cap], [0.41, Y.cap + 0.1], [0.1, Y.ball]]);
  else {
    courses(g, [[0.38, Y.cap - 0.02], [0.42, Y.cap], [0.43, Y.cap + 0.1], [0.4, Y.cap + 0.13], [0.38, Y.cap + 0.15], [0.2, Y.ball - 0.07], [0.13, Y.ball - 0.02], [0.12, Y.ball]]);
    for (let i = 0; i < 4; i++) {
      g.push().rotY(i * 90);
      for (const x of g.near ? [-0.38, 0, 0.38] : [0]) g.ball({ r: x ? 0.058 : 0.075, x, y: Y.cap + 0.03, z: 0.42, segments: g.seg(10, 6), rings: g.seg(6, 4) });
      g.pop();
    }
  }
  g.ball({ r: 0.17, y: Y.ball + 0.15, segments: g.seg(16, 8, 5), rings: g.seg(10, 6, 3) });
  g.push().at(0, Y.eagle, 0);
  if (!drawSculpt(g, env, 'trinity-eagle', { far: eagleFar, height: 1.5 })) g.eagle({ h: 1.2, heads: 2, crown: true, spread: 0.7, raise: 62, detail: 'medium' });
  g.pop();
  // the prows and their lanterns
  for (let i = 0; i < 4; i++) {
    g.push().rotY(i * 90).at(0, PROW.y, PROW.z);
    g.mat(dark).push().scale(PROW.s, PROW.s, PROW.s);
    if (!drawSculpt(g, env, 'trinity-prow', { far: prowFar, height: 1.3 })) g.wedge({ w: 0.95, h: 0.9, d: 1.15, y: -0.6, z: 0.57, apex: 0, hip: 0 });
    g.pop();
    g.at(0, PROW.lamp[0] * PROW.s, PROW.lamp[1] * PROW.s);
    lantern(g, k, green);
    g.pop();
  }
  // towards the square: the arms of the city on the cornice, the plaque on the die
  g.push().at(0, Y.step, 0.84);
  g.mat(green);
  drawSculpt(g, env, 'trinity-arms', { far: armsFar, height: 1.6 });
  g.pop();
  if (!g.far) {
    g.mat(dark).box({ w: 1.24, h: 1.16, d: 0.05, y: Y.die + 0.16, z: 0.875 });
    if (g.near) {
      g.mat(green);
      for (const [w, h, x, y] of [[1.3, 0.05, 0, 0.13], [1.3, 0.05, 0, 1.3], [0.05, 1.2, -0.625, 0.14], [0.05, 1.2, 0.625, 0.14]]) g.box({ w, h, d: 0.04, x, y: Y.die + y, z: 0.905 });
      for (let i = 0; i < 7; i++) g.box({ w: i === 6 ? 0.6 : 0.96, h: 0.035, d: 0.012, y: Y.die + 1.12 - i * 0.135, z: 0.905 });
    }
  }
  ownLight(g, from); // (`meta.flood.axes`: the lamps of the night stand round each obelisk)
}

/** Solid parts, for `collision(c)` of the model: the foot, the pedestal, the shaft at `(x, z)`. */
export function obeliskCollision(c, x, z) {
  c.box({ x, z, w: 2.5, d: 2.5, y0: 0, y1: Y.base });
  c.box({ x, z, w: 2.0, d: 2.0, y0: Y.base, y1: Y.step });
  c.box({ x, z, w: 1.45, d: 1.45, y0: Y.step, y1: Y.cap });
}
