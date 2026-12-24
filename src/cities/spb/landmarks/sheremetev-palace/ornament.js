/**
 * Fountain House: the stucco of Chevakinsky's fronts (the 1750s): heads in shells over the windows, garlands under them, shields with
 * their bearers in the pediments, hoods. Everything faces +z on the plane z = 0 of the current frame, in the current
 * material. Pure, worker-safe.
 */
import { stroke, leaf, scroll } from '../passage/ornament.js';
import { festoon, putto } from '../hotel-astoria/ornament.js';

export { stroke, leaf, scroll };

/** The line of a hood over a window whose ears lie at `y`: `A` a segment, `B` a raised bow between ears, `C` a gable. */
export function hoodLine(g, kind, y, half = 0.95) {
  const e = half, n = g.seg(8, 3, 2);
  if (kind === 'C') return [[-e, y], [-e * 0.8, y], [0, y + 0.62], [e * 0.8, y], [e, y]];
  const r = kind === 'A' ? e * 0.9 : e * 0.7, up = kind === 'A' ? 0.68 : 0.62, pts = [[-e, y], [-r, y]];
  for (let i = 1; i < n; i++) {
    const t = -1 + (2 * i) / n;
    pts.push([t * r, y + (kind === 'A' ? up * (1 - t * t) : up * Math.cos((t * Math.PI) / 2) ** 0.75)]);
  }
  pts.push([r, y], [e, y]);
  return pts;
}

/** The moulding along a hood line. */
export function hood(g, line, m = 0.15, d = 1) {
  g.sweepV({
    path: line,
    profile: g.near ? [[0, 0], [0.07 * d, 0.01], [0.09 * d, m * 0.45], [0.2 * d, m * 0.6], [0.23 * d, m], [0.25 * d, m * 1.35], [0, m * 1.5]] : [[0, 0], [0.22 * d, m * 0.7], [0, m * 1.5]],
    z: 0.03, caps: g.near,
  });
}

/** A head in a shell with leaves and two curls, about 1.1 m wide: the middle of it at `y`. */
export function headpiece(g, y, s = 1, fine = true) {
  g.push().at(0, y, 0.03).scale(s, s, s);
  if (g.near) {
    // the shell behind the head: one swelling plate, its ribs on it
    const n = 14, rim = Array.from({ length: n + 1 }, (_, i, a = ((-30 + (240 * i) / n) * Math.PI) / 180) => [(i % 2 ? 0.4 : 0.36) * Math.cos(a), 0.02 + (i % 2 ? 0.42 : 0.37) * Math.sin(a)]);
    for (let i = 0; i < n; i++) g.face([[0, -0.02, 0.09], [...rim[i], 0.02], [...rim[i + 1], 0.02]]);
    for (const a of [30, 60, 90, 120, 150]) leaf(g, Math.cos((a * Math.PI) / 180) * 0.16, 0.08, 0.27, a, 0, 0.1, 0.11, 2);
    for (const d of [-1, 1]) {
      // the scrolls the shell rests on, foliage running out from them
      stroke(g, scroll(d * 0.36, -0.12, 0.13, d < 0 ? 200 : -20, d * -1.1, 8), 0.085, 0.1);
      leaf(g, d * 0.42, -0.06, 0.32, d < 0 ? 195 : -15, d * -35, 0.13, 0.09, 3);
    }
    g.push().at(0, fine ? -0.02 : 0, 0.07).scale(0.15, 0.21, 0.13).ball({ r: 1, segments: 8, rings: 5 }).pop();
    if (fine) {
      g.box({ w: 0.045, h: 0.09, d: 0.05, y: -0.06, z: 0.2, open: 'k' });
      stroke(g, [[-0.13, 0.08], [0, 0.13], [0.13, 0.08]], 0.07, 0.1); // the brow
      for (const d of [-1, 1]) leaf(g, d * 0.09, -0.12, 0.22, d < 0 ? 240 : -60, d * 40, 0.1, 0.12, 2);
      leaf(g, 0, -0.18, 0.16, -90, 0, 0.12, 0.12, 2);
    }
  } else {
    g.quad([-0.5, -0.18, 0.02], [0.5, -0.18, 0.02], [0.36, 0.34, 0.05], [-0.36, 0.34, 0.05]);
  }
  g.pop();
}

/** The garland under the sill of the risalits, between two little brackets; its top at `y`. */
export function garland(g, y, w) {
  if (!g.near) return void g.quad([-w / 2, y - 0.42, 0.04], [w / 2, y - 0.42, 0.04], [w / 2, y, 0.04], [-w / 2, y, 0.04]);
  festoon(g.push().at(0, 0, 0.02), -w * 0.36, w * 0.36, y - 0.08, 0.2, 0.17, 0.09);
  for (let i = -2; i <= 2; i++) g.ball({ r: 0.065, x: i * w * 0.13, y: y - 0.29 + 0.045 * i * i, z: 0.06, segments: 5, rings: 3 });
  for (const s of [-1, 1]) {
    leaf(g, s * w * 0.4, y - 0.02, 0.4, -90, s * 10, 0.12, 0.09, 3);
    stroke(g, scroll(s * w * 0.24, y - 0.36, 0.09, 90, s, 7), 0.04, 0.06);
  }
  g.pop();
}

