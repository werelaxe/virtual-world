/**
 * Geometry of everything the signage system hangs on walls (DOM-free, pure). Each `draw*` function writes one
 * object into the tile's body mesh and glyph list, in a frame whose origin is on the wall surface (see
 * writer.js). Shapes, sizes and colours follow docs/style/street.md: plates 3.2–3.4, shop signs 4.2, awnings
 * 4.4, plaques 5.1–5.3, flags 5.4, metro 10.5.
 */
import { MAT, LIT, VIS, MODE, Frame, hex, shade } from './writer.js';
import { FACE } from './glyphs.js';
import { layout, fitLine } from './text.js';

/** Colours of street.md 3.2–3.4, 5.1–5.3, 10.5 and 12 (sRGB bytes). */
export const COLORS = Object.freeze({
  navy: hex('#232B52'),
  navyFaded: hex('#36457E'),
  plateText: hex('#F4F4F0'),
  lanternBlack: hex('#1C1C1E'),
  lanternGlass: hex('#141416'),
  lanternLit: hex('#FFE9C0'),
  enamelWhite: hex('#EDEDE6'),
  enamelBlack: hex('#1A1A1A'),
  rust: hex('#7A4A2A'),
  districtWhite: hex('#F2F2F2'),
  districtBlue: hex('#1F4FB0'),
  ownerBlue: hex('#3B4C9B'),
  armsRed: hex('#C8372D'),
  flagWhite: hex('#F2F2EE'),
  flagBlue: hex('#1C3F94'),
  flagRed: hex('#C8202E'),
  pharmacy: hex('#18A558'),
  metro: hex('#0A5DA8'),
  metroRed: hex('#D8232A'),
  cityBlue: hex('#2C66B8'),
  cityBlueSide: hex('#16264F'),
  post: hex('#0055A6'),
  blockade: hex('#2D62B0'),
  blockadeText: hex('#F2F2EE'),
  marble: hex('#E6E2D8'),
  gilt: hex('#C9A24A'),
  bronze: hex('#5C4A32'),
  bronzeLight: hex('#8A6E48'),
  steel: hex('#8E9296'),
  ironBlack: hex('#1C1E1F'),
  graphite: hex('#3A3632'),
});

const TAU = Math.PI * 2;

// ---------------------------------------------------------------------------------------------------------------
// Outlines

/** Points of an arc, from angle t0 to t1 (radians), `n` steps, both ends included. */
function arcPts(out, ca, cb, ra, rb, t0, t1, n) {
  for (let k = 0; k <= n; k++) {
    const t = t0 + ((t1 - t0) * k) / n;
    out.push([ca + ra * Math.cos(t), cb + rb * Math.sin(t)]);
  }
  return out;
}

/** Remove consecutive duplicates (and a last point equal to the first). */
function clean(pts) {
  const out = [];
  for (const p of pts) {
    const q = out[out.length - 1];
    if (!q || Math.hypot(p[0] - q[0], p[1] - q[1]) > 1e-5) out.push(p);
  }
  if (out.length > 2 && Math.hypot(out[0][0] - out[out.length - 1][0], out[0][1] - out[out.length - 1][1]) < 1e-5) out.pop();
  return out;
}

/**
 * Outline of a city address plate (street.md 3.2): `W × H` with its bottom edge centred at (0, 0), the four corners
 * cut by concave quarter circles of radius `r`, and, with `arch`, the low arch ("кокошник") 0.30 wide and 0.06
 * high in the middle of the top edge with a concave shoulder each side. Counter-clockwise.
 */
export function plateOutline(W, H, arch, r = 0.03) {
  const hw = W / 2;
  const P = [];
  P.push([-hw + r, 0]);
  // two steps per corner of 3 cm and eight over the arch: the outline is drawn three times (edge, face, white
  // line), so its point count sets the cost of every plate in the city
  arcPts(P, hw, 0, r, r, Math.PI, Math.PI / 2, 2); // bottom right corner
  arcPts(P, hw, H, r, r, (3 * Math.PI) / 2, Math.PI, 2); // top right
  if (arch) {
    const s = 0.18;
    const sr = 0.03;
    P.push([s, H]);
    arcPts(P, s, H + sr, sr, sr, (3 * Math.PI) / 2, Math.PI, 2); // right shoulder
    arcPts(P, 0, H + sr, s - sr, 0.06 - sr, 0, Math.PI, 8); // the arch
    arcPts(P, -s, H + sr, sr, sr, 0, -Math.PI / 2, 2); // left shoulder
  }
  arcPts(P, -hw, H, r, r, 0, -Math.PI / 2, 2); // top left
  arcPts(P, -hw, 0, r, r, Math.PI / 2, 0, 2); // bottom left
  return clean(P);
}

/** Rectangle with rounded (convex) corners, bottom centre at (0, b0). Counter-clockwise. */
export function roundRect(W, H, r, b0 = 0) {
  const hw = W / 2;
  const P = [];
  arcPts(P, hw - r, b0 + r, r, r, -Math.PI / 2, 0, 3);
  arcPts(P, hw - r, b0 + H - r, r, r, 0, Math.PI / 2, 3);
  arcPts(P, -hw + r, b0 + H - r, r, r, Math.PI / 2, Math.PI, 3);
  arcPts(P, -hw + r, b0 + r, r, r, Math.PI, (3 * Math.PI) / 2, 3);
  return clean(P);
}

/** Ellipse centred at (ca, cb). Counter-clockwise. */
export function ellipse(ca, cb, ra, rb, n = 20) {
  const P = [];
  for (let k = 0; k < n; k++) P.push([ca + ra * Math.cos((k / n) * TAU), cb + rb * Math.sin((k / n) * TAU)]);
  return P;
}

/**
 * The outline moved inwards by `d` (mitred, for the smooth outlines used here). Counter-clockwise in, out.
 * @param {number[][]} pts @param {number} d
 */
export function inset(pts, d) {
  const n = pts.length;
  const out = [];
  for (let k = 0; k < n; k++) {
    const p0 = pts[(k - 1 + n) % n];
    const p1 = pts[k];
    const p2 = pts[(k + 1) % n];
    let e1 = [p1[0] - p0[0], p1[1] - p0[1]];
    let e2 = [p2[0] - p1[0], p2[1] - p1[1]];
    const l1 = Math.hypot(e1[0], e1[1]) || 1;
    const l2 = Math.hypot(e2[0], e2[1]) || 1;
    e1 = [e1[0] / l1, e1[1] / l1];
    e2 = [e2[0] / l2, e2[1] / l2];
    const n1 = [-e1[1], e1[0]];
    const n2 = [-e2[1], e2[0]];
    let m = [n1[0] + n2[0], n1[1] + n2[1]];
    const ml = Math.hypot(m[0], m[1]);
    if (ml < 1e-6) m = n1;
    else m = [m[0] / ml, m[1] / ml];
    const k1 = Math.max(0.5, m[0] * n1[0] + m[1] * n1[1]);
    out.push([p1[0] + (m[0] * d) / k1, p1[1] + (m[1] * d) / k1]);
  }
  return out;
}

/** A frame tilted by `ang` radians in its own plane (out of level, street.md 3.5 "wear"). */
export function tilt(f, ang) {
  if (!ang) return f;
  const cs = Math.cos(ang);
  const sn = Math.sin(ang);
  return new Frame(f.o, f.d(cs, sn, 0), f.n, f.d(-sn, cs, 0));
}

/** Centred text line: start position for a centre at a. */
const centred = (l, a) => a - l.w / 2;

// ---------------------------------------------------------------------------------------------------------------
// Address plates (street.md 3.2–3.4)

/**
 * Type A: the navy arched name plate and the number plate under it. Frame origin: bottom centre of the lower plate
 * on the wall. Returns the height of the pair (to the top of the arch).
 * @param {import('./writer.js').BodyWriter} bw
 * @param {import('./writer.js').GlyphWriter} gw
 * @param {import('./glyphs.js').AtlasMetrics} m
 * @param {Frame} f
 * @param {Object} o `street` (StreetName), `number` (string or ''), `sub` (second line of the number), `strip`
 *   ({left, right} numbers for the arrows of the strip plate) or null, `faded`
 */
