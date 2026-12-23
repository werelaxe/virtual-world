/**
 * Нарвские триумфальные ворота: the Narva Triumphal Gate in Stachek Square, V. Stasov, 1827–1834, for the Guards
 * returning from Paris; brick sheathed in copper sheet. Dossier: docs/style/landmarks.md §4.6 (P2).
 *
 * Facts [S:W]: over 30 m high, 28 m wide; one arch, span over 8 m, 15 m high; Victory in a chariot of six horses
 * (horses by P. Klodt) on the top; four Old Russian warriors; the names of the Guards regiments and of the battles
 * in gilt letters.
 *
 * Read off the photographs of the front and of the corner (28 m between the flank columns gives the scale; the
 * horses' ears come out at 30 m and the top of the archivolt at 15 m, as the sources have it) [M, ±0.3 m]:
 * - a stylobate of red-brown granite in two courses, 1.5 m high, on each side of the passage;
 * - **twelve fluted Composite columns** 14.4 m high: two on each side of the arch on both faces, and two on each
 *   flank; the entablature breaks forward over every pair and bears statues there;
 * - between the columns of a pair a warrior before the wall on a tall green pedestal (no niche), over him an
 *   impost moulding, a sunk panel with the names of the regiments, and a laurel festoon between the capitals;
 * - the frieze over the arch «ПОВЕЛѢНIЕМЪ АЛЕКСАНДРА ПЕРВАГО», on the attic the dedication in two languages and the
 *   battles on both sides; a Glory in every spandrel; eight winged geniuses before the attic;
 * - on each flank an arched niche with a lattice window, a square lattice over it, a window in the attic (the rooms
 *   of the museum), a standing-seam roof;
 * - everything the same mid green, a dark one in the shade.
 * The chariot looks to 155°, down Stachek Prospekt: through the arch behind it the photographs show the monument to
 * Marshal Govorov, which stands on the other side (337°) [checked on the map data].
 *
 * The sculpture is in models of its own: `narva-gate-group.js` (Victory and the horses) and `narva-gate-statues.js`.
 * The OSM outline `73174258` (22.2 × 10.3 m) is the core; its depth is kept, its width follows the photographs.
 *
 * Local frame: facing 155 (the outline's long faces look to 155° and 335°), the arch runs along z; origin = the
 * middle of the outline, ground 'curb'.
 */
import { entProfile } from '../../../world/landmark/ext/palace-square/classic.js';
import { gridNormals } from '../../../world/landmark/kit/beast/mesh.js';
import { NARVA_BASE, NARVA_GATE as G } from './chariots/layout.js';
import { SKIN, plated, weathered } from './chariots/weather.js';

export const meta = {
  id: 'narva-gate',
  name: 'Нарвские ворота',
  replaces: [73174258],
  at: { e: -2337.37, n: -4243.23 },
  facing: 155,
  ground: 'curb',
  radius: 22,
  height: 34.5,
  clear: [{ x: 0, z: 0, r: 15.5, props: true }],
  flood: { color: '#FFE8C8', strength: 0.72 },
  studio: { detail: [0, 13, 12, 34, 8, 2] },
};

/** Gilt letters: the dedication (both faces), the battles and the regiments of the front and of the back. */
const DEDICATION = 'ПОБѢДОНОСНОЙ РОССIЙСКОЙ ИМПЕРАТОРСКОЙ ГВАРДIИ\nПРИЗНАТЕЛЬНОЕ ОТЕЧЕСТВО ВЪ 17 Д. АВГУСТА 1834.\nVICTRICIBUS ROSSICIS LEGION. IMP. CORP. CUSTOD.\nGRATA PATRIA D. XVII. M. AUG. AN. MDCCCXXXIV.';
const TEXTS = [
  {
    seed: 3,
    battles: ['КУЛЬМЪ.\nЛЕЙПЦИГЪ.', 'Ф.ШАМПЕНУАЗЪ.\nПАРИЖЪ.'],
    guards: ['ПОЛКИ\nИМПЕРАТОРСКОЙ ГВАРДIИ\nКОННИЦА\nКАВАЛЕРГАРДСКIЙ\nКОННЫЙ\nКИРАСИРСКIЙ\nКОННАЯ АРТИЛЛЕРIЯ', 'ПОЛКИ\nИМПЕРАТОРСКОЙ ГВАРДIИ\nКОННИЦА\nДРАГУНСКIЙ\nГУСАРСКIЙ\nУЛАНСКIЙ\nКАЗАЧIЙ'],
  },
  {
    seed: 8,
    battles: ['БОРОДИНО.\nТАРУТИНО.', 'М.ЯРОСЛАВЕЦЪ.\nКРАСНОЕ.'],
    guards: ['ПОЛКИ\nИМПЕРАТОРСКОЙ ГВАРДIИ\nПѢХОТА\nПРЕОБРАЖЕНСКIЙ\nСЕМЕНОВСКIЙ\nИЗМАЙЛОВСКIЙ\nЕГЕРСКIЙ', 'ПОЛКИ\nИМПЕРАТОРСКОЙ ГВАРДIИ\nПѢХОТА\nЛИТОВСКIЙ\nГРЕНАДЕРСКIЙ\nПАВЛОВСКIЙ\nФИНЛЯНДСКIЙ'],
  },
];

