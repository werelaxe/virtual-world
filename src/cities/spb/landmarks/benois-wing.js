/**
 * Корпус Бенуа Русского музея (the Benois Wing, "Western wing"), Leonty Benois and Sergei Ovsyannikov, designed
 * 1910, built 1914–1919 as an exhibition palace: late neoclassicism, one tall storey of galleries under a glass
 * roof. Dossier: docs/style/landmarks.md §3.15a. It closes the most photographed view of the city: the canal
 * front runs away from the Saviour on the Blood.
 *
 * Local frame: x along the canal front (right = south, Inzhenernaya street), +z = azimuth 281.7° (the canal).
 * `s` below = metres along the canal front from its north corner; `t` = metres along a side front from the canal.
 *
 * Measured [M] from two photographs of the canal front with one joint camera fit (rms 1.5 px), one of the street
 * front, and the mapped outline: every height and every axis of the canal front, the axes of the street front.
 * Estimated [E]: the east end of the garden front (hidden by trees; the measured half and the mapped length say it is
 * the mirror of its canal end), the courtyard front, the light wells, and the low roofs in the middle (plan from the air, heights from the shadows).
 *
 * From the ground up [M]: pink granite to 2.05; tall windows 2.4–6.6; a white string at 8.35–9.24 with white
 * panels over it; unfluted Ionic columns to 11.65 (D 1.07, volutes on the diagonals); a plain white entablature with
 * dentils to 14.1; the attic to 16.8, its cornice, a parapet with balustrades to 18.95 (20.3 in the middle);
 * the ridge of the glass roof at 23.4. Eighteen columns on the canal: a pair at each end, a pair each side of the
 * portal, five single ones between; six windows on each side.
 */
import { deck } from '../../../world/landmark/ext/east-gardens/common.js';

/* ------------------------------------------------------------------------------------------------- measures */

const PL = 2.05, SILL = 2.4, WIN_W = 1.95, WIN_H = 4.18;
const ENT = 11.65, ENT_TOP = 14.07, ATT = 16.8, BAND = 17.3, PAR = 17.77, TOP = 18.95, RIDGE = 23.4;
const D = 1.07, COL_Z = 0.42, FACE = 0.92, RECESS = 0.15, PLB = 1.04;

// the corners of the main block (mapped outline [M]); the link and the low annexe are drawn apart
const NE = [-38.97, -78.83], NW = [-41.08, -0.05], SW = [41.08, 0.05], SE = [43.39, -82.7];
const BACK = [SE, [36.97, -82.89], [25.62, -82.62], [-23.49, -84.04], [-31.92, -84.15], [-33.93, -84.2], [-34.09, -78.69], NE];
const LINK = [[-31.39, -102.47], [-22.96, -102.33], [-23.49, -84.04], [-31.92, -84.15]];
const ANNEXE = [[25.62, -82.62], [36.97, -82.89], [37.13, -88.37], [25.79, -88.7]];
/** The mapped outline, for the collision and the far level's foot. */
const OUTLINE = [NW, SW, SE, [36.97, -82.89], [37.13, -88.37], [25.79, -88.7], [25.62, -82.62], [-23.49, -84.04], [-22.96, -102.33], [-31.39, -102.47], [-31.92, -84.15], [-33.93, -84.2], [-34.09, -78.69], NE];
const WELLS = [
  [[18.23, -15.16], [23.38, -15.02], [24.22, -44.29], [19.07, -44.43]],
  [[-23.19, -15.75], [-18.03, -15.6], [-17.2, -44.88], [-22.35, -45.03]],
  [[8.82, -59.48], [24.46, -59.25], [24.85, -69.0], [9.07, -69.03]],
  [[-22.5, -60.26], [-9.46, -59.97], [-9.23, -70.02], [-22.27, -70.32]],
];
/** The middle of the block inside the ring of galleries: lower roofs round the light wells. */
const INNER = [[-30.37, -11.6], [31.2, -11.6], [32.85, -69.2], [-28.8, -71.0]];
const INNER_Y = 14.6;

const hyp = (a, b) => Math.hypot(b[0] - a[0], b[1] - a[1]);
const side = (a, b) => ({ a, b, L: hyp(a, b), deg: (Math.atan2(-(b[1] - a[1]), b[0] - a[0]) * 180) / Math.PI });
const N = side(NE, NW), W = side(NW, SW), S = side(SW, SE);
const SIDES = [N, W, S];
const at = (sd, s, off) => {
  const ux = (sd.b[0] - sd.a[0]) / sd.L, uz = (sd.b[1] - sd.a[1]) / sd.L;
  return [sd.a[0] + ux * s - uz * off, sd.a[1] + uz * s + ux * off];
};

/** Column axes of the canal front, `s` in metres from the north corner [M]. */
const half = [8.4, 10.15, 14.29, 18.58, 22.87, 27.16, 31.45, 35.58, 37.34];
export const CANAL_COLUMNS = [...half, ...half.map((s) => W.L - s).reverse()];
const MID = W.L / 2;
// a corner pavilion of the side fronts: two pairs of columns, an arch between them; it steps out less than the canal front
const PAV = [1.36, 3.1, 8.68, 10.42], PAV_C = 5.89, PAV0 = 0.83, PAV1 = 10.95;
const PAV_OUT = 0.75, PAV_Z = 0.25, PAV_IN = 0.32, PAV_PL = 0.87;
// the garden front (t from the canal): the measured half and the mapped length make it a mirror front
const nx = (t) => N.L - t;
const GP = (N.L - 2 * 13.68) / 6, SP = 9;
export const GARDEN_WINDOWS = [0, 1, 2, 3, 4, 5, 6].map((i) => 13.68 + GP * i);
export const STREET_WINDOWS = [0, 1, 2, 3, 4, 5, 6].map((i) => 13.64 + SP * i);
const SEP = { t0: 70.95, c: 77.25, cols: [73.1, 74.9, 79.6, 81.4], out: 0.5 };
const DOOR_HALF = 2.02;

/* Offsets of the plan lines from the mapped wall, per front (N, W, S): `[from, to, out]` along the front. */
const COLZ = [7.87, W.L - 7.87];
const WALL = [
  [[0, PAV0, 0], [PAV0, PAV1, -PAV_IN], [PAV1, N.L - PAV1, 0], [N.L - PAV1, N.L - PAV0, -PAV_IN], [N.L - PAV0, N.L, 0]],
  [[0, 7.9, 0], [7.9, MID - DOOR_HALF + 0.1, -RECESS], [MID - DOOR_HALF + 0.1, MID + DOOR_HALF - 0.1, -RECESS, 'portal'], [MID + DOOR_HALF - 0.1, W.L - 7.9, -RECESS], [W.L - 7.9, W.L, 0]],
  [
    [0, PAV0, 0], [PAV0, PAV1, -PAV_IN], [PAV1, SEP.t0, 0], [SEP.t0, 72.45, SEP.out], [72.45, SEP.c - DOOR_HALF + 0.1, SEP.out - RECESS],
    [SEP.c - DOOR_HALF + 0.1, SEP.c + DOOR_HALF - 0.1, SEP.out - RECESS, 'portal'], [SEP.c + DOOR_HALF - 0.1, 82.05, SEP.out - RECESS], [82.05, S.L, SEP.out],
  ],
];
const PLINTH = [
  [[0, 0.64, 0], [0.64, 11.14, PAV_PL], [11.14, N.L - 11.14, 0], [N.L - 11.14, N.L - 0.64, PAV_PL], [N.L - 0.64, N.L, 0]],
  [[0, 7.69, 0], [7.69, MID - DOOR_HALF, PLB], [MID - DOOR_HALF, MID + DOOR_HALF, -RECESS, 'gap'], [MID + DOOR_HALF, W.L - 7.69, PLB], [W.L - 7.69, W.L, 0]],
  [
    [0, 0.64, 0], [0.64, 11.14, PAV_PL], [11.14, SEP.t0, 0], [SEP.t0, 72.38, SEP.out], [72.38, SEP.c - DOOR_HALF, SEP.out + PLB],
    [SEP.c - DOOR_HALF, SEP.c + DOOR_HALF, SEP.out - RECESS, 'gap'], [SEP.c + DOOR_HALF, 82.12, SEP.out + PLB], [82.12, S.L, SEP.out],
  ],
];
const ENTAB = [
  [[0, PAV0, 0], [PAV0, PAV1, PAV_OUT], [PAV1, N.L - PAV1, 0], [N.L - PAV1, N.L - PAV0, PAV_OUT], [N.L - PAV0, N.L, 0]],
  [[0, COLZ[0], 0], [COLZ[0], COLZ[1], FACE], [COLZ[1], W.L, 0]],
  [[0, PAV0, 0], [PAV0, PAV1, PAV_OUT], [PAV1, SEP.t0, 0], [SEP.t0, 72.52, SEP.out], [72.52, 81.98, SEP.out + FACE], [81.98, S.L, SEP.out]],
];
const SETBACK = 11.87, BACKSET = -0.4;
const ATTIC = [
  [[0, SETBACK, 0], [SETBACK, N.L - SETBACK, BACKSET], [N.L - SETBACK, N.L, 0]],
  [[0, 36.9, 0], [36.9, W.L - 36.9, 0.4], [W.L - 36.9, W.L, 0]],
  [[0, SETBACK, 0], [SETBACK, SEP.t0, BACKSET], [SEP.t0, S.L, SEP.out]],
];

