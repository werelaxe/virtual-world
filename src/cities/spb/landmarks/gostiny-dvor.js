/**
 * Большой Гостиный двор (J.-B. Vallin de la Mothe, 1761–1785). Dossier: docs/style/landmarks.md §4.3 (row
 * `gostiny-dvor`): a two-storey trading block filling a whole quarter, 230 m along Nevsky, perimeter over 1 km
 * [S:Q]. All four sides the same: two tiers of round arches, one per bay (bay ≈ 4.5 m, lower arch ≈ 5 m high
 * [E]), flat Tuscan pilasters between them, white arch frames on a `#ECD890` wall, cornice ≈ 12 m [E]; the
 * corners rounded; a four-column portico with a pediment in the middle of the Nevsky side; a metro entrance in
 * the corner (the Gostiny Dvor vestibule at Nevsky and Dumskaya).
 *
 * The walls follow the real OSM outline (`env.outline()`), cleaned: the spike on the Perinnaya line goes,
 * collinear points merge and every rounded corner is re-cut into equal chords of about 5.4 m so that each
 * carries one arch. The lower tier is an open arcade in front of a gallery 4.2 m deep, with arched shop
 * windows on its back wall (lit at night); the upper tier is a second open gallery with a low railing and shop windows at its
 * back (photographs of the Nevsky line). A hipped roof rises from
 * the cornice to a ridge 10.75 m in and falls to the courtyard wall 21.5 m in. The later buildings of the
 * courtyards are drawn as plain volumes from their OSM parts (the generic city drew them from the same data).
 *
 * Local frame: origin = the middle of the Nevsky front on the building line (the middle of the portico),
 * facing 14: +z = out onto Nevsky, +x = towards Sadovaya St (west), −x = towards Dumskaya St and the Perinnaya
 * line, the block runs back to z ≈ −320 (Lomonosov St).
 */
import { kitOrder } from '../../../world/landmark/ext/nevsky/common.js';
import { offsetPath } from '../../../world/landmark/kit/facade.js';

export const meta = {
  id: 'gostiny-dvor',
  name: 'Большой Гостиный двор',
  replaces: [-1147588],
  at: { e: 928.88, n: -529.04 },
  facing: 14,
  ground: 'curb',
  radius: 340,
  height: 23,
  flood: { color: '#FFE4C0', strength: 0.75 },
  studio: { detail: [0, 8, 2, 30, 20, 8] },
};

const OSM_ID = -1147588;
/** OSM parts of the perimeter range itself (drawn by the model, not as volumes). */
const RANGE_PARTS = new Set([-8605230, -9241917]);
/**
 * Parts the outline file keeps only in part: the upper tier (4.5–18.4 m) of the long inner range parallel to
 * the Perinnaya line and the second piece of its ground floor (local metres, from tools/dump_area.py).
 */
const EXTRA = [
  {
    mh: 4.5, h: 18.4,
    ring: [[160.9, -262.74], [120.83, -278.18], [116.03, -274.3], [97.57, -248.58], [80.41, -225.75], [28.46, -153.09], [-14.08, -93.11], [-30.86, -70.43], [-33.01, -67.18], [-19.52, -57.54], [-17.63, -60.25], [-16.76, -59.76], [128.04, -255.69], [137.21, -253.04], [134.57, -245.27], [132.48, -246.25], [131.09, -242.41], [133.28, -241.5], [131.38, -235.95], [149.32, -229.83]],
  },
  {
    mh: 0, h: 4.5,
    ring: [[42.55, -140.01], [27.18, -151.3], [-14.08, -93.11], [-30.86, -70.43], [-33.01, -67.18], [-19.52, -57.54], [-17.63, -60.25], [-16.76, -59.76]],
  },
];
/** The four street lines (two points each, kit order): Lomonosov St, Perinnaya line, Nevsky, Sadovaya St. */
const LINES = [
  [[197.85, -287.49], [111.82, -320.61]],
  [[99.22, -311.65], [-112.36, -20.38]],
  [[-74.55, -0.19], [102.08, 0.24]],
  [[109.1, -7.77], [203.47, -279.19]],
];

