/**
 * Московский вокзал (K. Thon, 1844–1851), the station at the east end of the straight Nevsky. Dossier:
 * docs/style/landmarks.md §3.24.
 *
 * The OSM building (`-2404499`) is drawn by the city only through its parts, and none of them is the front
 * block on Vosstaniya Square, so the model replaces the whole building: it draws the front block with its
 * façade and clock tower, the plainer bent ends, and the platform halls behind as plain volumes from their OSM
 * outlines.
 *
 * The front as street photographs show it (KartaView 2016–2026) [S for the parts, E for the metres]:
 * - **main block**, 69.7 m, eleven bays in groups 1 + 3 + 3 + 3 + 1 with coupled columns between the groups. Ground
 *   floor to 7 m: in every bay one wide round arch holding a pair of round-headed windows, a colonnette between
 *   them and a roundel in the tympanum; in the middle three the lower half is wooden doors; the outermost
 *   bays are open passages. A full entablature, then the first floor to 13.9 m: a pair of **rectangular** windows a bay under
 *   a small cornice, a panel below the sill. Corinthian engaged columns on both floors, cornice, a panelled attic to 17 m;
 * - **the bent ends**: three plain rows, small round-headed windows, square ones, tall ones under little cornices, a
 *   low iron roof with chimneys;
 * - **the clock tower** on the middle: an iron-railed foot, a tier with one pedimented window a side, a tier with
 *   the **clock**, a cornice on brackets, a parapet, a low dark roof and a flagpole, to ≈ 33 m without the pole;
 * - on the attic the letters «МОСКОВСКИЙ» left of the tower and «ВОКЗАЛ» right of it on an iron frame.
 * Wall pale cream-yellow `#E3C99C`, columns and trim `#ECE4D2`, roof `#6E7478`.
 *
 * Local frame: origin = the middle of the straight front (OSM edge of 69.7 m) on the pavement, facing 350: +z =
 * out of the façade onto the square, +x = towards Ligovsky Prospekt (west), −x = towards Goncharnaya St (east).
 */

export const meta = {
  id: 'moskovsky-station',
  name: 'Московский вокзал',
  replaces: [-2404499],
  collideParts: false,
  at: { e: 2581.1, n: -978.375 },
  facing: 350,
  ground: 'curb',
  radius: 92,
  height: 38,
  clear: [{ x: 1.15, z: 4, r: 9, props: ['bench', 'bollard'] }],
  flood: { color: '#FFF0D8', strength: 0.7 },
  studio: { detail: [1.15, 12, 0, 30, 20, 8] },
};

const OSM_ID = -2404499;
/** The middle of the tower and of the middle group of bays (the OSM part of the tower base). */
const TX = 1.15, TZ = -3.44;
const HALF = 34.86; // half the main front
const DEPTH = 20; // of the front block
/** Levels of the main block (metres above the pavement). */
const PLINTH = 0.9, FLOOR1 = 8.0, WALL_TOP = 13.9, CORNICE = 1.25, ATTIC = 1.85;
const ROOF = WALL_TOP + CORNICE + ATTIC;
/** Wall top of the bent ends; their cornice ends at the foot of the attic of the main block. */
const END_WALL = 13.7, END_CORNICE = 0.9;

/** The coupled columns of two groups stand this far from the seam between them; a column is `COL` thick. */
const COL = 0.68, SEAM = COL * 0.78;
/** The eleven bays: seams of the five groups from left to right and the number of bays in each. */
const MID = 9.3;
const L1 = (HALF + TX - MID - 4 * SEAM) / 4 + 2 * SEAM, R1 = (HALF - TX - MID - 4 * SEAM) / 4 + 2 * SEAM;
const SEAMS = [-HALF, -HALF + L1, TX - MID, TX + MID, HALF - R1, HALF];
const BAYS = [1, 3, 3, 3, 1];

