/**
 * Птичник боскета «Птичий двор» в Летнем саду: the long narrow house of cages that faces the Dovecote across the
 * fountain (rebuilt in the restoration of 2009–2012). Dossier: docs/style/landmarks.md §3.16, "Green architecture
 * as built".
 *
 * Local frame: origin = the middle of the long body of the mapped outline of way 1089906891, +z = azimuth 160.9°
 * (the front, to the fountain), x along the house. The outline [M]: the body 23.97 x 2.25 m with a half-round bay
 * 2.55 m wide stepping out 1.0 m in the front, 0.83 m off the middle.
 *
 * **No photograph of it could be had; everything but the outline is an estimate [E].** The two houses of the yard
 * were built together, so this one is given the joinery its opposite has in the photographs (`summer-garden/birdyard.js`:
 * the same boards, pilasters, oak frames, panels, iron skirt and heights). What makes it a house for birds is the
 * front: four open cages on each side of the round one, wire where the Dovecote has glass, behind it the lit back wall
 * with nest boxes, perches, boughs, the birds; doors of oak planks in the ends for the keepers. A low hipped roof,
 * a bell of iron with a ball over the round cage. Check it against a photograph.
 */

import { H, bird, eaves, paints, pilaster, runMouldings } from './summer-garden/birdyard.js';

const W = 23.97, D = 2.25, ZF = D / 2;
const BX = 0.83, BR = 1.27, BZ = ZF + 1.0 - BR; // the round cage: its middle and radius
const CH = Math.sqrt(BR * BR - (ZF - BZ) ** 2); // half its width in the plane of the front
const N = 4; // cages on each side of it
const RUNS = [[-W / 2, BX - CH], [BX + CH, W / 2]];
const RIDGE = 4.6;
const ID = 1089906891;

export const meta = {
  id: 'summer-garden-aviary',
  name: 'Птичник',
  replaces: [ID],
  at: { e: 1024.21, n: 798.17 },
  facing: 160.9,
  ground: 'curb',
  radius: 13.5,
  height: 5.6,
  flood: { color: '#FFE2B8', strength: 0.5 },
  studio: { detail: [BX - 2, 2.0, ZF + 0.5, 5.5, 20, 4] },
};

/** The front half of the round cage, from left to right seen from outside: `[x, z]` at radius `r`. */
function arc(r, n) {
  const a0 = Math.asin(Math.min(1, CH / BR)), full = Math.PI - a0;
  return Array.from({ length: n + 1 }, (_, i) => {
    const a = -full + (2 * full * i) / n;
    return [BX + Math.sin(a) * r, BZ + Math.cos(a) * r];
  });
}

/** What is in a cage `w` wide seen through the wire: its frame of reference is the front run, z < 0 inside. */
function cage(k, g, m, x, w, i) {
  const back = -(D - 0.3), log = k.mat(k.KIND.wood, '#6B5138'), nest = k.mat(k.KIND.wood, '#A98A55'), hole = m.dark;
  const y0 = H.step + 0.06;
  // the nest boxes on the back wall, a row of three or four under a little roof
  const n = i % 2 ? 4 : 3, bw = 0.34;
  for (let j = 0; j < n; j++) {
    const bx = x + (j - (n - 1) / 2) * (bw + 0.05);
    g.mat(nest);
    g.box({ w: bw, h: 0.38, d: 0.26, x: bx, y: 2.32, z: back + 0.13, open: 'k' });
    g.mat(hole);
    g.push().at(bx, 2.52, back + 0.262).rotX(90).cyl({ r: 0.065, h: 0.004, segments: 10 }).pop();
    g.mat(log);
    g.push().at(bx, 2.42, back + 0.26).rotX(90).cyl({ r: 0.012, h: 0.1, segments: 5 }).pop();
  }
  g.mat(m.skirt);
  g.quad([x - n * 0.2 - 0.04, 2.7, back + 0.32], [x + n * 0.2 + 0.04, 2.7, back + 0.32], [x + n * 0.2 + 0.04, 2.8, back], [x - n * 0.2 - 0.04, 2.8, back]);
  // two perches across, a bough standing in the corner, a trough
  g.mat(log);
  g.tube({ path: [[x - w / 2 + 0.04, 2.02, -0.62], [x, 2.0, -0.6], [x + w / 2 - 0.04, 2.04, -0.64]], r: 0.022, segments: 6 });
  g.tube({ path: [[x - w / 2 + 0.04, 1.56, -1.12], [x, 1.55, -1.1], [x + w / 2 - 0.04, 1.58, -1.12]], r: 0.022, segments: 6 });
  const s = i % 2 ? 1 : -1, bx = x + s * (w / 2 - 0.55);
  g.tube({ path: [[bx, y0, -0.9], [bx + 0.05, 1.1, -0.86], [bx - s * 0.12, 1.9, -0.8], [bx - s * 0.06, 2.6, -0.84]], radii: [0.05, 0.042, 0.03, 0.012], segments: 6 });
  g.tube({ path: [[bx, 1.3, -0.86], [bx - s * 0.4, 1.7, -0.7], [bx - s * 0.62, 1.82, -0.68]], radii: [0.028, 0.02, 0.01], segments: 5 });
  g.tube({ path: [[bx - s * 0.05, 1.7, -0.82], [bx + s * 0.28, 2.1, -0.95], [bx + s * 0.34, 2.4, -1.0]], radii: [0.024, 0.016, 0.008], segments: 5 });
  g.mat(m.step);
  g.box({ w: 0.6, h: 0.12, d: 0.24, x: x - s * 0.4, y: y0, z: -1.5 });
  // the birds: doves on the perches and the boughs, pheasants on the floor of every third cage
  const kinds = [['white', 'grey', 'white', 'white'], ['grey', 'grey', 'white', 'grey'], ['pheasant', 'white', 'grey', 'white']][i % 3];
  bird(k, g, x - s * (0.35 + 0.07 * i), 2.03, -0.6, 25 - 17 * i, kinds[1]);
  bird(k, g, x - s * 0.12, 2.03, -0.6, -40 + 21 * i, kinds[2]);
  bird(k, g, x + s * 0.25, 1.58, -1.1, 60 - 40 * (i % 4), kinds[3]);
  if (kinds[0] === 'pheasant') bird(k, g, x - s * 0.2, H.dado - 0.02, -0.5, 80 - 160 * (i % 2), 'pheasant');
  else bird(k, g, x + s * (w / 2 - 0.35), 1.58, -1.1, -20 + 13 * i, kinds[0]);
}