/** Heights and sizes, metres [E unless the dossier gives them]. */
const W = {
  plinth: 0.45,
  t1: 6.2, // top of the lower tier = gallery ceiling
  belt: 0.7, // white band between the tiers
  t2: 11.6, // top of the upper wall, foot of the cornice
  cornice: 1.0,
  wall: 0.8, // the arcade wall
  gallery: 4.2, // street line to the shop fronts
  ridgeIn: 10.75,
  depth: 21.5, // street line to the courtyard wall
  ridge: 3.6, // rise of the roof
  bay: 4.5,
  archW: 3.3,
  archTop: 5.3,
  upW: 2.6, // the arches of the upper gallery, from a photograph: 0.58 of the bay, down to the belt
  upSill: 7.0,
  upH: 3.6,
  upShopW: 2.1,
  upShopH: 2.9,
  shopW: 2.7,
  shopH: 4.4,
  shopSill: 0.3,
  pilLow: 0.72,
  pilUp: 0.62,
};
const TOP = W.t2 + W.cornice;
const DEG = Math.PI / 180;

function materials(k) {
  const K = k.KIND, P = k.PATTERN;
  return {
    wall: k.mat(K.plaster, '#ECD890'),
    trim: k.mat(K.plaster, '#F4F0E4'),
    plinth: k.mat(K.stone, '#8E8882', { pattern: P.ashlar, param: 45 }),
    gallery: k.mat(K.plaster, '#E6D18E', { ao: 0.5, flood: 0.5 }),
    ceiling: k.mat(K.plaster, '#EFE8D4', { ao: 0.4, flood: 0.5 }),
    roof: k.mat(K.roof, '#6B726C', { pattern: P.seams, param: 55 }),
    // the courtyards are not floodlit (life.md 10.2: the fronts are): their walls stay dark round the lit windows
    court: k.mat(K.plaster, '#E2CD92', { flood: 0 }),
    courtRoof: k.mat(K.roof, '#686D6C', { pattern: P.seams, param: 60, flood: 0 }),
    iron: k.mat(K.metal, '#23282A'),
    shopFrame: k.mat(K.wood, '#3A2E26'),
    metro: k.mat(K.flat, '#1F57A8'),
    white: k.mat(K.flat, '#F7F7F2'),
  };
}

/* ------------------------------------------------------------------------------------------- plan helpers */

const dist = (a, b) => Math.hypot(b[0] - a[0], b[1] - a[1]);
const dirOf = (a, b) => Math.atan2(b[0] - a[0], b[1] - a[1]) / DEG;
function turnAt(p, q, s) {
  const t = dirOf(q, s) - dirOf(p, q);
  return ((t + 540) % 360) - 180;
}
/** Point at arc length `s` along an open polyline. */
function along(pts, s) {
  for (let i = 0; i < pts.length - 1; i++) {
    const l = dist(pts[i], pts[i + 1]);
    if (s <= l || i === pts.length - 2) {
      const t = l > 0 ? Math.min(1, s / l) : 0;
      return [pts[i][0] + (pts[i + 1][0] - pts[i][0]) * t, pts[i][1] + (pts[i + 1][1] - pts[i][1]) * t];
    }
    s -= l;
  }
  return pts[pts.length - 1].slice();
}

/** The street ring cleaned for the arcade (see the header). */
function cleanRing(ring) {
  const r = ring.map((p) => [p[0], p[1]]);
  for (let pass = 0; pass < 6; pass++) {
    let changed = false;
    for (let i = 0; i < r.length && r.length > 4; i++) {
      const n = r.length;
      const p = r[(i + n - 1) % n], q = r[i], s = r[(i + 1) % n];
      const t = Math.abs(turnAt(p, q, s));
      if (dist(p, q) < 0.25 || t > 165 || t < 2.5) {
        r.splice(i, 1);
        i--;
        changed = true;
      }
    }
    if (!changed) break;
  }
  const n = r.length;
  const L = r.map((p, i) => dist(p, r[(i + 1) % n]));
  const T = r.map((q, i) => Math.abs(turnAt(r[(i + n - 1) % n], q, r[(i + 1) % n])));
  const short = (i) => L[i] < 9 && T[i] < 60 && T[(i + 1) % n] < 60;
  const s0 = L.findIndex((l, i) => !short(i));
  if (s0 < 0) return r;
  const out = [];
  for (let c = 0; c < n; ) {
    const e = (s0 + c) % n;
    if (!short(e)) {
      out.push(r[e]);
      c++;
      continue;
    }
    const pts = [r[e]];
    let m = 0;
    while (c + m < n && short((s0 + c + m) % n)) {
      pts.push(r[(s0 + c + m + 1) % n]);
      m++;
    }
    let tot = 0;
    for (let i = 0; i < pts.length - 1; i++) tot += dist(pts[i], pts[i + 1]);
    const kk = Math.max(1, Math.round(tot / 5.4));
    out.push(pts[0]);
    for (let j = 1; j < kk; j++) out.push(along(pts, (tot * j) / kk));
    c += m;
  }
  return out;
}

