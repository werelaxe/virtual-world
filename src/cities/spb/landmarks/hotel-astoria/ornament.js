/**
 * Hotel Astoria: the ornament of the fronts (Lidval's neoclassicism of 1911): festoons with little heads, round reliefs with
 * sprays, fluted pilasters, balconies, urns, the masks over the arches, the red awnings. Everything faces +z and stands on
 * the wall plane z = 0 of the current frame, in the current material unless named. Pure, worker-safe.
 */
import { stroke, leaf, scroll } from '../passage/ornament.js';

const TAU = Math.PI * 2;

/** A flat raised panel `w` x `h` from `y` up; `cut`: the lower corners cut off. */
export function panel(g, x, y, w, h, d = 0.04, cut = 0) {
  const a = x - w / 2, b = x + w / 2;
  const pts = cut ? [[a, y + cut], [a + cut, y + cut], [a + cut, y], [b - cut, y], [b - cut, y + cut], [b, y + cut], [b, y + h], [a, y + h]] : [[a, y], [b, y], [b, y + h], [a, y + h]];
  g.extrude({ pts, z0: 0, z1: d, back: false });
}

/** A hanging festoon between two points at the height `y`. */
export function festoon(g, x0, x1, y, sag, w, d) {
  const pts = [];
  for (let i = 0; i <= 10; i++) {
    const t = i / 10;
    pts.push([x0 + (x1 - x0) * t, y - sag * 4 * t * (1 - t)]);
  }
  stroke(g, pts, w, d, w * 0.35, w * 0.35);
}

/** A string of flowers and leaves hanging down beside a window. */
export function drop(g, x, y0, y1, w, d) {
  const n = Math.max(3, Math.round((y1 - y0) / 0.24));
  for (let i = 0; i < n; i++) {
    const y = y0 + ((i + 0.5) * (y1 - y0)) / n, r = (w / 2) * (0.75 + 0.25 * ((i * 7) % 3) * 0.5);
    g.push().at(x, y, 0).scale(r, ((y1 - y0) / n) * 0.56, d);
    g.ball({ r: 1, segments: 6, rings: 3 });
    g.pop();
  }
}

/** A carved head, `h` high, centred: the masks on the keystones and the little faces of the panels. */
export function mask(g, x, y, h, fine = true) {
  g.push().at(x, y, 0);
  g.push().scale(h * 0.36, h * 0.5, h * 0.34);
  g.ball({ r: 1, segments: fine ? 9 : 6, rings: fine ? 6 : 3 });
  g.pop();
  if (fine) {
    g.push().at(0, h * 0.3, h * 0.04).scale(h * 0.46, h * 0.3, h * 0.36);
    g.ball({ r: 1, segments: 9, rings: 4 }); // the hair
    g.pop();
    g.wedge({ w: h * 0.12, h: h * 0.24, d: h * 0.14, x: 0, y: -h * 0.12, z: h * 0.36, apex: 0.2 });
    g.box({ w: h * 0.44, h: h * 0.05, d: h * 0.1, x: 0, y: h * 0.1, z: h * 0.31, open: 'k' }); // the brow
    g.box({ w: h * 0.2, h: h * 0.05, d: h * 0.08, x: 0, y: -h * 0.24, z: h * 0.29, open: 'k' }); // the mouth
    for (const s of [-1, 1]) leaf(g, s * h * 0.28, h * 0.24, h * 0.75, s < 0 ? -110 : -70, s * 25, h * 0.2, h * 0.2);
  }
  g.pop();
}

/** The round relief with two sprays that lies on the shelf over a window. */
export function medallion(g, y) {
  g.push().at(0, y + 0.24, 0).rotX(90);
  g.lathe({ profile: [[0.25, 0], [0.25, 0.1], [0.2, 0.13], [0.17, 0.09], [0, 0.09]], segments: 14 });
  g.pop();
  mask(g, 0, y + 0.24, 0.26, false);
  for (const s of [-1, 1]) {
    leaf(g, s * 0.2, y + 0.3, 0.6, s < 0 ? 200 : -20, s * -10, 0.2, 0.13, 5);
    leaf(g, s * 0.22, y + 0.16, 0.42, s < 0 ? 185 : -5, s * -4, 0.14, 0.1, 4);
  }
}

