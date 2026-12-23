/**
 * Сфинксы на Университетской набережной: the two sphinxes of Amenhotep III (14th century BC, pink Aswan granite),
 * set up in 1834 on the pier by K. Thon in front of the Academy of Arts. Dossier docs/style/landmarks.md §4.2.
 *
 * Local frame: origin = the middle between the two OSM sculpture nodes (artwork «Древнеегипетский сфинкс») at the
 * head of the descent, on the pavement; +z = azimuth 150° (towards the Neva, down the stair), +x = 60° (along the
 * embankment, downstream end towards the Academy of Arts' east corner).
 *
 * The two nodes are 42.5 m apart along the embankment (the dossier's "23 m" disagrees; the mapped nodes are
 * followed): each sphinx lies on a tall granite pedestal at the outer end of its half of the pier, and they face
 * each other along the river front. The statue is 5.24 m long and 4.5 m high with its own base [S]: here a sphinx
 * carved offline after photographs (scripts/beasts/sphinx.js, recipe `sphinx-amenhotep`; landmark/sculpt.js): the
 * broad, short, smiling face of Amenhotep III with long downcast eyes, the head-cloth that spreads behind the ears in two
 * flat pleated sheets to sharp corners and falls on the breast in two smooth lappets, the uraeus with its coil, the tall
 * double crown with the stub of its back, the scar of the broken beard down to the breast, a heavy smooth lion's body with
 * straight-toed Egyptian paws and the tail round the haunch, 4.9 m long. Its proportions are measured: two photographs
 * were fitted together through the slab and points on both sides of the figure (without the baked file the kit's sphinx,
 * `kit/beast/sphinx.js`, stands in) on its own slab 5.24 m long, rounded behind, its edges worn and broken, with a band
 * of hieroglyphs round it, cut in thin outline and set in groups with the king's names in their rings (real signs in a
 * made-up order: they read as writing, they are not the real text).
 * Pedestal: a plain block 5.8 × 2.5 m on a course a little wider that comes up to the top of the parapet, 2.7 m high
 * together (measured on photographs against the slab of 5.24 m), the cut inscription on the side of the STREET. The stone is drawn `#AC8B7E`: the dossier's `#A9766C` [E] came
 * out terracotta next to photographs of the grey-pink granite.
 *
 * The landing is shut off from the pavement by a granite parapet, 1 m high, of single blocks, on the line OpenStreetMap
 * maps as retaining walls: from beside each pedestal inwards to a pier that carries a bronze column. The way down is
 * the opening of 20 m between the two piers. The model draws these walls and takes the generic ones away (`clear`).
 *
 * The furniture of the landing, all bronze: a papyrus column (an unlit candelabrum) on the pier at the end of each
 * parapet, and two half-round granite benches that end in winged lions: Empire monopods, a lion's head
 * and breast on one clawed leg with the wings swept out behind, the two of a bench facing each other across it (recipe
 * `quay-lion`, scripts/beasts/quay.js; the kit's griffin stands in without the file). Shapes and sizes of both are
 * measured on a photograph of the quay from across the Neva: columns 2.9 m, lions 1.25 m, about 5 m from lion to lion.
 * The benches stand against the foot of the parapet, facing the river; in the city that is a landing 1.5 m down the
 * descent, here the flat deck that the generic embankment draws without the stair [E]. OpenStreetMap knows the landing only as
 * a `pier` without a surface, which the ground layers floor with boards: the granite paving is laid here (`DECK`).
 */
import { rng } from '../../../core/rng.js';
import { Finish, grid, noise3, smooth } from '../../../world/landmark/kit/beast/mesh.js';
import { drawSculpt, sculptFiles } from '../../../world/landmark/sculpt.js';
import { ownLight } from '../../../world/landmark/kit/beast/light.js';
import sphinxFar from './beasts/sphinx-amenhotep.far.js';

const SPH = [{ x: 21.25, z: -0.2, face: -1 }, { x: -21.25, z: 0.1, face: 1 }];
const PED = { l: 5.8, w: 2.5, h: 2.7, base: { l: 6.1, w: 2.8, h: 1.02 } };
/** The statue: the length of the animal, and its own slab (length, half width, height, the radius of its rear). */
const L = 4.9;
const SLAB = { z0: -2.5, z1: 2.74, hw: 0.79, h: 0.58, r: 0.5 };
/** The line of hieroglyphs round the slab: how high it begins, how high it is. */
const BAND = { y: 0.215, h: 0.315 };
/** The parapet towards the street: its middle line, thickness, height, from the pier to beside the pedestal; the river
 * side of the block that closes the corner between the pedestal and the parapet of the embankment. */
