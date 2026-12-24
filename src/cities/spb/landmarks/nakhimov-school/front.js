/**
 * The front of the Nakhimov School as data: axes of windows, piers and the mouldings that run round the house. Every
 * function draws in the frame of one wall: x along it (left to right seen from outside), +z out of it. Pure, worker-safe.
 */

/**
 * Heights above the pavement (metres), from the panoramas: the plinth, the string over the ground floor, the belt that
 * parts grey from blue, the main cornice under the attic storey, the cornice of the attic.
 */
export const Y = {
  plinth: 1.55, string: 5.24, g0: 2.45, g1: 4.65, p0: 5.62, p1: 6.28, b0: 6.58, b1: 8.9, belt: 9.22, beltTop: 9.72,
  c0: 10.8, c1: 13.25, q0: 13.78, q1: 14.58, d0: 14.98, d1: 17.38, corn: 18.1, cornTop: 18.88, e0: 19.75, e1: 21.55,
  att: 22.0, top: 22.6,
};

/** Profiles of the four mouldings, `[out, up]`; the last points are the tin on top. */
export const PROFILE = {
  string: { near: [[0, 0], [0.05, 0.02], [0.05, 0.08], [0.1, 0.11], [0.1, 0.17], [0, 0.2]], mid: [[0, 0], [0.1, 0.04], [0.1, 0.17], [0, 0.2]], tin: [[0.1, 0.17], [0.115, 0.17], [0.115, 0.19], [0, 0.22]] },
  belt: { near: [[0, 0], [0.05, 0], [0.05, 0.1], [0.13, 0.18], [0.3, 0.22], [0.3, 0.36], [0.36, 0.42], [0.36, 0.46], [0, 0.48]], mid: [[0, 0], [0.13, 0.18], [0.35, 0.24], [0.36, 0.46], [0, 0.48]], tin: [[0.36, 0.46], [0.38, 0.46], [0.38, 0.49], [0, 0.55]] },
  corn: { near: [[0, 0], [0.06, 0], [0.06, 0.12], [0.18, 0.22], [0.24, 0.27], [0.56, 0.3], [0.56, 0.5], [0.62, 0.56], [0.68, 0.68], [0.68, 0.74], [0, 0.76]], mid: [[0, 0], [0.2, 0.24], [0.56, 0.3], [0.68, 0.74], [0, 0.76]], tin: [[0.68, 0.74], [0.71, 0.74], [0.71, 0.78], [0, 0.88]] },
  att: { near: [[0, 0], [0.06, 0.02], [0.06, 0.14], [0.16, 0.22], [0.38, 0.26], [0.38, 0.42], [0.46, 0.54], [0.46, 0.58], [-0.2, 0.6]], mid: [[0, 0], [0.16, 0.2], [0.38, 0.26], [0.46, 0.58], [-0.2, 0.6]], tin: [[0.46, 0.58], [0.49, 0.58], [0.49, 0.62], [-0.3, 0.72]] },
};

/** One of the four mouldings along a plan path, with the tin strip on it. */
export function moulding(g, m, kind, path, closed = false) {
  const P = PROFILE[kind], y = kind === 'string' ? Y.string : kind === 'belt' ? Y.belt : kind === 'corn' ? Y.corn : Y.att;
  if (g.far) {
    if (kind === 'string') return;
    g.mat(m.white).sweep({ path, closed, y, profile: [[0, 0], P.mid[P.mid.length - 2], P.mid[P.mid.length - 1]], caps: false });
    return;
  }
  g.mat(m.white).sweep({ path, closed, y, profile: g.near ? P.near : P.mid, caps: false });
  g.mat(m.tin).sweep({ path, closed, y, profile: g.near ? P.tin : [P.tin[0], P.tin[3]], caps: false });
}

/** A flat rectangle on the plane `z`. */
export const rect = (g, x0, x1, y0, y1, z) => g.quad([x0, y0, z], [x1, y0, z], [x1, y1, z], [x0, y1, z]);

/** A slab on the wall with holes in it: its face at `z`, the sides of it and of the holes back to the wall. */
function slab(g, x, w, y0, y1, z, holes) {
  g.wallOpenings({ x0: x - w / 2, y0, w, h: y1 - y0, z, holes, depth: g.near ? z : 0 });
  if (!g.near) return;
  g.quad([x - w / 2, y0, 0], [x - w / 2, y0, z], [x - w / 2, y1, z], [x - w / 2, y1, 0]);
  g.quad([x + w / 2, y0, z], [x + w / 2, y0, 0], [x + w / 2, y1, 0], [x + w / 2, y1, z]);
  g.quad([x - w / 2, y1, z], [x + w / 2, y1, z], [x + w / 2, y1, 0], [x - w / 2, y1, 0]);
}

