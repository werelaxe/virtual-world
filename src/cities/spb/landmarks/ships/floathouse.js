/**
 * A house on a pontoon: landing stages, houseboats, boathouses (life.md 8.5: pontoons 30-60 m long with one- or two-storey
 * glazed houses, white, lit warm at night). OSM maps them as buildings, and as houses they stood in the water on a stone
 * plinth. Pure functions over the landmark kit; frame of ship.js: y = 0 at the water, +z along the pontoon, +x to port.
 */
import { tier, rail, gangway, fender, line, flag, tricolour, panel } from './ship.js';

/** Materials; `c`: `{ hull, wall, trim, roof, deck }`. */
export function floatPalette(k, c = {}) {
  const { KIND, M, PATTERN } = k;
  const flat = (h) => k.mat(KIND.flat, h);
  return {
    hull: k.mat(KIND.iron, c.hull || '#2B3A44'), belt: flat(c.belt || '#E4E0D4'), deck: k.mat(KIND.wood, c.deck || '#8E7355', { pattern: PATTERN.planks, param: 14 }),
    wall: c.boards === false ? flat(c.wall || '#F0EDE4') : k.mat(KIND.wood, c.wall || '#F0EDE4', { pattern: PATTERN.planks, param: 16 }), trim: flat(c.trim || '#F6F4EE'), roof: k.mat(KIND.roof, c.roof || '#5C6A70', { pattern: PATTERN.seams, param: 55 }),
    flat: flat('#6E6F6C'), pane: M.glass, ring: flat(c.trim || '#F6F4EE'), door: k.mat(KIND.wood, c.door || '#6B4A30'), rail: flat(c.rail || '#F2F0EA'), rope: flat('#B9A988'), rubber: flat('#17181A'),
    lamp: k.mat(KIND.lamp, '#FFD9A0'), iron: k.mat(KIND.iron, '#33383B'), buoy: flat('#D8442C'), plank: M.wood('#8A6A48'), staff: k.mat(KIND.iron, '#D9DADA'),
    flagW: flat('#F2F2EE'), flagB: flat('#1C3F94'), flagR: flat('#C8242C'), ink: flat(c.ink || '#1F3A5A'), planter: flat('#6A4B34'), green: flat('#4C6B35'),
  };
}

/**
 * @param {Object} g @param {Object} Q @param {Object} o
 * @param {number} o.len @param {number} o.wide the pontoon @param {number} [o.free] height of its deck (0.9)
 * @param {number} [o.chamfer] cut corners, m
 * @param {{z0: number, z1: number, w: number, h: number, x?: number, win?: Object, over?: number}[]} o.floors from the lowest up:
 *   ends, half breadth, height
 * @param {{h: number, over?: number}} [o.gable] a pitched roof on the top floor (else flat, with a railed terrace on the lower)
 * @param {number} [o.quay] side of the quay, +1 port @param {number} [o.quayX] @param {number} [o.quayY]
 * @param {number[]} [o.ways] z of the gangways @param {string} [o.name] @param {boolean} [o.posts] a gallery round the house
 */
