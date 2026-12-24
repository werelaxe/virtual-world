/**
 * The sculptural parts of the Nakhimov School front: the big segment gable with its trophies and crown, the clock in its cartouche, the
 * Rococo frame with the bust of Peter the Great, the portals. Each round x = 0 in the frame of its wall. Pure, worker-safe.
 */
import { cartouche } from '../../../../world/landmark/ext/south-west/common.js';
import { stroke, scroll, leaf } from '../passage/ornament.js';
import { rect, relief } from './front.js';

/** The curve of a gable `half` wide on each side, from `y0` to `y1`: a segment, `n` steps, left to right. */
export function gableArc(half, y0, y1, n) {
  const h = y1 - y0, R = (half * half + h * h) / (2 * h), a = Math.atan2(half, R - h), out = [];
  for (let i = 0; i <= n; i++) {
    const t = -a + (2 * a * i) / n;
    out.push([R * Math.sin(t), y1 - R + R * Math.cos(t)]);
  }
  return out;
}

/** A gable: the field at `z`, a heavy round moulding on its curve, tin over the vault that runs `depth` back. */
export function arcGable(g, m, { half, y0, y1, z, depth, band, field, back }) {
  const arc = gableArc(half, y0, y1, g.seg(20, 10, 6));
  g.mat(field || m.white).face([...arc.slice().reverse().map((p) => [p[0], p[1], z])], { concave: true });
  if (!g.far) {
    g.mat(m.white).sweepV({ path: arc, z, profile: g.near ? [[0, -band], [0.1, -band + 0.02], [0.12, -band + 0.12], [0.3, -band + 0.24], [0.34, -0.2], [0.42, -0.12], [0.42, 0], [0, 0.02]] : [[0, -band], [0.3, -band + 0.2], [0.42, 0], [0, 0.02]], caps: true });
  }
  const zf = g.far ? z : z + 0.4;
  g.mat(m.roof);
  if (back) g.face(arc.map((p) => [p[0], p[1], z - depth]), { concave: true });
  for (let i = 0; i + 1 < arc.length; i++) {
    const [a, b] = [arc[i], arc[i + 1]];
    g.quad([a[0], a[1] + 0.02, zf], [b[0], b[1] + 0.02, zf], [b[0], b[1] + 0.02, z - depth], [a[0], a[1] + 0.02, z - depth]);
  }
}

