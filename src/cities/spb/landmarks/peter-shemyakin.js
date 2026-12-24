/**
 * Памятник Петру I работы Михаила Шемякина in the Peter and Paul Fortress (cast by Tallix in the USA, opened on 7 June 1991; architects Vyacheslav Bukhaev and
 * Anatoly Vasiliev), docs/style/landmarks.md §4.1 (Inside): a stiff seated figure, the body one and a half times life size, the head, from the mask of 1719, life size.
 *
 * Real data: the OSM `memorial` node (planar 115.34, 1237.29). The hedge mapped round the lawn leaves a niche here, 8.5 m wide and 10 m deep, open to the main
 * alley: its axis gives the direction he looks, azimuth 336 [the photographs agree: the guard house stands behind his left shoulder]. Sizes [ru.wikipedia]: figure
 * 1.9 m, granite 0.36 m. Everything else was measured on three photographs from two sides [S: Wikimedia Commons, category of the monument], fitted together with
 * marks of the figure, the chair and the slabs (scripts/monuments/peter-shemyakin.marks.json), give or take 2 cm.
 *
 * The figure is clay in code (scripts/monuments/peter-shemyakin.js), the two hands a cast of their own because visitors have rubbed them to gold; knees, cuffs, shoes
 * and belly are rubbed brown. The chair (carved wood with leather and nails, cast in bronze), the slabs and the fence of the last years are geometry of the kit.
 *
 * Local frame: origin = the middle of the granite at pavement level, +z = the way he looks, +x = his left. The clay is in metres; its zero is the top of the bronze slab.
 */
import { drawSculpt, sculptFiles } from '../../../world/landmark/sculpt.js';
import seated from './peter-shemyakin/sculpts/peter-seated.far.js';

/** Height of the granite, of the bronze slab on it; where the axis of the figure stands behind the middle. */
const GRANITE = 0.36, SLAB = 0.13, UP = GRANITE + SLAB, BACK = -0.172;
/** The chair in the frame of the figure: front and back legs, block at the seat, height of the volutes. */
const CHAIR = { x: 0.41, z: 0.362, bx: 0.37, bz: -0.33, low: 0.555, top: 0.685, vol: 0.893 };

export const meta = {
  id: 'peter-shemyakin',
  name: 'Памятник Петру I (М. Шемякин)',
  replaces: [],
  at: { e: 115.34, n: 1237.29 },
  facing: 336,
  ground: 'curb',
  radius: 2.6,
  height: 2.45,
  nearTo: 45,
  midTo: 220,
  clear: [{ r: 1.7, props: true }],
  flood: { color: '#FFE6C4', strength: 0.42 },
  studio: { detail: [0, 1.5, 0, 3.6, 25, 6] },
};

/** The files of each level (`sculpt.js`). */
export const sculpts = (q) => sculptFiles(['peter-seated', 'peter-hands'], q, (name) => new URL(`./peter-shemyakin/sculpts/${name}.vws`, import.meta.url));

/** Where hands and trousers have rubbed the patina off: [x, y, z, radius, how far] of the clay. */
const RUBBED = [[-0.119, 0.79, 0.47, 0.17, 1], [0.19, 0.79, 0.5, 0.17, 1], [-0.1, 0.45, 0.47, 0.22, 0.7], [0.19, 0.45, 0.49, 0.22, 0.7], [-0.39, 1.0, 0.15, 0.105, 0.75], [0.445, 1.01, 0.17, 0.105, 0.75], [0.045, 0.95, 0.18, 0.14, 0.7], [0.03, 0.83, 0.3, 0.13, 0.45], [-0.17, 0.05, 0.55, 0.26, 0.9], [0.18, 0.05, 0.52, 0.26, 0.9]];

