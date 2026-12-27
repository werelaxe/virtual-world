/**
 * Троицкий мост (1516, rebuilt 1901): the brick bridge from the Кутафья to the Троицкая over the Alexander Garden, 87.6 x 12.3 m.
 * Dossier: docs/style-msk/landmarks-kremlin.md §2.4. Its parapets are walls of round-headed merlons, shoulder to shoulder, with a
 * sunk arch in every one, green metal caps and a white ledge at the foot (photographs of 2026); black lantern posts stand
 * along both sides; brick arches carry it.
 *
 * The deck, its paving and what the player walks on are the bridges layer's (r7707305 in the bake): this model stands on its
 * profile (`DECK`, the same numbers as in the bake; tests/landmark.msk-1H.test.js fails when they part) and covers its sides.
 * Local frame: origin in the middle of the bridge at ground level, +z = south-west (azimuth 195), +x from the Троицкая to the Кутафья.
 */
import { palette } from '../../../world/landmark/ext/msk-1H/kit.js';
import { FLOOD } from '../../../world/landmark/ext/msk-1H/tower.js';
import { frameOf, toLocal, toWorld } from '../../../world/landmark/frame.js';
import { bridgeDeckHeight } from '../../../core/geo.js';

/** The deck as baked: axis (planar), length, hump, ramp; its two edges from the Троицкая to the Кутафья. */
export const DECK = Object.freeze({
  name: 'Троицкий мост', ax: [-407.67, -176.21, -492.23, -154.98], L: 87.18, rise: 3.0, ramp: 0.147, th: 0.83,
  edges: [[[-408.8, -180.3], [-493.5, -160.75]], [[-406.55, -172.0], [-490.75, -149.35]]],
});
const CURB = 0.15;
export const deckAt = (e, n) => bridgeDeckHeight(DECK, e, n, CURB) - CURB;

export const meta = {
  id: 'troitsky-bridge',
  name: 'Троицкий мост',
  // the map also draws the bridge as a building, 9 m high: as a house it would stand on the deck and close the way
  replaces: [-3062894],
  at: { e: -449.95, n: -165.6 },
  facing: 194.1,
  ground: 'curb',
  radius: 47,
  height: 9,
  relief: 'follow',
  far: 'city',
  midTo: 900,
  flood: FLOOD,
  studio: { detail: [0, 4, 0, 18, 40, 8] },
};

const PITCH = 1.86, SPANS = 9;

/** Both parapets as lines in the model frame, left to right seen from outside: `[[x, z], [x, z]]`. */
function lines(frame) {
  const L = DECK.edges.map((l) => l.map((p) => toLocal(frame, p[0], p[1])));
  // the first edge is the south-west one: seen from outside its left end is the one with the smaller x; the other way round behind
  return L.map(([a, b], i) => ((a[0] < b[0]) === (i === 0) ? [a, b] : [b, a]));
}

export function build(k, env) {
  const g = k.geo(env), P = palette(k, { brick: '#AC5C49', eaves: '#3F6B54' });
  const f = env.frame || frameOf(meta);
  const edges = lines(f);
  for (let side = 0; side < 2; side++) {
    const [a, b] = edges[side], dx = b[0] - a[0], dz = b[1] - a[1], L = Math.hypot(dx, dz);
    const at = (s) => {
      const [X, Z] = toWorld(f, a[0] + (dx * s) / L, a[1] + (dz * s) / L);
      return deckAt(X, -Z);
    };
    g.push().at(a[0], 0, a[1]).rotY((Math.atan2(-dz, dx) * 180) / Math.PI);
    parapetWall(g, P, L, at);
    flank(g, P, L, at);
    if (!g.far) lamps(g, P, k, L, at);
    g.pop();
  }
  return g;
}

const OUT = 0.3, BACK = -0.42;