/** The front run `len` long: boards under and over the wire, pilasters, oak frames, the wire. */
function front(k, g, m, len, first) {
  const bw = len / N, gw = bw - 0.44, sill = H.sill, h = H.head - sill;
  const holes = [];
  if (!g.far) for (let j = 0; j < N; j++) holes.push({ x: (j + 0.5) * bw, y: sill, w: gw, h });
  g.mat(m.boards);
  g.wallOpenings({ w: len, h: H.eave - H.step, y0: H.step, holes, depth: g.near ? 0.1 : 0.05, segments: 4 });
  if (g.far) {
    g.mat(m.deep);
    for (let j = 0; j < N; j++) { const x = (j + 0.5) * bw; g.quad([x - gw / 2, sill, 0.02], [x + gw / 2, sill, 0.02], [x + gw / 2, H.head, 0.02], [x - gw / 2, H.head, 0.02]); }
    return;
  }
  runMouldings(g, m, len);
  for (let j = 0; j < N; j++) {
    const x = (j + 0.5) * bw;
    g.mat(m.oak);
    if (!g.near) {
      for (const s of [-1, 1]) g.box({ w: 0.09, h, d: 0.05, x: x + s * (gw / 2 - 0.04), y: sill, z: 0, open: 'k' });
      g.box({ w: gw, h: 0.09, d: 0.05, x, y: H.head - 0.09, z: 0, open: 'k' });
      continue;
    }
    for (const s of [-1, 1]) g.box({ w: 0.085, h: h + 0.15, d: 0.05, x: x + s * (gw / 2 + 0.035), y: sill - 0.07, z: 0.025, open: 'k' });
    g.box({ w: gw + 0.15, h: 0.085, d: 0.055, x, y: H.head - 0.01, z: 0.0275, open: 'k' });
    g.box({ w: gw + 0.2, h: 0.08, d: 0.1, x, y: sill - 0.075, z: 0.05, open: 'k' });
    g.box({ w: 0.055, h, d: 0.05, x, y: sill, z: -0.05, open: 'tb' });
    g.box({ w: gw, h: 0.045, d: 0.05, x, y: sill + h * 0.62, z: -0.05, open: 'lr' });
    // the wire: thin upright rods tied by three across
    g.mat(m.wire);
    const n = Math.round(gw / 0.075);
    for (let q = 1; q < n; q++) g.box({ w: 0.007, h, d: 0.007, x: x - gw / 2 + (q * gw) / n, y: sill, z: -0.045, open: 'tb' });
    for (const f of [0.2, 0.41, 0.83]) g.box({ w: gw, h: 0.008, d: 0.008, x, y: sill + h * f, z: -0.045, open: 'lr' });
    g.mat(m.panel);
    g.box({ w: bw - 0.66, h: 0.5, d: 0.012, x, y: H.step + 0.18, z: 0.006, open: 'k' });
    g.mat(m.cream);
    for (const s of [-1, 1]) g.box({ w: 0.035, h: 0.53, d: 0.035, x: x + s * (bw / 2 - 0.33), y: H.step + 0.165, z: 0.0175, open: 'k' });
    for (const y of [H.step + 0.165, H.step + 0.66]) g.box({ w: bw - 0.63, h: 0.035, d: 0.035, x, y, z: 0.0175, open: 'k' });
    cage(k, g, m, x, bw, first + j);
  }
  for (let j = 0; j <= N; j++) pilaster(g, m, Math.min(len - 0.17, Math.max(0.17, j * bw)));
}

