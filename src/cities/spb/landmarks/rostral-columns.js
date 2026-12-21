/**
 * Ростральные колонны (J.-F. Thomas de Thomon, 1805–1810) on the Strelka of Vasilievsky Island: the two
 * lighthouse columns in front of the Exchange. Dossier docs/style/landmarks.md §3.11; night: life.md §10.2 (3 000 K;
 * the gas torches burn only on holidays and are not drawn).
 *
 * One model for both columns. Local frame: origin half-way between them; +z = azimuth 59° (the axis of the
 * Exchange, towards the tip of the island and the river), +x = 329° (the north column, Malaya Neva side),
 * −x = the south column (Bolshaya Neva side). The Exchange stands ≈ 88 m behind the origin (−z), own model `exchange`.
 *
 * Each column, from the OSM parts (relations 19710429 and 3084697, 31.96 m): a granite terrace with notched
 * corners 21.9 x 17.8 m, the granite base 11.6 x 11.3 m to 2.2 m, the red pedestal 6.1 m square to 6 m with a door,
 * the seated colossi of Pudost stone on blocks along the line of the columns, backs to the pedestal (by tradition
 * the rivers: Volga and Dnieper at the north column, Neva and Volkhov at the south; the women face the river ends),
 * the smooth Doric shaft to 26.2 m, four tiers of two green ship prows, each tier turned 90° to the next, with
 * anchors between them, the capital and a railed platform at 27.3 m, and the green tripod with its bowl to 31.8 m.
 */

/** Column centres in the local frame (from the OSM outlines). */
const COLS = [
  { id: -19710429, x: 101.43, z: 0.34, rot: 0, woman: 'Volga', man: 'Dnieper' },
  { id: -3084697, x: -101.7, z: -0.18, rot: 180, woman: 'Neva', man: 'Volkhov' },
];

/**
 * The granite spheres at the foot of the two ramps of the quay (dossier 59.94467, 30.30666 and 59.94383, 30.30767
 * [M]), ≈ 2 m across on cubic pedestals; set 1.6 m back from the baked water edge, which runs through them.
 */
const SPHERES = [{ x: 54.6, z: 76.6 }, { x: -54.5, z: 76.7 }];

/** Heights, metres. */
const BASE = 1.8, SLAB = 2.2, PED = 6.0, SHAFT0 = 6.7, SHAFT1 = 26.2, CAP = 27.35, PLAT = 28.3, BOWL = 31.1;
const R0 = 1.9, R1 = 1.65;
const TIERS = [10.6, 14.9, 19.2, 23.5];

export const meta = {
  id: 'rostral-columns',
  name: 'Ростральные колонны',
  replaces: [-19710429, -3084697],
  at: { e: -546.86, n: 540.73 },
  facing: 59,
  ground: 'curb',
  radius: 115,
  height: 32,
  clear: [
    { x: 101.4, z: 0.3, r: 12, props: true },
    { x: -101.7, z: -0.2, r: 12, props: true },
  ],
  flood: { color: '#FFE2B8', strength: 1.05 },
  studio: { detail: [101.4, 16, 0.3, 26, 20, 10] },
};

function palette(k) {
  const { KIND, PATTERN } = k;
  return {
    granite: k.mat(KIND.stone, '#A8938B', { pattern: PATTERN.ashlar, param: 45 }),
    granitePlain: k.mat(KIND.stone, '#A8938B'),
    red: k.mat(KIND.plaster, '#B5533C'),
    redRustic: k.M.rustic('#B5533C', 0.5),
    green: k.mat(KIND.patina, '#3F5A4C'),
    greenIron: k.mat(KIND.iron, '#2F4339'),
    statue: k.mat(KIND.porous, '#A69C88'),
    door: k.M.wood('#3A2A20'),
    ball: k.mat(KIND.polished, '#9E7468'),
  };
}

