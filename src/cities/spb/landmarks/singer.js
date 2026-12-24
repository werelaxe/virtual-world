/**
 * Дом компании «Зингер» — Дом книги (1902–1904, Pavel Suzor, Art Nouveau). Dossier: docs/style/landmarks.md §3.9;
 * night: life.md §10.2 (the glass dome and the globe lit from inside).
 *
 * Local frame: origin = the middle of the OSM outline (102305449) on the ground; +z = 197°, the Nevsky Prospekt
 * front; +x = 107°, towards the Griboedov Canal. The outline is a trapezoid: the Nevsky front from A (west, the
 * party wall) to B, a bowed chamfer B..C facing ≈ 149° (towards Kazansky Bridge), the canal front from C to D
 * (52 m), then the party walls to the neighbours (north and west). The glass tower stands 5 m behind the chamfer,
 * on the OSM tower part (12.9, 20.4).
 *
 * Heights (cornice 23.5 m and globe ⌀ 2.8 m [S:W]/[S:Q]; the rest [E] from the dossier): polished red granite to
 * 8.5 (two-storey shop windows under flat arches, bronze frames), grey granite to 23.5 (three floors of wide
 * windows in threes, the sixth floor arched), steep dark mansard with round and oval dormers to 29, the corner
 * drum, the ribbed glass dome (oval in plan) to 43, three bronze women holding the glass globe «ЗИНГЕРЪ» to 47.
 * Two bronze Valkyries on ship's prows stand at the third and fourth floors either side of the corner; an eagle
 * spreads its wings on a fall of drapery at the foot of the dome; «ДОМ КНИГИ» in gold over the corner door.
 */
import { kitOrder } from '../../../world/landmark/ext/nevsky/common.js';
import { drawSculpt, sculptFiles } from '../../../world/landmark/sculpt.js';
import eagleFar from './eagles/singer-eagle.far.js';

export const meta = {
  id: 'singer',
  name: 'Дом компании «Зингер»',
  replaces: [102305449],
  at: { lat: 59.93586, lon: 30.32588 },
  facing: 197,
  ground: 'curb',
  radius: 34,
  height: 47,
  flood: { color: '#FFF0DC', strength: 0.9 },
  studio: { detail: [14, 30, 22, 26, 40, 18] },
};

/* --------------------------------------------------------------------------------------------- plan */

const A = [-11.76, 26.93], B = [15.66, 25.48], C = [17.55, 23.28], D = [12.53, -28.43];
/** The bowed chamfer, B to C. */
const CORNER = [B, [16.67, 25.14], [17.37, 24.34], C];
/** The party walls, D back round to A (OSM outline). */
const BACK = [D, [-15.72, -26.21], [-14.85, -17.48], [-14.54, -12.7], [-16.44, -12.58], [-15.99, -5.22], [-14.1, -5.4], A];
const RING = [A, ...CORNER, ...BACK.slice(0, -1)];
const T = [12.88, 20.39]; // axis of the tower
const G1 = 8.5, CORN = 23.5, MANS = 29;
/** Top of the corner drum, where the glass dome springs. */
const DRUM = MANS + 3.0;
const FLOORS = [8.5, 12.17, 15.83]; // floors 3 to 5
const PIER = 2.2;

/* ----------------------------------------------------------------------------------------- materials */

function materials(k) {
  const K = k.KIND, P = k.PATTERN;
  return {
    red: k.mat(K.polished, '#5C3833', { pattern: P.ashlar, param: 60 }),
    grey: k.mat(K.polished, '#8E8A84', { pattern: P.ashlar, param: 55 }),
    greyPlain: k.mat(K.polished, '#8E8A84'),
    greyDark: k.mat(K.stone, '#77736D'),
    party: k.mat(K.plaster, '#A89C88'),
    mansard: k.mat(K.roof, '#4D5A55', { pattern: P.seams, param: 45 }),
    flat: k.mat(K.roof, '#5A605C'),
    bronze: k.mat(K.bronze, '#4A4536'),
    patina: k.mat(K.patina, '#4F6F62'),
    glass: k.M.glass,
    domeGlass: k.mat(K.glass, '#5E8C82'),
    frame: k.mat(K.patina, '#6E8F84'),
    globe: k.mat(K.glass, '#6E9C92'),
    gold: k.M.gold,
    letters: k.mat(K.gold, '#D4AF37'),
    signBoard: k.mat(K.flat, '#1E2422'),
    dark: k.mat(K.flat, '#1B1E1F'),
  };
}

