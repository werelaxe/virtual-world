/**
 * Дом компании «Зингер» — Дом книги (1902–1904, Pavel Suzor, Art Nouveau). Dossier: docs/style/landmarks.md §3.9;
 * night: life.md §10.2 (the glass dome and the globe lit from inside).
 *
 * Local frame: origin = the middle of the OSM outline (102305449) on the ground; +z = 197°, the Nevsky Prospekt
 * front; +x = 107°, towards the Griboedov Canal. The outline is a trapezoid: the Nevsky front from A (west, the party
 * wall) to the corner, the canal front from the corner to D (54 m), then the party walls. The corner is a round bow
 * of radius 3.6 m (the OSM chamfer is its chord); the glass tower stands over it.
 *
 * What is where (heights measured on photographs from the bridge and from the garden of the cathedral, scale: the
 * cornice at 23.5 m [S:W] and the globe of 2.8 m [S:Q]; all else [E], see the dossier):
 * - floors 1–2 to 7.5 m: dark red-brown granite, one great round arch to a bay with heavy toothed voussoirs and a green
 *   bronze mask on the keystone; plate glass with a dark transom band at mid-height; on every pier a dark polished panel
 *   with a gilded bracket and a white globe lamp;
 * - a balcony all along at 7.5 m (stone pedestals, bronze openwork); floors 3–6 of light grey banded granite: the
 *   windows of floors 3–5 stand in one strip with a gold mosaic band and a bronze railing under each, the fifth
 *   arched; three small windows to a bay on the sixth; a balustrade on the cornice; a steep dark mansard with stone
 *   dormers; glass roofs over the two courts;
 * - two risalits (the third bay from the corner on both fronts) and the bow of the corner: a great arch through
 *   floors 5–6 that breaks through the cornice, framed in green bronze, a pair of bronze women on ships' prows
 *   beside it at 17.5–23 m (one with a spear, one winged), the gold mosaic band «КОМПАНIЯ ЗИНГЕРЪ» with red letters
 *   on the parapet at its foot (a photograph: docs/photos.md);
 * - over the bow a stone storey to 27.4 m, the glass dome (⌀ 6.6 m, glazed for 5.8 m, a ribbed copper cap of 2.5 m),
 *   an eagle of 3.9 m at its foot towards the corner, on top a gadrooned cushion with seated bronze women who lift
 *   the glass globe: a cream band round its middle, the top at 40.5 m.
 * Today's lettering: «ДОМ КНИГИ» in gold on a dark cartouche over the corner door, gold words on the transom bands.
 */
import { kitOrder } from '../../../world/landmark/ext/nevsky/common.js';
import { drawSculpt, sculptFiles } from '../../../world/landmark/sculpt.js';
import eagleFar from './eagles/singer-eagle.far.js';

const DEG = Math.PI / 180;
const add = (a, b, k = 1) => [a[0] + b[0] * k, a[1] + b[1] * k];
const unit = (v) => { const l = Math.hypot(v[0], v[1]) || 1; return [v[0] / l, v[1] / l]; };

/* --------------------------------------------------------------------------------------------- plan */

const A = [-11.76, 26.93], D = [12.53, -28.43];
/** Along the Nevsky front (west to east) and along the canal front (south to north); their outward normals. */
const U1 = unit([15.66 - A[0], 25.48 - A[1]]), U2 = unit([D[0] - 17.55, D[1] - 23.28]);
const N1 = [-U1[1], U1[0]], N2 = [-U2[1], U2[0]];
/** Where the two fronts would meet. */
const X = (() => {
  const dx = 17.55 - A[0], dz = 23.28 - A[1];
  const s = (-dx * U2[1] + U2[0] * dz) / (-U1[0] * U2[1] + U2[0] * U1[1]);
  return add(A, U1, s);
})();
/** The bow of the corner: radius, the angle it turns through, its ends on the two fronts, its centre. */
const BOW_R = 3.6;
const THETA = Math.acos(N1[0] * N2[0] + N1[1] * N2[1]);
const TL = BOW_R * Math.tan(THETA / 2);
const P1 = add(X, U1, -TL), P2 = add(X, U2, TL);
const O = add(P1, N1, -BOW_R);
/** Outward direction at the angle `phi` of the bow (0 = Nevsky, THETA = canal), and the point at radius `r`. */
const bowN = (phi) => [N1[0] * Math.cos(phi) + U1[0] * Math.sin(phi), N1[1] * Math.cos(phi) + U1[1] * Math.sin(phi)];
const bowPt = (phi, r = BOW_R) => add(O, bowN(phi), r);
const NF = 5; // facets of the bow: a pier, three windows, a pier
const BOW = Array.from({ length: NF + 1 }, (_, i) => bowPt((THETA * i) / NF));
const FW = 2 * BOW_R * Math.sin(THETA / (2 * NF));
/** The party walls, D back round to A (OSM outline). */
const BACK = [D, [-15.72, -26.21], [-14.85, -17.48], [-14.54, -12.7], [-16.44, -12.58], [-15.99, -5.22], [-14.1, -5.4], A];
const RING = [A, ...BOW, ...BACK.slice(0, -1)];
/** Axis of the tower: a little behind the centre of the bow. */
const BIS = bowN(THETA / 2);
const T = add(O, BIS, -0.5);

const G1 = 7.5, CORN = 23.5, MANS = 28.2;
const SILL = 0.6, ARCH_TOP = 6.4, BAND = [3.5, 4.1];
const PIER = 1.9;
/** Great arches of the risalits and of the bow: springing line, half the glass, half the stone archivolt. */
const GA = { y: 22.5, a: 1.6 };
/** The tower: foot of the dome, top of its glass, top of the copper cap, foot and centre of the globe. */
const DOME = { y: 27.4, r: 3.3, glass: 5.8, cap: 2.5, group: 2.0, globe: 1.4 };
const TOP = DOME.y + DOME.glass + DOME.cap + DOME.group + 2 * DOME.globe;
/** The two courts under glass [E]: middle (x, z), size along x and z. */
const COURTS = [[0.5, 8.5, 11, 13], [-1.5, -13.5, 10, 12]];
const OAK = [0x8a, 0x67, 0x3a];

export const meta = {
  id: 'singer',
  name: 'Дом компании «Зингер»',
  replaces: [102305449],
  at: { lat: 59.93586, lon: 30.32588 },
  facing: 197,
  ground: 'curb',
  radius: 36,
  height: Math.round(TOP * 10) / 10,
  // (warm white lamps on the granite, as the neighbours of the avenue; a cold tint turned the whole front mint green)
  flood: { color: '#FFF0DC', strength: 0.9 },
  photos: true,
  studio: { detail: [T[0] + 13, 31, T[1] + 17, T[0], 33, T[1]] },
};

/* ----------------------------------------------------------------------------------------- materials */