/** An oval shield in a wreath of leaves and scrolls, a crown or a shell on top; `w` x `h` over all, its foot at y = 0. */
export function shield(g, w, h) {
  if (!g.near) {
    g.push().at(0, h * 0.48, 0).scale(w * 0.42, h * 0.46, 0.16);
    g.ball({ r: 1, segments: g.mid ? 8 : 5, rings: 3 });
    g.pop();
    return;
  }
  g.push().at(0, h * 0.46, 0.02);
  const n = 16, rx = w * 0.3, ry = h * 0.33;
  g.push().scale(rx, ry, 0.14).ball({ r: 1, segments: 14, rings: 5 }).pop();
  // the charge: a crown over a cross
  g.push().at(0, 0, 0.1);
  stroke(g, [[0, -ry * 0.62], [0, ry * 0.12]], w * 0.05, 0.08);
  stroke(g, [[-rx * 0.4, -ry * 0.2], [rx * 0.4, -ry * 0.2]], w * 0.05, 0.08);
  stroke(g, [[-rx * 0.42, ry * 0.34], [rx * 0.42, ry * 0.34]], w * 0.06, 0.08);
  for (const a of [-1, 0, 1]) leaf(g, a * rx * 0.34, ry * 0.36, ry * 0.36, 90 - a * 14, 0, w * 0.06, 0.07, 2);
  g.pop();
  const ring = Array.from({ length: n }, (_, i, a = (-i / n) * 2 * Math.PI) => [rx * 1.08 * Math.cos(a), ry * 1.08 * Math.sin(a)]);
  g.sweepV({ path: ring, closed: true, profile: [[0, 0], [0.12, 0.02], [0.14, 0.06], [0.08, 0.1], [0, 0.12]] });
  for (let i = 0; i < 18; i++) {
    const a = 100 + (i + 0.5) * (340 / 18), c = Math.cos((a * Math.PI) / 180), s = Math.sin((a * Math.PI) / 180);
    leaf(g, rx * 1.2 * c, ry * 1.2 * s, w * 0.17, a + (c < 0 ? -35 : 35), 0, w * 0.13, 0.13, 2);
  }
  for (const s of [-1, 1]) {
    stroke(g, scroll(s * w * 0.24, h * 0.4, w * 0.13, s < 0 ? 0 : 180, s * -1.2, 9), w * 0.06, 0.13);
    stroke(g, scroll(s * w * 0.28, -h * 0.38, w * 0.13, s < 0 ? 0 : 180, s * 1.2, 9), w * 0.06, 0.13);
  }
  for (const a of [40, 65, 90, 115, 140]) leaf(g, Math.cos((a * Math.PI) / 180) * w * 0.06, h * 0.38, h * 0.17, a, 0, w * 0.12, 0.16, 2);
  g.pop();
}

/** A lion on its hind legs beside a shield, a branch in its paws, its head turned to us; `s` = the side of the shield it stands on. */
export function rampant(g, s) {
  g.push().at(s * 0.3, 0.12, 0).rotY(s > 0 ? -90 : 90).rotX(-58);
  g.lion({ h: 0.8, pose: 'stand', detail: 'low', turn: s * -62, tail: false, brawn: 1.1 });
  g.pop();
  g.capsule([s * 0.3, 0.3, 0], [s * 0.42, 0.02, 0], 0.09, 0.06);
  stroke(g, [[s * 0.4, 0.3], [s * 0.62, 0.4], [s * 0.7, 0.66], [s * 0.56, 0.98], [s * 0.68, 1.14]], 0.08, 0.08);
}

/** The arms of the round pediment: the shield, two lions with branches in their paws, sprays along the foot; `half` the reach. */
export function arms(g, half) {
  shield(g.push().at(0, 0.05, 0), 1.75, 1.72);
  g.pop();
  for (const s of [-1, 1]) {
    if (!g.near) {
      g.push().at(s * 1.12, 0.72, 0.05).rotZ(s * 14).scale(0.24, 0.62, 0.16);
      g.ball({ r: 1, segments: 6, rings: 3 });
      g.pop();
      continue;
    }
    g.push().at(s * 1.18, 0.1, 0.1).scale(1, 1, 0.7);
    rampant(g, s);
    g.pop();
    // the sprays along the cornice
    const r = half - 1.75;
    stroke(g, [[s * 1.15, 0.12], [s * (1.2 + r * 0.35), 0.34], [s * (1.2 + r * 0.7), 0.24], [s * (1.2 + r), 0.1]], 0.11, 0.11, 0.12, 0.04);
    for (let i = 0; i < 6; i++) {
      const x = 1.3 + (r * i) / 6.5;
      leaf(g, s * x, 0.2, 0.42 - i * 0.03, s < 0 ? 140 - (i % 2) * 70 : 40 + (i % 2) * 70, s * -40, 0.15, 0.1, 3);
    }
  }
}

/** The shield of the triangular pediments with two children and foliage. */
export function gableRelief(g, s = 1) {
  g.push().scale(s, s, 1);
  shield(g.push().at(0, 0.02, 0), 1.25, 1.45);
  g.pop();
  for (const d of [-1, 1]) {
    if (g.near) {
      putto(g.push().at(d * 0.18, 0.1, 0), d);
      g.pop();
      for (let i = 0; i < 4; i++) leaf(g, d * (1.05 + i * 0.34), 0.12, 0.5 - i * 0.06, d < 0 ? 150 : 30, d * 45, 0.17, 0.1, 3);
      stroke(g, scroll(d * 1.15, 0.26, 0.18, d < 0 ? 0 : 180, d * 1.2, 9), 0.08, 0.1);
    } else g.quad([d * 1.1 - 0.5, 0.05, 0.05], [d * 1.1 + 0.5, 0.05, 0.05], [d * 0.9 + 0.25, 0.5, 0.05], [d * 0.9 - 0.25, 0.5, 0.05]);
  }
  g.pop();
}
