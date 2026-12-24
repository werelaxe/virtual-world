/**
 * Cut-brick ornament of the Dormition church of the Optina podvorye (V. Kosyakov, 1895-1897): stepped round
 * archivolts over dark tiles, triangular gablets, beaded colonnettes, sunk squares with tiles, toothed cornices,
 * lobed onions. Pure and DOM-free. Facade pieces lie in the plane `z` facing +z, `x` across, `y` up.
 */
import { farCross } from '../../../../world/landmark/ext/small-churches/common.js';

const DEG = Math.PI / 180;

/** Materials. Colours read off the photographs of 1988 and 1990 (PastVu 2466563, 1235164) and lifted for daylight [E]. */
export function palette(k) {
  const { KIND: K, PATTERN: P } = k;
  const brick = '#C2B08B', trim = '#CFBF9C';
  return {
    brick: k.mat(K.brick, brick, { pattern: P.brick, param: 38 }),
    trim: k.mat(K.stone, trim),
    deep: k.mat(K.stone, '#A8946E'), // the sunk steps of the archivolts: always in shade
    dent: k.mat(K.stone, trim, { pattern: P.dentils, param: 26 }),
    dentBig: k.mat(K.stone, trim, { pattern: P.dentils, param: 44 }),
    grey: k.mat(K.stone, '#9A9A92'), // Radom sandstone of the niche in the gable and of the portals
    stone: k.mat(K.stone, '#B4AA94', { pattern: P.ashlar, param: 42 }),
    granite: k.mat(K.stone, '#969086', { pattern: P.ashlar, param: 52 }),
    tile: k.mat(K.polished, '#566A70'),
    tileGreen: k.mat(K.polished, '#4C6B52'),
    mosaic: k.mat(K.stone, '#4F5C4C'),
    mosaicFar: k.mat(K.stone, '#767A58'), // the scrolls and their ground together
    scroll: k.mat(K.stone, '#B7A15A'),
    flower: k.mat(K.stone, '#8A4A3E'),
    band: k.mat(K.stone, '#D2C39E'),
    letters: k.mat(K.stone, '#2C3138'),
    plaster: k.mat(K.plaster, '#D9D0BB'),
    roof: k.mat(K.roof, '#5E7566', { pattern: P.seams, param: 62 }),
    copper: k.mat(K.roof, '#4A7253'), // the painted sheet of the domes
    relief: k.mat(K.roof, '#56636A', { pattern: P.scales, param: 74 }), // the stamped ornament of the great dome
    knot: k.mat(K.roof, '#6A777C'),
    gold: k.M.gold,
    glass: k.M.glass,
    dark: k.mat(K.stone, '#4B453C'),
    oak: k.mat(K.wood, '#5B4030'),
    iron: k.mat(K.roof, '#8B8779'),
  };
}

const arcPath = (x, y, r, n) => {
  const out = [];
  for (let i = 0; i <= n; i++) out.push([x - r * Math.cos((i / n) * Math.PI), y + r * Math.sin((i / n) * Math.PI)]);
  return out;
};

/**
 * A half circle drawn up to a point, `r` its radius: the circle to `phi` degrees above the springing, then its two
 * tangents. Lines set off from it keep the same angle at the tip, so the steps of an archivolt never grow a spike.
 */
export function keelPath(x, y, r, n, phi = 58) {
  const m = Math.max(n < 4 ? 1 : 2, Math.round(n / 2)), left = [];
  for (let i = 0; i <= m; i++) left.push([x - r * Math.cos((phi * DEG * i) / m), y + r * Math.sin((phi * DEG * i) / m)]);
  return [...left, [x, y + r / Math.sin(phi * DEG)], ...left.slice().reverse().map((p) => [2 * x - p[0], p[1]])];
}

/** The inner line of a stepped archivolt: a half circle, or with `keel` (degrees) one drawn up to a point. */
const archPath = (o, r, n) => (o.keel ? keelPath(o.x || 0, o.y || 0, r, n, o.keel) : arcPath(o.x || 0, o.y || 0, r, n));

/**
 * A round (or keel) archivolt of three steps over a small dark tile: `r` its outer radius, foot at `y`, `d` how far it
 * stands off the wall. Near ~130 triangles, mid ~16, far one half disc.
 */
