/**
 * Летний сад: the Neva fence (Yuri Felten with Pyotr Yegorov, 1770–1784). Dossier: docs/style/landmarks.md §3.16.
 * The Summer Palace, the Krylov monument and the porphyry vase are their own models; the trees, the trellis walls
 * and the green architecture of the plan (`summer-garden/plan.js`: berceaux, cabinets, bosquet gates, the basins
 * of the fountains, the booths at the gates) belong to the vegetation system, which builds them per tile
 * (src/world/vegetation/treillage.js). This model only clears their ground: the generic fountains of the props
 * layer, the short fences the lattice gates replace, and the mapped booths (`replaces`).
 *
 * Local frame: origin = the middle of the mapped fence line, +z = azimuth 335.7° (the fence's outer face,
 * towards the Neva; the dossier rounds it to 340°), so the fence lies on z = 0 from the Fontanka end (−x) to the
 * Swan Canal end (+x), and the garden is at −z.
 *
 * The fence [M for its line and gates, S:W for the counts]: 236 m, 36 columns of pink-grey granite (5 m to the
 * cap) on a pink granite plinth, topped alternately by a tall vase and a squat urn; 32 sections of square iron
 * pickets 0.14 m apart with gilded spearheads, a band two-thirds up, a gilded rosette in a square frame in the
 * middle of each section and a gilded running ornament under the top rail; three gates (the middle one on the
 * main alley), denser and gilded. Black and gold, nothing else. The gates stand open, as they do while the garden
 * receives visitors: a footway goes through each, so its two leaves are swung in against the columns (`leaves`),
 * nothing spans the opening, and each leaf stops who walks into it.
 *
 * The statues: the 91 mapped artworks inside the garden are their own models, `summer-garden-statues-<key>.js`,
 * one per stretch of alley, each statue carved from its dossier record (`summer-garden/statuary.js`, `specs.js`,
 * `statues.js`), so that only the statues near the player are drawn in full.
 */

import { BOOTHS, FENCES, FOUNTAINS, GATES as BOSQUET_GATES } from './summer-garden/plan.js';

const L = 117.99; // half the length of the fence
export const GATES = [{ x: -28.95, w: 4.5 }, { x: 17.7, w: 6.2, main: true }, { x: 64.24, w: 4.5 }];
const PLINTH = 0.8, COL_H = 5.0, PICKET_TOP = 4.45;
const GATE_TOP = (q) => (q.main ? 5.3 : 4.8);
/** Where a gate leaf hangs: clear of the foot of its column; how far it stands open (degrees from the line of the fence). */
const HINGE = 0.64, OPEN = 85;

/** The 36 column axes along the fence: the ends, both sides of every gate, the rest spread evenly. */
function columns() {
  const fixed = [-L + 0.6, L - 0.6];
  for (const g of GATES) fixed.push(g.x - g.w / 2 - 0.55, g.x + g.w / 2 + 0.55);
  fixed.sort((a, b) => a - b);
  const runs = [];
  for (let i = 0; i + 1 < fixed.length; i += 2) runs.push([fixed[i], fixed[i + 1]]);
  const total = runs.reduce((s, r) => s + r[1] - r[0], 0);
  const n = runs.map((r) => Math.round(((r[1] - r[0]) / total) * 32));
  let diff = 32 - n.reduce((a, b) => a + b, 0);
  for (let i = 0; diff !== 0; i = (i + 1) % n.length) {
    n[i] += Math.sign(diff);
    diff -= Math.sign(diff);
  }
  const xs = [];
  runs.forEach((r, i) => {
    for (let j = 0; j <= n[i]; j++) xs.push(r[0] + ((r[1] - r[0]) * j) / n[i]);
  });
  return xs;
}

const clear = [];
for (let x = -L; x <= L + 0.1; x += 9.8) clear.push({ x, z: 0, r: 5.5, props: false, barriers: true });
// the fountains and the bosquet gates are drawn from the garden's plan
for (const f of FOUNTAINS) clear.push({ x: f.x, z: f.z, r: f.r + 1.5, props: ['fountain'], barriers: false });
for (const g of BOSQUET_GATES) clear.push({ x: g.x, z: g.z, r: 3.4, props: ['gate'], barriers: true });
// the lattice fences of the ponds and of the Aviary stand on mapped fence lines: a barrier goes when every vertex
// of it lies in a zone, so a small zone on each vertex takes these fences and nothing else
for (const f of FENCES) for (const p of f.pts) clear.push({ x: p[0], z: p[1], r: 0.6, props: false, barriers: true });
// the generic masonry gate posts mapped in the hedges of the Coffee House's forecourt
clear.push({ x: -55, z: -200, r: 2.2, props: false, barriers: true }, { x: -57.15, z: -181.2, r: 2.4, props: false, barriers: true });