export function build(k, env) {
  const g = k.geo(env);
  const Q = palette(k);
  for (const c of COLS) {
    g.push().at(c.x, 0, c.z).rotY(c.rot);
    column(g, k, Q, c);
    g.pop();
  }
  for (const sp of SPHERES) sphere(g, Q, sp);
  return g;
}

/**
 * A granite sphere of the quay on its cubic pedestal, where a ramp of the Strelka meets the water. The pedestal is
 * carried down to the water so that it never floats over the embankment edge.
 */
function sphere(g, Q, { x, z }) {
  const PW = 2.3, PH = 1.35, R = 1.0; // pedestal width and height above the quay, sphere radius [E]
  g.flood(1);
  g.mat(Q.granite);
  g.box({ w: PW + 0.5, h: 0.3, d: PW + 0.5, x, z, y: -0.15 });
  g.box({ w: PW, h: PH - 0.25 + 2.9, d: PW, x, z, y: -2.9, open: 'b' });
  g.mat(Q.granitePlain);
  g.box({ w: PW + 0.24, h: 0.25, d: PW + 0.24, x, z, y: PH - 0.25 });
  if (g.near) g.box({ w: PW - 0.3, h: 0.08, d: PW - 0.3, x, z, y: PH });
  // the polished ball on a short neck
  g.mat(Q.ball);
  g.cyl({ r: 0.32, r2: 0.45, h: 0.2, x, z, y: PH, segments: g.seg(16, 8, 6) });
  g.push().at(x, PH + 0.1 + R, z);
  g.ball({ r: R, y: 0, segments: g.seg(24, 12, 8), rings: g.seg(14, 7, 5) });
  g.pop();
}

