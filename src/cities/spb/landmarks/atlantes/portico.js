/**
 * The porch of the New Hermitage: the stone round the ten giants (numbers and photographs: plan.js; the giants themselves are
 * `atlantes-giants.js`). Drawn by `atlantes.js` in the frame of the Millionnaya run, `cx` along it.
 *
 * A podium of dressed grey-pink granite in slabs as high as itself, with a moulded edge, and two flights of steps that come down along the front from a landing in the
 * middle; carriage ramps paved with setts at both ends; piers of pale yellow stone, their capitals three plain mouldings; pedestals
 * of red granite under slabs of grey, the sculptor's name cut into them; a beam with a string of beads and a frieze of dark
 * wreaths; a balcony with cast-iron grilles between stone posts; under the beam a ceiling of dark green coffers, in the wall an oak
 * door between pilasters and two green lanterns on brackets.
 */
import { hash01 } from '../../../../world/landmark/ext/nevsky/russian.js';
import { P, GIANTS, WREATHS, LANTERNS, before } from './plan.js';

const { half: X, depth: D, floor: F, soffit: S } = P;
const Y = F + S, TOP = Y + P.arch + P.frieze + P.cornice;
/** Granite, stone, paint. */
const RED = '#8C5F56', PINK = ['#8A736D', '#9C837B'], GREEN = '#1F4A3E', STONE = '#DCCFAC', WREATH = '#59626A', SIGN = 'РАБОТ: АЛЕКСАНДРЪ ТЕРЕБЕНЕВЪ 1849 г.';

/** Outer faces of the piers as boxes `[x0, x1, z0, z1]` for x > 0; the double pier is two pilasters and the strip between them. */
const PIERS = [
  [X - P.pier, X, D - P.thick, D], [P.inner[0], P.inner[0] + P.pier, D - P.thick, D], [P.inner[1] - P.pier, P.inner[1], D - P.thick, D],
  [X - P.pier, X, 0, P.wallPier],
];

const BASE = [[0, 0], [0.11, 0], [0.11, 0.16], [0.085, 0.19], [0.07, 0.25], [0.03, 0.3], [0, 0.32]];
const CAP = [[0, 0], [0.035, 0.02], [0.035, 0.07], [0.02, 0.09], [0.02, 0.19], [0.07, 0.25], [0.085, 0.28], [0.085, 0.4], [0, 0.4]];

const ring = (x0, x1, z0, z1) => [[x0, z1], [x1, z1], [x1, z0], [x0, z0]];

export function porch(k, g, cx) {
  const K = k.KIND, stone = k.mat(K.stone, STONE), red = k.mat(K.polished, RED, { flood: 0.5 }), green = k.mat(K.flat, GREEN, { flood: 0.28 }), sides = [-1, 1];
  g.push().at(cx, 0, 0);
  if (g.far) {
    g.mat(k.mat(K.stone, PINK[1], { flood: 0.5 })).ao(1);
    g.box({ w: 2 * X + 1, d: D + 0.6, h: F, z: (D + 0.6) / 2, open: 'kb' });
    g.mat(stone);
    for (const s of sides) for (const [x0, x1, z0, z1] of [PIERS[0], [P.inner[0], P.inner[1], D - P.thick, D]]) g.box({ w: x1 - x0, d: z1 - z0, h: S, x: (s * (x0 + x1)) / 2, y: F, z: (z0 + z1) / 2, open: 'tb' });
    g.box({ w: 2 * X + 0.5, d: D + 0.25, h: TOP - Y, y: Y, z: (D + 0.25) / 2, open: 'k' });
    g.pop();
    return;
  }
  podium(k, g);
  // the piers
  g.mat(stone).ao(1);
  const seen = PIERS.flatMap(([x0, x1, z0, z1]) => [[x0, x1, z0, z1], [-x1, -x0, z0, z1]]);
  for (const [x0, x1, z0, z1] of seen) {
    k.box(g, { w: x1 - x0, d: z1 - z0, h: S, x: (x0 + x1) / 2, y: F, z: (z0 + z1) / 2, open: 'tb' });
    if (g.near) for (const [y, profile] of [[F, BASE], [Y - 0.4, CAP]]) k.sweep(g, { path: ring(x0, x1, z0, z1), closed: true, y, profile, crease: 40 });
  }
  for (const s of sides) {
    const x0 = P.inner[0] + P.pier, x1 = P.inner[1] - P.pier;
    g.ao(0.86);
    k.box(g, { w: x1 - x0, d: P.thick - 0.24, h: S, x: (s * (x0 + x1)) / 2, y: F, z: D - P.thick / 2, open: 'tblr' });
    g.ao(1);
  }
  pedestals(k, g, red);
  beam(k, g, stone, green);
  wall(k, g, stone, green);
  balcony(k, g, stone, green);
  // the downpipes of the two corners
  g.mat(k.mat(K.flat, '#D9CDA8'));
  for (const s of sides) if (g.near) k.tube(g, { path: [[s * (X + 0.09), TOP - 0.3, D - 0.3], [s * (X + 0.09), F + 0.45, D - 0.3], [s * (X + 0.12), F + 0.2, D - 0.1], [s * (X + 0.16), F + 0.06, D + 0.25]], r: 0.07, segments: 7 });
  g.pop();
}

