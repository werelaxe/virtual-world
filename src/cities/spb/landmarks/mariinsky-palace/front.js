/** Mariinsky Palace: the walls, the windows, the order, the main cornice, the balustrade and the gables of the pavilions. */
import { offsetPath } from '../../../../world/landmark/kit/facade.js';
import { PATTERN } from '../../../../world/landmark/mats.js';
import { BACK, STREET, REAR, RUN, FRIEZE, EAVE, Y, PAVILIONS, RECESS, RIS } from './plan.js';

/** The windows of the streets and of the square (`M` = materials, `yard`: the plainer ones of the garden). */
export function windowSpecs(M, yard) {
  const frameMat = M.sash, glassMat = M.pane, mat = yard ? M.yard_frame : M.frame, lit = 0.13;
  return {
    ground: { w: 1.6, h: 2.71, sill: 0.86, bars: [2, 3], frame: 0.09, reveal: 0.3, lit, frameMat, glassMat, trimMat: mat, surround: { type: 'architrave', w: 0.3, proj: 0.07 }, pediment: yard ? false : { type: 'cornice', h: 0.18, proj: 0.24, gap: 0.14 }, apron: yard ? false : { h: 0.42 } },
    first: { w: 1.5, h: 3.21, sill: 1.42, bars: [2, 3], frame: 0.09, reveal: 0.3, lit, frameMat, glassMat, trimMat: mat, surround: { type: 'architrave', w: 0.33, proj: 0.09 }, pediment: { type: yard ? 'cornice' : 'triangle', h: 0.2, proj: 0.25, gap: 0.42 } },
    arched: { w: 1.75, h: 3.82, sill: 1.4, head: 'round', bars: [2, 3], frame: 0.1, reveal: 0.34, lit, frameMat, glassMat, trimMat: mat, surround: { type: 'architrave', w: 0.36, proj: 0.1 } },
    small: { w: 1.26, h: 1.89, sill: 1.07, bars: [2, 3], frame: 0.08, reveal: 0.26, lit, frameMat, glassMat, trimMat: mat, surround: { type: 'eared', w: 0.3, proj: 0.06 } },
  };
}

function storeys(M, W, yard, near) {
  const p = yard ? 'yard_' : '';
  return [
    { h: Y.ledge - Y.plinth, mat: near ? M.joint : M[p + 'rustic'], window: W.ground },
    { h: Y.mid - Y.ledge, mat: M[p + 'wall'], window: W.first },
    { h: Y.order - Y.mid, mat: M[p + 'wall'], window: W.small },
  ];
}

const isMid = (s) => s === RUN.eMid || s === RUN.wMid;
const BLANK = [1, 2, 4, 5, 13, 14, 16, 17, 20, 21];

/** The order: what stands on the pedestals of each run. `x` along the run, `t`: `p` flat pilaster, `m` the deeper one of a pavilion, `c` round column, `r` column and `k` corner pier of the centre. */
export function supports(segments) {
  const out = [];
  const add = (seg, t, xs) => xs.forEach((x) => out.push({ seg, t, x }));
  const joints = (s, from = 0, to = s.bays) => { const r = []; for (let j = from; j <= to; j++) r.push(s.margin + j * s.bw); return r; };
  for (const s of segments) {
    const i = s.index;
    if (i === RUN.east) add(i, 'p', [...joints(s, 0, s.bays - 1), s.len - 2.55, s.len - 0.62]);
    else if (i === RUN.eCorner) add(i, 'p', [0.67]);
    else if (i === RUN.wCorner) add(i, 'p', [s.len - 0.67]);
    else if (i === RUN.eInner) add(i, 'p', [1.4]);
    else if (i === RUN.wInner) add(i, 'p', [s.len - 1.4]);
    else if (isMid(i)) { add(i, 'm', [s.margin, s.len - s.margin]); add(i, 'c', joints(s, 1, 2)); }
    else if (i === RUN.eReturn || i === RUN.wReturn) add(i, 'p', [0.62, s.len - 0.62]);
    else if (i === RUN.eRecess || i === RUN.wRecess) add(i, 'p', joints(s, 1, 6));
    else if (i === RUN.eSide) add(i, 'p', [0.5, s.len - 0.6]);
    else if (i === RUN.wSide) add(i, 'p', [0.6, s.len - 0.5]);
    else if (i === RUN.centre) { add(i, 'k', [s.margin, s.len - s.margin]); add(i, 'r', [-1.5, -0.5, 0.5, 1.5].map((j) => s.len / 2 + j * 3.9)); }
    else if (i === RUN.west) add(i, 'p', [0.67, ...joints(s), s.len - 0.62]);
    else if (i === RUN.bend) add(i, 'p', [0.6, s.len - 0.5]);
  }
  return out;
}