export function build(k, env) {
  const g = k.geo(env), K = k.KIND;
  const Q = {
    granite: k.mat(K.stone, '#958F87', { flood: 0.7, param: 3 }), paving: k.mat(K.stone, '#8E8983', { flood: 0.4 }), slab: k.mat(K.patina, '#5E5647', { flood: 0.8 }),
    // cast bronze under a grey-green patina, brown where it is touched; the hands are bare metal
    bronze: k.mat(K.patina, '#69706D', { flood: 1 }), brown: k.mat(K.bronze, '#6E5040', { flood: 0.9 }), chair: k.mat(K.patina, '#57564F', { flood: 0.8 }), gold: k.mat(K.gold, '#C6A272', { flood: 0.9 }),
    iron: k.mat(K.iron, '#2B2523', { flood: 0.5 }), plate: k.mat(K.bronze, '#2F3431', { flood: 0.7 }), letters: k.mat(K.bronze, '#8E8468', { flood: 0.8 }),
  };
  plinth(g, Q);
  g.push().at(0, UP, BACK);
  chair(g, Q);
  g.mat(Q.bronze);
  const first = g.nv;
  if (drawSculpt(g, env, 'peter-seated', { far: seated, height: 1.9 })) rub(g, first, [0x72, 0x50, 0x3e]);
  else stiff(g, Q);
  if (!g.far) { g.mat(Q.gold); drawSculpt(g, env, 'peter-hands', { height: 1.9, brown: true }); }
  g.pop();
  if (!g.far) fence(g, Q);
  g.flood(1);
  return g;
}

/** Colour the vertices since `first`: towards the brown of touched bronze where hands and trousers reach, blue-grey instead of green in the folds of the rest. */
function rub(g, first, brown) {
  const fold = [1.2, 0.86, 1].map((v) => v ** (1 / 2.2) - 1);                                  // against the greening of the material (kind `patina`)
  for (let i = first; i < g.nv; i++) {
    const x = g.pos[i * 3], y = g.pos[i * 3 + 1] - UP, z = g.pos[i * 3 + 2] - BACK, deep = Math.min(1, 1.5 * (1 - g.col[i * 4 + 3] / 255));
    let w = 0;
    for (const [a, b, c, r, k] of RUBBED) { const d = Math.hypot(x - a, y - b, z - c) / r; if (d < 1) w = Math.max(w, k * (1 - d * d) ** 0.7); }
    for (let c = 0; c < 3; c++) { const v = g.col[i * 4 + c]; g.col[i * 4 + c] = Math.round((v + (brown[c] - v) * w) * (1 + fold[c] * deep)); }
  }
}

/** The figure of the kit, while the clay is on its way. */
function stiff(g, Q) {
  g.mat(Q.bronze);
  if (!g.far) { g.figure({ h: 2.0, y: 0, z: -0.12, detail: 'low', hair: 'bald', robe: 'coat', pose: { base: 'sit' } }); return; }
  g.box({ w: 0.6, h: 0.75, d: 0.45, y: 0.72, z: -0.05 }); g.box({ w: 0.17, h: 0.45, d: 0.2, y: 1.45, z: -0.1 }); g.box({ w: 0.5, h: 0.24, d: 0.6, y: 0.66, z: 0.2 }); g.box({ w: 0.46, h: 0.7, d: 0.16, z: 0.46 });
}

