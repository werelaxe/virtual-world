/**
 * The two chapels in the corners of the churchyard of the Vladimir Cathedral, on Vladimirsky Prospekt (F. Rusca, the middle of the
 * 19th century): twin rotundas of eight sides, 6 m across. Dossier: docs/style/landmarks.md §4.6.
 *
 * Measured on KartaView 2023: a base of rough limestone 1.0 m, walls to 4.0 m, on the four diagonal sides a segmental pediment
 * with a glory of rays to 4.9 m over a pair of Corinthian half columns, a white attic, a dark iron dome of eight sides from
 * 5.1 to 7.0 m, narrower than the walls, with a knob; an arched grille on the side towards the square.
 *
 * Local frame: origin = the middle between the two; +z = azimuth 272.7° (the square), +x = south.
 */
import { palette, shaft } from './vladimir-cathedral.js';

export const OSM_IDS = [48437544, 48437542];
/** Axes of the two chapels, and the turn of the grille from the front (towards the corner of the square). */
export const CHAPELS = [{ x: -53.2, z: 0.26, door: -45 }, { x: 53.25, z: -0.26, door: 45 }];
export const Y = { base: 1.0, cornice: 4.0, attic: 5.1, dome: 7.0 };
const R = 2.95;

export const meta = {
  id: 'vladimir-chapels',
  name: 'Часовни Владимирского собора',
  replaces: OSM_IDS,
  at: { e: 1793.85, n: -1186.5 },
  facing: 272.7,
  ground: 'curb',
  radius: 57,
  height: 8.2,
  glass: { use: 'church', look: [40, 40, 40, 40] },
  flood: { color: '#FFE2B4', strength: 0.9 },
  studio: { detail: [53.25, 3, 0, 14, 45, 4] },
};

export function build(k, env) {
  const g = k.geo(env);
  const M = palette(k);
  g.flood(1);
  for (const c of CHAPELS) chapel(g, k, M, c);
  return g;
}

