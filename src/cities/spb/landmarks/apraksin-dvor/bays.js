/** Apraksin Dvor: one bay of each part, the strips between them, the shop fronts under the arches. Drawn once, stamped by the model. */
import { TRANSOM } from '../../../../world/landmark/glazing.js';
import { B, R, WALK, Y } from './plan.js';

const RAD = Math.PI / 180;
/** Two windows side by side in one pale frame: clear width, distance of their axes. */
export const PAIR_R = { w: 1.1, c: 0.95 };
export const PAIR_B = { w: 0.88, c: 0.66 };

const bx = (p, x0, x1, y0, y1, d, z = 0, open = 'k') => p.box({ w: x1 - x0, h: y1 - y0, d, x: (x0 + x1) / 2, y: y0, z: z + d / 2, open });

/** The mouldings round an arch, down to the plinth when `foot` is given. */
export function archivolt(p, M, w, crown, foot, bw = 0.24, proj = 0.07) {
  const r = w / 2, sp = crown - r;
  const pts = p.k.archPoints(w, r, p.seg(14, 8)).map((q) => [q[0], sp + q[1]]);
  const path = foot === undefined ? pts : [[-r, foot], ...pts, [r, foot]];
  p.mat(M.trim).sweepV({ path, profile: [[0, 0], [proj, 0], [proj, bw * 0.6], [proj * 0.45, bw * 0.72], [proj * 0.45, bw], [0, bw]], z: 0, caps: true });
}

/** The pair of windows with its frame, the shelf over it and the panels under it (upper storeys, northern part). */
function pairR(p, M, y0, y1, apron) {
  const { w, c } = PAIR_R, h = y1 - y0, out = c + w / 2 + 0.4;
  for (const s of [-1, 1]) p.mat(M.trim).window({ x: s * c, y: y0, w, h, bars: [2, TRANSOM], reveal: 0.24, frameMat: M.frame, frame: 0.07, lit: 0.45, sill: false });
  p.mat(M.trim);
  if (p.mid) {
    for (const [a, b] of [[-out, -c - w / 2], [-c + w / 2, c - w / 2], [c + w / 2, out]]) p.quad([a, y0, 0.05], [b, y0, 0.05], [b, y1, 0.05], [a, y1, 0.05]);
    bx(p, -out - 0.12, out + 0.12, y1, y1 + 0.42, 0.22, 0, 'kblr');
    bx(p, -out - 0.1, out + 0.1, y0 - 0.12, y0, 0.16, 0, 'kblr');
    for (const s of [-1, 1]) p.quad([s * 0.97 - 0.75, apron + 0.2, 0.03], [s * 0.97 + 0.75, apron + 0.2, 0.03], [s * 0.97 + 0.75, y0 - 0.28, 0.03], [s * 0.97 - 0.75, y0 - 0.28, 0.03]);
    return;
  }
  // the frame: two mouldings on the outside, a flat post in the middle
  for (const s of [-1, 1]) {
    const a = s * (c + w / 2), m = a + s * 0.3, b = s * out;
    bx(p, Math.min(a, m), Math.max(a, m), y0, y1 + 0.02, 0.06, 0, 'ktb');
    bx(p, Math.min(m, b), Math.max(m, b), y0, y1 + 0.3, 0.12, 0, 'ktb');
  }
  bx(p, -c + w / 2, c - w / 2, y0, y1 + 0.02, 0.06, 0, 'ktb');
  bx(p, -0.13, 0.13, y0, y1 + 0.02, 0.1, 0, 'ktb');
  bx(p, -out + 0.18, out - 0.18, y1, y1 + 0.14, 0.06, 0, 'kb');
  bx(p, -out, out, y1 + 0.14, y1 + 0.34, 0.13, 0, 'k');
  bx(p, -out - 0.08, out + 0.08, y1 + 0.34, y1 + 0.42, 0.24);
  bx(p, -out - 0.16, out + 0.16, y1 + 0.42, y1 + 0.5, 0.34);
  // the sill, a thin band on to the strips, two framed panels in the colour of the wall
  bx(p, -out - 0.1, out + 0.1, y0 - 0.1, y0, 0.2);
  for (const s of [-1, 1]) bx(p, s < 0 ? -R.bay / 2 + 0.47 : out, s < 0 ? -out : R.bay / 2 - 0.47, y0 - 0.1, y0 - 0.01, 0.07);
  for (const s of [-1, 1]) {
    const m = (out - 0.05) / 2 + 0.05, hw = (out - 0.05) / 2 - 0.12, lo = apron + 0.12, hi = y0 - 0.2, t = 0.09;
    for (const [a, b, u, v] of [[-hw, hw, lo, lo + t], [-hw, hw, hi - t, hi], [-hw, -hw + t, lo + t, hi - t], [hw - t, hw, lo + t, hi - t]]) bx(p, s * m + a, s * m + b, u, v, 0.05);
  }
}

