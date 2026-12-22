/**
 * Сфинксы на Университетской набережной: the two sphinxes of Amenhotep III (14th century BC, pink Aswan granite),
 * set up in 1834 on the pier by K. Thon in front of the Academy of Arts. Dossier docs/style/landmarks.md §4.2.
 *
 * Local frame: origin = the middle between the two OSM sculpture nodes (artwork «Древнеегипетский сфинкс») at the
 * head of the descent, on the pavement; +z = azimuth 150° (towards the Neva, down the stair), +x = 60° (along the
 * embankment, downstream end towards the Academy of Arts' east corner).
 *
 * The two nodes are 42.5 m apart along the embankment (the dossier's "23 m" disagrees; the mapped nodes are
 * followed): each sphinx lies on a tall granite pedestal at the outer end of its half of the pier, and they face
 * each other along the river front. The statue is 5.24 m long and 4.5 m high with its own base [S]: here a sphinx
 * carved offline after photographs (scripts/beasts/sphinx.js, recipe `sphinx-amenhotep`; landmark/sculpt.js): the
 * broad, full-lipped, smiling face of Amenhotep III with long eyes, the pleated head-cloth with its lappets and the
 * uraeus, the tall double crown with the stub of its back, the stump of the broken beard and its scar on the breast,
 * a heavy smooth lion's body with the tail round the haunch, 4.9 m
 * long (without the baked file the kit's sphinx, `kit/beast/sphinx.js`, stands in) on its own slab 5.24 m long, rounded behind, with a band of hieroglyphs round it (signs made up of bars,
 * discs and cartouches: they read as writing, they are not the real text). Pedestal ≈ 6.4 × 2.6 m and 2.7 m high
 * [E] with the gilt inscription on its river face. The stone is drawn `#AC8B7E`: the dossier's `#A9766C` [E] came
 * out terracotta next to photographs of the grey-pink granite.
 *
 * The furniture of the landing, all bronze: a lamp column on a granite post on either side of the head of the
 * stair, and two semicircular granite benches that end in small seated griffins (winged lions, wings raised).
 * The generic embankment draws the pier as a flat deck without the stair, so the benches, which in the city stand
 * half-way down the descent, are set on the deck behind the lamp columns [E].
 */
import { rng } from '../../../core/rng.js';
import { drawSculpt, sculptFiles } from '../../../world/landmark/sculpt.js';
import sphinxFar from './beasts/sphinx-amenhotep.far.js';

const SPH = [{ x: 21.25, z: -0.2, face: -1 }, { x: -21.25, z: 0.1, face: 1 }];
const PED = { l: 6.4, w: 2.6, h: 2.7 };
/** The statue: the length of the animal, and its own slab (length, half width, height, the radius of its rear). */
const L = 4.9;
const SLAB = { z0: -2.5, z1: 2.74, hw: 0.88, h: 0.58, r: 0.55 };
/** The lamp columns `[x, z]` and the benches (the centre of the half circle; it opens towards the river). */
const LAMPS = [[10, 0.55], [-10, 0.55]];
const BENCHES = [[13.7, 2.75], [-13.7, 2.75]];
const BENCH = { rIn: 0.95, rSeat: 1.45, rOut: 1.72, seat: 0.45, back: 0.95, griffin: 0.66 };
const TEXT = 'СФИНКСЪ\nИЗЪ ДРЕВНИХЪ ѲИВЪ ВЪ ЕГИПТѢ.\nПЕРЕВЕЗЕНЪ ВЪ ГРАДЪ СВЯТАГО ПЕТРА\nВЪ 1832 ГОДУ';

export const meta = {
  id: 'sphinxes',
  name: 'Сфинксы',
  replaces: [],
  at: { e: -1389.6, n: -228.2 },
  facing: 150,
  ground: 'curb',
  radius: 26,
  height: 7.5,
  clear: [
    ...SPH.map((s) => ({ x: s.x, z: s.z, r: 4, props: true })),
    ...BENCHES.map(([x, z]) => ({ x, z: z - 0.6, r: 2.6, props: true })),
    ...LAMPS.map(([x, z]) => ({ x, z, r: 1.2, props: true })),
  ],
  flood: { color: '#FFE6C8', strength: 0.8 },
  studio: { detail: [21.25, 4, 0, 11, 30, 10] },
};

