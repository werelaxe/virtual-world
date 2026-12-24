/**
 * The Circus on the Fontanka: the sculpture of the front. Everything faces +z round the origin of its part, on the wall z = 0, in the
 * material that is set. Pure, worker-safe.
 */
import { leaf, scroll, stroke } from '../passage/ornament.js';
import { theatreMask } from '../chariots/ornament.js';

const ring = (g, r, t, z = 0.05, seg = 16) => g.push().at(0, 0, z).rotX(90).torus({ R: r, r: t, segments: seg, tube: 5 }).pop();

/** A lyre standing on y = 0, `h` high, two horns, a bar and strings. */
export function lyre(g, h, d = 0.1) {
  for (const s of [-1, 1]) {
    g.tube({ path: [[s * 0.08 * h, 0.12 * h, d], [s * 0.29 * h, 0.27 * h, d], [s * 0.27 * h, 0.5 * h, d], [s * 0.2 * h, 0.68 * h, d], [s * 0.27 * h, 0.9 * h, d], [s * 0.36 * h, 0.92 * h, d]], radii: [0.07, 0.07, 0.055, 0.045, 0.045, 0.03].map((v) => v * h), segments: g.near ? 6 : 4 });
  }
  g.ball({ rx: 0.24 * h, ry: 0.13 * h, rz: Math.max(d, 0.06 * h), y: 0.13 * h, z: d, segments: 9, rings: 5 });
  g.capsule([-0.27 * h, 0.8 * h, d], [0.27 * h, 0.8 * h, d], 0.035 * h, 0.035 * h, { segments: 5 });
  if (g.near) for (let i = -2; i <= 2; i++) g.capsule([i * 0.045 * h, 0.2 * h, d], [i * 0.055 * h, 0.8 * h, d], 0.011 * h, 0.011 * h, { segments: 3 });
}

/** The head over an arch: a mask between two wings of leaves, its middle on the crown of the archivolt. */
export function keyMask(g, dark, h) {
  if (g.mid) { g.ball({ rx: h * 0.4, ry: h * 0.55, rz: h * 0.3, z: 0.08, segments: 6, rings: 4 }); return; }
  g.push().at(0, 0, 0.14);
  theatreMask(g, dark, h);
  g.pop();
  for (const s of [-1, 1]) for (let i = 0; i < 3; i++) leaf(g, s * h * 0.3, h * (0.3 - i * 0.28), h * 0.42, s < 0 ? 200 - i * 28 : -20 + i * 28, s * 30, h * 0.16, 0.1);
}

/** A spray of leaves in the corner over an arch: from the head outwards along the archivolt (`s` = the side). */
export function spray(g, s) {
  const stem = [];
  for (let i = 0; i <= 8; i++) { const t = i / 8; stem.push([s * (0.55 + 1.35 * t), 0.02 - 0.72 * t * t]); }
  stroke(g, stem, 0.1, 0.07, 0.06, 0.03);
  for (let i = 0; i < 6; i++) {
    const [x, y] = stem[i + 1], down = s < 0 ? 180 : 0;
    leaf(g, x, y, 0.36, down + s * 38, -s * 30, 0.14, 0.08, 3);
    if (i > 1) leaf(g, x, y, 0.28, down - s * 62, s * 30, 0.11, 0.07, 3);
  }
}