/** The field of the big gable: the arms under the crown, volutes, banners and weapons to both sides; feet of it at `y`. */
export function trophies(g, m, y, z, k = 1) {
  if (g.far) return;
  g.push().at(0, y, z).scale(k, k, 1).mat(m.white);
  // the shield: an oval field in a rim, small shields and a cross of anchors on it
  g.push().at(0, 1.62, 0.02);
  g.push().scale(0.86, 1.08, 0.34).ball({ r: 1, segments: g.seg(16, 8), rings: g.seg(8, 4) }).pop();
  if (g.near) {
    g.push().rotX(90).scale(0.86, 1, 1.08).torus({ R: 0.98, r: 0.12, y: 0.1, segments: 22, tube: 5 }).pop();
    g.push().at(0, 0, 0.3);
    for (const s of [-1, 1]) {
      g.tube({ path: [[-s * 0.4, 0.5, 0], [0, 0, 0.1], [s * 0.42, -0.55, -0.02]], r: 0.05, segments: 5 });
      stroke(g, scroll(s * 0.36, -0.52, 0.2, s > 0 ? 200 : -20, s * 0.45, 6, 0.9), 0.09, 0.09);
    }
    g.pop();
  }
  g.pop();
  // the crown
  g.push().at(0, 3.12, 0.12).scale(1, 1, 0.55);
  g.lathe({ profile: [[0.52, 0], [0.56, 0.1], [0.5, 0.18], [0.66, 0.42], [0.58, 0.62], [0.24, 0.72], [0.07, 0.75], [0.07, 0.86], [0, 0.9]], segments: g.seg(14, 7) });
  if (g.near) for (const a of [-60, -30, 0, 30, 60]) {
    const c = Math.sin((a * Math.PI) / 180), d = Math.cos((a * Math.PI) / 180);
    g.ball({ r: 0.1, x: 0.6 * c, y: 0.3, z: 0.6 * d, segments: 6, rings: 4 });
  }
  g.pop();
  if (g.mid) {
    const half = [[1.2, 0.2], [4.6, 0.25], [3.6, 1.7], [1.6, 2.9]];
    g.face(half.map((p) => [p[0], p[1], 0.12]));
    g.face(half.slice().reverse().map((p) => [-p[0], p[1], 0.12]));
    g.pop();
    return;
  }
  for (const s of [-1, 1]) {
    g.push();
    if (s < 0) g.mirrorX();
    // two big volutes that carry the crown
    stroke(g, scroll(1.4, 2.75, 0.58, -40, 1.35, 16), 0.32, 0.34, 0.26, 0.16);
    stroke(g, [[1.15, 0.35], [1.62, 0.9], [1.72, 1.6], [1.55, 2.2], [1.1, 2.6]], 0.3, 0.24, 0.2, 0.2);
    // spears and flagstaffs in a fan
    for (const [a, l] of [[55, 3.2], [38, 3.7], [21, 4.2]]) {
      const c = Math.cos((a * Math.PI) / 180), d = Math.sin((a * Math.PI) / 180);
      const p0 = [0.9, 0.3, 0.06], p1 = [0.9 + c * l * 0.92, 0.3 + d * l * 0.82, 0.16];
      g.tube({ path: [p0, p1], r: 0.045, segments: 5 });
      leaf(g, p1[0] - c * 0.1, p1[1] - d * 0.1, 0.4, a, 0, 0.2, 0.14, 2);
    }
    // a mask of drapery between the volute and the shield, clouds of leaves under it
    for (const [x, yy, rx, ry] of [[1.05, 0.25, 0.5, 0.22], [1.95, 0.2, 0.55, 0.24], [2.9, 1.05, 0.45, 0.3], [2.0, 1.55, 0.4, 0.4], [3.6, 0.55, 0.5, 0.28], [0.7, 3.0, 0.4, 0.2]]) {
      g.push().at(x, yy, 0.02).scale(rx, ry, 0.2);
      g.ball({ r: 1, segments: 9, rings: 5 });
      g.pop();
    }
    // the banners hang from the staffs in folds
    for (const [x, yy, w, h, r] of [[2.1, 2.0, 0.85, 1.0, 30], [2.95, 1.4, 0.95, 0.85, 18], [3.75, 0.85, 0.9, 0.6, 8]]) {
      g.push().at(x, yy, 0.08).rotZ(r);
      for (let i = 0; i < 4; i++) {
        const t = (i - 1.5) / 4;
        stroke(g, [[t * w, 0.1], [t * w + 0.06, -h * 0.35], [t * w - 0.05, -h * 0.75], [t * w + 0.04, -h * (0.95 - 0.1 * i)]], w / 3.4, 0.16, w / 4, w / 4.6);
      }
      g.pop();
    }
    // a gun barrel and balls at the foot
    g.push().at(3.0, 0.42, 0.18).rotZ(-82);
    g.lathe({ profile: [[0, -1.1], [0.16, -1.08], [0.2, -1.0], [0.18, -0.4], [0.14, 0.7], [0.19, 0.78], [0.19, 0.88], [0, 0.88]], segments: 8 });
    g.pop();
    for (const [x, yy] of [[4.2, 0.16], [4.5, 0.16], [4.35, 0.42]]) g.ball({ r: 0.16, x, y: yy, z: 0.1, segments: 7, rings: 5 });
    // big curling leaves fill the field from the crown down to the corners
    for (const [x, yy, r, a, t] of [[2.3, 2.35, 0.42, 150, -1.2], [3.25, 1.75, 0.38, 140, -1.2], [4.2, 0.95, 0.34, 130, -1.2], [2.3, 1.05, 0.4, 210, 1.2]]) {
      stroke(g, scroll(x, yy, r, a, t, 11), 0.2, 0.2, 0.12, 0.1);
      for (let i = 0; i < 4; i++) leaf(g, x + 0.3 * Math.cos(i * 1.4), yy + 0.3 * Math.sin(i * 1.4), 0.62, i * 80 - 20, 60, 0.24, 0.17, 4);
    }
    for (let i = 0; i < 7; i++) leaf(g, 1.2 + i * 0.55, 3.0 - i * 0.36, 0.72, -10 - i * 6, -40, 0.28, 0.2, 4);
    for (let i = 0; i < 5; i++) leaf(g, 0.75 + i * 0.06, 0.7 + i * 0.45, 0.6, 20 + i * 14, 60, 0.26, 0.2, 4);
    // acanthus along the foot
    for (let i = 0; i < 6; i++) leaf(g, 1.3 + i * 0.62, 0.12, 0.75, 60 - i * 7, -70, 0.26, 0.16, 4);
    g.pop();
  }
  g.pop();
}