function podium(k, g) {
  const pink = (t) => k.mat(k.KIND.stone, k.mix(PINK[0], PINK[1], t), { param: 3, flood: 0.5 }), red = pink(0.5);
  // the facing: slabs about 2.6 m long, each of its own tone, a hair before the wall behind, which is dark in the joints. `top` is the upper edge as points [x, y]
  const facing = (z, top, seed) => {
    if (!g.near) return;
    const J = 0.004, at = (x) => { let i = 0; while (i + 2 < top.length && top[i + 1][0] < x) i++; const [a, b] = [top[i], top[i + 1]]; return a[1] + ((b[1] - a[1]) * (x - a[0])) / (b[0] - a[0]); };
    for (let i = 0, n = 0; i + 1 < top.length; i++) {
      const x0 = top[i][0], x1 = top[i + 1][0], m = Math.max(1, Math.round((x1 - x0) / 2.6));
      for (let j = 0; j < m; j++) {
        const a = x0 + ((x1 - x0) * j) / m + J, b = x0 + ((x1 - x0) * (j + 1)) / m - J;
        g.mat(pink(hash01(seed, 3 + n++)));
        g.quad([a, 0, z], [b, 0, z], [b, at(b) - 0.006, z], [a, at(a) - 0.006, z]);
      }
    }
  };
  const behind = (draw) => { g.mat(g.near ? k.mat(k.KIND.stone, '#4A3F3C') : red); draw(); g.mat(red); };
  const K = k.KIND, edge = D + 0.42, sett = k.mat(K.stone, '#6E6A66', { pattern: k.PATTERN.ashlar, param: 11, flood: 0.5 }), slab = k.mat(K.stone, '#8C8782', { flood: 0.5 }), { stairs: T, ramp: R, rampZ: [z0, z1] } = P;
  g.mat(red).ao(1);
  // the front wall and its moulded edge, the pavement of the porch inside it
  k.box(g, { w: 2 * X + 1.1, d: edge, h: F, z: edge / 2, open: 'kbtf' });
  behind(() => g.quad([-X - 0.55, 0, edge], [X + 0.55, 0, edge], [X + 0.55, F, edge], [-X - 0.55, F, edge]));
  facing(edge + 0.008, [[-X - 0.55, F - 0.12], [X + 0.55, F - 0.12]], 11);
  g.mat(red);
  if (g.near) k.sweep(g, { path: [[-X - 0.55, 0], [-X - 0.55, edge], [X + 0.55, edge], [X + 0.55, 0]], profile: [[0, 0], [0.05, 0.02], [0.05, 0.07], [0.02, 0.09], [0.09, 0.15], [0.1, 0.24], [0.06, 0.27], [-0.3, 0.27], [-0.3, 0.12]], y: F - 0.12, caps: false, crease: 40 });
  g.mat(slab);
  g.quad([-X - 0.5, F, edge], [X + 0.5, F, edge], [X + 0.5, F, 0], [-X - 0.5, F, 0]);
  g.mat(sett);
  g.quad([-X + 0.95, F + 0.012, D - 1.35], [X - 0.95, F + 0.012, D - 1.35], [X - 0.95, F + 0.012, 1.25], [-X + 0.95, F + 0.012, 1.25]);
  // the ramps of the carriages, with a sloping wall of the same granite on the street side
  for (const s of [-1, 1]) {
    const xa = s * (X + 0.55), xb = s * (X + 0.55 + R), q = (x, y, z) => [x, y, z], turn = (a, b, c, d) => (s > 0 ? g.quad(a, b, c, d) : g.quad(b, a, d, c));
    g.mat(sett);
    turn(q(xa, F, z1), q(xb, 0.01, z1), q(xb, 0.01, z0), q(xa, F, z0));
    g.mat(red);
    for (const [za, zb] of [[z1, z1 + 0.42]]) {
      const ya = F + 0.15, yb = 0.32;
      behind(() => turn(q(xa, 0, zb), q(xb, 0, zb), q(xb, yb, zb), q(xa, ya, zb)));
      facing(zb + 0.008, s > 0 ? [[xa, ya], [xb, yb]] : [[xb, yb], [xa, ya]], 23 + s);
      g.mat(red);
      turn(q(xa, ya, zb), q(xb, yb, zb), q(xb, yb, za), q(xa, ya, za));
      turn(q(xa, ya, za), q(xb, yb, za), q(xb, 0, za), q(xa, 0, za));
      g.face(s > 0 ? [q(xb, 0, zb), q(xb, 0, za), q(xb, yb, za), q(xb, yb, zb)] : [q(xb, 0, za), q(xb, 0, zb), q(xb, yb, zb), q(xb, yb, za)]);
    }
  }
  // the landing and its two flights, down along the front, each behind a sloping wall
  const [s0, s1] = T.z, L = T.half, w = s1 - s0, rise = F / T.n, zm = (s0 + s1) / 2, W = 0.38;
  g.mat(slab);
  g.quad([-L, F, s1], [L, F, s1], [L, F, edge], [-L, F, edge]);
  for (const s of [-1, 1]) {
    g.push().at(s * (L + T.n * T.run), 0, zm).rotY(90 * s);
    k.stairs(g, { w, n: g.near ? T.n : 4, rise: g.near ? rise : F / 4, run: g.near ? T.run : (T.n * T.run) / 4, sides: false });
    g.pop();
  }
  g.mat(red);
  const xe = L + T.n * T.run, up = F + 0.16, line = [[-xe - 0.3, 0], [-xe - 0.3, 0.34], [-L - 0.7, up], [-L - 0.7, up + 0.001], [L + 0.7, up + 0.001], [L + 0.7, up], [xe + 0.3, 0.34], [xe + 0.3, 0]];
  const face = [line[0], line[7], line[6], line[5], line[2], line[1]];
  behind(() => g.face(face.map(([x, y]) => [x, y, s1 + W])));
  facing(s1 + W + 0.008, [line[1], line[2], line[5], line[6]], 37);
  g.mat(red);
  g.face(face.slice().reverse().map(([x, y]) => [x, y, s1]));
  for (const [a, b] of [[line[0], line[1]], [line[1], line[2]], [line[2], line[5]], [line[5], line[6]], [line[6], line[7]]]) g.quad([a[0], a[1], s1 + W], [b[0], b[1], s1 + W], [b[0], b[1], s1], [a[0], a[1], s1]);
  if (g.near) {
    // the coping, one roll along the front
    for (const [a, b] of [[line[1], line[2]], [line[2], line[5]], [line[5], line[6]]]) {
      const n = [b[1] - a[1], b[0] - a[0]], l = Math.hypot(n[0], n[1]) || 1, q = (p, o, t) => [p[0] + (n[0] / l) * t * -1, p[1] + (n[1] / l) * t, s1 + W + o];
      const prof = [[0, -0.2], [0.05, -0.17], [0.05, -0.12], [0.09, -0.06], [0.09, 0.03], [0, 0.05]];
      for (let i = 0; i + 1 < prof.length; i++) g.quad(q(a, ...prof[i]), q(b, ...prof[i]), q(b, ...prof[i + 1]), q(a, ...prof[i + 1]));
    }
  }
}

