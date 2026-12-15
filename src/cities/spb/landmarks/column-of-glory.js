/**
 * Колонна Славы (Column of Glory), D. Grimm, 1886; taken down 1929–1930, rebuilt 2001–2005 and reopened on
 * 1 October 2005 [S:W]. It stands on Izmailovsky Prospekt in front of the altar end of Trinity Cathedral (model
 * `trinity`). Dossier: docs/style/landmarks.md §3.21 ("Column of Glory").
 *
 * Local frame: origin = the mapped memorial node (59.91647, 30.30709 [M]), +z = azimuth 89.5°: the Victory faces
 * the prospekt and the visitor coming from it, her back to the cathedral.
 *
 * Height 28.76 m in all, pedestal 5.33 m, statue 4.6 m [S: several sources agree]. Between them the column: a
 * bronze Attic base, a shaft faced with captured Turkish cannon barrels standing upright in five tiers (each tier a
 * ring of barrels, bound by laurel bands), a Corinthian capital and a round pedestal for the statue. The number of
 * barrels is not settled (104 to 140 in print): five rings of 21 [E], and no count is shown to the player. The
 * Victory is winged, holding out a laurel wreath. Pedestal grey granite; the column and the statue dark
 * green-bronze `#3F5A4C`.
 */

export const meta = {
  id: 'column-of-glory',
  name: 'Колонна Славы',
  replaces: [],
  at: { e: -484.03, n: -2511.5 },
  facing: 89.5,
  ground: 'curb',
  radius: 8,
  height: 28.76,
  clear: [{ r: 5.5, props: true, barriers: false }],
  // a tight warm spot on the statue, the column washed from below
  flood: { color: '#FFE8C8', strength: 1.1 },
  studio: { detail: [0, 24, 0, 9, 25, 6] },
};

const PED = 5.33, TOTAL = 28.76, STATUE = 4.6;
const TIERS = 5, PER = 21;

