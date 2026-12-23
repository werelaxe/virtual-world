/**
 * Менажерийный (Птичий) пруд в Летнем саду: the oval pool of the bosquet «Менажерийный пруд» with the pavilion for
 * water birds on its island (rebuilt in the restoration of 2009–2012 on the found foundations of the 1720s). Dossier:
 * docs/style/landmarks.md §3.16, "Green architecture as built".
 *
 * Local frame: origin = the middle of the pool, axes as in `summer-garden.js` (+z towards the Neva, +x towards the
 * Swan Canal). The outline of the water, of the island and of the fence line [M]: ellipses 23.0 x 32.0 m (within
 * 1.3 %), 4.6 m across, 28.0 x 37.0 m.
 *
 * What the photograph shows [S: Commons, Category:Menagerie Pond in Summer Garden, "Menagerie Pond in Summer
 * Garden.jpg"]: brown still water most of a metre below the ground between upright brick walls with a flush kerb of
 * brick; round it a path of yellowish screenings; at its outer edge a brick footing with a fence of dusty-pink posts and
 * cream frames filled with a wire net one does not see from three metres; standing in the line of the fence little
 * bird houses, yellow boards with pink corner posts, two round-headed openings, a grey hipped roof and a pink chimney;
 * clay pots with greenery along the footing. On the island, an octagonal drum of brick with a slab of grey stone, the
 * pavilion: eight square dusty-pink posts, a balustrade of cream turned balusters eight to a bay, a cream and pink
 * cornice, a bell-shaped roof of dark grey sheet iron, three seams to a side, an open lantern with diamond lattice
 * between scrolled brackets, a small roof of the same shape and a gilded duck on a baluster.
 * Heights read off the photograph against the 4.76 m of the drum [E ±10 %]: water 0.82 below the kerb, posts 3.1, eaves
 * 3.6, roof 1.68, lantern 1.1, small roof 0.55, duck 0.6. Where the four houses stand: three are in the picture, the
 * places on the diagonals are an estimate. The way in: the mapped path of the bosquet ends at the fence [M].
 *
 * The water itself is drawn by the vegetation system from the plan of the garden (`plan.js` `POND`,
 * src/world/vegetation/pond.js), which gives it its own level and its mirror; the model builds what stands round it.
 */

import { POND } from './summer-garden/plan.js';

const { A, B, island: ISLAND } = POND; // half axes of the water, radius of the island to its corners
const FA = 14.0, FB = 18.5; // of the fence line
const WATER = POND.y - 0.15; // the level of the water, local (the ground is at 0.15)
const BED = WATER - 0.62;
const KERB = 0.07, PATH_Y = 0.045;
const GATE = 114.5, GATE_W = 2.0; // where the path comes in: degrees from +z towards +x (ellipse parameter), width
const HOUSES = [45, 135, 225, 315];
const HOUSE_W = 1.5, HOUSE_D = 1.15;
const POTS = [122, 287]; // the days of the year between which the pots stand out

/** The mapped line of the fence: the generic iron fence of the barriers system goes. */
const FENCE_LINE = [
  [0.52, -18.5], [-2.41, -18.18], [-5.18, -17.1], [-7.66, -15.34], [-9.81, -13.03], [-11.53, -10.28], [-12.81, -7.18], [-13.63, -3.82],
  [-13.97, -0.36], [-13.82, 3.13], [-13.17, 6.52], [-12.05, 9.68], [-10.46, 12.52], [-8.45, 14.94], [-6.07, 16.83], [-3.35, 18.06],
  [-0.45, 18.53], [2.47, 18.22], [5.23, 17.12], [7.73, 15.37], [9.86, 13.06], [11.59, 10.3], [12.87, 7.19], [13.7, 3.85],
  [14.04, 0.38], [13.88, -3.11], [13.23, -6.48], [12.11, -9.66], [10.53, -12.51], [8.53, -14.93], [6.13, -16.8], [3.41, -18.03],
];