export const meta = {
  id: 'summer-garden',
  name: 'Летний сад',
  // the booths, and the roof mapped over the foundations in the Menagerie pond: a flat disc hanging in the air
  replaces: [...BOOTHS.map((b) => b.id)],
  at: { e: 1031.27, n: 909.42 },
  facing: 335.71,
  ground: 'curb',
  radius: 125,
  height: 6.3,
  clear,
  flood: { color: '#FFE6C4', strength: 0.9 },
  studio: { detail: [17.7, 3, 0, 14, 20, 8] },
};

function mats(k) {
  const K = k.KIND;
  return {
    granite: k.mat(K.polished, '#A8938B'),
    plinth: k.mat(K.stone, '#98736B', { pattern: 'ashlar', param: 60 }),
    iron: k.mat(K.iron, '#1C1E1F'),
    gold: k.M.gold,
  };
}

export function build(k, env) {
  const g = k.geo(env);
  const m = mats(k);
  fence(k, g, m);
  return g;
}

/* ---------------------------------------------------------------------------------------------------------- */

function fence(k, g, m) {
  const xs = columns();
  const isGate = (a, b) => GATES.find((q) => Math.abs((a + b) / 2 - q.x) < 0.8);
  // the granite plinth under the iron sections (not across the gates)
  g.mat(m.plinth).flood(0.7);
  for (let i = 0; i + 1 < xs.length; i++) {
    if (isGate(xs[i], xs[i + 1])) continue;
    g.box({ w: xs[i + 1] - xs[i], h: PLINTH, d: 0.95, x: (xs[i] + xs[i + 1]) / 2, open: 'b' });
  }
  // the columns, with a vase or an urn on top by turns
  const col = (tall) =>
    g.part((p) => {
      p.mat(m.granite).flood(0.8);
      p.box({ w: 1.15, h: 1.25, d: 1.15, open: 'b' });
      if (p.far) p.box({ w: 0.8, h: COL_H - 1.25, d: 0.8, y: 1.25, open: 'b' });
      else {
        if (p.near) p.lathe({ profile: [[0.5, 1.25], [0.5, 1.35], [0.42, 1.45], [0.4, 4.45], [0.46, 4.55]], segments: 16, crease: 40 });
        else p.lathe({ profile: [[0.42, 1.25], [0.4, 4.45], [0.46, 4.55]], sides: 6, crease: 20 });
        p.box({ w: 1.0, h: 0.45, d: 1.0, y: 4.55 });
      }
      p.push().at(0, COL_H, 0);
      if (p.near) {
        if (tall) p.vase({ type: 'amphora', h: 1.25 });
        else p.vase({ type: 'urn', h: 0.85 });
      } else {
        // the same outlines as six-sided lathes: at 600 m and more only the silhouette is left
        const prof = tall
          ? [[0.16, 0], [0.3, 0.12], [0.38, 0.55], [0.26, 0.95], [0.13, 1.05], [0.2, 1.18], [0, 1.25]]
          : [[0.16, 0], [0.3, 0.1], [0.4, 0.42], [0.34, 0.66], [0.2, 0.74], [0, 0.85]];
        if (p.far) p.lathe({ profile: [[0.3, 0], [0.38, 0.5], [0, tall ? 1.25 : 0.85]], sides: 4, crease: 20 });
        else p.lathe({ profile: prof, sides: 6, crease: 20 });
      }
      p.pop();
    });
  const tall = col(true), squat = col(false);
  xs.forEach((x, i) => g.put(i % 2 ? squat : tall, x, 0, 0));
  if (g.far) return;
  // the iron sections and the gates
  for (let i = 0; i + 1 < xs.length; i++) {
    const gate = isGate(xs[i], xs[i + 1]);
    if (!gate) section(g, m, xs[i] + 0.5, xs[i + 1] - 0.5);
    else {
      for (const q of leaves(gate)) {
        g.push().at(q.x, 0, 0).rotY(q.deg);
        leaf(g, m, q.w, GATE_TOP(gate), gate.main);
        g.pop();
      }
    }
  }
}

/** The two leaves of a gate, where they hang when open: hinge, turn (degrees, `rotY`), width. */
export function leaves(q) {
  const half = q.w / 2 + 0.55 - HINGE;
  return [{ x: q.x - half, deg: OPEN, w: half - 0.03 }, { x: q.x + half, deg: 180 - OPEN, w: half - 0.03 }];
}

