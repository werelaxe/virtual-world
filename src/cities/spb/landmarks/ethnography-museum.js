/**
 * Российский этнографический музей — the Museum of Ethnography (Vasily Svinyin, 1902–1913, Inzhenernaya Street 4/1), the
 * neighbour of the Russian Museum: a long pale front of thirty fluted Doric columns between two pavilions, in the middle an open
 * porch under a stepped attic with Minerva and her two winged companions. Dossier: docs/style/landmarks.md §3.15b.
 *
 * Local frame: origin on the axis of the building in the plane of the central piers; +z = azimuth 192.86° (the street),
 * +x = 102.86° (Sadovaya Street). OSM draws the central block 4.6 m too far west: its pavilions (115 m apart), the ends and
 * the hall behind all have their middle at the axis used here, and in the photographs both wings have the same seven columns.
 *
 * Measured: four photographs solved together (PastVu 1695283 of 1987, 2251894 and 2251895 of 1912, 1984027 of 1986) on the
 * mapped distance between the pavilions, about 3 px of 2600 left over; the pavilions from PastVu 127713 (1913) and 1161177
 * (1955); the pale colour of today from the street picture of the scout. The courtyards and the back are not documented and
 * stay plain.
 */

export const OSM_ID = 235984453;
/** Column axes (x > 0): the porch, the corner of the central block, the wing (seven), the pavilion (four). */
export const PORCH = [2.81, 4.6, 9.98];
export const CORNER = 19.0;
export const WING = Array.from({ length: 7 }, (_, i) => 23.1 + 4.85 * i);
export const PAVILION = [60.4, 64.8, 69.2, 73.6];
/** Inner wall of a pavilion and its outer side: the mapped corners. */
export const ENDS = [57.5, 76.55];
export const Y = { floor: 1.16, plinth: 1.24, base: 1.85, flutes: 4.43, cap: 10.12, cornice: 11.9, rail: 13.8, attic: 15.45, tier: 21.1, block: 23.0, top: 27.25 };

export const meta = {
  id: 'ethnography-museum',
  name: 'Российский этнографический музей',
  replaces: [OSM_ID],
  at: { e: 1031.25, n: -146.87 },
  facing: 192.86,
  ground: 'curb',
  radius: 100,
  height: 27.5,
  midTo: 620,
  glass: { use: 'office', look: [45, 35, 40, 30] },
  flood: { color: '#FFE6C0', strength: 0.42, rows: [0, 11.97, 15.5, 23.07], from: 6, sides: 0.35 },
  studio: { detail: [-14, 12, 22, -3, 11, -3] },
};

const ZW = -2.3, ZP = -3.0; // wall of the wings, back wall of the porch
const CW = -1.6, CC = -0.55, CP = -0.88, CV = 4.45; // column axes: wing, corner, porch, pavilion
const FW = -1.14, FC = -0.08, FP = -0.38, FV = 4.93, FE = 4.27; // planes of the frieze; FE: corner piers of the pavilions
const FLANK = [11.15, 17.65]; // the piers beside the porch
const BACK = { r: -43.5, barR: -29.8, hall: -70, barL: -31.2, l: -58.3 };
const ZB = -10, ZBB = -24.5; // front and back of the upper block

function palette(k, g) {
  const K = k.KIND, P = k.PATTERN;
  return {
    flutes: P.flutes,
    // in the floodlight the wall lies in the half shade of the columns and carvings before it (as `sunk`, the ground of a relief)
    wall: k.mat(K.plaster, '#EFE7D2', { flood: 0.68 }),
    white: k.mat(K.plaster, '#F6F3EB'),
    relief: k.mat(K.plaster, '#F2EEE3'),
    sunk: k.mat(K.plaster, '#D9D0B8', { flood: 0.42 }),
    ceiling: k.mat(K.plaster, '#EFEADB', { ao: 0.72, flood: 0.8 }),
    joints: k.mat(K.plaster, '#EFE7D2', { pattern: P.rustic, param: 46, flood: 0.68 }),
    granite: k.mat(K.stone, '#87807B', { pattern: P.ashlar, param: 62 }),
    step: k.mat(K.stone, '#97918B'),
    dark: k.mat(K.stone, '#454B48'),
    roof: k.mat(K.roof, '#7E837D', { pattern: P.seams, param: 60, flood: 0.2 }),
    edge: k.mat(K.roof, '#6B706C', { flood: 0.4 }),
    skylight: k.mat(K.roof, '#8FA0A6', { pattern: P.seams, param: 40, flood: 0 }),
    court: k.mat(K.plaster, '#E9DFC4', { flood: 0 }),
    oak: k.mat(K.wood, '#4A3A30'),
    frame: k.mat(K.wood, '#EDE9DE'),
    grille: k.mat(K.iron, '#1E2122'),
    bronze: k.mat(K.bronze, g.near ? '#93795F' : '#75614C'), // the folds darken the near one
    plate: k.mat(K.bronze, '#3E352B'),
  };
}

/** The same numbers every time, for the carving. */
function dice(seed) {
  let s = seed >>> 0;
  return (a = 0, b = 1) => a + (b - a) * ((s = (Math.imul(s, 1664525) + 1013904223) >>> 0) / 4294967296);
}

export function build(k, env) {
  const g = k.geo(env);
  const M = palette(k, g);
  g.flood(1);
  const P = {
    column: g.part((p) => column(p, M)),
    bay: g.part((p) => bay(p, k, M, false)),
    bayV: g.part((p) => bay(p, k, M, true)),
    mutule: g.far ? null : g.part((p) => mutule(p, M)),
    baluster: g.far ? null : g.part((p) => baluster(p, 0.86)),
  };
  for (const s of [1, -1]) {
    g.push();
    if (s < 0) g.mirrorX();
    wing(g, k, M, P);
    flank(g, k, M, P);
    halfPorch(g, k, M, P);
    pavilion(g, k, M, P);
    halfAttic(g, k, M);
    halfBlock(g, k, M);
    g.pop();
  }
  middle(g, k, M, P);
  cornices(g, M, P);
  crown(g, k, M);
  back(g, k, M, P);
  roofs(g, M);
  return g;
}

/* ------------------------------------------------------------------------------------- parts used many times */

/** A column of the great order: dark base, plain lower third, flutes above it. */
function column(g, M) {
  const r = 0.54, t = 0.46;
  if (g.far) {
    g.mat(M.white).lathe({ profile: [[r * 1.1, Y.plinth], [t * 1.1, Y.cap - 0.35]], segments: 5 });
    g.box({ w: 1.4, d: 1.4, h: 0.35, y: Y.cap - 0.35, open: 'bk' });
    return;
  }
  const n = g.seg(24, 10);
  g.mat(M.dark).box({ w: 1.42, d: 1.42, h: 0.17, y: Y.plinth, open: 'b' });
  g.lathe({ profile: g.near ? [[0.68, 1.41], [0.72, 1.47], [0.72, 1.55], [0.68, 1.61], [0.61, 1.63], [0.59, 1.69], [0.62, 1.73], [0.63, 1.77], [0.61, 1.82], [0.56, Y.base]] : [[0.71, 1.41], [0.71, 1.6], [0.56, Y.base]], segments: n });
  const at = (y) => r - (r - t) * Math.pow((y - Y.base) / (9.45 - Y.base), 1.6);
  g.mat(M.white).lathe({ profile: [[at(Y.base), Y.base], [at(3.1), 3.1], [at(Y.flutes), Y.flutes]], segments: n });
  const up = [[at(Y.flutes) - 0.012, Y.flutes]];
  for (const y of g.near ? [5.7, 7, 8.2, 9.4] : [7, 9.4]) up.push([at(y) - 0.012, y]);
  g.mat({ ...M.white, pattern: M.flutes, param: 20 }).lathe({ profile: up, segments: n });
  g.mat(M.white).lathe({
    profile: g.near ? [[t, 9.4], [t + 0.05, 9.42], [t + 0.05, 9.48], [t, 9.5], [t, 9.66], [t + 0.04, 9.67], [t + 0.04, 9.72], [t + 0.08, 9.75], [t + 0.17, 9.83], [t + 0.2, 9.89]] : [[t, 9.4], [t, 9.64], [t + 0.2, 9.89]],
    segments: n,
  });
  g.box({ w: 1.4, d: 1.4, h: 0.17, y: 9.89 });
  g.box({ w: 1.5, d: 1.5, h: 0.07, y: 10.05 });
}

/** Flat pilaster of the same order on the plane z = 0, `w` wide. */
function pilaster(g, M, x, w, d = 0.14) {
  if (g.far) return g.mat(M.white).box({ w, h: Y.cap - Y.plinth, d, x, y: Y.plinth, z: d / 2, open: 'kbt' });
  g.mat(M.dark).box({ w: w + 0.3, h: 0.17, d: d + 0.24, x, y: Y.plinth, z: (d + 0.24) / 2, open: 'kb' }).box({ w: w + 0.2, h: 0.26, d: d + 0.17, x, y: Y.plinth + 0.17, z: (d + 0.17) / 2, open: 'kb' }).box({ w: w + 0.08, h: 0.18, d: d + 0.08, x, y: Y.plinth + 0.43, z: (d + 0.08) / 2, open: 'kb' });
  g.mat(M.white).box({ w, h: Y.flutes - Y.base, d, x, y: Y.base, z: d / 2, open: 'kbt' });
  g.box({ w, h: 9.5 - Y.flutes, d: d - 0.01, x, y: Y.flutes, z: (d - 0.01) / 2, open: 'kbtf' });
  const a = x - w / 2, b = x + w / 2, z = d - 0.01;
  g.mat({ ...M.white, pattern: M.flutes, param: 7 }).quad([a, Y.flutes, z], [b, Y.flutes, z], [b, 9.5, z], [a, 9.5, z], [[0.04, Y.flutes], [0.96, Y.flutes], [0.96, 9.5], [0.04, 9.5]]);
  g.mat(M.white).box({ w, h: 0.4, d, x, y: 9.5, z: d / 2, open: 'kbt' });
  g.box({ w: w + 0.08, h: 0.06, d: d + 0.04, x, y: 9.42, z: (d + 0.04) / 2, open: 'k' });
  g.box({ w: w + 0.12, h: 0.12, d: d + 0.08, x, y: 9.77, z: (d + 0.08) / 2, open: 'k' });
  g.box({ w: w + 0.26, h: 0.24, d: d + 0.16, x, y: 9.88, z: (d + 0.16) / 2, open: 'kt' });
}

