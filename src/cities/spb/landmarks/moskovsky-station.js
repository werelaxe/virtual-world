/**
 * Московский вокзал (K. Thon, 1844–1851), the station at the east end of the straight Nevsky. Dossier:
 * docs/style/landmarks.md §3.24.
 *
 * The OSM building (`-2404499`) is drawn by the city only through its parts, and none of them is the front
 * block on Vosstaniya Square, so the model replaces the whole building: it draws the front block with its
 * façade and clock tower, the low bent end wings, and the platform halls behind as plain volumes from their OSM
 * outlines.
 *
 * Façade [S:W, levels E]: about 95 m on the square, slightly bent to follow the building line. Ground floor
 * 0–7.5 m rusticated, a run of round-arched openings between engaged Doric columns; first floor 7.5–15 m, a
 * round-headed opening per bay between engaged Corinthian columns, filled with the paired round-headed windows
 * under one arch (a colonnette, two small arches and a roundel in the tympanum, near and mid), 21 bays; cornice
 * and attic to 17 m. The middle three bays stand forward and
 * carry the clock tower on the centre axis: two square tiers, the lower with a clock face ≈ 2.5 m on each side,
 * the upper an open belvedere with arches under a small hipped cap and a flagpole, to ≈ 34 m. Wall `#E2C58E`,
 * columns and trim `#F4F1E8`, roof `#6E7478`.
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
  flood: { color: '#FFF0D8', strength: 1.0 },
  studio: { detail: [1.15, 24, 0, 30, 20, 10] },
};

const OSM_ID = -2404499;
/** The middle of the tower and of the forward middle bays (the OSM part of the tower base). */
const TX = 1.15, TZ = -3.44;
const RISALIT = { x0: -5.8, x1: 8.1, proj: 0.8 };
const DEPTH = 20; // of the front block
const WALL_TOP = 15.3;

/** The front of the main block, left to right seen from the square (−x to +x). */
const FRONT = [
  [-46.93, -2.46], [-34.76, -2.01], [-34.86, 0], [RISALIT.x0, 0], [RISALIT.x0, RISALIT.proj], [RISALIT.x1, RISALIT.proj],
  [RISALIT.x1, 0], [34.86, 0], [34.82, -2.78], [46.11, -2.61],
];
/** Sides and back of the main block, continuing the front round to its start (kit order). */
const BACK = [[46.11, -2.61], [46.0, -DEPTH], [-46.9, -DEPTH], [-46.93, -2.46]];
/** The bent end wings, one storey: their fronts (left to right) and their whole plans. */
const WINGS = [
  { front: [[-67.55, -16.9], [-58.53, -7.38], [-46.93, -2.46]], plan: [[-67.55, -16.9], [-58.53, -7.38], [-46.93, -2.46], [-46.9, -DEPTH], [-49.16, -23.17], [-54.97, -28.47], [-62.42, -21.66]] },
  { front: [[46.11, -2.61], [57.92, -10.44], [64.62, -22.41]], plan: [[46.11, -2.61], [57.92, -10.44], [64.62, -22.41], [50.11, -30.56], [45.96, -22.95], [46.0, -DEPTH]] },
];