export function floatHouse(g, Q, o) {
  const a = o.len / 2, b = o.wide / 2, f = o.free ?? 0.9, c = o.chamfer ?? 0;
  const ring = c ? [[b, a - c], [b, -a + c], [b - c, -a], [-b + c, -a], [-b, -a + c], [-b, a - c], [-b + c, a], [b - c, a]] : [[b, a], [b, -a], [-b, -a], [-b, a]];
  g.mat(Q.hull);
  g.prism({ pts: ring, y0: -0.7, y1: f - 0.16, top: false, bottom: false });
  g.mat(Q.belt);
  g.prism({ pts: ring.map(([x, z]) => [x + Math.sign(x) * 0.07, z + Math.sign(z) * 0.07]), y0: f - 0.18, y1: f, top: false, bottom: !g.far });
  g.mat(Q.deck);
  g.prism({ pts: ring, y0: f - 0.1, y1: f, sides: false, bottom: false });
  let y = f;
  o.floors.forEach((s, i) => {
    const last = i === o.floors.length - 1;
    tier(g, Q, { plan: [[s.w, s.z1], [s.w, s.z0]], y, h: s.h, wall: Q.wall, roof: last && o.gable ? null : i ? Q.flat : o.floors[1] ? Q.deck : Q.flat, edge: Q.trim, over: s.over ?? 0.5, win: { w: 1.15, h: 1.25, y: 0.85, step: 1.75, lit: 0.6, ...(s.win || {}) } });
    if (!g.far) {
      // corner boards, a door on both long sides
      g.mat(Q.trim);
      for (const x of [-1, 1]) for (const z of [s.z0, s.z1]) g.box({ w: 0.2, h: s.h, d: 0.2, x: x * (s.w - 0.02), y, z: z + (z > 0 ? -0.02 : 0.02) });
      g.mat(Q.door);
      for (const x of [-1, 1]) panel(g, x * s.w, y, (s.z0 + s.z1) / 2 + (s.door ?? 0), x, 0, 1.0, 2.05, 0.06);
    }
    // the terrace of the storey above
    if (!last && g.near) {
      const t = o.floors[i + 1], e = (s.over ?? 0.5) - 0.1, top = y + s.h + 0.12;
      rail(g, Q.rail, [[s.w + e, top, s.z1 + e], [s.w + e, top, s.z0 - e], [-s.w - e, top, s.z0 - e], [-s.w - e, top, s.z1 + e], [s.w + e, top, s.z1 + e]], { h: 1.0, step: 1.5 });
      for (const [z0, z1] of [[s.z0 + 0.8, t.z0 - 0.8], [t.z1 + 0.8, s.z1 - 0.8]]) for (let z = z0; z < z1; z += 2.4) for (const x of [-0.5, 0.5]) {
        g.mat(Q.plank); g.cyl({ r: 0.42, h: 0.04, x: x * s.w, y: top + 0.72, z, segments: 12 });
        g.mat(Q.iron); g.cyl({ r: 0.04, h: 0.72, x: x * s.w, y: top, z, segments: 5 });
        g.mat(Q.belt); for (const d of [-0.62, 0.62]) { g.box({ w: 0.42, h: 0.42, d: 0.42, x: x * s.w + d, y: top, z }); g.box({ w: 0.06, h: 0.48, d: 0.42, x: x * s.w + d * 1.3, y: top + 0.42, z }); }
      }
    }
    y += s.h + (last ? 0 : 0.12);
  });
  const top = o.floors[o.floors.length - 1];
  if (o.gable) {
    const e = o.gable.over ?? 0.5, h = o.gable.h, w = top.w + e, z0 = top.z0 - e, z1 = top.z1 + e, d = (e * h) / top.w;
    for (const s of [1, -1]) {
      const p = [[s * w, y - d, z0], [s * w, y - d, z1], [0, y + h, z1], [0, y + h, z0]];
      const L = z1 - z0, W = Math.hypot(w, h + d);
      g.mat(Q.roof);
      g.quad(...(s > 0 ? [p[1], p[0], p[3], p[2]] : p), s > 0 ? [[L, 0], [0, 0], [0, W], [L, W]] : [[0, 0], [L, 0], [L, W], [0, W]]);
      g.mat(Q.trim);
      const q = p.map(([x, v, z]) => [x, v - 0.1, z]);
      g.quad(...(s > 0 ? [q[0], q[1], q[2], q[3]] : [q[3], q[2], q[1], q[0]]));
    }
    g.mat(Q.wall);
    for (const [z, s] of [[top.z1, 1], [top.z0, -1]]) g.face(s > 0 ? [[-top.w, y, z], [top.w, y, z], [0, y + h, z]] : [[top.w, y, z], [-top.w, y, z], [0, y + h, z]]);
    if (!g.far) {
      g.mat(Q.trim);
      for (const z of [z0, z1]) for (const s of [1, -1]) g.tube({ path: [[s * w, y - d, z], [0, y + h, z]], r: 0.1, segments: 4 });
      g.mat(Q.pane); g.litAux(0.5);
      for (const [z, s] of [[top.z1, 1], [top.z0, -1]]) panel(g, 0, y + h * 0.2, z, 0, s, Math.min(1.3, top.w * 0.4), h * 0.42, 0.05);
    }
  }
  if (g.far) return;
  // a gallery along the house: posts from the deck to the eaves
  if (o.posts) {
    const s = o.floors[0], e = (s.over ?? 0.5) - 0.15, n = Math.max(2, Math.round((s.z1 - s.z0) / (g.near ? 3 : 6)));
    // (under a pitched roof the eaves hang lower than the walls)
    const ph = s.h - (o.gable && !o.floors[1] ? (e * o.gable.h) / s.w + 0.12 : 0);
    g.mat(Q.trim);
    for (const x of [-1, 1]) for (let i = 0; i <= n; i++) {
      const z = s.z0 + ((s.z1 - s.z0) * i) / n;
      g.box({ w: 0.14, h: ph, d: 0.14, x: x * (s.w + e), y: f, z });
      if (g.near) for (const d of [-1, 1]) g.tube({ path: [[x * (s.w + e), f + ph - 0.5, z], [x * (s.w + e), f + ph - 0.02, z + d * 0.5]], r: 0.04, segments: 4 });
    }
  }
  const s0 = o.quay || 0;
  // guard rails round the deck, open where the gangways land
  const inside = 0.14, ways = (o.ways || []).slice().sort((p, q) => p - q);
  for (const s of [1, -1]) {
    let z = -a + c + inside;
    const x = s * (b - inside);
    for (const w of s === s0 ? ways : []) {
      if (w - 1 > z) rail(g, Q.rail, [[x, f, z], [x, f, w - 1]], { step: 1.6 });
      z = w + 1;
    }
    rail(g, Q.rail, [[x, f, z], [x, f, a - c - inside]], { step: 1.6 });
    const zz = s * (a - inside);
    if (c) rail(g, Q.rail, [[b - inside, f, s * (a - c)], [b - c, f, zz], [-b + c, f, zz], [-b + inside, f, s * (a - c)]], { step: 1.6 });
    else rail(g, Q.rail, [[b - inside, f, zz], [-b + inside, f, zz]], { step: 1.6 });
  }
  if (s0) for (const z of ways) gangway(g, Q, s0 * (b - 0.2), f + 0.05, s0 * o.quayX, o.quayY + 0.05, z, 1.5);
  const s1 = o.floors[0];
  // lamps under the eaves
  g.mat(Q.lamp);
  const nl = Math.max(2, Math.round((s1.z1 - s1.z0) / 4.4));
  for (const x of [-1, 1]) for (let i = 0; i < nl; i++) {
    const z = s1.z0 + ((s1.z1 - s1.z0) * (i + 0.5)) / nl;
    g.box({ w: 0.16, h: 0.2, d: 0.16, x: x * (s1.w + 0.14), y: f + s1.h - 0.42, z });
  }
  if (!g.near) return;
  if (s0) {
    for (const z of [-a * 0.72, -a * 0.2, a * 0.35, a * 0.8]) fender(g, Q, s0 * (b + 0.22), f - 0.5, z, 0.42);
    for (const [z, to] of [[a - 1, a + 5], [-a + 1, -a - 5], [a * 0.5, a * 0.2], [-a * 0.5, -a * 0.2]]) line(g, Q, [s0 * (b - 0.4), f + 0.35, z], [s0 * (o.quayX + 0.6), o.quayY + 0.3, to], 0.35, 0.035);
  }
  // bollards, lifebuoys on the rail, tubs with flowers by the door
  g.mat(Q.iron);
  for (const z of [a - 1.0, -a + 1.0, a * 0.5, -a * 0.5]) for (const s of [1, -1]) for (const d of [-0.2, 0.2]) g.cyl({ r: 0.1, h: 0.4, x: s * (b - 0.45), y: f, z: z + d, segments: 8 });
  for (const s of [1, -1]) for (const z of [-a * 0.45, a * 0.45]) {
    g.mat(Q.buoy);
    g.push().at(s * (b - inside + 0.06), f + 0.62, z).rotZ(90);
    g.torus({ R: 0.29, r: 0.075, y: 0, segments: 14, tube: 5 });
    g.pop();
  }
  for (const s of [1, -1]) for (const d of [-1.1, 1.1]) {
    const z = (s1.z0 + s1.z1) / 2 + (s1.door ?? 0) + d;
    g.mat(Q.planter); g.box({ w: 0.42, h: 0.4, d: 0.6, x: s * (s1.w + 0.32), y: f, z });
    g.mat(Q.green); g.ball({ rx: 0.26, ry: 0.24, rz: 0.36, x: s * (s1.w + 0.32), y: f + 0.5, z, segments: 7, rings: 4 });
  }
  if (o.name) for (const s of [1, -1]) {
    g.push().at(s * (s1.w + (s1.over ?? 0.5) + 0.05), f + s1.h - 0.03, (s1.z0 + s1.z1) / 2).rotY(s * 90);
    g.mat(Q.trim);
    g.box({ w: o.name.length * 0.42 + 0.8, h: 0.75, d: 0.08 });
    g.text({ text: o.name, h: 0.48, w: o.name.length * 0.42, y: 0.14, font: 'sans', bold: true, mat: Q.ink, z: 0.07 });
    g.pop();
  }
  flag(g, Q, 0, f, -a + 0.5, 3.4, 1.5, 1.0, tricolour(Q), -10);
}

