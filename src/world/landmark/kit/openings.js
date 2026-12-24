/**
 * Windows and doors: reveals, dark reflective glass that lights up at night, frames with glazing bars,
 * surrounds, sills, little pediments on brackets, keystones. Units are metres.
 *
 * A window is drawn **into a hole the wall already has** (cut it with `wallOpenings`, or let `facade` do both):
 * `x` = middle, `y` = sill line, `z` = the wall plane (the wall faces +z).
 */
import { box, sweep, sweepV, openingOutline, archPoints } from './solids.js';
import { pediment } from './orders.js';
import { KIND, PATTERN } from '../mats.js';

const GLASS = { kind: KIND.glass, rgb: [27, 36, 48], pattern: 0, param: 0 };
const FRAME = { kind: KIND.flat, rgb: [226, 221, 208], pattern: 0, param: 0 };

function surroundPath(o, type, n) {
  const xl = o.x - o.w / 2, xr = o.x + o.w / 2, y0 = o.y, y1 = o.y + o.h;
  const head = o.head || 'flat';
  if (head !== 'flat') {
    const rise = head === 'round' ? o.w / 2 : o.rise || o.w / 6;
    const pts = [[xl, y0]];
    for (const p of archPoints(o.w, rise, n)) pts.push([o.x + p[0], y1 - rise + p[1]]);
    pts.push([xr, y0]);
    return pts;
  }
  if (type === 'eared') {
    const e = Math.min(o.w, o.h) * 0.14;
    return [[xl, y0], [xl, y1 - e], [xl - e * 0.6, y1 - e], [xl - e * 0.6, y1], [xr + e * 0.6, y1], [xr + e * 0.6, y1 - e], [xr, y1 - e], [xr, y0]];
  }
  return [[xl, y0], [xl, y1], [xr, y1], [xr, y0]];
}

function dressing(g, o, sw) {
  // what sits round the hole on the wall face: surround, sill, pediment, keystone (near level only)
  const { x, y, w, h } = o;
  const z = o.z || 0;
  const s = o.surround;
  const type = s ? s.type || (typeof s === 'string' ? s : 'band') : null;
  const sp = s ? s.proj || 0.06 : 0;
  g.push();
  if (o.trimMat) g.mat(o.trimMat);
  if (s && s.mat) g.mat(s.mat);
  if (type) {
    const prof = type === 'band' ? [[0, 0], [sp, 0], [sp, sw], [0, sw]] : [[0, 0], [sp * 0.55, 0], [sp * 0.55, sw * 0.5], [sp, sw * 0.58], [sp, sw], [0, sw]];
    sweepV(g, { path: surroundPath(o, type, g.seg(10, 6)), profile: prof, z, caps: true });
  }
  const sill = o.sill === undefined ? true : o.sill;
  if (sill) {
    const sh = sill.h || 0.08, spj = sill.proj || 0.1;
    box(g, { w: w + 2 * sw + 0.08, h: sh, d: spj, x, y: y - sh, z: z + spj / 2, open: 'k' });
  }
  const ped = o.pediment;
  if (ped) {
    const type2 = typeof ped === 'string' ? ped : ped.type || 'cornice';
    const pw = w + 2 * sw + 0.2;
    const gap = ped.gap === undefined ? (type ? 0.12 : 0.05) : ped.gap;
    const py = y + h + (type ? sw : 0) + gap;
    const ch = ped.h || 0.11, cp = ped.proj || 0.14;
    // the straight cornice
    sweep(g, { path: [[x - pw / 2, z], [x - pw / 2, z + 0.02], [x + pw / 2, z + 0.02], [x + pw / 2, z]], y: py, profile: [[0, 0], [cp * 0.4, ch * 0.35], [cp, ch * 0.55], [cp, ch], [0, ch]], caps: false });
    g.quad([x - pw / 2 - cp, py + ch, z + cp + 0.02], [x + pw / 2 + cp, py + ch, z + cp + 0.02], [x + pw / 2 + cp, py + ch, z], [x - pw / 2 - cp, py + ch, z]);
    if (type2 === 'triangle' || type2 === 'segment') {
      pediment(g, { w: pw, x, y: py + ch, z: z + 0.02, rise: type2 === 'segment' ? pw * 0.16 : pw * 0.2, type: type2, cornice: { h: ch * 0.8, proj: cp * 0.9 }, recess: 0.0, depth: 0.03 });
    }
    if (ped.brackets !== false) {
      for (const sx of [-1, 1]) box(g, { w: 0.1, h: gap + 0.1, d: cp * 0.7, x: x + sx * (pw / 2 - 0.06), y: py - gap - 0.1, z: z + cp * 0.35, open: 'kt' });
    }
  }
  if (o.keystone) {
    const kw = Math.max(0.14, w * 0.14);
    box(g, { w: kw, h: sw * 1.5 + 0.06, d: sp + 0.05, x, y: y + h - 0.05, z: z + (sp + 0.05) / 2, open: 'k' });
  }
  if (o.apron) {
    const ah = o.apron.h || 0.5;
    box(g, { w: w * 0.9, h: ah, d: 0.04, x, y: y - 0.12 - ah, z: z + 0.02, open: 'k' });
  }
  g.pop();
}