export function drawPlateA(bw, gw, m, f, o) {
  const navy = o.faded ? COLORS.navyFaded : COLORS.navy;
  const white = COLORS.plateText;
  const c0 = 0.02;
  const c1 = 0.032;
  let b = 0;
  // number plate
  if (o.number) {
    if (o.strip) {
      const W = 0.62;
      const H = 0.2;
      slab(bw, f, plateOutline(W, H, false, 0.025), c0, c1, navy, white, b);
      const l = fitLine(m, o.number, { face: FACE.sansBold, cap: 0.11, maxW: 0.36, minCap: 0.07 });
      if (l) gw.line(f, l, centred(l, 0), b + 0.1 - l.cap / 2, c1 + 0.002, { col: white });
      const side = (txt, left) => {
        const lt = layout(m, txt, { face: FACE.sansBold, cap: 0.04 });
        const ic = m.icons[left ? 'arrowL' : 'arrowR'];
        const s = 0.05;
        const y = b + 0.1 - 0.02;
        if (left) {
          gw.icon(f, ic.cell, -W / 2 + 0.05, y, c1 + 0.002, s, { col: white });
          gw.line(f, lt, -W / 2 + 0.05 + ic.adv * s + 0.012, y, c1 + 0.002, { col: white });
        } else {
          gw.icon(f, ic.cell, W / 2 - 0.05 - ic.adv * s, y, c1 + 0.002, s, { col: white });
          gw.line(f, lt, W / 2 - 0.05 - ic.adv * s - 0.012 - lt.w, y, c1 + 0.002, { col: white });
        }
      };
      if (o.strip.left) side(o.strip.left, true);
      if (o.strip.right) side(o.strip.right, false);
      b += H;
    } else {
      const W = numberPlateA(m, o.number);
      const H = 0.36;
      slab(bw, f, plateOutline(W, H, false), c0, c1, navy, white, b);
      rosettes(bw, f, W, H, b, c1);
      const l = fitLine(m, o.number, { face: FACE.sansBold, cap: o.sub ? 0.15 : 0.17, maxW: W - 0.07, minCap: 0.07 });
      const top = o.sub ? b + 0.12 : b + 0.07;
      if (l) gw.line(f, l, centred(l, 0), top + (b + H - 0.04 - top - l.cap) / 2, c1 + 0.002, { col: white });
      if (o.sub) {
        const s = fitLine(m, o.sub, { face: FACE.sansBold, cap: 0.04, maxW: W - 0.08, minCap: 0.025 });
        if (s) gw.line(f, s, centred(s, 0), b + 0.055, c1 + 0.002, { col: white });
      }
      b += H;
    }
    b += 0.03;
  }
  // name plate
  const { W, l: l1 } = namePlateA(m, o.street.name);
  const H = 0.365;
  const out = plateOutline(W, H, true);
  slab(bw, f, out, c0, c1, navy, white, b);
  const cg = c1 + 0.002;
  // emblem in the arch
  const ship = m.icons.ship;
  const es = 0.05 / ship.adv;
  gw.icon(f, ship.cell, -0.025, b + H - 0.022, cg, es, { col: white });
  // the kind line (ПЕРЕУЛОК, УЛИЦА) in bold capitals: the regular face at this size thinned out to a faint grey
  const l2 = o.street.type ? fitLine(m, o.street.type, { face: FACE.sansBold, cap: 0.04, maxW: W - 0.1, minCap: 0.026 }) : null;
  const l3 = o.street.latin ? fitLine(m, o.street.latin, { face: FACE.sans, cap: 0.02, maxW: W - 0.1, minCap: 0.014 }) : null;
  const cap1 = l1 ? l1.cap : 0.085;
  const block = cap1 + (l2 ? 0.02 + l2.cap : 0) + (l3 ? 0.015 + l3.cap : 0);
  const mid = b + (H - 0.035) / 2 + 0.005;
  let base = mid + block / 2 - cap1;
  if (l1) gw.line(f, l1, centred(l1, 0), base, cg, { col: white });
  if (l2) {
    base -= 0.02 + l2.cap;
    gw.line(f, l2, centred(l2, 0), base, cg, { col: white, bias: 6 });
  }
  if (l3) {
    base -= 0.015 + l3.cap;
    gw.line(f, l3, centred(l3, 0), base, cg, { col: white, bias: -6 });
  }
  return b + H + 0.06;
}

/**
 * Width of a type A name plate and its big line (street.md 3.2: 0.75, 0.95 or 1.20 wide; the letters never
 * below 0.065 unless even the widest body cannot hold the name).
 */
function namePlateA(m, nm) {
  const W0 = nm.length > 18 ? 1.2 : nm.length > 13 ? 0.95 : 0.75;
  for (const w of [0.75, 0.95, 1.2]) {
    if (w < W0) continue;
    const l = fitLine(m, nm, { face: FACE.sansBold, cap: 0.085, maxW: w - 0.09, minCap: 0.065, minSx: 0.8 });
    if (l) return { W: w, l };
  }
  return { W: 1.2, l: fitLine(m, nm, { face: FACE.sansBold, cap: 0.085, maxW: 1.11, minCap: 0.03, minSx: 0.75 }) };
}

/** Number plate width of type A (square variant). */
function numberPlateA(m, number) {
  const nat = layout(m, number, { face: FACE.sansBold, cap: 0.15 });
  return Math.min(0.62, Math.max(0.36, nat.w * 0.85 + 0.09));
}

/**
 * Size of a plate set before it is drawn, for the placement tests: `{w, h}` in metres, `h` from the frame origin
 * (the bottom edge) to the top.
 * @param {'A'|'B'|'C'|'D'|'E'|'F'|'MA'|'MB'} type
 * @param {import('./glyphs.js').AtlasMetrics} m
 * @param {Object} o the options the draw function will get
 * @returns {{w: number, h: number}}
 */
export function plateSize(type, m, o) {
  switch (type) {
    case 'A': {
      const name = namePlateA(m, o.street.name).W;
      if (!o.number) return { w: name, h: 0.425 };
      const num = o.strip ? 0.62 : numberPlateA(m, o.number);
      return { w: Math.max(name, num), h: (o.strip ? 0.2 : 0.36) + 0.03 + 0.425 };
    }
    case 'B':
      return { w: 0.46, h: 0.52 };
    case 'C': {
      const l = fitLine(m, o.street.short, { face: FACE.condBold, cap: 0.075, maxW: 0.82, minCap: 0.045 });
      const Wn = Math.min(0.9, Math.max(0.6, (l ? l.w : 0.5) + 0.1));
      return { w: Wn + (o.number ? 0.29 : 0), h: 0.22 };
    }
    case 'D':
      return { w: 0.8, h: o.number ? 0.63 : 0.3 };
    case 'F':
      return { w: 0.6, h: 0.42 };
    case 'MA': {
      const d = discMA(o);
      return { w: Math.max(bodyMA(m, o).W, o.number ? 2 * d.ra : 0), h: 0.37 + (o.number ? 2 * d.rb : 0) };
    }
    case 'MB': {
      const b = barMB(m, o);
      return { w: b.W + b.gap + b.Wn, h: 0.3 };
    }
    default:
      return { w: 0.34, h: 0.24 };
  }
}

/** An enamelled plate: navy body standing off the wall with a white keyline inset 0.015. */
function slab(bw, f, outline, c0, c1, body, line, b) {
  const pts = b ? outline.map(([a, y]) => [a, y + b]) : outline;
  bw.frame(f).color(shade(body, 0.7)).info(MAT.ENAMEL);
  bw.prism(pts, c0, c1, { front: false });
  bw.color(body);
  bw.prism(pts, c1, c1, { sides: false });
  if (line) {
    bw.color(line);
    bw.band(inset(pts, 0.015), inset(pts, 0.021), c1 + 0.0012);
  }
}

function rosettes(bw, f, W, H, b, c) {
  bw.frame(f).color(COLORS.steel).info(MAT.STEEL);
  for (const [sa, sb] of [[-1, 0], [1, 0], [-1, 1], [1, 1]]) bw.puck(sa * (W / 2 - 0.035), b + (sb ? H - 0.035 : 0.035), c, c + 0.004, 0.009, 4);
}

/**
 * Type B: the Leningrad house lantern (street.md 3.3). Frame origin: bottom of the shield on the wall. `conduit`:
 * signed distance along the wall to where the cable enters (a window reveal), 0 for none.
 */
