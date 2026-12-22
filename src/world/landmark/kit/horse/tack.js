/**
 * Tack of the sculpted horse, every piece optional: bridle (crownpiece and throat latch, brow band, cheek pieces,
 * nose band, bit rings), reins (lying on the neck, or drawn to a rider's or a groom's hand), saddle cloth,
 * shabrack or animal skin, saddle, girth, breast strap and horseshoes.
 *
 * Everything that lies on the horse is laid on the skin at rest (straps as ridged bands a little proud of the
 * surface, cloths as a second skin) and turned into the pose with it, so a strap follows an arched neck and an
 * opened jaw. Reins hang free and are drawn in the pose.
 */
import { TAU, DEG, sub, madd, cross, norm, len, mix, smooth, clamp, poleRow, tubeRings, noise3 } from './mesh.js';
import { PART, trunkUA, legAt } from './anatomy.js';
import { trunkPoint } from './body.js';
import { headPoint, headStation, jawWeight, MOUTH_CORNER } from './head.js';

/** The option `tack` as an object: `true` = bridle, saddle cloth and girth; a string lists pieces ('bridle cloth'). */
export function tackOf(t) {
  if (!t) return null;
  if (t === true) return { bridle: true, cloth: true, girth: true };
  if (typeof t === 'string') {
    const out = {};
    for (const k of t.split(/[\s,+]+/)) if (k) out[k] = true;
    return out;
  }
  const out = { ...t };
  if (out.reins && out.bridle === undefined) out.bridle = true;
  return out;
}

/** How far a rider's seat is raised by what lies on the back (h). */
export function seatLift(T) {
  if (!T) return 0;
  return (T.cloth ? 0.012 : 0) + (T.saddle ? 0.03 : 0);
}

/**
 * A band on a surface: `pts[k]` = `{ p, n, a1, a2 }` (a point of the surface at rest, the way out of it, the rig
 * numbers); `w` half width, `th` thickness. Three points across (four when `flat`): the edges on the surface,
 * the middle raised.
 */
function band(skin, pts, part, w, th, flat, cavEdge = 0.55) {
  const K = pts.length;
  const rows = [], cav = [], a1 = [], a2 = [];
  for (let k = 0; k < K; k++) {
    const a = pts[Math.max(0, k - 1)].p, b = pts[Math.min(K - 1, k + 1)].p;
    const t = norm(sub(b, a));
    const n = pts[k].n;
    const W = norm(cross(n, t));
    const p = pts[k].p;
    const e0 = madd(madd(p, W, -w), n, -th * 0.4), e1 = madd(madd(p, W, w), n, -th * 0.4);
    if (flat) rows.push([e0, madd(madd(p, W, -w * 0.72), n, th), madd(madd(p, W, w * 0.72), n, th), e1]);
    else rows.push([e0, madd(p, n, th), e1]);
    cav.push(flat ? [cavEdge, 0, 0, cavEdge] : [cavEdge, 0, cavEdge]);
    a1.push(pts[k].a1 === undefined ? 1 : pts[k].a1);
    a2.push(pts[k].a2 || 0);
  }
  skin.grid(rows, { part, closed: false, cav, a1: (i) => a1[i], a2: (i) => a2[i], inside: (c) => {
    // under the nearest point of the band
    let b = pts[0], bd = Infinity;
    for (const q of pts) {
      const d = (q.p[0] - c[0]) * (q.p[0] - c[0]) + (q.p[1] - c[1]) * (q.p[1] - c[1]) + (q.p[2] - c[2]) * (q.p[2] - c[2]);
      if (d < bd) {
        bd = d;
        b = q;
      }
    }
    return madd(b.p, b.n, -0.05);
  } });
}

/** A point of the trunk for a band: station, angle (radians), how far out. */
function onTrunk(R, u, a, off) {
  const p = trunkPoint(R, u, a, off), q = trunkPoint(R, u, a, off + 0.03);
  return { p, n: norm(sub(q, p)) };
}

