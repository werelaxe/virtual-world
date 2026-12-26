/**
 * The solid things of the New Year decoration as procedural models (DOM-free, pure): the timber chalets of the fair,
 * the fir trees, the balls, the carousel, the slide, the gate, podiums and fences. Built with props/geom.js and drawn
 * by props/renderer.js like the street furniture; the part codes from 40 up are drawn by festive/material.js.
 *
 * Metres, y up, standing on y = 0, the front towards +z. Shapes and colours: docs/style/life.md 10.6; sizes marked [E]
 * there are read off the photographs.
 */
import { Builder, FLAG } from '../props/geom.js';
import { Rng, seedFrom } from '../../core/rng.js';

const TAU = Math.PI * 2;

/** Part codes of the festive models (beyond props/geom.js `PART`). */
export const FPART = Object.freeze({
  HPLANK: 40, // horizontal boards, 0.14 m
  INNER: 41, // the lamplit inside of a stall: glows warmly when the lamps are on
  NEEDLES: 42, // fir twigs; aux = (along the twig 0..1, across -1..1, depth in the crown 0..1)
  BULB: 43, // a small lamp: grey glass by day, a point of light after dark
  CANDY: 44, // red and white slanted stripes along aux.x (metres)
  PANEL: 45, // a panel of milk glass lit from within, in its own colour
  GALLOP: 46, // a horse of the carousel: rises and falls; aux.x its phase
  GLOSS: 47, // a glossy ball
  ICE: 48, // the ice of a rink
  GLOW: 49, // a ball or a planet lit from within: aux = (banding, 0, 0)
  SPARK: 50, // a small lamp that twinkles
});

const C = {
  plank: '#6d4a2e',
  plankDark: '#533823',
  post: '#7b5636',
  roof: '#33302e',
  inner: '#e2b57c',
  counter: '#8a6440',
  fir: '#24402a',
  firNew: '#38583a',
  bark: '#3a2c22',
  gold: '#c99a3a',
  red: '#b5141c',
  white: '#ecebe6',
  cream: '#efe3c4',
  bulb: '#cfc6b2',
};

/* ------------------------------------------------------------------------------------------ helpers */

function ball(b, x, y, z, r, colour, seg = 10, rings = 6, part = FPART.GLOSS) {
  b.push().translate(x, y, z).mat(colour, 0.18, 0.25).flags(FLAG.NOSNOW).part(part).sphere(r, 0, seg, rings).pop();
}

/** A fir garland along a polyline: a ragged ring of twigs round the line, with lamps every `pitch` metres. */
function garland(b, pts, r, rng, pitch = 0.22, balls = 0) {
  let run = 0;
  for (let k = 0; k + 1 < pts.length; k++) {
    const A = pts[k];
    const B = pts[k + 1];
    const d = [B[0] - A[0], B[1] - A[1], B[2] - A[2]];
    const L = Math.hypot(d[0], d[1], d[2]);
    if (L < 1e-4) continue;
    const t = [d[0] / L, d[1] / L, d[2] / L];
    const h = Math.abs(t[1]) < 0.9 ? [0, 1, 0] : [1, 0, 0];
    let u = [t[1] * h[2] - t[2] * h[1], t[2] * h[0] - t[0] * h[2], t[0] * h[1] - t[1] * h[0]];
    const ul = Math.hypot(u[0], u[1], u[2]) || 1;
    u = [u[0] / ul, u[1] / ul, u[2] / ul];
    const v = [t[1] * u[2] - t[2] * u[1], t[2] * u[0] - t[0] * u[2], t[0] * u[1] - t[1] * u[0]];
    const n = Math.max(1, Math.round(L / 0.075));
    b.mat(C.fir, 0.9).flags(FLAG.NOSNOW).part(FPART.NEEDLES);
    for (let q = 0; q < n; q++) {
      const s = ((q + 0.5) / n) * L;
      const c = [A[0] + t[0] * s, A[1] + t[1] * s, A[2] + t[2] * s];
      for (let w = 0; w < 3; w++) {
        const a = rng.next() * TAU;
        const o = [u[0] * Math.cos(a) + v[0] * Math.sin(a), u[1] * Math.cos(a) + v[1] * Math.sin(a), u[2] * Math.cos(a) + v[2] * Math.sin(a)];
        // twigs of unequal length that lean along the line
        const l = r * (0.65 + 0.5 * rng.next());
        const g = 0.09 * (rng.next() < 0.5 ? -1 : 1);
        const tip = [c[0] + o[0] * l + t[0] * g, c[1] + o[1] * l + t[1] * g, c[2] + o[2] * l + t[2] * g];
        const e = 0.034;
        twig(b, [c[0] - t[0] * e, c[1] - t[1] * e, c[2] - t[2] * e], [c[0] + t[0] * e, c[1] + t[1] * e, c[2] + t[2] * e], tip, o, 0.7);
      }
    }
    for (let s = pitch * 0.5; s < L; s += pitch) {
      const a = rng.next() * TAU;
      const o = [u[0] * Math.cos(a) + v[0] * Math.sin(a), u[1] * Math.cos(a) + v[1] * Math.sin(a), u[2] * Math.cos(a) + v[2] * Math.sin(a)];
      lamp(b, A[0] + t[0] * s + o[0] * r * 0.8, A[1] + t[1] * s + o[1] * r * 0.8, A[2] + t[2] * s + o[2] * r * 0.8, 0.014);
    }
    if (balls > 0) {
      for (let s = balls * 0.5; s < L; s += balls) {
        const col = [C.red, C.gold, '#c9ccd0'][Math.floor((run + s) / balls) % 3];
        ball(b, A[0] + t[0] * s, A[1] + t[1] * s - r * 0.5, A[2] + t[2] * s + r * 0.7, 0.055, col, 8, 4);
      }
    }
    run += L;
  }
}

/** One twig: a two-sided triangle with needle coordinates. `n` its outward direction, `depth` 0 inside .. 1 outside. */
function twig(b, p0, p1, tip, n, depth) {
  const base = b.P.length / 3;
  const nl = Math.hypot(n[0], n[1] + 0.35, n[2]) || 1;
  const N = [n[0] / nl, (n[1] + 0.35) / nl, n[2] / nl];
  b.aux(0, -1, depth * 0.75);
  b.v(p0[0], p0[1], p0[2], N[0], N[1], N[2]);
  b.aux(0, 1, depth * 0.75);
  b.v(p1[0], p1[1], p1[2], N[0], N[1], N[2]);
  b.aux(1, 0, depth);
  b.v(tip[0], tip[1], tip[2], N[0], N[1], N[2]);
  b.I.push(base, base + 1, base + 2, base, base + 2, base + 1);
  b.aux();
}

/** A tiny lamp: an octahedron. */
function lamp(b, x, y, z, r, part = FPART.BULB, colour = C.bulb) {
  b.push().translate(x, y, z).mat(colour, 0.3).flags(FLAG.NOSNOW).part(part).sphere(r, 0, 4, 2).pop();
}

/** A flat star of `r` metres and `d` thick on the plane z = z0. */
function starPlate(b, x, y, z0, r, d, colour, part = 0, turn = 0) {
  const pts = [];
  for (let k = 0; k < 10; k++) {
    const a = Math.PI / 2 + turn + (k / 10) * TAU;
    const q = k % 2 ? r * 0.42 : r;
    pts.push([x + Math.cos(a) * q, y + Math.sin(a) * q]);
  }
  b.mat(colour, 0.6).flags(FLAG.NOSNOW).part(part).prism(pts, z0, z0 + d);
}

/**
 * The branches of a fir: whorls of drooping boughs, each a spine with side twigs.
 * @param {{h: number, r: number, base: number, whorls: number, per: number, twigs: number, droop?: number, tip?: number}} o
 */
