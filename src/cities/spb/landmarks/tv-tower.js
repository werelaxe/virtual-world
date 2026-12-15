/**
 * Ленинградская телебашня (1956–1962), Aptekarsky Island: 326 m with the present antenna. Dossier
 * docs/style/landmarks.md §4.2 "The rest of the ring": an open steel lattice, six-sided, ≈ 60 m across at the base,
 * tapering in straight lines, the observation deck drum at ≈ 190 m, the antenna striped red and white; visible from
 * every embankment looking north.
 *
 * Fitted to the OSM parts (`tv-tower.osm.json`): the base hexagon (way 49489011, vertices ≈ 28.5 m from the centre,
 * one pointing north), the trunk to 310 m (192468855, ≈ 10 m wide), the platform at 185–201 m (192468856,
 * ≈ 19 m across) and the antenna 310–326 m (192468854, ≈ 3.3 m).
 *
 * Built as: six tubular legs running straight from the base hexagon to the waist under the platform, joined by a
 * ring and an X-brace on every face at each level (panels about as tall as they are wide), a light lattice lift
 * shaft in the middle, the two-storey platform drum with a glazed band and a railed gallery, the upper lattice
 * mast to 310 m and the striped antenna to 326 m. Colours [E]: the lattice light steel grey; the upper mast and
 * the antenna in red and white aviation bands (the dossier names the antenna; the bands are carried down the
 * upper mast to make the stripe readable from the embankments, an estimate). The changing colours of the night
 * illumination are not modelled: the floodlight is one cool tint.
 *
 * Local frame: origin = the centre of the base hexagon at the ground; +z = north.
 */
const R0 = 28.5; // base hexagon, centre to leg foot
const WAIST = 185; // where the legs meet the platform
const RW = 5.2; // the legs' radius at the waist
const DECK0 = 185, DECK1 = 201, RD = 9.6;
const MAST0 = 201, MAST1 = 310, RM0 = 4.6, RM1 = 2.4;
const ANT1 = 326;
const STRIPE0 = 262; // the aviation bands start here [E]
const DEG = Math.PI / 180;

export const meta = {
  id: 'tv-tower',
  name: 'Телебашня',
  replaces: [49489011],
  at: { e: 288.3, n: 4175.6 },
  facing: 0,
  ground: 'curb',
  radius: 32,
  height: ANT1,
  flood: { color: '#BFD8FF', strength: 1.0 },
  studio: { detail: [0, 190, 0, 60, 200, 5] },
};

function palette(k) {
  const { KIND } = k;
  return {
    steel: k.mat(KIND.iron, '#9AA0A3'),
    dark: k.mat(KIND.iron, '#5E6468'),
    red: k.mat(KIND.iron, '#B8352B'),
    white: k.mat(KIND.iron, '#E8E6E0'),
    concrete: k.mat(KIND.stone, '#A9A69E'),
    deck: k.mat(KIND.plaster, '#C9CCCB'),
    glass: k.mat(KIND.glass, '#1B2430'),
  };
}

/** Radius of the leg line at height y (straight from the foot to the waist). */
const rLeg = (y) => R0 + ((RW - R0) * y) / WAIST;
const rMast = (y) => RM0 + ((RM1 - RM0) * (y - MAST0)) / (MAST1 - MAST0);

/** Point of leg `i` (0..5, leg 0 north) at radius r and height y. */
function legPt(i, r, y) {
  const a = i * 60 * DEG;
  return [Math.sin(a) * r, y, Math.cos(a) * r];
}

/** Heights of the bracing levels between y0 and y1 for a frame whose radius at y is `rad(y)`. */
function levels(y0, y1, rad, k = 0.9) {
  const out = [y0];
  let y = y0;
  for (;;) {
    const dy = Math.max(4, rad(y) * k);
    if (y + dy > y1 - dy * 0.4) break;
    y += dy;
    out.push(y);
  }
  out.push(y1);
  return out;
}