const LOW = { y: 2.42, w: 1.46, h: 3.02 }, HIGH = { y: 7.8, w: 1.34, h: 2.2 };

/** The bare glass of a window, for the far level and the courts. */
function pane(g, k, x, z, o, lit = 0.3) {
  g.mat({ ...k.M.glass, aux: g.litAux(lit) }).pane({ x, y: o.y, w: o.w, h: o.h, z, bars: [2, 4], frame: [237, 233, 222] });
}

/** One bay of a wing between two columns, on the wall plane z = 0: both windows, the hood on consoles, the little balusters. */
function bay(g, k, M, gabled) {
  if (g.far) {
    pane(g, k, 0, 0.03, LOW);
    pane(g, k, 0, 0.03, HIGH);
    return;
  }
  const win = (o, bars) => g.mat(M.wall).window({ x: 0, y: o.y, z: 0, w: o.w, h: o.h, reveal: 0.2, frame: 0.07, bars, frameMat: M.frame, sill: false, surround: false });
  win(LOW, [2, 4]);
  win(HIGH, [2, 3]);
  g.mat(M.white);
  const hood = 6.02;
  for (const [o, b] of [[LOW, 0.15], [HIGH, 0.13]]) {
    if (g.mid) continue;
    for (const s of [-1, 1]) g.box({ w: b, h: o.h + b, d: 0.06, x: s * (o.w / 2 + b / 2), y: o.y, z: 0.03, open: 'kb' });
    g.box({ w: o.w, h: b, d: 0.06, y: o.y + o.h, z: 0.03, open: 'klr' });
  }
  // the hood and its two consoles
  g.box({ w: 2.72, h: 0.1, d: 0.34, y: hood, z: 0.17, open: 'k' }).box({ w: 3.0, h: 0.13, d: 0.5, y: hood + 0.1, z: 0.25, open: 'k' }).box({ w: 3.16, h: 0.08, d: 0.58, y: hood + 0.23, z: 0.29, open: 'k' });
  if (gabled) {
    const y = hood + 0.31, r = 0.62;
    g.mat(M.wall).face([[-1.35, y, 0.12], [1.35, y, 0.12], [0, y + r - 0.08, 0.12]]);
    g.mat(M.white).sweepV({ path: [[-1.58, y], [0, y + r], [1.58, y]], z: 0, profile: g.near ? [[0.1, -0.12], [0.4, -0.1], [0.42, 0], [0.58, 0.05], [0.58, 0.12], [0, 0.14]] : [[0.1, -0.1], [0.58, 0.02], [0.58, 0.12], [0, 0.14]] });
  }
  for (const s of [-1, 1]) {
    const x = s * 1.02;
    if (g.near) {
      g.push().at(x, 0, 0).rotY(-90);
      g.extrude({ pts: [[0, hood], [0, hood - 0.95], [0.1, hood - 0.95], [0.14, hood - 0.86], [0.1, hood - 0.78], [0.1, hood - 0.6], [0.19, hood - 0.42], [0.3, hood - 0.3], [0.33, hood - 0.14], [0.27, hood]].reverse(), z0: -0.1, z1: 0.1 });
      g.pop();
    } else g.box({ w: 0.2, h: 0.9, d: 0.2, x, y: hood - 0.9, z: 0.1, open: 'kt' });
  }
  // the ledge under the upper window
  g.box({ w: HIGH.w + 0.66, h: 0.1, d: 0.24, y: HIGH.y - 0.1, z: 0.12, open: 'k' });
  // seven small balusters under the lower window
  if (g.near) {
    g.mat(M.sunk).box({ w: 1.6, h: 0.78, d: 0.02, y: 1.45, z: 0.01, open: 'kb' });
    const b = g.part((p) => baluster(p.mat(M.white), 0.76, 0.75));
    for (let i = 0; i < 7; i++) g.put(b, (i - 3) * 0.215, 1.46, 0.1);
  } else g.box({ w: 1.5, h: 0.72, d: 0.1, y: 1.46, z: 0.05, open: 'kb' });
}

function baluster(g, h, f = 1) {
  if (g.mid) return g.box({ w: 0.15 * f, d: 0.15 * f, h, open: 'tbk' });
  g.lathe({ profile: [[0.09, 0], [0.09, 0.08], [0.055, 0.12], [0.11, 0.3], [0.1, 0.42], [0.055, 0.66], [0.05, 0.84], [0.085, 0.9], [0.085, 1]].map(([r, y]) => [r * f * 1.05, y * h]), segments: 8 });
  return g;
}

/** One flat block under the cornice; z = 0 the plane of the frieze, y = 0 the top of the capitals. */
function mutule(g, M) {
  g.mat(M.white).box({ w: 0.64, h: 0.17, d: 0.74, y: 1.12, z: 0.46, open: 'kt' });
  if (g.near) for (let i = 0; i < 6; i++) g.box({ w: 0.56, h: 0.035, d: 0.05, y: 1.085, z: 0.18 + i * 0.12, open: 'tlr' });
}

/* ------------------------------------------------------------------------------------------------- carving */

/** A shield with its crown between two horns of plenty, 1.5 m wide and 2.05 m high, foot on y = 0. */
function cartouche(g) {
  const n = g.near;
  const shape = (f) => [[0, 0.02], [0.3, 0.2], [0.42, 0.5], [0.44, 1.35], [0, 1.42], [-0.44, 1.35], [-0.42, 0.5], [-0.3, 0.2]].map(([x, y]) => [x * f, 0.72 + (y - 0.72) * f]);
  g.extrude({ pts: shape(1), z0: 0, z1: 0.16, back: false });
  if (!n) return;
  g.extrude({ pts: shape(0.84), z0: 0.16, z1: 0.2, back: false });
  g.box({ w: 0.05, h: 0.95, d: 0.03, y: 0.25, z: 0.21, open: 'k' }).box({ w: 0.66, h: 0.05, d: 0.03, y: 0.78, z: 0.21, open: 'k' });
  g.lathe({ profile: [[0.24, 1.42], [0.29, 1.47], [0.27, 1.56], [0.34, 1.72], [0.25, 1.86], [0.06, 1.93], [0.05, 2.0], [0.0, 2.05]], segments: 10, lobes: 5, lobeDepth: 0.1, z: 0.08 });
  for (const s of [-1, 1]) {
    g.tube({ path: [[s * 0.46, 0.12, 0.08], [s * 0.6, 0.4, 0.1], [s * 0.6, 0.85, 0.1], [s * 0.56, 1.3, 0.1]], radii: [0.05, 0.09, 0.12, 0.16], segments: 6 });
    for (const [x, y, r] of [[0.52, 1.42, 0.12], [0.66, 1.46, 0.09], [0.42, 1.56, 0.08], [0.28, 0.06, 0.1], [0.46, 0.0, 0.08], [0.68, 0.2, 0.08]]) g.ball({ r, x: s * x, y, z: 0.08, segments: 6, rings: 4 });
  }
}

/** An open book of stone, `w` wide and 1.4 m high, with its lines of writing. */
function tablet(g, w) {
  const h = 1.42;
  g.box({ w: w - 0.5, h, d: 0.07, z: 0.035, open: 'k' });
  if (!g.near) return;
  for (const s of [-1, 1]) {
    g.cyl({ r: 0.13, h: h + 0.16, x: s * (w / 2 - 0.2), y: -0.08, z: 0.08, segments: 8 });
    g.box({ w: 0.3, h: h - 0.1, d: 0.05, x: s * (w / 2 - 0.42), y: 0.05, z: 0.08, open: 'k' });
  }
  const d = dice(77), L = w - 1.35;
  for (let r = 0; r < 7; r++) {
    let x = -L / 2;
    while (x < L / 2 - 0.12) {
      const l = Math.min(d(0.18, 0.5), L / 2 - x);
      g.box({ w: l, h: 0.1, d: 0.05, x: x + l / 2, y: 0.16 + r * 0.165, z: 0.09, open: 'k' });
      x += l + 0.07;
    }
  }
  for (let i = 0; i < 9; i++) g.ball({ r: 0.1 + 0.03 * (i % 3), x: ((i - 4) * (w - 1)) / 9, y: -0.06, z: 0.08, segments: 6, rings: 4 });
  for (let i = 0; i < 5; i++) g.lathe({ profile: [[0.05, h], [0.11, h + 0.07], [0.0, h + 0.2]], segments: 5, x: (i - 2) * 0.42, z: 0.05 });
}

/** A bundle of rods bound with ribbons and leaves, `h` high: it parts the panels of the attic and stands beside the windows. */
function fasces(g, h, leaves) {
  if (!g.near) return g.box({ w: 0.34, h, d: 0.16, z: 0.08, open: 'k' });
  g.lathe({ profile: [[0.0, 0], [0.11, 0.05], [0.13, 0.12], [0.13, h * 0.32], [0.16, h * 0.33], [0.16, h * 0.37], [0.13, h * 0.38], [0.14, h * 0.62], [0.17, h * 0.63], [0.17, h * 0.67], [0.14, h * 0.68], [0.15, h - 0.2], [0.22, h - 0.12], [0.2, h - 0.03], [0.0, h]], segments: 8, z: 0.05 });
  const n = Math.round(h / leaves);
  for (let i = 0; i < n; i++) {
    for (const s of [-1, 1]) {
      const y = 0.12 + ((h - 0.35) * (i + (s > 0 ? 0.5 : 0))) / n;
      g.push().at(s * 0.17, y, 0.06).rotZ(s * -38);
      g.face([[-0.05, 0, 0], [0.05, 0, 0], [0.075, 0.12, 0.05], [0, 0.27, 0.01], [-0.075, 0.12, 0.05]]);
      g.pop();
    }
  }
}

