/**
 * Голубятня боскета «Птичий двор» в Летнем саду (rebuilt in the restoration of 2009–2012 after the drawings of
 * the 18th century). Dossier: docs/style/landmarks.md §3.16, "Green architecture as built".
 *
 * Local frame: origin = the middle of the long body of the mapped outline of way 311015868, +z = azimuth 340.9°
 * (the front, to the fountain of the bosquet), x along the house. The outline [M]: the body 25.76 x 4.15 m, the
 * middle 5.2 m stepping out 0.81 m to the front and 0.55 m to the back.
 *
 * What two photographs show [S: Commons, Category:Chicken Coop with Dovecote pavilion in Summer Garden]: a low
 * wooden house, vertical boards painted ochre yellow, cream-white trim, on a grey step; each wing four bays of plain
 * sheets of glass in oak frames between pilasters on panelled pedestals, a panel of boards under each; a skirt of dark
 * iron over the wall, a balustrade behind it. The middle: two pilasters on each side, the skirt rising in an arch over
 * the door, above it a board gable with hollow shoulders between two volutes, gilded garlands down its slopes; an oak
 * door with small panes, a fanlight, two white lanterns, two steps, green tubs. Behind the gable the dovecote: an
 * octagon with cream corners, three rows of round-headed holes over little shelves on each face, a two-stage roof of
 * iron, a gilded dove. Heights measured off the photographs against the outline: eaves 3.6, balustrade 4.75, gable 5.5,
 * turret 7.1, its roof 8.7. The back is in no picture that was found: it repeats the front without the door and the gable.
 */

import { H, bayHole, eaves, glazedBay, leafBall, paints, pilaster, pipe, runMouldings } from './summer-garden/birdyard.js';

const L = 12.88, DE = 2.075, CW = 2.6, PF = 0.81, PB = 0.55;
const BAL = 0.78; // the balustrade over the skirt
const TR = 1.44, TY = 7.1; // the turret: radius to its corners, the height of its eaves
const DOOR = { w: 1.24, h: 2.92, spring: 2.3 };
const ID = 311015868;

export const meta = {
  id: 'summer-garden-dovecote',
  name: 'Голубятня',
  replaces: [ID],
  at: { e: 1035.07, n: 770.31 },
  facing: 340.9,
  ground: 'curb',
  radius: 14.5,
  height: 9.2,
  flood: { color: '#FFE2B8', strength: 0.6 },
  studio: { detail: [0, 3.4, DE + PF, 7, 20, 8] },
};

const PATH = [
  [-L, DE], [-CW, DE], [-CW, DE + PF], [CW, DE + PF], [CW, DE], [L, DE],
  [L, -DE], [CW, -DE], [CW, -DE - PB], [-CW, -DE - PB], [-CW, -DE], [-L, -DE],
];
const WING = new Set([0, 4, 6, 10]), END = new Set([5, 11]);

/** How far the skirt, and all that follows it, rises over the door at `x`: an arch that leaves the level in a hollow curve. */
function rise(x) {
  const a = Math.abs(x) / 1.62;
  if (a >= 1) return 0;
  return 0.66 * (0.5 + 0.5 * Math.cos(Math.PI * a)) ** 0.86;
}

/** The outline of the gable from the middle outwards: `[x, y]` over the skirt. */
const GABLE = [[0.44, 1.5], [0.6, 1.34], [0.78, 1.16], [1.0, 1.0], [1.28, 0.89], [1.6, 0.83], [1.86, 0.82]];

/** The skirt over the door: the soffit, the edge and the iron follow `rise`. */
function archedSkirt(g, m, zf) {
  const n = g.seg(26, 12, 6), out = 0.55, xs = [];
  for (let i = 0; i <= n; i++) xs.push(-1.75 + (3.5 * i) / n);
  const strip = (mat, z0, y0, z1, y1) => {
    g.mat(mat);
    for (let i = 0; i < n; i++) {
      const a = xs[i], b = xs[i + 1], ra = rise(a), rb = rise(b);
      g.quad([a, y0 + ra, z0], [b, y0 + rb, z0], [b, y1 + rb, z1], [a, y1 + ra, z1]);
    }
  };
  // the moulding on the wall, the soffit, the edge, the slope
  strip(m.cream, zf + 0.06, H.eave - 0.2, zf + 0.09, H.eave - 0.08);
  strip(m.cream, zf + 0.09, H.eave - 0.08, zf + 0.16, H.eave);
  g.mat(m.shade);
  for (let i = 0; i < n; i++) {
    const a = xs[i], b = xs[i + 1], ra = rise(a), rb = rise(b);
    g.quad([a, H.eave + 0.02 + ra, zf + out - 0.05], [b, H.eave + 0.02 + rb, zf + out - 0.05], [b, H.eave + rb, zf], [a, H.eave + ra, zf]);
  }
  g.flood(0.6);
  strip(m.edge, zf + out - 0.05, H.eave - 0.02, zf + out + 0.03, H.eave + 0.06);
  g.flood(0.35);
  strip(m.skirt, zf + out + 0.03, H.eave + 0.06, zf - 0.12, H.skirt - 0.02);
  g.flood(1);
}