/** The pontoon and its house as obstacles, the deck as a floor. */
export function floatCollision(c, o) {
  const a = o.len / 2, b = o.wide / 2, f = o.free ?? 0.9;
  const ring = [[b, -a], [b, a], [-b, a], [-b, -a]];
  c.ring(ring, -3, f - 0.3);
  c.floor(ring, f);
  let y = f;
  for (const s of o.floors) {
    c.box({ x: 0, z: (s.z0 + s.z1) / 2, w: 2 * s.w, d: s.z1 - s.z0, y0: y, y1: y + s.h });
    y += s.h + 0.12;
  }
  const s = o.quay || 0;
  if (s) for (const z of o.ways || []) c.ramp([s * o.quayX, o.quayY, z - 0.75], [s * (b - 0.2), f, z - 0.75], [s * (b - 0.2), f, z + 0.75], [s * o.quayX, o.quayY, z + 0.75]);
}

/** A landmark file of one floating house: `{ meta, build, collision }`. */
export const floatModel = (meta, look, o) => ({
  meta: { ground: -2.6, flood: { color: '#FFE9C8', strength: 0.35 }, radius: Math.hypot(o.len, o.wide) / 2 + 6, height: 10, ...meta },
  build(k, env) {
    const g = k.geo(env);
    floatHouse(g, floatPalette(k, look), o);
    return g;
  },
  collision: (c) => floatCollision(c, o),
});