/** The clock over the bust: a dial `r` in a white cartouche that comes down from the gable at `yTop`; its middle at `y`. */
export function clockPiece(g, m, y, yTop, r) {
  const L = [[1.5, yTop + 1.1], [2.0, yTop + 0.55], [2.15, yTop], [2.0, y + 1.4], [1.78, y + 0.6], [1.78, y - 0.4], [1.98, y - 1.1], [2.08, y - 1.9], [1.9, y - 2.5], [1.62, y - 2.55], [1.42, y - 1.9], [1.25, y - 1.45], [0.85, y - 1.75], [0.4, y - 1.9], [0, y - 2.2]];
  const pts = [...L.slice(0, -1).map((p) => [-p[0], p[1]]), ...L.slice().reverse()];
  g.mat(m.white);
  g.extrude({ pts, z0: 0, z1: 0.24 });
  g.push().at(0, 0, 0.1);
  if (g.near) {
    g.push().at(0, 0, 0.14);
    for (const s of [-1, 1]) {
      g.push();
      if (s < 0) g.mirrorX();
      stroke(g, [[1.35, yTop + 0.6], [1.75, yTop - 0.1], [1.72, y + 1.5], [1.6, y + 0.9]], 0.34, 0.18, 0.2, 0.2);
      for (let i = 0; i < 4; i++) leaf(g, 0.3 + i * 0.38, yTop - 0.5 + i * 0.08, 0.7, 70 - i * 12, -60, 0.26, 0.18, 4);
      stroke(g, scroll(1.62, y - 1.35, 0.3, 80, -1.3, 12), 0.16, 0.12, 0.14, 0.08);
      for (const [yy, l, a] of [[y + 0.4, 0.8, -98], [y - 0.4, 0.7, -80], [y - 1.6, 0.8, -92], [y - 1.6, 0.6, -70]]) leaf(g, 1.74, yy, l, a, 24, 0.24, 0.12, 4);
      for (let i = 0; i < 4; i++) leaf(g, 0.25 + i * 0.3, y - 1.42 + i * 0.06, 0.5, -95 + i * 16, 25, 0.18, 0.1, 3);
      leaf(g, 0.1, y + r + 0.35, 1.0, 15, -45, 0.3, 0.16, 5);
      leaf(g, 0.2, y + r + 0.6, 0.9, 55, -60, 0.26, 0.16, 5);
      g.pop();
    }
    g.pop();
  }
  g.clock({ r, x: 0, y, z: 0.15, face: '#C9C2A8', ink: '#23211E', rimMat: m.white });
  g.pop();
  if (g.near) {
    // the ring of the dial stands out
    g.mat(m.white).push().at(0, y, 0.3).rotX(90);
    g.torus({ R: r * 1.09, r: 0.09, segments: 28, tube: 6 });
    g.pop();
  }
}