/** A closed plan ring from the offsets of the three fronts and the back: points with their place `[side, s]`. */
function ring(P) {
  const out = [];
  const add = (p, key) => {
    const l = out[out.length - 1];
    if (!l || hyp(l.p, p) > 1e-3) out.push({ p, key });
  };
  SIDES.forEach((sd, i) => P[i].forEach(([s0, s1, off]) => {
    add(at(sd, s0, off), [i, s0]);
    add(at(sd, s1, off), [i, s1]);
  }));
  BACK.forEach((p, i) => add(p, [3, i]));
  while (hyp(out[0].p, out[out.length - 1].p) < 1e-3) out.pop();
  return out;
}
const pts = (r) => r.map((q) => q.p);
const offAt = (P, i, s) => (P[i].find((q) => s >= q[0] - 1e-6 && s <= q[1] + 1e-6) || [0, 0, 0])[2];
const before = (a, b) => a[0] < b[0] || (a[0] === b[0] && a[1] < b[1] - 1e-6);
/** The part of a ring from `[side, s]` to `[side, s]` (wrapping), as an open path. */
function part(P, from, to) {
  const r = ring(P);
  const mids = r.filter((q) => (before(from, to) ? before(from, q.key) && before(q.key, to) : before(from, q.key) || before(q.key, to)));
  const k = mids.findIndex((q) => before(from, q.key));
  const list = before(from, to) || k <= 0 ? mids : [...mids.slice(k), ...mids.slice(0, k)];
  const end = (key) => (key[0] < 3 ? [at(SIDES[key[0]], key[1], offAt(P, key[0], key[1]))] : []);
  const all = [...end(from), ...pts(list), ...end(to)];
  return all.filter((p, i) => !i || hyp(all[i - 1], p) > 1e-3);
}

export const meta = {
  id: 'benois-wing',
  name: 'Корпус Бенуа Русского музея',
  replaces: [-2614477],
  at: { e: 693.195, n: -30.52 },
  facing: 281.7,
  ground: 'curb',
  radius: 72,
  height: 24,
  flood: { color: '#FFE6C4', strength: 0.85 },
  studio: { detail: [-14, 10, 0, 30, 24, 6] },
};

function mats(k) {
  const K = k.KIND;
  return {
    wall: k.M.plaster('#EBD49C'),
    wallPale: k.M.plaster('#EFE0B8'),
    trim: k.mat(K.plaster, '#F1EEE6'),
    quoin: k.mat(K.plaster, '#F1EEE6', { pattern: 'rustic', param: 42 }),
    granite: k.mat(K.stone, '#968A86', { pattern: 'ashlar', param: 51 }),
    granitePlain: k.mat(K.stone, '#968A86'),
    brown: k.mat(K.stone, '#84705F'),
    oak: k.mat(K.wood, '#6B4A2C'),
    zinc: k.M.metal('#B4B8B6'),
    roof: k.M.roof('#A9AEAD'),
    rust: k.M.roof('#7D7168'),
    ridge: k.M.metal('#6B3A2E'),
    // old roof glass is rough and dusty: it does not mirror the sky as a window does
    glass: k.mat(K.glazed, '#5E646C'),
    glassFar: k.mat(K.glazed, '#5B6169'),
    bar: k.mat(K.glazed, '#43484E'),
    barMid: k.mat(K.glazed, '#4B5056'),
    hip: k.M.metal('#C9CED0'),
    frame: k.mat(K.flat, '#7B7F72'),
    pane: k.mat(K.glass, '#373D3D'),
    pipe: k.mat(K.flat, '#E6CD94'),
    iron: k.M.iron,
    lampBox: k.mat(K.flat, '#E4E4DF'),
    banner: k.mat(K.flat, '#7E1F22'),
    dark: k.mat(K.flat, '#20262A'),
    // lighter than the real brown: small letters darken in the smaller levels of the text atlas
    gilt: k.mat(K.flat, '#B08C54'),
  };
}

/* ------------------------------------------------------------------------------------------- small pieces */

/** Run `fn` in the frame of a front: x along it from its left end, z outwards. */
function on(g, sd, fn) {
  g.push().at(sd.a[0], 0, sd.a[1]).rotY(sd.deg);
  fn(g);
  g.pop();
}

/** A horizontal strip between two plan lines of a front (soffits, ledges, the top of the plinth). */
function strip(g, A, B, y, up) {
  const cuts = [...new Set([...A, ...B].flatMap((q) => [q[0], q[1]]).map((v) => +v.toFixed(4)))].sort((a, b) => a - b);
  for (let i = 0; i + 1 < cuts.length; i++) {
    const x0 = cuts[i], x1 = cuts[i + 1], m = (x0 + x1) / 2;
    if (x1 - x0 < 1e-3) continue;
    const a = offAt([A], 0, m), b = offAt([B], 0, m);
    if (b - a < 0.01) continue;
    if (up) g.quad([x0, y, b], [x1, y, b], [x1, y, a], [x0, y, a]);
    else g.quad([x0, y, a], [x1, y, a], [x1, y, b], [x0, y, b]);
  }
}

/** The faces of the jogs between the runs of a front. */
function jogs(g, P, y0, y1) {
  for (let i = 0; i + 1 < P.length; i++) {
    const a = P[i][2], b = P[i + 1][2], x = P[i][1];
    if (Math.abs(a - b) < 1e-4) continue;
    if (a > b) g.quad([x, y0, a], [x, y0, b], [x, y1, b], [x, y1, a]);
    else g.quad([x, y0, a], [x, y0, b], [x, y1, b], [x, y1, a]);
  }
}

/** The end of a front that stands `z` out from the corner (its return to the mapped wall). */
function endReturn(g, x, z, y0, y1) {
  g.quad([x, y0, z], [x, y0, 0], [x, y1, 0], [x, y1, z]);
}

/** A gallery window [M: photographs]: four panes by five rows, a heavy mullion and transom (under the two upper rows). */
function galleryWindow(g, m, x, y, z, o = {}) {
  const w = o.w || WIN_W, h = o.h || WIN_H;
  if (g.far) {
    g.push().mat(m.dark);
    g.quad([x - w / 2, y, z + 0.06], [x + w / 2, y, z + 0.06], [x + w / 2, y + h, z + 0.06], [x - w / 2, y + h, z + 0.06]);
    g.pop();
    return;
  }
  const reveal = o.reveal === undefined ? 0.42 : o.reveal;
  g.window({ x, y, z, w, h, reveal, bars: [4, 5], frame: 0.09, frameMat: m.frame, glassMat: m.pane, lit: 0.12, sill: false });
  if (g.near) {
    g.push().mat(m.frame);
    g.box({ x, y: y + h * 0.6 - 0.07, z: z - reveal + 0.07, w: w - 0.1, h: 0.15, d: 0.08, open: 'klr' });
    g.box({ x, y: y + 0.05, z: z - reveal + 0.065, w: 0.1, h: h - 0.1, d: 0.07, open: 'ktb' });
    g.pop();
  }
}

/** A sunk panel: `outline` is a hole of the wall, `d` its depth; `inner` a hole in its back (a window). */
function sunk(g, k, mat, outline, z, d, inner) {
  g.push();
  if (mat) g.mat(mat);
  if (!g.near) {
    if (g.mid || outline.length === 4) g.face(outline.map((p) => [p[0], p[1], z + 0.03]));
    g.pop();
    return;
  }
  for (let i = 0; i < outline.length; i++) {
    const a = outline[i], b = outline[(i + 1) % outline.length];
    g.quad([a[0], a[1], z], [b[0], b[1], z], [b[0], b[1], z - d], [a[0], a[1], z - d]);
  }
  g.face(outline.map((p) => [p[0], p[1], z - d]), { concave: true, holes: inner ? [inner.map((p) => [p[0], p[1], z - d])] : undefined });
  g.pop();
}

const rect = (x0, x1, y0, y1) => [[x0, y0], [x1, y0], [x1, y1], [x0, y1]];
const disc = (x, y, r, n) => Array.from({ length: n }, (_, i) => [x + r * Math.cos((i / n) * 2 * Math.PI), y + r * Math.sin((i / n) * 2 * Math.PI)]);

