/**
 * Памятник Николаю I (1856–1859; A. Montferrand, statue by P. Klodt, pedestal figures by R. Zaleman, reliefs by
 * N. Ramazanov [S:W]). Dossier: docs/style/landmarks.md §4.4.
 *
 * Local frame: origin = the mapped point of the monument on the square, +z = where the horse looks: the
 * cathedral (≈ 324°) [K]; +x = 54°.
 *
 * The horse stands on its two hind legs only, with no third support [S:W]: the famous feat of the casting. The
 * rider sits upright in Horse Guards uniform with a helmet. The elliptical pedestal in three tiers [S:W]: grey
 * Serdobol granite below (steps and socle), crimson Shoksha quartzite in the middle (with four bronze reliefs
 * and, on the diagonals, four seated bronze women: Strength, Wisdom, Justice, Faith), white marble above. 16.3 m
 * in all [K], the statue 6 m [S:W]. The tiers' heights and plan sizes are estimates fitted to that total and to
 * the railing mapped round the monument (a ring of 10.7 m radius). The reliefs are drawn as generic figure
 * friezes, not their real compositions; the order of the four virtues round the pedestal is not known here.
 * At the near level the horse is the extension's `fineHorse`; the mid and far levels use the kit's cheapest.
 */
import { fineRider } from '../../../world/landmark/ext/isaac-admiralty/index.js';

export const meta = {
  id: 'nicholas-monument',
  name: 'Памятник Николаю I',
  replaces: [],
  at: { e: -409.03, n: -770.96 },
  facing: 324,
  ground: 'curb',
  radius: 12,
  height: 16.3,
  clear: [{ x: 0.25, z: 0.55, r: 11.4, props: true, barriers: true }],
  flood: { color: '#FFE6C4', strength: 1.1 },
  studio: { detail: [0, 9, 3, 14, 30, 10] },
};

const RAIL = { x: 0.25, z: 0.55, r: 10.7 }; // the railing (OSM fence) round the monument
const KX = 0.78; // plan of the pedestal: x half-axis / z half-axis (the long axis runs with the horse)
const TOP = 10.3; // the top of the pedestal, under the hooves
const T1 = 2.4, T2 = 7.0; // grey up to T1, crimson up to T2, white marble up to TOP

/** An elliptical moulded tier: a lathe profile `[[rz, y], ...]` squeezed to the pedestal's plan. */
function tier(g, profile, kx = KX, segs = g.seg(48, 24, 10)) {
  g.push().scale(kx, 1, 1);
  g.lathe({ profile, segments: segs, crease: 40 });
  g.pop();
}

/**
 * A seated bronze woman at a corner of the pedestal, facing outwards (Zaleman's virtues, said to carry the
 * likenesses of the empress and the daughters): each her own attribute, headdress and turn of the head.
 */
function virtue(g, k, i) {
  const who = [
    // Strength: a helmet, a sword upright in the right hand, the left on a shield standing beside her
    { holdR: { type: 'sword', up: true }, holdL: 'shield', headdress: 'helmet', hair: 'bun', mantle: 'L', armR: [62, 30, 45], armL: [28, 50, 60], look: -12 },
    // Wisdom: a mirror held up in the right hand, a serpent coiled on the left arm, a diadem
    { holdR: 'mirror', holdL: 'serpent', headdress: 'diadem', hair: 'parted', mantle: 'R', armR: [70, 18, 95], armL: [22, 40, 70], look: 10 },
    // Justice: the scales raised in the left hand, a sword lowered in the right, a veil
    { holdL: 'scales', holdR: { type: 'sword', down: true }, headdress: 'veil', hair: 'parted', mantle: 'L', armR: [22, 30, 30], armL: [80, 25, 50], look: -8 },
    // Faith: a cross held against the shoulder, an open book on the knee, the head bowed
    { holdR: 'cross', holdL: { type: 'book', open: true }, headdress: 'veil', hair: 'bun', mantle: 'R', armR: [75, 15, 70], armL: [25, 30, 72], look: 6, bow: 16 },
  ][i];
  const { armR, armL, look, bow, ...dress } = who;
  g.figure({ h: 4.0, pose: { base: 'seated', armR, armL, bow: bow || 8, look }, female: true, robe: 'long', detail: 'high', seed: 31 + i * 7, ...dress });
}