/** Leaves of a branch along +y, `l` long. */
function spray(g, l) {
  const n = Math.max(2, Math.round(l / 0.13));
  for (let j = 0; j < n; j++) g.push().at(0, (j * l) / n, 0.05).rotZ(j % 2 ? 40 : -40).face([[-0.045, 0, 0], [0.045, 0, 0], [0.07, 0.11, 0.05], [0, 0.24, 0.01], [-0.07, 0.11, 0.05]]).pop();
}

/** A framed tablet with a branch on it, 0.86 x 0.62 round its middle. */
function board(g) {
  g.box({ w: 0.86, h: 0.62, d: 0.1, y: -0.31, z: 0.05, open: 'k' });
  g.box({ w: 0.7, h: 0.46, d: 0.03, y: -0.23, z: 0.11, open: 'k' });
  g.push().at(-0.28, -0.1, 0.09).rotZ(-62);
  spray(g, 0.5);
  g.pop();
}

/** An open book, 0.95 wide: two leaves with their lines. */
function book(g) {
  for (const s of [-1, 1]) {
    g.push().at(0, 0, 0.12).rotY(s * 14).box({ w: 0.47, h: 0.56, d: 0.05, x: s * 0.24, y: -0.28, z: 0, open: 'k' });
    for (let i = 0; i < 4; i++) g.box({ w: 0.34, h: 0.035, d: 0.02, x: s * 0.24, y: -0.2 + i * 0.12, z: 0.03, open: 'k' });
    g.pop();
  }
}

/** A scroll of ribbon that rolls up into a volute. */
function volute(g, r, s) {
  const path = [], n = 11;
  for (let i = 0; i <= n; i++) {
    const a = (i / n) * 7.6, q = r * (1 - (0.75 * i) / n);
    path.push([s * (-q * Math.cos(a) + r * 0.2), q * Math.sin(a), 0.06]);
  }
  g.tube({ path: [[s * (-r * 0.8), -r * 1.7, 0.05], ...path], r: r * 0.17, segments: 5 });
}

/**
 * A carved panel `w` x `h` with its foot on y = 0: a round medallion with masks beside it, then on both sides torches, tablets,
 * books and scrolls between branches (the attic of the front, after a photograph of 1987). `head`: a portrait in the medallion.
 */
function panel(g, w, h, seed, head) {
  const m = 0.5;
  if (g.mid) {
    medallion(g, 0, h / 2, 0.02, m);
    for (const s of [-1, 1]) {
      g.push().at(s * 0.78, 0.04, 0).rotZ(s * -8).box({ w: 0.22, h: h - 0.1, d: 0.13, z: 0.06, open: 'k' }).pop();
      for (let x = 1.25, i = 0; x < w / 2 - 0.3; x += 0.62, i++) g.push().at(s * x, h * (i % 2 ? 0.62 : 0.42), 0).rotZ(s * (i % 2 ? 26 : -22)).box({ w: 0.6, h: 0.72, d: 0.12, y: -0.36, z: 0.06, open: 'k' }).pop();
    }
    return;
  }
  medallion(g, 0, h / 2, 0.02, m);
  if (head) g.ball({ rx: 0.17, ry: 0.22, rz: 0.12, y: h / 2 + 0.04, z: 0.1, segments: 10, rings: 7 }).ball({ rx: 0.25, ry: 0.13, rz: 0.08, y: h / 2 - 0.24, z: 0.09, segments: 8, rings: 4 });
  g.box({ w: 0.62, h: 0.13, d: 0.14, y: h - 0.13, z: 0.07, open: 'kt' });
  const d = dice(seed);
  for (const s of [-1, 1]) {
    // a mask in leaves above, a hanging branch below it
    g.ball({ rx: 0.13, ry: 0.16, rz: 0.13, x: s * 0.52, y: h - 0.22, z: 0.06, segments: 8, rings: 5 });
    for (let i = 0; i < 6; i++) g.ball({ r: 0.065, x: s * (0.52 + 0.17 * Math.cos(i)), y: h - 0.22 + 0.19 * Math.sin(i), z: 0.05, segments: 5, rings: 3 });
    g.push().at(s * 0.8, 0.03, 0.02).rotZ(s * -7).scale(0.85, 1, 1);
    fasces(g, h - 0.12, 0.3);
    g.pop();
    let x = 1.3, i = 0;
    for (; x < w / 2 - 0.42; x += 0.7, i++) {
      g.push().at(s * x, h * (i % 2 ? 0.4 : 0.46), 0).rotZ(s * (i % 2 ? 17 : -31)).scale(s, 1, 1);
      if (i % 2) book(g); else board(g);
      g.pop();
      g.push().at(s * (x + 0.05), h - 0.3, 0.03);
      volute(g, 0.19, i % 2 ? -s : s);
      g.pop();
      g.push().at(s * (x + 0.36), 0.05, 0.03).rotZ(s * -24);
      spray(g, 0.55);
      g.pop();
    }
    // branches fill what is left
    for (let k = 0; k < Math.round(w * 2.2); k++) {
      const X = d(0.95, w / 2 - 0.12), Yy = d(0.08, h - 0.36);
      g.push().at(s * X, Yy, -0.01).rotZ(d(-60, 60));
      spray(g, 0.26);
      g.pop();
    }
  }
}

/** The lunettes of the porch, a half circle of radius `r`: banners and spears spread behind the crowned shield. */
function banners(g, r) {
  for (const s of [-1, 1]) {
    [80, 58, 37].forEach((a, i) => {
      const l = r - 0.1 - i * 0.06;
      g.push().at(s * 0.16, 0.1, 0.01 + 0.015 * i).rotZ(-s * a);
      g.box({ w: 0.05, h: l - 0.2, d: 0.06, z: 0.05, open: 'kb' });
      if (g.near) g.lathe({ profile: [[0.0, l - 0.22], [0.05, l - 0.15], [0.0, l]], segments: 4, z: 0.05 });
      const f = (t) => [s * (0.03 + 0.24 * t), 0.09 + 0.03 * Math.cos(t * 9)];
      for (let j = 0; j < 3; j++) {
        const [x0, z0] = f(j / 3), [x1, z1] = f((j + 1) / 3), q = [[x0, l * 0.36 + x0 * s * 0.5, z0], [x1, l * 0.36 + x1 * s * 0.5, z1], [x1, l * 0.86 - x1 * s * 0.35, z1], [x0, l * 0.86 - x0 * s * 0.35, z0]];
        g.face(s > 0 ? q : q.reverse());
      }
      g.pop();
    });
    if (!g.near) continue;
    g.push().at(s * 0.62, 0.05, 0.05).rotZ(s * -72);
    spray(g, 0.9);
    g.pop();
  }
}

/** The medallion of a panel: a wreath round a disc. */
function medallion(g, x, y, z, r) {
  g.push().at(x, y, z);
  if (g.near) {
    g.extrude({ pts: k16(r * 0.78), z0: 0, z1: 0.08, back: false });
    g.at(0, 0, 0.07).wreath({ r: r * 0.87, thick: r * 0.17 });
  } else g.extrude({ pts: k16(r), z0: 0, z1: 0.12, back: false });
  g.pop();
}

const k16 = (r) => Array.from({ length: 14 }, (_, i) => [r * Math.cos((i / 14) * 2 * Math.PI), r * Math.sin((i / 14) * 2 * Math.PI)]);

/** A sunk panel with a carved frieze: `x` its middle, `y` its foot, on the plane z = 0. */
function frieze(g, M, x, y, w, h, seed, head) {
  g.push().at(x, y, 0);
  g.mat(M.sunk).box({ w, h, d: 0.012, z: 0.006, open: 'klrtb' });
  if (!g.far) {
    g.mat(M.relief);
    if (w > 2) panel(g, w - 0.06, h, seed, head);
    else {
      // the narrow field between two torches: a tablet, scrolls and a branch
      g.push().at(0, h * 0.42, 0).rotZ(24);
      if (g.near) board(g); else g.box({ w: 0.86, h: 0.62, d: 0.1, y: -0.31, z: 0.05, open: 'k' });
      g.pop();
      if (g.near) {
        for (const s of [-1, 1]) {
          g.push().at(s * 0.32, h - 0.3, 0.03);
          volute(g, 0.2, s);
          g.pop();
          g.push().at(s * 0.4, 0.05, 0.02).rotZ(s * -10);
          spray(g, 0.75);
          g.pop();
        }
      }
    }
  }
  g.pop();
}

/* -------------------------------------------------------------------------------------------------- the front */

/** Granite foot between x0 and x1 with its front on the plane `z`, a shelf on it and grated windows of the basement. */
function foot(g, M, x0, x1, z, holes, back = 1.5) {
  const w = x1 - x0, x = (x0 + x1) / 2;
  g.mat(M.granite).box({ w, h: Y.plinth - (g.far ? 0 : 0.07), d: back, x, z: z - back / 2, open: g.far ? 'kb' : 'kbt' });
  if (g.far) return;
  g.mat(M.step).box({ w: w + 0.08, h: 0.07, d: back + 0.04, x, y: Y.plinth - 0.07, z: z + 0.04 - (back + 0.04) / 2, open: 'kb' });
  for (const hx of holes) {
    g.mat(M.grille).box({ w: 0.95, h: 0.56, d: 0.012, x: hx, y: 0.2, z: z + 0.006, open: 'klrtb' });
    if (g.near) g.mat(M.granite).box({ w: 1.05, h: 0.05, d: 0.05, x: hx, y: 0.77, z: z + 0.02, open: 'k' });
    if (g.near) for (let i = 0; i < 6; i++) g.mat(M.edge).box({ w: 0.025, h: 0.56, d: 0.02, x: hx - 0.4 + i * 0.16, y: 0.2, z: z + 0.02, open: 'ktb' });
  }
}