function pedestals(k, g, red) {
  const grey = k.mat(k.KIND.polished, '#4E5358'), { w, d, h, slab } = P.ped;
  for (const o of GIANTS) {
    const [x, z] = before(o, d / 2 + 0.01);
    g.push().at(x, F, z).rotY(o.ry);
    g.mat(red).ao(1);
    k.box(g, { w, d, h, open: 'bt' });
    if (g.near) {
      k.sweep(g, { path: ring(-w / 2, w / 2, -d / 2, d / 2), closed: true, profile: [[0, 0], [0.09, 0], [0.09, 0.17], [0.06, 0.21], [0.02, 0.24], [0, 0.26]], crease: 40 });
      k.sweep(g, { path: ring(-w / 2, w / 2, -d / 2, d / 2), closed: true, y: h - 0.09, profile: [[0, 0], [0.03, 0.03], [0.045, 0.09], [0, 0.09]], crease: 40 });
    }
    g.mat(grey);
    k.box(g, { w: w + 0.06, d: d + 0.06, h: slab, y: h, open: 'b' });
    if (g.near) {
      // the name is cut into the side of the slab that a visitor passes: towards the street, or towards the middle of the drive
      g.push().rotY(o.ry === 0 || o.ry === 180 ? (o.x > 0 ? -90 : 90) + o.ry : -o.ry);
      k.text(g, { text: SIGN, h: 0.045, w: 0.84, y: h + 0.075, z: d / 2 + 0.03, mat: k.mat(k.KIND.flat, '#1F2225'), spacing: 0.06 });
      g.pop();
    }
    g.pop();
  }
}