/** The paint of the copper; `weathered` gives it the tones of the place: black-green behind the columns, pale on top, runs under the ledges. */
const GREEN = SKIN.dry;

function materials(k) {
  const K = k.KIND, P = k.PATTERN;
  return {
    copper: k.mat(K.patina, GREEN),
    dark: k.mat(K.patina, '#2A4A3C'),
    vault: k.mat(K.patina, GREEN, { pattern: P.coffers, param: 11 }),
    roof: k.mat(K.patina, GREEN, { pattern: P.seams, param: 70 }),
    granite: k.mat(K.stone, '#9C8070', { pattern: P.ashlar, param: 75 }),
    glass: k.mat(K.glass, '#20262A'),
    gold: k.M.flat('#D9B355'), // letters in gold paint: they read yellow in the sun and in the shade, leaf would mirror the dark street
  };
}

/**
 * An acanthus leaf standing on the origin against +z: `w` wide, `h` high, its head turned over by `out`; a rib up the middle,
 * three lobes on each side with a hollow between them, dark at the foot where the next leaf stands before it.
 */
function leaf(g, w, h, out) {
  // height, half width, distance from the bell, shade
  const rows = [[0, 0.62, 0, 0.45], [0.2, 0.98, 0.1, 0.55], [0.32, 0.7, 0.15, 0.62], [0.5, 1.05, 0.2, 0.75], [0.62, 0.74, 0.28, 0.8], [0.8, 0.9, 0.5, 0.9], [0.95, 0.62, 0.8, 1], [1.0, 0.42, 1.04, 1], [0.93, 0.14, 1.2, 1]], cols = 6;
  const P = rows.map(([t, b, o]) => Array.from({ length: cols + 1 }, (_, j) => {
    const u = (j / cols) * 2 - 1, e = Math.abs(u), rib = e < 0.1 ? 0.07 : e > 0.5 && e < 0.8 ? 0.03 : -0.02;
    return [u * w * 0.5 * b, (t - 0.07 * e * b) * h, o * out - e * e * w * 0.2 + rib * w];
  }));
  const N = gridNormals(P, false), id = P.map((r, i) => r.map((p, j) => { g.ao(rows[i][3] * (j % 2 ? 0.9 : 1)); return g.vert(...p, ...N[i][j]); }));
  for (let i = 0; i + 1 < id.length; i++) for (let j = 0; j < cols; j++) g.quadi(id[i][j], id[i][j + 1], id[i + 1][j + 1], id[i + 1][j]);
  g.ao(1);
}

