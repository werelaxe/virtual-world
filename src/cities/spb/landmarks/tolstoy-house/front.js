/**
 * A front of the Tolstoy House (tolstoy-house.js): one grammar for the two streets and the three courtyards. Brick piers under
 * a fluted band and smooth strips with the windows below, a string, rough grey plaster with trimmed windows above. The frame:
 * x = metres from the left end of the wall, z = out. Pure, worker-safe.
 */
import { ARCH, SIDE, portal } from './passage.js';
import { arcPts, balcony, basketPanel, doorway, field, flutes, garlandPanel, lunette, NICHE, ornamentStrip, pipe, vaseNiche, wallLantern, wave } from './parts.js';

/** Foot and height of the windows of the six floors, the string over the brick, the two eaves [P, map]. */
export const Y = { plinth: 1.35, brick: 7.5, s0: 8.2, s1: 8.9, eave: 20.7, top: 24.5 };
export const F = [[1.75, 2.1], [5.55, 2.0], [9.75, 2.1], [13.6, 2.1], [17.4, 2.05], [21.55, 1.85]];
const W = 1.3, STRIP = 1.62;

const rect = (x, y, w, h) => [[x - w / 2, y], [x + w / 2, y], [x + w / 2, y + h], [x - w / 2, y + h]];

/** A window of the upper floors: the bars are drawn by the shader. `close`: real bars (what the walker stands before). */
function light(g, m, x, y, w, h, { lit = 0.38, close = false, french = false, trim = 0.17, glass } = {}) {
  if (close && g.near) {
    g.mat(m.trim);
    g.window({ x, y, w, h, reveal: 0.24, bars: [2, 3], frameMat: m.frame, surround: false, sill: { h: 0.1, proj: 0.13 }, lit, glass });
    return;
  }
  const z = g.near ? -0.22 : 0.05;
  g.mat(m.trim);
  if (g.near) {
    g.ao(0.72);
    for (const s of [-1, 1]) {
      const xx = x + (s * w) / 2, q = [[xx, y, z], [xx, y, 0], [xx, y + h, 0], [xx, y + h, z]];
      g.quad(...(s > 0 ? q : q.reverse()));
    }
    g.quad([x - w / 2, y + h, z], [x + w / 2, y + h, z], [x + w / 2, y + h, 0], [x - w / 2, y + h, 0]);
    g.ao(1);
    if (trim) for (const s of [-1, 1]) g.box({ w: trim, h: h + trim, d: 0.035, x: x + (s * (w + trim)) / 2, y, z: 0.0175, open: 'kb' });
    if (trim) g.box({ w, h: trim, d: 0.035, x, y: y + h, z: 0.0175, open: 'klr' });
    if (!french) g.box({ w: w + 0.34, h: 0.09, d: 0.13 - z, x, y: y - 0.09, z: (0.13 + z) / 2, open: 'kb' });
  } else g.quad(...rect(x, y - 0.06, w + 2 * trim, h + trim + 0.06).map((p) => [p[0], p[1], 0.02]));
  g.mat({ ...m.glass, aux: g.litAux(lit) });
  g.pane({ x, y, w, h, z, bars: french ? [2, 3] : [2, 2], frame: m.frame.rgb, glass, drawn: 1 });
}

/** A triangular hood on two brackets. */
function hood(g, m, x, y, w) {
  g.mat(m.trim);
  g.box({ w: w + 0.5, h: 0.16, d: 0.3, x, y, z: 0.15, open: 'k' });
  g.extrude({ pts: [[x - w / 2 - 0.25, y + 0.16], [x + w / 2 + 0.25, y + 0.16], [x, y + 0.72]], z0: 0, z1: 0.12, back: false });
  if (g.near) {
    g.extrude({ pts: [[x - w / 2 - 0.36, y + 0.16], [x - w / 2 - 0.1, y + 0.16], [x, y + 0.66], [x + w / 2 + 0.1, y + 0.16], [x + w / 2 + 0.36, y + 0.16], [x, y + 0.84]], z0: 0, z1: 0.32, back: true });
    for (const s of [-1, 1]) g.box({ w: 0.16, h: 0.42, d: 0.2, x: x + s * (w / 2 + 0.1), y: y - 0.42, z: 0.1, open: 'kt' });
  }
}

