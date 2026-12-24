/**
 * Портик Руска — the portico of the Perinnaya Line (Luigi Rusca, 1802–1806), taken down for the metro in the 1960s and rebuilt
 * in 1971–1972 (Dumskaya Street 2). A white Doric portico of six columns before a yellow house, between the Duma tower and
 * Gostiny Dvor; one walks up the steps and between the columns. Dossier: docs/style/landmarks.md §4.3.
 *
 * Local frame: origin = the middle of the mapped rectangle of 15.38 x 12.63 m (OSM 53610231); +z = azimuth 32.2° (Nevsky),
 * +x = 302.2° (the Duma), −x = Gostiny Dvor.
 *
 * Measured: the front from two photographs of about 1900 taken square to it (PastVu 2393456, 831882), scaled by the mapped
 * width of the podium: the triglyphs give the module, 13 to the front, columns at 0, 2, 5, 8, 11 and 13; column 7.8 m, shaft
 * 1.0 to 0.84 m, cornice 0.7 m out, tip 12.9 m. The side from a photograph of the rebuilt portico (1979, PastVu 1994281):
 * columns at 0, 3, 8 and 11 modules close to the wall, one window low and one high in the middle, the string at two thirds of
 * the column. The front wall follows the old photographs; the back is drawn after the sides (no picture found).
 */

export const OSM_ID = 53610231;
/** Half width and half depth of the podium = of the mapped rectangle. */
export const HX = 7.69, HZ = 6.315;
/** Column axes along the front (each also at −x) and along the sides (each also at −z). */
export const FRONT = [1.592, 4.777, 6.9];
export const SIDE = [2.511, 5.525];
export const Y = { floor: 0.93, cap: 8.7, cornice: 10.22, apex: 12.88 };

export const meta = {
  id: 'rusca-portico',
  name: 'Портик Руска (Перинная линия)',
  replaces: [OSM_ID],
  at: { e: 783.198, n: -522.758 },
  facing: 32.2,
  ground: 'curb',
  radius: 12.5,
  height: 12.9,
  midTo: 420,
  glass: { use: 'office', look: [60, 25, 30, 25] },
  flood: { color: '#FFEBCB', strength: 0.55, rows: [0, 10.26], from: 5, sides: 0.55 },
  studio: { detail: [-6, 9, 6, 9, -35, 6] },
};

const AX = FRONT[2], AZ = SIDE[1];
const U = AX / 6.5, V = (2 * AZ) / 11; // modules (triglyph to triglyph) of the front and of the sides
const FR = 0.44; // column axis to the plane of the frieze
const OUT = 0.7; // projection of the cornice
const WX = 6.28, WF = 3.34, WB = -5.0; // side walls, front wall, back wall of the house
const E = { arch: 0.31, taenia: 0.38, frieze: 1.1 }; // heights over the capitals
const YF = Y.cap + E.frieze; // top of the frieze
const STR = Y.floor + 5.06; // underside of the string course
const RAKE = { y0: Y.cornice - 0.2, t: 0.42 }; // raking cornice: lower edge over the tips, thickness
const SLOPE = Math.atan2(Y.apex - 0.44 - RAKE.y0, AX + FR + OUT);

function palette(k) {
  const K = k.KIND, P = k.PATTERN;
  return {
    white: k.mat(K.plaster, '#F1EEE4'),
    // in the floodlight the house lies in the half shade of its columns
    wall: k.mat(K.plaster, '#E8D395', { flood: 0.6 }),
    rustic: k.mat(K.plaster, '#E8D395', { pattern: P.rustic, param: 53, flood: 0.6 }),
    ceiling: k.mat(K.plaster, '#EDE8DA', { ao: 0.72, flood: 0.8 }),
    granite: k.mat(K.stone, '#8F8A85', { pattern: P.ashlar, param: 46 }),
    step: k.mat(K.stone, '#9A958F'),
    roof: k.mat(K.roof, '#6E7672', { pattern: P.seams, param: 58, flood: 0.3 }),
    edge: k.mat(K.roof, '#5A625F'),
    oak: k.mat(K.wood, '#4B3425', { pattern: P.planks, param: 14 }),
    frame: k.mat(K.wood, '#5B4636'),
    iron: k.mat(K.iron, '#24282A'),
    lamp: k.M.lamp,
  };
}