function materials(k) {
  const K = k.KIND, P = k.PATTERN, F = { flood: 0.6 }, FT = { flood: 1.3 };
  return {
    red: k.mat(K.stone, '#5F4E4A', { pattern: P.ashlar, param: 245, ...F }),
    redTrim: k.mat(K.stone, '#6E5C56', F),
    redPol: k.mat(K.polished, '#56423E', F),
    panel: k.mat(K.polished, '#20261E', F),
    grey: k.mat(K.stone, '#A9A7A0', { pattern: P.rustic, param: 42, ...F }),
    greyPlain: k.mat(K.stone, '#A9A7A0', F),
    greyDark: k.mat(K.stone, '#8C8983', F),
    slots: k.mat(K.stone, '#A9A7A0', { pattern: P.dentils, param: 26, ...F }),
    party: k.mat(K.plaster, '#A89C88', { flood: 0.2 }),
    mansard: k.mat(K.roof, '#3B3D41', { pattern: P.scales, param: 24, flood: 0.3 }),
    flat: k.mat(K.roof, '#4A4D50', { flood: 0.2 }),
    bronze: k.mat(K.bronze, '#4A4634', F),
    grille: k.mat(K.bronze, '#4C4A36', { pattern: P.dentils, param: 13, ...F }),
    face: k.mat(K.bronze, '#6E5236', F),
    board: k.mat(K.flat, '#2A2E26', F),
    patina: k.mat(K.patina, '#6F8873', { flood: 1.0 }),
    copper: k.mat(K.patina, '#5E8C6C', { pattern: P.ribs, param: 24, ...FT }),
    patinaTop: k.mat(K.patina, '#6F8873', FT),
    paleGreen: k.mat(K.flat, '#B9D2B6', FT),
    cream: k.mat(K.flat, '#E0E3CC', FT),
    mosaic: k.mat(K.glazed, '#B99A5E', F),
    mosaicRed: k.mat(K.flat, '#A8443C', F),
    glass: k.M.glass,
    // (lit from inside every night: among the first panes to light, and the whitest lamp of the table)
    domeGlass: { ...k.mat(K.glass, '#7E9AA3'), aux: 34 },
    gold: k.M.gold,
    gilt: k.mat(K.gold, '#C99A3C', { flood: 1.2 }),
    lamp: k.M.lamp,
    wood: k.mat(K.wood, '#4E3B26', F),
  };
}

/* ------------------------------------------------------------------------------------------ helpers */

/** Push a frame on the plan edge P → R: x along the edge from 0 to the returned length, +z outwards. */
function edgeFrame(g, P, R) {
  const dx = R[0] - P[0], dz = R[1] - P[1];
  g.push().at(P[0], 0, P[1]).rotY(Math.atan2(-dz, dx) / DEG);
  return Math.hypot(dx, dz);
}

/** Push a frame at a point of the plan whose +z looks along `n`. */
function lookFrame(g, p, n, y = 0) {
  return g.push().at(p[0], y, p[1]).rotY(Math.atan2(n[0], n[1]) / DEG);
}

const quadZ = (g, x0, y0, x1, y1, z) => g.quad([x0, y0, z], [x1, y0, z], [x1, y1, z], [x0, y1, z]);

/** A window of the upper floors: glass behind the wall plane, an oak frame drawn by the shader. */
function pane(g, Q, x, y, w, h, z, lit, o = {}) {
  g.mat({ ...Q.glass, aux: g.litAux(lit) });
  g.pane({ x, y, w, h, z, head: o.head, glass: o.glass, bars: o.bars || [w > 2 ? 3 : w > 1.2 ? 2 : 1, 2], frame: o.frame || OAK, drawn: 1 });
}

/** A band of the arch `y(u)` of half-width `a` between `x0` and `x1` of a facet whose left edge is at `u0`: the wall from `lo(u)` to `hi(u)`. */
function archWall(g, x0, x1, u0, lo, hi, z, n) {
  const low = [], top = [];
  for (let i = 0; i <= n; i++) {
    const x = x0 + ((x1 - x0) * i) / n, u = u0 + x;
    const a = lo(u), b = hi(u);
    if (b - a < 0.02 && (i === 0 || i === n)) continue;
    low.push([x, a, z]);
    top.push([x, Math.max(b, a + 0.01), z]);
  }
  if (low.length < 2) return;
  g.face([...low, ...top.reverse()], { concave: true });
}

/* --------------------------------------------------------------------------------- the shop floors */

/** The glass of a great arch of the shop floors: the shop below a dark transom band with a gold word, the arch above. */
function shopGlass(g, Q, x, w, z, word, top = ARCH_TOP, sill = SILL) {
  g.mat({ ...Q.glass, aux: g.litAux(0.95) });
  g.pane({ x, y: sill, w, h: BAND[0] - sill, z, glass: 'shop', bars: [w > 3 ? 3 : 2, 1], frame: Q.bronze.rgb, drawn: 1 });
  g.mat({ ...Q.glass, aux: g.litAux(0.95) });
  g.pane({ x, y: BAND[1], w, h: top - BAND[1], z, glass: 'shop', head: 'round', bars: [w > 3 ? 3 : 2, 1], frame: Q.bronze.rgb, drawn: 1 });
  g.mat(Q.board);
  quadZ(g, x - w / 2, BAND[0], x + w / 2, BAND[1], z + 0.03);
  if (g.near && word) g.text({ text: word, h: 0.3, w: w - 0.9, x, y: BAND[0] + 0.15, z: z + 0.06, mat: Q.gilt, font: 'serif' });
}

/** The stone round a great arch: the archivolt, toothed blocks up the jambs, the keystone with its bronze mask. */
function archStone(g, Q, x, w, top = ARCH_TOP, sill = SILL) {
  const spring = top - w / 2;
  g.mat(Q.redTrim);
  g.arch({ w, rise: w / 2, thick: 0.5, depth: 0.14, x, y: spring, z: 0.14, faces: 'fe', segments: g.seg(12, 6) });
  if (!g.near) return;
  for (let y = sill + 0.15, i = 0; y + 0.45 < spring + 0.2; y += 0.9, i++) {
    for (const s of [-1, 1]) g.box({ w: 0.5, h: 0.45, d: 0.14, x: x + s * (w / 2 + 0.25), y, z: 0.07, open: 'k' });
  }
  // the blocks of the arch that stand out, every other one
  for (const t of [-60, -30, 30, 60]) {
    const r = w / 2 + 0.3, c = Math.cos(t * DEG), s = Math.sin(t * DEG);
    g.push().at(x + r * s, spring + r * c, 0.09).rotZ(-t);
    g.box({ w: 0.5, h: 0.62, d: 0.18, y: -0.31, open: 'k' });
    g.pop();
  }
  g.box({ w: 0.66, h: 0.95, d: 0.3, x, y: top - 0.1, z: 0.15, open: 'k' });
  // the mask in its wreath
  g.mat(Q.patina);
  g.ball({ rx: 0.36, ry: 0.4, rz: 0.16, x, y: top + 0.42, z: 0.32, segments: 8, rings: 5 });
  g.mat(Q.face);
  g.ball({ rx: 0.17, ry: 0.22, rz: 0.14, x, y: top + 0.4, z: 0.43, segments: 6, rings: 4 });
}

