/**
 * «Ленин на броневике»: the monument of 1926 on Lenin Square before the Finland Station (sculptor Sergei Evseev, architects Vladimir Shchuko and
 * Vladimir Gelfreich), docs/style/landmarks.md §4.6, row `finlyandsky-station`: the first great monument to Lenin, on the spot where he spoke from an
 * armoured car on the night of 3 April 1917.
 *
 * Real data: the OSM `memorial` node (planar 2212.82, 1670.04), 260 m south of the station; the hole in the mapped lawn round it, 6.4 x 7.0 m, is the
 * plate the monument stands on, turned by 195-196°. The way it looks: down the square to the Neva.
 *
 * The figure is clay in code (scripts/monuments/lenin.js), baked into `finlyandsky-lenin/sculpts/`. The car is no copy of one but a suprematist pile of
 * polished blocks of dark granite. Their corners were measured: eight photographs [S: Wikimedia Commons, category of the monument] were fitted together with
 * the marks of the figure and the blocks (scripts/monuments/lenin.marks.json), so every corner below is a point of that solution, give or take 10 cm:
 *
 *   - the turret, a drum of bronze with a rim, hangs with its right side over the edge; two bronze cheeks of the machine-gun port stand out of it;
 *   - before it the sloping armour plate with the words of 1917, wider above, leaning out over a pier; at its left a small block on the same pier;
 *   - behind the turret the great block, highest on his left, falling back and away on all sides; a low one at its foot behind;
 *   - under it a plinth on his left, a low kerb round a bed on his right, a broad plate on the lawn.
 *
 * Local frame: origin = the OSM node at pavement level, +z = the way the armour plate looks (azimuth 196), +x = his left. Units of the clay (a man of 1.8)
 * are 2.222 m: a figure of 4 m on 4.9 m of car.
 */
import { drawSculpt, sculptFiles } from '../../../world/landmark/sculpt.js';
import lenin from './finlyandsky-lenin/sculpts/lenin-turret.far.js';

/** Metres of one unit of the clay, the height of its zero (the top of the turret) in units, where the axis of the turret stands on the plate (metres). */
const S = 4 / 1.8, UP = 2.2, AXIS = [-0.04, 0.3];
/** The turret: radius of the drum, of the rim, of the disc under the feet, its lower edge. */
const TURRET = { r: 0.383, rim: 0.396, disc: 0.33, low: -0.88 };
/** The blocks as eight corners each: above front right, front left, back left, back right (his right and left), then the same below. */
const BLOCKS = {
  plate: [[-0.2, -0.421, 0.704], [0.307, -0.43, 0.704], [0.255, -0.45, 0.2], [-0.224, -0.464, 0.31], [-0.205, -1.1, 0.53], [0.274, -1.1, 0.53], [0.262, -1.105, 0.05], [-0.225, -1.109, 0.053]],
  small: [[0.27, -0.637, 0.36], [0.548, -0.653, 0.383], [0.535, -0.7, 0.05], [0.26, -0.7, 0.03], [0.25, -1.095, 0.3], [0.519, -1.095, 0.3], [0.53, -1.095, 0.0], [0.25, -1.095, 0.0]],
  pier: [[0.02, -1.095, 0.404], [0.53, -1.095, 0.36], [0.55, -1.095, 0.0], [0.02, -1.095, 0.0], [-0.05, -2.08, 0.27], [0.49, -2.08, 0.255], [0.5, -2.08, -0.12], [-0.05, -2.08, -0.12]],
  great: [[-0.19, -0.35, -0.02], [0.712, -0.31, 0.165], [0.59, -0.5, -0.9], [-0.161, -0.476, -0.79], [-0.33, -1.0, 0.0], [0.672, -1.0, 0.075], [0.6, -1.13, -0.98], [-0.245, -1.13, -0.965]],
  greatLow: [[-0.345, -1.0, 0.06], [0.672, -1.0, 0.075], [0.6, -1.13, -0.98], [-0.245, -1.13, -0.965], [-0.4, -2.1, -0.06], [0.612, -2.1, -0.065], [0.62, -2.1, -1.12], [-0.376, -2.1, -1.22]],
  wedge: [[0.57, -1.5, -0.74], [0.823, -1.5, -0.74], [0.77, -1.56, -1.72], [0.4, -1.56, -1.72], [0.57, -2.1, -0.86], [0.775, -2.1, -0.89], [0.79, -2.1, -1.78], [0.4, -2.1, -1.78]],
  behind: [[-0.33, -1.49, -0.95], [0.6, -1.5, -0.95], [0.6, -1.55, -1.71], [-0.33, -1.53, -1.71], [-0.37, -2.1, -1.0], [0.6, -2.1, -1.0], [0.6, -2.1, -1.78], [-0.43, -2.1, -1.8]],
  plinth: [[0.256, -1.81, 0.848], [1.035, -1.81, 0.835], [1.045, -1.83, -0.72], [0.1, -1.83, -0.72], [0.256, -2.1, 0.848], [1.035, -2.1, 0.835], [1.045, -2.1, -0.72], [0.1, -2.1, -0.72]],
};
/** Joints of the slabs: [block, height, the sides that show it] (0 front, 1 his left, 2 back, 3 his right). */
const JOINTS = [['pier', -1.46, [0, 1]], ['pier', -1.115, [0, 1]], ['great', -0.995, [1, 2, 3]], ['greatLow', -1.52, [0, 1, 2, 3]], ['great', -0.72, [3]]];