export function build(k, env) {
  const g = k.geo(env);
  const M = palette(k);
  g.flood(1);
  podium(g, k, M);
  const col = g.part((p) => column(p, M));
  for (const s of [-1, 1]) {
    for (const x of FRONT) g.put(col, s * x, 0, AZ);
    for (const z of [SIDE[0], -SIDE[0], -SIDE[1]]) g.put(col, s * AX, 0, z);
  }
  house(g, k, M);
  porch(g, k, M);
  entablature(g, k, M);
  for (const ry of [0, 180]) {
    g.push().rotY(ry);
    pediment(g, k, M);
    g.pop();
  }
  roof(g, M);
  return g;
}

/* ----------------------------------------------------------------------------------- podium and columns */

const STEPS = 6, RUN = 0.31, STAIR = 4.35; // steps, tread, half width of the flight

function podium(g, k, M) {
  const h = Y.floor;
  g.mat(M.granite);
  g.box({ w: 2 * HX, d: 2 * HZ, h: h - 0.14, open: 'tb' });
  g.mat(M.step).box({ w: 2 * HX + 0.08, d: 2 * HZ + 0.08, h: 0.14, y: h - 0.14, open: g.far ? 'b' : '' });
  // the flight between its two cheeks
  const rise = h / STEPS;
  if (g.far) {
    g.quad([-STAIR, 0, HZ + RUN * 5], [STAIR, 0, HZ + RUN * 5], [STAIR, h, HZ], [-STAIR, h, HZ]);
    return;
  }
  for (let i = 0; i < STEPS - 1; i++) g.box({ w: 2 * STAIR, h: rise, d: RUN * (STEPS - 1 - i), y: rise * i, z: HZ + (RUN * (STEPS - 1 - i)) / 2, open: 'kblr' });
  for (const s of [-1, 1]) {
    g.mat(M.granite).box({ w: 0.72, h: h - 0.12, d: RUN * 5 + 0.1, x: s * (STAIR + 0.36), z: HZ + (RUN * 5 + 0.1) / 2, open: 'kbt' });
    g.mat(M.step).box({ w: 0.8, h: 0.12, d: RUN * 5 + 0.14, x: s * (STAIR + 0.36), y: h - 0.12, z: HZ + (RUN * 5 + 0.14) / 2, open: 'k' });
  }
}

/** A smooth Doric column on an Attic base, foot on the podium. */
function column(g, M) {
  const r = 0.5, t = 0.42, y = Y.floor, top = Y.cap;
  if (g.far) {
    g.mat(M.white).lathe({ profile: [[r * 1.12, y], [r, y + 0.35], [t, top - 0.42], [0.6, top - 0.2], [0.6, top]], segments: 6 });
    return;
  }
  g.mat(M.step).box({ w: 1.24, d: 1.24, h: 0.15, y, open: 'b' });
  g.mat(M.white);
  const n = g.seg(30, 12);
  const pr = g.near
    ? [[0.6, y + 0.15], [0.625, y + 0.19], [0.625, y + 0.25], [0.6, y + 0.29], [0.555, y + 0.3], [0.545, y + 0.34], [0.555, y + 0.37], [0.56, y + 0.4], [0.555, y + 0.43], [0.515, y + 0.45]]
    : [[0.62, y + 0.15], [0.62, y + 0.29], [0.55, y + 0.31], [0.55, y + 0.43]];
  const a = y + 0.47, b = top - 0.62, m = g.near ? 7 : 3;
  for (let i = 0; i <= m; i++) {
    const f = i / m;
    pr.push([r - (r - t) * Math.pow(f, 1.7), a + (b - a) * f]);
  }
  if (g.near) pr.push([t + 0.05, b + 0.02], [t + 0.05, b + 0.07], [t, b + 0.09], [t, b + 0.27], [t + 0.035, b + 0.28], [t + 0.035, b + 0.32], [t + 0.07, b + 0.35], [t + 0.13, b + 0.4], [t + 0.155, b + 0.45]);
  else pr.push([t + 0.05, b + 0.04], [t, b + 0.1], [t, b + 0.27], [t + 0.15, b + 0.45]);
  g.lathe({ profile: pr, segments: n });
  if (g.near) g.box({ w: 1.12, d: 1.12, h: 0.12, y: top - 0.17 }).box({ w: 1.19, d: 1.19, h: 0.05, y: top - 0.05 });
  else g.box({ w: 1.17, d: 1.17, h: 0.17, y: top - 0.17 });
}