export function drawLanternB(bw, gw, m, f, o) {
  const black = COLORS.lanternBlack;
  const glass = COLORS.lanternGlass;
  const lit = COLORS.lanternLit;
  // the "U" shield: flat top with chamfered corners, straight sides, a full semicircle below
  const R = 0.23;
  const shield = [];
  arcPts(shield, 0, R, R, R, Math.PI, TAU, 12);
  shield.push([R, 0.47], [0.18, 0.52], [-0.18, 0.52], [-R, 0.47]);
  const S = clean(shield);
  bw.frame(f).color(shade(black, 0.85)).info(MAT.STEEL);
  bw.prism(S, 0, 0.1, { front: false });
  bw.color(black);
  bw.band(S, inset(S, 0.03), 0.1);
  bw.prism(inset(S, 0.03), 0.09, 0.09, { sides: false });
  // the prism: two glass faces 0.17 × 0.11 meeting at 100° in front of the upper part
  const t0 = 0.335;
  const t1 = 0.445;
  const bx = 0.13;
  const c0 = 0.09;
  const ca = 0.2;
  bw.color(glass).info(MAT.GLASS);
  const L0 = bw.v(-bx, t0, c0, -0.643, 0, 0.766);
  const L1 = bw.v(0, t0, ca, -0.643, 0, 0.766);
  const L2 = bw.v(0, t1, ca, -0.643, 0, 0.766);
  const L3 = bw.v(-bx, t1, c0, -0.643, 0, 0.766);
  bw.q(L0, L1, L2, L3);
  const R0 = bw.v(0, t0, ca, 0.643, 0, 0.766);
  const R1 = bw.v(bx, t0, c0, 0.643, 0, 0.766);
  const R2 = bw.v(bx, t1, c0, 0.643, 0, 0.766);
  const R3 = bw.v(0, t1, ca, 0.643, 0, 0.766);
  bw.q(R0, R1, R2, R3);
  bw.color(black).info(MAT.STEEL);
  // bottom and the pitched cap
  {
    const a = bw.v(-bx, t0, c0, 0, -1, 0);
    const b = bw.v(bx, t0, c0, 0, -1, 0);
    const c = bw.v(0, t0, ca, 0, -1, 0);
    bw.tri(a, c, b);
    const ex = 0.015;
    const lo = t1;
    const hi = t1 + 0.035;
    const p0 = bw.v(-bx - ex, lo, c0, -0.5, 0.6, 0.6);
    const p1 = bw.v(0, lo, ca + ex, -0.5, 0.6, 0.6);
    const p2 = bw.v(0, hi, (c0 + ca) / 2, -0.5, 0.6, 0.6);
    bw.tri(p0, p1, p2);
    const q0 = bw.v(0, lo, ca + ex, 0.5, 0.6, 0.6);
    const q1 = bw.v(bx + ex, lo, c0, 0.5, 0.6, 0.6);
    const q2 = bw.v(0, hi, (c0 + ca) / 2, 0.5, 0.6, 0.6);
    bw.tri(q0, q1, q2);
  }
  const style = { col: lit, lit: LIT.LANTERN };
  if (o.number) {
    for (const side of [-1, 1]) {
      const ang = side < 0 ? Math.atan2(0.643, 0.766) : -Math.atan2(0.643, 0.766);
      const ff = side < 0 ? f.sub(-bx, 0, c0, ang) : f.sub(0, 0, ca, ang);
      const l = fitLine(m, o.number, { face: FACE.serifBold, cap: 0.075, maxW: 0.14, minCap: 0.04 });
      if (l) gw.line(ff, l, 0.085 - l.w / 2, (t0 + t1) / 2 - l.cap / 2, 0.002, style);
    }
  }
  // the lower "D" panel: flat edge up, semicircle below
  const top = 0.32;
  const pr = 0.18;
  const pc = top - 0.04;
  const D = [[pr, top], [-pr, top]];
  arcPts(D, 0, pc, pr, pr, Math.PI, TAU, 14);
  bw.color(glass).info(MAT.GLASS);
  bw.prism(clean(D), 0.09, 0.096, { sides: true });
  const cg = 0.098;
  if (o.street.type) {
    const l = fitLine(m, o.street.type, { face: FACE.serif, cap: 0.028, maxW: 0.3, minCap: 0.018, track: 0.25 });
    if (l) gw.line(f, l, centred(l, 0), top - 0.04, cg, style);
  }
  if (o.number) {
    const l = fitLine(m, o.number, { face: FACE.serifBold, cap: 0.07, maxW: 0.24, minCap: 0.035 });
    if (l) gw.line(f, l, centred(l, 0), pc - 0.075, cg, style);
  }
  const nm = o.street.name;
  const la = fitLine(m, nm, { face: FACE.serif, cap: 0.03, maxW: 0.165 * 2.3, minCap: 0.016, minSx: 0.75 });
  if (la) gw.arc(f, la, 0, pc, cg, 0.162, style);
  // the cable
  if (o.conduit) {
    bw.color(hex('#6E7072')).info(MAT.PLASTIC);
    const y = 0.6;
    bw.tube([0, 0.5, 0.04], [0, y, 0.04], 0.012, 5);
    bw.tube([0, y, 0.04], [o.conduit, y, 0.04], 0.012, 5);
  }
  return 0.52;
}

/** Type C: the Soviet enamel plates, name and number side by side (street.md 3.4). */
export function drawPlateC(bw, gw, m, f, o) {
  const inv = !!o.inverse;
  const bg = inv ? COLORS.enamelBlack : COLORS.enamelWhite;
  const fg = inv ? COLORS.enamelWhite : COLORS.enamelBlack;
  const H = 0.22;
  const l = fitLine(m, o.street.short, { face: FACE.condBold, cap: 0.075, maxW: 0.82, minCap: 0.045 });
  const Wn = Math.min(0.9, Math.max(0.6, (l ? l.w : 0.5) + 0.1));
  const round = !!o.round;
  const Wd = o.number ? (round ? 0.25 : 0.26) : 0;
  const gap = o.number ? 0.03 : 0;
  const a0 = -(Wn + gap + Wd) / 2;
  const plate = (pts, a) => {
    const P = pts.map(([x, y]) => [x + a, y]);
    bw.frame(f).color(shade(bg, 0.8)).info(MAT.ENAMEL);
    bw.prism(P, 0.01, 0.018, { front: false });
    bw.color(bg);
    bw.prism(P, 0.018, 0.018, { sides: false });
    if (!inv || o.border) {
      bw.color(fg);
      bw.band(inset(P, 0.006), inset(P, 0.014), 0.0192);
    }
  };
  plate(roundRect(Wn, H, 0.012), a0 + Wn / 2);
  if (l) gw.line(f, l, a0 + Wn / 2 - l.w / 2, H / 2 - l.cap / 2, 0.021, { col: fg });
  if (o.number) {
    const ac = a0 + Wn + gap + Wd / 2;
    plate(round ? ellipse(0, H / 2, 0.125, 0.125, 20) : roundRect(0.26, H, 0.012), ac);
    const ln = fitLine(m, o.number, { face: FACE.condBold, cap: 0.11, maxW: Wd - 0.06, minCap: 0.05 });
    if (ln) gw.line(f, ln, ac - ln.w / 2, H / 2 - ln.cap / 2, 0.021, { col: fg });
  }
  // chipped enamel at the screw holes
  bw.frame(f).color(COLORS.rust).info(MAT.ENAMEL);
  const spots = o.spots || [];
  for (const [sa, sb, r] of spots) bw.disc(a0 + sa * (Wn + gap + Wd), sb * H, 0.0195, r, 6);
  return H;
}

/** An oval or a circle of the number and its size: `{ra, rb}` (docs/style-msk/street.md 3, MA). */
const discMA = (o) => (o.number.length > 3 || o.sub || o.street.name.length > 13 ? { ra: 0.275, rb: 0.19 } : { ra: 0.225, rb: 0.225 });

/** Body width and the two lines of a plate MA: 0.36 + 0.06 a letter, never narrower than its words need. */
function bodyMA(m, o) {
  const W = Math.min(1.6, Math.max(0.6, 0.36 + 0.06 * o.street.name.length));
  const l = fitLine(m, o.street.name, { face: FACE.serifBold, cap: 0.1, maxW: W - 0.13, minCap: 0.035, minSx: 0.72 });
  const cap = l ? l.cap : 0.08;
  const t = o.street.type ? fitLine(m, o.street.type, { face: FACE.serifBold, cap: Math.max(0.05, cap * 0.7), maxW: W * 0.72, minCap: 0.025, minSx: 0.75 }) : null;
  return { W, l, t };
}