function beam(k, g, stone, green) {
  const K = k.KIND, A = P.arch, B = A + P.frieze, C = P.cornice, o = P.out, path = [[-X, 0], [-X, D], [X, D], [X, 0]];
  const cornice = g.near
    ? [[0.03, B], [0.05, B + 0.05], [0.1, B + 0.1], [0.1, B + 0.18], [o * 0.8, B + 0.27], [o * 0.8, B + 0.4], [o * 0.9, B + 0.43], [o, B + 0.55], [o, B + C], [0, B + C]]
    : [[0.03, B], [0.1, B + 0.18], [o, B + 0.3], [o, B + C], [0, B + C]];
  g.mat(stone).ao(1);
  k.sweep(g, { path, profile: g.near ? [[0, 0], [0, A * 0.4], [0.025, A * 0.42], [0.025, A * 0.86], [0.055, A * 0.92], [0.055, A], [0.01, A + 0.03], ...cornice] : [[0, 0], [0, B], ...cornice], y: Y, caps: false, crease: 40 });
  // its under side and its inner faces
  const t = P.thick, xi = X - t, zi = D - t, yc = Y + 0.42;
  for (const [x0, x1, z0, z1] of [[-X, X, zi, D], [-X, -xi, 0, zi], [xi, X, 0, zi]]) g.quad([x0, Y, z0], [x1, Y, z0], [x1, Y, z1], [x0, Y, z1]);
  g.ao(0.75);
  g.quad([xi, Y, zi], [-xi, Y, zi], [-xi, yc, zi], [xi, yc, zi]);
  g.quad([-xi, Y, zi], [-xi, Y, 0], [-xi, yc, 0], [-xi, yc, zi]);
  g.quad([xi, Y, 0], [xi, Y, zi], [xi, yc, zi], [xi, yc, 0]);
  // the ceiling: coffers of cast iron painted dark green, a deep rib over every pier
  g.mat(green).ao(0.62);
  g.quad([-xi, yc, 0], [xi, yc, 0], [xi, yc, zi], [-xi, yc, zi]);
  g.ao(0.8);
  const nx = 16, nz = 4;
  if (g.near) {
    for (let i = 0; i <= nx; i++) { const main = i % 4 === 2 || i === 0 || i === nx; k.box(g, { w: main ? 0.3 : 0.13, h: main ? 0.36 : 0.2, d: zi, x: -xi + (2 * xi * i) / nx, y: yc - (main ? 0.36 : 0.2), z: zi / 2, open: 'tfk' }); }
    for (let j = 0; j <= nz; j++) k.box(g, { w: 2 * xi, h: 0.2, d: 0.13, y: yc - 0.2, z: Math.min(zi - 0.065, Math.max(0.065, (zi * j) / nz)), open: 'tlr' });
  } else for (let i = 0; i <= 4; i++) k.box(g, { w: 0.3, h: 0.3, d: zi, x: -xi + (2 * xi * i) / 4, y: yc - 0.3, z: zi / 2, open: 'tfk' });
  g.ao(1);
  // the wreaths of oak leaves tied with a ribbon, and the string of beads under them
  const wreath = g.part((q) => {
    q.mat(k.mat(K.flat, WREATH));
    if (g.near) {
      k.wreath(q, { r: 0.235, thick: 0.05 });
      for (const [x, y, h, a] of [[-0.05, -0.12, 0.19, 8], [0.05, -0.12, 0.19, -8], [0, -0.04, 0.17, 0]]) { q.push().at(x, y, 0).rotZ(a); k.box(q, { w: 0.045, h, d: 0.03, y: 0, open: 'kb' }); q.pop(); }
      k.ball(q, { r: 0.045, y: 0.14, segments: 6, rings: 4 });
    } else for (let i = 0; i < 8; i++) { const a = (i * Math.PI) / 4, b = a + Math.PI / 4, c = (t2, r) => [Math.cos(t2) * r, Math.sin(t2) * r, 0.03]; q.quad(c(a, 0.2), c(a, 0.29), c(b, 0.29), c(b, 0.2)); }
  });
  const yw = Y + A + P.frieze * 0.52;
  const bead = g.near ? g.part((q) => { q.mat(stone); k.ball(q, { r: 0.028, segments: 5, rings: 3 }); }) : null;
  const row = (n, pitch, len, at) => {
    for (let i = 0; i < n; i++) at(wreath, (i - (n - 1) / 2) * pitch, yw, 0.035);
    if (bead) for (let m = Math.floor(len / 0.16), i = 0; i <= m; i++) at(bead, (i - m / 2) * 0.16, Y + A - 0.03, 0.06);
  };
  row(WREATHS.front, WREATHS.pitch, 2 * X - 0.1, (p, u, y, d) => g.put(p, u, y, D + d));
  for (const s of [-1, 1]) row(WREATHS.side, WREATHS.pitch, D - 0.1, (p, u, y, d) => g.put(p, s * (X + d), y, D / 2 - s * u, 90 * s));
}