/** A pier of the shop floors, in a frame on its middle: the dark polished panel, the gilded bracket, the white globe. */
function pierLamp(g, Q) {
  g.mat(Q.panel);
  g.box({ w: 0.92, h: 3.5, d: 0.07, y: 1.45, z: 0.035, open: 'k' });
  if (!g.near) {
    g.mat(Q.gilt);
    quadZ(g, -0.07, 1.9, 0.07, 4.7, 0.09);
    return;
  }
  g.mat(Q.gilt);
  // the stem: a long stalk that swells into leaves, a volute at the foot and a great one at the head
  g.tube({ path: [[0.04, 1.75, 0.12], [-0.03, 2.5, 0.15], [0.04, 3.3, 0.16], [0, 4.0, 0.15], [-0.1, 4.45, 0.2]], radii: [0.05, 0.075, 0.06, 0.085, 0.07], segments: 5 });
  for (const [x, y, r] of [[0.14, 1.72, 0.15], [-0.2, 4.55, 0.24]]) {
    g.push().at(x, y, 0.16).rotX(90);
    g.torus({ R: r, r: 0.055, tube: 5, segments: 12 });
    g.pop();
  }
  g.ball({ rx: 0.13, ry: 0.3, rz: 0.1, x: 0.02, y: 3.0, z: 0.2, segments: 6, rings: 4 });
  // the arm and the lamp that hangs from it
  g.tube({ path: [[-0.2, 4.6, 0.2], [-0.3, 4.72, 0.45], [-0.3, 4.6, 0.62], [-0.3, 4.42, 0.62]], r: 0.03, segments: 4 });
  g.mat(Q.lamp);
  g.ball({ r: 0.2, x: -0.3, y: 4.22, z: 0.62, segments: 10, rings: 6 });
}

/** The balcony over the shop floors between `x0` and `x1`: the dark cornice, the slab, pedestals, bronze panels. */
function balcony(g, Q, x0, x1, posts, skip) {
  const L = x1 - x0, xm = (x0 + x1) / 2;
  g.mat(Q.redTrim);
  g.box({ w: L, h: 0.32, d: 0.5, x: xm, y: G1 - 0.55, z: 0.25, open: 'k' });
  g.mat(Q.greyDark);
  g.box({ w: L, h: 0.23, d: 0.95, x: xm, y: G1 - 0.23, z: 0.475, open: 'k' });
  g.mat(Q.greyPlain);
  for (const x of posts) g.box({ w: 0.7, h: 1.0, d: 0.45, x, y: G1, z: 0.7, open: 'b' });
  for (let i = 0; i + 1 < posts.length; i++) {
    if (skip && skip(i)) continue;
    const a = posts[i] + 0.35, b = posts[i + 1] - 0.35;
    g.mat(Q.grille);
    quadZ(g, a, G1 + 0.1, b, G1 + 0.84, 0.82);
    g.mat(Q.greyPlain);
    g.box({ w: b - a, h: 0.1, d: 0.2, x: (a + b) / 2, y: G1 + 0.84, z: 0.82, open: 'lr' });
    g.box({ w: b - a, h: 0.1, d: 0.2, x: (a + b) / 2, y: G1, z: 0.82, open: 'lrb' });
  }
}

/** The gold mosaic band with the red name on a parapet: three pieces of the photograph, or drawn. `bend`: radius of a bowed parapet. */
function nameBand(g, Q, w, y, z, bend) {
  const h = (w * 0.56) / 5.2;
  let drawn = 0;
  if (!g.far) {
    for (let i = 0; i < 3; i++) {
      const o = { y, w: w / 3, h };
      if (bend) {
        g.push().rotY(((i - 1) * (w / 3)) / bend / DEG);
        if (g.photo(`band-${i + 1}`, { ...o, x: 0, z: bend, bend })) drawn++;
        g.pop();
      } else if (g.photo(`band-${i + 1}`, { ...o, x: (i - 1) * (w / 3), z })) drawn++;
    }
  }
  if (drawn === 3) return;
  // (no photograph: gold smalt and the name in red)
  g.mat(Q.mosaic);
  if (bend) {
    const n = g.seg(8, 4, 2), half = w / 2 / bend;
    for (let i = 0; i < n; i++) {
      const a = -half + (2 * half * i) / n, b = -half + (2 * half * (i + 1)) / n, r = bend - 0.005;
      g.quad([r * Math.sin(a), y, r * Math.cos(a)], [r * Math.sin(b), y, r * Math.cos(b)], [r * Math.sin(b), y + h, r * Math.cos(b)], [r * Math.sin(a), y + h, r * Math.cos(a)]);
    }
  } else quadZ(g, -w / 2, y, w / 2, y + h, z - 0.005);
  if (!g.near || drawn) return;
  const word = 'КОМПАНIЯ ЗИНГЕРЪ';
  if (!bend) g.text({ text: word, h: h * 0.52, w: w - 0.3, x: 0, y: y + h * 0.24, z: z + 0.01, mat: Q.mosaicRed, font: 'sans', bold: true });
  else {
    for (let i = 0; i < word.length; i++) {
      if (word[i] === ' ') continue;
      g.push().rotY((((i - (word.length - 1) / 2) * (w - 0.5)) / word.length / bend) / DEG);
      g.text({ text: word[i], h: h * 0.52, w: 0.3, x: 0, y: y + h * 0.24, z: bend + 0.01, mat: Q.mosaicRed, font: 'sans', bold: true, spacing: 0 });
      g.pop();
    }
  }
}

/* ------------------------------------------------------------------------------- the upper floors */

/**
 * The glass of one strip of windows of floors 3 to 5, `w` wide round `x`: three windows, under the upper two a gold
 * mosaic band and a bronze railing. `top`: head of the fifth-floor window (`'round'` or nothing).
 */
function strip(g, Q, x, w, z, o = {}) {
  const lit = o.lit || 0.4, x0 = x - w / 2, x1 = x + w / 2;
  pane(g, Q, x, 8.0, w, 2.9, z, lit);
  pane(g, Q, x, 11.75, w, 3.15, z, lit);
  if (o.top !== false) pane(g, Q, x, 15.75, w, 3.55, z, lit, { head: 'round' });
  for (const y of o.top !== false ? [10.9, 14.9] : [10.9]) {
    g.mat(Q.greyPlain);
    quadZ(g, x0, y, x1, y + 0.35, z + 0.03);
    g.mat(Q.mosaic);
    quadZ(g, x0, y + 0.35, x1, y + 0.85, z + 0.06);
    g.mat(Q.grille);
    quadZ(g, x0, y + 0.85, x1, y + 1.75, g.near ? 0.04 : z + 0.08);
  }
}

/** A ship's prow that comes out of the wall with a bronze woman on it, in a frame on the wall under her feet. */
function valkyrie(g, Q, winged, turn) {
  g.mat(Q.patina);
  if (g.far) {
    g.box({ w: 1.1, h: 5.2, d: 1.2, y: -1.6, z: 0.6, open: 'k' });
    return;
  }
  // the bow of the ship: the deck, the flaring sides, the stem with its scroll
  g.prism({ pts: [[-0.75, 0], [0.75, 0], [0.5, 0.95], [0, 1.75], [-0.5, 0.95]], y0: -0.5, y1: 0 });
  g.prism({ pts: [[-0.5, 0], [0.5, 0], [0.28, 0.8], [0, 1.45], [-0.28, 0.8]], y0: -1.15, y1: -0.5 });
  g.prism({ pts: [[-0.22, 0], [0.22, 0], [0, 1.0]], y0: -1.7, y1: -1.15 });
  if (g.near) {
    g.push().at(0, 0.05, 1.7).rotY(90).rotX(90);
    g.torus({ R: 0.22, r: 0.07, tube: 4, segments: 8 });
    g.pop();
  }
  g.push().at(0, 0, 0.62).rotY(turn);
  const detail = g.near ? 'medium' : 'low';
  // (from the distance of the middle level a woman of 3.4 m is a dozen pixels: her silhouette is enough there)
  g.withLod(g.near ? 'near' : 'far', () => {
    if (winged) {
      g.figure({ h: 3.4, detail, female: true, pose: { base: 'victory', armR: [100, 40, 30] }, helmet: true, robe: { kind: 'long', cling: 0.6 }, wings: { span: 1.25, raise: 35, sweep: 30 }, holdR: { type: 'staff', h: 0.45 }, seed: 5 });
    } else {
      g.figure({ h: 3.4, detail, female: true, pose: { base: 'stand', armR: [115, 35, 15], look: 20 }, helmet: true, robe: { kind: 'long', cling: 0.5 }, cloak: true, holdR: { type: 'spear', h: 1.35 }, seed: 9 });
    }
  });
  g.pop();
}

