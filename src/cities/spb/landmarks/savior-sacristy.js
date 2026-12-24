/**
 * Часовня-ризница Иверской иконы — the sacristy of the Saviour on the Blood (Alfred Parland, 1907), Griboedov Canal 2a:
 * the church's small sister on the way from Konyushennaya Square to the church. Dossier: docs/style/landmarks.md §3.8a.
 *
 * Local frame: origin = the middle of the mapped square of 16.4 m (OSM -15746145), which is also the axis of the octagon;
 * +z = azimuth 282° (the canal, the porch), +x = 192° (south, the railing of the Mikhailovsky Garden).
 *
 * Measured: two street photographs (PastVu 1172382, 1341213) on one camera fit, scaled by the mapped front from pillar to
 * pillar (16.4 m); rms 7 px of 2400 to 3400. Heights below are counted from the zero of that fit, the roadway: the pavement
 * lies at `GROUND`, and `build` sets the model down by as much. Columns ±3.70 and ±5.30, porch columns ±1.13 and ±1.60, caps
 * 1.85, eaves 3.5, porch gable 5.6; octagon 7.4 m across the flats, windows 6.4 to 8.6, arches to 9.65, inner gables 10.8,
 * outer gables 11.95 with their valleys at 10.45, tip of the folded roof 14.55. The mapped octagon (11 m, 24 m high) is too big.
 * The sides and the back are partly seen (PastVu 596835, 976925), the rest of them is drawn after the front.
 */

export const OSM_ID = -15746145;
/** Axes of the free columns of the front arcade and of the pairs under the porch (each also at −x). */
export const ARCADE = [3.7, 5.3];
export const PORCH = [1.13, 1.6];
/** The pavement above the zero of the measured heights. */
export const GROUND = 0.145;
export const Y = { cap: 1.85, string: 2.82, eave: 3.52, porch: 5.6, sill: 6.39, head: 8.6, inner: 10.8, valley: 10.45, outer: 11.95, tip: 14.55, top: 16.34 };

export const meta = {
  id: 'savior-sacristy',
  name: 'Часовня-ризница Иверской иконы Божией Матери',
  replaces: [OSM_ID],
  at: { e: 749.355, n: 206.9 },
  facing: 282,
  ground: 'curb',
  radius: 12.5,
  height: Y.top - GROUND,
  midTo: 520, // low, beside the cathedral: a silhouette from here on
  glass: { use: 'church', look: [60, 60, 5, 20] },
  flood: { color: '#FFEBD0', strength: 0.75 },
  studio: { detail: [0.5, 3.4, 8, 9, 18, 4] },
};

const HALF = 8.2; // half of the mapped square
const A = 7.75; // plane of the arcade and of the side walls
const N = A - 0.42; // wall behind the columns
const P = 8.18; // front of the porch
const PW = 1.84; // half width of the porch
const BAYS = [2.9, 4.5, 6.1]; // middles of the bays of the arcade
const SPAN = 0.54, RING = 0.88, SPRING = 1.94; // small arches: inner and outer radius, centre
const END = 7.2; // the arcade meets the corner pillar
const AP = 3.66; // octagon: axis to the wall
const COL = 3.9; // octagon: axis to its corner columns
const T8 = Math.tan(Math.PI / 8);
const SILL = 0.655; // string under the windows, ring of the columns

function palette(k) {
  const K = k.KIND, PT = k.PATTERN;
  const brick = (hex) => k.mat(K.brick, hex, { pattern: PT.brick, param: 38 });
  return {
    drum: brick('#BE977E'), // facing brick of the octagon: pinkish buff
    wall: brick('#916B51'), // of the ground floor
    dark: brick('#6B4738'), // under the sills
    blind: brick('#6B443A'), // filled windows
    yellow: k.mat(K.brick, '#C99A5C'),
    brown: k.mat(K.brick, '#7A5040'),
    tan: k.mat(K.brick, '#BF9A80'),
    greenish: k.mat(K.glazed, '#85897A'),
    clay: k.mat(K.stone, '#8E6A52'), // moulded brick of the cornices
    drumDark: k.mat(K.brick, '#7D5648'),
    drumMid: k.mat(K.brick, '#AC8068'),
    columnClay: k.mat(K.stone, '#835C4C'),
    stone: k.mat(K.stone, '#D6CABA'),
    sooty: k.mat(K.stone, '#C6B8A7'),
    joint: k.mat(K.stone, '#A79A89'),
    chequer: k.mat(K.brick, '#A3754E'), // yellow and brown bricks seen from afar
    moulding: k.mat(K.stone, '#B5A491'), // of the same stone, dark with soot under the eaves
    granite: k.mat(K.stone, '#94786B'),
    roof: k.mat(K.roof, '#858580', { pattern: PT.seams, param: 55 }),
    star: k.mat(K.roof, '#7C7F79', { pattern: PT.seams, param: 48 }),
    roofPlain: k.mat(K.roof, '#7C7F79'),
    edge: k.mat(K.roof, '#3D413D'),
    iron: k.mat(K.iron, '#22282A'),
    oak: k.mat(K.wood, '#46302A', { pattern: PT.planks, param: 14 }),
    gold: k.M.gold,
    glass: k.M.glass,
    shade: k.mat(K.flat, '#2A2320'),
    mosaicGold: k.mat(K.glazed, '#CDA548'),
    mosaicGreen: k.mat(K.glazed, '#5E8C74'),
    mosaicRed: k.mat(K.glazed, '#8C3B2C'),
    skin: k.mat(K.flat, '#8E6442'),
    vent: k.mat(K.roof, '#8A908C'),
  };
}

export function build(k, env) {
  const g = k.geo(env);
  const M = palette(k);
  g.flood(1);
  g.push().at(0, -GROUND, 0);
  for (const s of [1, -1]) {
    g.push();
    if (s < 0) g.mirrorX();
    arcade(g, k, M);
    pillar(g, k, M);
    sideWall(g, k, M);
    g.pop();
  }
  backWall(g, k, M);
  cornices(g, k, M);
  roofs(g, k, M);
  porch(g, k, M);
  octagon(g, k, M);
  crown(g, k, M);
  g.pop();
  return g;
}

/* ------------------------------------------------------------------------------------------- small parts */

/** Points of an arc of radius `r` round (x, y), from the left (180°) over the top to the right, or part of it. */
function arcTop(x, y, r, n, a0 = 180, a1 = 0) {
  const out = [];
  for (let i = 0; i <= n; i++) {
    const a = ((a0 + ((a1 - a0) * i) / n) * Math.PI) / 180;
    out.push([x + r * Math.cos(a), y + r * Math.sin(a)]);
  }
  return out;
}

/** A front-view polygon given clockwise (left, over the top, right) drawn as a flat face towards +z. */
function flat(g, pts, z) {
  g.face(pts.map((p) => [p[0], p[1], z]).reverse(), { concave: true });
}

/** Bricks set on edge round an arch: `n` wedges from `r0`, by turns long and short, dark and light. */
function fan(g, M, { x = 0, y, z, r0, r1, r2, n, legs = 0 }) {
  if (g.far) return;
  if (g.mid) {
    g.mat(M.brown);
    const m = g.seg(8, 6);
    const o = arcTop(x, y, (r1 + r2) / 2, m), i = arcTop(x, y, r0, m);
    for (let j = 0; j < m; j++) g.quad([...i[j], z], [...i[j + 1], z], [...o[j + 1], z], [...o[j], z]);
    return;
  }
  for (let i = 0; i < n; i++) {
    const a1 = Math.PI * (1 - i / n), a0 = Math.PI * (1 - (i + 0.86) / n);
    g.mat(i % 2 ? M.tan : M.brown);
    const p = (a, q) => [x + q * Math.cos(a), y + q * Math.sin(a), z];
    g.quad(p(a0, r0), p(a0, i % 2 ? r1 : r2), p(a1, i % 2 ? r1 : r2), p(a1, r0));
  }
  // down the jambs, like quoins
  for (let i = 0; i < legs; i++) {
    g.mat(i % 2 ? M.brown : M.tan);
    const w = (i % 2 ? r2 : r1) - r0, h = 0.13;
    for (const s of [-1, 1]) g.quad([x + s * r0 - (s < 0 ? w : 0), y - (i + 1) * h + 0.015, z], [x + s * r0 + (s > 0 ? w : 0), y - (i + 1) * h + 0.015, z], [x + s * r0 + (s > 0 ? w : 0), y - i * h, z], [x + s * r0 - (s < 0 ? w : 0), y - i * h, z]);
  }
}

