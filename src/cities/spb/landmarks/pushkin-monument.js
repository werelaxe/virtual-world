/**
 * Памятник А. С. Пушкину на площади Искусств (Mikhail Anikushin, architect Vasily Petrov, 1957). Dossier:
 * docs/style/landmarks.md §3.15, "Arts Square".
 *
 * Local frame: origin = the dossier's point (59.93726, 30.33162 [M]) in the middle of the garden of the square,
 * on the axis of the Mikhailovsky Palace; +z = 193°, the way he faces (away from the palace, towards
 * Mikhailovskaya Street and Nevsky).
 *
 * A bronze figure 4.1 m high on a red granite pedestal, 7.9 m in all [K]: he stands in a frock coat, the weight
 * on the left leg, the head thrown back, the right arm flung out to the side with the palm up, as if reciting.
 * Gilded inscription «Александру Сергеевичу Пушкину» on the front. Pedestal profile [E]: a low two-step base,
 * a plinth, the slender die (about 1.4 m wide) narrowing a little upwards, a cornice.
 */

import { statue } from '../../../world/landmark/ext/monuments/figures.js';

const FIG = 4.1, TOP = 3.8;

export const meta = {
  id: 'pushkin-monument',
  name: 'Памятник Пушкину',
  replaces: [],
  at: { lat: 59.93726, lon: 30.33162 },
  facing: 193,
  ground: 'curb',
  radius: 6,
  height: TOP + FIG,
  clear: [{ r: 4.5, props: true, barriers: true }],
  flood: { color: '#FFE6C4', strength: 1.1 },
  studio: { detail: [0, 5.5, 0, 9, 25, 10] },
};

export function build(k, env) {
  const g = k.geo(env);
  const K = k.KIND;
  // reddish Karelian granite, polished [S: ru.wikipedia; photos]
  const granite = k.mat(K.polished, '#7F4C44');
  const rough = k.mat(K.stone, '#8C5A50');
  const patina = k.mat(K.patina, '#423F34');
  const gilt = k.M.gold;

  /* the pedestal [S: photos of the monument; proportions measured on them against the 4.1 m figure]: two low
     steps, a plinth, a slender die about 1.4 m wide for 2.3 m of height, narrowing a little upwards, and a
     cornice just wide enough for the plinth of the figure */
  g.flood(0.9);
  g.mat(rough);
  g.box({ w: 3.7, h: 0.25, d: 3.7 });
  g.box({ w: 3.0, h: 0.25, d: 3.0, y: 0.25 });
  g.mat(granite);
  g.box({ w: 2.0, h: 0.45, d: 2.0, y: 0.5 });
  if (g.far) g.box({ w: 1.42, h: TOP - 0.95, d: 1.42, y: 0.95 });
  else {
    g.lathe({ profile: [[1.0 * Math.SQRT2, 0.95], [0.84 * Math.SQRT2, 1.07], [0.74 * Math.SQRT2, 1.13], [0.73 * Math.SQRT2, 1.18]], sides: 4, crease: 20 });
    // the die, a little narrower at the top
    g.lathe({ profile: [[0.73 * Math.SQRT2, 1.18], [0.68 * Math.SQRT2, TOP - 0.42]], sides: 4, crease: 20 });
    g.lathe({ profile: [[0.68 * Math.SQRT2, TOP - 0.42], [0.74 * Math.SQRT2, TOP - 0.34], [0.82 * Math.SQRT2, TOP - 0.2], [0.84 * Math.SQRT2, TOP - 0.2], [0.84 * Math.SQRT2, TOP], [0, TOP]], sides: 4, crease: 20 });
  }
  // the inscription on the front of the die
  if (!g.far) g.text({ text: 'АЛЕКСАНДРУ\nСЕРГЕЕВИЧУ\nПУШКИНУ', h: 0.105, w: 1.2, x: 0, y: 2.45, z: 0.715, mat: gilt, font: 'serif', spacing: 0.05 });

  /* the poet [S: photos of the monument, Commons]: a frock coat open to the knees over the waistcoat and
     trousers, curly hair and side-whiskers; the right arm flung out to the side and a little forward, the palm
     open; the left arm down, the hand by the hip; the weight on the left leg, the right foot forward; the head
     raised and turned a little to his right. Dark green-brown patina. */
  g.mat(patina).flood(1.3);
  g.push().at(0, TOP, 0.1);
  statue(g, {
    h: FIG,
    detail: g.near ? 'high' : 'low',
    build: 'slender',
    // the frock coat (the kit's coat): open, hanging straight from the hips to the knees, split at the back, over
    // trousers of normal width (a second wide drape over it flared like a skirt)
    robe: 'coat',
    coatLen: 0.255,
    hair: 'curls',
    pose: { base: 'stand', armR: [84, 66, 10], armL: [10, 22, 26], legR: [12, 14, 8], legL: [0, 0, 2], look: -14, bow: -9, twist: 6, lean: 1 },
    seed: 1799,
  });
  g.pop();
  g.flood(1);
  return g;
}

export function collision(c) {
  c.box({ x: 0, z: 0, w: 3.7, d: 3.7, y0: 0, y1: 0.25 });
  c.box({ x: 0, z: 0, w: 3.0, d: 3.0, y0: 0.25, y1: 0.5 });
  c.box({ x: 0, z: 0, w: 2.0, d: 2.0, y0: 0.5, y1: 0.95 });
  c.box({ x: 0, z: 0, w: 1.5, d: 1.5, y0: 0.95, y1: TOP });
}