/**
 * A risalit in the frame of its front, round `x`: it stands 0.45 m forward from the balcony to the cornice, the great
 * arch through floors 5 and 6 breaks through the cornice under a round gable.
 */
function risalit(g, k, Q, x) {
  const RW = 4.9, Z = 0.45, x0 = x - RW / 2, x1 = x + RW / 2, a = GA.a, ro = RW / 2;
  const zi = g.near ? Z - 0.3 : Z, n = g.seg(12, 6, 3);
  if (g.far) {
    g.mat(Q.greyPlain);
    g.box({ w: RW, h: GA.y - G1, d: Z, x, y: G1, z: Z / 2, open: 'kb' });
    g.extrude({ pts: [[x0, GA.y], [x1, GA.y], [x + ro * 0.7, GA.y + ro * 0.72], [x, GA.y + ro + 0.3], [x - ro * 0.7, GA.y + ro * 0.72]], z0: -0.6, z1: Z });
    g.mat({ ...Q.glass, aux: g.litAux(0.5) });
    quadZ(g, x - a, 15.75, x + a, GA.y + a * 0.8, Z + 0.02);
    quadZ(g, x - 1.3, 8.0, x + 1.3, 14.9, Z + 0.02);
    return;
  }
  // the body: the sides, the front with the windows of floors 3 and 4, the jambs of the great arch
  g.mat(Q.grey);
  g.box({ w: RW, h: GA.y - G1, d: Z, x, y: G1, z: Z / 2, open: 'kbf' });
  g.wallOpenings({ x0, y0: G1, w: RW, h: 15.45 - G1, z: Z, holes: [{ x, y: 8.0, w: 2.7, h: 6.9 }], depth: g.near ? 0.3 : 0 });
  quadZ(g, x0, 15.45, x - a, GA.y, Z);
  quadZ(g, x + a, 15.45, x1, GA.y, Z);
  strip(g, Q, x, 2.7, zi, { top: false, lit: 0.45 });
  // the round gable: the archivolt of the great arch
  const arc = (r, flip) => Array.from({ length: n + 1 }, (_, i) => {
    const t = (Math.PI * (flip ? n - i : i)) / n;
    return [x + r * Math.cos(t), GA.y + r * Math.sin(t)];
  });
  g.mat(Q.greyPlain);
  g.extrude({ pts: [...arc(ro + 0.25), ...arc(a, true)], z0: -0.7, z1: Z + 0.06 });
  g.box({ w: 0.7, h: 0.9, d: 0.3, x, y: GA.y + ro - 0.1, z: Z + 0.12, open: 'k' });
  // the glass of the arch: the fifth floor, a bronze band, the sixth under the round head
  pane(g, Q, x, 15.75, 2 * a, 3.45, zi, 0.5);
  pane(g, Q, x, 19.65, 2 * a, GA.y + a - 19.65, zi, 0.5, { head: 'round' });
  g.mat(Q.patina);
  quadZ(g, x - a, 19.2, x + a, 19.65, zi + 0.04);
  // its frame of green bronze
  g.arch({ w: 2 * a, rise: a, thick: 0.3, depth: 0.1, x, y: GA.y, z: Z + 0.1, faces: 'fe', segments: n });
  for (const s of [-1, 1]) g.box({ w: 0.3, h: GA.y - 15.75, d: 0.1, x: x + s * (a + 0.15), y: 15.75, z: Z + 0.05, open: 'kb' });
  if (g.near) {
    g.ball({ rx: 0.42, ry: 0.5, rz: 0.2, x, y: GA.y + a + 0.5, z: Z + 0.2, segments: 8, rings: 5 });
    // the small bowed balcony of the fifth floor on its corbel
    const half = (r) => Array.from({ length: 9 }, (_, i) => [x + r * Math.cos((Math.PI * i) / 8), Z + r * Math.sin((Math.PI * i) / 8) * 0.75]);
    g.mat(Q.greyDark);
    g.prism({ pts: half(1.55), y0: 15.5, y1: 15.75 });
    g.prism({ pts: half(1.0), y0: 15.05, y1: 15.5, top: false });
    g.prism({ pts: half(0.5), y0: 14.55, y1: 15.05, top: false });
    g.mat(Q.grille);
    const rail = half(1.5);
    for (let i = 0; i + 1 < rail.length; i++) g.quad([rail[i + 1][0], 15.75, rail[i + 1][1]], [rail[i][0], 15.75, rail[i][1]], [rail[i][0], 16.65, rail[i][1]], [rail[i + 1][0], 16.65, rail[i + 1][1]]);
  } else {
    g.mat(Q.grille);
    quadZ(g, x - a, 15.75, x + a, 16.65, Z + 0.08);
  }
  // the parapet with the name at its foot
  g.mat(Q.greyDark);
  g.box({ w: RW + 0.5, h: 0.23, d: 1.3, x, y: G1 - 0.23, z: 0.65, open: 'k' });
  g.mat(Q.greyPlain);
  for (const s of [-1, 1]) g.box({ w: 0.7, h: 1.05, d: 0.5, x: x + s * 2.35, y: G1, z: 1.05, open: 'b' });
  g.box({ w: 4.0, h: 0.72, d: 0.3, x, y: G1 + 0.08, z: 1.12, open: 'b' });
  g.push().at(x, 0, 0);
  nameBand(g, Q, 3.7, G1 + 0.2, 1.275);
  g.pop();
}

/**
 * A street front from P to R: `kinds` names its bays from P ('bay', 'risalit', 'end' = two narrow strips of windows),
 * `words` the gold words on the transom bands.
 */
