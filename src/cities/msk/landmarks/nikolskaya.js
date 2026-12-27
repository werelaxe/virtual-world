/**
 * Никольская башня (1491, Gothic crown by Rossi 1806 and Bove 1817–1818): 70.4 m with the star of 3.75 m. Dossier:
 * docs/style-msk/landmarks-kremlin.md §2.2–2.4. Dark brick and white Gothic tracery: the front measured on a photograph from
 * Nikolskaya street (um.mos.ru), the plan from OSM r1359372 (which gives 73.5 m, too much).
 * Local frame: +z to Red Square (azimuth 45); the gate is shut, as in the photograph.
 */
import { palette, rect, ngon, grow, faces, shaft, lid, band, course, gilt, gateLeaves, rib } from '../../../world/landmark/ext/msk-1H/kit.js';
import { lancet, gablet, quatrefoil, hoop, arcadeCornice, pointed } from '../../../world/landmark/ext/msk-1H/gothic.js';
import { towerMeta, starVane, FOOT, FLOOD_GATE } from '../../../world/landmark/ext/msk-1H/tower.js';
import { drawVanes, STAR_SPAN } from '../../../world/landmark/ext/msk-1H/star.js';
import { icon } from './spasskaya.js';

const CX = 0.1, CZ = -3.6;
const FRONT = rect(13.3, 11.5, 0.15, 7.95);
const BACK = rect(14.6, 16, 0, -5.7);

export const meta = towerMeta({
  flood: FLOOD_GATE,
  id: 'nikolskaya',
  name: 'Никольская башня',
  at: [-186.98, 68.70],
  facing: 45,
  // the mapped gates are the model's own
  clear: [{ r: 14.5, props: ['gate'] }],
  height: 70.4,
  radius: 19,
  ids: [-1359372],
  vanes: [starVane(STAR_SPAN.nikolskaya, 70.4, CX, CZ)],
  studio: { detail: [0, 14, 13.7, 26, 8, 4] },
});

export function build(k, env) {
  const g = k.geo(env);
  const P = palette(k, { brick: '#97402F', tent: '#3B8F6C', rib: '#3B8F6C', eaves: '#4C9A78' });
  body(g, P, k);
  octagons(g, P);
  // the smooth painted spire with eight ribs
  const spire = k.mat('roof', '#3D8C69', { pattern: 'seams', param: 90, flood: 0.45 });
  const a = ngon(2.75, 8, CX, CZ), b = ngon(0.26, 8, CX, CZ);
  g.mat(spire);
  shaft(g, a, 54.6, 65.7, { to: b });
  if (!g.far) {
    for (let i = 0; i < 8; i++) {
      const t = ((i - 0.5) / 8) * 2 * Math.PI, s = Math.sin(t), c = Math.cos(t);
      rib(g, [CX + a.r * s, 54.6, CZ + a.r * c], [CX + b.r * s, 65.7, CZ + b.r * c], [s, 0.2, c], 0.2, [k.mat('roof', '#357C5D', { flood: 0.45 })], 20);
    }
  }
  gilt(g, P, { x: CX, y: 65.5, z: CZ, r: 0.34, cone: 0.95, ball: 0.24, pole: 0.6 });
  drawVanes(g, k, env);
  return g;
}

