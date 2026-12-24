/**
 * Памятник А. С. Пушкину на площади Искусств (Mikhail Anikushin, architect Vasily Petrov, 1957). Dossier:
 * docs/style/landmarks.md §3.15, "Arts Square".
 *
 * Local frame: origin = the dossier's point (59.93726, 30.33162 [M]) in the middle of the garden of the square,
 * on the axis of the Mikhailovsky Palace; +z = 193°, the way he faces (away from the palace, towards
 * Mikhailovskaya Street and Nevsky).
 *
 * A bronze figure 4.1 m high on a red granite pedestal, 7.9 m in all [K]: the poet reciting, the right arm flung out to
 * the side with the open hand, the head thrown back and turned to his left, the frock coat blown open. The figure is
 * modelled in clay by scripts/monuments/pushkin.js after the photographs and baked into pushkin-monument/sculpts/; until
 * a file has arrived a figure of the kit stands in.
 *
 * The pedestal [S: photographs on Commons, measured on them against the 4.1 m]: a slender die of dark red speckled granite,
 * a tenth wider than it is deep, on a plinth and two low steps; a cornice, and on it a second, narrower block under the
 * bronze plate. High on the front, in three lines of thin gilded capitals, «Александру Сергеевичу Пушкину». Round it a low
 * platform of slabs and a kerbed flower bed: silver cineraria edged with dark red leaves in summer, bare earth from
 * October to May.
 */

import { drawSculpt, sculptFiles } from '../../../world/landmark/sculpt.js';
import { boxPlan, tier } from '../../../world/landmark/ext/equestrian/ornament.js';
import { statue } from '../../../world/landmark/ext/monuments/figures.js';
import { rng } from '../../../core/rng.js';
import poetFar from './pushkin-monument/sculpts/pushkin.far.js';

const FIG = 4.1, TOP = 3.8;
/** The die is this much shallower than it is wide. */
const DEEP = 0.91;
/** Heights of the pedestal: over the two steps, the plinth, its moulding, the die, the cornice. */
const Y = { step: 0.24, foot: 0.56, plinth: 1.25, base: 1.41, die: 3.0, corona: 3.5 };
/** Half sizes of the platform of slabs and of the kerb round the flower bed. */
const SLABS = 2.95, BED = 4.3;
/** Days of the year between which the bed is planted. */
const PLANTED = [140, 283];

export const meta = {
  id: 'pushkin-monument',
  name: 'Памятник Пушкину',
  replaces: [],
  at: { lat: 59.93726, lon: 30.33162 },
  facing: 193,
  ground: 'curb',
  radius: 7,
  height: TOP + FIG,
  nearTo: 80, // carved finer than a pixel further out (landmark/README.md §11)
  midTo: 240,
  seasons: PLANTED,
  clear: [{ r: 5.6, props: true, barriers: true }],
  flood: { color: '#FFE6C4', strength: 1.1 },
  studio: { detail: [0, 6.4, 0, 8, 25, 0] },
};

/** The baked sculpture a level needs (src/world/landmark/sculpt.js). */
export const sculpts = (q) => sculptFiles('pushkin', q, (name) => new URL(`./pushkin-monument/sculpts/${name}.vws`, import.meta.url));