/** The board gable with its volutes and garlands, in the plane `z`. */
function gable(g, m, z) {
  const y0 = H.skirt - 0.12, right = GABLE.map(([x, y]) => [x, y0 + y]), left = right.map(([x, y]) => [-x, y]).reverse();
  const top = [[0.3, y0 + 1.5], [0.12, y0 + 1.42], [-0.12, y0 + 1.42], [-0.3, y0 + 1.5]];
  // counter-clockwise: along the foot (the arch of the skirt covers it), up the right shoulder, over
  g.mat(m.boards);
  g.extrude({ pts: [[-1.86, y0], [1.86, y0], ...right.slice().reverse(), ...top, ...left.slice().reverse()], z0: z - 0.26, z1: z });
  // the flat pieces at the sides, between two piers
  for (const s of [-1, 1]) {
    g.mat(m.boards);
    g.box({ w: 0.62, h: 0.62, d: 0.24, x: s * 2.28, y: y0, z: z - 0.14, open: 'b' });
    g.mat(m.cream);
    g.box({ w: 0.3, h: 0.86, d: 0.32, x: s * 1.84, y: y0, z: z - 0.12, open: 'b' });
    g.box({ w: 0.4, h: 0.09, d: 0.42, x: s * 1.84, y: y0 + 0.84, z: z - 0.12 });
    g.box({ w: 0.72, h: 0.07, d: 0.34, x: s * 2.28, y: y0 + 0.62, z: z - 0.14 });
  }
  if (g.far) return;
  // the coping: a cream moulding over the outline of each shoulder, rolled into a volute at the top
  g.mat(m.cream);
  for (const s of [-1, 1]) {
    const line = (s > 0 ? right : left).map((p) => p);
    g.sweepV({ path: line, z: z - 0.28, profile: g.near ? [[0, 0], [0.34, 0], [0.37, 0.04], [0.42, 0.05], [0.42, 0.1], [0.02, 0.1]] : [[0, 0], [0.4, 0], [0.4, 0.1], [0, 0.1]] });
    const cx = s * 0.3, cy = y0 + 1.42;
    g.push().at(cx, cy, z - 0.24).rotX(90);
    g.cyl({ r: 0.2, h: 0.36, segments: g.seg(20, 10) });
    g.pop();
    if (g.near) {
      const p = [], r = [];
      for (let i = 0; i <= 30; i++) {
        const t = i / 30, a = Math.PI * (s > 0 ? 0.05 : 0.95) + s * t * Math.PI * 4.4, q = 0.205 * (1 - 0.82 * t);
        p.push([cx + Math.cos(a) * q, cy + Math.sin(a) * q, z + 0.13]);
        r.push(0.034 * (1 - 0.45 * t));
      }
      g.tube({ path: p, radii: r, segments: 5 });
    }
  }
  if (!g.near) return;
  g.mat(m.gold);
  // a shell between the volutes, a garland of roses down each slope
  g.push().at(0, y0 + 1.2, z + 0.03);
  for (let i = -2; i <= 2; i++) g.push().rotZ(i * 26).ball({ y: 0.08, rx: 0.045, ry: 0.13, rz: 0.04, segments: 7, rings: 5 }).pop();
  g.pop();
  for (const s of [-1, 1]) {
    const pts = [[0.56, 1.16], [0.6, 1.02], [0.7, 0.9], [0.82, 0.8], [0.96, 0.71], [1.12, 0.64], [1.28, 0.6], [1.42, 0.56], [1.5, 0.46], [1.52, 0.35]];
    pts.forEach(([x, y], i) => {
      const big = 0.055 + 0.03 * Math.sin((i / (pts.length - 1)) * Math.PI) + (i % 2 ? 0.008 : 0);
      g.push().at(s * x, y0 + y, z + 0.02).rotX(90);
      g.lathe({ profile: [[0.001, -0.02], [big, 0], [big * 0.8, 0.03], [big * 0.35, 0.03], [0.001, 0.055]], segments: 12, lobes: 6, lobeDepth: 0.12 });
      g.pop();
      g.push().at(s * (x + 0.05), y0 + y - 0.06, z + 0.015).rotZ(s * -50);
      g.ball({ rx: 0.075, ry: 0.028, rz: 0.02, segments: 6, rings: 4 });
      g.pop();
    });
  }
}