/** A Composite capital for a shaft of radius `r` (at its top), `h` high, standing on y = 0. */
function capital(k, g, r, h) {
  const bell = h * 0.8, ab = r * 1.46;
  g.ao(0.35);
  k.lathe(g, { profile: [[r, 0], [r * 1.0, bell * 0.55], [r * 1.12, bell]], segments: 12, crease: 60 });
  g.ao(1);
  k.torus(g, { R: r * 1.0, r: r * 0.07, y: 0.02, segments: 14, tube: 5 });
  for (const [n, y0, lh, w, out, turn] of [[8, 0.3, 0.42, 0.74, 0.42, 22.5], [8, 0.02, 0.4, 0.8, 0.38, 0]]) for (let i = 0; i < n; i++) {
    g.push().rotY((i * 360) / n + turn).at(0, y0 * h, r * 1.02);
    leaf(g, r * w, lh * h, r * out);
    g.pop();
  }
  // the Ionic part: an egg-and-dart ring between four corner volutes
  k.lathe(g, { profile: [[r * 1.02, h * 0.7], [r * 1.24, h * 0.76], [r * 1.2, h * 0.84]], segments: 24, lobes: 12, lobeDepth: 0.07, crease: 70 });
  for (let i = 0; i < 4; i++) {
    g.push().rotY(45 + i * 90).at(0, h * 0.71, 0);
    for (const s of [-1, 1]) {
      // a spiral band in the vertical plane through the corner, its eye outside
      const R = r * 0.4, path = [], radii = [];
      for (let j = 0; j <= 13; j++) {
        const t = j / 13, a = (100 - 560 * t) * (Math.PI / 180), q = R * (1 - 0.82 * t);
        path.push([s * r * 0.17, Math.sin(a) * q, r * 1.42 + Math.cos(a) * q]);
        radii.push(r * (0.075 - 0.025 * t));
      }
      k.tube(g, { path, radii, segments: 4 });
    }
    // the roll between the two faces, darker than the band, a leaf under it
    g.push().at(0, 0, r * 1.42).rotZ(90).ao(0.7);
    k.lathe(g, { profile: [[0, -r * 0.16], [r * 0.37, -r * 0.16], [r * 0.37, r * 0.16], [0, r * 0.16]], segments: 12, crease: 40 });
    g.pop();
    g.ao(1);
    k.capsule(g, [0, -r * 0.1, r * 0.95], [0, r * 0.08, r * 1.3], r * 0.13, r * 0.12, { segments: 6 });
    g.pop();
  }
  // the abacus: hollow sides, cut corners
  const plan = [];
  for (let i = 0; i < 4; i++) {
    const a = i * 90;
    for (const [u, d] of [[-0.95, 1.0], [-0.5, 0.86], [0, 0.82], [0.5, 0.86], [0.95, 1.0]]) {
      const x = u * ab * 1.0, z = d * ab * 1.0, c = Math.cos(a * Math.PI / 180), s = Math.sin(a * Math.PI / 180);
      plan.push([x * c + z * s, -x * s + z * c]);
    }
  }
  for (const [y0, y1, q] of [[h * 0.89, h * 0.94, 0.95], [h * 0.94, h, 1.04]]) {
    const R = plan.map((p) => [p[0] * q, p[1] * q]);
    for (let i = 0; i < R.length; i++) { const a = R[i], b = R[(i + 1) % R.length]; g.quad([a[0], y0, a[1]], [b[0], y0, b[1]], [b[0], y1, b[1]], [a[0], y1, a[1]]); }
    g.face(R.slice().reverse().map((p) => [p[0], y0, p[1]]), { concave: true });
    if (q > 1) g.face(R.map((p) => [p[0], y1, p[1]]), { concave: true });
  }
  for (let i = 0; i < 4; i++) { g.push().rotY(i * 90); g.ball({ rx: r * 0.2, ry: r * 0.2, rz: r * 0.12, y: h * 0.93, z: ab * 0.88, segments: 7 }); g.pop(); }
}

/** A column on y = 0, its axis on the origin: square plinth, Attic base, 24 flutes, Composite capital. */
function columnPart(k, g, M) {
  return g.part((p) => {
    const R = G.colD / 2, top = R * 0.86, cap = 1.75, H = G.colH;
    p.mat(M.copper);
    if (!p.near) {
      k.lathe(p, { profile: [[R * 1.05, 0], [top, H - cap]], segments: 6 });
      k.lathe(p, { profile: [[top, H - cap], [top * 1.3, H - cap * 0.4], [top * 1.7, H]], segments: 4, start: 45, crease: 90 });
      return;
    }
    k.box(p, { w: R * 2.75, d: R * 2.75, h: 0.34, open: 'b' });
    const T = (y, r, R0, n = 5) => Array.from({ length: n }, (_, i) => { const a = (-90 + (180 * i) / (n - 1)) * Math.PI / 180; return [R0 + r * Math.cos(a), y + r + r * Math.sin(a)]; });
    k.lathe(p, { profile: [...T(0.34, 0.13, R * 1.2), [R * 1.12, 0.62], [R * 1.08, 0.7], ...T(0.72, 0.09, R * 1.06), [R * 1.02, 0.94], [R, 1.02]], segments: 20, crease: 50 });
    p.mat({ pattern: k.PATTERN.flutes, param: 24 });
    const ent = (t) => R + (top - R) * Math.max(0, (t - 0.3) / 0.7) ** 1.4;
    k.lathe(p, { profile: [0, 0.15, 0.3, 0.45, 0.6, 0.75, 0.88, 1].map((t) => [ent(t), 1.02 + (H - cap - 1.02) * t]), segments: 20, crease: 60 });
    p.mat({ ...M.copper });
    p.push().at(0, H - cap, 0);
    capital(k, p, top, cap);
    p.pop();
  });
}

