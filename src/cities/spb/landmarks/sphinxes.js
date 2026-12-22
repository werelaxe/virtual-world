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
 * a heavy smooth lion's body with the tail round the haunch, 4.9 m long (without the baked file the kit's sphinx,
 * `kit/beast/sphinx.js`, stands in) on its own slab 5.24 m long, rounded behind, its edges worn and broken, with a band
 * of hieroglyphs round it (signs made up of bars, discs and cartouches: they read as writing, they are not the real text). Pedestal ≈ 6.4 × 2.6 m and 2.7 m high
 * [E] with the gilt inscription on its river face. The stone is drawn `#AC8B7E`: the dossier's `#A9766C` [E] came
 * out terracotta next to photographs of the grey-pink granite.
 *
 * The furniture of the landing, all bronze: a papyrus column (an unlit candelabrum) on a granite post on either side of
 * the head of the stair, and two half-round granite benches that end in winged lions: Empire monopods, a lion's head
 * and breast on one clawed leg with the wings swept out behind, the two of a bench facing each other across it (recipe
 * `quay-lion`, scripts/beasts/quay.js; the kit's griffin stands in without the file). Shapes and sizes of both are
 * measured on a photograph of the quay from across the Neva: columns 2.9 m, lions 1.25 m, about 5 m from lion to lion.
 * The generic embankment draws the pier as a flat deck without the stair, so the benches, which in the city stand
 * half-way down the descent, are set on the deck behind the lamp columns [E]. OpenStreetMap knows the landing only as
 * a `pier` without a surface, which the ground layers floor with boards: the granite paving is laid here (`DECK`).
 */
import { rng } from '../../../core/rng.js';
import { Finish, grid, noise3, smooth } from '../../../world/landmark/kit/beast/mesh.js';
import { drawSculpt, sculptFiles } from '../../../world/landmark/sculpt.js';
import { ownLight } from '../../../world/landmark/kit/beast/light.js';
import sphinxFar from './beasts/sphinx-amenhotep.far.js';

const SPH = [{ x: 21.25, z: -0.2, face: -1 }, { x: -21.25, z: 0.1, face: 1 }];
const PED = { l: 6.4, w: 2.6, h: 2.7 };
/** The statue: the length of the animal, and its own slab (length, half width, height, the radius of its rear). */
const L = 4.9;
const SLAB = { z0: -2.5, z1: 2.74, hw: 0.88, h: 0.58, r: 0.55 };
/** The lamp columns `[x, z]` and the benches (the back of the half circle; it opens towards the river). */
const LAMPS = [[10, 0.55], [-10, 0.55]];
const BENCHES = [[14.15, 0.75], [-14.15, 0.75]];
/** Radii of the seat's edge, the seat's back and the outer face; half the angle of the arc (degrees); heights; the
 * lions: how far from the middle, how far from the back, how high to the crown. */
const BENCH = { rIn: 2.12, rSeat: 2.62, rOut: 2.88, half: 62, seat: 0.47, back: 1.08, lion: { x: 2.36, z: 1.85, h: 1.25, base: 0.09 } };
/** The floor of the landing in the model's frame, `[x0, x1, z0, z1]`: the mapped outline of the pier. The slabs: how deep
 * a row, how long a slab, how far it stands over the ground. */
const DECK = [[-19.05, 19.05, -3.38, 4.05], [-20.85, -19.05, 2.2, 4.05], [19.05, 20.85, 2.0, 4.05]];
const SLABS = { row: 0.93, long: 1.45, h: 0.022, joint: 0.01 };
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
    ...BENCHES.map(([x, z]) => ({ x, z: z + 1.2, r: 3.2, props: true })),
    ...LAMPS.map(([x, z]) => ({ x, z, r: 1.2, props: true })),
  ],
  flood: { color: '#FFE6C8', strength: 0.8, axes: true },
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