/**
 * A window. (`g.window(...)` on a `Geo`; exported as `win` because `window` is taken in a browser.)
 *
 * - `w`, `h`: the opening; `head`: `'flat' | 'round' | 'segment'` (`rise` of a segmental head);
 * - `reveal`: depth of the reveal (0.22); `frame`: width of the frame members (0.07); `bars: [cols, rows]`
 *   panes across and up (default `[2, 3]`; `[1, 1]` = a single sheet);
 * - `lit`: probability that the window is lit at night (default 0.35; 0 = always dark);
 * - `glass`: what hangs behind it, a name of `GLASS_USE` (`'shop'`; default: that of the model, see glazing.js);
 * - `frameMat`, `glassMat`, `trimMat` (material of surround, sill and pediment; default the current one);
 * - `surround`: `false` or `{ type: 'band' | 'architrave' | 'eared', w, proj, mat }` (a string is the type);
 * - `sill`: `false` or `{ h, proj }`; `pediment`: `false`, `'cornice' | 'triangle' | 'segment'` or
 *   `{ type, h, proj, gap, brackets }` (a sandrik); `keystone: true`; `apron: { h }` a panel under the sill.
 *
 * Near: all of it, about 60 to 120 triangles. Mid: the glass and a flat frame on the wall face (4 triangles;
 * the wall is not cut). Far: nothing: give the wall `PATTERN.windows` instead (`facade` does).
 * @param {import('./geo.js').Geo} g
 * @param {Object} o
 */