/**
 * A run of hieroglyphs: signs between two ruled lines, on the plane z = 0 facing +z, from x = -len/2 to len/2,
 * the band `h` high standing on y = 0. Each sign is a few raised bars and discs.
 */
function glyphs(g, len, h, R) {
  const d = 0.012;
  const bar = (x, y, w, hh) => g.box({ w, h: hh, d, x, y, z: d / 2, open: 'k' });
  const disc = (x, y, r) => {
    g.push().at(x, y, 0).rotX(90);
    g.cyl({ r, h: d, sides: 8 });
    g.pop();
  };
  bar(0, 0, len, 0.014);
  bar(0, h - 0.014, len, 0.014);
  const s = h - 0.11, y0 = 0.055, pitch = h * 0.72;
  const n = Math.floor(len / pitch);
  const x0 = (-(n - 1) * pitch) / 2;
  // a cartouche (a royal name in a ring) takes three places
  const ring = n > 8 ? 2 + Math.floor(R.next() * (n - 6)) : -1;
  for (let i = 0; i < n; i++) {
    const x = x0 + i * pitch;
    if (i === ring) {
      const w = pitch * 3 - 0.05, xc = x + pitch;
      bar(xc, y0 - 0.02, w, 0.016);
      bar(xc, y0 + s + 0.004, w, 0.016);
      bar(xc - w / 2, y0 - 0.02, 0.016, s + 0.04);
      bar(xc + w / 2, y0 - 0.02, 0.016, s + 0.04);
      bar(xc + w / 2 + 0.028, y0 - 0.02, 0.016, s + 0.04);
    }
    const inRing = ring >= 0 && i >= ring && i < ring + 3;
    const k = inRing ? 0.72 : 1, y = y0 + (inRing ? s * 0.14 : 0), q = s * k;
    switch (Math.floor(R.next() * 10)) {
      case 0: // the reed
        bar(x, y, 0.024, q);
        bar(x + 0.03, y + q * 0.6, 0.05, 0.03);
        break;
      case 1: // water
        bar(x, y + q * 0.28, pitch * 0.74, 0.02);
        bar(x, y + q * 0.58, pitch * 0.74, 0.02);
        break;
      case 2: // the sun
        disc(x, y + q * 0.5, q * 0.27);
        break;
      case 3: // the loaf
        bar(x, y, pitch * 0.55, q * 0.22);
        bar(x, y + q * 0.22, pitch * 0.34, q * 0.16);
        break;
      case 4: // two strokes
        bar(x - 0.03, y + q * 0.15, 0.02, q * 0.7);
        bar(x + 0.03, y + q * 0.15, 0.02, q * 0.7);
        break;
      case 5: // the ankh
        bar(x, y, 0.024, q * 0.58);
        bar(x, y + q * 0.5, pitch * 0.56, 0.024);
        disc(x, y + q * 0.8, q * 0.17);
        break;
      case 6: // the basket
        bar(x, y + q * 0.2, pitch * 0.74, q * 0.2);
        bar(x, y + q * 0.08, pitch * 0.46, q * 0.12);
        break;
      case 7: // a bird
        g.push().at(x, y + q * 0.5, 0).rotZ(24);
        bar(0, -q * 0.12, pitch * 0.62, q * 0.26);
        g.pop();
        bar(x + pitch * 0.2, y + q * 0.72, q * 0.2, q * 0.2);
        bar(x - 0.01, y, 0.02, q * 0.36);
        break;
      case 8: // the eye
        bar(x, y + q * 0.52, pitch * 0.74, 0.022);
        disc(x, y + q * 0.4, q * 0.15);
        break;
      default: // the sceptre
        bar(x, y, 0.024, q);
        bar(x - 0.03, y + q * 0.8, 0.08, q * 0.2);
    }
  }
}