/** The capital of Benois' order: four scrolls on the diagonals under a hollow-sided abacus. */
function capital(g, d, rT, h) {
  if (g.far) {
    g.box({ w: d * 1.3, d: d * 1.1, y: h * 0.2, h: h * 0.8, open: 'b' });
    return;
  }
  const seg = g.near ? 14 : 8;
  g.lathe({ profile: [[rT, 0], [rT * 1.04, h * 0.12], [rT * 1.2, h * 0.32], [rT * 1.22, h * 0.45], [rT * 1.05, h * 0.55]], segments: seg });
  if (g.mid) {
    g.box({ w: d * 1.16, d: d * 1.16, y: h * 0.42, h: h * 0.4 });
    for (let i = 0; i < 4; i++) {
      g.push().rotY(45 + 90 * i).at(d * 0.09, h * 0.5, d * 0.72).rotZ(90);
      g.cyl({ r: h * 0.42, h: d * 0.18, segments: 6, capBottom: true });
      g.pop();
    }
    g.box({ w: d * 1.3, d: d * 1.3, y: h * 0.82, h: h * 0.18 });
    return;
  }
  const vr = h * 0.42, e = d * 0.085;
  const scroll = g.part((p) => p.lathe({
    profile: [[0, -e * 1.35], [vr * 0.24, -e * 1.35], [vr * 0.3, -e * 0.75], [vr * 0.52, -e * 0.7], [vr * 0.62, -e * 1.05], [vr * 0.95, -e * 1.05], [vr, -e * 0.8], [vr, e * 0.8], [vr * 0.95, e * 1.05], [vr * 0.62, e * 1.05], [vr * 0.52, e * 0.7], [vr * 0.3, e * 0.75], [vr * 0.24, e * 1.35], [0, e * 1.35]],
    segments: 12, crease: 25,
  }));
  for (let i = 0; i < 4; i++) {
    g.push().rotY(45 + 90 * i);
    g.push().at(0, h * 0.44, d * 0.74).rotZ(90);
    g.put(scroll, 0, 0, 0);
    g.pop();
    // the band that runs out of the cushion into the scroll
    g.box({ w: e * 1.7, d: d * 0.5, z: d * 0.46, y: h * 0.56, h: h * 0.28 });
    g.pop();
  }
  g.lathe({ profile: [[rT * 1.05, h * 0.55], [rT * 1.18, h * 0.7], [rT * 1.18, h * 0.84]], segments: seg });
  const c = d * 0.74, w = c * 0.72, q = c * 0.86;
  const aba = [[-c, -q], [-q, -c], [0, -w], [q, -c], [c, -q], [w, 0], [c, q], [q, c], [0, w], [-q, c], [-c, q], [-w, 0]];
  g.prism({ pts: aba.map((p) => [p[0] * 0.93, p[1] * 0.93]), y0: h * 0.82, y1: h * 0.89 });
  g.prism({ pts: aba, y0: h * 0.89, y1: h });
}

/** One column on the granite: a round base without a slab, a smooth shaft with entasis, the scroll capital. */
function column(g, m) {
  const h = ENT - PL, R = D / 2, rT = R * 0.86, baseH = 0.42, capH = 0.56;
  g.mat(m.trim);
  const seg = g.near ? 20 : g.mid ? 10 : 4;
  if (!g.far) {
    g.lathe({
      profile: g.near
        ? [[R * 1.22, 0], [R * 1.31, 0.07], [R * 1.31, 0.13], [R * 1.2, 0.2], [R * 1.1, 0.23], [R * 1.1, 0.28], [R * 1.17, 0.31], [R * 1.17, 0.36], [R * 1.02, 0.4], [R, baseH]]
        : [[R * 1.29, 0], [R * 1.29, 0.18], [R * 1.05, baseH]],
      segments: seg, crease: 45,
    });
  }
  const y0 = g.far ? 0 : baseH, y1 = h - capH;
  const rows = g.near ? [0, 0.33, 0.55, 0.78, 1] : g.mid ? [0, 0.45, 1] : [0, 1];
  const r = (t) => (t <= 1 / 3 ? R : R - (R - rT) * (0.35 * ((t - 1 / 3) * 1.5) + 0.65 * ((t - 1 / 3) * 1.5) ** 2));
  g.lathe({ profile: rows.map((t) => [r(t), y0 + (y1 - y0) * t]), segments: seg, crease: 60 });
  if (g.near) g.lathe({ profile: [[rT, y1 - 0.11], [rT * 1.07, y1 - 0.09], [rT * 1.07, y1 - 0.05], [rT, y1 - 0.03]], segments: seg });
  g.push().at(0, y1, 0);
  capital(g, D, rT, capH);
  g.pop();
}

/** A rainwater pipe of a front: from the gutter in a slant back to the face, straight down, a kick at the foot. */
function pipe(g, m, x, y0, y1, zTop, z, kick) {
  if (g.far) return;
  g.push().mat(m.pipe);
  const r = 0.085;
  if (g.mid) {
    g.box({ x, y: y0, z, w: 0.16, d: 0.16, h: y1 - 1.3 - y0, open: 'tbk' });
    g.pop();
    return;
  }
  const p = [[x, y1, zTop], [x, y1 - 0.35, zTop], [x, y1 - 1.25, z], [x, kick ? y0 + 2.5 : y0, z]];
  if (kick) p.push([x, y0 + 1.75, z + kick], [x, y0 + 0.16, z + kick]);
  g.tube({ path: p, r, segments: 8 });
  g.push().at(x, y1 - 0.05, zTop);
  g.lathe({ profile: [[0.09, -0.3], [0.2, 0], [0.2, 0.12]], segments: 8 });
  g.pop();
  for (let y = y0 + 3; y < y1 - 1.4; y += 2.2) g.box({ x, y, z: z - 0.04, w: 0.26, d: 0.24, h: 0.06 });
  g.pop();
}

/**
 * A pane field of a glass roof: the foot from `p0` to `p1` (left to right seen from outside), the top edge between
 * `p3` and `p2`; bars run up the slope and stop at the hips.
 */
function glazing(g, m, p0, p1, p2, p3, o = {}) {
  g.push();
  g.mat(g.near ? m.glass : m.glassFar);
  g.face([p0, p1, p2, p3].filter((p, i, a) => !i || Math.hypot(p[0] - a[i - 1][0], p[1] - a[i - 1][1], p[2] - a[i - 1][2]) > 1e-3));
  if (g.far) {
    g.pop();
    return;
  }
  const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
  const len = (a) => Math.hypot(a[0], a[1], a[2]);
  const f = sub(p1, p0), L = len(f), u = f.map((v) => v / L);
  const dot = (a) => a[0] * u[0] + a[1] * u[1] + a[2] * u[2];
  const q3 = sub(p3, p0), u3 = dot(q3), u2 = dot(sub(p2, p0));
  const v = sub(q3, u.map((c) => c * u3));
  const n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]];
  const nl = len(n) || 1;
  // the bars take the light like the glass (same kind), or they break into bright and dark dashes in the sun from
  // the air; at mid: few, soft ribs well clear of the glass, so that they neither shimmer nor fight with it from the air
  const lift = g.near ? 0.07 : 0.12;
  const P = (s, t) => [0, 1, 2].map((i) => p0[i] + u[i] * s + v[i] * t + (n[i] / nl) * lift);
  const pitch = (o.pitch || 0.62) * (g.near ? 1 : 4), w = (g.near ? 0.07 : 0.16) / 2;
  g.mat(g.near ? m.bar : m.barMid);
  const cnt = Math.max(2, Math.round(L / pitch));
  const tAt = (s) => Math.max(0, Math.min(1, s < u3 ? s / u3 : s > u2 ? (L - s) / (L - u2) : 1));
  for (let i = 1; i < cnt; i++) {
    const s = (L * i) / cnt, t = tAt(s);
    if (t > 0.03) g.quad(P(s - w, 0), P(s + w, 0), P(s + w, t), P(s - w, t));
  }
  const rows = g.near ? o.rows || 4 : 2;
  const hw = w / len(v);
  for (let j = 1; j < rows; j++) {
    const t = j / rows;
    g.quad(P(u3 * t, t - hw), P(L - (L - u2) * t, t - hw), P(L - (L - u2) * t, t + hw), P(u3 * t, t + hw));
  }
  g.pop();
}

/**
 * A gable or hipped roof along x: feet at `z0` (front) and `z1` (back), ridge at `zr`; `h0`, `h1` = length of the
 * hips at the two ends (0 = a gable). `front`, `back`, `ends`: a material, or `'glass'`.
 */
function ridgeRoof(g, m, o) {
  const { x0, x1, z0, z1, zr, y, yr, h0 = 0, h1 = 0 } = o;
  const a = [x0, y, z0], b = [x1, y, z0], c = [x1, y, z1], d = [x0, y, z1], r0 = [x0 + h0, yr, zr], r1 = [x1 - h1, yr, zr];
  const slope = (mat, p) => {
    if (mat === 'glass') glazing(g, m, ...p, o);
    else {
      g.push().mat(mat);
      g.face(p[2] === p[3] ? p.slice(0, 3) : p);
      g.pop();
    }
  };
  slope(o.front, [a, b, r1, r0]);
  slope(o.back, [c, d, r0, r1]);
  slope(h1 ? o.ends || o.front : o.gable || o.front, [b, c, r1, r1]);
  slope(h0 ? o.ends || o.front : o.gable || o.front, [d, a, r0, r0]);
}

/* ------------------------------------------------------------------------------------------- the fronts */

/** What stands on a front: `{ x, kind }`. Window kinds: F flat, A in a round-headed recess, I between columns, P end block. */
const ITEMS = [
  [
    { x: nx(PAV_C), kind: 'arch' }, { x: nx(N.L - PAV_C), kind: 'arch' },
    ...GARDEN_WINDOWS.map((t) => ({ x: nx(t), kind: 'F' })),
    ...GARDEN_WINDOWS.slice(1).map((t) => ({ x: nx(t - GP / 2), kind: 'A' })),
  ],
  [
    { x: 4.55, kind: 'P' }, { x: W.L - 4.55, kind: 'P' }, { x: MID, kind: 'portal' },
    ...[12.22, 16.435, 20.725, 25.015, 29.305, 33.515].flatMap((s) => [{ x: s, kind: 'I' }, { x: W.L - s, kind: 'I' }]),
  ],
  [
    { x: PAV_C, kind: 'poster' }, { x: SEP.c, kind: 'portal' },
    ...STREET_WINDOWS.map((t) => ({ x: t, kind: 'F' })),
    ...STREET_WINDOWS.slice(1).map((t) => ({ x: t - SP / 2, kind: 'A' })),
  ],
];