export const meta = {
  id: 'finlyandsky-lenin',
  name: 'Ленин на броневике',
  replaces: [],
  at: { e: 2212.82, n: 1670.04 },
  facing: 196,
  ground: 'curb',
  radius: 8,
  height: UP * S + 4.05,
  nearTo: 80,
  midTo: 500,
  clear: [{ x: 0, z: 0, r: 5, props: true }],
  flood: { color: '#FFF0DC', strength: 0.75 },
  studio: { detail: [0, 7, 0, 9, 160, 8] },
};

/** The file of each level (`sculpt.js`). */
export const sculpts = (q) => sculptFiles(['lenin-turret'], q, (name) => new URL(`./finlyandsky-lenin/sculpts/${name}.vws`, import.meta.url));

export function build(k, env) {
  const g = k.geo(env), K = k.KIND;
  const Q = {
    granite: k.mat(K.polished, '#3C3733', { flood: 0.6 }), plate: k.mat(K.polished, '#4B4E45', { flood: 0.75 }), rough: k.mat(K.stone, '#4D4844', { flood: 0.4 }),
    joint: k.mat(K.stone, '#7A746C', { flood: 0.5 }), letters: k.mat(K.stone, '#26231F', { flood: 0.4 }), earth: k.mat(K.stone, '#4E4A35', { flood: 0.3 }),
    // cast bronze: brown under a grey-green patina, greener on the turret where the rain runs off the figure
    bronze: k.mat(K.patina, '#525B4F', { flood: 1.1 }), turret: k.mat(K.patina, '#5F7365', { flood: 0.95 }),
  };
  g.push().at(AXIS[0], UP * S, AXIS[1]).scale(S);
  car(g, Q);
  turret(g, Q);
  g.mat(Q.bronze);
  if (!drawSculpt(g, env, 'lenin-turret', { far: lenin, height: 1.82 }) && !g.far) {
    g.push().rotY(20);
    g.figure({ h: 1.8, detail: g.near ? 'high' : 'low', seed: 26, robe: 'coat', coatLen: 0.22, hair: 'bald', beard: 'short', handR: 'open', pose: { base: 'stand', armR: [100, 40, 8], armL: [35, 25, 110], look: -40 } });
    g.pop();
  }
  g.pop();
  g.flood(1);
  return g;
}

/** Six faces between the corners of a block (see BLOCKS); `skip` leaves some out: 0..3 the sides, 't', 'b'. */
function block(g, [a, b, c, d, A, B, C, D], skip = 'b') {
  if (!skip.includes('t')) g.quad(a, b, c, d);
  [[A, B, b, a], [B, C, c, b], [C, D, d, c], [D, A, a, d]].forEach((f, i) => { if (!skip.includes(i)) g.quad(...f); });
  if (!skip.includes('b')) g.quad(D, C, B, A);
}

