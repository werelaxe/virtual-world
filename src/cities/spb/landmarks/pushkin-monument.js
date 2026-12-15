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
 * a plinth, the tall die narrowing a little upwards, a cornice.
 */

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
  const granite = k.mat(K.polished, '#8E4A45');
  const rough = k.mat(K.stone, '#9A5E55');
  const bronze = k.M.bronze;
  const gilt = k.M.gold;

  /* the pedestal: two steps, a plinth, the die, a cornice */
  g.flood(0.9);
  g.mat(rough);
  g.box({ w: 4.4, h: 0.3, d: 4.4 });
  g.box({ w: 3.8, h: 0.3, d: 3.8, y: 0.3 });
  g.mat(granite);
  g.box({ w: 2.9, h: 0.5, d: 2.9, y: 0.6 });
  if (g.far) g.box({ w: 2.3, h: TOP - 1.1, d: 2.3, y: 1.1 });
  else {
    g.lathe({ profile: [[1.45 * Math.SQRT2, 1.1], [1.25 * Math.SQRT2, 1.25], [1.15 * Math.SQRT2, 1.3]], sides: 4, start: 45, crease: 20 });
    // the die, a little narrower at the top
    g.lathe({ profile: [[1.15 * Math.SQRT2, 1.3], [1.06 * Math.SQRT2, TOP - 0.45]], sides: 4, start: 45, crease: 20 });
    g.lathe({ profile: [[1.06 * Math.SQRT2, TOP - 0.45], [1.2 * Math.SQRT2, TOP - 0.3], [1.3 * Math.SQRT2, TOP - 0.15], [1.3 * Math.SQRT2, TOP], [0, TOP]], sides: 4, start: 45, crease: 20 });
  }
  // the inscription on the front of the die
  if (!g.far) g.text({ text: 'АЛЕКСАНДРУ\nСЕРГЕЕВИЧУ\nПУШКИНУ', h: 0.17, w: 2.0, x: 0, y: 2.55, z: 1.13, mat: gilt, font: 'serif', spacing: 0.06 });

  /* the poet: frock coat, weight on the left leg, head back, the right arm flung out, palm up */
  g.mat(bronze).flood(1.3);
  g.push().at(0, TOP, 0.1);
  if (!g.near) {
    // mid and far: the kit's silhouette figure
    g.withLod('far', () => g.figure({ h: FIG, robe: 'short', pose: { base: 'stand', armR: [62, 78, 14], armL: [14, 22, 28], look: -16 } }));
    g.pop();
    g.flood(1);
    return g;
  }
  const f = g.figure({
    h: FIG,
    robe: 'short',
    pose: { base: 'stand', armR: [62, 78, 14], armL: [14, 22, 28], legR: [10, 16, 6], legL: [0, 0, 3], look: -16, bow: -5, twist: 8, lean: 2 },
  });
  if (!g.far) {
    // the skirts of the frock coat to the knees, open at the front
    g.lathe({ profile: [[FIG * 0.105, FIG * 0.3], [FIG * 0.1, FIG * 0.4], [FIG * 0.092, FIG * 0.52], [FIG * 0.085, FIG * 0.56]], segments: g.seg(14, 7), start: 35, sweep: 290, lobes: 5, lobeDepth: 0.05 });
    // the open palm of the right hand
    if (f && f.handR) g.ball({ rx: FIG * 0.024, ry: FIG * 0.008, rz: FIG * 0.03, x: f.handR[0], y: f.handR[1] + FIG * 0.004, z: f.handR[2] });
  }
  g.pop();
  g.flood(1);
  return g;
}

export function collision(c) {
  c.box({ x: 0, z: 0, w: 4.4, d: 4.4, y0: 0, y1: 0.3 });
  c.box({ x: 0, z: 0, w: 3.8, d: 3.8, y0: 0.3, y1: 0.6 });
  c.box({ x: 0, z: 0, w: 2.9, d: 2.9, y0: 0.6, y1: TOP });
}