const ARCH = { w: 3.7, y0: 7.87, top: 10.65 };

/** The arch between a pair of pairs: a white archivolt over a white tympanum, standing on an impost cornice. */
function archHead(g, m, x, z) {
  if (g.far) return;
  g.push().mat(m.trim);
  const r = ARCH.w / 2, spring = ARCH.top - r, n = g.near ? 20 : 8;
  const path = [[x - r, ARCH.y0]];
  for (let i = 0; i <= n; i++) path.push([x - r * Math.cos((Math.PI * i) / n), spring + r * Math.sin((Math.PI * i) / n)]);
  path.push([x + r, ARCH.y0]);
  g.sweepV({ path, z, profile: g.near ? [[0, 0], [0.08, 0], [0.08, 0.14], [0.13, 0.16], [0.13, 0.3], [0.19, 0.34], [0.19, 0.42], [0, 0.42]] : [[0, 0], [0.15, 0], [0.15, 0.42], [0, 0.42]] });
  const hw = 2.27;
  g.sweep({ path: [[x - hw, z], [x - hw, z + 0.06], [x + hw, z + 0.06], [x + hw, z]], y: 7.48, profile: g.near ? [[0, 0], [0.03, 0.06], [0.08, 0.12], [0.2, 0.2], [0.2, 0.34], [0, 0.4]] : [[0, 0], [0.2, 0.2], [0.2, 0.34], [0, 0.4]], caps: false });
  g.pop();
}

/** A portal: the arch above, a case of brown stone with a cornice, oak leaves under a glazed light; down to the pavement. */
function portal(g, k, m, x, z) {
  const hw = DOOR_HALF, ow = 1.2, top = 5.36, back = z - 0.75, front = z + 0.22;
  g.push();
  g.mat(m.brown);
  if (g.far) {
    g.box({ x, y: 0, z: z + 0.03, w: hw * 2, d: 0.3, h: 6.7, open: 'kb' });
    g.mat(m.oak);
    g.quad([x - ow, 0.1, z + 0.22], [x + ow, 0.1, z + 0.22], [x + ow, top, z + 0.22], [x - ow, top, z + 0.22]);
    g.pop();
    return;
  }
  // the case: jambs and head, the reveal, two fasciae
  for (const s of [-1, 1]) g.box({ x: x + s * (ow + (hw - ow) / 2), y: 0, z: (front + back) / 2, w: hw - ow, d: front - back, h: top, open: 'kb' });
  g.box({ x, y: top, z: (front + back) / 2, w: hw * 2, d: front - back, h: 6.1 - top, open: 'k' });
  g.box({ x, y: 6.1, z: (front + z) / 2, w: hw * 2 - 0.1, d: front - z - 0.04, h: 0.3, open: 'kb' });
  if (g.near) {
    g.sweepV({ path: [[x - ow - 0.12, 0.16], [x - ow - 0.12, top + 0.12], [x + ow + 0.12, top + 0.12], [x + ow + 0.12, 0.16]], z: front, profile: [[0, 0], [0.05, 0], [0.05, 0.2], [0.09, 0.24], [0.09, 0.5], [0, 0.5]] });
  }
  g.sweep({ path: [[x - hw, z], [x - hw, front], [x + hw, front], [x + hw, z]], y: 6.36, profile: g.near ? [[0, 0], [0.05, 0.05], [0.09, 0.14], [0.3, 0.2], [0.3, 0.33], [0.36, 0.39], [0, 0.46]] : [[0, 0], [0.3, 0.18], [0.36, 0.39], [0, 0.46]], caps: false });
  // the threshold and the leaves
  g.mat(m.granitePlain);
  g.box({ x, y: 0, z: (back + z + 1.0) / 2, w: hw * 2, d: z + 1.0 - back, h: 0.16, open: 'bk' });
  if (g.mid) {
    g.mat(m.oak);
    g.quad([x - ow, 0.16, back + 0.02], [x + ow, 0.16, back + 0.02], [x + ow, top, back + 0.02], [x - ow, top, back + 0.02]);
    g.pop();
    return;
  }
  g.push().at(0, 0, back);
  g.mat({ ...m.pane, aux: g.litAux(0.5) });
  g.quad([x - ow, 4.1, 0], [x + ow, 4.1, 0], [x + ow, top, 0], [x - ow, top, 0]);
  g.mat(m.oak);
  g.mat({ pattern: 0 });
  g.quad([x - ow, 0.16, 0.05], [x + ow, 0.16, 0.05], [x + ow, 4.1, 0.05], [x - ow, 4.1, 0.05]);
  g.box({ x, y: 4.0, z: 0.1, w: ow * 2, h: 0.2, d: 0.16, open: 'klr' });
  for (const s of [-1, 1]) {
    g.box({ x: x + s * (ow - 0.06), y: 4.2, z: 0.06, w: 0.12, h: top - 4.2, d: 0.1, open: 'kbt' });
    g.box({ x: x + s * 0.06, y: 0.16, z: 0.075, w: 0.1, h: 3.84, d: 0.07, open: 'kbt' });
    [[0.35, 0.75], [1.25, 0.95], [2.35, 0.95], [3.45, 0.4]].forEach(([py, ph]) => {
      const cx = x + s * 0.64;
      g.sweepV({ path: [[cx - 0.36, py], [cx - 0.36, py + ph], [cx + 0.36, py + ph], [cx + 0.36, py]], closed: true, z: 0.05, profile: [[0, 0], [0.05, 0.02], [0.05, 0.07], [0, 0.09]] });
      g.box({ x: cx, y: py + 0.12, z: 0.065, w: 0.5, h: ph - 0.24, d: 0.03, open: 'k' });
    });
    g.push().mat(m.iron);
    g.box({ x: x + s * 0.17, y: 1.5, z: 0.16, w: 0.05, h: 0.45, d: 0.06 });
    g.pop();
  }
  g.pop();
  g.pop();
}