/** Rough stones in courses between `x0` and `x1`; `cut(y)` moves an edge where an arch comes near. */
export function courses(p, M, x0, x1, y0, y1, pitch, d, cut) {
  const n = Math.max(1, Math.round((y1 - y0) / pitch)), h = (y1 - y0) / n;
  for (let i = 0; i < n; i++) {
    p.mat(M.stones[(i * 5 + (x0 > 0 ? 2 : 0)) % 3]);
    const y = y0 + i * h, [a, b] = cut ? cut(y + h / 2, x0, x1) : [x0, x1];
    if (b - a > 0.12) bx(p, a, b, y + 0.05, y + h - 0.05, d);
  }
}

/** The faces of an opening cut through a wall `depth` thick (the sides and the soffit), `z` = its outer plane. */
export function reveals(p, o, depth, z = 0) {
  const r = p.k.openingOutline(o, p.seg(10, 6)), keep = p.cur[7];
  p.cur[7] = Math.round(keep * 0.8);
  for (let i = 1; i < r.length; i++) {
    const a = r[i], b = r[(i + 1) % r.length];
    p.quad([a[0], a[1], z], [b[0], b[1], z], [b[0], b[1], z - depth], [a[0], a[1], z - depth]);
  }
  p.cur[7] = keep;
}

const FOOT = -0.6; // the walls go below the pavement
/** One arch of the walk: `{ w, crown }` as an opening down into the ground. */
export const archHole = (x, w, crown) => ({ x, y: -0.35, w, h: crown + 0.35, head: 'round' });

/** The two faces of the ground storey round one arch, from `-w / 2` to `w / 2`. */
function arcadeWall(p, M, mat, bay, w, crown, top) {
  const hole = archHole(0, w, crown);
  p.mat(mat).wallOpenings({ x0: -bay / 2, y0: FOOT, w: bay, h: top - FOOT, holes: [hole], depth: 0 });
  p.mat(M.inner);
  reveals(p, hole, WALK.wall);
  p.push().at(0, 0, -WALK.wall).rotY(180).wallOpenings({ x0: -bay / 2, y0: FOOT, w: bay, h: WALK.ceil - FOOT, holes: [hole], depth: 0 });
  p.pop();
}

/** The wall of the upper storeys of a bay, cut for its windows (near) or whole (middle). */
function upperWall(p, mat, bay, y0, holes) {
  p.mat(mat).wallOpenings({ x0: -bay / 2, y0, w: bay, h: Y.eave - y0, holes: p.near ? holes : [], depth: 0 });
}
const pairHoles = (P, y, h, head) => [-1, 1].map((s) => ({ x: s * P.c, y, w: P.w, h, head }));