/** The oak plank door of an end, a small barred light in it; in the frame of the end wall. */
function endDoor(k, g, m, len) {
  const w = 0.86, top = 2.42, x = len / 2, y = H.step;
  g.mat(m.oak);
  g.box({ w: w + 0.2, h: top - y + 0.1, d: 0.05, x, y, z: 0.025, open: 'k' });
  g.mat(m.oakDeep);
  for (let i = 0; i < 6; i++) g.box({ w: w / 6 - 0.012, h: top - y - 0.02, d: 0.02, x: x - w / 2 + ((i + 0.5) * w) / 6, y: y + 0.01, z: 0.06, open: 'k' });
  g.mat(m.oak);
  for (const q of [y + 0.2, y + 1.05, top - 0.24]) g.box({ w: w - 0.04, h: 0.11, d: 0.025, x, y: q, z: 0.082, open: 'k' });
  g.mat(m.dark);
  g.box({ w: 0.4, h: 0.4, d: 0.012, x, y: 1.66, z: 0.076, open: 'k' });
  g.mat(m.wire);
  for (let i = 1; i < 6; i++) g.box({ w: 0.012, h: 0.4, d: 0.012, x: x - 0.2 + i * 0.067, y: 1.66, z: 0.088, open: 'tb' });
  g.mat(m.gold);
  g.ball({ r: 0.028, x: x + w / 2 - 0.09, y: y + 1.0, z: 0.11, segments: 7, rings: 5 });
  g.mat(m.cream);
  g.box({ w: w + 0.36, h: 0.09, d: 0.16, x, y: top + 0.1, z: 0.08, open: 'k' });
}