/* ------------------------------------------------------------------------------------------------ house */

/** String course on the wall plane, run along a plan path. */
function string(g, M, path) {
  g.mat(M.white).sweep({ path, y: STR, profile: g.near ? [[0, 0], [0.05, 0], [0.05, 0.12], [0.08, 0.14], [0.08, 0.23], [0.14, 0.26], [0.2, 0.28], [0.2, 0.34], [0, 0.37]] : [[0, 0], [0.06, 0.02], [0.08, 0.22], [0.2, 0.28], [0.2, 0.34], [0, 0.37]], caps: false });
}

/** The bare glass of a window, for the far level. */
function pane(g, k, x, y, w, h) {
  g.mat({ ...k.M.glass, aux: g.litAux(0.35) }).pane({ x, y, w, h, z: 0.05 });
}

/** A tall window under a fan of wedge stones and a small square one over the string, in the middle of `x`. */
function windows(g, k, M, x) {
  if (g.far) return pane(g, k, x, Y.floor + 0.78, 1.34, 3.0), pane(g, k, x, Y.floor + 6.02, 0.82, 1.16);
  const y = Y.floor;
  g.mat(M.wall).window({ x, y: y + 0.78, z: 0, w: 1.34, h: 3.0, reveal: 0.18, frame: 0.08, bars: [2, 4], frameMat: M.frame, sill: false, surround: false });
  g.mat(M.wall).window({ x, y: y + 6.02, z: 0, w: 0.82, h: 1.16, reveal: 0.16, frame: 0.07, bars: [2, 2], frameMat: M.frame, sill: false, surround: false });
  g.mat(M.white);
  const frame = (w, h, y0, b) => {
    g.box({ w: b, h: h + b, d: 0.06, x: x - w / 2 - b / 2, y: y0, z: 0.03, open: 'kb' }).box({ w: b, h: h + b, d: 0.06, x: x + w / 2 + b / 2, y: y0, z: 0.03, open: 'kb' });
    g.box({ w, h: b, d: 0.06, x, y: y0 + h, z: 0.03, open: 'klr' });
    g.box({ w: w + 2 * b + 0.1, h: 0.09, d: 0.14, x, y: y0 - 0.09, z: 0.07, open: 'k' });
  };
  frame(1.34, 3.0, y + 0.78, 0.17);
  frame(0.82, 1.16, y + 6.02, 0.13);
  if (g.near) {
    // the wedges of the flat arch, cut by their joints
    g.mat(M.wall);
    const y0 = y + 3.97, y1 = STR - 0.01, z = 0.045;
    for (let i = -2; i <= 2; i++) {
      const b0 = (i - 0.5) * 0.33 + 0.012, b1 = (i + 0.5) * 0.33 - 0.012, t0 = (i - 0.5) * 0.47 + 0.012, t1 = (i + 0.5) * 0.47 - 0.012;
      g.extrude({ pts: [[x + b0, y0], [x + b1, y0], [x + t1, y1], [x + t0, y1]], z0: 0, z1: z, back: false });
    }
  }
}

/** One wall from local x 0 to `len`: rustic below the string, smooth above, with holes for the windows at `xs`. */
function wall(g, k, M, len, xs) {
  const y = Y.floor;
  const low = g.near ? xs.map((x) => ({ x, y: y + 0.78, w: 1.34, h: 3.0 })) : [];
  const high = g.near ? xs.map((x) => ({ x, y: y + 6.02, w: 0.82, h: 1.16 })) : [];
  g.mat(M.rustic).wallOpenings({ x0: 0, y0: y, w: len, h: STR - y, z: 0, depth: 0, holes: low });
  g.mat(M.wall).wallOpenings({ x0: 0, y0: STR, w: len, h: Y.cap + 0.2 - STR, z: 0, depth: 0, holes: high });
  if (!g.far) g.mat(M.step).box({ w: len, h: 0.4, d: 0.07, x: len / 2, y, z: 0.035, open: 'kb' });
  for (const x of xs) windows(g, k, M, x);
}

