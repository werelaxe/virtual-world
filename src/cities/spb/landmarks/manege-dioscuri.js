/**
 * Диоскуры, the two marble groups before the Manege (Paolo Triscorni, Carrara, 1810, after the Horse Tamers of the
 * Quirinal; set up in 1817, taken away in 1844 for the scandal of naked heroes in sight of St Isaac's, back since 1954).
 * Dossier: docs/style/landmarks.md §4.4 with its note "What the photographs say".
 *
 * Each group is a horse rearing over a moulded marble pillar towards the avenue, its head turned to the middle of the
 * portico, and a naked hero on its outer side; the marble of the hero is carried by an empty cuirass. They are not twins:
 * - south (the side of St Isaac's): he strides out with his left fist raised, the chlamys falls behind him to the ground;
 * - north (the side of the boulevard): he stands quietly before the horse, his right hand in its mane, his head in profile,
 *   the chlamys wound round his left forearm over the cuirass.
 * No bridle and no reins: the originals in Rome have lost theirs, and the copies follow them.
 *
 * Sculpted in clay by scripts/horse-tamers/ after photographs and baked by scripts/pack-statue.mjs (landmark/sculpt.js);
 * without the files the kit's horse and youth stand in. A model of its own, apart from the hall (`manege.js`), so that
 * its near level and its downloads have their own distances (landmark/README.md §11).
 *
 * Local frame: origin = midway between the two groups on the pavement, +z = towards the avenue (59°, as the hall), +x =
 * towards the boulevard. They stand on the terrace of the portico (`manege/plan.js`).
 */
import { drawSculpt, sculptFiles } from '../../../world/landmark/sculpt.js';
import { hash01 } from '../../../world/landmark/ext/nevsky/russian.js';
import { TERRACE, DIOSCURI, PED } from './manege/plan.js';
import southFar from './manege/sculpts/dioscuri-south.far.js';
import northFar from './manege/sculpts/dioscuri-north.far.js';

/** The hall's frame (manege.js `meta.at`, `meta.facing`). */
const HALL = { e: -741.97, n: -562.87, facing: 59.04 };
const MX = (DIOSCURI.south[0] + DIOSCURI.north[0]) / 2, MZ = (DIOSCURI.south[1] + DIOSCURI.north[1]) / 2;
const F = (HALL.facing * Math.PI) / 180;

const GROUPS = [
  { name: 'dioscuri-south', far: southFar, at: DIOSCURI.south, side: 1, seed: 7 },
  { name: 'dioscuri-north', far: northFar, at: DIOSCURI.north, side: -1, seed: 8 },
].map((s) => ({ ...s, x: s.at[0] - MX, z: s.at[1] - MZ }));

/** No lamp is turned on the groups: at night they stand dark before the shining portico (photographs of 2010 and 2012). */
const NIGHT = 0.12;
const TOP = TERRACE + PED.h + PED.slab;

export const meta = {
  id: 'manege-dioscuri',
  name: 'Диоскуры перед Манежем',
  replaces: [],
  at: { e: HALL.e + MZ * Math.sin(F) - MX * Math.cos(F), n: HALL.n + MZ * Math.cos(F) + MX * Math.sin(F) },
  facing: HALL.facing,
  ground: 'curb',
  radius: 16,
  height: TOP + 3.65,
  nearTo: 72,
  midTo: 200, // (a group is some twenty pixels tall there: the far level looks the same)
  clear: GROUPS.map((s) => ({ x: s.x, z: s.z, r: 2.4, props: true })),
  flood: { color: '#FFF1DC', strength: 0.9 },
  studio: { detail: [GROUPS[0].x, TOP + 1.7, GROUPS[0].z, 7.5, -20, 4] },
};

/** The baked groups a level needs. */
export const sculpts = (q) => sculptFiles(GROUPS.map((s) => s.name), q, (name) => new URL(`./manege/sculpts/${name}.vws`, import.meta.url));