/** The projecting bay of a courtyard over three floors: smooth yellow plaster on a moulded corbel, a railing on top. */
function bayWindow(g, m, x) {
  const d = 0.95, w = 1.5, y0 = Y.s1 + 0.25, y1 = 20.25, path = [[x - w - 0.35, 0], [x - w, d], [x + w, d], [x + w + 0.35, 0]];
  g.mat(m.bay);
  g.wall({ path, y: y0, h: y1 - y0 });
  g.sweep({ path: path.map((p) => [x + (p[0] - x) * 0.96, p[1] * 0.2]), y: y0 - 1.15, profile: g.near ? [[0, 0], [0.1, 0.05], [0.2, 0.3], [0.42, 0.62], [0.62, 0.8], [0.8, 0.98], [0.86, 1.0], [0.86, 1.2], [0.72, 1.22]] : [[0, 0], [0.42, 0.62], [0.86, 1.0], [0.8, 1.2]], caps: false });
  g.face([[x - w, y0 + 0.02, d], [x + w, y0 + 0.02, d], [x + w + 0.35, y0 + 0.02, 0], [x - w - 0.35, y0 + 0.02, 0]].reverse());
  g.sweep({ path, y: y1 - 0.25, profile: [[0, 0], [0.18, 0.12], [0.18, 0.25], [0, 0.25]], caps: false });
  g.face([[x - w - 0.35, y1, 0], [x - w, y1, d], [x + w, y1, d], [x + w + 0.35, y1, 0]]);
  for (const f of [2, 3, 4]) {
    const [y, h] = F[f];
    g.push().at(0, 0, d);
    light(g, m, x, y, 1.35, h, { trim: 0.1, lit: 0.42 });
    if (g.near) garlandPanel(g, { x, y: y - 1.05, w: 1.5, h: 0.7, m });
    g.pop();
    for (const s of [-1, 1]) {
      g.push().at(x + s * (w + 0.175), 0, d / 2).rotY(s * 69.8);
      g.mat({ ...m.glass, aux: g.litAux(0.42) });
      g.pane({ x: 0, y, w: 0.5, h, z: 0.03, bars: [1, 2], frame: m.frame.rgb, drawn: 1 });
      g.pop();
    }
  }
  if (g.near) {
    g.mat(m.iron);
    const run = [[x - w - 0.3, 0.05], [x - w, d - 0.05], [x + w, d - 0.05], [x + w + 0.3, 0.05]];
    for (let i = 0; i < 3; i++) for (const yy of [0.12, 0.9]) g.tube({ path: [[run[i][0], y1 + yy, run[i][1]], [run[i + 1][0], y1 + yy, run[i + 1][1]]], r: 0.022, segments: 4 });
    for (let i = 0; i <= 14; i++) g.box({ w: 0.018, h: 0.8, d: 0.018, x: x - w + (2 * w * i) / 14, y: y1 + 0.1, z: d - 0.05, open: 'tb' });
  }
}

