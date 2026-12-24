/**
 * The bell tower of the Vladimir Cathedral (G. Quarenghi, 1783–1791, two tiers; the third open tier and the dome by F. Rusca,
 * 1848). Dossier: docs/style/landmarks.md §4.6; the cathedral is `vladimir-cathedral`.
 *
 * Measured on PastVu 687774 (1940, taken from the roof of the cathedral, the camera solved on the mapped plan of 211 m²:
 * rms 0.9 px, 52 m away, 18 m up; the radii agree with KartaView 2023 to 2 %): a square of 15.6 m with cut corners, its wide sides 7.9 m towards the four quarters like those of the
 * cathedral (the map turns the octagon by half a side: it has nine points only), then two round open tiers.
 *  - the ground tier to 11.0 m: banded rustic, a tall arched opening on the wide sides, two sunk panels on the narrow ones;
 *  - the second to 22.2 m: Tuscan three-quarter columns at the corners, big arched windows on the wide sides under
 *    pediments, blind arched niches on the narrow ones; an octagonal attic;
 *  - the third, 25.1–36.9 m: eight pairs of Ionic columns; the fourth to 46.7 m: eight pairs of Corinthian ones;
 *    piers behind the pairs, balusters between them, the bells;
 *  - a low drum with panels, a gilded dome, a little higher than half a ball, to 55.4 m, a neck with a small onion and a cross,
 *    ≈ 64.3 m [E ± 1.5].
 *
 * Local frame: origin = the axis; +z = azimuth 272.7° (towards the square), +x = south.
 */
import { palette, onion, shaft } from './vladimir-cathedral.js';

export const OSM_ID = 38611013;
/** Tops over the pavement: ground tier, second tier's columns and entablature, attic, then the round tiers and the dome. */
export const Y = { ground: 11.0, foot: 12.8, cols: 20.5, ent: 22.2, attic: 25.1, c3: 32.6, e3: 34.8, parapet: 36.9, c4: 44.7, e4: 46.7, drum: 49.0, dome: 55.4, cross: 64.3 };
/** Pairs of columns in each of the two round tiers. */
export const PAIRS = 8;
const A = 3.95, B = 7.8; // half of a wide side, distance of a wide side from the axis

export const meta = {
  id: 'vladimir-bell-tower',
  name: 'Колокольня Владимирского собора',
  replaces: [OSM_ID],
  at: { e: 1825.1, n: -1148.0 },
  facing: 272.7,
  ground: 'curb',
  radius: 9.5,
  height: 64.5,
  glass: { use: 'church', look: [45, 25, 20, 20] },
  flood: { color: '#FFE2B4', strength: 0.8 },
  studio: { detail: [0, 24, 7, 26, 20, 4] },
};

/** The blind niche of the narrow sides: a white recess under an arch. */
const NICHE = (M) => ({ w: 2.9, h: 7.0, sill: 0.15, head: 'round', glassMat: M.white, bars: [1, 1], frame: 0.02, frameMat: M.white, reveal: 0.42, surround: { type: 'band', w: 0.24, proj: 0.07 } });
const ARCH = { w: 3.2, h: 8.3, sill: 0.06, head: 'round' };

/** The octagon with alternating sides, `d` metres outside the wall of the ground tier; run 0 is the wide side at +z. */
function octagon(d = 0) {
  const b = B + d, a = A + d * 0.414;
  return [[-a, b], [a, b], [b, a], [b, -a], [a, -b], [-a, -b], [-b, -a], [-b, a]];
}

export function build(k, env) {
  const g = k.geo(env);
  const M = palette(k);
  g.flood(1);
  ground(g, k, M);
  second(g, k, M);
  round(g, k, M, { r: 5.75, y0: Y.attic, yc: Y.c3, ye: Y.e3, order: 'ionic', d: 0.8, top: Y.parapet });
  round(g, k, M, { r: 5.55, y0: Y.parapet, yc: Y.c4, ye: Y.e4, order: 'corinthian', d: 0.76, top: Y.e4 });
  dome(g, k, M);
  return g;
}