/** A wall plane from x0 to x1 (z = 0) between the foot and the frieze, with its foot band, line and belt; `at` = the bays. */
function wallStrip(g, M, x0, x1, at, belt = true) {
  const holes = g.near ? at.flatMap((x) => [{ x, ...LOW }, { x, ...HIGH }]) : [];
  g.mat(M.wall).wallOpenings({ x0, y0: Y.plinth, w: x1 - x0, h: Y.cap + 0.25 - Y.plinth, z: 0, depth: 0, holes });
  if (g.far) return;
  const w = x1 - x0, x = (x0 + x1) / 2;
  g.mat(M.white);
  g.box({ w, h: 0.2, d: 0.05, x, y: Y.plinth, z: 0.025, open: 'kblr' });
  if (belt) {
    g.box({ w, h: 0.32, d: 0.05, x, y: 7.46, z: 0.025, open: 'klr' });
    // the line under the lower windows stops at the balusters
    let a = x0;
    for (const b of [...at, null]) {
      const e = b === null ? x1 : b - 0.88;
      g.box({ w: e - a, h: 0.08, d: 0.07, x: (a + e) / 2, y: 2.27, z: 0.035, open: 'k' });
      if (b !== null) a = b + 0.88;
    }
    for (const b of at) g.box({ w: 1.76, h: 0.12, d: 0.24, x: b, y: 2.26, z: 0.12, open: 'k' });
  } else g.box({ w, h: 0.08, d: 0.07, x, y: 2.27, z: 0.035, open: 'k' });
}

const mids = [...WING.slice(0, 6).map((x) => x + 2.425), (WING[6] + ENDS[0]) / 2];

function wing(g, k, M, P) {
  const x0 = 19.55, x1 = ENDS[0];
  foot(g, M, x0, x1, -0.85, mids);
  g.push().at(0, 0, ZW);
  wallStrip(g, M, FLANK[1] - 0.1, x1, mids);
  for (const x of mids) g.put(P.bay, x, 0, 0);
  g.pop();
  for (const x of WING) g.put(P.column, x, 0, CW);
  under(g, M, x0, x1, ZW, FW);
  drain(g, M, 22.12, -0.7, Y.cap + 1.35);
  // the balustrade over the cornice, a pedestal over every column
  const y = Y.cornice, z = -1.5, posts = [...WING];
  g.mat(M.white).box({ w: x1 - x0 - 2.9, h: 0.62, d: 0.34, x: (x0 + 2.9 + x1) / 2, y: y - 0.1, z, open: 'b' });
  if (g.far) {
    g.box({ w: x1 - 22.5, h: Y.rail - y - 0.5, d: 0.2, x: (x1 + 22.5) / 2, y: y + 0.5, z, open: 'b' });
  } else {
    const ends = [22.45, ...posts, x1];
    for (let i = 0; i + 1 < ends.length; i++) {
      const a = ends[i] + (i ? 0.46 : 0), b = ends[i + 1] - (i + 2 < ends.length ? 0.46 : 0), n = Math.floor((b - a) / 0.36);
      if (n < 1) continue;
      g.mat(M.white).box({ w: b - a, h: 0.12, d: 0.36, x: (a + b) / 2, y: y + 1.39, z }).box({ w: b - a, h: 0.1, d: 0.44, x: (a + b) / 2, y: y + 1.5, z });
      for (let j = 0; j < n; j++) g.put(P.baluster, a + ((j + 0.5) * (b - a)) / n, y + 0.52, z);
    }
  }
  for (const x of posts) {
    g.mat(M.wall).box({ w: 0.92, h: 1.62, d: 0.6, x, y: y - 0.02, z, open: 'b' });
    if (!g.far) g.mat(M.white).box({ w: 1.02, h: 0.14, d: 0.7, x, y: y + 1.6, z }).box({ w: 1.0, h: 0.12, d: 0.68, x, y: y + 0.4, z });
  }
}

/** The underside of the architrave between the wall and the frieze. */
function under(g, M, x0, x1, z0, z1) {
  g.mat(M.white).ao(0.7).quad([x0, Y.cap, z0], [x1, Y.cap, z0], [x1, Y.cap, z1], [x0, Y.cap, z1]).ao(1);
}

function drain(g, M, x, z, top) {
  if (g.far) return;
  g.mat(M.wall).cyl({ r: 0.11, h: top - 0.2, x, y: 0.2, z, segments: g.seg(8, 5), caps: false });
  if (g.near) {
    g.lathe({ profile: [[0.11, top - 0.05], [0.2, top + 0.22], [0.2, top + 0.34]], segments: 8, x, z });
    for (const y of [2.6, 5, 7.4]) g.box({ w: 0.26, h: 0.05, d: 0.26, x, y, z });
  }
}

function flank(g, k, M, P) {
  // the corner column on its own pier
  foot(g, M, 17.7, 19.72, 0.17, [], 2.4);
  g.put(P.column, CORNER, 0, CC);
  const [a, b] = FLANK, x = (a + b) / 2;
  foot(g, M, a - 0.05, b + 0.05, 0.28, [x], 3);
  const o = { x, y: 2.62, w: 1.56, h: 3.36 };
  g.push().at(0, 0, -0.14);
  g.mat(M.wall).wallOpenings({ x0: a, y0: Y.plinth, w: b - a, h: Y.cap + 0.2 - Y.plinth, z: 0, depth: 0, holes: g.near ? [o] : [] });
  if (g.far) pane(g, k, x, 0.03, o);
  else g.mat(M.wall).window({ ...o, z: 0, reveal: 0.55, frame: 0.08, bars: [2, 4], frameMat: M.frame, sill: false, surround: false });
  pilaster(g, M, 17.08, 1.14);
  pilaster(g, M, 11.75, 1.2);
  if (!g.far) {
    const w = 16.51 - 12.35, m = (16.51 + 12.35) / 2;
    g.mat(M.white).box({ w, h: 0.2, d: 0.08, x: m, y: Y.plinth, z: 0.04, open: 'kblr' }).box({ w, h: 0.1, d: 0.1, x: m, y: 2.44, z: 0.05, open: 'klr' }).box({ w, h: 0.34, d: 0.08, x: m, y: 7.42, z: 0.04, open: 'klr' }).box({ w, h: 0.1, d: 0.14, x: m, y: 9.86, z: 0.07, open: 'klr' });
  }
  // the relief: men and women of the peoples, moving towards the porch
  const w = 4.1, m = 14.43;
  if (g.far) g.mat(M.sunk).box({ w, h: 2.0, d: 0.02, x: m, y: 7.82, z: 0.01, open: 'k' });
  else {
    g.mat(M.sunk).box({ w, h: 2.04, d: 0.014, x: m, y: 7.8, z: 0.007, open: 'klrtb' });
    g.mat(M.relief);
    if (g.near) {
      g.withLod('mid', () => {
        const poses = ['stride', 'contrapposto', 'blessing', 'stand', 'stride', 'victory', 'contrapposto'], n = poses.length;
        for (let i = 0; i < n; i++) {
          g.push().at(m + (i - (n - 1) / 2) * 0.56, 7.8, 0.05).scale(1.12, 1, 0.42).rotY(i % 2 ? 34 : -28);
          g.figure({ h: 1.86 + 0.04 * (i % 3), pose: poses[i], robe: i % 3 === 1 ? 'short' : 'long', female: i % 2 === 0, seed: 40 + i });
          g.pop();
        }
      });
    } else for (let i = 0; i < 7; i++) g.box({ w: 0.42, h: 1.72, d: 0.12, x: m + (i - 3) * 0.56, y: 7.8, z: 0.06, open: 'kb' });
  }
  g.pop();
  // the cheeks: towards the wing, and into the porch
  g.mat(M.wall);
  g.push().at(b, 0, 0).rotY(90).box({ w: 2.3, h: Y.cap + 0.2 - Y.plinth, d: 0.02, x: 1.22, y: Y.plinth, z: -0.01, open: 'klrtb' }).pop();
  g.push().at(a, 0, 0).rotY(-90).box({ w: 3.0, h: Y.cap + 0.3 - Y.plinth, d: 0.02, x: -1.55, y: Y.plinth, z: -0.01, open: 'klrtb' }).pop();
  under(g, M, b, 19.62, -2.3, FC);
}

/** The right half of the porch; the door bay is drawn once, by `middle`. */
function halfPorch(g, k, M, P) {
  for (const x of PORCH) g.put(P.column, x, 0, CP);
  // the blocks the columns stand on, and the wide steps between and before them
  for (const [a, b] of [[1.98, 5.42], [9.2, FLANK[0] - 0.05]]) {
    g.mat(M.granite).box({ w: b - a, h: Y.plinth - 0.07, d: 1.7, x: (a + b) / 2, z: -0.95, open: 'b' });
    if (!g.far) g.mat(M.step).box({ w: b - a + 0.06, h: 0.07, d: 1.74, x: (a + b) / 2, y: Y.plinth - 0.07, z: -0.95, open: 'b' });
  }
  g.push().at(0, 0, ZP);
  lunetteBay(g, k, M, 7.29, false);
  g.pop();
}