/**
 * The slab after three and a half thousand years: the plan `pts` (closed, x-z), `h` high, its edges rounded and chipped, the
 * lower edge and the front corners broken away. The band of the inscription, 0.1 to 0.46 m up, stays true.
 */
function wornSlab(g, pts, h, seed) {
  // the outline in even steps, the corners cut a little
  const line = [], step = 0.065;
  for (let i = 0; i < pts.length; i++) {
    const a = pts[i], b = pts[(i + 1) % pts.length], l = Math.hypot(b[0] - a[0], b[1] - a[1]);
    if (l < 1e-6) continue;
    const n = Math.max(1, Math.round(l / step));
    for (let q = 0; q < n; q++) line.push([a[0] + ((b[0] - a[0]) * q) / n, a[1] + ((b[1] - a[1]) * q) / n]);
  }
  const N = line.length, out = [];
  let area = 0;
  for (let i = 0; i < N; i++) area += line[i][0] * line[(i + 1) % N][1] - line[(i + 1) % N][0] * line[i][1];
  const turn = area > 0 ? 1 : -1;
  for (let i = 0; i < N; i++) {
    const a = line[(i + N - 1) % N], b = line[(i + 1) % N], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
    out.push([(turn * (b[1] - a[1])) / l, (-turn * (b[0] - a[0])) / l]);
  }
  const z1 = Math.max(...pts.map((p) => p[1])), hw = Math.max(...pts.map((p) => p[0]));
  const loss = (x, z, y) => {
    const n = (f, q) => noise3(x * f + q, y * f * 0.8 + seed * 17.3, z * f - q);
    const front = smooth(z1 - 0.9, z1 - 0.1, z), corner = Math.exp(-(((hw - Math.abs(x)) ** 2 + (z1 - z) ** 2) / 0.03));
    const low = smooth(0.13, 0, y) * (0.016 + 0.13 * (0.5 + 0.8 * front) * Math.max(0, n(1.9, 3.1)));
    const top = smooth(h - 0.09, h, y) ** 2 * (0.014 + 0.06 * Math.max(0, n(2.6, 8.7)));
    return low + top + corner * (0.02 + 0.05 * smooth(0.12, 0.02, y) + 0.05 * smooth(h - 0.1, h, y) * Math.max(0, 0.4 + n(3, 1))) + 0.0035 * n(11, 5);
  };
  const ys = [0, 0.03, 0.065, 0.1, 0.2, 0.33, h - 0.1, h - 0.05, h - 0.02, h - 0.006, h];
  const rows = ys.map((y) => line.map((p, i) => {
    const d = loss(p[0], p[1], y);
    return [p[0] - out[i][0] * d, y, p[1] - out[i][1] * d];
  }));
  const F = new Finish(g, 1.2, true);
  grid(g, F, rows, { closed: true, flip: turn > 0, cav: rows.map((r, j) => r.map(() => (j < 2 ? 0.35 : 0.05))) });
  g.face(rows[rows.length - 1].map((p) => [p[0], h, p[2]]), { concave: true });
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
  if (g.near) wornSlab(g, pts, h, seed);
  else g.prism({ pts, y0: 0, h, smooth: false });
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
  if (g.far) {
    g.lathe({ profile: [[0.3, y0], [0.17, y0 + 0.3], [0.14, y0 + 2.4], [0.36, y0 + 2.8], [0, y0 + 2.86]], segments: 5 });
    return;
  }
  // `[height, radius, clawed feet, leaves, stems]`: a foot of four claws, the bulb of the papyrus in its leaves, the
  // shaft of eight stems, five bands, the open flower and the flat dish on it
  const ST = [
    [0, 0.2, 0.17], [0.035, 0.2, 0.18], [0.09, 0.19, 0.165], [0.15, 0.175, 0.11], [0.22, 0.16, 0.05], [0.28, 0.15, 0.015], [0.3, 0.172], [0.33, 0.176], [0.35, 0.155],
    [0.38, 0.165, 0, 0.012], [0.44, 0.2, 0, 0.022], [0.52, 0.212, 0, 0.026], [0.62, 0.2, 0, 0.026], [0.72, 0.18, 0, 0.018], [0.78, 0.166, 0, 0.004, 0.01],
    [1.2, 0.16, 0, 0, 0.014], [1.7, 0.15, 0, 0, 0.014], [2.18, 0.137, 0, 0, 0.013], [2.2, 0.15], [2.23, 0.153], [2.25, 0.14], [2.27, 0.15], [2.3, 0.153], [2.32, 0.14], [2.34, 0.15], [2.37, 0.153], [2.39, 0.138],
    [2.42, 0.142, 0, 0.012], [2.52, 0.16, 0, 0.018], [2.62, 0.195, 0, 0.022], [2.7, 0.245, 0, 0.022], [2.76, 0.31, 0, 0.014], [2.78, 0.37], [2.8, 0.392], [2.835, 0.396], [2.85, 0.385], [2.84, 0.33], [2.82, 0.2], [2.815, 0.02],
  ];
  const rows = g.lod === 'near' ? ST : ST.filter((_, i) => [0, 2, 4, 6, 10, 12, 15, 17, 19, 27, 30, 33, 35, 38].includes(i));
  const n = g.lod === 'near' ? 64 : 12;
  grid(g, new Finish(g, 1.2, true), rows.map(([y, r, claw = 0, leaf = 0, stem = 0]) => Array.from({ length: n }, (_, j) => {
    const a = (j / n) * Math.PI * 2, c = Math.cos(2 * a) ** 2, w = Math.abs(Math.cos(4 * a));
    const q = r + claw * c * c * c + leaf * (w ** 0.7 - 0.4) + stem * (w ** 0.6 - 0.5);
    return [Math.sin(a) * q, y0 + y, Math.cos(a) * q];
  })), { closed: true, flip: false });
}