/** The bust of Peter the Great in a blue niche with a frame of shells and flames; the foot of the frame at `y`. */
export function peter(g, m, y) {
  if (g.far) {
    g.mat(m.white).box({ w: 3.4, h: 4.3, d: 0.15, y: y + 0.1, z: 0.075, open: 'k' });
    g.mat(m.bronze).box({ w: 1.7, h: 2.2, d: 0.3, y: y + 1.9, z: 0.3, open: 'k' });
    return;
  }
  const n = g.near ? 36 : 14, cy = y + 2.95, inner = [], outer = [];
  for (let i = 0; i < n; i++) {
    const a = (i / n) * 2 * Math.PI, c = Math.cos(a), s = Math.sin(a);
    inner.push([1.08 * c, cy + 1.36 * s]);
    const wave = 1 + (g.near ? 0.06 * Math.cos(9 * a) : 0), low = s < -0.2 ? 1 + (-0.2 - s) * 0.42 : 1;
    outer.push([1.72 * wave * c * (s < 0 ? 1.06 : 0.98), cy + 1.84 * wave * s * low]);
  }
  // the frame: a slab between the two outlines, thicker inside
  g.mat(m.white);
  for (let i = 0; i < n; i++) {
    const j = (i + 1) % n, a = outer[i], b = outer[j], c = inner[j], d = inner[i];
    const mid = (p, q) => [p[0] * 0.35 + q[0] * 0.65, p[1] * 0.35 + q[1] * 0.65, 0.3];
    const e = mid(a, d), f = mid(b, c);
    g.quad([a[0], a[1], 0.02], [b[0], b[1], 0.02], f, e);
    g.quad(e, f, [c[0], c[1], 0.12], [d[0], d[1], 0.12]);
    g.quad([d[0], d[1], 0.12], [c[0], c[1], 0.12], [c[0], c[1], 0.02], [d[0], d[1], 0.02]);
  }
  g.mat(m.niche).face(inner.map((p) => [p[0], p[1], 0.03]));
  if (g.near) {
    g.push().at(0, 0, 0.1).mat(m.white);
    for (const s of [-1, 1]) {
      g.push();
      if (s < 0) g.mirrorX();
      // a rocaille border: short curling tongues that all sweep upwards
      for (let i = 0; i < 9; i++) {
        const a = -0.5 + i * 0.22, x = 1.4 * Math.cos(a), yy = cy + 1.58 * Math.sin(a);
        leaf(g, x, yy, 0.5, 40 + (a * 180) / Math.PI * 0.75, 75, 0.34, 0.24, 5);
        if (i % 2 === 0) stroke(g, scroll(x + 0.16, yy, 0.17, (a * 180) / Math.PI + 160, -1.1, 8), 0.1, 0.2, 0.09, 0.07);
      }
      // shells and clouds under the niche
      stroke(g, scroll(0.62, cy - 1.75, 0.42, 150, -1.3, 12), 0.24, 0.3, 0.2, 0.12);
      stroke(g, scroll(1.4, cy - 1.95, 0.4, 60, -1.2, 12), 0.22, 0.24, 0.2, 0.12);
      stroke(g, [[0.05, cy - 1.45], [0.7, cy - 1.3], [1.25, cy - 1.42], [1.7, cy - 1.25]], 0.24, 0.32, 0.16, 0.12);
      for (let i = 0; i < 5; i++) leaf(g, 0.2 + i * 0.34, cy - 2.05 - (i % 2) * 0.1, 0.62, -70 + i * 22, 40, 0.24, 0.18, 4);
      g.pop();
    }
    for (const [x, yy, r] of [[0, cy + 1.62, 0.34], [-0.34, cy + 1.58, 0.24], [0.34, cy + 1.58, 0.24], [0, cy - 1.7, 0.34]]) {
      g.push().at(x, yy, 0.12).scale(1, 0.8, 0.5);
      g.ball({ r, segments: 9, rings: 6 });
      g.pop();
    }
    g.pop();
  }
  g.push().at(0, cy - 1.42, 0.42).scale(1, 1, 0.72).mat(m.bronze);
  g.bust({ h: 2.62, socle: false, face: 'mature', hair: 'curls', moustache: true, build: 'stout', clothed: 'coat', drape: true, look: 14, detail: 'medium' });
  if (g.near) {
    // the long hair falls on the shoulders
    for (const s of [-1, 1]) for (const [x, y1, z1, y2, r] of [[0.36, 2.1, 0.02, 1.55, 0.13], [0.43, 1.9, -0.08, 1.42, 0.13], [0.33, 2.25, -0.1, 1.5, 0.15], [0.42, 1.62, 0.08, 1.36, 0.1]]) {
      const pts = [];
      for (let i = 0; i <= 6; i++) pts.push([s * (x + 0.045 * Math.sin(i * 1.9 + x * 20)), y1 + ((y2 - y1) * i) / 6, z1 + 0.04 * Math.cos(i * 1.7)]);
      g.tube({ path: pts, radii: pts.map((_, i) => r * (i === 0 || i === 6 ? 0.45 : 1)), segments: 6 });
    }
  }
  g.pop();
}

