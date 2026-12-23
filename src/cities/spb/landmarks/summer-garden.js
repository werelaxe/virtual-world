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
 * main alley), denser and gilded. Black and gold, nothing else.
 *
 * The statues: the 91 mapped artworks inside the garden are their own models, `summer-garden-statues-<key>.js`,
 * one per stretch of alley, each statue carved from its dossier record (`summer-garden/statuary.js`, `specs.js`,
 * `statues.js`), so that only the statues near the player are drawn in full.
 */

import { BOOTHS, FENCES, FOUNTAINS, GATES as BOSQUET_GATES } from './summer-garden/plan.js';

const L = 117.99; // half the length of the fence
const GATES = [{ x: -28.95, w: 4.5 }, { x: 17.7, w: 6.2, main: true }, { x: 64.24, w: 4.5 }];
const PLINTH = 0.8, COL_H = 5.0, PICKET_TOP = 4.45;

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
  replaces: [...BOOTHS.map((b) => b.id), 311015902],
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
    section(g, m, xs[i] + 0.5, xs[i + 1] - 0.5, gate);
  }
}

/** One iron section from x = a to x = b (or a gate): pickets, rails, the band, rosette, ornament. */
function section(g, m, a, b, gate) {
  const y0 = gate ? 0 : PLINTH, top = gate ? (gate.main ? 5.3 : 4.8) : PICKET_TOP;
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
  const pitch = gate ? 0.12 : 0.14;
  const n = Math.max(2, Math.round(L2 / pitch));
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
  // a rosette in a square frame in the middle of the section, on the band: a gilded flower of eight lobed petals
  // round a boss, held in an open iron square (the pickets run on behind it), with a gilded bead at each corner
  const rose = (x, y, r) => {
    for (const s of [-1, 1]) {
      g.push().at(x, y, s * 0.035).rotX(s * 90);
      g.lathe({ profile: [[0.001, -0.07], [r * 0.95, -0.06], [r, -0.03], [r * 0.55, 0], [0.001, 0]], segments: g.seg(24, 12), lobes: 8, lobeDepth: 0.32 });
      g.lathe({ profile: [[0.001, -0.01], [r * 0.38, 0], [r * 0.3, 0.035], [0.001, 0.05]], segments: g.seg(12, 8), lobes: 12, lobeDepth: 0.12 });
      g.pop();
    }
  };
  g.mat(m.iron).flood(0.6);
  const fr = 0.5, ft = 0.05;
  for (const sy of [-1, 1]) g.box({ w: 2 * fr, h: ft, d: 0.05, x: xc, y: band + sy * fr - ft / 2 });
  for (const sx of [-1, 1]) g.box({ w: ft, h: 2 * fr, d: 0.05, x: xc + sx * fr, y: band - fr });
  g.mat(m.gold).flood(0.9);
  rose(xc, band, 0.34);
  for (const sx of [-1, 1]) for (const sy of [-1, 1]) g.ball({ r: 0.05, x: xc + sx * fr, y: band + sy * fr, z: 0, segments: 6, rings: 4 });
  if (gate) {
    // the gates: rosettes on both leaves, two light garlands per face, and over the middle a crowning medallion
    // between two C-scrolls (gilded); the leaves meet in a heavier middle stile
    for (const t of [0.25, 0.75]) rose(a + L2 * t, y0 + (top - y0) * 0.35, 0.3);
    g.mat(m.iron).flood(0.6);
    g.box({ w: 0.08, h: top - y0, d: 0.08, x: xc, y: y0 });
    g.mat(m.gold).flood(0.9);
    for (const sz of [0.05, -0.05]) {
      g.garland([a + 0.15, top - 0.75, sz], [xc - 0.08, top - 0.75, sz], 0.32, 0.035);
      g.garland([xc + 0.08, top - 0.75, sz], [b - 0.15, top - 0.75, sz], 0.32, 0.035);
    }
    const R = gate.main ? 0.42 : 0.32;
    g.push().at(xc, top + 0.12 + R, 0);
    g.ball({ rx: R * 0.78, ry: R, rz: 0.05, segments: g.seg(16, 8), rings: g.seg(8, 4) });
    g.push().scale(0.86, 1.1, 1);
    g.wreath({ r: R, thick: 0.045 });
    g.pop();
    g.ball({ r: 0.09, y: R * 1.1 + 0.12, segments: 8, rings: 4 });
    // the C-scrolls either side of the medallion, standing on the top rail
    for (const sx of [-1, 1]) {
      const pts = [];
      for (let i = 0; i <= 10; i++) {
        const t = i / 10;
        const ang = Math.PI * (0.2 + 1.5 * t);
        const rr = R * (1.0 - 0.55 * t);
        pts.push([sx * (R * 0.9 + R * 0.9 + rr * Math.cos(ang) * -1), -R + 0.05 + R * 0.9 + rr * Math.sin(ang) * -0.9, 0]);
      }
      g.tube({ path: pts, r: 0.028 });
    }
    g.pop();
  }
}

export function collision(c) {
  const xs = columns();
  for (const x of xs) c.box({ x, z: 0, w: 1.15, d: 1.15, y0: 0, y1: COL_H });
  for (let i = 0; i + 1 < xs.length; i++) {
    const mid = (xs[i] + xs[i + 1]) / 2;
    if (GATES.some((q) => Math.abs(mid - q.x) < 0.8)) continue;
    c.box({ x: mid, z: 0, w: xs[i + 1] - xs[i], d: 0.6, y0: 0, y1: PICKET_TOP });
  }
}