export function build(k, env) {
  const g = k.geo(env);
  const Q = palette(k);
  g.flood(1);

  /* ---------------------------------------------------------------------------- footings */
  g.mat(Q.concrete);
  for (let i = 0; i < 6; i++) {
    const [x, , z] = legPt(i, R0, 0);
    g.box({ w: 4.2, h: 1.6, d: 4.2, x, y: -0.2, z });
  }

  /* ---------------------------------------------------------------------------- the lower lattice */
  const lev = levels(0, WAIST, rLeg);
  lattice(g, Q.steel, lev, rLeg, { leg: g.far ? 1.4 : 0.85, brace: 0.32, ring: 0.38 });
  // the lift shaft in the middle: three posts and ties, to the platform
  if (!g.far) {
    g.mat(Q.dark);
    const rs = 1.6;
    for (let i = 0; i < 3; i++) {
      const a = (i * 120 + 30) * DEG;
      g.tube({ path: [[Math.sin(a) * rs, 0, Math.cos(a) * rs], [Math.sin(a) * rs, DECK0, Math.cos(a) * rs]], r: 0.3, segments: g.seg(6, 3, 3) });
    }
    if (g.near) {
      for (let y = 6; y < DECK0; y += 6) {
        const ring = [];
        for (let i = 0; i <= 3; i++) {
          const a = (i * 120 + 30) * DEG;
          ring.push([Math.sin(a) * rs, y, Math.cos(a) * rs]);
        }
        g.tube({ path: ring, r: 0.1, segments: 4 });
      }
    }
  }

  /* ---------------------------------------------------------------------------- the platform */
  platform(g, Q);

  /* ---------------------------------------------------------------------------- the upper mast and the antenna */
  const mlev = levels(MAST0, MAST1, rMast, 1.4);
  lattice(g, (y) => (y >= STRIPE0 ? stripe(Q, y) : Q.steel), mlev, rMast, { leg: g.far ? 0.9 : 0.5, brace: 0.2, ring: 0.25, braceMid: false });
  // platforms on the mast
  g.mat(Q.dark);
  for (const y of [236, 272]) {
    g.cyl({ r: rMast(y) + 1.2, h: 0.5, y, segments: g.seg(12, 6, 6) });
  }
  // the antenna: banded cylinders tapering to the top
  const nb = g.far ? 4 : 8;
  for (let j = 0; j < nb; j++) {
    const y0 = MAST1 + ((ANT1 - MAST1) * j) / nb, y1 = MAST1 + ((ANT1 - MAST1) * (j + 1)) / nb;
    const r = (y) => 1.6 + ((0.45 - 1.6) * (y - MAST1)) / (ANT1 - MAST1);
    g.mat(j % 2 ? Q.white : Q.red);
    g.cyl({ r: r(y0), r2: r(y1), h: y1 - y0, y: y0, segments: g.seg(12, 8, 5), caps: j === nb - 1 });
  }
  if (g.near) {
    // the aviation lamp and the lightning rod at the very top
    g.mat(Q.red);
    g.ball({ r: 0.5, y: ANT1 + 0.4, segments: 8, rings: 5 });
    g.mat(Q.dark);
    g.cyl({ r: 0.06, h: 3, y: ANT1 + 0.6, segments: 4 });
  }
  return g;
}

/** Aviation bands about 9 m tall above STRIPE0, red first from the top. */
function stripe(Q, y) {
  const band = Math.floor((MAST1 - y) / 9.08);
  return band % 2 ? Q.white : Q.red;
}

/**
 * Six legs on the radius function `rad` through the heights `lev`, with a ring and bracing on every face per level.
 * `mat` a material or a function of the height. Near: X-braces with a mid-strut; mid: one diagonal per panel
 * (a zig-zag, none on the slim upper mast) and three-sided members, every second ring; far: the legs and every third
 * ring.
 */