const TYPE = { p: { w: 0.9, proj: 0.15 }, m: { w: 0.94, proj: 0.36 }, c: { d: 0.94, stand: 0.12, w: 0.94, proj: 0.5 }, r: { d: 0.98, stand: 0.18, w: 0.98, proj: 0.6 }, k: { w: 1.17, proj: 0.52 } };

/** One support with its pedestal, foot on the ledge. */
function support(p, M, t) {
  const o = TYPE[t], base = Y.sill - Y.ledge, h = Y.order - Y.sill;
  if (p.far) {
    if (t !== 'p') p.mat(M.order).box({ w: o.w, h: Y.order - Y.ledge, d: o.proj, z: o.proj / 2, open: 'kbt' });
    return;
  }
  p.mat(M.trim);
  if (p.mid && !o.d) { // two boxes and a flared bell: there are sixty of them
    p.box({ w: o.w + 0.2, h: base, d: o.proj + 0.08, z: (o.proj + 0.08) / 2, open: 'kb' });
    const y1 = base + h * 0.89, y2 = base + h, a = o.w / 2 - 0.05, b = o.w / 2 + 0.14, d = o.proj, e = d + 0.15;
    p.mat(M.order).box({ w: o.w, h: y1 - base, d, y: base, z: d / 2, open: 'kbt' });
    p.mat(M.capital).quad([-a, y1, d], [a, y1, d], [b, y2, e], [-b, y2, e]);
    p.quad([a, y1, d], [a, y1, 0], [b, y2, 0], [b, y2, e]).quad([-a, y1, 0], [-a, y1, d], [-b, y2, e], [-b, y2, 0]);
    return;
  }
  p.box({ w: o.w + 0.2, h: base - 0.14, d: o.proj + 0.08, z: (o.proj + 0.08) / 2, open: 'kb' });
  if (p.near) {
    p.box({ w: o.w + 0.34, h: 0.14, d: o.proj + 0.15, y: base - 0.14, z: (o.proj + 0.15) / 2, open: 'k' });
    p.box({ w: o.w + 0.3, h: 0.16, d: o.proj + 0.13, z: (o.proj + 0.13) / 2, open: 'kb' });
  }
  if (o.d && p.mid) {
    const r = o.d / 2;
    p.mat(M.order).lathe({ profile: [[r * 1.3, base], [r * 1.3, base + 0.22], [r, base + 0.42], [r * 0.87, base + h * 0.89]], z: o.stand, segments: 8, crease: 40 });
    p.mat(M.capital).lathe({ profile: [[r * 0.87, base + h * 0.89], [r * 1.25, base + h * 0.97]], z: o.stand, segments: 8 });
    p.box({ w: o.d * 1.2, h: h * 0.03, d: o.d * 1.2, y: base + h * 0.97, z: o.stand, open: 'kt' });
    return;
  }
  if (o.d) p.column({ order: 'corinthian', h, d: o.d, y: base, z: o.stand, fluted: true, mat: M.order, capMat: M.capital });
  else p.pilaster({ order: 'corinthian', h, w: o.w, proj: o.proj, y: base, fluted: true, mat: M.order, capMat: M.capital });
}