/** A fluted pilaster `w` wide between `y0` and `y1`: a plain foot, seven shallow flutes, a band with two small scrolls for a capital. */
export function fluted(g, x, w, y0, y1, proj = 0.1, n = 7) {
  const a = x - w / 2, b = x + w / 2;
  if (g.mid) {
    g.box({ w, h: y1 - y0, d: proj, x, y: y0, z: proj / 2, open: 'ktb' });
    return;
  }
  const foot = y0 + 0.62, cap = y1 - 0.62;
  g.box({ w: w + 0.04, h: foot - y0, d: proj + 0.02, x, y: y0, z: (proj + 0.02) / 2, open: 'kb' });
  const m = 0.075, pitch = (w - 2 * m) / n, gw = pitch * 0.58, dep = 0.03;
  const q = (xa, za, xb, zb) => g.quad([xa, foot, za], [xb, foot, zb], [xb, cap, zb], [xa, cap, za]);
  q(a, 0, a, proj);
  let px = a;
  for (let i = 0; i < n; i++) {
    const c = a + m + pitch * (i + 0.5);
    q(px, proj, c - gw / 2, proj);
    const keep = g.cur[7];
    g.cur[7] = Math.round(keep * 0.94);
    q(c - gw / 2, proj, c, proj - dep);
    q(c, proj - dep, c + gw / 2, proj);
    g.cur[7] = keep;
    px = c + gw / 2;
  }
  q(px, proj, b, proj);
  q(b, proj, b, 0);
  g.box({ w: w + 0.02, h: 0.52, d: proj, x, y: cap, z: proj / 2, open: 'kb' });
  g.box({ w: w + 0.12, h: 0.1, d: proj + 0.07, x, y: y1 - 0.1, z: (proj + 0.07) / 2, open: 'k' });
  g.push().at(0, 0, proj);
  for (const s of [-1, 1]) stroke(g, scroll(x + s * (w / 2 - 0.2), cap + 0.3, 0.14, s < 0 ? 60 : 120, s * 1.2, 9), 0.05, 0.05);
  g.pop();
}

/** One baluster, `h` high. */
export function baluster(g, h, r = 0.075) {
  g.lathe({ profile: [[r * 0.95, 0], [r * 0.95, h * 0.1], [r * 0.5, h * 0.18], [r * 1.05, h * 0.42], [r * 0.5, h * 0.8], [r * 0.95, h * 0.9], [r * 0.95, h]], segments: 6, capTop: false, capBottom: false });
}

/** The little stone balcony of the third floor: slab, two end posts, balusters, rail; `w` wide, `d` deep, from `y`. */
export function balcony(g, y, w, d) {
  g.sweep({ path: [[-w / 2, 0], [-w / 2, d - 0.06], [w / 2, d - 0.06], [w / 2, 0]], y, profile: [[-0.14, 0], [0, 0.08], [0.06, 0.12], [0.06, 0.25]], caps: false });
  g.quad([-w / 2 - 0.06, y + 0.25, d], [w / 2 + 0.06, y + 0.25, d], [w / 2 + 0.06, y + 0.25, 0], [-w / 2 - 0.06, y + 0.25, 0]);
  g.quad([-w / 2 + 0.14, y, 0], [w / 2 - 0.14, y, 0], [w / 2 - 0.14, y, d - 0.2], [-w / 2 + 0.14, y, d - 0.2]);
  const top = y + 1.05;
  for (const s of [-1, 1]) g.box({ w: 0.2, h: 0.72, d: d - 0.06, x: s * (w / 2 - 0.1), y: y + 0.25, z: (d - 0.06) / 2, open: 'ktb' });
  g.box({ w: w + 0.06, h: 0.12, d, x: 0, y: top - 0.1, z: d / 2, open: 'k' });
  g.box({ w: w - 0.4, h: 0.08, d: 0.16, x: 0, y: y + 0.25, z: d - 0.16, open: 'kb' });
  if (g.near) {
    const p = g.part((q) => baluster(q, 0.63));
    const n = Math.round((w - 0.4) / 0.23);
    for (let i = 0; i < n; i++) g.put(p, -w / 2 + 0.2 + ((i + 0.5) * (w - 0.4)) / n, y + 0.33, d - 0.16);
  } else g.box({ w: w - 0.4, h: 0.7, d: 0.05, x: 0, y: y + 0.25, z: d - 0.16, open: 'ktb' });
}