/** A cross of light bricks or of white stone on the plane `z`: arms `a` from the middle, `t` thick. */
function cross(g, x, y, z, a, t, d = 0) {
  const h = t / 2;
  const pts = [[-h, -a], [h, -a], [h, -h], [a, -h], [a, h], [h, h], [h, a], [-h, a], [-h, h], [-a, h], [-a, -h], [-h, -h]].map((p) => [x + p[0], y + p[1]]);
  if (d) g.extrude({ pts, z0: z - 0.01, z1: z + d, back: false });
  else g.face(pts.map((p) => [p[0], p[1], z]), { concave: true });
}

/** A column of white stone with its scalloped cushion capital: `r` radius, foot at y 0, abacus at `Y.cap`. */
function column(g, M, x, z, r, ring = true) {
  g.mat(M.stone);
  if (g.far) {
    g.box({ w: 2 * r, d: 2 * r, h: Y.cap, x, z, open: 'tbk' });
    return;
  }
  const n = g.seg(14, 7);
  const top = Y.cap - 0.24;
  const prof = [[r * 1.75, 0.05], [r * 1.75, 0.2], [r * 1.5, 0.25], [r * 1.12, 0.29], [r * 1.06, 0.36]];
  if (ring && g.near) prof.push([r * 1.03, SILL - 0.01], [r * 1.32, SILL + 0.01], [r * 1.32, SILL + 0.06], [r * 1.02, SILL + 0.08]);
  prof.push([r * 0.9, top - 0.05], [r * 1.12, top - 0.03], [r * 1.12, top]);
  g.lathe({ profile: prof, segments: n, x, z });
  // the cushion: three lobes hang on every side under a square slab
  const a = r * 1.5;
  if (g.near) {
    const lobe = [[a, Y.cap - 0.07], [-a, Y.cap - 0.07]];
    const rl = a / 3;
    for (let i = 0; i < 3; i++) for (let j = 0; j <= 5; j++) lobe.push([-a + rl * (2 * i + 1) - rl * Math.cos((j / 5) * Math.PI), top + 0.06 - rl * 0.9 * Math.sin((j / 5) * Math.PI)]);
    for (const turn of [0, 90]) {
      g.push().at(x, 0, z).rotY(turn);
      g.extrude({ pts: lobe, z0: -a * (turn ? 0.97 : 1), z1: a * (turn ? 0.97 : 1) });
      g.pop();
    }
  } else g.box({ w: 2 * a, d: 2 * a, h: 0.18, x, z, y: top, open: 't' });
  g.box({ w: 2 * a + 0.05, d: 2 * a + 0.05, h: 0.075, x, z, y: Y.cap - 0.075 });
}

/** A round-headed window behind iron: a real recess near by, the shape of the glass on the wall from afar. */
function roundWindow(g, k, M, { x, y, z, w, h, mat, reveal = 0.2, bars = [2, 3], frame = 0.05 }) {
  if (g.near) {
    g.mat(mat).window({ x, y, z, w, h, head: 'round', reveal, frame, bars, frameMat: M.iron, sill: false, surround: false, lit: 0.13 });
    grille(g, M, x, y, z - reveal * 0.4, w, h);
  } else g.mat(M.glass).face(k.openingOutline({ x, y, w, h, head: 'round' }, 7).map((p) => [p[0], p[1], z + 0.02]));
}

/** The scrolled iron grille in a round-headed window, `w` wide, from `y` up to `y + h`. */
function grille(g, M, x, y, z, w, h) {
  if (!g.near) return;
  g.mat(M.iron);
  const r = w / 2, ys = y + h - r, t = 0.018;
  for (const f of [-0.5, 0, 0.5]) g.box({ w: t, h: h - r + Math.sqrt(r * r - (f * r) ** 2) - 0.02, d: t, x: x + f * r, y, z, open: 'bt' });
  for (const yy of [y + h * 0.24, ys]) g.box({ w: w - 0.03, h: t, d: t, x, y: yy, z, open: 'lr' });
  // scrolls in pairs
  const rs = w * 0.105;
  for (let yy = y + rs * 1.6; yy < ys + r * 0.4; yy += rs * 2.5) {
    for (const s of [-1, 1]) {
      for (const f of [0.25, 0.72]) {
        const cx = x + s * f * r;
        if (Math.hypot(cx - x, Math.max(0, yy - ys)) > r - rs) continue;
        const path = [];
        for (let i = 0; i <= 7; i++) {
          const a = (i / 7) * 5.2 + (s > 0 ? 0 : Math.PI), q = rs * (1 - 0.09 * i);
          path.push([cx + s * q * Math.cos(a), yy + q * Math.sin(a), z]);
        }
        g.tube({ path, r: 0.009, segments: 3 });
      }
    }
  }
}

/* --------------------------------------------------------------------------------------------- the front */

/** Moulded courses under the eaves, [out, up from the string]: string, bricks, two steps of moulded brick, stone, eave. */
const TOP = {
  string: [[0, 0], [0.07, 0], [0.07, 0.05], [0.03, 0.05]],
  clay: [[0.03, 0.24], [0.09, 0.24], [0.09, 0.3], [0.15, 0.33], [0.15, 0.39]],
  stone: [[0.15, 0.39], [0.24, 0.41], [0.24, 0.51]],
  dent: [[0.24, 0.51], [0.27, 0.52], [0.27, 0.62]],
  eave: [[0.27, 0.62], [0.42, 0.64], [0.42, 0.7]],
};