/* ------------------------------------------------------------------------------------------ helpers */

/** Push a frame on the plan edge P → R: x along the edge from 0 to the returned length, +z outwards. */
function edgeFrame(g, P, R) {
  const dx = R[0] - P[0], dz = R[1] - P[1];
  const L = Math.hypot(dx, dz);
  g.push().at(P[0], 0, P[1]).rotY((Math.atan2(-dz, dx) * 180) / Math.PI);
  return L;
}

/** Middles of the openings of `nb` bays between piers on a front of length `L`, and their width. */
function bays(L, nb) {
  const w = (L - (nb + 1) * PIER) / nb;
  const xs = [];
  for (let i = 0; i < nb; i++) xs.push(PIER + i * (w + PIER) + w / 2);
  return { xs, w };
}

/** A glazed opening drawn behind the wall plane: glass at `z` with metal mullions (near). */
function glazing(g, Q, x, y, w, h, z, o) {
  g.mat({ ...Q.glass, aux: g.litAux(o.lit) });
  // (further away the shader draws the mullions)
  g.pane({ x, y, w, h, z, glass: o.glass, bars: [o.cols, (o.rows || []).length + 1], frame: o.frame.rgb, drawn: g.near ? 0 : 1 });
  if (!g.near) return;
  g.mat(o.frame);
  const b = o.bar || 0.07, zf = z + 0.04;
  const bar = (x0, y0, x1, y1) => g.quad([x0, y0, zf], [x1, y0, zf], [x1, y1, zf], [x0, y1, zf]);
  for (let i = 1; i < o.cols; i++) {
    const bx = x - w / 2 + (w * i) / o.cols;
    bar(bx - b / 2, y, bx + b / 2, y + h);
  }
  for (const t of o.rows || []) bar(x - w / 2, y + h * t - b / 2, x + w / 2, y + h * t + b / 2);
  bar(x - w / 2, y, x + w / 2, y + b);
}

/* ------------------------------------------------------------------------------------------- fronts */

/**
 * A street front from P to R with `nb` bays: red granite shop floors, grey granite upper floors, piers, the
 * cornice. `o.corner`: 'end' or 'start' = the side that meets the corner (its pier carries a Valkyrie).
 */