export function win(g, o = {}) {
  if (g.far) return g;
  const w = o.w || 1.2, h = o.h || 2;
  const x = o.x || 0, y = o.y || 0, z = o.z || 0;
  const head = o.head || 'flat';
  const s = o.surround;
  const sw = s ? s.w || 0.2 : 0.04;
  g.push();
  const wallMat = g.cur.slice();
  const glass = { ...(o.glassMat || GLASS), aux: g.litAux(o.lit === undefined ? 0.35 : o.lit) };
  if (g.mid) {
    // flat frame and glass on the wall face
    const e = s ? sw : 0.06;
    if (o.trimMat) g.mat(o.trimMat);
    else if (!s) g.mat(o.frameMat || FRAME);
    if (s && s.mat) g.mat(s.mat);
    g.quad([x - w / 2 - e, y - e * 0.5, z + 0.04], [x + w / 2 + e, y - e * 0.5, z + 0.04], [x + w / 2 + e, y + h + e, z + 0.04], [x - w / 2 - e, y + h + e, z + 0.04]);
    g.mat(glass);
    g.pane({ x, y, w, h, z: z + 0.08, head, bars: o.bars || [2, 3], frame: (o.frameMat || FRAME).rgb, glass: o.glass, drawn: 1 });
    g.pop();
    return g;
  }
  const reveal = o.reveal === undefined ? 0.22 : o.reveal;
  const zr = z - reveal;
  // reveals
  const out = openingOutline({ x, y, w, h, head, rise: o.rise }, g.seg(10, 6));
  const keep = g.cur[7];
  g.cur[7] = Math.round(keep * 0.78);
  for (let i = 0; i < out.length; i++) {
    const a = out[i], b = out[(i + 1) % out.length];
    g.quad([a[0], a[1], z], [b[0], b[1], z], [b[0], b[1], zr], [a[0], a[1], zr]);
  }
  g.cur[7] = keep;
  // glass: one sheet behind everything (one pane = one light)
  g.mat(glass);
  g.pane({ x, y, w, h, z: zr, head, bars: o.bars || [2, 3], frame: (o.frameMat || FRAME).rgb, glass: o.glass });
  // frame and glazing bars
  g.mat(o.frameMat || FRAME);
  g.cur[3] = 100;
  const f = o.frame || 0.07, zf = zr + 0.035;
  const xl = x - w / 2, xr = x + w / 2, yt = y + h;
  const bar = (x0, y0, x1, y1) => g.quad([x0, y0, zf], [x1, y0, zf], [x1, y1, zf], [x0, y1, zf]);
  bar(xl, y, xl + f, yt);
  bar(xr - f, y, xr, yt);
  bar(xl + f, y, xr - f, y + f);
  if (head === 'flat') bar(xl + f, yt - f, xr - f, yt);
  const bars = o.bars || [2, 3];
  const bw = f * 0.55;
  const topStraight = head === 'flat' ? yt : head === 'round' ? yt - w / 2 : yt - (o.rise || w / 6);
  for (let i = 1; i < bars[0]; i++) {
    const bx = xl + (w * i) / bars[0];
    bar(bx - bw / 2, y + f, bx + bw / 2, yt - (head === 'flat' ? f : 0));
  }
  for (let j = 1; j < bars[1]; j++) {
    const by = y + ((topStraight - y) * j) / bars[1];
    bar(xl + f, by - bw / 2, xr - f, by + bw / 2);
  }
  if (head !== 'flat') bar(xl + f, topStraight - bw / 2, xr - f, topStraight + bw / 2);
  g.cur = wallMat.slice();
  dressing(g, { ...o, x, y, z, w, h }, sw);
  g.pop();
  return g;
}

const leaves0 = (o) => o.leaves || 2;

/**
 * A door or gate in a hole of the wall: leaves of planks or panels, an optional glazed transom, and the same
 * dressings as a window (`surround`, `pediment`, `keystone`).
 *
 * - `w`, `h`, `head`, `reveal` (0.3) as for a window; `y` = the threshold;
 * - `leaves`: 1 or 2 (default 2); `mat`: the leaves (default dark oak planks); `panels: [cols, rows]` per leaf
 *   draws raised panels near; `transom`: height of a glazed light above the leaves (0 = none), `lit`.
 * @param {import('./geo.js').Geo} g
 * @param {Object} o
 */
