/**
 * The sculpture at the foot of one Rostral Column: two rivers of Pudost stone (S. K. Sukhanov's workshop after J. Thibault and I. Camberlain, 1805–1810), each on
 * its rock against the pedestal, the green oars of the two men, all the rostra (two with winged sirens out of the pedestal, four with a beast and a ram and two
 * with the head of a sea god on the shaft), and the chains between the bollards.
 *
 * The rivers and the prows are clay in code after photographs (scripts/monuments/river/*.js, siren.js, rostrum.js), baked once (landmark/sculpt.js).
 * A model of its own for each column, apart from the columns: the pair stands 200 m apart and only the one a walker stands at needs its near level.
 */
import { drawSculpt, sculptFiles } from '../../../../world/landmark/sculpt.js';
import { COLS, FACING, H, PED, CLAY, DROP, SIREN, TIERS, GREEN, radiusAt, planar, bollards } from './plan.js';
import volga from './sculpts/volga.far.js';
import neva from './sculpts/neva.far.js';
import dnieper from './sculpts/dnieper.far.js';
import volkhov from './sculpts/volkhov.far.js';
import siren from './sculpts/siren.far.js';
import boar from './sculpts/rostrum-boar.far.js';
import mask from './sculpts/rostrum-mask.far.js';

const FAR = { volga, neva, dnieper, volkhov, siren, 'rostrum-boar': boar, 'rostrum-mask': mask };
/** Heights of the baked figures in their clay. */
const TALL = { volga: 1.655, neva: 1.729, dnieper: 1.57, volkhov: 2.009, siren: 1.996, 'rostrum-boar': 1.9, 'rostrum-mask': 1.82 };

/**
 * The oars of the men, green iron, in the clay of their figures (measured on two photographs each): the top of the shaft, where it enters the blade, the foot of the
 * blade, the tips of the two horns; radii of the shaft; heights of the bands on it as shares of the shaft.
 */
const OARS = {
  dnieper: { top: [0.603, 1.03, 0.655], neck: [0.535, 0.548, 0.588], foot: [0.468, 0.2, 0.535], a: [0.388, 0.621, 0.593], b: [0.653, 0.579, 0.532], r: [0.026, 0.033], bands: [0.03, 0.09], shape: 'spear' },
  volkhov: { top: [-0.445, 1.885, 0.5], neck: [-0.52, 0.484, 0.72], foot: [-0.556, 0.005, 0.79], a: [-0.639, 0.454, 0.607], b: [-0.418, 0.493, 0.907], r: [0.017, 0.028], bands: [0.18, 0.385], ball: 0.03, shape: 'spade' },
};
/** Half a blade: across (1 = the tip of the horn), along (0 = the neck, 1 = the foot); the horns stand above the neck. */
const BLADE = {
  spear: [[0.1, 0.0], [0.34, 0.03], [0.6, -0.04], [1, -0.24], [0.95, 0.02], [0.84, 0.3], [0.7, 0.56], [0.52, 0.76], [0.28, 0.92], [0, 1]],
  spade: [[0.1, 0.02], [0.4, 0.0], [0.7, -0.03], [1, -0.06], [0.97, 0.12], [0.95, 0.42], [0.86, 0.66], [0.62, 0.84], [0.34, 0.95], [0, 1]],
};

const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], mad = (a, d, t) => [a[0] + d[0] * t, a[1] + d[1] * t, a[2] + d[2] * t], len = (a) => Math.hypot(...a);
const norm = (a) => { const l = len(a) || 1; return [a[0] / l, a[1] / l, a[2] / l]; }, cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];