/** The coat of arms on a shelf between two sitting putti; the shelf stands on y = 0. */
export function arms(g) {
  g.box({ w: 2.05, h: 0.16, d: 0.42, y: 0, z: 0.21, open: 'k' });
  g.box({ w: 1.8, h: 0.14, d: 0.3, y: -0.14, z: 0.15, open: 'kt' });
  if (g.mid) { g.ball({ rx: 0.85, ry: 0.62, rz: 0.26, y: 0.72, z: 0.1, segments: 8, rings: 4 }); return; }
  for (const x of [-0.75, 0.75]) g.box({ w: 0.2, h: 0.3, d: 0.24, x, y: -0.42, z: 0.12, open: 'k' });
  g.ball({ rx: 0.42, ry: 0.55, rz: 0.2, y: 0.78, z: 0.12, segments: 14, rings: 7 });
  g.push().at(0, 0.78, 0.2).scale(0.8, 1.05, 1);
  ring(g, 0.5, 0.055, 0, 18);
  g.pop();
  for (const s of [-1, 1]) {
    stroke(g, scroll(s * 0.4, 1.28, 0.2, s < 0 ? -60 : 240, s * 1.1), 0.1, 0.16, 0.12, 0.04);
    stroke(g, scroll(s * 0.36, 0.34, 0.17, s < 0 ? 60 : 120, -s * 1.1), 0.09, 0.14, 0.11, 0.04);
    g.push().at(s * 0.72, 0.16, 0.18).rotY(s * -32).rotZ(s * 12);
    g.figure({ h: 1.05, child: true, dress: 'nude', pose: { base: 'sit', armR: s < 0 ? [100, 40, 20] : [30, 30, 60], armL: s < 0 ? [30, 30, 60] : [100, 40, 20], legR: [70, 70, 12], legL: [80, 60, 12] }, seed: 3 + s });
    g.pop();
  }
  leaf(g, 0, 1.3, 0.34, 90, 0, 0.2, 0.16);
  for (const s of [-1, 1]) leaf(g, s * 0.06, 1.3, 0.3, 90 - s * 34, -s * 20, 0.14, 0.13);
}

/** The hanging panel with the tools of the ring in relief, 1.7 m wide between `y = 0` and `y = h`. */
export function trophies(g, h, kind) {
  const w = 1.7, r = w / 2, pts = [];
  for (let i = 0; i <= 12; i++) { const a = Math.PI + (i * Math.PI) / 12; pts.push([r * Math.cos(a), r * 0.62 + r * 0.62 * Math.sin(a)]); }
  pts.push([r, h], [-r, h]);
  g.extrude({ pts, z0: 0, z1: 0.05, back: false });
  if (g.mid) { g.ball({ rx: 0.5, ry: 0.85, rz: 0.16, y: h * 0.58, z: 0.04, segments: 7, rings: 4 }); return; }
  // the string of beads round it, the ribbon and the leaves it hangs from
  const bead = g.part((p) => p.ball({ r: 0.052, segments: 5, rings: 3 }));
  for (let y = r * 0.62; y < h; y += 0.15) for (const s of [-1, 1]) g.put(bead, s * (r - 0.07), y, 0.06);
  for (let i = 1; i < 14; i++) { const a = Math.PI + (i * Math.PI) / 14; g.put(bead, (r - 0.07) * Math.cos(a), r * 0.62 + (r * 0.62 - 0.07) * Math.sin(a), 0.06); }
  const T = (path, rad, seg = 5) => g.tube({ path, r: rad, segments: seg });
  const c = h * 0.6;
  for (const s of [-1, 1]) {
    stroke(g, scroll(s * 0.3, h - 0.2, 0.18, s < 0 ? 0 : 180, -s * 1), 0.09, 0.1, 0.1, 0.05);
    for (let i = 0; i < 4; i++) leaf(g, s * (0.12 + i * 0.13), h - 0.32 - i * 0.05, 0.3, s < 0 ? 215 - i * 12 : -35 + i * 12, s * 25, 0.11, 0.09, 3);
  }
  // crossed whips and a horn behind, in front of them a drum and a mask (left), a wreath and a horse's collar (right)
  T([[-0.6, c - 0.75, 0.07], [0.62, c + 0.62, 0.09]], 0.035);
  T([[0.6, c - 0.75, 0.07], [-0.62, c + 0.62, 0.09]], 0.035);
  if (kind === 0) {
    g.push().at(-0.05, c - 0.42, 0);
    lyre(g, 1.05, 0.11);
    g.pop();
    g.push().at(0.3, c - 0.62, 0.06).rotX(90).lathe({ profile: [[0.34, 0], [0.34, 0.1], [0.29, 0.12], [0, 0.1]], segments: 14 }).pop();
    g.ball({ rx: 0.2, ry: 0.27, rz: 0.14, x: -0.36, y: c - 0.62, z: 0.08, segments: 8, rings: 5 });
  } else {
    g.push().at(0, c + 0.05, 0.06).wreath({ r: 0.5, thick: 0.12 }).pop();
    g.push().at(0, c - 0.25, 0.05).lathe({ profile: [[0.2, 0], [0.24, 0.2], [0.3, 0.5]], segments: 10 }).pop();
    g.ball({ rx: 0.16, ry: 0.28, rz: 0.15, y: c + 0.2, z: 0.12, segments: 8, rings: 5 });
    g.ball({ rx: 0.12, ry: 0.2, rz: 0.13, x: 0.1, y: c - 0.02, z: 0.16, segments: 7, rings: 4 });
    for (const s of [-1, 1]) stroke(g, scroll(s * 0.35, c - 0.7, 0.24, s < 0 ? 60 : 120, -s * 1.2), 0.1, 0.12, 0.12, 0.05);
  }
  leaf(g, 0, 0.62, 0.5, 270, 0, 0.26, 0.1);
  for (const s of [-1, 1]) leaf(g, 0, 0.66, 0.5, 270 + s * 42, s * 20, 0.18, 0.09);
}