function firCrown(b, o, rng) {
  for (let w = 0; w < o.whorls; w++) {
    const t = (w + 0.5) / o.whorls;
    const y0 = o.base + (o.h - o.base) * Math.pow(t, 0.92) * 0.985;
    const gap = ((o.h - o.base) / o.whorls) * (w && w < o.whorls - 1 ? 0.95 : 0.3);
    const f = (o.h - y0) / (o.h - o.base);
    // a full cone that tucks in a little at the foot
    const R = o.r * Math.min(1, 0.06 + 0.98 * f) * (w === 0 ? 0.9 : 1);
    const n = Math.max(5, Math.round(o.per * (0.3 + 0.7 * f)));
    const a0 = rng.next() * TAU;
    for (let k = 0; k < n; k++) {
      const a = a0 + ((k + (rng.next() - 0.5) * 0.5) / n) * TAU;
      // the boughs do not sit in rings
      const y = y0 + (rng.next() - 0.5) * gap;
      const len = R * (0.82 + 0.26 * rng.next());
      const ca = Math.cos(a);
      const sa = Math.sin(a);
      const dr = (o.droop === undefined ? 0.34 : o.droop) * (0.4 + 0.6 * f) * (0.8 + 0.4 * rng.next());
      const from = 0.18;
      // the spine droops and lifts again at its tip
      const at = (q, side = 0, up = 0) => {
        const rr = len * (from + (1 - from) * q);
        return [ca * rr - sa * side, y - len * dr * q * (1.35 - 0.5 * q) + up, sa * rr + ca * side];
      };
      const w0 = Math.min(len * 0.42, ((TAU * len) / n) * 0.95);
      const m = Math.max(2, Math.round(o.twigs * (0.45 + 0.55 * f)));
      b.mat(rng.next() < 0.25 ? C.firNew : C.fir, 0.92).flags(FLAG.NOSNOW).part(FPART.NEEDLES);
      const nrm = [ca * 0.55, 0.65, sa * 0.55];
      for (let q = 0; q < m; q++) {
        const t0 = q / m;
        const t1 = Math.min(1, t0 + 1.25 / m);
        const wd = w0 * (1 - 0.72 * t0) * (0.8 + 0.4 * rng.next());
        const d = 0.45 + 0.55 * t1;
        for (const s of [-1, 1]) twig(b, at(t0), at(Math.min(1, t0 + 0.75 / m)), at(t1, s * wd, -wd * 0.22), [nrm[0] - sa * s * 0.45, nrm[1], nrm[2] + ca * s * 0.45], d);
      }
      twig(b, at(0.72, -w0 * 0.12), at(0.72, w0 * 0.12), at(1.1, 0, len * 0.03), nrm, 1);
    }
  }
}

/** Radius of the crown at height y (for what hangs on it). */
export const crownRadius = (o, y) => o.r * Math.min(1, 0.06 + (0.98 * (o.h - y)) / (o.h - o.base)) * 0.97;

/* ------------------------------------------------------------------------------------------- chalets */

/** What lies on the counter and the shelves: `food`, or the goods of the name over the counter. */
function goods(b, kind, rng) {
  const W = 2.3;
  if (kind === 'food') {
    // the hot plate, two urns of mulled drinks, trays of buns, rings of pretzels
    // (the urns stand aside: the seller looks out between them and the buns)
    for (const [x, z] of [[0.52, 0.02], [0.92, 0.14]]) {
      b.push().translate(x, 0, z).mat('#8c9094', 0.35, 0.8).part(FPART.INNER).cyl(0.17, 1.05, 1.4, 12, { cap0: false });
      b.cyl(0.18, 1.4, 1.44, 12).cyl(0.03, 1.44, 1.48, 6, { cap0: false }).mat('#2a2420', 0.6).part(FPART.INNER).cbox(0, 1.12, 0.19, 0.03, 0.05, 0.07).pop();
    }
    for (let k = 0; k < 9; k++) ball(b, -0.95 + 0.11 * k * 0.9, 1.17, 0.62 + 0.08 * (k % 2), 0.055, '#a8672c', 6, 4, FPART.INNER);
    for (let k = 0; k < 7; k++) {
      const x = -0.98 + k * 0.32;
      b.push().translate(x, 2.02, 0.42).mat('#9a5a22', 0.6).part(FPART.INNER);
      const pts = [];
      for (let q = 0; q <= 8; q++) pts.push([Math.cos((q / 8) * TAU) * 0.09, Math.sin((q / 8) * TAU) * 0.09, 0]);
      b.tube(pts, 0.022, 5).pop();
    }
    b.mat('#3b2417', 0.8).part(FPART.INNER).box(-W / 2 + 0.05, 1.62, -0.78, W / 2 - 0.05, 1.95, -0.76);
  } else {
    const col = ['#b5141c', '#c99a3a', '#2d5f8a', '#3f7a45', '#e8e4d8', '#7c2f6b', '#d8742a'];
    const any = () => col[Math.floor(rng.next() * col.length)];
    const M = (c, r = 0.6) => b.mat(c, r).part(FPART.INNER);
    // each stands on the origin
    const jar = (c, lid) => {
      M(c, 0.2).cyl(0.048, 0, 0.1, 8, { cap0: false });
      M(lid, 0.9).cyl(0.056, 0.095, 0.115, 8);
    };
    const mug = (c) => {
      M(c, 0.3).cyl(0.042, 0, 0.095, 8, { cap0: false }).cbox(0.055, 0.05, 0, 0.02, 0.05, 0.014);
      M('#2a1a10').cyl(0.036, 0.08, 0.097, 8);
    };
    const pot = (c) => M(c, 0.35).cyl(0.035, 0, 0.06, 8, { r1: 0.062, cap0: false }).cyl(0.062, 0.06, 0.12, 8, { r1: 0.032, cap0: false }).cyl(0.032, 0.12, 0.155, 8, { r1: 0.04, cap0: false });
    const candle = (c) => {
      M(c).cyl(0.026, 0, 0.13 + 0.05 * rng.next(), 7);
      M('#c99a3a', 0.4).cyl(0.045, 0, 0.02, 8);
    };
    const box = (c, c2) => {
      M(c).cbox(0, 0.045, 0, 0.12, 0.09, 0.1, 4);
      M(c2, 0.5).cbox(0, 0.046, 0, 0.02, 0.094, 0.104, 4).cbox(0, 0.046, 0, 0.124, 0.094, 0.02, 4);
    };
    const doll = (c) => {
      ball(b, 0, 0.06, 0, 0.06, c, 7, 5, FPART.INNER);
      ball(b, 0, 0.145, 0, 0.042, '#e8c39a', 7, 4, FPART.INNER);
      M(c, 0.5).cyl(0.044, 0.15, 0.19, 7, { r1: 0.02, cap0: false });
    };
    const hat = (c) => {
      ball(b, 0, 0.045, 0, 0.085, c, 8, 5, FPART.INNER);
      M('#efece4', 0.95).cyl(0.09, 0, 0.045, 8, { cap0: false });
      ball(b, 0, 0.145, 0, 0.03, '#efece4', 6, 4, FPART.INNER);
    };
    const pile = () => {
      for (let q = 0; q < 3; q++) M(any(), 0.95).cbox(0, 0.022 + q * 0.043, 0, 0.17, 0.038, 0.13, 4);
    };
    const honey = ['#c9791e', '#d8942c', '#b3621a', '#e0a63c'];
    const jam = ['#7a1420', '#4a1230', '#c9791e', '#a83224'];
    const glaze = ['#2d5f8a', '#e8e4d8', '#a8562c', '#3f7a45', '#cfa86a'];
    const of = (l) => l[Math.floor(rng.next() * l.length)];
    // what stands on the shelves and on the counter
    const ware = {
      toys: (k) => (k % 3 === 0 ? doll(any()) : k % 3 === 1 ? box(any(), any()) : ball(b, 0, 0.07, 0, 0.07, any(), 8, 5, FPART.INNER)),
      knit: (k) => (k % 2 ? hat(any()) : pile()),
      jars: (k) => (k % 5 === 4 ? box('#efe3c4', '#b5141c') : jar(k % 2 ? of(honey) : of(jam), k % 2 ? '#efe6d0' : any())),
      clay: (k) => (k % 3 === 0 ? pot(of(glaze)) : k % 3 === 1 ? mug(of(glaze)) : candle(k % 2 ? '#efe6d0' : any())),
    }[kind];
    for (const [y, z] of [[1.4, -0.62], [1.77, -0.66]]) {
      b.mat(C.plank, 0.8).part(FPART.INNER).box(-W / 2 + 0.04, y, z - 0.14, W / 2 - 0.04, y + 0.025, z + 0.14);
      for (let k = 0; k < 11; k++) {
        b.push().translate(-1.0 + k * 0.2, y + 0.025, z);
        ware(k + (y > 1.5 ? 1 : 0));
        b.pop();
      }
    }
    for (let k = 0; k < 13; k++) {
      b.push().translate(-1.02 + k * 0.17, 1.075, 0.6 + (kind === 'knit' ? 0.03 : 0.14) * rng.next());
      ware(k);
      b.pop();
    }
    // what hangs on the line: scarves with fringes and pairs of mittens; glass balls; rings of dry apples; clay bells
    M('#2a2420', 0.7).cbox(0, 2.13, 0.45, W, 0.012, 0.012);
    for (let k = 0; k < 8; k++) {
      const x = -0.98 + k * 0.28;
      const c = any();
      const c2 = any();
      if (kind === 'knit' && k % 2) {
        const l = 0.4 + 0.12 * (k % 3);
        M(c, 0.95).cbox(x, 2.12 - l / 2, 0.45, 0.14, l, 0.03);
        M(c2, 0.95).cbox(x, 2.12 - l * 0.7, 0.45, 0.145, 0.05, 0.035).cbox(x, 2.12 - l * 0.86, 0.45, 0.145, 0.03, 0.035);
        for (let q = -1; q <= 1; q++) b.cbox(x + q * 0.05, 2.1 - l, 0.45, 0.014, 0.06, 0.02);
      } else if (kind === 'knit') {
        for (const q of [-1, 1]) {
          b.push().translate(x + q * 0.06, 2.02, 0.45);
          M(c, 0.95).cbox(0, 0, 0, 0.08, 0.13, 0.035).cbox(q * 0.045, -0.01, 0, 0.03, 0.06, 0.03);
          M('#efece4', 0.95).cbox(0, 0.075, 0, 0.085, 0.035, 0.04);
          b.pop();
        }
      } else {
        const l = 0.07 + 0.06 * ((k * 5) % 3);
        M('#d8cfb8', 0.9).cbox(x, 2.13 - l / 2, 0.45, 0.006, l, 0.006);
        if (kind === 'toys') ball(b, x, 2.13 - l - 0.06, 0.45, 0.06, c, 9, 6, FPART.INNER);
        else if (kind === 'clay') {
          M(of(glaze), 0.35).push().translate(x, 2.03 - l, 0.45).cyl(0.055, 0, 0.1, 8, { r1: 0.02 }).pop();
        } else {
          M('#c99a5a', 0.8).push().translate(x, 2.05 - l, 0.45);
          const pts = [];
          for (let q = 0; q <= 8; q++) pts.push([Math.cos((q / 8) * TAU) * 0.075, Math.sin((q / 8) * TAU) * 0.075, 0]);
          b.tube(pts, 0.02, 5).pop();
        }
      }
    }
  }
}

