/**
 * Мраморный дворец (Antonio Rinaldi, 1768–1785) on the Palace Embankment, with the equestrian Alexander III by
 * Paolo Trubetskoy (1909; here since 1994) in its east court. Dossier docs/style/landmarks.md §4.2.
 *
 * Local frame: origin in the middle of the OSM outline of relation 969622; +z = azimuth 331° (the Neva front),
 * +x = 241°; the east court opens towards −x.
 *
 * The outline and its small courts are followed as mapped. The only palace here not painted: a ground floor of
 * rough pinkish-grey granite; two upper floors (12.5 m) of bluish-grey stone tied by a Corinthian order of pale Tivdia
 * marble with white capitals. The hex of the dossier for that marble, `#B58D86`, is an estimate and reads as red paint: the
 * photographs of the court show a grey with a breath of pink, `#C9BAB4`. Festoons of cream marble hang in sunk panels between
 * the storeys. The east court [photographs]: the ends of the two wings are loggias of engaged columns with bronze grilles; the middle
 * of its front has four columns under a broken entablature, arched windows with arms over them, an oak door, and above an attic
 * with urns, two statues and the clock in its curling baroque tower (./marble-palace/court.js). Heights [E]: cornice 20.9 m,
 * parapet to 22 m.
 */
import { drawSculpt, sculptFiles } from '../../../world/landmark/sculpt.js';
import { verdigris } from '../../../world/landmark/ext/equestrian/verdigris.js';
import { URN, festoonPanel, armsPanel, grille, wallLamp, drainpipe, attic, clockTower } from './marble-palace/court.js';
import emperorFar from './marble-palace/sculpts/trubetskoy.far.js';

const ID = -969622;
const PLINTH = 0.5, G = 7.0, U1 = 7.0, U2 = 4.4, ENT = 2.0;
const BASE = PLINTH + G; // the foot of the order
const WALL = BASE + U1 + U2; // 18.9
const CORNICE = WALL + ENT;
/** Depth of the loggias at the ends of the wings; width of the piers at their corners. */
const DEEP = 0.95, PIER = 1.75;
const ALEX = { x: -45.6, z: 4.0 };
/** The lamps on brackets round the court: x, z, the way they look out from the wall (degrees from +z), height. */
const LAMPS = [[-11.0, -2.6, -90], [-11.0, 1.9, -90], [-11.0, 9.1, -90], [-11.0, 13.6, -90], [-36.25, -8.56, 0], [-24, -8.45, 0], [-40.1, 19.27, 180], [-26, 19.3, 180], [-37.0, -10.2, -90], [-41.0, 20.9, -90]];
const LAMP_Y = 5.9;

export const meta = {
  id: 'marble-palace',
  name: 'Мраморный дворец',
  replaces: [ID],
  at: { e: 613.4, n: 682.4 },
  facing: 331,
  ground: 'curb',
  radius: 62,
  height: 26,
  clear: [{ x: ALEX.x, z: ALEX.z, r: 5, props: true }],
  // unpainted grey stone, not one of the brilliantly lit (life.md 10.2): the order and the attic stand in a soft light, the walls
  // behind them and the granite stay dim, and the lamps of the court throw their pools on the gravel
  flood: { color: '#FFE9CC', strength: 0.55, pool: { radius: 4, intensity: 3 } },
  anchors: [...LAMPS.map(([x, z, deg]) => ({ kind: 'court-lamp', x: x + 2.2 * Math.sin((deg * Math.PI) / 180), z: z + 2.2 * Math.cos((deg * Math.PI) / 180), w: 0.4, d: 0.4, pool: { y: 5.6, radius: 19, intensity: 14 } })), { kind: 'monument', x: ALEX.x - 3.4, z: ALEX.z, w: 0.5, d: 0.5 }],
  studio: { detail: [-45.6, 4, 4, 16, 80, 8] },
};