export function build(k, env) {
  const g = k.geo(env);
  const K = k.KIND;
  const bronze = k.mat(K.patina, '#3F5A4C');
  const bronzeDark = k.mat(K.bronze, '#34443B');
  const granite = k.M.graniteGrey;
  const graniteRough = k.M.graniteGreyRough;
  const R2 = Math.SQRT2;
  g.flood(1);

  /* -------------------------------------------------------------- steps and the pedestal */
  g.mat(graniteRough);
  g.box({ w: 7.6, d: 7.6, h: 0.3, open: 'b' });
  g.box({ w: 6.9, d: 6.9, h: 0.3, y: 0.3, open: 'b' });
  g.mat(granite);
  // plinth, die, cornice (a square moulding drawn as a 4-sided lathe)
  const sq = (prof, y = 0) => g.lathe({ profile: prof.map(([a, h]) => [a * R2, h + y]), sides: 4, start: 45, crease: 20 });
  sq([[3.0, 0.6], [3.0, 1.25], [2.75, 1.45], [2.55, 1.55]]);
  g.box({ w: 5.1, d: 5.1, h: 2.9, y: 1.5, open: 'b' });
  sq([[2.55, 4.4], [2.75, 4.55], [2.9, 4.85], [2.9, 5.0], [2.6, 5.1], [2.35, 5.33]]);
  if (!g.far) {
    // bronze plaques with inscriptions on the four faces of the die, laurel wreaths over them
    g.mat(bronzeDark).flood(0.9);
    for (let s = 0; s < 4; s++) {
      g.push().rotY(s * 90);
      g.box({ w: 2.6, h: 1.6, d: 0.05, y: 2.0, z: 2.57 });
      g.box({ w: 2.8, h: 0.08, d: 0.08, y: 1.98, z: 2.58 });
      g.box({ w: 2.8, h: 0.08, d: 0.08, y: 3.58, z: 2.58 });
      g.push().at(0, 4.0, 2.6);
      g.wreath({ r: 0.3, thick: 0.06 });
      g.pop();
      g.pop();
    }
    g.flood(1);
    // four cannon on the corners of the step, muzzles out
    g.mat(bronze);
    for (let s = 0; s < 4; s++) {
      g.push().rotY(s * 90 + 45).at(0, 0.6, 4.3).rotX(84);
      g.lathe({ profile: [[0.16, 0], [0.2, 0.05], [0.18, 0.3], [0.16, 1.4], [0.13, 2.1], [0.15, 2.15], [0.15, 2.22], [0, 2.24]], segments: g.seg(10, 6) });
      g.ball({ r: 0.12, y: -0.05, segments: 6, rings: 4 });
      g.pop();
    }
  }

  /* -------------------------------------------------------------- the column */
  const top = TOTAL - STATUE; // 24.16: the foot of the statue
  const r0 = 1.06; // radius of the ring of barrels
  g.mat(bronze);
  const yb = PED;
  // square plinth and Attic base
  g.box({ w: 2.9, d: 2.9, h: 0.38, y: yb, open: 'b' });
  g.lathe({ profile: [[1.42, yb + 0.38], [1.48, yb + 0.55], [1.38, yb + 0.72], [1.25, yb + 0.8], [1.22, yb + 0.95], [1.3, yb + 1.02], [1.25, yb + 1.15], [r0 + 0.08, yb + 1.25]], segments: g.seg(28, 14, 8), crease: 50 });
  const y0 = yb + 1.25;
  const capH = 1.9, capY = top - 1.0 - capH; // capital, then the round pedestal of the statue (1.0)
  const shaft = capY - y0;
  const band = 0.34;
  const th = (shaft - band * (TIERS + 1)) / TIERS; // height of one tier of barrels
  // the core of the shaft behind the barrels
  g.mat(bronzeDark);
  g.lathe({ profile: [[r0 - 0.12, y0], [r0 * 0.9 - 0.12, capY]], segments: g.seg(20, 10, 6) });
  g.mat(bronze);
  if (g.far) {
    g.mat(k.withPattern(bronze, k.PATTERN.flutes, PER));
    g.lathe({ profile: [[r0 + 0.08, y0], [r0 * 0.9 + 0.08, capY]], segments: 10 });
    g.mat(bronze);
  } else if (g.mid) {
    // the tiers of barrels as fluted drums, the laurel bands as rings
    const flutes = k.withPattern(bronze, k.PATTERN.flutes, PER);
    for (let t = 0; t < TIERS; t++) {
      const yt = y0 + band + t * (th + band);
      const tp = (y) => 1 - (0.1 * (y - y0)) / shaft;
      g.mat(flutes);
      g.lathe({ profile: [[(r0 + 0.12) * tp(yt), yt], [(r0 + 0.14) * tp(yt + th * 0.45), yt + th * 0.45], [(r0 + 0.08) * tp(yt + th), yt + th]], segments: 12 });
    }
    g.mat(bronze);
    for (let t = 0; t <= TIERS; t++) {
      const yt = y0 + t * (th + band);
      const rr = (r0 + 0.3) * (1 - (0.1 * (yt + band / 2 - y0)) / shaft);
      g.lathe({ profile: [[rr - 0.1, yt], [rr, yt + band * 0.5], [rr - 0.1, yt + band]], segments: 12 });
    }
  } else {
    // one barrel, muzzle up: cascabel ring at the foot, reinforce, trunnion band, chase, muzzle swell
    const barrel = g.part((p) => {
      p.lathe({
        profile: [[0.1, 0], [0.17, 0.04], [0.18, 0.12], [0.16, 0.2], [0.17, 0.26], [0.16, th * 0.42], [0.175, th * 0.45], [0.15, th * 0.48], [0.13, th * 0.86], [0.15, th * 0.9], [0.155, th * 0.97], [0.12, th]],
        segments: g.near ? 8 : 5,
        capTop: true,
      });
    });
    for (let t = 0; t < TIERS; t++) {
      const yt = y0 + band + t * (th + band);
      const taper = 1 - (0.1 * (yt + th / 2 - y0)) / shaft;
      const rr = r0 * taper;
      for (let i = 0; i < PER; i++) {
        const a = ((i + (t % 2) * 0.5) / PER) * 2 * Math.PI;
        g.put(barrel, rr * Math.sin(a), yt, rr * Math.cos(a), 0, taper);
      }
    }
    // laurel bands between the tiers
    for (let t = 0; t <= TIERS; t++) {
      const yt = y0 + t * (th + band);
      const rr = (r0 + 0.12) * (1 - (0.1 * (yt + band / 2 - y0)) / shaft);
      g.push().at(0, yt + band / 2, 0);
      g.torus({ R: rr, r: band * 0.5, segments: g.seg(28, 14), tube: g.seg(6, 4), lobes: g.near ? 36 : 0, lobeDepth: 0.15 });
      g.pop();
    }
  }
  // the Corinthian capital: drawn by the kit on a column of the same top diameter, keeping only the capital
  const dTop = 2 * r0 * 0.9 + 0.2;
  g.push().at(0, capY - 0.02, 0);
  g.withLod(g.near ? 'near' : 'mid', () => {
    g.column({ order: 'corinthian', h: capH + 0.4, d: dTop / 0.85, base: false, y: -0.4 });
  });
  g.pop();
  // the round pedestal of the statue on the abacus
  g.lathe({ profile: [[1.0, top - 1.0], [1.05, top - 0.9], [0.92, top - 0.8], [0.88, top - 0.25], [0.98, top - 0.15], [1.0, top - 0.05], [0.9, top]], segments: g.seg(20, 10, 6), crease: 40 });
  g.face(k.arcPath({ r: 0.9, n: g.seg(20, 10, 6) }).map((p) => [p[0], top, p[1]]));

  /* -------------------------------------------------------------- the Victory */
  g.mat(bronze).flood(1.6);
  g.push().at(0, top, 0);
  g.withLod(g.far ? 'far' : 'mid', () => {
    g.figure({ h: STATUE * 0.78, female: true, robe: 'long', pose: { base: 'victory', armR: [80, 25, 15], armL: [20, 25, 30] }, wings: { span: 0.62, raise: 40, sweep: 25 }, holdR: 'wreath' });
  });
  g.pop();
  g.flood(1);
  return g;
}

/** The steps, the pedestal and the column. */
export function collision(c) {
  c.box({ x: 0, z: 0, w: 7.6, d: 7.6, deg: 0, y0: 0, y1: 0.3, top: true });
  c.box({ x: 0, z: 0, w: 6.9, d: 6.9, deg: 0, y0: 0, y1: 0.6, top: true });
  c.box({ x: 0, z: 0, w: 6.0, d: 6.0, deg: 0, y0: 0.6, y1: PED, top: true });
  c.cylinder({ x: 0, z: 0, r: 1.4, n: 12, y0: PED, y1: TOTAL - STATUE });
}