function intersect(l1, l2) {
  const [a, b] = l1, [c, d] = l2;
  const r = [b[0] - a[0], b[1] - a[1]], s = [d[0] - c[0], d[1] - c[1]];
  const den = r[0] * s[1] - r[1] * s[0];
  const t = ((c[0] - a[0]) * s[1] - (c[1] - a[1]) * s[0]) / den;
  return [a[0] + r[0] * t, a[1] + r[1] * t];
}

/** Closest point on a closed polygon: `{ p, j, t }` (edge j, fraction t). */
function closestOn(poly, q) {
  let best = null;
  for (let j = 0; j < poly.length; j++) {
    const a = poly[j], b = poly[(j + 1) % poly.length];
    const dx = b[0] - a[0], dz = b[1] - a[1];
    const l2 = dx * dx + dz * dz || 1;
    const t = Math.max(0, Math.min(1, ((q[0] - a[0]) * dx + (q[1] - a[1]) * dz) / l2));
    const p = [a[0] + dx * t, a[1] + dz * t];
    const d = dist(p, q);
    if (!best || d < best.d) best = { p, j, t, d };
  }
  return best;
}

/** Everything in plan the levels and the collision share. */
function plan(env) {
  const o = env.outline(OSM_ID);
  const R = cleanRing(o ? o.ring : LINES.map((l) => l[0]));
  const n = R.length;
  const runs = [];
  for (let i = 0; i < n; i++) {
    const a = R[i], b = R[(i + 1) % n];
    const len = dist(a, b);
    const dx = (b[0] - a[0]) / len, dz = (b[1] - a[1]) / len;
    const deg = Math.atan2(-dz, dx) / DEG;
    const mid = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
    const portico = Math.abs(mid[0]) < 4 && mid[1] > 1 && len > 12;
    const nb = portico ? 3 : len >= 4.2 ? Math.max(1, Math.round(len / W.bay)) : 0;
    const bw = nb ? len / nb : 0;
    const centres = [];
    for (let j = 0; j < nb; j++) centres.push((j + 0.5) * bw);
    runs.push({ i, a, b, len, deg, t: [dx, dz], nrm: [-dz, dx], mid, portico, nb, bw, centres });
  }
  for (let i = 0; i < n; i++) {
    const prev = runs[(i + n - 1) % n], cur = runs[i];
    const t = Math.abs(turnAt(prev.a, cur.a, cur.b));
    cur.vertexPil = t < 40 && prev.nb > 0 && cur.nb > 0 && !prev.portico && !cur.portico;
    let d = cur.deg - prev.deg;
    d = ((d + 540) % 360) - 180;
    cur.vertexDeg = prev.deg + d / 2;
  }
  // the corner nearest the metro vestibule (Nevsky / Dumskaya)
  let metro = null;
  for (const r of runs) {
    if (r.nb !== 1) continue;
    const d = dist(r.mid, [-116.5, -9.5]);
    if (!metro || d < metro.d) metro = { run: r, d };
  }
  const S = kitOrder(LINES.map((l, i) => intersect(LINES[(i + 3) % 4], l)));
  return {
    R, runs, metro: metro && metro.run,
    TR: offsetPath(R, true, -W.wall),
    BR: offsetPath(R, true, -W.gallery),
    S,
    ridge: offsetPath(S, true, -W.ridgeIn),
    court: offsetPath(S, true, -W.depth),
    parts: courtParts(o),
  };
}