/** Trubetskoy's bronze in the photographs: near black in the hollows, grey-green where it is rubbed, green water runs down the flanks. */
const SKIN = { dark: '#424B46', worn: '#7A877E', green: '#86B3A2', edge: 0.75, run: 0.75, scale: 1.7 };

/** The baked sculpture a level needs (src/world/landmark/sculpt.js). */
export const sculpts = (q) => sculptFiles('trubetskoy', q, (name) => new URL(`./marble-palace/sculpts/${name}.vws`, import.meta.url));

function area2(r) {
  let a = 0;
  for (let i = 0; i < r.length; i++) {
    const p = r[i], q = r[(i + 1) % r.length];
    a += p[0] * q[1] - q[0] * p[1];
  }
  return a;
}

function plan(env) {
  const o = env && env.outline ? env.outline(ID) : null;
  if (!o || !o.ring || o.ring.length < 4) return { ring: [[44.8, 37.5], [43.8, -33.8], [-33.8, -38.6], [-43.6, 38.2]], holes: [] };
  const s = Math.sign(area2(o.ring));
  const holes = (o.holes || []).map((h) => (Math.sign(area2(h)) === s ? h.slice().reverse() : h));
  return { ring: o.ring, holes };
}

const lerp2 = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];
const dist = (a, b) => Math.hypot(b[0] - a[0], b[1] - a[1]);

/**
 * The outline of the upper floors with a role per edge: the ends of the wings are set back between two piers, the front of the
 * court is parted into its middle and two sides.
 */
function upperPlan(ring) {
  const pts = [], role = [], add = (p, r) => { pts.push(p); role.push(r); };
  let front = null;
  const n = ring.length, sideOf = (a, b) => Math.abs(a[1] - b[1]) < 1.5 && Math.max(a[0], b[0]) < -9 && Math.min(a[0], b[0]) > -46 && dist(a, b) > 20;
  for (let i = 0; i < n; i++) {
    const a = ring[i], b = ring[(i + 1) % n], len = dist(a, b), out = [-(b[1] - a[1]) / len, (b[0] - a[0]) / len];
    const eastward = out[0] < -0.9;
    if (eastward && a[0] < -30 && len > 12) {
      const p = lerp2(a, b, PIER / len), q = lerp2(a, b, 1 - PIER / len), back = (c) => [c[0] - out[0] * DEEP, c[1] - out[1] * DEEP];
      add(a, 'pier0'); add(p, 'return'); add(back(p), 'loggia'); add(back(q), 'return'); add(q, 'pier1');
    } else if (eastward && a[0] < 0 && len > 20) {
      const s = 0.245, p = lerp2(a, b, s), q = lerp2(a, b, 1 - s);
      add(a, 'side'); add(p, 'middle'); add(q, 'side');
      front = { a: p, b: q, len: dist(p, q), deg: (Math.atan2(-(q[1] - p[1]), q[0] - p[0]) * 180) / Math.PI };
    } else add(a, len < 4 ? 'blank' : sideOf(a, b) ? (Math.min(a[0], b[0]) === a[0] ? 'wing0' : 'wing1') : 'open');
  }
  return { pts, role, front };
}