function chapel(g, k, M, { x, z, door }) {
  g.push().at(x, 0, z).rotY(45);
  const side = 2 * R * Math.sin(Math.PI / 8), ap = R * Math.cos(Math.PI / 8);
  const ring = [...Array(8)].map((_, i) => {
    const a = ((i - 0.5) * 45 * Math.PI) / 180;
    return [R * Math.sin(a), R * Math.cos(a)];
  });
  const open = (((door - 45) / 45) % 8 + 8) % 8; // the side with the grille, counted from this frame's front
  const grow = (s) => ring.map((p) => [p[0] * s, p[1] * s]);
  // limestone base, broken at the grille by a step
  g.mat(M.plinth).prism({ pts: grow(1.05), y0: 0, y1: Y.base, bottom: false });
  g.mat(M.wall).prism({ pts: ring, y0: Y.base - 0.02, y1: Y.cornice - 0.75, bottom: false, top: false });
  g.mat(M.white).entablature({ path: ring, closed: true, y: Y.cornice - 0.8, h: 0.8, order: 'corinthian', proj: 0.38, depth: 0.5, modillions: false, dentils: g.near ? 'flat' : false });
  for (let i = 0; i < 8; i++) {
    const main = i % 2 === 0;
    g.push().rotY(i * 45);
    if (main) {
      g.pediment({ type: 'segment', w: side + 0.65, y: Y.cornice, z: ap + 0.12, rise: 0.85, recess: 0.18, depth: 1.5, cornice: { h: 0.2, proj: 0.34 }, mat: M.white, tympanumMat: M.wall, roofMat: M.chapelRoof });
      if (g.near) {
        g.mat(M.white);
        for (let j = 0; j < 15; j++) {
          const a = Math.PI * (j / 14), r = j % 2 ? 0.46 : 0.6;
          const c = [0, Y.cornice + 0.16], b = ap + 0.02;
          g.face([[c[0] + 0.1 * Math.cos(a - 0.3), c[1] + 0.1 * Math.sin(a - 0.3), b], [c[0] + r * 1.3 * Math.cos(a), c[1] + r * Math.sin(a), b + 0.02], [c[0] + 0.1 * Math.cos(a + 0.3), c[1] + 0.1 * Math.sin(a + 0.3), b + 0.05]]);
        }
      }
    }
    if (i === open && !g.far) {
      // an arched way in behind an iron grille, down to the pavement
      const w = 1.2, h = 2.35;
      const n = g.seg(10, 6), pts = [[-w / 2, 0.16], [w / 2, 0.16]];
      for (let j = 0; j <= n; j++) pts.push([(w / 2) * Math.cos((j / n) * Math.PI), h + (w / 2) * Math.sin((j / n) * Math.PI)]);
      g.mat(M.white).extrude({ pts: pts.map(([px, py]) => [px * 1.3, 0.16 + (py - 0.16) * 1.07]), z0: ap - 0.2, z1: ap + 0.2 });
      g.mat(k.M.flat('#2A2622')).extrude({ pts, z0: ap, z1: ap + 0.21 });
      if (g.near) {
        g.mat(M.iron);
        for (let j = 0; j < 9; j++) {
          const px = -w / 2 + ((j + 0.5) * w) / 9;
          g.box({ w: 0.03, h: h - 0.16 + Math.sqrt(Math.max(0, (w * w) / 4 - px * px)), d: 0.04, x: px, y: 0.16, z: ap + 0.24, open: 'b' });
        }
        for (const y of [0.5, 1.3, 2.3]) g.box({ w, h: 0.05, d: 0.05, y, z: ap + 0.25, open: 'k' });
      }
      g.mat(M.step).box({ w: 1.7, h: 0.16, d: 0.8, z: ap + 0.3, open: 'kb' });
    } else if (!g.far) {
      g.mat(M.white).box({ w: side - 0.95, h: 0.08, d: 0.04, y: 2.95, z: ap + 0.01, open: 'k' }).box({ w: side - 0.95, h: 0.08, d: 0.04, y: 1.35, z: ap + 0.01, open: 'k' });
    }
    g.pop();
    // a three-quarter column at every corner
    g.push().rotY((i + 0.5) * 45);
    if (g.far) g.mat(M.white).box({ w: 0.36, h: Y.cornice - 0.8 - Y.base, d: 0.3, y: Y.base, z: R, open: 'kbt' });
    else shaft(g.mat(M.white), { order: 'corinthian', h: Y.cornice - 0.8 - Y.base, d: 0.36, y: Y.base, z: R - 0.02 });
    g.pop();
  }
  // the dome on a low drum, its gilded knob
  g.mat(M.chapelRoof).flood(0.5);
  g.prism({ pts: grow(0.97), y0: Y.cornice - 0.02, y1: Y.cornice + 0.03, bottom: false });
  g.mat(M.white).flood(0.9).prism({ pts: grow(0.86), y0: Y.cornice, y1: Y.attic - 0.16, bottom: false, top: false });
  g.prism({ pts: grow(0.92), y0: Y.attic - 0.16, y1: Y.attic });
  // eight curved sides between ribs, a little pointed
  g.mat(M.chapelRoof).flood(0.5);
  const n = g.seg(8, 5, 3), rd = 2.55;
  const at = (i, t) => {
    const a = ((i - 0.5) * 45 * Math.PI) / 180, r = rd * (Math.cos(t * Math.PI * 0.5) * 0.8 + 0.2 * (1 - t));
    return [r * Math.sin(a), Y.attic + (Y.dome - Y.attic) * Math.sin(t * Math.PI * 0.5), r * Math.cos(a)];
  };
  for (let i = 0; i < 8; i++) {
    for (let j = 0; j < n; j++) {
      const t0 = (j / n) * 0.93, t1 = ((j + 1) / n) * 0.93;
      g.quad(at(i, t0), at(i + 1, t0), at(i + 1, t1), at(i, t1));
    }
    if (g.near) g.tube({ path: Array.from({ length: n + 1 }, (_, j) => at(i, (j / n) * 0.93)), r: 0.045, segments: 5 });
  }
  g.lathe({ profile: [[0.42, Y.dome - 0.12], [0.36, Y.dome + 0.12], [0, Y.dome + 0.14]], segments: 8 });
  g.mat(M.gold).flood(1.4);
  g.lathe({ profile: [[0.22, Y.dome + 0.1], [0.12, Y.dome + 0.22], [0.27, Y.dome + 0.5], [0.22, Y.dome + 0.72], [0.05, Y.dome + 0.92]], segments: g.seg(12, 8, 4), capTop: true });
  g.flood(1);
  g.pop();
}

export function collision(c) {
  for (const { x, z } of CHAPELS) c.box({ x, z, w: 5.4, d: 5.4, y0: 0, y1: Y.cornice });
}