function courtParts(o) {
  const out = [];
  for (const p of (o && o.parts) || []) {
    if (RANGE_PARTS.has(p.id) || !(p.h > 0.6)) continue;
    out.push({ ring: kitOrder(p.ring), mh: p.mh || 0, h: p.h });
  }
  for (const p of EXTRA) out.push({ ring: kitOrder(p.ring), mh: p.mh, h: p.h });
  return out;
}

/** Run `fn` in the frame of a run: x along the wall from its start, z out to the street. */
function inRun(g, r, fn) {
  g.push().at(r.a[0], 0, r.a[1]).rotY(r.deg);
  try {
    fn();
  } finally {
    g.pop();
  }
}

/* ------------------------------------------------------------------------------------------------- parts */

function makeParts(g, k, M) {
  const P = {};
  const rise = W.archW / 2, spring = W.archTop - rise;
  P.pilLow = g.part((p) => {
    p.mat(M.trim);
    p.pilaster({ order: 'tuscan', h: W.t1 - W.plinth, w: W.pilLow, y: W.plinth, z: 0, proj: 0.13 });
  });
  P.pilUp = g.part((p) => {
    p.mat(M.trim);
    p.pilaster({ order: 'tuscan', h: W.t2 - W.t1 - W.belt, w: W.pilUp, y: W.t1 + W.belt, z: 0, proj: 0.11 });
  });
  P.arch = g.part((p) => {
    p.mat(M.trim);
    if (p.near) {
      const aw = 0.26, ap = 0.07;
      const pts = k.archPoints(W.archW, rise, p.seg(14, 8)).map((q) => [q[0], spring + q[1]]);
      p.sweepV({ path: pts, profile: [[0, 0], [ap, 0], [ap, aw * 0.7], [ap * 0.4, aw], [0, aw]], z: 0, caps: true });
      p.box({ w: 0.34, h: 0.62, d: 0.12, x: 0, y: W.archTop - 0.14, z: 0.06, open: 'k' });
      for (const s of [-1, 1]) p.box({ w: 0.3, h: 0.2, d: 0.1, x: s * (W.archW / 2 + 0.09), y: spring - 0.2, z: 0.05, open: 'k' });
    }
  });
  // the arch of the upper gallery: archivolt, imposts, a low railing
  P.archUp = g.part((p) => {
    p.mat(M.trim);
    if (!p.near) return;
    const r = W.upW / 2, sp = W.upSill + W.upH - r, aw = 0.2, ap = 0.06;
    const pts = k.archPoints(W.upW, r, p.seg(12, 8)).map((q) => [q[0], sp + q[1]]);
    p.sweepV({ path: pts, profile: [[0, 0], [ap, 0], [ap, aw * 0.7], [ap * 0.4, aw], [0, aw]], z: 0, caps: true });
    for (const s of [-1, 1]) p.box({ w: 0.36, h: 0.17, d: 0.09, x: s * (r + 0.12), y: sp - 0.17, z: 0.045, open: 'k' });
    p.mat(M.iron);
    p.box({ w: W.upW, h: 0.05, d: 0.05, x: 0, y: W.upSill + 0.86, z: -0.3, open: 'lr' });
    for (let i = 1; i < 14; i++) {
      const x = -r + (i * W.upW) / 14;
      p.quad([x - 0.012, W.upSill, -0.3], [x + 0.012, W.upSill, -0.3], [x + 0.012, W.upSill + 0.88, -0.3], [x - 0.012, W.upSill + 0.88, -0.3]);
    }
  });
  // the shop windows at the back; from as far as the mid level is seen the piers hide half of each
  const half = g.near ? 1 : 0.5;
  P.shopUp = g.part((p) => {
    p.mat(M.gallery);
    p.window({ w: W.upShopW * half, h: W.upShopH * (0.6 + 0.4 * half), head: 'round', bars: [2, 3], lit: 0.7, glass: 'shop', reveal: 0.16, frameMat: M.shopFrame, frame: 0.08, surround: false, sill: false });
  });
  P.shop = g.part((p) => {
    p.mat(M.gallery);
    p.window({ w: W.shopW * half, h: W.shopH, head: 'round', bars: [3, 4], lit: 0.85, glass: 'shop', reveal: 0.16, frameMat: M.shopFrame, frame: 0.09, surround: false, sill: false });
  });
  // the arches of the mid level: a rectangle and a half disc a hair in front of the wall (the shop window of the
  // gallery is put on it)
  P.archMid = g.part((p) => {
    const z = 0.03, n = 6;
    const arch = (w, y0, h) => {
      const r = w / 2, sp = y0 + h - r;
      p.mat(M.gallery);
      p.quad([-r, y0, z], [r, y0, z], [r, sp, z], [-r, sp, z]);
      for (let i = 0; i < n; i++) {
        const a0 = (i / n) * Math.PI, a1 = ((i + 1) / n) * Math.PI;
        p.face([[0, sp, z], [r * Math.cos(a0), sp + r * Math.sin(a0), z], [r * Math.cos(a1), sp + r * Math.sin(a1), z]]);
      }
    };
    arch(W.archW, 0, W.archTop);
    arch(W.upW, W.upSill, W.upH);
  });
  P.pilMid = g.part((p) => {
    p.mat(M.trim);
    p.box({ w: W.pilLow, h: W.t1 - W.plinth, d: 0.13, x: 0, y: W.plinth, z: 0.065, open: 'kb' });
    p.box({ w: W.pilUp, h: W.t2 - W.t1 - W.belt, d: 0.11, x: 0, y: W.t1 + W.belt, z: 0.055, open: 'kb' });
  });
  return P;
}