function front(g, k, Q, P, R, nb, o) {
  const L = edgeFrame(g, P, R);
  const { xs, w } = bays(L, nb);
  const sw = w, sh = 6.6, sy = 0.45; // shop windows
  const uw = Math.min(3.6, w - 0.3);
  // the shop floors
  g.flood(0.8);
  if (g.far) {
    g.mat(Q.red);
    g.quad([0, 0, 0], [L, 0, 0], [L, G1, 0], [0, G1, 0]);
    g.mat(Q.grey);
    g.quad([0, G1, 0], [L, G1, 0], [L, CORN, 0], [0, CORN, 0]);
    for (const x of xs) {
      glazing(g, Q, x, sy, sw, sh, 0.03, { lit: 0.9, glass: 'shop', frame: Q.bronze, cols: 3, rows: [0.52] });
      glazing(g, Q, x, G1 + 0.6, uw, 22.2 - G1, 0.03, { lit: 0.45, frame: Q.bronze, cols: 3, rows: FLOORS });
    }
  } else {
    const dep = g.near ? 0.45 : 0;
    g.mat(Q.red);
    g.wallOpenings({ x0: 0, y0: 0, w: L, h: G1, holes: xs.map((x) => ({ x, y: sy, w: sw, h: sh, head: 'segment', rise: 0.4 })), depth: dep });
    for (const x of xs) glazing(g, Q, x, sy, sw, sh, -dep, { lit: 0.9, glass: 'shop', frame: Q.bronze, cols: 3, rows: [0.52], bar: 0.12 });
    // the upper floors: three floors of wide windows, the sixth arched
    const holes = [];
    for (const x of xs) {
      for (const fy of FLOORS) holes.push({ x, y: fy + 0.55, w: uw, h: 2.75 });
      holes.push({ x, y: 20.0, w: 2.5, h: 2.75, head: 'round' });
    }
    const ud = g.near ? 0.35 : 0;
    g.mat(Q.grey);
    g.wallOpenings({ x0: 0, y0: G1, w: L, h: CORN - G1, holes, depth: ud });
    for (const x of xs) {
      for (const fy of FLOORS) glazing(g, Q, x, fy + 0.55, uw, 2.75, -ud, { lit: 0.45, frame: Q.bronze, cols: 3, rows: [0.72] });
      glazing(g, Q, x, 20.0, 2.5, 2.75 - 1.25, -ud, { lit: 0.35, frame: Q.bronze, cols: 2, rows: [] });
      // the arched head of the sixth-floor window
      g.mat({ ...Q.glass, aux: g.litAux(0.35) });
      const n = g.seg(10, 6);
      const arc = k.archPoints(2.5, 1.25, n).map((p) => [x + p[0], 21.5 + p[1], -ud]);
      g.face([arc[0], arc[n], ...arc.slice(1, -1).reverse()]);
    }
  }
  // piers: red granite below, grey above, with an Art Nouveau capital; spandrel panels; balconies
  if (!g.far) {
    for (let i = 0; i <= nb; i++) {
      const x = i * (w + PIER) + PIER / 2;
      g.mat(Q.red);
      g.box({ w: PIER - 0.5, h: G1 - 0.1, d: 0.2, x, y: 0, z: 0.1, open: 'kb' });
      g.mat(Q.greyPlain);
      g.box({ w: PIER - 0.7, h: 19.3 - G1, d: 0.18, x, y: G1 + 0.2, z: 0.09, open: 'kb' });
      if (g.near) {
        // capital: a flared block with a bronze cartouche over it
        g.box({ w: PIER - 0.3, h: 0.5, d: 0.35, x, y: 19.3, z: 0.17, open: 'k' });
        g.mat(Q.patina);
        g.extrude({ pts: [[x - 0.45, 20.4], [x + 0.45, 20.4], [x + 0.55, 21.1], [x + 0.3, 21.7], [x, 21.9], [x - 0.3, 21.7], [x - 0.55, 21.1]], z0: 0, z1: 0.12 });
      }
    }
    g.mat(Q.greyDark);
    // string course over the shop floors and the main cornice
    g.box({ w: L, h: 0.45, d: 0.45, x: L / 2, y: G1 - 0.2, z: 0.22, open: 'k' });
    g.box({ w: L, h: 0.35, d: 0.3, x: L / 2, y: 19.45, z: 0.15, open: 'k' });
    g.mat(Q.grey);
    g.box({ w: L + 0.4, h: 0.5, d: 0.7, x: L / 2, y: CORN - 0.9, z: 0.35, open: 'k' });
    g.box({ w: L + 0.8, h: 0.4, d: 1.1, x: L / 2, y: CORN - 0.4, z: 0.55, open: '' });
    if (g.near) {
      // granite surrounds of the upper windows, fluted strips up the piers with a flower at the top
      g.mat(Q.greyPlain);
      for (const x of xs) {
        for (const fy of FLOORS) {
          const y0 = fy + 0.55, y1 = y0 + 2.75;
          g.box({ w: 0.16, h: y1 - y0 + 0.16, d: 0.12, x: x - uw / 2 - 0.08, y: y0 - 0.08, z: 0.06, open: 'k' });
          g.box({ w: 0.16, h: y1 - y0 + 0.16, d: 0.12, x: x + uw / 2 + 0.08, y: y0 - 0.08, z: 0.06, open: 'k' });
          g.box({ w: uw + 0.32, h: 0.18, d: 0.16, x, y: y1, z: 0.08, open: 'k' });
        }
      }
      for (let i = 0; i <= nb; i++) {
        const x = i * (w + PIER) + PIER / 2;
        g.mat(Q.greyDark);
        for (const dx of [-0.25, 0, 0.25]) g.box({ w: 0.1, h: 9.6, d: 0.08, x: x + dx, y: 9.2, z: 0.2, open: 'kb' });
        g.mat(Q.patina);
        g.lathe({ x, y: 18.8, z: 0.32, profile: [[0.05, 0], [0.22, 0.12], [0.26, 0.3], [0.12, 0.42], [0, 0.45]], segments: 6 });
      }
      // bronze spandrels under the upper windows, balconies on the third and fifth floors
      g.mat(Q.bronze);
      for (const x of xs) for (const fy of FLOORS.slice(1)) g.box({ w: uw, h: 0.4, d: 0.05, x, y: fy + 0.1, z: 0.03, open: 'k' });
      for (const [fi, pick] of [[0, (i) => i === 0 || i === nb - 1 || i === (nb >> 1)], [2, (i) => i % 2 === 1]]) {
        xs.forEach((x, i) => {
          if (!pick(i)) return;
          const fy = FLOORS[fi];
          g.mat(Q.greyDark);
          g.box({ w: uw + 0.6, h: 0.22, d: 0.8, x, y: fy + 0.33, z: 0.4, open: '' });
          railing(g, Q, x - uw / 2 - 0.2, x + uw / 2 + 0.2, fy + 0.55, 0.78);
        });
      }
    } else {
      g.mat(Q.greyDark);
      xs.forEach((x, i) => {
        if (i === 0 || i === nb - 1 || i === nb >> 1) g.box({ w: uw + 0.6, h: 1.1, d: 0.8, x, y: FLOORS[0] + 0.33, z: 0.4, open: 'k' });
      });
    }
  }
  // the Valkyrie on her prow on the pier at the corner
  if (o.corner) valkyrie(g, k, Q, o.corner === 'end' ? L - PIER / 2 : PIER / 2, o.corner === 'end' ? 1 : -1);
  // «ДОМ КНИГИ» over the shop window next to the corner
  if (g.near && o.sign) {
    const x = o.corner === 'end' ? xs[nb - 1] : xs[0];
    g.mat(Q.signBoard);
    g.box({ w: sw - 0.4, h: 0.85, d: 0.08, x, y: 7.15, z: 0.25, open: 'k' });
    g.text({ text: 'ДОМ КНИГИ', h: 0.6, w: sw - 0.8, x, y: 7.28, z: 0.3, mat: Q.letters, font: 'sans', bold: true });
  }
  g.pop();
}