const WALL = { z: -3.4, t: 0.5, h: 0.98, x0: 10.73, x1: 19.35, river: 2.18 };
/** The bronze columns `[x, z]` on the piers and the benches (the back of the half circle; it opens towards the river). */
const LAMPS = [[10.25, WALL.z], [-10.25, WALL.z]];
const BENCHES = [[14.7, WALL.z + 0.32], [-14.7, WALL.z + 0.32]];
/** Radii of the seat's edge, the seat's back and the outer face; half the angle of the arc (degrees); heights; the
 * lions: how far from the middle, how far from the back, how high to the crown. */
const BENCH = { rIn: 2.12, rSeat: 2.62, rOut: 2.88, half: 62, seat: 0.47, back: 1.08, lion: { x: 2.36, z: 1.85, h: 1.25, base: 0.09 } };
/** The floor of the landing in the model's frame, `[x0, x1, z0, z1]`: the mapped outline of the pier. The slabs: how deep
 * a row, how long a slab, how far it stands over the ground. */
const DECK = [[-19.05, 19.05, -3.38, 4.05], [-20.85, -19.05, 2.2, 4.05], [19.05, 20.85, 2.0, 4.05]];
const SLABS = { row: 0.93, long: 1.45, h: 0.022, joint: 0.01 };
const TEXT = 'СФИНКСЪ\nИЗЪ ДРЕВНИХЪ ѲИВЪ ВЪ ЕГИПТѢ.\nПЕРЕВЕЗЕНЪ ВЪ ГРАДЪ СВЯТАГО ПЕТРА\nВЪ 1832 ГОДУ';

export const meta = {
  id: 'sphinxes',
  name: 'Сфинксы',
  replaces: [],
  at: { e: -1389.6, n: -228.2 },
  facing: 150,
  ground: 'curb',
  radius: 26,
  height: 7.5,
  nearTo: 130, // carved finer than a pixel further out (landmark/README.md §11)
  midTo: 600,
  clear: [
    ...SPH.map((s) => ({ x: s.x, z: s.z, r: 4, props: true })),
    ...BENCHES.map(([x, z]) => ({ x, z: z + 1.2, r: 3.2, props: true })),
    ...LAMPS.map(([x, z]) => ({ x, z, r: 1.2, props: true })),
    // the two mapped retaining walls: `parapet` draws them
    ...SPH.map((s) => ({ x: Math.sign(s.x) * 16.1, z: -0.7, r: 6, props: false, barriers: true })),
  ],
  flood: { color: '#FFE6C8', strength: 0.8, axes: true },
  studio: { detail: [21.25, 4, 0, 11, 30, 10] },
};

/**
 * Signs of the inscription as strokes: the unit is the height of the line of writing, x from the middle of the sign. A
 * sign is `[width, line, line, …]`; a line that ends where it began is a closed outline.
 */