/** The merlons shoulder to shoulder: a solid foot, a round head on each, a sunk arch inside and outside. */
function parapetWall(g, P, L, at) {
  const n = Math.round(L / PITCH), p = L / n;
  if (g.far) {
    const m = 12;
    for (let i = 0; i < m; i++) {
      const s0 = (i * L) / m, s1 = ((i + 1) * L) / m, y0 = at(s0), y1 = at(s1);
      g.mat(P.brick).quad([s0, y0, OUT], [s1, y1, OUT], [s1, y1 + 2.05, OUT], [s0, y0 + 2.05, OUT]).quad([s1, y1, BACK], [s0, y0, BACK], [s0, y0 + 2.05, BACK], [s1, y1 + 2.05, BACK]);
      g.mat(P.eaves).quad([s0, y0 + 2.05, OUT], [s1, y1 + 2.05, OUT], [s1, y1 + 2.05, BACK], [s0, y0 + 2.05, BACK]);
    }
    return;
  }
  const w = p - 0.1, r = w / 2, seg = g.near ? 7 : 3, H = 1.42;
  const parts = [0, 1].map((k) => g.part((q) => {
    const head = Array.from({ length: seg + 1 }, (_, i) => [r * Math.cos((Math.PI * i) / seg), H + r * 0.72 * Math.sin((Math.PI * i) / seg)]);
    const face = [[-r, -0.25], [r, -0.25], ...head];
    q.mat(P.brick).face(face.map((c) => [c[0], c[1], OUT])).face(face.slice().reverse().map((c) => [c[0], c[1], BACK]));
    q.quad([r, -0.25, OUT], [r, -0.25, BACK], [r, H, BACK], [r, H, OUT]).quad([-r, -0.25, BACK], [-r, -0.25, OUT], [-r, H, OUT], [-r, H, BACK]);
    // the metal cap
    q.mat(P.eaves);
    const e = 0.07, t = 0.06;
    for (let i = 0; i < seg; i++) {
      const a = head[i], b = head[i + 1];
      q.quad([a[0], a[1] + t, OUT + e], [a[0], a[1] + t, BACK - e], [b[0], b[1] + t, BACK - e], [b[0], b[1] + t, OUT + e]);
      if (g.near) q.quad([b[0], b[1] - 0.02, OUT + e], [a[0], a[1] - 0.02, OUT + e], [a[0], a[1] + t, OUT + e], [b[0], b[1] + t, OUT + e]).quad([a[0], a[1] - 0.02, BACK - e], [b[0], b[1] - 0.02, BACK - e], [b[0], b[1] + t, BACK - e], [a[0], a[1] + t, BACK - e]);
    }
    if (!g.near) return;
    // the sunk arch on both faces with a loophole in every second one
    const s = r * 0.66, arch = [[-s, 0.34], [s, 0.34], ...[0, 1, 2, 3, 4, 5].map((i) => [s * Math.cos((Math.PI * i) / 5), 1.2 + s * 0.8 * Math.sin((Math.PI * i) / 5)])];
    for (const [z, d] of [[OUT + 0.012, 1], [BACK - 0.012, -1]]) {
      const A = d > 0 ? arch : arch.slice().reverse();
      q.mat(P.sunk).face(A.map((c) => [c[0], c[1], z]));
      if (k) q.mat(P.dark).face((d > 0 ? [[-0.07, 0.7], [0.07, 0.7], [0.07, 1.3], [-0.07, 1.3]] : [[0.07, 0.7], [-0.07, 0.7], [-0.07, 1.3], [0.07, 1.3]]).map((c) => [c[0], c[1], z + d * 0.01]));
    }
    // the stepped brick foot and the white ledge
    q.mat(P.piece).box({ w: p, h: 0.16, d: OUT - BACK + 0.16, y: 0.12, z: (OUT + BACK) / 2, open: 'k' });
    q.mat(P.white).box({ w: p, h: 0.12, d: OUT - BACK + 0.26, y: 0, z: (OUT + BACK) / 2, open: '' });
  }));
  for (let i = 0; i < n; i++) g.put(parts[i & 1], (i + 0.5) * p, at((i + 0.5) * p), 0);
}