export const meta = {
  id: 'summer-garden-menagerie',
  name: 'Менажерийный пруд',
  replaces: [311015902], // the foundations of the pavilion: the data gives them a flat roof 3.1 m over the water
  at: { e: 1057.29, n: 845.68 },
  facing: 335.71,
  ground: 'curb',
  radius: 19.5,
  height: 8.2,
  clear: FENCE_LINE.map(([x, z]) => ({ x, z, r: 0.6, props: false, barriers: true })),
  seasons: POTS,
  flood: { color: '#FFE2B8', strength: 0.55 },
  studio: { detail: [0, 3.2, 0, 11, 24, 6] },
};

const DEG = Math.PI / 180;
/** `n` points of an ellipse, from +z towards +x (the way of `sweep` paths: the outside is outside). */
const ellipse = (a, b, n) => Array.from({ length: n }, (_, i) => [a * Math.sin((i / n) * 2 * Math.PI), b * Math.cos((i / n) * 2 * Math.PI)]);
/** The corners of an octagon with one of them at the front. */
const octagon = (r) => Array.from({ length: 8 }, (_, i) => [r * Math.sin(i * 45 * DEG), r * Math.cos(i * 45 * DEG)]);

/** The fence by its stations: posts and houses in order round the pool, with the runs of fence between them. */
function fencePlan() {
  const N = 1440;
  const s = [0];
  const at = (t) => [FA * Math.sin(t), FB * Math.cos(t)];
  for (let i = 1; i <= N; i++) {
    const p = at(((i - 1) / N) * 2 * Math.PI), q = at((i / N) * 2 * Math.PI);
    s.push(s[i - 1] + Math.hypot(q[0] - p[0], q[1] - p[1]));
  }
  const len = s[N];
  const sOf = (deg) => {
    const f = (deg / 360) * N, i = Math.min(N - 1, Math.floor(f));
    return s[i] + (s[i + 1] - s[i]) * (f - i);
  };
  const point = (v) => {
    let w = ((v % len) + len) % len, lo = 0, hi = N;
    while (hi - lo > 1) {
      const m = (lo + hi) >> 1;
      if (s[m] <= w) lo = m;
      else hi = m;
    }
    const t = ((lo + (w - s[lo]) / (s[hi] - s[lo])) / N) * 2 * Math.PI;
    const [x, z] = at(t);
    // the outward normal of an ellipse
    const nx = Math.sin(t) / FA, nz = Math.cos(t) / FB, l = Math.hypot(nx, nz);
    return { x, z, deg: Math.atan2(nx / l, nz / l) / DEG };
  };
  const s0 = sOf(GATE) + GATE_W / 2, s1 = sOf(GATE) - GATE_W / 2 + len;
  const houses = HOUSES.map((d) => (sOf(d) < s0 ? sOf(d) + len : sOf(d))).sort((a, b) => a - b);
  const posts = [], bays = [];
  // between two fixed places equal bays of about 2.9 m, a post at every joint
  const run = (a, b, postA, postB) => {
    const n = Math.max(1, Math.round((b - a) / 2.9));
    for (let i = 0; i <= n; i++) {
      const v = a + ((b - a) * i) / n;
      if ((i > 0 || postA) && (i < n || postB)) posts.push(point(v));
      if (i < n) bays.push([point(v), point(a + ((b - a) * (i + 1)) / n)]);
    }
  };
  let from = s0, first = true;
  for (const h of houses) {
    run(from, h - HOUSE_W / 2, first, false);
    from = h + HOUSE_W / 2;
    first = false;
  }
  run(from, s1, first, true);
  return { posts, bays, houses: houses.map((h) => point(h)) };
}

function mats(k) {
  const K = k.KIND, P = k.PATTERN;
  return {
    brick: k.mat(K.brick, '#8E584C', { pattern: P.brick, param: 38 }),
    kerb: k.mat(K.brick, '#96604F', { pattern: P.planks, param: 8 }),
    path: k.mat(K.porous, '#AE9068'),
    slab: k.mat(K.stone, '#A9A6A0'),
    pink: k.mat(K.flat, '#A8766C'),
    pinkDark: k.mat(K.flat, '#925F56'),
    cream: k.mat(K.flat, '#D8C497'),
    yellow: k.mat(K.plaster, '#D6AC63', { pattern: P.planks, param: 12 }),
    roof: k.mat(K.roof, '#60656D'),
    seam: k.mat(K.roof, '#4C5058'),
    dark: k.mat(K.flat, '#1D1A17'),
    gold: k.M.gold,
    clay: k.mat(K.flat, '#8A4430'),
  };
}

