/**
 * Костёл Святой Екатерины Александрийской (J.-B. Vallin de la Mothe and A. Rinaldi, 1763–1783). Dossier:
 * docs/style/landmarks.md §4.3 (row `st-catherine-church`): set back from Nevsky between two houses; the front is
 * one **giant arched niche on two free columns**; on the parapet statues of the four evangelists and angels
 * holding a cross; a dome behind. Wall `#E8D28A`.
 *
 * Local frame: origin = the middle of the OSM front line, facing 194.5 (local +z = out of the front, towards
 * Nevsky). The outline (relation `-3195434`) is symmetric about x = AXIS: a 15.3 m central section on the front
 * line z = 0, shoulders 2.4 m back, low gate wings 4.6 m back (the passages to the courtyards), a 16 m nave from
 * z = −11.4 to −28.5, a 31 m crossing block to z = −55 with the dome (part `-3195435`, centre z = −40.86) and
 * three apses at the back.
 *
 * Heights [E]: the front's main entablature 17.6–19.6, attic to 22.2, statues on top; the body's cornice at 19.6;
 * the drum from the roof to 25, the dome to 30.6, lantern and cross to ≈ 35.5.
 */
export const meta = {
  id: 'st-catherine-church',
  name: 'Костёл Святой Екатерины',
  replaces: [-3195434],
  at: { e: 738.06, n: -409.9 },
  facing: 194.5,
  ground: 'curb',
  radius: 70,
  height: 36,
  flood: { color: '#FFE8C8', strength: 1.0 },
  studio: { detail: [-6.07, 12, 0, 26, 0, 8] },
};

const DEG = Math.PI / 180;
const AXIS = -6.07;
const CORN = 17.6; // foot of the main entablature
const ENT = 2.0;
const EAVE = CORN + ENT; // 19.6
const ATTIC = EAVE + 2.6; // 22.2
const NICHE = { w: 9.0, spring: 11.8, depth: 3.2 };
const DOME = { x: AXIS, z: -40.86, r: 7.2, drum: 5.4 };
/** The outline pieces in local metres (see the header). */
const CENTRE = { x0: -13.7, x1: 1.57, z: 0.02 };
const SHOULDER = { x0: -18.38, x1: 6.09, z: -2.4 };
const BACK_Z = -11.45;
const WINGS = [
  [[6.12, -4.88], [13.79, -4.99], [13.71, -9.0], [6.16, -8.88]],
  [[-26.2, -4.58], [-18.29, -4.54], [-18.39, -8.83], [-26.23, -8.68]],
];
const WING_H = 9.0;

function materials(k) {
  const K = k.KIND;
  return {
    wall: k.mat(K.plaster, '#E8D28A'),
    shade: k.mat(K.plaster, '#D9C27C'),
    trim: k.mat(K.plaster, '#F4F0E6'),
    stone: k.mat(K.stone, '#8E877F', { pattern: k.PATTERN.ashlar, param: 45 }),
    statue: k.mat(K.stone, '#E9E5DC'),
    roof: k.mat(K.roof, '#5E6A66', { pattern: k.PATTERN.seams, param: 50 }),
    dome: k.mat(K.roof, '#55705F', { pattern: k.PATTERN.seams, param: 45 }),
    door: k.mat(K.wood, '#4C3324', { pattern: k.PATTERN.planks, param: 18 }),
    dark: k.mat(K.flat, '#2B2824'),
    gold: k.M.gold,
    glass: k.M.glass,
  };
}