/** A point of the head for a band, with the weight of the jaw there. */
function onHead(R, u, a, off) {
  const A = headPoint(R, u, a, off), B = headPoint(R, u, a, off + 0.05);
  return { p: A.p, n: norm(sub(B.p, A.p)), a1: 1, a2: jawWeight(A.l, A.d), l: A.l, d: A.d };
}

/** The station and the angle of the head's side at `(l, d)`. */
function headUA(R, l, d) {
  let lo = 0, hi = 15;
  let P = null;
  for (let it = 0; it < 20; it++) {
    const mid = (lo + hi) / 2;
    const T = headPoint(R, mid, 0, 0), B = headPoint(R, mid, Math.PI, 0);
    const c = (T.l - B.l) * (d - B.d) - (T.d - B.d) * (l - B.l);
    if (c < 0) lo = mid;
    else hi = mid;
    P = [T, B];
  }
  const u = (lo + hi) / 2;
  // the angle whose point is level with (l, d) on that section
  let a0 = 0.02, a1 = Math.PI - 0.02;
  const [T, B] = P;
  const v = clamp(((l - B.l) * (T.l - B.l) + (d - B.d) * (T.d - B.d)) / ((T.l - B.l) * (T.l - B.l) + (T.d - B.d) * (T.d - B.d)), 0, 1);
  for (let it = 0; it < 18; it++) {
    const mid = (a0 + a1) / 2;
    const q = headPoint(R, u, mid, 0);
    const vq = ((q.l - B.l) * (T.l - B.l) + (q.d - B.d) * (T.d - B.d)) / ((T.l - B.l) * (T.l - B.l) + (T.d - B.d) * (T.d - B.d));
    if (vq > v) a0 = mid;
    else a1 = mid;
  }
  return { u, a: (a0 + a1) / 2 };
}