/* ------------------------------------------------------------------------------------------ the arcade */

/** Pier intervals `[x0, x1]` of a run (the wall between the arches). */
function piers(r) {
  if (!r.nb) return [[0, r.len]];
  const out = [];
  let x = 0;
  for (const cx of r.centres) {
    out.push([x, cx - W.archW / 2]);
    x = cx + W.archW / 2;
  }
  out.push([x, r.len]);
  return out.filter((p) => p[1] - p[0] > 0.02);
}

function arcadeNear(g, k, M, P, G) {
  const rise = W.archW / 2;
  for (const r of G.runs) {
    inRun(g, r, () => {
      // lower tier: the arcade wall, cut through, faces on both sides
      g.mat(M.wall);
      const holes = r.centres.map((cx) => ({ x: cx, y: -0.3, w: W.archW, h: W.archTop + 0.3, head: 'round' }));
      g.wallOpenings({ x0: 0, y0: -0.6, w: r.len, h: W.t1 + 0.6, holes, depth: W.wall, z: 0 });
      g.mat(M.gallery);
      g.push().at(r.len, 0, -W.wall).rotY(180);
      g.wallOpenings({ x0: 0, y0: -0.6, w: r.len, h: W.t1 + 0.6, holes: holes.map((q) => ({ ...q, x: r.len - q.x })), depth: 0, z: 0 });
      g.pop();
      // end caps (seen only in the inner corners)
      g.quad([0, -0.6, -W.wall], [0, -0.6, 0], [0, W.t1, 0], [0, W.t1, -W.wall]);
      g.quad([r.len, -0.6, 0], [r.len, -0.6, -W.wall], [r.len, W.t1, -W.wall], [r.len, W.t1, 0]);
      // granite plinth on the piers
      g.mat(M.plinth);
      for (const [x0, x1] of piers(r)) g.box({ w: x1 - x0, h: W.plinth, d: 0.09, x: (x0 + x1) / 2, y: 0, z: 0.045, open: 'kb' });
      // upper tier: the wall of the second gallery, cut through
      g.mat(M.wall);
      const ups = r.centres.map((cx) => ({ x: cx, y: W.upSill, w: W.upW, h: W.upH, head: 'round' }));
      g.wallOpenings({ x0: 0, y0: W.t1, w: r.len, h: W.t2 - W.t1, holes: ups, depth: W.wall, z: 0 });
      for (const cx of r.centres) {
        g.put(P.arch, cx, 0, 0);
        g.put(P.archUp, cx, 0, 0);
      }
      // pilasters at the bay boundaries (the portico has its own order)
      if (!r.portico && r.nb) {
        for (let j = 1; j < r.nb; j++) {
          g.put(P.pilLow, j * r.bw, 0, 0);
          g.put(P.pilUp, j * r.bw, 0, 0);
        }
        const nextVertex = G.runs[(r.i + 1) % G.runs.length].vertexPil;
        if (!r.vertexPil) {
          g.put(P.pilLow, 0.45, 0, 0);
          g.put(P.pilUp, 0.4, 0, 0);
        }
        if (!nextVertex) {
          g.put(P.pilLow, r.len - 0.45, 0, 0);
          g.put(P.pilUp, r.len - 0.4, 0, 0);
        }
      }
      if (r.portico) portico(g, k, M, r);
    });
    if (r.vertexPil) {
      g.put(P.pilLow, r.a[0], 0, r.a[1], r.vertexDeg);
      g.put(P.pilUp, r.a[0], 0, r.a[1], r.vertexDeg);
    }
  }
  gallery(g, k, M, P, G);
  if (G.metro) metroSign(g, M, G.metro, rise);
}

