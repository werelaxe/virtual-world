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

/** Hair styles, in the order of the rows; `cap` thickness in millimetres at the front, the top, the sides, the back; the rest is read below. */
const STYLES = [
  { id: 'crew', cap: [5, 7, 3.2, 4], edge: 0 },
  { id: 'side', cap: [15, 15, 6, 7], edge: 0, part: 1, up: 1 },
  { id: 'tousled', cap: [20, 21, 13, 13], edge: 0, wave: 0.3 },
  { id: 'fringe', cap: [12, 15, 9, 9], edge: 0, bangs: 34 },
  { id: 'receding', cap: [5, 7, 7, 8], edge: 0, recede: 14 },
  { id: 'rim', cap: [-4, -4, 6, 8], edge: 0, recede: 60 },
  { id: 'curly', cap: [20, 24, 15, 17], edge: 0, wave: 0.42 },
  { id: 'pixie', cap: [13, 17, 9, 12], edge: 3, bangs: 26, part: 1, wave: 0.16 },
  { id: 'perm', cap: [21, 25, 22, 21], edge: 6, wave: 0.34 },
  { id: 'bob', cap: [12, 14, 13, 14], edge: 5, bangs: 44, curtain: { end: -92, side: 86, back: 88, in: 10 } },
  { id: 'bobpart', cap: [8, 13, 14, 14], edge: 4, part: 1, curtain: { end: -112, side: 87, back: 86, in: 4 } },
  { id: 'long', cap: [6, 10, 11, 12], edge: 4, part: 0, curtain: { end: -262, side: 83, back: 88, front: 1 } },
  { id: 'wavy', cap: [10, 15, 15, 15], edge: 4, part: 1, wave: 0.14, curtain: { end: -236, side: 90, back: 95, front: 1, wave: 7 } },
  { id: 'longbangs', cap: [11, 12, 11, 13], edge: 5, bangs: 42, curtain: { end: -276, side: 83, back: 89 } },
  { id: 'pony', cap: [6, 7.5, 5, 6], edge: 0, tail: [[62, -92, 15], [66, -120, 22], [30, -146, 26], [-40, -150, 25], [-110, -140, 19], [-170, -132, 6]] },
  { id: 'lowpony', cap: [8, 10, 9, 8], edge: 2, bangs: 24, part: 1, tail: [[-22, -88, 14], [-34, -106, 19], [-80, -118, 22], [-140, -122, 20], [-196, -124, 15], [-236, -124, 5]] },
  { id: 'bun', cap: [6, 7, 5, 6], edge: 0, tail: [[82, -66, 12], [96, -72, 27], [106, -84, 35], [104, -100, 35], [92, -112, 26], [84, -118, 6]] },
  { id: 'lowbun', cap: [8, 9, 8, 7], edge: 1, part: 0, tail: [[-2, -86, 12], [-8, -94, 26], [-16, -104, 33], [-26, -112, 33], [-36, -114, 24], [-42, -112, 6]] },
  { id: 'curls', cap: [27, 32, 32, 31], edge: 9, wave: 0.36, part: 1, curtain: { end: -150, side: 104, back: 112, wave: 12, in: 6 } },
  { id: 'fade', cap: [13, 13, 2.2, 2.4], edge: 0, up: 1 },
];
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
export const CAP = { cols: 24, rows: 8 };
export const CURTAIN = { cols: 19, rows: 7 };
export const TAIL = { cols: 8, rows: 8 };
const TAIL0 = CAP.cols * CAP.rows + CURTAIN.cols * CURTAIN.rows;
export const HAIR_CORNERS = TAIL0 + TAIL.cols * TAIL.rows;
export const TABLE_W = 512;
export const TABLE_H = HAIR_ROW + STYLES.length * 2;
/** Column of the head's own sizes: how much wider, higher and deeper than the master's. */
export const SIZE_COL = HEADS.corners;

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

/** Polar angle of the hairline from the whorl, by the angle round the head from the face (degrees). */
const LINE = [[0, 75], [16, 74], [32, 70], [45, 67], [56, 74], [67, 97], [76, 101], [84, 88], [98, 87], [108, 98], [122, 112], [145, 119], [180, 121]];
function lineAt(deg) {
  const a = Math.abs(deg);
  let k = 0;
  while (k < LINE.length - 2 && LINE[k + 1][0] < a) k++;
  const [x0, y0] = LINE[k], [x1, y1] = LINE[k + 1];
  return y0 + ((y1 - y0) * (a - x0)) / (x1 - x0);
}
/** Soft clumps: a smooth, repeatable unevenness round and down the hair. */
const clump = (a, b, k) => Math.sin(a * 5 + k) * 0.35 + Math.sin(a * 9 - b * 7 + k * 2.3) * 0.4 + Math.sin(a * 3 + b * 11 + k * 1.7) * 0.25;