/** The oak door with its small panes, the fanlight, the lanterns, the steps. */
function entrance(k, g, m) {
  const w = DOOR.w, y = H.step + 0.02, sp = DOOR.spring;
  g.window({ x: 0, y, w, h: DOOR.h, head: 'round', reveal: 0.2, frame: 0.07, frameMat: m.oak, bars: g.near ? [1, 1] : [2, 1], lit: 0.8, surround: false, sill: false });
  // the oak architrave
  const arc = [[-w / 2, y]];
  for (let i = 0; i <= 14; i++) {
    const a = Math.PI * (1 - i / 14);
    arc.push([Math.cos(a) * (w / 2), y + DOOR.h - w / 2 + Math.sin(a) * (w / 2)]);
  }
  arc.push([w / 2, y]);
  g.mat(m.oak);
  g.sweepV({ path: arc, profile: g.near ? [[0, 0], [0.04, 0], [0.06, 0.03], [0.06, 0.1], [0.08, 0.11], [0.08, 0.15], [0, 0.15]] : [[0, 0], [0.07, 0], [0.07, 0.15], [0, 0.15]] });
  if (!g.near) {
    // the oak of the leaves under their panes
    g.box({ w: w - 0.06, h: 0.9, d: 0.03, y, z: 0.02, open: 'k' });
    g.box({ w: w - 0.06, h: 0.14, d: 0.03, y: sp - 0.04, z: 0.02, open: 'k' });
    g.box({ w: 0.12, h: sp - y, d: 0.03, y, z: 0.02, open: 'k' });
    return;
  }
  const z = -0.15;
  g.box({ w: w + 0.02, h: 0.12, d: 0.12, y: sp, z, open: 'k' });
  for (const s of [-1, 1]) {
    const cx = s * 0.29, lw = 0.56;
    // a leaf: its frame, the panel with cut corners below, four by six panes above
    for (const x of [cx - lw / 2 + 0.05, cx + lw / 2 - 0.05]) g.box({ w: 0.1, h: sp - y, d: 0.06, x, y, z, open: 'tb' });
    g.box({ w: lw, h: 0.82, d: 0.045, x: cx, y, z, open: 'k' });
    g.box({ w: lw, h: 0.1, d: 0.06, x: cx, y: sp - 0.1, z });
    g.box({ w: lw, h: 0.06, d: 0.075, x: cx, y: y + 0.8, z });
    const c = 0.07, a = 0.19, y0 = y + 0.16, y1 = y + 0.66;
    g.tube({ path: [[cx - a + c, y0, z + 0.035], [cx + a - c, y0, z + 0.035], [cx + a, y0 + c, z + 0.035], [cx + a, y1 - c, z + 0.035], [cx + a - c, y1, z + 0.035], [cx - a + c, y1, z + 0.035], [cx - a, y1 - c, z + 0.035], [cx - a, y0 + c, z + 0.035]], r: 0.018, segments: 4, closed: true });
    const gx0 = cx - lw / 2 + 0.1, gw = lw - 0.2, gy0 = y + 0.86, gh = sp - 0.1 - gy0;
    for (let i = 1; i < 3; i++) g.box({ w: 0.018, h: gh, d: 0.03, x: gx0 + (gw * i) / 3, y: gy0, z, open: 'tb' });
    for (let i = 1; i < 5; i++) g.box({ w: gw, h: 0.018, d: 0.03, x: cx, y: gy0 + (gh * i) / 5, z, open: 'lr' });
  }
  g.box({ w: 0.05, h: sp - y, d: 0.08, y, z });
  g.mat(m.gold);
  g.ball({ r: 0.03, x: 0.06, y: y + 0.98, z: z + 0.07, segments: 6, rings: 4 });
  // the fanlight: rays and two rings of thin bars
  g.mat(m.oak);
  const fy = y + DOOR.h - w / 2, R = w / 2 - 0.07;
  g.box({ w: 2 * R, h: Math.max(0.02, fy - sp - 0.12), d: 0.02, y: sp + 0.12, z: z - 0.01, open: 'k' });
  for (let i = 1; i < 8; i++) {
    const a = (i / 8) * Math.PI;
    g.tube({ path: [[Math.cos(a) * 0.14, fy + Math.sin(a) * 0.14, z], [Math.cos(a) * R, fy + Math.sin(a) * R, z]], r: 0.009, segments: 4 });
  }
  for (const q of [0.14, 0.34]) g.tube({ path: Array.from({ length: 13 }, (_, i) => [Math.cos((i / 12) * Math.PI) * q, fy + Math.sin((i / 12) * Math.PI) * q, z]), r: 0.01, segments: 4 });
  // two white lanterns on brackets
  for (const s of [-1, 1]) {
    g.push().at(s * 1.14, 0, 0);
    g.mat(m.cream);
    g.box({ w: 0.09, h: 0.34, d: 0.05, y: 2.02, z: 0.025, open: 'k' });
    g.tube({ path: [[0, 2.1, 0.04], [0, 2.06, 0.16], [0, 2.14, 0.24], [0, 2.26, 0.24]], r: 0.017, segments: 5 });
    g.push().at(0, 2.26, 0.24);
    g.lathe({ profile: [[0.02, 0], [0.06, 0.03], [0.07, 0.05]], sides: 6 });
    g.mat(k.M.lamp);
    g.lathe({ profile: [[0.066, 0.05], [0.105, 0.3]], sides: 6 });
    g.mat(m.cream);
    for (let i = 0; i < 6; i++) {
      const a = ((i + 0.5) / 6) * Math.PI * 2;
      g.tube({ path: [[Math.sin(a) * 0.068, 0.05, Math.cos(a) * 0.068], [Math.sin(a) * 0.107, 0.3, Math.cos(a) * 0.107]], r: 0.009, segments: 4 });
    }
    g.lathe({ profile: [[0.13, 0.295], [0.13, 0.32], [0.05, 0.42], [0.025, 0.44], [0.035, 0.47], [0.001, 0.51]], sides: 6 });
    g.pop();
    g.pop();
  }
}