/** Ceiling and shop fronts of the galleries behind the two arcades. */
function gallery(g, k, M, P, G) {
  const n = G.R.length;
  g.mat(M.ceiling);
  for (let i = 0; i < n; i++) {
    const a = G.TR[i], b = G.TR[(i + 1) % n], c = G.BR[(i + 1) % n], d = G.BR[i];
    // facing down
    for (const y of [W.t1, W.t2 - 0.3]) g.quad([a[0], y, a[1]], [d[0], y, d[1]], [c[0], y, c[1]], [b[0], y, b[1]]);
    // the floor of the upper one, seen from the air
    const f = W.upSill;
    g.quad([a[0], f, a[1]], [b[0], f, b[1]], [c[0], f, c[1]], [d[0], f, d[1]]);
  }
  for (const r of G.runs) {
    const a = G.BR[r.i], b = G.BR[(r.i + 1) % n];
    const len = dist(a, b);
    if (len < 0.3) continue;
    const s0 = (a[0] - r.a[0]) * r.t[0] + (a[1] - r.a[1]) * r.t[1];
    const shops = r.centres.map((cx) => cx - s0).filter((x) => x > W.shopW / 2 + 0.3 && x < len - W.shopW / 2 - 0.3);
    g.push().at(a[0], 0, a[1]).rotY(r.deg);
    g.mat(M.gallery);
    g.wallOpenings({ x0: 0, y0: -0.3, w: len, h: W.t1 + 0.3, holes: shops.map((x) => ({ x, y: W.shopSill, w: W.shopW, h: W.shopH, head: 'round' })), depth: 0, z: 0 });
    g.wallOpenings({ x0: 0, y0: W.upSill, w: len, h: W.t2 - W.upSill, holes: shops.map((x) => ({ x, y: W.upSill + 0.02, w: W.upShopW, h: W.upShopH, head: 'round' })), depth: 0, z: 0 });
    for (const x of shops) {
      g.put(P.shop, x, W.shopSill, 0);
      g.put(P.shopUp, x, W.upSill + 0.02, 0);
    }
    g.pop();
  }
}

/** The portico in the middle of the Nevsky side: piers below, four Corinthian columns above, a pediment. */
function portico(g, k, M, r) {
  const ends = [0.5, r.len - 0.5];
  const xs = [ends[0], r.bw, 2 * r.bw, ends[1]];
  g.mat(M.trim);
  const up = W.t1 + W.belt;
  const colH = W.t2 - 0.6 - up;
  for (const x of xs) {
    g.box({ w: 0.95, h: W.t1 - W.plinth, d: 0.9, x, y: W.plinth, z: 0.45, open: 'kb' });
    g.mat(M.plinth);
    g.box({ w: 1.05, h: W.plinth, d: 1.0, x, y: 0, z: 0.5, open: 'kb' });
    g.mat(M.trim);
    g.box({ w: 1.05, h: W.belt, d: 1.0, x, y: W.t1, z: 0.5, open: 'k' });
    g.push().at(x, up, 0.5);
    g.column({ order: 'corinthian', h: colH, d: 0.56 });
    g.pop();
  }
  // architrave and frieze on the columns, cornice and pediment
  g.box({ w: r.len + 0.2, h: 0.6, d: 0.95, x: r.len / 2, y: W.t2 - 0.6, z: 0.475, open: 'kb' });
  g.sweep({ path: [[-0.1, 0.95], [r.len + 0.1, 0.95]], y: W.t2, profile: g.near ? k.profiles.cornice(W.cornice, 0.7) : k.profiles.corniceSimple(W.cornice, 0.7), caps: true });
  g.pediment({ w: r.len + 0.2, rise: 2.7, x: r.len / 2, y: TOP, z: 0.95, depth: 9.2, roofMat: M.roof });
}