/** The brick arcade right of the porch: three bays, two free columns, the wall behind them. */
function arcade(g, k, M) {
  const n = g.seg(14, 7, 4);
  const x0 = PW, x1 = END;
  // brick above the arches and the two end piers, one sheet with three open arches
  const pts = [[x0, 0], [x0, Y.string + 0.24], [x1, Y.string + 0.24], [x1, 0], [BAYS[2] + SPAN, 0]];
  for (const c of BAYS.slice().reverse()) {
    if (c !== BAYS[2]) pts.push([c + SPAN, Y.cap]);
    pts.push(...arcTop(c, SPRING, SPAN, n, 0, 180));
    pts.push([c - SPAN, c === BAYS[0] ? 0 : Y.cap]);
  }
  g.mat(M.wall);
  flat(g, pts, A);
  if (g.far) {
    g.mat(M.dark).box({ w: x1 - x0, h: 2.45, d: 0.05, x: (x0 + x1) / 2, y: 0, z: N, open: 'kbt' });
    g.mat(M.stone);
    for (const c of BAYS) {
      const o = arcTop(c, SPRING, RING * 0.94, 4), i = arcTop(c, SPRING, SPAN, 4);
      for (let j = 0; j < 4; j++) g.quad([...i[j], A + 0.03], [...i[j + 1], A + 0.03], [...o[j + 1], A + 0.03], [...o[j], A + 0.03]);
    }
    for (const x of ARCADE) column(g, M, x, A - 0.16, 0.13);
    return;
  }
  // the white arches in one band; they cut into each other over the columns
  g.mat(M.stone);
  const zs = A + 0.035;
  const half = 0.8, dv = Math.sqrt(RING * RING - half * half), low = 0.31, xl = Math.sqrt(RING * RING - low * low);
  const deg = (dy, dx) => (Math.atan2(dy, dx) * 180) / Math.PI;
  BAYS.forEach((c, b) => {
    const first = b === 0, last = b === 2;
    const aL = first ? 180 - deg(low, xl) : 180 - deg(dv, half), aR = last ? deg(low, xl) : deg(dv, half);
    const ring = [];
    if (first) ring.push([x0, Y.cap], [x0, SPRING + low]);
    else ring.push([c - half, Y.cap]);
    ring.push(...arcTop(c, SPRING, RING, n, aL, aR));
    if (last) ring.push([x1, SPRING + low], [x1, Y.cap]);
    else ring.push([c + half, Y.cap]);
    ring.push([c + SPAN, Y.cap], ...arcTop(c, SPRING, SPAN, n, 0, 180), [c - SPAN, Y.cap]);
    flat(g, ring, zs);
    // soffit and reveals
    g.ao(0.72);
    const inner = [[c - SPAN, Y.cap], ...arcTop(c, SPRING, SPAN, n), [c + SPAN, Y.cap]];
    for (let j = 0; j + 1 < inner.length; j++) {
      const p = inner[j], q = inner[j + 1];
      g.quad([p[0], p[1], N], [q[0], q[1], N], [q[0], q[1], zs], [p[0], p[1], zs]);
    }
    if (!last) g.quad([c + SPAN, Y.cap, N], [c + SPAN + 0.52, Y.cap, N], [c + SPAN + 0.52, Y.cap, zs], [c + SPAN, Y.cap, zs]);
    if (first) g.mat(M.wall).quad([c - SPAN, 0, N], [c - SPAN, Y.cap, N], [c - SPAN, Y.cap, A], [c - SPAN, 0, A]);
    if (last) g.mat(M.wall).quad([c + SPAN, 0, A], [c + SPAN, Y.cap, A], [c + SPAN, Y.cap, N], [c + SPAN, 0, N]);
    g.mat(M.stone).ao(1);
    if (g.near) {
      // joints of the voussoirs
      const m = 11;
      g.mat(M.joint).ao(0.95);
      for (let j = 0; j <= m; j++) {
        const a = Math.PI * (j / m);
        if (RING * Math.abs(Math.cos(a)) > half - 0.01) continue;
        const u = [Math.cos(a), Math.sin(a)], w = 0.006;
        const q = (r, s) => [c + r * u[0] - s * w * u[1], SPRING + r * u[1] + s * w * u[0], zs + 0.004];
        g.quad(q(SPAN, -1), q(RING, -1), q(RING, 1), q(SPAN, 1));
      }
      g.mat(M.stone).ao(1);
    }
  });
  // the wall behind the columns: a window next to the porch, two filled ones, the sill, a darker foot
  const wx0 = BAYS[0] - SPAN, wx1 = BAYS[2] + SPAN;
  const W = { w: 0.58, y: 0.8, h: 1.42 };
  g.mat(M.wall).ao(0.8);
  g.wallOpenings({ x0: wx0, y0: SILL, w: wx1 - wx0, h: SPRING + SPAN - SILL, z: N, depth: 0, holes: g.near ? BAYS.map((x) => ({ x, y: W.y, w: W.w, h: W.h, head: 'round' })) : [], segments: g.seg(10, 6) });
  BAYS.forEach((x, b) => {
    fan(g, M, { x, y: W.y + W.h - W.w / 2, z: N + 0.008, r0: W.w / 2, r1: 0.41, r2: 0.47, n: 13, legs: 3 });
    if (b === 0) {
      g.ao(0.8);
      roundWindow(g, k, M, { ...W, x, z: N, mat: M.wall, reveal: 0.16, frame: 0.045 });
    } else if (g.near) {
      const o = k.openingOutline({ x, ...W, head: 'round' }, g.seg(10, 6));
      g.mat(M.blind).ao(0.75);
      g.face(o.map((p) => [p[0], p[1], N - 0.09]), { concave: true });
      g.ao(0.6);
      for (let j = 0; j < o.length; j++) {
        const p = o[j], q = o[(j + 1) % o.length];
        g.quad([p[0], p[1], N], [q[0], q[1], N], [q[0], q[1], N - 0.09], [p[0], p[1], N - 0.09]);
      }
      g.mat(M.greenish).ao(0.8);
      cross(g, x, W.y + W.h - 0.26, N - 0.08, 0.13, 0.085);
    } else {
      g.mat(M.blind).ao(0.75).face(k.openingOutline({ x, ...W, head: 'round' }, 6).map((p) => [p[0], p[1], N + 0.02]), { concave: true });
    }
  });
  g.mat(M.dark).ao(0.75).box({ w: wx1 - wx0, h: SILL + 0.01, d: 0.05, x: (wx0 + wx1) / 2, y: 0, z: N + 0.025, open: 'kbtlr' });
  g.mat(M.stone).ao(0.85).box({ w: wx1 - wx0, h: 0.055, d: 0.12, x: (wx0 + wx1) / 2, y: SILL, z: N + 0.06, open: 'klr' });
  g.box({ w: wx1 - wx0, h: 0.29, d: 0.12, x: (wx0 + wx1) / 2, y: 0, z: N + 0.06, open: 'kblr' });
  g.ao(1);
  for (const [a, b] of [[x0, wx0], [wx1, x1]]) {
    g.mat(M.stone).box({ w: b - a, h: 0.29, d: 0.05, x: (a + b) / 2, z: A + 0.025, y: 0, open: 'kb' });
    if (!g.near) continue;
    // a course of light bricks and a glazed cross on the piers
    g.mat(M.yellow).quad([a, 1.55, A + 0.006], [b, 1.55, A + 0.006], [b, 1.63, A + 0.006], [a, 1.63, A + 0.006]);
    g.mat(M.greenish);
    cross(g, (a + b) / 2, 1.28, A + 0.006, 0.12, 0.08);
  }
  for (const x of ARCADE) column(g, M, x, A - 0.16, 0.125);
  // light crosses in the spandrels
  if (g.near) {
    g.mat(M.yellow);
    for (const x of [2.11, ...ARCADE, 6.95]) cross(g, x, 2.63, A + 0.006, 0.13, 0.085);
  }
}

/** String, chequered bricks, moulded courses and the eave: a run along the plan `path` (left to right from outside). */
function wallTop(g, M, path) {
  const y = Y.string;
  if (g.far) {
    g.mat(M.clay).sweep({ path, y, profile: [[0, 0.1], [0.2, 0.4], [0.42, 0.64], [0.42, 0.7]], caps: false });
    return;
  }
  g.mat(M.stone).sweep({ path, y, profile: g.near ? TOP.string : [[0, 0], [0.07, 0], [0.07, 0.05]], caps: false });
  if (g.near) {
    // light and dark bricks by turns
    for (let i = 0; i + 1 < path.length; i++) {
      const a = path[i], b = path[i + 1], len = Math.hypot(b[0] - a[0], b[1] - a[1]);
      const m = Math.max(2, 2 * Math.round(len / 0.36) + 1), nx = -(b[1] - a[1]) / len, nz = (b[0] - a[0]) / len;
      for (let j = 0; j < m; j++) {
        const u0 = j / m, u1 = (j + 1) / m, d = 0.012;
        const p = (u, up) => [a[0] + (b[0] - a[0]) * u + nx * d, y + up, a[1] + (b[1] - a[1]) * u + nz * d];
        g.mat(j % 2 ? M.brown : M.yellow);
        g.quad(p(u0, 0.055), p(u1, 0.055), p(u1, 0.24), p(u0, 0.24));
      }
    }
  } else {
    g.mat(M.chequer).sweep({ path, y, profile: [[0.012, 0.05], [0.012, 0.24]], caps: false });
  }
  if (g.near) {
    g.mat(M.clay).sweep({ path, y, profile: TOP.clay, caps: false });
    g.mat(M.moulding).sweep({ path, y, profile: TOP.stone, caps: false });
    g.mat({ ...M.clay, pattern: 10, param: 9 }).sweep({ path, y, profile: TOP.dent, caps: false });
  } else {
    g.mat(M.clay).sweep({ path, y, profile: [[0, 0.24], [0.15, 0.34], [0.15, 0.39]], caps: false });
    g.mat(M.moulding).sweep({ path, y, profile: [[0.15, 0.39], [0.25, 0.41], [0.27, 0.62]], caps: false });
  }
  g.mat(M.edge).ao(0.9).sweep({ path, y, profile: TOP.eave, caps: false });
  g.ao(1);
}

function cornices(g, k, M) {
  for (const s of [1, -1]) {
    const run = [[PW, A], [END, A]];
    wallTop(g, M, s > 0 ? run : run.map((p) => [-p[0], p[1]]).reverse());
  }
  wallTop(g, M, [[A, END], [A, -A], [-A, -A], [-A, END]]);
}

