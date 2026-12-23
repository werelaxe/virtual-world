/**
 * Медный всадник (1768–1782, É. M. Falconet; head by M.-A. Collot, serpent by F. Gordeev). Dossier:
 * docs/style/landmarks.md §3.6.
 *
 * Local frame: origin = the mapped point of the monument (node «Петру Великому») on the ground of the lawn,
 * +z = where the horse looks: the Neva (324°); +x = towards the Senate (234°), −x = towards the Admiralty (54°).
 *
 * The Thunder Stone: a granite wave 14 m long and 6 m wide at the foot [K], its crest 5.1 m high with a square nose over a
 * deep hollow. On the crest the group, 5.35 m high: the horse rearing on its folded hind legs, the tail on the serpent, Peter
 * with the right hand stretched over the river. Total 10.4 m [S]. Both are modelled in clay by scripts/equestrian/
 * (groups/thunder-stone.js, groups/falconet.js) and baked into bronze-horseman/sculpts/; until a file has arrived a plain
 * rock of flat facets and the kit's horse and rider stand in. Bronze letters stand straight on the granite, no slab: photographs from both sides show the
 * Latin text on the horse's left (the Senate side) and the Russian one on its right (the Admiralty side).
 */
import { drawSculpt, sculptFiles } from '../../../world/landmark/sculpt.js';
import { noise3, smooth } from '../../../world/landmark/kit/figure/mesh.js';
import { topAt, INSCR, plainRock } from '../../../world/landmark/ext/equestrian/rock.js';
import { verdigris, alongLine } from '../../../world/landmark/ext/equestrian/verdigris.js';
import stoneFar from './bronze-horseman/sculpts/thunder-stone.far.js';
import groupFar from './bronze-horseman/sculpts/falconet.far.js';

export const meta = {
  id: 'bronze-horseman',
  name: 'Медный всадник',
  replaces: [],
  at: { e: -757.9, n: -291.75 },
  facing: 324,
  ground: 'curb',
  radius: 12,
  height: 10.4,
  nearTo: 90, // carved finer than a pixel further out (landmark/README.md §11)
  midTo: 220,
  clear: [{ x: 0, z: -1.5, r: 9.5, props: true, barriers: true }],
  flood: { color: '#FFE2B8', strength: 1.15 },
  studio: { detail: [0, 7.8, -0.5, 9, 60, 4] },
};

/** The baked sculpture a level needs (src/world/landmark/sculpt.js). */
export const sculpts = (q) => sculptFiles(['thunder-stone', 'falconet'], q, (name) => new URL(`./bronze-horseman/sculpts/${name}.vws`, import.meta.url));

/** The origin of the group along the axis: the hind hooves stand 0.7 and 1.3 m behind it. */
const GROUP = 0.55;
/** Where the bronze has turned turquoise all over [K]: the tail and the serpent, on which the rain of the whole group runs off. */
const LOCKS = alongLine([[0.05, 1.3, -2.46], [0.07, 1.19, -2.5], [0.14, 0.65, -2.63], [0.26, 0.09, -2.79], [0.38, -0.29, -3.08], [0.46, -0.57, -3.59]], 0.27, 0.1);
// (its root lies on the croup, which stays dark)
const DOCK = alongLine([[0.01, 1.68, -2.12], [0.03, 1.51, -2.33], [0.05, 1.3, -2.46]], 0.13, 0.05), TAIL = (x, y, z) => Math.max(LOCKS(x, y, z), DOCK(x, y, z));
const SNAKE = alongLine([[-1.55, 0.2, 0.1], [-0.95, 0.11, -0.15], [-0.4, 0.07, -0.37], [-0.2, 0.22, -0.87], [-0.06, 0.17, -1.15], [0.14, -0.22, -1.67], [0.26, -0.04, -2.15], [0.36, -0.06, -2.39], [0.44, -0.78, -2.99], [0.33, -1.21, -3.75], [0.02, -1.54, -4.31], [0.44, -1.77, -4.65], [1.05, -2.06, -5.01]], 0.17, 0.05);