/** The blue «М» of the metro hung in the corner arch (a 2nd draw call: text). */
function metroSign(g, M, r, rise) {
  if (!g.near) return;
  inRun(g, r, () => {
    const cx = r.centres[0];
    g.mat(M.metro);
    g.plaque({ w: 0.9, h: 0.9, x: cx, y: W.archTop - 1.75, z: -0.05, mat: M.metro, border: 0.05, text: 'М', textH: 0.62, textMat: M.white });
    g.mat(M.trim);
    g.cyl({ r: 0.02, h: 0.85, x: cx, y: W.archTop - 0.85, z: -0.1, segments: 4 });
  });
}

function arcadeMid(g, k, M, P, G) {
  for (const r of G.runs) {
    inRun(g, r, () => {
      g.mat(M.wall);
      g.quad([0, 0, 0], [r.len, 0, 0], [r.len, W.t2, 0], [0, W.t2, 0]);
      for (const cx of r.centres) {
        g.put(P.archMid, cx, 0, 0);
        g.put(P.shop, cx, W.shopSill, 0);
        g.put(P.shopUp, cx, W.upSill + 0.02, 0);
      }
      if (!r.portico && r.nb) for (let j = 0; j <= r.nb; j++) g.put(P.pilMid, Math.min(r.len - 0.4, Math.max(0.4, j * r.bw)), 0, 0);
      if (r.portico) portico(g, k, M, r);
    });
  }
}

function arcadeFar(g, k, M, G) {
  g.facade({
    path: G.R,
    closed: true,
    y: 0,
    bay: W.bay,
    storeys: [
      { h: W.t1, mat: M.wall, window: { w: W.archW, h: W.archTop - 0.1, sill: 0, open: true } },
      { h: W.t2 - W.t1, mat: M.wall, window: { w: W.upW, h: W.upH, sill: W.upSill - W.t1, open: true } },
    ],
    trimMat: M.trim,
    cornice: { h: W.cornice, proj: 0.7 },
  });
  const r = G.runs.find((q) => q.portico);
  if (r) inRun(g, r, () => {
    g.mat(M.trim);
    g.box({ w: r.len + 0.2, h: W.t2, d: 0.95, x: r.len / 2, y: 0, z: 0.475, open: 'kb' });
    g.pediment({ w: r.len + 0.2, rise: 2.7, x: r.len / 2, y: TOP, z: 0.95, depth: 9.2, roofMat: M.roof });
  });
}

/* ------------------------------------------------------------------------------------- mouldings, roof */

function mouldings(g, k, M, G) {
  g.mat(M.trim);
  const belt = [[0, 0], [0.14, 0], [0.14, 0.12], [0.08, 0.16], [0.08, 0.5], [0.2, 0.56], [0.2, W.belt], [0, W.belt]];
  g.sweep({ path: G.R, closed: true, y: W.t1, profile: g.near ? belt : [[0, 0], [0.14, 0], [0.2, W.belt], [0, W.belt]] });
  const ch = W.cornice, cp = 0.7;
  g.sweep({ path: G.R, closed: true, y: W.t2, profile: g.near ? k.profiles.cornice(ch, cp) : k.profiles.corniceSimple(ch, cp) });
}

/** One roof triangle, turned to face up. */
function upTri(g, a, b, c) {
  const ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2];
  const vx = c[0] - a[0], vy = c[1] - a[1], vz = c[2] - a[2];
  const ny = uz * vx - ux * vz;
  if (Math.abs(ux * vy - uy * vx) + Math.abs(ny) + Math.abs(uy * vz - uz * vy) < 1e-6) return;
  if (ny >= 0) g.face([a, b, c]);
  else g.face([a, c, b]);
}