/** A sphinx on its slab with the band of hieroglyphs, at the origin, facing +z. */
function statue(g, M, seed, env) {
  const { z0, z1, hw, h, r } = SLAB;
  // the slab: square in front, rounded behind
  g.mat(M.aswan);
  const pts = [[hw, z1], [-hw, z1]];
  const n = g.seg(6, 3, 1);
  for (const sx of [-1, 1]) {
    for (let i = 0; i <= n; i++) {
      const a = (Math.PI / 2) * (i / n), t = sx < 0 ? a : Math.PI / 2 - a;
      pts.push([sx * (hw - r + r * Math.cos(t)), z0 + r - r * Math.sin(t)]);
    }
  }
  g.prism({ pts, y0: 0, h, smooth: false });
  if (g.near) {
    g.mat(M.cut);
    const R = rng('sphinx-glyphs', seed);
    const lz = z1 - z0 - r - 0.1, zc = (z1 + z0 + r) / 2;
    g.push().at(hw, 0.1, zc).rotY(90);
    glyphs(g, lz, 0.36, R);
    g.pop();
    g.push().at(-hw, 0.1, zc).rotY(-90);
    glyphs(g, lz, 0.36, R);
    g.pop();
    g.push().at(0, 0.1, z1);
    glyphs(g, 2 * hw - 0.12, 0.36, R);
    g.pop();
  }
  g.mat(M.aswan);
  g.push().at(0, h, 0);
  if (!drawSculpt(g, env, 'sphinx-amenhotep', { far: sphinxFar, height: 3.95 })) g.sphinx({ l: L, crown: true, beard: 'broken', detail: 'medium', tail: seed ? 1 : -1 });
  g.pop();
}

/** A bronze lamp column on its granite post, standing on the origin. */
function lampColumn(g, M) {
  g.mat(M.granite);
  g.box({ w: 1.0, h: 0.22, d: 1.0 });
  g.box({ w: 0.86, h: 0.78, d: 0.86, y: 0.22 });
  g.box({ w: 0.96, h: 0.12, d: 0.96, y: 1.0 });
  const y0 = 1.12;
  g.mat(M.bronze);
  g.box({ w: 0.5, h: 0.1, d: 0.5, y: y0 });
  g.lathe({ profile: [[0.24, y0 + 0.1], [0.25, y0 + 0.16], [0.2, y0 + 0.22], [0.21, y0 + 0.27], [0.165, y0 + 0.33]], segments: g.seg(16, 8, 5) });
  // the fluted shaft and its neck rings
  g.mat(M.fluted);
  g.lathe({ profile: [[0.16, y0 + 0.33], [0.15, y0 + 1.2], [0.125, y0 + 2.2]], segments: g.seg(16, 8, 5) });
  g.mat(M.bronze);
  g.lathe({
    profile: [[0.125, y0 + 2.2], [0.16, y0 + 2.23], [0.16, y0 + 2.27], [0.13, y0 + 2.3], [0.14, y0 + 2.4], [0.2, y0 + 2.52], [0.33, y0 + 2.62], [0.36, y0 + 2.66], [0.36, y0 + 2.7], [0.3, y0 + 2.71], [0.2, y0 + 2.74], [0.08, y0 + 2.84], [0.05, y0 + 2.92], [0.07, y0 + 2.97], [0, y0 + 3.04]],
    segments: g.seg(16, 8, 5),
  });
}

/** A half-round granite bench that opens towards +z, a bronze griffin on the block at either end. */
function bench(g, M) {
  const B = BENCH;
  const n = g.seg(14, 7, 4);
  const arc = (ra, rb) => {
    const pts = [];
    for (let i = 0; i <= n; i++) pts.push([-ra * Math.cos((Math.PI * i) / n), -ra * Math.sin((Math.PI * i) / n)]);
    for (let i = n; i >= 0; i--) pts.push([-rb * Math.cos((Math.PI * i) / n), -rb * Math.sin((Math.PI * i) / n)]);
    return pts;
  };
  g.mat(M.granite);
  // the seat on its base, the back with its coping
  g.prism({ pts: arc(B.rSeat, B.rIn + 0.08), y0: 0, h: B.seat - 0.09 });
  g.prism({ pts: arc(B.rSeat, B.rIn), y0: B.seat - 0.09, h: 0.09 });
  g.prism({ pts: arc(B.rOut, B.rSeat), y0: 0, h: B.back - 0.08 });
  g.prism({ pts: arc(B.rOut + 0.03, B.rSeat - 0.03), y0: B.back - 0.08, h: 0.08 });
  // the end blocks and the griffins on them, looking at the river
  const xc = (B.rIn + B.rOut) / 2;
  for (const s of [-1, 1]) {
    g.mat(M.granite);
    g.box({ w: B.rOut - B.rIn + 0.1, h: 0.14, d: 0.86, x: s * xc, z: 0.4 });
    g.box({ w: B.rOut - B.rIn, h: B.seat - 0.14, d: 0.8, x: s * xc, y: 0.14, z: 0.4 });
    if (g.far) continue;
    g.mat(M.statue);
    g.push().at(s * xc, B.seat, 0.38);
    g.griffin({ total: B.griffin, wing: 1.1, tail: s, detail: 'medium' });
    g.pop();
  }
}