/** A bay of the porch wall round x: window or door, frieze of rosettes on consoles, arch with its carved lunette. */
function lunetteBay(g, k, M, x, door) {
  const R = 1.76, S = 7.85;
  const o = door ? { x, y: Y.floor, w: 2.1, h: 4.95 } : { x, y: 2.95, w: 1.66, h: 2.88 };
  if (g.far) {
    if (door) g.mat(M.oak).box({ w: o.w, h: o.h, d: 0.03, x, y: o.y, z: 0.015, open: 'kb' });
    else pane(g, k, x, 0.03, o);
    g.mat(M.sunk).face(Array.from({ length: 9 }, (_, i) => [x + R * Math.cos((i * Math.PI) / 8), S + R * Math.sin((i * Math.PI) / 8), 0.03]));
    return;
  }
  if (door) g.mat(M.wall).door({ ...o, z: 0, reveal: 0.4, leaves: 2, panels: [1, 5], mat: M.oak });
  else g.mat(M.wall).window({ ...o, z: 0, reveal: 0.35, frame: 0.08, bars: [2, 6], frameMat: M.frame, sill: false, surround: false });
  g.mat(M.white);
  const b = door ? 0.42 : 0.24;
  for (const s of [-1, 1]) {
    g.box({ w: b, h: o.h + b, d: 0.12, x: x + s * (o.w / 2 + b / 2), y: o.y, z: 0.06, open: 'kb' });
    if (g.near) g.box({ w: b * 0.4, h: o.h + b * 0.4, d: 0.05, x: x + s * (o.w / 2 + b * 0.2), y: o.y, z: 0.14, open: 'kb' });
  }
  g.box({ w: o.w, h: b, d: 0.12, x, y: o.y + o.h, z: 0.06, open: 'klr' });
  // hood, rosettes, the cornice that carries the arch
  g.box({ w: 4.0, h: 0.16, d: 0.16, x, y: 6.52, z: 0.08, open: 'k' }).box({ w: 4.14, h: 0.22, d: 0.3, x, y: 6.68, z: 0.15, open: 'k' });
  g.box({ w: 4.76, h: 0.17, d: 0.34, x, y: 7.52, z: 0.17, open: 'k' }).box({ w: 4.96, h: 0.16, d: 0.46, x, y: 7.69, z: 0.23, open: 'k' });
  for (const s of [-1, 1]) {
    g.box({ w: 0.36, h: 0.62, d: 0.26, x: x + s * 2.12, y: 6.9, z: 0.13, open: 'k' });
    if (g.near) g.box({ w: 0.3, h: 0.5, d: 0.2, x: x + s * 2.12, y: 6.4, z: 0.1, open: 'kt' }).box({ w: 0.26, h: 0.24, d: 0.13, x: x + s * 2.12, y: 6.16, z: 0.065, open: 'kt' });
  }
  if (g.near) for (let i = 0; i < 4; i++) g.push().at(x + (i - 1.5) * 0.92, 7.21, 0).rotX(90).lathe({ profile: [[0.21, 0], [0.21, 0.05], [0.16, 0.07], [0.14, 0.05], [0.09, 0.05], [0.06, 0.1], [0, 0.11]], segments: 12 }).pop();
  // the arch and its shield
  g.arch({ w: 2 * R, rise: R, thick: 0.35, depth: 0.16, x, y: S, z: 0.16, segments: g.seg(24, 10), faces: 'fse' });
  g.box({ w: 0.42, h: 0.72, d: 0.34, x, y: S + R - 0.12, z: 0.17, open: 'k' });
  g.push().at(x, S, 0);
  g.mat(M.sunk).face(Array.from({ length: 13 }, (_, i) => [R * Math.cos((i * Math.PI) / 12), R * Math.sin((i * Math.PI) / 12), 0.02]));
  g.mat(M.relief);
  banners(g, R);
  g.at(0, 0, 0.06).scale(0.78, 0.8, 1.1);
  cartouche(g);
  g.pop();
  if (!g.near) return;
  // trophies in the corners over the arch
  for (const s of [-1, 1]) {
    g.push().at(x + s * 1.95, 9.45, 0.01).rotZ(s * 28);
    g.box({ w: 0.7, h: 0.5, d: 0.08, y: -0.25, z: 0.04, open: 'k' }).box({ w: 0.56, h: 0.36, d: 0.03, y: -0.18, z: 0.09, open: 'k' });
    for (const a of [-55, -20, 35, 70]) g.push().rotZ(a).cyl({ r: 0.035, h: 1.0, y: -0.5, z: 0.04, segments: 5 }).pop();
    g.pop();
  }
  if (door) {
    for (const s of [-1, 1]) g.mat(M.plate).box({ w: 0.6, h: 0.9, d: 0.05, x: x + s * 2.3, y: 2.7, z: 0.025, open: 'k' });
    return;
  }
  // torches in oak leaves beside the window, a strip of joints outside them
  const t = g.part((p) => fasces(p.mat(M.relief), 2.95, 0.21));
  for (const s of [-1, 1]) g.put(t, x + s * 1.42, 2.95, 0.02);
  g.mat(M.joints);
  for (const s of [-1, 1]) g.box({ w: 0.5, h: 3.4, d: 0.04, x: x + s * 2.12, y: 2.9, z: 0.02, open: 'kb' });
}

function middle(g, k, M) {
  const a = FLANK[0], y = Y.floor;
  // back wall, floor and ceiling of the porch
  g.push().at(0, 0, ZP);
  const holes = g.near ? [{ x: 0, y, w: 2.1, h: 4.95 }, { x: 7.29, y: 2.95, w: 1.66, h: 2.88 }, { x: -7.29, y: 2.95, w: 1.66, h: 2.88 }] : [];
  g.mat(M.wall).ao(0.85).wallOpenings({ x0: -a, y0: y, w: 2 * a, h: Y.cap + 0.3 - y, z: 0, depth: 0, holes });
  g.ao(1);
  if (!g.far) {
    for (const [x0, x1] of [[-a, -9.8], [-4.8, -2.5], [2.5, 4.8], [9.8, a]]) g.mat(M.white).box({ w: x1 - x0, h: 0.33, d: 0.1, x: (x0 + x1) / 2, y: 7.52, z: 0.05, open: 'klr' }).box({ w: x1 - x0, h: 0.1, d: 0.08, x: (x0 + x1) / 2, y: 2.44, z: 0.04, open: 'klr' });
  }
  lunetteBay(g, k, M, 0, true);
  g.pop();
  g.mat(M.step).quad([-a, y, -0.9], [a, y, -0.9], [a, y, ZP], [-a, y, ZP]);
  g.mat(M.ceiling);
  const yc = Y.cap + 0.28;
  g.quad([-a, yc, ZP], [a, yc, ZP], [a, yc, -1.36], [-a, yc, -1.36]);
  g.quad([a, Y.cap, -1.36], [-a, Y.cap, -1.36], [-a, yc, -1.36], [a, yc, -1.36]);
  under(g, M, -a, a, -1.36, FP);
  // the steps: three between the blocks, five before them with their returns
  const run = 0.36, rise = y / 8;
  if (g.far) {
    g.mat(M.step).quad([-10.6, 0, 1.75], [10.6, 0, 1.75], [10.6, y, -0.9], [-10.6, y, -0.9]);
    return;
  }
  g.mat(M.step);
  for (let i = 0; i < 5; i++) {
    const z1 = -0.1 + run * (5 - i), e = 9.9 + run * (5 - i) * 0.9;
    g.box({ w: 2 * e, h: rise, d: z1 + 0.4, y: rise * i, z: (z1 - 0.4) / 2, open: 'kb' });
  }
  for (const [x0, x1] of [[-9.2, -5.42], [-1.98, 1.98], [5.42, 9.2]]) for (let i = 5; i < 8; i++) g.box({ w: x1 - x0, h: rise, d: 0.4 + run * (8 - i), x: (x0 + x1) / 2, y: rise * i, z: -1.3 + (0.4 + run * (8 - i)) / 2, open: 'kblr' });
}

function pavilion(g, k, M, P) {
  const [a, b] = ENDS, m = (a + b) / 2, x0 = 59.6, x1 = 74.4, zi = 2.95;
  // the wall that returns to the wing: one bay
  foot(g, M, a - 0.12, b + 0.12, FE + 0.12, [], 6.4);
  foot(g, M, x0 - 0.12, x1 + 0.12, 5.2, [62.6, 67, 71.4], 2);
  g.push().at(a, 0, 0).rotY(-90);
  wallStrip(g, M, ZW, FE, [1.0]);
  g.put(P.bay, 1.0, 0, 0);
  g.pop();
  // corner piers, smooth, and the recessed wall behind the four columns
  g.push().at(0, 0, FE);
  wallStrip(g, M, a, x0 + 0.1, [], false);
  wallStrip(g, M, x1 - 0.1, b, [], false);
  g.pop();
  for (const s of [-1, 1]) g.mat(M.wall).push().at(m + s * 7.3, 0, (FE + zi) / 2).rotY(s < 0 ? 90 : -90).box({ w: FE - zi, h: Y.cap + 0.2 - Y.plinth, d: 0.02, y: Y.plinth, z: -0.01, open: 'klrtb' }).pop();
  g.push().at(0, 0, zi);
  const at = [62.6, 67, 71.4];
  wallStrip(g, M, x0 + 0.1, x1 - 0.1, at);
  for (const x of at) g.put(P.bayV, x, 0, 0);
  for (const x of PAVILION) if (!g.far) pilaster(g, M, x, 0.9);
  g.pop();
  for (const x of PAVILION) g.put(P.column, x, 0, CV);
  under(g, M, x0, x1, zi, FV);
  // attic: a high middle with a carved panel over the columns, lower walls round it
  const y = Y.cornice - 0.1;
  g.mat(M.wall).box({ w: x1 - x0 - 0.3, h: 2.75, d: 1.6, x: m, y, z: FV - 0.95, open: 'b' });
  g.box({ w: 5, h: 0.5, d: 1.3, x: m, y: y + 3.0, z: FV - 1.1, open: 'b' });
  cap(g, M, [[x0 + 0.15, FV - 1.75], [x0 + 0.15, FV - 0.15], [x1 - 0.15, FV - 0.15], [x1 - 0.15, FV - 1.75]], y + 2.72, true);
  g.push().at(m, y + 0.72, FV - 0.15);
  if (g.far) g.mat(M.sunk).box({ w: 9.8, h: 1.4, d: 0.02, z: 0.01, open: 'k' });
  else {
    g.mat(M.sunk).box({ w: 9.8, h: 1.42, d: 0.012, z: 0.006, open: 'klrtb' });
    g.mat(M.relief);
    for (let i = 0; i < 5; i++) {
      const x = (i - 2) * 1.94;
      medallion(g, x, 0.74, 0.02, 0.5);
      if (g.near) for (const [q, r] of [[0.74, 0.13], [0.58, 0.07]]) g.garland([x - q, 1.3, 0.07], [x + q, 1.3, 0.07], q * 1.55, r);
      if (i < 4) g.push().at(x + 0.97, 0.05, 0).box({ w: 0.24, h: 1.3, d: 0.1, z: 0.05, open: 'k' }).box({ w: 0.34, h: 0.34, d: 0.16, y: 0.5, z: 0.08, open: 'k' }).pop();
    }
  }
  g.pop();
  const low = [[a + 0.15, -8], [a + 0.15, FE - 0.2], [b - 0.15, FE - 0.2], [b - 0.15, -30]];
  g.mat(M.wall).wall({ path: low, y, h: 1.9 });
  g.mat(M.court).wall({ path: low.map(([x, z], i) => [i < 2 ? a + 0.6 : b - 0.6, i % 3 ? FE - 0.65 : z]).reverse(), y, h: 1.9 });
  if (!g.far) g.mat(M.white).sweep({ path: low, y: y + 0.0, profile: [[0, 0], [0.04, 0], [0.04, 0.55], [0, 0.57]], caps: false });
  g.mat(M.white).sweep({ path: low, y: y + 1.74, profile: [[0, 0], [0.12, 0.05], [0.12, 0.16], [-0.5, 0.18]], caps: true });
}