function roof(g, M, G) {
  g.mat(M.roof);
  const E = G.R, Q = G.ridge, C = G.court;
  const yE = TOP - 0.02, yR = TOP + W.ridge;
  const P3 = (p, y) => [p[0], y, p[1]];
  const nq = Q.length;
  const proj = E.map((p) => closestOn(Q, p));
  for (let i = 0; i < E.length; i++) {
    const a = E[i], b = E[(i + 1) % E.length];
    const pa = proj[i], pb = proj[(i + 1) % E.length];
    const ridge = [pa.p];
    let j = pa.j, guard = 0;
    while (j !== pb.j && guard++ < nq) {
      j = (j + 1) % nq;
      ridge.push(Q[j]);
    }
    if (guard >= nq) ridge.length = 1;
    ridge.push(pb.p);
    const poly = [P3(a, yE), P3(b, yE), ...ridge.reverse().map((p) => P3(p, yR))];
    for (let t = 1; t < poly.length - 1; t++) upTri(g, poly[0], poly[t], poly[t + 1]);
  }
  for (let j = 0; j < nq; j++) {
    const a = P3(Q[j], yR), b = P3(Q[(j + 1) % nq], yR), c = P3(C[(j + 1) % nq], yE), d = P3(C[j], yE);
    upTri(g, a, b, c);
    upTri(g, a, c, d);
  }
}

/** The courtyard side of the range and the later buildings of the courtyards: plain volumes. */
function courtyards(g, M, G) {
  g.withLod('far', () => {
    g.mat(M.court);
    g.facade({
      path: G.court.slice().reverse(),
      closed: true,
      y: 0,
      bay: W.bay,
      storeys: [{ h: W.t1, window: { w: 1.6, h: 2.8, sill: 1.5 } }, { h: TOP - W.t1 - 0.5, window: { w: 1.5, h: 2.6, sill: 1.1 } }],
      trimMat: M.trim,
      cornice: { h: 0.5, proj: 0.3 },
    });
    for (const p of G.parts) {
      const h = p.h - p.mh;
      const n = Math.max(1, Math.round(h / 4.6));
      const st = [];
      for (let i = 0; i < n; i++) st.push({ h: h / n - (i === n - 1 ? 0.35 : 0), window: { w: 1.4, h: Math.min(2.3, h / n - 1.4), sill: 1.0 } });
      g.mat(M.court);
      g.facade({ path: p.ring, closed: true, y: p.mh, bay: 3.6, storeys: st, trimMat: M.trim, cornice: { h: 0.35, proj: 0.2 } });
      g.mat(M.courtRoof);
      g.prism({ pts: p.ring, y0: p.h - 0.05, y1: p.h, top: true, bottom: false, sides: false });
    }
  });
}

/* -------------------------------------------------------------------------------------------------- build */

export function build(k, env) {
  const g = k.geo(env);
  const M = materials(k);
  const G = plan(env);
  if (g.far) {
    arcadeFar(g, k, M, G);
  } else {
    const P = makeParts(g, k, M);
    if (g.near) arcadeNear(g, k, M, P, G);
    else arcadeMid(g, k, M, P, G);
    mouldings(g, k, M, G);
  }
  roof(g, M, G);
  courtyards(g, M, G);
  return g;
}

export function collision(c, env) {
  const G = plan(env);
  // the piers of the arcade, the wall over the arches, the shop fronts at the back of the gallery
  for (const r of G.runs) {
    for (const [x0, x1] of piers(r)) {
      const xm = (x0 + x1) / 2, zm = -W.wall / 2;
      c.box({ x: r.a[0] + r.t[0] * xm + r.nrm[0] * zm, z: r.a[1] + r.t[1] * xm + r.nrm[1] * zm, w: x1 - x0, d: W.wall, deg: r.deg, y0: 0, y1: W.archTop + 0.2, top: false });
    }
    if (r.portico) {
      for (const x of [0.5, r.bw, 2 * r.bw, r.len - 0.5]) c.box({ x: r.a[0] + r.t[0] * x + r.nrm[0] * 0.5, z: r.a[1] + r.t[1] * x + r.nrm[1] * 0.5, w: 1.05, d: 1.0, deg: r.deg, y0: 0, y1: W.t1 + W.belt });
    }
  }
  c.ring(G.R, W.archTop, TOP);
  c.ring(G.BR, 0, W.t1);
  c.ring(G.court, 0, TOP, { inside: true });
  c.floor(G.R, TOP, [G.court]);
  for (const p of G.parts) {
    c.ring(p.ring, p.mh, p.h);
    c.floor(p.ring, p.h);
  }
}