/** The granite paving of the landing: rows of slabs in running bond, no two of quite the same length or tone. */
function paving(g, M) {
  if (g.far) return;
  for (const [x0, x1, z0, z1] of DECK) {
    if (!g.near) {
      g.mat(M.slabs[0]).box({ w: x1 - x0, h: 0.035, d: z1 - z0, x: (x0 + x1) / 2, z: (z0 + z1) / 2, open: 'b' });
      continue;
    }
    // the joints: a darker bed just under the slabs
    g.mat(M.bed).box({ w: x1 - x0, h: SLABS.h - 0.008, d: z1 - z0, x: (x0 + x1) / 2, z: (z0 + z1) / 2, open: 'b' });
    const R = rng('sphinx-landing', x0), rows = Math.max(1, Math.round((z1 - z0) / SLABS.row)), dz = (z1 - z0) / rows;
    for (let i = 0; i < rows; i++) {
      let x = x0;
      let l = SLABS.long * (i % 2 ? 0.5 : 1) * R.range(0.9, 1.1);
      while (x < x1 - 0.02) {
        // no sliver at the end of a row
        const e = x1 - (x + l) < 0.5 ? x1 : x + l;
        g.mat(M.slabs[Math.floor(R.next() * 3)]);
        g.box({ w: e - x - SLABS.joint, h: SLABS.h, d: dz - SLABS.joint, x: (x + e) / 2, z: z0 + (i + 0.5) * dz, open: 'b' });
        x = e;
        l = SLABS.long * R.range(0.85, 1.15);
      }
    }
  }
}