export function build(k, env) {
  const g = k.geo(env);
  const m = mats(k);
  g.flood(0.6);
  basin(k, g, m);
  if (!g.far) surround(k, g, m, env);
  g.flood(1);
  pavilion(k, g, m);
  return g;
}

/** The brick walls of the pool with their flush kerb, the path round it. */
function basin(k, g, m) {
  const path = ellipse(A, B, g.seg(64, 32, 20));
  g.mat(m.brick);
  // the wall stands a hand inside the edge of the ground, which hides behind it
  g.sweep({ path, closed: true, crease: 20, profile: [[-0.22, KERB - 0.07], [-0.22, BED - 0.1]] });
  if (g.far) {
    g.sweep({ path, closed: true, profile: [[0.34, -0.05], [0.34, KERB], [-0.24, KERB], [-0.24, KERB - 0.08]] });
    return;
  }
  // the kerb: bricks on edge across the wall, a finger over the water side
  g.mat(m.kerb);
  g.sweep({ path, closed: true, crease: 20, profile: [[0.34, -0.05], [0.34, KERB], [-0.25, KERB], [-0.26, KERB - 0.012], [-0.26, KERB - 0.07], [-0.22, KERB - 0.075]] });
  g.mat(m.path);
  g.sweep({ path, closed: true, profile: [[2.42, PATH_Y], [0.33, PATH_Y]] });
}

/** The fence with its footing, the bird houses, the pots. */
function surround(k, g, m, env) {
  const plan = fencePlan();
  const post = g.part((p) => {
    p.mat(m.pink);
    p.box({ w: 0.17, h: 1.02, d: 0.17, y: 0.05, open: 'b' });
    p.mat(m.pinkDark);
    p.box({ w: 0.27, h: 0.035, d: 0.27, y: 1.07 });
    if (p.near) p.box({ w: 0.21, h: 0.03, d: 0.21, y: 1.04 });
  });
  for (const q of plan.posts) g.put(post, q.x, FOOTING, q.z, q.deg);
  for (const [a, b] of plan.bays) {
    const dx = b.x - a.x, dz = b.z - a.z, l = Math.hypot(dx, dz);
    g.push().at((a.x + b.x) / 2, 0, (a.z + b.z) / 2).rotY(Math.atan2(-dz, dx) / DEG);
    g.mat(m.brick);
    g.box({ w: l + 0.1, h: FOOTING, d: 0.3, open: 'b' });
    g.mat(m.cream);
    // the frame of the net: a rail above and below, a stile at each post; a dark strip caps the upper rail
    g.box({ w: l, h: 0.085, d: 0.075, y: FOOTING + 0.93 });
    g.box({ w: l, h: 0.075, d: 0.075, y: FOOTING + 0.06 });
    if (g.near) {
      for (const sx of [-1, 1]) g.box({ w: 0.06, h: 0.8, d: 0.07, x: sx * (l / 2 - 0.12), y: FOOTING + 0.135, open: 'tb' });
      g.mat(m.pinkDark);
      g.box({ w: l - 0.1, h: 0.025, d: 0.11, y: FOOTING + 1.015 });
    }
    g.pop();
  }
  const house = birdHouse(k, g, m);
  for (const q of plan.houses) g.put(house, q.x, 0, q.z, q.deg + 180);
  const day = env && env.dayOfYear;
  if (g.near && !(day !== undefined && (day < POTS[0] || day > POTS[1]))) {
    const pots = [0, 1, 2].map((i) => clayPot(k, g, m, i));
    let i = 0;
    for (const [a, b] of plan.bays) {
      i++;
      if (i % 5 === 3) continue;
      // beside the post, on the path at the foot of the footing
      const t = 0.24, deg = a.deg;
      const x = a.x + (b.x - a.x) * t - Math.sin(deg * DEG) * 0.42, z = a.z + (b.z - a.z) * t - Math.cos(deg * DEG) * 0.42;
      g.put(pots[i % 3], x, PATH_Y, z, i * 137, 0.92 + 0.05 * (i % 4));
    }
  }
}
const FOOTING = 0.22;