function fronts(g, k, m) {
  const shaft = g.part((p) => column(p, m));
  SIDES.forEach((sd, i) => on(g, sd, () => {
    // walls, run by run
    for (const [x0, x1, z, what] of WALL[i]) {
      const y0 = what === 'portal' ? 5.7 : PL;
      const holes = [], draw = [];
      for (const it of ITEMS[i]) {
        const x = it.x;
        if (x < x0 || x > x1) continue;
        const flat = () => {
          holes.push({ x, y: SILL, w: WIN_W, h: WIN_H });
          draw.push(() => galleryWindow(g.mat(m.wall), m, x, SILL, z));
        };
        const recess = () => {
          const o = { x, y: SILL, w: 3.0, h: 6.22, head: 'round' };
          holes.push(o);
          draw.push(() => {
            sunk(g, k, m.trim, k.openingOutline(o, g.seg(14, 8, 5)), z, 0.16, rect(x - WIN_W / 2, x + WIN_W / 2, SILL + 0.001, SILL + WIN_H));
            galleryWindow(g.mat(m.trim), m, x, SILL + 0.001, g.near ? z - 0.16 : z + 0.02, { reveal: 0.3 });
          });
        };
        const panel = (w, a, b, d = 0.07) => {
          holes.push({ x, y: a, w, h: b - a });
          draw.push(() => sunk(g, k, m.trim, rect(x - w / 2, x + w / 2, a, b), z, d));
        };
        if (it.kind === 'F') {
          flat();
          // the round niche over a flat window
          const r = 0.725, o = disc(x, 9.6, r, g.near ? 20 : 10);
          holes.push({ ring: o });
          draw.push(() => {
            if (g.near) sunk(g, k, m.trim, o, z, 0.22);
            else if (g.mid) g.push().mat(m.trim).face(o.map((p) => [p[0], p[1], z + 0.03])).pop();
          });
        } else if (it.kind === 'A') recess();
        else if (it.kind === 'P') {
          recess();
          panel(4.75, 9.45, 11.15);
        } else if (it.kind === 'I') {
          flat();
          const w = Math.abs(x - MID) > 28 || Math.abs(x - MID) < 8 ? 2.85 : 3.05;
          panel(w, 9.46, 11.0);
          draw.push(() => {
            g.mat(m.trim);
            if (g.near) {
              g.box({ x, y: 8.35, z: z + 0.03, w: w + 0.1, h: 0.62, d: 0.06, open: 'k' });
              g.sweep({ path: [[x - w / 2 - 0.05, z], [x + w / 2 + 0.05, z]], y: 8.97, profile: [[0, 0], [0.09, 0.03], [0.17, 0.12], [0.17, 0.22], [0, 0.27]] });
            } else g.box({ x, y: 8.35, z: z + 0.05, w: w + 0.1, h: 0.89, d: 0.1, open: 'k' });
            // the floodlight box under the soffit
            if (g.near) {
              g.mat(m.lampBox);
              g.box({ x: x + 0.4, y: ENT - 0.42, z: z + 0.42, w: 0.3, h: 0.3, d: 0.42 });
              g.box({ x: x + 0.4, y: ENT - 0.14, z: z + 0.42, w: 0.06, h: 0.14, d: 0.06, open: 'tb' });
            }
          });
        } else {
          // an arch bay of a pavilion, or a portal
          const o = { x, y: ARCH.y0, w: ARCH.w, h: ARCH.top - ARCH.y0, head: 'round' };
          holes.push(o);
          draw.push(() => {
            sunk(g, k, m.trim, k.openingOutline(o, g.seg(20, 8, 5)), z, 0.3);
            archHead(g, m, x, z);
          });
          if (it.kind === 'arch') flat();
          if (it.kind === 'portal') draw.push(() => portal(g, k, m, x, z));
          else {
            draw.push(() => {
              g.mat(m.trim);
              for (const s of [-1, 1]) g.box({ x: x + s * 1.98, y: PL, z: z + 0.05, w: 0.52, h: 7.48 - PL, d: 0.1, open: 'kbt' });
            });
          }
          if (it.kind === 'poster') {
            draw.push(() => {
              g.mat(m.banner);
              g.box({ x, y: 2.3, z: z + 0.06, w: 2.5, h: 3.9, d: 0.1, open: 'k' });
              if (g.near) {
                g.mat(m.lampBox);
                g.box({ x, y: 6.35, z: z + 0.06, w: 3.0, h: 0.85, d: 0.1, open: 'k' });
                g.text({ text: 'РУССКИЙ МУЗЕЙ\nКорпус Бенуа', x, y: 6.85, z: z + 0.115, h: 0.2, w: 2.7, font: 'sans', mat: k.M.flat('#8A1F22') });
                g.text({ text: 'РУССКИЙ\nМУЗЕЙ', x, y: 4.6, z: z + 0.115, h: 0.34, w: 2.1, font: 'serif', mat: k.M.flat('#F1EEE6') });
              }
            });
          }
        }
      }
      g.mat(m.wall);
      if (g.near) {
        const outs = holes.map((h) => h.ring || k.openingOutline(h, g.seg(h.w > 3.5 ? 20 : 14)));
        g.face([[x0, y0, z], [x1, y0, z], [x1, ENT, z], [x0, ENT, z]], { concave: true, holes: outs.map((r) => r.map((p) => [p[0], p[1], z])) });
      } else g.quad([x0, y0, z], [x1, y0, z], [x1, ENT, z], [x0, ENT, z]);
      for (const fn of draw) {
        g.push();
        fn();
        g.pop();
      }
      // the moulding under the soffit, behind the columns
      if (g.near && z < (i === 2 && x0 > SEP.t0 ? SEP.out : 0) - 0.01) {
        g.mat(m.wallPale);
        g.sweep({ path: [[x0, z], [x1, z]], y: 11.17, profile: [[0, 0], [0.04, 0.03], [0.1, 0.09], [0.1, 0.16], [0, 0.2]], caps: false });
      }
      // the white course on the granite
      if (!what && !g.far) {
        g.mat(m.trim);
        g.box({ x: (x0 + x1) / 2, y: PL, z: z + 0.04, w: x1 - x0, h: SILL - PL - 0.02, d: 0.08, open: 'kb' });
      }
    }
    g.mat(m.wall);
    jogs(g, WALL[i], PL, ENT);
    if (i === 2) endReturn(g, sd.L, SEP.out, PL, ENT);
    g.mat(m.trim);
    strip(g, WALL[i], ENTAB[i], ENT, false);
    g.mat(m.granitePlain);
    strip(g, WALL[i], PLINTH[i], PL, true);
    g.mat(m.zinc);
    strip(g, ATTIC[i], ENTAB[i], ENT_TOP, true);
    // the columns
    const cols = i === 1 ? CANAL_COLUMNS.map((s) => [s, COL_Z]) : i === 0
      ? [...PAV, ...PAV.map((t) => N.L - t)].map((t) => [nx(t), PAV_Z])
      : [...PAV.map((t) => [t, PAV_Z]), ...SEP.cols.map((t) => [t, COL_Z + SEP.out])];
    for (const [x, z] of cols) g.put(shaft, x, PL, z);
  }));
  // white quoins at the corners of the canal front and of the south-east pavilion
  if (!g.far) {
    const quoin = (path) => {
      g.push();
      if (g.near) {
        g.mat(m.trim);
        const prof = [[0.06, SILL]];
        const n = 22, h = (ENT - SILL) / n;
        for (let j = 1; j < n; j++) prof.push([0.06, SILL + j * h - 0.03], [0.015, SILL + j * h - 0.012], [0.015, SILL + j * h + 0.012], [0.06, SILL + j * h + 0.03]);
        prof.push([0.06, ENT]);
        g.sweep({ path, profile: prof, caps: true });
      } else {
        g.mat(m.quoin);
        g.sweep({ path, profile: [[0.06, SILL], [0.06, ENT]], caps: true });
      }
      g.pop();
    };
    quoin([at(N, N.L - PAV0, 0), NW, at(W, 1.31, 0)]);
    quoin([at(W, W.L - 1.31, 0), SW, at(S, PAV0, 0)]);
    quoin([at(S, SEP.t0, SEP.out), at(S, 72.42, SEP.out)]);
    quoin([at(S, 82.08, SEP.out), at(S, S.L, SEP.out)]);
  }
}

/** Plain work on the courtyard side: the back wall with two rows of windows [E], the wells. */
function courts(g, k, m) {
  g.push();
  for (let i = 0; i + 1 < BACK.length; i++) {
    const a = BACK[i], b = BACK[i + 1], sd = side(a, b);
    on(g, sd, () => {
      const n = sd.L > 20 ? 9 : sd.L > 5 && i !== 1 ? 1 : 0;
      const wins = [];
      for (let j = 0; j < n; j++) wins.push([(sd.L * (j + 0.5)) / n, SILL, 1.8, 3.6], [(sd.L * (j + 0.5)) / n, 8.2, 1.8, 2.2]);
      g.mat(m.wall);
      if (g.near && wins.length) g.wallOpenings({ x0: 0, y0: PL, w: sd.L, h: ENT - PL, holes: wins.map(([x, y, w, h]) => ({ x, y, w, h })) });
      else g.quad([0, PL, 0], [sd.L, PL, 0], [sd.L, ENT, 0], [0, ENT, 0]);
      for (const [x, y, w, h] of wins) galleryWindow(g.mat(m.wall), m, x, y, 0, { w, h, reveal: 0.25 });
      g.mat(m.wall).quad([0, ENT_TOP, 0], [sd.L, ENT_TOP, 0], [sd.L, ATT, 0], [0, ATT, 0]);
      if (sd.L > 20) for (let j = 0; j < 12; j++) smallWindow(g, m, (sd.L * (j + 0.5)) / 12, 15.3, 0);
    });
  }
  g.pop();
  if (g.far) return;
  for (const w of WELLS) {
    // the walls face into the well
    for (let i = 0; i < 4; i++) {
      const sd = side(w[(i + 1) % 4], w[i]);
      on(g, sd, () => {
        g.mat(m.wall).quad([0, 0, 0], [sd.L, 0, 0], [sd.L, INNER_Y, 0], [0, INNER_Y, 0]);
        const n = Math.floor(sd.L / 4.6);
        if (g.near) g.withLod('mid', () => {
          for (let j = 0; j < n; j++) for (const y of [2.6, 8.4]) galleryWindow(g, m, (sd.L * (j + 0.5)) / n, y, 0, { w: 1.6, h: 2.8 });
        });
      });
    }
    g.push().mat(k.M.limestone);
    g.face([w[3], w[2], w[1], w[0]].map((p) => [p[0], 0.05, p[1]]));
    g.pop();
  }
}

/** A small window of the attic, `w` x `h`. */
function smallWindow(g, m, x, y, z, w = 0.72, h = 0.72) {
  if (g.far) return;
  g.push();
  if (g.near) {
    g.window({ x, y, z, w, h, reveal: 0.24, bars: [2, 1], frame: 0.06, frameMat: m.frame, glassMat: m.pane, lit: 0.05, sill: false });
  } else g.mat(m.dark).quad([x - w / 2, y, z + 0.04], [x + w / 2, y, z + 0.04], [x + w / 2, y + h, z + 0.04], [x - w / 2, y + h, z + 0.04]);
  g.pop();
}

/** White panels and the small windows of the attic, per front: `[x, half width, y0, y1]` and `[x, y]`. */
const PANEL = [2.25, 14.95, 16.3];
const ATTIC_PANELS = [
  [[nx(PAV_C), ...PANEL], [nx(N.L - PAV_C), ...PANEL]],
  [[4.4, 3.05, 14.87, 16.4], [W.L - 4.4, 3.05, 14.87, 16.4]],
  [[PAV_C, ...PANEL], [SEP.c, ...PANEL]],
];
const pairOf = (c) => [[c - 1.4, 15.25, 1], [c + 1.4, 15.25, 1]];
const ATTIC_WINDOWS = [
  [...pairOf(nx(PAV_C)), ...pairOf(nx(N.L - PAV_C)), ...GARDEN_WINDOWS.map((t) => [nx(t), 15.35, 0, 1.2, 0.85])],
  [[23.8, 15.95], [25.9, 15.95], [W.L - 23.8, 15.95], [W.L - 25.9, 15.95]],
  [...pairOf(PAV_C), ...pairOf(SEP.c), ...STREET_WINDOWS.map((t) => [t, 15.35, 0, 1.2, 0.85])],
];