const wide = (i) => i % 2 === 0;

function ground(g, k, M) {
  const f = g.facade({
    path: octagon(),
    closed: true,
    segments: Object.fromEntries([...Array(8)].map((_, i) => [i, { bays: 1, margin: 0.5 }])),
    // the arches of the wide sides are deep recesses closed with a white wall (`glassMat`), dressed below
    storeys: [{ h: Y.ground - 0.9, mat: M.rusticWall, window: { ...ARCH, glassMat: M.white, bars: [1, 1], frame: 0.02, reveal: 0.5, surround: { type: 'band', w: 0.3, proj: 0.08 } } }],
    trimMat: M.white,
    each: ({ seg }) => (wide(seg) ? undefined : null),
    cornice: { h: 0.9, proj: 0.5, entablature: !g.far, order: 'tuscan' },
  });
  // the sheet over the cornice, then the pedestal of the second tier
  g.mat(M.roof).flood(0.5).sweep({ path: octagon(-0.35), closed: true, y: Y.ground - 0.04, profile: [[0.86, 0], [-0.05, 0.22]] });
  g.flood(1);
  g.mat(M.wall).prism({ pts: octagon(-0.35), y0: Y.ground - 0.05, y1: Y.foot - 0.25, bottom: false, top: false });
  g.mat(M.white).sweep({ path: octagon(-0.35), closed: true, y: Y.foot - 0.3, profile: g.far ? [[0.2, 0], [0.2, 0.3], [-1, 0.3]] : [[0, 0], [0.12, 0.05], [0.22, 0.14], [0.22, 0.3], [-1, 0.3]] });
  if (g.far) return;
  f.segments.forEach((s, i) => s.frame(() => {
    const x = s.len / 2;
    g.mat(M.plinth);
    if (wide(i)) for (const sx of [-1, 1]) g.box({ w: s.len / 2 - 1.8, h: 0.8, d: 0.3, x: x + sx * (s.len / 4 + 0.95), z: 0, open: 'kb' });
    else g.box({ w: s.len + 0.1, h: 0.8, d: 0.3, x, z: 0, open: 'kb' });
    if (wide(i)) {
      // inside the arch: the glazed lunette, a band, a window below it; the door on the side of the cathedral
      const zi = g.near ? -0.46 : 0.08;
      const win = { frameMat: M.frame, frame: 0.08, reveal: 0.02, surround: { type: 'band', w: 0.14, proj: 0.05 }, trimMat: M.white, lit: 0.2 };
      g.mat(M.white).window({ w: 2.7, h: 1.35, x, y: 6.7, z: zi, head: 'round', bars: [4, 1], ...win });
      g.mat(M.white).box({ w: 3.2, h: 0.22, d: 0.16, x, y: 6.3, z: zi + 0.08, open: 'k' });
      if (i !== 2) g.mat(M.plinth).box({ w: 3.3, h: 0.8, d: 0.6, x, z: -0.2, open: 'kb' });
      if (i === 2) {
        g.mat(M.door).box({ w: 1.9, h: 3.3, d: 0.08, x, y: 0.16, z: zi + 0.04, open: 'kb' });
        g.mat(M.white);
        for (const sx of [-1, 1]) g.box({ w: 0.2, h: 3.3, d: 0.14, x: x + sx * 1.05, y: 0.16, z: zi + 0.07, open: 'kb' });
        g.box({ w: 2.7, h: 0.26, d: 0.24, x, y: 3.46, z: zi + 0.12, open: 'k' });
      } else g.window({ w: 1.7, h: 2.3, x, y: 2.6, z: zi, bars: [3, 4], ...win });
    }
    if (!wide(i)) {
      // two sunk panels, one over the other
      for (const [y, h] of [[1.9, 3.6], [6.5, 2.0]]) {
        g.mat(M.white).box({ w: 2.0, h, d: 0.06, x, y, z: 0.03, open: 'k' });
        g.mat(M.wall).box({ w: 1.7, h: h - 0.3, d: 0.04, x, y: y + 0.15, z: 0.06, open: 'k' });
      }
    } else if (g.near) {
      g.mat(M.white).box({ w: 0.5, h: 0.8, d: 0.3, x, y: 8.2, z: 0.15, open: 'k' });
    }
  }));
  g.mat(M.step).box({ w: 0.8, h: 0.16, d: 3.2, x: B + 0.1, open: 'b' });
}

