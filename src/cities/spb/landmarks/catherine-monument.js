/**
 * Памятник Екатерине II in the garden of Ostrovsky Square (1873; M. Mikeshin, M. Chizhov, A. Opekushin). Dossier:
 * docs/style/landmarks.md §4.3 (row `catherine-monument`): a bell-shaped pedestal of grey and red granite on a
 * round base ⌀ ≈ 13.8 m [M]; on top the empress, 4.35 m [S:W], in an ermine mantle with the sceptre in her right
 * hand and the laurel wreath in her left, facing Nevsky (≈ 13°); round the pedestal, on a ledge at ≈ 4 m [K], nine
 * bronze courtiers of ≈ 3 m [K]: facing Nevsky Rumyantsev, Potemkin and Suvorov, then Derzhavin with Dashkova,
 * Bezborodko with Betskoy, Chichagov with Orlov. ≈ 15 m in all [K]. Dark bronze.
 *
 * Built [E for every size the dossier does not give]: two grey granite steps on the 13.8 m circle, the grey
 * granite drum to the ledge with its cornice, the red granite bell from the ledge to 10.6 m with bronze garlands,
 * a bronze cartouche on the front (no text: the wording is not verified), the bronze cornice and the empress with
 * a crown and the mantle falling onto the pedestal. The courtiers' poses are estimates, all standing: the three
 * marshals and Orlov in field-marshal cloaks, Dashkova in a long gown, Derzhavin declaiming, Bezborodko with a
 * paper, Betskoy on a cane, Chichagov with a hand on his hip, in long coats.
 *
 * Local frame: origin = the OSM memorial node (planar 1181.74, −631.19) on the garden ground; +z = 13° (towards
 * Nevsky, where the empress looks). The generic memorial prop on the node is cleared; the park lamps and benches
 * of the garden (≈ 20 m out) are left to their systems.
 */
import { general } from '../../../world/landmark/ext/nevsky/common.js';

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
const STEPS = [[6.9, 0.25], [6.4, 0.5], [5.9, 0.75]]; // radius, top
const DRUM = { r: 5.1, y0: 0.75, y1: 3.6 };
const LEDGE = { r: 5.45, y: 4.0 };
const BELL = { y0: LEDGE.y, y1: 10.65 };
const EMPRESS_H = 4.35;
const COURTIER_H = 3.0;
/** Bronze figures read heavier than the kit's slim figure: widen them (x, z). */
const BULK = [1.3, 1.25];
const RING = 4.4; // radius of the courtiers' feet

/**
 * The nine courtiers: angle round the pedestal (degrees from the front towards +x, i.e. towards the empress's
 * left), who, and how they are shown. `kind`: 'marshal' (the field-marshal's cloak, kit `general`), 'coat'
 * (a long coat, pose by `seed` from `COAT_POSES`), 'lady' (Dashkova).
 */
const COURTIERS = [
  { a: -38, who: 'Румянцев', kind: 'marshal', pose: 'rest' },
  { a: 0, who: 'Потёмкин', kind: 'marshal', pose: 'rest' },
  { a: 38, who: 'Суворов', kind: 'marshal', pose: 'forward' },
  { a: 82, who: 'Державин', kind: 'coat', seed: 3 },
  { a: 112, who: 'Дашкова', kind: 'lady' },
  { a: 165, who: 'Безбородко', kind: 'coat', seed: 5 },
  { a: 195, who: 'Бецкой', kind: 'coat', seed: 6 },
  { a: 248, who: 'Чичагов', kind: 'coat', seed: 7 },
  { a: 278, who: 'Орлов', kind: 'marshal', pose: 'rest' },
];

