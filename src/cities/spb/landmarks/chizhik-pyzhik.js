/**
 * Чижик-Пыжик: the bronze siskin of R. Gabriadze (1994) on a stone ledge in the Fontanka embankment wall by the
 * 1st Engineer Bridge, where the Fontanka leaves the Moika. Dossier: docs/style/landmarks.md §4.5.
 *
 * Facts [S:O]: the bird is 0.11 m tall; the ledge is 0.3 m wide and set into the wall ≈ 2 m below the parapet.
 * Coins thrown from the parapet lie on the ledge (landing one brings luck). After photographs: the siskin lies almost level on
 * its belly, no legs to be seen, on a small turned bronze stand; the ledge is a dark grey console with a moulded front that
 * draws back to the wall. Sizes of the stand and the console are measured in the pictures against the height of the bird [E].
 *
 * Placement: the OSM node «Чижик-Пыжик» lies 0.3 m off the face of the wall at the head of the Fontanka (the
 * wall runs east–west there, the water is to the north), so the ledge projects from that wall face.
 *
 * Local frame: origin = on the line of the wall face, pavement level (ground 'curb'); facing 4.2: +z = out of the
 * wall over the water (azimuth 4.2°), +x = along the wall towards the east.
 * The parapet top is ≈ 1.0 above the pavement, so the ledge top is at y = −1.0.
 */
const LEDGE = { y: -1.0, w: 0.3, d: 0.3, h: 0.365 };
/** The turned bronze stand under the bird. */
const STAND = 0.12;
/** In the studio (no embankment there) the ledge would lie under the floor: the model is lifted onto a piece of
 * the wall, from the floor up to the parapet top. */
const STUDIO_LIFT = 2.5;

export const meta = {
  id: 'chizhik-pyzhik',
  name: 'Чижик-Пыжик',
  replaces: [],
  at: { e: 1240.61, n: 296.96 },
  facing: 4.2,
  ground: 'curb',
  radius: 1.5,
  height: 0.6,
  clear: [{ x: 0, z: 0.3, r: 0.6, props: ['artwork'] }],
  // the studio lifts the model by STUDIO_LIFT onto a piece of the wall (see `build`)
  studio: { detail: [0, 1.6, 0.15, 0.5, 20, 12] },
};

/** One skin over rings `[y, z, half width, half depth]` that follow a curved spine in the plane x = `x0` (shifted by `dx` per ring). */
function skin(g, rings, seg, x0 = 0) {
  const n = rings.length, P = rings.map(([y, z, a, b, dx = 0], i) => {
    const p = rings[Math.max(0, i - 1)], q = rings[Math.min(n - 1, i + 1)], ty = q[0] - p[0], tz = q[1] - p[1], l = Math.hypot(ty, tz) || 1;
    return Array.from({ length: seg }, (_, j) => { const t = (j / seg) * Math.PI * 2, c = Math.cos(t) * a, s = Math.sin(t) * b; return [x0 + dx + c, y - (tz / l) * s, z + (ty / l) * s]; });
  });
  const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], first = g.nv;
  for (let i = 0; i < n; i++) for (let j = 0; j < seg; j++) {
    const u = sub(P[i][(j + 1) % seg], P[i][(j + seg - 1) % seg]), v = sub(P[Math.min(n - 1, i + 1)][j], P[Math.max(0, i - 1)][j]);
    const m = [u[2] * v[1] - u[1] * v[2], u[0] * v[2] - u[2] * v[0], u[1] * v[0] - u[0] * v[1]], l = Math.hypot(...m), o = l > 1e-12 ? m.map((e) => e / l) : [0, 1, 0];
    g.vert(...P[i][j], ...o);
  }
  for (let i = 0; i + 1 < n; i++) for (let j = 0; j < seg; j++) {
    const a = first + i * seg + j, b = first + i * seg + ((j + 1) % seg);
    g.tri(a, a + seg, b);
    g.tri(b, a + seg, b + seg);
  }
}