/** One of the four reliefs, on a flat panel let into the crimson body (facing +z of the current frame). */
function reliefPanel(g, k, Q, rz, seed) {
  g.mat(Q.crimson);
  g.box({ w: 3.3, h: 2.5, d: 0.7, y: 3.15, z: rz - 0.3 });
  g.mat(Q.bronze).flood(1.2);
  g.relief({ w: 2.9, h: 2.0, x: 0, y: 3.4, z: rz + 0.05, figures: 7, seed, frame: 0.1, depth: 0.12 });
  g.flood(1);
}

/** An iron lamp standard with a crown of lanterns (four stand round the monument [K]). */
function lampStandard(g, M) {
  if (g.far) {
    g.mat(M.iron).flood(0.5);
    g.box({ w: 0.9, h: 0.9, d: 0.9 });
    g.box({ w: 0.25, h: 3.7, d: 0.25, y: 0.9 });
    g.mat(M.lamp);
    g.box({ w: 1.3, h: 0.4, d: 1.3, y: 4.0 });
    return;
  }
  g.push();
  g.mat(M.graniteGrey).flood(0.4);
  g.box({ w: 1.0, h: 0.9, d: 1.0 });
  g.box({ w: 1.12, h: 0.12, d: 1.12, y: 0.9 });
  g.mat(M.iron).flood(0.5);
  g.lathe({
    profile: [[0.28, 1.02], [0.24, 1.25], [0.16, 1.4], [0.14, 3.7], [0.2, 3.8], [0.12, 3.9], [0.11, 4.4], [0.16, 4.5], [0.06, 4.6]],
    segments: g.seg(12, 6, 4),
    capTop: true,
  });
  const lantern = (x, y, z, s) => {
    g.mat(M.lamp);
    g.lathe({ profile: [[0.11 * s, y], [0.19 * s, y + 0.38 * s], [0.17 * s, y + 0.46 * s]], x, z, sides: 6, capTop: true });
    g.mat(M.iron);
    g.lathe({ profile: [[0.22 * s, y + 0.46 * s], [0.07 * s, y + 0.62 * s], [0.02 * s, y + 0.74 * s]], x, z, sides: 6 });
  };
  for (let i = 0; i < 4; i++) {
    const a = ((i * 90 + 45) * Math.PI) / 180;
    const ex = Math.sin(a) * 0.62, ez = Math.cos(a) * 0.62;
    g.mat(M.iron);
    if (g.near) g.tube({ path: [[0, 3.85, 0], [ex * 0.5, 4.02, ez * 0.5], [ex, 3.98, ez]], r: 0.032, segments: g.seg(5, 4) });
    lantern(ex, 3.98, ez, 0.8);
  }
  lantern(0, 4.6, 0, 1.0);
  g.pop();
}

