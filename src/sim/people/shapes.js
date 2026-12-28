/**
 * The heads and the hair of the people one meets, as one table of numbers (a float texture in render.js): a row per head or per hair style, a column per
 * corner, `x y z` in metres in the frame of the head bone (model.js: x right, y up, z back) and `w` the normal and the shade packed into one number.
 * The vertex shader takes a corner of the head from the row of the person's face, and a corner of the hair from the row of the style, so forty-eight
 * faces and twenty heads of hair cost two short lists of triangles, one fetch per corner and nothing that is drawn hidden.
 *
 * - faces: the fourteen heads of heads.js (our own net, scripts/people/) and blends of two of them;
 * - hair: a cap from the crown to the hairline, a curtain round the back and the sides (long hair, a bob) and a tail (a ponytail, a bun); a style that
 *   has no curtain or tail folds it away inside the skull. Every style has a second row for under a hat: flat on the skull.
 *
 * `FACES` and the hair lists are also what look.js chooses from. Pure functions, no three.js.
 */
import { HEADS } from './heads.js';

const id = (name) => HEADS.people.findIndex((p) => p.id === name);
/** Whose head: one person, or a blend `[a, b, share of b]`; sex, age and look are those of the first. */
const LIST = [
  'nina', 'vera', 'aigul', ['nina', 'vera', 0.5], ['vera', 'lamara', 0.35], ['nina', 'aigul', 0.4], ['vera', 'olga', 0.4], ['aigul', 'vera', 0.25],
  'olga', 'lamara', ['olga', 'nina', 0.4], ['olga', 'vera', 0.22], ['olga', 'baba', 0.4], ['lamara', 'olga', 0.5], ['olga', 'aigul', 0.45], ['lamara', 'baba', 0.3],
  'baba', ['baba', 'olga', 0.35], ['baba', 'lamara', 0.35], ['baba', 'vera', 0.3], ['baba', 'aigul', 0.4],
  'ilya', 'timur', ['ilya', 'anton', 0.4], ['ilya', 'pavel', 0.35], ['ilya', 'ruslan', 0.35], ['timur', 'ilya', 0.4], ['ilya', 'nina', 0.25], ['ilya', 'timur', 0.25],
  'anton', 'pavel', 'ruslan', ['anton', 'pavel', 0.5], ['anton', 'ruslan', 0.35], ['anton', 'ded', 0.35], ['pavel', 'timur', 0.35], ['ruslan', 'anton', 0.45], ['pavel', 'ilya', 0.4],
  'ded', ['ded', 'anton', 0.4], ['ded', 'pavel', 0.45], ['ded', 'ruslan', 0.35], ['ded', 'timur', 0.35],
  'masha', ['masha', 'nina', 0.3], ['masha', 'aigul', 0.3], 'kolya', ['kolya', 'ilya', 0.25], ['kolya', 'timur', 0.3],
].map((q) => (typeof q === 'string' ? [id(q), id(q), 0] : [id(q[0]), id(q[1]), q[2]]));

/** @type {{sex: number, age: string, kin: string}[]} the faces, in the order of the table's rows */
export const FACES = LIST.map(([a]) => ({ sex: HEADS.people[a].sex, age: HEADS.people[a].age, kin: HEADS.people[a].kin }));
/** The faces of a sex, an age (`y m o c`) and a look (`e c a`, any when left out). */
export const facesOf = (sex, age, kin) => FACES.map((f, i) => (f.sex === sex && f.age === age && (!kin || f.kin === kin) ? i : -1)).filter((i) => i >= 0);

/**
 * Hair styles, in the order of the rows. `cap` thickness in millimetres at the front, the top, the sides, the back; `full` 0..1 how much of it is left at
 * the hairline (0 cut short there, 1 it hangs over); `rec` how far the hairline has gone back; `bangs` the height of a fringe over the eyes; `bald` a crown
 * without hair; `part` a parting, in the middle or at the side; `curtain` what hangs below the crown: its end, half-widths, how far it turns in.
 */