function materials(k) {
  const K = k.KIND;
  return {
    wall: k.mat(K.plaster, '#E2C58E'),
    rustic: k.mat(K.plaster, '#D9BA80', { pattern: k.PATTERN.rustic, param: 45 }),
    plain: k.mat(K.plaster, '#DCC38F', { pattern: k.PATTERN.windows, param: 7 * 16 + 9 }),
    hall: k.mat(K.plaster, '#CDBB98', { pattern: k.PATTERN.windows, param: 6 * 16 + 6 }),
    trim: k.mat(K.plaster, '#F4F1E8'),
    granite: k.mat(K.stone, '#8A8580', { pattern: k.PATTERN.ashlar, param: 45 }),
    roof: k.mat(K.roof, '#6E7478', { pattern: k.PATTERN.seams, param: 55 }),
    glassRoof: k.mat(K.glass, '#7E8E96'),
    iron: k.mat(K.iron, '#2E3436'),
    dark: k.mat(K.flat, '#2A2725'),
    door: k.mat(K.wood, '#5A3E2A', { pattern: k.PATTERN.planks, param: 14 }),
    gold: k.M.gold,
    glass: k.M.glass,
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

/** The first-floor openings: width, height, sill above the storey floor. */
const BIFORA = { w: 2.3, h: 4.2, sill: 1.0 };

/**
 * The Venetian motif inside one first-floor opening (frame of the wall: x along it, z out): a colonnette on the
 * middle mullion, two small round arches and the tympanum under the big arch with a roundel, set just inside
 * the wall plane in front of the glass.
 */
function bifora(g, cx, sill) {
  const w = BIFORA.w, h = BIFORA.h, R = w / 2, ys = sill + h - R; // spring line of the big arch
  const r = w / 4, yk = ys - r; // spring line of the two small arches
  const z = -0.1;
  const n = g.seg(10, 5), m = g.seg(6, 3);
  const pts = [[cx - R, yk]];
  for (const c of [cx - r, cx + r]) for (let i = 0; i <= m; i++) {
    const a = Math.PI - (Math.PI * i) / m;
    pts.push([c + r * Math.cos(a), yk + r * Math.sin(a)]);
  }
  pts.push([cx + R, ys]);
  for (let i = 1; i < n; i++) {
    const a = (Math.PI * i) / n;
    pts.push([cx + R * Math.cos(a), ys + R * Math.sin(a)]);
  }
  pts.push([cx - R, ys]);
  const ro = 0.26, oc = [cx, ys + R * 0.45], hole = [];
  for (let i = 0; i < 10; i++) {
    const a = -(2 * Math.PI * i) / 10;
    hole.push([oc[0] + ro * Math.cos(a), oc[1] + ro * Math.sin(a), z]);
  }
  g.face(pts.map(([x, y]) => [x, y, z]), { concave: true, holes: [hole] });
  // the colonnette with a little capital and base
  g.cyl({ r: 0.075, h: yk - sill - 0.3, x: cx, y: sill + 0.15, z: z - 0.02, segments: g.seg(8, 5) });
  g.box({ w: 0.26, h: 0.15, d: 0.2, x: cx, y: yk - 0.15, z: z - 0.02 });
  g.box({ w: 0.24, h: 0.15, d: 0.2, x: cx, y: sill, z: z - 0.02 });
  if (g.near) {
    // archivolts of the small arches
    for (const c of [cx - r, cx + r]) g.arch({ w: 2 * r, rise: r, thick: 0.07, depth: 0.05, x: c, y: yk, z: z + 0.02 });
  }
}

/** The two-storey façade of the main block on the square. */
function front(g, k, M) {
  g.mat(M.wall);
  const f = g.facade({
    path: FRONT,
    y: 0,
    bay: 4.4,
    plinth: { h: 0.5, proj: 0.1, mat: M.granite },
    storeys: [
      { h: 7.0, mat: M.rustic, window: { w: 2.3, h: 4.9, sill: 0.4, head: 'round', keystone: true, bars: [2, 4], lit: 0.5 }, belt: { h: 0.6, proj: 0.25, entablature: true } },
      { h: 7.2, mat: M.wall, window: { w: BIFORA.w, h: BIFORA.h, sill: BIFORA.sill, head: 'round', surround: 'band', keystone: true, bars: [2, 4], lit: 0.4 } },
    ],
    trimMat: M.trim,
    orders: [
      // engaged columns near; flat pilasters further away (the same rhythm for a tenth of the triangles)
      { order: 'doric', from: 0, to: 0, type: g.near ? 'half' : 'pilaster', d: 0.62 },
      { order: 'corinthian', from: 1, to: 1, type: g.near ? 'half' : 'pilaster', d: 0.56 },
    ],
    cornice: { h: 1.3, proj: 0.8, entablature: true, dentils: true },
    parapet: { type: 'solid', h: 1.4 },
    // the doors of the station in the forward middle bays
    each: ({ seg, storey }) => (seg === 4 && storey === 0 ? { door: { w: 2.4, h: 5.2, head: 'round', mat: M.door, transom: 1.6 } } : undefined),
  });
  // the paired windows under one arch in every first-floor opening
  if (!g.far) {
    const sill = f.levels[1].y + BIFORA.sill;
    for (const sg of f.segments) {
      if (!sg || !sg.bays) continue;
      sg.frame(() => {
        g.mat(M.trim);
        for (const cx of sg.centres) bifora(g, cx, sill);
      });
    }
  }
  // sides and back: plain walls with the window pattern, a cornice band
  g.mat(M.plain);
  for (let i = 0; i + 1 < BACK.length; i++) {
    const a = BACK[i], b = BACK[i + 1];
    const dx = b[0] - a[0], dz = b[1] - a[1], len = Math.hypot(dx, dz);
    g.push().at(a[0], 0, a[1]).rotY(Math.atan2(-dz, dx) * 180 / Math.PI);
    g.quad([0, 0, 0], [len, 0, 0], [len, WALL_TOP + 1.7, 0], [0, WALL_TOP + 1.7, 0], [[0, 0], [len / 4.4, 0], [len / 4.4, 3], [0, 3]]);
    g.pop();
  }
  // the roof behind the attic
  const ring = kitRing([...FRONT, ...BACK.slice(1, -1)]);
  g.roof({ path: ring, y: WALL_TOP + 0.6, h: 3.2, run: 8, inset: 0.9, mat: M.roof });
}

/** The bent one-storey end wings: an arcade like the ground floor of the main block, a cornice, a flat roof. */
function wings(g, k, M) {
  for (const w of WINGS) {
    g.mat(M.wall);
    g.facade({
      path: w.front,
      y: 0,
      bay: 4.2,
      plinth: { h: 0.5, proj: 0.1, mat: M.granite },
      storeys: [{ h: 6.6, mat: M.rustic, window: { w: 2.2, h: 4.5, sill: 0.4, head: 'round', keystone: true, bars: [2, 4], lit: 0.4 } }],
      trimMat: M.trim,
      orders: [{ order: 'doric', from: 0, to: 0, type: g.near ? 'half' : 'pilaster', d: 0.58 }],
      cornice: { h: 1.0, proj: 0.6, entablature: true },
      parapet: { type: 'solid', h: 0.8 },
    });
    // the rest of the wing: walls behind the front and a flat roof
    const plan = kitRing(w.plan);
    const inner = k.offsetPath(plan, true, -0.3);
    g.mat(M.plain);
    g.prism({ pts: inner, y0: 0, y1: 7.1, bottom: false, top: false });
    g.mat(M.roof);
    g.prism({ pts: inner, y0: 7.0, y1: 7.2, sides: false, bottom: false });
  }
}

/** The clock tower over the middle bays: a square clock tier, an open belvedere, a hipped cap, a flagpole. */
function tower(g, k, M) {
  const s1 = 6.4, s2 = 5.2;
  const y0 = WALL_TOP + 1.7, y1 = 26.6, y2 = 32.2;
  g.push().at(TX, 0, TZ);
  g.mat(M.wall);
  g.box({ w: s1, h: y1 - y0, d: s1, y: y0, open: 'b' });
  g.mat(M.trim);
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) g.box({ w: 0.55, h: y1 - y0 - 1, d: 0.55, x: sx * (s1 / 2 - 0.2), z: sz * (s1 / 2 - 0.2), y: y0 });
  g.box({ w: s1 + 0.7, h: 0.9, d: s1 + 0.7, y: y1 - 0.9 });
  g.box({ w: s1 + 0.3, h: 0.5, d: s1 + 0.3, y: y0, open: 'b' });
  for (let i = 0; i < 4; i++) {
    g.push().rotY(i * 90);
    g.clock({ r: 1.25, x: 0, y: y0 + 4.6, z: s1 / 2 + 0.02, face: '#F4F1E8', ink: '#1C1C1C', numerals: 'roman', rimMat: M.trim, offset: i });
    g.pop();
  }
  // the belvedere: four arched openings (far: a block with the arches painted dark)
  if (g.far) {
    g.mat(M.wall);
    g.box({ w: s2, h: y2 - y1, d: s2, y: y1 });
    g.mat(M.dark);
    for (let i = 0; i < 4; i++) {
      g.push().rotY(i * 90);
      g.quad([-1.2, y1 + 0.5, s2 / 2 + 0.03], [1.2, y1 + 0.5, s2 / 2 + 0.03], [1.2, y1 + 4.1, s2 / 2 + 0.03], [-1.2, y1 + 4.1, s2 / 2 + 0.03]);
      g.pop();
    }
  }
  for (let i = 0; !g.far && i < 4; i++) {
    g.push().rotY(i * 90).at(-s2 / 2, 0, s2 / 2);
    g.mat(M.wall);
    g.wallOpenings({ x0: 0, y0: y1, w: s2, h: y2 - y1, holes: [{ x: s2 / 2, y: y1 + 0.5, w: 2.4, h: 4.0, head: 'round' }], depth: 0.45 });
    g.mat(M.trim);
    g.arch({ w: 2.4, rise: 1.2, thick: 0.2, depth: 0.06, x: s2 / 2, y: y1 + 0.5 + 4.0 - 1.2, z: 0.03 });
    g.box({ w: 0.45, h: y2 - y1, d: 0.1, x: 0.225, y: y1, z: 0.05 });
    g.box({ w: 0.45, h: y2 - y1, d: 0.1, x: s2 - 0.225, y: y1, z: 0.05 });
    g.pop();
    // inner faces
    g.push().rotY(i * 90 + 180).at(-(s2 - 0.9) / 2, 0, (s2 - 0.9) / 2);
    g.mat(M.wall);
    g.wallOpenings({ x0: 0, y0: y1, w: s2 - 0.9, h: y2 - y1, holes: [{ x: (s2 - 0.9) / 2, y: y1 + 0.5, w: 2.4, h: 4.0, head: 'round' }], depth: 0 });
    g.pop();
  }
  g.mat(M.trim);
  g.box({ w: s2 + 0.6, h: 0.7, d: s2 + 0.6, y: y2 });
  // the hipped cap and the flagpole
  g.mat(M.roof);
  const c = (s2 + 0.6) / 2, top = y2 + 0.7, apex = top + 1.8;
  const P = [[-c, c], [c, c], [c, -c], [-c, -c]];
  for (let i = 0; i < 4; i++) {
    const a = P[i], b = P[(i + 1) % 4];
    g.face([[a[0], top, a[1]], [b[0], top, b[1]], [0, apex, 0]]);
  }
  g.mat(M.iron);
  g.cyl({ r: 0.08, h: 4.2, y: apex - 0.1, segments: g.seg(6, 4, 3) });
  g.mat(M.gold);
  g.ball({ r: 0.14, y: apex + 4.15, segments: g.seg(8, 5, 3) });
  g.pop();
}

/** The halls behind the front block: the OSM parts, as plain volumes under flat roofs. */
function halls(g, env, M) {
  const o = env.outline(OSM_ID);
  if (!o) return;
  for (const v of o.parts) {
    if (v.h >= 17 || !(v.h > 0.6)) continue; // the tower base is the model's own
    const c = v.ring.reduce((s, p) => [s[0] + p[0] / v.ring.length, s[1] + p[1] / v.ring.length], [0, 0]);
    if (c[1] > -21 && Math.abs(c[0]) > 40) continue; // an end wing, drawn by `wings`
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
  wings(g, k, M);
  tower(g, k, M);
  halls(g, env, M);
  return g;
}