export function build(k, env) {
  const g = k.geo(env), m = paints(k);
  m.wire = k.mat(k.KIND.flat, '#4B4437');
  m.lime = k.mat(k.KIND.plaster, '#B9A67C', { pattern: k.PATTERN.planks, param: 13 });
  m.deep = k.mat(k.KIND.flat, '#5E543F');
  m.sand = k.mat(k.KIND.flat, '#8F7A5B');
  g.flood(1);

  /* the step, the floor of the cages, the back wall, the ends */
  const round = arc(BR, g.seg(16, 8, 4));
  const outline = [[-W / 2, ZF], ...round, [W / 2, ZF], [W / 2, -ZF], [-W / 2, -ZF]];
  g.mat(m.step);
  g.sweep({ path: outline, closed: true, y: 0, profile: [[0, 0], [0.12, 0], [0.12, H.step - 0.06], [0.08, H.step], [0, H.step]] });
  for (const [i, len, x, z, deg] of [[0, W, W / 2, -ZF, 180], [1, D, W / 2, ZF, 90], [2, D, -W / 2, -ZF, -90]]) {
    g.push().at(x, 0, z).rotY(deg);
    g.mat(m.boards);
    g.wallOpenings({ w: len, h: H.eave - H.step, y0: H.step, holes: [], depth: 0 });
    runMouldings(g, m, len);
    if (!g.far) {
      const n = i ? 1 : 9;
      for (let j = 0; j <= n; j++) pilaster(g, m, Math.min(len - 0.17, Math.max(0.17, (j * len) / n)));
      if (i && g.near) endDoor(k, g, m, len);
    }
    g.pop();
  }

  /* the inside, seen through the wire: limed boards, a floor of sand, partitions, the light from the front */
  if (!g.far) {
    const zi = -ZF + 0.12;
    g.mat(g.near ? m.lime : k.mat(k.KIND.flat, '#6E6248')).flood(0.55);
    g.quad([-W / 2 + 0.1, H.step, zi], [W / 2 - 0.1, H.step, zi], [W / 2 - 0.1, H.eave, zi], [-W / 2 + 0.1, H.eave, zi]);
    g.quad([-W / 2 + 0.1, H.step, ZF], [-W / 2 + 0.1, H.step, zi], [-W / 2 + 0.1, H.eave, zi], [-W / 2 + 0.1, H.eave, ZF]);
    g.quad([W / 2 - 0.1, H.step, zi], [W / 2 - 0.1, H.step, ZF], [W / 2 - 0.1, H.eave, ZF], [W / 2 - 0.1, H.eave, zi]);
    if (g.near) {
      for (const [a, b] of RUNS) for (let j = 0; j <= N; j++) {
        const x = a + ((b - a) * j) / N;
        if (Math.abs(x) > W / 2 - 0.1) continue;
        // boards below, open rods above, so that one sees from cage to cage
        g.mat(m.lime);
        g.box({ w: 0.04, h: 1.0, d: D - 0.24, x, y: H.step, z: 0 });
        g.mat(m.oakDeep);
        g.box({ w: 0.06, h: 0.06, d: D - 0.24, x, y: H.step + 1.0, z: 0 });
        g.mat(m.wire);
        for (let q = 1; q < 24; q++) g.box({ w: 0.007, h: H.eave - H.step - 1.06, d: 0.007, x, y: H.step + 1.06, z: -ZF + 0.12 + (q * (D - 0.24)) / 24, open: 'tb' });
      }
      g.mat(m.oakDeep);
      for (let i = 0; i < 19; i++) g.box({ w: 0.07, h: 0.09, d: D - 0.24, x: -W / 2 + 0.6 + (i * (W - 1.2)) / 18, y: H.eave - 0.12 });
    }
    g.mat(m.sand).flood(0.5);
    g.quad([-W / 2, H.step + 0.05, ZF], [W / 2, H.step + 0.05, ZF], [W / 2, H.step + 0.05, -ZF], [-W / 2, H.step + 0.05, -ZF]);
    g.mat(m.shade).flood(0.4);
    g.quad([-W / 2, H.eave - 0.02, -ZF], [W / 2, H.eave - 0.02, -ZF], [W / 2, H.eave - 0.02, ZF], [-W / 2, H.eave - 0.02, ZF]);
    g.flood(1);
  }

  /* the two runs of the front */
  RUNS.forEach(([a, b], i) => {
    g.push().at(a, 0, ZF);
    front(k, g, m, b - a, i * N);
    g.pop();
  });

  /* the round cage */
  const wallArc = (y0, y1, r = BR) => g.sweep({ path: arc(r, g.seg(24, 10, 5)), y: 0, profile: [[0, y0], [0, y1]] });
  g.mat(m.boards);
  wallArc(H.step, g.far ? H.eave : H.sill);
  if (!g.far) {
    wallArc(H.head, H.eave);
    g.mat(m.cream);
    const P = arc(BR, g.seg(24, 10));
    g.sweep({ path: P, y: H.step, profile: [[0, 0], [0.05, 0], [0.05, 0.11], [0, 0.11]] });
    g.sweep({ path: P, y: H.dado - 0.02, profile: [[0, 0], [0.06, 0], [0.06, 0.05], [0, 0.05]] });
    g.mat(m.oak);
    g.sweep({ path: P, y: H.sill - 0.075, profile: [[-0.06, 0.08], [-0.06, 0], [0.1, 0], [0.1, 0.08], [-0.06, 0.08]] });
    g.sweep({ path: P, y: H.head - 0.05, profile: [[-0.06, 0.1], [-0.06, 0], [0.05, 0], [0.05, 0.1]] });
    // six slim pilasters round it
    const a0 = Math.PI - Math.asin(CH / BR);
    for (let i = 0; i < 6; i++) {
      const a = -a0 * 0.9 + (2 * a0 * 0.9 * i) / 5;
      g.push().at(BX + Math.sin(a) * BR, 0, BZ + Math.cos(a) * BR).rotY((a * 180) / Math.PI);
      pilaster(g, m, 0, 0.13);
      g.pop();
    }
    if (g.near) {
      g.mat(m.wire);
      const n = 60;
      for (let i = 1; i < n; i++) {
        const a = -a0 + (2 * a0 * i) / n;
        g.box({ w: 0.007, h: H.head - H.sill, d: 0.007, x: BX + Math.sin(a) * (BR - 0.03), y: H.sill, z: BZ + Math.cos(a) * (BR - 0.03), open: 'tb' });
      }
      for (const y of [1.7, 2.2, 2.75]) g.tube({ path: arc(BR - 0.03, 24).map((p) => [p[0], y, p[1]]), r: 0.006, segments: 4 });
      g.mat(m.sand).flood(0.6);
      g.push().at(BX, H.step + 0.055, BZ).cyl({ r: BR - 0.03, h: 0.01, segments: 20 }).pop();
      // its ceiling of boards
      g.mat(m.shade).flood(0.45);
      g.push().at(BX, H.cap - 0.02, BZ).cyl({ r: BR - 0.02, h: 0.03, segments: 20 }).pop();
      g.flood(1);
      // a dead tree for the doves, a peacock on the rail of planks before it
      const log = k.mat(k.KIND.wood, '#6B5138');
      g.mat(log);
      g.tube({ path: [[BX + 0.1, H.step, BZ + 0.1], [BX + 0.06, 1.3, BZ + 0.14], [BX + 0.16, 2.2, BZ + 0.1], [BX + 0.08, 3.1, BZ + 0.16]], radii: [0.08, 0.065, 0.045, 0.016], segments: 8 });
      for (const [y, dx, dz, up] of [[1.5, 0.55, 0.3, 0.45], [1.75, -0.6, 0.25, 0.4], [2.15, 0.42, -0.2, 0.42], [2.3, -0.4, 0.35, 0.4], [2.6, 0.25, 0.4, 0.3]]) {
        g.tube({ path: [[BX + 0.1, y, BZ + 0.12], [BX + 0.1 + dx * 0.55, y + up * 0.7, BZ + 0.12 + dz * 0.55], [BX + 0.1 + dx, y + up, BZ + 0.12 + dz]], radii: [0.034, 0.024, 0.01], segments: 5 });
      }
      g.box({ w: 1.5, h: 0.05, d: 0.12, x: BX, y: 1.12, z: BZ + 0.72 });
      bird(k, g, BX - 0.32, 1.17, BZ + 0.72, 62, 'peacock');
      bird(k, g, BX + 0.5, 1.8, BZ + 0.33, 30, 'white');
      bird(k, g, BX - 0.32, 2.06, BZ + 0.27, -30, 'white');
      bird(k, g, BX + 0.34, 2.46, BZ + 0.02, 70, 'grey');
    }
  } else {
    g.mat(m.deep);
    wallArc(H.sill, H.head, BR + 0.02);
  }

  /* the iron: a skirt all round, a low hipped roof, a bell over the round cage */
  // (the round cage has an eave of its own, a hand higher: one path round both would cross itself in the two corners)
  eaves(g, m, [[-W / 2, ZF], [W / 2, ZF], [W / 2, -ZF], [-W / 2, -ZF]], { closed: true, eachSegment: k.eachSegment, back: 0.02, top: H.eave + 0.2 });
  eaves(g, m, arc(BR, g.seg(24, 10, 5)), { y: H.eave + 0.03, out: 0.42, back: 0.1, top: H.eave + 0.24 });
  g.mat(m.skirt).flood(0.35);
  const y0 = H.eave + 0.19, hx = W / 2 - ZF * 0.9;
  g.quad([-W / 2, y0, ZF], [W / 2, y0, ZF], [hx, RIDGE, 0], [-hx, RIDGE, 0]);
  g.quad([W / 2, y0, -ZF], [-W / 2, y0, -ZF], [-hx, RIDGE, 0], [hx, RIDGE, 0]);
  g.face([[W / 2, y0, ZF], [W / 2, y0, -ZF], [hx, RIDGE, 0]]);
  g.face([[-W / 2, y0, -ZF], [-W / 2, y0, ZF], [-hx, RIDGE, 0]]);
  g.push().at(BX, 0, BZ);
  g.mat(m.cream).flood(1);
  g.cyl({ r: BR + 0.06, h: 0.16, y: H.eave + 0.14, segments: g.seg(24, 12, 8), caps: false });
  g.mat(m.bell).flood(0.35);
  g.lathe({
    profile: [[BR + 0.2, H.eave + 0.28], [BR + 0.2, H.eave + 0.34], [BR - 0.02, H.eave + 0.46], [BR - 0.14, H.eave + 0.68], [BR - 0.28, H.eave + 0.95], [BR - 0.58, H.eave + 1.2], [BR - 0.95, H.eave + 1.36], [0.07, H.eave + 1.5]],
    segments: g.seg(24, 12, 8), capTop: true, crease: 40,
  });
  g.flood(1);
  g.mat(m.gold);
  g.ball({ r: 0.11, y: H.eave + 1.6, segments: g.seg(12, 6, 4), rings: g.seg(8, 4, 3) });
  g.pop();
  return g;
}

export function collision(c) {
  c.box({ x: 0, z: 0, w: W, d: D, y0: 0, y1: H.skirt });
  c.cylinder({ x: BX, z: BZ, r: BR + 0.05, n: 10, y0: 0, y1: H.skirt });
}
