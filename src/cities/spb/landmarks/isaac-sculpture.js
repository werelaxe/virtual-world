/**
 * The bronze of St Isaac's Cathedral (1841-1846): four high reliefs in the pediments, an evangelist on the top of each and an apostle on
 * each end, the angels with the gas lamps on the corners of the attic, a pair of standing angels below each of them, the ring of angels over the colonnade, the three doors. A model of its own, so
 * that it is dense only for those who stand below (the building is `isaac.js`, the places are in `isaac/roof.js`).
 *
 * Sculpted by scripts/monuments/roof/isaac.js and pediments.js after photographs. The south relief, Matthew, John and the lamp angels follow
 * pictures of the originals figure by figure; Mark, Luke, the apostles and the other three reliefs follow their subject and composition.
 */
import { drawSculpt, sculptFiles } from '../../../world/landmark/sculpt.js';
import { kneelingAngel, statue } from '../../../world/landmark/ext/isaac-admiralty/index.js';
import { ATTIC_TOP, BLOCKS, CORNER, DOOR, FRONTS, HX, HZ, LAMP, PODIUM, RING, front } from './isaac/roof.js';
import lamp from './isaac/sculpts/isaac-lamp.far.js';
import matthew from './isaac/sculpts/isaac-matthew.far.js';
import john from './isaac/sculpts/isaac-john.far.js';
import mark from './isaac/sculpts/isaac-mark.far.js';
import luke from './isaac/sculpts/isaac-luke.far.js';
import peter from './isaac/sculpts/isaac-peter.far.js';
import paul from './isaac/sculpts/isaac-paul.far.js';
import andrew from './isaac/sculpts/isaac-andrew.far.js';
import elder from './isaac/sculpts/isaac-elder.far.js';
import watch from './isaac/sculpts/isaac-watch.far.js';
import guard from './isaac/sculpts/isaac-guard.far.js';
import passion from './isaac/sculpts/isaac-passion.far.js';
import gospel from './isaac/sculpts/isaac-gospel.far.js';
import south from './isaac/sculpts/isaac-south.far.js';
import west from './isaac/sculpts/isaac-west.far.js';
import north from './isaac/sculpts/isaac-north.far.js';
import east from './isaac/sculpts/isaac-east.far.js';

const FAR = { lamp, matthew, john, mark, luke, peter, paul, andrew, elder, watch, guard, passion, gospel, south, west, north, east };

export const meta = {
  id: 'isaac-sculpture',
  name: 'Исаакиевский собор: скульптура фронтонов и кровли',
  replaces: [],
  at: { e: -536.89, n: -550.47 },
  facing: 143.6,
  ground: 'curb',
  radius: 60,
  height: 65,
  nearTo: 185,
  midTo: 640,
  flood: { color: '#FFE2B8', strength: 1.1 },
  studio: { detail: [0, 26, 40, 26, 16, 8] },
};

/** `[top, left end, right end]` as seen from the square (left end = the viewer's left); a leading `-` draws the mirror image. */
const STATUES = { south: ['matthew', 'andrew', 'elder'], east: ['luke', '-elder', 'elder'], north: ['john', 'peter', 'paul'], west: ['mark', 'elder', '-elder'] };
/** Which saint of the programme each stands for; those without an attribute of their own are one apostle turned about. */
export const PROGRAMME = { south: ['Матфей', 'Андрей', 'Филипп'], east: ['Лука', 'Иаков', 'Симон'], north: ['Иоанн', 'Пётр', 'Павел'], west: ['Марк', 'Фома', 'Варфоломей'] };

/** The doors are drawn near only: from afar the bronze plate of the building does. */
export const sculpts = (q) => sculptFiles([...Object.keys(FAR), ...(q.lod === 'near' ? ['door'] : [])].map((n) => `isaac-${n}`), q, (name) => new URL(`./isaac/sculpts/${name}.vws`, import.meta.url));

/**
 * The bronze as photographs of 2008-2024 show it: dark, near black in the folds and under everything that hangs over, bright verdigris in patches where rain
 * stands and in runs down from there. Colours the vertices written since `v0`; `share` of the surface that is green, 0..1. Normals and places are the model's.
 */
const DARK = [64, 62, 52], GREEN = [104, 146, 126], h3 = (x, y, z) => { let n = Math.imul(x, 374761393) ^ Math.imul(y, 668265263) ^ Math.imul(z, 1274126177); n = Math.imul(n ^ (n >>> 13), 1103515245); return ((n ^ (n >>> 16)) >>> 0) / 4294967295; };
function patch(x, y, z) {
  const a = Math.floor(x), b = Math.floor(y), c = Math.floor(z), s = (t) => t * t * (3 - 2 * t), u = s(x - a), v = s(y - b), w = s(z - c), l = (p, q, t) => p + (q - p) * t;
  return l(l(l(h3(a, b, c), h3(a + 1, b, c), u), l(h3(a, b + 1, c), h3(a + 1, b + 1, c), u), v), l(l(h3(a, b, c + 1), h3(a + 1, b, c + 1), u), l(h3(a, b + 1, c + 1), h3(a + 1, b + 1, c + 1), u), v), w);
}
function weather(g, v0, share) {
  const { pos, nrm, col } = g, step = (a, b, t) => { const u = Math.min(1, Math.max(0, (t - a) / (b - a))); return u * u * (3 - 2 * u); };
  for (let i = v0; i < g.nv; i++) {
    const x = pos[i * 3], y = pos[i * 3 + 1], z = pos[i * 3 + 2], up = nrm[i * 3 + 1], open = col[i * 4 + 3] / 255;
    // patches as wide as a hand is long and three times as high: the water runs down
    const spot = 0.62 * patch(x * 2.1, y * 0.75, z * 2.1) + 0.38 * patch(x * 6.3 + 9, y * 2.0, z * 6.3), w = step(0.62, 0.86, spot + 0.32 * up + 0.42 * (open - 0.8) + 0.62 * (share - 0.35));
    for (let c = 0; c < 3; c++) col[i * 4 + c] = Math.round((DARK[c] + (GREEN[c] - DARK[c]) * w) * (0.72 + 0.28 * open));
  }
}