/** Granite with a rough-hewn face, the bronze slab, both plates, the paving. */
function plinth(g, Q) {
  g.mat(Q.paving);
  g.box({ w: 2.5, h: 0.03, d: 2.8, open: 'b' });
  g.mat(Q.granite);
  if (g.near) { g.box({ w: 1.23, h: GRANITE - 0.012, d: 1.545, open: 'tb' }); bevel(g, 1.23, 1.545, GRANITE - 0.012, 0.012); } else g.box({ w: 1.23, h: GRANITE, d: 1.545, open: 'b' });
  g.mat(Q.slab);
  g.box({ w: 0.98, h: SLAB, d: 1.2, y: GRANITE, open: 'b' });
  if (!g.near) return;
  // The plate before, in two halves, Russian above and English below: it tells who made the figure and that the mask taken from the living Peter was used [ru.wikipedia].
  // No photograph shows the words sharply enough to copy them, so these say the same facts in as many lines of the same length [E].
  g.push().at(-0.14, 0.055, 0.7725);
  g.mat(Q.plate); g.box({ w: 0.27, h: 0.28, d: 0.008, z: 0.004, open: 'k' });
  g.mat(Q.letters);
  for (const [w, h, y] of [[0.274, 0.004, 0], [0.274, 0.004, 0.276], [0.27, 0.0025, 0.126]]) g.box({ w, h, d: 0.012, y, z: 0.006, open: 'k' });
  for (const s of [-1, 1]) { g.box({ w: 0.004, h: 0.28, d: 0.012, x: s * 0.135, z: 0.006, open: 'k' }); for (const y of [0.258, 0.02]) g.ball({ r: 0.0055, x: s * 0.12, y, z: 0.008, segments: 6, rings: 4 }); }
  const words = (text, y, h, w) => g.text({ text, h, w, y, z: -0.0025, mat: Q.letters, font: 'serif' });
  words('ПАМЯТНИК ПЕТРУ I', 0.256, 0.0085, 0.15);
  words('Скульптор Михаил Шемякин', 0.2415, 0.0066, 0.16);
  words('Голова исполнена по прижизненной маске\nПетра Первого, снятой в 1719 году\nКарло Бартоломео Растрелли.\nФигура отлита из бронзы\nв литейной мастерской «Талликс»,\nштат Нью-Йорк, США\nОткрыт 7 июня 1991 года', 0.219, 0.0077, 0.245);
  words('MONUMENT TO PETER THE GREAT', 0.108, 0.0076, 0.19);
  words('Sculptor Mihail Chemiakin', 0.0945, 0.0062, 0.15);
  words('The head is modelled on the life mask\nof Peter the First taken in 1719\nby Carlo Bartolomeo Rastrelli.\nCast in bronze at the Tallix Foundry,\nNew York, USA\n1991', 0.075, 0.0074, 0.235);
  g.pop();
  // the plate on his left: what stands on it is known word for word [ru.wikipedia]
  g.push().at(0.615, 0.14, 0.36).rotY(90);
  g.mat(Q.plate); g.box({ w: 0.36, h: 0.17, d: 0.008, z: 0.004, open: 'k' });
  g.text({ text: 'Основателю Великого Града Российского\nИмператору Петру Первому\nот Итальянского Скульптора Карло Растрелли\nи от Русского Художника Михаила Шемякина\n1991 г.\nОтлита в Америке', h: 0.0125, w: 0.33, y: 0.142, z: 0.0085, mat: Q.letters, font: 'serif', lineHeight: 1.75 });
  g.pop();
}
/** The top of a slab with a bevelled edge. */
function bevel(g, w, d, y, b) {
  const a = [[-w / 2, d / 2], [w / 2, d / 2], [w / 2, -d / 2], [-w / 2, -d / 2]], c = a.map(([x, z]) => [x - Math.sign(x) * b, z - Math.sign(z) * b]), P = (p, h) => [p[0], h, p[1]];
  for (let i = 0; i < 4; i++) { const j = (i + 1) % 4; g.quad(P(a[i], y), P(a[j], y), P(c[j], y + b), P(c[i], y + b)); }
  g.quad(P(c[0], y + b), P(c[1], y + b), P(c[2], y + b), P(c[3], y + b));
}

/* ------------------------------------------------------------------------------------------------ the chair */
const LEG = [[0, 0], [0.026, 0], [0.035, 0.008], [0.038, 0.021], [0.033, 0.036], [0.02, 0.047], [0.02, 0.058]];
const SHAFT = [[0.018, 0.134], [0.025, 0.139], [0.025, 0.146], [0.0165, 0.156], [0.022, 0.178], [0.0235, 0.198], [0.0195, 0.205], [0.021, 0.215], [0.0248, 0.326], [0.029, 0.331], [0.029, 0.341], [0.0252, 0.346], [0.027, 0.4], [0.027, 0.411], [0.0318, 0.417], [0.0325, 0.43], [0.028, 0.439], [0.0185, 0.447], [0.0185, 0.455], [0.0265, 0.463], [0.0292, 0.476], [0.0265, 0.489], [0.0185, 0.497], [0.0185, 0.506], [0.026, 0.52], [0.0205, 0.543], [0.0272, 0.555]];
const POST = [[0.027, 0.685], [0.0205, 0.692], [0.0182, 0.701], [0.024, 0.707], [0.0288, 0.724], [0.0282, 0.745], [0.0225, 0.752], [0.018, 0.757], [0.0158, 0.766], [0.0218, 0.806], [0.0212, 0.812], [0.0272, 0.816], [0.0272, 0.822], [0.0185, 0.828], [0.0185, 0.838], [0.0282, 0.845], [0.031, 0.853]];
const thin = (p) => p.filter((_, i) => i % 3 === 0 || i === p.length - 1);