/** The great balcony with cut-off corners on two scrolled consoles. */
export function polyBalcony(g, y, w, d) {
  const c = 0.55;
  const path = [[-w / 2, 0], [-w / 2, d - c], [-w / 2 + c, d], [w / 2 - c, d], [w / 2, d - c], [w / 2, 0]];
  g.prism({ pts: path, y0: y, y1: y + 0.26 });
  g.sweep({ path, y: y + 0.1, profile: [[0, 0], [0.07, 0.05], [0.07, 0.16], [0, 0.16]], caps: false });
  g.sweep({ path, y: y + 0.98, profile: [[-0.2, 0], [0.04, 0], [0.04, 0.13], [-0.2, 0.13], [-0.2, 0]], caps: false });
  g.sweep({ path, y: y + 0.26, profile: [[0, 0], [0, 0.08], [-0.16, 0.08], [-0.16, 0]], caps: false });
  for (const p of path.slice(1, 5)) g.box({ w: 0.2, h: 0.72, d: 0.2, x: p[0] * 0.965, y: y + 0.26, z: p[1] - 0.09, open: 'tb' });
  const b = g.near ? g.part((q) => baluster(q, 0.64)) : null;
  for (let i = 0; i + 1 < path.length; i++) {
    const p = path[i], q = path[i + 1], l = Math.hypot(q[0] - p[0], q[1] - p[1]), nx = -(q[1] - p[1]) / l, nz = (q[0] - p[0]) / l;
    const n = Math.max(1, Math.round((l - 0.25) / 0.24));
    if (b) for (let j = 0; j < n; j++) {
      const t = (0.14 + ((j + 0.5) * (l - 0.28)) / n) / l;
      g.put(b, p[0] + (q[0] - p[0]) * t - nx * 0.09, y + 0.34, p[1] + (q[1] - p[1]) * t - nz * 0.09);
    }
  }
  for (const s of [-1, 1]) {
    g.push().at(s * (w / 2 - 0.62), 0, 0);
    // a console: an S-shaped bracket under the slab
    g.push().rotY(-90);
    g.extrude({ pts: [[0, y - 0.95], [0.2, y - 0.92], [0.26, y - 0.72], [0.22, y - 0.5], [0.4, y - 0.34], [d * 0.82, y - 0.24], [d * 0.86, y], [0, y]], z0: -0.16, z1: 0.16 });
    g.pop();
    mask(g.push().at(0, 0, 0.24), 0, y - 0.66, 0.36, g.near);
    g.pop();
    g.pop();
  }
}

/** The basket of flowers on its rounded block before the attic storey, 1.15 m high, standing at z = 0. */
export function urn(g) {
  const dome = Array.from({ length: g.seg(9, 5) }, (_, i, a = Math.PI * (i / (g.seg(9, 5) - 1))) => [0.4 * Math.cos(a), 0.12 + 0.2 * Math.sin(a)]);
  g.extrude({ pts: [[-0.4, 0], [0.4, 0], ...dome], z0: -0.2, z1: 0.2, back: false });
  if (!g.near) {
    g.lathe({ profile: [[0.19, 0.3], [0.28, 0.9], [0.3, 1.02], [0, 1.1]], segments: 6 });
    return;
  }
  g.lathe({ profile: [[0.17, 0.3], [0.2, 0.33], [0.2, 0.37], [0.27, 0.86], [0.31, 0.89], [0.31, 0.95]], segments: 12, capTop: false });
  for (let i = 0; i < 9; i++) {
    const a = (i / 9) * TAU;
    g.ball({ r: 0.1, x: Math.cos(a) * 0.22, y: 0.97 + (i % 2) * 0.03, z: Math.sin(a) * 0.22, segments: 6, rings: 3 });
  }
  g.ball({ rx: 0.2, ry: 0.11, rz: 0.2, y: 1.02, segments: 7, rings: 4 });
  // the swags down its sides, curling out at the foot
  for (const s of [-1, 1]) {
    g.tube({ path: [[s * 0.3, 0.9, 0.08], [s * 0.36, 0.76, 0.1], [s * 0.3, 0.5, 0.1], [s * 0.34, 0.28, 0.12], [s * 0.46, 0.12, 0.12], [s * 0.54, 0.05, 0.12]], radii: [0.05, 0.06, 0.06, 0.07, 0.085, 0.05], segments: 5 });
    festoon(g.push().at(0, 0, 0.27), s * 0.02, s * 0.2, 0.84, 0.12, 0.05, 0.04);
    g.pop();
  }
}