/** What stands behind: the wall of the ground floor with pilasters, the door in its stone frame, the windows, the lanterns. */
function wall(k, g, stone, green) {
  const K = k.KIND, dark = k.mat(K.glass, '#20262A'), z = 0.02, box = (x, y, w, h, d) => k.box(g, { w, h, d, x, y, z: d / 2, open: 'kb' });
  g.mat(k.mat(K.plaster, '#DDD0AC', { flood: 0.7 })).ao(0.9);
  g.quad([-X, F, z], [X, F, z], [X, Y + 0.42, z], [-X, Y + 0.42, z]);
  g.mat(stone);
  for (const s of [-1, 1]) for (const x of [P.inner[0] + P.pier / 2, P.inner[1] - P.pier / 2]) {
    box(s * x, F, P.pier * 0.72, 4.35, 0.2);
    if (g.near) { box(s * x, F, P.pier * 0.72 + 0.16, 0.3, 0.28); box(s * x, F + 4.35, P.pier * 0.72 + 0.14, 0.3, 0.27); }
  }
  box(0, F + 4.65, 2 * P.inner[1], 0.5, 0.24);
  if (g.near) box(0, F + 5.15, 2 * P.inner[1] + 0.3, 0.16, 0.4);
  // the door of the porch: two leaves of oak in deep panels, 2.3 m wide under a glazed light; tall windows on either hand
  const oak = k.mat(K.wood, '#5E3E26', { flood: 0.5 });
  const frame = (x, w, h, light, wood = green) => {
    g.mat(stone);
    for (const s of [-1, 1]) box(x + s * (w / 2 + 0.28), F, 0.5, h + 0.1, 0.16);
    box(x, F + h + 0.1, w + 1.1, 0.42, 0.18);
    g.mat(wood);
    for (const s of [-1, 1]) box(x + s * (w / 2 - 0.05), F, 0.1, h, 0.09);
    box(x, F + h - 0.1, w, 0.1, 0.09); box(x, F + light, w, 0.13, 0.1); box(x, F, 0.09, h, 0.085);
    g.mat({ ...dark, aux: 60 });
    g.quad([x - w / 2, F + light, z + 0.02], [x + w / 2, F + light, z + 0.02], [x + w / 2, F + h, z + 0.02], [x - w / 2, F + h, z + 0.02]);
  };
  frame(0, 2.3, 4.05, 3.15, oak);
  g.mat(oak);
  g.quad([-1.14, F, z + 0.03], [1.14, F, z + 0.03], [1.14, F + 3.15, z + 0.03], [-1.14, F + 3.15, z + 0.03]);
  if (g.near) for (const s of [-1, 1]) for (const [y, h] of [[0.14, 0.62], [0.9, 0.96], [2.0, 0.98]]) {
    // a moulded frame, the field raised in its middle
    k.box(g, { w: 0.84, h, d: 0.035, x: s * 0.57, y: F + y, z: 0.067, open: 'k' }); k.box(g, { w: 0.66, h: h - 0.18, d: 0.03, x: s * 0.57, y: F + y + 0.09, z: 0.1, open: 'k' });
  }
  for (const s of [-1, 1]) {
    frame(s * 7.3, 1.7, 3.85, 0.62);
    g.mat(green);
    if (g.near) for (const y of [1.45, 2.25, 3.05]) box(s * 7.3, F + y, 1.6, 0.05, 0.07);
    box(s * 7.3, F, 1.6, 0.62, 0.08);
  }
  // the lanterns: a glass box under a peaked roof, on a bracket
  for (const [x, y, zl] of LANTERNS) {
    g.push().at(x, y, zl).mat(green);
    if (g.near) {
      k.cyl(g, { r: 0.05, r2: 0.27, h: 0.05, y: -0.05, segments: 4 });
      for (const [a, b] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) k.tube(g, { path: [[a * 0.12, 0, b * 0.12], [a * 0.19, 0.5, b * 0.19]], r: 0.014, segments: 3 });
      k.cyl(g, { r: 0.31, r2: 0.09, h: 0.16, y: 0.5, segments: 4 });
      k.cyl(g, { r: 0.1, r2: 0.03, h: 0.12, y: 0.66, segments: 6 });
      k.ball(g, { r: 0.04, y: 0.82, segments: 6, rings: 4 });
      k.tube(g, { path: [[0, -0.05, 0], [0, -0.2, -0.02], [0, -0.32, -0.16], [0, -0.3, -zl]], r: 0.026, segments: 5 });
      k.tube(g, { path: [[0, -0.31, -0.14], [0, -0.5, -0.28], [0, -0.62, -zl + 0.06]], r: 0.018, segments: 4 });
      k.box(g, { w: 0.14, h: 0.5, d: 0.04, y: -0.72, z: -zl + 0.03, open: 'k' });
    }
    g.mat({ kind: K.lamp, rgb: [250, 236, 206], pattern: 0, param: 0 });
    k.cyl(g, { r: 0.16, r2: 0.25, h: 0.48, y: 0.01, segments: 4 });
    g.pop();
  }
  g.ao(1);
}