/** An arched hood over a window: `w` between its ends, `rise` high, `d` out; white under the arch, tin on it. */
function hood(g, m, x, y, w, rise, d = 0.2) {
  const n = g.near ? 8 : 4, pts = [];
  for (let i = 0; i <= n; i++) {
    const t = (i / n) * 2 - 1;
    pts.push([x + (w / 2) * t, y + rise * (1 - t * t)]);
  }
  g.mat(m.white).face([[pts[0][0], y - 0.12, 0.07], [pts[n][0], y - 0.12, 0.07], ...pts.slice().reverse().map((p) => [p[0], p[1], 0.07])], { concave: true });
  if (g.near) {
    const e = 0.2, path = [[pts[0][0] - e, y], ...pts, [pts[n][0] + e, y]];
    g.sweepV({ path, profile: [[0, 0], [d * 0.5, 0.02], [d, 0.07], [d, 0.14], [0, 0.15]], caps: true });
    g.mat(m.tin).sweepV({ path, profile: [[d, 0.14], [d + 0.015, 0.14], [d + 0.015, 0.17], [0, 0.19]], caps: false });
  } else {
    g.mat(m.tin);
    for (let i = 0; i < n; i++) g.quad([pts[i][0], pts[i][1], d], [pts[i + 1][0], pts[i + 1][1], d], [pts[i + 1][0], pts[i + 1][1] + 0.16, 0], [pts[i][0], pts[i][1] + 0.16, 0]);
  }
}

const SEG = 0.38;

/** The holes of one axis in the grey and in the blue wall. `a` is described at `axis`. */
export function holesOf(a) {
  const grey = [], blue = [], w = a.w, gw = a.gw || w;
  if (a.g === 'flat') grey.push({ x: a.x, y: 2.7, w: gw, h: 2.15 });
  else if (a.g === 'arch') grey.push({ x: a.x, y: Y.g0, w: gw, h: Y.g1 - Y.g0, head: 'segment', rise: 0.3 });
  else if (a.g === 'big') grey.push({ x: a.x, y: 1.78, w: gw, h: 3.0, head: 'round' });
  else if (a.g === 'slits') for (const s of [-1, 1]) grey.push({ x: a.x + s * 0.56, y: 2.4, w: 0.42, h: 2.4 });
  if (a.b === 'arch') grey.push({ x: a.x, y: Y.b0, w, h: Y.b1 - Y.b0, head: 'segment', rise: a.rise || SEG });
  else if (a.b === 'flat') grey.push({ x: a.x, y: 6.75, w, h: 1.95 });
  if (a.u) {
    if (!a.no3) blue.push({ x: a.x, y: Y.c0, w, h: Y.c1 - Y.c0 });
    blue.push({ x: a.x, y: Y.d0, w, h: Y.d1 - Y.d0 });
  }
  if (a.e === 'square') blue.push({ x: a.x, y: 19.95, w: 1.05, h: 1.15 });
  else if (a.e === 'rect') blue.push({ x: a.x, y: 19.7, w: a.ew || 0.92, h: 1.95 });
  else if (a.e === 'high') blue.push({ x: a.x, y: 19.0, w: a.ew || w, h: 2.4 });
  return { grey, blue };
}

/**
 * One axis of windows from the plinth to the attic, at x = 0:
 * `w` width of the windows of the second to fourth storeys, `gw` of the ground floor;
 * `g` ground floor: `flat | arch | big | slits`; `b` second storey: `arch | flat`; `u` third and fourth: `strip` (one white
 * band with blue fields between the windows), `frame` (eared frames with curved hoods), `thin`, `plain`; `hood`: `curve | crest`;
 * `e` attic: `square | rect | high | oval`; `p` panel under the second storey: `disc | bar | relief`; `no3`: no third-storey window.
 */