export function door(g, o = {}) {
  if (g.far) return g;
  const w = o.w || 1.6, h = o.h || 2.8;
  const x = o.x || 0, y = o.y || 0, z = o.z || 0;
  const head = o.head || 'flat';
  const s = o.surround;
  const sw = s ? s.w || 0.22 : 0.04;
  const wood = o.mat || { kind: KIND.wood, rgb: [74, 52, 38], pattern: PATTERN.planks, param: 14 };
  g.push();
  const wallMat = g.cur.slice();
  if (g.mid) {
    g.mat(wood);
    g.quad([x - w / 2, y, z + 0.06], [x + w / 2, y, z + 0.06], [x + w / 2, y + h, z + 0.06], [x - w / 2, y + h, z + 0.06]);
    g.pop();
    return g;
  }
  const reveal = o.reveal === undefined ? 0.3 : o.reveal;
  const zr = z - reveal;
  const out = openingOutline({ x, y, w, h, head, rise: o.rise }, g.seg(10, 6));
  const keep = g.cur[7];
  g.cur[7] = Math.round(keep * 0.72);
  for (let i = 0; i < out.length; i++) {
    const a = out[i], b = out[(i + 1) % out.length];
    if (i === 0) continue; // the threshold is the ground
    g.quad([a[0], a[1], z], [b[0], b[1], z], [b[0], b[1], zr], [a[0], a[1], zr]);
  }
  g.cur[7] = keep;
  const rise = head === 'round' ? w / 2 : head === 'segment' ? o.rise || w / 6 : 0;
  let tr = o.transom || 0;
  if (rise > 0 && tr < rise) tr = rise; // an arched head is always a fanlight or a fixed panel
  const lh = h - tr;
  const xl = x - w / 2, xr = x + w / 2;
  if (tr > 0) {
    if (o.transom === 0 && rise > 0) g.mat(wood);
    else g.mat({ ...GLASS, aux: g.litAux(o.lit === undefined ? 0.3 : o.lit) });
    // (glass over a door is bare)
    if (g.cur[0] === KIND.glass) g.pane({ x, y: y + lh, w, h: tr, z: zr, bars: [leaves0(o), 1], glass: 'church' });
    else g.quad([xl, y + lh, zr], [xr, y + lh, zr], [xr, y + h, zr], [xl, y + h, zr]);
    g.mat(o.frameMat || wood);
    g.quad([xl, y + lh - 0.05, zr + 0.04], [xr, y + lh - 0.05, zr + 0.04], [xr, y + lh + 0.05, zr + 0.04], [xl, y + lh + 0.05, zr + 0.04]);
  }
  g.mat(wood);
  g.quad([xl, y, zr], [xr, y, zr], [xr, y + lh, zr], [xl, y + lh, zr]);
  const leaves = o.leaves || 2;
  const lw = w / leaves;
  if (o.panels) {
    const [pc, pr] = o.panels;
    for (let l = 0; l < leaves; l++) {
      for (let i = 0; i < pc; i++) {
        for (let j = 0; j < pr; j++) {
          const cw = lw / pc, chh = lh / pr, m = Math.min(cw, chh) * 0.16;
          const px = xl + l * lw + i * cw, py = y + j * chh;
          g.push();
          g.mat({ pattern: 0 });
          box(g, { w: cw - 2 * m, h: chh - 2 * m, d: 0.03, x: px + cw / 2, y: py + m, z: zr + 0.015, open: 'k' });
          g.pop();
        }
      }
    }
  }
  if (leaves > 1) {
    g.mat({ kind: KIND.flat, rgb: [20, 16, 12], pattern: 0 });
    g.quad([x - 0.012, y, zr + 0.01], [x + 0.012, y, zr + 0.01], [x + 0.012, y + lh, zr + 0.01], [x - 0.012, y + lh, zr + 0.01]);
  }
  g.cur = wallMat.slice();
  dressing(g, { ...o, x, y, z, w, h, sill: false }, sw);
  g.pop();
  return g;
}

/**
 * Round window (oculus, lucarne): glass disc in a moulded ring. `x, y` = centre, `z` = wall plane, `r` = radius
 * of the opening. The wall is not cut: the glass sits 4 cm behind the ring on the wall face.
 * @param {import('./geo.js').Geo} g
 * @param {{r: number, x?: number, y?: number, z?: number, ring?: number, proj?: number, lit?: number, trimMat?: Object}} o
 */
export function oculus(g, o = {}) {
  if (g.far) return g;
  const r = o.r || 0.5, x = o.x || 0, y = o.y || 0, z = o.z || 0;
  const n = g.seg(16, 8);
  const pts = [];
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2;
    pts.push([x + r * Math.cos(a), y + r * Math.sin(a)]);
  }
  g.push();
  const keep = g.cur.slice();
  g.mat({ ...GLASS, aux: g.litAux(o.lit === undefined ? 0.3 : o.lit) });
  g.face(pts.map((p) => [p[0], p[1], z + 0.03]));
  g.cur = keep;
  if (o.trimMat) g.mat(o.trimMat);
  const rw = o.ring || r * 0.22, rp = o.proj || 0.07;
  if (g.near) sweepV(g, { path: pts.slice().reverse(), closed: true, profile: [[0, 0], [rp, 0], [rp, rw * 0.6], [rp * 0.4, rw], [0, rw]], z });
  else {
    const outer = pts.map((p) => [x + (p[0] - x) * (1 + rw / r), y + (p[1] - y) * (1 + rw / r)]);
    for (let i = 0; i < n; i++) {
      const j = (i + 1) % n;
      g.quad([pts[i][0], pts[i][1], z + 0.04], [outer[i][0], outer[i][1], z + 0.04], [outer[j][0], outer[j][1], z + 0.04], [pts[j][0], pts[j][1], z + 0.04]);
    }
  }
  g.pop();
  return g;
}