const STYLES = [
  { id: 'crew', cap: [6, 8, 3.4, 4.5], rec: 2 },
  { id: 'side', cap: [15, 16, 6.5, 7.5], rec: 2, part: 1, up: 1, full: 0.15 },
  { id: 'tousled', cap: [19, 21, 11, 12], wave: 0.3, full: 0.4 },
  { id: 'fringe', cap: [10, 15, 8, 9], bangs: 42, sweep: 8, rag: 4, full: 0.2 },
  { id: 'receding', cap: [6, 8, 7, 8], rec: 13 },
  { id: 'rim', cap: [-5, -5, 7, 8], bald: 1 },
  { id: 'curly', cap: [20, 24, 14, 16], wave: 0.36, full: 0.5 },
  { id: 'pixie', cap: [12, 17, 9, 12], rec: -2, bangs: 44, sweep: -13, rag: 3.5, part: 1, wave: 0.14, full: 0.45 },
  { id: 'perm', cap: [21, 25, 21, 21], rec: -3, wave: 0.28, full: 0.85 },
  { id: 'bob', cap: [11, 15, 14, 15], rec: -4, bangs: 27, curtain: { end: -88, side: 87, back: 96, in: 10, slant: 6 } },
  { id: 'bobpart', cap: [9, 14, 14, 15], rec: -3, part: 1, curtain: { end: -96, side: 87, back: 95, in: 5, slant: 20 } },
  { id: 'long', cap: [7, 11, 12, 13], rec: -3, part: 0, curtain: { end: -262, side: 84, back: 95, front: 1, hem: 5 } },
  { id: 'wavy', cap: [11, 16, 15, 16], rec: -3, part: 1, wave: 0.1, curtain: { end: -236, side: 90, back: 101, front: 1, wave: 5, hem: 6 } },
  { id: 'longbangs', cap: [10, 13, 12, 14], rec: -3, bangs: 29, curtain: { end: -276, side: 84, back: 96, hem: 4 } },
  { id: 'pony', cap: [6, 8, 5, 6], rec: -2, tail: [[62, -92, 15], [66, -120, 22], [30, -146, 26], [-40, -150, 25], [-110, -140, 19], [-170, -132, 6]] },
  { id: 'lowpony', cap: [9, 11, 9, 8], rec: -2, bangs: 47, sweep: 12, rag: 2, part: 1, full: 0.2, tail: [[-22, -88, 14], [-34, -106, 19], [-80, -118, 22], [-140, -122, 20], [-196, -124, 15], [-236, -124, 5]] },
  { id: 'bun', cap: [6, 8, 5, 6], rec: -2, tail: [[82, -66, 12], [96, -72, 27], [106, -84, 35], [104, -100, 35], [92, -112, 26], [84, -118, 6]] },
  { id: 'lowbun', cap: [9, 10, 9, 8], rec: -3, part: 0, full: 0.15, tail: [[-2, -86, 12], [-8, -94, 26], [-16, -104, 33], [-26, -112, 33], [-36, -114, 24], [-42, -112, 6]] },
  { id: 'curls', cap: [24, 29, 29, 29], rec: -2, wave: 0.24, part: 1, full: 0.6, curtain: { end: -146, side: 101, back: 112, wave: 8, in: 8, hem: 5 } },
  { id: 'fade', cap: [13, 13, 2.6, 2.8], up: 1, full: 0.1 },
];
/** How far the loose strands of a style stand off it, millimetres a layer (near.js HAIR_LAYERS): a crop hardly, a head of curls a finger. */
/** How many times further the forehead of the middle level keeps below a fringe: its hair has half the corners and cuts deeper into the round. */
export const UNDER_MID = 4.5;
/**
 * How far the skull keeps below the hair that lies on it (render.js, the twin): a share of its distance from the middle of the head, from the height
 * where the hair begins to lie on the forehead (50 mm over the eyes, or round the lower edge of a fringe) upwards, not behind the ears, not on a bald head.
 * @param {number} y @param {number} z metres from the middle of the head (0.183 up, 0.008 forward) @param {number} rec @param {number} bangs LINE_COL x, w
 * @param {0|1} [lod]
 */
export function underHair(y, z, rec, bangs, lod = 0) {
  const low = bangs > 0.5 ? 0.001 * bangs - 0.006 : 0.05, span = bangs > 0.5 ? 0.012 : 0.02;
  return 0.035 * (lod > 0 && bangs > 0.5 ? UNDER_MID : 1) * ramp(low, low + span, y) * (1 - ramp(-0.05, -0.01, z)) * (1 - ramp(4, 10, rec));
}
export const looseOf = (st) => st.loose ?? Math.min(6, Math.max(1.2, 0.24 * st.cap[1]));
/** Names of the styles in the order of the rows. */
export const HAIR = STYLES.map((s) => s.id);
export const HAIR_ROW = LIST.length;
/** Styles by how the hair is worn (look.js picks one of a list). */
const of = (...n) => n.map((s) => HAIR.indexOf(s));
export const HAIR_OF = {
  man: of('crew', 'side', 'tousled', 'fringe', 'side', 'receding', 'curly', 'fade'),
  oldMan: of('receding', 'side', 'crew', 'receding'),
  boy: of('fringe', 'tousled', 'crew', 'fade'),
  bald: of('rim'),
  short: of('bob', 'bobpart', 'pixie', 'bobpart', 'curls', 'bob'),
  oldShort: of('perm', 'pixie', 'perm', 'bobpart'),
  long: of('long', 'wavy', 'longbangs', 'wavy', 'long'),
  pony: of('pony', 'lowpony', 'pony'),
  bun: of('bun', 'lowbun', 'lowbun'),
};