function materials(k) {
  const K = k.KIND;
  return {
    grey: k.mat(K.stone, '#8F8B86', { pattern: k.PATTERN.ashlar, param: 40 }),
    greyPol: k.mat(K.polished, '#9A958F'),
    red: k.mat(K.polished, '#6F5049'),
    bronze: k.mat(K.bronze, '#4C4738'),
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
  // the drum: a base moulding, the shaft, the cornice that makes the courtiers' ledge
  g.mat(M.greyPol);
  g.lathe({
    profile: [[DRUM.r + 0.18, DRUM.y0], [DRUM.r + 0.18, DRUM.y0 + 0.25], [DRUM.r, DRUM.y0 + 0.4], [DRUM.r, DRUM.y1], [DRUM.r + 0.12, DRUM.y1 + 0.05], [LEDGE.r, LEDGE.y - 0.15], [LEDGE.r, LEDGE.y], [0, LEDGE.y]],
    segments: seg,
  });
  // the bell: wide at the ledge, drawing in, a bronze band at the top, the cornice under the empress
  g.mat(M.red);
  g.lathe({
    profile: [[3.15, BELL.y0], [3.1, BELL.y0 + 0.35], [2.85, BELL.y0 + 1.2], [2.45, BELL.y0 + 2.4], [2.1, BELL.y0 + 3.8], [1.9, BELL.y0 + 5.0], [1.82, BELL.y1 - 0.85]],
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
    g.lathe({ profile: [[3.2, BELL.y0], [3.22, BELL.y0 + 0.12], [3.16, BELL.y0 + 0.22]], segments: seg });
    // the cartouche on the front of the bell, between the courtiers
    const zc = 2.32;
    g.push().at(0, BELL.y0 + 3.1, zc).rotX(-21);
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

/** The empress: crown, mantle, sceptre and wreath. */
function empress(g, M) {
  const H = EMPRESS_H;
  g.mat(M.bronze);
  g.push().at(0, BELL.y1, 0).scale(1.22, 1, 1.18);
  const f = g.figure({
    h: H,
    female: true,
    robe: 'long',
    cloak: true,
    pose: { base: 'stand', armR: [18, 22, 26], armL: [34, 34, 58], legL: [8, 8, 4], legR: [0, 0, 3], look: 0, bow: 6 },
    holdL: { type: 'wreath', h: 0.1 },
  });
  if (!g.far) {
    // the ermine mantle: from the shoulders round the back, spreading onto the cornice
    g.push().at(0, 0, -H * 0.04).scale(1, 1, 0.9);
    g.lathe({
      profile: [[H * 0.34, 0.02], [H * 0.3, H * 0.08], [H * 0.21, H * 0.35], [H * 0.16, H * 0.65], [H * 0.12, H * 0.8], [H * 0.06, H * 0.83]],
      segments: g.seg(18, 9),
      start: 85,
      sweep: 190,
      lobes: 13,
      lobeDepth: 0.06,
      crease: 60,
    });
    g.pop();
    // the ermine collar over the shoulders
    g.push().at(0, H * 0.79, -H * 0.01).scale(1, 0.5, 0.85);
    g.torus({ R: H * 0.1, r: H * 0.03, segments: g.seg(14, 8), tube: g.seg(6, 4), lobes: 9, lobeDepth: 0.15 });
    g.pop();
    // the small imperial crown
    // the sceptre, held low in the right hand, with a ball at its head
    const [sx, sy, sz] = f.handR;
    g.capsule([sx, sy + H * 0.05, sz - H * 0.01], [sx, sy - H * 0.13, sz + H * 0.04], H * 0.008, H * 0.006, { segments: g.seg(6, 4, 3) });
    g.ball({ rx: H * 0.016, ry: H * 0.016, rz: H * 0.016, x: sx, y: sy + H * 0.06, z: sz - H * 0.012 });
    const [hx, hy, hz] = f.head;
    g.lathe({ profile: [[H * 0.04, hy + H * 0.04], [H * 0.045, hy + H * 0.065], [H * 0.032, hy + H * 0.085], [0, hy + H * 0.095]], x: hx, z: hz, segments: g.seg(10, 6) });
    g.ball({ rx: H * 0.008, ry: H * 0.008, rz: H * 0.008, x: hx, y: hy + H * 0.102, z: hz });
  }
  g.pop();
}

/**
 * Civilian poses of the courtiers in long coats (arms `[raise, out, elbow]`), by `seed`: Derzhavin declaiming,
 * Bezborodko with a paper, Betskoy leaning on a cane, Chichagov with a hand on his hip.
 */
const COAT_POSES = {
  3: { armR: [78, 34, 46], armL: [24, 30, 60], legL: [12, 12, 4], look: -12, bow: -6 },
  5: { armR: [62, 18, 70], armL: [20, 25, 30], legL: [10, 10, 4], lean: 4, look: -6 },
  6: { armR: [30, 16, 34], armL: [16, 40, 95], legL: [8, 14, 5], lean: 7, look: 8, bow: 10 },
  7: { armR: [20, 25, 40], armL: [40, 40, 85], legL: [10, 10, 4], look: 12 },
};

/** One courtier on the ledge, facing out of the pedestal. */
function courtier(g, M, k, c) {
  const H = COURTIER_H;
  const a = c.a * DEG;
  g.push().at(RING * Math.sin(a), LEDGE.y, RING * Math.cos(a)).rotY(c.a).scale(BULK[0], 1, BULK[1]);
  g.mat(M.bronze);
  if (c.kind === 'marshal') {
    general(g, k, { h: H, pose: c.pose === 'forward' ? 'forward' : 'rest' });
  } else if (c.kind === 'lady') {
    g.figure({ h: H * 0.95, female: true, robe: 'long', cloak: true, pose: { base: 'stand', armR: [40, 20, 70], armL: [15, 30, 20], legL: [8, 6, 4], look: -10 }, holdR: { type: 'branch', h: 0.2 } });
  } else {
    const f = g.figure({
      h: H,
      robe: 'short',
      cloak: true,
      pose: { base: 'stand', ...COAT_POSES[c.seed] },
      holdR: c.seed === 6 ? { type: 'staff', h: 0.5 } : undefined,
    });
    // Bezborodko's paper
    if (c.seed === 5 && !g.far) g.box({ w: H * 0.06, h: H * 0.08, d: H * 0.008, x: f.handL[0], y: f.handL[1] - H * 0.03, z: f.handL[2] + H * 0.01 });
    // the long skirts of the coat, opened at the front
    if (!g.far) g.lathe({ profile: [[H * 0.12, H * 0.2], [H * 0.11, H * 0.36], [H * 0.095, H * 0.52], [H * 0.085, H * 0.57]], segments: g.seg(12, 7), start: 30, sweep: 300, lobes: 5, lobeDepth: 0.06 });
  }
  g.pop();
}

export function build(k, env) {
  const g = k.geo(env);
  const M = materials(k);
  pedestal(g, M);
  empress(g, M);
  // beyond the near range a 3 m figure is a few pixels: the courtiers are silhouettes there
  for (const c of COURTIERS) {
    if (g.near) courtier(g, M, k, c);
    else g.withLod('far', () => courtier(g, M, k, c));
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
  c.ring(circle(2.9, 16), LEDGE.y, BELL.y1);
  c.floor(circle(2.12, 16), BELL.y1);
}