export function makeBays(g, k, M) {
  const part = (fn) => g.part((p) => { p.k = k; fn(p); });
  const out = {};
  out.wallR = part((p) => {
    arcadeWall(p, M, p.mid ? M.pale : M.trim, R.bay, R.w, R.crown, Y.belt0);
    upperWall(p, M.wall, R.bay, Y.belt0, [...pairHoles(PAIR_R, Y.sill2, Y.top2 - Y.sill2), ...pairHoles(PAIR_R, Y.sill3, Y.top3 - Y.sill3)]);
  });
  out.wallB = part((p) => {
    arcadeWall(p, M, M.wall, B.bay, B.w, B.crown, Y.belt0);
    upperWall(p, M.wall, B.bay, Y.belt0, [...pairHoles(PAIR_B, Y.sill2 + 0.04, 2.02, 'round'), ...pairHoles({ c: 0.68, w: 0.86 }, Y.sill3 + 0.06, 1.56)]);
  });
  // the wall at the back of the walk behind one bay, with its shop front
  const back = (bay, x, y, w, h, rise) => part((p) => p.mat(M.inner).wallOpenings({ x0: -bay / 2, y0: -0.3, w: bay, h: WALK.ceil + 0.3, holes: p.near && w ? [{ x, y, w, h, head: 'segment', rise }] : [], depth: 0 }));
  for (const [q, bay] of [['R', R.bay], ['B', B.bay]]) {
    out[`back${q}w`] = back(bay, 0, 0.6, 3.0, 3.12, 0.55);
    out[`back${q}d`] = back(bay, 0, 0.02, 3.0, 3.7, 0.55);
    out[`back${q}`] = back(bay, 0, 0, 0);
  }

  /* the northern bay: arch of rough stones, two pairs of windows */
  const r = R.w / 2, sp = R.crown - r, half = R.bay / 2;
  out.stones = part((p) => {
    if (p.mid) {
      const e = r + 0.24;
      p.mat(M.trim);
      for (const s of [-1, 1]) p.quad([s < 0 ? -e : r, 0, 0.05], [s < 0 ? -r : e, 0, 0.05], [s < 0 ? -r : e, sp, 0.05], [s < 0 ? -e : r, sp, 0.05]);
      p.arch({ w: R.w, thick: 0.24, y: sp, z: 0.05, faces: 'f', segments: 6 });
      return;
    }
    archivolt(p, M, R.w, R.crown, Y.plinth, 0.22);
    const e = r + 0.27, fan = 20;
    // the stones of the pier, two stacks with a joint on the axis between two bays
    for (const s of [-1, 1]) {
      const cut = (y, a, b) => {
        if (y < sp) return [a, b];
        const t = e + 0.02; // over the springing they stop at the lowest stone of the fan
        return y - sp < Math.tan(fan * RAD) * half ? (s > 0 ? [Math.max(a, Math.min(b, t)), b] : [a, Math.min(b, Math.max(a, -t))]) : [0, 0];
      };
      if (s > 0) courses(p, M, e, half - 0.04, Y.plinth, sp + Math.tan(fan * RAD) * (half - 0.2), 0.46, 0.1, cut);
      else courses(p, M, -half + 0.04, -e, Y.plinth, sp + Math.tan(fan * RAD) * (half - 0.2), 0.46, 0.1, cut);
    }
    p.mat(M.rough);
    const n = 15, top = Y.belt0 - 0.03;
    for (let i = 0; i < n; i++) {
      const a0 = fan + ((180 - 2 * fan) * i) / n + 0.9, a1 = fan + ((180 - 2 * fan) * (i + 1)) / n - 0.9;
      const o = (a) => Math.min((top - sp) / Math.sin(a * RAD), Math.abs(Math.cos(a * RAD)) > 1e-3 ? (half - 0.04) / Math.abs(Math.cos(a * RAD)) : 99);
      const P = (a, q) => [q * Math.cos(a * RAD), sp + q * Math.sin(a * RAD)];
      const pts = [P(a0, e), P(a0, o(a0))];
      const corner = Math.atan2(top - sp, half - 0.04) / RAD; // where the fan turns from the pier to the belt
      for (const c of [corner, 180 - corner]) if (c > a0 + 0.5 && c < a1 - 0.5) pts.push(P(c, o(c)));
      pts.push(P(a1, o(a1)), P(a1, e));
      p.mat(M.stones[(i * 5) % 3]).extrude({ pts, z0: 0, z1: 0.1, back: false });
    }
    p.mat(M.base);
    for (const s of [-1, 1]) bx(p, s < 0 ? -half : r + 0.02, s < 0 ? -r - 0.02 : half, -0.3, Y.plinth, 0.08);
  });
  out.upR = part((p) => {
    pairR(p, M, Y.sill2, Y.top2, Y.belt + 0.03);
    pairR(p, M, Y.sill3, Y.top3, Y.top2 + 0.78);
  });
  // pale strips with rough stones, from the belt to the frieze; `low`: also beside the arch (the pavilions)
  const strip = (low) => part((p) => {
    const w = 0.94;
    if (p.mid) { p.mat(M.pale); bx(p, -w / 2, w / 2, low ? 0 : Y.belt, Y.frieze, 0.07, 0, 'ktb'); return; }
    p.mat(M.trim);
    bx(p, -w / 2, w / 2, Y.belt, Y.frieze, 0.05, 0, 'kb');
    courses(p, M, -w / 2 - 0.02, w / 2 + 0.02, Y.belt + 0.06, Y.top3 + 0.36, 0.46, 0.12);
    p.mat(M.trim);
    bx(p, -w / 2 - 0.05, w / 2 + 0.05, Y.top3 + 0.4, Y.top3 + 0.52, 0.16);
    if (low) {
      bx(p, -w / 2, w / 2, 0, Y.belt0, 0.05, 0, 'kb');
      courses(p, M, -w / 2 - 0.02, w / 2 + 0.02, Y.plinth, Y.belt0 - 0.04, 0.46, 0.12);
      p.mat(M.base);
      bx(p, -w / 2 - 0.03, w / 2 + 0.03, -0.3, Y.plinth, 0.15);
    }
  });
  out.strip = strip(false);
  out.stripLow = strip(true);

  /* the southern bay: a smooth arch on piers with a rough panel, a pair of arched windows under one arch */
  const br = B.w / 2;
  out.archB = part((p) => {
    if (p.mid) {
      p.mat(M.trim).arch({ w: B.w, thick: 0.3, y: B.crown - br, z: 0.05, faces: 'f', segments: 6 });
      return;
    }
    archivolt(p, M, B.w, B.crown, Y.impost + 0.3, 0.3, 0.08);
    p.mat(M.trim);
    bx(p, -0.34, 0.34, B.crown + 0.36, B.crown + 0.48, 0.06); // a small shelf over the crown
  });
  out.pierB = part((p) => {
    // centred between two arches: pier 1.42 wide
    const w = 1.42;
    p.mat(M.base);
    bx(p, -w / 2 - 0.05, w / 2 + 0.05, -0.3, Y.plinth, 0.07);
    p.mat(M.trim);
    bx(p, -w / 2 - 0.02, w / 2 + 0.02, Y.impost, Y.impost + 0.1, 0.07);
    bx(p, -w / 2 - 0.08, w / 2 + 0.08, Y.impost + 0.2, Y.impost + 0.3, 0.13, 0, p.mid ? 'klr' : 'k');
    if (p.mid) return;
    // edges of the pier, the framed panel of rough stone
    for (const s of [-1, 1]) bx(p, s < 0 ? -w / 2 : w / 2 - 0.2, s < 0 ? -w / 2 + 0.2 : w / 2, Y.plinth, Y.impost, 0.035, 0, 'ktb');
    p.mat(M.rough).quad([-0.31, Y.plinth + 0.18, 0.012], [0.31, Y.plinth + 0.18, 0.012], [0.31, Y.impost - 0.14, 0.012], [-0.31, Y.impost - 0.14, 0.012]);
    p.mat(M.trim);
    for (const [a, b, c, d] of [[-0.38, -0.31, 0.12, -0.08], [0.31, 0.38, 0.12, -0.08], [-0.31, 0.31, 0.12, undefined], [-0.31, 0.31, undefined, -0.08]]) {
      const lo = c === undefined ? Y.impost - 0.15 : Y.plinth + c, hi = d === undefined ? Y.plinth + 0.19 : Y.impost + d;
      bx(p, a, b, lo, hi, 0.04);
    }
  });
  out.upB = part((p) => bifora(p, M));
  out.pilB = part((p) => {
    p.mat(M.trim);
    const w = 0.44, o = p.mid ? 'ktb' : 'k';
    bx(p, -w / 2, w / 2, Y.sill2, 9.36, 0.09, 0, o);
    bx(p, -w / 2 + 0.03, w / 2 - 0.03, Y.sill3, Y.frieze, 0.08, 0, o);
    if (p.mid) return;
    for (const y of [9.2, 12.12]) bx(p, -w / 2 - 0.05, w / 2 + 0.05, y, y + 0.1, 0.14);
    for (const [y0, y1] of [[Y.belt + 0.1, Y.sill2 - 0.18], [9.62, 9.9]]) {
      bx(p, -w / 2 - 0.05, w / 2 + 0.05, y0, y1, 0.09);
      p.mat(M.wall).quad([-0.13, y0 + 0.08, 0.096], [0.13, y0 + 0.08, 0.096], [0.13, y1 - 0.08, 0.096], [-0.13, y1 - 0.08, 0.096]).mat(M.trim);
    }
  });

  /* what stands behind the arches */
  const shop = (kind) => part((p) => {
    p.mat(M.inner);
    if (kind === 'door') {
      p.window({ w: 3.0, h: 3.7, y: 0.02, head: 'segment', rise: 0.55, bars: [3, 2], lit: 0.9, glass: 'shop', reveal: 0.2, frame: 0.1, frameMat: M.shop, sill: false });
      p.mat(M.shop).box({ w: 1.02, h: 2.25, d: 0.08, y: 0.02, z: -0.14, open: 'k' });
      if (p.near) for (const s of [-1, 1]) p.mat(M.shopGlass).quad([s * 0.25 - 0.19, 0.75, -0.095], [s * 0.25 + 0.19, 0.75, -0.095], [s * 0.25 + 0.19, 2.05, -0.095], [s * 0.25 - 0.19, 2.05, -0.095]);
    } else {
      p.window({ w: 3.0, h: 3.12, y: 0.6, head: 'segment', rise: 0.55, bars: [2, 2], lit: 0.9, glass: 'shop', reveal: 0.2, frame: 0.1, frameMat: M.shop, sill: { h: 0.08, proj: 0.1 } });
    }
  });
  out.shopWindow = shop('window');
  out.shopDoor = shop('door');

  /* dormers: `r` a gabled box with a barred window, `b` one with an arched light */
  const dormer = (round) => part((p) => {
    const w = 1.3, h = 1.5, d = 2.1;
    p.mat(round ? M.dormer : M.roofRed);
    p.box({ w, h, d, y: -0.35, z: -d / 2, open: 'kbt' });
    p.withLod('mid', () => p.window({ w: round ? 0.72 : 0.86, h: 1.0, y: -0.04, z: -0.03, head: round ? 'round' : 'flat', bars: round ? [2, 3] : [3, 4], lit: 0.12, frameMat: round ? M.white : M.frame, sill: false }));
    // the little gable and its roof
    const e = w / 2 + 0.16, y = h - 0.36, t = y + 0.52;
    p.mat(round ? M.dormer : M.roofRed).face([[-w / 2, y, 0], [w / 2, y, 0], [0, t - 0.06, 0]]);
    p.mat(round ? M.roofGrey : M.roofRed);
    p.quad([-e, y, 0.16], [0, t, 0.16], [0, t, -d], [-e, y, -d]);
    p.quad([0, t, 0.16], [e, y, 0.16], [e, y, -d], [0, t, -d]);
    if (p.near) { p.quad([0, t - 0.07, 0.16], [-e, y - 0.07, 0.16], [-e, y, 0.16], [0, t, 0.16]); p.quad([e, y - 0.07, 0.16], [0, t - 0.07, 0.16], [0, t, 0.16], [e, y, 0.16]); }
  });
  out.dormerR = dormer(false);
  out.dormerB = dormer(true);
  return out;
}

