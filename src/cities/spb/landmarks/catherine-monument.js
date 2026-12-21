/**
 * Памятник Екатерине II in the garden of Ostrovsky Square (1873; M. Mikeshin, M. Chizhov, A. Opekushin). Dossier:
 * docs/style/landmarks.md §4.3 (row `catherine-monument`); [S: ru.wikipedia «Памятник Екатерине II
 * (Санкт-Петербург)»; photos of the monument, Commons «Ploschad_Ostrovskogo_2010_3069…3071»]:
 * - a round stepped base ⌀ ≈ 13.8 m [M]; a dark granite drum with a bronze plaque on the front; a grey cornice
 *   that makes the ledge for the courtiers' feet, a round step behind it they sit on; the bell of dark granite
 *   drawing in above them, with bronze garlands and a cartouche, the bronze cornice under the empress;
 * - the empress, 4.35 m [S:W], in a long gown with the ermine mantle falling round her onto the cornice, the
 *   sceptre in her right hand, the laurel wreath in her left, the sash and star of St Andrew; the crown lies at her
 *   feet on a cushion (not on her head) [S:W];
 * - round the pedestal the nine courtiers of her reign, ≈ 3 m [K], in 18th-century coats, waistcoats and wigs,
 *   most of them SEATED on the ledge, close round the bell [S: photos]: facing Nevsky Rumyantsev (seated),
 *   Potemkin (seated, in the middle), Suvorov (standing, the sword); then Derzhavin (standing, a paper in his
 *   hand) and Dashkova (seated, a wide gown); Bezborodko (seated, a paper) and Betskoy (seated, a cane); Chichagov
 *   (standing) and Orlov (seated) [E: the last two poses];
 * ≈ 15 m in all [K]. Dark green-brown bronze. Sizes from the photos against the total and the empress [E].
 *
 * Local frame: origin = the OSM memorial node (planar 1181.74, −631.19) on the garden ground; +z = 13° (towards
 * Nevsky, where the empress looks). The generic memorial prop on the node is cleared; the park lamps and benches
 * of the garden (≈ 20 m out) are left to their systems.
 */
import { statue, baton } from '../../../world/landmark/ext/monuments/figures.js';

export const meta = {
  id: 'catherine-monument',
  name: 'Памятник Екатерине II',
  replaces: [],
  at: { e: 1181.74, n: -631.19 },
  facing: 13,
  ground: 'curb',
  radius: 8,
  height: 15.2,
  clear: [{ x: 0, z: 0, r: 7.2, props: true, barriers: true }],
  flood: { color: '#FFE6C8', strength: 0.85 },
  studio: { detail: [0, 6.5, 2, 10, 25, 8] },
};

const DEG = Math.PI / 180;
const TAU = Math.PI * 2;
const STEPS = [[6.9, 0.25], [6.4, 0.5], [5.9, 0.75]]; // radius, top
const DRUM = { r: 3.9, y0: 0.75, y1: 5.0 };
const LEDGE = { r: 4.25, y: 5.4 }; // the courtiers' feet
const COURTIER_H = 3.4;
const SINK = 0.205 * COURTIER_H; // a seated kit figure's feet lie this far above its origin
const SEAT = { r: 3.45, y: LEDGE.y + (0.445 - 0.205) * COURTIER_H }; // the round step they sit on
const BELL = { y0: SEAT.y, y1: 10.65 };
const EMPRESS_H = 4.35;
const R_SIT = 3.0; // radius of a seated courtier's hips
const R_STAND = 3.65; // radius of a standing courtier's feet

/**
 * The nine courtiers: angle round the pedestal (degrees from the front towards +x, i.e. towards the empress's
 * left), who, seated or standing, and how.
 */
