/**
 * The ten atlantes of the New Hermitage (A. I. Terebenev with a hundred and fifty masons, grey Serdobol granite, 1844–1849).
 * Dossier: docs/style/landmarks.md §4.2 `atlantes`, with its note "What the photographs say".
 *
 * One giant, carved ten times after one plaster: a naked man almost five metres to his fingertips, feet together, chest driven
 * forward, both hands laid on the beam behind his bowed head, a wreath of short sheaves on his locks, a hide tied round his hips with
 * the bare side turned out over the belly. All ten stand the same way round, none is mirrored. They have been polished for a hundred
 * and seventy years by rain and by hands: the big toes shine.
 *
 * Sculpted in clay after photographs (scripts/monuments/atlas.js) and baked once (landmark/sculpt.js); without the file the kit's
 * giant stands in. A model of its own, apart from the building (`atlantes.js`: porch, piers, pedestals), so that the near level of
 * ten figures is kept for people who stand before them (landmark/README.md §11).
 *
 * Local frame: origin = the middle of the porch, +z = the street (142.8°), +x = along the front towards the Field of Mars.
 */
import { drawSculpt, sculptFiles } from '../../../world/landmark/sculpt.js';
import { atlas } from '../../../world/landmark/ext/palace-square/atlas.js';
import { RUN, P, GIANTS, LANTERNS, before } from './atlantes/plan.js';
import far from './atlantes/sculpts/atlas.far.js';

const DE = RUN.b[0] - RUN.a[0], DN = RUN.b[1] - RUN.a[1], LEN = Math.hypot(DE, DN), U = [DE / LEN, DN / LEN];
/** The middle of the porch, metres from its wall. */
const MZ = 2.7;
const SOLE = P.floor + P.ped.h + P.ped.slab;

export const meta = {
  id: 'atlantes-giants',
  name: 'Атланты Нового Эрмитажа',
  replaces: [],
  at: { e: (RUN.a[0] + RUN.b[0]) / 2 + U[0] * RUN.mid + U[1] * MZ, n: (RUN.a[1] + RUN.b[1]) / 2 + U[1] * RUN.mid - U[0] * MZ },
  facing: (Math.atan2(U[1], -U[0]) * 180) / Math.PI,
  ground: 'curb',
  radius: 11,
  height: SOLE + 4.9,
  nearTo: 46,
  midTo: 230,
  flood: { color: '#FFE2B8', strength: 1.0 },
  // the map has the artists of the niches as statues on the pavement, one of them in the middle of the porch: the wall has them already
  clear: [{ x: 0, z: 0, r: 34, props: ['statue'], barriers: false }, { x: 0, z: 0.5, r: 12, props: true, barriers: true }],
  // the light of the two lanterns of the porch
  lamps: LANTERNS.map(([x, y, z]) => ({ x, y, z: z - MZ, I: 70, R: 13 })),
  studio: { detail: [-7, SOLE + 2.4, 2.4, 9, 20, 4] },
};

export const sculpts = (q) => sculptFiles('atlas', q, (name) => new URL(`./atlantes/sculpts/${name}.vws`, import.meta.url));

/** The big toes in the frame of the clay, and how far round them the stone is rubbed. */
const TOES = [[-0.028, 0.022, 0.2], [0.04, 0.022, 0.2]], RUB = 0.05;

/** The stone that everybody touches: lighter and clean. */
function rub(g, first, x, z, ry) {
  const a = (ry * Math.PI) / 180, s = Math.sin(a), c = Math.cos(a), m = g.m;
  const at = TOES.map(([u, v, w]) => {
    const q = [x + (u * c + w * s) * P.scale, SOLE + v * P.scale, z + (w * c - u * s) * P.scale];
    return [0, 4, 8].map((i) => m[i] * q[0] + m[i + 1] * q[1] + m[i + 2] * q[2] + m[i + 3]);
  });
  for (let i = first; i < g.nv; i++) {
    for (const p of at) {
      const d = Math.hypot(g.pos[i * 3] - p[0], g.pos[i * 3 + 1] - p[1], g.pos[i * 3 + 2] - p[2]) / P.scale;
      if (d >= RUB) continue;
      const t = Math.min(1, (RUB - d) / (RUB * 0.4));
      for (const [j, v] of [[0, 150], [1, 152], [2, 152]]) g.col[i * 4 + j] = Math.round(g.col[i * 4 + j] + (v - g.col[i * 4 + j]) * t);
      break;
    }
  }
}

export function build(k, env) {
  const g = k.geo(env);
  const granite = k.mat(k.KIND.polished, '#565C62');
  const kit = [];
  for (const o of GIANTS) {
    const [x, z] = before(o, P.back), first = g.nv;
    g.push().at(x, SOLE, z - MZ).rotY(o.ry).mat(granite).ao(1);
    g.push().scale(P.scale);
    const got = drawSculpt(g, env, 'atlas', { far, height: 4.9 });
    g.pop();
    if (!got) {
      // the kit's giant while the file is on its way
      if (g.far) g.box({ w: 1.0, h: 4.5, d: 0.7, open: 'b' });
      else {
        if (!kit.length) kit.push(g.part((q) => { q.mat(granite); atlas(k, q, { h: 4.55, free: 1, furMat: granite }); }));
        g.put(kit[0], 0, 0, 0, 0);
      }
    } else if (g.near) rub(g, first, x, z - MZ, o.ry);
    g.pop();
  }
  return g;
}

/** Their pedestals belong to the porch (`atlantes.js`); a flier meets the giants themselves. */
export function collision(c) {
  for (const o of GIANTS) {
    const [x, z] = before(o, P.back + 0.05);
    c.box({ x, z: z - MZ, w: 1.0, d: 1.0, y0: SOLE, y1: SOLE + 4.6, top: false });
  }
}