/** Flat pilaster on the wall plane z = 0. */
function pilaster(g, M, x, w = 0.8) {
  const y = Y.floor;
  g.mat(M.white).box({ w, h: Y.cap - y, d: 0.14, x, y, z: 0.07, open: 'kbt' });
  if (g.far) return;
  g.box({ w: w + 0.16, h: 0.34, d: 0.22, x, y, z: 0.11, open: 'kb' });
  g.box({ w: w + 0.06, h: 0.06, d: 0.18, x, y: Y.cap - 0.6, z: 0.09, open: 'k' });
  g.box({ w: w + 0.1, h: 0.13, d: 0.21, x, y: Y.cap - 0.3, z: 0.105, open: 'k' });
  g.box({ w: w + 0.24, h: 0.17, d: 0.27, x, y: Y.cap - 0.17, z: 0.135, open: 'kt' });
}

function house(g, k, M) {
  const len = WF - WB;
  for (const s of [1, -1]) {
    g.push();
    if (s < 0) g.at(-WX, 0, WB).rotY(-90);
    else g.at(WX, 0, WF).rotY(90);
    wall(g, k, M, len, [s < 0 ? -WB : WF]); // the window stands in the middle between the columns
    if (!g.far) {
      // the drainpipe beside the column nearer the back
      const x = (s < 0 ? -WB : WF) + s * 1.72;
      g.mat(M.edge).cyl({ r: 0.06, h: Y.cap - Y.floor + 0.05, segments: g.seg(8, 5), x, y: Y.floor + 0.12, z: 0.13, caps: false });
      if (g.near) for (const y of [1.2, 3.9, 6.9]) g.box({ w: 0.2, h: 0.04, d: 0.18, x, y: Y.floor + y, z: 0.09, open: 'k' });
    }
    g.pop();
  }
  g.push().at(WX, 0, WB).rotY(180);
  wall(g, k, M, 2 * WX, [WX - 3.18, WX, WX + 3.18]);
  for (const x of [-FRONT[1], -FRONT[0], FRONT[0], FRONT[1]]) pilaster(g, M, WX + x);
  g.pop();
  string(g, M, [[5.14, WF], [WX, WF], [WX, WB], [-WX, WB], [-WX, WF], [-5.14, WF]]);
}

/* ------------------------------------------------------------------------------------------------ porch */