/** A half-round granite bench that opens towards +z, its back at z = 0; a winged lion at either end, facing the other. */
function bench(g, M, env) {
  const B = BENCH, D = Math.PI / 180;
  const n = g.seg(36, 12, 5);
  const arc = (ra, rb, half = B.half) => {
    const at = (r, i) => {
      const a = (-half + (2 * half * i) / n) * D;
      return [r * Math.sin(a), B.rOut - r * Math.cos(a)];
    };
    const pts = [];
    for (let i = 0; i <= n; i++) pts.push(at(ra, i));
    for (let i = n; i >= 0; i--) pts.push(at(rb, i));
    return pts;
  };
  g.mat(M.granite);
  // the seat on its base, the back with its coping
  g.prism({ pts: arc(B.rSeat, B.rIn + 0.08), y0: 0, h: B.seat - 0.1 });
  g.prism({ pts: arc(B.rSeat, B.rIn), y0: B.seat - 0.1, h: 0.1 });
  g.prism({ pts: arc(B.rOut, B.rSeat), y0: 0, h: B.back - 0.1 });
  g.prism({ pts: arc(B.rOut + 0.04, B.rSeat - 0.04, B.half + 0.8), y0: B.back - 0.1, h: 0.1 });
  const l = B.lion;
  for (const s of [-1, 1]) {
    g.mat(M.granite);
    g.box({ w: 0.72, h: l.base, d: 0.56, x: s * (l.x - 0.12), z: l.z });
    if (g.far) continue; // a pixel or two
    g.mat(M.statue);
    g.push().at(s * l.x, l.base + 0.035, l.z).rotY(-90 * s);
    const from = g.nv;
    if (!drawSculpt(g, env, 'quay-lion', { height: l.h })) g.griffin({ total: 0.95, wing: 1.1, tail: s, detail: 'medium' });
    ownLight(g, from);
    g.pop();
  }
}

export const sculpts = (q) => sculptFiles(['sphinx-amenhotep', 'quay-lion'], q, (name) => new URL(`./beasts/${name}.vws`, import.meta.url));

export function build(k, env) {
  const g = k.geo(env);
  const M = {
    // floodlight weights live in the materials (`g.mat` sets the weight): the sphinxes are what is lit, their
    // pedestals half as much (at one weight the pale granite burned white), the bronze furniture hardly
    granite: k.mat(k.KIND.stone, '#A8938B', { pattern: k.PATTERN.ashlar, param: 45, flood: 0.3 }),
    polished: k.mat(k.KIND.polished, '#9A8A84', { flood: 0.3 }),
    slabs: ['#98877F', '#A08F87', '#8F8078'].map((c) => k.mat(k.KIND.stone, c, { flood: 0.25 })),
    bed: k.mat(k.KIND.stone, '#5E524C', { flood: 0.2 }),
    // (`marble`: worn granite is half matt, and of the stones only this kind is modelled by the lamps at night)
    aswan: k.mat(k.KIND.marble, '#AC8B7E', { flood: 1 }),
    cut: k.mat(k.KIND.stone, '#715B52', { flood: 0.3 }),
    bronze: k.mat(k.KIND.patina, '#3C463C', { flood: 0.35 }),
    statue: k.mat(k.KIND.patina, '#3C463C', { flood: 0.35 }),
  };
  paving(g, M);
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
    const from = g.nv;
    statue(g, M, i, env);
    ownLight(g, from);
    g.pop();
    g.pop();
  });
  for (const [x, z] of LAMPS) {
    g.push().at(x, 0, z);
    const from = g.nv;
    lampColumn(g, M);
    ownLight(g, from);
    g.pop();
  }
  for (const [x, z] of BENCHES) {
    g.push().at(x, 0, z);
    bench(g, M, env);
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
    const e = BENCH.rOut * Math.sin((BENCH.half * Math.PI) / 180);
    c.box({ x, z: z + 0.35, w: 2.9, d: 0.8, y0: 0, y1: BENCH.back });
    for (const s of [-1, 1]) {
      c.box({ x: x + s * (e - 0.5), z: z + 0.95, w: 1.0, d: 1.3, y0: 0, y1: BENCH.back });
      c.box({ x: x + s * (BENCH.lion.x + 0.05), z: z + BENCH.lion.z, w: 1.0, d: 0.5, y0: 0, y1: 1.3 });
    }
  }
}