/** Outline of the street plate MA: a bar from 0.10 to 0.37 whose lower edge swings down into a belly in the middle. */
export function bellyOutline(W, belly) {
  const hw = W / 2;
  const P = [[-hw, 0.1]];
  if (belly > 0) {
    const run = 0.08;
    const h = Math.min(belly / 2, hw - run - 0.03);
    for (let k = 0; k <= 5; k++) P.push([-h - run + (run * k) / 5, 0.05 + 0.05 * Math.cos((Math.PI * k) / 5)]);
    for (let k = 0; k <= 5; k++) P.push([h + (run * k) / 5, 0.05 - 0.05 * Math.cos((Math.PI * k) / 5)]);
  }
  P.push([hw, 0.1], [hw, 0.37], [-hw, 0.37]);
  return clean(P);
}

/**
 * A flat blue box lit from inside (docs/style-msk/street.md 3): dark sides, the face, with `line` a white line 0.02 inside. `lit`:
 * the light class of the face.
 */
function lightBox(bw, f, pts, depth, line, lit) {
  bw.frame(f).color(COLORS.cityBlueSide).info(MAT.ENAMEL);
  bw.prism(pts, 0.01, depth, { front: false });
  bw.color(COLORS.cityBlue).info(MAT.ENAMEL, lit === LIT.NONE ? LIT.NONE : LIT.FACE);
  bw.prism(pts, depth, depth, { sides: false });
  if (line) {
    bw.color(COLORS.plateText);
    bw.band(inset(pts, 0.016), inset(pts, 0.024), depth + 0.0012);
  }
}

/**
 * Type MA: the "old Moscow" pair (docs/style-msk/street.md 3): the blue street plate with a belly for the kind of street, above
 * it, touching, the disc with the number. White letters lit from inside at night (`dead`: the lamp is out). Frame origin: the
 * bottom of the belly. Returns the height.
 */
export function drawPlateMA(bw, gw, m, f, o) {
  const st = { col: COLORS.plateText, lit: o.dead ? LIT.NONE : LIT.NIGHT };
  const depth = 0.1;
  const cg = depth + 0.003;
  const { W, l, t } = bodyMA(m, o);
  lightBox(bw, f, bellyOutline(W, t ? Math.max(0.3, t.w + 0.06) : 0), depth, true, st.lit);
  if (l) gw.line(f, l, centred(l, 0), 0.225 - l.cap / 2 + (t ? 0.015 : 0.01), cg, st);
  if (t) gw.line(f, t, centred(t, 0), 0.04, cg, { ...st, bias: 4 });
  if (!o.number) return 0.37;
  const { ra, rb } = discMA(o);
  const cb = 0.37 + rb;
  lightBox(bw, f, ellipse(0, cb, ra, rb, 22), depth, true, st.lit);
  const s = o.sub ? fitLine(m, o.sub, { face: FACE.sansBold, cap: 0.04, maxW: 0.17, minCap: 0.02, minSx: 0.8 }) : null;
  const room = 2 * ra - 0.13 - (s ? s.w + 0.02 : 0);
  const n = fitLine(m, o.number, { face: FACE.serifBold, cap: s ? 0.13 : 0.17, maxW: room, minCap: 0.05, minSx: 0.75 });
  if (!n) return cb + rb;
  const a0 = -(n.w + (s ? 0.02 + s.w : 0)) / 2;
  gw.line(f, n, a0, cb - n.cap / 2, cg, st);
  if (s) gw.line(f, s, a0 + n.w + 0.02, cb - n.cap / 2, cg, st);
  return cb + rb;
}

/** Sizes and lines of a plate MB. */
function barMB(m, o) {
  const W = Math.min(1.7, 0.4 + 0.065 * o.street.name.length);
  const l = fitLine(m, o.street.name, { face: FACE.sansBold, cap: 0.1, maxW: W - 0.1, minCap: 0.04, minSx: 0.8 });
  const Wn = o.number ? Math.min(0.62, Math.max(0.3, 0.12 + 0.09 * o.number.length + (o.sub ? 0.13 : 0))) : 0;
  return { W, l, Wn, gap: o.number ? 0.03 : 0 };
}

/**
 * Type MB: the modern blue bar (docs/style-msk/street.md 3): the name in white sans-serif, the kind of street and the Latin line
 * small under it; to the right a square with the number. Frame origin: bottom centre of the pair. Returns the height.
 */
export function drawPlateMB(bw, gw, m, f, o) {
  const st = { col: COLORS.plateText, lit: o.dead ? LIT.NONE : LIT.NIGHT };
  const H = 0.3;
  const depth = 0.07;
  const cg = depth + 0.003;
  const { W, l, Wn, gap } = barMB(m, o);
  const a0 = -(W + gap + Wn) / 2;
  const at = (pts, a) => pts.map(([x, y]) => [x + a, y]);
  lightBox(bw, f, at(roundRect(W, H, 0.012), a0 + W / 2), depth, false, st.lit);
  const left = a0 + 0.05;
  if (l) gw.line(f, l, left, 0.155, cg, st);
  const small = { face: FACE.sansBold, maxW: W - 0.1, minCap: 0.02 };
  const t = o.street.type ? fitLine(m, o.street.type.toLowerCase(), { ...small, cap: 0.045 }) : null;
  if (t) gw.line(f, t, left, 0.09, cg, st);
  const la = o.street.latin ? fitLine(m, o.street.latin, { ...small, face: FACE.sans, cap: 0.028, minCap: 0.014 }) : null;
  if (la) gw.line(f, la, left, 0.035, cg, st);
  if (o.number) {
    const ac = a0 + W + gap + Wn / 2;
    lightBox(bw, f, at(roundRect(Wn, H, 0.012), ac), depth, false, st.lit);
    const s = o.sub ? fitLine(m, o.sub, { face: FACE.sansBold, cap: 0.035, maxW: 0.15, minCap: 0.018, minSx: 0.8 }) : null;
    const n = fitLine(m, o.number, { face: FACE.sansBold, cap: 0.15, maxW: Wn - 0.07 - (s ? s.w + 0.015 : 0), minCap: 0.05, minSx: 0.8 });
    if (n) {
      const b0 = ac - (n.w + (s ? 0.015 + s.w : 0)) / 2;
      gw.line(f, n, b0, H / 2 - n.cap / 2, cg, st);
      if (s) gw.line(f, s, b0 + n.w + 0.015, H / 2 - n.cap / 2, cg, st);
    }
  }
  return H;
}

/** Type D: the district plates, number above name, white with a blue border (street.md 3.4). */
export function drawPlateD(bw, gw, m, f, o) {
  const white = COLORS.districtWhite;
  const blue = COLORS.districtBlue;
  const plate = (W, H, b0) => {
    const P = roundRect(W, H, 0.015, b0);
    bw.frame(f).color(shade(white, 0.8)).info(MAT.PLASTIC);
    bw.prism(P, 0.01, 0.02, { front: false });
    bw.color(white);
    bw.prism(P, 0.02, 0.02, { sides: false });
    bw.color(blue);
    bw.band(inset(P, 0.01), inset(P, 0.018), 0.0212);
  };
  const Hn = 0.3;
  plate(0.8, Hn, 0);
  const nmL = fitLine(m, o.street.name, { face: FACE.condBold, cap: 0.075, maxW: 0.7, minCap: 0.04 });
  if (o.street.typeWord) {
    const t = layout(m, o.street.typeWord, { face: FACE.sans, cap: 0.03 });
    gw.line(f, t, -0.35, Hn - 0.075, 0.023, { col: blue });
  }
  if (nmL) gw.line(f, nmL, centred(nmL, 0), 0.07, 0.023, { col: blue });
  let top = Hn;
  if (o.number) {
    const b0 = Hn + 0.03;
    plate(0.3, 0.3, b0);
    const ln = fitLine(m, o.number, { face: FACE.sansBold, cap: 0.13, maxW: 0.24, minCap: 0.06 });
    if (ln) gw.line(f, ln, centred(ln, 0), b0 + (o.sub ? 0.1 : 0.085), 0.023, { col: blue });
    if (o.sub) {
      const s = fitLine(m, o.sub, { face: FACE.sans, cap: 0.035, maxW: 0.24, minCap: 0.02 });
      if (s) gw.line(f, s, centred(s, 0), b0 + 0.04, 0.023, { col: blue });
    }
    top = b0 + 0.3;
  }
  return top;
}

/**
 * Type F: the owner's plate, blue field with the arms and the flag, the business name below (street.md 3.4).
 */