const ring = (cx, cy, rx, ry, n = 10) => Array.from({ length: n + 1 }, (_, i) => [cx + rx * Math.sin((i / n) * 2 * Math.PI), cy + ry * Math.cos((i / n) * 2 * Math.PI)]);
const shut = (...pts) => [...pts, pts[0]];
const SIGNS = {
  // as tall as the line and narrow
  tall: [
    [0.3, shut([-0.05, 0], [0.03, 0], [0.04, 0.5], [0.14, 0.72], [0.1, 1], [-0.04, 0.92], [-0.1, 0.7], [-0.04, 0.5])], // reed
    [0.3, [[0, 0], [0, 0.86], [0.09, 1], [0.19, 0.9]]], // crook
    [0.46, [[0, 0], [0, 0.52]], [[-0.18, 0.54], [0.18, 0.54]], ring(0, 0.77, 0.1, 0.23, 8)], // ankh
    [0.42, shut([-0.09, 0], [-0.05, 0.55], [0.05, 0.55], [0.09, 0]), [[-0.15, 0.64], [0.15, 0.64]], [[-0.15, 0.76], [0.15, 0.76]], [[-0.15, 0.88], [0.15, 0.88]], [[-0.1, 1], [0.1, 1]]], // djed
    [0.34, [[0.08, 0], [0, 0.1], [0.02, 0.82], [-0.14, 0.9], [0.02, 1], [0.1, 0.9]]], // sceptre
    [0.28, shut([-0.04, 0], [0.04, 0], [0.06, 0.8], [0.15, 0.95], [0.02, 1], [-0.06, 0.85])], // feather
    [0.36, [[-0.08, 0], [-0.08, 1], [0.16, 0.92], [0.16, 0.74], [-0.08, 0.68]]], // pennant
    [0.34, [[-0.09, 0.1], [-0.09, 0.9]], [[0.09, 0.1], [0.09, 0.9]]],
    [0.4, [[0, 0.32], [0, 1]], [[-0.12, 0.8], [0.12, 0.8]], ring(0, 0.16, 0.1, 0.16, 8)], // heart and windpipe
  ],
  // as tall as the line and broad
  wide: [
    [0.82, shut([-0.36, 0], [0.26, 0], [0.16, 0.1], [0.24, 0.45], [0.3, 0.62], [0.24, 0.92], [0.08, 1], [-0.06, 0.94], [-0.1, 0.62], [-0.28, 0.34], [-0.42, 0.06]), [[0.0, 0.06], [-0.14, 0.46]]], // owl
    [0.86, shut([-0.4, 0.2], [-0.16, 0.2], [-0.02, 0.0], [0.1, 0.02], [0.14, 0.24], [0.3, 0.5], [0.26, 0.74], [0.38, 0.8], [0.26, 0.96], [0.12, 0.96], [0.08, 0.64], [-0.12, 0.46])], // vulture
    [0.62, shut([-0.26, 0], [0.24, 0], [0.26, 0.22], [0.1, 0.32], [0.08, 0.46], [0.27, 0.58], [0.08, 0.66], [0.12, 0.86], [0.02, 1], [-0.1, 0.94], [-0.12, 0.72], [-0.24, 0.5])], // seated man
    [0.76, [[-0.3, 1], [-0.34, 0.86], [-0.3, 0.3], [-0.18, 0.16], [0.18, 0.16], [0.3, 0.3], [0.34, 0.86], [0.3, 1]]], // the raised arms
    [0.56, shut([-0.22, 0], [0.22, 0], [0, 1]), [[-0.12, 0.14], [0.12, 0.14], [0, 0.62]]], // the offered loaf
    [0.7, [[-0.28, 0], [-0.28, 1], [0.28, 1], [0.28, 0.66], [-0.02, 0.66], [-0.02, 0.36], [0.28, 0.36], [0.28, 0], [-0.28, 0]]], // the palace
    [0.7, shut([-0.12, 1], [0.04, 1], [0.05, 0.22], [0.3, 0.14], [0.3, 0], [-0.14, 0])], // the leg
  ],
  // a third of the line high: laid over each other in twos
  flat: [
    [0.8, [[-0.36, 0.05], [-0.27, 0.21], [-0.18, 0.05], [-0.09, 0.21], [0, 0.05], [0.09, 0.21], [0.18, 0.05], [0.27, 0.21], [0.36, 0.05]]], // water
    [0.76, shut([-0.35, 0.12], [-0.15, 0.22], [0.15, 0.22], [0.35, 0.12], [0.15, 0.03], [-0.15, 0.03])], // mouth
    [0.8, shut([-0.36, 0.23], [0.36, 0.23], [0.22, 0.05], [0.06, 0], [-0.06, 0], [-0.22, 0.05])], // basket
    [0.76, shut([-0.34, 0.2], [0.34, 0.2], [0.34, 0.06], [-0.34, 0.06])], // pool
    [0.8, [[-0.37, 0.06], [-0.2, 0.13], [-0.02, 0.05], [0.16, 0.13], [0.28, 0.08], [0.36, 0.2], [0.27, 0.27]]], // viper
    [0.72, [[-0.32, 0.12], [0.32, 0.12]], [[-0.07, 0.02], [-0.07, 0.22]], [[0.07, 0.02], [0.07, 0.22]]], // bolt
    [0.74, shut([-0.32, 0.14], [-0.08, 0.25], [0.2, 0.2], [0.34, 0.1], [0.1, 0.03], [-0.12, 0.04]), ring(0, 0.14, 0.07, 0.08, 6)], // eye
  ],
  small: [
    [0.34, shut([-0.13, 0.02], [0.13, 0.02], [0.1, 0.16], [0, 0.22], [-0.1, 0.16])], // loaf
    [0.34, ring(0, 0.13, 0.11, 0.12, 8)], // sun
    [0.34, shut([-0.11, 0.02], [0.11, 0.02], [0.11, 0.24], [-0.11, 0.24])], // stool
    [0.26, [[0, 0.02], [0, 0.25]]],
  ],
};

/**
 * A run of hieroglyphs on the plane z = 0 facing +z, from x = -len/2 to len/2: one line of writing between two ruled lines,
 * `h` high from y = 0, its signs cut in outline and set in groups as the Egyptians set them (a tall one alone, flat ones
 * over each other in twos, small ones side by side), with the king's names in their rings.
 */