function chair(g, Q) {
  const C = CHAIR, n = g.seg(14, 6, 4), prof = (p) => (g.near ? p : thin(p));
  g.mat(Q.chair);
  if (g.far) {
    g.box({ w: 0.8, h: 0.17, d: 0.72, y: 0.55, z: 0.01 }); g.box({ w: 0.76, h: 0.7, d: 0.06, y: 0.74, z: -0.31 });
    for (const s of [-1, 1]) for (const [x, z] of [[C.x, C.z], [C.bx, C.bz]]) g.box({ w: 0.05, h: z > 0 ? 0.88 : 0.56, d: 0.05, x: s * x, z, open: 'tb' });
    return;
  }
  // legs, blocks, posts
  for (const s of [-1, 1]) {
    for (const [x, z] of [[C.x, C.z], [C.bx, C.bz]]) {
      const front = z > 0;
      g.mat(Q.chair);
      g.lathe({ profile: prof(LEG), segments: n, x: s * x, z, crease: 40 }); g.lathe({ profile: prof(SHAFT), segments: n, x: s * x, z, crease: 40 });
      g.box({ w: 0.056, h: 0.078, d: 0.056, x: s * x, y: 0.057, z }); g.box({ w: 0.062, h: C.top - C.low, d: 0.062, x: s * x, y: C.low, z });
      if (g.near) for (const [dx, dz, ry] of front ? [[0, 0.031, 0], [s * 0.031, 0, s * 90]] : [[s * 0.031, 0, s * 90]]) {
        // the sunk flutes of the block in their beaded frame
        g.push().at(s * x + dx, C.low, z + dz).rotY(ry); for (const q of [-0.0175, -0.0058, 0.0058, 0.0175]) g.box({ w: 0.0055, h: 0.088, d: 0.006, x: q, y: 0.021, z: 0.001, open: 'kb' }); for (const y of [0.008, 0.112]) g.box({ w: 0.052, h: 0.007, d: 0.008, y, z: 0.001, open: 'k' }); g.pop();
      }
      if (front) { g.mat(Q.brown); g.lathe({ profile: prof(POST), segments: n, x: s * x, z, crease: 40, lobes: 0 }); } else { g.mat(Q.chair); g.box({ w: 0.05, h: 0.09, d: 0.05, x: s * x, y: C.top, z }); }
    }
    volute(g, Q, s);
    rail(g, Q, s, n);
  }
  // the rail that ties the two sides
  g.mat(Q.chair); turned(g, [-0.39, 0.095, 0.016], [0.39, 0.095, 0.016], n);
  seat(g, Q); back(g, Q);
}
/** A rail turned with beads, lying from `a` to `b`. */
function turned(g, a, b, n) {
  const d = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], L = Math.hypot(...d), bead = (t) => [[0.012, t - 0.016], [0.0205, t - 0.008], [0.0205, t + 0.006], [0.012, t + 0.014]];
  const p = g.near ? [[0.013, 0], ...bead(0.045), [0.0145, 0.075], [0.02, L * 0.3], ...bead(L * 0.3 + 0.022).map(([r, y]) => [r * 1.1, y]), [0.014, L * 0.3 + 0.045]] : [[0.015, 0], [0.019, L * 0.3], [0.016, L * 0.45]];
  g.push().at(...a).aim(...d); g.lathe({ profile: [...p, ...p.slice().reverse().map(([r, y]) => [r, L - y])], segments: Math.max(4, n - 4), crease: 40 }); g.pop();
}
function rail(g, Q, s, n) {
  const C = CHAIR; g.mat(Q.chair);
  const m = [s * 0.39, 0.095, 0.016];
  turned(g, [s * C.x, 0.095, C.z], m, n); turned(g, m, [s * C.bx, 0.095, C.bz], n);
  g.box({ w: 0.05, h: 0.052, d: 0.07, x: m[0], y: 0.069, z: m[2] });
}
/** The arm-rest: a flat bar that dips behind the wrist, rises and rolls down into a volute over the post. */
function volute(g, Q, s) {
  const C = CHAIR, w = 0.031, x = s * C.x, c = [C.vol, C.z + 0.012], R = 0.041;
  g.mat(Q.brown);
  const path = [[0.915, C.bz + 0.02], [0.9, -0.15], [0.882, 0.05], [0.892, 0.2], [0.921, 0.29], [0.936, 0.345]], N = g.seg(12, 5, 3);
  for (let i = 1; i <= N; i++) { const a = (i / N) * 4.1; path.push([c[0] + Math.cos(a) * R * (1 - 0.1 * (i / N)), c[1] + Math.sin(a) * R * (1 - 0.1 * (i / N))]); }
  const t = 0.02, at = (i) => { const p = path[Math.max(0, i - 1)], q = path[Math.min(path.length - 1, i + 1)], dy = q[0] - p[0], dz = q[1] - p[1], l = Math.hypot(dy, dz); return [path[i], [path[i][0] - (dz / l) * t, path[i][1] + (dy / l) * t]]; };
  const strip = (k, sign) => {                                                                 // smooth along the curl, k = 0 its outer side, 1 the inner
    const id = path.map((_, i) => { const [a, A] = at(i), p = k ? A : a, d = [a[0] - A[0], a[1] - A[1]].map((v) => (v / t) * sign); return [-1, 1].map((q) => g.vert(x + q * w, p[0], p[1], 0, d[0], d[1], q * w, i * 0.03)); });
    for (let i = 0; i + 1 < id.length; i++) { const [[a, b], [c, d]] = [id[i], id[i + 1]]; if (sign > 0) { g.tri(a, c, b); g.tri(b, c, d); } else { g.tri(a, b, c); g.tri(b, d, c); } }
  };
  strip(0, 1); strip(1, -1);
  for (let i = 0; i + 1 < path.length; i++) {
    const [a, A] = at(i), [b, B] = at(i + 1), P = (p, k) => [x + k * w, p[0], p[1]];
    g.quad(P(a, 1), P(b, 1), P(B, 1), P(A, 1)); g.quad(P(A, -1), P(B, -1), P(b, -1), P(a, -1));
  }
  // the roll itself, a boss and a spiral on both cheeks
  g.push().at(x, c[0], c[1]).rotZ(90); g.lathe({ profile: [[0, -w * 0.86], [R * 0.86, -w * 0.86], [R * 0.86, w * 0.86], [0, w * 0.86]], segments: g.seg(18, 8, 5), y: 0, crease: 30 }); g.pop();
  if (g.near) for (const q of [-1, 1]) {
    const sp = Array.from({ length: 21 }, (_, i) => { const a = 0.4 + (i / 20) * 9.2, r = R * (0.86 - 0.7 * (i / 20)); return [x + q * w * 0.88, c[0] + Math.cos(a) * r, c[1] + Math.sin(a) * r]; });
    g.tube({ path: sp, r: 0.0042, segments: 5 }); g.ball({ r: 0.009, x: x + q * w * 0.88, y: c[0], z: c[1], segments: 8, rings: 5 });
  }
  g.box({ w: 2 * w * 0.9, h: 0.03, d: 0.06, x, y: 0.846, z: C.z + 0.004, open: 't' });
}
/** Seat: rail with two mouldings, a row of round nails, creased leather over the stuffing. */
function seat(g, Q) {
  const C = CHAIR, y0 = 0.556, y1 = 0.662, x = 0.41, z0 = C.bz, z1 = C.z;
  g.mat(Q.chair);
  g.box({ w: 2 * x - 0.05, h: y1 - y0, d: z1 - z0 + 0.03, y: y0, z: (z0 + z1) / 2, open: g.near ? 't' : '' });
  if (g.near) for (const [y, r] of [[0.563, 0.0085], [0.583, 0.0065], [0.645, 0.004]]) g.tube({ path: [[-x + 0.02, y, z0], [-x + 0.02, y, z1 + 0.016], [x - 0.02, y, z1 + 0.016], [x - 0.02, y, z0]], r, segments: 6 });
  if (g.near) {
    const nail = (a, y, b) => g.ball({ r: 0.0082, x: a, y, z: b, segments: 7, rings: 4 });
    for (let i = 0; i < 20; i++) nail(-0.352 + (i * 0.704) / 19, 0.616, z1 + 0.014);
    for (const s of [-1, 1]) for (let i = 0; i < 17; i++) nail(s * (x - 0.024), 0.616, z0 + 0.05 + (i * (z1 - z0 - 0.1)) / 16);
  }
  // the cushion: a grid that swells to the middle, wrinkled along its edges
  const nx = g.near ? 30 : 6, nz = g.near ? 26 : 5, X = (i) => -x + 0.012 + ((2 * x - 0.024) * i) / nx, Z = (j) => z0 + ((z1 + 0.018 - z0) * j) / nz;
  const H = (i, j) => { const u = (2 * i) / nx - 1, v = (2 * j) / nz - 1, e = Math.min(1 - Math.abs(u), 1 - Math.abs(v)), a = 1 - Math.max(0, 1 - e / 0.16) ** 2.2; return y1 - 0.02 + 0.078 * a + (g.near ? 0.0075 * Math.sin(u * 31 + 3 * Math.sin(v * 9)) * Math.exp(-(((e - 0.13) / 0.11) ** 2)) + 0.005 * Math.sin(v * 27 + u * 6) * Math.exp(-(((e - 0.16) / 0.12) ** 2)) : 0); };
  const id = [], V = (i, j) => { const q = 0.5, hx = (H(Math.min(nx, i + q), j) - H(Math.max(0, i - q), j)) / (X(1) - X(0)), hz = (H(i, Math.min(nz, j + q)) - H(i, Math.max(0, j - q))) / (Z(1) - Z(0)), l = Math.hypot(hx, 1, hz); return g.vert(X(i), H(i, j), Z(j), -hx / l, 1 / l, -hz / l, X(i), Z(j)); };
  for (let j = 0; j <= nz; j++) for (let i = 0; i <= nx; i++) id.push(V(i, j));
  for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) { const a = j * (nx + 1) + i; g.tri(id[a], id[a + nx + 1], id[a + 1]); g.tri(id[a + 1], id[a + nx + 1], id[a + nx + 2]); }
}
/** The back: a stuffed panel in a frame, studded along its edge, leaning a little. */
function back(g, Q) {
  g.push().at(0, 0.745, -0.3).rotX(-3.5);
  g.mat(Q.chair);
  const w = 0.375, h = 0.69, t = 0.03;
  g.box({ w: 2 * w, h, d: 2 * t });
  if (g.near) {
    for (const s of [-1, 1]) { g.tube({ path: [[s * w, 0, t], [s * w, h, t], [0, h + 0.012, t], [0, h + 0.012, t]].slice(0, 3), r: 0.0085, segments: 6 }); g.tube({ path: [[s * w, 0, -t], [s * w, h, -t], [0, h + 0.012, -t]], r: 0.0085, segments: 6 }); }
    g.mat(Q.brown);
    for (const s of [-1, 1]) { for (let i = 0; i < 19; i++) g.ball({ r: 0.0078, x: s * (w + 0.001), y: 0.02 + (i * (h - 0.04)) / 18, z: 0, segments: 6, rings: 4 }); for (const z of [-t - 0.001, t + 0.001]) for (let i = 0; i < 19; i++) g.ball({ r: 0.0072, x: s * (w - 0.028), y: 0.02 + (i * (h - 0.04)) / 18, z, segments: 6, rings: 4 }); }
    for (let i = 0; i < 19; i++) for (const z of [-t - 0.001, t + 0.001]) g.ball({ r: 0.0072, x: -w + 0.028 + (i * (2 * w - 0.056)) / 18, y: h - 0.024, z, segments: 6, rings: 4 });
  }
  g.pop();
}