/** Three loggias one above another between Doric half columns; the wall is cut `LOG.w` wide. */
const LOG = { w: 2.15, h: 2.75, d: 1.15 };
function loggia(g, m, x) {
  const { w, h, d } = LOG;
  for (const f of [2, 3, 4]) {
    const y = F[f][0] - 0.75;
    if (g.near) {
      g.mat(m.bay);
      g.push().at(x, y, 0);
      g.ao(0.62);
      g.quad([-w / 2, 0, 0], [-w / 2, 0, -d], [-w / 2, h, -d], [-w / 2, h, 0]);
      g.quad([w / 2, 0, -d], [w / 2, 0, 0], [w / 2, h, 0], [w / 2, h, -d]);
      g.quad([-w / 2, h, -d], [w / 2, h, -d], [w / 2, h, 0], [-w / 2, h, 0]);
      g.quad([-w / 2, 0, -d], [w / 2, 0, -d], [w / 2, h, -d], [-w / 2, h, -d]);
      g.ao(1);
      g.quad([-w / 2, 0, 0], [w / 2, 0, 0], [w / 2, 0, -d], [-w / 2, 0, -d]);
      g.mat({ ...m.glass, aux: g.litAux(0.45) });
      g.pane({ x: 0, y: 0.08, w: 1.25, h: 2.35, z: -d + 0.03, bars: [2, 3], frame: m.frame.rgb, drawn: 1 });
      g.mat(m.bay);
      for (const s of [-1, 1]) {
        g.push().at(s * (w / 2 - 0.2), 0, -0.24);
        g.cyl({ r: 0.2, r2: 0.165, h: h - 0.2, segments: 10 });
        g.box({ w: 0.48, h: 0.2, d: 0.46, y: h - 0.2 });
        g.pop();
      }
      g.pop();
    } else {
      g.mat(m.shade);
      g.quad(...rect(x, y, w, h).map((p) => [p[0], p[1], 0.03]));
    }
    balcony(g, { x, y, w: w + 0.5, d: 0.72, m });
  }
}

/** The mansard over a street front: a steep metal slope with windows that stand upright in it, a railing before it. */
function mansard(g, m, L, cols) {
  const y0 = Y.eave + 0.12, y1 = Y.top, d = 1.0;
  g.mat(m.roof);
  g.quad([0, y0, 0.3], [L, y0, 0.3], [L, y1, -d], [0, y1, -d]);
  for (const c of cols) {
    const x = c.s, w = c.k === 'wide' ? 1.9 : 1.15, y = 21.6, h = 1.85, z = 0.06;
    g.mat(m.roof);
    g.box({ w: w + 0.3, h: h + 0.3, d: 1.1, x, y: y - 0.1, z: z - 0.55, open: 'kb' });
    g.mat({ ...m.glass, aux: g.litAux(0.4) });
    g.pane({ x, y, w, h, z: z + 0.03, bars: [2, 2], frame: m.frame.rgb, drawn: 1 });
  }
  if (!g.near) return;
  g.mat(m.iron);
  for (const yy of [0.45, 0.95]) g.tube({ path: [[0.1, y0 + yy, 0.42], [L - 0.1, y0 + yy, 0.42]], r: 0.02, segments: 4 });
  for (let i = 0, n = Math.round(L / 1.6); i <= n; i++) g.box({ w: 0.03, h: 1.0, d: 0.03, x: 0.1 + ((L - 0.2) * i) / n, y: y0 - 0.05, z: 0.42, open: 'b' });
}

/** A shop of the street front, `x0`..`x1`: one great window in a metal frame under a sign board, three lights over it. */
function shop(g, m, { x0, x1, sign }) {
  const x = (x0 + x1) / 2, w = x1 - x0, z = g.near ? -0.28 : 0.04;
  g.mat(m.trim);
  if (g.near) {
    g.ao(0.7);
    for (const [y, h] of [[0.7, 3.15], [5.35, 2.05]]) {
      g.quad([x0, y, 0], [x0, y, z], [x0, y + h, z], [x0, y + h, 0]);
      g.quad([x1, y, z], [x1, y, 0], [x1, y + h, 0], [x1, y + h, z]);
      g.quad([x0, y + h, z], [x1, y + h, z], [x1, y + h, 0], [x0, y + h, 0]);
      g.quad([x0, y, 0], [x1, y, 0], [x1, y, z], [x0, y, z]);
    }
    g.ao(1);
  }
  const door = 1.05;
  g.mat({ ...m.glass, aux: g.litAux(0.95) });
  g.pane({ x: x - door / 2, y: 0.7, w: w - door, h: 3.15, z, bars: [2, 1], frame: m.metal.rgb, glass: 'shop', drawn: 1 });
  g.mat({ ...m.glass, aux: g.litAux(0.95) });
  g.pane({ x: x1 - door / 2, y: 0.7, w: door, h: 3.15, z, bars: [1, 2], frame: m.metal.rgb, glass: 'shop', drawn: 1 });
  for (let i = 0; i < 3; i++) {
    g.mat({ ...m.glass, aux: g.litAux(0.55) });
    g.pane({ x: x0 + (w * (i + 0.5)) / 3, y: 5.35, w: w / 3 - 0.14, h: 2.05, z, bars: [2, 2], frame: m.frame.rgb, drawn: 1 });
  }
  g.mat(m.trim);
  for (const i of [1, 2]) g.box({ w: 0.16, h: 2.05, d: 0.16, x: x0 + (w * i) / 3, y: 5.35, z: z + 0.08, open: 'ktb' });
  g.mat(m.metal);
  g.box({ w: w + 0.1, h: 0.72, d: 0.14, x, y: 4.1, z: 0.07, open: 'k' });
  if (g.near) {
    g.box({ w: w + 0.3, h: 0.1, d: 0.26, x, y: 4.82, z: 0.13, open: 'k' });
    for (const xx of [x0 + 0.05, x1 - door, x1 - 0.05]) g.box({ w: 0.08, h: 3.15, d: 0.12, x: xx, y: 0.7, z: z + 0.07, open: 'ktb' });
    g.box({ w: 0.9, h: 0.16, d: 0.5, x: x1 - door / 2, y: 0.12, z: 0.2, open: 'kb' });
    g.text({ text: sign, x, y: 4.33, z: 0.15, h: 0.3, w: Math.min(w - 0.4, sign.length * 0.3), font: 'sans', bold: true, mat: m.gold });
  }
}