function glyphs(g, M, len, h, R) {
  const s = h * 0.8, y0 = h * 0.1, signs = [];
  const put = (kind, x, y) => {
    const q = SIGNS[kind][Math.floor(R.next() * SIGNS[kind].length)];
    for (const l of q.slice(1)) signs.push(l.map((p) => [x + p[0] * s, y0 + (y + p[1]) * s]));
    return q[0] * s;
  };
  // the names stand at two thirds and near the end of the text
  const names = len > 3 ? [0.3, 0.68] : [];
  let x = -len / 2 + 0.05, last = '';
  const group = () => {
    let kind = R.next() < 0.36 ? 'tall' : R.next() < 0.5 ? 'wide' : 'flat';
    if (kind === last && kind !== 'tall') kind = 'tall';
    last = kind;
    if (kind === 'tall') {
      const w = 0.32 * s;
      return void ((x += w / 2), (x += put('tall', x, 0) - w / 2 + 0.05 * s));
    }
    const w = 0.84 * s, c = x + w / 2;
    if (kind === 'wide') put('wide', c, 0);
    else {
      put('flat', c, 0.12);
      if (R.next() < 0.45) {
        put('small', c - 0.2 * s, 0.6);
        put('small', c + 0.2 * s, 0.6);
      } else put('flat', c, 0.6);
    }
    x += w + 0.08 * s;
  };
  while (x < len / 2 - 0.9 * s - 0.05) {
    if (names.length && x > -len / 2 + names[0] * len) {
      names.shift();
      const a = x + 0.08 * s;
      x = a + 0.1 * s;
      for (let i = 0; i < 4; i++) group();
      const b = x + 0.06 * s, e = 0.09 * s, lo = y0 - 0.06 * s, hi = y0 + 1.06 * s;
      signs.push(shut([a + e, lo], [b - e, lo], [b, lo + e], [b, hi - e], [b - e, hi], [a + e, hi], [a, hi - e], [a, lo + e]), [[b + 0.05 * s, lo], [b + 0.05 * s, hi]]);
      x = b + 0.16 * s;
    } else group();
  }
  signs.push([[-len / 2, 0], [len / 2, 0]], [[-len / 2, h], [len / 2, h]]);
  // a stroke is a dark furrow two fingers wide with a lit lower lip
  for (const [mat, w, dx, dy, z] of [[M.lip, 0.0075, 0.005, -0.007, 0.0045], [M.cut, 0.0068, 0, 0, 0.0065]]) {
    g.mat(mat);
    for (const l of signs) {
      for (let i = 0; i + 1 < l.length; i++) {
        const [ax, ay] = l[i], [bx, by] = l[i + 1], d = Math.hypot(bx - ax, by - ay) || 1, tx = ((bx - ax) / d) * w, ty = ((by - ay) / d) * w;
        g.face([[ax - tx + ty, ay - ty - tx], [bx + tx + ty, by + ty - tx], [bx + tx - ty, by + ty + tx], [ax - tx - ty, ay - ty + tx]].map((q) => [q[0] + dx, q[1] + dy, z]));
      }
    }
  }
}

/**
 * The slab after three and a half thousand years: the plan `pts` (closed, x-z), `h` high, its edges rounded and chipped, the
 * lower edge and the front corners broken away. The band of the inscription (`BAND`) stays true; under it the granite is
 * streaked black by the weather.
 */