/** A bird house facing +z (the water). */
function birdHouse(k, g, m) {
  const W = HOUSE_W, D = HOUSE_D, H = 1.32, y0 = FOOTING;
  return g.part((p) => {
    p.mat(m.brick);
    p.box({ w: W + 0.1, h: y0, d: D + 0.1, open: 'b' });
    p.mat(m.yellow);
    const holes = [-0.27, 0.27].map((x) => ({ x, y: y0 + 0.12, w: 0.34, h: 0.82, head: 'round' }));
    if (p.near) {
      p.push().at(0, 0, D / 2);
      p.wallOpenings({ x0: -W / 2, y0, w: W, h: H, holes, depth: 0.1 });
      p.pop();
      p.box({ w: W, h: H, d: D, y: y0, open: 'ftb' });
      p.mat(m.dark);
      p.box({ w: W - 0.1, h: H - 0.1, d: 0.02, y: y0, z: D / 2 - 0.12, open: 'klrtb' });
      p.mat(m.pink);
      for (const h of holes) {
        // a flat band round the opening, on small imposts
        const r = h.w / 2, ys = h.y + h.h - r;
        const arc = (q) => Array.from({ length: 9 }, (_, i) => [h.x + (r + q) * Math.cos((i / 8) * Math.PI), ys + (r + q) * Math.sin((i / 8) * Math.PI)]);
        p.extrude({ pts: [...arc(0.055), ...arc(0).reverse()], z0: D / 2, z1: D / 2 + 0.02, back: false });
        for (const sx of [-1, 1]) {
          p.box({ w: 0.055, h: ys - h.y, d: 0.02, x: h.x + sx * (r + 0.0275), y: h.y, z: D / 2 + 0.01, open: 'k' });
          p.box({ w: 0.085, h: 0.04, d: 0.035, x: h.x + sx * (r + 0.03), y: ys - 0.02, z: D / 2 + 0.017, open: 'k' });
        }
      }
      p.box({ w: 0.98, h: 0.05, d: 0.06, y: y0 + 0.07, z: D / 2 + 0.03 });
    } else {
      p.box({ w: W, h: H, d: D, y: y0, open: 'tb' });
      p.mat(m.dark);
      for (const h of holes) p.box({ w: h.w, h: h.h, d: 0.01, x: h.x, y: h.y, z: D / 2 + 0.005, open: 'klrtb' });
      p.mat(m.pink);
    }
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) p.box({ w: 0.12, h: H, d: 0.12, x: sx * (W / 2 - 0.045), y: y0, z: sz * (D / 2 - 0.045), open: 'tb' });
    p.box({ w: W + 0.1, h: 0.07, d: D + 0.1, y: y0 + H - 0.07 });
    p.mat(m.roof);
    p.wedge({ w: W + 0.36, h: 0.5, d: D + 0.36, y: y0 + H, hip: 0.62 });
    p.box({ w: W + 0.36, h: 0.03, d: D + 0.36, y: y0 + H - 0.03 });
    p.mat(m.pink);
    p.box({ w: 0.24, h: 0.26, d: 0.2, y: y0 + H + 0.36, open: 'b' });
    p.mat(m.roof);
    p.box({ w: 0.34, h: 0.04, d: 0.3, y: y0 + H + 0.62 });
  });
}

