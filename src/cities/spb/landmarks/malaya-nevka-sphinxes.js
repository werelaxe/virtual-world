/**
 * Пристань со сфинксами на набережной Малой Невки: two cast-iron sphinxes at the head of a granite landing on Kamenny
 * Island, by Kamennoostrovsky Bridge. They are the two trial casts that Berd's works made for the Egyptian Bridge in the
 * 1820s after P. Sokolov's model; a merchant later kept them at his house, and since 1971 they lie here (ru.wikipedia,
 * «Египетский мост»).
 *
 * Read off five photographs (Commons, category "Sphinxes on Malaya Nevka Embankment"): the pair lies on two blocks of
 * pale grey granite at either side of the landing and looks at the river; behind each the side wall of the landing goes
 * on one block higher towards the street and a hand further in. The landing itself is paved with granite slabs, an iron
 * mooring ring in the paving beside each sphinx, and runs out into the river as a platform with round corners. Unlike the
 * four of the bridge the two are painted a fresh green; the plume, the border of the diadem and the bars of the lappets
 * are dull gold bronze, and the tip of the plume bends forward, not back (part `gold-fore` of the recipe).
 *
 * Real data: the OSM `artwork` node «Пристань со сфинксами» (planar -971.94, 4289.8) in the middle of the mapped `pier`
 * (10.8 x 9.3 m, its long side on the water, azimuth of the outward normal 152.5°). The ground of the city is flat here,
 * while in truth it falls to the water between the walls: the stair from the street, the highest of the three blocks of
 * each wall and the lower level of the platform (1.4 m over the water, here 2.8) are left out, and everything stands on
 * the level of the pier. Sizes from the photographs with the sphinx 2.75 m long: blocks 3.2 m long and 1 m high, as wide as
 * the haunches of the sphinx and a hand more, the wall behind 0.58 m higher, the platform 1.2 m out before the blocks.
 *
 * Local frame: origin = the middle of the pier; +z = to the river (azimuth 152.5), +x = along it to the north-east.
 */
import { drawSculpt, sculptFiles } from '../../../world/landmark/sculpt.js';
import { ownLight } from '../../../world/landmark/kit/beast/light.js';
import { sphinx } from '../../../world/landmark/ext/south-west/beasts.js';
import ironFar from './beasts/egyptian-bridge.far.js';
import goldFar from './beasts/egyptian-bridge-gold-fore.far.js';

/** The blocks: `x` of their middle line, front edge `z1`, length, width, height; and the higher block of the wall behind, `dx` further in. */
const B = { x: 4.45, w: 1.06, z1: 4.45, d: 3.2, h: 1.0, back: 2.7, h2: 1.58, dx: 0.1 };
const L = 2.75;
/** The landing: half the width of the pier, its back edge; the platform over the water: where it begins, half its width, front, radius of the corners, foot. */
const Q = { w: 5.4, z0: -4.65, za: 1.9, wa: 6.5, z1: 5.65, r: 1.9, foot: -3.1 };
/** The paving: height of the slabs, joint, the slabs themselves, and the edge stones: width, thickness, how far they stand out over the wall. */
const S = { y: 0.03, joint: 0.012, w: 1.2, d: 0.85, edge: 0.5, thick: 0.28, out: 0.05 };

/** The edge of the platform, `d` metres inside its true line, from the shore on the +x side round to the other shore; `n` pieces to a corner. */
function outline(d, n) {
  const w = Q.wa - d, z = Q.z1 - d, r = Q.r - d, out = [[w, Q.za]];
  for (const s of [1, -1]) {
    for (let i = 0; i <= n; i++) {
      const a = ((s > 0 ? i : n - i) / n) * (Math.PI / 2);
      out.push([s * (w - r + r * Math.cos(a)), z - r + r * Math.sin(a)]);
    }
  }
  out.push([-w, Q.za]);
  return out;
}

/** What of a plan rectangle lies inside a convex ring. */
function clip(x0, z0, x1, z1, ring) {
  let p = [[x0, z0], [x1, z0], [x1, z1], [x0, z1]];
  for (let i = 0; i < ring.length && p.length; i++) {
    const a = ring[i], b = ring[(i + 1) % ring.length], side = (q) => (b[0] - a[0]) * (q[1] - a[1]) - (b[1] - a[1]) * (q[0] - a[0]);
    const o = [];
    p.forEach((q, k) => {
      const e = p[(k + 1) % p.length], sq = side(q), se = side(e);
      if (sq >= 0) o.push(q);
      if (sq * se < 0) o.push([q[0] + ((e[0] - q[0]) * sq) / (sq - se), q[1] + ((e[1] - q[1]) * sq) / (sq - se)]);
    });
    p = o;
  }
  return p;
}