/** Corners of the hair: the cap (closed round), the curtain (open), the tail (closed round). */
export const CAP = { cols: 24, rows: 13 };
export const CURTAIN = { cols: 19, rows: 7 };
export const TAIL = { cols: 8, rows: 8 };
/** The cap's columns by the angle round the whorl from the face: close where the hairline turns (temple, sideburn, ear). */
const COLS = [0, 18, 35, 48, 58, 68, 75, 83, 100, 114, 130, 153, 180];
const colDeg = (j) => (j <= 12 ? COLS[j] : 360 - COLS[24 - j]);
/** The curtain grows out of the cap: its columns 1..17 are the cap's columns 4..20, its first row lies on the cap's row `SEAM`; columns 0 and 18 turn in. */
const SEAM = 8;
const HANG = 4;
const TAIL0 = CAP.cols * CAP.rows + CURTAIN.cols * CURTAIN.rows;
export const HAIR_CORNERS = TAIL0 + TAIL.cols * TAIL.rows;
export const TABLE_W = 512;
export const TABLE_H = HAIR_ROW + STYLES.length * 2;
/** Column of the head's own sizes: how much wider, higher and deeper than the master's. */
export const SIZE_COL = HEADS.corners;
/**
 * Column of a style's hairline, painted on the skin (paint.js): how far it has gone back (mm; 100 and more: a bald crown), 1 when hair lies over the ears,
 * how far its loose strands stand off (mm a layer; none under a hat), and how low a fringe hangs (mm over the eyes, 0 none): the forehead keeps below it.
 */
export const LINE_COL = TABLE_W - 1;

const bytes = (s) => { const b = atob(s), a = new Uint8Array(b.length); for (let i = 0; i < a.length; i++) a[i] = b.charCodeAt(i); return a; };
const i16 = (s) => new Int16Array(bytes(s).buffer);
const TAU = Math.PI * 2;
const ramp = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
/** Millimetres of the head's net (x to the figure's left, y from the eyes, z forward) to the frame of the head bone. */
export const toBone = (x, y, z) => [-x / 1000, 0.183 + y / 1000, -z / 1000 - 0.008];

/** Normal and shade in one number below 2^24: two octahedral bytes and a byte. */
export function packNormal(x, y, z, shade) {
  const l = Math.abs(x) + Math.abs(y) + Math.abs(z) || 1;
  let a = x / l;
  let b = y / l;
  if (z < 0) {
    const t = (1 - Math.abs(b)) * (a >= 0 ? 1 : -1);
    b = (1 - Math.abs(a)) * (b >= 0 ? 1 : -1);
    a = t;
  }
  const q = (v) => Math.max(0, Math.min(255, Math.round((v * 0.5 + 0.5) * 255)));
  return q(a) * 65536 + q(b) * 256 + Math.max(0, Math.min(255, Math.round(shade * 255)));
}

/** How far a corner half-way between two of the net is drawn onto the round of the two (0.5 lies on a sphere through both). */
export const ROUND = 0.55;
/**
 * A corner half-way between two corners of the head's net, on the round of the two (after Boubekeur and Alexa, Phong tessellation): drawn towards the
 * planes that touch the head at both; not over a fold (a lid, the lips, the wing of the nose), where the two look different ways. The twin of render.js
 * `pedRound`.
 * @param {number[]} a @param {number[]} na unit normal @param {number[]} b @param {number[]} nb
 * @returns {{p: number[], n: number[]}}
 */
export function roundOf(a, na, b, nb) {
  const m = [0, 1, 2].map((q) => (a[q] + b[q]) / 2), dot = (u, v) => u[0] * v[0] + u[1] * v[1] + u[2] * v[2];
  const k = ROUND * ramp(0.3, 0.8, dot(na, nb)), da = dot([a[0] - m[0], a[1] - m[1], a[2] - m[2]], na), db = dot([b[0] - m[0], b[1] - m[1], b[2] - m[2]], nb);
  const s = [na[0] + nb[0], na[1] + nb[1], na[2] + nb[2]], l = Math.max(Math.hypot(s[0], s[1], s[2]), 1e-4);
  return { p: m.map((v, q) => v + 0.5 * k * (da * na[q] + db * nb[q])), n: s.map((v) => v / l) };
}

let net = null;
/** The triangles of the two levels and the master's corners (the head the paint of the face is written on), in the bone's frame. */
export function headNet() {
  if (net) return net;
  const p = i16(HEADS.master.p);
  const master = new Float32Array(p.length);
  for (let i = 0; i < p.length; i += 3) master.set(toBone(p[i] / 100, p[i + 1] / 100, p[i + 2] / 100), i);
  net = { corners: HEADS.corners, midCorners: HEADS.midCorners, near: new Uint16Array(bytes(HEADS.near).buffer), mid: new Uint16Array(bytes(HEADS.mid).buffer), master };
  return net;
}