function balcony(k, g, stone, green) {
  const e = 0.3, xo = X + e - 0.18, zo = D + e - 0.18, h = 0.95, posts = [-X + 0.1, -4.5, -2.8, 2.8, 4.5, X - 0.1];
  g.mat(stone).ao(1);
  g.quad([-X - P.out, TOP, D + P.out], [X + P.out, TOP, D + P.out], [X + P.out, TOP, 0], [-X - P.out, TOP, 0]);
  const post = (x, z, w = 0.8) => { k.box(g, { w, d: 0.5, h, x, y: TOP, z, open: 'b' }); if (g.near) k.box(g, { w: w + 0.14, d: 0.64, h: 0.13, x, y: TOP + h - 0.1, z }); };
  for (const x of posts) post(x, zo - 0.2);
  for (const s of [-1, 1]) post(s * (xo - 0.4), 0.3, 0.8);
  // the grilles: rings and palmettes of cast iron between two rails
  const y0 = TOP + 0.08, H = 0.68, cell = 0.42;
  const pan = g.part((q) => {
    q.mat(green);
    if (!g.near) { k.box(q, { w: 0.06, h: H, d: 0.03, open: 'tb' }); return; }
    for (const x of [-cell / 2, 0]) k.box(q, { w: 0.028, h: H, d: 0.028, x, open: 'tb' });
    k.torus(q, { r: 0.075, tube: 0.013, x: cell / 4, y: H * 0.72, axis: 'z', segments: 8, tubeSegments: 3 });
    for (const a of [-38, 0, 38]) { q.push().at(-cell / 4, H * 0.3, 0).rotZ(a); k.box(q, { w: 0.022, h: 0.3, d: 0.02, open: 'b' }); q.pop(); }
    for (const a of [-50, 0, 50]) { q.push().at(cell / 4, H * 0.12, 0).rotZ(a); k.box(q, { w: 0.022, h: 0.24, d: 0.02, open: 'b' }); q.pop(); }
  });
  const grille = (len, put) => {
    const n = Math.max(1, Math.round(len / cell));
    for (let i = 0; i < n; i++) put(pan, -len / 2 + (len * (i + 0.5)) / n);
  };
  const rails = (len) => { g.mat(green); for (const [y, t] of [[y0 - 0.02, 0.05], [y0 + H, 0.06], [y0 + H * 0.55, 0.025]]) k.box(g, { w: len, h: t, d: 0.05, y, open: 'lr' }); };
  for (let i = 0; i + 1 < posts.length; i++) {
    const a = posts[i] + 0.4, b = posts[i + 1] - 0.4, len = b - a;
    if (len < 0.3) continue;
    g.push().at((a + b) / 2, 0, zo - 0.2);
    rails(len);
    grille(len, (p, u) => g.put(p, u, y0, 0));
    g.pop();
  }
  for (const s of [-1, 1]) {
    const len = zo - 0.45 - 0.55;
    g.push().at(s * (xo - 0.25), 0, 0.55 + len / 2).rotY(90 * s);
    rails(len);
    grille(len, (p, u) => g.put(p, u, y0, 0));
    g.pop();
  }
}