/** Courses of the pedestal from the foot up: height, width, the joints of a front and of a side (shares of the width). */
const COURSES = [
  { h: 0.52, w: PED.base, t: 0.33, front: [0.5], side: [0.5] },
  null, // the moulded step
  { h: 0.73, w: PED.die, t: 0.4, front: [0.5], side: [0.3, 0.7] },
  { h: 0.54, w: PED.die, t: 0.26, front: [0.3, 0.7], side: [0.5] },
];
const STEP = 0.16;

/** One block of a course: every block has a shade of its own, and stands a hair apart from the next. */
function blocks(g, k, c, y, seed) {
  const half = c.w / 2, J = 0.005;
  let n = 0;
  for (const s of [-1, 1]) {
    const cut = (list) => [0, ...list, 1].map((u) => (s > 0 ? u : 1 - u)).sort((a, b) => a - b);
    const F1 = cut(c.front), S1 = cut(c.side);
    const tone = () => k.mat(k.KIND.stone, k.mix('#A39F97', '#B9B4AA', hash01(seed, 11 + n++)), { flood: NIGHT });
    for (let i = 0; i + 1 < F1.length; i++) {
      const x0 = -half + F1[i] * c.w + (i ? J : 0), x1 = -half + F1[i + 1] * c.w - (i + 2 < F1.length ? J : 0);
      g.mat(tone());
      g.box({ w: x1 - x0, d: c.t, h: c.h - J, x: (x0 + x1) / 2, y, z: s * (half - c.t / 2), open: `tb${s > 0 ? 'k' : 'f'}` });
    }
    const zz = (u) => Math.min(Math.max(-half + u * c.w, -half + c.t + J), half - c.t - J);
    for (let i = 0; i + 1 < S1.length; i++) {
      const z0 = zz(S1[i]) + (i ? J : 0), z1 = zz(S1[i + 1]) - (i + 2 < S1.length ? J : 0);
      g.mat(tone());
      g.box({ w: c.t, d: z1 - z0, h: c.h - J, x: s * (half - c.t / 2), y, z: (z0 + z1) / 2, open: `tb${s > 0 ? 'l' : 'r'}` });
    }
  }
}

/** A square ring of slopes through the points `[inset, y]` of a profile, from `w` wide. */
function mould(g, w, y, pts) {
  for (let i = 0; i + 1 < pts.length; i++) {
    const a = w / 2 - pts[i][0], b = w / 2 - pts[i + 1][0], y0 = y + pts[i][1], y1 = y + pts[i + 1][1];
    const P = (r, yy) => [[-r, yy, r], [r, yy, r], [r, yy, -r], [-r, yy, -r]], lo = P(a, y0), hi = P(b, y1);
    for (let s = 0; s < 4; s++) g.quad(lo[s], lo[(s + 1) % 4], hi[(s + 1) % 4], hi[s]);
  }
}