/** The square pillar at the corner of the front: granite, courses of stone and brick, sunk panels, a stone finial. */
function pillar(g, k, M) {
  const c = HALF - 0.565, q = Math.SQRT2;
  g.push().at(c, 0, c);
  const sq = (mat, prof) => g.mat(mat).lathe({ profile: prof.map((p) => [(p[0] / 2) * q, p[1]]), sides: 4, crease: 20 });
  if (g.far) {
    sq(M.granite, [[1.13, 0], [1.13, 0.68], [0.9, 0.68]]);
    sq(M.wall, [[0.9, 0.68], [0.9, 3.8]]);
    sq(M.stone, [[0.9, 3.8], [1.24, 3.8], [1.24, 4.1], [0.72, 4.3], [0.56, 4.7], [0, 4.93]]);
    g.pop();
    return;
  }
  sq(M.granite, [[1.13, 0], [1.13, 0.655], [0.9, 0.655]]);
  const round = (w, y, h, p, n = g.near ? 5 : 2) => Array.from({ length: n + 1 }, (_, i) => [w + 2 * p * Math.sin((i / n) * Math.PI), y + (h * (1 - Math.cos((i / n) * Math.PI))) / 2]);
  sq(M.stone, [[1.08, 0.655], [1.08, 0.83], [1.0, 0.83], ...round(1.02, 0.835, 0.13, 0.05), [0.94, 0.97], ...round(0.92, 0.975, 0.05, 0.025), [0.88, 1.03]]);
  sq(M.wall, [[0.88, 1.03], [0.88, 1.26]]);
  sq(M.stone, [[0.88, 1.26], [0.98, 1.26], [0.98, 1.31], [0.88, 1.32]]);
  sq(M.wall, [[0.88, 1.31], [0.88, 2.82]]);
  sq(M.stone, [[0.88, 2.82], [0.98, 2.82], [0.98, 2.875], [0.88, 2.885]]);
  sq(M.wall, [[0.88, 2.88], [0.88, 3.05]]);
  sq(M.stone, [[0.88, 3.05], [0.97, 3.05], [0.97, 3.1], [0.88, 3.12], [0.88, 3.2]]);
  sq(M.sooty, [[0.92, 3.2], [1.04, 3.48], [1.1, 3.5], [1.1, 3.55], [0.9, 3.57]]);
  sq(M.tan, [[0.9, 3.57], [0.9, 3.74]]);
  sq(M.stone, [[0.9, 3.74], [1.0, 3.76], [1.0, 3.83], [1.06, 3.83]]);
  sq({ ...M.clay, pattern: 10, param: 13 }, [[1.06, 3.83], [1.06, 3.965]]);
  sq(M.sooty, [[1.06, 3.965], [1.25, 3.99], [1.25, 4.08], [1.14, 4.14], [0.84, 4.2], [0.76, 4.27], [0.7, 4.27], [0.7, 4.41], ...round(0.63, 4.41, 0.14, 0.04), [0.53, 4.57], [0.5, 4.64], ...round(0.54, 4.65, 0.05, 0.02, 2), [0.52, 4.73], [0, 4.93]]);
  if (g.near) {
    for (const [ry, both] of [[0, true], [90, true], [-90, false], [180, false]]) {
      g.push().rotY(ry);
      const z = 0.44;
      // two cloths of stone hang under the upper string
      g.mat(M.sooty);
      for (const s of [-1, 1]) {
        const pts = [[s * 0.235 - 0.21, 3.49], [s * 0.235 + 0.21, 3.49]];
        for (let i = 0; i <= 8; i++) pts.push([s * 0.235 + 0.21 * Math.cos((i / 8) * Math.PI), 3.38 - 0.22 * Math.sin((i / 8) * Math.PI)]);
        g.extrude({ pts: pts.slice().reverse(), z0: z - 0.02, z1: z + 0.1, back: false });
      }
      g.mat(M.yellow);
      for (let i = -2; i <= 2; i++) g.box({ w: 0.075, h: 0.15, d: 0.03, x: i * 0.17, y: 3.58, z: z + 0.02, open: 'kb' });
      if (both) {
        for (let i = 0; i < 3; i++) g.mat(i % 2 ? M.brown : M.yellow).box({ w: 0.14, h: 0.17, d: 0.02, x: -0.22 + i * 0.22, y: 1.06, z: z + 0.01, open: 'kb' });
        g.mat(M.yellow).box({ w: 0.89, h: 0.085, d: 0.02, y: 2.0, z: z + 0.01, open: 'k' });
        // a tile of coloured mosaic above, a slab of stone below, both sunk in a frame of brick
        for (const [y, h, kind] of [[1.455, 0.4, 0], [2.24, 0.36, 1]]) {
          g.mat(M.dark).ao(0.7).box({ w: 0.5, h: h + 0.1, d: 0.012, y: y - 0.05, z: z + 0.006, open: 'k' }).ao(1);
          g.mat(kind ? M.mosaicGreen : M.granite).box({ w: 0.37, h, d: 0.012, y, z: z + 0.018, open: 'k' });
          if (!kind) continue;
          g.mat(M.mosaicGold);
          for (let i = 0; i < 6; i++) {
            const a = (i / 6) * 2 * Math.PI, cx = 0.095 * Math.cos(a), cy = y + h / 2 + 0.095 * Math.sin(a);
            g.face([[cx - 0.035, cy, z + 0.027], [cx, cy - 0.035, z + 0.027], [cx + 0.035, cy, z + 0.027], [cx, cy + 0.035, z + 0.027]]);
          }
          g.mat(M.mosaicRed).face([[-0.04, y + h / 2, z + 0.027], [0, y + h / 2 - 0.04, z + 0.027], [0.04, y + h / 2, z + 0.027], [0, y + h / 2 + 0.04, z + 0.027]]);
        }
      }
      g.pop();
    }
  }
  g.pop();
}

/* ---------------------------------------------------------------------------------------- sides and back */

/** One storey of brick with round windows under fans of light bricks: `xs` = middles, along the wall `len` from x 0. */
function plainWall(g, k, M, len, xs) {
  const W = { w: 0.7, y: 0.85, h: 1.55 };
  const top = Y.string + 0.24;
  g.mat(M.wall).wallOpenings({ x0: 0, y0: 0, w: len, h: top, z: 0, depth: 0, holes: g.near ? xs.map((x) => ({ x, ...W, head: 'round' })) : [], segments: g.seg(10, 6) });
  if (g.far) return;
  for (const x of xs) {
    fan(g, M, { x, y: W.y + W.h - W.w / 2, z: 0.008, r0: W.w / 2, r1: 0.5, r2: 0.58, n: 13, legs: 3 });
    roundWindow(g, k, M, { ...W, x, z: 0, mat: M.wall });
    g.mat(M.stone).box({ w: W.w + 0.2, h: 0.05, d: 0.08, x, y: W.y - 0.05, z: 0.04, open: 'k' });
  }
  g.mat(M.stone).box({ w: len, h: 0.29, d: 0.06, x: len / 2, y: 0, z: 0.03, open: 'kb' });
  g.mat(M.dark).box({ w: len, h: 0.45, d: 0.03, x: len / 2, y: 0.29, z: 0.015, open: 'kb' });
  if (g.near) {
    g.mat(M.yellow).quad([0, 1.55, 0.006], [len, 1.55, 0.006], [len, 1.63, 0.006], [0, 1.63, 0.006]);
    g.mat(M.greenish);
    for (let i = 0; i + 1 < xs.length; i++) cross(g, (xs[i] + xs[i + 1]) / 2, 2.35, 0.006, 0.13, 0.085);
  }
}

function sideWall(g, k, M) {
  const len = END + A;
  g.push().at(A, 0, END).rotY(90);
  const xs = [1.5, 3.7, 5.9, 8.1, 10.3, 12.5];
  plainWall(g, k, M, len, g.far ? [] : xs);
  g.pop();
}

function backWall(g, k, M) {
  g.push().at(A, 0, -A).rotY(180);
  plainWall(g, k, M, 2 * A, g.far ? [] : [2.6, 5.2, 7.75, 10.3, 12.9]);
  g.pop();
}

/* ------------------------------------------------------------------------------------------------ roofs */

/** One side of a square hip, from the half width `a` at `ya` up to `b` at `yb`, facing +z. */
function slope(g, a, ya, b, yb) {
  g.quad([-a, ya, a], [a, ya, a], [b, yb, b], [-b, yb, b]);
}

function roofs(g, k, M) {
  const e = A + 0.42, ye = Y.eave, gu = 7.28, yg = 3.77;
  const inn = 3.3, yi = 4.98;
  g.mat(M.roof).flood(0.5);
  for (let i = 0; i < 4; i++) {
    g.push().rotY(i * 90);
    if (g.far) slope(g, e, ye, inn, yi);
    else {
      slope(g, e, ye, gu, yg);
      g.mat(M.edge).quad([-gu, yg, gu], [gu, yg, gu], [gu, yg + 0.1, gu], [-gu, yg + 0.1, gu]);
      g.mat(M.roof);
      slope(g, gu, yg + 0.1, inn, yi);
    }
    // the light over each corner of the room: a low box with a hip, half sunk in the octagon
    g.push().rotY(45).at(0, 0, 2.85 * Math.SQRT2).rotY(-45);
    const w = 1.36, y0 = 4.1, y1 = 5.14;
    if (g.far) g.mat(M.clay).box({ w: 2 * w, d: 2 * w, h: y1 - y0, y: y0, open: 'tb' });
    else {
      g.mat(M.clay).box({ w: 2 * w - 0.34, d: 2 * w - 0.34, h: y1 - 0.2 - y0, y: y0, open: 'tb' });
      g.mat(M.stone).box({ w: 2 * w - 0.2, d: 2 * w - 0.2, h: 0.13, y: y1 - 0.21, open: 't' });
      g.mat(M.edge).box({ w: 2 * w, d: 2 * w, h: 0.08, y: y1 - 0.08, open: 't' });
    }
    g.mat(M.roof);
    for (let j = 0; j < 4; j++) {
      g.push().rotY(j * 90);
      g.face([[-w, y1, w], [w, y1, w], [0, 6.04, 0]]);
      g.pop();
    }
    g.pop();
    g.pop();
  }
  if (g.near) {
    g.mat(M.vent);
    for (const [x, z] of [[-5.4, 5.9], [5.2, -5.7], [-6.1, 3.2]]) {
      g.cyl({ r: 0.09, h: 0.55, x, y: 3.9, z, segments: 8 });
      g.lathe({ profile: [[0.16, 4.42], [0.16, 4.46], [0, 4.56]], x, z, segments: 8 });
    }
  }
  g.flood(1);
}