/** The arabesque in a tall panel beside the windows of the attic storey. */
export function arabesque(g, x, y, w, h) {
  panel(g, x, y, w, h, 0.03);
  g.push().at(0, 0, 0.03);
  const s1 = w * 0.36;
  stroke(g, [[x, y + 0.12], [x, y + h - 0.2]], 0.045, 0.04);
  for (let i = 0; i < 3; i++) {
    const yy = y + h * (0.24 + 0.24 * i);
    for (const s of [-1, 1]) stroke(g, scroll(x + s * s1 * 0.5, yy, s1 * 0.5, s < 0 ? -40 : 220, s * 1.1, 8), 0.045, 0.04);
  }
  leaf(g, x, y + h - 0.32, 0.22, 90, 0, 0.13, 0.05);
  g.pop();
}

/**
 * A half-domed awning over an arched opening `w` wide whose springing is at y = 0 of the frame: four gores of cloth on
 * hoops, a scalloped valance, the gilded monogram on its front.
 */
export function awning(g, M, w) {
  const r = w / 2 + 0.06, out = 1.5, rows = g.near ? 4 : 2, n = g.near ? 14 : 6;
  const at = (t, i) => {
    const f = (Math.PI * i) / n, th = (Math.PI / 2) * 1.04 * t, q = Math.sin(f);
    return [-r * Math.cos(f), r * 1.02 * q * Math.cos(th), 0.03 + out * q * Math.sin(th) * (1 + 0.04 * Math.sin(t * rows * Math.PI) ** 2)];
  };
  g.push().mat(M.awning);
  for (let j = 0; j < rows; j++) for (let i = 0; i < n; i++) {
    const a = at(j / rows, i), b = at(j / rows, i + 1), c = at((j + 1) / rows, i + 1), d = at((j + 1) / rows, i);
    const keep = g.cur[7];
    if (j % 2) g.cur[7] = Math.round(keep * 0.9);
    const pts = i === 0 ? [d, c, b] : i === n - 1 ? [d, c, a] : [d, c, b, a];
    g.face(pts);
    if (g.near) {
      g.cur[7] = Math.round(keep * 0.45);
      g.face(pts.slice().reverse());
    }
    g.cur[7] = keep;
  }
  // the valance along the last hoop
  const v = 0.24;
  for (let i = 0; i < n; i++) {
    const a = at(1, i), b = at(1, i + 1), m = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2];
    const pts = [[a[0], a[1] - v * 0.7, a[2]], [m[0], m[1] - v, m[2]], [b[0], b[1] - v * 0.7, b[2]], b, a];
    g.face(pts);
    if (g.near) g.face(pts.slice().reverse());
  }
  if (g.near) {
    // the crest on the front gore
    const p = at(0.72, n / 2);
    g.mat(M.gold);
    g.push().at(0, p[1] - 0.02, p[2] + 0.03).rotX(-47);
    g.push().rotX(90);
    g.torus({ R: 0.2, r: 0.022, segments: 14, tube: 4 });
    g.pop();
    stroke(g, scroll(0, 0, 0.12, 40, 0.78, 9, 1), 0.035, 0.012);
    stroke(g, [[-0.03, -0.12], [0.06, 0.12], [0.14, -0.12]], 0.03, 0.012);
    g.pop();
  }
  g.pop();
}