export function stepArch(g, k, M, o) {
  const { x = 0, y = 0, z = 0, r } = o, d = o.d || 0.28, keep = g.cur.slice();
  const back = o.back || 0; // free-standing: a body `back` metres deep behind it
  if (back) {
    const line = archPath(o, r, g.seg(10, 6, 3));
    g.mat(M.brick).extrude({ pts: line, z0: z - back, z1: z + (g.near ? 0 : d), back: false, sides: true });
  } else if (g.far) return void g.mat(M.trim).face(archPath(o, r, 4).reverse().map((p) => [p[0], p[1], z + d]));
  if (g.far) return void (g.cur = keep);
  const r0 = r * 0.36, path = archPath(o, r0, g.seg(9, 4));
  const w = r - r0;
  if (g.near) {
    g.mat(M.trim).sweepV({ path, z, profile: [[0.02, 0], [d * 0.3, 0], [d * 0.3, w * 0.3], [d * 0.62, w * 0.36], [d * 0.62, w * 0.62], [d, w * 0.68], [d, w], [0, w]] });
    // the toothed step between them
    g.mat(M.dent).sweepV({ path: archPath(o, r0 + w * 0.36, 9), z: z + 0.012, profile: [[d * 0.62, 0], [d * 0.62, w * 0.24]] });
  } else if (!back) g.mat(M.trim).sweepV({ path, z, profile: [[d, 0], [d, w], [0, w]] });
  g.mat(o.tile || M.tile).face(path.slice().reverse().map((p) => [p[0], p[1], z + (g.near ? 0.03 : d + 0.02)]));
  g.cur = keep;
}

/** A small triangular gablet over the joint of two archivolts: `w` wide, `h` high, foot at `y`. */
export function gablet(g, M, { x = 0, y = 0, z = 0, w, h, d = 0.3 }) {
  const keep = g.cur.slice(), pts = [[x - w / 2, y], [x + w / 2, y], [x, y + h]];
  if (g.far) return;
  if (g.mid) {
    g.mat(M.trim).face(pts.map((p) => [p[0], p[1], z + d]));
  } else {
    const inner = [[x - w * 0.23, y + h * 0.12], [x + w * 0.23, y + h * 0.12], [x, y + h * 0.62]];
    g.mat(M.trim).extrude({ pts, holes: [inner], z0: z, z1: z + d, back: false });
    g.mat(M.deep).face(inner.map((p) => [p[0], p[1], z + d * 0.4]));
  }
  g.cur = keep;
}

/** A beaded colonnette (a shaft threaded with `beads` "melons"), `h` high, `r` at the shaft, on its foot at the origin. */
export function beaded(g, h, r, beads = 3) {
  if (g.far) return;
  if (g.mid) return void g.lathe({ sides: 4, profile: [[r * 1.35, 0], [r * 1.35, h]] });
  const p = [[r * 1.7, 0], [r * 1.7, r * 0.9], [r * 0.95, r * 1.2]], y0 = r * 1.6, y1 = h - r * 2.4, st = (y1 - y0) / beads;
  for (let i = 0; i < beads; i++) {
    const c = y0 + (i + 0.5) * st, b = Math.min(st * 0.4, r * 1.1);
    p.push([r * 0.95, c - b], [r * 1.65, c - b * 0.35], [r * 1.65, c + b * 0.35], [r * 0.95, c + b]);
  }
  p.push([r * 1.7, h - r * 1.6], [r * 1.7, h - r * 0.9], [r * 2, h - r * 0.7], [r * 2, h]);
  g.lathe({ segments: 7, crease: 75, profile: p });
}

/** A sunk square with a tile (shirinka): `s` across, middle at `x, y`. */
export function square(g, M, { x = 0, y = 0, z = 0, s = 0.8, d = 0.08, tile }) {
  if (g.far) return;
  const a = s / 2, b = s * 0.3, keep = g.cur.slice(), q = (r) => [[x - r, y - r], [x + r, y - r], [x + r, y + r], [x - r, y + r]];
  if (g.near) {
    g.mat(M.trim).extrude({ pts: q(a), holes: [q(b)], z0: z, z1: z + d, back: false });
    g.mat(tile || M.tile).face(q(b).map((p) => [p[0], p[1], z + 0.015]));
  } else g.mat(tile || M.tile).face(q(b * 1.25).map((p) => [p[0], p[1], z + 0.04]));
  g.cur = keep;
}

/** A row of small sunk squares from `x0` to `x1`, `n` of them, their middles at `y`. */
export function squareRow(g, M, { x0, x1, n, y, z = 0, s }) {
  if (g.far) return;
  if (!g.near && s < 0.5) return;
  const p = g.part((q) => square(q, M, { s }));
  for (let i = 0; i < n; i++) g.put(p, x0 + ((i + 0.5) * (x1 - x0)) / n, y, z);
}

/** The toothed brick cornice along a plan path: fillet, teeth, corbels, crown. `y`..`y + h`, `p` = projection. */
export function toothed(g, M, { path, closed = false, y, h, p = 0.4, caps = true }) {
  const keep = g.cur.slice();
  if (!g.near) {
    g.mat(M.trim).sweep({ path, closed, y, caps: false, profile: g.far ? [[0, 0], [p, h]] : [[0, 0], [p * 0.4, h * 0.3], [p, h * 0.75], [p, h], [0, h]] });
  } else {
    g.mat(M.trim).sweep({ path, closed, y, caps, profile: [[0, 0], [p * 0.22, 0], [p * 0.22, h * 0.14], [p * 0.12, h * 0.14]] });
    g.mat(M.dent).sweep({ path, closed, y, caps, profile: [[p * 0.14, h * 0.14], [p * 0.3, h * 0.36]] });
    g.mat(M.trim).sweep({ path, closed, y, caps, profile: [[p * 0.3, h * 0.36], [p * 0.42, h * 0.36], [p * 0.42, h * 0.48], [p * 0.36, h * 0.48]] });
    g.mat(M.dentBig).sweep({ path, closed, y, caps, profile: [[p * 0.38, h * 0.48], [p * 0.6, h * 0.72]] });
    g.mat(M.trim).sweep({ path, closed, y, caps, profile: [[p * 0.6, h * 0.72], [p * 0.78, h * 0.72], [p * 0.92, h * 0.86], [p, h * 0.88], [p, h], [0, h]] });
  }
  g.cur = keep;
}