/** Lattice of diagonal bars before a dark opening `w` x `h`, its foot on y. */
function lattice(k, g, M, { x = 0, y, w, h, z, round = false }) {
  g.push().at(x, y, z);
  g.mat(M.dark);
  g.face(k.openingOutline({ x: 0, y: 0, w, h, head: round ? 'round' : 'flat' }, 6).map((p) => [p[0], p[1], 0.02]));
  if (g.near) {
    g.mat(M.copper);
    const s = 0.36;
    for (const d of [1, -1]) for (let c = -w / 2 - h + s / 2; c < w / 2 + h; c += s) {
      // the bar x = c + d * y, cut by the frame
      let a = 0, b = h;
      const at = (t) => (d > 0 ? c + t : c + h - t), half = (t) => (round && t > h - w / 2 ? Math.sqrt(Math.max(0, (w / 2) ** 2 - (t - h + w / 2) ** 2)) : w / 2);
      while (a < b && Math.abs(at(a)) > half(a)) a += 0.04;
      while (b > a && Math.abs(at(b)) > half(b)) b -= 0.04;
      if (b - a < 0.15) continue;
      const W = 0.035;
      g.quad([at(a) - W, a, 0.06], [at(a) + W, a, 0.06], [at(b) + W, b, 0.06], [at(b) - W, b, 0.06]);
    }
  }
  g.pop();
}

/** A sunk or raised frame `w` x `h` round a panel, middle x, foot y. */
function frame(k, g, x, y, w, h, z = 0, b = 0.12, p = 0.07) {
  if (g.near) k.sweepV(g, { path: [[x - w / 2, y], [x - w / 2, y + h], [x + w / 2, y + h], [x + w / 2, y]], closed: true, z, profile: [[0, 0], [p, b * 0.3], [p * 0.7, b * 0.7], [0, b]] });
}

/** One face of the gate; its frame has z = 0 on the wall of the core and looks out of it. */
function face(k, g, M, T) {
  const { hw, span, spring, base, colX } = G, L = span / 2, crown = spring + L;
  g.mat(M.copper);
  if (g.far) k.wallOpenings(g, { x0: -hw, y0: base, w: hw * 2, h: G.colTop - base, holes: [{ x: 0, y: base, w: span, h: crown - base, head: 'round' }], depth: 0, segments: 8 });
  else plated(g, { x0: -hw, x1: hw, y0: base, y1: G.colTop, seed: T.seed, cut: (y) => (y < spring ? L : y >= crown + 0.1 ? 0 : Math.sqrt(Math.max(0, (L + 0.1) ** 2 - (y - spring) ** 2))) });
  if (g.far) return;
  g.mat(M.copper);
  // archivolt, impost
  const arc = [];
  for (const p of k.archPoints(span, L, g.seg(20, 10))) arc.push([p[0], spring + p[1]]);
  k.sweepV(g, { path: arc, z: 0, caps: true, profile: g.near ? [[0, 0], [0.16, 0], [0.16, 0.34], [0.22, 0.38], [0.22, 0.6], [0.32, 0.68], [0.32, 0.8], [0, 0.85]] : [[0, 0], [0.24, 0], [0.3, 0.85], [0, 0.85]] });
  for (const s of [-1, 1]) {
    const x0 = Math.min(s * L, s * hw), x1 = Math.max(s * L, s * hw);
    k.sweep(g, { path: [[x0, 0], [x1, 0]], y: spring - 0.55, caps: true, profile: [[0, 0], [0.08, 0], [0.1, 0.25], [0.3, 0.42], [0.3, 0.55], [0, 0.55]] });
    // the half pillars behind the columns
    for (const x of colX) k.box(g, { w: G.colD * 0.95, h: G.colTop - base, d: 0.22, x: s * x, y: base, z: 0.11, open: 'kbt' });
    const cx = (s * (colX[0] + colX[1])) / 2, pw = colX[1] - colX[0] - G.colD;
    // panels: the regiments over the impost, a plain sunk one behind the warrior
    frame(k, g, cx, 10.7, pw - 0.1, 2.3);
    frame(k, g, cx, base + 0.5, pw - 0.1, spring - base - 1.6, 0, 0.1, 0.05);
    k.box(g, { w: pw + 0.3, h: 0.14, d: 0.1, x: cx, y: 13.45, z: 0.05, open: 'k' });
    if (!g.near) {
      g.mat(M.dark);
      k.torus(g.push().at(cx, 15.0, 0.12).rotX(90), { R: 0.7, r: 0.22, segments: 8, tube: 3 });
      g.pop();
      g.mat(M.copper);
    } else {
      // the laurel festoon hanging between the capitals round a shield with a boss
      const n = 16, path = [], radii = [];
      for (let i = 0; i <= n; i++) { const t = i / n, a = Math.PI * (1 + t); path.push([cx + Math.cos(a) * 1.2, 15.62 + Math.sin(a) * 1.5, 0.14 + 0.08 * Math.sin(Math.PI * t)]); radii.push((0.13 + 0.15 * Math.sin(Math.PI * t)) * (i % 2 ? 1.12 : 0.9)); }
      k.tube(g, { path, radii, segments: 7 });
      g.push().at(cx, 15.15, 0.02).rotX(90);
      k.lathe(g, { profile: [[0.78, 0], [0.76, 0.1], [0.62, 0.14], [0.56, 0.08], [0.4, 0.13], [0.36, 0.2], [0.16, 0.24], [0, 0.34]], segments: 20 });
      g.pop();
    }
    // the pedestal of the warrior
    const wp = G.warrior;
    k.box(g, { w: wp.w + 0.3, h: 0.3, d: wp.d + 0.3, x: s * wp.x, y: base, z: wp.z, open: 'b' });
    k.box(g, { w: wp.w, h: wp.h - 0.45, d: wp.d, x: s * wp.x, y: base + 0.3, z: wp.z, open: 'bt' });
    k.box(g, { w: wp.w + 0.14, h: 0.15, d: wp.d + 0.14, x: s * wp.x, y: base + wp.h - 0.15, z: wp.z, open: '' });
    g.text({ text: T.guards[s < 0 ? 0 : 1], x: cx, y: 12.55, z: 0.03, h: 0.165, w: pw - 0.35, mat: M.gold });
  }
}