export function build(k, env) {
  const g = k.geo(env);
  const granite = k.mat(k.KIND.stone, '#AEA197', { pattern: k.PATTERN.rustic, param: 62, flood: 0.16 });
  const block = k.mat(k.KIND.stone, '#AEA197', { flood: 0.22 });
  const stone = k.mat(k.KIND.stone, '#BFB9B3', { pattern: k.PATTERN.ashlar, param: 50, flood: 0.27 });
  const trim = k.mat(k.KIND.stone, '#A9A29C', { flood: 0.45 });
  const pink = k.mat(k.KIND.marble, '#C9BAB4', { flood: 1 });
  const frieze = k.mat(k.KIND.marble, '#C3B2AC', { flood: 0.5 });
  const white = k.mat(k.KIND.marble, '#DDD6C6', { flood: 1 });
  const roof = k.M.roof('#6E7478');
  const M = {
    wall: k.mat(k.KIND.stone, '#C9C1B9', { flood: 0.6 }), frame: k.mat(k.KIND.stone, '#ADA59D', { flood: 0.5 }), field: k.mat(k.KIND.stone, '#A79F99', { flood: 0.25 }), relief: k.mat(k.KIND.marble, '#DCCFB2', { flood: 0.9 }),
    bronze: k.mat(k.KIND.flat, '#5A4B30', { flood: 0.6 }), gilt: k.mat(k.KIND.flat, '#8F733C', { flood: 0.8 }), iron: k.mat(k.KIND.iron, '#1C1E1F', { flood: 0.3 }), lamp: k.M.lamp, pipe: k.mat(k.KIND.flat, '#8D9396', { flood: 0.4 }),
  };
  const { ring, holes } = plan(env), up = upperPlan(ring);
  const band = { type: 'architrave', w: 0.2, mat: trim };
  const W = { w: 1.5, h: 3.2, sill: 1.1, surround: band, bars: [2, 4], lit: 0.3, trimMat: trim };
  const sandrik = g.near ? { type: 'cornice', gap: 0.42, h: 0.16, proj: 0.24 } : false;
  const low = { ...W, h: 3.1, sill: 1.7, surround: { type: 'eared', w: 0.22, mat: trim } };
  const main = { ...W, h: 3.6, sill: 0.9, pediment: sandrik }, small = { ...W, h: 2.0, sill: 1.05, bars: [2, 3] };
  const brass = k.mat(k.KIND.flat, '#8C7545');
  const oak = k.mat(k.KIND.wood, '#7A5434', { flood: 0.4 });
  // the ground floor stands in the outline as mapped; in the middle of the court an oak door between two arched windows
  const gp = [], gr = [];
  ring.forEach((p, i) => {
    gp.push(p); gr.push('open');
    const b = ring[(i + 1) % ring.length];
    if (up.front && dist(lerp2(p, b, 0.245), up.front.a) < 0.01) { gr[gr.length - 1] = 'side'; gp.push(up.front.a, up.front.b); gr.push('middle', 'side'); }
  });
  const segs = (roles, of) => Object.fromEntries(roles.map((r, i) => [i, of[r]]).filter((e) => e[1]));
  g.facade({
    path: gp, closed: true, y: 0, bay: 4.2,
    plinth: { h: PLINTH, proj: 0.15, mat: block },
    storeys: [{ h: G, mat: granite, window: low, belt: { h: 0.5, proj: 0.28, mat: block } }],
    trimMat: trim,
    segments: segs(gr, { side: { bays: 2 }, middle: { bays: 3 } }),
    each: ({ seg, bay }) => {
      if (gr[seg] !== 'middle') return undefined;
      const arch = { type: 'architrave', w: 0.24, mat: trim };
      return bay === 1 ? { door: { w: 2.4, h: 4.5, head: 'round', surround: { type: 'architrave', w: 0.34, mat: trim }, mat: oak, frameMat: oak, panels: [1, 3], lit: 1, keystone: true } } : { ...W, w: 1.75, h: 3.3, sill: 1.5, head: 'round', surround: arch, bars: [3, 4], keystone: true };
    },
  });
  const LOGGIA = up.role.map((r) => r === 'loggia');
  const column = { order: 'corinthian', d: 1.08, from: 0, to: 1, mat: pink, capMat: white, baseMat: trim };
  const f = g.facade({
    path: up.pts, closed: true, y: BASE, bay: 4.6,
    storeys: [{ h: U1, mat: stone, window: main }, { h: U2, mat: stone, window: small }],
    trimMat: trim,
    segments: segs(up.role, { pier0: { bays: 1 }, pier1: { bays: 1 }, return: { blank: true }, blank: { blank: true }, loggia: { bay: 3.8 }, wing0: { bay: 3.6, margin: 1.0 }, wing1: { bay: 3.6, margin: 1.0 }, side: { bays: 2, margin: 0.2 }, middle: { bays: 3 } }),
    each: ({ seg, bay, storey }) => {
      const r = up.role[seg];
      if (r === 'pier0' || r === 'pier1') return null;
      if (r !== 'middle') return undefined;
      if (storey === 1) return { ...small, w: 1.7, bars: [3, 3] };
      const hood = { type: 'architrave', w: 0.34, proj: 0.12, mat: trim };
      return bay === 1 ? { ...main, w: 2.5, h: 5.3, sill: 0.55, head: 'round', surround: hood, pediment: false, keystone: true, frameMat: brass, bars: [4, 5], lit: 1 } : { ...main, w: 1.9, h: 4.3, sill: 0.55, head: 'round', surround: hood, pediment: false, keystone: true, frameMat: brass, bars: [3, 5] };
    },
    // (from the middle distance shafts and capitals are a few flat faces: `plainOrder`)
    orders: !g.near ? undefined : [
      { ...column, type: 'pilaster', where: (j, n, s) => pilasterAt(up.role[s], j, n) },
      { ...column, d: 1.0, type: 'half', where: (j, n, s) => LOGGIA[s] || up.role[s] === 'middle' },
    ],
  });
  if (g.mid) plainOrder(g, up, f, pink, white);
  g.entablature({ path: ring, closed: true, y: WALL, h: ENT, proj: 0.85, order: 'corinthian', mat: trim, friezeMat: frieze });
  if (!g.far) g.mat(stone).sweep({ path: ring, closed: true, y: CORNICE, profile: [[0, 0], [0, 0.93], [0.05, 0.97], [0.05, 1.1], [-0.3, 1.1], [-0.3, 0]] });
  // floor and ceiling of the loggias, and their grilles
  up.role.forEach((r, i) => {
    if (r !== 'loggia') return;
    const a = up.pts[i], b = up.pts[i + 1], p = up.pts[i - 1], q = up.pts[i + 2];
    g.mat(block).quad([p[0], BASE, p[1]], [q[0], BASE, q[1]], [b[0], BASE, b[1]], [a[0], BASE, a[1]]);
    g.mat(trim).ao(0.7).quad([a[0], WALL, a[1]], [b[0], WALL, b[1]], [q[0], WALL, q[1]], [p[0], WALL, p[1]]).ao(1);
  });
  for (const h of holes) {
    if (g.far) {
      g.wall({ path: h, closed: true, h: CORNICE, mat: stone });
      continue;
    }
    g.facade({ path: h, closed: true, y: 0, bay: 4.4, storeys: [{ h: G + PLINTH, mat: granite, window: { ...low, surround: false } }, { h: U1, mat: stone, window: { ...main, pediment: false } }, { h: U2 + ENT - 0.5, mat: stone, window: small }], trimMat: trim, cornice: g.near ? { h: 0.5, proj: 0.3 } : undefined });
  }
  g.mat(roof).flood(0.3);
  g.prism({ pts: ring, holes, y0: CORNICE - 0.1, y1: CORNICE + 0.3, sides: false, bottom: false });
  if (!g.far) carving(g, k, up, f, M, ring);
  else if (up.front) tower(g, up.front, M);
  alexander(g, k, env);
  return g;
}