/** The two upper storeys of a southern bay. */
function bifora(p, M) {
  const { w, c } = PAIR_B, y0 = Y.sill2 + 0.04, h = 2.02, cy = 7.6, ro = 1.36, hw = 1.36;
  for (const s of [-1, 1]) p.mat(M.trim).window({ x: s * c, y: y0, z: p.mid ? 0 : 0.03, w, h, head: 'round', bars: [2, p.mid ? 3 : 4], reveal: 0.27, frame: 0.06, frameMat: M.frame, lit: 0.45, sill: false });
  const c3 = 0.68, w3 = 0.86, y3 = Y.sill3 + 0.06, t3 = 11.62, o3 = c3 + w3 / 2 + 0.22;
  for (const s of [-1, 1]) p.mat(M.wall).window({ x: s * c3, y: y3, w: w3, h: t3 - y3, bars: [2, TRANSOM], reveal: 0.22, frame: 0.06, frameMat: M.frame, lit: 0.4, sill: false });
  p.mat(M.trim);
  if (p.mid) {
    p.arch({ w: 2 * ro, thick: 0.24, y: cy, z: 0.05, faces: 'f', segments: 6 });
    for (const [a, b] of [[-o3, -c3 - w3 / 2], [-c3 + w3 / 2, c3 - w3 / 2], [c3 + w3 / 2, o3]]) p.quad([a, y3, 0.05], [b, y3, 0.05], [b, t3, 0.05], [a, t3, 0.05]);
    bx(p, -o3 - 0.1, o3 + 0.1, t3, t3 + 0.42, 0.2, 0, 'kblr');
    return;
  }
  // the field of the pair: pale plaster under the great arch, cut round the windows
  const arc = p.k.archPoints(2 * ro, ro, p.seg(16, 8)).map((q) => [q[0], cy + q[1]]);
  const hole = (s) => p.k.openingOutline({ x: s * c, y: y0, w, h, head: 'round' }, p.seg(10, 6)).map((q) => [q[0], q[1], 0.03]);
  p.face([[-hw, y0, 0.03], [hw, y0, 0.03], ...arc.reverse().map((q) => [q[0], q[1], 0.03])], { concave: true, holes: [hole(-1), hole(1)] });
  arc.reverse();
  p.sweepV({ path: arc, profile: [[0.03, 0], [0.12, 0], [0.12, 0.08], [0.06, 0.1], [0.06, 0.16], [0.13, 0.18], [0.13, 0.27], [0, 0.27]], z: 0, caps: true });
  // the ends of the great arch hang on little drops
  for (const s of [-1, 1]) {
    bx(p, s * (ro + 0.14) - 0.13, s * (ro + 0.14) + 0.13, cy - 0.16, cy, 0.16);
    bx(p, s * (ro + 0.14) - 0.07, s * (ro + 0.14) + 0.07, cy - 0.32, cy - 0.16, 0.1);
  }
  // rings round the two lights, the column between them, the eye and the rays of the field
  const sp = y0 + h - w / 2;
  for (const s of [-1, 1]) p.arch({ x: s * c, w: w + 0.06, thick: 0.13, y: sp, z: 0.09, depth: 0.06, faces: 'fe', segments: p.seg(10, 6) });
  bx(p, -0.2, 0.2, sp - 0.16, sp - 0.02, 0.15);
  p.cyl({ r: 0.105, h: sp - 0.16 - y0, y: y0, z: 0.03, segments: p.seg(8, 6), caps: false });
  p.push().at(0, 8.63, 0.05).rotX(90).torus({ R: 0.13, r: 0.035, segments: 10, tube: 4 }).pop();
  for (let i = 0; i < 9; i++) {
    const a = (24 + i * 16.5) * RAD, q0 = Math.abs(i - 4) < 2 ? 0.98 : 1.1, q1 = 1.3;
    p.push().at(Math.cos(a) * q0, cy + Math.sin(a) * q0, 0.03).rotZ(((a - Math.PI / 2) * 180) / Math.PI);
    p.box({ w: 0.05, h: q1 - q0, d: 0.05, z: 0.02, open: 'k' });
    p.pop();
  }
  // panels between the belt and the sill
  for (const s of [-1, 1]) {
    bx(p, s * 0.72 - 0.56, s * 0.72 + 0.56, Y.belt + 0.14, Y.sill2 - 0.2, 0.04);
    p.mat(M.wall).quad([s * 0.72 - 0.44, Y.belt + 0.25, 0.046], [s * 0.72 + 0.44, Y.belt + 0.25, 0.046], [s * 0.72 + 0.44, Y.sill2 - 0.31, 0.046], [s * 0.72 - 0.44, Y.sill2 - 0.31, 0.046]).mat(M.trim);
    bx(p, s * 0.72 - 0.56, s * 0.72 + 0.56, 9.64, 9.88, 0.035);
  }
  // the third storey: frame, post, shelf
  for (const s of [-1, 1]) bx(p, s < 0 ? -o3 : c3 + w3 / 2, s < 0 ? -c3 - w3 / 2 : o3, y3 - 0.02, t3 + 0.18, 0.07, 0, 'kb');
  bx(p, -c3 + w3 / 2, c3 - w3 / 2, y3, t3 + 0.02, 0.07, 0, 'ktb');
  bx(p, -0.1, 0.1, y3, t3 + 0.02, 0.12, 0, 'ktb');
  bx(p, -o3 + 0.2, o3 - 0.2, t3, t3 + 0.18, 0.07, 0, 'kb');
  bx(p, -o3 - 0.04, o3 + 0.04, t3 + 0.18, t3 + 0.34, 0.12);
  bx(p, -o3 - 0.16, o3 + 0.16, t3 + 0.34, t3 + 0.44, 0.28);
}