/** `g.balustrade`; at the middle level the rails and the slotted panel run through behind the pedestals (a third of the triangles). */
export function rail(g, o) {
  if (!g.mid) return g.balustrade(o);
  const { path, y, h, thick: t, spacing, pedestals = 3, pedestalW: w } = o, b = h * 0.14, c = h * 0.87, z = -t / 2, base = g.cur.slice();
  for (let i = 0; i + 1 < path.length; i++) {
    const [p, q] = [path[i], path[i + 1]], len = Math.hypot(q[0] - p[0], q[1] - p[1]), n = pedestals ? Math.max(1, Math.round(len / pedestals)) : 1;
    g.push().at(p[0], y, p[1]).rotY((-Math.atan2(q[1] - p[1], q[0] - p[0]) * 180) / Math.PI);
    g.quad([0, 0, 0], [len, 0, 0], [len, b, 0], [0, b, 0]);
    g.box({ w: len, h: h - c, d: t * 1.15, x: len / 2, y: c, z, open: 'lr' });
    for (let j = 0; j <= n; j++) if (j < n || i === path.length - 2) g.box({ w, d: w, h: h * 1.04, x: (j * len) / n, z, open: 'kb' });
    g.mat({ pattern: PATTERN.dentils, param: spacing * 100 });
    g.quad([0, b, z + 0.03], [len, b, z + 0.03], [len, c, z + 0.03], [0, c, z + 0.03]).quad([len, 0, z - 0.03], [0, 0, z - 0.03], [0, c, z - 0.03], [len, c, z - 0.03]);
    g.cur = base.slice();
    g.pop();
  }
  return g;
}

/** A frame of mouldings lying on the wall round a sunk field. */
export function panel(g, x, y, w, h, z, t = 0.09, proj = 0.05) {
  const [a, b, c, d] = [x - w / 2, x + w / 2, y, y + h];
  g.sweepV({ path: [[a, c], [a, d], [b, d], [b, c]], closed: true, profile: [[0, 0], [proj, 0], [proj, t * 0.6], [proj * 0.4, t], [0, t]], z });
}

/** Everything on the walls of the streets. */
export function streets(g, k, M) {
  const W = windowSpecs(M);
  const f = g.facade({
    path: STREET, y: -0.4, bay: 3.65, margin: 0.7,
    plinth: { h: Y.plinth + 0.4, proj: 0.1, mat: M.granite },
    segments: {
      [RUN.east]: { bays: 23, margin: 1.5 }, [RUN.eMid]: { bays: 3, margin: 0.7 }, [RUN.wMid]: { bays: 3, margin: 0.7 },
      [RUN.eRecess]: RECESS, [RUN.wRecess]: RECESS, [RUN.centre]: { bays: 5, margin: RIS - 9.75 },
      [RUN.eReturn]: { bays: 1 }, [RUN.wReturn]: { bays: 1 }, [RUN.eSide]: { bays: 1 }, [RUN.wSide]: { bays: 1 },
      [RUN.west]: { bays: 5, margin: 2.2 }, [RUN.bend]: { bays: 1 },
      ...Object.fromEntries(BLANK.map((i) => [i, { blank: true }])),
    },
    storeys: storeys(M, W, false, g.near),
    trimMat: M.trim,
    each: ({ seg, bay, storey }) => {
      if (g.mid) return null; // `flatWindows` draws them on a wall that stays whole
      if (isMid(seg)) return storey === 1 ? W.arched : storey === 0 && bay === 1 ? null : undefined;
      if (seg !== RUN.centre) return undefined;
      if (storey === 1) return W.arched;
      if (!storey && (bay === 0 || bay === 4)) return { ...W.arched, h: 4.0, sill: 0.95, apron: { h: 0.5 }, trimMat: M.porch };
      return storey ? undefined : { ...W.arched, h: 4.35, sill: 0, bars: [2, 4], lit: 0.9, glassMat: undefined, trimMat: M.porch };
    },
  });
  // the smooth band and the cornice that close the rusticated floor, the ledge under the windows
  const S = (mat, y, profile, near) => (g.near || !near) && g.mat(mat).sweep({ path: STREET, y, profile, caps: false });
  S(M.trim, Y.ledge - 0.3, g.near ? [[0, 0], [0.06, 0.03], [0.1, 0.1], [0.3, 0.13], [0.3, 0.26], [0.02, 0.32]] : [[0, 0], [0.3, 0.2], [0, 0.32]]);
  S(M.band, Y.ledge - 0.86, [[0, 0], [0.05, 0], [0.05, 0.56], [0, 0.57]], true);
  S(M.trim, Y.sill - 0.17, [[0, 0], [0.09, 0.05], [0.09, 0.15], [0, 0.17]], true);
  // the order
  const parts = {}, sup = supports(f.segments);
  const put = (t, x) => { parts[t] = parts[t] || g.part((p) => support(p, M, t)); g.put(parts[t], x, Y.ledge, 0); };
  for (const s of f.segments) s.frame(() => {
    for (const q of sup) if (q.seg === s.index) put(q.t, q.x);
    if (s.index === RUN.centre && !g.far) { // inside the porch the wall is smooth and pale
      const y0 = Y.floor, y1 = Y.ledge - 0.9;
      g.mat(M.porch);
      if (g.mid) g.quad([0, y0, 0.02], [s.len, y0, 0.02], [s.len, y1, 0.02], [0, y1, 0.02]);
      else g.wallOpenings({ x0: 0, y0, w: s.len, h: y1 - y0, holes: s.centres.map((x, b) => (b % 4 ? { x, y: Y.plinth, w: 1.8, h: 4.35, head: 'round' } : { x, y: Y.plinth + 0.95, w: W.arched.w, h: 4, head: 'round' })), depth: 0.03, z: 0.03 });
    }
    if (g.near) { bossage(g, M, s); dress(g, k, M, s, W, sup); }
    if (g.mid) flatWindows(g, M, s, W);
  });
  eaves(g, M);
  return f;
}