const CENTRE = [0, 20, -12];
const TILT = 0.36; // the whorl lies behind the top of the head

/** Places of one style's corners, millimetres; `hat` presses it flat. */
function hairOf(st, k, hat, reach) {
  const out = new Float32Array(HAIR_CORNERS * 3);
  const put = (i, p) => out.set(p, i * 3);
  const ct = Math.cos(TILT), sn = Math.sin(TILT);
  const [tf, tt, ts, tb] = hat ? st.cap.map((v) => Math.min(v, 4)) : st.cap;
  const wave = hat ? 0 : st.wave || 0;
  const { cols, rows } = CAP;
  for (let j = 0; j < cols; j++) {
    const ph = (j / cols) * TAU, deg = (ph * 180) / Math.PI > 180 ? (ph * 180) / Math.PI - 360 : (ph * 180) / Math.PI;
    const ad = Math.abs(deg), fr = ramp(75, 20, ad), bk = ramp(100, 150, ad), sd = Math.max(0, 1 - fr - bk);
    let edge = lineAt(deg) + (st.edge || 0) * ramp(40, 90, ad);
    if (st.recede) edge -= st.recede * ramp(80, 30, ad) * (0.65 + 0.35 * ramp(0, 40, ad));
    const bangs = !hat && st.bangs ? st.bangs * ramp(58, 34, ad) : 0;
    for (let r = 0; r < rows; r++) {
      const s = [0, 0.3, 0.54, 0.73, 0.87, 0.96, 1, 1.02][r], th = ((edge * Math.min(s, 1.02)) * Math.PI) / 180;
      const d0 = [Math.sin(th) * Math.sin(ph), Math.cos(th), Math.sin(th) * Math.cos(ph)];
      const d = [d0[0], d0[1] * ct + d0[2] * sn, d0[2] * ct - d0[1] * sn];
      const top = ramp(0.75, 0.2, s);
      let t = tt * top + (1 - top) * (tf * fr + ts * sd + tb * bk);
      t *= 1 + wave * clump(ph, s * 3, k) * ramp(0.05, 0.4, s);
      if (!hat && st.part !== undefined) { // the parting: a shallow furrow from the forehead to the whorl, the hair lifted beside it
        const px = st.part ? 24 : 0, x = d[0] * 95 - px * (k % 2 ? 1 : -1);
        if (d[2] > -0.35) t += 2.5 * Math.exp(-(((Math.abs(x) - 13) / 9) ** 2)) * ramp(0.05, 0.3, s) - (t - 1.5) * 0.85 * Math.exp(-((x / 4.5) ** 2)) * ramp(-0.35, 0.1, d[2]);
      }
      if (!hat && st.up) t += 5 * fr * ramp(0.35, 0.8, s) * ramp(1.01, 0.85, s);
      // the edge melts into the skin; a fringe hangs free of it
      const free = bangs > 0 ? ramp(58, 40, ad) : 0;
      const melt = Math.max(ramp(1.0, 0.8, s), st.curtain ? ramp(58, 72, ad) : 0);
      const R = reach(CENTRE, d);
      if (r === rows - 1) t = st.curtain && ad > 66 ? t - 6 : -5 * (1 - free) - 2 * free;
      else t = t * (melt + (1 - melt) * (0.32 + 0.45 * free));
      const p = [CENTRE[0] + d[0] * (R + t), CENTRE[1] + d[1] * (R + t), CENTRE[2] + d[2] * (R + t)];
      if (bangs > 0 && s > 0.8) { const q = ramp(0.8, 1, s) * free; p[1] -= bangs * q * (r === rows - 1 ? 0.97 : 1) + 1.4 * clump(ph * 3, 0, k) * q; p[2] += (r === rows - 1 ? -3 : 2) * q; }
      put(r * cols + j, p);
    }
  }
  const c0 = cols * rows, cu = st.curtain;
  for (let j = 0; j < CURTAIN.cols; j++) {
    const u = j / (CURTAIN.cols - 1), a0 = cu && !cu.front ? 66 : 58, roll = j === 0 || j === CURTAIN.cols - 1;
    const deg = 360 * u + (1 - 2 * u) * a0, ph = (deg * Math.PI) / 180, ad = Math.min(deg, 360 - deg);
    for (let r = 0; r < CURTAIN.rows; r++) {
      const q = r / (CURTAIN.rows - 1);
      if (!cu) { put(c0 + r * CURTAIN.cols + j, [0, 20, -12]); continue; }
      const wv = (cu.wave || 0) * (hat ? 0.6 : 1), end = cu.end + 9 * clump(ph * 2, 1, k) - (cu.front ? 0 : 0);
      const y = 62 + (end - 62) * q, last = r === CURTAIN.rows - 1;
      // the way the hair hangs: over the ears, in to the neck, out over the shoulders
      const under = ramp(34, 62, y), ear = ramp(50, 15, y) * ramp(-75, -25, y), neck = ramp(-60, -130, y) * ramp(-215, -165, y), low = ramp(-165, -235, y);
      let rs = cu.side + 1 + 7 * ear - 24 * under - 9 * neck + 10 * low + wv * clump(ph, y / 26, k), rb = cu.back + 8 + 3 * ear - 22 * under - 12 * neck + 24 * low + wv * clump(ph, y / 26, k + 3);
      if (hat) { const h = ramp(-20, 40, y); rs -= h * 9; rb -= h * 8; }
      // under the cap's edge it starts at the cap's own thickness, so the two are one mass
      const bond = ramp(-45, 15, y);
      if (bond > 0) { const R = reach([0, Math.min(y, 50), -12], [Math.sin(ph), 0, Math.cos(ph)]), sd = Math.abs(Math.sin(ph)), t = (hat ? 4 : st.cap[2] * sd + st.cap[3] * (1 - sd)) + 1.5 - 9 * under; rs += (Math.max(R + t, 76 + 5 * ear) - rs) * bond; rb += (R + t - rb) * bond; }
      if (cu.in && q > 0.6) { const w = ((q - 0.6) / 0.4) ** 2; rs -= cu.in * w; rb -= cu.in * w; }
      const inner = last ? 0.72 : roll ? 0.84 : 1;
      const cz = -14 + 6 * ramp(-60, -200, y);
      let z = cz + Math.cos(ph) * (Math.cos(ph) > 0 ? rs * 0.98 : rb) * inner, x = Math.sin(ph) * rs * inner;
      // beside the cheek the front edge falls straight, not round the face
      if (ad < 90) { const w = ramp(90, 58, ad); x = x * (1 - w) + Math.sign(x) * (72 + 7 * ear - 16 * under + (cu.front ? 10 * low - 4 * neck : 0) - (roll ? 9 : 0)) * w; z += (cu.front ? 12 : 4) * w * ramp(-40, -160, y); }
      put(c0 + r * CURTAIN.cols + j, [x, last ? y + 4 : y, z]);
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
  const grid = (base, cols, rows, closed, sc, sr) => {
    const rs = [];
    for (let r = 0; r < rows; r += sr) rs.push(r);
    if (rs[rs.length - 1] !== rows - 1) rs.push(rows - 1);
    for (let q = 0; q < rs.length - 1; q++) for (let j = 0; j < (closed ? cols : cols - 1); j += sc) {
      const j1 = closed ? (j + sc) % cols : Math.min(cols - 1, j + sc), a = base + rs[q] * cols + j, b = base + rs[q] * cols + j1, c = base + rs[q + 1] * cols + j1, d = base + rs[q + 1] * cols + j;
      if (rs[q] > 0 || base) idx.push(a, d, b);
      idx.push(b, d, c);
    }
  };
  const k = lod ? 2 : 1;
  grid(0, CAP.cols, CAP.rows, true, k, lod ? 2 : 1);
  grid(CAP.cols * CAP.rows, CURTAIN.cols, CURTAIN.rows, false, lod ? 3 : 1, k);
  grid(TAIL0, TAIL.cols, TAIL.rows, true, k, lod ? 2 : 1);
  return idx;
}
/** Which strand a corner of the hair lies on (metres round the head) and how far down it is (0 the root .. 1 the end). */
export function hairStrand(i) {
  if (i < CAP.cols * CAP.rows) { const j = i % CAP.cols, r = (i - j) / CAP.cols; return [(j / CAP.cols) * 0.54, r / (CAP.rows - 1) * 0.5]; }
  if (i < TAIL0) { const q = i - CAP.cols * CAP.rows, j = q % CURTAIN.cols, r = (q - j) / CURTAIN.cols; return [0.09 + (j / (CURTAIN.cols - 1)) * 0.36, 0.4 + 0.6 * (r / (CURTAIN.rows - 1))]; }
  const q = i - TAIL0, j = q % TAIL.cols, r = (q - j) / TAIL.cols;
  return [(j / TAIL.cols) * 0.16, 0.3 + 0.7 * (r / (TAIL.rows - 1))];
}

let table = null;
/** The whole table: `{ data: Float32Array (rgba), width, height }`. Made once, about 30 ms. */
export function shapeTable() {
  if (table) return table;
  const data = new Float32Array(TABLE_W * TABLE_H * 4);
  const n = HEADS.corners, sky = bytes(HEADS.sky);
  const P = HEADS.people.map((h) => ({ p: i16(h.p), n: new Int8Array(bytes(h.n).buffer), size: h.size }));
  const oct = (a, i) => { let x = a[i * 2] / 127, y = a[i * 2 + 1] / 127; const z = 1 - Math.abs(x) - Math.abs(y); if (z < 0) { const t = x; x = (1 - Math.abs(y)) * (x >= 0 ? 1 : -1); y = (1 - Math.abs(t)) * (y >= 0 ? 1 : -1); } return [x, y, z]; };
  LIST.forEach(([a, b, t], row) => {
    const A = P[a], B = P[b], o = row * TABLE_W * 4;
    for (let i = 0; i < n; i++) {
      const p = [0, 1, 2].map((c) => (A.p[i * 3 + c] * (1 - t) + B.p[i * 3 + c] * t) / 100), na = oct(A.n, i), nb = oct(B.n, i);
      const m = [0, 1, 2].map((c) => na[c] * (1 - t) + nb[c] * t);
      // (ears closer to the head than a bare plaster head has them)
      if (Math.abs(p[0]) > 70 && p[1] < 40 && p[1] > -48) p[0] = Math.sign(p[0]) * (70 + (Math.abs(p[0]) - 70) * 0.7);
      // (and a living neck, not the broad foot of a bust: slimmer from the jaw down, no thicker than a neckband, and tucked in below it)
      const nk = Math.min(1, Math.max(0, (-52 - p[1]) / 46)) * Math.min(1, Math.max(0, (46 - p[2]) / 24)), lo = 1 - 0.3 * ramp(-158, -203, p[1]);
      const no = (v, k) => Math.sign(v) * Math.min(Math.abs(v), k + (Math.abs(v) - k) * 0.45);
      p[0] = (p[0] * (1 - nk) + no(p[0] * 0.92, 50) * nk) * lo;
      if (p[2] < 0) p[2] = (p[2] * (1 - nk) + (no(p[2] - 8, 60) + 8) * nk) * lo;
      data.set(toBone(p[0], p[1], p[2]), o + i * 4);
      data[o + i * 4 + 3] = packNormal(-m[0], m[1], -m[2], 0.3 + 0.7 * (sky[i] / 255));
    }
    data.set([0, 1, 2].map((c) => A.size[c] * (1 - t) + B.size[c] * t), o + SIZE_COL * 4);
  });
  const reach = skull();
  const cache = new Map();
  const memo = (o, d) => { const key = d.map((v) => Math.round(v * 2e3)).join(); let v = cache.get(key); if (v === undefined) cache.set(key, (v = reach(o, d))); return v; };
  const idx = hairIndex(0);
  STYLES.forEach((st, k) => [0, 1].forEach((hat) => {
    const pts = hairOf(st, k, !!hat, memo), nrm = new Float64Array(pts.length), o = (HAIR_ROW + k * 2 + hat) * TABLE_W * 4;
    for (let t = 0; t < idx.length; t += 3) {
      const [a, b, c] = [idx[t] * 3, idx[t + 1] * 3, idx[t + 2] * 3];
      const u = [0, 1, 2].map((q) => pts[b + q] - pts[a + q]), v = [0, 1, 2].map((q) => pts[c + q] - pts[a + q]);
      const f = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]];
      for (const w of [a, b, c]) for (let q = 0; q < 3; q++) nrm[w + q] += f[q];
    }
    // (one normal at the whorl, where the first row is a point)
    const w = [0, 0, 0];
    for (let j = 0; j < CAP.cols; j++) for (let q = 0; q < 3; q++) w[q] += nrm[j * 3 + q];
    for (let j = 0; j < CAP.cols; j++) for (let q = 0; q < 3; q++) nrm[j * 3 + q] = w[q];
    for (let i = 0; i < HAIR_CORNERS; i++) {
      const p = toBone(pts[i * 3], pts[i * 3 + 1], pts[i * 3 + 2]), y = pts[i * 3 + 1], curtain = i >= CAP.cols * CAP.rows && i < TAIL0;
      data.set(p, o + i * 4);
      // darker where the hair lies close: under the ears, at the nape, at the roots of a tail
      const shade = curtain ? 0.72 + 0.28 * ramp(-150, 0, y) : i < TAIL0 ? 0.78 + 0.22 * ramp(-40, 40, y) : 0.95;
      data[o + i * 4 + 3] = packNormal(-nrm[i * 3], nrm[i * 3 + 1], -nrm[i * 3 + 2], shade);
    }
  }));
  table = { data, width: TABLE_W, height: TABLE_H };
  return table;
}