export function axis(g, m, a) {
  const { w } = a, near = g.near, gw = a.gw || w;
  const pane = (o) => g.window({ reveal: 0.24, frame: 0.075, frameMat: m.frame, glassMat: m.pane, lit: 0.4, sill: false, trimMat: m.white, ...o, x: o.x || 0 });
  g.mat(m.grey);
  // ground floor
  if (a.g === 'flat') pane({ y: 2.7, w: gw, h: 2.15, bars: [2, 4], sill: { h: 0.07, proj: 0.08 } });
  else if (a.g === 'arch') pane({ y: Y.g0, w: gw, h: Y.g1 - Y.g0, head: 'segment', rise: 0.3, bars: [3, 4], surround: { type: 'band', w: 0.12, proj: 0.04 } });
  else if (a.g === 'big') {
    pane({ y: 1.78, w: gw, h: 3.0, head: 'round', bars: [4, 5], lit: 0.8, surround: near ? { type: 'band', w: 0.16, proj: 0.06 } : { type: 'band', w: 0.16 } });
    g.mat(m.white).box({ w: 0.34, h: 0.62, d: 0.16, y: 4.62, z: 0.08, open: 'kt' });
  } else if (a.g === 'slits') for (const s of [-1, 1]) {
    pane({ x: s * 0.56, y: 2.4, w: 0.42, h: 2.4, bars: [1, 5], frame: 0.05 });
    g.mat(m.white).box({ w: 0.2, h: 2.4, d: 0.05, x: s * 0.56 - 0.33, y: 2.4, z: 0.025, open: 'k' });
  }
  // second storey
  if (a.b === 'arch') {
    pane({ y: Y.b0, w, h: Y.b1 - Y.b0, head: 'segment', rise: a.rise || SEG, bars: [w > 1.8 ? 5 : 4, 4], surround: { type: 'band', w: 0.13, proj: 0.05 } });
    g.mat(m.white);
    if (near) {
      g.box({ w: w + 0.34, h: 0.08, d: 0.12, y: Y.b0 - 0.08, z: 0.06, open: 'k' });
      g.box({ w: 0.36, h: 0.32, d: 0.16, y: Y.b1 - 0.02, z: 0.08, open: 'kt' });
      for (const s of [-1, 1]) g.box({ w: 0.1, h: 0.3, d: 0.1, x: s * (w / 2 + 0.16), y: Y.b1 - 0.02, z: 0.05, open: 'kt' });
    }
  } else if (a.b === 'flat') pane({ y: 6.75, w, h: 1.95, bars: [3, 4], sill: { h: 0.08, proj: 0.08 } });
  if (a.p) panel(g, m, a.p, w + 0.1);
  // third and fourth storeys
  g.mat(m.blue);
  if (a.u === 'strip') {
    const top = a.hood ? Y.d1 + 0.42 : Y.d1 + 0.2, W = w + 0.42;
    pane({ y: Y.c0, w, h: Y.c1 - Y.c0, bars: [w < 1.1 ? 3 : 4, 5] });
    pane({ y: Y.d0, w, h: Y.d1 - Y.d0, bars: [w < 1.1 ? 3 : 4, 5] });
    g.mat(m.white);
    const cut = (y0, y1, f) => ({ x: 0, y: y0, w: w * f, h: y1 - y0 });
    const holes = [cut(Y.c0, Y.c1, 1), cut(Y.q0 + 0.1, Y.q1 - 0.1, 0.86), cut(Y.d0, Y.d1, 1), cut(Y.beltTop + 0.18, Y.c0 - 0.24, 0.8)];
    if (near) slab(g, 0, W, Y.beltTop, top, 0.07, holes);
    else {
      for (const s of [-1, 1]) rect(g, s < 0 ? -W / 2 : w / 2, s < 0 ? -w / 2 : W / 2, Y.beltTop, top, 0.05);
      rect(g, -w / 2, w / 2, Y.d1, top, 0.05);
      for (const [q0, q1, y0, y1] of [[Y.beltTop, Y.c0, Y.beltTop + 0.18, Y.c0 - 0.24], [Y.c1, Y.d0, Y.q0 + 0.1, Y.q1 - 0.1]]) {
        rect(g, -w / 2, w / 2, q0, q1, 0.05);
        g.mat(m.blue);
        rect(g, -w * 0.42, w * 0.42, y0, y1, 0.08);
        g.mat(m.white);
      }
    }
    if (near && a.swag) {
      // a festoon in the field between the storeys
      const ends = w * 0.34, pts = [];
      for (let i = 0; i <= 6; i++) pts.push([-ends + (2 * ends * i) / 6, Y.q1 - 0.22 - 0.26 * (1 - ((i - 3) / 3) ** 2), 0.05]);
      g.tube({ path: pts, r: 0.055, segments: 5 });
      for (const s of [-1, 1]) g.box({ w: 0.08, h: 0.42, d: 0.06, x: s * ends, y: Y.q1 - 0.62, z: 0.03, open: 'k' });
    } else if (near) {
      // the corners of the field are cut
      for (const y of [Y.q0 + 0.1, Y.q1 - 0.1]) for (const s of [-1, 1]) g.box({ w: 0.13, h: 0.13, d: 0.07, x: s * (w * 0.43 - 0.065), y: y - (y > Y.q0 + 0.5 ? 0.13 : 0), z: 0.035, open: 'k' });
    }
  } else if (a.u === 'frame') {
    const fr = { type: near ? 'eared' : 'band', w: 0.24, proj: 0.08 };
    pane({ y: Y.c0, w, h: Y.c1 - Y.c0, bars: [4, 5], surround: fr });
    pane({ y: Y.d0, w, h: Y.d1 - Y.d0, bars: [4, 5], surround: fr });
    g.mat(m.white);
    slab(g, 0, w + 0.5, Y.beltTop, Y.c0 - 0.02, 0.07, near ? [-1, 1].map((s) => ({ x: s * 0.52, y: Y.beltTop + 0.36, w: 0.42, h: 0.32 })) : []);
    if (near) {
      // the sill of the fourth storey droops like an apron, with small ears
      const q = [];
      for (let i = 0; i <= 8; i++) q.push([-0.85 + (1.7 * i) / 8, Y.d0 - 0.12 - 0.22 * Math.sin((Math.PI * i) / 8)]);
      g.face([...q.map((p) => [p[0], p[1], 0.06]), [0.85, Y.d0, 0.06], [-0.85, Y.d0, 0.06]], { concave: true });
      for (const s of [-1, 1]) g.box({ w: 0.24, h: 0.5, d: 0.09, x: s * (w / 2 + 0.12), y: Y.d0 - 0.42, z: 0.045, open: 'k' });
    }
  } else if (a.u === 'thin') {
    const fr = { type: 'band', w: 0.13, proj: 0.06 };
    if (!a.no3) pane({ y: Y.c0, w, h: Y.c1 - Y.c0, bars: [5, 5], surround: fr });
    pane({ y: Y.d0, w, h: Y.d1 - Y.d0, bars: [5, 5], surround: fr });
    if (!a.no3) {
      g.mat(m.white);
      rect(g, -w / 2 - 0.13, w / 2 + 0.13, Y.beltTop, Y.c0, 0.05);
      g.box({ w: w - 0.1, h: 0.66, d: 0.07, y: 13.76, z: 0.035, open: 'k' });
      if (near) for (const yy of [14.09, 10.3]) relief(g, m, 0, yy, w * 0.8, 0.42);
    }
  } else if (a.u === 'plain') {
    pane({ y: Y.c0, w, h: Y.c1 - Y.c0, bars: [3, 4], sill: near ? { h: 0.08, proj: 0.08 } : false });
    pane({ y: Y.d0, w, h: Y.d1 - Y.d0, bars: [3, 4], sill: near ? { h: 0.08, proj: 0.08 } : false });
  }
  if (a.hood === 'curve') hood(g, m, 0, a.u === 'frame' ? 17.72 : 17.76, w + (a.u === 'frame' ? 0.95 : 0.5), a.u === 'frame' ? 0.42 : 0.3);
  else if (a.hood === 'crest') hood(g, m, 0, 17.58, w + 0.36, 0.42, 0.1);
  else if (a.hood === 'drop' && near) relief(g, m, 0, 17.72, 0.9, 0.5, 0.03);
  // attic
  g.mat(m.blue);
  if (a.e === 'square') {
    pane({ y: 19.95, w: 1.05, h: 1.15, bars: [4, 3], surround: { type: 'band', w: 0.2, proj: 0.06 } });
    hood(g, m, 0, 21.3, 1.0, 0.42, 0.08);
  } else if (a.e === 'rect') pane({ y: 19.7, w: a.ew || 0.92, h: 1.95, bars: [3, 5], surround: a.plain ? false : { type: 'band', w: 0.09, proj: 0.04 } });
  else if (a.e === 'high') {
    pane({ y: 19.0, w: a.ew || w, h: 2.4, bars: [w > 1.5 ? 5 : 3, 5], lit: 0.6, surround: { type: 'band', w: 0.11, proj: 0.05 } });
    if (near && w > 1.5) g.mat(m.white).box({ w: w + 0.4, h: 0.3, d: 0.1, y: 18.7, z: 0.05, open: 'k' });
  } else if (a.e === 'oval') oval(g, m, 0, 20.45, 0.4, 0.7);
}