export function drawPlateF(bw, gw, m, f, o) {
  const W = 0.6;
  const H = 0.42;
  const white = COLORS.plateText;
  const blue = COLORS.ownerBlue;
  const P = roundRect(W, H, 0.01);
  bw.frame(f).color(shade(white, 0.8)).info(MAT.ENAMEL);
  bw.prism(P, 0.012, 0.022, { front: false });
  bw.color(white);
  bw.prism(P, 0.022, 0.022, { sides: false });
  bw.color(blue);
  const fb = 0.15;
  bw.rect(-W / 2 + 0.02, W / 2 - 0.02, fb, H - 0.02, 0.0232);
  // arms: red shield with crossed anchors (two bars) and a gold sceptre
  const ax = -W / 2 + 0.07;
  const ay = H - 0.115;
  bw.color(COLORS.armsRed);
  bw.prism([[ax - 0.035, ay + 0.045], [ax - 0.035, ay - 0.01], [ax, ay - 0.045], [ax + 0.035, ay - 0.01], [ax + 0.035, ay + 0.045]].reverse(), 0.0234, 0.0234, { sides: false });
  bw.color(white);
  bw.prism([[ax - 0.025, ay + 0.03], [ax - 0.018, ay + 0.035], [ax + 0.025, ay - 0.025], [ax + 0.018, ay - 0.03]], 0.0236, 0.0236, { sides: false });
  bw.prism([[ax + 0.018, ay + 0.035], [ax + 0.025, ay + 0.03], [ax - 0.018, ay - 0.03], [ax - 0.025, ay - 0.025]], 0.0236, 0.0236, { sides: false });
  // the tricolour
  const fx = W / 2 - 0.12;
  const fy = H - 0.15;
  const bands = [COLORS.flagRed, COLORS.flagBlue, COLORS.flagWhite];
  for (let k = 0; k < 3; k++) {
    bw.color(bands[k]);
    bw.rect(fx, fx + 0.075, fy + k * 0.017, fy + (k + 1) * 0.017, 0.0234);
  }
  const cg = 0.025;
  const ln = fitLine(m, o.number || '', { face: FACE.sansBold, cap: 0.08, maxW: 0.3, minCap: 0.04 });
  if (ln && o.number) gw.line(f, ln, centred(ln, 0), H - 0.135, cg, { col: white });
  const l1 = fitLine(m, `${o.street.name}${o.street.type ? ' ' + o.street.type : ''}`, { face: FACE.sansBold, cap: 0.04, maxW: W - 0.08, minCap: 0.022 });
  if (l1) gw.line(f, l1, centred(l1, 0), fb + 0.055, cg, { col: white });
  const l2 = fitLine(m, o.street.latin, { face: FACE.sans, cap: 0.022, maxW: W - 0.08, minCap: 0.014 });
  if (l2) gw.line(f, l2, centred(l2, 0), fb + 0.02, cg, { col: white });
  if (o.business) {
    const lb = fitLine(m, o.business, { face: FACE.sansBold, cap: 0.035, maxW: W - 0.06, minCap: 0.02 });
    if (lb) gw.line(f, lb, centred(lb, 0), 0.055, cg, { col: blue });
  }
  return H;
}

/** Type E: a pre-revolutionary oval tin plate painted over in the wall colour (street.md 3.4). */
export function drawPlateE(bw, gw, m, f, o) {
  const P = ellipse(0, 0.12, 0.17, 0.12, 24);
  bw.frame(f).color(shade(o.wall, 0.85)).info(MAT.PAINT);
  bw.prism(P, 0, 0.012);
  bw.color(shade(o.wall, 0.7));
  bw.band(inset(P, 0.012), inset(P, 0.02), 0.0125);
  const l = fitLine(m, `№ ${o.number}`, { face: FACE.serifBold, cap: 0.075, maxW: 0.26, minCap: 0.04 });
  if (l) gw.line(f, l, centred(l, 0), 0.12 - l.cap / 2, 0.014, { col: shade(o.wall, 0.45) });
  return 0.24;
}

// ---------------------------------------------------------------------------------------------------------------
// Shop signs (street.md 4.2)

/**
 * A wall sign centred at frame a = 0 with its letters' cap line centred on frame height `yc`.
 * @param {Object} o `kind` ('letters' | 'panel' | 'fascia' | 'neon'), `line` (LineLayout), `col`, `side`,
 *   `lit` (light class), `halo` (bool), `depth`, `layers`, `standoff`, `board` (panel colour), `wall` (wall
 *   colour), `logo` ({shape: 'disc'|'square', col, icon?, letter?, fg})
 */
export function drawSign(bw, gw, m, f, yc, o) {
  const l = o.line;
  const base = yc - l.cap / 2;
  let a0 = -l.w / 2;
  const logo = o.logo;
  const ls = logo ? l.cap * 1.15 : 0;
  if (logo) a0 += (ls + l.cap * 0.35) / 2;
  const a1 = a0 + l.w;
  if (o.lit === LIT.NIGHT || o.kind === 'neon') {
    // The light on the wall, first: glyphs are blended in the order they are written.
    // (letters throw their own colour on the wall, much paler; dark ones with the lamps behind them a warm white)
    const own = o.kind === 'neon' || (o.kind !== 'panel' && !o.halo);
    const col = own ? o.col.map((v) => Math.round(v + (255 - v) * 0.45)) : hex('#FFE2BC');
    const left = logo ? a0 - ls - l.cap * 0.35 : a0;
    gw.glow(f, left + 0.1, a1 - 0.1, base + 0.05, base + l.cap - 0.05, 0.003, [col[0], col[1], col[2], o.halo ? 255 : 190]);
  }
  if (o.kind === 'panel') {
    const H = Math.min(0.62, l.cap + Math.max(0.16, l.cap * 0.7));
    const pad = Math.max(0.15, l.cap * 0.6);
    const left = (logo ? a0 - ls - l.cap * 0.35 : a0) - pad;
    bw.frame(f).color(shade(o.board, 0.75)).info(MAT.PAINT);
    bw.box(left, a1 + pad, yc - H / 2, yc + H / 2, 0, 0.03, 1 | 4 | 8 | 16 | 32);
    bw.color(o.trim || shade(o.board, 1.6));
    bw.band(
      [[left + 0.025, yc - H / 2 + 0.025], [a1 + pad - 0.025, yc - H / 2 + 0.025], [a1 + pad - 0.025, yc + H / 2 - 0.025], [left + 0.025, yc + H / 2 - 0.025]],
      [[left + 0.035, yc - H / 2 + 0.035], [a1 + pad - 0.035, yc - H / 2 + 0.035], [a1 + pad - 0.035, yc + H / 2 - 0.035], [left + 0.035, yc + H / 2 - 0.035]],
      0.0312,
    );
    gw.line(f, l, a0, base, 0.033, { col: o.col, lit: o.lit });
  } else if (o.kind === 'fascia') {
    const H = Math.min(0.62, l.cap * 2);
    const pad = Math.max(0.2, l.cap * 0.8);
    bw.frame(f).color(shade(o.wall, 0.88)).info(MAT.PAINT);
    bw.rect(a0 - pad, a1 + pad, yc - H / 2, yc + H / 2, 0.003);
    bw.color(shade(o.wall, 1.12));
    bw.band(
      [[a0 - pad, yc - H / 2], [a1 + pad, yc - H / 2], [a1 + pad, yc + H / 2], [a0 - pad, yc + H / 2]],
      [[a0 - pad + 0.03, yc - H / 2 + 0.03], [a1 + pad - 0.03, yc - H / 2 + 0.03], [a1 + pad - 0.03, yc + H / 2 - 0.03], [a0 - pad + 0.03, yc + H / 2 - 0.03]],
      0.0045,
    );
    gw.line(f, l, a0, base, 0.006, { col: o.col });
  } else if (o.kind === 'neon') {
    bw.frame(f).color(COLORS.ironBlack).info(MAT.STEEL);
    bw.box(a0 - 0.05, a1 + 0.05, base + l.cap * 0.15, base + l.cap * 0.2, 0.01, 0.03, 61);
    bw.box(a0 - 0.05, a1 + 0.05, base + l.cap * 0.75, base + l.cap * 0.8, 0.01, 0.03, 61);
    gw.line(f, l, a0, base, 0.045, { col: o.col, mode: MODE.TUBE, lit: LIT.NEON, bias: 0 });
  } else {
    // separate volumetric letters on two thin rails painted in the wall colour
    const so = o.standoff || 0;
    if (so > 0.005) {
      bw.frame(f).color(o.wall).info(MAT.PAINT);
      for (const k of [0.3, 0.7]) bw.box(a0 + 0.05, a1 - 0.05, base + l.cap * k - 0.01, base + l.cap * k + 0.01, 0, so, 61);
    }
    const depth = o.depth || 0.05;
    // the light behind the letters goes in before them: glyphs write no depth, written later it would veil the faces
    if (o.halo) gw.line(f, l, a0, base, 0.004, { col: hex('#FFE6C4'), mode: MODE.HALO, lit: LIT.HALO, bias: 40 });
    gw.line(f, l, a0, base, so + depth, { col: o.col, lit: o.halo ? LIT.NONE : o.lit, layers: o.layers || 4, depth, side: o.side });
  }
  if (logo) {
    const la = a0 - l.cap * 0.35 - ls / 2;
    const lb = yc;
    const c0 = o.kind === 'panel' ? 0.03 : 0.02;
    bw.frame(f).color(logo.col).info(MAT.PLASTIC, o.lit === LIT.NIGHT ? LIT.NIGHT : 0);
    if (logo.shape === 'disc') bw.puck(la, lb, c0, c0 + 0.04, ls / 2, 16);
    else bw.box(la - ls / 2, la + ls / 2, lb - ls / 2, lb + ls / 2, c0, c0 + 0.04);
    const st = { col: logo.fg, lit: o.lit };
    if (logo.icon && m.icons[logo.icon]) {
      const ic = m.icons[logo.icon];
      const s = (ls * 0.62) / Math.max(1, ic.adv);
      gw.icon(f, ic.cell, la - (ic.adv * s) / 2, lb - s * 0.5, c0 + 0.042, s, st);
    } else if (logo.letter) {
      const ll = layout(m, logo.letter, { face: FACE.sansBold, cap: ls * 0.5 });
      gw.line(f, ll, la - ll.w / 2, lb - ll.cap / 2, c0 + 0.042, st);
    }
  }
}