/** Height of the balcony over the pavement. */
export const BALCONY = TOP;

/** What a walker meets: `at(x, z)` brings a point of this frame into the frame of the model, `deg` is the turn between them. */
export function porchCollision(c, at, deg) {
  const poly = (x0, x1, z0, z1) => [at(x0, z1), at(x1, z1), at(x1, z0), at(x0, z0)], edge = D + 0.42, { stairs: T, ramp: R, rampZ: [z0, z1] } = P, three = (x, y, z) => { const p = at(x, z); return [p[0], y, p[1]]; };
  c.floor(poly(-X - 0.55, X + 0.55, 0, edge), F);
  c.floor(poly(-T.half, T.half, edge, T.z[1]), F);
  // the front of the podium on either side of the landing, and its ends beside the drive
  const xe = T.half + T.n * T.run, xs = X + 0.55;
  c.wall(at(-xs, edge), at(-T.half, edge), 0, F); c.wall(at(T.half, edge), at(xs, edge), 0, F);
  for (const s of [-1, 1]) {
    const a = s * xs, b = s * (xs + R);
    c.ramp(three(a, F, z1), three(b, 0, z1), three(b, 0, z0), three(a, F, z0));
    const side = [at(Math.min(a, b), z1 + 0.42), at(Math.max(a, b), z1 + 0.42)];
    c.wall(side[0], side[1], 0, 0.75);
    c.ramp(three(s * T.half, F, T.z[1]), three(s * xe, 0, T.z[1]), three(s * xe, 0, edge), three(s * T.half, F, edge));
    for (const [x0, x1, za, zb] of [PIERS[0], [P.inner[0], P.inner[1], D - P.thick, D], PIERS[3]]) { const p = at((s * (x0 + x1)) / 2, (za + zb) / 2); c.box({ x: p[0], z: p[1], w: x1 - x0, d: zb - za, deg, y0: F, y1: Y, top: false }); }
  }
  // the wall that hides the steps from the street
  c.wall(at(-xe - 0.3, T.z[1] + 0.38), at(xe + 0.3, T.z[1] + 0.38), 0, F * 0.6);
  for (const o of GIANTS) { const [x, z] = before(o, P.ped.d / 2), p = at(x, z); c.box({ x: p[0], z: p[1], w: P.ped.w, d: P.ped.d, deg: deg + o.ry, y0: F, y1: F + P.ped.h + P.ped.slab }); }
  c.floor(poly(-X - P.out, X + P.out, 0, D + P.out), BALCONY);
}