/** Five theatre masks in a chain of garlands, `w` wide and `h` high round the origin. */
export function maskChain(g, dark, w, h) {
  if (g.mid) { for (let i = 0; i < 5; i++) g.ball({ rx: w * 0.07, ry: h * 0.42, rz: 0.1, x: w * (i / 5 - 0.4), z: 0.03, segments: 6, rings: 3 }); return; }
  const one = g.part((p) => {
    p.push().at(0, h * 0.06, 0.07);
    theatreMask(p, dark, h * 0.72);
    p.pop();
    const path = [];
    for (let i = 0; i <= 10; i++) { const a = Math.PI + (i * Math.PI) / 10; path.push([w * 0.093 * Math.cos(a), h * 0.02 + h * 0.46 * Math.sin(a), 0.05]); }
    p.tube({ path, r: h * 0.055, segments: 5 });
  });
  for (let i = 0; i < 5; i++) g.put(one, w * (i / 5 - 0.4), 0, 0);
  for (let i = 0; i <= 5; i++) g.ball({ r: h * 0.09, x: w * (i / 5 - 0.5) * 0.98, y: h * 0.12, z: 0.04, segments: 6, rings: 3 });
}

/** The filling of a corner pediment `w` wide and `h` high at its middle: a horse's head in an oval between scrolls and leaves, a crown on top. */
export function cornerGroup(g, w, h) {
  if (g.mid) {
    g.ball({ rx: 0.6, ry: 0.8, rz: 0.3, y: h * 0.55, z: 0.12, segments: 8, rings: 4 });
    g.extrude({ pts: [[-w * 0.36, 0], [w * 0.36, 0], [0.5, h * 0.7], [-0.5, h * 0.7]], z0: 0, z1: 0.14, back: false });
  } else {
    g.push().at(0, h * 0.56, 0.06).scale(0.78, 1.08, 1);
    g.push().rotX(90).lathe({ profile: [[0.66, 0], [0.66, 0.16], [0.56, 0.24], [0.5, 0.12], [0, 0.12]], segments: 20 }).pop();
    g.pop();
    // the horse's head, looking out
    g.capsule([0, h * 0.34, 0.2], [0, h * 0.62, 0.3], 0.22, 0.17, { segments: 8 });
    g.capsule([0, h * 0.68, 0.32], [0, h * 0.44, 0.52], 0.16, 0.095, { segments: 8 });
    for (const s of [-1, 1]) {
      g.capsule([s * 0.09, h * 0.7, 0.28], [s * 0.13, h * 0.84, 0.28], 0.05, 0.015, { segments: 5 });
      stroke(g, scroll(s * 0.98, h * 0.86, 0.36, s < 0 ? -80 : 260, s * 1.35, 18), 0.17, 0.3, 0.2, 0.07);
      stroke(g, scroll(s * 1.02, h * 0.24, 0.3, s < 0 ? 60 : 120, -s * 1.2, 16), 0.15, 0.24, 0.18, 0.07);
      for (let i = 0; i < 5; i++) leaf(g, s * (0.95 + i * 0.22), 0.1 + 0.05 * (i % 2), 0.55 - i * 0.05, (s < 0 ? 180 : 0) + s * (62 - i * 13), -s * 28, 0.2, 0.18);
      for (let i = 0; i < 4; i++) g.ball({ r: 0.1, x: s * (0.72 + 0.17 * i), y: 0.1 + 0.13 * ((i * 2) % 3), z: 0.14, segments: 6, rings: 4 });
    }
  }
  // the crown it all hangs from
  g.lathe({ profile: [[0, h + 0.02], [0.24, h + 0.02], [0.2, h + 0.2], [0.27, h + 0.42], [0.46, h + 0.56], [0.46, h + 0.64], [0, h + 0.64]], z: 0.05, segments: g.near ? 12 : 6 });
}