/** An upright oval window without a frame: the glass a little back in its hole (drawn on the wall with a dark lip). */
export function oval(g, m, x, y, rx, ry) {
  const n = g.near ? 18 : 10, ring = (a, b, z) => Array.from({ length: n }, (_, i) => [x + a * Math.cos((i / n) * 2 * Math.PI), y + b * Math.sin((i / n) * 2 * Math.PI), z]);
  g.mat(m.blueLight);
  const o = ring(rx + 0.09, ry + 0.09, 0.012), i0 = ring(rx, ry, 0.03);
  for (let i = 0; i < n; i++) g.quad(o[i], o[(i + 1) % n], i0[(i + 1) % n], i0[i]);
  g.mat({ ...m.pane, aux: g.litAux(0.5) }).face(ring(rx, ry, 0.026));
  if (!g.near) return;
  g.mat(m.frame);
  for (const t of [-0.33, 0.33]) g.box({ w: 0.03, h: 1.88 * ry, d: 0.03, x: x + t * rx, y: y - 0.94 * ry, z: 0.03, open: 'ktb' });
  for (const t of [-0.55, 0, 0.55]) g.box({ w: 2 * rx * Math.sqrt(1 - t * t), h: 0.035, d: 0.03, x, y: y + t * ry, z: 0.03, open: 'klr' });
}