/** The arch of a ground floor bay: clear width, height of the crown above the pavement, its sill. */
const ARCH = { w: 4.0, crown: 6.35, sill: 1.15 };
/** The pair of rectangular windows of a first-floor bay (one hole, a pier in the middle). */
const PAIR = { w: 3.0, h: 2.95, sill: 1.55, pier: 0.42 };

/** The bent ends, left to right seen from the square, and their whole plans (kit order). */
const ENDS = [
  {
    next: 2, // the run beside the main block
    front: [[-67.55, -16.9], [-58.53, -7.38], [-46.93, -2.46], [-HALF, -2.01]],
    plan: [[-67.55, -16.9], [-58.53, -7.38], [-46.93, -2.46], [-HALF, -2.01], [-HALF, -DEPTH], [-46.9, -DEPTH], [-49.16, -23.17], [-54.97, -28.47], [-62.42, -21.66]],
  },
  {
    next: 0,
    front: [[HALF, -2.78], [46.11, -2.61], [57.92, -10.44], [64.62, -22.41]],
    plan: [[HALF, -2.78], [46.11, -2.61], [57.92, -10.44], [64.62, -22.41], [50.11, -30.56], [45.96, -22.95], [46.0, -DEPTH], [HALF, -DEPTH]],
  },
];

function materials(k) {
  const K = k.KIND;
  return {
    wall: k.mat(K.plaster, '#E3C99C'),
    fine: k.mat(K.plaster, '#DFC394', { pattern: k.PATTERN.rustic, param: 30 }),
    plain: k.mat(K.plaster, '#DCC79F', { pattern: k.PATTERN.windows, param: 7 * 16 + 9 }),
    hall: k.mat(K.plaster, '#CDBB98', { pattern: k.PATTERN.windows, param: 6 * 16 + 6 }),
    trim: k.mat(K.plaster, '#ECE4D2'),
    granite: k.mat(K.stone, '#8A8580', { pattern: k.PATTERN.ashlar, param: 45 }),
    roof: k.mat(K.roof, '#6E7478', { pattern: k.PATTERN.seams, param: 55 }),
    cap: k.mat(K.roof, '#3C4644'),
    glassRoof: k.mat(K.glass, '#7E8E96'),
    iron: k.mat(K.iron, '#2E3436'),
    pipe: k.mat(K.plaster, '#A4714C'),
    chimney: k.mat(K.plaster, '#C9A084'),
    dark: k.mat(K.flat, '#1E1B19'),
    door: k.mat(K.wood, '#6E4A2C', { pattern: k.PATTERN.planks, param: 14 }),
    letters: k.mat(K.lamp, '#A9B6CC', { flood: 0.2 }),
    strip: k.mat(K.flat, '#4A4486'),
    gold: k.M.gold,
  };
}

/** Is a plan ring in kit order (outside on the normal side)? Reverse it if not. */
function kitRing(pts) {
  let a = 0;
  for (let i = 0; i < pts.length; i++) {
    const p = pts[i], q = pts[(i + 1) % pts.length];
    a += p[0] * q[1] - q[0] * p[1];
  }
  return a < 0 ? pts : pts.slice().reverse();
}

/**
 * What fills a ground-floor arch: the two small arches on a colonnette and imposts and the tympanum under the big arch
 * with its roundel, a plate just inside the wall (mid: just before the flat window). Frame of the wall.
 */