/** The central section: wall with the giant niche, the two free columns, pilasters, entablature, attic. */
function centre(g, k, M) {
  const w = CENTRE.x1 - CENTRE.x0;
  const nx = AXIS - CENTRE.x0; // the niche axis along the wall
  g.push().at(CENTRE.x0, 0, CENTRE.z);
  g.mat(M.wall);
  const crown = NICHE.spring + NICHE.w / 2;
  if (g.far) {
    g.quad([0, 0, 0], [w, 0, 0], [w, CORN, 0], [0, CORN, 0]);
    g.mat(M.shade);
    g.face(archFace(nx, NICHE.w, 0.6, NICHE.spring, 0.05));
  } else {
    g.wallOpenings({ x0: 0, y0: 0, w, h: CORN, holes: [{ x: nx, y: 0.6, w: NICHE.w, h: crown - 0.6, head: 'round' }], depth: 0 });
    // the niche: a half-cylinder with a quarter-sphere head, its floor the porch
    g.mat(M.shade);
    g.niche({ w: NICHE.w, h: crown - 0.6, depth: NICHE.depth, x: nx, y: 0.6, z: 0, segments: g.seg(16, 8) });
    // in its back: the door and the half-round window over it
    g.mat(M.trim);
    // (the niche is curved: stand them where its surface is still behind their edges)
    g.push().at(nx, 0.6, -NICHE.depth + 1.3);
    g.door({ w: 3.4, h: 6.2, x: 0, y: 0, z: 0.02, head: 'round', mat: M.door, trimMat: M.trim, surround: 'architrave', leaves: 2, panels: [1, 4], keystone: true });
    g.window({ w: 4.6, h: 2.3, x: 0, y: 7.4, z: 0.02, head: 'round', rise: 2.3, bars: [3, 1], glassMat: M.glass, frameMat: M.trim, trimMat: M.trim, surround: 'band', sill: false, lit: 0.5 });
    g.pop();
    // the archivolt round the niche mouth
    g.mat(M.trim);
    const n = g.seg(14, 8);
    const path = [];
    for (let i = 0; i <= n; i++) {
      const a = Math.PI * (1 - i / n);
      path.push([nx + Math.cos(a) * (NICHE.w / 2), NICHE.spring + Math.sin(a) * (NICHE.w / 2)]);
    }
    g.sweepV({ path, profile: [[0, 0], [0.16, 0], [0.16, 0.55], [0, 0.62]], z: 0, caps: true });
    g.box({ w: 0.9, h: 1.4, d: 0.35, x: nx, y: crown - 0.6, z: 0.17 });
  }
  g.mat(M.stone);
  g.box({ w: w + 0.3, h: 0.6, d: 0.3, x: w / 2, y: 0, z: 0.0 });
  g.mat(M.trim);
  // the giant Corinthian pilasters at the corners and beside the niche
  for (const x of [0.75, w - 0.75, nx - NICHE.w / 2 - 0.95, nx + NICHE.w / 2 + 0.95]) {
    if (g.far) g.box({ w: 1.2, h: CORN - 0.6, d: 0.2, x, y: 0.6, z: 0.1 });
    else g.pilaster({ order: 'corinthian', h: CORN - 0.6, w: 1.2, x, y: 0.6, z: 0 });
  }
  // the two free columns in the niche mouth, each with its piece of entablature: they carry the arch
  for (const s of [-1, 1]) {
    const x = nx + s * (NICHE.w / 2 - 0.85);
    g.box({ w: 1.5, h: 1.3, d: 1.5, x, y: 0.6, z: 0.15 });
    if (g.far) g.box({ w: 1.0, h: NICHE.spring - 3.2, d: 1.0, x, y: 1.9, z: 0.15 });
    else g.column({ order: 'corinthian', h: NICHE.spring - 3.2, d: 1.0, x, y: 1.9, z: 0.15 });
    g.box({ w: 1.7, h: 1.3, d: 1.7, x, y: NICHE.spring - 1.3, z: 0.15 });
  }
  // the entablature of the whole front and the attic over the centre
  if (g.far) g.box({ w: w + 1.2, h: ENT, d: 1.2, x: w / 2, y: CORN, z: 0 });
  else g.entablature({ path: [[-0.6, 0], [w + 0.6, 0]], y: CORN, h: ENT, proj: 0.9, order: 'corinthian', dentils: true });
  g.mat(M.wall);
  g.box({ w: w - 1.0, h: ATTIC - EAVE, d: 2.0, x: w / 2, y: EAVE, z: -0.6 });
  g.mat(M.trim);
  g.box({ w: w - 0.6, h: 0.35, d: 2.3, x: w / 2, y: ATTIC - 0.35, z: -0.55 });
  if (!g.far) for (const x of [0.9, w - 0.9]) g.box({ w: 1.3, h: ATTIC - EAVE, d: 2.1, x, y: EAVE, z: -0.55 });
  g.pop();
}