/** The pedestal: squared blocks of grey granite, a rounded step over the base, the marble slab. Foot at y = 0. */
function pedestal(g, k, seed) {
  const granite = k.mat(k.KIND.stone, '#AEA9A0', { flood: NIGHT });
  g.ao(1);
  if (!g.near) {
    g.mat(granite);
    g.box({ w: PED.base, d: PED.base, h: 0.6, open: 'b' });
    g.box({ w: PED.die, d: PED.die, h: PED.h - 0.6, y: 0.6, open: 'b' });
  } else {
    // the core seen in the joints, in the shade
    g.mat(k.mat(k.KIND.stone, '#4A4845', { flood: NIGHT })).ao(0.5);
    g.box({ w: PED.base - 0.03, d: PED.base - 0.03, h: 0.52, open: 'bt' });
    g.box({ w: PED.die - 0.03, d: PED.die - 0.03, h: PED.h - 0.52, y: 0.52, open: 'b' });
    g.ao(1);
    let y = 0;
    COURSES.forEach((c, i) => {
      if (c) {
        blocks(g, k, c, y, seed * 10 + i);
        y += c.h;
      } else {
        g.mat(granite);
        const e = (PED.base - PED.die) / 2;
        mould(g, PED.base, y, [[0, 0], [0.004, 0.035], [0.022, 0.068], [0.052, 0.09], [0.075, 0.098], [0.08, 0.106], [e - 0.004, STEP - 0.012], [e, STEP]]);
        y += STEP;
      }
    });
    // the top bed under the slab
    g.mat(granite);
    g.quad([-PED.die / 2, PED.h - 0.005, PED.die / 2], [PED.die / 2, PED.h - 0.005, PED.die / 2], [PED.die / 2, PED.h - 0.005, -PED.die / 2], [-PED.die / 2, PED.h - 0.005, -PED.die / 2]);
  }
  g.mat(k.mat(k.KIND.marble, '#E9E1D1')).flood(NIGHT);
  const { slab: h, slabW: w, slabD: d } = PED, b = g.near ? 0.018 : 0;
  g.box({ w, d, h: h - b, y: PED.h, open: b ? 'bt' : 'b' });
  if (b) {
    const P = (e, yy) => [[-w / 2 + e, yy, d / 2 - e], [w / 2 - e, yy, d / 2 - e], [w / 2 - e, yy, -d / 2 + e], [-w / 2 + e, yy, -d / 2 + e]], lo = P(0, PED.h + h - b), hi = P(b, PED.h + h);
    for (let s = 0; s < 4; s++) g.quad(lo[s], lo[(s + 1) % 4], hi[(s + 1) % 4], hi[s]);
    g.quad(...hi);
  }
}

/** The stand-in while a sculpt is missing: the kit's rearing horse and a youth with an arm at its head. */
function standIn(g, { side, seed }) {
  if (g.far) {
    g.box({ w: 1.0, h: 2.6, d: 2.2, z: 0.1, open: 'b' });
    return;
  }
  const low = (draw) => (g.mid ? g.withLod('far', draw) : draw());
  g.push().at(side * 0.35, 0, -0.3).rotY(side * 8);
  low(() => g.horse({ h: 1.8, pose: { base: 'rear', pitch: 34, neck: 20 } }));
  g.pop();
  g.push().at(-side * 0.7, 0, 0.4).rotY(side * 20);
  low(() => g.figure({
    h: 2.5, robe: 'none', build: 'heroic', hair: 'curls', detail: g.near ? 'high' : 'low', seed,
    pose: side > 0 ? { base: 'stride', armR: [30, 40, 30], armL: [130, 40, 15], lean: -6 } : { base: 'contrapposto', armR: [100, 40, 10], armL: [20, 20, 70] },
  }));
  g.pop();
}

export function build(k, env) {
  const g = k.geo(env);
  for (const s of GROUPS) {
    g.push().at(s.x, TERRACE, s.z);
    pedestal(g, k, s.seed);
    g.at(0, PED.h + PED.slab, 0);
    // white Carrara marble a little greyed by the street (the day photographs)
    g.mat(k.mat(k.KIND.marble, '#EEE6D5')).flood(NIGHT).ao(1);
    if (!drawSculpt(g, env, s.name, { far: s.far, height: 3.6 })) standIn(g, s);
    g.pop();
  }
  return g;
}

/** The pedestals stop the walker of the terrace, and a flier the groups. */
export function collision(c) {
  for (const s of GROUPS) {
    c.box({ x: s.x, z: s.z, w: PED.base, d: PED.base, y0: 0, y1: TERRACE + 0.6 });
    c.box({ x: s.x, z: s.z, w: PED.die, d: PED.die, y0: TERRACE + 0.6, y1: TOP });
    c.box({ x: s.x, z: s.z, w: 1.7, d: 1.9, y0: TOP, y1: TOP + 3.0 });
  }
}