/**
 * A chalet of the fair: 3.0 m wide, 2.2 m deep, the gable towards the visitor, dark horizontal boards, a lit counter,
 * fir garlands with warm lamps, cut-out stars [sizes E].
 * @param {'food'|'toys'|'knit'|'jars'|'clay'|'shut'} kind
 */
function chalet(kind) {
  const b = new Builder();
  const rng = new Rng(seedFrom('festive-chalet', kind));
  const W = 3;
  const D = 2.2;
  const H = 2.3;
  const R = 3.35;
  const zf = D / 2;
  const zb = -D / 2;
  const oy0 = 1.06;
  const oy1 = 2.18;
  const ow = 1.2;
  b.mat(C.plank, 0.85).part(FPART.HPLANK);
  // back and side walls
  b.box(-W / 2, 0.06, zb, W / 2, H, zb + 0.05, 32);
  b.box(-W / 2, 0.06, zb, -W / 2 + 0.05, H, zf, 2);
  b.box(W / 2 - 0.05, 0.06, zb, W / 2, H, zf, 1);
  // the front round the opening
  b.box(-W / 2, 0.06, zf - 0.05, W / 2, oy0, zf, 16);
  b.box(-W / 2, oy1, zf - 0.05, W / 2, H, zf, 16);
  b.box(-W / 2, oy0, zf - 0.05, -ow, oy1, zf);
  b.box(ow, oy0, zf - 0.05, W / 2, oy1, zf);
  // the gables
  b.prism([[-W / 2, H], [W / 2, H], [0, R - 0.06]], zf - 0.05, zf, { sides: false, back: false });
  b.prism([[-W / 2, H], [W / 2, H], [0, R - 0.06]], zb, zb + 0.05, { sides: false, front: false });
  // corner posts and the frame of the opening
  b.mat(C.post, 0.8);
  for (const x of [-W / 2, W / 2]) b.cbox(x, H / 2, zf, 0.1, H, 0.1, 4);
  b.cbox(-ow, (oy0 + oy1) / 2, zf + 0.02, 0.08, oy1 - oy0, 0.06);
  b.cbox(ow, (oy0 + oy1) / 2, zf + 0.02, 0.08, oy1 - oy0, 0.06);
  b.cbox(0, oy1, zf + 0.02, 2 * ow + 0.08, 0.08, 0.06);
  // the roof with its overhang, dark felt shingles; the snow of the day lies on it by itself
  const ov = 0.38;
  const dy = (R - H) / (W / 2);
  const ex = W / 2 + 0.24;
  const ey = H - 0.24 * dy;
  for (const s of [-1, 1]) {
    b.mat(C.roof, 0.95);
    const q = [[s * ex, ey, zf + ov], [0, R, zf + ov], [0, R, zb - 0.2], [s * ex, ey, zb - 0.2]];
    if (s > 0) b.quad(q[0], q[3], q[2], q[1]);
    else b.quad(q[0], q[1], q[2], q[3]);
    b.mat(C.plankDark, 0.9);
    const u = q.map((p) => [p[0], p[1] - 0.07, p[2]]);
    if (s > 0) b.quad(u[0], u[1], u[2], u[3]);
    else b.quad(u[0], u[3], u[2], u[1]);
    // the barge board
    b.mat(C.post, 0.8);
    const f = zf + ov;
    const e0 = [s * ex, ey - 0.12, f];
    const e1 = [0, R - 0.12, f];
    if (s > 0) b.quad(e0, [s * ex, ey + 0.02, f], [0, R + 0.02, f], e1);
    else b.quad(e0, e1, [0, R + 0.02, f], [s * ex, ey + 0.02, f]);
    b.quad(...(s > 0 ? [q[0], u[0], u[3], q[3]] : [q[3], u[3], u[0], q[0]]));
  }
  if (kind === 'shut') {
    // the roller curtain is down
    b.mat('#a7a49c', 0.6, 0.3).part(19).box(-ow, oy0, zf - 0.06, ow, oy1, zf - 0.02, 16);
  } else {
    // the lit inside
    b.mat(C.inner, 0.9).flags(FLAG.NOSNOW).part(FPART.INNER);
    const i = 0.06;
    b.quad([-W / 2 + i, oy0 - 0.1, zb + i], [W / 2 - i, oy0 - 0.1, zb + i], [W / 2 - i, H, zb + i], [-W / 2 + i, H, zb + i]);
    b.quad([-W / 2 + i, oy0 - 0.1, zf - i], [-W / 2 + i, oy0 - 0.1, zb + i], [-W / 2 + i, H, zb + i], [-W / 2 + i, H, zf - i]);
    b.quad([W / 2 - i, oy0 - 0.1, zb + i], [W / 2 - i, oy0 - 0.1, zf - i], [W / 2 - i, H, zf - i], [W / 2 - i, H, zb + i]);
    b.mat('#c79a62', 0.9).flags(FLAG.NOSNOW).part(FPART.INNER).quad([-W / 2 + i, H, zb + i], [W / 2 - i, H, zb + i], [W / 2 - i, H, zf - i], [-W / 2 + i, H, zf - i]);
    b.mat(C.counter, 0.6).flags(FLAG.NOSNOW).part(FPART.INNER).box(-W / 2 + i, oy0 - 0.06, zf - 0.75, W / 2 - i, oy0 - 0.01, zf - 0.05, 4);
    goods(b, kind, rng);
    // two lamps under the ceiling
    for (const x of [-0.6, 0.6]) lamp(b, x, 2.12, 0.2, 0.05);
  }
  // the counter board outside
  b.mat(C.counter, 0.55).box(-ow - 0.1, oy0 - 0.07, zf - 0.02, ow + 0.1, oy0, zf + 0.3);
  for (const x of [-0.9, 0.9]) b.mat(C.post, 0.8).box(x - 0.03, oy0 - 0.3, zf, x + 0.03, oy0 - 0.07, zf + 0.22);
  // the garlands: along the gable and under the counter
  const f = zf + ov + 0.02;
  garland(b, [[-ex, ey - 0.04, f], [0, R - 0.02, f], [ex, ey - 0.04, f]], 0.13, rng, 0.2);
  garland(b, [[-ow - 0.05, oy0 - 0.16, zf + 0.08], [-ow / 3, oy0 - 0.3, zf + 0.08], [ow / 3, oy0 - 0.3, zf + 0.08], [ow + 0.05, oy0 - 0.16, zf + 0.08]], 0.1, rng, 0.26, 0.42);
  // stars on the gable and the front
  starPlate(b, 0, H + 0.36, zf, 0.24, 0.03, kind === 'food' || kind === 'shut' ? '#efece4' : '#d9742c');
  for (const [x, y, r, c] of [[-0.95, 0.45, 0.17, '#efece4'], [0.1, 0.36, 0.13, '#d9742c'], [0.98, 0.5, 0.18, '#efece4'], [-0.45, 0.62, 0.1, '#d9742c'], [0.55, 0.7, 0.1, '#efece4']]) starPlate(b, x, y - 0.06, zf, r, 0.02, c, 0, 0.2 * x);
  // the board for the name over the opening
  if (kind !== 'shut') b.mat('#4a3020', 0.8).box(-1.25, oy1 + 0.02, zf + 0.02, 1.25, oy1 + 0.34, zf + 0.06);
  return b;
}