/** A bronze balcony railing with plant scrolls, from `x0` to `x1` on the floor `y`, `d` deep. */
function railing(g, Q, x0, x1, y, d) {
  g.mat(Q.patina);
  const h = 1.0, z = d;
  g.tube({ path: [[x0, y + h, 0.05], [x0, y + h, z], [x1, y + h, z], [x1, y + h, 0.05]], r: 0.035, segments: 4 });
  const n = Math.max(2, Math.round((x1 - x0) / 0.5));
  for (let i = 0; i <= n; i++) {
    const x = x0 + ((x1 - x0) * i) / n;
    g.box({ w: 0.035, h, d: 0.035, x, y, z, open: 'b' });
    if (i < n) {
      // a whiplash scroll between two bars
      const xm = x + (x1 - x0) / n / 2;
      g.tube({ path: [[x, y + 0.2, z], [xm - 0.12, y + 0.55, z], [xm + 0.05, y + 0.75, z], [xm + 0.18, y + 0.55, z], [xm, y + 0.4, z]], r: 0.02, segments: 3 });
    }
  }
}

/**
 * A bronze Valkyrie on a ship's prow standing out from the pier at `x` (on the front's plane), floors 3–4.
 * `side` = which way the prow is turned (towards the corner).
 */
function valkyrie(g, k, Q, x, side) {
  g.push().at(x, 0, 0);
  g.mat(Q.patina).flood(1.8);
  // the prow: a keel shape projecting from the pier
  const y0 = 9.4;
  if (g.far) {
    g.box({ w: 1.0, h: 4.4, d: 1.4, y: y0 - 1.2, z: 0.7 });
    g.pop();
    return;
  }
  // a bow coming out of the wall: deck, flaring sides, a keel under it
  g.prism({ pts: [[-0.8, 0], [0.8, 0], [0.45, 1.1], [0, 1.95], [-0.45, 1.1]], y0: y0 - 1.3, y1: y0 + 0.15 });
  g.prism({ pts: [[-0.45, 0], [0.45, 0], [0, 1.2]], y0: y0 - 2.6, y1: y0 - 1.3 });
  // the figure: a helmeted woman, a spindle in her raised right hand
  g.push().at(0, y0 + 0.15, 0.8).rotY(side * 25);
  g.figure({ h: 3.0, pose: { base: 'victory', armR: [110, 25, 20] }, female: true, helmet: true, robe: 'long', cloak: true, holdR: { type: 'staff', h: 0.4 } });
  if (g.near) {
    // the sewing machine at her feet: a bed, the arm and the wheel
    g.box({ w: 0.7, h: 0.12, d: 0.3, x: -0.35, y: 0, z: 0.55 });
    g.box({ w: 0.12, h: 0.35, d: 0.16, x: -0.6, y: 0.12, z: 0.55 });
    g.box({ w: 0.55, h: 0.1, d: 0.14, x: -0.38, y: 0.42, z: 0.55 });
    g.torus({ R: 0.13, r: 0.025, x: -0.72, y: 0.3, z: 0.55, tube: 3, segments: 8 });
  }
  g.pop();
  g.flood(1);
  g.pop();
}