function second(g, k, M) {
  const ring = octagon(-0.95);
  const h = Y.cols - Y.foot;
  const f = g.facade({
    path: ring,
    closed: true,
    y: Y.foot - 0.05,
    segments: Object.fromEntries([...Array(8)].map((_, i) => [i, { bays: 1, margin: 0.4 }])),
    storeys: [{ h: h + 0.05, mat: M.wall, window: { w: 3.0, h: 6.7, sill: 0.15, head: 'round', bars: [4, 6], frame: 0.1, frameMat: M.frame, lit: 0.25, reveal: 0.3, surround: { type: 'band', w: 0.28, proj: 0.08 } } }],
    trimMat: M.white,
    each: ({ seg }) => (wide(seg) ? undefined : NICHE(M)),
  });
  // the columns stand at the eight corners; the frieze above them has little brackets
  const cor = octagon(-0.72);
  g.mat(M.white);
  cor.forEach(([x, z], i) => {
    const a = (Math.atan2(x, z) * 180) / Math.PI;
    g.push().at(x, Y.foot, z).rotY(a);
    if (g.far) g.box({ w: 0.8, h, d: 0.8, open: 'kbt' });
    else shaft(g, { order: 'tuscan', h, d: 0.98 });
    g.pop();
    void i;
  });
  const ent = octagon(-0.42);
  g.mat(M.white).entablature({ path: ent, closed: true, y: Y.cols, h: Y.ent - Y.cols, order: 'tuscan', proj: 0.72, depth: 0.9, dentils: false });
  f.segments.forEach((s, i) => s.frame(() => {
    const x = s.len / 2, z = 0.53;
    if (wide(i)) {
      g.pediment({ type: 'triangle', w: 6.9, x, y: Y.ent, z, rise: 1.5, recess: 0.2, depth: 1.6, cornice: { h: 0.32, proj: 0.7 }, mat: M.white, tympanumMat: M.wall, roofMat: M.roof });
    }
    if (g.far) return;
    if (!wide(i)) {
      // the impost across the niche, the panel under it flush with the wall
      const zi = g.near ? -0.2 : 0.02;
      g.mat(M.white).box({ w: 3.5, h: 0.24, d: g.near ? 0.62 : 0.2, x, y: Y.foot + 5.42, z: g.near ? -0.2 : 0.08, open: 'k' });
      g.box({ w: 2.9, h: 5.4, d: 0.1, x, y: Y.foot + 0.1, z: zi, open: 'kb' });
    }
    if (g.near) {
      for (const sx of [-1, 1]) {
        const xr = x + sx * (s.len / 2 - 0.62);
        g.mat(M.white).push().at(xr, Y.cols - 0.85, 0.01).rotX(90).lathe({ profile: [[0.3, 0], [0.28, 0.06], [0.16, 0.05], [0, 0.09]], segments: 10 }).pop();
      }
      // yellow metopes between brackets on the frieze
      const m = Math.max(2, Math.round(s.len / 0.95));
      g.mat(M.wall);
      for (let j = 0; j < m; j++) g.box({ w: 0.5, h: 0.5, d: 0.03, x: ((j + 0.5) * s.len) / m, y: Y.cols + 0.68, z: z + 0.01, open: 'k' });
    }
  }));
  // the octagonal attic
  g.mat(M.wall).prism({ pts: octagon(-1.0), y0: Y.ent - 0.05, y1: Y.attic - 0.3, bottom: false, top: false });
  g.mat(M.white).sweep({ path: octagon(-1.0), closed: true, y: Y.attic - 0.3, profile: g.far ? [[0.2, 0], [0.2, 0.3], [-2.2, 0.32]] : [[0, 0], [0.1, 0.05], [0.24, 0.12], [0.24, 0.28], [-2.4, 0.32]] });
  g.mat(M.roof).flood(0.4).sweep({ path: octagon(-0.42), closed: true, y: Y.ent, profile: [[0.6, 0.0], [-0.6, 0.35]] });
  g.flood(1);
}

