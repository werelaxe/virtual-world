/**
 * «Ленин на броневике»: the monument of 1926 on Lenin Square in front of the Finland Station (sculptor
 * S. Evseev, architects V. Shchuko and V. Gelfreich), docs/style/landmarks.md §4.6, row `finlyandsky-station`:
 * a bronze Lenin, the right arm stretched out over the crowd, stands on the turret of a stylised armoured car of
 * granite, on the spot where he spoke on his return in April 1917.
 *
 * Real data: the OSM `memorial` node «Ленин на броневике» (planar 2212.82, 1670.04), 260 m south of the station
 * front, in the axis of the square that opens to the Neva. Estimates [E]: the sizes (the figure ≈ 4 m on a
 * pedestal ≈ 4 m, on a granite platform), the shape of the stylised car (a long block with a sloping bonnet,
 * stylised wheels, the round turret at the back), the facing (down the square to the river, 196°, the axis of
 * the station front), the dark grey granite.
 *
 * Local frame: origin = the OSM node at pavement level, +z = the way Lenin faces (azimuth 196).
 */

export const meta = {
  id: 'finlyandsky-lenin',
  name: 'Ленин на броневике',
  replaces: [],
  at: { e: 2212.82, n: 1670.04 },
  facing: 196,
  ground: 'curb',
  radius: 8,
  height: 8.8,
  clear: [{ x: 0, z: 0, r: 5.5, props: true }],
  flood: { color: '#FFF0DC', strength: 0.9 },
  studio: { detail: [0, 5.5, 0, 9, 160, 8] },
};

/** The platform (three steps), the car body, the bonnet, the turret, Lenin. */
const B = { w: 7.4, d: 9.6, step: 0.2, n: 3 };
const CAR = { w: 2.7, z0: -3.2, z1: 3.2, zb: 0.9, top: 3.1, nose: 1.9, wheel: 0.62 };
const TUR = { r: 1.15, h: 1.0, z: -1.2 };
const FIG = 3.9;

export function build(k, env) {
  const g = k.geo(env);
  const K = k.KIND;
  const granite = k.mat(K.polished, '#5E5953');
  const rough = k.mat(K.stone, '#6C665F', { pattern: k.PATTERN.ashlar, param: 40 });
  // the cast bronze: dark olive-brown patina, greener in the folds (as polished metal it read as a black cut-out)
  const bronze = k.M.statueBronze;
  g.flood(1);
  const y0 = B.step * B.n;
  // the stepped granite platform
  g.mat(rough);
  if (g.far) g.box({ w: B.w, d: B.d, h: y0, open: 'b' });
  else g.stylobate({ w: B.w, d: B.d, n: B.n, rise: B.step, run: 0.45 });
  // the car: the body, the sloping bonnet, the stylised wheels, the turret
  g.mat(granite);
  const len = CAR.zb - CAR.z0;
  g.box({ w: CAR.w, h: CAR.top - y0, d: len, y: y0, z: (CAR.z0 + CAR.zb) / 2, open: 'b' });
  g.box({ w: CAR.w, h: CAR.nose - y0, d: CAR.z1 - CAR.zb, y: y0, z: (CAR.zb + CAR.z1) / 2, open: 'bk' });
  g.wedge({ w: CAR.w, d: CAR.z1 - CAR.zb, h: CAR.top - CAR.nose, y: CAR.nose, z: (CAR.zb + CAR.z1) / 2, apex: 1, open: 'b' });
  if (!g.far) {
    for (const s of [-1, 1]) {
      if (g.near) for (const z of [CAR.z0 + 1.1, CAR.z1 - 1.0]) {
        g.push().at(s * (CAR.w / 2 + 0.02), y0 + CAR.wheel, z).rotZ(90);
        g.cyl({ r: CAR.wheel, h: 0.22, y: -0.11, sides: g.seg(14, 8) });
        g.pop();
      }
      // the armour plates: a band along each side
      if (g.near) g.box({ w: 0.06, h: 0.12, d: CAR.z1 - CAR.z0 - 0.4, x: s * (CAR.w / 2 + 0.03), y: CAR.top - 0.45, z: (CAR.z0 + CAR.z1) / 2 + 0.2 });
    }
    // the turret with its rim
    g.cyl({ r: TUR.r, h: TUR.h, y: CAR.top, z: TUR.z, sides: g.seg(18, 10) });
    if (g.near) g.torus({ R: TUR.r + 0.02, r: 0.06, y: CAR.top + TUR.h - 0.06, z: TUR.z, segments: 18, tube: 4 });
  } else g.box({ w: TUR.r * 1.8, h: TUR.h, d: TUR.r * 1.8, y: CAR.top, z: TUR.z });
  // Lenin: coat to the knees, the right arm stretched out forward and up, the left hand at the lapel, the left
  // foot forward on the rim of the turret
  g.mat(bronze);
  g.push().at(0, CAR.top + TUR.h, TUR.z + 0.15);
  if (g.far) g.box({ w: 0.9, h: FIG, d: 0.6 });
  // beyond the near level the figure is drawn at the far detail of the kit
  // (open coat, trousers and shoes, the bald head with the short beard; the walk-up detail level at near)
  else if (g.near) g.figure({ h: FIG, detail: 'high', seed: 26, robe: 'coat', coatLen: 0.36, hair: 'bald', beard: 'short', handR: 'open', pose: { base: 'stand', armR: [112, 22, 8], armL: { to: [0.05, 0.73, 0.11], pole: [0.7, -0.6, -0.2], hand: 'breast' }, legL: [16, 10, 4], lean: 7, look: -6 } });
  else g.withLod('far', () => g.figure({ h: FIG, robe: 'coat', pose: { base: 'stand', armR: [112, 22, 8], armL: [35, 25, 110], legL: [16, 10, 4], lean: 7, look: -6 } }));
  g.pop();
  return g;
}

export function collision(c) {
  c.box({ x: 0, z: 0, w: B.w, d: B.d, y0: 0, y1: B.step * B.n });
  c.box({ x: 0, z: (CAR.z0 + CAR.z1) / 2, w: CAR.w, d: CAR.z1 - CAR.z0, y0: 0, y1: CAR.top });
}