/** A flat band with teeth between two fillets. */
export function belt(g, M, { path, closed = false, y, h, p = 0.14 }) {
  const keep = g.cur.slice();
  if (g.far) return;
  if (g.mid) g.mat(M.trim).sweep({ path, closed, y, caps: false, profile: [[p, 0], [p, h], [0, h]] });
  else {
    g.mat(M.trim).sweep({ path, closed, y, profile: [[0, 0], [p * 0.7, 0], [p * 0.7, h * 0.2], [p * 0.4, h * 0.2]] });
    g.mat(M.dent).sweep({ path, closed, y, profile: [[p * 0.4, h * 0.2], [p * 0.7, h * 0.62]] });
    g.mat(M.trim).sweep({ path, closed, y, profile: [[p * 0.7, h * 0.62], [p, h * 0.68], [p, h], [0, h]] });
  }
  g.cur = keep;
}

/** A round-headed window with a stepped reveal, glass far away too: `w` x `h`, sill at `y`. Returns the hole for the wall. */
export function pane(g, M, { x = 0, y, z = 0, w, h, bars, lit = 0.3, reveal = 0.34 }) {
  if (g.far) return void g.mat(M.glass).quad([x - w / 2, y, z + 0.03], [x + w / 2, y, z + 0.03], [x + w / 2, y + h - w * 0.15, z + 0.03], [x - w / 2, y + h - w * 0.15, z + 0.03]);
  const keep = g.cur.slice();
  g.mat(M.trim).window({ x, y, z, w, h, head: 'round', reveal, frame: 0.07, bars: bars || [2, Math.max(3, Math.round(h / 0.8))], lit, surround: { type: 'band', w: 0.13, proj: 0.07 }, sill: g.near ? { h: 0.12, proj: 0.14 } : false, trimMat: M.trim });
  g.cur = keep;
}

/** A wall panel in the plane `z` with its round holes cut near, whole elsewhere. */
export function wall(g, { x0, x1, y0, y1, z = 0, holes = [] }) {
  if (g.near && holes.length) g.wallOpenings({ x0, y0, w: x1 - x0, h: y1 - y0, z, depth: 0, holes: holes.map((h) => ({ x: h.x, y: h.y, w: h.w, h: h.h, head: 'round' })) });
  else g.quad([x0, y0, z], [x1, y0, z], [x1, y1, z], [x0, y1, z]);
}

/** Orthodox cross with a ball at its foot, `h` high in all; chains to the shoulders of the dome near. */
export function crossOn(g, M, { y, h, ball, chain }) {
  const keep = g.cur.slice();
  g.mat(M.gold).flood(1.5);
  g.ball({ r: ball, y, segments: g.seg(14, 8, 4), rings: g.seg(9, 5, 2) });
  g.push().at(0, y + ball * 0.9, 0);
  const ch = h - ball * 0.9;
  if (g.far) farCross(g, ch);
  else {
    g.cross({ h: ch, type: 'orthodox', ball: 0, w: ch * 0.5, thick: ch * 0.036 });
    // the crescent at the foot of the cross
    if (g.near) g.tube({ path: [-60, -30, 0, 30, 60].map((a) => [ch * 0.17 * Math.sin(a * DEG), ch * 0.27 - ch * 0.17 * Math.cos(a * DEG), 0]), r: ch * 0.018, segments: 4 });
  }
  g.pop();
  if (g.near && chain) for (const sx of [-1, 1]) for (const sz of [-1, 1]) g.tube({ path: [[sx * ch * 0.23, y + ch * 0.76, 0], [sx * chain[0] * 0.52, (y + ch * 0.76 + chain[1]) / 2 - 0.35, sz * chain[0] * 0.26], [sx * chain[0] * 0.78, chain[1], sz * chain[0] * 0.58]], r: 0.02, segments: 3 });
  g.flood(1);
  g.cur = keep;
}

/** Interpolated radius of a profile `[[r, y], ...]` (ascending `y`). */
export function radiusAt(prof, y) {
  for (let i = 0; i + 1 < prof.length; i++) if (y <= prof[i + 1][1]) {
    const a = prof[i], b = prof[i + 1];
    return a[0] + ((b[0] - a[0]) * Math.max(0, y - a[1])) / Math.max(1e-6, b[1] - a[1]);
  }
  return prof[prof.length - 1][0];
}