function front(g, k, Q, P, R, kinds, words) {
  const L = edgeFrame(g, P, R), nb = kinds.length, W = L / nb, wo = W - PIER;
  const xs = kinds.map((_, i) => (i + 0.5) * W);
  const ris = xs.filter((_, i) => kinds[i] === 'risalit');
  if (g.far) {
    g.mat(Q.redTrim);
    quadZ(g, 0, 0, L, G1, 0);
    g.mat(Q.greyPlain);
    quadZ(g, 0, G1, L, CORN, 0);
    xs.forEach((x, i) => {
      g.mat({ ...Q.glass, aux: g.litAux(0.9) });
      g.pane({ x, y: SILL, w: wo, h: ARCH_TOP - SILL - 0.5, z: 0.03, glass: 'shop', bars: [3, 2], frame: Q.bronze.rgb, drawn: 1 });
      if (kinds[i] !== 'risalit') pane(g, Q, x, 8.0, 3.4, 10.9, 0.03, 0.45, { bars: [3, 3] });
    });
    g.mat(Q.mansard);
    quadZ(g, 0, CORN, L, CORN + 0.9, 0.5);
    for (const x of ris) {
      risalit(g, k, Q, x);
      for (const s of [-1, 1]) {
        g.push().at(x + s * 2.6, 19.0, 0.3);
        valkyrie(g, Q, s > 0, 0);
        g.pop();
      }
    }
    g.pop();
    return;
  }
  /* ---- floors 1 and 2 */
  const dep = g.near ? 0.5 : 0;
  g.mat(Q.red);
  g.wallOpenings({ x0: 0, y0: 0, w: L, h: G1 - 0.5, holes: xs.map((x) => ({ x, y: SILL, w: wo, h: ARCH_TOP - SILL, head: 'round' })), depth: dep, segments: g.seg(12, 6) });
  g.mat(Q.redPol);
  g.box({ w: L, h: SILL, d: 0.1, x: L / 2, y: 0, z: 0.05, open: 'kb' });
  xs.forEach((x, i) => {
    shopGlass(g, Q, x, wo, -dep, words[i % words.length]);
    archStone(g, Q, x, wo);
  });
  for (let i = 1; i < nb; i++) {
    g.push().at(i * W, 0, 0);
    pierLamp(g, Q);
    g.pop();
  }
  // the balcony: pedestals over the piers, none before a risalit
  const posts = [0.35];
  for (let i = 1; i < nb; i++) posts.push(i * W);
  posts.push(L - 0.35);
  balcony(g, Q, 0, L, posts.filter((p) => !ris.some((x) => Math.abs(p - x) < 0.5)), (i) => kinds[i] === 'risalit');
  /* ---- floors 3 to 6 */
  const ud = g.near ? 0.3 : 0, holes = [], strips = [];
  xs.forEach((x, i) => {
    if (kinds[i] === 'risalit') return;
    for (const [dx, w] of kinds[i] === 'end' ? [[-1.45, 1.6], [1.45, 1.6]] : [[0, 3.4]]) {
      strips.push([x + dx, w]);
      holes.push({ x: x + dx, y: 8.0, w, h: 11.3, head: 'round' });
    }
    for (const dx of [-1.15, 0, 1.15]) holes.push({ x: x + dx, y: 20.4, w: 0.85, h: 1.7 });
  });
  g.mat(Q.grey);
  g.wallOpenings({ x0: 0, y0: G1 - 0.5, w: L, h: CORN - G1 + 0.5, holes, depth: ud, segments: g.seg(10, 5) });
  for (const [x, w] of strips) strip(g, Q, x, w, -ud);
  xs.forEach((x, i) => {
    if (kinds[i] === 'risalit') return;
    for (const dx of [-1.15, 0, 1.15]) pane(g, Q, x + dx, 20.4, 0.85, 1.7, -ud, 0.3, { bars: [1, 2] });
  });
  // the sill course of the sixth floor, the cornice, the balustrade on it
  g.mat(Q.greyDark);
  g.box({ w: L, h: 0.28, d: 0.22, x: L / 2, y: 19.75, z: 0.11, open: 'k' });
  g.mat(Q.greyPlain);
  g.box({ w: L, h: 0.3, d: 0.45, x: L / 2, y: CORN - 0.85, z: 0.225, open: 'k' });
  g.box({ w: L + 0.2, h: 0.55, d: 0.95, x: L / 2, y: CORN - 0.55, z: 0.475, open: 'k' });
  const rails = [0, ...ris.flatMap((x) => [x - 2.7, x + 2.7]), L];
  for (let i = 0; i + 1 < rails.length; i += 2) {
    const a = rails[i], b = rails[i + 1];
    g.mat(Q.slots);
    quadZ(g, a, CORN + 0.12, b, CORN + 0.85, 0.6);
    g.mat(Q.greyPlain);
    g.box({ w: b - a, h: 0.14, d: 0.26, x: (a + b) / 2, y: CORN + 0.85, z: 0.6, open: 'lr' });
    if (g.near) for (let x = a + 0.3; x < b; x += W / 2) g.box({ w: 0.45, h: 1.05, d: 0.32, x, y: CORN, z: 0.6, open: 'b' });
  }
  for (const x of ris) {
    risalit(g, k, Q, x);
    // the women on their prows either side of the arch: the one towards the corner lower, with a spear
    const toCorner = P === A ? 1 : -1;
    for (const s of [-1, 1]) {
      g.push().at(x + s * 2.65, s === toCorner ? 18.6 : 19.2, 0.25);
      valkyrie(g, Q, s !== toCorner, -s * 12);
      g.pop();
    }
  }
  g.pop();
}

/* ------------------------------------------------------------------------------------- the corner */