/**
 * A bracket (console) sign hanging at right angles to the wall (street.md 4.2). Frame origin: where the bracket
 * meets the wall, at the height of the panel's centre.
 * @param {Object} o `shape` ('disc'|'square'|'shield'|'cross'), `size`, `col` (panel), `fg`, `text`, `icon`, `lit`
 */
export function drawBracket(bw, gw, m, f, o) {
  const size = o.size || 0.6;
  const out = 0.22 + size / 2; // panel centre from the wall
  const top = size / 2 + 0.12;
  bw.frame(f).color(COLORS.ironBlack).info(MAT.STEEL);
  bw.box(-0.05, 0.05, top - 0.14, top + 0.06, 0, 0.02, 61);
  bw.tube([0, top, 0.01], [0, top, out + size / 2 + 0.04], 0.015, 6);
  bw.tube([0, top - 0.12, 0.01], [0, top, out - size * 0.1], 0.01, 5);
  bw.tube([0, top, out - size * 0.3], [0, size / 2, out - size * 0.3], 0.006, 4);
  bw.tube([0, top, out + size * 0.3], [0, size / 2, out + size * 0.3], 0.006, 4);
  // the panel in the plane at right angles to the wall (r' = n): two faces
  const pf = f.sub(0, 0, out, Math.PI / 2);
  const th = 0.04;
  if (o.shape === 'cross') {
    const s = size;
    const w = s / 3;
    bw.frame(pf).color(o.col).info(MAT.PLASTIC, LIT.ALWAYS);
    bw.box(-w / 2, w / 2, -s / 2, s / 2, -0.05, 0.05, 63);
    bw.box(-s / 2, -w / 2, -w / 2, w / 2, -0.05, 0.05, 63 & ~8);
    bw.box(w / 2, s / 2, -w / 2, w / 2, -0.05, 0.05, 63 & ~4);
    return;
  }
  let pts;
  if (o.shape === 'disc') pts = ellipse(0, 0, size / 2, size / 2, 24);
  else if (o.shape === 'shield') pts = [[-size / 2, size / 2], [-size / 2, -size * 0.1], [0, -size / 2], [size / 2, -size * 0.1], [size / 2, size / 2]].reverse();
  else pts = roundRect(size, size, 0.03, -size / 2);
  bw.frame(pf).color(shade(o.col, 0.8)).info(MAT.PAINT, o.lit === LIT.NIGHT ? LIT.NIGHT : 0);
  bw.prism(pts, -th, th, { back: true });
  bw.color(o.col);
  bw.prism(pts, th, th, { sides: false });
  const back = pf.sub(0, 0, 0, Math.PI);
  bw.frame(back).prism(pts, th, th, { sides: false });
  for (const fr of [pf, back]) {
    const st = { col: o.fg, lit: o.lit === LIT.NIGHT ? LIT.NIGHT : 0 };
    if (o.icon && m.icons[o.icon]) {
      const ic = m.icons[o.icon];
      const s = (size * 0.58) / Math.max(1, ic.adv);
      gw.icon(fr, ic.cell, -(ic.adv * s) / 2, -s * 0.5, th + 0.003, s, st);
    } else if (o.text) {
      const l = fitLine(m, o.text, { face: FACE.sansBold, cap: size * 0.22, maxW: size * 0.8, minCap: size * 0.08 });
      if (l) gw.line(fr, l, -l.w / 2, -l.cap / 2, th + 0.003, st);
    }
  }
}

/**
 * A straight-drop awning over one opening (street.md 4.4), open (summer days) and rolled up (night, winter): both
 * are built, the material shows one. Frame origin: middle of the opening on the wall; `top` the height of the
 * fixing, `w` the width, `proj` the projection, `slope` radians, `col`.
 */
export function drawAwning(bw, gw, m, f, o) {
  const hw = o.w / 2;
  const top = o.top;
  const drop = o.proj * Math.tan(o.slope);
  const val = 0.2;
  const yb = top - drop;
  const col = o.col;
  // open
  bw.frame(f).color(col).info(MAT.FABRIC, 0, 0, VIS.AWNING_OPEN);
  const ny = Math.cos(o.slope);
  const nz = Math.sin(o.slope);
  const v0 = bw.v(-hw, top, 0.05, 0, ny, nz);
  const v1 = bw.v(hw, top, 0.05, 0, ny, nz);
  const v2 = bw.v(hw, yb, o.proj, 0, ny, nz);
  const v3 = bw.v(-hw, yb, o.proj, 0, ny, nz);
  bw.q(v3, v2, v1, v0);
  // valance with a scalloped or straight edge
  const teeth = o.scallop ? Math.max(3, Math.round(o.w / 0.25)) : 0;
  bw.color(shade(col, 0.92));
  {
    const a = bw.v(-hw, yb, o.proj, 0, 0, 1);
    const b = bw.v(hw, yb, o.proj, 0, 0, 1);
    const c = bw.v(hw, yb - val, o.proj, 0, 0, 1);
    const d = bw.v(-hw, yb - val, o.proj, 0, 0, 1);
    bw.q(d, c, b, a);
    if (teeth) {
      for (let k = 0; k < teeth; k++) {
        const x0 = -hw + (o.w * k) / teeth;
        const x1 = -hw + (o.w * (k + 1)) / teeth;
        const p = bw.v(x0, yb - val, o.proj, 0, 0, 1);
        const q = bw.v(x1, yb - val, o.proj, 0, 0, 1);
        const r = bw.v((x0 + x1) / 2, yb - val - 0.06, o.proj, 0, 0, 1);
        bw.tri(p, r, q);
      }
    }
  }
  bw.color(COLORS.ironBlack).info(MAT.STEEL, 0, 0, VIS.AWNING_OPEN);
  bw.tube([-hw + 0.05, top - 0.55, 0.02], [-hw + 0.05, yb, o.proj - 0.02], 0.012, 4);
  bw.tube([hw - 0.05, top - 0.55, 0.02], [hw - 0.05, yb, o.proj - 0.02], 0.012, 4);
  bw.color(shade(col, 0.6)).info(MAT.STEEL);
  bw.box(-hw - 0.03, hw + 0.03, top - 0.06, top + 0.08, 0, 0.13, 61);
  // rolled up
  bw.color(col).info(MAT.FABRIC, 0, 0, VIS.AWNING_SHUT);
  bw.tube([-hw, top - 0.12, 0.08], [hw, top - 0.12, 0.08], 0.06, 8, false);
  if (o.text) {
    const l = fitLine(m, o.text, { face: FACE.sansBold, cap: 0.1, maxW: o.w - 0.2, minCap: 0.06 });
    if (l) gw.line(f, l, -l.w / 2, yb - val / 2 - l.cap / 2, o.proj + 0.004, { col: o.fg, vis: VIS.AWNING_OPEN });
  }
}