/* ------------------------------------------------------------------------------------------------ porch */

/** Inner edge of the moulding of the porch gable, from the left foot over the tip to the right foot. */
function gablePath() {
  const l = [[-1.215, 3.16], [-1.215, 3.885], [-1.16, 4.03], [-1.07, 4.12], [-0.93, 4.155], [-0.82, 4.155]];
  return [...l, [0, 5.04], ...l.map((p) => [-p[0], p[1]]).reverse()];
}

/** The path moved outwards by `d` (mitred). */
function grow(path, d) {
  return path.map((p, i) => {
    const a = path[Math.max(0, i - 1)], b = path[Math.min(path.length - 1, i + 1)];
    const u = [p[0] - a[0], p[1] - a[1]], v = [b[0] - p[0], b[1] - p[1]];
    const nu = i ? norm([-u[1], u[0]]) : null, nv = i < path.length - 1 ? norm([-v[1], v[0]]) : null;
    if (!nu || !nv) return [p[0] + (nu || nv)[0] * d, p[1] + (nu || nv)[1] * d];
    const m = norm([nu[0] + nv[0], nu[1] + nv[1]]), c = m[0] * nu[0] + m[1] * nu[1];
    return [p[0] + (m[0] * d) / Math.max(0.3, c), p[1] + (m[1] * d) / Math.max(0.3, c)];
  });
}
const norm = (v) => {
  const l = Math.hypot(v[0], v[1]) || 1;
  return [v[0] / l, v[1] / l];
};

/** Little blocks in a groove: every `step` metres along a front-view path, `w` wide, from `o0` to `o1` outwards. */
function blocks(g, path, { step, w, o0, o1, z0, z1 }) {
  let rest = step / 2;
  for (let i = 0; i + 1 < path.length; i++) {
    const a = path[i], b = path[i + 1], len = Math.hypot(b[0] - a[0], b[1] - a[1]);
    const t = [(b[0] - a[0]) / len, (b[1] - a[1]) / len], n = [-t[1], t[0]];
    for (; rest < len; rest += step) {
      const c = [a[0] + t[0] * rest, a[1] + t[1] * rest];
      const q = (s, o) => [c[0] + (t[0] * s * w) / 2 + n[0] * o, c[1] + (t[1] * s * w) / 2 + n[1] * o];
      const p = [q(-1, o0), q(1, o0), q(1, o1), q(-1, o1)];
      g.face(p.map((v) => [...v, z1]));
      for (let j = 0; j < 4; j++) {
        if (j === 2) continue;
        const u = p[j], v = p[(j + 1) % 4];
        g.quad([...v, z1], [...u, z1], [...u, z0], [...v, z0]);
      }
    }
    rest -= len;
  }
}