/** Front face of an arched recess as one polygon (for the far level). */
function archFace(cx, w, y0, spring, z) {
  const pts = [[cx + w / 2, y0, z]];
  const n = 8;
  for (let i = 0; i <= n; i++) {
    const a = (Math.PI * i) / n;
    pts.push([cx + Math.cos(a) * w / 2, spring + Math.sin(a) * w / 2, z]);
  }
  pts.push([cx - w / 2, y0, z]);
  return pts;
}

/** The shoulders beside the centre and the mass behind the front, to the nave. */
function shoulders(g, k, M) {
  g.mat(M.wall);
  const z = SHOULDER.z;
  for (const [a, b] of [[SHOULDER.x0, CENTRE.x0], [CENTRE.x1, SHOULDER.x1]]) {
    const w = b - a;
    g.push().at(a, 0, z);
    if (g.far) g.quad([0, 0, 0], [w, 0, 0], [w, CORN, 0], [0, CORN, 0]);
    else g.wallOpenings({ x0: 0, y0: 0, w, h: CORN, holes: [{ x: w / 2, y: 3.0, w: 1.6, h: 3.4 }, { x: w / 2, y: 11.2, w: 1.5, h: 2.6, head: 'round' }], depth: 0 });
    g.mat(M.stone);
    g.box({ w, h: 0.6, d: 0.3, x: w / 2, y: 0, z: 0 });
    g.mat(M.trim);
    if (!g.far) {
      g.window({ w: 1.6, h: 3.4, x: w / 2, y: 3.0, z: 0, bars: [2, 3], glassMat: M.glass, frameMat: M.trim, trimMat: M.trim, surround: 'architrave', pediment: 'triangle', sill: true, lit: 0.3 });
      g.window({ w: 1.5, h: 2.6, x: w / 2, y: 11.2, z: 0, head: 'round', bars: [2, 2], glassMat: M.glass, frameMat: M.trim, trimMat: M.trim, surround: 'band', keystone: true, sill: true, lit: 0.3 });
      g.pilaster({ order: 'corinthian', h: CORN - 0.6, w: 1.0, x: a < CENTRE.x0 ? 0.6 : w - 0.6, y: 0.6, z: 0 });
      g.entablature({ path: [[0, 0], [w, 0]], y: CORN, h: ENT, proj: 0.7, order: 'corinthian', dentils: true });
    } else {
      g.box({ w: w + 0.6, h: ENT, d: 0.9, x: w / 2, y: CORN, z: 0 });
    }
    g.mat(M.wall);
    g.pop();
  }
  // the sides of the front mass back to the nave, and its returns
  const side = [[SHOULDER.x1, SHOULDER.z], [SHOULDER.x1, BACK_Z], [2.0, BACK_Z]];
  const sideW = [[-14.1, BACK_Z], [SHOULDER.x0, BACK_Z], [SHOULDER.x0, SHOULDER.z]];
  for (const p of [side, sideW]) {
    for (let i = 0; i + 1 < p.length; i++) {
      const a = p[i], b = p[i + 1];
      g.quad([a[0], 0, a[1]], [b[0], 0, b[1]], [b[0], EAVE, b[1]], [a[0], EAVE, a[1]]);
    }
  }
  // the short returns between the shoulders and the centre
  for (const [x, za, zb] of [[CENTRE.x0, SHOULDER.z, CENTRE.z], [CENTRE.x1, CENTRE.z, SHOULDER.z]]) {
    g.quad([x, 0, za], [x, 0, zb], [x, CORN, zb], [x, CORN, za]);
  }
  // the roof of the front mass
  g.mat(M.roof);
  g.prism({ pts: [[SHOULDER.x0, SHOULDER.z - 0.3], [SHOULDER.x1, SHOULDER.z - 0.3], [SHOULDER.x1, BACK_Z], [SHOULDER.x0, BACK_Z]], y0: EAVE - 0.05, y1: EAVE + 0.05, sides: false, bottom: false });
  g.prism({ pts: [[CENTRE.x0, SHOULDER.z], [CENTRE.x1, SHOULDER.z], [CENTRE.x1, CENTRE.z - 0.6], [CENTRE.x0, CENTRE.z - 0.6]], y0: EAVE - 0.05, y1: EAVE + 0.05, sides: false, bottom: false });
}