function tracery(g, cx, foot) {
  const R = ARCH.w / 2, ys = ARCH.crown - R, r = 0.8, off = 1.0;
  const z = g.near ? -0.12 : 0.1;
  const n = g.seg(12, 6), m = g.seg(8, 4);
  const pts = [[cx - R, ys]];
  for (const c of [cx - off, cx + off]) for (let i = 0; i <= m; i++) {
    const a = Math.PI - (Math.PI * i) / m;
    pts.push([c + r * Math.cos(a), ys + r * Math.sin(a)]);
  }
  for (let i = 0; i < n; i++) {
    const a = (Math.PI * i) / n;
    pts.push([cx + R * Math.cos(a), ys + R * Math.sin(a)]);
  }
  const ro = 0.34, oy = ys + 1.36, k = g.seg(12, 6), hole = [];
  for (let i = 0; i < k; i++) {
    const a = -(2 * Math.PI * i) / k;
    hole.push([cx + ro * Math.cos(a), oy + ro * Math.sin(a), z]);
  }
  g.face(pts.map(([x, y]) => [x, y, z]), { concave: true, holes: [hole] });
  // the strips at the jambs and the colonnette with its impost
  for (const s of [-1, 1]) g.box({ w: R - off - r + 0.02, h: ys - foot, d: 0.16, x: cx + s * (R + off + r) / 2, y: foot, z: z - 0.08, open: 'k' });
  if (g.near) {
    g.cyl({ r: 0.13, h: ys - foot - 0.5, x: cx, y: foot + 0.2, z: z - 0.06, segments: 8 });
    g.box({ w: 0.42, h: 0.2, d: 0.34, x: cx, y: foot, z: z - 0.06 });
    g.box({ w: 0.44, h: 0.3, d: 0.36, x: cx, y: ys - 0.3, z: z - 0.06 });
    for (const c of [cx - off, cx + off]) g.arch({ w: 2 * r, rise: r, thick: 0.13, depth: 0.05, x: c, y: ys, z: z + 0.05, segments: 8 });
  } else g.box({ w: 0.4, h: ys - foot, d: 0.1, x: cx, y: foot, z: z - 0.05, open: 'k' });
}

/** The doors under the middle arches: two wooden leaves a light, the glass above them stays. */
function doors(g, M, cx) {
  const h = 3.05, z = g.near ? -0.3 : 0.12;
  g.mat(M.door);
  for (const s of [-1, 1]) {
    g.box({ w: 1.62, h, d: 0.08, x: cx + s * 1.0, y: 0.15, z, open: 'kb' });
    if (!g.near) continue;
    for (const t of [-1, 1]) for (const [y, hh] of [[0.45, 0.85], [1.5, 1.35]]) g.box({ w: 0.56, h: hh, d: 0.04, x: cx + s * 1.0 + t * 0.4, y, z: z + 0.06, open: 'k' });
  }
}

/** The open passages at both ends of the arcade: a vaulted way through, dark towards its far end. */
function passage(g, M, cx) {
  const R = ARCH.w / 2, ys = ARCH.crown - R, len = g.near ? 9 : 2;
  g.mat(M.wall);
  const keep = g.cur[7];
  g.cur[7] = Math.round(keep * 0.55);
  g.quad([cx - R, 0, 0], [cx - R, 0, -len], [cx - R, ys, -len], [cx - R, ys, 0]);
  g.quad([cx + R, 0, -len], [cx + R, 0, 0], [cx + R, ys, 0], [cx + R, ys, -len]);
  g.vault({ w: ARCH.w, z0: 0, z1: -len, x: cx, y: ys, segments: g.seg(12, 6) });
  g.cur[7] = keep;
  g.mat(M.dark);
  g.quad([cx - R, 0, -len], [cx + R, 0, -len], [cx + R, ARCH.crown, -len], [cx - R, ARCH.crown, -len]);
}