function body(g, P, k) {
  g.mat(P.brick);
  shaft(g, BACK, FOOT, 19.4);
  shaft(g, FRONT, 2.9, 19.4);
  // the white foot, higher and wider than the wall
  g.mat(P.white);
  const F = grow(FRONT, 0.12);
  shaft(g, F, FOOT, 2.9);
  if (!g.far) band(g, F, 2.8, [[0, 0], [0.08, 0.04], [0.08, 0.14], [-0.12, 0.2]]);
  g.mat(P.floor);
  lid(g, FRONT, 19.0);
  lid(g, BACK, 19.4);
  // the square storey between the corner turrets, its low roof running up to the octagon
  const Q = rect(12.7, 12.8, 0.1, -4.6);
  g.mat(P.brick);
  shaft(g, Q, 19.4, 23.4);
  g.mat(P.eaves);
  shaft(g, grow(Q, 0.15), 23.4, 27.6, { to: rect(8.4, 8.4, CX, CZ) });
  if (!g.far) {
    g.mat(P.white);
    course(g, Q, 23.1, 0.3, 0.2);
    faces(g, Q, (w) => { for (const x of [-3, 0, 3]) lancet(g, P, { w: 0.9, h: 2.6, x, y: 20, pane: P.sunk, fw: 0.14 }); });
  }
  if (g.far) {
    faces(g, FRONT, () => {
      g.mat(P.dark).box({ w: 4.1, h: 6, d: 0.05, z: 0.15, open: 'kb' });
      g.mat(P.white).extrude({ pts: [[-3.3, 11.6], [3.3, 11.6], [2.4, 13.4], [0, 16.4], [-2.4, 13.4]], z0: 0, z1: 0.12, back: false });
      for (const s of [-1, 1]) g.box({ w: 0.6, h: 9, d: 0.2, x: s * 2.7, y: 2.8, z: 0.1, open: 'kb' });
      g.box({ w: 13.3, h: 1.3, d: 0.1, y: 16.5, z: 0.05, open: 'k' });
    }, [0]);
    return;
  }
  g.mat(P.white);
  course(g, FRONT, 18.05, 0.3, 0.3);
  course(g, BACK, 18.05, 0.3, 0.3);
  g.mat(P.eaves);
  course(g, FRONT, 19.3, 0.14, 0.2, false);
  faces(g, FRONT, (w, i) => {
    if (i === 2) return;
    arcadeCornice(g, P, { w: w - 0.5, y: 17.85, h: 1.7, pitch: 1.12 });
    // the lace parapet: white wickerwork in the middle, lozenges at the ends
    if (g.near) {
      g.mat(P.white);
      const n = 11, p = (w * 0.56) / n;
      for (let j = 0; j < n; j++) {
        const x = -w * 0.28 + (j + 0.5) * p;
        g.arch({ w: p * 0.9, thick: 0.08, depth: 0.08, x, y: 18.55, z: 0.08, faces: 'f', segments: 5 });
        g.push().at(x, 19.2, 0).rotZ(180).arch({ w: p * 0.9, thick: 0.08, depth: 0.08, z: 0.09, faces: 'f', segments: 5 });
        g.pop();
      }
      for (const s of [-1, 1]) quatrefoil(g, P, s * w * 0.39, 18.85, 0.09, 0.42);
      g.box({ w: w * 0.57, h: 0.09, d: 0.1, y: 18.45, z: 0.05, open: 'k' }).box({ w: w * 0.57, h: 0.09, d: 0.1, y: 19.17, z: 0.05, open: 'k' });
    }
    if (i) {
      for (const x of [-3, 3]) lancet(g, P, { w: 1.1, h: 6, x, y: 7, pane: P.sunk, fw: 0.2 });
      return;
    }
    front(g, P, k, w);
  });
  // the sides of the rear block
  faces(g, BACK, (w, i) => {
    if (!i) return;
    for (const x of [-4.4, 0, 4.4]) lancet(g, P, { w: 1, h: 4.4, x, y: 11, pane: P.sunk, fw: 0.16 });
    arcadeCornice(g, P, { w: w - 0.5, y: 17.85, h: 1.4, pitch: 1.4 });
    if (i === 2) shutGate(g, P, k, 0.04);
  });
}

/** The shut leaves in their brick arch, `z` before the wall (at the front clear of the coping of the white foot). */
function shutGate(g, P, k, z) {
  g.push().at(0, 0, z);
  gateLeaves(g, { ...P, iron: k.mat('wood', '#5E2F1A') }, 4.1, 6.1, k.mat('wood', '#7A3F22', { pattern: 'coffers', param: 6 }));
  g.pop();
  g.mat(P.piece).arch({ w: 4.1, thick: 0.55, depth: z + 0.15, y: 4.05, z: z + 0.15, faces: 'fse' });
}