/** The pieces laid on the horse at rest, added to the skin before it is posed. */
export function restTack(skin, R, r, T, q = 1) {
  if (!T || r < 1) return;
  const fine = r >= 3;
  const seg = (n) => Math.max(3, Math.round(n * (r >= 3 ? 1 : r === 2 ? 0.6 : 0.4) * q));
  const hs = R.head.L / 0.41;

  /* bridle */
  if (T.bridle) {
    const B = T.bridle === true ? {} : T.bridle;
    const w = 0.011, th = 0.005;
    const ring = (u, a0, a1, n, off = 0.012) => {
      const pts = [];
      for (let k = 0; k <= n; k++) pts.push(onHead(R, u, mix(a0, a1, k / n), off));
      return pts;
    };
    // crownpiece behind the ears and the throat latch under the jaw: one loop
    const uC = headStation(-0.03) - 0.25;
    if (r >= 2) band(skin, ring(uC, -Math.PI, Math.PI, seg(18)), PART.head, w * hs, th, fine);
    else band(skin, ring(uC, -1.5, 1.5, 4), PART.head, w * hs, th, false);
    // brow band in front of the ears
    if (B.browband !== false && r >= 2) band(skin, ring(headStation(0.085), -1.35, 1.35, seg(8)), PART.head, w * 0.85 * hs, th, fine);
    // nose band
    if (B.noseband !== false) band(skin, ring(headStation(0.68), -Math.PI, Math.PI, seg(16)), PART.head, w * hs, th, fine);
    // cheek pieces from the crownpiece down to the rings of the bit
    for (const side of [1, -1]) {
      const pts = [];
      const n = seg(7);
      for (let k = 0; k <= n; k++) {
        const t = k / n;
        const ua = headUA(R, mix(0.0, MOUTH_CORNER[0] - 0.02, t), mix(0.06, MOUTH_CORNER[1] + 0.02, t));
        pts.push(onHead(R, ua.u, side * ua.a, 0.012));
      }
      band(skin, pts, PART.head, w * 0.8 * hs, th, fine);
      // the ring of the bit at the corner of the mouth
      if (B.bit !== false && r >= 2) {
        const c = onHead(R, headStation(MOUTH_CORNER[0]) + 0.1, side * headUA(R, MOUTH_CORNER[0], MOUTH_CORNER[1]).a, 0.03);
        torus(skin, madd(c.p, [0, R.head.dd[1], R.head.dd[2]], -0.03 * R.head.L), [side, 0, 0], 0.046 * R.head.L, 0.009 * R.head.L, fine ? 10 : 6, fine ? 4 : 3, PART.head, 1, 0.5);
      }
    }
  }

  /* saddle cloth, shabrack or skin */
  if (T.cloth) {
    const C = T.cloth === true ? {} : typeof T.cloth === 'string' ? { kind: T.cloth } : T.cloth;
    const kind = C.kind || 'cloth';
    const u0 = C.from === undefined ? (kind === 'shabrack' ? 4.3 : kind === 'skin' ? 4.9 : 5.3) : C.from;
    const u1 = C.to === undefined ? (kind === 'skin' ? 10.6 : 10.25) : C.to;
    const drop = (C.drop === undefined ? (kind === 'skin' ? 96 : kind === 'shabrack' ? 104 : 98) : C.drop) * DEG;
    const nu = seg(kind === 'cloth' ? 8 : 11), na = seg(10);
    const off = 0.012;
    // how far down the side the edge hangs at the station u
    const edge = (t) => {
      if (kind === 'shabrack') return drop * (0.86 + 0.28 * Math.pow(1 - t, 3) + 0.06 * Math.pow(t, 4)); // long pointed corners behind
      if (kind === 'skin') return drop * (0.8 + 0.13 * Math.sin(t * 9.4) + 0.22 * Math.exp(-((t - 0.06) * (t - 0.06)) / 0.004) + 0.2 * Math.exp(-((t - 0.95) * (t - 0.95)) / 0.004));
      return drop;
    };
    const rows = [], cav = [];
    for (let i = -1; i <= nu + 1; i++) {
      const ti = clamp(i / nu, 0, 1);
      const rim = i < 0 || i > nu;
      const u = mix(u0, u1, ti) + (i < 0 ? -0.04 : i > nu ? 0.04 : 0);
      const A = edge(ti);
      const row = [], crow = [];
      for (let j = -1; j <= na + 1; j++) {
        const tj = clamp(j / na, 0, 1);
        const rimJ = j < 0 || j > na;
        let a = (tj * 2 - 1) * A;
        if (rimJ) a += (j < 0 ? -1 : 1) * 0.02;
        // a fold or two in the hanging part of a skin
        const wav = kind === 'skin' ? 0.004 * Math.sin(ti * 23 + tj * 5) * Math.abs(tj * 2 - 1) : 0;
        row.push(trunkPoint(R, u, a, rim || rimJ ? -0.002 : off + wav));
        crow.push(rim || rimJ ? 0.7 : Math.abs(tj * 2 - 1) > 0.93 || ti < 0.04 || ti > 0.96 ? 0.25 : 0);
      }
      rows.push(row);
      cav.push(crow);
    }
    skin.grid(rows, { part: PART.trunk, closed: false, cav, inside: (c) => [0, c[1] - 0.1, c[2]] });
  }

  /* saddle */
  if (T.saddle) {
    const u0 = 6.0, u1 = 9.75;
    const nu = seg(11), na = seg(12);
    const base = (T.cloth ? 0.012 : 0) + 0.006;
    const rows = [], cav = [];
    for (let i = -1; i <= nu + 1; i++) {
      const ti = clamp(i / nu, 0, 1);
      const rim = i < 0 || i > nu;
      const u = mix(u0, u1, ti);
      // the flaps hang down in the middle of the saddle's length
      const flap = smooth(0.22, 0.42, ti) * (1 - smooth(0.82, 0.97, ti));
      const A = mix(58, 100, flap) * DEG;
      const row = [], crow = [];
      for (let j = -1; j <= na + 1; j++) {
        const tj = clamp(j / na, 0, 1);
        const rimJ = j < 0 || j > na;
        const s = tj * 2 - 1;
        const a = s * A + (rimJ ? Math.sign(s) * 0.015 : 0);
        const top = 1 - smooth(0.35, 0.62, Math.abs(a)); // on the back, not on the flap
        // the seat: a dip between the pommel in front and the cantle behind
        const pommel = 0.05 * Math.exp(-((ti - 0.93) * (ti - 0.93)) / 0.006) * (1 - smooth(0.1, 0.5, Math.abs(a)));
        const cantle = 0.062 * Math.exp(-((ti - 0.06) * (ti - 0.06)) / 0.008) * (1 - smooth(0.45, 0.95, Math.abs(a)));
        const seat = 0.022 * top;
        row.push(trunkPoint(R, u, a, rim || rimJ ? base - 0.01 : base + 0.008 + seat + pommel + cantle));
        crow.push(rim || rimJ ? 0.7 : 0.05 + 0.3 * smooth(0.3, 0.6, Math.abs(a)) * (1 - smooth(0.6, 0.75, Math.abs(a))));
      }
      rows.push(row);
      cav.push(crow);
    }
    skin.grid(rows, { part: PART.trunk, closed: false, cav, inside: (c) => [0, c[1] - 0.1, c[2]] });
  }

  /* girth: a band round the barrel behind the elbows */
  if (T.girth) {
    const n = seg(26);
    const pts = [];
    const over = (T.cloth ? 0.014 : 0.003) + (T.saddle ? 0.01 : 0);
    for (let k = 0; k <= n; k++) {
      const a = mix(-Math.PI, Math.PI, k / n);
      // over the cloth on the back, on the hide under the belly
      const up = 1 - smooth(1.5, 1.9, Math.abs(a));
      pts.push(onTrunk(R, 9.0, a, mix(0.004, over, up)));
    }
    band(skin, pts, PART.trunk, 0.02, 0.006, fine);
  }

  /* breast strap: from the saddle round the shoulders and the breast */
  if (T.breast) {
    const n = seg(9);
    const side = (sgn) => {
      const pts = [];
      for (let k = 0; k <= n; k++) {
        const t = k / n;
        const z = mix(0.21, 0.56, t), y = R.sy(mix(0.8, 0.745, t));
        const ua = trunkUA(R, z, y, 8, 16);
        pts.push(onTrunk(R, ua.u, sgn * ua.a, 0.006));
      }
      return pts;
    };
    const L = side(1), Rr = side(-1).reverse();
    band(skin, L.concat(Rr.slice(1)), PART.trunk, 0.016, 0.006, fine);
  }

  /* horseshoes: an iron rim under each hoof, open at the heel */
  if (T.shoes && r >= 2) {
    for (const name of ['FL', 'FR', 'HL', 'HR']) {
      const side = name[1] === 'L' ? 1 : -1;
      const table = name[0] === 'F' ? R.fore : R.hind;
      const n = seg(12);
      const row = (y, k) => {
        const tr = legAt(table, table.length - 1 - y / (table[table.length - 2][0] - table[table.length - 1][0] || 1));
        const out = [];
        for (let j = 0; j <= n; j++) {
          const th = mix(-2.35, 2.35, j / n);
          const s = Math.sin(th), c = Math.cos(th), ex = 2 / tr[5];
          out.push([side * (tr[3] + tr[4] * k * Math.sign(s) * Math.pow(Math.abs(s), ex)), y, tr[1] + tr[2] * k * Math.sign(c) * Math.pow(Math.abs(c), ex)]);
        }
        return out;
      };
      const rows = r >= 3 ? [row(0.0005, 0.78), row(-0.001, 1.07), row(0.012, 1.07), row(0.016, 0.99)] : [row(0, 1.07), row(0.012, 1.07), row(0.016, 0.99)];
      const tr = legAt(table, table.length - 1);
      const cavs = rows.map((_, i) => new Array(n + 1).fill(i === 0 && r >= 3 ? 0.6 : i === rows.length - 1 ? 0.7 : 0.1));
      skin.grid(rows, { part: PART[name], closed: false, cav: cavs, inside: [side * tr[3], 0.02, tr[1]] });
    }
  }
}