/** The bowed chamfer on the corner: the door, «ДОМ КНИГИ», narrow windows, the cornice. */
function corner(g, k, Q) {
  for (let i = 0; i + 1 < CORNER.length; i++) {
    const L = edgeFrame(g, CORNER[i], CORNER[i + 1]);
    g.mat(Q.red).flood(0.8);
    g.quad([0, 0, 0], [L, 0, 0], [L, G1, 0], [0, G1, 0]);
    g.mat(Q.grey);
    if (i === 1 && !g.far) {
      // the middle facet: the door below, a narrow window on each floor above
      const holes = [];
      for (const fy of FLOORS) holes.push({ x: L / 2, y: fy + 0.55, w: 0.75, h: 2.75 });
      holes.push({ x: L / 2, y: 20.0, w: 0.75, h: 2.75, head: 'round' });
      g.wallOpenings({ x0: 0, y0: G1, w: L, h: CORN - G1, holes, depth: g.near ? 0.3 : 0 });
      for (const h of holes) glazing(g, Q, h.x, h.y, h.w, h.h, g.near ? -0.3 : 0, { lit: 0.4, frame: Q.bronze, cols: 1, rows: [0.7] });
    } else {
      g.quad([0, G1, 0], [L, G1, 0], [L, CORN, 0], [0, CORN, 0]);
    }
    g.mat(Q.grey);
    if (!g.far) g.box({ w: L + 0.3, h: 0.4, d: 1.1, x: L / 2, y: CORN - 0.4, z: 0.55 });
    g.pop();
  }
  // the corner door and the sign over it, on a frame across the chamfer
  const L = edgeFrame(g, B, C);
  if (!g.far) {
    g.mat(Q.bronze);
    g.box({ w: 2.1, h: 4.4, d: 0.15, x: L / 2, y: 0.15, z: 0.35, open: 'k' });
    g.mat({ ...Q.glass, aux: g.litAux(0.9) });
    g.quad([L / 2 - 0.85, 0.4, 0.44], [L / 2 + 0.85, 0.4, 0.44], [L / 2 + 0.85, 4.3, 0.44], [L / 2 - 0.85, 4.3, 0.44]);
    g.mat(Q.signBoard);
    g.box({ w: L + 1.2, h: 1.5, d: 0.12, x: L / 2, y: 5.2, z: 0.6, open: 'k' });
    g.text({ text: 'ДОМ\nКНИГИ', h: 0.5, w: L + 1.0, x: L / 2, y: 6.15, z: 0.67, mat: Q.letters, font: 'sans', bold: true });
  }
  g.pop();
}

/* ------------------------------------------------------------------------------------- back and roof */

function backWalls(g, Q) {
  g.mat(Q.party).flood(0.3);
  for (let i = 0; i + 1 < BACK.length; i++) {
    const L = edgeFrame(g, BACK[i], BACK[i + 1]);
    g.quad([0, 0, 0], [L, 0, 0], [L, CORN, 0], [0, CORN, 0]);
    g.pop();
  }
  g.flood(1);
}