/** The iron fence of the last years: a band of rings under the hand-rail, pointed finials, a pine cone on every corner post. */
function fence(g, Q) {
  const X = 1.0, Z = 1.16, rail = 0.88, low = 0.76, step = 0.125;
  g.mat(Q.iron);
  const side = (len, out) => {
    // a side runs along x, its outer face to +z
    g.push().at(0, 0, out);
    for (const y of [rail, low, 0.12]) g.box({ w: len, h: y === rail ? 0.024 : 0.016, d: y === rail ? 0.032 : 0.02, y });
    const n = Math.round(len / step / 2) * 2, d = len / n;
    for (let i = 1; i < n; i++) {
      const x = -len / 2 + i * d, tall = i % 2 === 1;
      g.box({ w: 0.012, h: (tall ? 0.94 : low) - 0.03, d: 0.012, x, y: 0.03, open: 'tb' });
      if (tall) { if (g.near) g.lathe({ profile: [[0.009, 0], [0.021, 0.014], [0.021, 0.02], [0.006, 0.036], [0, 0.048]], segments: 4, x, y: 0.93 }); else g.box({ w: 0.024, h: 0.034, d: 0.024, x, y: 0.93 }); }
      else if (g.near) { g.push().at(x, (rail + low + 0.016) / 2, 0).rotX(90); g.lathe({ profile: [[0.044, -0.009], [0.052, -0.009], [0.052, 0.009], [0.044, 0.009], [0.044, -0.009]], segments: 16, crease: 20 }); g.pop(); }
    }
    g.pop();
  };
  side(2 * X, Z); side(2 * X, -Z);
  for (const s of [-1, 1]) { g.push().rotY(s * 90); side(2 * Z, X); g.pop(); }
  for (const s of [-1, 1]) for (const q of [-1, 1]) {
    const x = s * X, z = q * Z; g.box({ w: 0.045, h: 0.93, d: 0.045, x, z, open: 'b' });
    g.lathe({ profile: g.near ? [[0.032, 0.93], [0.034, 0.94], [0.018, 0.95], [0.016, 0.962], [0.026, 0.968], [0.036, 0.98]] : [[0.032, 0.93], [0.018, 0.95], [0.036, 0.98]], segments: g.seg(10, 5, 4), x, z, crease: 40 });
    if (!g.near) { g.ball({ rx: 0.036, ry: 0.05, rz: 0.036, x, y: 1.02, z, segments: 5, rings: 4 }); continue; }
    // the cone: seven rings of scales set in the gaps of the ring below
    for (let r = 0; r < 7; r++) { const t = r / 6, y = 0.985 + 0.07 * t, R = 0.036 * Math.sqrt(Math.max(0.03, 1 - (0.92 * t) ** 2.2)), m = r > 4 ? 5 : 9; for (let i = 0; i < m; i++) { const a = ((i + 0.5 * (r % 2)) / m) * 2 * Math.PI; g.ball({ rx: 0.0125, ry: 0.0115, rz: 0.0125, x: x + Math.sin(a) * R * 0.8, y, z: z + Math.cos(a) * R * 0.8, segments: 5, rings: 3 }); } }
  }
}

export function collision(c) {
  c.box({ x: 0, z: 0, w: 1.23, d: 1.545, y0: 0, y1: GRANITE });
  c.box({ x: 0, z: 0, w: 0.98, d: 1.2, y0: GRANITE, y1: UP });
  // one can climb over the fence and sit down in his lap
  c.box({ x: 0, z: BACK + 0.2, w: 0.84, d: 0.62, y0: UP, y1: UP + 0.84 });
  c.box({ x: 0.03, z: BACK - 0.1, w: 0.7, d: 0.42, y0: UP, y1: UP + 1.55 });
  c.box({ x: 0.02, z: BACK - 0.1, w: 0.18, d: 0.2, y0: UP + 1.55, y1: UP + 1.89 });
  for (const s of [-1, 1]) { c.box({ x: s, z: 0, w: 0.05, d: 2.36, y0: 0, y1: 0.9 }); c.box({ x: 0, z: s * 1.16, w: 2.05, d: 0.05, y0: 0, y1: 0.9 }); }
}