/** The low wings with the gate passages to the courtyards. */
function wings(g, k, M) {
  for (const r of WINGS) {
    g.mat(M.wall);
    g.prism({ pts: r, y0: 0, y1: WING_H, bottom: false });
    const a = r[0], b = r[1];
    const cx = (a[0] + b[0]) / 2, z = (a[1] + b[1]) / 2 + 0.03;
    g.mat(M.dark);
    g.face(archFace(cx, 2.8, 0, 3.1, z).map((p) => [p[0], p[1], z]));
    g.mat(M.trim);
    g.box({ w: Math.abs(b[0] - a[0]) + 0.3, h: 0.6, d: 0.5, x: cx, y: WING_H - 0.6, z: z - 0.1 });
    if (!g.far) g.balustrade({ w: Math.abs(b[0] - a[0]) - 0.4, x: cx, z: z - 0.15, y: WING_H, h: 0.9, pedestals: 2 });
  }
}

/** Nave, crossing block and apses: the outline from the back of the front mass round to its other side. */
function body(g, k, M, o) {
  if (!o) return;
  const ring = o.ring;
  const i0 = ring.findIndex((p) => Math.abs(p[0] - 1.99) < 0.3 && Math.abs(p[1] + 11.39) < 0.3);
  const i1 = ring.findIndex((p) => Math.abs(p[0] + 14.14) < 0.3 && Math.abs(p[1] + 11.7) < 0.3);
  const path = [];
  if (i0 >= 0 && i1 >= 0) for (let i = i0; ; i = (i + 1) % ring.length) {
    path.push(ring[i]);
    if (i === i1) break;
  }
  g.mat(M.wall);
  g.facade({
    path,
    y: 0,
    bay: 4.6,
    margin: 0.9,
    plinth: { h: 0.6, proj: 0.08, mat: M.stone },
    storeys: [
      { h: 9.0, window: { w: 1.7, h: 4.4, sill: 2.4, head: 'round', bars: [2, 4], surround: 'band', keystone: true, lit: 0.35 } },
      { h: CORN - 9.6, window: { w: 1.5, h: 2.6, sill: 2.2, head: 'round', bars: [2, 2], surround: 'band', lit: 0.3 } },
    ],
    trimMat: M.trim,
    cornice: { h: ENT, proj: 0.8, entablature: true },
  });
  // a flat roof behind the cornice
  g.mat(M.roof);
  g.prism({ pts: [...path, [-14.1, BACK_Z + 0.3], [2.0, BACK_Z + 0.3]], y0: EAVE - 0.05, y1: EAVE + 0.05, sides: false, bottom: false });
}