export function build(k, env = {}) {
  const g = k.geo(env);
  // in the open patched with green, under the cornice of the pediments it stays brown
  const open = k.mat(k.KIND.patina, '#6E8674', { flood: 1.15 }), dark = k.mat(k.KIND.patina, '#474941', { flood: 1.15 }), door = k.mat(k.KIND.patina, '#6E6654', { flood: 0.9 });
  const put = (name, height, stand, share = 0.45) => { const m = name.startsWith('-'), n = name.replace('-', ''), v0 = g.nv; g.push(); if (m) g.mirrorX(); if (!drawSculpt(g, env, `isaac-${n}`, { far: FAR[n], height }) && !g.far && stand) stand(); g.pop(); weather(g, v0, share); };
  for (const [key, S] of Object.entries(FRONTS)) {
    const f = front(key);
    g.push().rotY(S.rot);
    g.mat(dark).ao(1);
    g.push().at(0, f.y - 0.25, f.zf + 0.1);
    put(key, 5, null, 0.1);
    g.pop();
    // from afar the great doors are a dark plate each
    if (g.far && key !== 'east') { const z = S.wall + 0.15, w = DOOR.w / 2; g.mat(door).quad([-w, PODIUM, z], [w, PODIUM, z], [w, PODIUM + DOOR.h, z], [-w, PODIUM + DOOR.h, z]); }
    if (g.near && key !== 'east') { // no door behind the altar
      g.push().at(0, PODIUM, S.wall + DOOR.out - DOOR.reveal + 0.08);
      if (key === 'south') g.mirrorX();
      g.mat(door);
      drawSculpt(g, env, 'isaac-door', { height: 9.6, brown: true });
      g.pop();
    }
    g.mat(open);
    const [top, left, right] = STATUES[key];
    for (const [who, B] of [[top, BLOCKS.apex(f)], [left, BLOCKS.end(f, -1)], [right, BLOCKS.end(f, 1)]]) {
      g.push().at(B.x, B.top, B.z).rotY(-Math.sign(B.x) * 12);
      put(who, 3.5, () => statue(g, { h: 3.4, beard: 'long', mantle: 'L', pose: 'blessing' }));
      g.pop();
    }
    g.pop();
  }
  g.mat(open);
  for (const [sx, sz] of [[1, 1], [1, -1], [-1, -1], [-1, 1]]) {
    g.push().at(sx * LAMP.x, ATTIC_TOP + LAMP.up + LAMP.step, sz * LAMP.z).rotY((Math.atan2(sx, sz) * 180) / Math.PI);
    put('lamp', 6, () => { for (const m of [false, true]) { g.push().at(m ? 1.4 : -1.4, 0, 0).rotY(m ? -60 : 60); kneelingAngel(g, { h: 4.6, mirror: m }); g.pop(); } }, 0.36);
    g.pop();
    // the two that stand below, one on each face of the corner
    const long = sx * sz > 0, stand = () => statue(g, { h: 3.6, pose: 'blessing' });
    g.push().at(sx * (HX - CORNER.in), CORNER.y, sz * (HZ + CORNER.out)).rotY(sz > 0 ? 0 : 180);
    put(long ? '-gospel' : 'passion', 3.7, stand, 0.4);
    g.pop().push().at(sx * (HX + CORNER.out), CORNER.y, sz * (HZ - CORNER.in)).rotY(sx * 90);
    put(long ? '-passion' : 'gospel', 3.7, stand, 0.4);
    g.pop();
  }
  for (let i = 0; i < RING.n; i++) {
    const deg = ((i + 0.5) * 360) / RING.n, a = (deg * Math.PI) / 180;
    g.push().at(RING.r * Math.sin(a), RING.y, RING.r * Math.cos(a)).rotY(deg);
    put(['watch', '-guard', 'guard', '-watch', 'guard'][i % 5], 3.5, () => g.withLod(g.near ? 'mid' : 'far', () => g.figure({ h: 3.4, robe: 'long', female: true, wings: { span: 0.5, raise: 30, sweep: 55 }, pose: 'contrapposto' })));
    g.pop();
  }
  return g;
}

/** The groups one can bump into in flight: the lamps with their angels, the evangelists and apostles. */
export function collision(c) {
  for (const sx of [1, -1]) for (const sz of [1, -1]) c.box({ x: sx * LAMP.x, z: sz * LAMP.z, w: 4, d: 2, deg: (Math.atan2(sx, sz) * 180) / Math.PI, y0: ATTIC_TOP + LAMP.up, y1: ATTIC_TOP + LAMP.up + LAMP.step + 5 });
  for (const [key, S] of Object.entries(FRONTS)) {
    const f = front(key), a = (S.rot * Math.PI) / 180;
    for (const B of [BLOCKS.apex(f), BLOCKS.end(f, -1), BLOCKS.end(f, 1)]) c.box({ x: B.x * Math.cos(a) + B.z * Math.sin(a), z: -B.x * Math.sin(a) + B.z * Math.cos(a), w: B.w * 0.8, d: B.d * 0.8, deg: S.rot, y0: B.top, y1: B.top + 3.4 });
  }
}