/** The white panel under a window of the second storey. */
function panel(g, m, kind, w) {
  const h = Y.p1 - Y.p0, y = Y.p0;
  g.mat(m.white);
  if (!g.near) {
    rect(g, -w / 2, w / 2, y, y + h, 0.04);
    g.mat(m.greyField);
    if (kind !== 'relief') rect(g, -w * 0.32, w * 0.32, y + 0.2, y + h - 0.2, 0.07);
    return;
  }
  const holes = kind === 'disc' ? [-1, 1].map((s) => ({ x: s * w * 0.3, y: y + 0.19, w: 0.26, h: h - 0.38 })) : kind === 'bar' ? [{ x: 0, y: y + 0.17, w: w * 0.72, h: h - 0.34 }] : [];
  slab(g, 0, w, y, y + h, 0.06, holes);
  if (kind === 'disc') {
    g.mat(m.greyField).push().at(0, y + h / 2, 0.06).rotX(90);
    g.lathe({ profile: [[0.17, 0], [0.17, 0.02], [0, 0.03]], segments: 12 });
    g.pop();
  } else if (kind === 'relief') relief(g, m, 0, y + h / 2, w * 0.8, h * 0.8, 0.06);
}

/** A low stucco ornament: a shell in the middle and curling leaves to both sides, `w` x `h`. */
export function relief(g, m, x, y, w, h, z = 0.05) {
  g.push().at(x, y, z).mat(m.white);
  g.push().scale(w * 0.14, h * 0.42, 0.07);
  g.ball({ r: 1, segments: 8, rings: 5 });
  g.pop();
  for (const s of [-1, 1]) for (const [px, py, l, a] of [[0.24, 0.12, 0.2, 18], [0.36, -0.14, 0.18, -30], [0.16, -0.24, 0.16, 10]]) {
    g.push().at(s * px * w, py * h, 0).rotZ(s * a).scale(l * w, h * 0.16, 0.05);
    g.ball({ r: 1, segments: 6, rings: 4 });
    g.pop();
  }
  g.pop();
}

/**
 * A pier through the whole height at x = 0: grooved white stone up to the belt, over it a half-column (`col`), a flat
 * pilaster (`flat`) or the two-faced corner (`corner`, `side` -1 left, 1 right: it goes out to the corner of the house), a block of the
 * main cornice on it, in the attic a short pilaster and a block of its cornice.
 */