/** The turned bronze stand, a little baluster: a round foot, a narrow neck with a ring, a cup with a boss the bird lies on. */
function stand(g) {
  g.lathe({
    profile: g.near ? [[0.039, 0], [0.0395, 0.016], [0.0375, 0.023], [0.0335, 0.0265], [0.032, 0.034], [0.025, 0.042], [0.0195, 0.047], [0.0185, 0.051], [0.0232, 0.0545], [0.0232, 0.0585], [0.0195, 0.062], [0.0228, 0.068], [0.0305, 0.078], [0.035, 0.09], [0.0356, 0.1], [0.0374, 0.104], [0.0374, 0.11], [0.034, 0.112], [0.024, 0.1125], [0.0225, 0.124], [0.017, 0.131], [0, 0.132]]
      : [[0.039, 0], [0.037, 0.024], [0.019, 0.05], [0.034, 0.088], [0.037, 0.11], [0.022, 0.114], [0.016, 0.13], [0, 0.131]],
    segments: g.near ? 28 : 8, crease: 32,
  });
}

/** The siskin, 0.11 m tall and 0.17 m from beak to tail: a plump body lying almost level, a round head on hardly any neck, the wings folded along the flanks, a flat notched tail
 * that points back at the wall and a little down. y = 0 the top of the stand, +z = the beak, out over the water. The mid level is the same bird with few sides: the ledge is so
 * small on screen that its near level ends some four metres away, on the bridge beside it. */
function siskin(g, k) {
  const bronze = k.mat(k.KIND.bronze, '#4E4231'), wing = k.mat(k.KIND.bronze, '#3F3628'), rubbed = k.mat(k.KIND.bronze, '#66543A'); // the head a little brighter: it catches coins and hands
  const N = g.near, seg = N ? 28 : 7;
  g.push().rotY(-8);
  g.mat(bronze);
  skin(g, [[0.0335, -0.06, 0.004, 0.003], [0.034, -0.053, 0.0115, 0.0085], [0.0345, -0.043, 0.018, 0.0145], [0.035, -0.029, 0.0245, 0.0222], [0.0355, -0.012, 0.0292, 0.0282], [0.038, 0.006, 0.0308, 0.0312], [0.0435, 0.0215, 0.0286, 0.03], [0.0525, 0.0335, 0.024, 0.0252], [0.0625, 0.0405, 0.0196, 0.0208], [0.0715, 0.043, 0.0178, 0.0188]], seg);
  g.mat(wing);
  // the tail: two halves side by side with a notch at the end
  for (const s of [-1, 1]) skin(g, [[0.0345, -0.046, 0.0085, 0.0055, 0], [0.0305, -0.065, 0.0078, 0.0034, s * 0.0026], [0.026, -0.0835, 0.0086, 0.0023, s * 0.0052], [0.0252, -0.087, 0.0004, 0.0004, s * 0.0066]], N ? 10 : 4, s * 0.0062);
  // the wings: from the shoulder along the flank, the tips meeting over the root of the tail
  for (const s of [-1, 1]) skin(g, [[0.0475, 0.0265, 0.0008, 0.0015, -s * 0.0055], [0.0475, 0.0195, 0.0056, 0.0118, -s * 0.0024], [0.0462, 0.003, 0.0056, 0.0162, -s * 0.0002], [0.0438, -0.015, 0.0052, 0.0146, -s * 0.0024], [0.041, -0.033, 0.0046, 0.0102, -s * 0.0086], [0.0385, -0.051, 0.0036, 0.0056, -s * 0.0164], [0.0368, -0.064, 0.0006, 0.0008, -s * 0.0212]], N ? 16 : 5, s * 0.0288);
  g.mat(rubbed);
  skin(g, [[0.069, 0.0424, 0.0172, 0.0182], [0.0775, 0.044, 0.0208, 0.0225], [0.087, 0.0445, 0.0224, 0.0245], [0.096, 0.0437, 0.0204, 0.0225], [0.104, 0.0418, 0.0142, 0.0157], [0.1085, 0.0402, 0.007, 0.0076], [0.11, 0.0395, 0.0004, 0.0004]], seg);
  g.push().at(0, 0.0842, 0.066).aim(0, -0.16, 1);
  g.lathe({ profile: [[0.0085, -0.003], [0.0058, 0.0025], [0.003, 0.0085], [0, 0.0145]], segments: N ? 10 : 4 });
  g.pop();
  g.mat(wing);
  if (N) for (const s of [-1, 1]) g.ball({ r: 0.0027, x: s * 0.0168, y: 0.0915, z: 0.0598, segments: 7, rings: 5 });
  g.pop();
}