/** Distance from inside the skull to the skin along a direction (the master's net without its ears). */
function skull() {
  const N = headNet();
  const p = i16(HEADS.master.p);
  const P = Float32Array.from(p, (v) => v / 100);
  // the ears are nets of their own: leave out what hangs together with a corner far out at the side
  const near = N.near;
  const seen = new Int32Array(N.corners).fill(-1);
  const find = (i) => { while (seen[i] >= 0 && seen[i] !== i) i = seen[i]; return i; };
  for (let i = 0; i < seen.length; i++) seen[i] = i;
  for (let t = 0; t < near.length; t += 3) { const a = find(near[t]); seen[find(near[t + 1])] = a; seen[find(near[t + 2])] = a; }
  const size = new Map();
  for (let i = 0; i < seen.length; i++) { const r = find(i); size.set(r, (size.get(r) || 0) + 1); }
  const main = [...size].sort((a, b) => b[1] - a[1])[0][0];
  const tri = [];
  for (let t = 0; t < near.length; t += 3) if (find(near[t]) === main) tri.push(near[t] * 3, near[t + 1] * 3, near[t + 2] * 3);
  return (o, d) => {
    let best = 0;
    for (let t = 0; t < tri.length; t += 3) {
      const a = tri[t], b = tri[t + 1], c = tri[t + 2];
      const ax = P[b] - P[a], ay = P[b + 1] - P[a + 1], az = P[b + 2] - P[a + 2], bx = P[c] - P[a], by = P[c + 1] - P[a + 1], bz = P[c + 2] - P[a + 2];
      const px = d[1] * bz - d[2] * by, py = d[2] * bx - d[0] * bz, pz = d[0] * by - d[1] * bx, det = ax * px + ay * py + az * pz;
      if (Math.abs(det) < 1e-9) continue;
      const tx = o[0] - P[a], ty = o[1] - P[a + 1], tz = o[2] - P[a + 2], u = (tx * px + ty * py + tz * pz) / det;
      if (u < -1e-4 || u > 1.0001) continue;
      const qx = ty * az - tz * ay, qy = tz * ax - tx * az, qz = tx * ay - ty * ax, v = (d[0] * qx + d[1] * qy + d[2] * qz) / det;
      if (v < -1e-4 || u + v > 1.0001) continue;
      const h = (bx * qx + by * qy + bz * qz) / det;
      if (h > 0 && h > best) best = h;
    }
    return best || 90;
  };
}

/**
 * The hairline: the height (mm over the eyes) at which hair begins, by how far to the side (`ax`) and forward (`z`) one is: the forehead, back at the
 * temple, down before the ear, round it, down behind it and across the nape. paint.js draws the same line on the skin, so the hair starts in the skin and
 * the edge of the cap, which is coarser, is lost in it.
 * @param {number} ax @param {number} z @param {number} rec how far it has gone back over the forehead (below 0: a woman's or a child's, without sideburns)
 * @param {number} [burn] where the sideburn ends
 */
export function hairline(ax, z, rec, burn = rec < 0 ? 5 : -14) {
  const to = (a, b, t) => a + (b - a) * t;
  let y = 65 + rec * (0.45 + 0.55 * ramp(12, 42, ax));
  y = to(y, 27, ramp(66, 40, z));
  y = to(y, burn, ramp(37, 21, z));
  y = to(y, 31, ramp(9, 3, z));
  y = to(y, 6, ramp(-17, -30, z)); // (close round the back of the ear)
  y = to(y, -40, ramp(-27, -37, z));
  return to(y, -63, ramp(-42, -54, z) * ramp(62, 38, ax));
}
/** Soft clumps: a smooth, repeatable unevenness round and down the hair. */
const clump = (a, b, k) => Math.sin(a * 5 + k) * 0.35 + Math.sin(a * 9 - b * 7 + k * 2.3) * 0.4 + Math.sin(a * 3 + b * 11 + k * 1.7) * 0.25;

const CENTRE = [0, 20, -12];
const TILT = 0.36; // the whorl lies behind the top of the head
/** How far down to the hairline the rows of the cap lie, and how much of the thickness they have: cut short at the edge, or hanging over it. */
const DOWN = [0, 0.08, 0.16, 0.26, 0.36, 0.47, 0.58, 0.68, 0.78, 0.9, 0.97, 1.01, 1.06];
const SHORT = [1, 1, 1, 1, 1, 1, 1, 0.98, 0.94, 0.66, 0.3, -0.03, -0.5];
const FULL = [1, 1, 1, 1, 1, 1, 1, 1, 1, 0.97, 0.86, 0.45, -0.4];
/** The same for a head whose hair hangs: down to the seam with the curtain, then in under it. */
const DOWN_HANG = [0, 0.09, 0.18, 0.3, 0.42, 0.565, 0.71, 0.86, 1];

