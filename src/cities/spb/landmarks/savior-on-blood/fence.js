/**
 * The railing of the Mikhailovsky Garden towards the Savior on Blood (A. A. Parland, 1903-1907; forged at the works of
 * K. Winkler): a half circle round the east end of the church. Round posts faced with pale glazed brick on a plinth of
 * dark granite, between them forged panels of large scrolls with flowers; on the axis of the church a gate between
 * two square pylons.
 *
 * Two landmarks of their own, not a part of the church (`../mikhailovsky-garden-railing.js`: the run south of the gate;
 * `../mikhailovsky-garden-railing-north.js`: the gate and the run north of it), each with the levels of a railing: its
 * own sphere decides what is shown, so the scrolls stay fine while the walker stands before them, whichever way the
 * church lies, and beyond `farTo` nothing of it is drawn (no draw call for a railing 400 m away).
 *
 * The line is the mapped fence of the garden (OSM, `k: 'fence'` in the baked tiles), which the `meta.clear` of the two
 * halves removes point by point. Sizes are estimates [E] from photographs of 1977-1994 (PastVu 1561469, 2466617, 2143046:
 * looked at, not shipped): plinth 0.9 m, posts 0.8 m across and 3.6 m to the top of their caps, a span of about 4 m,
 * panels about 2 m high. The colour of the brick is read from the 1990 photograph [E]. The scrolls are drawn by code
 * and only resemble the real pattern: big spirals with a flower in each, not the true drawing of every panel.
 *
 * Near: every scroll as a flat ribbon. Mid: posts, plinth and the big scrolls in a few pieces. Far: plinth and posts as
 * plain prisms.
 */

const DEG = Math.PI / 180;

/** Planar metres (east, north) of the mapped line, south end first; the church's anchor and facing as in its meta. */
const AT = [730.4, 114.44], FACING = 282, C0 = [729.93, 113.55];
const LINE = [
  [-3.24, -44.43], [1.97, -45.45], [10.44, -45.96], [19.37, -44.63], [20.07, -44.35], [27.48, -41.33], [34.71, -36.86],
  [42.33, -30.23], [48.14, -21.78], [50.83, -15.81], [52.19, -9.4], [52.35, -3.73], [51.29, 5.94], [48.32, 14.91],
  [43.67, 22.75], [38.28, 30.06], [31.56, 36.17], [23.78, 40.87], [20.07, 41.87],
];
const GATE = 10; // index of the point of the mapped gate
const TH = Math.PI - FACING * DEG, COS = Math.cos(TH), SIN = Math.sin(TH);

/** The line in the metres `[x, z]` of the church's frame (its anchor and facing). */
export const FENCE = LINE.map(([x, y]) => {
  const dX = C0[0] + x - AT[0], dZ = -(C0[1] + y - AT[1]);
  return [dX * COS - dZ * SIN, dX * SIN + dZ * COS];
});

const SPAN = 4.0, PLINTH = 0.9, GATE_W = 3.4;


/** The two runs of the fence (before and after the gate) as posts at equal steps: `[[x, z], ...]` each. */
function runs() {
  const cut = (pts) => {
    const len = [0];
    for (let i = 1; i < pts.length; i++) len.push(len[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]));
    const total = len[len.length - 1], n = Math.max(1, Math.round(total / SPAN));
    const out = [];
    for (let s = 0, j = 1; s <= n; s++) {
      const d = (total * s) / n;
      while (j < pts.length - 1 && len[j] < d) j++;
      const t = (d - len[j - 1]) / (len[j] - len[j - 1] || 1);
      out.push([pts[j - 1][0] + (pts[j][0] - pts[j - 1][0]) * t, pts[j - 1][1] + (pts[j][1] - pts[j - 1][1]) * t]);
    }
    return out;
  };
  // the gate stands on its mapped point, across the line there
  const g = FENCE[GATE], a = FENCE[GATE - 1], b = FENCE[GATE + 1];
  const dx = b[0] - a[0], dz = b[1] - a[1], l = Math.hypot(dx, dz), ux = dx / l, uz = dz / l, h = GATE_W / 2 + 0.55;
  const g0 = [g[0] - ux * h, g[1] - uz * h], g1 = [g[0] + ux * h, g[1] + uz * h];
  return { south: cut(FENCE.slice(0, GATE).concat([g0])), north: cut([g1].concat(FENCE.slice(GATE + 1))), g0, g1, ux, uz };
}

