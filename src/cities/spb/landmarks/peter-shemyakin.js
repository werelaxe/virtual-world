/**
 * Памятник Петру I работы Михаила Шемякина (1991 [K]) in the Peter and Paul Fortress, on the main alley between the
 * Petrovsky Gate and the cathedral, 59.95014, 30.31784 [M]. Dossier docs/style/landmarks.md §4.1 (Inside): "bronze,
 * seated stiffly in an armchair; a small bald head on a huge body, very long fingers on the armrests. Low granite
 * plinth: people sit on his knees, which are polished bright".
 *
 * Built from primitives, not the kit figure, because the point of the statue is its wrong proportions: a head
 * hardly bigger than a fist on a body ≈ 1.5 times life size, shoulders narrow and sloping, a long kaftan, legs set
 * square in tall boots, forearms flat along the armrests and the long thin fingers hanging over their ends.
 * Sizes [E]: seat 1.15 m, shoulders 2.45 m, the top of the head 2.85 m, chair back 2.6 m over a plinth 0.45 m.
 * Bronze dark `#3B3A33` with a greenish tone; the knees rubbed to bright metal.
 *
 * Local frame: origin = the middle of the plinth, +z = 80° [E: he faces the alley from the Petrovsky Gate, the
 * cathedral behind him].
 */
const PL = 0.45; // plinth
const SEAT = PL + 1.15;

export const meta = {
  id: 'peter-shemyakin',
  name: 'Памятник Петру I (М. Шемякин)',
  replaces: [],
  at: { lat: 59.95014, lon: 30.31784 },
  facing: 80,
  ground: 'curb',
  radius: 3.5,
  height: 4,
  clear: [{ r: 2.6, props: true, barriers: true }],
  flood: { color: '#FFE6C4', strength: 0.8 },
  studio: { detail: [0, 1.8, 0, 4, 25, 12] },
};