/** A gilded rosette of eight lobed petals round a boss, on both faces of a section. */
function rose(g, x, y, r) {
  for (const s of [-1, 1]) {
    g.push().at(x, y, s * 0.035).rotX(s * 90);
    g.lathe({ profile: [[0.001, -0.07], [r * 0.95, -0.06], [r, -0.03], [r * 0.55, 0], [0.001, 0]], segments: g.seg(24, 12), lobes: 8, lobeDepth: 0.32 });
    g.lathe({ profile: [[0.001, -0.01], [r * 0.38, 0], [r * 0.3, 0.035], [0.001, 0.05]], segments: g.seg(12, 8), lobes: 12, lobeDepth: 0.12 });
    g.pop();
  }
}

/**
 * One leaf of a gate from its hinge (x = 0) to the stile that meets the other leaf (x = w): a frame of its own, denser
 * pickets, a rosette in a square frame below, a garland under the top rail; on the rail a gilded C-scroll and its half
 * of the wreathed medallion that crowns the closed gate.
 */
function leaf(g, m, w, top, main) {
  const y0 = 0.06, band = top * 0.66, low = top * 0.34;
  g.mat(m.iron).flood(0.6);
  if (g.mid) {
    for (const y of [y0, band, top - 0.32]) g.box({ w, h: 0.08, d: 0.06, x: w / 2, y, open: 'lr' });
    for (const x of [0.04, w - 0.04]) g.box({ w: 0.08, h: top - y0, d: 0.08, x, y: y0, open: 'b' });
    g.mat({ pattern: 10, param: 14 });
    g.quad([0, y0, 0.02], [w, y0, 0.02], [w, top, 0.02], [0, top, 0.02]);
    g.quad([w, y0, -0.02], [0, y0, -0.02], [0, top, -0.02], [w, top, -0.02]);
    return;
  }
  for (const y of [y0, y0 + 0.62, band, top - 0.32]) g.box({ w: w - 0.1, h: 0.07, d: 0.055, x: w / 2, y, open: 'lr' });
  g.box({ w: 0.09, h: top - y0 + 0.02, d: 0.09, x: 0.045, y: y0 });
  g.box({ w: 0.08, h: top - y0 + 0.02, d: 0.08, x: w - 0.04, y: y0 });
  // the hinge pins let into the column
  for (const y of [0.55, top - 0.75]) g.box({ w: 0.24, h: 0.09, d: 0.07, x: -0.08, y });
  const n = Math.max(2, Math.round((w - 0.18) / 0.12)), px = (i) => 0.09 + ((i + 0.5) * (w - 0.17)) / n;
  for (let i = 0; i < n; i++) g.box({ w: 0.026, h: top - y0, d: 0.026, x: px(i), y: y0, open: 'tb' });
  // short bars between the pickets at the foot, so that no dog slips through
  for (let i = 0; i + 1 < n; i++) g.box({ w: 0.02, h: 0.72, d: 0.02, x: (px(i) + px(i + 1)) / 2, y: y0, open: 'b' });
  // the square frame of the lower rosette
  const xc = w / 2, fr = Math.min(0.5, w * 0.3), ft = 0.05;
  for (const sy of [-1, 1]) g.box({ w: 2 * fr, h: ft, d: 0.05, x: xc, y: low + sy * fr - ft / 2 });
  for (const sx of [-1, 1]) g.box({ w: ft, h: 2 * fr, d: 0.05, x: xc + sx * fr, y: low - fr });
  g.mat(m.gold).flood(0.9);
  rose(g, xc, low, fr * 0.68);
  rose(g, xc, band + 0.035, 0.2);
  for (const sx of [-1, 1]) for (const sy of [-1, 1]) g.ball({ r: 0.05, x: xc + sx * fr, y: low + sy * fr, segments: 6, rings: 4 });
  for (let i = 0; i < n; i++) {
    g.lathe({ profile: [[0.026, top], [0.045, top + 0.07], [0, top + 0.24]], sides: 4, x: px(i) });
    g.lathe({ profile: [[0.018, 0.78 + y0], [0.034, 0.83 + y0], [0, 0.95 + y0]], sides: 4, x: px(i) });
  }
  const nsw = Math.max(2, Math.round(w / 0.7));
  for (const sz of [0.045, -0.045]) {
    for (let i = 0; i < nsw; i++) g.garland([0.1 + (i * (w - 0.2)) / nsw, top - 0.38, sz], [0.1 + ((i + 1) * (w - 0.2)) / nsw, top - 0.38, sz], 0.14, 0.02);
    g.garland([0.14, top - 0.75, sz], [w - 0.12, top - 0.75, sz], 0.32, 0.035);
  }
  // its half of the crown: the medallion is cut at the meeting stile, the scroll leans against it
  const R = main ? 0.42 : 0.32, half = [], rim = [], scroll = [];
  for (let i = 0; i <= 14; i++) {
    const a = Math.PI * (0.5 + i / 14);
    half.push([w + Math.cos(a) * R * 0.78, top + 0.12 + R + Math.sin(a) * R]);
    rim.push([w - 0.02 + Math.cos(a) * R * 0.86, top + 0.12 + R + Math.sin(a) * R * 1.1, 0]);
  }
  g.extrude({ pts: half, z0: -0.03, z1: 0.03 });
  g.tube({ path: rim, r: 0.045 });
  g.ball({ r: 0.085, x: w - 0.05, y: top + 0.2 + R * 2.1, segments: 8, rings: 5 });
  for (let i = 0; i <= 18; i++) {
    const t = i / 18, a = Math.PI * (-0.42 + 1.9 * t), rr = R * (1 - 0.62 * t);
    scroll.push([w - R * 1.72 + rr * Math.cos(a), top + 0.03 + R * 0.86 + rr * Math.sin(a) * 0.88, 0]);
  }
  g.tube({ path: scroll, r: 0.028 });
  // and a long low one that runs out to the hinge
  const tail = [];
  for (let i = 0; i <= 14; i++) {
    const t = i / 14;
    tail.push([w - R * 1.75 - t * (w - R * 1.75 - 0.2), top + 0.09 + 0.2 * (1 - t) ** 1.6 + 0.05 * Math.sin(t * Math.PI * 2), 0]);
  }
  g.tube({ path: tail, r: 0.024 });
}