/** Leaves of a door with a glazed fanlight in an arched opening `w` x `h`, `z` = the plane of the leaves. */
function doors(g, m, w, h, y, z) {
  const sp = h - w / 2;
  g.mat({ ...m.pane, aux: g.litAux(0.9) }).glass('shop');
  g.pane({ x: 0, y, w, h, z, head: 'round', bars: [2, 3], frame: m.oak.rgb, drawn: g.mid ? 1 : undefined });
  g.glass();
  g.mat(m.oak);
  if (g.mid) {
    // the leaves over the glass: their lower half, the rail under the fanlight, the post
    rect(g, -w / 2, w / 2, y, y + sp * 0.45, z + 0.1);
    rect(g, -w / 2, w / 2, y + sp - 0.12, y + sp + 0.12, z + 0.1);
    for (const x of [-w / 2 + 0.1, 0, w / 2 - 0.1]) rect(g, x - 0.1, x + 0.1, y + sp * 0.45, y + sp - 0.12, z + 0.1);
    return;
  }
  const zz = z + 0.05;
  for (const x of [-w / 2 + 0.08, 0, w / 2 - 0.08]) g.box({ w: x ? 0.16 : 0.2, h: sp, d: 0.09, x, y, z: zz, open: 'ktb' });
  for (const s of [-1, 1]) {
    g.box({ w: w / 2, h: sp * 0.42, d: 0.07, x: (s * w) / 4, y, z: zz - 0.01, open: 'klrb' });
    g.box({ w: w * 0.3, h: sp * 0.27, d: 0.03, x: s * w * 0.245, y: y + sp * 0.075, z: zz + 0.035, open: 'k' });
    g.box({ w: w / 2, h: 0.14, d: 0.07, x: (s * w) / 4, y: y + sp * 0.84, z: zz - 0.01, open: 'klr' });
    g.box({ w: 0.05, h: sp * 0.42, d: 0.05, x: (s * w) / 4, y: y + sp * 0.42, z: zz - 0.01, open: 'ktb' });
  }
  g.box({ w, h: 0.2, d: 0.13, y: y + sp - 0.1, z: zz + 0.02, open: 'klr' });
  // the bars of the fanlight
  for (const a of [45, 90, 135]) {
    g.push().at(0, y + sp, zz).rotZ(a - 90);
    g.box({ w: 0.05, h: w / 2, d: 0.04, open: 'ktb' });
    g.pop();
  }
}

/** The box of a portal standing `d` out of the wall with an arched way in it. */
function doorBox(g, m, W, H, w, h, d) {
  g.mat(m.white).wallOpenings({ x0: -W / 2, y0: 0, w: W, h: H, z: d, holes: [{ x: 0, y: 0.12, w, h, head: 'round' }], depth: d - 0.02 });
  g.quad([-W / 2, 0, 0], [-W / 2, 0, d], [-W / 2, H, d], [-W / 2, H, 0]);
  g.quad([W / 2, 0, d], [W / 2, 0, 0], [W / 2, H, 0], [W / 2, H, d]);
  doors(g, m, w, h, 0.12, 0.03);
}

