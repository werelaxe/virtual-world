/**
 * Чижик-Пыжик: the bronze siskin of R. Gabriadze (1994) on a stone ledge in the Fontanka embankment wall by the
 * 1st Engineer Bridge, where the Fontanka leaves the Moika. Dossier: docs/style/landmarks.md §4.5.
 *
 * Facts [S:O]: the bird is 0.11 m tall; the ledge is 0.3 m wide and set into the wall ≈ 2 m below the parapet.
 * Coins thrown from the parapet lie on the ledge (landing one brings luck). Ledge length and the coins [E].
 *
 * Placement: the OSM node «Чижик-Пыжик» lies 0.3 m off the face of the wall at the head of the Fontanka (the
 * wall runs east–west there, the water is to the north), so the ledge projects from that wall face.
 *
 * Local frame: origin = on the line of the wall face, pavement level (ground 'curb'); facing 4.2: +z = out of the
 * wall over the water (azimuth 4.2°), +x = along the wall towards the east.
 * The parapet top is ≈ 1.0 above the pavement, so the ledge top is at y = −1.0.
 */
const LEDGE = { y: -1.0, w: 0.5, d: 0.3, h: 0.14 };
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
  height: 0.2,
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

/** The siskin, 0.11 m tall, on a small bronze plate, looking out over the water, slightly turned: one plump body from the tail to the crown, the wings laid along it.
 * The mid level is the same bird with few sides: the ledge is so small on screen that its near level ends some four metres away, on the bridge beside it. */
function siskin(g, k) {
  const bronze = k.mat(k.KIND.bronze, '#4E4231'), wing = k.mat(k.KIND.bronze, '#3F3628'), rubbed = k.mat(k.KIND.bronze, '#715B37'); // the head a little brighter: it catches coins and hands
  const N = g.near, seg = N ? 28 : 7;
  g.push().rotY(-20);
  g.mat(bronze);
  g.cyl({ r: 0.021, h: 0.003, sides: N ? 20 : 6 });
  for (const s of [-1, 1]) {
    g.capsule([s * 0.0085, 0.002, 0.004], [s * 0.008, 0.026, -0.003], 0.0022, 0.0034, { segments: N ? 7 : 3 });
    if (N) for (const [x, z] of [[s * 0.003, 0.013], [s * 0.009, 0.015], [s * 0.014, 0.012], [s * 0.009, -0.006]]) g.capsule([s * 0.0085, 0.0042, 0.004], [x, 0.0036, z], 0.002, 0.0011, { segments: 4 });
  }
  skin(g, [[0.026, -0.036, 0.004, 0.0025], [0.031, -0.028, 0.011, 0.0085], [0.04, -0.017, 0.018, 0.0165], [0.051, -0.006, 0.0222, 0.0215], [0.063, 0.002, 0.0212, 0.0202], [0.073, 0.0055, 0.0168, 0.0162], [0.08, 0.0072, 0.0146, 0.0152]], seg);
  // the tail: two narrow halves with a notch between them
  g.mat(wing);
  for (const s of [-1, 1]) skin(g, [[0.034, -0.026, 0.0045, 0.002, 0], [0.018, -0.044, 0.0048, 0.0016, s * 0.002], [0.006, -0.057, 0.0038, 0.0011, s * 0.0036], [0.005, -0.058, 0.0004, 0.0004, s * 0.0042]], N ? 8 : 3, s * 0.0036);
  // the wings: pointed, from the shoulder down along the flank to the root of the tail
  for (const s of [-1, 1]) skin(g, [[0.071, 0.004, 0.001, 0.002, -s * 0.0025], [0.066, 0.001, 0.0046, 0.0105, 0], [0.056, -0.008, 0.0052, 0.0135, s * 0.0022], [0.045, -0.02, 0.0046, 0.0112, -s * 0.0015], [0.034, -0.032, 0.0034, 0.0068, -s * 0.0075], [0.024, -0.044, 0.0008, 0.001, -s * 0.0125]], N ? 16 : 4, s * 0.0185);
  g.mat(rubbed);
  skin(g, [[0.078, 0.0068, 0.0146, 0.0152], [0.084, 0.0085, 0.0152, 0.0165], [0.091, 0.0098, 0.0154, 0.017], [0.099, 0.0098, 0.0132, 0.0148], [0.106, 0.0085, 0.0085, 0.0095], [0.11, 0.0072, 0.0004, 0.0004]], seg);
  g.push().at(0, 0.0915, 0.0245).aim(0, -0.12, 1);
  g.lathe({ profile: [[0.0062, -0.002], [0.0046, 0.003], [0.0024, 0.0085], [0, 0.0135]], segments: N ? 10 : 4 });
  g.pop();
  g.mat(wing);
  if (N) for (const s of [-1, 1]) g.ball({ r: 0.0021, x: s * 0.0118, y: 0.096, z: 0.0185, segments: 6, rings: 4 });
  g.pop();
}

export function build(k, env) {
  const g = k.geo(env);
  const granite = k.mat(k.KIND.stone, '#8F7F78');
  const coin = k.mat(k.KIND.gold, '#B9A66A');
  const silver = k.mat(k.KIND.bronze, '#8D8C86');
  if (env.studio) {
    g.push().at(0, STUDIO_LIFT, 0);
    g.mat(k.mat(k.KIND.stone, '#A8938B', { pattern: k.PATTERN.ashlar, param: 40 }));
    g.box({ w: 2.0, h: STUDIO_LIFT + 1.0, d: 0.6, y: -STUDIO_LIFT, z: -0.3 });
  }
  // the ledge: a granite block let into the wall, its front edge chamfered
  g.mat(granite);
  g.box({ w: LEDGE.w, h: LEDGE.h, d: LEDGE.d + 0.05, y: LEDGE.y - LEDGE.h, z: (LEDGE.d - 0.05) / 2 });
  if (g.far) {
    if (env.studio) g.pop();
    return g;
  }
  g.push().at(0, LEDGE.y, 0.15);
  siskin(g, k);
  g.pop();
  if (!g.near) {
    if (env.studio) g.pop();
    return g;
  }
  // coins that stayed on the ledge (fixed, seeded by hand)
  const COINS = [[-0.17, 0.08, 0.011, 1], [-0.12, 0.21, 0.012, 0], [0.13, 0.06, 0.01, 0], [0.19, 0.19, 0.011, 1], [0.08, 0.24, 0.0095, 0], [-0.2, 0.25, 0.01, 0]];
  for (const [x, z, r, gold] of COINS) {
    g.mat(gold ? coin : silver);
    g.cyl({ r, h: 0.0018, x, y: LEDGE.y, z, sides: 8 });
  }
  if (env.studio) g.pop();
  return g;
}

export function collision(c) {
  c.box({ x: 0, z: LEDGE.d / 2, w: LEDGE.w, d: LEDGE.d, y0: LEDGE.y - LEDGE.h, y1: LEDGE.y + 0.12 });
}