/** The same chalet from afar: walls, roof, the lit opening, a line of lamps along the gable. */
function chaletFar() {
  const b = new Builder();
  const [W, D, H, R] = [3, 2.2, 2.3, 3.35];
  b.mat(C.plank, 0.85).part(FPART.HPLANK).box(-W / 2, 0, -D / 2, W / 2, H, D / 2, 4 + 8);
  b.prism([[-W / 2, H], [W / 2, H], [0, R - 0.06]], -D / 2, D / 2, { sides: false });
  b.mat(C.inner, 0.9).flags(FLAG.NOSNOW).part(FPART.INNER).aux(0.75).quad([-1.2, 1.06, D / 2 + 0.01], [1.2, 1.06, D / 2 + 0.01], [1.2, 2.18, D / 2 + 0.01], [-1.2, 2.18, D / 2 + 0.01]);
  b.mat(C.counter, 0.6).box(-1.3, 0.99, D / 2, 1.3, 1.06, D / 2 + 0.3);
  const dy = (R - H) / (W / 2);
  const ex = W / 2 + 0.24;
  const ey = H - 0.24 * dy;
  const zf = D / 2 + 0.38;
  for (const s of [-1, 1]) {
    const q = [[s * ex, ey, zf], [0, R, zf], [0, R, -D / 2 - 0.2], [s * ex, ey, -D / 2 - 0.2]];
    b.mat(C.roof, 0.95).quad(...(s > 0 ? [q[0], q[3], q[2], q[1]] : q));
    b.mat(C.plankDark, 0.9).quad(...(s > 0 ? q : [q[0], q[3], q[2], q[1]]));
    b.mat(C.fir, 0.95).twoSided((g) => g.quad([s * ex, ey - 0.14, zf + 0.02], [0, R - 0.14, zf + 0.02], [0, R + 0.1, zf + 0.02], [s * ex, ey + 0.1, zf + 0.02]));
    for (let k = 0; k < 7; k++) lamp(b, (s * ex * (k + 0.5)) / 7, R + ((ey - R) * (k + 0.5)) / 7, zf + 0.08, 0.026);
  }
  starPlate(b, 0, H + 0.36, D / 2, 0.24, 0.02, '#efece4');
  return b;
}

/* ------------------------------------------------------------------------------------- small things */

/** The tall octagonal table one stands at, with cut-out snowflakes. */
function table() {
  const b = new Builder();
  b.mat(C.plank, 0.85).part(FPART.HPLANK).cyl(0.3, 0.02, 1.06, 8, { smooth: false, caps: false });
  b.mat(C.counter, 0.55).cyl(0.48, 1.06, 1.11, 16);
  b.mat(C.plankDark, 0.85).cyl(0.34, 0, 0.06, 8, { smooth: false });
  for (let k = 0; k < 4; k++) {
    b.push().rotateY((k / 4) * TAU + Math.PI / 8);
    starPlate(b, 0, 0.6, 0.285, 0.13, 0.012, '#efece4');
    b.pop();
  }
  // two paper cups and a plate left on it
  b.push().translate(0.16, 1.11, 0.05).mat('#e4ddd0', 0.7).cyl(0.03, 0, 0.1, 8, { r1: 0.04, cap0: false }).pop();
  b.push().translate(-0.12, 1.11, -0.14).mat('#b5141c', 0.7).cyl(0.03, 0, 0.1, 8, { r1: 0.04, cap0: false }).pop();
  return b;
}

const FIR = { h: 3.2, r: 0.95, base: 0.75 };

/** A fir of 3 m in a white tub, with balls and string lights (Nevsky, the Blue Bridge). */
function firTub(far) {
  const b = new Builder();
  const rng = new Rng(seedFrom('festive-fir', 3));
  b.mat('#dcdad4', 0.75).box(-0.4, 0, -0.4, 0.4, 0.62, 0.4, 4 + 8);
  b.mat('#e8e6e0', 0.75).box(-0.44, 0.56, -0.44, 0.44, 0.66, 0.44, 4);
  if (far) {
    b.mat('#2a4530', 0.95).part(FPART.NEEDLES).aux(0.5, 0, 0.85);
    for (let k = 0; k < 4; k++) {
      const y0 = 0.72 + k * 0.6;
      b.lathe([[FIR.r * (1 - k * 0.22), y0], [0.04, y0 + 0.95]], 8, { smooth: true });
    }
  } else {
    b.mat(C.bark, 0.95).cyl(0.05, 0.6, 1.1, 6, { caps: false });
    firCrown(b, { ...FIR, whorls: 12, per: 10, twigs: 4 }, rng);
    for (let k = 0; k < 26; k++) {
      const y = 0.95 + 2.0 * Math.pow((k + 0.5) / 26, 0.9);
      const r = crownRadius(FIR, y) * 0.86;
      const a = k * 2.399 + 0.3;
      if (k % 3 !== 2) ball(b, Math.cos(a) * r, y - 0.05, Math.sin(a) * r, 0.062, k % 2 ? C.red : C.gold, 8, 5);
    }
  }
  const n = far ? 26 : 60;
  for (let k = 0; k < n; k++) {
    const y = 0.9 + 2.15 * Math.pow((k + 0.5) / n, 0.88);
    const r = crownRadius(FIR, y) * 0.93;
    const a = k * 2.399;
    lamp(b, Math.cos(a) * r, y, Math.sin(a) * r, far ? 0.026 : 0.016, FPART.SPARK);
  }
  starPlate(b, 0, 3.28, -0.015, 0.14, 0.03, '#ffc766', FPART.PANEL);
  return b;
}

/** Shape of the firs of 8-10 m at the markets, for a scale of about 3.5; the twigs and toys are of the size of the small ones. */
export const BIGFIR = Object.freeze({ h: 2.6, r: 0.92, base: 0.16 });

function bigFir(far) {
  const b = new Builder();
  const rng = new Rng(seedFrom('festive-fir', 5));
  const F = BIGFIR;
  if (far) {
    b.mat('#2a4530', 0.95).part(FPART.NEEDLES).aux(0.5, 0, 0.85);
    for (let k = 0; k < 5; k++) b.lathe([[F.r * (1 - k * 0.18), F.base + k * 0.44], [0.03, F.base + 0.75 + k * 0.44]], 9, { smooth: true });
  } else {
    b.mat(C.bark, 0.95).cyl(0.05, 0, 0.9, 7, { caps: false });
    firCrown(b, { ...F, whorls: 21, per: 19, twigs: 7, droop: 0.26 }, rng);
    for (let k = 0; k < 90; k++) {
      const y = F.base + 0.1 + (F.h - F.base - 0.3) * Math.pow((k + 0.5) / 90, 1.25);
      const r = crownRadius(F, y) * 0.97;
      const a = k * 2.399 + 0.3;
      ball(b, Math.cos(a) * r, y - 0.03, Math.sin(a) * r, k % 4 ? 0.022 : 0.034, [C.red, C.gold, '#c9ccd0'][k % 3], 8, 5);
    }
  }
  const n = far ? 40 : 150;
  for (let k = 0; k < n; k++) {
    const y = F.base + 0.05 + (F.h - F.base - 0.1) * Math.pow((k + 0.5) / n, 1.3);
    const r = crownRadius(F, y);
    const a = k * 2.399;
    lamp(b, Math.cos(a) * r, y, Math.sin(a) * r, far ? 0.012 : 0.006, FPART.SPARK);
  }
  return b;
}

/** Shape of the great tree on Palace Square: 30 m high with its star, the lower crown 10 m across (dp.ru, 2025). */
export const GREAT = Object.freeze({ h: 28.6, r: 5.0, base: 1.7 });

/** One toy of the great tree, about 0.7 m high, hung at the frame's origin and turned outwards (+z). */
function toy(b, kind) {
  b.push().translate(0, -0.4, 0);
  switch (kind) {
    case 0: // a snowman
      b.mat('#eef0f2', 0.8).flags(FLAG.NOSNOW).sphere(0.2, 0.18, 8, 5).sphere(0.14, 0.46, 8, 5);
      b.mat('#b5141c', 0.7).cyl(0.13, 0.57, 0.6, 8).cyl(0.09, 0.6, 0.72, 8, { cap0: false });
      b.mat('#b5141c', 0.8).cyl(0.13, 0.33, 0.38, 8, { caps: false });
      break;
    case 1: // a nutcracker
      b.mat('#1d2b52', 0.5).flags(FLAG.NOSNOW).cyl(0.075, 0, 0.26, 6, { cap1: false });
      b.mat('#b5141c', 0.45).cyl(0.11, 0.26, 0.52, 8, { cap0: false });
      b.mat('#e8c39a', 0.6).cyl(0.075, 0.52, 0.64, 8, { cap0: false });
      b.mat('#17181c', 0.6).cyl(0.085, 0.64, 0.82, 8, { cap0: false });
      break;
    case 2: // a hut with a snowy roof
      b.mat('#a8672c', 0.8).flags(FLAG.NOSNOW).box(-0.18, 0, -0.14, 0.18, 0.3, 0.14, 8);
      b.mat('#eef0f2', 0.8).prism([[-0.26, 0.28], [0.26, 0.28], [0, 0.58]], -0.2, 0.2);
      b.mat('#ffc873', 0.5).part(FPART.PANEL).quad([-0.07, 0.08, 0.142], [0.07, 0.08, 0.142], [0.07, 0.22, 0.142], [-0.07, 0.22, 0.142]);
      break;
    case 3: // a ball
      b.push().translate(0, 0.35, 0).mat(C.red, 0.2, 0.25).flags(FLAG.NOSNOW).part(FPART.GLOSS).sphere(0.27, 0, 10, 6).pop();
      break;
    case 4: // a sweet in its paper
      b.push().translate(0, 0.35, 0).rotateZ(0.5).mat('#e8e4d8', 0.5).flags(FLAG.NOSNOW).part(FPART.CANDY);
      b.lathe([[0.17, -0.36], [0.035, -0.2], [0.13, -0.14], [0.13, 0.14], [0.035, 0.2], [0.17, 0.36]], 8).pop();
      break;
    default: // a little horse
      b.mat('#c99a3a', 0.45).flags(FLAG.NOSNOW).prism(
        [[-0.26, 0.02], [-0.18, 0.02], [-0.14, 0.2], [0.08, 0.2], [0.12, 0.02], [0.2, 0.02], [0.18, 0.34], [0.32, 0.42], [0.28, 0.54], [0.14, 0.62], [0.06, 0.4], [-0.2, 0.4], [-0.3, 0.24]],
        -0.05,
        0.05,
      );
      b.mat('#b5141c', 0.5).box(-0.12, 0.38, -0.06, 0.04, 0.46, 0.06);
  }
  b.pop();
}