/** Places of one style's corners, millimetres; `hat` presses it flat. */
function hairOf(st, k, hat, reach) {
  const out = new Float32Array(HAIR_CORNERS * 3);
  const put = (i, p) => out.set(p, i * 3);
  const ct = Math.cos(TILT), sn = Math.sin(TILT);
  const [tf, tt, ts, tb] = hat ? st.cap.map((v) => Math.min(v, 4)) : st.cap;
  const wave = hat ? 0 : st.wave || 0, full = hat ? 0 : st.full || 0, rec = st.rec || 0, cu = st.curtain;
  const { cols, rows } = CAP, seam = [];
  for (let j = 0; j < cols; j++) {
    const deg = colDeg(j), ph = (deg * Math.PI) / 180, ad = Math.min(deg, 360 - deg);
    const fr = ramp(75, 20, ad), bk = ramp(100, 150, ad), sd = Math.max(0, 1 - fr - bk);
    const dir = (th) => { const a = Math.sin(th) * Math.sin(ph), b = Math.cos(th), c = Math.sin(th) * Math.cos(ph); return [a, b * ct + c * sn, c * ct - b * sn]; };
    const at = (d, t) => { const R = reach(CENTRE, d) + t; return [CENTRE[0] + d[0] * R, CENTRE[1] + d[1] * R, CENTRE[2] + d[2] * R]; };
    // walk down the skull from the whorl to the hairline, or to where the hair leaves the head and hangs
    const hangs = !!cu && ad > 57;
    let end = 0.5;
    for (; end < 2.6; end += 0.0125) { const p = at(dir(end), 0); if (p[1] < (hangs ? 40 : hairline(Math.abs(p[0]), p[2], rec, 25) + 6 * (1 - full) + 15 * ramp(-44, -58, p[2]))) break; }
    const fringe = !hat && st.bangs ? (cu ? 1 : ramp(56, 40, ad)) : 0;
    let y4 = 0;
    for (let r = 0; r < rows; r++) {
      const under = hangs && r > SEAM, s = hangs ? DOWN_HANG[Math.min(r, SEAM)] : DOWN[r], th = end * s + (under ? 0.09 * (r - SEAM) : 0), d = dir(th);
      const top = ramp(0.75, 0.2, s);
      let t = tt * top + (1 - top) * (tf * fr + ts * sd + tb * bk);
      t *= 1 + wave * clump(ph, s * 3, k) * ramp(0.05, 0.4, s) * (hangs ? 1 - 0.7 * ramp(0.5, 1, s) : 1);
      if (!hat && st.part !== undefined) { // the parting: a shallow furrow from the forehead to the whorl, the hair lifted beside it
        const px = st.part ? 24 : 0, x = d[0] * 95 - px * (k % 2 ? 1 : -1);
        if (d[2] > -0.35) t += 2.5 * Math.exp(-(((Math.abs(x) - 13) / 9) ** 2)) * ramp(0.05, 0.3, s) - (t - 1.5) * 0.85 * Math.exp(-((x / 4.5) ** 2)) * ramp(-0.35, 0.1, d[2]);
      }
      if (!hat && st.up) t += 5 * fr * ramp(0.35, 0.8, s) * ramp(1.01, 0.85, s);
      if (st.bald) { const y = at(d, 0)[1]; t = tf + (ts * sd + tb * (1 - sd) - tf) * ramp(47, 18, y); }
      const f = Math.min(1, full + 0.35 * (st.up ? fr : 0)), keep = under ? [0.55, 0.1, -0.3, -0.4][r - SEAM - 1] : hangs ? 1 : SHORT[r] + (FULL[r] - SHORT[r]) * f;
      t = keep >= 0 ? t * keep : keep * 10;
      if (hat) { const y = at(d, 0)[1]; t = Math.min(t, y > 52 ? -5 : y > 22 && ad > 100 ? 0.5 : t); } // (under the hat: nothing to push through it, the scalp is painted anyway)
      const p = at(d, t);
      if (under && ad < 60) { // (the temple: the forehead's hair runs on to the front edge of what hangs, without a gap)
        const q = [0.3, 0.7, 1, 1][r - SEAM - 1], e = seam[j], tuck = [0.985, 0.965, 0.945, 0.92][r - SEAM - 1];
        put(r * cols + j, [e[0] * tuck, e[1] + ((st.bangs || 34) - e[1]) * q, e[2] - q]);
        continue;
      }
      if (r === SEAM) y4 = p[1];
      if (fringe > 0 && r > SEAM && !hangs) {
        // a fringe hangs over the forehead, free of it, to one height; its last row turns in to the skin
        const q = [0.36, 0.72, 1, 0.9][r - SEAM - 1], lip = r === rows - 1, y = y4 + (st.bangs + 0.4 * (st.rag || 0) * [0.8, -1, 0.2, -0.5, 1, -0.7, 0.5, -0.2][(j + k) % 8] + 1.5 * Math.sin(ph * 3 + k) + (st.sweep || 0) * Math.sin(ph) - y4) * q, a = Math.atan2(p[0], p[2] + 12), h = [Math.sin(a), 0, Math.cos(a)];
        const R = reach([0, Math.min(y, 95), -12], h) + (lip ? (st.rag ? 1 : -1) : (st.rag ? 5.5 : 3.5) + 5 * (1 - q)), w = fringe;
        p[0] += (h[0] * R - p[0]) * w; p[1] += (y - p[1]) * w; p[2] += (-12 + h[2] * R - p[2]) * w;
      }
      put(r * cols + j, p);
      if (hangs && r === SEAM) seam[j] = p;
    }
  }
  const c0 = cols * rows, last = CURTAIN.rows - 1;
  for (let i = 0; i < CURTAIN.cols; i++) {
    const roll = i === 0 ? 1 : i === CURTAIN.cols - 1 ? -1 : 0, j = HANG + Math.min(CURTAIN.cols - 2, Math.max(1, i)) - 1;
    const deg = colDeg(j), ph = (deg * Math.PI) / 180, ad = Math.min(deg, 360 - deg);
    for (let r = 0; r < CURTAIN.rows; r++) {
      const n = c0 + r * CURTAIN.cols + i;
      if (!cu) { put(n, CENTRE); continue; }
      const p0 = seam[j], sg = Math.sign(p0[0]) || 1, side = Math.min(1, Math.abs(Math.sin(ph)) * 3), q = Math.min(1, r / (last - 1)), lip = r === last;
      const end = cu.end + (cu.hem || 1.5) * Math.sin(ph * 2 + k * 1.3) - (cu.front ? 14 * ramp(120, 180, ad) : 0) - (cu.slant || 0) * ramp(150, 62, ad), y = p0[1] + (end - p0[1]) * q;
      // the way the hair hangs: over the ears, in to the neck, out over the shoulders
      const neck = ramp(-50, -120, y) * ramp(-215, -165, y), low = ramp(-165, -235, y), wv = (cu.wave || 0) * (hat ? 0.6 : 1) * ramp(0, 0.35, q) * clump(ph, y / 26, k);
      const flat = (v, w) => (hat ? w + (v - w) * 0.4 : v); // (a hat presses the curls flat)
      let rs = flat(cu.side, 84) - 7 * neck + 10 * low + wv, rb = flat(cu.back, 95) - 10 * neck + 22 * low + wv;
      if (hat) { rs -= 5 * ramp(-10, 30, y); rb -= 9 * ramp(-25, 25, y); }
      if (cu.in && q > 0.5) { const w = ((q - 0.5) / 0.5) ** 2; rs -= cu.in * w; rb -= cu.in * w; }
      const cz = -14 + 6 * ramp(-60, -200, y), a = Math.atan2(p0[0], p0[2] - cz), c = Math.cos(a), f = ramp(92, 58, ad);
      let x = Math.sin(a) * rs, z = cz + c * (c > 0 ? rs * 0.98 : rb);
      // beside the cheek the front edge falls along the jaw, not round the face, and is rolled in to it
      x += (sg * (75 - 5 * ramp(-20, -75, y) * (1 - low) + (cu.front ? 10 * low - 11 * neck : cu.in ? -0.4 * cu.in * q * q : 0) + wv) - x) * f; z += (p0[2] - 3 + (cu.front ? 12 : 3) * ramp(-40, -160, y) - z) * f;
      // it leaves the cap where the cap ends, in the same direction
      const w = ramp(0, 0.45, q);
      x = p0[0] + (x - p0[0]) * w; z = p0[2] + (z - p0[2]) * w;
      if (lip) { x *= 0.84; z = cz + (z - cz) * 0.84; }
      if (roll) { x -= sg * (9 + 7 * ramp(20, -60, y)); z -= 4; }
      void side;
      put(n, [x, lip ? y + 5 : y, z]);
    }
  }
  let tail = st.tail;
  if (hat && tail && tail[0][0] > 40) tail = st.id === 'bun' ? STYLES[HAIR.indexOf('lowbun')].tail : STYLES[HAIR.indexOf('lowpony')].tail;
  for (let r = 0; r < TAIL.rows; r++) {
    for (let j = 0; j < TAIL.cols; j++) {
      const i = TAIL0 + r * TAIL.cols + j;
      if (!tail) { put(i, [0, 20, -12]); continue; }
      const f = (r / (TAIL.rows - 1)) * (tail.length - 1), m = Math.min(tail.length - 2, Math.floor(f)), w = f - m;
      const at = (q) => tail[m][q] + (tail[m + 1][q] - tail[m][q]) * w;
      const y = at(0), z = at(1), dy = tail[m + 1][0] - tail[m][0], dz = tail[m + 1][1] - tail[m][1], l = Math.hypot(dy, dz) || 1;
      const a = (j / TAIL.cols) * TAU, rad = at(2) * (1 + 0.1 * clump(a, r, k));
      // round the path in the plane across it: x, and the turned normal in y and z
      put(i, [Math.cos(a) * rad * 1.05, y + Math.sin(a) * rad * (-dz / l), z + Math.sin(a) * rad * (dy / l)]);
    }
  }
  return out;
}