function attic(g, k, m) {
  SIDES.forEach((sd, i) => on(g, sd, () => {
    for (const [x0, x1, z] of ATTIC[i]) {
      const inside = (q) => q[0] > x0 && q[0] < x1;
      const panels = ATTIC_PANELS[i].filter(inside), wins = ATTIC_WINDOWS[i].filter(inside);
      const loose = wins.filter((q) => !q[2]);
      const sq = ([x, y, , w = 0.72, h = 0.72]) => rect(x - w / 2, x + w / 2, y, y + h);
      g.mat(m.wall);
      if (g.near) {
        const outs = [...panels.map((p) => rect(p[0] - p[1], p[0] + p[1], p[2], p[3])), ...loose.map(sq)];
        g.face([[x0, ENT_TOP, z], [x1, ENT_TOP, z], [x1, ATT, z], [x0, ATT, z]], { concave: true, holes: outs.map((r) => r.map((p) => [p[0], p[1], z])) });
      } else g.quad([x0, ENT_TOP, z], [x1, ENT_TOP, z], [x1, ATT, z], [x0, ATT, z]);
      for (const p of panels) {
        const own = wins.filter((q) => q[2] && Math.abs(q[0] - p[0]) < p[1]);
        const d = 0.06, r = rect(p[0] - p[1], p[0] + p[1], p[2], p[3]);
        g.push().mat(m.trim);
        if (g.near) {
          for (let j = 0; j < 4; j++) {
            const a = r[j], b = r[(j + 1) % 4];
            g.quad([a[0], a[1], z], [b[0], b[1], z], [b[0], b[1], z - d], [a[0], a[1], z - d]);
          }
          g.face(r.map((q) => [q[0], q[1], z - d]), { concave: true, holes: own.map((q) => sq(q).map((v) => [v[0], v[1], z - d])) });
        } else g.quad(...r.map((q) => [q[0], q[1], z + 0.03]));
        g.pop();
        for (const q of own) smallWindow(g, m, q[0], q[1], g.near ? z - d : z + 0.03);
      }
      for (const q of loose) smallWindow(g, m, q[0], q[1], z, q[3], q[4]);
    }
    g.mat(m.wall);
    jogs(g, ATTIC[i], ENT_TOP, ATT);
    if (i === 2) endReturn(g, sd.L, SEP.out, ENT_TOP, ATT);
    if (i !== 1) return;
    // the framed inscription over the portal
    const z = 0.4, hw = 3.3;
    if (!g.far) {
      g.push().mat(m.trim);
      g.sweepV({ path: [[MID - hw + 0.42, 15.17], [MID - hw + 0.42, 16.33], [MID + hw - 0.42, 16.33], [MID + hw - 0.42, 15.17]], closed: true, z, profile: g.near ? [[0, 0], [0.05, 0.02], [0.05, 0.16], [0.11, 0.2], [0.11, 0.36], [0, 0.4]] : [[0, 0], [0.09, 0.05], [0.09, 0.36], [0, 0.4]] });
      g.pop();
      g.text({ text: 'РУССКИЙ МУЗЕЙ', x: MID, y: 15.93, z, h: 0.24, w: 3.6, mat: m.gilt });
      g.text({ text: 'ИМПЕРАТОРА АЛЕКСАНДРА III', x: MID, y: 15.62, z, h: 0.17, w: 4.6, mat: m.gilt });
      g.text({ text: 'ОСНОВАН В 1895 ГОДУ', x: MID, y: 15.32, z, h: 0.13, w: 2.9, mat: m.gilt });
    }
    // the stepped white cap of the middle over the attic cornice
    if (g.near) {
      g.mat(m.trim);
      g.box({ x: MID, y: BAND, z: 0.3, w: 8.0, h: 0.3, d: 0.9, open: 'bk' });
      g.box({ x: MID, y: BAND + 0.3, z: 0.2, w: 6.0, h: 0.28, d: 0.7, open: 'bk' });
    }
  }));
}

/** The mouldings that run round the whole block. */
function mouldings(g, k, m) {
  // granite, broken at the two portals
  g.push().mat(m.granite);
  const pro = g.far ? [[0.1, 0], [0.1, PL]] : [[0.1, 0], [0.1, PL - 0.07], [0, PL]];
  g.sweep({ path: part(PLINTH, [1, MID + DOOR_HALF + 1e-4], [2, SEP.c - DOOR_HALF - 1e-4]), profile: pro, caps: false });
  g.sweep({ path: part(PLINTH, [2, SEP.c + DOOR_HALF + 1e-4], [1, MID - DOOR_HALF - 1e-4]), profile: pro, caps: false });
  // its cheeks at the portals
  for (const [sd, x, z0, z1] of [[W, MID, -RECESS, PLB + 0.1], [S, SEP.c, SEP.out - RECESS, SEP.out + PLB + 0.1]]) {
    on(g, sd, () => {
      const l = x - DOOR_HALF, r = x + DOOR_HALF;
      g.quad([l, 0, z1], [l, 0, z0], [l, PL, z0], [l, PL, z1]);
      g.quad([r, 0, z0], [r, 0, z1], [r, PL, z1], [r, PL, z0]);
    });
  }
  // the entablature
  const ent = pts(ring(ENTAB));
  const E = ENT;
  g.mat(m.trim);
  g.sweep({
    path: ent, closed: true, y: E,
    profile: g.near
      ? [[0, 0], [0, 1.14], [0.05, 1.17], [0.05, 1.23], [0.1, 1.25], [0.1, 1.54], [0.24, 1.56], [0.3, 1.62], [0.35, 1.72], [0.86, 1.74], [0.86, 1.99], [0.9, 2.01], [0.93, 2.1], [1.0, 2.2], [1.0, 2.27]]
      : g.mid ? [[0, 0], [0, 1.2], [0.28, 1.6], [0.86, 1.74], [1.0, 2.2], [1.0, 2.27]] : [[0, 0], [0, 1.3], [1.0, 1.85], [1.0, 2.27]],
  });
  g.mat(m.zinc);
  g.sweep({ path: ent, closed: true, y: E, profile: [[1.0, 2.27], [0, ENT_TOP - E]] });
  if (!g.far) {
    g.mat(m.trim);
    if (g.near) {
      const one = g.part((p) => p.box({ w: 0.13, h: 0.22, d: 0.13, z: 0.165, open: 'kt' }));
      for (let i = 0; i < ent.length; i++) {
        const a = ent[i], b = ent[(i + 1) % ent.length], sd = side(a, b);
        if (Math.abs((a[1] + b[1]) / 2 + 80) < 7 && sd.L > 20) continue; // the courtyard front has none
        const n = Math.max(1, Math.round((sd.L + 0.1) / 0.23));
        on(g, sd, () => {
          for (let j = 0; j < n; j++) g.put(one, (sd.L * (j + 0.5)) / n, E + 1.29, 0);
        });
      }
    } else {
      g.mat({ pattern: 'dentils', param: 23 });
      g.push().mat({ ...m.trim, pattern: k.PATTERN.dentils, param: 23 });
      g.sweep({ path: ent, closed: true, y: E, profile: [[0.12, 1.28], [0.12, 1.5]] });
      g.pop();
    }
  }
  // the attic cornice and the white course over it
  const att = pts(ring(ATTIC));
  g.mat(m.trim);
  g.sweep({
    path: att, closed: true,
    profile: g.near
      ? [[0, ATT - 0.02], [0.05, ATT], [0.08, ATT + 0.12], [0.36, ATT + 0.16], [0.36, ATT + 0.32], [0.42, ATT + 0.42], [0.42, BAND - 0.03], [0.05, BAND + 0.02], [0.05, PAR - 0.05], [0, PAR]]
      : g.mid ? [[0, ATT], [0.36, ATT + 0.16], [0.42, BAND - 0.03], [0.05, BAND + 0.02], [0.05, PAR]] : [[0, ATT], [0.4, ATT + 0.2], [0.4, BAND], [0.05, PAR]],
  });
  g.pop();
}