/**
 * A flag bracket at 45° with, when `flag` is set, the national tricolour on its 2 m staff (street.md 5.4).
 * Frame origin: the socket on the wall. `vis`: VIS.HOLIDAY (only on holidays) or VIS.ALWAYS.
 */
export function drawFlag(bw, f, o) {
  bw.frame(f).color(COLORS.ironBlack).info(MAT.STEEL);
  bw.box(-0.06, 0.06, -0.12, 0.12, 0, 0.015, 61);
  bw.tube([0, 0, 0.01], [0, 0.11, 0.12], 0.025, 6, true);
  if (!o.flag) return;
  const k = Math.SQRT1_2;
  const L = 2.0;
  const vis = o.vis === undefined ? VIS.HOLIDAY : o.vis;
  bw.color(hex('#D8D4C8')).info(MAT.PAINT, 0, 0, vis);
  bw.tube([0, 0, 0.01], [0, L * k, L * k], 0.016, 6, true);
  // cloth: hoist along the staff from its tip, fly hanging down and a little out
  const hoist = 0.9;
  const fly = 1.35;
  const fd = [0, -0.94, 0.34];
  const tip = [0, (L - 0.05) * k, (L - 0.05) * k];
  const sd = [0, -k, -k];
  const nu = 6;
  const nv = 3;
  const bands = [COLORS.flagWhite, COLORS.flagBlue, COLORS.flagRed];
  for (let band = 0; band < 3; band++) {
    bw.color(bands[band]).info(MAT.FABRIC, 0, 0, vis);
    const rows = [];
    for (let j = 0; j <= nv; j++) {
      const s = ((band + j / nv) / 3) * hoist;
      const row = [];
      for (let i = 0; i <= nu; i++) {
        const t = (i / nu) * fly;
        bw.wave(255 * (i / nu));
        row.push(bw.v(0, tip[1] + sd[1] * s + fd[1] * t, tip[2] + sd[2] * s + fd[2] * t, 1, 0, 0));
      }
      rows.push(row);
    }
    for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) bw.q(rows[j][i], rows[j + 1][i], rows[j + 1][i + 1], rows[j][i + 1]);
  }
}

/**
 * A memorial plaque or a heritage board (street.md 5.1, 5.2). Frame origin: centre of the slab on the wall.
 * @param {Object} o `W`, `H`, `mat` ('granite'|'red'|'marble'|'gabbro'|'bronze'|'iron'|'graphite'), `lines`
 *   [{text, cap, face}], `portrait`, `shelf`, `qr`
 */
export function drawPlaque(bw, gw, m, f, o) {
  const MATS = {
    granite: [hex('#8E8C88'), MAT.STONE, COLORS.gilt, MODE.ENGRAVED],
    red: [hex('#7C4A40'), MAT.STONE, COLORS.gilt, MODE.ENGRAVED],
    marble: [COLORS.marble, MAT.MARBLE, hex('#2E2B28'), MODE.ENGRAVED],
    marbleGilt: [COLORS.marble, MAT.MARBLE, hex('#B08A3A'), MODE.ENGRAVED],
    gabbro: [hex('#2A2B2D'), MAT.STONE, COLORS.gilt, MODE.ENGRAVED],
    bronze: [COLORS.bronze, MAT.BRONZE, hex('#B79A62'), MODE.FILL],
    iron: [hex('#202224'), MAT.STEEL, hex('#E8E6E0'), MODE.FILL],
    graphite: [COLORS.graphite, MAT.STEEL, hex('#EDEBE6'), MODE.FILL],
  };
  const [col, mat, ink, mode] = MATS[o.mat] || MATS.granite;
  const W = o.W;
  const H = o.H;
  const th = o.mat === 'graphite' ? 0.012 : 0.05;
  const so = 0.01;
  bw.frame(f).color(shade(col, 0.85)).info(mat);
  bw.box(-W / 2, W / 2, -H / 2, H / 2, so, so + th, 61);
  bw.color(col);
  bw.rect(-W / 2, W / 2, -H / 2, H / 2, so + th + 0.0005);
  if (o.mat === 'iron') {
    bw.color(shade(col, 1.6));
    bw.band(
      [[-W / 2, -H / 2], [W / 2, -H / 2], [W / 2, H / 2], [-W / 2, H / 2]],
      [[-W / 2 + 0.03, -H / 2 + 0.03], [W / 2 - 0.03, -H / 2 + 0.03], [W / 2 - 0.03, H / 2 - 0.03], [-W / 2 + 0.03, H / 2 - 0.03]],
      so + th + 0.002,
    );
  }
  const cf = so + th + 0.002;
  // bolts
  bw.color(o.mat === 'graphite' ? COLORS.steel : COLORS.bronzeLight).info(MAT.BRONZE);
  for (const [sa, sb] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) bw.puck(sa * (W / 2 - 0.03), sb * (H / 2 - 0.03), cf - 0.001, cf + 0.006, 0.011, 6);
  let left = -W / 2 + 0.06;
  let right = W / 2 - 0.06;
  let top = H / 2 - 0.06;
  if (o.portrait) {
    const ic = m.icons.profile;
    const s = Math.min(0.3, H - 0.14);
    const relief = o.mat === 'bronze' ? COLORS.bronzeLight : o.mat === 'marble' ? shade(col, 0.93) : hex('#4F4A40');
    bw.color(relief).info(o.mat === 'marble' ? MAT.MARBLE : MAT.BRONZE);
    if (W > H * 1.2) {
      bw.puck(left + s / 2, 0, cf, cf + 0.012, s / 2, 20);
      gw.icon(f, ic.cell, left + s / 2 - s * 0.36, -s * 0.36, cf + 0.014, s * 0.72, { col: shade(relief, 0.7) });
      left += s + 0.04;
    } else {
      bw.puck(0, top - s / 2, cf, cf + 0.012, s / 2, 20);
      gw.icon(f, ic.cell, -s * 0.36, top - s / 2 - s * 0.36, cf + 0.014, s * 0.72, { col: shade(relief, 0.7) });
      top -= s + 0.04;
    }
  }
  const lines = [];
  for (const ln of o.lines || []) {
    const l = fitLine(m, ln.text, { face: ln.face === undefined ? FACE.serif : ln.face, cap: ln.cap || 0.04, maxW: right - left, minCap: 0.018, minSx: 0.75 });
    if (l) lines.push(l);
  }
  const gap = (l) => l.cap * 0.75;
  let total = 0;
  lines.forEach((l, i) => (total += l.cap + (i ? gap(l) : 0)));
  let y = Math.min(top, (top + (-H / 2 + 0.06)) / 2 + total / 2);
  const ac = (left + right) / 2;
  for (const l of lines) {
    y -= l.cap;
    gw.line(f, l, ac - l.w / 2, y, cf + 0.0015, { col: ink, mode });
    y -= gap(l);
  }
  if (o.qr) {
    bw.color(hex('#F2F2F2')).info(MAT.ENAMEL);
    bw.rect(W / 2 - 0.12, W / 2 - 0.03, -H / 2 + 0.03, -H / 2 + 0.12, cf);
    bw.color(hex('#111111'));
    const q = 0.09 / 7;
    for (let i = 0; i < 7; i++) for (let j = 0; j < 7; j++) if ((i * 7 + j * 3 + i * j) % 3 === 0 || ((i < 2 || i > 4) && (j < 2 || j > 4))) bw.rect(W / 2 - 0.12 + i * q, W / 2 - 0.12 + (i + 1) * q, -H / 2 + 0.03 + j * q, -H / 2 + 0.03 + (j + 1) * q, cf + 0.0006);
  }
  if (o.shelf) {
    bw.color(COLORS.bronzeLight).info(MAT.BRONZE);
    bw.box(-0.15, 0.15, -H / 2 - 0.08, -H / 2 - 0.055, 0, 0.14, 61);
    bw.box(-0.02, 0.02, -H / 2 - 0.16, -H / 2 - 0.055, 0, 0.03, 61);
    if (o.flowers) {
      bw.color(hex('#B0141E')).info(MAT.FABRIC);
      bw.box(-0.06, 0.08, -H / 2 - 0.055, -H / 2 - 0.035, 0.03, 0.12, 61);
      bw.color(hex('#2F5A2A'));
      bw.box(-0.11, -0.06, -H / 2 - 0.055, -H / 2 - 0.045, 0.04, 0.1, 61);
    }
  }
}