/** A clay pot with a leafy plant: arching stems with pairs of leaves. */
function clayPot(k, g, m, seed) {
  const greens = ['#3C6232', '#4B743A', '#33552F'];
  return g.part((p) => {
    p.mat(m.clay);
    p.lathe({ profile: [[0.12, 0], [0.165, 0.24], [0.185, 0.24], [0.19, 0.3], [0.165, 0.3], [0.15, 0.26], [0, 0.26]], segments: p.seg(12, 8) });
    let h = seed * 7919 + 13;
    const rnd = () => {
      h = (Math.imul(h, 1103515245) + 12345) & 0x7fffffff;
      return h / 0x7fffffff;
    };
    for (let i = 0; i < 24; i++) {
      p.mat(k.mat(k.KIND.flat, greens[i % 3]));
      const a = i * 2.4 + rnd() * 0.5, lean = 0.06 + 0.42 * Math.sqrt((i + 0.5) / 24) * (0.8 + 0.3 * rnd()), up = 0.62 - lean * 0.75 + rnd() * 0.12;
      for (let j = 1; j <= 4; j++) {
        const t = j / 4, r = 0.03 + lean * t * (0.6 + 0.4 * t), y = 0.26 + up * t * (1.35 - 0.35 * t);
        const l = 0.13 + 0.06 * rnd(), w = 0.04 + 0.022 * rnd(), b = a + (j % 2 ? 1 : -1) * (0.5 + 0.5 * rnd());
        const x = Math.sin(a) * r, z = Math.cos(a) * r, dx = Math.sin(b), dz = Math.cos(b), dip = 0.03 - 0.07 * rnd();
        const P0 = [x, y, z], P1 = [x + dx * l * 0.5 + dz * w, y + 0.02, z + dz * l * 0.5 - dx * w];
        const P2 = [x + dx * l, y + dip, z + dz * l], P3 = [x + dx * l * 0.5 - dz * w, y + 0.02, z + dz * l * 0.5 + dx * w];
        p.quad(P0, P3, P2, P1);
        p.quad(P0, P1, P2, P3);
      }
    }
  });
}