/** Corners of the outline where the run ends: +1 the wall turns away, -1 it meets another wall. */
const turn = (i) => { const [a, b, c] = [STREET[Math.max(0, i - 1)], STREET[i], STREET[Math.min(STREET.length - 1, i + 1)]], q = (b[0] - a[0]) * (c[1] - b[1]) - (b[1] - a[1]) * (c[0] - b[0]); return q > 0.01 ? -1 : 1; };

/** The rusticated floor stone by stone: eleven courses of bevelled blocks that break joint, clear of the windows and the doors. */
function bossage(g, M, s) {
  const i = s.index, y0 = Y.plinth, n = 11, h = (Y.ledge - 0.86 - y0) / n, L = 1.04, gap = 0.016, b = 0.035, z = 0.055;
  if (i === RUN.centre) return;
  const from = turn(i) > 0 ? -z : z, to = s.len + (turn(i + 1) > 0 ? z : -z);
  for (let j = 0; j < n; j++) {
    const y = y0 + j * h, top = y + h, free = [];
    let x = from;
    s.centres.forEach((c, m) => {
      const door = isMid(i) && m === 1, half = door ? 1.32 : 1.18, lo = door ? 0 : Y.plinth + 0.3, hi = door ? 5.62 : 5.56;
      if (top <= lo || y >= hi) return;
      if (c - half > x) free.push([x, c - half]);
      x = c + half;
    });
    if (x < to) free.push([x, to]);
    for (const [a, e] of free) {
      if (e - a < 0.12) continue;
      const cuts = [a];
      for (let q = Math.ceil(a / L - (j % 2) / 2) * L + (j % 2) * L * 0.5; q < e; q += L) if (q - cuts[cuts.length - 1] > 0.3 && e - q > 0.3) cuts.push(q);
      cuts.push(e);
      for (let m = 0; m + 1 < cuts.length; m++) {
        const [l, r, d, u] = [cuts[m] + gap, cuts[m + 1] - gap, y + gap, top - gap];
        g.mat(M.blocks[Math.abs(Math.round(cuts[m] * 7.3) * 5 + j * 3 + i) % M.blocks.length]);
        g.quad([l + b, d + b, z], [r - b, d + b, z], [r - b, u - b, z], [l + b, u - b, z]);
        g.quad([l, u, 0], [l + b, u - b, z], [r - b, u - b, z], [r, u, 0]);
        g.quad([l, d, 0], [r, d, 0], [r - b, d + b, z], [l + b, d + b, z]);
        g.quad([l, d, 0], [l + b, d + b, z], [l + b, u - b, z], [l, u, 0]);
        g.quad([r, d, 0], [r, u, 0], [r - b, u - b, z], [r - b, d + b, z]);
      }
    }
  }
}