/** A ring (the bit's): centre, axis, radius, thickness. */
function torus(skin, c, axis, R0, r0, n, m, part, a1, a2) {
  const ax = norm(axis);
  const u = norm(cross(ax, Math.abs(ax[1]) > 0.9 ? [1, 0, 0] : [0, 1, 0])), v = cross(ax, u);
  const rows = [];
  for (let i = 0; i <= n; i++) {
    const t = (i / n) * TAU;
    const d = [u[0] * Math.cos(t) + v[0] * Math.sin(t), u[1] * Math.cos(t) + v[1] * Math.sin(t), u[2] * Math.cos(t) + v[2] * Math.sin(t)];
    const row = [];
    for (let j = 0; j < m; j++) {
      const s = (j / m) * TAU;
      row.push([c[0] + d[0] * (R0 + r0 * Math.cos(s)) + ax[0] * r0 * Math.sin(s), c[1] + d[1] * (R0 + r0 * Math.cos(s)) + ax[1] * r0 * Math.sin(s), c[2] + d[2] * (R0 + r0 * Math.cos(s)) + ax[2] * r0 * Math.sin(s)]);
    }
    rows.push(row);
  }
  skin.grid(rows, { part, a1, a2, cav: 0.15, inside: (p) => {
    const q = sub(p, c);
    const k = q[0] * ax[0] + q[1] * ax[1] + q[2] * ax[2];
    const f = norm([q[0] - ax[0] * k, q[1] - ax[1] * k, q[2] - ax[2] * k]);
    return madd(c, f, R0);
  } });
}