/** Which edges carry a pilaster at the boundary `j` of `n` bays. */
const pilasterAt = (r, j, n) => r === 'open' || (r === 'pier0' && j === 0) || (r === 'pier1' && j === n) || (r === 'wing0' && j === 0) || (r === 'wing1' && j === n);

/** The order for the middle distance: a shaft of three or six faces under a block for the capital. */
function plainOrder(g, up, f, pink, white) {
  const H = U1 + U2, cap = 1.2;
  const flat = g.part((p) => { p.mat(pink).box({ w: 1.12, h: H - cap, d: 0.2, z: 0.1, open: 'kbt' }).mat(white).box({ w: 1.4, h: cap, d: 0.34, y: H - cap, z: 0.17, open: 'kt' }); });
  const round = g.part((p) => { p.push().at(0, 0, 0.1).mat(pink).lathe({ profile: [[0.52, 0], [0.43, H - cap]], segments: 6, crease: 60 }).pop().mat(white).box({ w: 1.3, h: cap, d: 0.9, y: H - cap, z: 0.35, open: 'kt' }); });
  for (const s of f.segments) {
    const r = up.role[s.index], col = r === 'loggia' || r === 'middle';
    if (s.bays) s.frame(() => { for (let j = 0; j <= s.bays; j++) if (col || pilasterAt(r, j, s.bays)) g.put(col ? round : flat, Math.max(0.8, Math.min(s.len - 0.8, s.margin + j * s.bw)), BASE, 0); });
  }
}