export function build(k, env) {
  const g = k.geo(env);
  const K = k.KIND;
  const Q = {
    granite: k.mat(K.stone, '#8E6C61', { flood: 0.5, param: 3 }),
    step: k.mat(K.stone, '#7E6359', { flood: 0.4, param: 3 }),
    slab: k.mat(K.stone, '#8F847B', { flood: 0.3 }),
    kerb: k.mat(K.stone, '#8D847C', { flood: 0.15 }),
    earth: k.mat(K.porous, '#4A3B30', { flood: 0.12 }),
    silver: k.mat(K.porous, '#A3AEA2', { flood: 0.16 }),
    wine: k.mat(K.porous, '#4E2530', { flood: 0.14 }),
    box: k.mat(K.porous, '#56802F', { flood: 0.16 }),
    patina: k.mat(K.patina, '#403C35', { flood: 0.8 }),
  };
  bed(g, Q, env);
  pedestal(k, g, Q);

  /* the poet */
  g.mat(Q.patina);
  g.push().at(0, TOP, 0);
  if (!drawSculpt(g, env, 'pushkin', { far: poetFar, height: FIG, brown: true })) {
    statue(g, {
      h: FIG,
      detail: g.near ? 'high' : 'low',
      build: 'slender',
      robe: 'coat',
      coatLen: 0.255,
      hair: 'curls',
      pose: { base: 'stand', armR: [84, 66, 10], armL: [10, 22, 26], legR: [12, 14, 8], legL: [0, 0, 2], look: -14, bow: -9, twist: 6, lean: 1 },
      seed: 1799,
    });
  }
  g.pop();
  g.flood(1);
  return g;
}

function pedestal(k, g, Q) {
  const plan = (w) => boxPlan(w, w * DEEP);
  g.mat(Q.step);
  tier(g, plan(2.9), [[0, 0], [0, Y.step - 0.012], [-0.012, Y.step]], { cap: true });
  tier(g, plan(2.17), [[0, Y.step], [0, Y.foot - 0.012], [-0.012, Y.foot]], { cap: true });
  g.mat(Q.granite);
  tier(g, plan(1.84), [[0, Y.foot], [0, Y.plinth]]);
  // the foot of the die: a fillet, then a hollow drawn in to it
  tier(g, plan(1.64), [[0.1, Y.plinth], [0.092, Y.plinth + 0.015], [0.092, Y.plinth + 0.05], [0.055, Y.plinth + 0.068], [0.03, Y.plinth + 0.1], [0.012, Y.base - 0.03], [0.012, Y.base], [0, Y.base], [-0.03, Y.die]]);
  // the cornice: a band, a hollow, the thick upright slab, and the slope back to the upper block
  const c = Y.die;
  tier(g, plan(1.58), [[0, c], [0.024, c + 0.004], [0.024, c + 0.07], [0.04, c + 0.09], [0.05, c + 0.13], [0.085, c + 0.18], [0.125, c + 0.205], [0.125, c + 0.23], [0.16, c + 0.235], [0.16, c + 0.4], [0.148, c + 0.414], [0.1, c + 0.44], [-0.09, Y.corona]]);
  tier(g, plan(1.4), [[0, Y.corona - 0.02], [0, TOP - 0.012], [-0.012, TOP]], { cap: true });
  if (!g.near) return;
  // the inscription, high on the front of the die, which leans back by a hand's breadth
  const gilt = k.mat(k.KIND.polished, '#D6A443', { flood: 0.7 }), lean = (Math.atan2(0.03, Y.die - Y.base) * 180) / Math.PI;
  g.push().at(0, Y.base, (1.64 * DEEP) / 2 + 0.002).rotX(-lean);
  const y = Y.die - Y.base;
  g.text({ text: 'АЛЕКСАНДРУ', h: 0.105, w: 0.82, x: 0, y: y - 0.36, mat: gilt, font: 'serif', spacing: 0.06 });
  g.text({ text: 'СЕРГЕЕВИЧУ', h: 0.105, w: 0.82, x: 0, y: y - 0.53, mat: gilt, font: 'serif', spacing: 0.06 });
  g.text({ text: 'ПУШКИНУ', h: 0.15, w: 0.88, x: 0, y: y - 0.75, mat: gilt, font: 'serif', spacing: 0.06 });
  g.pop();
}