/** The island and the pavilion on it. */
function pavilion(k, g, m) {
  const R = 1.93; // the posts, middle, on the corners
  // solids with eight sides, a corner at the front like the island
  const oct = (profile, o = {}) => g.push().rotY(22.5).lathe({ profile, sides: 8, ...o }).pop();
  g.mat(m.brick);
  // wide enough to hold the round island of the map, whose ground would look out of the faces of a smaller one
  oct([[ISLAND, BED - 0.1], [ISLAND, KERB - 0.06]]);
  g.mat(m.slab);
  oct([[ISLAND, KERB - 0.06], [ISLAND + 0.07, KERB - 0.05], [ISLAND + 0.07, KERB + 0.02], [0, KERB + 0.02]]);
  const y0 = KERB + 0.02, H = 3.1, yE = y0 + H;
  const corner = (i) => {
    const a = i * 45;
    return [R * Math.sin(a * DEG), R * Math.cos(a * DEG), a];
  };
  const post = g.part((p) => {
    p.mat(m.pink);
    p.box({ w: 0.25, h: H, d: 0.25, open: 'tb' });
    if (p.far) return;
    p.box({ w: 0.36, h: 0.07, d: 0.36 });
    p.box({ w: 0.31, h: 0.05, d: 0.31, y: 0.07 });
    p.box({ w: 0.29, h: 0.035, d: 0.29, y: H - 0.24 });
    p.box({ w: 0.33, h: 0.06, d: 0.33, y: H - 0.12 });
    p.box({ w: 0.39, h: 0.06, d: 0.39, y: H - 0.06 });
  });
  for (let i = 0; i < 8; i++) {
    const [x, z, a] = corner(i);
    g.put(post, x, y0, z, a);
  }
  /* the balustrade: cream balusters between pink rails, open towards the bay the keeper lands at */
  const bay = 2 * R * Math.sin(22.5 * DEG), ap = R * Math.cos(22.5 * DEG);
  const clear = bay - 0.25;
  const bal = g.part((p) => {
    p.mat(m.cream);
    p.box({ w: 0.075, h: 0.05, d: 0.075, open: 'b' });
    p.lathe({ profile: [[0.034, 0.05], [0.042, 0.075], [0.026, 0.1], [0.022, 0.12], [0.044, 0.17], [0.05, 0.215], [0.04, 0.27], [0.026, 0.33], [0.021, 0.42], [0.024, 0.5], [0.034, 0.53], [0.042, 0.565], [0.034, 0.6]], segments: p.seg(10, 6), crease: 50 });
    p.box({ w: 0.07, h: 0.05, d: 0.07, y: 0.6, open: 't' });
  });
  for (let i = 0; i < 8; i++) {
    g.push().rotY(i * 45 + 22.5).at(0, y0, ap);
    g.mat(m.pink);
    g.box({ w: clear, h: 0.1, d: 0.13, y: 0.14 });
    g.box({ w: clear, h: 0.09, d: 0.15, y: 0.89 });
    if (g.near) {
      g.box({ w: clear, h: 0.025, d: 0.19, y: 0.98 });
      for (let j = 0; j < 8; j++) g.put(bal, -clear / 2 + ((j + 0.5) * clear) / 8, 0.24, 0);
    } else {
      g.mat(k.withPattern(m.cream, 'dentils', 15));
      g.box({ w: clear, h: 0.65, d: 0.05, y: 0.24, open: 'tb' });
    }
    g.pop();
  }
  /* the cornice: a cream beam, a cream step, a pink cove under the eaves; the ceiling */
  g.mat(m.cream);
  oct([[0, yE + 0.02], [1.7, yE + 0.02]].reverse());
  oct([[1.74, yE + 0.02], [1.74, yE], [2.08, yE], [2.08, yE + 0.13], [2.12, yE + 0.14], [2.12, yE + 0.21], [2.16, yE + 0.22]]);
  g.mat(m.pinkDark);
  oct([[2.16, yE + 0.22], [2.2, yE + 0.24], [2.27, yE + 0.32], [2.33, yE + 0.35], [2.33, yE + 0.39]]);
  /* the bell of the roof: read off the photograph every half metre */
  const yR = yE + 0.4;
  const bell = [[2.42, 0], [2.42, 0.025], [2.12, 0.09], [1.86, 0.2], [1.63, 0.42], [1.5, 0.62], [1.4, 0.82], [1.27, 1.04], [1.12, 1.22], [0.92, 1.42], [0.76, 1.55], [0.6, 1.65], [0.5, 1.69]].map(([r, y]) => [r, yR + y]);
  g.flood(0.55);
  g.mat(m.roof);
  g.mat(m.roof);
  oct([[2.33, yE + 0.39], [2.42, yR]]);
  oct(g.far ? bell.filter((_, i) => i % 2 === 1 || i === 0 || i === bell.length - 1) : bell, { crease: 40 });
  if (g.near) {
    // standing seams: one on every edge, two on every side
    g.mat(m.seam);
    for (let i = 0; i < 24; i++) {
      const edge = i % 3 === 0, a = i * 15;
      // a side's middle parts lie nearer the axis than its edges
      const off = (((a % 45) + 45) % 45) - 22.5, k0 = edge ? 1 : Math.cos(22.5 * DEG) / Math.cos(off * DEG);
      // the two seams of a side run up to the lantern closing in on each other
      const pts = bell.slice(1).map(([r, y]) => [r * k0 * Math.sin(a * DEG), y + 0.008, r * k0 * Math.cos(a * DEG)]);
      g.tube({ path: pts, r: edge ? 0.018 : 0.014, segments: 4 });
    }
  }
  g.flood(1);
  lantern(k, g, m, yR + 1.69, oct);
}