function porch(g, k, M) {
  const path = gablePath(), out = grow(path, 0.385);
  const r = 0.89, ro = 1.21, yc = 2.36, imp = [Y.cap, 2.34];
  const n = g.seg(18, 9, 5);
  const back = AP - 0.05;
  // the brick front over the imposts, open for the arch
  g.mat(M.wall);
  const field = [[-PW, imp[1]], [-PW, 3.6], ...path.filter((p) => p[1] > 3.6), [PW, 3.6], [PW, imp[1]], [r, imp[1]], ...arcTop(0, yc, r, n, 0, 180), [-r, imp[1]]];
  flat(g, field, P);
  // its two flanks and the walls behind the columns
  for (const s of [-1, 1]) {
    const x = s * PW;
    g.mat(M.wall);
    if (s > 0) g.quad([x, Y.cap, P], [x, Y.cap, A], [x, 3.6, A], [x, 3.6, P]);
    else g.quad([x, Y.cap, A], [x, Y.cap, P], [x, 3.6, P], [x, 3.6, A]);
    const zb = A - 0.12;
    g.mat(M.dark).ao(0.65);
    const x0 = Math.min(s * r, s * (PW + 0.0)), x1 = Math.max(s * r, s * PW);
    g.quad([x0, 0, zb], [x1, 0, zb], [x1, Y.cap, zb], [x0, Y.cap, zb]);
    g.ao(1);
    // impost of white stone on two columns
    g.mat(M.stone);
    const w = PW + 0.02 - r, cx = s * (r + w / 2);
    g.box({ w, h: imp[1] - imp[0], d: P + 0.05 - A + 0.12, x: cx, y: imp[0], z: (P + 0.05 + A - 0.12) / 2, open: 'k' });
    if (!g.far) {
      g.box({ w: w + 0.05, h: 0.05, d: 0.6, x: cx + s * 0.01, y: imp[1] - 0.03, z: P - 0.22, open: 'k' });
      g.box({ w: w + 0.05, h: 0.045, d: 0.6, x: cx + s * 0.01, y: imp[0], z: P - 0.22, open: 'k' });
      g.box({ w: PW - r, h: 0.27, d: 0.16, x: s * (r + PW) / 2, y: 0, z: zb + 0.08, open: 'kb' });
    }
    for (const c of PORCH) column(g, M, s * c, P - 0.14, 0.135);
    // the foot of the gable on the pier
    // the foot of the gable turns outwards into the cornice of the wall
    const fx = s * 1.62, wr = 0.62;
    if (g.far) continue;
    g.mat(M.edge).box({ w: wr + 0.12, h: 0.05, d: P + 0.36 - A, x: fx + s * 0.06, y: 3.42, z: (P + 0.36 + A) / 2, open: 'k' });
    g.mat({ ...M.clay, pattern: 10, param: 9 }).box({ w: wr + 0.04, h: 0.12, d: P + 0.2 - A, x: fx + s * 0.02, y: 3.3, z: (P + 0.2 + A) / 2, open: 'k' });
    g.mat(M.moulding).box({ w: wr + 0.02, h: 0.1, d: P + 0.17 - A, x: fx + s * 0.01, y: 3.2, z: (P + 0.17 + A) / 2, open: 'k' });
    g.box({ w: wr - 0.06, h: 0.08, d: P + 0.09 - A, x: fx - s * 0.02, y: 3.12, z: (P + 0.09 + A) / 2, open: 'k' });
    g.box({ w: 0.76, h: 0.04, d: P + 0.34 - A, x: s * 1.58, y: 3.125, z: (P + 0.34 + A) / 2, open: 'k' });
    // the side of the pier between the arcade and the wall under the impost
    g.mat(M.wall);
    if (s > 0) g.quad([PW, 0, A], [PW, 0, zb], [PW, Y.cap, zb], [PW, Y.cap, A]);
    else g.quad([-PW, 0, zb], [-PW, 0, A], [-PW, Y.cap, A], [-PW, Y.cap, zb]);
    if (g.near) {
      // a small baluster at the edge, a cross of light bricks
      g.mat(M.stone).lathe({ profile: [[0.07, 2.36], [0.07, 2.47], [0.045, 2.52], [0.05, 2.86], [0.07, 2.9], [0.07, 2.96], [0.04, 3.03], [0.03, 3.1]], segments: 8, x: s * (PW - 0.05), z: P + 0.03 });
      g.mat(M.yellow);
      cross(g, s * 1.5, 2.8, P + 0.006, 0.15, 0.1);
    }
  }
  // the white arch
  g.mat(M.stone);
  const outer = arcTop(0, yc, ro, n), inner = arcTop(0, yc, r, n);
  const zs = P + 0.055, di = g.far ? 0.55 : 0.3;
  for (let j = 0; j < n; j++) {
    g.quad([...inner[j], zs], [...inner[j + 1], zs], [...outer[j + 1], zs], [...outer[j], zs]);
    if (g.near && j % 2 === 0 && j) {
      const u = norm([outer[j][0] - inner[j][0], outer[j][1] - inner[j][1]]), w = 0.005;
      g.mat(M.joint).quad([inner[j][0] + w * u[1], inner[j][1] - w * u[0], zs + 0.003], [outer[j][0] + w * u[1], outer[j][1] - w * u[0], zs + 0.003], [outer[j][0] - w * u[1], outer[j][1] + w * u[0], zs + 0.003], [inner[j][0] - w * u[1], inner[j][1] + w * u[0], zs + 0.003]).mat(M.stone);
    }
    if (!g.far) g.quad([...outer[j], zs], [...outer[j + 1], zs], [...outer[j + 1], P], [...outer[j], P]);
    g.ao(0.7).quad([...inner[j], P - di], [...inner[j + 1], P - di], [...inner[j + 1], zs], [...inner[j], zs]).ao(1);
  }
  // the inner, narrower arch and the door in it
  const zi = P - 0.3, zd = P - 0.55, ri = 0.77;
  if (!g.far) {
    g.mat(M.wall).ao(0.7);
    const m = [[-r, 0], ...arcTop(0, yc, r, n), [r, 0], [ri, 0], ...arcTop(0, yc, ri, n, 0, 180), [-ri, 0]];
    flat(g, m, zi);
    fan(g, M, { y: yc, z: zi + 0.006, r0: ri, r1: 0.87, r2: 0.88, n: 21 });
    g.mat(M.wall).ao(0.55);
    const j2 = [[-ri, 0], ...arcTop(0, yc, ri, n), [ri, 0]];
    for (let j = 0; j + 1 < j2.length; j++) g.quad([...j2[j], zd], [...j2[j + 1], zd], [...j2[j + 1], zi], [...j2[j], zi]);
  }
  g.ao(0.9).mat(M.oak);
  flat(g, [[-r, 0], ...arcTop(0, yc, r, n), [r, 0]], zd);
  if (g.near) {
    // two leaves of oak under wrought-iron tracery, and a lunette
    g.mat(M.shade).box({ w: 0.02, h: 2.1, d: 0.02, y: 0.2, z: zd + 0.005, open: 'kbt' });
    for (const s of [-1, 1]) for (const [y, h] of [[0.3, 0.5], [0.9, 0.5], [1.5, 0.62]]) g.mat(M.oak).box({ w: 0.54, h, d: 0.03, x: s * 0.38, y, z: zd + 0.015, open: 'k' });
    g.mat(M.iron);
    g.box({ w: 2 * ri, h: 0.07, d: 0.06, y: 2.2, z: zd + 0.05, open: 'k' });
    for (const s of [-1, 1]) {
      for (const x of [0.05, 0.38, 0.71]) g.box({ w: 0.03, h: 2.0, d: 0.03, x: s * x, y: 0.21, z: zd + 0.06, open: 'kb' });
      for (const y of [0.24, 0.84, 1.44]) g.box({ w: 0.66, h: 0.03, d: 0.03, x: s * 0.38, y, z: zd + 0.06, open: 'k' });
      for (const [y, q] of [[0.55, 0.13], [1.15, 0.13], [1.83, 0.14]]) {
        for (const [dx, dy, t] of [[-0.165, 0, 1], [0.165, 0, -1]]) {
          const pts = [];
          for (let i = 0; i <= 9; i++) {
            const a = (i / 9) * 6.4 + (t > 0 ? 0 : Math.PI), c = q * (1 - 0.075 * i);
            pts.push([s * 0.38 + dx + t * c * Math.cos(a), y + dy + c * Math.sin(a), zd + 0.065]);
          }
          g.tube({ path: pts, r: 0.012, segments: 3 });
        }
      }
    }
    for (let i = 1; i < 8; i++) {
      const a = (i / 8) * Math.PI;
      g.tube({ path: [[0.12 * Math.cos(a), 2.27 + 0.12 * Math.sin(a), zd + 0.05], [0.72 * Math.cos(a), 2.27 + 0.76 * Math.sin(a), zd + 0.05]], r: 0.012, segments: 3 });
    }
    for (const q of [0.2, 0.44]) g.tube({ path: arcTop(0, 2.27, q, 10).map((p) => [...p, zd + 0.055]), r: 0.014, segments: 3 });
  }
  g.ao(1).mat(M.granite).box({ w: 2 * r, h: 0.21, d: P + 0.1 - zd, y: 0, z: (P + 0.1 + zd) / 2, open: 'kb' });
  // the gable: a white band, a groove with little blocks, the edge of the roof
  if (g.far) {
    g.mat(M.stone).sweepV({ path, z: P, profile: [[0, 0], [0.1, 0], [0.3, 0.385]], caps: false });
  } else {
    g.mat(M.stone).sweepV({ path, z: P, profile: g.near ? [[0, 0], [0.05, 0], [0.09, 0.03], [0.09, 0.16], [0.03, 0.16], [0.03, 0.26], [0.19, 0.26], [0.25, 0.325]] : [[0, 0], [0.09, 0.02], [0.09, 0.16], [0.25, 0.325]] });
    if (g.near) blocks(g, path, { step: 0.095, w: 0.05, o0: 0.155, o1: 0.265, z0: P + 0.03, z1: P + 0.13 });
    g.mat(M.edge).sweepV({ path, z: P, profile: [[0.25, 0.325], [0.33, 0.325], [0.33, 0.39]] });
    // the Saviour on a square of gold, two white crosses
    g.mat(M.stone).box({ w: 0.6, h: 0.6, d: 0.06, y: 3.77, z: P + 0.03, open: 'k' });
    cross(g, -0.83, 3.8, P, 0.195, 0.13, 0.03);
    cross(g, 0.83, 3.8, P, 0.195, 0.13, 0.03);
    g.mat(M.mosaicGold).quad([-0.19, 3.88, P + 0.065], [0.19, 3.88, P + 0.065], [0.19, 4.26, P + 0.065], [-0.19, 4.26, P + 0.065]);
    if (g.near) {
      const oval = (cx, cy, a, b, z, m = 12) => g.face(Array.from({ length: m }, (_, i) => [cx + a * Math.cos((i / m) * 2 * Math.PI), cy + b * Math.sin((i / m) * 2 * Math.PI), z]));
      const z = P + 0.069;
      g.mat(M.stone).face([[-0.17, 3.91, z], [0.17, 3.91, z], [0.17, 4.21, z], [-0.17, 4.21, z]]);
      g.mat(M.mosaicGold);
      oval(0, 4.08, 0.135, 0.145, z + 0.003);
      g.mat(M.brown);
      oval(0, 4.065, 0.085, 0.125, z + 0.006);
      g.face([[-0.075, 3.95, z + 0.006], [-0.015, 3.95, z + 0.006], [-0.02, 4.03, z + 0.006], [-0.08, 4.05, z + 0.006]]);
      g.face([[0.015, 3.95, z + 0.006], [0.075, 3.95, z + 0.006], [0.08, 4.05, z + 0.006], [0.02, 4.03, z + 0.006]]);
      g.mat(M.skin);
      oval(0, 4.075, 0.055, 0.085, z + 0.009);
      g.mat(M.shade);
      for (const s of [-1, 1]) g.quad([s * 0.026 - 0.014, 4.09, z + 0.012], [s * 0.026 + 0.014, 4.09, z + 0.012], [s * 0.026 + 0.014, 4.1, z + 0.012], [s * 0.026 - 0.014, 4.1, z + 0.012]);
      g.quad([-0.02, 4.035, z + 0.012], [0.02, 4.035, z + 0.012], [0.015, 4.045, z + 0.012], [-0.015, 4.045, z + 0.012]);
    }
  }
  // its roof runs back to the octagon
  g.mat(M.roof).flood(0.5);
  const zf = P + (g.far ? 0.3 : 0.33);
  for (let j = 0; j + 1 < out.length; j++) {
    const a = out[j], b = out[j + 1];
    g.quad([a[0], a[1], zf], [b[0], b[1], zf], [b[0], b[1], back], [a[0], a[1], back]);
  }
  g.flood(1);
}

/* ---------------------------------------------------------------------------------------------- octagon */

const ARC = { r: 1.12, y: 8.18, foot: 8.18 }; // the big arch of a side: inner radius of its band, centre, lower end