/**
 * The great fir of Palace Square with its toys, flags and star. The counts of the toys are those of 2025/26: 52
 * snowmen, 51 nutcrackers, 50 huts, 46 balls, 45 sweets, 40 horses, 350 flags.
 */
function greatTree(far) {
  const b = new Builder();
  const rng = new Rng(seedFrom('festive-great', 1));
  b.mat(C.bark, 0.95).cyl(0.34, 0, GREAT.h * 0.96, far ? 6 : 12, { r1: 0.04, cap0: false });
  // the cross that holds the trunk, in a box of boards
  b.mat(C.plankDark, 0.9).part(FPART.HPLANK).cyl(1.25, 0, 0.75, 8, { smooth: false, cap0: false });
  firCrown(b, { h: GREAT.h, r: GREAT.r, base: GREAT.base, whorls: far ? 15 : 34, per: far ? 16 : 34, twigs: far ? 3 : 8, droop: 0.3 }, rng);
  if (!far) {
    // the toys, mixed, in rounds between the garlands
    const kinds = [];
    [52, 51, 50, 46, 45, 40].forEach((n, k) => {
      for (let q = 0; q < n; q++) kinds.push(k);
    });
    for (let k = kinds.length - 1; k > 0; k--) {
      const q = Math.floor(rng.next() * (k + 1));
      [kinds[k], kinds[q]] = [kinds[q], kinds[k]];
    }
    const n = kinds.length;
    for (let k = 0; k < n; k++) {
      // equal area of the cone's mantle for every toy
      const t = 1 - Math.sqrt(1 - ((k + 0.5) / n) * 0.965);
      const y = GREAT.base + 0.7 + (GREAT.h - GREAT.base - 1.4) * t;
      const r = crownRadius(GREAT, y) + 0.02;
      const a = k * 2.399963;
      b.push().translate(Math.sin(a) * r, y, Math.cos(a) * r).rotateY(a);
      toy(b, kinds[k]);
      b.pop();
    }
    // strings of small flags
    const fl = ['#c8201e', '#e9b000', '#2d5f8a', '#efece4', '#3f7a45'];
    const flags = 350;
    for (let k = 0; k < flags; k++) {
      const t = 1 - Math.sqrt(1 - ((k + 0.5) / flags) * 0.9);
      const y = GREAT.base + 1.1 + (GREAT.h - GREAT.base - 3) * t;
      const r = crownRadius(GREAT, y) + 0.12;
      const a = (k / flags) * TAU * 9;
      const w = 0.13;
      const ca = Math.cos(a);
      const sa = Math.sin(a);
      const x = sa * r;
      const z = ca * r;
      b.mat(fl[k % 5], 0.8).flags(FLAG.NOSNOW);
      b.twoSided((q) => q.tri([x - ca * w, y, z + sa * w], [x + sa * 0.05, y - 0.34, z + ca * 0.05], [x + ca * w, y, z - sa * w]));
    }
  }
  return b;
}

/** A ball of 1 m across (scaled); glossy, tinted per instance. `low` for the little ones. */
function gloss(low) {
  const b = new Builder();
  b.mat(C.red, 0.16, 0.25).flags(FLAG.NOSNOW | FLAG.TINT).part(FPART.GLOSS).sphere(1, 0, low ? 7 : 18, low ? 4 : 11);
  if (!low) b.mat(C.gold, 0.35, 0.5).flags(FLAG.NOSNOW).cyl(0.13, 0.96, 1.12, 8, { cap0: false });
  return b;
}

/** A ball or a planet lit from within, 1 m in radius (scaled), tinted; aux.x: 1 for the bands of a planet. */
function glow(bands) {
  const b = new Builder();
  b.mat('#f2e6c8', 0.5).flags(FLAG.NOSNOW | FLAG.TINT).part(FPART.GLOW).aux(bands ? 1 : 0).sphere(1, 0, bands ? 24 : 10, bands ? 14 : 6);
  if (bands) b.mat('#4a4d52', 0.6).cyl(0.25, -1.12, -0.95, 10);
  return b;
}

/** The podium of a light flower or a light tree: grey, round, 1 m high rim to rim [E]. */
function podium() {
  const b = new Builder();
  b.mat('#8d9094', 0.7).lathe([[1.15, 0], [1.15, 0.34], [1.05, 0.42]], 20, { smooth: false, cap1: true });
  return b;
}

/** Low blue printed fence round the great tree, one panel of 2 m (2024/25). */
function fence() {
  const b = new Builder();
  b.mat('#27508c', 0.6).box(-1, 0.05, -0.025, 1, 0.95, 0.025);
  for (const [x, y, r] of [[-0.6, 0.55, 0.2], [0.05, 0.35, 0.13], [0.62, 0.6, 0.17]]) {
    starPlate(b, x, y, 0.025, r, 0.004, '#dfe8f2');
    b.push().rotateY(Math.PI);
    starPlate(b, -x, y, 0.025, r, 0.004, '#dfe8f2');
    b.pop();
  }
  b.mat('#e6e8ea', 0.5).box(-1, 0.95, -0.035, 1, 1.0, 0.035);
  for (const x of [-0.98, 0.98]) b.mat('#54585e', 0.6).box(x - 0.02, 0, -0.2, x + 0.02, 0.06, 0.2);
  return b;
}

/** A picket fence, one panel of 2 m, tinted boards between white posts (the carousel, the slide's tree). */
function picket() {
  const b = new Builder();
  for (let k = 0; k < 11; k++) {
    const x = -0.9 + k * 0.18;
    b.mat('#d9a52c', 0.7).flags(FLAG.TINT).prism([[x - 0.045, 0.08], [x + 0.045, 0.08], [x + 0.045, 0.78], [x, 0.86], [x - 0.045, 0.78]], -0.012, 0.012);
  }
  b.mat('#d9a52c', 0.7).flags(FLAG.TINT).box(-1, 0.22, -0.035, 1, 0.3, -0.012).box(-1, 0.6, -0.035, 1, 0.68, -0.012);
  b.mat('#ecebe6', 0.7).box(-1.05, 0, -0.05, -0.95, 0.98, 0.05, 4);
  ball(b, -1, 1.03, 0, 0.065, '#ecebe6', 8, 5, 0);
  return b;
}

/** The white truss of a light arch over a street 1 m wide and 1 m high (scaled in x and y): Malaya Sadovaya. */
function streetArch() {
  const b = new Builder();
  const n = 22;
  // over the full height the arch is a flattened half-ellipse on straight legs
  const at = (t, q) => {
    const a = Math.PI * (1 - t);
    const c = Math.cos(a);
    const s = Math.max(0, Math.sin(a));
    return [c * (0.5 - q * 0.028), 0.52 + Math.pow(s, 0.8) * (0.48 - q * 0.045)];
  };
  b.mat('#e9eaec', 0.55, 0.1);
  const bar = (A, B, r) => {
    // scaled later: thin bars as flat ribbons facing along the street and a second pair across
    const dx = B[0] - A[0];
    const dy = B[1] - A[1];
    const l = Math.hypot(dx, dy) || 1;
    const nx = (-dy / l) * r;
    const ny = (dx / l) * r;
    for (const z of [-0.14, 0.14]) {
      b.twoSided((q) => q.quad([A[0] - nx, A[1] - ny, z], [B[0] - nx, B[1] - ny, z], [B[0] + nx, B[1] + ny, z], [A[0] + nx, A[1] + ny, z]));
    }
    b.twoSided((q) => q.quad([A[0], A[1], -0.14], [B[0], B[1], -0.14], [B[0], B[1], 0.14], [A[0], A[1], 0.14]));
  };
  for (const q of [0, 1]) {
    for (let k = 0; k < n; k++) bar(at(k / n, q), at((k + 1) / n, q), 0.003);
    for (const s of [0, 1]) bar([at(s, q)[0], 0], at(s, q), 0.003);
  }
  for (let k = 0; k <= n; k++) bar(at(k / n, 0), at(Math.min(1, (k + 0.5) / n), 1), 0.0015);
  return b;
}