/** The lantern: eight arched lattices between scrolled brackets, the small bell roof, the gilded duck. */
function lantern(k, g, m, y, oct) {
  const h = 1.08, r = 0.47;
  g.mat(m.pinkDark);
  oct([[0.68, y - 0.06], [0.68, y + 0.03], [0.56, y + 0.09], [0.56, y + 0.12]]);
  g.mat(m.pink);
  const ap = r * Math.cos(22.5 * DEG), w = 2 * r * Math.sin(22.5 * DEG);
  if (g.near) {
    const pane = g.part((p) => {
      p.mat(m.pink);
      p.wallOpenings({ x0: -w / 2, y0: 0, w, h: h - 0.1, holes: [{ x: 0, y: 0.1, w: 0.2, h: 0.74, head: 'round' }], depth: 0.035, segments: 6 });
      // the lattice: diamonds of thin laths, clipped to the opening
      p.mat(m.cream);
      const lath = 0.011;
      for (const s of [-1, 1]) {
        for (let q = -2; q < 9; q++) {
          // a lath through (0, y) at 55 degrees
          const yc = 0.1 + q * 0.105, t = Math.tan(52 * DEG);
          let x0 = -0.1, x1 = 0.1;
          const lo = 0.1, hi = 0.78;
          const X = (yy) => (s * (yy - yc)) / t;
          x0 = Math.max(x0, Math.min(X(lo), X(hi)));
          x1 = Math.min(x1, Math.max(X(lo), X(hi)));
          if (x1 - x0 < 0.03) continue;
          const Y = (x) => yc + s * x * t;
          p.tube({ path: [[x0, Y(x0), -0.015 - 0.008 * s], [x1, Y(x1), -0.015 - 0.008 * s]], r: lath * 0.62, segments: 3 });
        }
      }
    });
    for (let i = 0; i < 8; i++) {
      g.push().rotY(i * 45 + 22.5);
      g.put(pane, 0, y + 0.1, ap);
      g.pop();
    }
    // the brackets on the corners: a volute standing on the roof, sweeping up to the cornice, a gilded leaf on it
    const bracket = g.part((p) => {
      p.mat(m.pink);
      const back = [[0.42, 0.02], [0.42, h - 0.04]];
      const front = [[0.5, h - 0.04], [0.515, 0.86], [0.5, 0.72], [0.51, 0.58], [0.54, 0.44], [0.6, 0.33], [0.66, 0.24], [0.68, 0.14], [0.65, 0.05], [0.58, 0.02]];
      p.push().rotY(-90);
      // the profile lies in the radial plane: x = outwards
      p.extrude({ pts: [...back, ...front], z0: -0.045, z1: 0.045 });
      for (const sz of [-1, 1]) {
        p.push().at(0.585, 0.14, sz * 0.045).rotX(sz * 90);
        p.lathe({ profile: [[0.075, 0], [0.075, 0.012], [0.05, 0.018], [0.05, 0.004], [0.022, 0.004], [0.022, 0.02], [0, 0.024]], segments: 12, crease: 20 });
        p.pop();
      }
      p.mat(m.gold);
      p.push().at(0.585, 0.37, 0).rotZ(38);
      p.ball({ rx: 0.03, ry: 0.085, rz: 0.03, segments: 6, rings: 5 });
      p.pop();
      p.pop();
    });
    for (let i = 0; i < 8; i++) g.put(bracket, 0, y + 0.02, 0, i * 45);
  } else {
    oct([[r + 0.14, y + 0.05], [r + 0.02, y + 0.4], [r + 0.02, y + h]]);
  }
  const yT = y + h;
  g.mat(m.pinkDark);
  oct([[0.45, yT - 0.05], [0.53, yT - 0.03], [0.58, yT + 0.02], [0.6, yT + 0.05]]);
  g.flood(0.55);
  g.mat(m.roof);
  oct([[0.6, yT + 0.05], [0.65, yT + 0.06], [0.65, yT + 0.08], [0.52, yT + 0.13], [0.42, yT + 0.24], [0.35, yT + 0.36], [0.24, yT + 0.48], [0.1, yT + 0.55], [0.05, yT + 0.56]], { crease: 40 });
  g.flood(1.2);
  g.mat(m.gold);
  const yf = yT + 0.55;
  if (g.far) {
    g.lathe({ profile: [[0.06, yf], [0.04, yf + 0.2], [0.12, yf + 0.36], [0, yf + 0.52]], sides: 4 });
    return;
  }
  g.lathe({ profile: [[0.085, yf], [0.085, yf + 0.02], [0.05, yf + 0.05], [0.038, yf + 0.1], [0.055, yf + 0.13], [0.03, yf + 0.15], [0.026, yf + 0.17], [0.055, yf + 0.2], [0.065, yf + 0.225], [0.05, yf + 0.25], [0.022, yf + 0.27], [0.018, yf + 0.32]], segments: g.seg(12, 6) });
  duck(k, g, yf + 0.37);
}