/** One column in its own frame: +x = outwards (away from the other column), +z = towards the river. */
function column(g, k, Q, c) {
  const segs = g.seg(28, 14, 8);
  g.flood(1);

  /* ------------------------------------------------------------------ granite terrace, base and slab */
  g.mat(Q.granite);
  const tw = 10.96, td = 8.9, nx = 2.05, nz = 3.1;
  const terrace = [[-tw, -td + nz], [-tw + nx, -td + nz], [-tw + nx, -td], [tw - nx, -td], [tw - nx, -td + nz], [tw, -td + nz], [tw, td - nz], [tw - nx, td - nz], [tw - nx, td], [-tw + nx, td], [-tw + nx, td - nz], [-tw, td - nz]];
  g.prism({ pts: terrace, y0: -0.3, y1: 0.35, bottom: false });
  g.box({ w: 11.6, h: BASE - 0.35, d: 11.3, y: 0.35, open: 'b' });
  g.mat(Q.granitePlain);
  if (!g.near) g.box({ w: 11.7, h: SLAB - BASE, d: 11.4, y: BASE, open: 'b' });
  else {
    g.sweep({ path: k.rectPath(11.6, 11.3), closed: true, y: BASE, profile: [[0, 0], [0.1, 0.05], [0.12, 0.25], [0.05, 0.32], [0.02, 0.4], [0, 0.4]] });
    g.box({ w: 11.4, h: 0.02, d: 11.1, y: SLAB - 0.02, open: 'b' });
  }

  /* ------------------------------------------------------------------ the red pedestal with its door */
  g.mat(Q.redRustic);
  g.box({ w: 6.1, h: PED - SLAB - 0.5, d: 6.1, y: SLAB, open: 'b' });
  g.mat(Q.red);
  if (!g.near) g.box({ w: 6.4, h: 0.5, d: 6.4, y: PED - 0.5 });
  else {
    g.sweep({ path: k.rectPath(6.1, 6.1), closed: true, y: SLAB, profile: [[0, 0], [0.18, 0], [0.18, 0.3], [0.06, 0.4], [0, 0.45]] });
    g.box({ w: 6.1, h: 0.5, d: 6.1, y: PED - 0.5 });
    g.sweep({ path: k.rectPath(6.1, 6.1), closed: true, y: PED - 0.5, profile: [[0, 0], [0.05, 0.1], [0.2, 0.25], [0.3, 0.38], [0.3, 0.5], [0, 0.5]] });
    // the door of the stair, on the side towards the Exchange
    g.push().rotY(180).mat(Q.door).flood(0.4);
    g.door({ w: 1.3, h: 2.6, x: 0, y: SLAB, z: 3.05, head: 'round', mat: Q.door, surround: { type: 'architrave', w: 0.2 } });
    g.pop();
  }

  /* ------------------------------------------------------------------ the colossi on their blocks */
  for (const s of [1, -1]) {
    g.push().rotY(s > 0 ? 0 : 180);
    g.mat(Q.granite);
    g.box({ w: 6.13, h: 1.5 - 0.35, d: 2.63, x: 6.93, y: 0.35, open: 'b' });
    g.mat(Q.statue);
    g.box({ w: 3.55, h: 1.85, d: 1.31 + 0.6, x: 6.0, y: 1.5 });
    // the figure's hips sit on the block (hips are at half its height above its origin)
    const H = 10.0;
    g.push().at(5.0, 3.35 - H * 0.5, 0).rotY(90).mat(Q.statue).flood(1);
    const woman = s > 0;
    if (g.far) {
      g.box({ w: 2.0, h: 4.4, d: 1.6, y: H * 0.5, z: 0 });
    } else {
      // the river gods: the men half-draped and bearded, an urn pouring water under the left hand, an oar in
      // the right; the women robed and mantled, an oar held upright; each column's pair differs a little (the
      // headdress, the turn of the head, the folds) [E: the attributes after the common description]
      const north = c.x > 0;
      const fo = woman
        ? { female: true, robe: 'long', mantle: north ? 'L' : 'R', hair: 'parted', headdress: north ? 'diadem' : 'veil', holdR: { type: 'staff', h: 0.62 }, pose: { base: 'seated', armR: [35, 25, 60], armL: [15, 30, 45], lean: -4, look: north ? 12 : 8, bow: 6 } }
        : { robe: 'none', mantle: { over: north ? 'L' : 'R', hem: 0.3 }, build: 'heroic', beard: 'long', hair: 'curls', holdR: { type: 'staff', h: 0.62 }, holdL: { type: 'urn', ground: true }, pose: { base: 'seated', armR: [55, 30, 75], armL: [12, 35, 30], lean: -6, look: north ? -14 : -8, bow: 8 } };
      g.figure({ h: H, detail: 'high', seed: (north ? 11 : 23) + (woman ? 0 : 5), ...fo });
    }
    g.pop();
    g.pop();
  }

  /* ------------------------------------------------------------------ the shaft */
  g.mat(Q.red);
  if (g.far) {
    g.box({ w: 4.4, h: SHAFT0 - PED, d: 4.4, y: PED });
    g.cyl({ r: R0, r2: R1, h: SHAFT1 - SHAFT0, y: SHAFT0, segments: 8, caps: false });
  } else {
    g.box({ w: 4.4, h: 0.4, d: 4.4, y: PED });
    g.lathe({ profile: [[2.15, PED + 0.4], [2.15, PED + 0.55], [2.0, SHAFT0 - 0.15], [R0, SHAFT0], [R0, SHAFT0 + 0.3], [(R0 + R1) / 2 + 0.06, (SHAFT0 + SHAFT1) / 2], [R1, SHAFT1]], segments: segs, crease: 60 });
  }

  /* ------------------------------------------------------------------ rostra and anchors */
  TIERS.forEach((y, j) => {
    const rf = R0 + ((R1 - R0) * (y - SHAFT0)) / (SHAFT1 - SHAFT0);
    for (const s of [0, 180]) {
      g.push().at(0, y, 0).rotY((j % 2 ? 90 : 0) + s);
      prow(g, Q, rf);
      g.pop();
    }
    if (g.near) {
      for (const s of [90, 270]) {
        g.push().at(0, y - 0.6, 0).rotY((j % 2 ? 90 : 0) + s);
        anchor(g, Q, rf);
        g.pop();
      }
    }
  });

  /* ------------------------------------------------------------------ capital, platform with its railing */
  g.mat(Q.red);
  if (g.far) g.cyl({ r: R1 + 0.6, r2: R1, h: 0.6, y: SHAFT1, segments: 8, caps: false });
  else g.lathe({ profile: [[R1, SHAFT1], [R1 + 0.1, SHAFT1 + 0.12], [R1 + 0.05, SHAFT1 + 0.2], [R1 + 0.15, SHAFT1 + 0.3], [R1 + 0.6, SHAFT1 + 0.55], [R1 + 0.75, SHAFT1 + 0.62]], segments: segs, crease: 50 });
  g.box({ w: 4.98, h: CAP - SHAFT1 - 0.62, d: 4.98, y: SHAFT1 + 0.62 });
  g.box({ w: 2.66, h: PLAT - CAP, d: 2.66, y: CAP });
  if (g.near) {
    g.push().mat(Q.greenIron).flood(0.6);
    const hw = 2.35, ry = CAP + 1.0;
    for (const [x, z, w, d] of [[0, hw, 2 * hw, 0.06], [0, -hw, 2 * hw, 0.06], [hw, 0, 0.06, 2 * hw], [-hw, 0, 0.06, 2 * hw]]) {
      g.box({ w: w + 0.06, h: 0.06, d: d + 0.06, x, y: ry, z });
      g.box({ w: w + 0.04, h: 0.04, d: d + 0.04, x, y: CAP + 0.15, z });
    }
    if (g.near) {
      for (let i = 0; i < 8; i++) {
        const t = -hw + (i * 2 * hw) / 7;
        for (const [x, z] of [[t, hw], [t, -hw], [hw, t], [-hw, t]]) g.box({ w: 0.035, h: 1.0, d: 0.035, x, y: CAP, z });
      }
    }
    g.pop();
  }

  /* ------------------------------------------------------------------ the tripod and the bowl */
  g.mat(Q.green);
  g.box({ w: 1.11, h: 0.4, d: 1.11, y: PLAT });
  const legTop = BOWL + 0.15;
  for (let i = 0; i < 3; i++) {
    const a = ((i * 120 + 30) * Math.PI) / 180;
    const bx = Math.sin(a) * 0.45, bz = Math.cos(a) * 0.45, tx = Math.sin(a) * 0.95, tz = Math.cos(a) * 0.95;
    if (!g.near) g.box({ w: 0.2, h: legTop - PLAT - 0.4, d: 0.2, x: (bx + tx) / 2, y: PLAT + 0.4, z: (bz + tz) / 2 });
    else {
      const mid = [Math.sin(a) * 0.5, (PLAT + legTop) / 2 + 0.2, Math.cos(a) * 0.5];
      g.tube({ path: [[bx, PLAT + 0.4, bz], [mid[0] * 1.25, mid[1] - 0.6, mid[2] * 1.25], [mid[0], mid[1], mid[2]], [tx, legTop, tz]], r: 0.09, segments: g.seg(6, 4, 3) });
    }
  }
  if (g.near) g.ball({ r: 0.32, y: PLAT + 1.05, segments: 10, rings: 6 });
  // the bowl: a hemisphere with a rolled rim
  const br = 1.3;
  g.lathe({ profile: g.far
    ? [[0.2, BOWL - 0.1], [br, BOWL + 0.6], [br - 0.1, BOWL + 0.7]]
    : [[0, BOWL - 0.12], [0.5, BOWL - 0.08], [0.95, BOWL + 0.15], [1.2, BOWL + 0.42], [br + 0.08, BOWL + 0.62], [br + 0.08, BOWL + 0.72], [br - 0.08, BOWL + 0.72], [br - 0.15, BOWL + 0.6]], segments: g.seg(20, 12, 8), capTop: true });
}