/** The blocks of granite. */
function car(g, Q) {
  // the plate on the lawn: 6.4 x 7 m
  g.mat(Q.rough);
  const px = 1.44, z0 = -1.71, z1 = 1.43;
  g.box({ w: 2 * px, h: 0.1, d: z1 - z0, y: -UP, x: 0.02, z: (z0 + z1) / 2, open: 'b' });
  g.mat(Q.granite);
  if (g.far) {
    block(g, [[-0.19, -0.35, 0.0], BLOCKS.great[1], BLOCKS.great[2], BLOCKS.great[3], ...BLOCKS.greatLow.slice(4)]);
    block(g, [...BLOCKS.plate.slice(0, 4), BLOCKS.pier[4], BLOCKS.pier[5], BLOCKS.pier[6], BLOCKS.pier[7]], 'b2');
    block(g, BLOCKS.plinth, 'b3');
    return;
  }
  block(g, BLOCKS.great); block(g, BLOCKS.greatLow, 'b'); block(g, BLOCKS.pier, 'bt'); block(g, BLOCKS.small, 'b3'); block(g, BLOCKS.wedge, 'b3'); block(g, BLOCKS.behind, 'b1'); block(g, BLOCKS.plinth, 'b3');
  g.mat(Q.plate);
  block(g, BLOCKS.plate, '');
  if (g.near) {
    // the joints: thin light lines of mortar a little proud of the stone
    g.mat(Q.joint);
    for (const [name, y, sides] of JOINTS) {
      const q = BLOCKS[name], at = (i, h) => { const a = q[i], b = q[i + 4], t = (h - a[1]) / (b[1] - a[1]); return [a[0] + (b[0] - a[0]) * t, h, a[2] + (b[2] - a[2]) * t]; };
      for (const s of sides) {
        const i = s, j = (s + 1) % 4, a = at(i, y - 0.0022), b = at(j, y - 0.0022), c = at(j, y + 0.0022), d = at(i, y + 0.0022), n = [-(a[2] - b[2]), 0, a[0] - b[0]], l = -0.0016 / Math.hypot(n[0], n[2]), o = (p) => [p[0] + n[0] * l, p[1], p[2] + n[2] * l];
        g.quad(o(a), o(b), o(c), o(d));
      }
    }
    // the words he spoke, raised on the armour plate
    const [a, b, , , A, B] = BLOCKS.plate, mid = (p, q, t) => p.map((v, i) => v + (q[i] - v) * t), top = mid(a, b, 0.5), low = mid(A, B, 0.5), h = Math.hypot(top[1] - low[1], top[2] - low[2]);
    g.push().at(low[0], low[1], low[2]).rotX((Math.atan2(top[2] - low[2], top[1] - low[1]) * 180) / Math.PI);
    const L = (text, x, y, th, w, align = 'left') => g.text({ text, h: th, w, x, y, z: -0.0085, mat: Q.letters, font: 'sans', bold: true, align, spacing: 0.02 });
    L('ДА ЗДРАВСТВУЕТ', -0.225, h - 0.09, 0.026, 0.27); L('СОЦИАЛИСТИЧЕСКАЯ', -0.215, h - 0.13, 0.026, 0.31); L('РЕВОЛЮЦИЯ ВО', -0.11, h - 0.17, 0.026, 0.26); L('ВСЁМ МИРЕ!', -0.11, h - 0.21, 0.026, 0.21);
    L('В. И. ЛЕНИН', 0.2, 0.09, 0.024, 0.22, 'right'); L('1917', 0.19, 0.05, 0.024, 0.075, 'right');
    g.pop();
  }
  kerb(g, Q);
}