/** A green tub of boards with a clipped tree of three balls. */
function tub(k, g, m, x, z) {
  g.push().at(x, 0, z);
  g.mat(m.green);
  g.box({ w: 0.6, h: 0.6, d: 0.6, y: 0.05 });
  if (g.near) for (let s = 0; s < 4; s++) {
    g.push().rotY(s * 90);
    for (const q of [-0.29, 0.29]) g.box({ w: 0.07, h: 0.68, d: 0.04, x: q, z: 0.31 });
    for (const y of [0.1, 0.52]) g.box({ w: 0.54, h: 0.07, d: 0.03, y, z: 0.31, open: 'lr' });
    g.pop();
  }
  g.mat(k.mat(k.KIND.wood, '#4A3826'));
  g.cyl({ r: 0.02, h: 1.0, y: 0.6, segments: 5 });
  [[0.86, 0.27], [1.24, 0.2], [1.56, 0.15]].forEach(([y, r], b) => leafBall(k, g, r, y, undefined, b + (x > 0 ? 5 : 0)));
  g.flood(1);
  g.pop();
}

/** The turret with the pigeon holes and its roof. */
function turret(g, m) {
  const y0 = H.skirt - 0.1, face = 2 * TR * Math.sin(Math.PI / 8), ap = TR * Math.cos(Math.PI / 8);
  g.push().rotY(22.5);
  g.mat(m.boards);
  g.cyl({ r: TR, h: TY - y0, y: y0, sides: 8, caps: false });
  g.mat(m.cream);
  // the moulding at the foot, the architrave and the wide cornice under the roof
  if (!g.far) g.lathe({ profile: [[TR + 0.02, 4.98], [TR + 0.12, 5.0], [TR + 0.12, 5.08], [TR + 0.02, 5.12]], sides: 8, crease: 20 });
  g.lathe({ profile: [[TR + 0.03, TY - 0.24], [TR + 0.06, TY - 0.12], [TR + 0.12, TY - 0.06], [TR + 0.32, TY + 0.0], [TR + 0.34, TY + 0.07]], sides: 8, crease: 20 });
  // the corners
  if (!g.far) for (let i = 0; i < 8; i++) {
    g.push().rotY(i * 45);
    g.box({ w: 0.2, h: TY - 0.2 - 5.1, d: 0.1, y: 5.1, z: TR - 0.02, open: 'k' });
    g.pop();
  }
  g.mat(m.bell).flood(0.35);
  g.lathe({
    profile: [[TR + 0.36, TY + 0.06], [TR + 0.34, TY + 0.11], [TR + 0.02, TY + 0.22], [TR - 0.16, TY + 0.36], [TR - 0.26, TY + 0.5], [TR - 0.2, TY + 0.52], [TR - 0.19, TY + 0.58], [TR - 0.36, TY + 0.66], [TR - 0.43, TY + 0.86], [TR - 0.5, TY + 1.08], [TR - 0.66, TY + 1.3], [TR - 0.94, TY + 1.46], [0.12, TY + 1.56]],
    sides: 8, capTop: true, crease: 26,
  });
  g.flood(1);
  g.pop();
  if (g.far) return;
  // the holes: three to a row, round-headed, a shelf on brackets under each row
  for (let s = 0; s < 8; s++) {
    g.push().rotY(s * 45).at(0, 0, ap);
    for (let r = 0; r < 3; r++) {
      const y = 5.26 + r * 0.53;
      for (const x of [-0.24, 0, 0.24]) {
        g.mat(m.dark);
        if (g.near) g.face([[x - 0.065, y, 0.012], [x + 0.065, y, 0.012], [x + 0.065, y + 0.13, 0.012], [x + 0.046, y + 0.176, 0.012], [x, y + 0.195, 0.012], [x - 0.046, y + 0.176, 0.012], [x - 0.065, y + 0.13, 0.012]]);
        else g.quad([x - 0.065, y, 0.015], [x + 0.065, y, 0.015], [x + 0.065, y + 0.18, 0.015], [x - 0.065, y + 0.18, 0.015]);
      }
      if (!g.near) continue;
      g.mat(m.cream);
      g.box({ w: face - 0.28, h: 0.035, d: 0.13, y: y - 0.04, z: 0.065, open: 'k' });
      for (const x of [-0.3, 0.3]) g.box({ w: 0.035, h: 0.08, d: 0.08, x, y: y - 0.12, z: 0.04, open: 'k' });
    }
    g.pop();
  }
  // the gilded dove on its ball
  g.mat(m.gold);
  g.ball({ r: 0.1, y: TY + 1.64, segments: g.seg(12, 6), rings: g.seg(8, 4) });
  g.push().at(0, TY + 1.86, 0).rotY(90);
  g.ball({ rx: 0.085, ry: 0.085, rz: 0.17, segments: g.seg(12, 6), rings: g.seg(8, 4) });
  if (g.near) {
    g.ball({ r: 0.052, y: 0.1, z: 0.15, segments: 8, rings: 6 });
    g.lathe({ profile: [[0.016, 0], [0.001, 0.05]], segments: 5, y: 0.1, z: 0.19 });
    g.push().at(0, 0.0, -0.15).rotX(-10);
    g.box({ w: 0.1, h: 0.02, d: 0.2, z: -0.08 });
    g.pop();
    for (const s of [-1, 1]) {
      g.push().at(s * 0.07, 0.05, -0.02).rotZ(s * 38);
      g.ball({ x: s * 0.12, rx: 0.15, ry: 0.018, rz: 0.09, segments: 8, rings: 4 });
      g.pop();
    }
  }
  g.pop();
}