const COURTIERS = [
  { a: -36, who: 'Румянцев', sit: true, cloak: true, look: 18, armR: [28, 22, 64], armL: [18, 40, 58], baton: 'R' },
  { a: 0, who: 'Потёмкин', sit: true, cloak: true, look: -8, armR: [36, 18, 84], armL: [22, 44, 66], legL: [74, 70, 16] },
  { a: 36, who: 'Суворов', cloak: true, look: -16, armR: [46, 34, 24], armL: [10, 30, 26], legL: [14, 16, 7], sword: true, boots: true },
  { a: 76, who: 'Державин', look: -18, armR: [18, 24, 40], armL: [52, 26, 96], legR: [10, 12, 5], paper: 'R' },
  { a: 108, who: 'Дашкова', sit: true, lady: true, look: -12, armR: { to: [0.0, 0.6, 0.2] }, armL: { to: [0.04, 0.6, 0.2] } },
  { a: 160, who: 'Безбородко', sit: true, look: 10, armR: [26, 22, 70], armL: [44, 22, 92], paper: 'L' },
  { a: 200, who: 'Бецкой', sit: true, look: -6, armR: [34, 14, 46], armL: [20, 40, 64], cane: true },
  { a: 246, who: 'Чичагов', look: 12, armR: [10, 20, 18], armL: [38, 44, 88], legL: [10, 12, 6], boots: true },
  { a: 282, who: 'Орлов', sit: true, cloak: true, look: 14, armR: [30, 20, 70], armL: [26, 30, 80] },
];

function materials(k) {
  const K = k.KIND;
  return {
    // night (life.md §10.2): the floodlights wash the granite out to white at full weight; about half keeps the
    // dark drum and bell dark under them and the bronze in front of them reads [E, tuned on the night picture]
    grey: k.mat(K.stone, '#8F8B86', { pattern: k.PATTERN.ashlar, param: 40, flood: 0.5 }),
    greyPol: k.mat(K.polished, '#9A958F', { flood: 0.45 }),
    drum: k.mat(K.polished, '#56514C', { flood: 0.55 }),
    // the bell: dark granite (it reads near the bronze in the photos, not salmon)
    red: k.mat(K.stone, '#51484A', { flood: 0.6 }),
    bronze: k.mat(K.patina, '#433F33'),
    bronzeLight: k.mat(K.bronze, '#5C5644'),
  };
}

/** A circle of `n` points of radius `r` in kit order. */
function circle(r, n) {
  const pts = [];
  for (let i = 0; i < n; i++) {
    const a = (-i / n) * Math.PI * 2;
    pts.push([r * Math.sin(a), r * Math.cos(a)]);
  }
  return pts;
}

/** The granite base, drum, ledge and the red bell with its bronze cornice. */
function pedestal(g, M) {
  const seg = g.seg(48, 24, 12);
  g.mat(M.grey);
  let y = 0;
  for (const [r, top] of STEPS) {
    g.cyl({ r, h: top - y, y, segments: seg });
    y = top;
  }
  // the drum: a base moulding, the dark shaft, the grey cornice that makes the courtiers' ledge
  g.mat(M.greyPol);
  g.lathe({ profile: [[DRUM.r + 0.25, DRUM.y0], [DRUM.r + 0.25, DRUM.y0 + 0.3], [DRUM.r + 0.05, DRUM.y0 + 0.45], [0, DRUM.y0 + 0.45]], segments: seg });
  g.mat(M.drum);
  g.cyl({ r: DRUM.r, h: DRUM.y1 - DRUM.y0 - 0.45, y: DRUM.y0 + 0.45, segments: seg });
  g.mat(M.greyPol);
  g.lathe({
    profile: [[DRUM.r, DRUM.y1], [DRUM.r + 0.12, DRUM.y1 + 0.06], [LEDGE.r, LEDGE.y - 0.2], [LEDGE.r, LEDGE.y], [0, LEDGE.y]],
    segments: seg,
  });
  // the round step behind the ledge the courtiers sit on
  g.lathe({ profile: [[SEAT.r, LEDGE.y], [SEAT.r, SEAT.y - 0.12], [SEAT.r - 0.08, SEAT.y], [0, SEAT.y]], segments: seg });
  // the bell: wide behind the courtiers, drawing in, a bronze band at the top, the cornice under the empress
  g.mat(M.red);
  g.lathe({
    profile: [[2.65, BELL.y0], [2.55, BELL.y0 + 0.6], [2.3, BELL.y0 + 1.6], [2.02, BELL.y0 + 2.6], [1.84, BELL.y1 - 0.85]],
    segments: seg,
    crease: 50,
  });
  g.mat(M.bronze);
  g.lathe({ profile: [[1.86, BELL.y1 - 0.85], [1.9, BELL.y1 - 0.65], [1.84, BELL.y1 - 0.55]], segments: seg });
  g.mat(M.greyPol);
  g.lathe({ profile: [[1.84, BELL.y1 - 0.55], [2.05, BELL.y1 - 0.35], [2.12, BELL.y1 - 0.2], [2.12, BELL.y1], [0, BELL.y1]], segments: seg });
  if (!g.far) {
    // bronze swags round the top of the bell, a bronze ring at its foot
    g.mat(M.bronze);
    const n = 10, yS = BELL.y1 - 0.95;
    for (let i = 0; i < n; i++) {
      const a0 = ((i + 0.5) / n) * 360 * DEG, a1 = ((i + 1.5) / n) * 360 * DEG;
      const r = 1.93;
      g.garland([r * Math.sin(a0), yS, r * Math.cos(a0)], [r * Math.sin(a1), yS, r * Math.cos(a1)], 0.32, 0.07);
    }
    g.lathe({ profile: [[2.7, BELL.y0], [2.72, BELL.y0 + 0.12], [2.66, BELL.y0 + 0.22]], segments: seg });
    // the bronze plaque on the front of the drum
    g.box({ w: 2.4, h: 1.2, d: 0.1, y: 2.3, z: DRUM.r - 0.02 });
    if (g.near) g.box({ w: 2.6, h: 0.08, d: 0.14, y: 3.5, z: DRUM.r - 0.02 });
    // the cartouche on the front of the bell, above Potemkin
    const zc = 1.98;
    g.push().at(0, BELL.y0 + 3.05, zc).rotX(-14);
    g.box({ w: 1.5, h: 1.0, d: 0.12, y: -0.5, z: 0 });
    if (g.near) {
      g.mat(M.bronzeLight);
      g.box({ w: 1.3, h: 0.8, d: 0.06, y: -0.4, z: 0.06 });
      g.mat(M.bronze);
      g.wreath({ r: 0.22, thick: 0.04, y: 0 });
    }
    g.pop();
  }
}