/**
 * A ship's prow sticking out of the shaft towards +z from radius `rf`: a hull that narrows and lifts its keel
 * towards the stem, a curled stem head and a figurehead; dark green copper.
 */
function prow(g, Q, rf) {
  g.mat(Q.green);
  const L = 3.0, W = 1.9, H = 1.7, z0 = rf - 0.35;
  if (!g.near) {
    g.wedge({ w: W * 0.8, h: H * 0.8, d: L, y: -H * 0.4, z: z0 + L / 2, apex: 0, hip: 0 });
    return;
  }
  const n = g.near ? 8 : 4;
  const rings = [];
  for (let i = 0; i <= n; i++) {
    const t = i / n;
    const z = z0 + L * t;
    const w = W * (1 - 0.82 * Math.pow(t, 1.3)) / 2;
    const top = H * 0.5 - 0.12 * t;
    const keel = -H * 0.5 + H * 0.62 * t * t;
    const mid = (top + keel) / 2 + 0.05;
    rings.push([[w, top, z], [w * 0.98, mid, z], [w * 0.55, keel + (mid - keel) * 0.35, z], [0, keel, z], [-w * 0.55, keel + (mid - keel) * 0.35, z], [-w * 0.98, mid, z], [-w, top, z]]);
  }
  g.loft({ rings, closed: true, smooth: true, capEnd: true });
  // the deck rail and the curled stem head
  g.box({ w: W * 0.95, h: 0.12, d: 0.9, y: H * 0.5, z: z0 + 0.45 });
  g.push().at(0, H * 0.5 - 0.12, z0 + L - 0.05);
  g.tube({ path: [[0, -0.1, -0.1], [0, 0.25, 0.08], [0, 0.6, 0.02], [0, 0.72, -0.2], [0, 0.6, -0.36]], r: 0.11, segments: g.seg(6, 4, 3) });
  g.pop();
  // the figurehead under the stem
  g.push().at(0, H * 0.02, z0 + L - 0.15);
  g.ball({ r: 0.2, y: 0.15, z: 0.1, segments: 8, rings: 5 });
  g.box({ w: 0.36, h: 0.42, d: 0.25, y: -0.32, z: 0.02 });
  g.pop();
}