function front(g, P, k, w) {
  g.push().at(-0.05, 0, 0);
  // the gate in its brick arch between white jambs of the foot
  g.mat(P.brick).box({ w: 4.6, h: 3, d: 0.16, y: 0, z: 0.05, open: 'kb' });
  shutGate(g, P, k, 0.23);
  for (const s of [-1, 1]) g.mat(P.white).box({ w: 0.5, h: 2.95, d: 0.3, x: s * 2.3, z: 0.18, open: 'kb' });
  // the great pilasters with their capitals
  for (const s of [-1, 1]) {
    g.mat(P.white);
    g.push().at(s * 2.85, 2.9, 0);
    if (g.near) {
      g.box({ w: 0.62, h: 8.4, d: 0.24, z: 0.12, open: 'kb' });
      for (const x of [-0.19, 0, 0.19]) g.box({ w: 0.09, h: 8.2, d: 0.1, x, z: 0.27, open: 'kb' });
      g.box({ w: 0.86, h: 0.2, d: 0.42, y: 8.4, z: 0.2, open: 'k' }).box({ w: 1, h: 0.18, d: 0.5, y: 8.6, z: 0.24, open: 'k' });
    } else g.box({ w: 0.66, h: 8.8, d: 0.24, z: 0.12, open: 'kb' });
    g.pop();
  }
  bigOgee(g, P);
  // the icon of St Nicholas in a white frame, the shell under it, small arches at its sides
  g.mat(P.white).box({ w: 2.3, h: 3, d: 0.2, y: 8.1, z: 0.1, open: 'k' }).box({ w: 2.5, h: 0.2, d: 0.34, y: 11.3, z: 0.17, open: 'k' });
  g.box({ w: 2.2, h: 0.75, d: 0.24, y: 7.2, z: 0.12, open: 'k' });
  icon(g, 1.75, 2.45, 8.4, 0.22);
  if (g.near) {
    for (const s of [-1, 1]) for (let j = 0; j < 2; j++) g.mat(P.white).arch({ w: 0.5, thick: 0.12, depth: 0.14, x: s * (1.45 + j * 0.66), y: 7.4, z: 0.14, faces: 'fse', segments: 6 });
    hoop(g, P.sunk, 0, 7.58, 0.25, 0.12, 0.2, 10);
  }
  // the side panels: tall blind strips with a rosette, gablets with crockets over them
  for (const s of [-1, 1]) {
    const x = s * 4.75;
    g.mat(P.sunk).box({ w: 1, h: 8.2, d: 0.02, x, y: 2.95, z: 0.02, open: 'kb' });
    g.mat(P.white);
    const r = 0.5, path = [[x - r, 2.95]];
    for (let j = 0; j <= 8; j++) path.push([x - r * Math.cos((Math.PI * j) / 8), 10.9 + r * Math.sin((Math.PI * j) / 8)]);
    path.push([x + r, 2.95]);
    g.sweepV({ path, profile: [[0, 0], [0.14, 0], [0.14, 0.22], [0, 0.22]], z: 0, caps: g.near });
    if (g.near) {
      hoop(g, P.white, x, 10.75, 0.06, 0.3, 0.09, 12);
      for (let j = 0; j < 6; j++) g.push().at(x, 10.75, 0.06).rotZ(j * 60).box({ w: 0.09, h: 0.24, d: 0.03, y: 0.04, open: 'k' }).pop();
    }
    gablet(g, P, { w: 2, h: 2.75, x, y: 12, rim: 0.24 });
    if (g.near) for (const [dy, q] of [[0.55, 0.17], [1.05, 0.15], [1.45, 0.1]]) hoop(g, P.white, x, 12 + dy, 0.06, q * 0.6, q * 0.5, 8);
  }
  g.pop();
  for (const s of [-1, 1]) g.mat(P.white).box({ w: 0.12, h: 14, d: 0.1, x: s * (w / 2 - 0.06), y: 2.9, z: 0.02, open: 'k' });
}