/** The group on the parapet: a lyre over a great mask, a Muse sitting on the slope at each side of it. The foot is on y = 0. */
export function lyreGroup(g, dark) {
  const slope = [[2.75, 0.12], [2.3, 0.26], [1.9, 0.48], [1.55, 0.78], [1.2, 1.02], [0.8, 1.18]];
  const pts = [[-2.75, 0], [2.75, 0], ...slope, ...slope.slice().reverse().map(([x, y]) => [-x, y])];
  g.extrude({ pts, z0: -0.4, z1: 0.42 });
  g.box({ w: 1.3, h: 2.15, d: 0.7, y: 0, z: -0.05, open: 'b' });
  g.push().at(0, 2.05, -0.02);
  lyre(g, 1.75, 0.05);
  g.pop();
  if (g.mid) {
    for (const s of [-1, 1]) g.capsule([s * 0.95, 0.9, 0.1], [s * 0.98, 2.35, 0], 0.4, 0.22, { segments: 5 });
    return;
  }
  g.push().at(0, 1.38, 0.32);
  theatreMask(g, dark, 1.05);
  g.pop();
  for (const s of [-1, 1]) {
    stroke(g, scroll(s * 0.42, 0.42, 0.4, s < 0 ? 60 : 120, -s * 1.2), 0.18, 0.5, 0.2, 0.08);
    g.push().at(s * 0.98, 0.42, 0.02).rotY(s * 34);
    g.figure({ h: 2.35, female: true, pose: { base: 'sit', armR: s < 0 ? [30, 40, 50] : [70, 70, 40], armL: s < 0 ? [70, 70, 40] : [30, 40, 50], legR: [72, 62, 8], legL: [80, 74, 8], look: s * -10 }, dress: 'himation', hair: s < 0 ? 'bun' : 'knot', seed: 11 + s });
    g.pop();
    // the rock they sit on, the skirts running down the slope
    for (const [x, y, r] of [[1.25, 0.42, 0.42], [1.7, 0.24, 0.34], [0.95, 0.2, 0.3]]) g.ball({ rx: r * 1.3, ry: r * 0.8, rz: r * 0.7, x: s * x, y, z: 0.32, segments: 7, rings: 4 });
    for (let i = 0; i < 4; i++) g.tube({ path: [[s * (1.2 + i * 0.1), 1.05 - i * 0.12, 0.42], [s * (1.75 + i * 0.06), 0.66 - i * 0.07, 0.44], [s * (2.6 - i * 0.12), 0.26 - i * 0.03, 0.42]], radii: [0.13, 0.12, 0.06], segments: 5 });
  }
}

/** The horned head on a bracket that stands before a chimney of the round wall. */
export function parapetHead(g) {
  g.box({ w: 0.95, h: 0.5, d: 0.5, y: 0, z: 0.25, open: 'k' });
  if (g.mid) { g.ball({ rx: 0.45, ry: 0.6, rz: 0.3, y: 1.0, z: 0.2, segments: 7, rings: 4 }); return; }
  g.capsule([0, 0.62, 0.3], [0, 1.02, 0.4], 0.24, 0.18, { segments: 7 });
  g.capsule([0, 1.1, 0.42], [0, 0.78, 0.62], 0.17, 0.1, { segments: 7 });
  for (const s of [-1, 1]) {
    g.capsule([s * 0.09, 1.14, 0.38], [s * 0.13, 1.32, 0.38], 0.05, 0.015, { segments: 4 });
    stroke(g, scroll(s * 0.45, 1.05, 0.34, s < 0 ? -80 : 260, s * 1.3), 0.15, 0.32, 0.18, 0.07);
    leaf(g, s * 0.3, 0.55, 0.55, s < 0 ? 160 : 20, s * 30, 0.2, 0.3);
  }
}

/** One disc of the frieze between two brackets. */
export function disc(g) {
  g.push().rotX(90).lathe({ profile: [[0.17, 0], [0.17, 0.05], [0.11, 0.09], [0, 0.07]], segments: g.near ? 12 : 6 }).pop();
}