/** The plan of the entablature: along the core, forward over every pair of columns (kit order, closed). */
function entPlan() {
  const { hw, hd, colX, stand, colD, flankZ } = G, e = colD * 0.62, zf = hd + stand + e, xf = hw + stand + e, x0 = colX[0] - e, x1 = colX[1] + e, zz = flankZ + e;
  const q = [[x0, hd], [x0, zf], [x1, zf], [x1, zz], [xf, zz]];
  const right = [...q, ...q.slice().reverse().map(([x, z]) => [x, -z])];
  return [...right, ...right.map(([x, z]) => [-x, -z])];
}

/** A closed line with a point at least every `step` metres (its corners stay): the runs of dirt need vertices to hang on. */
function finely(path, step) {
  return path.flatMap((a, i) => { const b = path[(i + 1) % path.length], n = Math.max(1, Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / step)); return Array.from({ length: n }, (_, j) => [a[0] + (b[0] - a[0]) * j / n, a[1] + (b[1] - a[1]) * j / n]); });
}

/** How much of the sky a place on the gate sees, 1 = all of it: under the entablature, behind the columns and in the passage it is dark all day. */
function sky(x, y, z, nx, up, nz) {
  const { hw, hd, span, spring, colX, colD, colTop, entTop, ent, stand } = G, ax = Math.abs(x), az = Math.abs(z), step = (a, b, v) => { const t = Math.max(0, Math.min(1, (v - a) / (b - a))); return t * t * (3 - 2 * t); };
  let v = 1;
  if (ax < span / 2 + 0.03 && az < hd + 0.02 && y < spring + span / 2 + 0.1) return 0.82 - 0.36 * step(0, 0.8, 1 - az / hd) - 0.14 * step(spring - 2, spring + span / 2, y); // the passage
  if (y < colTop + 0.05) {
    const below = colTop - y, bay = az > hd - 0.1 && ax > colX[0] - colD && ax < hw + 0.3, flank = ax > hw - 0.1 && az < hd;
    if (az < hd + 0.6 && ax < hw + 0.6) { // the wall itself and what is on it
      v *= bay || flank ? 0.4 + 0.42 * step(0, 6.5, below) : 0.66 + 0.34 * step(0, 2.6, below);
      if (bay) v *= 1 - 0.16 * step(colD * 1.5, 0, Math.min(Math.abs(ax - colX[0]), Math.abs(ax - colX[1])));
    } else v *= 0.62 + 0.38 * step(0.2, 4.2, below);                                                               // the shafts and capitals
    if ((az > hd + 0.6 || ax > hw + 0.6) && below > 1.8) { // the inner side of a shaft looks at the wall
      const inward = az > hd + 0.6 ? -nz * Math.sign(z) : -nx * Math.sign(x);
      v *= 1 - 0.38 * step(-0.2, 0.9, inward);
    }
  } else if (y < entTop - 0.05) v *= up < -0.5 ? 0.42 : 1 - 0.42 * step(0.28, 0.6, (y - colTop) / ent) * (1 - step(0.74, 0.8, (y - colTop) / ent)); // the frieze under its corona
  if (up < -0.6) v *= 0.7;
  return v;
}