/**
 * One half as a model of its own: its posts and the mapped points it stands on in its own metres (the frame of the
 * church moved to the middle of the half), its anchor in planar metres, its radius.
 * @param {boolean} north the gate and the run north of it; else the run south of the gate
 */
function half(north) {
  const R = runs();
  const posts = north ? R.north : R.south;
  const mapped = north ? FENCE.slice(GATE) : FENCE.slice(0, GATE);
  const ends = north ? posts.concat([R.g0]) : posts;
  let x0 = Infinity, x1 = -Infinity, z0 = Infinity, z1 = -Infinity;
  for (const [x, z] of ends) {
    x0 = Math.min(x0, x), x1 = Math.max(x1, x), z0 = Math.min(z0, z), z1 = Math.max(z1, z);
  }
  const ox = Math.round((x0 + x1) * 50) / 100, oz = Math.round((z0 + z1) * 50) / 100;
  const L = ([x, z]) => [x - ox, z - oz];
  let radius = 0;
  for (const [x, z] of ends) radius = Math.max(radius, Math.hypot(x - ox, z - oz));
  return {
    north,
    posts: posts.map(L),
    mapped: mapped.map(L),
    gate: north ? { g0: L(R.g0), g1: L(R.g1), ux: R.ux, uz: R.uz, at: L(FENCE[GATE]) } : null,
    // the anchor: the church's frame turned back (see FENCE)
    at: { e: AT[0] + ox * COS + oz * SIN, n: AT[1] + ox * SIN - oz * COS },
    radius: Math.ceil(radius + 1.5),
  };
}

/**
 * The meta of a half. `nearTo`, `midTo`, `farTo` [E]: the ribbons of the scrolls are 5 to 7 cm wide, a pixel at 50 m on a
 * screen of 1080 lines, so the fine level ends some 80 m from the nearest panel; the big scrolls of the mid level are
 * read to about 250 m; beyond 450 m the railing is under 6 pixels tall and is not drawn.
 * @param {string} id @param {boolean} north
 */
export function metaOf(id, north) {
  const h = half(north);
  const clear = h.mapped.map(([x, z]) => ({ x, z, r: 1.0, barriers: ['fence'] }));
  if (north) clear.push({ x: h.gate.at[0], z: h.gate.at[1], r: 3, props: ['gate'], barriers: false });
  return {
    id,
    name: 'Ограда Михайловского сада',
    replaces: [],
    at: h.at,
    facing: FACING,
    ground: 'curb',
    radius: h.radius,
    height: north ? 5.1 : 3.7,
    nearTo: 120,
    midTo: 260,
    farTo: 450,
    clear,
    flood: { color: '#FFE6C4', strength: 0.3, axes: true }, // no floodlight of its own: what the lamps of the garden lend it [E]
    studio: { detail: [h.posts[4][0], 1.6, h.posts[4][1], 6, 30, 8] },
  };
}

/** A flat ribbon along `pts` (`[x, y]` in the plane z = 0), seen from both sides. */
function ribbon(p, pts, w) {
  for (let i = 0; i < pts.length - 1; i++) {
    const a = pts[i], b = pts[i + 1];
    const dx = b[0] - a[0], dy = b[1] - a[1], l = Math.hypot(dx, dy) || 1, nx = (-dy / l) * w * 0.5, ny = (dx / l) * w * 0.5;
    const q = [[a[0] - nx, a[1] - ny, 0], [b[0] - nx, b[1] - ny, 0], [b[0] + nx, b[1] + ny, 0], [a[0] + nx, a[1] + ny, 0]];
    p.quad(q[0], q[1], q[2], q[3]);
    p.quad(q[3], q[2], q[1], q[0]);
  }
}

/** A spiral scroll: from radius `r` inwards to a quarter of it over `turns`, starting at angle `a0` (degrees). */
function scroll(cx, cy, r, a0, turns, dir, n) {
  const pts = [];
  for (let i = 0; i <= n; i++) {
    const t = i / n, a = (a0 + dir * 360 * turns * t) * DEG, rr = r * (1 - 0.75 * t);
    pts.push([cx + rr * Math.cos(a), cy + rr * Math.sin(a)]);
  }
  return pts;
}

