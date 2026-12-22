/**
 * Медный всадник (1768–1782, É. M. Falconet; head by M.-A. Collot, serpent by F. Gordeev). Dossier:
 * docs/style/landmarks.md §3.6.
 *
 * Local frame: origin = the mapped point of the monument (node «Петру Великому») on the ground of the lawn,
 * +z = where the horse looks: the Neva (324°); +x = towards the Senate (234°), −x = towards the Admiralty (54°).
 *
 * The Thunder Stone (ext/equestrian/thunder-stone.js): a granite wave 14 m long and 6 m wide at the foot [K], its crest
 * 5.1 m high with a square nose over a deep hollow. On the crest the group (ext/equestrian/falconet.js), 5.35 m high:
 * the horse rearing on its folded hind legs, the tail on the serpent, Peter with the right hand stretched over the
 * river. Total 10.4 m [S]. Bronze letters stand straight on the granite, no slab: photographs from both sides show the
 * Latin text on the horse's left (the Senate side) and the Russian one on its right (the Admiralty side).
 */
import { falconet } from '../../../world/landmark/ext/equestrian/falconet.js';
import { thunderStone, topAt, INSCR } from '../../../world/landmark/ext/equestrian/thunder-stone.js';

export const meta = {
  id: 'bronze-horseman',
  name: 'Медный всадник',
  replaces: [],
  at: { e: -757.9, n: -291.75 },
  facing: 324,
  ground: 'curb',
  radius: 12,
  height: 10.4,
  clear: [{ x: 0, z: -1.5, r: 9.5, props: true, barriers: true }],
  flood: { color: '#FFE2B8', strength: 1.15 },
  studio: { detail: [0, 7.8, -0.5, 9, 60, 4] },
};

/** Where the hind hooves stand (the origin of the group). */
const GROUP = -0.55;

/** The letters on one flank, big words with small ones after them; `side` 1 = the Senate side. */
function inscription(g, k, side, lines) {
  const mat = k.mat(k.KIND.bronze, '#46483C');
  g.push().rotY(side * 90).at(-side * INSCR.z, INSCR.y, INSCR.x(INSCR.y) + 0.022).rotX((-INSCR.lean * 180) / Math.PI);
  let y = 0.36;
  for (const [big, small, h, x, w, w2] of lines) {
    if (big) g.text({ text: big, h, w, x: x + w / 2, y, z: 0, mat, font: 'serif', bold: true, spacing: 0.1, align: 'center' });
    if (small) g.text({ text: small, h: h * 0.62, w: w2, x: x + w + (big ? 0.2 : 0) + w2 / 2, y, z: 0, mat, font: 'serif', bold: true, spacing: 0.1, align: 'center' });
    y -= 0.42;
  }
  g.pop();
}

/** The granite: calm planes, the hollows and the foot a little darker. */
function stone(g, k) {
  const C = thunderStone();
  g.mat(k.mat(k.KIND.stone, '#9C938B')).flood(0.85);
  const cell = g.near ? 0.145 : g.mid ? 0.42 : 1.1;
  C.emit(g, { cell, ao: g.near ? 0.9 : 1.2, finish: false, paint: g.far ? null : (p, n, cav) => g.ao(1 - 0.55 * cav * cav - 0.12 * Math.max(0, 0.6 - p[1])) });
  g.ao(1);
}

export function build(k, env) {
  const g = k.geo(env);
  stone(g, k);
  if (g.near) {
    inscription(g, k, 1, [['PETRO', 'PRIMO', 0.29, -1.0, 1.12, 0.78], ['CATHARINA', 'SECUNDA', 0.29, -1.62, 2.02, 1.12], ['', 'MDCCLXXXII', 0.29, -0.72, 0, 1.44]]);
    inscription(g, k, -1, [['ПЕТРУ', 'ПЕРЬВОМУ', 0.29, -1.22, 1.12, 1.2], ['ЕКАТЕРИНА', 'ВТОРАЯ', 0.29, -1.62, 2.02, 1.02], ['', 'ЛѢТА 1782', 0.29, -0.66, 0, 1.32]]);
  }
  g.mat(k.mat(k.KIND.patina, '#3F4A40')).flood(1.3); // dark bronze, greener in the folds
  const y = topAt(GROUP) - 0.02;
  g.push().at(0, y, GROUP);
  falconet(g, { ground: (z) => topAt(z + GROUP) - 0.02 - y });
  g.pop();
  return g;
}

/** The rock as a solid you walk round (its foot is too high to climb onto), the statue out of reach on top. */
export function collision(c) {
  c.box({ x: 0, z: 0.4, w: 5.6, d: 11.2, y0: 0, y1: 5.2 });
  c.box({ x: 0, z: -6.9, w: 3.8, d: 3.6, y0: 0, y1: 2.0 });
}