/** A gilded duck about 0.34 m long, looking along +x, its feet at `y` − 0.05. */
function duck(k, g, y) {
  g.push().at(0.0, y, 0).rotY(-150);
  const ring = (z, cy, rx, ry, n = 10) => Array.from({ length: n }, (_, i) => {
    const a = -(i / n) * 2 * Math.PI;
    return [rx * Math.sin(a), cy + ry * Math.cos(a), z];
  });
  const n = g.seg(12, 6);
  // the body with its tail turned up, the neck bent over the breast, the head with a flat bill
  g.loft({ rings: [ring(-0.2, 0.105, 0.012, 0.004, n), ring(-0.17, 0.085, 0.035, 0.014, n), ring(-0.12, 0.055, 0.055, 0.036, n), ring(-0.05, 0.035, 0.074, 0.062, n), ring(0.02, 0.03, 0.076, 0.07, n), ring(0.075, 0.038, 0.06, 0.062, n), ring(0.108, 0.058, 0.03, 0.036, n), ring(0.118, 0.066, 0.004, 0.006, n)], smooth: true });
  g.tube({ path: [[0, 0.06, 0.07], [0, 0.11, 0.105], [0, 0.155, 0.1], [0, 0.18, 0.088]], radii: [0.042, 0.03, 0.024, 0.022], segments: n });
  g.ball({ rx: 0.033, ry: 0.034, rz: 0.045, y: 0.195, z: 0.1, segments: n, rings: 6 });
  g.ball({ rx: 0.018, ry: 0.007, rz: 0.03, y: 0.187, z: 0.155, segments: 8, rings: 4 });
  // the folded wings, their tips crossed over the tail
  for (const sx of [-1, 1]) {
    g.push().at(sx * 0.06, 0.065, -0.035).rotX(-8).rotY(sx * -9);
    g.ball({ rx: 0.022, ry: 0.045, rz: 0.115, segments: 8, rings: 6 });
    g.pop();
  }
  g.cyl({ r: 0.03, r2: 0.02, h: 0.05, y: -0.07, segments: 6 });
  g.pop();
}

export function collision(c) {
  const N = 32;
  // the pool keeps a walker out at its kerb; whoever drops in stands in shallow water and can walk up its side
  const rim = ellipse(A - 0.1, B - 0.1, N), foot = ellipse(A - 2.2, B - 2.2, N);
  c.floor(ellipse(A, B, N), BED);
  for (let i = 0; i < N; i++) {
    const j = (i + 1) % N;
    c.wall(rim[i], rim[j], BED, 0.95);
    c.ramp([foot[i][0], BED, foot[i][1]], [foot[j][0], BED, foot[j][1]], [rim[j][0], KERB, rim[j][1]], [rim[i][0], KERB, rim[i][1]]);
  }
  // the island and its pavilion
  c.ring(octagon(ISLAND), BED, KERB + 0.02);
  c.floor(octagon(ISLAND + 0.07), KERB + 0.02);
  c.ring(octagon(1.98), KERB, 1.1);
  c.ring(octagon(1.86), KERB, 1.1, { inside: true });
  c.cylinder({ x: 0, z: 0, r: 2.3, n: 8, y0: 3.2, y1: 4.1 });
  c.cylinder({ x: 0, z: 0, r: 1.2, n: 8, y0: 4.1, y1: 5.6 });
  const plan = fencePlan();
  for (const [a, b] of plan.bays) {
    const dx = b.x - a.x, dz = b.z - a.z;
    c.box({ x: (a.x + b.x) / 2, z: (a.z + b.z) / 2, w: Math.hypot(dx, dz) + 0.1, d: 0.24, deg: Math.atan2(-dz, dx) / DEG, y0: 0, y1: FOOTING + 1.05 });
  }
  for (const q of plan.houses) c.box({ x: q.x, z: q.z, w: HOUSE_W, d: HOUSE_D, deg: q.deg, y0: 0, y1: 1.6 });
}