/** The paved landing with its platform and the iron rings. */
function landing(g, M) {
  const n = g.near ? 8 : 4, line = outline(0, n);
  // the wall down into the water, dark where the river wets it
  const wall = outline(S.out, n), side = (y0, y1) => {
    for (let i = 0; i + 1 < wall.length; i++) {
      const a = wall[i + 1], b = wall[i];
      g.quad([a[0], y0, a[1]], [b[0], y0, b[1]], [b[0], y1, b[1]], [a[0], y1, a[1]]);
    }
  };
  if (g.far) {
    g.mat(M.slab).prism({ pts: [...line, [-Q.w, Q.za], [-Q.w, Q.z0], [Q.w, Q.z0], [Q.w, Q.za]], y0: Q.foot, y1: S.y, bottom: false });
    return;
  }
  g.mat(M.wall);
  side(-2.35, S.y - 0.02);
  g.mat(M.wet);
  side(Q.foot, -2.35);
  // the edge stones, each about a metre long
  const inner = outline(S.edge, n), stones = [];
  let from = 0, len = 0;
  for (let i = 0; i + 1 < line.length; i++) {
    const l = Math.hypot(line[i + 1][0] - line[i][0], line[i + 1][1] - line[i][1]);
    // a long straight piece is cut into stones of its own
    if (l > 1.5) {
      if (i > from) stones.push([line.slice(from, i + 1), inner.slice(from, i + 1)]);
      const m = Math.round(l / 1.1), at = (P, t) => [P[i][0] + (P[i + 1][0] - P[i][0]) * t, P[i][1] + (P[i + 1][1] - P[i][1]) * t];
      for (let k = 0; k < m; k++) stones.push([[at(line, k / m), at(line, (k + 1) / m)], [at(inner, k / m), at(inner, (k + 1) / m)]]);
      from = i + 1;
      len = 0;
    } else {
      len += l;
      if (len > 0.95 || i + 2 === line.length) {
        stones.push([line.slice(from, i + 2), inner.slice(from, i + 2)]);
        from = i + 1;
        len = 0;
      }
    }
  }
  const J = S.joint / 2;
  g.mat(M.slab);
  if (g.near) {
    for (const [o, q] of stones) {
      // (a stone gives up half a joint at either end)
      const cut = (P) => P.map((p, k) => {
        const e = k === 0 ? P[1] : k === P.length - 1 ? P[k - 1] : null;
        if (!e) return p;
        const l = Math.hypot(e[0] - p[0], e[1] - p[1]);
        return [p[0] + ((e[0] - p[0]) * J) / l, p[1] + ((e[1] - p[1]) * J) / l];
      });
      g.prism({ pts: [...cut(o), ...cut(q).reverse()], y0: S.y - S.thick, y1: S.y, bottom: true });
    }
  } else g.prism({ pts: [...line, ...inner.slice().reverse()], y0: S.y - S.thick, y1: S.y, bottom: false });
  // the slabs, a true joint between them; under them the dark bed
  const bed = g.near ? S.y - 0.014 : S.y;
  g.mat(g.near ? M.dark : M.slab);
  g.face([[-Q.w, bed, Q.za], [Q.w, bed, Q.za], [Q.w, bed, Q.z0], [-Q.w, bed, Q.z0]]);
  g.face(inner.slice().reverse().map(([x, z]) => [x, bed, z]));
  if (!g.near) return;
  const slab = (pts, k) => {
    if (pts.length < 3) return;
    g.mat(M.slabs[k % M.slabs.length]).prism({ pts, y0: S.y - 0.02, y1: S.y, bottom: false });
  };
  const ring = inner.slice(), sum = ring.reduce((t, p, i) => t + p[0] * ring[(i + 1) % ring.length][1] - ring[(i + 1) % ring.length][0] * p[1], 0);
  if (sum < 0) ring.reverse();
  const rows = Math.round((Q.z1 - S.edge - Q.z0) / S.d), dz = (Q.z1 - S.edge - Q.z0) / rows;
  for (let r = 0; r < rows; r++) {
    const z0 = Q.z0 + r * dz + J, z1 = Q.z0 + (r + 1) * dz - J, shift = r % 2 ? S.w / 2 : 0;
    for (let c = -6; c <= 6; c++) {
      const x0 = c * S.w - shift + J, x1 = (c + 1) * S.w - shift - J, k = (r * 7 + c * 3 + 60) % 11;
      slab(clip(x0, z0, x1, z1, [[-Q.w, Q.z0], [Q.w, Q.z0], [Q.w, Q.za], [-Q.w, Q.za]]), k);
      slab(clip(x0, z0, x1, z1, ring), k);
    }
  }
  // the mooring rings: a stud with an eye, the ring lying on the stone
  g.mat(M.iron);
  for (const s of [-1, 1]) for (const z of [Q.z1 - 1.25, Q.za - 1.2]) {
    g.push().at(s * (B.x - B.w / 2 - 0.62), S.y, z).rotY(s * 24);
    g.cyl({ r: 0.05, r2: 0.045, h: 0.05, sides: 10 });
    g.push().at(0, 0.055, 0).rotX(90).torus({ R: 0.045, r: 0.02, y: 0, segments: 12 }).pop();
    g.push().at(0, 0.028, 0.15).rotX(-7).torus({ R: 0.15, r: 0.026, y: 0, segments: 20 }).pop();
    g.pop();
  }
}