function porch(g, k, M) {
  const y = Y.floor, top = Y.cap + 0.2;
  // the front wall: three high bays between pilasters, glazed above and open to the doors below
  g.push().at(0, 0, WF);
  const bays = [-3.185, 0, 3.185], bw = 2.2;
  const door = (x) => ({ x, y, w: x ? 1.5 : 1.9, h: x ? 2.75 : 3.7 });
  const light = (x) => ({ x, y: y + 4.35, w: bw, h: 2.35 });
  const holes = g.near ? bays.flatMap((x) => [door(x), light(x)]) : [];
  g.mat(M.rustic).ao(0.85).wallOpenings({ x0: -WX, y0: y, w: 2 * WX, h: 4.1, z: 0, depth: 0, holes: holes.filter((h) => h.y === y) });
  g.mat(M.wall).ao(0.8).wallOpenings({ x0: -WX, y0: y + 4.1, w: 2 * WX, h: top - y - 4.1, z: 0, depth: 0, holes: holes.filter((h) => h.y > y) });
  for (const x of bays) {
    const d = door(x), l = light(x);
    if (g.far) pane(g, k, x, l.y, l.w, l.h);
    g.mat(M.wall).window({ ...l, z: 0, reveal: 0.25, frame: 0.1, bars: [3, 2], frameMat: M.frame, sill: false, surround: false });
    if (g.far) {
      g.mat(M.oak).box({ w: d.w, h: d.h, d: 0.03, x, y, z: 0.015, open: 'kb' });
      continue;
    }
    g.mat(M.wall).door({ ...d, z: 0, reveal: 0.25, leaves: 2, panels: [1, 3], mat: M.oak, transom: x ? 0.6 : 0.9, lit: 0 });
    g.mat(M.white);
    for (const o of [d, l]) {
      const b = 0.16, z = 0.035;
      for (const s of [-1, 1]) g.box({ w: b, h: o.h + b, d: 0.07, x: x + s * (o.w / 2 + b / 2), y: o.y, z, open: 'kb' });
      g.box({ w: o.w, h: b, d: 0.07, x, y: o.y + o.h, z, open: 'klr' });
    }
    g.box({ w: bw + 0.5, h: 0.12, d: 0.16, x, y: l.y - 0.12, z: 0.08, open: 'k' });
    // a lantern on a chain in every bay
    if (g.near) lantern(g, M, x, 1.15);
  }
  for (const s of [-1, 1]) for (const x of [FRONT[0], FRONT[1]]) pilaster(g, M, s * x, 0.72);
  g.ao(1);
  g.pop();
  // ceiling, and beams from the columns to the wall
  g.mat(M.ceiling);
  const zf = AZ - FR, xf = AX - FR;
  const under = (x0, x1, z0, z1, yy) => g.quad([x0, yy, z0], [x1, yy, z0], [x1, yy, z1], [x0, yy, z1]);
  under(-xf, xf, WF, zf, top);
  for (const s of [-1, 1]) under(Math.min(s * WX, s * xf), Math.max(s * WX, s * xf), WB, WF, top);
  under(-xf, xf, -zf, WB, top);
  if (g.far) return;
  for (const s of [-1, 1]) for (const x of [FRONT[0], FRONT[1]]) g.box({ w: 0.72, h: top - Y.cap + 0.02, d: zf - WF, x: s * x, y: Y.cap - 0.02, z: (zf + WF) / 2, open: 'fkt' });
}

function lantern(g, M, x, z) {
  const y = Y.cap - 2.3;
  g.mat(M.iron).box({ w: 0.02, h: 2.0, d: 0.02, x, y: y + 0.55, z, open: 'tb' });
  g.lathe({ profile: [[0.02, y + 0.4], [0.2, y + 0.4], [0.2, y + 0.44], [0.13, y + 0.5], [0.02, y + 0.6]], sides: 6, x, z });
  g.lathe({ profile: [[0.03, y - 0.12], [0.05, y - 0.05], [0.13, y], [0.13, y + 0.03]], sides: 6, x, z });
  g.mat(M.lamp).lathe({ profile: [[0.12, y + 0.03], [0.18, y + 0.4]], sides: 6, x, z });
}

/* ------------------------------------------------------------------------------------------- entablature */

const ring = (a, b) => [[-a, b], [a, b], [a, -b], [-a, -b]];