/** A portal of the north pavilion: an arch between two strips, a curved pediment full of stucco on it, 6.9 high. */
export function sidePortal(g, m) {
  if (g.far) {
    g.mat(m.white).box({ w: 4.1, h: 5.2, d: 0.4, z: 0.2, open: 'kb' });
    g.mat(m.oak);
    rect(g, -1.0, 1.0, 0.1, 4.4, 0.43);
    return;
  }
  const d = 0.42, W = 4.1;
  doorBox(g, m, W, 4.86, 2.05, 4.45, d);
  g.mat(m.white);
  for (const s of [-1, 1]) {
    g.box({ w: 0.62, h: 4.86, d: 0.14, x: s * 1.68, z: d + 0.07, open: 'kb' });
    g.box({ w: 0.76, h: 0.5, d: 0.22, x: s * 1.68, z: d + 0.11, open: 'kb' });
    if (g.near) g.box({ w: 0.36, h: 0.5, d: 0.06, x: s * 1.68, y: 4.1, z: d + 0.17, open: 'k' });
  }
  if (g.near) {
    const arch = [[-1.025, 0.12]];
    for (let i = 0; i <= 12; i++) arch.push([-1.025 * Math.cos((Math.PI * i) / 12), 3.545 + 1.025 * Math.sin((Math.PI * i) / 12)]);
    arch.push([1.025, 0.12]);
    g.sweepV({ path: arch, z: d, profile: [[0, 0], [0.09, 0], [0.09, 0.14], [0.04, 0.2], [0, 0.24]], caps: true });
  }
  // entablature: blocks on the strips, over them the round pediment
  for (const s of [-1, 1]) g.sweep({ path: s < 0 ? [[-W / 2 - 0.02, 0], [-W / 2 - 0.02, d + 0.16], [-1.3, d + 0.16], [-1.3, d]] : [[1.3, d], [1.3, d + 0.16], [W / 2 + 0.02, d + 0.16], [W / 2 + 0.02, 0]], y: 4.72, profile: [[0, 0], [0.04, 0.02], [0.1, 0.16], [0.16, 0.2], [0.16, 0.3], [-0.4, 0.32]], caps: false });
  const arc = [], n = g.near ? 14 : 8;
  for (let i = 0; i <= n; i++) {
    const t = (i / n) * 2 - 1;
    arc.push([t * 2.0, 5.55 + 1.2 * Math.sqrt(Math.max(0, 1 - Math.abs(t) ** 2.3)) - 0.5]);
  }
  g.face([[-2.0, 4.86, d - 0.06], [2.0, 4.86, d - 0.06], ...arc.slice().reverse().map((p) => [p[0], p[1], d - 0.06])], { concave: true });
  g.sweepV({ path: arc, z: d - 0.06, profile: g.near ? [[0, -0.22], [0.1, -0.2], [0.22, -0.08], [0.3, -0.04], [0.3, 0.06], [0, 0.08]] : [[0, -0.2], [0.3, -0.06], [0.3, 0.06], [0, 0.08]], caps: true });
  g.mat(m.tin);
  for (let i = 0; i < n; i++) g.quad([arc[i][0], arc[i][1] + 0.07, d + 0.23], [arc[i + 1][0], arc[i + 1][1] + 0.07, d + 0.23], [arc[i + 1][0], arc[i + 1][1] + 0.12, 0], [arc[i][0], arc[i][1] + 0.12, 0]);
  if (g.near) {
    g.push().at(0, 5.5, d - 0.04).mat(m.white);
    cartouche(g, { w: 1.0, h: 1.0 });
    for (const s of [-1, 1]) {
      g.push();
      if (s < 0) g.mirrorX();
      stroke(g, scroll(0.86, 0.1, 0.3, 200, -1.3, 10), 0.13, 0.12, 0.1, 0.08);
      leaf(g, 0.5, -0.25, 0.9, 20, -60, 0.22, 0.12, 5);
      leaf(g, 0.6, -0.4, 1.0, 0, 18, 0.18, 0.1, 5);
      g.pop();
    }
    g.pop();
  }
}