/** The cast-iron railing on a granite kerb round the lawn of the monument. */
function railing(g, M) {
  const n = g.near ? 40 : 20;
  g.push().at(RAIL.x, 0, RAIL.z);
  g.mat(M.graniteGrey).flood(0.4);
  g.lathe({ profile: [[RAIL.r - 0.25, 0.25], [RAIL.r + 0.25, 0.25], [RAIL.r + 0.25, 0]], segments: g.seg(72, 36, 16) });
  g.lathe({ profile: [[RAIL.r - 0.25, 0], [RAIL.r - 0.25, 0.25]], segments: g.seg(72, 36, 16) });
  if (g.far) {
    g.pop();
    return;
  }
  g.mat(M.iron).flood(0.5);
  g.torus({ R: RAIL.r, r: 0.03, y: 0.42, segments: g.seg(96, 40, 16), tube: g.seg(4, 3, 3) });
  g.torus({ R: RAIL.r, r: 0.03, y: 1.22, segments: g.seg(96, 40, 16), tube: g.seg(4, 3, 3) });
  const post = g.near
    ? g.part((p) => {
        p.mat(M.iron).flood(0.5);
        p.box({ w: 0.12, h: 1.3, d: 0.12, open: 'b' });
        p.lathe({ profile: [[0.09, 1.3], [0.1, 1.36], [0.03, 1.48]], sides: 6 });
      })
    : null;
  const picket = g.near
    ? g.part((p) => {
        p.mat(M.iron).flood(0.5);
        p.box({ w: 0.022, h: 1.08, d: 0.022, open: 'b' });
        p.lathe({ profile: [[0.04, 1.08], [0.01, 1.2]], sides: 4 });
      })
    : null;
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2;
    const x = Math.sin(a) * RAIL.r, z = Math.cos(a) * RAIL.r;
    if (g.near) g.put(post, x, 0.25, z, (a * 180) / Math.PI);
    else if (g.mid) g.box({ w: 0.1, h: 1.3, d: 0.1, x, y: 0.25, z, open: 'b' });
    if (g.near) {
      for (let j = 1; j < 8; j++) {
        const b = ((i + j / 8) / n) * Math.PI * 2;
        g.put(picket, Math.sin(b) * RAIL.r, 0.25, Math.cos(b) * RAIL.r, (b * 180) / Math.PI);
      }
    }
  }
  g.pop();
}