/** Radius of the carousel's platform, metres [E]. */
export const CAROUSEL_R = 4.0;

/** The standing parts of the two-storey carousel: the base with its steps, the hub, the crown. */
function carouselBase() {
  const b = new Builder();
  b.mat('#a42a2a', 0.6).lathe([[CAROUSEL_R + 0.3, 0], [CAROUSEL_R + 0.3, 0.14], [CAROUSEL_R + 0.1, 0.16], [CAROUSEL_R + 0.1, 0.32]], 32, { smooth: false, cap1: true });
  // the hub: mirrors in gilt frames
  const n = 10;
  for (let k = 0; k < n; k++) {
    b.push().rotateY((k / n) * TAU);
    const w = 1.1 * Math.tan(Math.PI / n);
    for (const y of [0.42, 3.05]) {
      b.mat('#efe3c4', 0.6).quad([-w, y, 1.1], [w, y, 1.1], [w, y + 2.4, 1.1], [-w, y + 2.4, 1.1]);
      b.mat('#c99a3a', 0.35, 0.6).box(-w * 0.78, y + 0.3, 1.1, w * 0.78, y + 2.05, 1.12, 16);
      b.mat(k % 2 ? '#7fa3b8' : '#b8c4cc', 0.08, 0.6).quad([-w * 0.66, y + 0.38, 1.125], [w * 0.66, y + 0.38, 1.125], [w * 0.66, y + 1.97, 1.125], [-w * 0.66, y + 1.97, 1.125]);
      lamp(b, -w * 0.9, y + 2.2, 1.14, 0.03);
      lamp(b, w * 0.9, y + 2.2, 1.14, 0.03);
    }
    b.pop();
  }
  return b;
}

/** One horse of the carousel, 1.2 m high at the crest, on its pole. */
function horse(b, coat, saddle, phase) {
  b.mat(coat, 0.35).flags(FLAG.NOSNOW).part(FPART.GALLOP).aux(phase);
  const body = [[-0.42, 0.72], [-0.3, 0.92], [0.22, 0.9], [0.36, 1.12], [0.42, 1.34], [0.52, 1.42], [0.74, 1.22], [0.72, 1.12], [0.54, 1.12], [0.48, 0.92], [0.4, 0.68], [0.1, 0.62], [-0.22, 0.62]];
  b.prism(body, -0.13, 0.13);
  for (const [x, dx, z] of [[0.34, 0.26, 0.1], [0.34, 0.14, -0.1], [-0.34, -0.26, 0.1], [-0.34, -0.12, -0.1]]) {
    b.quad([x - 0.05, 0.7, z], [x + dx - 0.03, 0.3, z], [x + dx + 0.04, 0.3, z], [x + 0.06, 0.7, z]);
    b.quad([x + 0.06, 0.7, z], [x + dx + 0.04, 0.3, z], [x + dx - 0.03, 0.3, z], [x - 0.05, 0.7, z]);
  }
  b.tube([[-0.42, 0.88, 0], [-0.56, 0.78, 0], [-0.6, 0.5, 0]], 0.045, 5);
  b.mat('#c99a3a', 0.4, 0.5).flags(FLAG.NOSNOW).part(FPART.GALLOP).aux(phase).prism([[0.2, 0.94], [0.34, 1.2], [0.36, 1.42], [0.26, 1.36], [0.14, 0.96]], -0.05, 0.05);
  b.mat(saddle, 0.6).flags(FLAG.NOSNOW).part(FPART.GALLOP).aux(phase).box(-0.2, 0.86, -0.15, 0.14, 0.98, 0.15);
}

/** The turning parts of the carousel: two platforms, poles, horses, the striped tent with its cresting and lamps. */
function carouselTop() {
  const b = new Builder();
  const R = CAROUSEL_R;
  const n = 12;
  const red = '#b3202a';
  const cream = '#efe6cf';
  // platforms
  b.mat('#7a5436', 0.7).flags(FLAG.NOSNOW).lathe([[R, 0.34], [R, 0.44]], 36, { cap1: true });
  b.mat('#efe3c4', 0.6).flags(FLAG.NOSNOW).lathe([[1.2, 2.86], [R - 0.55, 2.86], [R - 0.55, 3.02], [1.2, 3.02]], 36, { smooth: false });
  const coats = ['#f0ece2', '#6b4630', '#2a2624', '#d8b98a', '#f0ece2', '#9a9490'];
  const saddles = ['#b5141c', '#2d5f8a', '#c99a3a', '#3f7a45', '#7c2f6b'];
  for (let k = 0; k < n; k++) {
    const a = (k / n) * TAU;
    b.push().rotateY(a);
    // the outer poles hold the roof, brass
    b.mat('#c99a3a', 0.3, 0.7);
    b.push().translate(0, 0, R - 0.18).cyl(0.035, 0.44, 5.35, 6, { caps: false }).pop();
    // lower deck: two rings of horses; upper deck one
    for (const [r, y, da] of [[R - 0.85, 0.42, 0], [R - 1.9, 0.42, 0.26], [R - 1.45, 3.0, 0.13]]) {
      if (r < R - 1.6 && k % 2) continue;
      b.push().rotateY(da).translate(0, y, r);
      const at = b.m.slice();
      b.mat('#c99a3a', 0.3, 0.7).cyl(0.022, 0, 2.4, 5, { caps: false });
      b.m = at;
      horse(b, coats[(k * 5 + Math.round(r * 3)) % coats.length], saddles[(k * 3 + Math.round(r * 7)) % saddles.length], ((k * 0.37 + r) % 1) * TAU);
      b.pop();
    }
    // the railing of the upper deck
    b.mat('#ecebe6', 0.6);
    const w = (R - 0.6) * Math.tan(Math.PI / n);
    b.box(-w, 3.75, R - 0.62, w, 3.82, R - 0.56);
    for (let q = 0; q < 5; q++) b.box(-w + q * ((2 * w) / 5), 3.02, R - 0.61, -w + q * ((2 * w) / 5) + 0.03, 3.75, R - 0.57, 4 + 8);
    b.pop();
  }
  // the tent: gores in red and white
  const gores = 24;
  const prof = [[R + 0.15, 5.55], [R * 0.62, 6.25], [R * 0.28, 7.0], [0.12, 7.75]];
  for (let k = 0; k < gores; k++) {
    b.mat(k % 2 ? red : cream, 0.75).lathe(prof, 1, { smooth: true, a0: (k / gores) * TAU, a1: ((k + 1) / gores) * TAU });
  }
  // its underside, lit by the lamps
  b.mat('#e6d3a4', 0.8).flags(FLAG.NOSNOW).part(FPART.INNER);
  b.flipped((q) => q.lathe([[R + 0.12, 5.52], [0.3, 6.1]], 24));
  // the cresting with medallions
  for (let k = 0; k < n; k++) {
    b.push().rotateY(((k + 0.5) / n) * TAU);
    const w = (R + 0.2) * Math.tan(Math.PI / n);
    b.mat('#efe3c4', 0.55).flags(FLAG.NOSNOW);
    b.prism([[-w, 5.12], [-w * 0.6, 5.2], [0, 5.02], [w * 0.6, 5.2], [w, 5.12], [w, 5.62], [w * 0.55, 5.74], [0.32, 5.8], [0, 6.05], [-0.32, 5.8], [-w * 0.55, 5.74], [-w, 5.62]], R + 0.12, R + 0.18);
    b.mat('#c99a3a', 0.35, 0.6).flags(FLAG.NOSNOW);
    b.push().translate(0, 5.5, R + 0.18).rotateX(Math.PI / 2).cyl(0.24, 0, 0.03, 14, { cap0: false }).pop();
    b.mat(k % 2 ? '#2d5f8a' : '#b5141c', 0.4).flags(FLAG.NOSNOW);
    b.push().translate(0, 5.5, R + 0.21).rotateX(Math.PI / 2).cyl(0.17, 0, 0.01, 12, { cap0: false }).pop();
    for (let q = 0; q < 6; q++) lamp(b, -w + ((q + 0.5) / 6) * 2 * w, 5.22, R + 0.21, 0.035, FPART.SPARK);
    for (let q = 0; q < 5; q++) lamp(b, -w + ((q + 0.5) / 5) * 2 * w, 5.68, R + 0.2, 0.03);
    b.pop();
  }
  // lamps along the ribs of the tent and the ball on top
  for (let k = 0; k < n; k++) {
    const a = (k / n) * TAU;
    for (let q = 0; q < 7; q++) {
      const t = (q + 0.5) / 7;
      const s = t * 3;
      const i = Math.min(2, Math.floor(s));
      const f = s - i;
      const r = prof[i][0] + (prof[i + 1][0] - prof[i][0]) * f;
      const y = prof[i][1] + (prof[i + 1][1] - prof[i][1]) * f;
      lamp(b, Math.sin(a) * r, y + 0.04, Math.cos(a) * r, 0.035);
    }
  }
  ball(b, 0, 7.9, 0, 0.2, C.gold, 10, 6);
  return b;
}