/** A small cornice with a metal top on the walls of an attic. */
function cap(g, M, path, y, open) {
  g.mat(M.white).sweep({ path, y, closed: !open, profile: g.near ? [[0, 0], [0.05, 0.02], [0.07, 0.12], [0.26, 0.15], [0.26, 0.26], [0.34, 0.33], [0.34, 0.37], [-0.6, 0.42]] : [[0, 0], [0.07, 0.1], [0.28, 0.15], [0.34, 0.37], [-0.6, 0.42]] });
}

/* ------------------------------------------------------------------------------------- the great entablature */

/** The plan of the frieze from the middle of the porch round the right half; `r` true: the back of the right side. */
const half = [[11.1, FP], [11.1, 0.02], [17.72, 0.02], [17.72, FC], [19.62, FC], [19.62, FW], [ENDS[0] - 0.05, FW], [ENDS[0] - 0.05, FE], [59.6, FE], [59.6, FV], [74.4, FV], [74.4, FE], [ENDS[1], FE]];

function cornices(g, M, P) {
  const e = ENDS[1];
  const path = [...half, [e, BACK.r], [57.2, BACK.r], [57.2, BACK.barR], [13.2, BACK.barR], [13.2, BACK.hall], [-13.3, BACK.hall], [-13.3, BACK.barL], [-55.5, BACK.barL], [-55.5, BACK.l], [-e, BACK.l], ...half.map(([x, z]) => [-x, z]).reverse()];
  const prof = g.near
    ? [[0, 0], [0, 0.94], [0.04, 0.96], [0.04, 1.02], [0.1, 1.07], [0.1, 1.27], [0.84, 1.29], [0.84, 1.25], [0.89, 1.25], [0.89, 1.5], [0.92, 1.52], [0.97, 1.62], [1.05, 1.7], [1.05, 1.76], [-0.7, 1.84]]
    : g.mid ? [[0, 0], [0, 1.02], [0.1, 1.08], [0.1, 1.27], [0.89, 1.28], [0.89, 1.5], [1.05, 1.76], [-0.7, 1.84]] : [[0, 0], [0, 1.2], [0.89, 1.28], [1.05, 1.76], [-0.7, 1.84]];
  g.mat(M.white).sweep({ path, closed: true, y: Y.cap, profile: prof });
  if (g.far) return;
  // the blocks under the cornice, four to a bay of the wings
  const row = (p, q, z, ry, n) => {
    for (let i = 0; i < n; i++) {
      const t = p + ((q - p) * (i + 0.5)) / n;
      if (ry === 0) g.put(P.mutule, t, Y.cap, z, 0);
      else g.put(P.mutule, z, Y.cap, t, ry);
    }
  };
  for (const s of [-1, 1]) {
    const f = (a, b, z, n) => (s > 0 ? row(a, b, z, 0, n) : row(-b, -a, z, 0, n));
    f(10.35, 17.95, 0.02, 6);
    f(18.7, 19.9, FC, 1);
    f(20.05, 56.95, FW, 30);
    f(58.0, 59.0, FE, 1);
    f(59.7, 74.3, FV, 12);
    f(75.0, 76.4, FE, 1);
    row(-0.1, 3.8, s * (ENDS[0] - 0.05), s > 0 ? -90 : 90, 3);
    row(-26, 3.9, s * e, s > 0 ? 90 : -90, 24);
  }
  row(-9.7, 9.7, FP, 0, 16);
}

/* ------------------------------------------------------------------------------------ attic, tier, upper block */

function halfAttic(g, k, M) {
  const y = Y.cornice - 0.08, z = -0.32;
  // over the piers: lower, two shields and an open book between them
  const a = 10.75, b = 18.15;
  g.mat(M.wall).box({ w: b - a, h: 3.0, d: 1.2, x: (a + b) / 2, y, z: z - 0.6, open: 'bl' });
  cap(g, M, [[a, z], [b, z], [b, z - 1.2]], y + 2.96, true);
  g.push().at(0, y + 1.16, z);
  g.mat(M.relief);
  if (g.far) g.mat(M.sunk).box({ w: 6.6, h: 1.7, d: 0.05, x: 14.5, z: 0.02, open: 'k' });
  else {
    const c = g.part((p) => cartouche(p.mat(M.relief)));
    g.put(c, 17.42, 0, 0);
    g.put(c, 11.88, 0, 0);
    g.push().at(14.6, 0.2, 0);
    // (the writing must not run backwards on the mirrored side: it is only strokes)
    tablet(g, 3.6);
    g.pop();
    g.mat(M.white).box({ w: 4.6, h: 0.09, d: 0.08, x: 14.6, y: -0.26, z: 0.04, open: 'k' });
  }
  g.pop();
  // the pier at the end and the low wall that leads to the balustrade
  g.mat(M.wall).box({ w: 1.45, h: 1.85, d: 0.9, x: 18.85, y, z: -0.98, open: 'b' }).box({ w: 2.95, h: 1.72, d: 0.7, x: 21.0, y, z: -1.6, open: 'b' });
  if (!g.far) {
    g.mat(M.white).box({ w: 1.55, h: 0.6, d: 1.0, x: 18.85, y, z: -0.98, open: 'b' }).box({ w: 3.0, h: 0.6, d: 0.8, x: 21.0, y, z: -1.6, open: 'b' });
    g.box({ w: 1.68, h: 0.13, d: 1.14, x: 18.85, y: y + 1.76, z: -0.98 }).box({ w: 3.06, h: 0.13, d: 0.92, x: 21.02, y: y + 1.66, z: -1.6 });
  }
  // right half of the middle: panels parted by bundles of rods
  g.push().at(0, 12.76, 0);
  frieze(g, M, 7.5, 0, 4.7, 1.38, 311, true);
  frieze(g, M, 3.9, 0, 1.15, 1.38, 47);
  if (!g.far) {
    const f = g.part((p) => fasces(p.mat(M.relief), 1.62, 0.24));
    for (const x of [3.05, 4.75, 10.2]) g.put(f, x, -0.12, 0.02);
  }
  g.pop();
}

function crown(g, k, M) {
  const y = Y.cornice - 0.08;
  g.mat(M.wall).box({ w: 21.5, h: 3.42, d: 1.6, y, z: -0.8, open: 'b' });
  if (!g.far) g.mat(M.white).box({ w: 21.52, h: 0.2, d: 0.06, y: 12.5, z: 0.03, open: 'klr' });
  cap(g, M, [[-10.75, -1.6], [-10.75, 0], [10.75, 0], [10.75, -1.6]], y + 3.24, true);
  g.push().at(0, 12.76, 0);
  frieze(g, M, 0, 0, 5.2, 1.38, 808, false);
  g.pop();
  // the pedestal and the group: Minerva with her spear, two winged women leaning on tambourines at her feet
  g.mat(M.wall).box({ w: 21.0, h: 0.56, d: 1.3, y: 15.36, z: -0.95, open: 'b' });
  if (!g.far) g.mat(M.edge).box({ w: 21.1, h: 0.04, d: 1.4, y: 15.92, z: -0.95, open: 'b' });
  g.mat(M.edge).box({ w: 9.7, h: 0.4, d: 1.95, y: 15.96, z: -0.85, open: 'b' });
  const top = 16.65;
  g.box({ w: 7.7, h: top - 16.36, d: 1.75, y: 16.36, z: -0.85, open: 'b' });
  g.mat(M.bronze);
  g.push().at(0, top, -0.95);
  if (g.far) {
    g.lathe({ profile: [[0.72, 0], [0.6, 1.8], [0.66, 3.1], [0.3, 3.7], [0, 4.4]], segments: 5 });
    for (const s of [-1, 1]) g.push().at(s * 1.9, 0, 0).lathe({ profile: [[1.45, 0], [0.6, 1.3], [0, 2.35]], segments: 4 }).pop();
  } else {
    const detail = g.near ? 'medium' : 'low';
    g.lathe({ profile: [[0.86, 0], [0.8, 0.3], [0.6, 0.36]], segments: g.seg(12, 6) });
    g.push().at(0, 0.32, 0).figure({ h: 3.9, female: true, detail, dress: 'himation', pose: { base: 'contrapposto', armR: { to: [-0.165, 0.735, 0.1], pole: [-0.7, -1, -0.1] }, armL: { to: [0.05, 0.75, 0.14] }, look: -8 }, helmet: true, holdR: { type: 'spear', h: 1.02 }, seed: 5 });
    g.pop();
    for (const s of [-1, 1]) {
      g.push();
      if (s < 0) g.mirrorX();
      companion(g, detail, s);
      g.pop();
    }
  }
  g.pop();
}

/** A winged woman on the right of Minerva, her legs stretched outwards along the cornice, an arm over the tambourine. */
function companion(g, detail, s) {
  const h = 3.15;
  g.push().at(1.62, -0.205 * h, 0).rotY(56);
  g.figure({ h, female: true, detail, pose: { base: 'seated', legL: [88, 42, 3], legR: [80, 56, 7], armL: { to: [0.3, 0.72, 0.26] }, armR: { to: [-0.2, 0.52, 0.12] }, twist: -30, look: -24, lean: -10, bow: 0 }, robe: 'long', wings: { span: 0.46, raise: -50, sweep: 20 }, seed: 11 + s });
  g.pop();
  g.box({ w: 1.2, h: 0.85, d: 0.9, x: 1.55, z: -0.25 });
  // the tambourine under the outer hand, the wreath under the inner one
  g.push().at(2.66, 1.62, -0.02).rotY(26).rotZ(-18).rotX(90).cyl({ r: 0.58, h: 0.13, y: -0.06, segments: g.seg(18, 8) }).pop();
  if (g.near) g.push().at(1.02, 0.2, 0.42).rotX(-60).wreath({ r: 0.36, thick: 0.085 }).pop();
}