function oar(g, o) {
  const d = norm(sub(o.foot, o.neck)), L = len(sub(o.foot, o.neck));
  let s = sub(o.b, o.a); s = norm(mad(s, d, -dot(s, d)));
  let n = norm(cross(s, d)); if (n[2] < 0) n = n.map((v) => -v);
  const half = Math.max(Math.abs(dot(sub(o.b, o.neck), s)), Math.abs(dot(sub(o.a, o.neck), s))), t = 0.014, outline = BLADE[o.shape];
  const at = (u, v, w) => mad(mad(mad(o.neck, s, u * half), d, v * L), n, w);
  // the shaft with its bands
  const k = g.seg(10, 6, 4), P = (f) => [0, 1, 2].map((i) => o.top[i] + (o.neck[i] - o.top[i]) * f), rad = (f) => o.r[0] + (o.r[1] - o.r[0]) * f;
  g.tube({ path: [P(0), P(0.5), P(1), at(0, 0.5, 0), at(0, 0.96, 0)], radii: [rad(0), rad(0.5), rad(1), 0.017, 0.006], segments: k });
  if (g.near) for (const f of o.bands) g.tube({ path: [P(f - 0.012), P(f - 0.008), P(f + 0.008), P(f + 0.012)], radii: [rad(f), rad(f) * 1.32, rad(f) * 1.32, rad(f)], segments: k });
  if (o.ball) { const c = P(0); g.tube({ path: [[c[0], c[1] - o.ball, c[2]], [c[0], c[1] - o.ball * 0.5, c[2]], [c[0], c[1] + o.ball * 0.4, c[2]], [c[0], c[1] + o.ball, c[2]], [c[0], c[1] + o.ball * 1.3, c[2]]], radii: [o.r[0], o.ball, o.ball, o.ball * 0.7, 0.002], segments: k }); }
  // the blade: two faces that rise to the middle, a rounded edge
  for (const q of [1, -1]) {
    const pts = outline.map(([u, v]) => [u * q, v]), rib = outline.map(([, v]) => [0, Math.min(1, Math.max(0, v))]);
    for (const w of [1, -1]) {
      for (let i = 0; i < pts.length - 1; i++) {
        const a = at(...pts[i], w * t * 0.5), b = at(...pts[i + 1], w * t * 0.5), c = at(...rib[i + 1], w * t * 1.5), e = at(...rib[i], w * t * 1.5), flip = q * w * (dot(cross(s, d), n) > 0 ? 1 : -1) > 0;
        const f = Math.abs(rib[i][1] - rib[i + 1][1]) < 1e-6 ? [a, b, c] : [a, b, c, e];
        g.face(flip ? f : f.slice().reverse());
      }
    }
    for (let i = 0; i < pts.length - 1; i++) { const f = [at(...pts[i], t * 0.5), at(...pts[i + 1], t * 0.5), at(...pts[i + 1], -t * 0.5), at(...pts[i], -t * 0.5)]; g.face(q * (dot(cross(s, d), n) > 0 ? 1 : -1) > 0 ? f.reverse() : f); }
  }
}

/** A chain that sags between two bollards: links of round iron, every other one on edge. */
function chain(g, a, b, y) {
  const L = Math.hypot(b[0] - a[0], b[1] - a[1]), u = [(b[0] - a[0]) / L, (b[1] - a[1]) / L], hang = 0.115 * L + 0.06, y0 = 0.32, y1 = L - 0.32;
  const P = (t) => { const s = y0 + (y1 - y0) * t; return [a[0] + u[0] * s, y - hang * 4 * t * (1 - t), a[1] + u[1] * s]; };
  if (!g.near) { g.tube({ path: [0, 0.25, 0.5, 0.75, 1].map(P), r: 0.022, segments: 3 }); return; }
  const n = Math.max(5, Math.round((y1 - y0) / 0.165));
  for (let i = 0; i < n; i++) {
    const p = P(i / n), q = P((i + 1) / n), c = [0, 1, 2].map((k) => (p[k] + q[k]) / 2), d = norm(sub(q, p)), side = norm(cross(d, [0, 1, 0])), up = cross(side, d), w = i % 2 ? side : up, l = len(sub(q, p)) * 0.5 + 0.026, path = [];
    for (let j = 0; j < 8; j++) { const t = ((j + 0.5) / 8) * 2 * Math.PI, x = Math.cos(t), z = Math.sin(t); path.push(mad(mad(c, d, l * Math.sign(x) * Math.abs(x) ** 0.8), w, 0.055 * z)); }
    g.tube({ path, r: 0.0135, closed: true, segments: 3 });
  }
}

/** The kit's gods of before, while the files are on their way. */
function standIn(g, who) {
  const T = 10, woman = who === 'volga' || who === 'neva';
  g.box({ w: 3.55, h: 1.6, d: 1.9, y: 0, z: 1.0 });
  if (g.far) { g.box({ w: 2.0, h: 4.2, d: 1.6, y: 0, z: 1 }); return; }
  g.push().at(0, 1.5 - T * 0.5, 1.9);
  g.figure(woman
    ? { h: T, detail: 'high', seed: 11, female: true, robe: 'long', mantle: 'L', hair: 'parted', headdress: who === 'volga' ? 'wreath' : 'diadem', holdR: { type: 'staff', h: 0.62 }, pose: { base: 'seated', armR: [35, 25, 60], armL: [15, 30, 45], lean: -4, look: 6, bow: 6 } }
    : { h: T, detail: 'high', seed: 16, robe: 'none', mantle: { over: 'L', hem: 0.3 }, build: 'heroic', beard: 'long', hair: 'curls', holdR: { type: 'staff', h: 0.62 }, pose: { base: 'seated', armR: [55, 30, 75], armL: [12, 35, 30], lean: -6, look: -10, bow: 8 } });
  g.pop();
}

