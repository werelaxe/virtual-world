/**
 * Памятник Суворову на Суворовской площади (Mikhail Kozlovsky, 1801). Dossier: docs/style/landmarks.md §3.17,
 * "Around it".
 *
 * Local frame: origin = the mapped point (59.94590, 30.32988 [M]); +z = azimuth 158.8°, the way he faces: across
 * the Field of Mars, his back to Trinity Bridge [E].
 *
 * Not a portrait but the god Mars: a young warrior in Roman armour, cloak and plumed helmet, the sword raised in
 * the right hand, a shield in the left covering a three-sided altar with a papal tiara and crowns. Bronze,
 * 3.4 m, on a round pink granite pedestal with a bronze plaque held by two winged geniuses; 7.8 m in all [K].
 * The plaque text as the dossier gives it. Pedestal profile [E].
 */

const TOP = 4.4, FIG = 3.4;

export const meta = {
  id: 'suvorov-monument',
  name: 'Памятник Суворову',
  replaces: [],
  at: { e: 786.81, n: 764.76 },
  facing: 158.8,
  ground: 'curb',
  radius: 5,
  height: 9.3,
  clear: [{ r: 3.8, props: true, barriers: true }],
  flood: { color: '#FFE6C4', strength: 1.1 },
  studio: { detail: [0, 5, 0, 8, 25, 10] },
};

export function build(k, env) {
  const g = k.geo(env);
  const K = k.KIND;
  const pink = k.mat(K.polished, '#A0685E');
  const grey = k.mat(K.stone, '#7E7A76');
  // the cast bronze: dark olive-brown patina, greener in the folds (as polished metal it read as a black cut-out)
  const bronze = k.M.statueBronze;
  const seg = g.seg(28, 12, 8);

  /* the round pedestal: a square granite step, a round base, the drum, a cornice */
  g.flood(0.9);
  g.mat(grey);
  g.box({ w: 4.4, h: 0.35, d: 4.4 });
  g.mat(pink);
  g.lathe({
    profile: !g.near
      ? [[1.85, 0.35], [1.45, 0.9], [1.45, TOP - 0.4], [1.75, TOP - 0.15], [1.75, TOP], [0, TOP]]
      : [[1.85, 0.35], [1.85, 0.6], [1.65, 0.75], [1.5, 0.95], [1.45, 1.1], [1.45, TOP - 0.55], [1.52, TOP - 0.45], [1.7, TOP - 0.3], [1.78, TOP - 0.15], [1.78, TOP], [0, TOP]],
    segments: seg,
    crease: 40,
  });
  /* the bronze plaque held by two winged geniuses, and the inscription */
  g.mat(bronze).flood(1.1);
  g.push().at(0, 2.25, 1.47);
  g.box({ w: 1.5, h: 0.9, d: 0.06, y: 0, z: 0.0 });
  if (g.near) {
    g.text({ text: 'КНЯЗЬ ИТАЛІЙСКОЙ\nГРАФЪ СУВОРОВЪ\nРЫМНИКСКОЙ\n1801 г.', h: 0.085, w: 1.35, x: 0, y: 0.68, z: 0.04, mat: k.M.gold, font: 'serif', spacing: 0.03 });
    for (const s of [-1, 1]) {
      g.push().at(s * 1.0, -0.6, -0.15).rotY(-s * 25).scale(1, 1, 0.55);
      g.figure({ h: 1.3, robe: 'short', hair: 'curls', seed: 3 + s, wings: { span: 0.45, raise: 30, sweep: 10 }, pose: { base: 'stand', armR: s < 0 ? [100, 30, 30] : [20, 20, 20], armL: s > 0 ? [100, 30, 30] : [20, 20, 20] } });
      g.pop();
    }
  }
  g.pop();

  /* Mars: armour, cloak, plumed helmet, the sword raised, the shield over the altar */
  g.mat(bronze).flood(1.05); // dull patina takes the floodlight more than polished metal did (1.3)
  g.push().at(0, TOP, 0);
  g.lathe({ profile: [[0.75, 0], [0.75, 0.12], [0, 0.12]], segments: g.seg(16, 8, 6) });
  g.push().at(0, 0.12, 0);
  // mid: the kit's silhouette figure (the pedestal carries the mid level)
  if (g.mid) {
    g.withLod('far', () => g.figure({ h: FIG, robe: 'short', cloak: true, helmet: true, pose: { base: 'stride', armR: [150, 35, 25], armL: [45, 55, 70] } }));
    g.pop();
    g.pop();
    g.flood(1);
    return g;
  }
  // a young beardless god, athletic, in a short belted tunic under the cloak, sandals; the walk-up detail level
  const f = g.figure({ h: FIG, detail: 'high', build: 'heroic', seed: 9, robe: 'short', hem: 0.3, cloak: true, helmet: true, hair: 'short', pose: { base: 'stride', armR: [150, 35, 25], armL: [45, 55, 70], legR: [-12, 6, 3], legL: [22, 20, 4], look: 8, twist: -10 }, holdR: { type: 'sword', h: 0.35, up: true } });
  if (!g.far) {
    // the plume on the helmet
    g.ball({ rx: 0.07, ry: 0.16, rz: 0.22, x: f.head[0], y: f.head[1] + 0.22, z: f.head[2] - 0.08, segments: 8, rings: 5 });
    // the three-sided altar on his left, the tiara and crowns on it, the shield over it
    g.push().at(0.85, 0, 0.1);
    g.lathe({ profile: [[0.45, 0], [0.4, 0.1], [0.36, 0.9], [0.44, 1.0], [0.44, 1.08], [0, 1.08]], sides: 3, crease: 20 });
    g.lathe({ profile: [[0.12, 1.08], [0.13, 1.25], [0.1, 1.4], [0.04, 1.5], [0, 1.52]], segments: 8 });
    g.lathe({ profile: [[0.16, 1.08], [0.17, 1.18], [0, 1.18]], segments: 10, x: 0.22, z: -0.15 });
    g.pop();
    // the round shield stands up at his left side, its face turned out over the altar
    g.push().at(f.handL[0] + 0.12, f.handL[1] - 0.1, f.handL[2] + 0.05).rotY(-15).rotZ(-72);
    g.lathe({ profile: [[0, 0.09], [0.45, 0.06], [0.58, 0.0], [0.6, -0.04], [0, -0.04]], segments: g.seg(18, 10), x: 0, y: 0, z: 0 });
    g.pop();
  }
  g.pop();
  g.pop();
  g.flood(1);
  return g;
}

export function collision(c) {
  c.box({ x: 0, z: 0, w: 4.4, d: 4.4, y0: 0, y1: 0.35 });
  c.cylinder({ x: 0, z: 0, r: 1.8, n: 12, y0: 0.35, y1: TOP });
}