function halfBlock(g, k, M) {
  const w = 13, d = ZB - ZBB, zc = (ZB + ZBB) / 2;
  // the tier beside the block, with its own cornice and a blocking course
  const a = 18.5, z = ZB - 0.35;
  g.mat(M.wall).box({ w: a, h: 7.3, d: -ZBB + z, x: a / 2, y: 12, z: (z + ZBB) / 2, open: 'bl' });
  g.mat(M.white).sweep({ path: [[w, z], [a, z], [a, ZBB], [w, ZBB]], y: 18.55, profile: g.far ? [[0, 0], [0.75, 0.55], [0.85, 0.95], [-0.8, 1]] : [[0, 0], [0.05, 0.02], [0.08, 0.2], [0.1, 0.42], [0.72, 0.44], [0.72, 0.7], [0.88, 0.92], [0.88, 0.97], [-0.8, 1.02]], caps: false });
  g.mat(M.wall).box({ w: a - 0.1, h: 1.25, d: -ZBB + z - 0.1, x: (a - 0.1) / 2, y: 19.5, z: (z + ZBB) / 2, open: 'bl' });
  g.mat(M.white).sweep({ path: [[w, z - 0.05], [a - 0.1, z - 0.05], [a - 0.1, ZBB + 0.05], [w, ZBB + 0.05]], y: 20.7, profile: [[0, 0], [0.08, 0.04], [0.34, 0.12], [0.42, 0.34], [-0.6, 0.38]], caps: false });
  g.mat(M.roof).quad([0, 21.0, z], [a, 21.0, z], [a, 21.0, ZBB], [0, 21.0, ZBB]);
  if (!g.far) {
    g.mat(M.white);
    for (let i = 0; i < 4; i++) g.box({ w: 0.55, h: 0.15, d: 0.58, x: w + 0.9 + i * 1.32, y: 18.84, z: z + 0.4, open: 'kt' });
    for (let i = 0; i < 8; i++) g.box({ w: 0.58, h: 0.15, d: 0.55, x: a + 0.4, y: 18.84, z: z - 0.6 - i * 1.28, open: 'lt' });
  }
  // the block: a string under fans of leaves, a carved band below it
  g.mat(M.wall).box({ w, h: 9.6, d, x: w / 2, y: 13, z: zc, open: 'bl' });
  const run = [[0, ZB], [w, ZB], [w, ZBB], [0, ZBB]];
  g.mat(M.white).sweep({ path: run, y: 20.46, profile: g.far ? [[0, 0], [0.12, 0.05], [0.12, 0.4], [0, 0.45]] : [[0, 0], [0.05, 0], [0.05, 0.3], [0.1, 0.34], [0.14, 0.4], [0.14, 0.45], [0, 0.47]], caps: false });
  g.sweep({ path: run, y: 22.05, profile: g.far ? [[0, 0], [0.2, 0.2], [0.95, 0.5], [1.1, 0.95], [-0.6, 1]] : [[0, 0], [0.06, 0.02], [0.1, 0.12], [0.14, 0.14], [0.14, 0.4], [0.88, 0.42], [0.88, 0.66], [0.96, 0.72], [1.1, 0.88], [1.1, 0.95], [-0.6, 1.0]], caps: false });
  if (!g.far) {
    const mod = g.part((p) => p.mat(M.white).box({ w: 0.24, h: 0.17, d: 0.62, y: 0, z: 0.45, open: 'kt' }).box({ w: 0.16, h: 0.1, d: 0.3, y: -0.09, z: 0.25, open: 'kt' }));
    for (let x = 0.25; x < w + 0.6; x += 0.5) g.put(mod, x, 22.3, ZB, 0);
    for (let q = ZB - 0.1; q > ZBB; q -= 0.5) g.put(mod, w, 22.3, q, 90);
    const fan = g.part((p) => palmette(p.mat(M.relief)));
    for (const x of [4.05, 8.0, 11.7]) g.put(fan, x, 21.02, ZB, 0);
    for (const q of [-11.6, -15.2, -18.8]) g.put(fan, w, 21.02, q, 90);
    g.push().at(0, 18.6, ZB);
    for (const x of [1.65, 4.95, 8.25]) frieze(g, M, x, 0, 3.3, 1.6, 600 + x * 10, true);
    g.pop();
  }
  // the broken attic on top: a pier, a slope, a flat raised middle; it runs back as a roof
  const yt = 23.0, p = 12.75, zf = ZB - 0.12;
  const line = [[p, 24.98], [9.7, 24.98], [9.7, 24.88], [4.95, 26.05], [4.95, 26.84], [0, 26.84]];
  g.mat(M.wall).face([[0, yt, zf], [p, yt, zf], ...line.map(([x, y]) => [x, y, zf])], { concave: true });
  g.push().at(p, 0, (zf + ZBB) / 2).rotY(90).box({ w: zf - ZBB, h: 24.98 - yt, d: 0.02, y: yt, z: -0.01, open: 'klrtb' }).pop();
  g.push().at(4.95, 0, (zf + ZBB) / 2).rotY(90).box({ w: zf - ZBB, h: 0.9, d: 0.02, y: 25.95, z: -0.01, open: 'klrtb' }).pop();
  g.push().at(0, 0, ZBB).rotY(180).mat(M.court).face([[-p, yt, 0], [0, yt, 0], ...line.slice().reverse().map(([x, y]) => [-x, y, 0])], { concave: true }).pop();
  g.mat(M.roof);
  g.quad([4.95, 26.05, zf], [9.7, 24.88, zf], [9.7, 24.88, ZBB], [4.95, 26.05, ZBB]);
  const pr = g.near ? [[0, 0], [0.05, 0], [0.07, 0.1], [0.36, 0.13], [0.36, 0.25], [0.46, 0.34], [0.46, 0.4], [-0.4, 0.42]] : [[0, 0], [0.07, 0.08], [0.38, 0.14], [0.46, 0.4], [-0.4, 0.42]];
  g.mat(M.white);
  // cornices: round the pier, round the raised middle, and a thin one up the slope
  g.sweep({ path: [[9.7, zf - 0.6], [9.7, zf], [p, zf], [p, ZBB], [9.7, ZBB]], y: 24.98, profile: pr, caps: true });
  g.sweep({ path: [[0, zf], [4.95, zf], [4.95, ZBB], [0, ZBB]], y: 26.84, profile: pr, caps: false });
  g.sweepV({ path: [[4.95, 26.02], [9.75, 24.84]], z: zf, profile: g.far ? [[0, 0], [0.24, 0.05], [-0.2, 0.18]] : [[0, 0], [0.18, 0.02], [0.24, 0.1], [0.24, 0.16], [-0.2, 0.2], [-0.2, -0.04]], caps: true });
  g.mat(M.court).quad([9.7, 24.8, ZBB], [9.7, 24.8, zf], [9.7, 25.4, zf], [9.7, 25.4, ZBB]);
  g.mat(M.roof).quad([9.7, 25.39, zf], [p, 25.39, zf], [p, 25.39, ZBB], [9.7, 25.39, ZBB]).quad([0, 27.25, zf], [4.95, 27.25, zf], [4.95, 27.25, ZBB], [0, 27.25, ZBB]);
  if (g.far) return;
  g.mat(M.relief);
  g.push().at(11.35, 24.12, zf + 0.06).wreath({ r: 0.66, thick: 0.13 }).pop();
  // two ribbons in loops from the claws of the eagle to the piers
  for (const [x0, x1, q, w] of g.near ? [[0.75, 6.4, 0, 0.42], [0.7, 3.4, 2.4, 0.34]] : [[0.75, 6.4, 0, 0.42]]) {
    const n = g.near ? Math.round((x1 - x0) * 8) : 14, path = [];
    for (let i = 0; i <= n; i++) {
      const t = i / n, a = q + (x1 - x0) * t * 5.6;
      path.push([x0 + (x1 - x0) * t - 0.13 * Math.sin(2 * a), 24.18 - 0.12 * t + w * (1 - 0.35 * t) * Math.sin(a) + (q ? -0.15 : 0.1), zf + 0.06]);
    }
    g.tube({ path, r: 0.075, segments: g.seg(5, 4) });
  }
}

function palmette(g) {
  if (g.mid) return g.extrude({ pts: [[-0.45, 0], [0.45, 0], [0.36, 0.55], [0, 0.85], [-0.36, 0.55]], z0: 0, z1: 0.12, back: false });
  g.box({ w: 1.0, h: 0.1, d: 0.12, z: 0.06, open: 'k' });
  for (let i = 0; i < 7; i++) {
    const a = (i - 3) * 27, l = 0.82 - 0.05 * Math.abs(i - 3);
    g.push().at(0, 0.08, 0).rotZ(-a).face([[-0.05, 0.1, 0.02], [0.05, 0.1, 0.02], [0.13, l * 0.72, 0.14], [0, l, 0.04], [-0.13, l * 0.72, 0.14]]).pop();
  }
  g.ball({ r: 0.15, y: 0.16, z: 0.08, segments: 8, rings: 5 });
  return g;
}

/* ----------------------------------------------------------------------------- courts, back and roofs, plainly */