/** The big ogee of tracery over the icon: two round flanks running up to a tall tip, small arches under it, a rosette in the middle. */
function bigOgee(g, P) {
  const y = 11.75;
  // half of the outer and the inner line, from the foot to the tip
  const A = [[-3.25, 0], [-3.15, 0.75], [-2.7, 1.35], [-2.0, 1.65], [-1.25, 1.85], [-0.75, 2.5], [-0.42, 3.4], [-0.25, 4.5]];
  const B = [[-2.35, 0], [-2.25, 0.35], [-1.95, 0.62], [-1.55, 0.75], [-0.95, 0.65], [-0.5, 0.3], [-0.3, 0.1], [0, 0]];
  const pts = [...A, ...A.slice().reverse().map((p) => [-p[0], p[1]])];
  const poly = [...B, ...B.slice(0, -1).reverse().map((p) => [-p[0], p[1]]), ...pts.slice().reverse()];
  g.mat(P.white).face(poly.map((p) => [p[0], y + p[1], 0.24]), { concave: true });
  for (let i = 0; i + 1 < pts.length; i++) g.quad([pts[i][0], y + pts[i][1], 0.24], [pts[i + 1][0], y + pts[i + 1][1], 0.24], [pts[i + 1][0], y + pts[i + 1][1], 0], [pts[i][0], y + pts[i][1], 0]);
  if (!g.near) return;
  g.box({ w: 0.8, h: 0.35, d: 0.4, y: y + 4.45, z: 0.15, open: 'k' });
  g.lathe({ profile: [[0.3, y + 4.8], [0.24, y + 5], [0.02, y + 5.25]], z: 0.15, segments: 6 });
  // the holes of the tracery: a rosette in the middle, circles up the tip and along the flanks
  const e = 0.255;
  const ring = (x, yy, r) => g.mat(P.brick).face(Array.from({ length: 8 }, (_, i) => [x + r * Math.sin((-i * Math.PI) / 4), y + yy + r * Math.cos((i * Math.PI) / 4), e]));
  hoop(g, P.sunk, 0, y + 1.5, e, 0.72, 0.12, 14);
  for (let i = 0; i < 6; i++) ring(0.42 * Math.sin((i * Math.PI) / 3), 1.5 + 0.42 * Math.cos((i * Math.PI) / 3), 0.16);
  ring(0, 1.5, 0.12);
  for (const [x, yy, r] of [[0, 2.6, 0.2], [0, 3.15, 0.14], [0, 3.6, 0.1], [-1.05, 1.25, 0.17], [-1.5, 1.2, 0.17], [-1.95, 1.12, 0.17], [-2.38, 0.92, 0.17], [-2.68, 0.55, 0.16], [-2.8, 0.15, 0.13], [-0.55, 0.62, 0.14]]) {
    ring(x, yy, r);
    if (x) ring(-x, yy, r);
  }
  // little pendant arches under the flanks
  for (const s of [-1, 1]) for (const [x, yy] of [[2.05, 0.12], [1.62, 0.3], [1.15, 0.18]]) g.mat(P.white).arch({ w: 0.3, thick: 0.09, depth: 0.14, x: s * x, y: y + yy - 0.1, z: 0.14, faces: 'fs', segments: 5 });
}