export function pier(g, m, kind, side = 0) {
  const p = kind === 'col' ? 0.42 : 0.24, w = kind === 'corner' ? 1.7 : 1.5;
  const x0 = kind === 'corner' && side < 0 ? -p : -w / 2, x1 = kind === 'corner' && side > 0 ? p : w / 2;
  // a corner pier is drawn from the corner of the house inwards: x = 0 is the corner
  const [a, b] = kind !== 'corner' ? [x0, x1] : side < 0 ? [-p, w] : [-w, p];
  const xc = (a + b) / 2, W = b - a, back = kind === 'corner' ? -0.05 : 0;
  const path = (e, q) => [[a - e, back], [a - e, q], [b + e, q], [b + e, back]];
  if (g.far) {
    g.mat(m.white);
    g.box({ w: W, h: Y.belt, d: p, x: xc, z: p / 2, open: 'kbt' });
    if (kind === 'corner') return;
    g.box({ w: 0.95, h: Y.corn - Y.belt, d: p, x: xc, y: Y.belt, z: p / 2, open: 'kbt' });
    return;
  }
  g.mat(m.granite).sweep({ path: path(0.05, p + 0.05), y: 0, profile: [[0, 0], [0, Y.plinth - 0.06], [-0.05, Y.plinth]], caps: false });
  g.mat(g.near ? m.cut : m.white).sweep({ path: path(0, p), y: Y.plinth, profile: [[0, 0], [0, Y.belt - Y.plinth]], caps: false });
  g.mat(m.white);
  if (g.near) g.sweep({ path: path(0, p), y: Y.belt - 0.62, profile: [[0, 0], [0.03, 0.01], [0.03, 0.05], [0, 0.06]], caps: false });
  for (const k of ['string', 'belt', 'corn', 'att']) {
    if (kind !== 'corner' && k === 'att') moulding(g, m, k, [[-0.5, 0], [-0.5, 0.26], [0.5, 0.26], [0.5, 0]]);
    else if (k === 'corn' && kind !== 'corner') moulding(g, m, k, [[-0.62, 0], [-0.62, p], [0.62, p], [0.62, 0]]);
    else moulding(g, m, k, path(0, p));
  }
  const px = kind === 'corner' ? (side < 0 ? 0.62 : -0.62) : 0;
  // the lid of the lower pier
  g.mat(m.tin).quad([a, Y.beltTop + 0.05, p], [b, Y.beltTop + 0.05, p], [b, Y.beltTop + 0.05, back], [a, Y.beltTop + 0.05, back]);
  g.mat(m.white);
  const foot = Y.beltTop + 0.05, h = 17.55 - foot;
  if (kind === 'col') g.mat(m.white).box({ w: 1.36, h: 0.16, d: 0.72, y: Y.beltTop - 0.06, z: 0.36, open: 'kb' });
  if (kind === 'col') g.pilaster({ order: 'composite', half: true, w: 0.98, h: h - 0.05, y: foot + 0.05, z: -0.02, x: 0 });
  else g.pilaster({ order: 'composite', w: 1.05, h, proj: 0.2, y: foot, x: px });
  if (kind !== 'col' && g.near) {
    // a raised ring on the shaft with a drop above and below
    g.push().at(px, 14.0, 0.2).rotX(90);
    g.torus({ R: 0.27, r: 0.035, segments: 14, tube: 4 });
    g.pop();
    for (const s of [-1, 1]) g.box({ w: 0.34, h: 0.9, d: 0.035, x: px, y: s < 0 ? 12.7 : 14.4, z: 0.2, open: 'k' });
  }
  // the block between the capital and the cornice
  if (kind === 'corner') g.mat(m.white).sweep({ path: path(0, p), y: 17.55, profile: [[0, 0], [0, Y.corn - 17.55]], caps: false });
  else g.mat(m.white).box({ w: 1.24, h: Y.corn - 17.55, d: p, y: 17.55, z: p / 2, open: 'k' });
  if (kind === 'corner') g.quad([a, 17.55, back], [b, 17.55, back], [b, 17.55, p], [a, 17.55, p]);
  // the short pilaster of the attic: narrower at the foot, a scroll for a capital
  const y0 = Y.cornTop, y1 = Y.att, ax = kind === 'corner' ? (side < 0 ? 0.5 : -0.5) : 0;
  g.box({ w: 1.0, h: 0.28, d: 0.28, x: ax, y: y0, z: 0.14, open: 'k' });
  g.box({ w: 0.66, h: y1 - y0 - 0.28, d: 0.2, x: ax, y: y0 + 0.28, z: 0.1, open: 'kb' });
  if (g.near) {
    g.box({ w: 0.8, h: 0.12, d: 0.27, x: ax, y: y1 - 0.3, z: 0.135, open: 'k' });
    g.box({ w: 0.74, h: 0.1, d: 0.25, x: ax, y: y1 - 1.0, z: 0.125, open: 'k' });
    for (const s of [-1, 1]) {
      g.push().at(ax + s * 0.27, y1 - 0.62, 0.2).rotX(90);
      g.lathe({ profile: [[0, 0], [0.15, 0], [0.15, 0.06], [0.05, 0.1], [0, 0.1]], segments: 8 });
      g.pop();
    }
  }
}