/** The small things of one run: panels under the windows, imposts of the arches, balusters, consoles, vents, floodlamps. */
function dress(g, k, M, s, W, sup) {
  const i = s.index, own = sup.filter((q) => q.seg === i);
  const strip = [RUN.eCorner, RUN.wCorner, RUN.eInner, RUN.wInner].indexOf(i);
  if (strip >= 0) { // the tall sunk panel between the two pilasters of a corner
    const x = strip === 0 || strip === 3 ? 1.62 : s.len - 1.62;
    g.mat(M.trim); panel(g, i === RUN.wInner ? s.len - 0.42 : i === RUN.eInner ? 0.42 : x, 9.95, 0.42, 7.9, 0);
    panel(g, i === RUN.wInner ? s.len - 0.42 : i === RUN.eInner ? 0.42 : x, 8.42, 0.42, 0.7, 0, 0.07, 0.04);
  }
  const foot = g.part((p) => { p.mat(M.frame); for (const e of [-1, 1]) p.box({ w: 0.2, h: 0.36, d: 0.2, x: e * 0.86, y: -0.44, z: 0.1, open: 'kt' }); });
  const vent = g.part((p) => { p.mat(M.dark).box({ w: 0.95, h: 0.34, d: 0.03, z: 0.115, open: 'k' }); p.mat(M.iron); for (let j = 0; j < 7; j++) p.box({ w: 0.03, h: 0.34, d: 0.02, x: -0.42 + j * 0.14, z: 0.14, open: 'kbt' }); });
  s.centres.forEach((x, b) => {
    const door = i === RUN.centre || (isMid(i) && b === 1);
    if (!door) { g.put(foot, x, Y.plinth + 0.86, 0); if (i !== RUN.bend) g.put(vent, x, 0.62, 0); }
    if (isMid(i) || i === RUN.centre) {
      // the arches stand on little piers with imposts
      const y = Y.sill + 3.82 - 0.875;
      g.mat(M.frame);
      for (const e of [-1, 1]) g.box({ w: 0.46, h: 0.16, d: 0.17, x: x + e * 1.07, y: y - 0.12, z: 0.085, open: 'k' });
      g.box({ w: 0.26, h: 0.5, d: 0.16, x, y: Y.sill + 3.74, z: 0.08, open: 'k' });
      if (isMid(i)) g.mat(M.trim).balustrade({ w: s.bw - 1.2, x, z: 0.3, y: Y.ledge + 0.02, h: 1.32, pedestals: 0, thick: 0.24, spacing: 0.3, pedestalW: 0.1 });
    } else { g.mat(M.trim); panel(g, x, 8.42, 1.9, 0.72, 0, 0.08, 0.05); }
  });
  // the lamps that light the front stand on the ledge before the pedestals
  if (i !== RUN.east) {
    const lamp = g.part((p) => { p.mat(M.iron).box({ w: 0.32, h: 0.24, d: 0.16, z: 0.26, y: 0.12 }); p.box({ w: 0.05, h: 0.14, d: 0.05, z: 0.26 }); p.mat({ ...k.M.lamp, aux: p.litAux(0.9) }).quad([-0.13, 0.365, 0.2], [0.13, 0.365, 0.2], [0.13, 0.365, 0.32], [-0.13, 0.365, 0.32]); });
    for (const q of own) if (q.t === 'p') g.put(lamp, q.x, Y.ledge + 0.02, 0.05);
  }
}

/** Middle level: every window as a frame and a pane on the uncut wall; the great ones keep their round head or triangular pediment. */
function flatWindows(g, M, s, W, yard) {
  const i = yard ? -1 : s.index, centre = i === RUN.centre, round = isMid(i) || centre, frame = yard ? M.yard_frame : M.frame;
  const field = (x, r, y0, y1, z, arch) => { // counter-clockwise from the right foot
    if (!arch) return g.quad([x - r, y0, z], [x + r, y0, z], [x + r, y1, z], [x - r, y1, z]);
    const pts = [[x + r, y0]];
    for (let a = 0; a <= 6; a++) pts.push([x + r * Math.cos((a * Math.PI) / 6), y1 - r + r * Math.sin((a * Math.PI) / 6)]);
    pts.push([x - r, y0]);
    const v = pts.map(([a, b]) => g.vert(a, b, z, 0, 0, 1, a, b));
    for (let a = 1; a + 1 < v.length; a++) g.tri(v[0], v[a], v[a + 1]);
    return g;
  };
  const one = (o, x, y, mat = frame) => {
    const e = o.surround.w, r = o.w / 2, arch = o.head === 'round';
    g.mat(mat); field(x, r + e, y - e / 2, y + o.h + e, 0.04, arch);
    g.mat({ ...M.pane, aux: g.litAux(o.lit) }).pane({ x, y, w: o.w, h: o.h, z: 0.08, head: o.head, bars: o.bars, frame: M.sash.rgb, drawn: 1 });
  };
  s.centres.forEach((x, b) => {
    if (centre) one({ ...W.arched, h: b % 4 ? 4.35 : 4 }, x, b % 4 ? Y.plinth : Y.plinth + 0.95, M.porch);
    else if (!(isMid(i) && b === 1)) one(W.ground, x, Y.plinth + W.ground.sill);
    const o = round ? W.arched : W.first;
    one(o, x, Y.ledge + o.sill);
    one(W.small, x, Y.mid + W.small.sill);
    if (round || yard) return;
    const y = Y.ledge + o.sill + o.h + o.surround.w + 0.3, w = o.w / 2 + 0.57, t = y + 0.62, z = 0.26;
    g.mat(M.frame).face([[x - w, y, z], [x + w, y, z], [x, t, z]]);
    g.quad([x - w, y, 0], [x + w, y, 0], [x + w, y, z], [x - w, y, z]);
    g.quad([x + w, y, z], [x + w, y, 0], [x, t, 0], [x, t, z]);
    g.quad([x - w, y, 0], [x - w, y, z], [x, t, z], [x, t, 0]);
  });
}