/**
 * Reins in the pose, into `skin` (a skin of posed points, h): from the rings of the bit either back along the
 * neck to the withers (`'neck'`) or to a hand (`to` = a point, or two points for the left and the right rein).
 * `key` = the horse's key points in h (bit rings, `surface`).
 */
export function drawReins(skin, key, to, o = {}) {
  const seg = o.seg || 4;
  const w = o.w || 0.008, th = o.th || 0.0035;
  const chain = (pts) => {
    const n = pts.length - 1;
    const at = [];
    const K = Math.max(2, o.rings || n * 2);
    for (let i = 0; i <= K; i++) at.push([(i / K) * n, w, th]);
    const rows = tubeRings(pts, at, { seg, ref: [0, 1, 0.01] });
    const all = [poleRow(pts[0], seg), ...rows, poleRow(pts[n], seg)];
    skin.grid(all, { part: PART.rigid, cav: 0.2, inside: (c) => {
      let b = pts[0], bd = Infinity;
      for (const q of pts) {
        const d = (q[0] - c[0]) * (q[0] - c[0]) + (q[1] - c[1]) * (q[1] - c[1]) + (q[2] - c[2]) * (q[2] - c[2]);
        if (d < bd) {
          bd = d;
          b = q;
        }
      }
      return b;
    } });
  };
  const sagTo = (a, b, sag) => {
    const L = len(sub(b, a));
    const out = [];
    const n = 4;
    for (let k = 0; k <= n; k++) {
      const t = k / n;
      out.push([mix(a[0], b[0], t), mix(a[1], b[1], t) - sag * L * 4 * t * (1 - t), mix(a[2], b[2], t)]);
    }
    return out;
  };
  for (let i = 0; i < 2; i++) {
    const side = i ? -1 : 1;
    const bit = key.bit[i];
    if (to === 'neck' || !to) {
      // back along the side of the neck, over the withers
      const a = key.surface(15.2, side * 62, 0.02), b = key.surface(13.4, side * 48, 0.014), c = key.surface(12.0, side * 26, 0.012), d = key.surface(11.4, side * 4, 0.012);
      chain([...sagTo(bit, a, o.sag === undefined ? 0.07 : o.sag), b, c, d]);
    } else {
      const hand = Array.isArray(to[0]) ? to[i] || to[0] : to;
      chain(sagTo(bit, hand, o.sag === undefined ? 0.05 : o.sag));
    }
  }
}