/** The letters on one flank, big words with small ones after them; `side` 1 = the Senate side. */
function inscription(g, k, side, lines) {
  const mat = k.mat(k.KIND.bronze, '#46483C');
  g.push().rotY(side * 90).at(-side * INSCR.z, INSCR.y, INSCR.x(INSCR.y) + 0.031).rotX((-INSCR.lean * 180) / Math.PI);
  let y = 0.34;
  for (const [big, small, h, x, w, w2] of lines) {
    if (big) g.text({ text: big, h, w, x: x + w / 2, y, z: 0, mat, font: 'serif', bold: true, spacing: 0.08, align: 'center' });
    if (small) g.text({ text: small, h: h * 0.64, w: w2, x: x + w + (big ? 0.18 : 0) + w2 / 2, y, z: 0, mat, font: 'serif', bold: true, spacing: 0.08, align: 'center' });
    y -= 0.33;
  }
  g.pop();
}

/** The granite: large weathered patches, rain runs down the flanks, a coarse grain, dirt in the hollows: never one grey. */
function stone(g, k, env) {
  // param 2: a boulder of coarse grain, modelled by the floodlights at night (material.js)
  g.mat(k.mat(k.KIND.stone, '#C6BFB7', { param: 2 })).flood(0.34);
  const v0 = g.nv;
  if (!drawSculpt(g, env, 'thunder-stone', { far: stoneFar })) plainRock(g, g.near ? 44 : 16, g.near ? 14 : 6);
  if (g.far) return;
  for (let i = v0; i < g.nv; i++) {
    const x = g.pos[i * 3], y = g.pos[i * 3 + 1], z = g.pos[i * 3 + 2], c = i * 4;
    const patch = noise3(x * 0.8 + 3, y * 0.8, z * 0.7) - 0.5, grain = noise3(x * 4.1, y * 4.1 + 7, z * 4.1) - 0.5, run = smooth(0.56, 0.8, noise3(z * 1.7 + x, y * 0.22, x * 1.7 + 11));
    const m = (1 + 0.09 * patch + (g.near ? 0.09 : 0.04) * grain - 0.07 * run) * (0.62 + (0.38 * g.col[c + 3]) / 255);
    g.col[c] *= m * (1 + 0.05 * patch);
    g.col[c + 1] *= m;
    g.col[c + 2] *= m * (1 - 0.05 * patch);
  }
  g.ao(1);
}

/** Peter on his horse from the kit, for the time the baked group is not here. */
function standIn(g) {
  g.rider({ h: 3.4, pose: 'pesade', detail: 'medium', rider: { h: 4.2, robe: 'short', cloak: true, hair: 'curls', headdress: 'wreath', pose: { base: 'ride', armR: [84, 20, 8], armL: [30, 10, 80] } } });
}

export function build(k, env) {
  const g = k.geo(env);
  stone(g, k, env);
  if (g.near) {
    inscription(g, k, 1, [['PETRO', 'PRIMO', 0.23, -0.8, 0.92, 0.62], ['CATHARINA', 'SECUNDA', 0.23, -1.4, 1.74, 0.9], ['', 'MDCCLXXXII', 0.25, -0.55, 0, 1.36]]);
    inscription(g, k, -1, [['ПЕТРУ', 'ПЕРЬВОМУ', 0.23, -1.1, 0.96, 0.94], ['ЕКАТЕРИНА', 'ВТОРАЯ', 0.23, -1.4, 1.76, 0.82], ['', 'ЛѢТА 1782·', 0.25, -0.75, 0, 1.36]]);
  }
  // brown-black bronze, as light as the city needs it: darker, the folds are lost on the side turned from the sun; the colours of its skin are laid on below
  g.mat(k.mat(k.KIND.patina, g.far ? '#43403B' : '#3C3935')).flood(0.65);
  const y0 = topAt(GROUP) - 0.02, v0 = g.nv;
  g.push().at(0, y0, GROUP);
  if (!drawSculpt(g, env, 'falconet', { far: groupFar })) standIn(g);
  g.pop();
  if (!g.far) verdigris(g, v0, { dark: '#34312D', worn: '#645E55', green: '#6FA595', edge: 0.5, run: 0.26, where: (x, y, z) => Math.max(0.9 * SNAKE(x, y - y0, z - GROUP), 0.7 * TAIL(x, y - y0, z - GROUP)) });
  return g;
}

/** The rock as a solid you walk round (its foot is too high to climb onto), the statue out of reach on top. */
export function collision(c) {
  c.box({ x: 0, z: 0.4, w: 5.6, d: 11.2, y0: 0, y1: 5.2 });
  c.box({ x: 0, z: -6.9, w: 3.8, d: 3.6, y0: 0, y1: 2.0 });
}