function wornSlab(g, pts, h, seed) {
  // the outline in even steps, the corners cut a little
  const line = [], step = 0.065;
  for (let i = 0; i < pts.length; i++) {
    const a = pts[i], b = pts[(i + 1) % pts.length], l = Math.hypot(b[0] - a[0], b[1] - a[1]);
    if (l < 1e-6) continue;
    const n = Math.max(1, Math.round(l / step));
    for (let q = 0; q < n; q++) line.push([a[0] + ((b[0] - a[0]) * q) / n, a[1] + ((b[1] - a[1]) * q) / n]);
  }
  const N = line.length, out = [];
  let area = 0;
  for (let i = 0; i < N; i++) area += line[i][0] * line[(i + 1) % N][1] - line[(i + 1) % N][0] * line[i][1];
  const turn = area > 0 ? 1 : -1;
  for (let i = 0; i < N; i++) {
    const a = line[(i + N - 1) % N], b = line[(i + 1) % N], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
    out.push([(turn * (b[1] - a[1])) / l, (-turn * (b[0] - a[0])) / l]);
  }
  const z1 = Math.max(...pts.map((p) => p[1])), hw = Math.max(...pts.map((p) => p[0]));
  const loss = (x, z, y) => {
    const n = (f, q) => noise3(x * f + q, y * f * 0.8 + seed * 17.3, z * f - q);
    const front = smooth(z1 - 0.9, z1 - 0.1, z), corner = Math.exp(-(((hw - Math.abs(x)) ** 2 + (z1 - z) ** 2) / 0.03));
    // the lower edge: broken away in long shells, higher and deeper towards the front, the bed of the break rough
    const q = noise3(x * 1.7 + 3.1, seed * 9.7, z * 1.7 - 3.1) + 0.45 * noise3(x * 5.3, 2 + seed * 3, z * 5.3), broke = smooth(0.72 - 0.12 * front, 1.08 - 0.08 * front, q);
    const up = 0.05 + 0.15 * broke, low = smooth(up, up * 0.45, y) * (0.014 + (0.05 + 0.055 * front) * broke * (0.7 + 0.6 * n(9, 2)));
    const top = smooth(h - 0.022, h, y) ** 2 * 0.009 + smooth(h - 0.09, h, y) ** 2 * 0.075 * Math.max(0, n(2.6, 8.7) - 0.12);
    return low + top + corner * (0.02 + 0.05 * smooth(0.12, 0.02, y) + 0.05 * smooth(h - 0.1, h, y) * Math.max(0, 0.4 + n(3, 1))) + 0.0035 * n(11, 5);
  };
  const ys = [0, 0.03, 0.055, 0.08, 0.105, 0.13, 0.155, 0.18, BAND.y, 0.36, BAND.y + BAND.h, h - 0.03, h - 0.018, h - 0.006, h];
  const rows = ys.map((y) => line.map((p, i) => {
    const d = loss(p[0], p[1], y);
    return [p[0] - out[i][0] * d, y, p[1] - out[i][1] * d];
  }));
  const F = new Finish(g, 1.2, true);
  grid(g, F, rows, { closed: true, flip: turn > 0, cav: rows.map((r, j) => r.map((p) => {
    // the streaks: tongues of dark that rise from the foot, each to a height of its own
    const q = noise3(p[0] * 3.7 + 9, seed * 5.1, p[2] * 3.7) + 0.6 * noise3(p[0] * 11, 3 + seed, p[2] * 11);
    return Math.max(j < 2 ? 0.35 : 0.05, 0.95 * smooth(0, 0.35, q) * smooth(0.26, 0.05, ys[j] + 0.1 * (0.5 - q)));
  })) });
  g.face(rows[rows.length - 1].map((p) => [p[0], h, p[2]]), { concave: true });
}

/** A sphinx on its slab with the band of hieroglyphs, at the origin, facing +z. */
function statue(g, M, seed, env) {
  const { z0, z1, hw, h, r } = SLAB;
  // the slab: square in front, rounded behind
  g.mat(M.aswan);
  const pts = [[hw, z1], [-hw, z1]];
  const n = g.seg(6, 3, 1);
  for (const sx of [-1, 1]) {
    for (let i = 0; i <= n; i++) {
      const a = (Math.PI / 2) * (i / n), t = sx < 0 ? a : Math.PI / 2 - a;
      pts.push([sx * (hw - r + r * Math.cos(t)), z0 + r - r * Math.sin(t)]);
    }
  }
  if (g.near) wornSlab(g, pts, h, seed);
  else g.prism({ pts, y0: 0, h, smooth: false });
  if (g.near) {
    const R = rng('sphinx-glyphs', seed);
    const lz = z1 - z0 - r - 0.1, zc = (z1 + z0 + r) / 2;
    g.push().at(hw, BAND.y, zc).rotY(90);
    glyphs(g, M, lz, BAND.h, R);
    g.pop();
    g.push().at(-hw, BAND.y, zc).rotY(-90);
    glyphs(g, M, lz, BAND.h, R);
    g.pop();
    g.push().at(0, BAND.y, z1);
    glyphs(g, M, 2 * hw - 0.3, BAND.h, R);
    g.pop();
  }
  g.mat(M.aswan);
  g.push().at(0, h, 0);
  if (!drawSculpt(g, env, 'sphinx-amenhotep', { far: sphinxFar, height: 4.15 })) g.sphinx({ l: L, crown: true, beard: 'broken', detail: 'medium', tail: seed ? 1 : -1 });
  g.pop();
}

/** A squared block from `a` to `b` (`[x, y, z]`), its upper edges and corners taken off by `c`: near level only. */
function block(g, a, b, c = 0.022) {
  const ring = (y, q) => [[a[0] + q, y, b[2] - q], [b[0] - q, y, b[2] - q], [b[0] - q, y, a[2] + q], [a[0] + q, y, a[2] + q]];
  const rows = g.near ? [ring(a[1], 0), ring(b[1] - c, 0), ring(b[1], c)] : [ring(a[1], 0), ring(b[1], 0)];
  for (let r = 0; r + 1 < rows.length; r++) {
    for (let i = 0; i < 4; i++) g.face([rows[r][i], rows[r][(i + 1) % 4], rows[r + 1][(i + 1) % 4], rows[r + 1][i]]);
  }
  g.face(rows[rows.length - 1]);
}