/** The triangles of the hair over its corners at a level (0 close, 1 middle: every other corner). */
export function hairIndex(lod) {
  const idx = [];
  const all = (n) => Array.from({ length: n }, (_, i) => i);
  const grid = (base, width, cols, rows, closed) => {
    for (let q = 0; q < rows.length - 1; q++) for (let j = 0; j < cols.length - (closed ? 0 : 1); j++) {
      const j0 = cols[j], j1 = cols[(j + 1) % cols.length], a = base + rows[q] * width + j0, b = base + rows[q] * width + j1, c = base + rows[q + 1] * width + j1, d = base + rows[q + 1] * width + j0;
      if (rows[q] > 0 || base) idx.push(a, d, b);
      idx.push(b, d, c);
    }
  };
  const even = (n) => all(n).filter((i) => i % 2 === 0);
  grid(0, CAP.cols, lod ? even(CAP.cols) : all(CAP.cols), lod ? [0, 4, 8, 10, 12] : all(CAP.rows), true);
  grid(CAP.cols * CAP.rows, CURTAIN.cols, lod ? [0, 1, 3, 5, 7, 9, 11, 13, 15, 17, 18] : all(CURTAIN.cols), lod ? [0, 1, 3, 5] : all(CURTAIN.rows), false);
  grid(TAIL0, TAIL.cols, lod ? even(TAIL.cols) : all(TAIL.cols), lod ? [0, 2, 4, 6, 7] : all(TAIL.rows), true);
  return idx;
}
/** Moves a point of the head bone's frame along its ray from the middle of the head onto the skull (without the ears): what a hat sits on. */
export function onSkull() {
  const reach = skull(), o = [0, -3, 0];
  return (p) => {
    const d = [-p[0], p[1] - 0.18, -p[2] - 0.008], l = Math.hypot(d[0], d[1], d[2]) || 1, k = reach(o, d.map((v) => v / l)) / 1000 / l;
    if (k > 0) { p[0] *= k; p[1] = 0.18 + (p[1] - 0.18) * k; p[2] = -0.008 + (p[2] + 0.008) * k; }
  };
}
/** Which strand a corner of the hair lies on (metres round the head), how far down it is (0 the root .. 1 the end), and how many metres go round. */
export function hairStrand(i) {
  if (i < CAP.cols * CAP.rows) { const j = i % CAP.cols, r = (i - j) / CAP.cols; return [(colDeg(j) / 360) * 0.54, r <= SEAM ? (r / SEAM) * 0.32 : 0.32 + (r - SEAM) * 0.08, 0.54]; }
  if (i < TAIL0) { const q = i - CAP.cols * CAP.rows, j = q % CURTAIN.cols, r = (q - j) / CURTAIN.cols; return [(colDeg(HANG + Math.min(CURTAIN.cols - 2, Math.max(1, j)) - 1) / 360) * 0.54, 0.32 + 0.68 * Math.min(1, r / (CURTAIN.rows - 2)), 0.54]; }
  const q = i - TAIL0, j = q % TAIL.cols, r = (q - j) / TAIL.cols;
  return [(j / TAIL.cols) * 0.16, 0.3 + 0.7 * (r / (TAIL.rows - 1)), 0.16];
}

