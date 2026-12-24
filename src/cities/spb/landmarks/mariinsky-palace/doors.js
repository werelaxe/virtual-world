/** Mariinsky Palace: the doors of the pavilions under their iron canopies, plaques, orders on the wall of the centre, downpipes. */
import { AXES, BACK, BAY, PAV, PAVILIONS, RIS, Y } from './plan.js';

export function details(g, k, M) {
  if (g.far) return;
  for (const x of PAVILIONS) { g.push().at(x, 0, 0.31); entrance(g, k, M); g.pop(); }
  orders(g, k, M);
  // the three glazed doors of the porch: panelled leaves below, a rail at the hand
  for (const x of [-BAY, 0, BAY]) {
    g.mat(M.sash).box({ w: 1.76, h: 0.95, d: 0.1, x, y: Y.plinth, z: g.near ? -0.27 : 0.1, open: 'kb' });
    if (g.near) {
      g.mat(M.leaf); for (const s of [-1, 1]) g.box({ w: 0.6, h: 0.62, d: 0.04, x: x + s * 0.43, y: Y.plinth + 0.16, z: -0.2, open: 'k' });
      g.mat(M.gold); for (const s of [-1, 1]) g.box({ w: 0.035, h: 0.5, d: 0.05, x: x + s * 0.09, y: Y.plinth + 1.0, z: -0.24 });
    }
  }
  if (!g.near) return;
  // memorial plaques: on the corner strips towards the recessed parts, on the east corner
  const slab = (x, w, h, y, c) => { g.mat(M.dark).box({ w: w + 0.1, h: h + 0.1, d: 0.06, x, y: y - 0.05, z: 0.08, open: 'k' }); g.mat(k.mat(k.KIND.polished, c)).box({ w, h, d: 0.05, x, y, z: 0.13, open: 'k' }); };
  slab(-36.9, 0.95, 1.15, 2.5, '#6A3A33');
  slab(36.9, 0.95, 1.15, 2.5, '#55504A');
  // the downpipes in the inner corners
  g.mat(M.band);
  for (const s of [-1, 1]) for (const [x, dx] of [[PAV, -0.28], [RIS, 0.28]]) {
    const px = s * (x + dx), z = -BACK + 0.28;
    g.tube({ path: [[px, Y.order + 0.3, z], [px, 0.7, z], [px + 0.02, 0.45, z + 0.12], [px + 0.03, 0.35, z + 0.32]], r: 0.09, segments: 7 });
    for (const y of [1.6, 4.4, 7, 10, 13, 16]) g.box({ w: 0.26, h: 0.06, d: 0.26, x: px, y, z, open: '' });
  }
}