/** The parapet on the side `s` (1, -1): single blocks as high as the wall, the return to the pedestal and the corner. */
function parapet(g, M, s, ped) {
  const W = WALL, z0 = W.z - W.t / 2, z1 = W.z + W.t / 2, front = ped.z - PED.base.w / 2, back = ped.z + PED.base.w / 2;
  const put = (x0, x1, za, zb, h = W.h) => block(g, [Math.min(s * x0, s * x1), 0, za], [Math.max(s * x0, s * x1), h, zb]);
  if (!g.near) {
    g.mat(M.wall[0]);
    put(W.x0, W.x1, z0, z1);
    put(W.x1 - W.t, W.x1, z1, front);
    put(W.x1 - W.t, 21.2, back, W.river);
    return;
  }
  const R = rng('sphinx-parapet', s), n = 5, joint = 0.012;
  // the joints: a darker core a little inside
  g.mat(M.bed);
  g.box({ w: W.x1 - W.x0 - 0.04, h: W.h - 0.03, d: W.t - 0.03, x: (s * (W.x0 + W.x1)) / 2, z: W.z, open: 'b' });
  let x = W.x0;
  for (let i = 0; i < n; i++) {
    const e = i === n - 1 ? W.x1 : W.x0 + ((W.x1 - W.x0) * (i + 1 + R.range(-0.12, 0.12))) / n;
    g.mat(M.wall[Math.floor(R.next() * 3)]);
    put(x, e - (i === n - 1 ? 0 : joint), z0 + R.range(-0.003, 0.003), z1 + R.range(-0.003, 0.003), W.h - R.range(0, 0.006));
    x = e;
  }
  g.mat(M.wall[1]);
  put(W.x1 - W.t, W.x1, z1 + joint, front - 0.005);
  g.mat(M.wall[2]);
  put(W.x1 - W.t, 21.2, back + 0.005, W.river);
}

/** A bronze lamp column on the granite pier at the end of the parapet, standing on the origin. */
function lampColumn(g, M) {
  g.mat(M.pier);
  block(g, [-0.53, 0, -0.53], [0.53, 0.16, 0.53]);
  block(g, [-0.48, 0.16, -0.48], [0.48, 1.0, 0.48]);
  const y0 = 1.0;
  g.mat(M.bronze);
  if (g.far) {
    g.lathe({ profile: [[0.3, y0], [0.17, y0 + 0.3], [0.14, y0 + 2.4], [0.36, y0 + 2.8], [0, y0 + 2.86]], segments: 5 });
    return;
  }
  // `[height, radius, clawed feet, leaves, stems]`: a foot of four claws, the bulb of the papyrus in its leaves, the
  // shaft of eight stems, five bands, the open flower and the flat dish on it
  const ST = [
    [0, 0.2, 0.17], [0.035, 0.2, 0.18], [0.09, 0.19, 0.165], [0.15, 0.175, 0.11], [0.22, 0.16, 0.05], [0.28, 0.15, 0.015], [0.3, 0.172], [0.33, 0.176], [0.35, 0.155],
    [0.38, 0.165, 0, 0.012], [0.44, 0.2, 0, 0.022], [0.52, 0.212, 0, 0.026], [0.62, 0.2, 0, 0.026], [0.72, 0.18, 0, 0.018], [0.78, 0.166, 0, 0.004, 0.01],
    [1.2, 0.16, 0, 0, 0.014], [1.7, 0.15, 0, 0, 0.014], [2.18, 0.137, 0, 0, 0.013], [2.2, 0.15], [2.23, 0.153], [2.25, 0.14], [2.27, 0.15], [2.3, 0.153], [2.32, 0.14], [2.34, 0.15], [2.37, 0.153], [2.39, 0.138],
    [2.42, 0.142, 0, 0.012], [2.52, 0.16, 0, 0.018], [2.62, 0.195, 0, 0.022], [2.7, 0.245, 0, 0.022], [2.76, 0.31, 0, 0.014], [2.78, 0.37], [2.8, 0.392], [2.835, 0.396], [2.85, 0.385], [2.84, 0.33], [2.82, 0.2], [2.815, 0.02],
  ];
  const rows = g.lod === 'near' ? ST : ST.filter((_, i) => [0, 2, 4, 6, 10, 12, 15, 17, 19, 27, 30, 33, 35, 38].includes(i));
  const n = g.lod === 'near' ? 64 : 12;
  grid(g, new Finish(g, 1.2, true), rows.map(([y, r, claw = 0, leaf = 0, stem = 0]) => Array.from({ length: n }, (_, j) => {
    const a = (j / n) * Math.PI * 2, c = Math.cos(2 * a) ** 2, w = Math.abs(Math.cos(4 * a));
    const q = r + claw * c * c * c + leaf * (w ** 0.7 - 0.4) + stem * (w ** 0.6 - 0.5);
    return [Math.sin(a) * q, y0 + y, Math.cos(a) * q];
  })), { closed: true, flip: false });
}