/** Runs along the frieze as `fn(length)` in their own frames. */
function runs(g, path, from, to, fn) {
  for (let i = from; i < to; i++) {
    const a = path[i], b = path[i + 1], len = Math.hypot(b[0] - a[0], b[1] - a[1]);
    g.push().at(a[0], 0, a[1]).rotY((-Math.atan2(b[1] - a[1], b[0] - a[0]) * 180) / Math.PI);
    fn(len, i);
    g.pop();
  }
}

/** Entablature with its modillions, the green gutter, the balustrade and the gables. */
function eaves(g, M) {
  const h = Y.cornice - Y.order, yc = Y.order + h * 0.63;
  g.mat(M.trim).entablature({ path: FRIEZE, y: Y.order, h, proj: EAVE, parts: [0.28, 0.35, 0.37], friezeMat: M.plain, dentils: g.near ? 'flat' : false });
  // the soffit over the wall and the windows
  g.mat(M.trim).ao(0.6).sweep({ path: FRIEZE, y: Y.order, profile: [[-0.7, 0], [0, 0]], caps: false });
  g.ao(1);
  if (g.near) {
    const pitch = 0.36, one = g.part((p) => p.mat(M.trim).box({ w: 0.17, h: 0.15, d: 0.44, z: 0.52, open: 'kt' }));
    runs(g, FRIEZE, 0, FRIEZE.length - 1, (len) => { const n = Math.floor((len + 0.6) / pitch); if (n > 2) for (let i = 0; i < n; i++) g.put(one, len / 2 + (i - (n - 1) / 2) * pitch, yc + 0.22, 0); });
  }
  // the sheet-iron slope from the edge of the cornice up to the balustrade (the gables stand in its place)
  const slope = [[EAVE + 0.03, -0.04], [EAVE + 0.03, 0.05], [0.12, Y.gutter - Y.cornice], [-0.7, Y.gutter - Y.cornice]];
  g.mat(M.green);
  for (const [a, b] of [[0, 3], [4, 16], [17, FRIEZE.length]]) g.sweep({ path: FRIEZE.slice(a, b), y: Y.cornice, profile: slope });
  // the balustrade, on the line of the walls
  const line = offsetPath(STREET, false, 0.02), B = { y: Y.gutter, h: Y.rail - Y.gutter, thick: 0.26, spacing: 0.34, pedestals: 3.65, pedestalW: 0.62 };
  g.mat(M.trim);
  const [e, w] = PAVILIONS;
  const far = () => rail(g, { ...B, path: line.slice(0, 2), pedestals: 3.54 });
  if (g.near) g.withLod('mid', far); else far();
  rail(g, { ...B, path: [line[1], [e - 7.45, line[1][1]]] });
  // over the recessed parts the pedestals stand over the pilasters
  const zb = 0.02 - BACK, bw = (line[8][0] - line[7][0] - 2 * RECESS.margin) / RECESS.bays, end = line[7][0] + RECESS.margin + bw;
  for (const s of [-1, 1]) {
    const R = (...p) => (s < 0 ? p : p.map((q) => [-q[0], q[1]]).reverse()), near = -end - 5 * bw;
    rail(g, { ...B, pedestals: 0, path: R([-(s < 0 ? -e : w) + 7.45, line[6][1]], line[6], line[7], [end, zb]) });
    rail(g, { ...B, pedestals: bw, path: R([end, zb], [-near, zb]) });
    rail(g, { ...B, pedestals: 0, path: R([-near, zb], [-10.05, zb]) });
  }
  rail(g, { ...B, path: [[w + 7.45, line[18][1]], ...line.slice(18)] });
  for (const c of PAVILIONS) gable(g, M, c);
}