/** The parapet: solid at the corners and in the middle, balustrades between, on the attic line. */
function parapet(g, k, m) {
  const solid = (from, to, top) => {
    const path = part(ATTIC, from, to);
    g.push().mat(m.wall);
    g.sweep({ path, y: PAR, profile: g.far ? [[0, 0], [0, top - PAR], [-0.4, top - PAR], [-0.4, 0]] : [[0, 0], [0, top - PAR - 0.13], [-0.4, top - PAR - 0.13], [-0.4, 0]] });
    if (!g.far) {
      g.mat(m.trim);
      g.sweep({ path, y: top - 0.13, profile: [[0, 0], [0.07, 0.02], [0.07, 0.1], [-0.2, 0.15], [-0.47, 0.1], [-0.47, 0.02], [-0.4, 0]] });
    }
    g.pop();
  };
  const bh = TOP - PAR - 0.27;
  const one = g.near ? g.part((p) => p.lathe({ profile: [[0.075, 0], [0.075, bh * 0.07], [0.05, bh * 0.12], [0.1, bh * 0.34], [0.085, bh * 0.45], [0.045, bh * 0.68], [0.045, bh * 0.84], [0.08, bh * 0.92], [0.08, bh]], segments: 6, crease: 50 })) : null;
  const open = (i, spans, z) => on(g, SIDES[i], () => {
    g.push();
    // far off a row of balusters is one light band
    for (const [x0, x1] of g.far ? [[spans[0][0], spans[spans.length - 1][1]]] : spans) {
      const w = x1 - x0, x = (x0 + x1) / 2;
      g.mat(m.trim);
      if (g.far) {
        g.box({ x, y: PAR, z: z - 0.18, w, d: 0.2, h: TOP - PAR, open: 'blr' });
        continue;
      }
      g.box({ x, y: PAR, z: z - 0.2, w, d: 0.34, h: 0.12, open: 'blr' });
      g.box({ x, y: TOP - 0.15, z: z - 0.2, w, d: 0.34, h: 0.15, open: 'lr' });
      if (one) {
        const n = Math.max(2, Math.round(w / 0.29));
        for (let j = 0; j < n; j++) g.put(one, x0 + (w * (j + 0.5)) / n, PAR + 0.12, z - 0.2);
      } else {
        g.mat({ ...m.trim, pattern: k.PATTERN.dentils, param: 29 });
        g.quad([x0, PAR + 0.12, z - 0.14], [x1, PAR + 0.12, z - 0.14], [x1, TOP - 0.15, z - 0.14], [x0, TOP - 0.15, z - 0.14]);
        g.quad([x1, PAR + 0.12, z - 0.26], [x0, PAR + 0.12, z - 0.26], [x0, TOP - 0.15, z - 0.26], [x1, TOP - 0.15, z - 0.26]);
      }
    }
    // the pedestals between the spans
    if (g.far) return void g.pop();
    g.mat(m.wall);
    for (let j = 0; j + 1 < spans.length; j++) {
      const a = spans[j][1], b = spans[j + 1][0];
      if (b - a > 3) continue;
      g.box({ x: (a + b) / 2, y: PAR, z: z - 0.2, w: b - a, d: 0.44, h: TOP - PAR + 0.04, open: 'b' });
    }
    g.pop();
  });
  const L = W.L;
  // the canal front [M]
  const five = [[10.14, 13.63], [14.43, 17.87], [18.7, 22.12], [22.95, 26.4], [27.3, 30.88]];
  open(1, five, 0);
  open(1, five.map(([a, b]) => [L - b, L - a]).reverse(), 0);
  solid([0, nx(SETBACK) + 1e-4], [1, 10.14], TOP);
  solid([1, 30.88], [1, 34.95], 19.7);
  solid([1, 34.95], [1, L - 34.95], 20.3);
  solid([1, L - 34.95], [1, L - 30.88], 19.7);
  solid([1, L - 10.14], [2, SETBACK], TOP);
  // a framed field in the parapet of the side pavilions
  if (g.near) {
    for (const [sd, x, z] of [[N, nx(PAV_C), 0], [N, N.L - nx(PAV_C), 0], [S, PAV_C, 0], [S, SEP.c, SEP.out]]) {
      on(g, sd, () => g.mat(m.wall).sweepV({ path: [[x - 2.6, 18.02], [x - 2.6, 18.62], [x + 2.6, 18.62], [x + 2.6, 18.02]], closed: true, z, profile: [[0, 0], [0.05, 0.01], [0.05, 0.1], [0, 0.11]] }));
    }
  }
  // the side fronts, on the set-back line
  const even = (a, b, n) => Array.from({ length: n }, (_, j) => [a + ((b - a) * j) / n + (j ? 0.4 : 0), a + ((b - a) * (j + 1)) / n - (j < n - 1 ? 0.4 : 0)]);
  open(0, even(SETBACK, nx(SETBACK), 13), BACKSET);
  open(2, even(SETBACK, SEP.t0, 13), BACKSET);
  // the back, round to the garden pavilion
  solid([2, SEP.t0 + 1e-4], [0, SETBACK], TOP);
}

/* --------------------------------------------------------------------------------------------- the roofs */

function roofs(g, k, m) {
  const att = pts(ring(ATTIC));
  g.push().mat(m.zinc);
  deck(g, k.offsetPath(att, true, -0.2), [INNER.slice()], PAR - 0.02);
  // walls of the galleries over the low middle
  g.mat(m.wall);
  for (let i = 0; i < 4; i++) {
    const a = INNER[(i + 1) % 4], b = INNER[i];
    g.quad([a[0], INNER_Y, a[1]], [b[0], INNER_Y, b[1]], [b[0], PAR, b[1]], [a[0], PAR, a[1]]);
  }
  g.mat(m.roof);
  if (g.far) g.face(INNER.map((p) => [p[0], INNER_Y, p[1]]));
  else deck(g, INNER, WELLS, INNER_Y);
  g.pop();

  // the canal gallery: the tall glass roof with glazed hips
  const C = { x0: -39.9, x1: 39.9, z0: -1.3, z1: -10.8, zr: -6.05, y: PAR, yr: RIDGE, h0: 4.6, h1: 4.6 };
  ridgeRoof(g, m, { ...C, front: 'glass', back: 'glass', ends: 'glass', rows: 6 });
  if (!g.far) {
    // white flashings down the hips, the rust-red ridge with its row of hooks
    g.push().mat(m.hip);
    for (const s of [-1, 1]) for (const z of [C.z0, C.z1]) g.tube({ path: [[s * C.x1, C.y, z], [s * (C.x1 - C.h1), C.yr, C.zr]], r: 0.11, segments: g.near ? 5 : 3 });
    g.mat(m.ridge);
    const rx = C.x1 - C.h1;
    g.box({ x: 0, y: C.yr - 0.12, z: C.zr, w: rx * 2 + 0.3, h: 0.24, d: 0.5, open: 'b' });
    if (g.near) {
      for (let x = -rx + 0.4; x < rx; x += 1.25) g.box({ x, y: C.yr + 0.12, z: C.zr, w: 0.1, h: 0.13, d: 0.42, open: 'b' });
      // the bridge over the ridge and the ladder down to the gutter
      g.mat(m.iron);
      const bar = (a, b, r = 0.025) => g.tube({ path: [a, b], r, segments: 4 });
      for (const z of [C.zr - 0.75, C.zr + 0.75]) {
        for (const x of [-3.1, -1.85, -0.6]) bar([x, C.yr - 0.7, z], [x, C.yr + 1.15, z]);
        for (const y of [0.6, 1.12]) bar([-3.1, C.yr + y, z], [-0.6, C.yr + y, z]);
      }
      for (const x of [-0.6, 0.05]) {
        bar([x, C.yr + 0.3, C.zr + 0.5], [x, C.y + 0.35, C.z0 + 0.2], 0.03);
        bar([x, C.yr + 1.05, C.zr + 0.75], [x, C.y + 1.1, C.z0 + 0.35]);
      }
      for (let j = 0; j <= 14; j++) {
        const t = j / 14, y = C.yr + 0.3 + (C.y + 0.05 - C.yr) * t, z = C.zr + 0.5 + (C.z0 - 0.3 - C.zr) * t;
        bar([-0.6, y, z], [0.05, y, z]);
      }
    }
    g.pop();
  }

  // the galleries on the garden and on the street: low, glazed towards the north for the picture light
  on(g, N, () => {
    ridgeRoof(g, m, { x0: nx(66.2), x1: nx(11.5), z0: -1.6, z1: -10.2, zr: -6.4, y: PAR, yr: 20.3, h0: 3.4, front: 'glass', back: m.rust, ends: 'glass', gable: m.rust, pitch: 0.9, rows: 2 });
    ridgeRoof(g, m, { x0: 1.6, x1: nx(67.4), z0: -1.8, z1: -12.5, zr: -7, y: PAR, yr: 20.0, h0: 4, h1: 4, front: m.rust, back: m.rust, pitch: 1.2, rows: 2 });
  });
  on(g, S, () => {
    ridgeRoof(g, m, { x0: 11.5, x1: 68.5, z0: -1.6, z1: -10.0, zr: -5.4, y: PAR, yr: 20.3, h1: 3.4, front: m.rust, back: 'glass', ends: 'glass', gable: m.rust, pitch: 0.9, rows: 2 });
    ridgeRoof(g, m, { x0: 69.6, x1: S.L - 1.6, z0: -1.3, z1: -12.5, zr: -7, y: PAR, yr: 20.0, h0: 4, h1: 4, front: m.rust, back: m.rust, pitch: 1.2, rows: 2 });
  });
  // the hall along the courtyard
  on(g, side(BACK[2], BACK[3]), () => {
    ridgeRoof(g, m, { x0: 0.5, x1: 46.5, z0: -1.6, z1: -12.9, zr: -7.6, y: PAR, yr: 20.6, front: k.M.roof('#6C7274'), back: k.M.roof('#6C7274'), gable: m.wall });
  });

  // the middle: a wide low roof with five glass lanterns lying across it, the cross wing, the hall between the wells
  const lx = 0.6, eave = INNER_Y + 0.05;
  ridgeRoof(g.push().rotY(90), m, { x0: 11.7, x1: 46.6, z0: -16.4, z1: 17.6, zr: lx, y: eave, yr: 16.9, front: m.roof, back: m.roof, gable: m.wall });
  g.pop();
  ridgeRoof(g, m, { x0: -24, x1: 27, z0: -46, z1: -58.6, zr: -52.4, y: eave, yr: 16.9, h0: 6, h1: 6, front: m.roof, back: m.roof });
  g.push().mat(m.wall);
  const bx = { x: -0.2, z: -64.6, w: 17.6, d: 12.4 };
  g.box({ x: bx.x, y: eave, z: bx.z, w: bx.w, d: bx.d, h: 1.9, open: 'bt' });
  ridgeRoof(g, m, { x0: bx.x - bx.w / 2, x1: bx.x + bx.w / 2, z0: bx.z + bx.d / 2, z1: bx.z - bx.d / 2, zr: bx.z, y: eave + 1.9, yr: 18.3, h0: 2.5, h1: 2.5, front: 'glass', back: 'glass', pitch: 1.1, rows: 2 });
  if (!g.far) {
    for (let i = 0; i < 5; i++) {
      const z = -24.6 - i * 4.75;
      for (const s of [-1, 1]) {
        // each lantern bends over the ridge of the roof under it
        const xa = lx, xb = lx + s * 10.6, ya = 16.95, yb = 16.95 - 10.6 * 0.135, hw = 1.65, up = 1.15;
        const p = (x, y, dz, h) => [x, y + h, z + dz];
        const front = [p(xa, ya, hw, 0), p(xb, yb, hw, 0), p(xb, yb, 0, up), p(xa, ya, 0, up)];
        const back = [p(xb, yb, -hw, 0), p(xa, ya, -hw, 0), p(xa, ya, 0, up), p(xb, yb, 0, up)];
        const turn = (q) => (s > 0 ? q : [q[1], q[0], q[3], q[2]]);
        glazing(g, m, ...turn(front), { pitch: 0.95, rows: 1 });
        glazing(g, m, ...turn(back), { pitch: 0.95, rows: 1 });
        g.mat(m.trim);
        const end = [p(xb, yb, hw, 0), p(xb, yb, -hw, 0), p(xb, yb, 0, up)];
        g.face(s > 0 ? end : [end[1], end[0], end[2]]);
        g.mat(m.hip);
        g.tube({ path: [p(xa, ya, 0, up + 0.03), p(xb, yb, 0, up + 0.03)], r: 0.12, segments: 4 });
      }
    }
  }
  g.pop();
}