/**
 * The blue wartime inscription and the marble plaque under it (street.md 5.3). Frame origin: left end of the
 * painted rectangle on the wall, at its lower edge.
 */
export function drawBlockade(bw, gw, m, f) {
  const W = 1.75;
  const H = 0.95;
  bw.frame(f).color(COLORS.blockade).info(MAT.PAINT);
  bw.rect(0, W, 0, H, 0.003);
  const ink = { col: COLORS.blockadeText, bias: 4 };
  const lines = [
    [layout(m, 'Граждане!', { face: FACE.script, cap: 0.11 }), 0.07],
    [layout(m, 'ПРИ АРТОБСТРЕЛЕ', { face: FACE.condBold, cap: 0.11 }), 0.07],
    [layout(m, 'ЭТА СТОРОНА УЛИЦЫ', { face: FACE.condBold, cap: 0.11 }), 0.07],
    [layout(m, 'НАИБОЛЕЕ ОПАСНА', { face: FACE.condBold, cap: 0.11 }), 0.07],
  ];
  let y = H - 0.08;
  for (const [l, x] of lines) {
    y -= 0.11;
    gw.line(f, l, x, y, 0.005, ink);
    y -= 0.08;
  }
  // the marble plaque under it, and the shelf for flowers
  const pf = f.sub(W / 2, -0.33, 0);
  drawPlaque(bw, gw, m, pf, {
    W: 0.8,
    H: 0.45,
    mat: 'marbleGilt',
    lines: [
      { text: 'В ПАМЯТЬ О ГЕРОИЗМЕ И МУЖЕСТВЕ', cap: 0.024 },
      { text: 'ЛЕНИНГРАДЦЕВ В ДНИ 900-ДНЕВНОЙ', cap: 0.024 },
      { text: 'БЛОКАДЫ ГОРОДА', cap: 0.024 },
      { text: 'СОХРАНЕНА ЭТА НАДПИСЬ', cap: 0.024 },
    ],
    shelf: true,
    flowers: true,
  });
}

/**
 * The metro sign: a blue illuminated box with the white letter on both faces (street.md 10.5), on a pole or on
 * the wall. Frame origin: the foot of the pole on the pavement, or the wall point under the box.
 */
export function drawMetro(bw, gw, m, f, o) {
  const s = o.size || 0.9;
  const y = o.y;
  const ic = m.icons.metro;
  const st = { col: hex('#FFFFFF'), lit: LIT.ALWAYS };
  if (o.look === 'letter') {
    // Moscow (docs/style-msk/street.md 10.1): a red letter by itself, on a tall grey leg or on the wall
    const red = { col: COLORS.metroRed, lit: LIT.ALWAYS, bias: 8 };
    const sz = s / ic.adv;
    if (o.pole) {
      bw.frame(f).color(hex('#8E9296')).info(MAT.STEEL);
      bw.tube([0, 0, 0], [0, y - s / 2 + 0.06, 0], 0.07, 8);
    }
    for (const ang of o.pole ? [0, Math.PI] : [0]) {
      const ff = o.pole ? f.sub(0, 0, 0, ang) : f;
      for (const c of o.pole ? [0.02, 0.045, 0.07] : [0.06, 0.1, 0.14]) gw.icon(ff, ic.cell, -s / 2, y - sz * 0.5, c, sz, red);
    }
    return;
  }
  if (o.pole) {
    bw.frame(f).color(hex('#4A4D52')).info(MAT.STEEL);
    bw.tube([0, 0, 0], [0, y - s / 2, 0], 0.06, 8);
    bw.color(COLORS.metro).info(MAT.PLASTIC, LIT.ALWAYS);
    bw.box(-s / 2, s / 2, y - s / 2, y + s / 2, -0.12, 0.12, 63);
    for (const ang of [0, Math.PI]) {
      const ff = f.sub(0, 0, 0, ang);
      const sz = (s * 0.62) / ic.adv;
      gw.icon(ff, ic.cell, -(ic.adv * sz) / 2, y - sz * 0.5, 0.123, sz, st);
    }
    if (o.name) {
      const l = fitLine(m, o.name.toUpperCase(), { face: FACE.sansBold, cap: 0.07, maxW: 1.1, minCap: 0.035 });
      const W = Math.max(s, (l ? l.w : 0.6) + 0.1);
      bw.color(hex('#F4F4F0')).info(MAT.PLASTIC, LIT.ALWAYS);
      bw.box(-W / 2, W / 2, y - s / 2 - 0.22, y - s / 2 - 0.04, -0.03, 0.03, 63);
      if (l) {
        for (const ang of [0, Math.PI]) {
          const ff = f.sub(0, 0, 0, ang);
          gw.line(ff, l, -l.w / 2, y - s / 2 - 0.13 - l.cap / 2, 0.032, { col: COLORS.metro, lit: LIT.ALWAYS });
        }
      }
    }
  } else {
    bw.frame(f).color(COLORS.metro).info(MAT.PLASTIC, LIT.ALWAYS);
    bw.box(-s / 2, s / 2, y - s / 2, y + s / 2, 0, 0.16, 61);
    const sz = (s * 0.62) / ic.adv;
    gw.icon(f, ic.cell, -(ic.adv * sz) / 2, y - sz * 0.5, 0.163, sz, st);
  }
}

/** A small plate over a staircase door in a yard: `ПАРАДНАЯ / № 3` (street.md 3.4, "stair plate"). */
export function drawStairPlate(bw, gw, m, f, o) {
  const bg = o.inverse ? COLORS.districtBlue : COLORS.districtWhite;
  const fg = o.inverse ? COLORS.districtWhite : COLORS.districtBlue;
  const P = roundRect(0.3, 0.2, 0.01);
  bw.frame(f).color(shade(bg, 0.8)).info(MAT.PLASTIC);
  bw.prism(P, 0.005, 0.012, { front: false });
  bw.color(bg);
  bw.prism(P, 0.012, 0.012, { sides: false });
  const a = layout(m, (o.word || 'Парадная').toUpperCase(), { face: FACE.sansBold, cap: 0.034 });
  const b = layout(m, `№ ${o.n}`, { face: FACE.sansBold, cap: 0.055 });
  gw.line(f, a, -a.w / 2, 0.125, 0.014, { col: fg });
  gw.line(f, b, -b.w / 2, 0.04, 0.014, { col: fg });
}

/** The intercom panel beside a door: a steel plate with a dark keypad (street.md 5.4). Origin: its centre. */
export function drawIntercom(bw, f) {
  bw.frame(f).color(hex('#A8ACAF')).info(MAT.STEEL);
  bw.box(-0.06, 0.06, -0.125, 0.125, 0, 0.025, 61);
  bw.color(hex('#202224'));
  bw.rect(-0.04, 0.04, -0.08, 0.02, 0.0255);
  bw.color(hex('#3A6EA8')).info(MAT.GLASS, LIT.ALWAYS);
  bw.rect(-0.035, 0.035, 0.04, 0.09, 0.0255);
}

/** House number painted on the end of a panel block, 1.0–1.5 m high (street.md 3.4, "panel number"). */
export function drawPanelNumber(gw, m, f, o) {
  const l = layout(m, o.text, { face: FACE.condBold, cap: o.cap });
  gw.line(f, l, -l.w / 2, 0, 0.004, { col: o.col });
}

/**
 * A small enamel service plate (street.md 10.14): the hydrant sign `ПГ` with its distances, the yellow gas mark.
 * Frame origin: bottom centre. `lines`: [{text, cap, face?}] from the top.
 */
export function drawServicePlate(bw, gw, m, f, o) {
  const P = roundRect(o.w, o.h, 0.008);
  bw.frame(f).color(shade(o.bg, 0.8)).info(MAT.ENAMEL);
  bw.prism(P, 0.004, 0.01, { front: false });
  bw.color(o.bg);
  bw.prism(P, 0.01, 0.01, { sides: false });
  const total = o.lines.reduce((s, ln, i) => s + ln.cap + (i ? ln.cap * 0.6 : 0), 0);
  let y = o.h / 2 + total / 2;
  o.lines.forEach((ln, i) => {
    if (i) y -= ln.cap * 0.6;
    y -= ln.cap;
    const l = fitLine(m, ln.text, { face: ln.face === undefined ? FACE.sansBold : ln.face, cap: ln.cap, maxW: o.w - 0.03, minCap: ln.cap * 0.5 });
    if (l) gw.line(f, l, -l.w / 2, y, 0.012, { col: o.fg });
  });
}