export function build(k, env) {
  const g = k.geo(env), M = materials(k), { hw, hd, base, colX, stand, span, spring, flankZ, colTop, entTop, top } = G;
  // the stylobate: two courses of red granite on both sides of the passage
  const bx0 = span / 2 - 0.05, bx1 = hw + stand + 1.15, bz = hd + stand + 1.15;
  g.mat(M.granite);
  for (const s of [-1, 1]) {
    k.box(g, { w: bx1 - bx0 + 0.3, h: 0.75, d: 2 * bz + 0.6, x: s * ((bx0 + bx1) / 2 + 0.15), y: 0, open: 'b' });
    k.box(g, { w: bx1 - bx0, h: base - 0.75, d: 2 * bz, x: (s * (bx0 + bx1)) / 2, y: 0.75, open: 'b' });
  }
  // the two faces
  for (const back of [false, true]) {
    g.push().at(0, 0, back ? -hd : hd).rotY(back ? 180 : 0);
    face(k, g, M, TEXTS[back ? 1 : 0]);
    g.pop();
  }
  // the flanks: an arched niche with a lattice at the foot, a square lattice over it
  for (const s of [-1, 1]) {
    g.push().at(s * hw, 0, 0).rotY(s * 90);
    g.mat(M.copper);
    const n = { x: 0, y: base + 0.35, w: 2.5, h: 7.4, head: 'round' }, foot = base + 8.25;
    if (g.far) k.wallOpenings(g, { x0: -hd, y0: base, w: hd * 2, h: colTop - base, holes: [], depth: 0 });
    else {
      // plain sheet round the niche, courses over it
      k.wallOpenings(g, { x0: -hd, y0: base, w: hd * 2, h: foot - base, holes: g.near ? [n] : [], depth: 0 });
      plated(g, { x0: -hd, x1: hd, y0: foot, y1: colTop, seed: 20 + s });
    }
    if (!g.far) {
      g.mat(M.copper);
      if (g.near) k.niche(g, { ...n, depth: 0.9, z: 0, floor: true });
      lattice(k, g, M, { y: base + 0.6, w: 1.5, h: 4.4, z: g.near ? -0.86 : 0.02, round: true });
      lattice(k, g, M, { y: 11.3, w: 1.9, h: 2.0, z: 0.0 });
      g.mat(M.copper);
      frame(k, g, 0, 11.3, 1.9, 2.0, 0, 0.18, 0.12);
      k.sweep(g, { path: [[-hd, 0], [hd, 0]], y: spring - 0.55, caps: true, profile: [[0, 0], [0.08, 0], [0.1, 0.25], [0.3, 0.42], [0.3, 0.55], [0, 0.55]] });
      for (const z of [-flankZ, flankZ]) k.box(g, { w: G.colD * 0.95, h: colTop - base, d: 0.22, x: z, y: base, z: 0.11, open: 'kbt' });
    }
    g.pop();
  }
  // the passage: its walls with a blind door, the coffered vault
  g.mat(M.copper);
  const px = span / 2;
  for (const s of [-1, 1]) { g.push().at(s * px, 0, 0).rotY(-s * 90); plated(g, { x0: -hd, x1: hd, y0: 0, y1: spring, width: 2, seed: 30 + s }); g.pop(); }
  g.mat(M.vault);
  k.vault(g, { w: span, rise: span / 2, z0: hd, z1: -hd, y: spring });
  if (!g.far) for (const s of [-1, 1]) {
    g.push().at(-s * px, 0, 0).rotY(s * 90);
    g.mat(M.copper);
    k.sweep(g, { path: [[-hd, 0], [hd, 0]], y: spring - 0.55, caps: false, profile: [[0, 0], [0.08, 0], [0.1, 0.25], [0.24, 0.42], [0.24, 0.55], [0, 0.55]] });
    g.mat(M.dark);
    g.face(k.openingOutline({ x: 0, y: base, w: 2.8, h: 6.0, head: 'round' }, 8).map((p) => [p[0], p[1], 0.02]));
    if (g.near) {
      g.mat(M.copper);
      const arc = [[-1.4, base]];
      for (const p of k.archPoints(2.8, 1.4, 10)) arc.push([p[0], base + 4.6 + p[1]]);
      arc.push([1.4, base]);
      k.sweepV(g, { path: arc, z: 0, caps: true, profile: [[0, 0], [0.12, 0.02], [0.12, 0.26], [0, 0.3]] });
      g.box({ w: 2.7, h: 3.0, d: 0.12, y: base, z: 0.08, open: 'k' });
    }
    g.pop();
  }
  // the columns
  const cols = [];
  for (const z of [hd + stand, -hd - stand]) for (const s of [-1, 1]) for (const x of colX) cols.push([s * x, z]);
  for (const s of [-1, 1]) for (const z of [-flankZ, flankZ]) cols.push([s * (hw + stand), z]);
  if (g.far) {
    g.mat(M.copper);
    for (const [x, z] of cols) k.box(g, { w: G.colD, h: G.colH, d: G.colD, x, y: base, z, open: 'bt' });
  } else {
    const part = columnPart(k, g, M);
    for (const [x, z] of cols) g.put(part, x, base, z);
  }
  // the entablature with its blocks over the pairs, their soffits and tops
  const plan = entPlan(), P = (y, up) => (up ? plan : plan.slice().reverse()).map(([x, z]) => [x, y, z]);
  g.mat(M.copper);
  k.sweep(g, { path: g.near ? finely(plan, 0.8) : plan, closed: true, y: colTop, crease: 40, profile: entProfile(G.ent, 0.95, !g.near) });
  g.face(P(colTop, false), { concave: true });
  g.face(P(entTop - 0.02, true), { concave: true });
  if (g.near) {
    // modillions under the corona
    const pitch = 0.98, y = colTop + G.ent * 0.7;
    for (let i = 0; i < plan.length; i++) {
      const a = plan[i], b = plan[(i + 1) % plan.length], dx = b[0] - a[0], dz = b[1] - a[1], len = Math.hypot(dx, dz), n = Math.floor((len + 0.5) / pitch);
      if (len < 1.2) continue;
      g.push().at(a[0], 0, a[1]).rotY((Math.atan2(-dz, dx) * 180) / Math.PI);
      for (let j = 0; j < n; j++) {
        const x = len / 2 + (j - (n - 1) / 2) * pitch;
        k.box(g, { w: 0.42, h: 0.2, d: 0.62, x, y: y + 0.14, z: 0.55, open: 'kt' });
        k.box(g, { w: 0.36, h: 0.16, d: 0.34, x, y, z: 0.42, open: 'kt' });
        g.push().at(x, y + 0.13, 0.72).rotZ(90);
        k.lathe(g, { profile: [[0, -0.19], [0.09, -0.19], [0.09, 0.19], [0, 0.19]], segments: 6, crease: 80 });
        g.pop();
      }
      g.pop();
    }
  }
  for (const s of [1, -1]) {
    g.push().at(0, 0, s * hd).rotY(s > 0 ? 0 : 180);
    g.text({ text: 'ПОВЕЛѢНIЕМЪ АЛЕКСАНДРА ПЕРВАГО', x: 0, y: colTop + G.ent * 0.375, z: 0.14, h: 0.6, w: (colX[0] - 1.1) * 2, mat: M.gold });
    g.pop();
  }
  // the attic: a plinth, the walls with their panels, the crowning moulding, the roof
  const T = G.attic, aw = G.atticW, ad = hd;
  if (g.far) k.box(g, { w: aw * 2, h: T, d: ad * 2, y: entTop, open: 'bt' });
  else for (const [q, w, d] of [[0, aw, ad], [90, ad, aw], [180, aw, ad], [270, ad, aw]]) { g.push().rotY(q).at(0, 0, d); plated(g, { x0: -w, x1: w, y0: entTop, y1: top, course: 1.04, width: 1.9, seed: 40 + q }); g.pop(); }
  const ring = [[-aw, ad], [aw, ad], [aw, -ad], [-aw, -ad]];
  g.mat(M.copper);
  if (!g.far) {
    const rim = g.near ? finely(ring, 0.8) : ring;
    k.sweep(g, { path: rim, closed: true, y: entTop, profile: [[0, 0], [0.28, 0], [0.28, 0.45], [0, 0.55]] });
    k.sweep(g, { path: rim, closed: true, y: top - 0.6, profile: g.near ? [[0, 0], [0.12, 0.06], [0.14, 0.2], [0.42, 0.34], [0.45, 0.5], [0.4, 0.6], [0, 0.6]] : [[0, 0], [0.42, 0.34], [0.42, 0.6], [0, 0.6]] });
    // the plinths of the geniuses before the attic, one under each pair
    const [q0, q1] = G.geniusAt;
    for (const s of [-1, 1]) for (const z of [1, -1]) k.box(g, { w: q1 - q0 + 1.6, h: G.geniusY - entTop, d: G.geniusZ + 0.7 - ad, x: (s * (q0 + q1)) / 2, y: entTop, z: (z * (G.geniusZ + 0.7 + ad)) / 2, open: 'b' });
  }
  for (const s of [1, -1]) {
    const t = TEXTS[s > 0 ? 0 : 1];
    g.push().at(0, 0, s * ad).rotY(s > 0 ? 0 : 180);
    if (!g.far) {
      frame(k, g, 0, entTop + 1.35, 9.6, 2.7, 0, 0.18, 0.1);
      g.text({ text: DEDICATION, x: 0, y: entTop + 3.4, z: 0.04, h: 0.4, w: 9.0, mat: M.gold });
      for (const q of [-1, 1]) {
        const x = (q * (G.geniusAt[0] + G.geniusAt[1])) / 2;
        frame(k, g, x, entTop + 1.35, 3.1, 2.7, 0, 0.16, 0.1);
        g.text({ text: t.battles[q < 0 ? 0 : 1], x, y: entTop + 2.95, z: 0.04, h: 0.38, w: 2.6, mat: M.gold });
      }
    }
    g.pop();
  }
  if (!g.far) for (const s of [-1, 1]) {
    // the three-light window of the museum in the end of the attic
    g.push().at(s * aw, entTop + 1.7, 0).rotY(s * 90);
    g.mat(M.glass);
    g.quad([-1.3, 0, 0.03], [1.3, 0, 0.03], [1.3, 1.7, 0.03], [-1.3, 1.7, 0.03]);
    g.mat(k.M.white || k.mat(k.KIND.flat, '#D9D7CC'));
    for (const x of [-1.3, -0.45, 0.45, 1.3]) k.box(g, { w: 0.09, h: 1.7, d: 0.08, x, z: 0.05, open: 'k' });
    for (const y of [0, 1.05, 1.62]) k.box(g, { w: 2.6, h: 0.08, d: 0.08, y, z: 0.05, open: 'k' });
    g.pop();
  }
  // a low hipped roof of green sheet, the arched plinth of the horses
  g.mat(M.roof);
  g.roof({ path: ring, y: top - 0.05, h: 1.25, run: hd - 0.15, inset: 0.1, mat: M.roof });
  g.mat(M.copper);
  const B = NARVA_BASE, arcP = [], nA = g.seg(24, 12, 8);
  for (let i = 0; i <= nA; i++) { const a = Math.PI * (i / nA); arcP.push([-Math.cos(a) * B.r, B.z + Math.sin(a) * B.d]); }
  arcP.push([B.r, B.z - B.back], [-B.r, B.z - B.back]);
  for (let i = 0; i < arcP.length; i++) { const a = arcP[i], b = arcP[(i + 1) % arcP.length]; g.quad([a[0], top, a[1]], [b[0], top, b[1]], [b[0], B.y, b[1]], [a[0], B.y, a[1]]); }
  g.mat(M.roof);
  g.face(arcP.map((p) => [p[0], B.y, p[1]]), { concave: true });
  // the hoods of the hatches beside it
  if (!g.far) for (const s of [-1, 1]) for (const [x, z] of [[7.5, 1.55], [7.9, -0.9]]) {
    k.box(g, { w: 1.05, h: 1.0, d: 0.6, x: s * x, z, y: top + 0.35, open: 'b' });
    k.box(g, { w: 1.2, h: 0.08, d: 0.75, x: s * x, z, y: top + 1.35 });
  }
  weathered(g, 0, { shade: sky, ledges: [spring - 0.3, colTop + G.ent * 0.3, colTop + G.ent * 0.68, entTop, entTop + 0.4, top - 0.5, NARVA_BASE.y] });
  return g;
}