function mansard(g, k, Q) {
  const lo = k.offsetPath(RING, true, -0.2), hi = k.offsetPath(RING, true, -2.3);
  g.mat(Q.mansard).flood(0.4);
  const n = RING.length;
  for (let i = 0; i < n; i++) {
    const j = (i + 1) % n;
    g.quad([lo[i][0], CORN, lo[i][1]], [lo[j][0], CORN, lo[j][1]], [hi[j][0], MANS, hi[j][1]], [hi[i][0], MANS, hi[i][1]]);
  }
  g.mat(Q.flat);
  g.face(hi.map((p) => [p[0], MANS, p[1]]), { concave: true });
  g.flood(1);
  if (g.far) return;
  // dormers on the street fronts: round and oval, in grey granite frames
  for (const [P, R, nb] of [[A, B, 4], [C, D, 8]]) {
    const L = edgeFrame(g, P, R);
    const { xs } = bays(L, nb);
    xs.forEach((x, i) => {
      g.push().at(x, 0, -0.9);
      g.mat(Q.mansard);
      g.box({ w: 1.7, h: 2.1, d: 1.2, y: CORN + 0.6, z: -0.3, open: 'kb' });
      g.wedge({ w: 1.9, d: 1.3, h: 0.6, y: CORN + 2.7, z: -0.3, open: 'b' });
      if (i % 2) {
        g.oculus({ r: 0.55, x: 0, y: CORN + 1.65, z: 0.3, trimMat: Q.grey, lit: 0.3 });
      } else {
        g.push().at(0, CORN + 1.65, 0).scale(0.8, 1.35, 1);
        g.oculus({ r: 0.55, x: 0, y: 0, z: 0.3, trimMat: Q.grey, lit: 0.3 });
        g.pop();
      }
      g.pop();
    });
    g.pop();
  }
}

/* -------------------------------------------------------------------------------------------- tower */