/** The bow of the corner: the door under its arch, the balcony with the name, the bay of windows, the great arch. */
function corner(g, k, Q) {
  const half = (NF * FW) / 2, a = 1.5 * FW - 0.1, ro = half + 0.1;
  const yi = (u) => GA.y + Math.sqrt(Math.max(a * a - u * u, 0));
  const yo = (u) => GA.y + Math.sqrt(Math.max(ro * ro - u * u, 0));
  const n = g.seg(6, 3, 1);
  for (let j = 0; j < NF; j++) {
    const L = edgeFrame(g, BOW[j], BOW[j + 1]), u0 = (j - NF / 2) * FW, pier = j === 0 || j === NF - 1;
    if (pier) {
      g.mat(g.far ? Q.redTrim : Q.red);
      quadZ(g, 0, 0, L, G1 - 0.5, 0);
      g.mat(g.far ? Q.greyPlain : Q.grey);
      quadZ(g, 0, G1 - 0.5, L, CORN, 0);
      g.mat(Q.greyPlain);
      archWall(g, 0, L, u0, () => CORN, yo, 0, n);
      if (!g.far) {
        g.mat(Q.redPol);
        g.box({ w: L, h: SILL, d: 0.1, x: L / 2, y: 0, z: 0.05, open: 'kb' });
        g.push().at(L / 2, 0, 0);
        pierLamp(g, Q);
        g.pop();
        g.mat(Q.greyPlain);
        g.box({ w: L + 0.1, h: 0.55, d: 0.95, x: L / 2, y: CORN - 0.55, z: 0.475, open: 'k' });
      }
      // a woman on her prow on each pier
      g.push().at(L / 2, j === 0 ? 18.6 : 19.2, 0.2);
      valkyrie(g, Q, j !== 0, j === 0 ? 14 : -14);
      g.pop();
    } else {
      // a facet of the bay: glass from the balcony to the arch, a gold band under each floor
      const z = g.far ? 0.02 : -0.1, lit = 0.5;
      pane(g, Q, L / 2, 8.0, L, 2.9, z, lit, { bars: [1, 2] });
      pane(g, Q, L / 2, 11.75, L, 3.15, z, lit, { bars: [1, 2] });
      pane(g, Q, L / 2, 15.75, L, 3.45, z, lit, { bars: [1, 2] });
      pane(g, Q, L / 2, 19.65, L, GA.y + a - 19.65, z, lit, { bars: [1, 1] });
      for (const y of [10.9, 14.9]) {
        g.mat(Q.greyPlain);
        quadZ(g, 0, y, L, y + 0.35, z + 0.03);
        g.mat(Q.mosaic);
        quadZ(g, 0, y + 0.35, L, y + 0.85, z + 0.05);
      }
      g.mat(Q.patina);
      quadZ(g, 0, 19.2, L, 19.65, z + 0.04);
      g.mat(Q.grille);
      quadZ(g, 0, 11.75, L, 12.65, g.far ? 0.04 : 0.02);
      // the stone over the arch, and its frame of green bronze
      g.mat(Q.greyPlain);
      archWall(g, 0, L, u0, yi, yo, 0, n);
      if (!g.far) {
        g.mat(Q.patina);
        archWall(g, 0, L, u0, (u) => yi(u) - 0.02, (u) => yi(u) + (Math.abs(u) > a ? 0 : 0.3), 0.07, n);
        if (j === 1 || j === NF - 2) {
          const x = j === 1 ? 0.1 : L - 0.1;
          g.mat(Q.greyPlain);
          g.box({ w: 0.2, h: GA.y - 8.0, d: 0.16, x, y: 8.0, z: 0.0, open: 'kb' });
          g.mat(Q.patina);
          g.box({ w: 0.24, h: GA.y - 15.75, d: 0.1, x, y: 15.75, z: 0.1, open: 'kb' });
        }
      }
    }
    g.pop();
  }
  /* ---- the door: a flat wall across the three middle facets under the bowed balcony */
  const Lc = edgeFrame(g, BOW[1], BOW[NF - 1]), xm = Lc / 2, dw = 2.5, dtop = 6.0;
  if (g.far) {
    g.mat(Q.redTrim);
    quadZ(g, 0, 0, Lc, G1 - 0.5, 0);
  } else {
    const dep = g.near ? 0.55 : 0;
    g.mat(Q.red);
    g.wallOpenings({ x0: 0, y0: 0, w: Lc, h: G1 - 0.5, holes: [{ x: xm, y: 0.02, w: dw, h: dtop, head: 'round' }], depth: dep, segments: g.seg(12, 6) });
    archStone(g, Q, xm, dw, dtop + 0.02, 0.3);
    // the doors: bronze and plate glass, the shop behind them
    g.mat({ ...Q.glass, aux: g.litAux(0.95) });
    g.pane({ x: xm, y: 0.12, w: dw - 0.3, h: 2.85, z: -dep, glass: 'shop', bars: [2, 1], frame: Q.bronze.rgb, drawn: 1 });
    g.mat({ ...Q.glass, aux: g.litAux(0.95) });
    g.pane({ x: xm, y: 4.05, w: dw, h: dtop - 4.03, z: -dep, glass: 'shop', head: 'round', bars: [2, 1], frame: Q.bronze.rgb, drawn: 1 });
    g.mat(Q.bronze);
    for (const s of [-1, 1]) quadZ(g, xm + s * (dw / 2 - 0.08) - 0.08, 0.02, xm + s * (dw / 2 - 0.08) + 0.08, 3.0, -dep + 0.03);
    // «ДОМ КНИГИ»: gold letters on a dark bronze cartouche, a gilded mask over it
    g.mat(Q.board);
    const c = [[-1.3, 3.0], [1.3, 3.0], [1.3, 3.75], [0.95, 3.98], [0.4, 4.05], [0, 4.18], [-0.4, 4.05], [-0.95, 3.98], [-1.3, 3.75]].map((p) => [xm + p[0], p[1]]);
    g.extrude({ pts: c, z0: -dep, z1: -dep + 0.1, back: false });
    if (g.near) {
      g.text({ text: 'ДОМ КНИГИ', h: 0.34, w: 2.3, x: xm, y: 3.22, z: -dep + 0.12, mat: Q.gold, font: 'serif', bold: true });
      g.mat(Q.gilt);
      g.ball({ rx: 0.2, ry: 0.24, rz: 0.12, x: xm, y: 4.02, z: -dep + 0.16, segments: 8, rings: 5 });
      // gilded scrolls on the glass of the arch
      for (const s of [-1, 1]) {
        g.tube({ path: [[xm + s * 0.2, 4.35, -dep + 0.05], [xm + s * 0.6, 4.5, -dep + 0.05], [xm + s * 0.95, 4.3, -dep + 0.05], [xm + s * 0.85, 4.12, -dep + 0.05]], r: 0.03, segments: 4 });
      }
    }
  }
  g.pop();
  /* ---- the bowed balconies, in the frame of the bow's centre (+z along the diagonal) */
  lookFrame(g, O, BIS);
  const ring = (r0, r1, from, to, steps) => {
    const out = [];
    for (let i = 0; i <= steps; i++) { const t = from + ((to - from) * i) / steps; out.push([r1 * Math.sin(t), r1 * Math.cos(t)]); }
    for (let i = steps; i >= 0; i--) { const t = from + ((to - from) * i) / steps; out.push([r0 * Math.sin(t), r0 * Math.cos(t)]); }
    return out;
  };
  const h2 = THETA / 2, steps = g.seg(10, 5, 2);
  if (!g.far) {
    g.mat(Q.redTrim);
    g.prism({ pts: ring(BOW_R - 0.5, BOW_R + 0.5, -h2, h2, steps), y0: G1 - 0.55, y1: G1 - 0.23, top: false });
    g.mat(Q.greyDark);
    g.prism({ pts: ring(BOW_R - 0.5, BOW_R + 0.95, -h2, h2, steps), y0: G1 - 0.23, y1: G1 });
    // the parapet: a pedestal at each end, the name between them
    const Rp = BOW_R + 0.86, band = 5.2, hb = band / 2 / Rp;
    g.mat(Q.greyPlain);
    g.prism({ pts: ring(Rp - 0.3, Rp - 0.012, -hb - 0.02, hb + 0.02, steps), y0: G1 + 0.08, y1: G1 + 0.8, bottom: false });
    for (const s of [-1, 1]) {
      g.push().rotY((s * (h2 - 0.09)) / DEG);
      g.box({ w: 0.75, h: 1.05, d: 0.5, y: G1, z: BOW_R + 0.68, open: 'b' });
      g.pop();
    }
    nameBand(g, Q, band, G1 + 0.2, 0, Rp);
    // the balcony of the fifth floor before the bay
    const hb5 = (1.5 * THETA) / NF;
    g.mat(Q.greyDark);
    g.prism({ pts: ring(BOW_R - 0.3, BOW_R + 0.6, -hb5, hb5, steps), y0: 15.5, y1: 15.75 });
    g.mat(Q.grille);
    const rr = BOW_R + 0.55;
    for (let i = 0; i < steps; i++) {
      const t0 = -hb5 + (2 * hb5 * i) / steps, t1 = -hb5 + (2 * hb5 * (i + 1)) / steps;
      g.quad([rr * Math.sin(t0), 15.75, rr * Math.cos(t0)], [rr * Math.sin(t1), 15.75, rr * Math.cos(t1)], [rr * Math.sin(t1), 16.65, rr * Math.cos(t1)], [rr * Math.sin(t0), 16.65, rr * Math.cos(t0)]);
    }
    // the cartouche on the head of the great arch
    if (g.near) {
      g.mat(Q.patina);
      g.ball({ rx: 0.5, ry: 0.6, rz: 0.22, y: GA.y + a + 0.75, z: BOW_R * Math.cos(THETA / (2 * NF)) + 0.12, segments: 8, rings: 5 });
    }
  } else {
    g.mat(Q.mosaic);
    g.prism({ pts: ring(BOW_R, BOW_R + 0.9, -h2 * 0.75, h2 * 0.75, steps), y0: G1 + 0.1, y1: G1 + 0.8, bottom: false });
  }
  g.pop();
}