/** The low kerb round the bed on his right: straight before, round behind. */
function kerb(g, Q) {
  const path = [[0.26, 0.87], [-0.55, 0.87]], n = g.near ? 9 : 4;
  for (let i = 1; i <= n; i++) { const a = (i / n) * Math.PI * 0.5; path.push([-0.55 - Math.sin(a) * 0.45, 0.42 + Math.cos(a) * 0.45]); }
  path.push([-1.0, -0.65]);
  for (let i = 1; i <= n; i++) { const a = (i / n) * Math.PI * 0.5; path.push([-1.0 + (1 - Math.cos(a)) * 0.5, -0.65 - Math.sin(a) * 0.5]); }
  path.push([-0.4, -1.15]);
  const inner = path.map(([x, z], i) => { const p = path[Math.max(0, i - 1)], q = path[Math.min(path.length - 1, i + 1)], dx = q[0] - p[0], dz = q[1] - p[1], l = Math.hypot(dx, dz); return [x - (dz / l) * 0.08, z + (dx / l) * 0.08]; }), y0 = -2.1, y1 = -1.95, ye = -2.0;
  g.mat(Q.rough);
  for (let i = 0; i + 1 < path.length; i++) {
    const [a, b, c, d] = [path[i], path[i + 1], inner[i + 1], inner[i]], P = (p, y) => [p[0], y, p[1]];
    g.quad(P(b, y0), P(a, y0), P(a, y1), P(b, y1)); g.quad(P(a, y1), P(d, y1), P(c, y1), P(b, y1)); g.quad(P(d, ye), P(c, ye), P(c, y1), P(d, y1));
  }
  g.mat(Q.earth);
  const c = [-0.35, -0.1];
  for (let i = 0; i + 1 < inner.length; i++) g.face([[inner[i + 1][0], ye, inner[i + 1][1]], [inner[i][0], ye, inner[i][1]], [c[0], ye, c[1]]]);
}

/** The drum of bronze with its rim, the disc under the feet, the two cheeks of the gun port and their brackets. */
function turret(g, Q) {
  const T = TURRET, n = g.seg(48, 22, 8);
  g.mat(Q.turret);
  if (g.far) { g.lathe({ profile: [[T.r, T.low], [T.r, 0], [0, 0]], segments: n }); return; }
  g.lathe({ profile: g.near ? [[0, T.low], [T.r - 0.012, T.low], [T.r, T.low + 0.012], [T.r, -0.148], [T.rim, -0.146], [T.rim, -0.05], [T.rim - 0.012, -0.036], [T.disc + 0.008, -0.034], [T.disc, -0.026], [T.disc, -0.008], [T.disc - 0.01, 0], [0, 0]]
    : [[0, T.low], [T.r, T.low], [T.r, -0.148], [T.rim, -0.146], [T.rim, -0.036], [T.disc, -0.034], [T.disc, 0], [0, 0]], segments: n, crease: 35 });
  // each cheek: a plate from the drum outwards, a hand high there and twice that at its free end
  for (const [root, tip] of [[[-0.34, 0.02], [-0.7, 0.13]], [[-0.27, 0.24], [-0.6, 0.41]]]) {
    const d = [tip[0] - root[0], tip[1] - root[1]], l = Math.hypot(...d), w = [(-d[1] / l) * 0.014, (d[0] / l) * 0.014], P = (t, y, s) => [root[0] + d[0] * t + w[0] * s, y, root[1] + d[1] * t + w[1] * s];
    const edge = g.near ? [[0, -0.34], [0.95, -0.385], [0.99, -0.375], [1, -0.36], [1, -0.215], [0.99, -0.2], [0.95, -0.19], [0, -0.27]] : [[0, -0.34], [1, -0.385], [1, -0.19], [0, -0.27]];
    g.face(edge.map(([t, y]) => P(t, y, -1)).reverse()); g.face(edge.map(([t, y]) => P(t, y, 1)));
    for (let i = 0; i < edge.length; i++) { const a = edge[i], b = edge[(i + 1) % edge.length]; g.quad(P(...a, 1), P(...a, -1), P(...b, -1), P(...b, 1)); }
  }
  if (g.near) for (const [a, x, z] of [[-42, -0.262, 0.29], [-101, -0.378, -0.075]]) { g.push().at(x, -0.375, z).rotY(a); g.box({ w: 0.14, h: 0.065, d: 0.045 }); g.pop(); }
}

export function collision(c) {
  const w = (x) => AXIS[0] + x * S, d = (z) => AXIS[1] + z * S, box = (x0, x1, z0, z1, y1, y0 = 0) => c.box({ x: w((x0 + x1) / 2), z: d((z0 + z1) / 2), w: (x1 - x0) * S, d: (z1 - z0) * S, y0, y1: (UP + y1) * S });
  box(-1.42, 1.46, -1.71, 1.43, -2.1);
  box(0.1, 1.04, -0.72, 0.84, -1.82);
  box(-0.4, 0.82, -1.75, 0.4, -1.5);
  box(-0.35, 0.65, -1.0, 0.3, -0.35);
  box(-0.23, 0.31, 0.2, 0.71, -0.42, 1.09 * S);
}