export function build(k, env) {
  const g = k.geo(env);
  const K = k.KIND;
  const granite = k.mat(K.polished, '#5A4E4A');
  const bronze = k.mat(K.bronze, '#3D3C33');
  const rubbed = k.mat(K.bronze, '#A08350');
  const seg = g.seg(16, 6, 5);
  g.flood(0.8);
  if (!g.near) return coarse(g, granite, bronze, seg);

  /* the low plinth: a polished granite slab with a chamfered edge */
  g.mat(granite);
  g.box({ w: 2.3, h: PL - 0.08, d: 2.7 });
  g.box({ w: 2.2, h: 0.08, d: 2.6, y: PL - 0.08 });

  /* the armchair: seat, a tall straight back, armrests on turned posts */
  g.mat(bronze);
  g.box({ w: 1.5, h: 0.14, d: 1.15, y: SEAT - 0.14, z: -0.15 });
  g.box({ w: 1.25, h: SEAT - PL - 0.14, d: 0.9, y: PL, z: -0.25, open: 'tb' });
  g.box({ w: 1.5, h: 1.6, d: 0.14, y: SEAT - 0.05, z: -0.72 });
  if (!g.far) {
    // a moulded crest on the back with a knob at each end
    g.box({ w: 1.62, h: 0.12, d: 0.22, y: SEAT + 1.55, z: -0.72 });
    for (const s of [-1, 1]) g.ball({ r: 0.1, x: s * 0.78, y: SEAT + 1.72, z: -0.72, segments: 8, rings: 5 });
  }
  for (const s of [-1, 1]) {
    g.box({ w: 0.12, h: 0.5, d: 0.12, x: s * 0.69, y: SEAT, z: 0.33 });
    g.box({ w: 0.16, h: 0.08, d: 1.15, x: s * 0.69, y: SEAT + 0.5, z: -0.15 });
  }

  /* the body: hips on the seat, a long narrow kaftan up to sloping shoulders */
  g.lathe({ profile: [[0.5, 0], [0.52, 0.25], [0.46, 0.6], [0.4, 0.85], [0.35, 0.95], [0.2, 1.0], [0, 1.02]], segments: seg, x: 0, y: SEAT - 0.02, z: -0.3 });
  g.push().scale(1, 1, 0.72);
  g.lathe({ profile: [[0.4, 0], [0.42, 0.3], [0.37, 0.55], [0.3, 0.78], [0.12, 0.86], [0, 0.87]], segments: seg, y: SEAT + 0.15, z: -0.42 / 0.72 });
  g.pop();
  // the skirts of the kaftan over the thighs
  g.box({ w: 1.05, h: 0.12, d: 0.75, y: SEAT + 0.12, z: 0.15 });

  /* the head: tiny and bald on a thin neck */
  g.cyl({ r: 0.07, r2: 0.065, h: 0.14, y: SEAT + 1.0, z: -0.34, segments: 6 });
  g.ball({ rx: 0.105, ry: 0.13, rz: 0.115, y: SEAT + 1.24, z: -0.32, segments: g.seg(12, 8, 5), rings: g.seg(8, 6, 4) });

  /* the legs: thighs forward, shins straight down into tall wide boots, feet apart */
  for (const s of [-1, 1]) {
    const x = s * 0.27;
    g.capsule([x, SEAT + 0.12, -0.15], [x * 1.05, SEAT + 0.12, 0.55], 0.17, 0.15);
    g.capsule([x * 1.05, SEAT + 0.08, 0.56], [x * 1.1, PL + 0.45, 0.6], 0.13, 0.12);
    // the boot: wide top, foot forward
    g.cyl({ r: 0.15, r2: 0.16, h: 0.55, x: x * 1.1, y: PL + 0.05, z: 0.6, segments: g.seg(8, 6, 4) });
    g.box({ w: 0.2, h: 0.12, d: 0.42, x: x * 1.1, y: PL, z: 0.7 });
    // the knee, rubbed bright by the people who sit on it
    g.mat(rubbed);
    g.ball({ rx: 0.14, ry: 0.045, rz: 0.12, x: x * 1.05, y: SEAT + 0.265, z: 0.55, segments: 8, rings: 4 });
    g.mat(bronze);
  }

  /* the arms: upper arms down the sides, forearms flat on the armrests, long thin fingers over the ends */
  for (const s of [-1, 1]) {
    const x = s * 0.6;
    g.capsule([s * 0.36, SEAT + 0.95, -0.38], [x, SEAT + 0.6, -0.42], 0.09, 0.08);
    g.capsule([x, SEAT + 0.6, -0.42], [x + s * 0.05, SEAT + 0.6, 0.3], 0.075, 0.06);
    if (g.far) continue;
    // the hand on the end of the armrest, the fingers hanging down over it
    g.box({ w: 0.12, h: 0.05, d: 0.16, x: x + s * 0.06, y: SEAT + 0.56, z: 0.38 });
    for (let f = 0; f < 4; f++) {
      const fx = x + s * 0.06 + (f - 1.5) * 0.028;
      g.capsule([fx, SEAT + 0.57, 0.45], [fx, SEAT + 0.3 - (f === 1 || f === 2 ? 0.04 : 0), 0.47], 0.011, 0.009);
    }
  }
  g.flood(1);
  return g;
}

/** Mid and far: the same masses in a few boxes (the statue is 3 m tall; beyond 60 m it is a silhouette). */
function coarse(g, granite, bronze, seg) {
  g.mat(granite);
  g.box({ w: 2.3, h: PL, d: 2.7, open: 'b' });
  g.mat(bronze);
  g.box({ w: 1.5, h: SEAT - PL, d: 1.15, y: PL, z: -0.15, open: 'b' });
  g.box({ w: 1.5, h: 1.75, d: 0.14, y: SEAT, z: -0.72, open: 'b' });
  for (const s of [-1, 1]) g.box({ w: 0.14, h: 0.55, d: 1.15, x: s * 0.69, y: SEAT, z: -0.15, open: 'b' });
  g.cyl({ r: 0.48, r2: 0.3, h: 1.0, y: SEAT, z: -0.32, segments: seg, caps: false });
  g.cyl({ r: 0.1, r2: 0.09, h: 0.3, y: SEAT + 1.0, z: -0.33, segments: 4 });
  g.box({ w: 0.9, h: 0.3, d: 0.75, y: SEAT, z: 0.2, open: 'b' });
  for (const s of [-1, 1]) g.box({ w: 0.28, h: SEAT - PL, d: 0.3, x: s * 0.29, y: PL, z: 0.6, open: 'b' });
  g.flood(1);
  return g;
}

export function collision(c) {
  c.box({ x: 0, z: 0, w: 2.3, d: 2.7, y0: 0, y1: PL });
  c.box({ x: 0, z: -0.25, w: 1.5, d: 1.2, y0: PL, y1: SEAT + 1.6 });
}