/** The two-storey façade of the main block on the square. */
function front(g, k, M) {
  const type = g.near ? 'half' : 'pilaster';
  const arch = { w: ARCH.w, h: ARCH.crown - ARCH.sill, sill: ARCH.sill - PLINTH, head: 'round', keystone: true, bars: [4, 4], reveal: 0.42, frame: 0.06, lit: 0.95, surround: g.near ? { type: 'architrave', w: 0.32, proj: 0.1 } : undefined };
  const path = SEAMS.map((x) => [x, 0]);
  const segments = {};
  BAYS.forEach((n, i) => { segments[i] = { bays: n, margin: SEAM }; });
  g.mat(M.wall);
  const f = g.facade({
    path,
    y: 0,
    bay: 6,
    segments,
    plinth: g.far ? { h: PLINTH, proj: 0.1, mat: M.granite } : undefined,
    storeys: [
      { h: FLOOR1 - (g.far ? PLINTH : 0), mat: M.wall, window: { ...arch, sill: g.far ? 0.3 : ARCH.sill }, belt: { h: 1.05, proj: 0.38, entablature: true, order: 'corinthian' } },
      { h: WALL_TOP - FLOOR1, mat: M.wall, window: { w: PAIR.w, h: PAIR.h, sill: PAIR.sill, surround: { type: 'architrave', w: 0.2, proj: 0.07 }, pediment: { type: 'cornice', h: 0.16, proj: 0.24, gap: 0.16, brackets: false }, bars: [4, 3], lit: 0.6 } },
    ],
    trimMat: M.trim,
    orders: [
      // engaged columns near; flat pilasters further away (the same rhythm for a tenth of the triangles)
      { order: 'corinthian', from: 0, to: 0, type, d: COL, pedestal: g.far ? 0 : PLINTH },
      { order: 'corinthian', from: 1, to: 1, type, d: COL * 0.88, pedestal: 0.75 },
    ],
    cornice: { h: CORNICE, proj: 0.7, entablature: true, modillions: g.near, order: 'corinthian' },
    parapet: { type: 'solid', h: ATTIC, thick: 0.45 },
    each: ({ seg, storey }) => {
      if (storey !== 0 || g.far) return undefined;
      if (seg === 0 || seg === 4) return { hole: { w: ARCH.w, h: ARCH.crown, head: 'round' } };
      return seg === 2 ? { ...arch, h: ARCH.crown - 0.12, sill: 0.12 } : undefined;
    },
  });
  for (const sg of f.segments) {
    if (!sg || !sg.bays) continue;
    const middle = sg.index === 2, open = sg.index === 0 || sg.index === 4;
    sg.frame(() => {
      if (!g.far) {
        // the granite foot between the openings
        g.mat(M.granite);
        const doorsOrWay = middle || open;
        let x = 0;
        const slab = (a, b, h) => { if (b - a > 0.05) g.box({ w: b - a, h, d: 0.1, x: (a + b) / 2, y: 0, z: 0.05, open: 'kb' }); };
        if (doorsOrWay) {
          for (const c of sg.centres) { slab(x, c - ARCH.w / 2 - 0.02, PLINTH); x = c + ARCH.w / 2 + 0.02; }
          slab(x, sg.len, PLINTH);
        } else slab(0, sg.len, PLINTH);
        for (const cx of sg.centres) {
          if (open) {
            passage(g, M, cx);
            g.mat(M.trim);
            if (g.near) g.arch({ w: ARCH.w, thick: 0.32, depth: 0.1, x: cx, y: ARCH.crown - ARCH.w / 2, z: 0.1 });
            continue;
          }
          if (middle) doors(g, M, cx);
          g.mat(M.trim);
          tracery(g, cx, middle ? 0.12 : ARCH.sill);
        }
      }
      for (const cx of sg.centres) {
        if (g.far) break;
        // the pier between the paired windows, the panel under them
        g.mat(M.trim);
        const y1 = FLOOR1 + PAIR.sill;
        g.box({ w: PAIR.pier, h: PAIR.h, d: 0.2, x: cx, y: y1, z: g.near ? -0.08 : 0.06, open: 'kbt' });
        if (g.near) {
          const w = PAIR.w + 0.4, h = 0.62, y = y1 - 0.28 - h;
          for (const [bw, bh, bx, by] of [[w, 0.09, 0, 0], [w, 0.09, 0, h - 0.09], [0.09, h, -w / 2, 0], [0.09, h, w / 2, 0], [0.09, h, 0, 0]]) g.box({ w: bw, h: bh, d: 0.05, x: cx + bx, y: y + by, z: 0.025, open: 'k' });
        }
      }
      // the attic: wall-coloured panels in a light frame, a post over every column
      const yA = WALL_TOP + CORNICE;
      if (!g.far) {
        for (let j = 0; j < sg.bays; j++) {
          g.mat(M.wall);
          g.box({ w: sg.bw - 1.5, h: ATTIC - 0.95, d: 0.05, x: sg.centres[j], y: yA + 0.42, z: 0.025, open: 'k' });
        }
        if (g.near) {
          g.mat(M.trim);
          for (let j = 0; j <= sg.bays; j++) {
            const x = Math.min(sg.len - 0.5, Math.max(0.5, sg.margin + j * sg.bw));
            g.box({ w: 0.95, h: ATTIC - 0.02, d: 0.16, x, y: yA, z: 0.08, open: 'kb' });
          }
          // rain pipes in the seams between the coupled columns
          if (sg.index > 0) {
            g.mat(M.pipe);
            g.cyl({ r: 0.075, h: WALL_TOP - 0.4, x: 0, y: 0.4, z: 0.2, segments: 6 });
            g.box({ w: 0.34, h: 0.4, d: 0.28, x: 0, y: WALL_TOP - 0.1, z: 0.62 });
          }
        }
      }
    });
  }
  // the block behind the front: sides above the ends, the back, the roof behind the attic
  g.mat(M.plain);
  const back = [[HALF, 0], [HALF, -DEPTH], [-HALF, -DEPTH], [-HALF, 0]];
  for (let i = 0; i + 1 < back.length; i++) {
    const a = back[i], b = back[i + 1];
    const dx = b[0] - a[0], dz = b[1] - a[1], len = Math.hypot(dx, dz);
    g.push().at(a[0], 0, a[1]).rotY((Math.atan2(-dz, dx) * 180) / Math.PI);
    if (i !== 1) g.mat({ pattern: 0 });
    g.quad([0, 0, 0], [len, 0, 0], [len, ROOF, 0], [0, ROOF, 0], [[0, 0], [len / 4.4, 0], [len / 4.4, 3], [0, 3]]);
    g.pop();
  }
  const ring = kitRing([[-HALF, 0], [HALF, 0], [HALF, -DEPTH], [-HALF, -DEPTH]]);
  g.roof({ path: ring, y: ROOF - 1.1, h: 2.4, run: 7, inset: 0.5, mat: M.roof });
}