function entablature(g, k, M) {
  const a = AX + FR, b = AZ + FR, path = ring(a, b), y = Y.cap;
  g.mat(M.white);
  // architrave with its soffit and inner face
  g.sweep({ path, closed: true, y, profile: g.near ? [[0, 0], [0, 0.14], [0.015, 0.14], [0.015, E.arch], [0.07, E.arch], [0.07, E.taenia], [0.02, E.taenia]] : [[0, 0], [0, E.arch], [0.07, E.arch], [0.07, E.taenia]] });
  g.ao(0.7);
  g.sweep({ path, closed: true, y, profile: [[-2 * FR, 0], [0, 0]] });
  g.sweep({ path, closed: true, y, profile: [[-2 * FR, 0.22], [-2 * FR, 0]] });
  g.ao(1);
  g.sweep({ path, closed: true, y: y + E.taenia, profile: [[0.02, 0], [0.02, E.frieze - E.taenia]] });
  // cornice: bed mould, soffit, corona, crowning moulding
  const prof = g.near
    ? [[0.02, 0], [0.06, 0], [0.09, 0.05], [0.09, 0.19], [0.59, 0.2], [0.59, 0.17], [0.63, 0.17], [0.63, 0.31], [0.66, 0.32], [0.66, 0.35], [0.7, 0.38], [0.7, 0.42], [-0.3, 0.44]]
    : g.mid ? [[0.02, 0], [0.09, 0.06], [0.09, 0.19], [0.63, 0.19], [0.63, 0.31], [0.7, 0.38], [0.7, 0.42], [-0.3, 0.44]] : [[0.02, 0], [0.63, 0.19], [0.7, 0.42], [-0.3, 0.44]];
  g.sweep({ path, closed: true, y: YF, profile: prof });
  if (g.far) return;
  // triglyphs, metopes and mutules, one of each to a module
  const tri = g.part((p) => triglyph(p, k, M));
  const runs = [[0, b, 0, U, 14], [90, a, 0, V, 12], [180, b, 0, U, 14], [-90, a, 0, V, 12]];
  for (const [ry, d, , step, n] of runs) {
    g.push().rotY(ry);
    for (let i = 0; i < n; i++) {
      const x = (i - (n - 1) / 2) * step;
      g.put(tri, x, 0, d);
      if (!g.near || i === n - 1) continue;
      // the metope is a panel in a thin frame
      const w = step - 0.42 - 0.18, h = 0.52, mx = x + step / 2, y0 = y + E.taenia + 0.1;
      g.mat(M.white);
      for (const s of [-1, 1]) {
        g.box({ w: 0.03, h, d: 0.02, x: mx + (s * w) / 2, y: y0, z: d + 0.03, open: 'k' });
        g.box({ w: w + 0.03, h: 0.03, d: 0.02, x: mx, y: y0 + (s > 0 ? h : -0.03), z: d + 0.03, open: 'k' });
      }
    }
    g.pop();
  }
}

/** A triglyph with its regula and guttae below and its mutule above; x = its middle, z = 0 the plane of the frieze. */
function triglyph(g, k, M) {
  const y = Y.cap + E.taenia, h = E.frieze - E.taenia, w = 0.42;
  g.mat(M.white);
  if (g.near) {
    g.ao(0.62).box({ w: w - 0.03, h: h - 0.07, d: 0.01, y, z: 0.025, open: 'klrtb' }).ao(1);
    g.box({ w, h: 0.07, d: 0.09, y: y + h - 0.07, z: 0.055, open: 'k' });
    for (let i = -1; i <= 1; i++) g.extrude({ pts: [[i * 0.14 - 0.055, y], [i * 0.14 + 0.055, y], [i * 0.14 + 0.055, y + h - 0.07], [i * 0.14 - 0.055, y + h - 0.07]], z0: 0.02, z1: 0.075, back: false });
    g.box({ w, h: 0.045, d: 0.05, y: Y.cap + E.arch - 0.045, z: 0.04, open: 'kt' });
    for (let i = 0; i < 6; i++) g.box({ w: 0.045, h: 0.04, d: 0.04, x: (i - 2.5) * 0.07, y: Y.cap + E.arch - 0.085, z: 0.04, open: 'kt' });
  } else g.box({ w, h, d: 0.05, y, z: 0.045, open: 'kb' });
  g.box({ w: 0.5, h: 0.11, d: 0.47, y: YF + 0.08, z: 0.32, open: 'kt' });
}

/* --------------------------------------------------------------------------------- pediments and the roof */