/** Drum, dome, lantern and cross over the crossing. */
function dome(g, k, M) {
  const y0 = EAVE;
  g.push().at(DOME.x, 0, DOME.z);
  g.mat(M.wall);
  const seg = g.seg(24, 14, 10);
  g.cyl({ r: DOME.r, h: DOME.drum, y: y0, segments: seg });
  g.mat(M.trim);
  g.lathe({ profile: [[DOME.r + 0.05, y0 + DOME.drum - 0.6], [DOME.r + 0.45, y0 + DOME.drum - 0.25], [DOME.r + 0.5, y0 + DOME.drum]], segments: seg });
  if (!g.far) {
    for (let i = 0; i < 8; i++) {
      const a = (i * 45 + 22.5) * DEG;
      g.push().at(Math.sin(a) * DOME.r, 0, Math.cos(a) * DOME.r).rotY(i * 45 + 22.5);
      g.window({ w: 1.2, h: 2.6, x: 0, y: y0 + 1.2, z: 0.02, head: 'round', bars: [2, 2], glassMat: M.glass, frameMat: M.trim, trimMat: M.trim, surround: 'band', sill: false, lit: 0.4 });
      g.pilaster({ order: 'tuscan', h: DOME.drum - 0.9, w: 0.5, x: 1.6, y: y0 + 0.2, z: -0.05 });
      g.pop();
    }
  }
  g.mat(M.dome);
  const yb = y0 + DOME.drum;
  const r = DOME.r + 0.4;
  const prof = [];
  const n = g.seg(10, 6, 4);
  for (let i = 0; i <= n; i++) {
    const t = (i / n) * (Math.PI / 2);
    prof.push([Math.max(1.0, Math.cos(t) * r), yb + Math.sin(t) * 5.6]);
  }
  g.lathe({ profile: prof, segments: seg, crease: 80 });
  if (!g.far) {
    // ribs
    g.mat(M.trim);
    for (let i = 0; i < 8; i++) {
      g.push().rotY(i * 45);
      g.tube({ path: prof.slice(0, -1).map((p) => [0, p[1], p[0] + 0.04]), r: 0.12, segments: 4 });
      g.pop();
    }
  }
  // lantern
  const yl = yb + 5.5;
  g.mat(M.wall);
  g.cyl({ r: 1.25, h: 2.2, y: yl, segments: g.seg(12, 8, 6) });
  g.mat(M.dome);
  g.cyl({ r: 1.45, r2: 0.25, h: 1.2, y: yl + 2.2, segments: g.seg(12, 8, 6) });
  g.mat(M.gold);
  g.ball({ r: 0.3, y: yl + 3.5, segments: g.seg(8, 6, 4) });
  g.box({ w: 0.14, h: 2.0, d: 0.14, y: yl + 3.6 });
  g.box({ w: 1.0, h: 0.14, d: 0.14, y: yl + 4.9 });
  g.pop();
}

/** The sculpture of the front: four evangelists, two angels holding a cross over the centre. */
function sculpture(g, k, M) {
  const draw = (fn) => (g.near ? fn() : g.withLod('far', fn));
  const zc = CENTRE.z - 0.5;
  g.mat(M.statue);
  const ev = [
    [CENTRE.x0 + 0.9, ATTIC, zc, 'blessing', { holdL: 'staff' }],
    [CENTRE.x1 - 0.9, ATTIC, zc, 'contrapposto', {}],
    [SHOULDER.x0 + 0.8, EAVE, SHOULDER.z - 0.4, 'contrapposto', { holdR: 'staff' }],
    [SHOULDER.x1 - 0.8, EAVE, SHOULDER.z - 0.4, 'blessing', {}],
  ];
  for (const [x, y, z, pose, hold] of ev) {
    g.push().at(x, y, z);
    g.box({ w: 1.1, h: 0.5, d: 1.1, y: 0 });
    draw(() => g.figure({ h: 2.7, pose, robe: 'long', y: 0.5, ...hold }));
    g.pop();
  }
  // the cross with the two angels kneeling at its foot
  g.push().at(AXIS, ATTIC, zc);
  g.box({ w: 1.6, h: 0.8, d: 1.2, y: 0 });
  g.mat(M.gold);
  g.box({ w: 0.24, h: 3.6, d: 0.24, y: 0.8 });
  g.box({ w: 1.6, h: 0.24, d: 0.24, y: 3.4 });
  g.mat(M.statue);
  for (const s of [-1, 1]) {
    g.push().at(s * 1.45, 0, 0.1).rotY(-s * 65);
    draw(() => g.figure({ h: 2.4, pose: 'orant', robe: 'long', wings: true }));
    g.pop();
  }
  g.pop();
}

export function build(k, env) {
  const g = k.geo(env);
  const M = materials(k);
  centre(g, k, M);
  shoulders(g, k, M);
  wings(g, k, M);
  body(g, k, M, env.outline(-3195434));
  dome(g, k, M);
  sculpture(g, k, M);
  return g;
}

export function collision(c, env) {
  const o = env.outline(-3195434);
  if (o) {
    c.ring(o.ring, 0, EAVE);
    c.floor(o.ring, EAVE);
  }
  c.cylinder({ x: DOME.x, z: DOME.z, r: DOME.r + 0.4, y0: EAVE, y1: EAVE + DOME.drum + 5.6 });
}