/** The plain bent ends: three rows of windows, a pilaster at every bend, a cornice, a low iron roof, chimneys. */
function ends(g, k, M) {
  for (const w of ENDS) {
    g.mat(M.fine);
    const f = g.facade({
      path: w.front,
      y: 0,
      bay: 4.1,
      segments: { [w.next]: { bays: 2 } }, // two axes beside the main block, three round the bend
      plinth: { h: 0.7, proj: 0.08, mat: M.granite },
      storeys: [
        { h: 3.7, mat: M.fine, window: { w: 1.15, h: 2.2, sill: 0.65, head: 'round', surround: { type: 'band', w: 0.2, proj: 0.05 }, bars: [2, 3], lit: 0.4 }, belt: g.far ? undefined : { h: 0.2, proj: 0.08 } },
        { h: 3.2, mat: M.fine, window: { w: 1.05, h: 1.15, sill: 0.85, surround: { type: 'band', w: 0.18, proj: 0.05 }, bars: [2, 2], lit: 0.3 }, belt: { h: 0.55, proj: 0.24, entablature: !g.far } },
        { h: END_WALL - 7.6, mat: M.fine, window: { w: 1.3, h: 2.7, sill: 1.6, surround: { type: 'architrave', w: 0.2, proj: 0.06 }, pediment: { type: 'cornice', h: 0.15, proj: 0.2, gap: 0.14, brackets: false }, bars: [2, 3], lit: 0.4 } },
      ],
      trimMat: M.trim,
      orders: g.far ? [] : [0, 2].map((s) => ({ order: 'corinthian', from: s, to: s ? 2 : 1, type: 'pilaster', d: 0.55, where: (j, nb) => j === 0 || j === nb })),
      cornice: { h: END_CORNICE, proj: 0.6, entablature: g.near, order: 'corinthian' },
    });
    const plan = kitRing(w.plan);
    // the walls to the yards
    g.mat(M.plain);
    for (let i = 0; i < plan.length; i++) {
      const a = plan[i], b = plan[(i + 1) % plan.length];
      if (onLine(w.front, a) && onLine(w.front, b)) continue;
      const dx = b[0] - a[0], dz = b[1] - a[1], len = Math.hypot(dx, dz);
      g.push().at(a[0], 0, a[1]).rotY((Math.atan2(-dz, dx) * 180) / Math.PI);
      g.quad([0, 0, 0], [len, 0, 0], [len, END_WALL, 0], [0, END_WALL, 0], [[0, 0], [len / 4.4, 0], [len / 4.4, 3], [0, 3]]);
      g.pop();
    }
    g.roof({ path: plan, y: f.top - 0.05, h: 1.5, run: 6, mat: M.roof });
    if (g.far) continue;
    // chimneys along the ridge
    const mid = (i) => [(w.front[i][0] + w.front[i + 1][0]) / 2, (w.front[i][1] + w.front[i + 1][1]) / 2 - 6.5];
    for (let i = 0; i < 3; i++) {
      const c = mid(i);
      g.mat(M.chimney);
      g.box({ w: 2.2 - 0.5 * (i % 2), h: 2.1, d: 0.8, x: c[0], y: f.top + 0.7, z: c[1] });
      g.box({ w: 0.9, h: 1.6, d: 0.7, x: c[0] + 3.4, y: f.top + 0.7, z: c[1] - 0.6 });
    }
  }
}