/** The platform of slabs and the flower bed round it. */
function bed(g, Q, env) {
  g.mat(Q.slab);
  g.box({ w: 2 * SLABS, h: 0.1, d: 2 * SLABS, open: 'b' });
  if (g.far) return;
  const day = Number.isFinite(env.dayOfYear) ? env.dayOfYear : 180, planted = day >= PLANTED[0] && day < PLANTED[1];
  g.mat(Q.kerb);
  for (const s of [-1, 1]) {
    g.box({ w: 2 * BED, h: 0.13, d: 0.14, z: s * (BED - 0.07), open: 'b' });
    g.box({ w: 0.14, h: 0.13, d: 2 * BED - 0.28, x: s * (BED - 0.07), open: 'b' });
  }
  // the ground of the bed: with the mass of the leaves already in its colour when it is seen from further off
  const wide = BED - 0.14 - SLABS, mid = SLABS + wide / 2, h = planted ? (g.near ? 0.1 : 0.26) : 0.07;
  g.mat(planted && !g.near ? Q.silver : Q.earth);
  for (const s of [-1, 1]) {
    g.box({ w: 2 * (BED - 0.14), h, d: wide, z: s * mid, open: 'b' });
    g.box({ w: wide, h, d: 2 * SLABS, x: s * mid, open: 'b' });
  }
  if (!planted || !g.near) return;
  const r = rng('pushkin-monument', 'bed');
  // plants in rows: two rows of dark red leaves along the slabs, silver from there to the kerb, clipped cushions at the corners
  for (let j = 0; j < 7; j++) {
    const q = SLABS + 0.1 + (j / 6) * (wide - 0.2), n = Math.round((2 * q) / 0.24);
    g.mat(j < 2 ? Q.wine : Q.silver);
    for (let side = 0; side < 4; side++) for (let i = 0; i < n; i++) {
      const u = -q + (2 * q * (i + 0.5)) / n + r.range(-0.05, 0.05);
      if (j < 5 && Math.abs(u) > SLABS - 0.32) continue;
      const v = q + r.range(-0.04, 0.04), [x, z] = [[u, v], [v, -u], [-u, -v], [-v, u]][side];
      tuft(g, r, x, 0.08, z, j < 2 ? 0.27 : 0.2, 0.17);
    }
  }
  g.mat(Q.box);
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
    const c = SLABS + 0.28;
    g.push().at(sx * c, 0.08, sz * c);
    g.ball({ rx: 0.4, ry: 0.36, rz: 0.4, y: 0.12 });
    g.pop();
  }
}

/** One plant: six pointed leaves standing out from a middle. */
function tuft(g, r, x, y, z, h, w) {
  const a0 = r.range(0, 6.28);
  for (let i = 0; i < 6; i++) {
    const a = a0 + i * 1.047 + r.range(-0.25, 0.25), hh = h * r.range(0.7, 1.12), out = w * r.range(0.75, 1.15);
    const c = Math.cos(a), s = Math.sin(a), b = 0.045;
    const foot = [x, y, z], tip = [x + c * out, y + hh, z + s * out];
    const l = [x + c * out * 0.55 - s * b, y + hh * 0.62, z + s * out * 0.55 + c * b], m = [x + c * out * 0.55 + s * b, y + hh * 0.62, z + s * out * 0.55 - c * b];
    g.quad(foot, l, tip, m);
    g.quad(foot, m, tip, l);
  }
}

export function collision(c) {
  c.box({ x: 0, z: 0, w: 2 * SLABS, d: 2 * SLABS, y0: 0, y1: 0.1 });
  c.box({ x: 0, z: 0, w: 2.9, d: 2.9 * DEEP, y0: 0, y1: Y.step });
  c.box({ x: 0, z: 0, w: 2.17, d: 2.17 * DEEP, y0: Y.step, y1: Y.foot });
  c.box({ x: 0, z: 0, w: 1.84, d: 1.84 * DEEP, y0: Y.foot, y1: Y.plinth });
  c.box({ x: 0, z: 0, w: 1.62, d: 1.62 * DEEP, y0: Y.plinth, y1: TOP });
}