export function collision(c) {
  const { hw, hd, stand, span, spring, base, colX, colD, flankZ, colTop, entTop, top } = G;
  const bx0 = span / 2 - 0.05, bx1 = hw + stand + 1.15, bz = hd + stand + 1.15;
  for (const s of [-1, 1]) {
    c.box({ x: (s * (bx0 + bx1)) / 2, z: 0, w: bx1 - bx0, d: bz * 2, y0: 0, y1: base });
    c.box({ x: (s * (hw + span / 2)) / 2, z: 0, w: hw - span / 2, d: hd * 2, y0: base, y1: top });
    c.box({ x: s * (hw + stand / 2), z: 0, w: stand + 1.6, d: flankZ * 2 + 2, y0: colTop, y1: entTop });
    for (const z of [-1, 1]) {
      for (const x of colX) c.box({ x: s * x, z: z * (hd + stand), w: colD, d: colD, y0: base, y1: colTop });
      c.box({ x: (s * (colX[0] + colX[1])) / 2, z: z * (hd + stand / 2), w: colX[1] - colX[0] + 2, d: stand + 1.6, y0: colTop, y1: entTop });
      c.box({ x: s * (hw + stand), z: z * flankZ, w: colD, d: colD, y0: base, y1: colTop });
      c.box({ x: s * G.warrior.x, z: z * (hd + G.warrior.z), w: G.warrior.w, d: G.warrior.d, y0: base, y1: base + 5.6 });
    }
  }
  c.box({ x: 0, z: 0, w: span, d: hd * 2, y0: spring + span / 2, y1: top });
}