export function build(k, env) {
  const g = k.geo(env);
  const M = k.M;
  const Q = {
    grey: k.mat(k.KIND.polished, '#5C6064'),
    greyRough: k.mat(k.KIND.stone, '#5C6064', { pattern: k.PATTERN.ashlar, param: 55 }),
    // night (life.md §10.2): the dark crimson quartzite stays a deep red under the wash; at the full weight it
    // read as a bright saturated red, the white marble as a white block [E], tuned on the night pictures
    crimson: k.mat(k.KIND.polished, '#7A3B3F', { flood: 0.5 }),
    marble: k.mat(k.KIND.marble, '#E6E2D8', { flood: 0.85 }),
    // dark bronze with a brown-green patina: a dull patina material, so that the statue and the virtues read as
    // bronze, not as black cut-outs (near-black metal `#3A3830` did) [E]
    bronze: k.mat(k.KIND.patina, '#4C4939'),
  };

  /* the grey Serdobol granite: three steps and the socle */
  g.mat(Q.greyRough).flood(0.8);
  tier(g, [[6.6, 0], [6.6, 0.3], [6.25, 0.3], [6.25, 0.6], [5.9, 0.6], [5.9, 0.9], [5.5, 0.9]]);
  g.mat(Q.grey).flood(0.9);
  tier(g, [[5.5, 0.9], [5.5, 1.1], [5.35, 1.2], [5.3, 2.1], [5.45, 2.2], [5.5, T1], [4.4, T1]]);

  /* the crimson Shoksha quartzite: the body with the reliefs, and the plinths of the four virtues */
  g.mat(Q.crimson);
  tier(g, [[4.4, T1], [4.35, T1 + 0.25], [4.2, T1 + 0.4], [4.15, T1 + 0.55], [4.15, T2 - 0.6], [4.35, T2 - 0.35], [4.55, T2 - 0.12], [4.55, T2], [3.4, T2]]);
  // four reliefs: the square in December 1825 (front, to the cathedral), the cholera riot of 1831, the code of
  // laws of 1832, the railway bridge of 1851 [S:W]
  for (let s = 0; s < 4; s++) {
    g.push().rotY(s * 90);
    const rz = s % 2 ? 4.15 * KX : 4.15;
    reliefPanel(g, k, Q, rz, 18 + s * 7);
    g.pop();
  }
  // the virtues sit on the socle against the crimson body, on the diagonals
  for (let i = 0; i < 4; i++) {
    const deg = 45 + i * 90;
    const a = (deg * Math.PI) / 180;
    const r = 4.55;
    const x = Math.sin(a) * r * KX, z = Math.cos(a) * r;
    g.push().at(x, T1, z).rotY(deg);
    g.mat(Q.crimson);
    g.box({ w: 1.9, h: 0.5, d: 1.7, z: 0.1 });
    g.mat(Q.bronze).flood(1.4);
    g.push().at(0, 0.5 - 4.0 * 0.03, 0.15);
    if (g.far) g.box({ w: 1.2, h: 2.0, d: 1.0 });
    else if (g.mid) g.withLod('far', () => virtue(g, k, i));
    else virtue(g, k, i);
    g.pop();
    g.flood(1);
    g.pop();
  }

  /* the white marble: the upper oval with a bronze garland band, its cornice, the plinth of the statue */
  g.mat(Q.marble);
  tier(g, [[3.4, T2], [3.3, T2 + 0.25], [3.15, T2 + 0.4], [3.1, TOP - 1.15], [3.22, TOP - 0.95], [3.22, TOP - 0.85], [3.1, TOP - 0.8], [3.1, TOP - 0.55], [3.4, TOP - 0.35], [3.55, TOP - 0.12], [3.55, TOP], [0, TOP]], 0.66);
  if (!g.far) {
    g.mat(Q.bronze).flood(1.3);
    // a laurel garland round the oval
    g.push().scale(0.66, 1, 1);
    g.torus({ R: 3.16, r: 0.11, y: TOP - 1.6, segments: g.seg(64, 24), tube: g.seg(5, 3), lobes: g.near ? 48 : 0, lobeDepth: 0.04 });
    g.pop();
    // a bronze coat of arms on the front and the back
    for (const s of [0, 180]) {
      g.push().rotY(s).at(0, T2 + 1.3, 3.1);
      g.box({ w: 1.3, h: 1.5, d: 0.15 });
      if (g.near) g.eagle({ h: 1.2, heads: 2, crown: true });
      g.pop();
    }
  }

  /* the statue: the horse on its two hind legs only, the rider upright in a helmet */
  g.mat(Q.bronze).flood(1.7);
  g.push().at(0, TOP, -0.3);
  g.box({ w: 1.4, h: 0.12, d: 2.6, z: -0.7 });
  const H = 3.5;
  const statue = () =>
    fineRider(g, {
      h: H,
      pose: { pitch: 24, FL: [62, -105], FR: [40, -80], HL: [12, -18], HR: [2, -6], neck: 22 },
      // Horse Guards uniform: a tunic coat with a sash, the high helmet with the eagle crest, the sabre at the side
      rider: { pose: { base: 'ride', armR: [30, 25, 75], armL: [40, 20, 65], lean: -4 }, helmet: true, cloak: false, robe: 'coat', coatLen: 0.3, hair: 'short', detail: 'high', seed: 5, h: H * 1.12 },
    });
  if (g.mid) g.withLod('far', statue);
  else statue();
  g.pop();
  g.flood(1);

  /* the railing and the four lamp standards */
  railing(g, M);
  for (let i = 0; i < 4; i++) {
    const a = ((45 + i * 90) * Math.PI) / 180;
    g.push().at(Math.sin(a) * 8.9 + RAIL.x * 0.5, 0, Math.cos(a) * 8.9 + RAIL.z * 0.5);
    lampStandard(g, M);
    g.pop();
  }
  return g;
}

/** The pedestal and the railing are solid; the lamps are posts. */
export function collision(c) {
  const ring = (r, kx, n = 20) => {
    const pts = [];
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2;
      pts.push([Math.sin(a) * r * kx, Math.cos(a) * r]);
    }
    return pts;
  };
  c.ring(ring(6.6, KX), 0, T2);
  c.floor(ring(6.6, KX), T2);
  const rail = ring(RAIL.r, 1, 32).map(([x, z]) => [x + RAIL.x, z + RAIL.z]);
  c.ring(rail, 0, 1.5);
  for (let i = 0; i < 4; i++) {
    const a = ((45 + i * 90) * Math.PI) / 180;
    c.cylinder({ x: Math.sin(a) * 8.9 + RAIL.x * 0.5, z: Math.cos(a) * 8.9 + RAIL.z * 0.5, r: 0.55, y0: 0, y1: 4.6, n: 6 });
  }
}