/* ------------------------------------------------------------------------------------- back and roof */

function backWalls(g, Q) {
  g.mat(Q.party);
  for (let i = 0; i + 1 < BACK.length; i++) {
    const L = edgeFrame(g, BACK[i], BACK[i + 1]);
    quadZ(g, 0, 0, L, CORN, 0);
    g.pop();
  }
}

/** One stone dormer with a round pediment, in the frame of its front, round `x`. */
function dormer(g, Q, x) {
  const w = 1.9, y0 = CORN + 0.7, h = 2.0, zf = -0.75, n = g.seg(8, 4);
  g.mat(Q.greyPlain);
  g.box({ w, h, d: 2.0, x, y: y0, z: zf - 1.0, open: 'kb' });
  const arc = Array.from({ length: n + 1 }, (_, i) => [x + (w / 2 + 0.12) * Math.cos((Math.PI * i) / n), y0 + h + 0.62 * Math.sin((Math.PI * i) / n)]);
  g.extrude({ pts: arc, z0: zf - 2.0, z1: zf + 0.08, back: false });
  pane(g, Q, x, y0 + 0.3, 1.1, 1.5, zf + 0.02, 0.3, { bars: [2, 2] });
}

function roof(g, k, Q) {
  const lo = k.offsetPath(RING, true, -0.75), hi = k.offsetPath(RING, true, -2.9);
  const n = RING.length;
  g.mat(Q.mansard);
  for (let i = 0; i < n; i++) {
    const j = (i + 1) % n;
    g.quad([lo[i][0], CORN, lo[i][1]], [lo[j][0], CORN, lo[j][1]], [hi[j][0], MANS, hi[j][1]], [hi[i][0], MANS, hi[i][1]]);
  }
  g.mat(Q.flat);
  g.face(hi.map((p) => [p[0], MANS, p[1]]), { concave: true });
  // the walk behind the balustrade
  const edge = k.offsetPath(RING, true, 0);
  for (let i = 0; i < n; i++) {
    const j = (i + 1) % n;
    g.quad([edge[i][0], CORN, edge[i][1]], [edge[j][0], CORN, edge[j][1]], [lo[j][0], CORN, lo[j][1]], [lo[i][0], CORN, lo[i][1]]);
  }
  // glass roofs over the two courts, and the strip of skylights along the top of each street slope
  for (const [cx, cz, w, d] of COURTS) {
    g.mat({ ...Q.domeGlass, aux: g.litAux(0.9) });
    g.push().at(cx, MANS, cz);
    if (g.far) g.wedge({ w, d, h: 1.6, hip: w * 0.35, open: 'b' });
    else {
      g.wedge({ w, d, h: 1.9, y: 0.5, hip: w * 0.35, open: 'b' });
      g.mat(Q.flat);
      g.box({ w: w + 0.3, h: 0.5, d: d + 0.3, open: 'tb' });
      g.mat(Q.paleGreen);
      for (let i = 1; i < 6 && g.near; i++) for (const s of [-1, 1]) {
        const x = -w / 2 + (w * i) / 6, t = Math.min(1, Math.min(i, 6 - i) / 2.1);
        g.quad([x - 0.04, 0.52, (s * d) / 2], [x + 0.04, 0.52, (s * d) / 2], [x + 0.04, 0.5 + 1.92 * t, (s * d * (1 - t)) / 2], [x - 0.04, 0.5 + 1.92 * t, (s * d * (1 - t)) / 2]);
      }
    }
    g.pop();
  }
  if (g.far) return;
  for (const [P, R, x0, x1] of [[A, P1, 2, -3.5], [P2, D, 3.5, -2]]) {
    const L = edgeFrame(g, P, R);
    g.mat({ ...Q.domeGlass, aux: g.litAux(0.6) });
    const za = -0.75 - 2.15 * 0.62, zb = -0.75 - 2.15 * 0.93, ya = CORN + (MANS - CORN) * 0.62, yb = CORN + (MANS - CORN) * 0.93;
    for (let x = x0; x + 2.3 < L + x1; x += 3.1) g.quad([x, ya, za + 0.05], [x + 2.3, ya, za + 0.05], [x + 2.3, yb, zb + 0.05], [x, yb, zb + 0.05]);
    g.pop();
  }
  // dormers: one to a bay
  for (const [P, R, kinds] of [[A, P1, NEVSKY], [P2, D, CANAL]]) {
    const L = edgeFrame(g, P, R), W = L / kinds.length;
    kinds.forEach((kind, i) => { if (kind !== 'risalit') dormer(g, Q, (i + 0.5) * W); });
    g.pop();
  }
}

/* -------------------------------------------------------------------------------------------- tower */