/** A plain prow of the shaft, while the files are on their way: a round belly, a strap rolled back. */
function kitProw(g) {
  const n = g.seg(8, 5, 3), W = 1.45, z0 = -0.8, D = 2.4, rings = [];
  for (let i = 0; i <= n; i++) { const t = (i / n) * 0.99, w = W * Math.pow(1 - Math.pow(t, 2.3), 0.62), k = -2.3 + 1.5 * Math.pow(t, 2.6), ring = []; for (let j = 0; j <= 8; j++) { const a = (j / 8) * Math.PI; ring.push([Math.cos(a) * w, 0.35 + (k - 0.35) * Math.sin(a), z0 + D * t]); } rings.push(ring); }
  g.loft({ rings, closed: true, smooth: true, capEnd: true });
  g.box({ w: 0.7, h: 1.4, d: 0.3, y: 0.2, z: 1.45 });
}

/** The four parts of a landmark model for the column `which`. */
export function rivers(which) {
  const c = COLS[which], NAMES = [c.woman, c.man, 'siren', 'rostrum-boar', 'rostrum-mask'];
  const meta = {
    id: `rostral-rivers-${which}`,
    name: which === 'north' ? 'Волга и Днепр у Ростральной колонны' : 'Нева и Волхов у Ростральной колонны',
    replaces: [],
    at: planar(c.x, c.z),
    facing: FACING,
    ground: 'curb',
    radius: 11.5,
    height: 28,
    nearTo: 56,
    midTo: 330,
    flood: { color: '#FFE2B8', strength: 1.05 },
    studio: { detail: [-6.4, 4.4, 0, 9, 8, 2] },
  };
  const sculpts = (q) => sculptFiles(NAMES, q, (name) => new URL(`./sculpts/${name}.vws`, import.meta.url));

  function build(k, env) {
    const g = k.geo(env), { KIND } = k;
    const stone = k.mat(KIND.porous, '#CFC5B1'), green = k.mat(KIND.patina, GREEN), iron = k.mat(KIND.iron, '#23272A');
    for (const [who, turn] of [[c.woman, -90], [c.man, 90]]) {
      g.push().rotY(turn).at(0, H.slab - DROP[who] * CLAY, PED).mat(stone).flood(1).ao(1);
      g.push().scale(CLAY);
      const got = drawSculpt(g, env, who, { far: FAR[who], height: TALL[who] });
      if (OARS[who] && got) { g.at(0, DROP[who], 0).mat(green).flood(0.45); oar(g, OARS[who]); }
      g.pop();
      if (!got) standIn(g, who);
      g.pop();
    }
    for (const turn of [0, 180]) {
      g.push().rotY(turn).at(0, H.slab, PED).mat(green).flood(0.45).ao(1);
      g.push().scale(SIREN);
      const got = drawSculpt(g, env, 'siren', { far: FAR.siren, height: TALL.siren });
      g.pop();
      if (!got) g.wedge({ w: 2.0, h: 1.8, d: 1.8, y: 1.0, z: 0.9, apex: 0, hip: 0 });
      g.pop();
    }
    for (const t of TIERS) for (const turn of [0, 180]) {
      g.push().rotY(t.turn + turn).at(0, t.y, radiusAt(t.y)).mat(green).flood(0.45).ao(1);
      g.push().scale(SIREN);
      const got = drawSculpt(g, env, `rostrum-${t.kind}`, { far: FAR[`rostrum-${t.kind}`], height: TALL[`rostrum-${t.kind}`] });
      g.pop();
      if (!got) kitProw(g);
      g.pop();
    }
    if (!g.far) {
      g.mat(iron).flood(0.4);
      const b = bollards();
      b.forEach((p, i) => chain(g, p, b[(i + 1) % b.length], H.terrace + 0.86));
    }
    return g;
  }

  function collision(q) {
    for (const s of [1, -1]) {
      q.box({ x: s * (PED + 1.25), z: 0, w: 2.5, d: 3.0, y0: H.slab, y1: H.slab + 2.0 });
      q.box({ x: s * (PED + 1.0), z: 0, w: 1.4, d: 1.8, y0: H.slab + 2.0, y1: H.slab + 4.3 });
      q.box({ x: 0, z: s * (PED + 0.9), w: 2.0, d: 1.8, y0: H.slab + 1.0, y1: H.slab + 3.1, top: false });
    }
  }
  return { meta, sculpts, build, collision };
}