/** An anchor hanging on the shaft facing +z at radius `rf`. */
function anchor(g, Q, rf) {
  g.mat(Q.green);
  const z = rf + 0.08;
  g.box({ w: 0.13, h: 1.5, d: 0.1, y: -0.9, z });
  g.box({ w: 0.75, h: 0.1, d: 0.12, y: 0.42, z });
  g.push().at(0, 0.7, z).rotX(90);
  g.torus({ R: 0.13, r: 0.035, segments: g.seg(10, 6, 4), tube: 4 });
  g.pop();
  const pts = [];
  const n = g.seg(8, 4, 3);
  for (let i = 0; i <= n; i++) {
    const a = Math.PI * (0.06 + (0.88 * i) / n);
    pts.push([-Math.cos(a) * 0.55, -0.95 - Math.sin(a) * 0.38]);
  }
  for (let i = n; i >= 0; i--) {
    const a = Math.PI * (0.06 + (0.88 * i) / n);
    pts.push([-Math.cos(a) * 0.43, -0.95 - Math.sin(a) * 0.27]);
  }
  g.extrude({ pts, z0: z - 0.05, z1: z + 0.06 });
}

export function collision(c) {
  for (const sp of SPHERES) c.box({ x: sp.x, z: sp.z, w: 2.4, d: 2.4, y0: -0.2, y1: 3.4 });
  for (const col of COLS) {
    c.box({ x: col.x, z: col.z, w: 11.6, d: 11.3, y0: 0, y1: SLAB });
    c.box({ x: col.x, z: col.z, w: 6.1, d: 6.1, y0: SLAB, y1: SHAFT1 });
    for (const s of [1, -1]) {
      const sx = col.rot ? -s : s;
      c.box({ x: col.x + sx * 6.93, z: col.z, w: 6.13, d: 2.63, y0: 0, y1: 3.35 });
    }
  }
}