function octagons(g, P) {
  // the four corner turrets
  for (const [x, z] of [[-6.6, 1.6], [6.6, 1.6], [6.6, -10.6], [-6.6, -10.6]]) turret(g, P, x, z);
  const O = ngon(4.65, 8, CX, CZ), U = ngon(3.75, 8, CX, CZ);
  g.mat(P.brick);
  shaft(g, O, 19.4, 42);
  shaft(g, U, 41, 55);
  g.mat(P.floor);
  lid(g, O, 41);
  // the white band with lozenges and the pierced crown
  g.mat(P.white);
  if (g.far) {
    shaft(g, grow(O, 0.25), 37.6, 39.7);
    faces(g, O, (w) => g.mat(P.dark).box({ w: 1, h: 6, d: 0.03, y: 29, z: 0.02, open: 'kb' }).mat(P.white).box({ w: w * 0.16, h: 9, d: 0.1, x: w / 2, y: 28.2, z: 0.02, open: 'kb' }));
    faces(g, U, (w) => g.mat(P.dark).box({ w: 1.1, h: 7, d: 0.03, y: 43, z: 0.02, open: 'kb' }).mat(P.white).box({ w: w * 0.2, h: 11, d: 0.08, x: w / 2, y: 42, z: 0.02, open: 'kb' }));
    return;
  }
  band(g, O, 37.6, [[0, 0], [0.16, 0.06], [0.16, 0.3], [0.3, 0.42], [0.3, 1.75], [0.46, 1.9], [0.46, 2.1], [0, 2.1]]);
  faces(g, O, (w) => {
    // paired white shafts, the great pointed arch with a quatrefoil, the window
    lancet(g, P, { w: 1.25, h: 5.6, y: 28.4, pane: P.glass, fw: 0.14, mull: true });
    lancet(g, P, { w: 2.3, h: 8.6, y: 28.4, pane: null, fw: 0.22, fp: 0.18 });
    g.mat(P.white);
    for (const s of [-1, 1]) {
      g.box({ w: 0.2, h: 6.9, d: 0.2, x: s * 1.5, y: 28.3, z: 0.1, open: 'kb' });
      g.box({ w: 0.22, h: 9.2, d: 0.2, x: s * (w / 2 - 0.16), y: 28.3, z: 0.1, open: 'kb' });
      if (g.near) g.box({ w: 0.34, h: 0.18, d: 0.3, x: s * 1.5, y: 35.1, z: 0.13, open: 'k' }).box({ w: 0.34, h: 0.18, d: 0.3, x: s * (w / 2 - 0.16), y: 35.1, z: 0.13, open: 'k' });
      // white triangles in the spandrels
      g.face([[s * 0.55, 37.35, 0.05], [s * 1.5, 37.35, 0.05], [s * 1.2, 36.7, 0.05]].slice()[s > 0 ? 'reverse' : 'slice']().map((p) => p));
    }
    quatrefoil(g, P, 0, 35.2, 0.06, 0.5);
    // lozenges on the band
    if (g.near) for (const x of [-1.2, 0, 1.2]) {
      const L = (r, z) => [[x - r * 1.5, 38.7, z], [x, 38.7 - r, z], [x + r * 1.5, 38.7, z], [x, 38.7 + r, z]];
      g.mat(P.grey).face(L(0.42, 0.315)).mat(P.white).face(L(0.3, 0.325)).mat(P.grey).face(L(0.12, 0.335));
    }
  });
  // the crown: a brick wall with quatrefoils and spikes of white lace
  const C = grow(O, 0.28);
  g.mat(P.brick);
  band(g, C, 39.7, [[0, 0], [0, 2.35], [-0.35, 2.35], [-0.35, 1.2]]);
  g.mat(P.eaves);
  band(g, C, 42.02, [[0, 0], [0.12, 0], [0.12, 0.1], [-0.4, 0.12]]);
  faces(g, C, (w) => {
    if (!g.near) {
      g.mat({ ...P.white, pattern: 10, param: 60 }).quad([-w / 2, 39.8, 0.05], [w / 2, 39.8, 0.05], [w / 2, 41.2, 0.05], [-w / 2, 41.2, 0.05]);
      return;
    }
    for (let j = 0; j < 3; j++) {
      const x = ((j + 0.5) / 3 - 0.5) * w;
      hoop(g, P.white, x, 40.3, 0.05, 0.42, 0.13, 12);
      quatrefoil(g, P, x, 40.3, 0.06, 0.36);
      g.mat(P.white).face([[x - 0.26, 40.85, 0.06], [x + 0.26, 40.85, 0.06], [x, 41.95, 0.06]]);
      g.mat(P.brick).face([[x - 0.12, 40.98, 0.07], [x + 0.12, 40.98, 0.07], [x, 41.5, 0.07]]);
    }
  });
  // the upper octagon: white shafts, twin tall lancets, crocketed gablets, spikes between
  g.mat(P.white);
  course(g, U, 54.75, 0.25, 0.3);
  faces(g, U, (w) => {
    for (const s of [-1, 1]) {
      lancet(g, P, { w: 0.62, h: 7.2, x: s * 0.42, y: 43.4, pane: P.glass, fw: 0.1 });
      g.mat(P.white).box({ w: 0.3, h: 9, d: 0.2, x: s * (w / 2 - 0.15), y: 42, z: 0.1, open: 'kb' });
    }
    gablet(g, P, { w: 2.1, h: 3.3, y: 50.9, rim: 0.2, field: null });
    if (g.near) {
      const t = pointed(1.6, 0, 3);
      g.mat(P.white).sweepV({ path: t.map((p) => [p[0], 50.9 + p[1]]), profile: [[0, 0], [0.1, 0], [0.1, 0.1], [0, 0.1]], z: 0, caps: true });
      quatrefoil(g, P, 0, 51.7, 0.06, 0.3);
      g.lathe({ profile: [[0.17, 51], [0.15, 52.6], [0.02, 54.3]], x: w / 2, z: 0.05, sides: 4 });
      g.box({ w: 0.5, h: 0.45, d: 0.45, y: 54.2, z: 0.2, open: 'k' });
    }
  });
  // a light rail round the roof of the gate block
  if (g.near) {
    g.mat(P.iron);
    for (const y of [19.95, 20.4]) g.box({ w: 12.4, h: 0.04, d: 0.04, x: 0.15, y, z: 13.2 });
    for (let j = 0; j <= 8; j++) g.box({ w: 0.04, h: 1.05, d: 0.04, x: -6.05 + j * 1.55, y: 19.4, z: 13.2, open: 'b' });
  }
}