export const meta = {
  id: 'malaya-nevka-sphinxes',
  name: 'Пристань со сфинксами',
  replaces: [],
  at: { e: -971.9, n: 4289.8 },
  facing: 152.5,
  ground: 'curb',
  radius: 9.5,
  height: 3.2,
  nearTo: 70, // carved finer than a pixel further out (landmark/README.md §11)
  midTo: 330,
  clear: [
    { x: 0, z: 0, r: 2, props: ['artwork'] },
    ...[-1, 1].map((s) => ({ x: s * B.x, z: B.z1 - B.d / 2, r: 2, props: true })),
  ],
  flood: { color: '#FFF1DC', strength: 0.28, axes: true },
  studio: { detail: [B.x, 1.7, 3, 6.5, 320, 3] },
};

export const sculpts = (q) => sculptFiles(['egyptian-bridge', 'egyptian-bridge-gold-fore'], q, (name) => new URL(`./beasts/${name}.vws`, import.meta.url));

export function build(k, env) {
  const g = k.geo(env);
  const paint = k.mat(k.KIND.patina, '#2C6E52', { flood: 0.55 }), gold = k.mat(k.KIND.bronze, '#A87844', { flood: 0.55 });
  const stone = (hex, o) => k.mat(k.KIND.stone, hex, { flood: 0.2, ...o });
  const granite = stone('#A5A29C', { param: 3 }), dark = stone('#4E4C48', { flood: 0.1 });
  landing(g, {
    slab: stone('#A19D93'), slabs: [stone('#A19D93'), stone('#A6A297'), stone('#9B978E'), stone('#A39E92')], dark: stone('#57544D', { flood: 0.1 }),
    wall: stone('#97938A'), wet: stone('#55564A', { flood: 0.1 }), iron: k.mat(k.KIND.iron, '#4A332A', { flood: 0.3 }),
  });
  for (const s of [-1, 1]) {
    g.push().at(s * B.x, 0, B.z1);
    const under = g.nv;
    g.mat(granite);
    // the block of the sphinx, one stone; the wall behind it in two stones, higher and a hand further in
    g.box({ w: B.w, d: B.d, h: B.h, z: -B.d / 2, open: 'b' });
    for (let i = 0; i < 2; i++) g.box({ w: B.w, d: B.back / 2 - 0.012, h: B.h2, x: -s * B.dx, z: -B.d - 0.012 - (B.back / 2) * (i + 0.5), open: 'b' });
    if (g.near) g.mat(dark).box({ w: B.w - 2 * B.dx - 0.02, d: B.d + B.back - 0.04, h: B.h - 0.02, x: (-s * B.dx) / 2, z: -(B.d + B.back) / 2, open: 'bt' });
    ownLight(g, under);
    const from = g.nv;
    g.mat(paint);
    g.push().at(0, B.h, -B.d / 2 + 0.17);
    if (drawSculpt(g, env, 'egyptian-bridge', { far: ironFar, height: 1.6 })) {
      g.mat(gold);
      drawSculpt(g, env, 'egyptian-bridge-gold-fore', { far: goldFar, height: 1.6 });
    } else sphinx(g, { l: L, dress: gold, detail: 'medium', tail: s });
    g.pop();
    ownLight(g, from);
    g.pop();
  }
  return g;
}

export function collision(c) {
  // the platform over the water: a floor, and its wall for those who swim
  const line = outline(0, 4);
  c.floor([...line], S.y).ring(line, Q.foot, S.y - 0.02);
  for (const s of [-1, 1]) {
    c.box({ x: s * B.x, z: B.z1 - B.d / 2, w: B.w, d: B.d, y0: 0, y1: B.h });
    c.box({ x: s * B.x, z: B.z1 - B.d / 2 - 0.1, w: 0.85, d: 2.6, y0: B.h, y1: B.h + 1.6 });
    c.box({ x: s * (B.x - B.dx), z: B.z1 - B.d - B.back / 2, w: B.w, d: B.back, y0: 0, y1: B.h2 });
  }
}
