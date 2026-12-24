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

/**
 * Ten masons finished ten heads after one model and no two are held quite alike: the head of the clay turned on its neck by `yaw` and tipped sideways by `roll`
 * degrees (a few only: the locks lie against the hands behind them). What is not the head stays where it is, the neck goes half the way.
 */
function headed(mesh, yaw, roll) {
  const step = (a, b, t) => { const u = Math.min(1, Math.max(0, (t - a) / (b - a))); return u * u * (3 - 2 * u); };
  const pos = Float32Array.from(mesh.pos), nrm = Float32Array.from(mesh.nrm), D = Math.PI / 180, C = [0.005, 1.5, 0.06];
  for (let i = 0; i < mesh.count; i++) {
    const x = pos[i * 3], y = pos[i * 3 + 1], z = pos[i * 3 + 2], w = step(1.45, 1.57, y) * (1 - step(0.115, 0.17, Math.abs(x - 0.005))) * step(-0.02, 0.06, z);
    if (w <= 0) continue;
    const a = yaw * w * D, b = roll * w * D, ca = Math.cos(a), sa = Math.sin(a), cb = Math.cos(b), sb = Math.sin(b);
    const turn = (v) => { const X = v[0] * cb - v[1] * sb, Y = v[0] * sb + v[1] * cb; return [X * ca + v[2] * sa, Y, v[2] * ca - X * sa]; };
    const p = turn([x - C[0], y - C[1], z - C[2]]), n = turn([nrm[i * 3], nrm[i * 3 + 1], nrm[i * 3 + 2]]);
    for (let c = 0; c < 3; c++) { pos[i * 3 + c] = p[c] + C[c]; nrm[i * 3 + c] = n[c]; }
  }
  return { ...mesh, pos, nrm };
}
/** Yaw and roll of the ten heads, and how light the block is that each was cut from. */
const HEADS = [[5, 2, 1], [-4, 1, 0.93], [2, -3, 1.07], [-6, -2, 0.97], [0, 3, 1.04], [4, -1, 0.95], [-3, 3, 1.06], [6, 0, 0.98], [-1, -3, 0.92], [3, 2, 1.03]];

export function build(k, env) {
  const g = k.geo(env);
  const granite = k.mat(k.KIND.polished, '#5F656B', { param: 3 }), got = env.sculpt && !g.far ? env.sculpt('atlas') : null;
  const kit = [];
  GIANTS.forEach((o, n) => {
    const [yaw, roll, tone] = HEADS[n % HEADS.length], one = got ? { sculpt: () => ({ level: got.level, mesh: headed(got.mesh, yaw, roll) }) } : env;
    const [x, z] = before(o, P.back), first = g.nv;
    g.push().at(x, SOLE, z - MZ).rotY(o.ry).mat({ ...granite, rgb: granite.rgb.map((v) => Math.round(v * tone)) }).ao(1);
    g.push().scale(P.scale);
    const drawn = drawSculpt(g, one, 'atlas', { far, height: 4.9 });
    g.pop();
    if (!drawn) {
      // the kit's giant while the file is on its way
      if (g.far) g.box({ w: 1.0, h: 4.5, d: 0.7, open: 'b' });
      else {
        if (!kit.length) kit.push(g.part((q) => { q.mat(granite); atlas(k, q, { h: 4.55, free: 1, furMat: granite }); }));
        g.put(kit[0], 0, 0, 0, 0);
      }
    } else if (g.near) rub(g, first, x, z - MZ, o.ry);
    g.pop();
  });
  return g;
}

/** Their pedestals belong to the porch (`atlantes.js`); a flier meets the giants themselves. */
export function collision(c) {
  for (const o of GIANTS) {
    const [x, z] = before(o, P.back + 0.05);
    c.box({ x, z: z - MZ, w: 1.0, d: 1.0, y0: SOLE, y1: SOLE + 4.6, top: false });
  }
}