function turret(g, P, x, z) {
  const T = ngon(1.02, 8, x, z);
  g.mat(P.white);
  shaft(g, grow(T, 0.1), 19, 21.2);
  g.mat(P.brick);
  shaft(g, T, 21.2, 26.4);
  g.mat(P.white);
  if (!g.far) {
    course(g, T, 21.1, 0.2, 0.16);
    faces(g, T, (w) => {
      g.box({ w: 0.2, h: 4.4, d: 0.12, x: w / 2, y: 21.3, z: 0.02, open: 'kb' });
      if (g.near) lancet(g, P, { w: 0.5, h: 1.2, y: 24.4, pane: null, fw: 0.09, fp: 0.09 });
      if (g.near) g.lathe({ profile: [[0.12, 25.4], [0.02, 26.6]], x: w / 2, z: 0.05, sides: 4 });
    });
    course(g, T, 26.2, 0.25, 0.14);
  }
  g.lathe({ profile: [[0.86, 26.4], [0.1, 29.4]], x, z, sides: 8, capTop: true });
  if (!g.far) g.lathe({ profile: [[0.12, 29.4], [0.32, 29.6], [0.12, 29.75], [0.18, 29.9], [0.02, 30.15]], x, z, segments: 6 });
}

export function collision(c) {
  c.ring([[-6.6, 13.8], [6.9, 13.8], [6.9, 2.3], [7.3, 2.3], [7.3, -13.7], [-7.3, -13.7], [-7.3, 2.3], [-6.6, 2.3]], FOOT, 19.5);
  c.floor([[-6.6, 13.8], [6.9, 13.8], [6.9, 2.3], [-6.6, 2.3]], 19);
}