/** The brick side under the deck: piers down into the garden and segmental arches; open where the ground lets one pass. */
function flank(g, P, L, at) {
  const bay = L / SPANS, r = bay * 0.36;
  g.mat(P.brick);
  for (let i = 0; i < SPANS; i++) {
    const c = (i + 0.5) * bay, x0 = i * bay, x1 = (i + 1) * bay, top = Math.min(at(c - r), at(c + r), at(c)), open = top > 2.4;
    const y = (s) => at(s) - 0.02, z = OUT - 0.02;
    if (!open || g.far) {
      const cuts = [x0, c - r, c, c + r, x1];
      for (let j = 0; j < 4; j++) g.quad([cuts[j], -9, z], [cuts[j + 1], -9, z], [cuts[j + 1], y(cuts[j + 1]), z], [cuts[j], y(cuts[j]), z]);
      continue;
    }
    // the arch springs below the ground of the flat world: its crown stands 0.75 m under the deck
    const n = g.near ? 10 : 4, crown = top - 0.8, rise = 1.5, arc = [];
    for (let j = 0; j <= n; j++) arc.push([c - r + (2 * r * j) / n, crown - rise + rise * Math.sqrt(Math.max(0, 1 - (2 * j / n - 1) ** 2))]);
    g.quad([x0, -9, z], [c - r, -9, z], [c - r, y(c - r), z], [x0, y(x0), z]).quad([c + r, -9, z], [x1, -9, z], [x1, y(x1), z], [c + r, y(c + r), z]);
    for (let j = 0; j < n; j++) {
      const a = arc[j], b = arc[j + 1];
      g.quad([a[0], a[1], z], [b[0], b[1], z], [b[0], y(b[0]), z], [a[0], y(a[0]), z]);
      // the vault, half of the width from each side
      g.quad([b[0], b[1], z], [a[0], a[1], z], [a[0], a[1], z - 5.6], [b[0], b[1], z - 5.6]);
    }
    for (const [x, s] of [[c - r, 1], [c + r, -1]]) {
      const q = [[x, -9, z], [x, -9, z - 5.6], [x, crown - rise, z - 5.6], [x, crown - rise, z]];
      g.face(s > 0 ? q : q.reverse());
    }
    if (g.near) {
      g.mat(P.piece).sweepV({ path: arc, profile: [[0, 0], [0.08, 0], [0.08, 0.4], [0, 0.4]], z });
      g.mat(P.brick);
    }
  }
}

/** Black cast-iron posts with a lantern along the inner side. */
function lamps(g, P, k, L, at) {
  const glass = k.mat('lamp', '#FFE2B0', { flood: 0 });
  const p = g.part((q) => {
    q.mat(P.iron);
    q.lathe({ profile: g.near ? [[0.24, 0], [0.24, 0.12], [0.16, 0.2], [0.15, 0.7], [0.09, 0.85], [0.06, 1.1], [0.05, 3.1], [0.1, 3.2], [0.05, 3.3]] : [[0.16, 0], [0.06, 0.9], [0.05, 3.3]], segments: g.near ? 8 : 4 });
    q.mat(glass).lathe({ profile: [[0.11, 3.32], [0.21, 3.85]], sides: 4 });
    q.mat(P.iron).lathe({ profile: [[0.27, 3.83], [0.12, 4.05], [0.05, 4.12], [0.02, 4.28]], sides: 4, capTop: false });
  });
  const n = 6;
  for (let i = 0; i < n; i++) { const s = ((i + 0.5) * L) / n; g.put(p, s, at(s), BACK - 0.45); }
}

export function collision(c, env) {
  const f = env.frame || frameOf(meta);
  for (const [a, b] of lines(f)) {
    const dx = b[0] - a[0], dz = b[1] - a[1], L = Math.hypot(dx, dz), nx = -dz / L, nz = dx / L, bay = L / SPANS, r = bay * 0.36;
    const at = (s, o) => [a[0] + (dx * s) / L + nx * o, a[1] + (dz * s) / L + nz * o];
    for (let i = 0; i < SPANS; i++) {
      const m = (i + 0.5) * bay, open = i > 1 && i < SPANS - 2;
      // over the deck: the parapet; under it the piers between the open arches
      c.wall(at(i * bay, OUT), at((i + 1) * bay, OUT), open ? 2.4 : -9, 5.2).wall(at((i + 1) * bay, BACK), at(i * bay, BACK), open ? 2.4 : -9, 5.2);
      if (open) for (const [s0, s1] of [[i * bay, m - r], [m + r, (i + 1) * bay]]) c.wall(at(s0, OUT), at(s1, OUT), -9, 2.4);
    }
  }
}