/** An open round tier: a ring of pairs of columns before piers, balusters between them, an entablature. */
function round(g, k, M, { r, y0, yc, ye, order, d, top }) {
  const h = yc - y0, seg = g.seg(48, 24, 12);
  g.mat(M.white).lathe({ profile: [[r + 0.6, y0 - 0.02], [r + 0.6, y0 + 0.26], [r - 1.5, y0 + 0.28]], segments: seg });
  const foot = y0 + 0.26;
  if (g.far) {
    g.mat(M.wall).lathe({ profile: [[r - 0.9, foot], [r - 0.9, yc]], segments: 8 });
    g.mat(M.white);
    for (let i = 0; i < PAIRS; i++) g.push().rotY((i + 0.5) * 45).box({ w: 2.2, h: h - 0.26, d: 0.7, y: foot, z: r, open: 'kbt' }).pop();
  } else {
    const col = g.part((p) => shaft(p.mat(M.white), { order, h: h - 0.26, d }));
    const bay = g.part((p) => {
      // the pier behind the pair, square and yellow, with an impost and the spring of the arch to the next
      p.mat(M.wall).box({ w: 1.95, h: h - 0.26, d: 0.85, y: foot, z: r - 0.86, open: 'b' });
      p.mat(M.white).box({ w: 2.1, h: 0.22, d: 0.98, y: foot + h * 0.68, z: r - 0.86, open: '' });
    });
    const gap = g.part((p) => {
      // between the piers: two balustrades (the bell floor and the walk above it), the arched head
      const w = 2 * (r - 0.86) * Math.sin(Math.PI / 8) - 1.75;
      p.mat(M.white);
      for (const y of [foot, foot + h * 0.34]) {
        p.box({ w, h: 0.12, d: 0.16, y: y + 0.82, z: r - 0.75, open: '' }).box({ w, h: 0.12, d: 0.16, y: y + 0.06, z: r - 0.75, open: '' });
        const n = p.near ? Math.round(w / 0.26) : 3;
        for (let i = 0; i < n; i++) p.box({ w: 0.1, h: 0.66, d: 0.1, x: -w / 2 + ((i + 0.5) * w) / n, y: y + 0.17, z: r - 0.75, open: 'bt' });
      }
      p.mat(M.wall).box({ w: w + 0.2, h: h * 0.14, d: 0.5, y: yc - h * 0.14, z: r - 0.8, open: 't' });
    });
    for (let i = 0; i < PAIRS; i++) {
      const a = (i + 0.5) * 45;
      g.push().rotY(a);
      g.put(bay, 0, 0, 0);
      g.pop();
      g.push().rotY(i * 45);
      g.put(gap, 0, 0, 0);
      g.pop();
      for (const da of [-1, 1]) {
        const t = (a * Math.PI) / 180 + (da * 0.73) / r; // 1.46 m apart
        g.put(col, r * Math.sin(t), foot, r * Math.cos(t), a);
      }
    }
    // the bells hang from a beam in the middle
    g.mat(M.iron).box({ w: 6.4, h: 0.22, d: 0.22, y: yc - 1.5 }).box({ w: 0.22, h: 0.22, d: 6.4, y: yc - 1.5 });
    g.mat(k.M.bronze);
    const bell = (x, z, s) => g.push().at(x, yc - 1.5 - 1.55 * s, z).lathe({ profile: [[0.86 * s, 0], [0.8 * s, 0.12 * s], [0.6 * s, 0.5 * s], [0.5 * s, 1.0 * s], [0.42 * s, 1.35 * s], [0.12 * s, 1.52 * s], [0, 1.55 * s]], segments: g.seg(16, 8) }).pop();
    if (order === 'ionic') bell(0, 0, 1.3);
    else for (const [x, z] of [[-1.8, 0], [1.8, 0], [0, 1.8], [0, -1.8]]) bell(x, z, 0.62);
    // floor and ceiling
    g.mat(M.wall).lathe({ profile: [[0.01, yc - 0.02], [r + 0.3, yc - 0.02]], segments: seg });
  }
  // the entablature: architrave, yellow frieze with rosettes at the lower one, cornice
  const e = ye - yc;
  g.mat(M.white);
  if (g.far) g.lathe({ profile: [[r + 0.35, yc], [r + 0.35, yc + e * 0.6], [r + 1.2, yc + e * 0.8], [r + 1.2, ye], [r - 0.2, ye + 0.05]], segments: seg });
  else {
    g.lathe({ profile: [[r - 0.4, yc], [r + 0.3, yc], [r + 0.34, yc + e * 0.3], [r + 0.4, yc + e * 0.34], [r + 0.32, yc + e * 0.36], [r + 0.32, yc + e * 0.58], [r + 0.44, yc + e * 0.62], [r + 0.46, yc + e * 0.74], [r + 1.08, yc + e * 0.78], [r + 1.2, ye], [r - 0.3, ye + 0.08]], segments: seg, crease: 30 });
    if (g.near) {
      // brackets under the cornice
      const n = 56;
      const br = g.part((p) => p.box({ w: 0.22, h: e * 0.13, d: 0.52, y: yc + e * 0.64, z: r + 0.7, open: 'kt' }));
      for (let i = 0; i < n; i++) g.push().rotY((i * 360) / n), g.put(br, 0, 0, 0), g.pop();
    }
  }
  if (top > ye) g.mat(M.wall).lathe({ profile: [[r + 0.36, ye], [r + 0.36, top - 0.02]], segments: seg });
}