/**
 * Draws a front of length `L`.
 * @param {Object} o
 * @param {'street'|'court'} o.type a street front ends under a mansard, a courtyard has the sixth floor in the wall
 * @param {{s: number, k: string}[]} o.cols the axes: `w` plain, `ped` a hood on the second floor, `door` a staircase, `bay`,
 *   `loggia`, `wide` the axis over a great arch, `up` only the floors over the arch
 * @param {number} [o.portal] the axis of an archway
 * @param {number[]} [o.pipes] @param {number[]} [o.vases] @param {Object[]} [o.shops] @param {string} [o.date]
 * @param {boolean} [o.gallery] the open gallery with brick piers on the top floor over the arch
 */
export function front(g, m, L, o) {
  const street = o.type === 'street', top = o.top || (street ? Y.eave : Y.top), floors = o.top ? 4 : street ? 5 : 6;
  const cols = o.cols, P = o.portal, shops = o.shops || [], vases = o.vases || [], near = g.near;
  const inArch = (s, e = 0.2) => P !== undefined && Math.abs(s - P) < ARCH.half + e;
  const inShop = (s) => shops.find((q) => s > q.x0 - 0.3 && s < q.x1 + 0.3);
  const low = cols.filter((c) => !inArch(c.s) && !inShop(c.s));
  // the lower part: strips of smooth plaster with the windows, brick piers between
  const spans = P === undefined ? [[0, L]] : [[0, P - ARCH.half], [P + ARCH.half, L]];
  for (const [a, b] of spans) {
    const strips = [...low.filter((c) => c.s > a && c.s < b).map((c) => ({ x0: c.s - STRIP / 2 - (c.k === 'door' ? 0.4 : 0), x1: c.s + STRIP / 2 + (c.k === 'door' ? 0.4 : 0), c })), ...shops.filter((q) => q.x0 > a - 0.1 && q.x1 < b + 0.1).map((q) => ({ x0: q.x0 - 0.12, x1: q.x1 + 0.12, q }))].sort((p, q) => p.x0 - q.x0);
    const v = (r) => r.map((p) => [p[0], p[1], 0]);
    let x = a;
    const pier = (x0, x1) => {
      if (x1 - x0 < 0.04) return;
      g.mat(m.stone);
      g.quad(...v([[x0, -0.5], [x1, -0.5], [x1, Y.plinth], [x0, Y.plinth]]));
      g.mat(m.brick);
      g.quad(...v([[x0, Y.plinth], [x1, Y.plinth], [x1, Y.s0], [x0, Y.s0]]));
      if (x1 - x0 > 0.5) flutes(g, (x0 + x1) / 2, Y.brick, x1 - x0, Y.s0 - Y.brick - 0.02, m);
    };
    for (const s of strips) {
      pier(x, Math.max(x, s.x0));
      const x0 = Math.max(a, s.x0), x1 = Math.min(b, s.x1), c = s.c;
      x = x1;
      const holes = [];
      if (near) {
        if (s.q) holes.push(rect((s.q.x0 + s.q.x1) / 2, 0.7, s.q.x1 - s.q.x0, 3.15), rect((s.q.x0 + s.q.x1) / 2, 5.35, s.q.x1 - s.q.x0, 2.05));
        else holes.push(rect(c.s, F[1][0], W, F[1][1]), ...(c.k === 'door' ? [rect(c.s, 0.15, 1.7, 3.1)] : [rect(c.s, F[0][0], W, F[0][1])]));
      }
      g.mat(m.strip);
      g.face(v([[x0, -0.5], [x1, -0.5], [x1, Y.s0], [x0, Y.s0]]), holes.length ? { holes: holes.map(v) } : undefined);
      if (!s.q && c.k !== 'door') {
        g.mat(m.stone);
        if (street && near) {
          // the foot with a window of the basement
          g.box({ w: x1 - x0, h: 0.42, d: 0.03, x: c.s, y: 0, z: 0.015, open: 'kb' });
          g.box({ w: x1 - x0, h: 0.34, d: 0.03, x: c.s, y: 1.01, z: 0.015, open: 'k' });
          for (const e of [-1, 1]) g.box({ w: (x1 - x0 - 1.15) / 2, h: 0.6, d: 0.03, x: c.s + (e * (1.15 + (x1 - x0 - 1.15) / 2)) / 2, y: 0.42, z: 0.015, open: 'kb' });
          g.mat(m.shade);
          g.quad(...v(rect(c.s, 0.42, 1.15, 0.6)).map((p) => [p[0], p[1], 0.004]));
        } else g.box({ w: x1 - x0, h: Y.plinth, d: 0.03, x: c.s, y: 0, z: 0.015, open: 'kb' });
      }
    }
    pier(x, b);
    // the string over the brick
    g.mat(m.trim);
    if (b - a > 0.3) {
      g.sweep({ path: [[a, 0], [b, 0]], y: Y.s0 - 0.02, profile: near ? [[0, 0], [0.05, 0], [0.05, 0.2], [0.11, 0.22], [0.11, 0.42], [0.24, 0.48], [0.24, 0.62], [0, 0.72]] : [[0, 0], [0.22, 0.45], [0.22, 0.6], [0, 0.7]], caps: true });
      if (near) for (let i = 0, n = Math.round((b - a) / 0.42); i < n; i++) g.box({ w: 0.14, h: 0.16, d: 0.08, x: a + ((b - a) * (i + 0.5)) / n, y: Y.s0 + 0.23, z: 0.15, open: 'kb' });
    }
  }
  for (const q of shops) shop(g, m, q);
  for (const c of low) {
    if (c.k === 'door') {
      doorway(g, { x: c.s, m });
      if (o.lamps !== false) for (const s of [-1, 1]) wallLantern(g, m, c.s + s * 1.95, 4.35);
    } else {
      light(g, m, c.s, F[0][0], W, F[0][1], { close: true, trim: 0 });
      basketPanel(g, { x: c.s, y: 4.12, m });
    }
    light(g, m, c.s, F[1][0], W, F[1][1], { close: true, trim: 0 });
  }
  if (P !== undefined) {
    g.push().at(P, 0, 0);
    portal(g, m, { cartouche: o.cartouche, date: o.date });
    g.pop();
  }

  // the rough wall above
  const holes = [], lights = [];
  const add = (x, y, w, h, opt) => { holes.push(rect(x, y, w, h)); lights.push([x, y, w, h, opt]); };
  for (const c of cols) {
    if (c.k === 'bay') {
      if (!street) add(c.s, F[5][0], W, F[5][1], { trim: 0.12 });
      continue;
    }
    if (c.k === 'loggia') {
      for (const f of [2, 3, 4]) holes.push(rect(c.s, F[f][0] - 0.75, LOG.w, LOG.h));
      if (!street) add(c.s, F[5][0], W, F[5][1], { trim: 0.12 });
      continue;
    }
    const arch = inArch(c.s);
    for (let f = arch ? 3 : 2; f < floors; f++) {
      if (f === 5 && o.gallery && arch) continue;
      const wide = c.k === 'wide', french = (f === 2 && c.k === 'door') || (f === 4 && wide);
      add(c.s, F[f][0] - (french ? 0.6 : 0), wide && f < 5 ? 1.85 : W, F[f][1] + (french ? 0.6 : 0), { french, trim: f === 5 ? 0.12 : 0.17 });
    }
  }
  if (P !== undefined) for (const s of [-1, 1]) holes.push(arcPts(P + s * SIDE, 11, 0.58, 0.98, 0, 360, 16).slice(0, -1));
  for (const v of vases) holes.push([[v.s - NICHE.w / 2, v.y], [v.s + NICHE.w / 2, v.y], ...arcPts(v.s, v.y + NICHE.h - NICHE.w / 2, NICHE.w / 2, NICHE.w / 2, 0, 180, 8)]);
  const gal = o.gallery && P !== undefined ? [P - 4.85, P + 4.85, 21.05, 24.0] : null;
  if (gal) holes.push([[gal[0], gal[2]], [gal[1], gal[2]], [gal[1], gal[3]], [gal[0], gal[3]]]);
  const outline = [[0, Y.s0 + 0.6]];
  if (P !== undefined) outline.push([P - ARCH.a, Y.s0 + 0.6], ...arcPts(P, ARCH.spring, ARCH.a, ARCH.a, 180, 0, g.seg(16, 8)), [P + ARCH.a, Y.s0 + 0.6]);
  outline.push([L, Y.s0 + 0.6], [L, top], [0, top]);
  const v = (r) => r.map((p) => [p[0], p[1], 0]);
  g.mat(m.wall);
  g.face(v(outline), { concave: true, holes: near ? holes.map(v) : [] });
  for (const [x, y, w, h, opt] of lights) light(g, m, x, y, w, h, opt);
  for (const q of vases) vaseNiche(g, { x: q.s, y: q.y, m });

  // what hangs on the axes
  const crest = street ? 3 : 4;
  for (const c of cols) {
    const arch = inArch(c.s);
    if (c.k === 'bay') bayWindow(g, m, c.s);
    else if (c.k === 'loggia') loggia(g, m, c.s);
    else {
      if (c.k !== 'wide') {
        lunette(g, { x: c.s, y: F[crest][0] + F[crest][1] + 0.17, w: W + 0.3, m });
        garlandPanel(g, { x: c.s, y: F[crest][0] - 1.02, m });
        if (street && top > 17.5) field(g, { x: c.s, y: 16.75, m });
      }
      if ((c.k === 'door' || c.k === 'ped') && !arch) {
        hood(g, m, c.s, F[2][0] + F[2][1] + 0.45, W);
        if (c.k === 'door') balcony(g, { x: c.s, y: F[2][0] - 0.6, w: 2.9, d: 1.0, m });
      }
      if (c.k === 'wide') balcony(g, { x: c.s, y: F[4][0] - 0.62, w: 3.3, d: 1.1, m });
    }
  }
  if (gal) gallery(g, m, gal);
  if (!street) {
    // the band of waves under the top floor, framed fields between its windows
    g.mat(m.trim);
    for (const y of [20.32, 21.1]) if (!gal || y < 21) g.box({ w: L, h: 0.07, d: 0.035, x: L / 2, y, z: 0.0175, open: 'klr' });
    if (near) for (let i = 0, n = Math.floor(L / 0.9); i < n; i++) if (!cols.some((c) => c.k === 'bay' && Math.abs(c.s - ((i + 0.5) * L) / n) < 1.95)) g.put(o.wave, ((i + 0.5) * L) / n, 20.75, 0);
    if (near) {
      const xs = cols.map((c) => c.s).sort((a, b) => a - b);
      for (let i = 0; i + 1 < xs.length; i++) {
        const w = xs[i + 1] - xs[i] - W - 0.75, x = (xs[i] + xs[i + 1]) / 2;
        if (w < 0.6 || (gal && x > gal[0] && x < gal[1])) continue;
        for (const s of [-1, 1]) g.box({ w: 0.07, h: 1.95, d: 0.03, x: x + (s * w) / 2, y: 21.5, z: 0.015, open: 'ktb' });
        for (const y of [21.5, 23.38]) g.box({ w, h: 0.07, d: 0.03, x, y, z: 0.015, open: 'klr' });
      }
    }
  }
  for (const s of o.strips || []) {
    ornamentStrip(g, { x: s, y: 9.2, h: top - 10.3, w: 0.62, m });
  }
  // the eaves
  g.mat(m.trim);
  g.sweep({ path: [[0, 0], [L, 0]], y: top - 0.3, profile: near ? [[0, 0], [0.08, 0], [0.12, 0.12], [0.5, 0.18], [0.5, 0.34], [0.56, 0.4], [0, 0.42]] : [[0, 0], [0.5, 0.15], [0.5, 0.4], [0, 0.42]], caps: true });
  if (street && o.mansard !== false) mansard(g, m, L, cols);
  for (const x of o.pipes || []) pipe(g, m, x, top - 0.25);
}