/** The yellow gate of the fair with its attic (2024/25), 4.6 m wide [E]. */
function gate() {
  const b = new Builder();
  const y = '#dba83a';
  const w = '#f0ede4';
  for (const s of [-1, 1]) {
    b.mat(y, 0.8).box(s * 2.3 - 0.28, 0, -0.28, s * 2.3 + 0.28, 3.3, 0.28, 4);
    b.mat(w, 0.8).box(s * 2.3 - 0.34, 0, -0.34, s * 2.3 + 0.34, 0.4, 0.34, 4).box(s * 2.3 - 0.36, 3.2, -0.36, s * 2.3 + 0.36, 3.45, 0.36);
    for (const z of [-0.29, 0.29]) b.mat(w, 0.8).box(s * 2.3 - 0.13, 0.5, z - 0.012, s * 2.3 + 0.13, 3.1, z + 0.012);
    ball(b, s * 2.3, 4.72, 0, 0.17, C.gold, 10, 6);
    b.mat(w, 0.8).box(s * 2.3 - 0.2, 3.45, -0.2, s * 2.3 + 0.2, 4.55, 0.2);
  }
  b.mat(y, 0.8).box(-2.05, 3.45, -0.18, 2.05, 4.35, 0.18);
  b.mat(w, 0.8).box(-2.15, 3.36, -0.24, 2.15, 3.48, 0.24).box(-2.15, 4.32, -0.24, 2.15, 4.42, 0.24);
  b.mat(y, 0.8).prism([[-1.5, 4.42], [1.5, 4.42], [1.1, 4.72], [0.5, 4.86], [0, 5.25], [-0.5, 4.86], [-1.1, 4.72]], -0.14, 0.14);
  b.mat('#7a2020', 0.6).box(-1.85, 3.58, 0.18, 1.85, 4.24, 0.2).box(-1.85, 3.58, -0.2, 1.85, 4.24, -0.18);
  const rng = new Rng(seedFrom('festive-gate', 1));
  garland(b, [[-2.5, 3.32, 0.4], [-0.9, 3.1, 0.34], [0.9, 3.1, 0.34], [2.5, 3.32, 0.4]], 0.16, rng, 0.2, 0.5);
  starPlate(b, 0, 4.86, 0.14, 0.2, 0.03, C.gold);
  return b;
}

/** The slide of Palace Square: 65 m long, 8 m high at the start (Fontanka, 14.12.2024), 7 m wide [E]. */
export const SLIDE = Object.freeze({ L: 65, h: 8, w: 7 });

/** Height of the ice at `x` metres from the foot (0) to the top (L). */
export function slideHeight(x) {
  const L = SLIDE.L;
  const flat = 14; // the run-out
  const top = L - 5;
  if (x <= flat) return 0.35;
  if (x >= top) return SLIDE.h - 1.1;
  const t = (x - flat) / (top - flat);
  // steepest a little above the middle
  const s = t * t * (3 - 2 * t);
  return 0.35 + (SLIDE.h - 1.45) * (0.35 * t + 0.65 * s);
}

function slide() {
  const b = new Builder();
  const L = SLIDE.L;
  const hw = SLIDE.w / 2;
  const n = 26;
  for (let k = 0; k < n; k++) {
    const x0 = (k / n) * L;
    const x1 = ((k + 1) / n) * L;
    const y0 = slideHeight(x0);
    const y1 = slideHeight(x1);
    // the ice, in four lanes with low sides
    b.mat('#dfe9f0', 0.25).flags(FLAG.NOSNOW).part(FPART.ICE).quad([x0, y0, hw - 0.2], [x1, y1, hw - 0.2], [x1, y1, -hw + 0.2], [x0, y0, -hw + 0.2]);
    for (const z of [-1.65, 0, 1.65]) {
      b.mat('#eef2f5', 0.7).quad([x0, y0 + 0.02, z + 0.12], [x1, y1 + 0.02, z + 0.12], [x1, y1 + 0.2, z], [x0, y0 + 0.2, z]);
      b.quad([x1, y1 + 0.02, z - 0.12], [x0, y0 + 0.02, z - 0.12], [x0, y0 + 0.2, z], [x1, y1 + 0.2, z]);
    }
    for (const s of [-1, 1]) {
      // the timber sides, slats with gaps
      const z = s * hw;
      const top0 = y0 + 1.05;
      const top1 = y1 + 1.05;
      b.mat('#8d6540', 0.85).part(FPART.HPLANK);
      if (s > 0) b.quad([x0, 0, z], [x1, 0, z], [x1, top1, z], [x0, top0, z]);
      else b.quad([x1, 0, z], [x0, 0, z], [x0, top0, z], [x1, top1, z]);
      const zi = s * (hw - 0.18);
      b.mat('#a27a50', 0.85);
      if (s > 0) b.quad([x1, y1, zi], [x0, y0, zi], [x0, top0, zi], [x1, top1, zi]);
      else b.quad([x0, y0, zi], [x1, y1, zi], [x1, top1, zi], [x0, top0, zi]);
      b.mat('#6d4a2e', 0.8).quad(...(s > 0 ? [[x0, top0, z], [x1, top1, z], [x1, top1, zi], [x0, top0, zi]] : [[x0, top0, zi], [x1, top1, zi], [x1, top1, z], [x0, top0, z]]));
    }
  }
  // the stars on the sides, lit
  const rng = new Rng(seedFrom('festive-slide', 2));
  for (const s of [-1, 1]) {
    b.push().translate(0, 0, s * hw);
    if (s < 0) b.rotateY(Math.PI);
    for (let k = 0; k < 24; k++) {
      const x = 6 + (k / 24) * (L - 8);
      const H = slideHeight(x) + 1.05;
      const y = Math.max(0.45, H * (0.25 + 0.5 * rng.next()));
      starPlate(b, s > 0 ? x : -x, y, 0.01, 0.22 + 0.2 * rng.next(), 0.03, rng.next() < 0.6 ? '#ffe3ae' : '#cfe4ff', FPART.PANEL, rng.next());
    }
    b.pop();
  }
  // the platform on top, its stair behind and the house over the start
  const H = SLIDE.h - 1.1;
  b.mat('#8d6540', 0.85).part(FPART.HPLANK).box(L - 0.05, 0, -hw, L + 0.05, H + 1.05, hw);
  for (let k = 0; k < 22; k++) {
    const y = H - (k * H) / 22;
    b.mat('#6d4a2e', 0.85).box(L + k * 0.3, y - 0.2, -1.6, L + k * 0.3 + 0.34, y - 0.14, 1.6);
  }
  for (const z of [-1.7, 1.7]) {
    b.mat('#8d6540', 0.85);
    b.twoSided((q) => q.quad([L, H - 0.3, z], [L + 6.6, -0.05, z], [L + 6.6, 0.95, z], [L, H + 1.0, z]));
  }
  b.mat(C.roof, 0.95);
  for (const s of [-1, 1]) b.twoSided((q) => q.quad([L - 4.6, H + 2.6, s * (hw + 0.4)], [L + 0.6, H + 2.6, s * (hw + 0.4)], [L + 0.6, H + 4.4, 0], [L - 4.6, H + 4.4, 0]));
  for (const x of [L - 4.4, L + 0.3]) {
    for (const z of [-hw, hw]) b.mat(C.post, 0.8).cbox(x, H + 1.3, z, 0.16, 2.7, 0.16);
  }
  garland(b, [[L - 4.65, H + 2.6, -hw - 0.4], [L - 4.65, H + 4.4, 0], [L - 4.65, H + 2.6, hw + 0.4]], 0.18, rng, 0.25);
  return b;
}

/** The gate of fir garlands before the slide with its sign board, 8 m wide, 5.2 m high [E]. */
function slideGate() {
  const b = new Builder();
  const rng = new Rng(seedFrom('festive-slidegate', 1));
  for (const s of [-1, 1]) b.mat(C.post, 0.8).box(s * 3.9 - 0.12, 0, -0.12, s * 3.9 + 0.12, 4.1, 0.12, 4);
  b.mat('#8c1f22', 0.7).box(-3.3, 3.7, -0.06, 3.3, 5.0, 0.06);
  b.mat(C.gold, 0.4, 0.5).box(-3.38, 3.62, -0.08, 3.38, 3.72, 0.08).box(-3.38, 4.98, -0.08, 3.38, 5.08, 0.08);
  garland(b, [[-3.9, 0.1, 0.1], [-3.9, 3.9, 0.1], [-3.4, 4.9, 0.1], [0, 5.25, 0.1], [3.4, 4.9, 0.1], [3.9, 3.9, 0.1], [3.9, 0.1, 0.1]], 0.22, rng, 0.25, 0.7);
  return b;
}

/** Garland round a shop door: 1 m to each side of the axis and 2.7 m high (scaled in x and y). */
function doorway() {
  const b = new Builder();
  const rng = new Rng(seedFrom('festive-door', 1));
  garland(b, [[-1, 0.15, 0.12], [-1, 2.45, 0.12], [-0.7, 2.7, 0.12], [0.7, 2.7, 0.12], [1, 2.45, 0.12], [1, 0.15, 0.12]], 0.15, rng, 0.13, 0.3);
  return b;
}