function octagon(g, k, M) {
  const side = AP * T8;
  if (g.far) {
    for (let i = 0; i < 8; i++) {
      g.push().rotY(i * 45);
      const z = AP + 0.02;
      g.mat(M.drum).face([[-side, 4.3, AP], [side, 4.3, AP], [side, Y.valley, AP], [0, Y.outer, AP], [-side, Y.valley, AP]]);
      g.mat(M.glass).face([[-0.5, Y.sill, z], [0.5, Y.sill, z], [0.5, 8.2, z], [0, Y.head, z], [-0.5, 8.2, z]]);
      const o = arcTop(0, ARC.y, 1.45, 6), n = arcTop(0, ARC.y, ARC.r, 6);
      g.mat(M.stone);
      for (let j = 0; j < 6; j++) g.quad([...n[j], z], [...n[j + 1], z], [...o[j + 1], z + 0.35], [...o[j], z + 0.35]);
      for (const [tip, w, zr] of [[Y.outer, 0.5, z], [Y.inner, 0.32, z + 0.1]]) {
        g.quad([-1.2, tip - 1.2 - w, zr], [0, tip - w, zr], [0, tip, zr], [-1.2, tip - 1.2, zr]);
        g.quad([0, tip - w, zr], [1.2, tip - 1.2 - w, zr], [1.2, tip - 1.2, zr], [0, tip, zr]);
      }
      g.rotY(22.5);
      g.mat(M.columnClay).box({ w: 0.5, h: 2.1, d: 0.3, y: 5.6, z: COL + 0.02, open: 'k' });
      g.mat(M.moulding).box({ w: 0.7, h: 0.5, d: 0.3, y: 7.7, z: COL + 0.08, open: 'k' });
      g.pop();
    }
    return;
  }
  const face = g.part((p) => drumFace(p, k, M, side));
  const corner = g.part((p) => drumCorner(p, k, M));
  for (let i = 0; i < 8; i++) {
    g.put(face, 0, 0, 0, i * 45);
    g.put(corner, 0, 0, 0, i * 45 + 22.5);
  }
}

/** One side of the octagon: wall, window with its fan of bricks, the big arch, two gables one behind the other. */
function drumFace(g, k, M, side) {
  const foot = 5.66, h = side - 0.3; // the columns stand in cut corners
  const n = g.seg(16, 8);
  const W = { x: 0, y: Y.sill, w: 1.0, h: Y.head - Y.sill, head: 'round' };
  const ys = W.y + W.h - W.w / 2; // springing of the window
  g.mat(M.drum).quad([-side, 4.3, AP], [side, 4.3, AP], [side, foot, AP], [-side, foot, AP]);
  const R = ARC.r + 0.02;
  const wall = [[-h, foot], [h, foot], [h, ARC.y], ...arcTop(0, ARC.y, R, n, 0, 180), [-h, ARC.y]];
  g.face(wall.map((p) => [...p, AP]), { concave: true, holes: g.near ? [k.openingOutline(W, n).map((p) => [...p, AP])] : [] });
  g.ao(0.65);
  g.quad([-side, foot, AP], [-h, foot, AP], [-h, foot, AP - 0.45], [-side, foot, AP - 0.45]);
  g.quad([h, foot, AP], [side, foot, AP], [side, foot, AP - 0.45], [h, foot, AP - 0.45]);
  g.quad([-h, foot, AP - 0.45], [-h, foot, AP], [-h, 8.3, AP], [-h, 8.3, AP - 0.45]);
  g.quad([h, foot, AP], [h, foot, AP - 0.45], [h, 8.3, AP - 0.45], [h, 8.3, AP]);
  g.ao(1);
  // fan of long bricks by turns dark and light, a rim of small ones by turns the other way
  if (g.near) {
    const m = 19;
    for (let i = 0; i < m; i++) {
      const a0 = (Math.PI * i) / m + 0.012, a1 = (Math.PI * (i + 1)) / m - 0.012;
      const q = (a, r) => [r * Math.cos(a), ys + r * Math.sin(a), AP + 0.008];
      g.mat(i % 2 ? M.drumDark : M.drumMid).quad(q(a0, 0.5), q(a0, 0.74), q(a1, 0.74), q(a1, 0.5));
      if (i % 2 === 0) g.mat(M.drumDark).quad(q(a0, 0.745), q(a0, 0.86), q(a1, 0.86), q(a1, 0.745));
    }
    for (let i = 0; i < 5; i++) {
      for (const s of [-1, 1]) {
        const y = ys - 0.125 * (i + 1);
        const b = (x0, x1, mat) => g.mat(mat).quad([Math.min(s * x0, s * x1), y + 0.012, AP + 0.008], [Math.max(s * x0, s * x1), y + 0.012, AP + 0.008], [Math.max(s * x0, s * x1), y + 0.125, AP + 0.008], [Math.min(s * x0, s * x1), y + 0.125, AP + 0.008]);
        if (i < 2 || i % 2) b(0.5, 0.74, i % 2 ? M.drumDark : M.drumMid);
        if (i % 2 === 0) b(0.745, 0.86, M.drumDark);
      }
    }
    // glazed bricks strewn over the wall
    g.mat(M.greenish);
    for (const [x, y] of [[0.92, 7.0], [-0.95, 7.1], [0.02, 9.12], [-0.86, 8.62], [0.7, 6.35], [-0.7, 6.02], [0.3, 6.1]]) g.box({ w: 0.2, h: 0.065, d: 0.01, x, y, z: AP + 0.005, open: 'k' }).box({ w: 0.1, h: 0.065, d: 0.01, x: x + 0.05, y: y + 0.075, z: AP + 0.005, open: 'k' });
  } else fan(g, M, { y: ys, z: AP + 0.008, r0: 0.5, r1: 0.74, r2: 0.86, n: 1 });
  roundWindow(g, k, M, { ...W, z: AP, mat: M.drum, reveal: 0.28, bars: [2, 4], frame: 0.06 });
  g.mat(M.edge).box({ w: W.w + 0.08, h: 0.05, d: 0.1, y: W.y - 0.05, z: AP + 0.03, open: 'k' });
  // the big arch: a white band, a course of little blocks, a white roll, its sheet-iron edge
  const path = arcTop(0, ARC.y, ARC.r, n);
  const z = AP - 0.02;
  if (g.near) {
    g.mat(M.stone).sweepV({ path, z, profile: [[0, 0], [0.1, 0], [0.14, 0.03], [0.14, 0.12], [0.09, 0.12], [0.09, 0.24], [0.27, 0.24], [0.32, 0.28], [0.32, 0.32]] });
    blocks(g, path, { step: 0.16, w: 0.085, o0: 0.12, o1: 0.245, z0: z + 0.09, z1: z + 0.21 });
    g.mat(M.edge).sweepV({ path, z, profile: [[0.32, 0.32], [0.42, 0.32], [0.42, 0.37], [0.05, 0.41]] });
  } else {
    g.mat(M.stone).sweepV({ path, z, profile: [[0, 0], [0.14, 0.02], [0.14, 0.12], [0.32, 0.32]] });
    g.mat(M.edge).sweepV({ path, z, profile: [[0.32, 0.32], [0.42, 0.34], [0.05, 0.41]] });
  }
  gable(g, M, { tip: Y.inner, z: AP - 0.06, half: 1.12, band: 0.25, deep: 0.3, foot: 9.0 });
  if (g.near) {
    const f = AP - 0.055;
    g.mat(M.drumDark).box({ w: 0.42, h: 0.05, d: 0.02, y: 10.1, z: f, open: 'k' }).box({ w: 0.05, h: 0.26, d: 0.02, x: -0.185, y: 9.84, z: f, open: 'k' }).box({ w: 0.05, h: 0.26, d: 0.02, x: 0.185, y: 9.84, z: f, open: 'k' });
    g.mat(M.greenish);
    for (const [x, y] of [[0.36, 9.95], [-0.42, 9.9], [0.0, 10.25]]) g.box({ w: 0.2, h: 0.065, d: 0.01, x, y, z: f, open: 'k' });
  }
  // the outer gable, a little behind, carries the roof
  gable(g, M, { tip: Y.outer, z: AP - 0.24, half: 1.42, band: 0.4, deep: 0.3, foot: 9.0, wide: true });
}

/** A gable of 45° on the plane `z`: brick down to `foot`, a moulded rake `band` wide, a dark edge on top. */
function gable(g, M, { tip, z, half, band, deep, foot, wide }) {
  const yb = tip - half;
  flat(g.mat(M.drum), [[-half, foot], [-half, yb], [0, tip], [half, yb], [half, foot]], z);
  const inner = band * Math.SQRT2;
  const path = [[-half, yb - inner], [0, tip - inner], [half, yb - inner]];
  const prof = g.near
    ? wide
      ? [[0, 0], [0.06, 0.02], [0.06, 0.12], [0.11, 0.14], [0.11, 0.22], [0.17, 0.25], [0.17, band - 0.04]]
      : [[0, 0], [0.05, 0.02], [0.05, 0.1], [0.11, 0.13], [0.11, band - 0.04]]
    : [[0, 0], [0.08, 0.02], [wide ? 0.17 : 0.11, band - 0.04]];
  g.mat(M.stone).ao(0.95).sweepV({ path, z, profile: prof }).ao(1);
  const f = prof[prof.length - 1][0];
  g.mat(M.edge).sweepV({ path, z, profile: [[f, band - 0.04], [f + 0.07, band - 0.04], [f + 0.07, band], [-deep, band]] });
}