export function build(k, env) {
  const g = k.geo(env);
  const m = paints(k);
  g.flood(1);
  g.mat(m.step);
  g.sweep({ path: PATH, closed: true, y: 0, profile: [[0, 0], [0.12, 0], [0.12, H.step - 0.06], [0.08, H.step], [0, H.step]] });

  /* the walls, run by run */
  const zf = DE + PF;
  for (let i = 0; i < PATH.length; i++) {
    const a = PATH[i], b = PATH[(i + 1) % PATH.length], dx = b[0] - a[0], dz = b[1] - a[1], len = Math.hypot(dx, dz);
    g.push().at(a[0], 0, a[1]).rotY((Math.atan2(-dz, dx) * 180) / Math.PI);
    const n = WING.has(i) ? 4 : END.has(i) || i === 8 ? (i === 8 ? 2 : 1) : 0, bw = len / Math.max(1, n), holes = [];
    // (beyond the near level the glass lies on an uncut wall)
    if (g.near) for (let j = 0; j < n; j++) holes.push(bayHole((j + 0.5) * bw, bw));
    if (i === 2 && g.near) holes.push({ x: len / 2, y: H.step + 0.02, w: DOOR.w, h: DOOR.h, head: 'round' });
    g.mat(m.boards);
    g.wallOpenings({ w: len, h: H.eave - H.step, y0: H.step, holes, depth: 0, segments: 14 });
    if (g.far && n) {
      // from afar the sheets of glass are dark fields on the wall
      g.mat(m.dark);
      for (let j = 0; j < n; j++) { const x = (j + 0.5) * bw, q = bw / 2 - 0.22; g.quad([x - q, H.sill, 0.02], [x + q, H.sill, 0.02], [x + q, H.head, 0.02], [x - q, H.head, 0.02]); }
    }
    if (len > 0.7 && i !== 2) runMouldings(g, m, len);
    if (!g.far) {
      for (let j = 0; j < n; j++) glazedBay(g, m, (j + 0.5) * bw, bw);
      if (n) for (let j = 0; j <= n; j++) pilaster(g, m, Math.min(len - 0.17, Math.max(0.17, j * bw)));
      if (i === 0) pipe(g, m, len - 0.42);
      if (i === 4) pipe(g, m, 0.42);
    }
    if (i === 2) {
      g.mat(m.boards);
      // the wall goes on up under the arched skirt
      const up = [];
      for (let j = 0; j <= 20; j++) up.push([len / 2 + 1.66 - (3.32 * j) / 20, H.eave + rise(1.66 - (3.32 * j) / 20)]);
      g.face([[len / 2 - 1.66, H.eave - 0.01, 0], [len / 2 + 1.66, H.eave - 0.01, 0], ...up.slice(1, -1).map((p) => [p[0], p[1], 0])], { concave: true });
      if (!g.far) {
        for (const x of [0.2, 1.06, len - 1.06, len - 0.2]) pilaster(g, m, x);
        // the rails stop at the door
        for (const [x0, w] of [[0, len / 2 - 0.82], [len / 2 + 0.82, len / 2 - 0.82]]) runMouldings(g, m, w, x0, false);
        g.push().at(len / 2, 0, 0);
        entrance(k, g, m);
        g.pop();
      }
    }
    g.pop();
  }

  /* the skirt of iron: level all round, an arch over the door */
  eaves(g, m, [[1.7, zf], [CW, zf], [CW, DE], [L, DE], [L, -DE], [CW, -DE], [CW, -DE - PB], [-CW, -DE - PB], [-CW, -DE], [-L, -DE], [-L, DE], [-CW, DE], [-CW, zf], [-1.7, zf]], { eachSegment: k.eachSegment });
  archedSkirt(g, m, zf);

  /* the flat roof behind the balustrade */
  g.mat(m.skirt).flood(0.3);
  g.box({ w: 2 * L - 0.2, h: 0.1, d: 2 * DE - 0.2, y: H.skirt - 0.12, open: 'b' });
  g.box({ w: 2 * CW - 0.2, h: 0.1, d: 2 * DE + PF + PB - 0.2, y: H.skirt - 0.12, z: (PF - PB) / 2, open: 'b' });
  g.flood(1);
  const e = 0.24;
  g.balustrade({
    path: [[CW, DE - e], [L - e, DE - e], [L - e, -DE + e], [-L + e, -DE + e], [-L + e, DE - e], [-CW, DE - e]],
    y: H.skirt - 0.06, h: BAL, spacing: 0.21, pedestals: 2.57, pedestalW: 0.34, thick: 0.18, mat: m.cream,
  });
  gable(g, m, zf - 0.2);
  turret(g, m);

  /* two steps, the green tubs */
  g.mat(m.step);
  g.box({ w: 2.3, h: 0.3, d: 0.75, z: zf + 0.37, open: 'k' });
  g.box({ w: 2.8, h: 0.15, d: 1.1, z: zf + 0.55, open: 'k' });
  if (!g.far) for (const s of [-1, 1]) tub(k, g, m, s * 1.9, zf + 0.62);
  return g;
}

export function collision(c) {
  c.ring(PATH.slice().map((p) => [p[0], p[1]]), 0, H.skirt);
  const zf = DE + PF;
  c.box({ x: 0, z: zf + 0.55, w: 2.8, d: 1.1, y0: 0, y1: 0.15 });
  c.box({ x: 0, z: zf + 0.37, w: 2.3, d: 0.75, y0: 0, y1: 0.3 });
  for (const s of [-1, 1]) c.box({ x: s * 1.9, z: zf + 0.62, w: 0.66, d: 0.66, y0: 0, y1: 1.6 });
}