/** The open gallery over an archway: brick piers before a yellow wall with doors, an iron railing. */
function gallery(g, m, [x0, x1, y0, y1]) {
  const d = 1.5, w = x1 - x0, x = (x0 + x1) / 2, n = 5;
  if (g.near) {
    g.mat(m.bay);
    g.ao(0.62);
    g.quad([x0, y0, 0], [x0, y0, -d], [x0, y1, -d], [x0, y1, 0]);
    g.quad([x1, y0, -d], [x1, y0, 0], [x1, y1, 0], [x1, y1, -d]);
    g.quad([x0, y1, -d], [x1, y1, -d], [x1, y1, 0], [x0, y1, 0]);
    g.quad([x0, y0, -d], [x1, y0, -d], [x1, y1, -d], [x0, y1, -d]);
    g.quad([x0, y0, 0], [x1, y0, 0], [x1, y0, -d], [x0, y0, -d]);
    g.ao(1);
  } else {
    g.mat(m.shade);
    g.quad([x0, y0, 0.03], [x1, y0, 0.03], [x1, y1, 0.03], [x0, y1, 0.03]);
  }
  for (let i = 0; i < n; i++) {
    const c = x0 + (w * (i + 0.5)) / n;
    if (i % 2 === 0) {
      g.mat({ ...m.glass, aux: g.litAux(0.5) });
      g.pane({ x: c, y: y0 + 0.1, w: 1.3, h: 2.4, z: g.near ? -d + 0.03 : 0.05, bars: [2, 3], frame: m.frame.rgb, drawn: 1 });
    }
    if (i) {
      g.mat(m.brick);
      g.box({ w: 0.5, h: y1 - y0 - 0.12, d: 0.44, x: x0 + (w * i) / n, y: y0, z: -0.2 + (g.near ? 0 : 0.25), open: 'tb' });
      g.mat(m.trim);
      g.box({ w: 0.6, h: 0.12, d: 0.54, x: x0 + (w * i) / n, y: y1 - 0.12, z: -0.2 + (g.near ? 0 : 0.25) });
    }
  }
  if (!g.near) return;
  g.mat(m.iron);
  for (const y of [0.12, 0.95]) g.tube({ path: [[x0, y0 + y, -0.04], [x1, y0 + y, -0.04]], r: 0.022, segments: 4 });
  for (let i = 1, k = Math.round(w / 0.17); i < k; i++) g.box({ w: 0.018, h: 0.83, d: 0.018, x: x0 + (w * i) / k, y: y0 + 0.12, z: -0.04, open: 'tb' });
  g.mat(m.trim);
  for (const xx of [x0 - 0.32, x1 + 0.32]) ornamentStrip(g, { x: xx, y: y0 + 0.1, h: 2.7, w: 0.46, m });
  g.box({ w: w + 1.4, h: 0.16, d: 0.12, x, y: y0 - 0.18, z: 0.06, open: 'k' });
}

front.mansard = mansard;