export const sculpts = (q) => sculptFiles('sphinx-amenhotep', q, (name) => new URL(`./beasts/${name}.vws`, import.meta.url));

export function build(k, env) {
  const g = k.geo(env);
  const M = {
    // floodlight weights live in the materials (`g.mat` sets the weight): the sphinxes are what is lit, their
    // pedestals half as much (at one weight the pale granite burned white), the bronze furniture hardly
    granite: k.mat(k.KIND.stone, '#A8938B', { pattern: k.PATTERN.ashlar, param: 45, flood: 0.5 }),
    polished: k.mat(k.KIND.polished, '#9A8A84', { flood: 0.5 }),
    aswan: k.mat(k.KIND.polished, '#AC8B7E', { flood: 0.9 }),
    cut: k.mat(k.KIND.stone, '#715B52', { flood: 0.9 }),
    bronze: k.mat(k.KIND.patina, '#4A4A38', { flood: 0.35 }),
    fluted: k.mat(k.KIND.patina, '#4A4A38', { pattern: k.PATTERN.flutes, param: 16, flood: 0.35 }),
    statue: { ...k.M.statueBronze, aux: 45 },
  };
  SPH.forEach((s, i) => {
    g.push().at(s.x, 0, s.z);
    // the pedestal: a plinth, the die with a moulded cornice
    g.mat(M.granite);
    g.box({ w: PED.l + 0.5, h: 0.45, d: PED.w + 0.5 });
    g.mat(M.polished);
    g.box({ w: PED.l, h: PED.h - 0.75, d: PED.w, y: 0.45 });
    g.mat(M.granite);
    g.box({ w: PED.l + 0.25, h: 0.3, d: PED.w + 0.25, y: PED.h - 0.3 });
    // the sphinx on top, looking along the embankment at its twin
    g.push().at(0, PED.h, 0).rotY(s.face > 0 ? 90 : -90);
    statue(g, M, i, env);
    g.pop();
    g.pop();
  });
  for (const [x, z] of LAMPS) {
    g.push().at(x, 0, z);
    lampColumn(g, M);
    g.pop();
  }
  for (const [x, z] of BENCHES) {
    g.push().at(x, 0, z);
    bench(g, M);
    g.pop();
  }
  // the inscriptions: on the long side of each pedestal that faces the river
  if (!g.far) {
    for (const s of SPH) {
      g.text({ text: TEXT, x: s.x, y: 1.75, z: s.z + PED.w / 2 + 0.01, h: 0.13, w: PED.l - 1.2, mat: k.M.gold, font: 'serif' });
    }
  }
  return g;
}

export function collision(c) {
  for (const s of SPH) c.box({ x: s.x, z: s.z, w: PED.l + 0.5, d: PED.w + 0.5, y0: 0, y1: PED.h });
  for (const [x, z] of LAMPS) c.box({ x, z, w: 1.0, d: 1.0, y0: 0, y1: 4.2 });
  for (const [x, z] of BENCHES) {
    c.box({ x, z: z - BENCH.rOut + 0.4, w: 2 * BENCH.rOut, d: 0.8, y0: 0, y1: BENCH.back });
    for (const s of [-1, 1]) c.box({ x: x + s * (BENCH.rIn + BENCH.rOut) / 2, z: z - 0.25, w: BENCH.rOut - BENCH.rIn, d: 1.9, y0: 0, y1: BENCH.back });
  }
}