function dome(g, k, M) {
  const r = 5.45, seg = g.seg(48, 24, 12);
  g.mat(M.wall).lathe({ profile: [[r + 0.05, Y.e4], [r + 0.05, Y.drum - 0.25]], segments: seg });
  g.mat(M.white).lathe({ profile: g.far ? [[r + 0.05, Y.drum - 0.25], [r + 0.2, Y.drum], [r - 0.6, Y.drum + 0.05]] : [[r + 0.05, Y.drum - 0.3], [r + 0.2, Y.drum - 0.22], [r + 0.22, Y.drum - 0.05], [r - 0.6, Y.drum + 0.05]], segments: seg });
  if (g.near) for (let i = 0; i < 24; i++) g.push().rotY(i * 15).box({ w: 1.0, h: 1.1, d: 0.06, y: Y.e4 + 0.5, z: r + 0.05, open: 'k' }).pop();
  g.mat(M.goldRibs).flood(1.5);
  const H = Y.dome - Y.drum, prof = [[r - 0.14, Y.drum], [r - 0.26, Y.drum + 0.3]];
  const n = g.seg(12, 7, 4);
  for (let i = 1; i <= n; i++) {
    const t = (i / n) * Math.PI * 0.5 * 0.86;
    prof.push([(r - 0.26) * Math.cos(t), Y.drum + 0.3 + ((H - 0.3) * Math.sin(t)) / Math.sin(Math.PI * 0.43)]);
  }
  prof.push([1.2, Y.dome + 0.05]);
  g.lathe({ profile: prof, segments: seg, crease: 50 });
  // the neck and the small onion
  g.lathe({ profile: [[1.3, Y.dome - 0.1], [1.2, Y.dome + 0.3], [1.12, Y.dome + 2.0], [1.32, Y.dome + 2.12], [1.32, Y.dome + 2.28], [1.0, Y.dome + 2.4]], segments: g.seg(20, 10, 6), crease: 40 });
  onion(g, M, { r: 1.72, neck: 1.0, y: Y.dome + 2.35, h: 2.3, spike: 0.5, cross: Y.cross - Y.dome - 5.15, ribs: M.gold });
}

export function collision(c) {
  c.ring(octagon(), 0, Y.ground);
}