function onLine(path, p) {
  return path.some((q) => Math.abs(q[0] - p[0]) < 0.01 && Math.abs(q[1] - p[1]) < 0.01);
}

/** The clock tower over the middle bays. */
function tower(g, k, M) {
  const s1 = 6.5, s2 = 6.1;
  const y0 = ROOF + 0.5, y1 = 24.0, y2 = 30.3;
  g.push().at(TX, 0, TZ);
  // the foot behind the attic and its iron railing
  g.mat(M.trim);
  g.box({ w: s1 + 1.3, h: y0 - (ROOF - 1.2), d: s1 + 1.3, y: ROOF - 1.2, open: 'b' });
  if (g.near) {
    g.mat(M.iron);
    const r = (s1 + 1.1) / 2;
    for (let i = 0; i < 4; i++) {
      g.push().rotY(i * 90).at(0, y0, r);
      for (const y of [0.12, 0.95]) g.box({ w: 2 * r, h: 0.05, d: 0.05, y });
      for (let j = 0; j <= 18; j++) g.box({ w: j % 6 ? 0.03 : 0.07, h: j % 6 ? 0.85 : 1.05, d: j % 6 ? 0.03 : 0.07, x: -r + (2 * r * j) / 18, y: 0.1, open: 'tb' });
      g.pop();
    }
  }
  // the lower tier: a window with a pediment on every side
  g.mat(M.wall);
  g.facade({
    path: k.rectPath(s1, s1), closed: true, y: y0, bay: s1,
    storeys: [{ h: y1 - y0 - 0.8, mat: M.wall, window: { w: 1.35, h: 2.5, sill: 1.5, surround: { type: 'architrave', w: 0.22, proj: 0.08 }, pediment: { type: 'triangle', h: 0.18, proj: 0.28, gap: 0.2 }, bars: [2, 3], lit: 0.2 } }],
    trimMat: M.trim,
    orders: [{ order: 'doric', type: 'pilaster', d: 0.75 }],
    cornice: { h: 0.8, proj: 0.45, entablature: !g.far },
  });
  // the upper tier: the clock on every side
  g.mat(M.wall);
  const f = g.facade({
    path: k.rectPath(s2, s2), closed: true, y: y1, bay: s2,
    plinth: { h: 0.7, proj: 0.12, mat: M.trim },
    storeys: [{ h: y2 - y1 - 0.7, mat: M.wall }],
    trimMat: M.trim,
    orders: [{ order: 'doric', type: 'pilaster', d: 0.75 }],
    cornice: { h: 0.95, proj: 0.6, entablature: !g.far, modillions: g.near },
    parapet: { type: 'solid', h: 0.95, inset: 0.05 },
  });
  for (let i = 0; i < 4; i++) {
    g.push().rotY(i * 90);
    g.clock({ r: 1.25, x: 0, y: y1 + 3.5, z: s2 / 2 + 0.03, face: '#E9E4D6', ink: '#1C1C1C', numerals: 'roman', rimMat: M.iron, offset: i });
    g.pop();
  }
  // the low dark roof and the flagpole
  g.mat(M.cap);
  const c = s2 / 2 - 0.35, t = 1.3, r0 = f.top - 0.7, r1 = f.top + 1.35;
  const A = [[-c, c], [c, c], [c, -c], [-c, -c]];
  for (let i = 0; i < 4; i++) {
    const a = A[i], b = A[(i + 1) % 4], s = t / c;
    g.quad([a[0], r0, a[1]], [b[0], r0, b[1]], [b[0] * s, r1, b[1] * s], [a[0] * s, r1, a[1] * s]);
  }
  g.box({ w: 2 * t, h: 0.35, d: 2 * t, y: r1, open: 'b' });
  g.mat(M.iron);
  g.cyl({ r: 0.07, h: 4.4, y: r1 + 0.3, segments: g.seg(6, 4, 3) });
  g.mat(M.gold);
  g.ball({ r: 0.13, y: r1 + 4.75, segments: g.seg(8, 5, 3) });
  g.pop();
}