function tower(g, k, Q, env) {
  // oriented on the corner diagonal (local +z of this frame points at the chamfer)
  const az = Math.atan2(16.6 - T[0], 24.4 - T[1]) * (180 / Math.PI);
  g.push().at(T[0], 0, T[1]).rotY(az);
  // the drum on the corner, round arched windows
  g.mat(Q.grey).flood(1.0);
  g.cyl({ r: 3.4, h: DRUM - CORN + 0.5, y: CORN - 0.5, segments: g.seg(24, 12, 8), caps: false });
  if (!g.far) {
    for (let i = 0; i < 8; i++) {
      g.push().rotY(i * 45);
      glazing(g, Q, 0, MANS + 0.45, 1.0, 2.2, 3.41, { lit: 0.5, frame: Q.bronze, cols: 1, rows: [0.6] });
      g.pop();
    }
    g.mat(Q.grey);
    // a moulded base where the drum leaves the roof, and its cornice
    if (g.near) g.lathe({ profile: [[3.4, MANS - 0.1], [3.6, MANS + 0.05], [3.6, MANS + 0.3], [3.4, MANS + 0.35]], segments: g.seg(24, 12) });
    g.lathe({ profile: [[3.4, DRUM - 0.5], [3.75, DRUM - 0.3], [3.75, DRUM - 0.05], [3.2, DRUM]], segments: g.seg(24, 12) });
  }
  // the glass dome: elongated, ribbed, oval in plan (narrower across the diagonal)
  const y0 = DRUM;
  const prof = [[3.2, 0], [3.32, 1.6], [3.22, 3.6], [2.9, 5.8], [2.3, 7.9], [1.55, 9.6], [0.85, 10.7], [0.55, 11.0]];
  g.push().scale(0.82, 1, 1);
  g.mat({ ...Q.domeGlass, aux: g.litAux(1) });
  g.lathe({ y: y0, profile: prof, segments: g.seg(28, 14, 8), crease: 60 });
  if (!g.far) {
    g.mat(Q.frame);
    const ribs = g.near ? 16 : 8;
    for (let i = 0; i < ribs; i++) {
      const a = ((i * 360) / ribs) * (Math.PI / 180);
      g.tube({ path: prof.map((p) => [(p[0] + 0.04) * Math.sin(a), y0 + p[1], (p[0] + 0.04) * Math.cos(a)]), r: 0.06, segments: 4 });
    }
    for (const t of g.near ? [1, 2, 3, 4, 5] : [2, 4]) g.torus({ R: prof[t][0] + 0.04, r: 0.07, y: y0 + prof[t][1], tube: g.near ? 4 : 3 });
  }
  g.pop();
  // the eagle at the foot of the dome, facing the corner
  g.mat(Q.patina).flood(1.6);
  g.push().at(0, DRUM, 3.55);
  // (its wings are thrown up in a V, each half as long again as the bird is high; it stands on drapery that falls over the
  // cornice, an olive branch in its claws: carved offline after photographs from the roof, scripts/beasts/eagles.js)
  if (!drawSculpt(g, env, 'singer-eagle', { far: eagleFar })) g.eagle({ h: 2.1, heads: 1, spread: 1.6, raise: 54 });
  g.pop();
  // the crown: three bronze women hold the glass globe
  const yt = y0 + 11.0;
  g.mat(Q.patina);
  g.cyl({ r: 0.75, h: 0.5, y: yt - 0.1, segments: g.seg(12, 8, 6) });
  if (g.near) {
    for (let i = 0; i < 3; i++) {
      g.push().rotY(i * 120).at(0, yt + 0.4, 0.62);
      g.figure({ h: 2.2, pose: { base: 'atlas', armR: [165, 25, 40], armL: [165, 25, 40] }, female: true, robe: 'long' });
      g.pop();
    }
  } else {
    for (let i = 0; i < 3; i++) {
      g.push().rotY(i * 120);
      g.lathe({ x: 0, z: 0.62, y: yt + 0.4, profile: [[0.32, 0], [0.22, 1.2], [0.3, 2.3]], segments: g.seg(8, 5, 4) });
      g.pop();
    }
  }
  const gy = yt + 0.4 + 2.2 + 1.4 - 0.75;
  g.mat({ ...Q.globe, aux: g.litAux(1) }).flood(1.2);
  g.ball({ r: 1.4, y: gy, segments: g.seg(20, 12, 8), rings: g.seg(12, 8, 5) });
  // meridians of the globe's frame and the gilded band with the name
  g.mat(Q.frame);
  if (g.near) for (let i = 0; i < 4; i++) {
    g.push().at(0, gy, 0).rotY(i * 45).rotX(90);
    g.torus({ R: 1.42, r: 0.035, y: 0, tube: 3 });
    g.pop();
  }
  g.mat(Q.gold);
  g.cyl({ r: 1.46, h: 0.42, y: gy - 0.21, segments: g.seg(20, 12, 8), caps: false });
  if (g.near) {
    // «ЗИНГЕРЪ» round the band, letter by letter, facing the corner
    const word = 'ЗИНГЕРЪ';
    for (let i = 0; i < word.length; i++) {
      const a = (i - (word.length - 1) / 2) * 15;
      g.push().rotY(a);
      g.text({ text: word[i], h: 0.26, w: 0.3, x: 0, y: gy - 0.12, z: 1.45, mat: Q.letters, font: 'serif', spacing: 0 });
      g.pop();
    }
  }
  g.flood(1);
  g.pop();
}

/* -------------------------------------------------------------------------------------------- build */

export const sculpts = (q) => sculptFiles('singer-eagle', q, (name) => new URL(`./eagles/${name}.vws`, import.meta.url));

export function build(k, env) {
  const g = k.geo(env);
  const Q = materials(k);
  front(g, k, Q, A, B, 4, { corner: 'end', sign: true });
  front(g, k, Q, C, D, 8, { corner: 'start', sign: true });
  corner(g, k, Q);
  backWalls(g, Q);
  mansard(g, k, Q);
  tower(g, k, Q, env);
  return g;
}

export function collision(c) {
  const ring = kitOrder(RING);
  c.ring(ring, 0, MANS);
  c.floor(ring, MANS);
  c.cylinder({ x: T[0], z: T[1], r: 3.5, n: 8, y0: MANS, y1: 43 });
}