/** What stands on a corner of the octagon: the brick column on its bracket, the white block, two round gables. */
function drumCorner(g, k, M) {
  const n = g.seg(14, 7);
  const r = 0.26, z = COL - 0.04;
  g.mat(M.columnClay);
  g.lathe({ profile: [[0.05, 5.5], [0.2, 5.62], [0.27, 5.68], [0.27, 5.76], [0.31, 5.86], [0.31, 5.94], [r + 0.02, 5.99], [r, 6.05], [r - 0.01, 7.1], [r + 0.05, 7.14], [r + 0.05, 7.21], [r, 7.24]], segments: n, z, crease: 25 });
  for (const [w, y, h] of [[0.5, 7.23, 0.14], [0.58, 7.37, 0.14], [0.66, 7.51, 0.2]]) g.mat(M.tan).box({ w, h, d: 0.62, z: COL - 0.14, y, open: g.near ? 'kt' : 'ktb' });
  g.mat(M.moulding);
  g.box({ w: 0.74, h: 0.11, d: 0.68, y: 7.7, z: COL - 0.12, open: 'k' });
  g.box({ w: 0.64, h: 0.26, d: 0.62, y: 7.81, z: COL - 0.12, open: 'k' });
  g.box({ w: 0.86, h: 0.12, d: 0.86, y: 8.07, z: COL - 0.12, open: 'k' });
  if (g.near) for (const s of [-1, 0, 1]) g.box({ w: 0.15, h: 0.18, d: 0.05, x: s * 0.21, y: 7.85, z: COL + 0.21, open: 'k' });
  // the sheet-iron gutter between two arches
  g.mat(M.edge).ao(0.7).quad([-0.3, 8.17, COL + 0.12], [0.3, 8.17, COL + 0.12], [0.3, 8.7, COL + 0.1], [-0.3, 8.7, COL + 0.1]).ao(1);
  // two round gables one above the other
  g.mat(M.edge).quad([-0.35, 10.2, COL - 0.12], [0.35, 10.2, COL - 0.12], [0.35, 10.66, COL - 0.12], [-0.35, 10.66, COL - 0.12]);
  for (const [y, zk, leg] of [[9.26, COL + 0.05, 0.14], [10.03, COL, 0.6]]) {
    const R = 0.44, m = g.seg(14, 7), foot = y - leg;
    g.mat(M.drum).face([[-R, foot], [-0.27, foot], [-0.27, y - 0.62], [0.27, y - 0.62], [0.27, foot], [R, foot], ...arcTop(0, y, R, m, 0, 180)].map((p) => [p[0], p[1], zk]), { concave: true });
    const path = [[-0.23, foot], ...arcTop(0, y, 0.23, m), [0.23, foot]];
    g.mat(M.stone).sweepV({ path, z: zk, profile: g.near ? [[0, 0], [0.04, 0.01], [0.04, 0.07], [0.1, 0.09], [0.1, 0.17]] : [[0, 0], [0.08, 0.02], [0.1, 0.17]] });
    g.mat(M.edge).sweepV({ path, z: zk, profile: [[0.1, 0.17], [0.15, 0.17], [0.15, 0.21], [-0.6, 0.21]] });
    if (g.near) {
      fan(g, M, { y: y - 0.02, z: zk + 0.01, r0: 0.085, r1: 0.215, r2: 0.215, n: 9 });
      g.mat(M.shade).face(k.openingOutline({ x: 0, y: y - 0.26, w: 0.13, h: 0.3, head: 'round' }, 6).map((p) => [p[0], p[1], zk + 0.01]));
    }
  }
}

/** The folded roof over the eight gables, the seams running with the rakes, and the gilded cross in its ring. */
function crown(g, k, M) {
  const tip = [0, Y.tip, 0];
  const rg = g.far ? AP : AP - 0.1, rv = g.far ? COL + 0.06 : COL - 0.1;
  for (let i = 0; i < 8; i++) {
    g.push().rotY(i * 45);
    const G = [0, Y.outer + 0.02, rg];
    for (const s of [-1, 1]) {
      const V = [s * rv * Math.sin(Math.PI / 8), Y.valley - 0.02, rv * Math.cos(Math.PI / 8)];
      // uv: across the rake, so that the seams of the sheets run parallel to it
      const d = sub(V, G), len = Math.hypot(...d), e = d.map((v) => v / len);
      const q = sub(tip, G), along = q[0] * e[0] + q[1] * e[1] + q[2] * e[2], over = Math.sqrt(Math.max(0, q[0] ** 2 + q[1] ** 2 + q[2] ** 2 - along * along));
      g.mat(M.star).flood(0.5);
      const pts = s > 0 ? [G, V, tip] : [V, G, tip];
      const uv = s > 0 ? [[0, 0], [0, len], [over, along]] : [[0, len], [0, 0], [over, along]];
      g.face(pts, { uv });
    }
    g.pop();
  }
  g.flood(1.2);
  if (g.far) {
    g.mat(M.gold).box({ w: 0.12, d: 0.12, h: 1.79, y: Y.tip }).box({ w: 0.9, d: 0.06, h: 0.1, y: Y.top - 0.5 }).box({ w: 0.6, d: 0.06, h: 0.1, y: Y.top - 0.12 }).box({ w: 0.6, d: 0.06, h: 0.1, y: Y.top - 0.9 });
    return;
  }
  // the cross stands in a ring over a ball
  const cy = Y.top - 0.52;
  g.mat(M.roofPlain).flood(0.6).lathe({ profile: [[0.3, Y.tip - 0.2], [0.13, Y.tip + 0.06], [0.08, Y.tip + 0.3]], segments: g.seg(10, 6) });
  g.mat(M.gold).flood(1.3).ball({ r: 0.17, y: Y.tip + 0.43, segments: g.seg(12, 6) });
  g.cyl({ r: 0.035, h: cy - 0.48 - Y.tip - 0.55, y: Y.tip + 0.55, segments: 6 });
  g.push().at(0, cy, 0).rotX(90);
  g.torus({ R: 0.48, r: 0.028, y: 0, segments: g.seg(24, 10) });
  g.pop();
  g.box({ w: 0.055, h: 0.96, d: 0.04, y: cy - 0.48 }).box({ w: 0.56, h: 0.055, d: 0.04, y: cy + 0.1 }).box({ w: 0.28, h: 0.045, d: 0.04, y: cy + 0.26 });
  if (g.near) {
    g.push().at(0, cy - 0.17, 0).rotZ(-20).box({ w: 0.3, h: 0.045, d: 0.04, y: -0.02 }).pop();
    for (let i = 0; i < 12; i++) {
      const a = ((i + 0.5) / 12) * 2 * Math.PI;
      g.tube({ path: [[0.3 * Math.cos(a), cy + 0.1 + 0.3 * Math.sin(a) * 0.9 - 0.08, 0], [0.47 * Math.cos(a), cy + 0.47 * Math.sin(a), 0]], r: 0.012, segments: 3 });
    }
  }
  g.flood(1);
}

const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];

export function collision(c) {
  // the walls behind the arcade, the porch, the pillars; the free columns
  c.ring([[-A, N], [-PW, N], [-PW, A], [-1.0, A], [-1.0, P - 0.55], [1.0, P - 0.55], [1.0, A], [PW, A], [PW, N], [A, N], [A, -A], [-A, -A]], 0, Y.eave);
  for (const s of [-1, 1]) {
    c.box({ x: s * (HALF - 0.565), z: HALF - 0.565, w: 1.13, d: 1.13, y0: 0, y1: 4.4 });
    for (const x of ARCADE) c.cylinder({ x: s * x, z: A - 0.16, r: 0.16, y0: 0, y1: Y.cap });
    c.box({ x: s * 1.36, z: P - 0.2, w: 0.75, d: 0.36, y0: 0, y1: Y.cap });
  }
  c.floor([[-A, -A], [A, -A], [A, A], [-A, A]], Y.eave + 0.4);
  c.cylinder({ x: 0, z: 0, r: COL, n: 8, y0: 4, y1: Y.outer });
}