/** A door of two glazed leaves in an oak case, two steps, the canopy of iron and glass with a lantern on each side. */
function entrance(g, k, M) {
  const W = 1.95, H = 4.95, y0 = 0.32;
  g.mat(M.granite).box({ w: 3.2, h: y0 / 2 + 0.3, d: 1.5, y: -0.3, z: 0.75, open: 'kb' }).box({ w: 2.7, h: y0 / 2, d: 1.1, y: y0 / 2, z: 0.55, open: 'kb' });
  g.mat(M.frame); // stone case
  for (const s of [-1, 1]) g.box({ w: 0.32, h: H, d: 0.2, x: s * (W / 2 + 0.16), y: y0, z: 0.1, open: 'kb' });
  g.box({ w: W + 0.64, h: 0.34, d: 0.22, y: y0 + H, z: 0.11, open: 'k' });
  g.mat(M.door).box({ w: W, h: H, d: 0.12, y: y0, z: 0.06, open: 'kb' });
  g.mat({ ...k.M.glass, aux: g.litAux(0.8) });
  for (const s of [-1, 1]) for (const [y, h] of [[1.25, 1.55], [3.35, 1.35]]) g.box({ w: 0.62, h, d: 0.02, x: s * 0.46, y: y0 + y, z: 0.13, open: 'k' });
  if (g.near) {
    g.mat(M.leaf);
    for (const s of [-1, 1]) {
      g.box({ w: 0.62, h: 0.8, d: 0.05, x: s * 0.46, y: y0 + 0.22, z: 0.14, open: 'k' });
      for (const y of [1.7, 2.2, 3.8, 4.25]) g.box({ w: 0.62, h: 0.045, d: 0.03, x: s * 0.46, y: y0 + y, z: 0.15, open: 'k' });
      g.box({ w: 0.045, h: 1.55, d: 0.03, x: s * 0.46, y: y0 + 1.25, z: 0.15, open: 'k' });
    }
    g.mat(M.gold); for (const s of [-1, 1]) g.box({ w: 0.035, h: 0.4, d: 0.05, x: s * 0.09, y: y0 + 1.2, z: 0.16 });
  }
  // canopy: a low gable of iron on brackets
  const y = 5.55, w = 5.0, d = 2.1, up = 0.72;
  g.mat(M.iron);
  for (const s of [-1, 1]) {
    const e = [s * w / 2, y, 0], r = [0, y + up, 0], q = (a, b, t) => { const p = [[a[0], a[1] + t, 0.05], [a[0], a[1] + t, d], [b[0], b[1] + t, d], [b[0], b[1] + t, 0.05]]; g.quad(...((s < 0) === (t > 0) ? p : p.reverse())); };
    q(e, r, 0.05); q(e, r, 0);
    g.extrude({ pts: [[s * w / 2, y - 0.16], [s * w / 2, y + 0.08], [0, y + up + 0.08], [0, y + up - 0.16]], z0: d - 0.05, z1: d + 0.02 });
    if (g.near) {
      for (const t of [0.25, 0.5, 0.75]) g.box({ w: 0.05, h: 0.06, d, x: (s * w * t) / 2, y: y + up * (1 - t) - 0.05, z: d / 2, open: 'kf' });
      const x = s * 1.75, a = y + up * (1 - 1.75 / 2.5);
      g.tube({ path: [[x, a - 0.03, d - 0.15], [x, a - 0.22, 1.35], [x, a - 0.6, 0.75], [x, a - 1.15, 0.32], [x, a - 1.7, 0.08]], r: 0.045, segments: 5 });
      g.tube({ path: [[x, a - 0.1, 0.1], [x, a - 0.3, 0.5], [x, a - 0.62, 0.6], [x, a - 0.8, 0.36], [x, a - 0.62, 0.24]], r: 0.026, segments: 4 });
      g.box({ w: 0.08, h: 1.8, d: 0.05, x, y: a - 1.8, z: 0.03, open: 'k' });
    }
    g.mat(M.iron).lathe({ profile: [[0.02, 0], [0.13, 0.08], [0.15, 0.13]], x: s * 1.75, y: 3.32, z: 0.72, segments: g.seg(7, 4) });
    g.mat({ ...k.M.lamp, aux: g.litAux(1) }).lathe({ profile: [[0.13, 0.12], [0.19, 0.48]], x: s * 1.75, y: 3.32, z: 0.72, segments: g.seg(7, 4) });
    g.mat(M.iron).lathe({ profile: [[0.24, 0.48], [0.22, 0.54], [0.05, 0.72], [0, 0.8]], x: s * 1.75, y: 3.32, z: 0.72, segments: g.seg(7, 4) });
    if (g.near) g.tube({ path: [[s * 1.75, 4.1, 0.72], [s * 1.75, 4.24, 0.6], [s * 1.75, 4.2, 0.1]], r: 0.03, segments: 4 });
  }
}

/** The five Soviet orders of the city between the arches and the upper windows: enamel and gilding. */
function orders(g, k, M) {
  const red = k.mat(k.KIND.glazed, '#A8262B', { flood: 0.8 }), pale = k.mat(k.KIND.glazed, '#C9C4B8', { flood: 0.8 });
  const star = (r, z) => g.extrude({ pts: Array.from({ length: 10 }, (_, i) => { const a = Math.PI / 2 + (i * Math.PI) / 5, q = i % 2 ? r * 0.42 : r; return [Math.cos(a) * q, Math.sin(a) * q]; }), z0: z, z1: z + 0.05, back: false });
  const disc = (r, z, sy = 1.15) => { g.push().scale(1, sy, 1).rotX(90); g.lathe({ profile: [[r, 0], [r, z], [0, z + 0.03]], segments: g.seg(14, 8) }); g.pop(); };
  for (let i = 0; i < 5; i++) {
    g.push().at((AXES[i] + AXES[i + 1]) / 2, 14.42, 0.02);
    if (i === 0) { // the medal of a hero city: a star on a red bar
      g.mat(red).box({ w: 0.42, h: 0.26, d: 0.06, y: 0.2, z: 0.03, open: 'k' });
      g.push().at(0, -0.16, 0).mat(M.gold); star(0.36, 0.02); g.pop();
    } else if (i === 3) { g.mat(red); star(0.44, 0.02); g.mat(pale); disc(0.17, 0.08, 1); }
    else {
      g.mat(M.gold); disc(0.38, 0.05);
      g.mat(i === 4 ? red : pale); disc(0.24, 0.09);
      g.mat(red).box({ w: 0.34, h: 0.3, d: 0.05, x: 0.12, y: 0.24, z: 0.1, open: 'k' }).box({ w: 0.4, h: 0.1, d: 0.05, y: -0.42, z: 0.1, open: 'k' });
      if (g.near) { g.mat(M.gold); g.push().at(0, 0.02, 0.12); star(0.13, 0); g.pop(); }
    }
    g.pop();
  }
}