/** One iron section from x = a to x = b: pickets, rails, the band, rosette, ornament. */
function section(g, m, a, b) {
  const y0 = PLINTH, top = PICKET_TOP;
  const L2 = b - a, xc = (a + b) / 2;
  const band = y0 + (top - y0) * 0.66;
  g.mat(m.iron).flood(0.6);
  for (const y of [y0 + 0.12, band, top - 0.32]) g.box({ w: L2, h: 0.07, d: 0.06, x: xc, y, open: 'lr' });
  if (g.mid) {
    g.mat({ pattern: 10, param: 14 });
    g.quad([a, y0, 0.02], [b, y0, 0.02], [b, top, 0.02], [a, top, 0.02]);
    g.quad([b, y0, -0.02], [a, y0, -0.02], [a, top, -0.02], [b, top, -0.02]);
    return;
  }
  const n = Math.max(2, Math.round(L2 / 0.14));
  const px = (i) => a + ((i + 0.5) * L2) / n;
  for (let i = 0; i < n; i++) g.box({ w: 0.028, h: top - y0, d: 0.028, x: px(i), y: y0, open: 'tb' });
  g.mat(m.gold).flood(0.9);
  for (let i = 0; i < n; i++) g.lathe({ profile: [[0.028, top], [0.048, top + 0.07], [0, top + 0.24]], sides: 4, x: px(i) });
  // the gilded running ornament under the top rail: small swags
  const nsw = Math.max(2, Math.round(L2 / 0.75));
  for (let i = 0; i < nsw; i++) {
    const u0 = a + (i * L2) / nsw, u1 = a + ((i + 1) * L2) / nsw;
    g.garland([u0, top - 0.38, 0.04], [u1, top - 0.38, 0.04], 0.14, 0.02);
  }
  // a rosette in an open iron square in the middle of the section, on the band (the pickets run on behind it), with a
  // gilded bead at each corner
  g.mat(m.iron).flood(0.6);
  const fr = 0.5, ft = 0.05;
  for (const sy of [-1, 1]) g.box({ w: 2 * fr, h: ft, d: 0.05, x: xc, y: band + sy * fr - ft / 2 });
  for (const sx of [-1, 1]) g.box({ w: ft, h: 2 * fr, d: 0.05, x: xc + sx * fr, y: band - fr });
  g.mat(m.gold).flood(0.9);
  rose(g, xc, band, 0.34);
  for (const sx of [-1, 1]) for (const sy of [-1, 1]) g.ball({ r: 0.05, x: xc + sx * fr, y: band + sy * fr, z: 0, segments: 6, rings: 4 });
}

export function collision(c) {
  const xs = columns();
  for (const x of xs) c.box({ x, z: 0, w: 1.15, d: 1.15, y0: 0, y1: COL_H });
  for (let i = 0; i + 1 < xs.length; i++) {
    const mid = (xs[i] + xs[i + 1]) / 2;
    const gate = GATES.find((q) => Math.abs(mid - q.x) < 0.8);
    if (gate) {
      // the way is free between the open leaves; a leaf itself is not
      for (const q of leaves(gate)) {
        const t = (q.deg * Math.PI) / 180;
        c.box({ x: q.x + (Math.cos(t) * q.w) / 2, z: -(Math.sin(t) * q.w) / 2, w: q.w, d: 0.1, deg: q.deg, y0: 0, y1: GATE_TOP(gate) });
      }
      continue;
    }
    c.box({ x: mid, z: 0, w: xs[i + 1] - xs[i], d: 0.6, y0: 0, y1: PICKET_TOP });
  }
}