/** A flower of eight petals, flat, seen from both sides (at mid distance a lozenge). */
function flower(p, cx, cy, r) {
  if (!p.near) {
    const q = [[cx - r, cy, 0], [cx, cy - r, 0], [cx + r, cy, 0], [cx, cy + r, 0]];
    p.quad(q[0], q[1], q[2], q[3]);
    p.quad(q[3], q[2], q[1], q[0]);
    return;
  }
  for (let i = 0; i < 8; i++) {
    const a = (i * 45) * DEG, b = a + 22.5 * DEG, c = a + 45 * DEG;
    const o = [cx, cy, 0], l = [cx + 0.45 * r * Math.cos(a), cy + 0.45 * r * Math.sin(a), 0];
    const t = [cx + r * Math.cos(b), cy + r * Math.sin(b), 0], q = [cx + 0.45 * r * Math.cos(c), cy + 0.45 * r * Math.sin(c), 0];
    p.quad(o, l, t, q);
    p.quad(q, t, l, o);
  }
}

/** One panel, `SPAN` wide round x = 0, standing on y = 0 (the top of the plinth), in the plane z = 0. */
function panel(g, iron) {
  return g.part((p) => {
    p.mat(iron);
    const n = p.near ? 12 : 5, hw = SPAN / 2 - 0.42;
    // the bar on the plinth and the stiles beside the posts
    if (p.near) {
      p.box({ w: 2 * hw, h: 0.06, d: 0.05, x: 0, y: 0.06, z: 0 });
      for (const s of [-1, 1]) p.box({ w: 0.05, h: 1.5, d: 0.05, x: s * hw, y: 0.06, z: 0 });
    } else {
      ribbon(p, [[-hw, 0.09], [hw, 0.09]], 0.08);
    }
    for (const s of [-1, 1]) {
      // the great scroll with its flower, the one above it turned the other way, the small one by the post
      ribbon(p, scroll(s * 0.82, 0.92, 0.74, s > 0 ? 200 : -20, 1.35, s, n), p.near ? 0.07 : 0.1);
      ribbon(p, scroll(s * 0.42, 1.72, 0.4, s > 0 ? 250 : -70, 1.2, -s, n), p.near ? 0.055 : 0.09);
      if (p.near) {
        ribbon(p, scroll(s * 1.36, 1.5, 0.3, s > 0 ? 180 : 0, 1.1, -s, 8), 0.05);
        ribbon(p, scroll(s * 1.32, 0.42, 0.3, s > 0 ? 90 : 90, 1.1, s, 8), 0.05);
        // leaves on the stems
        ribbon(p, [[s * 0.1, 0.12], [s * 0.34, 0.5], [s * 0.2, 0.95]], 0.12);
        ribbon(p, [[s * 1.18, 0.95], [s * 1.5, 1.12]], 0.14);
      }
      flower(p, s * 0.82, 0.92, p.near ? 0.26 : 0.3);
    }
    // the stem in the middle and the flower that stands over the panel
    ribbon(p, [[0, 0.1], [0, 1.95]], p.near ? 0.06 : 0.09);
    flower(p, 0, 2.12, 0.24);
    if (p.near) {
      ribbon(p, scroll(0, 0.5, 0.3, 90, 1.1, 1, 8), 0.05);
      ribbon(p, [[-0.42, 1.72], [-0.2, 2.0], [0, 2.05], [0.2, 2.0], [0.42, 1.72]], 0.05);
    }
  });
}

/**
 * A half of the fence. The stone of the caps and the iron are those of the church (`#D2C4AB`, `#2A2826`); the pale
 * brick and the dark granite of the plinth are its own.
 * @param {Object} k the kit @param {Object} env @param {boolean} north
 */