/** The granite paving of the landing: rows of slabs in running bond, no two of quite the same length or tone. */
function paving(g, M) {
  if (g.far) return;
  for (const [x0, x1, z0, z1] of DECK) {
    if (!g.near) {
      g.mat(M.slabs[0]).box({ w: x1 - x0, h: 0.035, d: z1 - z0, x: (x0 + x1) / 2, z: (z0 + z1) / 2, open: 'b' });
      continue;
    }
    // the joints: a darker bed just under the slabs
    g.mat(M.bed).box({ w: x1 - x0, h: SLABS.h - 0.008, d: z1 - z0, x: (x0 + x1) / 2, z: (z0 + z1) / 2, open: 'b' });
    const R = rng('sphinx-landing', x0), rows = Math.max(1, Math.round((z1 - z0) / SLABS.row)), dz = (z1 - z0) / rows;
    for (let i = 0; i < rows; i++) {
      let x = x0;
      let l = SLABS.long * (i % 2 ? 0.5 : 1) * R.range(0.9, 1.1);
      while (x < x1 - 0.02) {
        // no sliver at the end of a row
        const e = x1 - (x + l) < 0.5 ? x1 : x + l;
        g.mat(M.slabs[Math.floor(R.next() * 3)]);
        g.box({ w: e - x - SLABS.joint, h: SLABS.h, d: dz - SLABS.joint, x: (x + e) / 2, z: z0 + (i + 0.5) * dz, open: 'b' });
        x = e;
        l = SLABS.long * R.range(0.85, 1.15);
      }
    }
  }
}

/** A half-round granite bench that opens towards +z, its back at z = 0; a winged lion at either end, facing the other. */
function bench(g, M, env) {
  const B = BENCH, D = Math.PI / 180;
  const n = g.seg(36, 12, 5);
  const arc = (ra, rb, half = B.half) => {
    const at = (r, i) => {
      const a = (-half + (2 * half * i) / n) * D;
      return [r * Math.sin(a), B.rOut - r * Math.cos(a)];
    };
    const pts = [];
    for (let i = 0; i <= n; i++) pts.push(at(ra, i));
    for (let i = n; i >= 0; i--) pts.push(at(rb, i));
    return pts;
  };
  g.mat(M.granite);
  // the seat on its base, the back with its coping
  g.prism({ pts: arc(B.rSeat, B.rIn + 0.08), y0: 0, h: B.seat - 0.1 });
  g.prism({ pts: arc(B.rSeat, B.rIn), y0: B.seat - 0.1, h: 0.1 });
  g.prism({ pts: arc(B.rOut, B.rSeat), y0: 0, h: B.back - 0.1 });
  g.prism({ pts: arc(B.rOut + 0.04, B.rSeat - 0.04, B.half + 0.8), y0: B.back - 0.1, h: 0.1 });
  const l = B.lion;
  for (const s of [-1, 1]) {
    g.mat(M.granite);
    g.box({ w: 0.72, h: l.base, d: 0.56, x: s * (l.x - 0.12), z: l.z });
    if (g.far) continue; // a pixel or two
    g.mat(M.statue);
    g.push().at(s * l.x, l.base + 0.035, l.z).rotY(-90 * s);
    const from = g.nv;
    if (!drawSculpt(g, env, 'quay-lion', { height: l.h })) g.griffin({ total: 0.95, wing: 1.1, tail: s, detail: 'medium' });
    ownLight(g, from);
    g.pop();
  }
}

export const sculpts = (q) => sculptFiles(['sphinx-amenhotep', 'quay-lion'], q, (name) => new URL(`./beasts/${name}.vws`, import.meta.url));