/** What is carved, cast and hung on the walls. */
function carving(g, k, up, f, M, ring) {
  const parts = new Map(), once = (key, fn) => { if (!parts.has(key)) parts.set(key, g.part(fn)); return parts.get(key); };
  for (const s of f.segments) {
    const r = up.role[s.index];
    if (!s.bays || r === 'pier0' || r === 'pier1') continue;
    s.frame(() => {
      s.centres.forEach((x, i) => {
        // between the storeys: strings of fruit, and over the lower arches of the court arms
        if (r === 'middle') { if (i !== 1) g.put(once('arms', (p) => armsPanel(p, 1.95, 1.3, M)), x, BASE + U1 - 0.5, 0); } else g.put(once('festoon', (p) => festoonPanel(p, 1.75, 1.2, M)), x, BASE + U1 - 0.18, 0);
        if (r === 'loggia' || r === 'middle') g.put(once(`grille${s.bw.toFixed(2)}`, (p) => grille(p, s.bw - 1.5, M)), x, BASE, r === 'loggia' ? DEEP - 0.12 : 0.62);
      });
      if (r !== 'middle') return;
      // a ledge under the four columns; over each the entablature breaks forward to it
      const at = [0, 1, 2, 3].map((j) => Math.max(0.75, Math.min(s.len - 0.75, j * s.bw)));
      const granite = k.mat(k.KIND.stone, '#AEA197', { flood: 0.3 }), trim = k.mat(k.KIND.stone, '#A9A29C', { flood: 0.7 }), frieze = k.mat(k.KIND.marble, '#C3B2AC', { flood: 0.6 });
      g.mat(granite).sweep({ path: [[-0.15, -0.1], [-0.15, 0], [s.len + 0.15, 0], [s.len + 0.15, -0.1]], y: BASE - 0.62, profile: [[0, 0], [0.3, 0.02], [0.52, 0.2], [0.72, 0.26], [0.78, 0.36], [0.78, 0.62], [0, 0.625]] });
      for (const x of at) {
        const path = [[x - 0.72, -0.05], [x - 0.72, 0.74], [x + 0.72, 0.74], [x + 0.72, -0.05]];
        g.mat(trim).entablature({ path, y: WALL, h: ENT, proj: 0.8, order: 'corinthian', mat: trim, friezeMat: frieze, caps: false });
        g.quad([x - 0.72, WALL, 0], [x + 0.72, WALL, 0], [x + 0.72, WALL, 0.74], [x - 0.72, WALL, 0.74]);
        g.box({ w: 3.0, h: 0.03, d: 1.6, x, y: CORNICE, z: 0.72, open: 'b' });
      }
    });
  }
  if (up.front) tower(g, up.front, M);
  // urns on the parapet: along the Neva and over the ends of the wings
  g.mat(M.wall);
  const urn = g.part((p) => { p.box({ w: 0.8, h: 1.25, d: 0.5, z: -0.05, open: 'b' }); if (g.near) p.at(0, 1.25, -0.05).vase({ h: 1.35 }); else p.at(0, 1.25, -0.05).lathe(URN); });
  for (let i = 0; i < ring.length; i++) {
    const a = ring[i], b = ring[(i + 1) % ring.length], len = dist(a, b), neva = a[1] > 30 && b[1] > 30 && len > 40, wing = a[0] < -30 && b[0] < -30 && len > 12;
    if (!neva && !wing) continue;
    const n = neva ? 12 : len > 25 ? 8 : 5, deg = (Math.atan2(-(b[1] - a[1]), b[0] - a[0]) * 180) / Math.PI, nx = -(b[1] - a[1]) / len, nz = (b[0] - a[0]) / len;
    for (let j = 0; j < n; j++) {
      const t = neva ? (j + 0.5) / n : (0.8 + ((len - 1.6) * j) / (n - 1)) / len, p = lerp2(a, b, t);
      g.put(urn, p[0] - nx * 0.12, CORNICE, p[1] - nz * 0.12, deg);
    }
  }
  if (!up.front) return;
  for (const [x, z, deg] of LAMPS) { g.push().at(x, LAMP_Y, z).rotY(deg); wallLamp(g, M); g.pop(); }
  // drainpipes in the corners of the court and beside the loggias
  for (const [x, z, deg] of [[-11.0, -7.9, -90], [-11.0, 18.8, -90], [-11.0, -1.7, -90], [-11.0, 12.7, -90], [-32.65, -8.53, 0], [-36.5, 19.28, 180]]) { g.push().at(x, 0, z).rotY(deg); drainpipe(g, 0.1, CORNICE - 0.1, 0.8, M); g.pop(); }
}