let table = null;
/** The whole table: `{ data: Float32Array (rgba), width, height }`. Made once, about 30 ms. */
export function shapeTable() {
  if (table) return table;
  const data = new Float32Array(TABLE_W * TABLE_H * 4);
  const n = HEADS.corners, sky = bytes(HEADS.sky);
  const P = HEADS.people.map((h) => ({ p: i16(h.p), n: new Int8Array(bytes(h.n).buffer), size: h.size }));
  const oct = (a, i) => { let x = a[i * 2] / 127, y = a[i * 2 + 1] / 127; const z = 1 - Math.abs(x) - Math.abs(y); if (z < 0) { const t = x; x = (1 - Math.abs(y)) * (x >= 0 ? 1 : -1); y = (1 - Math.abs(t)) * (y >= 0 ? 1 : -1); } return [x, y, z]; };
  // The corners of the mouth are one corner of the net for the cheek and for the dark gap between the lips: with the normal of both, which looks at the
  // ground, a wedge of shadow ran from there up the cheek and over the lip. They belong to the cheek; the gap is painted (paint.js).
  const M = headNet().master, mouth = [];
  for (let i = 0; i < n; i++) { const x = -M[i * 3] * 1000, y = (M[i * 3 + 1] - 0.183) * 1000, z = -(M[i * 3 + 2] + 0.008) * 1000; if (Math.abs(Math.abs(x) - 26) < 3 && Math.abs(y + 72) < 3 && z > 78) mouth[i] = Math.sign(x); }
  LIST.forEach(([a, b, t], row) => {
    const A = P[a], B = P[b], o = row * TABLE_W * 4;
    for (let i = 0; i < n; i++) {
      const p = [0, 1, 2].map((c) => (A.p[i * 3 + c] * (1 - t) + B.p[i * 3 + c] * t) / 100), na = oct(A.n, i), nb = oct(B.n, i);
      const m = mouth[i] ? [0.55 * mouth[i], -0.1, 0.83] : [0, 1, 2].map((c) => na[c] * (1 - t) + nb[c] * t);
      // (ears closer to the head than a bare plaster head has them)
      if (Math.abs(p[0]) > 70 && p[1] < 40 && p[1] > -48) p[0] = Math.sign(p[0]) * (70 + (Math.abs(p[0]) - 70) * 0.7);
      // (and a living neck, not the broad foot of a bust: slimmer from the jaw down, no thicker than a neckband, and tucked in below it)
      const nk = Math.min(1, Math.max(0, (-52 - p[1]) / 46)) * Math.min(1, Math.max(0, (46 - p[2]) / 24)), lo = 1 - 0.3 * ramp(-158, -203, p[1]);
      const no = (v, k) => Math.sign(v) * Math.min(Math.abs(v), k + (Math.abs(v) - k) * 0.45);
      p[0] = (p[0] * (1 - nk) + no(p[0] * 0.92, 50) * nk) * lo;
      if (p[2] < 0) p[2] = (p[2] * (1 - nk) + (no(p[2] - 8, 60) + 8) * nk) * lo;
      // (the throat goes down inside the neck of the clothes, not out over them: near.js NECK)
      if (p[1] < -148 && p[2] > 0) { const lim = 47 + (p[1] + 148) * 0.42; if (p[2] > lim) p[2] = lim + (p[2] - lim) * 0.12; }
      data.set(toBone(p[0], p[1], p[2]), o + i * 4);
      data[o + i * 4 + 3] = packNormal(-m[0], m[1], -m[2], mouth[i] ? 0.96 : 0.3 + 0.7 * (sky[i] / 255));
    }
    data.set([0, 1, 2].map((c) => A.size[c] * (1 - t) + B.size[c] * t), o + SIZE_COL * 4);
  });
  const reach = skull();
  const cache = new Map();
  const memo = (o, d) => { const key = `${Math.round(o[1])},${d.map((v) => Math.round(v * 2e3)).join()}`; let v = cache.get(key); if (v === undefined) cache.set(key, (v = reach(o, d))); return v; };
  const idx = hairIndex(0), capN = CAP.cols * CAP.rows;
  STYLES.forEach((st, k) => [0, 1].forEach((hat) => {
    const pts = hairOf(st, k, !!hat, memo), nrm = new Float64Array(pts.length), o = (HAIR_ROW + k * 2 + hat) * TABLE_W * 4;
    // (what the cap has under the curtain is not seen: it must not bend the light at the seam)
    const lost = (i) => { const j = i % CAP.cols; return !!st.curtain && i < capN && i >= (SEAM + 1) * CAP.cols && j > HANG && j < CAP.cols - HANG; };
    for (let t = 0; t < idx.length; t += 3) {
      if (lost(idx[t]) || lost(idx[t + 1]) || lost(idx[t + 2])) continue;
      const [a, b, c] = [idx[t] * 3, idx[t + 1] * 3, idx[t + 2] * 3];
      const u = [0, 1, 2].map((q) => pts[b + q] - pts[a + q]), v = [0, 1, 2].map((q) => pts[c + q] - pts[a + q]);
      const f = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]];
      for (const w of [a, b, c]) for (let q = 0; q < 3; q++) nrm[w + q] += f[q];
    }
    // (one normal at the whorl, where the first row is a point, and one where the curtain leaves the cap)
    const w = [0, 0, 0];
    for (let j = 0; j < CAP.cols; j++) for (let q = 0; q < 3; q++) w[q] += nrm[j * 3 + q];
    for (let j = 0; j < CAP.cols; j++) for (let q = 0; q < 3; q++) nrm[j * 3 + q] = w[q];
    if (st.curtain) for (let i = 1; i < CURTAIN.cols - 1; i++) for (let q = 0; q < 3; q++) { const a = (SEAM * CAP.cols + HANG + i - 1) * 3 + q, b = (capN + i) * 3 + q; nrm[a] = nrm[b] = nrm[a] + nrm[b]; }
    for (let i = 0; i < HAIR_CORNERS; i++) {
      const p = toBone(pts[i * 3], pts[i * 3 + 1], pts[i * 3 + 2]), y = pts[i * 3 + 1], curtain = i >= capN && i < TAIL0;
      data.set(p, o + i * 4);
      // darker where the hair lies close: under the ears, at the nape, at the roots of a tail
      const shade = curtain ? 0.76 + 0.24 * ramp(-150, 0, y) - ((i - capN) >= CURTAIN.cols * (CURTAIN.rows - 1) ? 0.3 : 0) : i < TAIL0 ? 0.78 + 0.22 * ramp(-40, 40, y) : 0.95;
      data[o + i * 4 + 3] = packNormal(-nrm[i * 3], nrm[i * 3 + 1], -nrm[i * 3 + 2], shade);
    }
    data.set([st.bald ? 100 : st.rec || 0, st.curtain ? 1 : 0, hat ? 0 : looseOf(st), st.bangs || 0], o + LINE_COL * 4);
  }));
  table = { data, width: TABLE_W, height: TABLE_H };
  return table;
}