/** The pediment of a pavilion with its gilded medallion; its roof runs back into the slope of the main one. */
function gable(g, M, cx) {
  const w = 12.9, ch = 0.52, rise = Y.gable - Y.cornice - ch - 0.06, z = 0.62;
  g.push().at(cx, Y.cornice, 0);
  g.mat(M.trim).pediment({ w, rise, z, cornice: { h: ch, proj: EAVE }, recess: 0.2, depth: 13, roofMat: M.roof, tympanumMat: M.tympanum });
  const hw = w / 2 + EAVE, a = (Math.atan2(rise, hw) * 180) / Math.PI;
  if (g.near) {
    const one = g.part((p) => p.mat(M.trim).box({ w: 0.17, h: 0.13, d: 0.42, z: 0.5, open: 'kt' }));
    for (const s of [-1, 1]) {
      g.push().at(0, rise, z).rotZ(-s * a);
      for (let i = 0; i < 18; i++) g.put(one, s * (0.35 + i * 0.4), 0.06, 0);
      g.pop();
    }
  }
  if (!g.far) {
    g.mat(M.gold).push().at(0, 0.86, z - 0.2).rotX(90);
    g.lathe({ profile: [[0.5, 0], [0.5, 0.09], [0.42, 0.13], [0.4, 0.09], [0, 0.1]], segments: g.seg(18, 10) });
    g.pop();
    if (g.near) { // the portrait on it
      g.push().at(0.02, 0.86, z - 0.1).scale(0.8, 1, 0.3);
      g.ball({ r: 0.17, y: 0.08 }).ball({ r: 0.22, y: -0.24 });
      g.pop();
    }
  }
  g.pop();
}

/** The garden front, the back and the two yards: the same storeys without the order. */
export function rear(g, k, M, holes) {
  const W = windowSpecs(M, true), far = g.far;
  const base = { y: -0.4, bay: 3.7, margin: 0.6, plinth: { h: Y.plinth + 0.4, proj: 0.08, mat: M.yard_granite }, storeys: storeys(M, W, true), trimMat: M.yard_trim, cornice: { h: Y.gutter - Y.order, proj: 0.7 } };
  const f = g.facade({ ...base, path: REAR, each: () => (g.mid ? null : undefined) });
  if (g.mid) for (const s of f.segments) s.frame(() => flatWindows(g, M, s, W, true));
  if (!far) g.mat(M.yard_trim).sweep({ path: REAR, y: Y.ledge - 0.3, profile: g.near ? [[0, 0], [0.18, 0.1], [0.18, 0.26], [0, 0.32]] : [[0, 0], [0.18, 0.2], [0, 0.32]], caps: false });
  if (!far) g.withLod(g.near ? 'mid' : 'far', () => { // garden front: pilasters and the balustrade of the street fronts, drawn flat
    const garden = REAR.slice(2, 4);
    rail(g.mat(M.yard_trim), { path: offsetPath(REAR, false, 0.02).slice(0, 7), y: Y.gutter, h: Y.rail - Y.gutter, thick: 0.26, spacing: 0.3, pedestals: 3.7, pedestalW: 0.6 });
    const L = garden[0][0] - garden[1][0], n = 9;
    const one = g.part((p) => p.mat(M.yard_order).box({ w: 0.8, h: Y.order - Y.ledge, d: 0.14, z: 0.07, open: 'kbt' }));
    g.push().at(garden[0][0], 0, garden[0][1]).rotY(180);
    for (let i = 0; i <= n; i++) g.put(one, 0.6 + (i * (L - 1.2)) / n, Y.ledge, 0);
    g.pop();
  });
  for (const h of holes || []) g.withLod(g.near ? 'mid' : 'far', () => g.facade({ ...base, path: h, closed: true, plinth: { h: 1, proj: 0.06, mat: M.yard_granite }, cornice: { h: Y.gutter - Y.order, proj: 0.5 } }));
}