function lattice(g, mat, lev, rad, { leg, brace, ring, braceMid = true }) {
  const M = typeof mat === 'function' ? mat : () => mat;
  const segL = g.seg(8, 3, 3), segB = g.seg(6, 3, 3);
  // the legs: straight tubes, cut only where the paint changes (the aviation bands)
  const runs = [];
  for (let j = 0; j + 1 < lev.length; j++) {
    const m = M((lev[j] + lev[j + 1]) / 2);
    if (runs.length && runs[runs.length - 1].m === m) runs[runs.length - 1].yb = lev[j + 1];
    else runs.push({ m, ya: lev[j], yb: lev[j + 1] });
  }
  for (let i = 0; i < 6; i++) {
    for (const { m, ya, yb } of runs) {
      g.mat(m);
      g.tube({ path: [legPt(i, rad(ya), ya), legPt(i, rad(yb), yb)], r: leg, segments: segL });
    }
  }
  const skip = g.near ? 1 : g.mid ? 2 : 3;
  for (let j = 0; j < lev.length; j++) {
    const y = lev[j];
    if (j % skip && j !== lev.length - 1) continue;
    g.mat(M(y));
    const r = rad(y);
    const pts = [];
    for (let i = 0; i <= 6; i++) pts.push(legPt(i % 6, r, y));
    g.tube({ path: pts, r: ring, segments: g.far ? 3 : segB });
  }
  if (g.far || (g.mid && !braceMid)) return;
  for (let j = 0; j + 1 < lev.length; j++) {
    const ya = lev[j], yb = lev[j + 1];
    g.mat(M((ya + yb) / 2));
    for (let i = 0; i < 6; i++) {
      const a0 = legPt(i, rad(ya), ya), a1 = legPt(i + 1, rad(ya), ya);
      const b0 = legPt(i, rad(yb), yb), b1 = legPt(i + 1, rad(yb), yb);
      if (g.near) {
        g.tube({ path: [a0, b1], r: brace, segments: segB });
        g.tube({ path: [a1, b0], r: brace, segments: segB });
        // the mid-height strut where the diagonals cross
        const ym = (ya + yb) / 2;
        g.tube({ path: [legPt(i, rad(ym), ym), legPt(i + 1, rad(ym), ym)], r: brace * 0.7, segments: 4 });
      } else {
        g.tube({ path: (i + j) % 2 ? [a0, b1] : [a1, b0], r: brace * 1.3, segments: 3 });
      }
    }
  }
}

/** The observation platform: a two-storey drum with a glazed band, a gallery with a railing, a roof slab. */
function platform(g, Q) {
  const seg = g.seg(36, 16, 10);
  g.mat(Q.deck);
  // the underside cone from the waist to the drum
  g.lathe({ profile: [[RW + 0.6, DECK0 - 3], [RD, DECK0], [RD, DECK0 + 0.6]], segments: seg });
  // lower storey: closed, with a band of windows
  g.cyl({ r: RD - 0.4, h: DECK1 - DECK0 - 0.6, y: DECK0 + 0.6, segments: seg, caps: false });
  g.mat(Q.glass);
  if (!g.far) {
    for (const y of [DECK0 + 2.2, DECK0 + 9.6]) g.cyl({ r: RD - 0.35, h: 2.6, y, segments: seg, caps: false });
  }
  // the gallery floor between the two storeys, with its railing
  g.mat(Q.deck);
  g.cyl({ r: RD + 1.4, h: 0.45, y: DECK0 + 6.5, segments: seg });
  g.cyl({ r: RD + 0.8, h: 0.6, y: DECK1 - 0.6, segments: seg });
  if (g.near) {
    g.mat(Q.dark);
    g.torus({ R: RD + 1.3, r: 0.05, y: DECK0 + 7.95, segments: seg, tube: 4 });
    for (let i = 0; i < 48; i++) {
      const a = (i / 48) * Math.PI * 2;
      g.box({ w: 0.06, h: 1.0, d: 0.06, x: Math.sin(a) * (RD + 1.3), y: DECK0 + 6.95, z: Math.cos(a) * (RD + 1.3) });
    }
  }
}