/** The console: an upright face under the top, a step, a hollow that sweeps back to the wall, a slanting foot. */
function ledge(g) {
  const near = [[0.296, 0], [0.303, -0.006], [0.306, -0.09], [0.266, -0.094], [0.262, -0.112], [0.238, -0.12], [0.22, -0.137], [0.209, -0.16], [0.203, -0.19], [0.194, -0.218], [0.178, -0.243], [0.155, -0.259], [0.13, -0.266], [0.104, -0.272], [0.134, -0.365]];
  const pts = g.near ? near : [near[1], near[2], near[4], near[8], near[13], near[14]];
  // drawn in the plane (−z, y) and turned, so that it runs along the wall
  g.push().at(0, LEDGE.y, 0).rotY(90);
  g.extrude({ pts: [[0.05, 0], ...pts.map(([z, y]) => [-z, y]), [0.05, -LEDGE.h]], z0: -LEDGE.w / 2, z1: LEDGE.w / 2 });
  g.pop();
}

export function build(k, env) {
  const g = k.geo(env);
  const granite = k.mat(k.KIND.stone, '#64646A');
  const coin = k.mat(k.KIND.gold, '#B9A66A');
  const silver = k.mat(k.KIND.bronze, '#8D8C86');
  if (env.studio) {
    g.push().at(0, STUDIO_LIFT, 0);
    g.mat(k.mat(k.KIND.stone, '#A8938B', { pattern: k.PATTERN.ashlar, param: 40 }));
    g.box({ w: 2.0, h: STUDIO_LIFT + 1.0, d: 0.6, y: -STUDIO_LIFT, z: -0.3 });
  }
  g.mat(granite);
  if (g.far) {
    g.box({ w: LEDGE.w, h: LEDGE.h, d: LEDGE.d + 0.05, y: LEDGE.y - LEDGE.h, z: (LEDGE.d - 0.05) / 2 });
    g.mat(k.mat(k.KIND.bronze, '#4E4231'));
    g.box({ w: 0.06, h: STAND + 0.1, d: 0.1, y: LEDGE.y, z: 0.16 });
    if (env.studio) g.pop();
    return g;
  }
  ledge(g);
  g.push().at(0, LEDGE.y, 0.15);
  g.mat(k.mat(k.KIND.bronze, '#5A5240'));
  stand(g);
  g.at(0, STAND, 0);
  siskin(g, k);
  g.pop();
  if (!g.near) {
    if (env.studio) g.pop();
    return g;
  }
  // coins that stayed on the ledge (fixed, seeded by hand)
  const COINS = [[-0.105, 0.2, 0.011, 0], [-0.07, 0.262, 0.012, 0], [0.012, 0.248, 0.0095, 0], [0.088, 0.172, 0.0125, 1], [0.062, 0.232, 0.0115, 1], [-0.09, 0.06, 0.012, 1], [-0.045, 0.045, 0.0105, 0], [0.098, 0.075, 0.01, 0]];
  for (const [x, z, r, gold] of COINS) {
    g.mat(gold ? coin : silver);
    g.cyl({ r, h: 0.0018, x, y: LEDGE.y, z, sides: 8 });
  }
  if (env.studio) g.pop();
  return g;
}

export function collision(c) {
  c.box({ x: 0, z: LEDGE.d / 2, w: LEDGE.w, d: LEDGE.d, y0: LEDGE.y - LEDGE.h, y1: LEDGE.y + STAND + 0.11 });
}