/** The empress: the gown, the ermine mantle, the sceptre and the wreath, the sash; the crown at her feet. */
function empress(g, M) {
  const H = EMPRESS_H;
  g.mat(M.bronze).flood(1.2);
  g.push().at(0, BELL.y1, 0);
  const f = statue(g, {
    h: H,
    female: true,
    detail: g.near ? 'high' : 'low',
    robe: 'long',
    hair: 'bun',
    bulk: [1.18, 1.12],
    // the ermine mantle from the shoulders round the back, its train spreading on the cornice
    cloak2: { range: [0.85, TAU - 0.85], top: 0.81, hem: 0.0, ease: 0.03, folds: 18, amp: 0.022, fur: true, collar: true, roll: 0.012, flare: 0.3, seed: 17, arms: [] },
    pose: { base: 'stand', armR: [22, 24, 30], armL: [30, 36, 62], legL: [8, 8, 4], legR: [0, 0, 3], look: 0, bow: 5 },
    holdR: { type: 'sceptre', dir: [-0.1, 1, 0.15], h: 0.34 },
    holdL: { type: 'wreath', h: 0.1 },
    seed: 1873,
  });
  if (g.near && f.S) {
    const S = f.S;
    // the sash of St Andrew from the right shoulder to the left hip, the star on the breast
    const sash = [];
    for (let i = 0; i <= 6; i++) {
      const t = i / 6;
      const a = -1.0 + 2.0 * t, y = (0.8 - 0.22 * t) * H;
      sash.push(f.scale(S.spine([S.pivot[0] + Math.sin(a) * 0.105 * H, y, Math.cos(a) * 0.098 * H + 0.012 * H])));
    }
    g.tube({ path: sash, r: 0.008 * H, segments: 5 });
    const st = f.scale(S.spine([S.pivot[0] + 0.04 * H, 0.72 * H, 0.106 * H]));
    g.ball({ rx: 0.016 * H, ry: 0.016 * H, rz: 0.005 * H, x: st[0], y: st[1], z: st[2] });
  }
  if (!g.far) {
    // the crown of the Empire on a cushion at her feet, to her right
    g.push().at(-0.55, 0, 0.95);
    g.ball({ rx: 0.34, ry: 0.1, rz: 0.26, y: 0.08 });
    if (g.near) {
      g.lathe({ profile: [[0.13, 0.15], [0.15, 0.2], [0.13, 0.27], [0.02, 0.41]], segments: 14, lobes: 2, lobeDepth: 0.25 });
      g.ball({ rx: 0.035, ry: 0.035, rz: 0.035, y: 0.44 });
      g.box({ w: 0.012, h: 0.08, d: 0.012, y: 0.46 });
      g.box({ w: 0.05, h: 0.012, d: 0.012, y: 0.5 });
    }
    g.pop();
  }
  g.pop();
}