export function build(k, env) {
  const g = k.geo(env);
  const M = {
    // floodlight weights live in the materials (`g.mat` sets the weight): the sphinxes are what is lit, their
    // pedestals half as much (at one weight the pale granite burned white), the bronze furniture hardly
    granite: k.mat(k.KIND.stone, '#A8938B', { pattern: k.PATTERN.ashlar, param: 45, flood: 0.3 }),
    // (the pedestals: coarse red granite with dark flecks, the photographs show it from across the street)
    die: ['#A67F70', '#9E7F73'].map((c) => k.mat(k.KIND.stone, c, { param: 3, flood: 0.3 })),
    wall: ['#A18A80', '#A99086', '#98827A'].map((c) => k.mat(k.KIND.stone, c, { flood: 0.3 })),
    pier: k.mat(k.KIND.stone, '#A39A94', { flood: 0.3 }),
    slabs: ['#98877F', '#A08F87', '#8F8078'].map((c) => k.mat(k.KIND.stone, c, { flood: 0.25 })),
    bed: k.mat(k.KIND.stone, '#5E524C', { flood: 0.2 }),
    // (param 3: coarse granite, matt, its crystals read from across the landing; polished it looked like chocolate in
    // the sun. The lamps at night model it like marble)
    aswan: k.mat(k.KIND.stone, '#BAA69B', { param: 3, flood: 0.8 }),
    cut: k.mat(k.KIND.stone, '#715B52', { flood: 0.3 }),
    lip: k.mat(k.KIND.stone, '#C2A295', { flood: 0.6 }),
    letters: k.mat(k.KIND.stone, '#4A3B36', { flood: 0.3 }),
    bronze: k.mat(k.KIND.patina, '#3C463C', { flood: 0.35 }),
    statue: k.mat(k.KIND.patina, '#3C463C', { flood: 0.35 }),
  };
  paving(g, M);
  SPH.forEach((s, i) => {
    g.push().at(s.x, 0, s.z);
    // the pedestal: a course as high as the parapet and a plain block on it, no cornice
    const b = PED.base, under = g.nv;
    g.mat(M.die[1]);
    block(g, [-b.l / 2, 0, -b.w / 2], [b.l / 2, b.h, b.w / 2]);
    g.mat(M.die[0]);
    block(g, [-PED.l / 2, b.h, -PED.w / 2], [PED.l / 2, PED.h, PED.w / 2], 0.03);
    ownLight(g, under);
    // the sphinx on top, looking along the embankment at its twin
    g.push().at(0, PED.h, 0).rotY(s.face > 0 ? 90 : -90);
    const from = g.nv;
    statue(g, M, i, env);
    ownLight(g, from);
    g.pop();
    g.pop();
  });
  if (!g.far) for (const s of SPH) parapet(g, M, Math.sign(s.x), s);
  for (const [x, z] of LAMPS) {
    g.push().at(x, 0, z);
    const from = g.nv;
    lampColumn(g, M);
    ownLight(g, from);
    g.pop();
  }
  for (const [x, z] of BENCHES) {
    g.push().at(x, 0, z);
    bench(g, M, env);
    g.pop();
  }
  // the inscriptions: on the long side of each pedestal that faces the street
  if (!g.far) {
    for (const s of SPH) {
      g.push().at(s.x, 0, s.z - PED.w / 2 - 0.01).rotY(180);
      g.text({ text: TEXT, x: 0, y: 1.98, z: 0, h: 0.13, w: PED.l - 1.2, mat: M.letters, font: 'serif' });
      g.pop();
    }
  }
  return g;
}

export function collision(c) {
  for (const s of SPH) {
    c.box({ x: s.x, z: s.z, w: PED.base.l, d: PED.base.w, y0: 0, y1: PED.h });
    // the parapet, its return to the pedestal, the block at the corner of the embankment
    const q = Math.sign(s.x), W = WALL, z1 = W.z + W.t / 2, front = s.z - PED.base.w / 2, back = s.z + PED.base.w / 2;
    c.box({ x: (q * (W.x0 + W.x1)) / 2, z: W.z, w: W.x1 - W.x0, d: W.t, y0: 0, y1: W.h });
    c.box({ x: q * (W.x1 - W.t / 2), z: (z1 + front) / 2, w: W.t, d: front - z1, y0: 0, y1: W.h });
    c.box({ x: (q * (W.x1 - W.t + 21.2)) / 2, z: (back + W.river) / 2, w: 21.2 - W.x1 + W.t, d: W.river - back, y0: 0, y1: W.h });
  }
  for (const [x, z] of LAMPS) c.box({ x, z, w: 1.0, d: 1.0, y0: 0, y1: 3.9 });
  for (const [x, z] of BENCHES) {
    const e = BENCH.rOut * Math.sin((BENCH.half * Math.PI) / 180);
    c.box({ x, z: z + 0.35, w: 2.9, d: 0.8, y0: 0, y1: BENCH.back });
    for (const s of [-1, 1]) {
      c.box({ x: x + s * (e - 0.5), z: z + 0.95, w: 1.0, d: 1.3, y0: 0, y1: BENCH.back });
      c.box({ x: x + s * (BENCH.lion.x + 0.05), z: z + BENCH.lion.z, w: 1.0, d: 0.5, y0: 0, y1: 1.3 });
    }
  }
}