export function build(k, env, north) {
  const g = k.geo(env), H = half(north);
  const K = k.KIND, P = k.PATTERN;
  const brick = k.mat(K.glazed, '#C9AA7C', { pattern: P.brick, param: 38 }); // pale glazed brick [E, PastVu 2466617]
  const granite = k.mat(K.polished, '#6A4E4A', { pattern: P.ashlar, param: 50 }); // dark red granite [E, the same]
  const stone = k.mat(K.stone, '#D2C4AB'), iron = k.mat(K.flat, '#2A2826'), dark = k.mat(K.flat, '#1E1B19');
  const pan = g.far ? null : panel(g, iron);
  const seg = g.seg(12, 5, 4);
  const post = g.part((p) => {
    p.mat(granite);
    p.box({ w: 1.0, h: PLINTH + 0.12, d: 1.0, x: 0, y: 0, z: 0, open: 'b' });
    if (p.far) {
      p.mat(brick);
      p.lathe({ profile: [[0.42, PLINTH + 0.12], [0.42, 2.9], [0, 3.6]], segments: seg });
      return;
    }
    p.mat(stone);
    if (p.near) p.lathe({ profile: [[0.5, PLINTH + 0.12], [0.5, PLINTH + 0.26], [0.42, PLINTH + 0.34]], segments: seg });
    p.mat(brick);
    p.lathe({ profile: [[0.4, PLINTH + 0.3], [0.4, 2.72]], segments: seg });
    p.mat(stone);
    p.lathe({
      profile: p.near
        ? [[0.4, 2.72], [0.47, 2.78], [0.47, 2.94], [0.41, 3.0], [0.45, 3.08], [0.45, 3.16], [0.3, 3.3], [0.2, 3.38], [0.25, 3.47], [0.13, 3.58], [0, 3.64]]
        : [[0.4, 2.72], [0.47, 2.8], [0.45, 3.16], [0, 3.64]],
      segments: seg,
    });
  });
  const pts = H.posts;
  for (let i = 0; i < pts.length; i++) {
    const a = pts[i];
    g.put(post, a[0], 0, a[1], i < pts.length - 1 ? Math.atan2(pts[i + 1][0] - a[0], pts[i + 1][1] - a[1]) / DEG : 0);
    if (i === pts.length - 1) break;
    const b = pts[i + 1], dx = b[0] - a[0], dz = b[1] - a[1], l = Math.hypot(dx, dz);
    // local +x of the span along a -> b
    g.push().at((a[0] + b[0]) / 2, 0, (a[1] + b[1]) / 2).rotY(Math.atan2(-dz, dx) / DEG);
    g.mat(granite);
    g.box({ w: l - 0.9, h: PLINTH, d: 0.5, x: 0, y: 0, z: 0, open: 'blr' });
    if (pan) {
      g.push().at(0, PLINTH, 0).scale(l / SPAN, 1, 1);
      g.stamp(pan);
      g.pop();
    }
    g.pop();
  }
  if (!H.gate) return g;
  // the gate: two square pylons with sunk panels and a lantern each, the leaves standing open into the garden
  const G = H.gate, ry = Math.atan2(-G.uz, G.ux) / DEG;
  for (const [e, s] of [[G.g0, 1], [G.g1, -1]]) {
    g.push().at(e[0], 0, e[1]).rotY(ry);
    g.mat(granite);
    g.box({ w: 1.25, h: PLINTH + 0.1, d: 1.25, x: 0, y: 0, z: 0, open: 'b' });
    g.mat(brick);
    g.box({ w: 1.05, h: 2.5, d: 1.05, x: 0, y: PLINTH + 0.1, z: 0, open: 'b' });
    g.mat(stone);
    g.box({ w: 1.25, h: 0.22, d: 1.25, x: 0, y: 3.5, z: 0 });
    g.lathe({ profile: [[0.78, 3.72], [0.5, 4.1], [0.3, 4.2]], sides: 4, start: 45 });
    if (g.near) {
      for (const y of [1.3, 2.1, 2.9]) {
        for (let f = 0; f < 4; f++) {
          g.push().rotY(f * 90);
          g.box({ w: 0.62, h: 0.5, d: 0.05, x: 0, y, z: 0.55 });
          g.pop();
        }
      }
    }
    if (!g.far) {
      g.mat(dark);
      g.box({ w: 0.36, h: 0.5, d: 0.36, x: 0, y: 4.2, z: 0 });
      g.mat(stone);
      g.lathe({ profile: [[0.34, 4.7], [0.2, 4.95], [0, 5.05]], sides: 4, start: 45 });
      // a leaf of the gate, turned back along the pylon's side into the garden (-z of this frame = away from the church)
      g.push().at(s * 0.62, PLINTH * 0.2, 0).rotY(s * 90).at(-s * (GATE_W / 4 + 0.1), 0, 0).scale((GATE_W / 2) / SPAN, 1.15, 1);
      g.stamp(pan);
      g.pop();
    }
    g.pop();
  }
  return g;
}

/** Walls of a half for the player (both sides); the gate between the halves stands open. */
export function collision(c, north) {
  const pts = half(north).posts;
  for (let i = 0; i < pts.length - 1; i++) {
    c.wall(pts[i], pts[i + 1], 0, 3.0);
    c.wall(pts[i + 1], pts[i], 0, 3.0);
  }
}