/** The letters on the attic, «МОСКОВСКИЙ» left of the tower and «ВОКЗАЛ» right of it, on an iron frame. */
function letters(g, M) {
  if (g.far) return;
  const h = 1.75, z = -0.5, y = ROOF + 0.35;
  for (const [text, x, w] of [['МОСКОВСКИЙ', (SEAMS[1] + SEAMS[2]) / 2 + 1.0, 17.6], ['ВОКЗАЛ', (SEAMS[3] + SEAMS[4]) / 2 - 1.0, 10.6]]) {
    g.mat(M.iron);
    for (const yy of [0.12, h * 0.55]) g.box({ w: w + 0.3, h: 0.06, d: 0.06, x, y: y + yy, z: z - 0.18 });
    const n = Math.round(w / 1.8);
    for (let i = 0; i <= n && g.near; i++) g.box({ w: 0.06, h: h * 0.75 + 0.35, d: 0.06, x: x - w / 2 + (w * i) / n, y: ROOF, z: z - 0.18 });
    g.mat(M.strip);
    g.box({ w: w + 6, h: 0.22, d: 0.12, x, y: ROOF + 0.02, z: 0.0 });
    g.text({ text, h, w, x, y, z, mat: M.letters, font: 'serif', bold: true, spacing: 0.06 });
  }
}

/** The halls behind the front block: the OSM parts, as plain volumes under flat roofs. */
function halls(g, env, M) {
  const o = env.outline(OSM_ID);
  if (!o) return;
  for (const v of o.parts) {
    if (v.h >= 17 || !(v.h > 0.6)) continue; // the tower base is the model's own
    const c = v.ring.reduce((s, p) => [s[0] + p[0] / v.ring.length, s[1] + p[1] / v.ring.length], [0, 0]);
    if (c[1] > -21 && Math.abs(c[0]) > 40) continue; // an end, drawn by `ends`
    g.mat(M.hall);
    g.prism({ pts: v.ring, holes: v.holes, y0: 0, y1: v.h, bottom: false, top: false });
    g.mat(v.h >= 9 ? M.glassRoof : M.roof);
    g.prism({ pts: v.ring, holes: v.holes, y0: v.h - 0.05, y1: v.h, sides: false, bottom: false });
  }
}

export function build(k, env) {
  const g = k.geo(env);
  const M = materials(k);
  front(g, k, M);
  ends(g, k, M);
  tower(g, k, M);
  letters(g, M);
  halls(g, env, M);
  return g;
}