/** The attic and the clock over the middle of the court. */
function tower(g, front, M) {
  const mid = lerp2(front.a, front.b, 0.5), bw = front.len / 3;
  g.push().at(mid[0], CORNICE, mid[1]).rotY(front.deg);
  if (g.far) g.mat(M.wall).box({ w: front.len + 0.5, h: 2.7, d: 1.4, z: -0.7 }).box({ w: 3.8, h: 4.6, d: 1.7, y: 2.7, z: -0.85 });
  else {
    attic(g, front.len + 0.5, 2.7, [-1.5 * bw + 0.55, -0.5 * bw, 0.5 * bw, 1.5 * bw - 0.55], M);
    g.push().at(0, 2.7, 0.1);
    clockTower(g, M);
    g.pop();
  }
  g.pop();
}

/**
 * A course of a pedestal between `y0` and `y1`, its half width and half length `[a, b]` at the foot and at the top, the long sides
 * jointed at the `cuts` (z). From near the joints are gaps of 7 mm before a darker core.
 */
function course(g, stone, joint, y0, y1, [a0, b0], [a1, b1], cuts) {
  const gap = g.near ? 0.0035 : 0, ends = [-1, ...(g.near ? cuts : []), 1];
  const flat = (P, n) => { const l = Math.hypot(...n), c = P.map((p) => g.vert(p[0], p[1], p[2], n[0] / l, n[1] / l, n[2] / l, Math.abs(n[0]) > 0.5 ? p[2] : p[0], p[1])); g.tri(c[0], c[1], c[2]); g.tri(c[0], c[2], c[3]); };
  const lean = (a0 - a1) / (y1 - y0);
  for (const s of [1, -1]) {
    // the two ends in one piece, seen along z
    const P = [[-a0, y0, s * b0], [a0, y0, s * b0], [a1, y1, s * b1], [-a1, y1, s * b1]];
    g.mat(stone);
    flat(s > 0 ? P : [P[1], P[0], P[3], P[2]], [0, (b0 - b1) / (y1 - y0), s]);
    for (let i = 0; i + 1 < ends.length; i++) {
      const from = (b) => (i ? ends[i] + gap : -b), to = (b) => (i + 2 < ends.length ? ends[i + 1] - gap : b);
      const Q = [[s * a0, y0, to(b0)], [s * a0, y0, from(b0)], [s * a1, y1, from(b1)], [s * a1, y1, to(b1)]];
      flat(s > 0 ? Q : [Q[1], Q[0], Q[3], Q[2]], [s, lean, 0]);
    }
    if (!g.near) continue;
    g.mat(joint);
    for (const z of cuts) { const x0 = s * (a0 - 0.012), x1 = s * (a1 - 0.012), Q = [[x0, y0, z + 0.02], [x0, y0, z - 0.02], [x1, y1, z - 0.02], [x1, y1, z + 0.02]]; flat(s > 0 ? Q : [Q[1], Q[0], Q[3], Q[2]], [s, lean, 0]); }
  }
  g.mat(stone);
  for (let i = 0; i + 1 < ends.length; i++) { const z0 = i ? ends[i] + gap : -b1, z1 = i + 2 < ends.length ? ends[i + 1] - gap : b1; flat([[-a1, y1, z1], [a1, y1, z1], [a1, y1, z0], [-a1, y1, z0]], [0, 1, 0]); }
  if (g.near) { g.mat(joint); for (const z of cuts) flat([[-a1, y1 - 0.012, z + 0.02], [a1, y1 - 0.012, z + 0.02], [a1, y1 - 0.012, z - 0.02], [-a1, y1 - 0.012, z - 0.02]], [0, 1, 0]); }
}