function pediment(g, k, M) {
  const b = AZ + FR, tip = AX + FR + OUT, y0 = RAKE.y0, y1 = Y.apex - 0.44;
  const path = [[-tip, y0], [0, y1], [tip, y0]];
  // the field lies a hand's breadth behind the plane of the frieze
  const yc = Y.cornice - 0.04, w = (y1 + 0.12 - yc) / Math.tan(SLOPE);
  g.mat(M.wall).face([[-w, yc, b - 0.06], [w, yc, b - 0.06], [0, y1 + 0.12, b - 0.06]]);
  g.mat(M.white);
  g.sweepV({ path, z: b - 0.06, profile: g.near ? [[0, -0.02], [0.1, 0], [0.14, 0.06], [0.14, 0.18], [0.64, 0.19], [0.64, 0.16], [0.69, 0.16], [0.69, 0.31], [0.72, 0.32], [0.76, 0.38], [0.76, RAKE.t], [-0.2, RAKE.t]] : g.mid ? [[0, -0.02], [0.14, 0.05], [0.14, 0.18], [0.69, 0.18], [0.69, 0.31], [0.76, 0.4], [-0.2, RAKE.t]] : [[0, 0], [0.69, 0.18], [0.76, RAKE.t]], caps: true });
  if (g.near) g.sweepV({ path: [[-tip + 2.1, Y.cornice + 0.02], [0, Y.cornice + 0.02 + (tip - 2.1) * Math.tan(SLOPE)], [tip - 2.1, Y.cornice + 0.02]], z: b - 0.06, profile: [[0, 0], [0.05, 0], [0.05, 0.05], [0, 0.07]] });
  if (g.far) return;
  const a = (SLOPE * 180) / Math.PI;
  for (const s of [-1, 1]) {
    for (let i = 0; i < 6; i++) {
      const x = s * (i + 0.5) * U;
      g.push().at(x, y1 - Math.abs(x) * Math.tan(SLOPE), b).rotZ(-s * a);
      g.box({ w: 0.5, h: 0.11, d: 0.47, y: 0.07, z: 0.32, open: 'kt' });
      g.pop();
    }
  }
}

function roof(g, M) {
  const tip = AX + FR + OUT, zf = AZ + FR + OUT + 0.03, t = RAKE.t + 0.035;
  const e = [tip + Math.sin(SLOPE) * t, RAKE.y0 + Math.cos(SLOPE) * t], top = Y.apex - 0.44 + t / Math.cos(SLOPE);
  for (const s of [1, -1]) {
    g.push();
    if (s < 0) g.rotY(180);
    // (after the turn the same slope serves the other side)
    g.mat(M.roof).quad([e[0], e[1], zf], [e[0], e[1], -zf], [0, top, -zf], [0, top, zf]);
    g.mat(M.edge).quad([tip, Y.cornice - 0.02, zf], [tip, Y.cornice - 0.02, -zf], [e[0], e[1], -zf], [e[0], e[1], zf]);
    if (!g.far) for (const x of [-1, 1]) g.quad(...(x > 0 ? [[0, top - 0.06, zf], [e[0], e[1] - 0.06, zf], [e[0], e[1], zf], [0, top, zf]] : [[e[0], e[1] - 0.06, -zf], [0, top - 0.06, -zf], [0, top, -zf], [e[0], e[1], -zf]]));
    g.pop();
  }
}

export function collision(c) {
  const f = Y.floor;
  c.ring([[-HX, -HZ], [HX, -HZ], [HX, HZ], [-HX, HZ]], 0, f);
  c.floor([[-HX, -HZ], [HX, -HZ], [HX, HZ], [-HX, HZ]], f);
  for (let i = 0; i < STEPS - 1; i++) {
    const d = RUN * (STEPS - 1 - i);
    c.box({ x: 0, z: HZ + d / 2, w: 2 * STAIR, d, y0: (f / STEPS) * i, y1: (f / STEPS) * (i + 1) });
  }
  for (const s of [-1, 1]) {
    c.box({ x: s * (STAIR + 0.36), z: HZ + 0.87, w: 0.8, d: 1.74, y0: 0, y1: f });
    for (const x of FRONT) c.cylinder({ x: s * x, z: AZ, r: 0.56, n: 10, y0: f, y1: Y.cap });
    for (const z of [SIDE[0], -SIDE[0], -SIDE[1]]) c.cylinder({ x: s * AX, z, r: 0.56, n: 10, y0: f, y1: Y.cap });
  }
  c.ring([[-WX, WB], [WX, WB], [WX, WF], [-WX, WF]], f, Y.cap);
  const tip = AX + FR + OUT, z = AZ + FR + OUT;
  c.ring([[-tip, -z], [tip, -z], [tip, z], [-tip, z]], Y.cap, Y.cornice);
  c.ramp([-tip, 10.45, z], [0, Y.apex, z], [0, Y.apex, -z], [-tip, 10.45, -z]);
  c.ramp([0, Y.apex, z], [tip, 10.45, z], [tip, 10.45, -z], [0, Y.apex, -z]);
}