/** A wrought lantern hanging from a scrolled bracket: the bracket grows out of the wall at y = 0. */
export function lantern(g, M, lamp) {
  g.push().mat(M.iron);
  g.tube({ path: [[0, -0.1, 0.02], [0, 0.2, 0.3], [0, 0.22, 0.62], [0, 0.02, 0.78]], r: 0.028, segments: 5 });
  g.tube({ path: [[0, 0.12, 0.05], [0, -0.12, 0.26], [0, -0.02, 0.44], [0, 0.12, 0.34]], r: 0.02, segments: 4 });
  g.tube({ path: [[0, 0.02, 0.78], [0, -0.16, 0.78]], r: 0.016, segments: 4 });
  g.mat(M.canopy);
  g.lathe({ profile: [[0.2, -0.42], [0.22, -0.38], [0.08, -0.22], [0.03, -0.14]], segments: 6, z: 0.78 });
  g.lathe({ profile: [[0.02, -1.12], [0.05, -1.05], [0.12, -0.98], [0.13, -0.94]], segments: 6, z: 0.78 });
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * TAU, c = Math.cos(a), s = Math.sin(a);
    g.capsule([c * 0.13, -0.95, 0.78 + s * 0.13], [c * 0.2, -0.4, 0.78 + s * 0.2], 0.012, 0.012, { segments: 4 });
  }
  g.mat(lamp);
  g.lathe({ profile: [[0.115, -0.94], [0.18, -0.42]], segments: 6, z: 0.78 });
  g.pop();
}

/** An oval frame with leaves round it, 1.0 x 1.55 m, centred: the cartouches beside the entrance. */
export function ovalFrame(g) {
  const oval = (rx, ry, n) => Array.from({ length: n }, (_, i) => [rx * Math.cos((i / n) * TAU), ry * Math.sin((i / n) * TAU)]);
  g.sweepV({ path: oval(0.3, 0.52, 20).reverse(), closed: true, profile: [[0, 0], [0.09, 0.02], [0.09, 0.07], [0.04, 0.12], [0, 0.12]] });
  g.push().scale(0.3, 0.52, 0.05);
  g.ball({ r: 1, segments: 12, rings: 4 });
  g.pop();
  // the leaf band round it, open at the foot, its ends hanging down
  const band = Array.from({ length: 17 }, (_, i, a = ((222 - (264 * i) / 16) * Math.PI) / 180) => [0.47 * Math.cos(a), 0.68 * Math.sin(a)]);
  stroke(g, [[-0.42, -0.84], [-0.44, -0.62], ...band.slice(1, -1), [0.44, -0.62], [0.42, -0.84]], 0.16, 0.12, 0.13, 0.13);
  for (let i = 1; i < 16; i += 2) for (const o of [-1, 1]) {
    const [x, y] = band[i], q = Math.hypot(x / 0.47, y / 0.68), nx = x / 0.47 / q, ny = y / 0.68 / q;
    leaf(g, x, y, 0.15, (Math.atan2(ny * o, nx * o) * 180) / Math.PI, 0, 0.09, 0.13, 2);
  }
  mask(g, 0, 0.74, 0.24, false);
}

/** A reclining putto of the pediment over the great window, looking to the middle (`s` = the side it sits on). */
export function putto(g, s) {
  g.push().at(s * 0.62, 0, 0.16).rotZ(s * 14).scale(1, 1, 0.75);
  g.ball({ rx: 0.13, ry: 0.2, rz: 0.12, y: 0.3, segments: 8, rings: 5 });
  g.ball({ r: 0.115, x: -s * 0.04, y: 0.58, z: 0.03, segments: 9, rings: 6 });
  g.capsule([s * 0.02, 0.17, 0.02], [s * 0.34, 0.1, 0.08], 0.1, 0.075);
  g.capsule([s * 0.34, 0.1, 0.08], [s * 0.6, -0.04, 0.03], 0.07, 0.045);
  g.capsule([-s * 0.1, 0.42, 0.04], [-s * 0.3, 0.24, 0.1], 0.05, 0.04);
  g.capsule([s * 0.1, 0.42, 0.04], [s * 0.26, 0.24, 0.1], 0.05, 0.04);
  g.pop();
}