function tower(g, k, Q, env) {
  lookFrame(g, T, BIS);
  const R = DOME.r, y0 = DOME.y, seg = g.seg(32, 16, 8);
  // the stone storey under the dome, its cornice
  g.mat(Q.greyPlain);
  g.cyl({ r: R + 0.05, h: y0 - CORN + 0.4, y: CORN - 0.4, segments: seg, caps: false });
  if (!g.far) {
    g.lathe({ profile: [[R + 0.05, y0 - 0.75], [R + 0.4, y0 - 0.5], [R + 0.4, y0 - 0.2], [R + 0.15, y0], [R - 0.2, y0]], segments: seg });
    // its windows under round pediments, between the roof and the corner
    for (const a of [-98, -62, 62, 98]) {
      g.push().rotY(a).at(0, 0, R + 0.05);
      g.mat(Q.greyPlain);
      g.box({ w: 1.3, h: 2.3, d: 0.25, y: CORN + 0.75, z: 0.1, open: 'kb' });
      pane(g, Q, 0, CORN + 1.0, 0.85, 1.5, 0.24, 0.4, { bars: [1, 2] });
      g.pop();
    }
  }
  // the dome: a ring of bronze leaves, the glass between pale green ribs, the bronze cornice, the copper cap
  const yg = y0 + DOME.glass, yc = yg + DOME.cap;
  const glass = [[R - 0.12, y0 + 0.55], [R, y0 + 1.6], [R - 0.08, y0 + 3.2], [R * 0.9, y0 + 4.6], [R * 0.76, yg]];
  const at = (y) => {
    for (let i = 0; i + 1 < glass.length; i++) if (y <= glass[i + 1][1]) return glass[i][0] + ((glass[i + 1][0] - glass[i][0]) * (y - glass[i][1])) / (glass[i + 1][1] - glass[i][1]);
    return glass[glass.length - 1][0];
  };
  g.mat(Q.patinaTop);
  g.lathe({ profile: [[R - 0.05, y0], [R + 0.08, y0 + 0.2], [R - 0.05, y0 + 0.55], [R - 0.12, y0 + 0.55]], segments: seg });
  g.mat(Q.domeGlass);
  g.lathe({ profile: glass, segments: seg, crease: 80 });
  g.mat(Q.patinaTop);
  g.lathe({ profile: [[R * 0.76, yg - 0.05], [R * 0.76 + 0.28, yg + 0.12], [R * 0.76 + 0.22, yg + 0.4], [R * 0.72, yg + 0.45]], segments: seg });
  g.mat(Q.copper);
  g.lathe({ profile: [[R * 0.72, yg + 0.45], [R * 0.6, yg + 1.05], [R * 0.47, yg + 1.6], [R * 0.37, yg + 2.1], [R * 0.33, yc]], segments: seg, crease: 80 });
  if (!g.far) {
    // sixteen ribs: every other one a broad pale green panel, a thin bar between; two rings of bars
    const ribs = g.near ? 16 : 8;
    for (let i = 0; i < ribs; i++) {
      const broad = g.near ? i % 2 === 0 : true, w = broad ? 0.34 : 0.07;
      g.push().rotY((i * 360) / ribs + 360 / 32);
      g.mat(broad ? Q.paleGreen : Q.patinaTop);
      for (let j = 0; j + 1 < glass.length; j++) {
        const [ra, ya] = glass[j], [rb, yb] = glass[j + 1], wa = w * (ra / R), wb = w * (rb / R);
        g.quad([-wa, ya, ra + 0.03], [wa, ya, ra + 0.03], [wb, yb, rb + 0.03], [-wb, yb, rb + 0.03]);
      }
      g.pop();
    }
    g.mat(Q.patinaTop);
    for (const y of g.near ? [y0 + 2.5, y0 + 4.4] : [y0 + 2.5]) g.torus({ R: at(y) + 0.03, r: 0.05, y, tube: 3, segments: seg });
    if (g.near) {
      // cartouches on the cornice of the cap and garlands at the foot
      for (let i = 0; i < 8; i++) {
        g.push().rotY(i * 45 + 22.5);
        g.ball({ rx: 0.36, ry: 0.42, rz: 0.2, y: yg + 0.25, z: R * 0.76 + 0.25, segments: 6, rings: 4 });
        g.ball({ rx: 0.5, ry: 0.3, rz: 0.2, y: y0 + 0.4, z: R + 0.02, segments: 6, rings: 4 });
        g.pop();
      }
    }
  }
  // the eagle at the foot of the dome, towards the corner: its wings thrown up, on a fall of drapery over the cornice
  g.mat(Q.patina);
  g.push().at(0, y0 - 1.3, R + 0.3);
  // (the middle level takes the eagle of the far one, 300 triangles: the house is one of many in a view from afar)
  let eagle = null;
  g.withLod(g.near ? 'near' : 'far', () => { eagle = drawSculpt(g, env, 'singer-eagle', { far: eagleFar }); });
  if (!eagle) g.eagle({ h: 2.4, heads: 1, spread: 1.6, raise: 54 });
  g.pop();
  // the crown: a gadrooned cushion, the women who sit on it and lift the globe
  const yq = yc + 0.85, yb = yc + DOME.group, gy = yb + DOME.globe;
  g.mat(Q.patinaTop);
  g.lathe({ profile: [[R * 0.33, yc], [1.5, yc + 0.12], [1.42, yc + 0.5], [1.0, yq], [0.35, yq + 0.1]], segments: g.seg(24, 12, 6), lobes: g.far ? 0 : 12, lobeDepth: 0.07 });
  if (g.far) g.cyl({ r: 0.7, r2: 0.45, h: yb - yq, y: yq, segments: 6, caps: false });
  else {
    for (let i = 0; i < 3; i++) {
      g.push().rotY(i * 120 + 20).at(0, yq - 0.2 - 0.205 * 1.9, 0.5);
      g.withLod(g.near ? 'mid' : 'far', () => g.figure({ h: 1.9, female: true, pose: { base: 'seated', armR: [168, 30, 25], armL: [160, 40, 35], lean: -4 }, robe: 'long', hair: 'bun', seed: 3 + i }));
      g.pop();
    }
    g.cyl({ r: 0.4, r2: 0.55, h: yb - yq - 0.1, y: yq + 0.1, segments: 8, caps: false });
  }
  // the globe: glass caps in a frame of meridians and parallels, the cream band round the middle
  const r = DOME.globe, bh = 0.4, rb = Math.sqrt(r * r - bh * bh), sg = g.seg(24, 12, 8);
  g.mat(Q.domeGlass);
  g.ball({ r, y: gy, segments: sg, rings: g.seg(12, 8, 5) });
  g.mat(Q.cream);
  g.lathe({ profile: [[rb, gy - bh], [r + 0.06, gy - bh], [r + 0.1, gy + bh], [rb, gy + bh]], segments: sg });
  if (g.near) {
    for (let i = 0; i < 6; i++) {
      g.push().at(0, gy, 0).rotY(i * 30).rotX(90);
      g.torus({ R: r + 0.005, r: 0.022, tube: 3, segments: 20 });
      g.pop();
    }
    for (const dy of [0.75, 1.1, -0.75, -1.1]) g.torus({ R: Math.sqrt(r * r - dy * dy) + 0.005, r: 0.022, y: gy + dy, tube: 3, segments: 20 });
  }
  g.pop();
}

/* -------------------------------------------------------------------------------------------- build */

/** The bays of the two fronts, from the west end to the corner and from the corner to the north end. */
const NEVSKY = ['end', 'risalit', 'bay', 'bay'], CANAL = ['bay', 'bay', 'risalit', 'bay', 'bay', 'bay', 'bay', 'bay'];

/** (the lighter level of the eagle: 18 000 triangles instead of 46 000 for a bird 27 m up) */
export const sculpts = (q) => (q.lod === 'near' ? sculptFiles('singer-eagle', { lod: q.lod, quality: Math.min(q.quality ?? 1, 0.75) }, (name) => new URL(`./eagles/${name}.vws`, import.meta.url)) : []);

export function build(k, env) {
  const g = k.geo(env);
  const Q = materials(k);
  front(g, k, Q, A, P1, NEVSKY, ['КНИГИ', 'ДОМ КНИГИ', 'КАФЕ', 'ДОМ КНИГИ']);
  // (the first arch of the canal front carries the band of the café, seen on a photograph from the bridge)
  front(g, k, Q, P2, D, CANAL, ['КАФЕ', 'ДОМ КНИГИ', 'КНИГИ', 'ДОМ КНИГИ', 'КНИГИ', 'ДОМ КНИГИ', 'КНИГИ', 'ДОМ КНИГИ']);
  corner(g, k, Q);
  backWalls(g, Q);
  roof(g, k, Q);
  tower(g, k, Q, env);
  return g;
}

export function collision(c) {
  const ring = kitOrder(RING);
  c.ring(ring, 0, MANS);
  c.floor(ring, MANS);
  c.cylinder({ x: T[0], z: T[1], r: DOME.r + 0.2, n: 8, y0: MANS, y1: DOME.y + DOME.glass + DOME.cap });
}

/** For tests: the plan and the heights the model is built on. */
export const PLAN = { A, D, P1, P2, O, T, BOW_R, THETA, RING, G1, CORN, MANS, DOME, TOP, NEVSKY, CANAL };