/** One courtier on the ledge, facing out of the pedestal: seated on the round step or standing in front of it. */
function courtier(g, M, c) {
  const H = COURTIER_H;
  const a = c.a * DEG;
  const r = c.sit ? R_SIT : R_STAND;
  const y = c.sit ? LEDGE.y - SINK : LEDGE.y;
  g.push().at(r * Math.sin(a), y, r * Math.cos(a)).rotY(c.a);
  g.mat(M.bronze).flood(1.1);
  const pose = c.sit
    ? { base: 'seated', armR: c.armR, armL: c.armL, legR: c.legR || [80, 82, 10], legL: c.legL || [78, 78, 10], look: c.look, bow: 6, lean: 3 }
    : { base: 'stand', armR: c.armR, armL: c.armL, legR: c.legR || [0, 0, 3], legL: c.legL || [0, 0, 3], look: c.look, bow: -2 };
  const near = g.near;
  const f = statue(g, {
    h: H,
    detail: near ? 'medium' : 'low',
    female: !!c.lady,
    robe: c.lady ? 'long' : 'coat',
    coatLen: c.sit ? 0.12 : 0.27,
    hair: c.lady ? 'bun' : 'short',
    wig: !c.lady,
    boots: !!c.boots,
    bulk: c.lady ? [1.12, 1.08] : [1.12, 1.1],
    cloak2: c.cloak
      ? c.sit
        ? { range: [1.0, TAU - 1.0], top: 0.81, hem: 0.3, ease: 0.026, folds: 10, amp: 0.02, seed: Math.round(c.a) + 400 }
        : { range: [0.9, TAU - 0.6], top: (th) => (th < TAU - 1.3 ? 0.81 : mix(0.81, 0.55, (th - TAU + 1.3) / 0.7)), hem: 0.012, ease: 0.03, folds: 12, amp: 0.022, flare: 0.1, seed: Math.round(c.a) + 400 }
      : undefined,
    lap: c.sit && !c.lady ? { to: 0.8, seed: Math.round(c.a) + 7 } : c.sit ? { to: 1.0, over: 0.09, amp: 0.016, seed: 3 } : undefined,
    pose,
    holdR: c.sword ? { type: 'sword', dir: [0.15, -1, 0.5], h: 0.28 } : undefined,
    seed: Math.round(c.a) + 1000,
  });
  if (!g.far) {
    if (c.paper) {
      const hd = c.paper === 'R' ? f.handR : f.handL;
      g.push().at(hd[0], hd[1] - 0.03 * H, hd[2] + 0.02 * H).rotX(-25);
      g.box({ w: 0.075 * H, h: 0.004 * H, d: 0.1 * H });
      g.pop();
    }
    if (c.baton) baton(g, f.handR, [0.1, -0.15, 1], 0.13 * H, 0.01 * H);
    // Betskoy's cane, from the hand to the ledge in front of his feet
    if (c.cane) g.capsule([f.handR[0], f.handR[1] + 0.03 * H, f.handR[2]], [f.handR[0] - 0.02 * H, SINK + 0.004, f.handR[2] + 0.09 * H], 0.008 * H, 0.007 * H, { segments: 6 });
  }
  g.pop();
}

const mix = (a, b, t) => a + (b - a) * Math.max(0, Math.min(1, t));

export function build(k, env) {
  const g = k.geo(env);
  const M = materials(k);
  pedestal(g, M);
  empress(g, M);
  // beyond the near range a 3 m figure is a few pixels: the courtiers are silhouettes there
  for (const c of COURTIERS) {
    if (g.near) courtier(g, M, c);
    else g.withLod('far', () => courtier(g, M, c));
  }
  return g;
}

export function collision(c) {
  let y = 0;
  for (const [r, top] of STEPS) {
    c.ring(circle(r, 24), y, top);
    c.floor(circle(r, 24), top);
    y = top;
  }
  c.ring(circle(DRUM.r + 0.1, 24), DRUM.y0, LEDGE.y);
  c.floor(circle(LEDGE.r, 24), LEDGE.y);
  c.ring(circle(SEAT.r, 24), LEDGE.y, SEAT.y);
  c.floor(circle(SEAT.r, 24), SEAT.y);
  c.ring(circle(2.5, 16), SEAT.y, BELL.y1);
  c.floor(circle(2.12, 16), BELL.y1);
}