/** The main portal in the long part: a high door between pilasters under a broken curling pediment with a shield, 6.5 high. */
export function mainPortal(g, m) {
  if (g.far) {
    g.mat(m.white).box({ w: 3.3, h: 6.0, d: 0.4, z: 0.2, open: 'kb' });
    g.mat(m.oak);
    rect(g, -0.85, 0.85, 0.1, 3.9, 0.43);
    return;
  }
  const d = 0.42, W = 3.0;
  doorBox(g, m, W, 4.4, 1.7, 3.95, d);
  g.mat(m.white);
  for (const s of [-1, 1]) {
    g.box({ w: 0.56, h: 4.2, d: 0.16, x: s * 1.22, z: d + 0.08, open: 'kb' });
    g.box({ w: 0.7, h: 0.62, d: 0.24, x: s * 1.22, z: d + 0.12, open: 'kb' });
    if (g.near) relief(g, m, s * 1.22, 3.75, 0.55, 0.8, d + 0.17);
  }
  g.sweep({ path: [[-W / 2 - 0.05, 0], [-W / 2 - 0.05, d + 0.18], [W / 2 + 0.05, d + 0.18], [W / 2 + 0.05, 0]], y: 4.2, profile: [[0, 0], [0.05, 0.02], [0.05, 0.3], [0.2, 0.42], [0.2, 0.56], [-0.6, 0.6]], caps: false });
  // the attic of the portal and its two curling shoulders
  const L = [[1.65, 4.75], [1.65, 5.1], [1.35, 5.2], [1.12, 5.5], [1.1, 5.85], [1.42, 5.95], [1.4, 6.12], [0.95, 6.18], [0.6, 6.42], [0, 6.52]];
  g.extrude({ pts: [...L.slice(0, -1).map((p) => [-p[0], p[1]]), ...L.slice().reverse()], z0: 0.02, z1: d + 0.02 });
  if (g.near) {
    g.push().at(0, 0, d + 0.02);
    for (const s of [-1, 1]) {
      g.push();
      if (s < 0) g.mirrorX();
      stroke(g, scroll(1.32, 5.02, 0.24, 90, -1.3, 10), 0.13, 0.14, 0.1, 0.06);
      stroke(g, [[1.4, 6.02], [1.0, 6.05], [0.62, 6.28], [0, 6.38]], 0.2, 0.2, 0.18, 0.2);
      stroke(g, [[1.12, 5.9], [1.08, 5.4], [1.3, 5.1]], 0.16, 0.12);
      leaf(g, 0.5, 5.0, 0.6, 15, 35, 0.18, 0.1, 4);
      g.pop();
    }
    g.pop();
  }
  // the dark shield
  g.mat(m.plate).push().at(0, 5.5, d + 0.05).scale(0.52, 0.42, 0.12);
  g.ball({ r: 1, segments: g.seg(14, 8), rings: g.seg(6, 4) });
  g.pop();
}

/** An iron lantern on a short arm. */
export function wallLamp(g, m, x, y) {
  if (g.far) return;
  g.push().at(x, y, 0).mat(m.iron);
  g.box({ w: 0.12, h: 0.3, d: 0.05, z: 0.025, open: 'k' });
  g.box({ w: 0.04, h: 0.04, d: 0.3, y: 0.24, z: 0.17 });
  g.push().at(0, 0, 0.3);
  if (g.near) {
    g.lathe({ profile: [[0.02, 0.3], [0.17, 0.14], [0.17, 0.12]].reverse(), sides: 6 });
    g.lathe({ profile: [[0.03, -0.26], [0.09, -0.2]], sides: 6 });
  }
  g.mat(m.lamp).lathe({ profile: [[0.09, -0.2], [0.14, 0.12], [0.02, 0.13]], sides: g.near ? 6 : 4 });
  g.pop();
  g.pop();
}