/**
 * Alexander III by P. Trubetskoy on the low granite block he has had here since 1994: modelled in clay by
 * scripts/equestrian/groups/trubetskoy.js; until the file has arrived the kit's horse and rider stand in.
 */
function alexander(g, k, env) {
  g.push().at(ALEX.x, 0, ALEX.z).rotY(-90);
  // a step, a battered die, a thin top course: dark grey granite of coarse grain, each course of two or three blocks
  const granite = k.mat(k.KIND.stone, '#77726D', { flood: 0.3, param: 3 }), joint = k.mat(k.KIND.stone, '#2E2C2A', { flood: 0.1 });
  if (g.far) g.mat(granite).box({ w: 2.75, h: 0.2, d: 4.3 }).box({ w: 2.12, h: 0.74, d: 3.62, y: 0.2 });
  else {
    course(g, granite, joint, 0, 0.2, [1.375, 2.15], [1.375, 2.15], [-0.7, 0.86]);
    course(g, granite, joint, 0.2, 0.72, [1.14, 1.9], [1.03, 1.77], [0.42]);
    course(g, granite, joint, 0.72, 0.94, [1.0, 1.74], [1.0, 1.74], [-0.94, 0.5]);
  }
  g.mat(k.mat(k.KIND.patina, g.far ? '#626D66' : '#56605A', { flood: 0.75 }));
  g.push().at(0, 0.94, 0);
  const from = g.nv;
  if (drawSculpt(g, env, 'trubetskoy', { far: emperorFar })) verdigris(g, from, SKIN);
  else g.rider({ h: 2.2, pose: 'brace', build: 'cob', detail: 'medium', rider: { h: 2.9, robe: 'short', beard: 'full', pose: { base: 'ride', armR: [30, 40, 80], armL: [30, 10, 80] } } });
  g.pop();
  g.pop();
}

export function collision(c, env) {
  const { ring, holes } = plan(env);
  c.ring(ring, 0, CORNICE);
  for (const h of holes) c.ring(h, 0, CORNICE, { inside: true });
  c.floor(ring, CORNICE + 0.3, holes);
  c.box({ x: ALEX.x, z: ALEX.z, w: 2.4, d: 3.9, deg: -90, y0: 0, y1: 0.94 });
}