/** A nutcracker of 2.4 m on a round podium (the figures at the foot of the great tree, 2025/26). */
function nutcracker() {
  const b = new Builder();
  b.mat('#efece4', 0.6).cyl(0.6, 0, 0.3, 16);
  b.push().translate(0, 0.3, 0);
  for (const x of [-0.14, 0.14]) {
    b.push().translate(x, 0, 0).mat('#17181c', 0.35).cyl(0.11, 0, 0.42, 10, { cap0: false }).mat('#e8e6e0', 0.6).cyl(0.1, 0.42, 0.8, 10, { caps: false }).pop();
  }
  b.mat('#b5141c', 0.4).cyl(0.29, 0.78, 1.42, 14, { r1: 0.32 });
  b.mat('#17181c', 0.5).cyl(0.31, 0.92, 1.0, 14, { caps: false });
  for (let k = 0; k < 4; k++) ball(b, 0, 1.08 + k * 0.09, 0.32, 0.025, C.gold, 6, 4);
  for (const s of [-1, 1]) {
    b.push().translate(s * 0.4, 0, 0).mat('#b5141c', 0.4).cyl(0.085, 0.82, 1.38, 8);
    b.mat(C.gold, 0.4, 0.5).cyl(0.13, 1.38, 1.44, 10).pop();
  }
  b.mat('#e8c39a', 0.6).cyl(0.2, 1.44, 1.8, 12, { cap0: false });
  b.mat('#efece4', 0.9).box(-0.13, 1.42, 0.14, 0.13, 1.6, 0.24);
  b.mat('#17181c', 0.5).cyl(0.24, 1.8, 2.2, 14, { r1: 0.27, cap0: false }).box(-0.15, 1.7, 0.18, 0.15, 1.73, 0.22);
  starPlate(b, 0, 2.02, 0.255, 0.08, 0.02, C.gold);
  b.pop();
  return b;
}

/** A pile of presents, 1.2 m high. */
function presents() {
  const b = new Builder();
  const box = (x, z, y, s, h, c, r) => {
    b.mat(c, 0.55).box(x - s, y, z - s, x + s, y + h, z + s, 4);
    b.mat(r, 0.45).box(x - 0.05, y, z - s - 0.01, x + 0.05, y + h + 0.012, z + s + 0.01, 4).box(x - s - 0.01, y, z - 0.05, x + s + 0.01, y + h + 0.01, z + 0.05, 4);
    ball(b, x, y + h + 0.06, z, 0.08, r, 7, 4, 0);
  };
  box(-0.35, 0, 0, 0.36, 0.6, C.red, C.gold);
  box(0.42, 0.1, 0, 0.3, 0.45, '#2d5f8a', '#efece4');
  box(-0.25, 0, 0.6, 0.22, 0.4, C.gold, C.red);
  box(0.1, 0.55, 0, 0.2, 0.3, '#3f7a45', C.gold);
  return b;
}

/** The big pretzel over a baker's chalet. */
function pretzel() {
  const b = new Builder();
  b.mat('#9a5a22', 0.5).flags(FLAG.NOSNOW);
  const pts = [];
  for (let k = 0; k <= 28; k++) {
    const t = (k / 28) * TAU * 0.93 + 0.22;
    pts.push([0.52 * Math.sin(t) + 0.2 * Math.sin(2 * t), 0.5 - 0.42 * Math.cos(t) + 0.16 * Math.cos(2 * t), 0.02 * Math.cos(3 * t)]);
  }
  b.tube(pts, 0.085, 7);
  b.mat('#efece4', 0.9);
  for (let k = 2; k < 27; k += 2) b.push().translate(pts[k][0], pts[k][1], pts[k][2] + 0.085).cbox(0, 0, 0, 0.03, 0.02, 0.012).pop();
  b.mat(C.post, 0.8).box(-0.02, -0.12, -0.02, 0.02, 0.1, 0.02);
  return b;
}

/** Boards of the rink, one panel of 2 m, and the ice, 1 m x 1 m (scaled). */
function board() {
  const b = new Builder();
  b.mat('#eceef0', 0.5).box(-1, 0.02, -0.04, 1, 1.05, 0.04, 4);
  b.mat('#2d5f8a', 0.5).box(-1, 1.05, -0.05, 1, 1.12, 0.05);
  b.mat('#b5141c', 0.5).box(-1, 0.04, -0.045, 1, 0.2, 0.045);
  return b;
}
function ice() {
  const b = new Builder();
  b.mat('#dbe6ee', 0.16).flags(FLAG.NOSNOW).part(FPART.ICE).quad([-0.5, 0.1, 0.5], [0.5, 0.1, 0.5], [0.5, 0.1, -0.5], [-0.5, 0.1, -0.5]);
  return b;
}

/** Mast of a light tent or a string ceiling, 1 m high (scaled in y), on a green round weight. */
function mast() {
  const b = new Builder();
  b.mat('#3a3d40', 0.5, 0.4).cyl(0.06, 0, 1, 8, { r1: 0.04, cap0: false });
  b.mat('#2f5a3c', 0.8).cyl(0.55, 0, 0.05, 14, { cap0: false });
  return b;
}

/* ----------------------------------------------------------------------------------------- catalogue */

/** Where the chalets change to their far model, metres (every chalet has a record of `chaletFar` as well). */
const CHALET_NEAR = 55;

/**
 * The models, in draw order. `reach`: share of the draw distance; `shadow`: casts one; `near` / `until` / `of`: far
 * levels (props/renderer.js).
 */
export const FESTIVE_MODELS = [
  { id: 'chaletFood', build: () => chalet('food'), reach: 1, until: CHALET_NEAR, shadow: true },
  { id: 'chaletToys', build: () => chalet('toys'), reach: 1, until: CHALET_NEAR, shadow: true },
  { id: 'chaletKnit', build: () => chalet('knit'), reach: 1, until: CHALET_NEAR, shadow: true },
  { id: 'chaletJars', build: () => chalet('jars'), reach: 1, until: CHALET_NEAR, shadow: true },
  { id: 'chaletClay', build: () => chalet('clay'), reach: 1, until: CHALET_NEAR, shadow: true },
  { id: 'chaletShut', build: () => chalet('shut'), reach: 1, until: CHALET_NEAR, shadow: true },
  { id: 'chaletFar', build: chaletFar, reach: 2.2, near: CHALET_NEAR, shadow: false },
  { id: 'table', build: table, reach: 0.5, shadow: false },
  { id: 'fir', build: () => firTub(false), reach: 1, until: 45, shadow: true },
  { id: 'firFar', build: () => firTub(true), reach: 1.8, near: 45, of: 'fir', shadow: false },
  { id: 'bigFir', build: () => bigFir(false), reach: 1, until: 70, shadow: true },
  { id: 'bigFirFar', build: () => bigFir(true), reach: 3, near: 70, of: 'bigFir', shadow: false },
  { id: 'great', build: () => greatTree(false), reach: 2, until: 260, shadow: true },
  { id: 'greatFar', build: () => greatTree(true), reach: 12, near: 260, of: 'great', shadow: false },
  { id: 'ball', build: () => gloss(false), reach: 2, shadow: false },
  { id: 'ballSmall', build: () => gloss(true), reach: 0.6, shadow: false },
  { id: 'glow', build: () => glow(false), reach: 1.6, shadow: false },
  { id: 'planet', build: () => glow(true), reach: 3, shadow: true },
  { id: 'podium', build: podium, reach: 1, shadow: false },
  { id: 'fence', build: fence, reach: 1, shadow: false },
  { id: 'picket', build: picket, reach: 0.8, shadow: false },
  { id: 'arch', build: streetArch, reach: 2, shadow: false },
  { id: 'carouselBase', build: carouselBase, reach: 1.5, shadow: false },
  { id: 'carousel', build: carouselTop, reach: 2.2, shadow: true },
  { id: 'gate', build: gate, reach: 1.5, shadow: false },
  { id: 'slide', build: slide, reach: 4, shadow: true },
  { id: 'slideGate', build: slideGate, reach: 1.5, shadow: false },
  { id: 'doorway', build: doorway, reach: 0.6, shadow: false },
  { id: 'nutcracker', build: nutcracker, reach: 0.9, shadow: false },
  { id: 'presents', build: presents, reach: 0.6, shadow: false },
  { id: 'pretzel', build: pretzel, reach: 0.8, shadow: false },
  { id: 'board', build: board, reach: 1, shadow: false },
  { id: 'ice', build: ice, reach: 1.5, shadow: false },
  { id: 'mast', build: mast, reach: 1, shadow: false },
];

/** Index of a model by id. */
export const M = Object.freeze(Object.fromEntries(FESTIVE_MODELS.map((d, k) => [d.id, k])));

/** @returns {import('../geom/meshbuf.js').MeshData[]} the geometry of every model, in catalogue order */
export function buildFestiveModels() {
  return FESTIVE_MODELS.map((d) => d.build().finish());
}