/** The low passage to Rossi's side wing of the Mikhailovsky Palace, and the annexe behind the gate on the street. */
function link(g, k, m) {
  const h = 8.0;
  g.push();
  const wall = (poly, y1, skip) => {
    for (let i = 0; i < poly.length; i++) {
      if (skip.includes(i)) continue;
      const sd = side(poly[i], poly[(i + 1) % poly.length]);
      on(g, sd, () => {
        const n = Math.floor(sd.L / 4), wins = [];
        for (let j = 0; j < n; j++) wins.push([(sd.L * (j + 0.5)) / n, 1.5, 1.4, 2.3], [(sd.L * (j + 0.5)) / n, 5.0, 1.4, 1.9]);
        const use = y1 > 7 ? wins : wins.filter((w) => w[1] < 4);
        g.mat(m.wall);
        if (g.near) g.wallOpenings({ x0: 0, y0: 0.7, w: sd.L, h: y1 - 0.7, holes: use.map(([x, y, w, hh]) => ({ x, y, w, h: hh })) });
        else g.quad([0, 0.7, 0], [sd.L, 0.7, 0], [sd.L, y1, 0], [0, y1, 0]);
        for (const [x, y, w, hh] of use) {
          if (g.far) galleryWindow(g, m, x, y, 0, { w, h: hh });
          else g.mat(m.wall).window({ x, y, z: 0, w, h: hh, reveal: 0.2, bars: [2, 3], frameMat: m.trim, glassMat: m.pane, surround: { type: 'band', w: 0.16, proj: 0.05 }, trimMat: m.trim, lit: 0.25 });
        }
        g.mat(m.granitePlain).box({ x: sd.L / 2, y: 0, z: 0.03, w: sd.L + 0.06, d: 0.06, h: 0.7, open: 'kb' });
        g.mat(m.trim);
        g.sweep({ path: [[0, 0], [sd.L, 0]], y: y1 - 0.4, profile: g.near ? [[0, 0], [0.05, 0.08], [0.12, 0.16], [0.3, 0.22], [0.34, 0.36], [0, 0.4]] : [[0, 0], [0.32, 0.22], [0.32, 0.36], [0, 0.4]] });
      });
    }
  };
  // kit order: left to right seen from outside
  const L = [LINK[2], LINK[1], LINK[0], LINK[3]].map((p) => p);
  wall(L, h, [1, 3]);
  const [a, b, c, d] = L; // courtyard side a→b, garden side c→d
  const r0 = [(a[0] + d[0]) / 2, h + 1.1, (a[1] + d[1]) / 2], r1 = [(b[0] + c[0]) / 2, h + 1.1, (b[1] + c[1]) / 2];
  g.mat(m.roof);
  g.quad([a[0], h, a[1]], [b[0], h, b[1]], r1, r0);
  g.quad([c[0], h, c[1]], [d[0], h, d[1]], r0, r1);
  g.mat(m.wall).face([[b[0], h, b[1]], [c[0], h, c[1]], r1]);
  g.mat(m.wall).quad([b[0], 0, b[1]], [c[0], 0, c[1]], [c[0], h, c[1]], [b[0], h, b[1]]);
  // the annexe: low, a glass lean-to on top
  const A = [ANNEXE[1], ANNEXE[2], ANNEXE[3], ANNEXE[0]];
  wall(A, 6.2, [3]);
  const y0 = 6.2, y1 = 8.4;
  glazing(g, m, [A[1][0], y0, A[1][1]], [A[2][0], y0, A[2][1]], [A[3][0], y1, A[3][1]], [A[0][0], y1, A[0][1]], { pitch: 1.1, rows: 2 });
  g.mat(m.wall);
  g.face([[A[0][0], y0, A[0][1]], [A[1][0], y0, A[1][1]], [A[0][0], y1, A[0][1]]]);
  g.face([[A[2][0], y0, A[2][1]], [A[3][0], y0, A[3][1]], [A[3][0], y1, A[3][1]]]);
  g.pop();
}

/** Rainwater pipes, the line of floodlights on the cornice. */
function services(g, k, m) {
  if (g.far) return;
  const L = W.L;
  on(g, W, () => {
    for (const s of [14.29, 31.45, L - 31.45, L - 14.29]) pipe(g, m, s, 0, ENT + 2.32, FACE + 1.08, COL_Z + D / 2 + 0.16, 0.42);
    for (const s of [14.75, 30.6, L - 30.6, L - 14.75]) pipe(g, m, s, ENT_TOP + 0.05, BAND + 0.12, 0.52, 0.14, 0);
  });
  on(g, S, () => {
    for (const t of [24.9, 38.4, 56.4, 69.8]) {
      pipe(g, m, t, 0, ENT + 2.32, 1.08, 0.24, 0);
      pipe(g, m, t + 0.6, ENT_TOP + 0.05, BAND + 0.12, 0.02, BACKSET + 0.14, 0);
    }
  });
  on(g, N, () => {
    for (const t of [11.55, 24.4, 37.3, N.L - 24.4, N.L - 11.55]) {
      pipe(g, m, nx(t), 0, ENT + 2.32, 1.08, 0.24, 0);
      pipe(g, m, nx(t) - (t < 40 ? 0.95 : -0.95), ENT_TOP + 0.05, BAND + 0.12, 0.02, BACKSET + 0.14, 0);
    }
  });
  if (!g.near) return;
  // linear floodlights on brackets along the edge of the cornice, washing the attic
  g.push();
  const lamp = g.part((p) => {
    p.mat(m.lampBox).box({ w: 1.35, h: 0.1, d: 0.14, y: 0.1 });
    for (const x of [-0.45, 0.45]) p.box({ x, w: 0.08, d: 0.08, h: 0.1, open: 'tb' });
  });
  SIDES.forEach((sd, i) => on(g, sd, () => {
    for (const [x0, x1, off] of ENTAB[i]) {
      const n = Math.floor((x1 - x0) / 1.75);
      for (let j = 0; j < n; j++) g.put(lamp, x0 + ((x1 - x0) * (j + 0.5)) / n, ENT + 2.29, off + 0.8);
    }
  }));
  g.pop();
}

/** @param {*} k the kit @param {*} env level and options @returns {*} Geo */
export function build(k, env) {
  const g = k.geo(env);
  const m = mats(k);
  mouldings(g, k, m);
  fronts(g, k, m);
  attic(g, k, m);
  parapet(g, k, m);
  courts(g, k, m);
  roofs(g, k, m);
  link(g, k, m);
  services(g, k, m);
  return g;
}

/** The mapped walls, the granite that steps out under the columns, and roofs to stand on. */
export function collision(c) {
  const r = part(PLINTH, [1, 0], [2, S.L]);
  for (let i = 0; i + 1 < r.length; i++) c.wall(r[i], r[i + 1], 0, TOP);
  const g = part(PLINTH, [0, 0], [0, N.L]);
  for (let i = 0; i + 1 < g.length; i++) c.wall(g[i], g[i + 1], 0, TOP);
  for (let i = 2; i < OUTLINE.length - 1; i++) {
    const low = i >= 3 && i <= 5 ? 6.2 : i >= 7 && i <= 9 ? 8 : TOP;
    c.wall(OUTLINE[i], OUTLINE[i + 1], 0, low);
  }
  c.wall(ANNEXE[1], ANNEXE[0], 6.2, TOP);
  c.wall(LINK[2], LINK[3], 8, TOP);
  for (const w of WELLS) c.ring(w, 0, INNER_Y);
  c.floor([NW, SW, ...BACK], PAR, [INNER]);
  c.floor(INNER, INNER_Y, WELLS);
  c.floor(LINK, 8.4);
  c.floor(ANNEXE, 6.6);
}