function back(g, k, M, P) {
  // the eagle in the raised middle of the attic
  if (!g.far) {
    g.mat(M.relief).push().at(0, 23.85, ZB - 0.02);
    g.eagle({ h: 2.5, heads: 2, crown: true, spread: 1.06, raise: 22, sweep: -9, relief: 0.4, detail: g.near ? 'medium' : 'tiny' });
    g.pop();
  }
  // the flag on the roof
  g.mat(M.grille).cyl({ r: 0.07, h: 7.5, y: 27.2, z: -14, segments: g.far ? 3 : 6 });
  const F = k.KIND.flat;
  [['#F4F5F7', 34.0], ['#2A4EA0', 33.45], ['#C8332E', 32.9]].forEach(([c, y]) => {
    g.mat(k.mat(F, c, { flood: 0.4 }));
    for (const ry of [0, 180]) g.push().at(1.3, 0, -14).rotY(ry).face([[-1.23, y, 0], [1.23, y, 0], [1.23, y + 0.55, 0], [-1.23, y + 0.55, 0]]).pop();
  });
  g.flood(0);
  const e = ENDS[1];
  const ring = [[e, FE], [e, BACK.r], [57.2, BACK.r], [57.2, BACK.barR], [13.2, BACK.barR], [13.2, BACK.hall], [-13.3, BACK.hall], [-13.3, BACK.barL], [-55.5, BACK.barL], [-55.5, BACK.l], [-e, BACK.l], [-e, FE]];
  for (let i = 0; i + 1 < ring.length; i++) {
    const [p, q] = [ring[i], ring[i + 1]], L = Math.hypot(q[0] - p[0], q[1] - p[1]);
    const street = Math.abs(p[0]) === e && Math.abs(q[0]) === e, hall = Math.abs(p[0]) < 14 && Math.abs(q[0]) < 14;
    g.push().at(p[0], 0, p[1]).rotY((Math.atan2(-(q[1] - p[1]), q[0] - p[0]) * 180) / Math.PI);
    const mat = street ? M.wall : M.court;
    g.flood(street ? 0.6 : 0);
    g.mat(M.granite).box({ w: L, h: Y.plinth, d: 0.1, x: L / 2, z: 0.05, open: 'kblr' });
    // the smooth pier at the street corner is 4.4 m wide
    const from = street && i === 0 ? 4.4 : 0, to = street && i > 0 ? L - 4.4 : L, n = Math.max(1, Math.floor((to - from) / 4.85));
    const cut = [];
    if (street && g.near) for (let j = 0; j < 4; j++) for (const o of [LOW, HIGH]) cut.push({ x: from + (((i ? n - 1 - j : j) + 0.5) * (to - from)) / n, ...o });
    g.mat(mat).wallOpenings({ x0: 0, y0: Y.plinth, w: L, h: Y.cap + 0.2 - Y.plinth, z: 0, depth: 0, holes: cut });
    if (!hall || !g.far) for (let j = 0; j < n; j++) {
      const x = from + ((j + 0.5) * (to - from)) / n;
      if (g.far) {
        if (street || j % 2) pane(g, k, x, 0.05, { y: 2.42, w: 1.7, h: 7.4 }, 0);
        continue;
      }
      // the first four axes from the street are finished like the wings
      if (street && (i ? n - 1 - j : j) < 4) {
        g.put(P.bay, x, 0, 0);
        continue;
      }
      for (const o of [LOW, HIGH]) {
        g.mat(M.frame).box({ w: o.w + 0.24, h: o.h + 0.24, d: 0.05, x, y: o.y - 0.12, z: 0.025, open: 'k' });
        pane(g, k, x, 0.06, o);
      }
    }
    if (street && !g.far) g.mat(M.white).box({ w: L, h: 0.32, d: 0.05, x: L / 2, y: 7.46, z: 0.02, open: 'klr' });
    g.pop();
  }
  g.flood(1);
}

/** A hipped roof over a rectangle, ridge along the longer side. */
function hip(g, x0, x1, z0, z1, y, h) {
  const w = x1 - x0, d = z1 - z0, r = Math.min(w, d) / 2, t = y + h;
  const a = w >= d ? [x0 + r, z0 + r] : [x0 + r, z1 - r], b = w >= d ? [x1 - r, z0 + r] : [x0 + r, z0 + r];
  const [A, B] = [[a[0], t, a[1]], [b[0], t, b[1]]];
  const c = [[x0, y, z1], [x1, y, z1], [x1, y, z0], [x0, y, z0]];
  if (w >= d) g.quad(c[0], c[1], B, A).quad(c[2], c[3], A, B).face([c[1], c[2], B]).face([c[3], c[0], A]);
  else g.quad(c[1], c[2], B, A).quad(c[3], c[0], A, B).face([c[0], c[1], A]).face([c[2], c[3], B]);
}

function roofs(g, M) {
  const y = Y.cornice + 0.02;
  g.mat(M.roof);
  hip(g, 18.4, 76.2, BACK.barR + 0.3, -1.7, y, 4.4);
  hip(g, -76.2, -18.4, BACK.barL + 0.3, -1.7, y, 4.4);
  // the flat corners between the block and the hall
  for (const s of [1, -1]) g.quad([s * 16 - 3.2, y, ZBB + 0.1], [s * 16 + 3.2, y, ZBB + 0.1], [s * 16 + 3.2, y, BACK.barL + 0.3], [s * 16 - 3.2, y, BACK.barL + 0.3]);
  hip(g, 57.6, 76.1, BACK.r + 0.4, 3.2, y, 3.0);
  hip(g, -76.1, -55.9, BACK.l + 0.4, 3.2, y, 3.0);
  // from the attic up to the block
  g.quad([-18.7, 13.6, -1.4], [18.7, 13.6, -1.4], [18.7, 15.6, ZB], [-18.7, 15.6, ZB]);
  for (const s of [1, -1]) {
    g.push();
    if (s < 0) g.mirrorX();
    g.mat(M.court).face([[18.7, 11.9, -1.4], [18.7, 11.9, ZB - 0.4], [18.7, 15.6, ZB - 0.4], [18.7, 13.6, -1.4]]);
    g.pop();
  }
  // the marble hall behind: its walls rise higher and it is glazed on top
  const x = 13.0, z0 = BACK.hall + 0.3, z1 = ZBB;
  g.mat(M.court).flood(0).box({ w: 2 * x, h: 3.4, d: z1 - z0, y: 11.6, z: (z0 + z1) / 2, open: 'bt' }).flood(1);
  g.mat(M.roof);
  hip(g, -x - 0.4, x + 0.4, z0 - 0.4, z1, 15, 4.6);
  if (g.far) return;
  g.mat(M.skylight);
  const s0 = 4.6 / (x + 0.4);
  for (const s of [1, -1]) {
    g.push();
    if (s < 0) g.mirrorX();
    const X0 = 1.4, X1 = 9.4, yy = (q) => 19.6 - s0 * q + 0.12;
    g.quad([X1, yy(X1), z1 - 14], [X1, yy(X1), z0 + 14], [X0, yy(X0), z0 + 14], [X0, yy(X0), z1 - 14]);
    // skylights over the rooms of the wing
    const Z = -1.7, sl = 8.8 / (Z - 0.3 - (s > 0 ? BACK.barR : BACK.barL));
    for (let i = 0; i < 4; i++) {
      const a = 33 + i * 7.4;
      g.quad([a, y + sl * 5 + 0.1, Z - 5], [a + 6, y + sl * 5 + 0.1, Z - 5], [a + 6, y + sl * 11.5 + 0.1, Z - 11.5], [a, y + sl * 11.5 + 0.1, Z - 11.5]);
    }
    g.pop();
  }
}

/* --------------------------------------------------------------------------------------------------- collision */

export function collision(c) {
  const e = ENDS[1], rest = [[e, BACK.r], [57.2, BACK.r], [57.2, BACK.barR], [13.2, BACK.barR], [13.2, BACK.hall], [-13.3, BACK.hall], [-13.3, BACK.barL], [-55.5, BACK.barL], [-55.5, BACK.l], [-e, BACK.l]];
  const all = (h) => [...h, ...rest, ...h.map(([x, z]) => [-x, z]).reverse()];
  const a = FLANK[0];
  // the granite foot, then the walls above it, with the porch left open
  const foot = all([[a, ZP], [a, 0.28], [17.7, 0.28], [17.7, 0.17], [19.72, 0.17], [19.72, -0.85], [57.4, -0.85], [57.4, FE + 0.12], [59.5, FE + 0.12], [59.5, 5.2], [74.5, 5.2], [74.5, FE + 0.12], [e, FE + 0.12]]);
  const wall = all([[a, ZP], [a, 0], [17.65, 0], [17.65, ZW], [ENDS[0], ZW], [ENDS[0], FE], [59.7, FE], [59.7, 2.95], [74.3, 2.95], [74.3, FE], [e, FE]]);
  c.ring(foot, 0, Y.plinth);
  c.ring(wall, Y.plinth, Y.cap);
  c.floor(foot, Y.plinth);
  const f = Y.floor, rise = f / 8;
  c.floor([[-a, -1], [a, -1], [a, ZP], [-a, ZP]], f);
  for (let i = 0; i < 5; i++) {
    const z1 = -0.1 + 0.36 * (5 - i), w = 9.9 + 0.36 * (5 - i) * 0.9;
    c.box({ x: 0, z: (z1 - 0.1) / 2, w: 2 * w, d: z1 + 0.1, y0: rise * i, y1: rise * (i + 1) });
  }
  for (const [x0, x1] of [[-9.2, -5.42], [-1.98, 1.98], [5.42, 9.2]]) for (let i = 5; i < 8; i++) c.box({ x: (x0 + x1) / 2, z: -1.2 + (0.36 * (8 - i)) / 2, w: x1 - x0, d: 0.36 * (8 - i) + 0.2, y0: rise * i, y1: rise * (i + 1) });
  for (const s of [-1, 1]) {
    for (const [p, q] of [[1.98, 5.42], [9.2, a]]) c.box({ x: (s * (p + q)) / 2, z: -0.95, w: q - p, d: 1.7, y0: 0, y1: Y.plinth });
    for (const x of PORCH) c.cylinder({ x: s * x, z: CP, r: 0.6, n: 10, y0: Y.plinth, y1: Y.cap });
    for (const x of [CORNER]) c.cylinder({ x: s * x, z: CC, r: 0.6, n: 8, y0: Y.plinth, y1: Y.cap });
  }
  const top = all([[11.1, 0.7], [19.7, 0.7], [19.7, FW + 1], [56.4, FW + 1], [56.4, FV + 1], [e, FV + 1]]);
  c.ring(top, Y.cap, Y.cornice);
  c.floor(top, Y.cornice);
  c.box({ x: 0, z: -0.9, w: 36.3, d: 1.5, y0: Y.cornice, y1: Y.attic });
  c.box({ x: 0, z: (ZB + ZBB) / 2, w: 37, d: ZB - ZBB, y0: Y.cornice, y1: Y.tier });
  c.box({ x: 0, z: (ZB + ZBB) / 2, w: 26, d: ZB - ZBB, y0: Y.tier, y1: 25.4 });
  c.box({ x: 0, z: (BACK.hall + ZBB) / 2, w: 26.4, d: ZBB - BACK.hall, y0: Y.cornice, y1: 17 });
}
