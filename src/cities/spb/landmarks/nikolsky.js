/**
 * Никольский морской собор (Николо-Богоявленский), Savva Chevakinsky, 1753–1762, Elizabethan Baroque. Dossier:
 * docs/style/landmarks.md §3.20; night: life.md §10.2 (100 LED floods since January 2026). The detached bell tower
 * on the Kryukov Canal is its own model, `nikolsky-bell-tower`.
 *
 * Local frame: origin = the centre of the mapped outline of relation 3290873 (an equal-armed cross in a
 * 50 × 50 m square [M]); +z = azimuth 245.7°, the west front towards the bell tower and the canal; the altar arm
 * is −z (66°).
 *
 * The plan follows the outline: four arms 26 m wide reaching 25 m from the centre, and in each re-entrant angle
 * a 6 × 6 m block that steps the corner. The arm ends are drawn with projecting piers at their corners (the
 * Corinthian columns stand there in bundles of three) and a pair of piers flanking the middle bay (paired
 * columns), so the entablature breaks forward over every group of columns, as it does on the building.
 *
 * Heights [E] from the dossier's table, adjusted to the OSM parts: granite plinth to 1.0; the lower church,
 * rusticated, with small segmental windows, to 9.0 with a belt course; the upper church to 21.0 with tall
 * round-headed windows in eared surrounds, a cherub on every keystone, columns on pedestals; the entablature to
 * 23.4; a pediment over each arm. On three arms a door and above it a balcony at 9 m with a wrought-iron
 * railing. The central drum (12 m across) on a pedestal over the crossing, paired columns at its eight piers,
 * the gilded Baroque dome, a lantern, a small onion and the cross at 52.6 m; four smaller gilded cupolas on
 * drums over the corner blocks, to 38 m (OSM parts), crosses to 40. Walls light blue, columns and ornament
 * white, domes gilded (the dossier's three colours); the roofs green as mapped (OSM roof:colour).
 */
import { ironRail, cherub, cartouche, onRun, rot, circle, baroqueCupola } from '../../../world/landmark/ext/south-west/common.js';

const A = 13; // half width of an arm
const Z = 25; // distance of an arm end from the centre
const SIDE = 6; // the corner blocks in the re-entrant angles
const W = 2.6; // width of a pier along the wall
const P = 0.8; // projection of a pier
const BAY = 4.65, MID = 6.3; // window bays of an arm end: two side bays and the middle one
const PL = 1.0, T0 = 9.0, T1 = 21.0, ENT = 2.4, TOP = T1 + ENT; // plinth, lower church, upper church, entablature
const PED_RISE = 4.1; // rise of the arm pediments
const DR = { r: 6.0, base: TOP, y0: 27.9, h: 8.0 }; // the central drum
const CD = { at: 15.6, r: 2.3, y0: 25.2, h: 5.0 }; // the corner drums
const COL_D = 1.05, COL_S = 0.14; // column diameter, axis distance from the face of its pier
const DOORS = [0, 90, 270]; // arms with a door and a balcony (not the altar arm at 180)

export const meta = {
  id: 'nikolsky',
  name: 'Никольский морской собор',
  replaces: [-3290873],
  at: { e: -873.79, n: -1839.36 },
  facing: 246.35,
  ground: 'curb',
  radius: 40,
  height: 52.6,
  midTo: 1500, // its domes stand 27 pixels tall there: the far level looks the same
  clear: [{ r: 26, props: true, barriers: false }],
  // life.md §10.2: the new LED scheme washes the blue and white, the gilded domes are the brightest
  flood: { color: '#FFF2E0', strength: 1.1 },
  studio: { detail: [11.5, 16, 26, 16, 25, 8] },
};

function palette(k) {
  const K = k.KIND;
  return {
    wall: k.M.plaster('#86BFE0'),
    rustic: k.mat(K.plaster, '#86BFE0', { pattern: k.PATTERN.rustic, param: 48 }),
    white: k.mat(K.plaster, '#F4F1E8'),
    plinth: k.mat(K.stone, '#8E8B86', { pattern: k.PATTERN.ashlar, param: 36 }),
    // OSM gives the roof as green (roof:colour #4f7750); the dossier's grey is an estimate
    roof: k.M.roof('#5B7560'),
    gold: k.M.gold,
    goldRibs: k.M.goldRibs(16),
    iron: k.M.iron,
    steps: k.mat(K.stone, '#9A9792'),
  };
}

/**
 * The plan ring in kit order, with the kind of every run: `side` blank arm side, `ret` pier return, `pierS` /
 * `pierF` the side and front of a corner pier, `pair` the front of a pier between bays, `bay` a window bay,
 * `mid` the middle bay of an arm end, `block` a face of a corner block. `arm` = the arm's rotation.
 */
function plan() {
  const xa = -A + W + BAY, xb = xa + W + MID;
  const arm = [
    [-A, Z - SIDE, 'side'], [-A, Z - W, 'ret'], [-A - P, Z - W, 'pierS'], [-A - P, Z + P, 'pierF'], [-A + W, Z + P, 'ret'],
    [-A + W, Z, 'bay'], [xa, Z, 'ret'], [xa, Z + P, 'pair'], [xa + W, Z + P, 'ret'], [xa + W, Z, 'mid'], [xb, Z, 'ret'],
    [xb, Z + P, 'pair'], [xb + W, Z + P, 'ret'], [xb + W, Z, 'bay'], [A - W, Z, 'ret'], [A - W, Z + P, 'pierF'],
    [A + P, Z + P, 'pierS'], [A + P, Z - W, 'ret'], [A, Z - W, 'side'], [A, Z - SIDE, 'block'], [A + SIDE, Z - SIDE, 'block'],
  ];
  const out = [];
  for (const deg of [0, 90, 180, 270]) for (const [x, z, kind] of arm) out.push({ p: rot([x, z], deg), kind, arm: deg });
  return { ring: out.map((r) => r.p), kinds: out.map((r) => r.kind), arms: out.map((r) => r.arm), xa, xb };
}

/** The plan ring of the far level: every arm a plain end and sides, the corner blocks square. */
function farPlan() {
  const arm = [[-A, Z - SIDE, 'side'], [-A, Z, 'end'], [A, Z, 'side'], [A, Z - SIDE, 'block'], [A + SIDE, Z - SIDE, 'block']];
  const out = [];
  for (const deg of [0, 90, 180, 270]) for (const [x, z, kind] of arm) out.push({ p: rot([x, z], deg), kind, arm: deg });
  return { ring: out.map((r) => r.p), kinds: out.map((r) => r.kind), arms: out.map((r) => r.arm) };
}

export function build(k, env) {
  const g = k.geo(env);
  const m = palette(k);
  const full = plan();
  const { xa, xb } = full;
  // far: the cross without the piers and returns (the windows are drawn by the shader anyway)
  const { ring, kinds, arms } = g.far ? farPlan() : full;

  /* -------------------------------------------------------------- walls, windows, belt, entablature */
  const segments = {};
  kinds.forEach((kind, i) => {
    if (kind === 'end') segments[i] = { bays: 3, margin: W };
    else if (kind === 'bay' || kind === 'block') segments[i] = { bays: 1, margin: 0 };
    else if (kind === 'mid') segments[i] = { bays: 1, margin: 0 };
    else segments[i] = { bays: 0, blank: true };
  });
  const lower = { w: 1.7, h: 2.7, sill: 2.3, head: 'segment', rise: 0.35, surround: { type: 'eared', w: 0.22, proj: 0.08 }, keystone: true, bars: [2, 3], lit: 0.3 };
  const upper = { w: 2.2, h: 6.2, sill: 2.4, head: 'round', surround: { type: 'eared', w: 0.28, proj: 0.1 }, keystone: true, bars: [2, 6], lit: 0.45 };
  const blockUpper = { ...upper, w: 1.9, h: 5.4, sill: 2.8 };
  g.flood(1);
  const f = g.facade({
    path: ring,
    closed: true,
    y: 0,
    segments,
    plinth: { h: PL, proj: 0.18, mat: m.plinth },
    storeys: [
      { h: T0 - PL, mat: m.rustic, window: lower, belt: { h: 0.9, proj: 0.3, mat: m.white } },
      { h: T1 - T0, mat: m.wall, window: upper },
    ],
    trimMat: m.white,
    cornice: { h: ENT, proj: 1.05, entablature: true, modillions: true, order: 'corinthian', mat: m.white },
    each: ({ seg, storey }) => {
      const kind = kinds[seg];
      if (kind === 'block' && storey === 1) return blockUpper;
      if (kind !== 'mid') return undefined;
      const door = DOORS.includes(arms[seg]);
      if (storey === 0) return door ? { door: { w: 2.8, h: 5.4, head: 'round', transom: 1.4, panels: [2, 4], surround: { type: 'architrave', w: 0.3 }, keystone: true } } : { ...lower, w: 2.2 };
      // over a door: the balcony door of the upper church; on the altar arm the big window
      return door ? { ...upper, w: 2.6, h: 7.2, sill: 0.25 } : { ...upper, w: 2.6, h: 6.8, sill: 1.8 };
    },
  });

  /* -------------------------------------------------------------- columns, pedestals, keystone ornament */
  if (!g.far) {
    const colH = T1 - T0 - 1.1;
    const col = g.part((p) => {
      p.mat(m.white);
      p.box({ w: COL_D * 1.5, d: COL_D * 1.5, h: 1.1, open: 'b' });
      p.box({ w: COL_D * 1.62, d: COL_D * 1.62, h: 0.14, y: 0.96, open: 'b' });
      p.column({ order: 'corinthian', h: colH, d: COL_D, y: 1.1 });
    });
    for (const deg of [0, 90, 180, 270]) {
      g.push().rotY(deg);
      const zf = Z + P + COL_S;
      // corner bundles of three: two on the front of the pier, one round the corner
      for (const sx of [-1, 1]) {
        const cx = sx * (A + P);
        g.put(col, cx - sx * 0.68, T0, zf);
        g.put(col, cx - sx * 1.93, T0, zf);
        g.put(col, cx + sx * COL_S, T0, Z + P - 0.68, sx * 90);
      }
      // pairs flanking the middle bay
      for (const x of [xa + W / 2, xb + W / 2]) {
        g.put(col, x - 0.66, T0, zf);
        g.put(col, x + 0.66, T0, zf);
      }
      g.pop();
    }
    // the lower storey: plain rusticated pier strips are the piers themselves; a cherub and garlands over the
    // upper windows of the arm ends, a cartouche over the middle ones
    if (g.near) {
      g.mat(m.white);
      for (const deg of [0, 90, 180, 270]) {
        g.push().rotY(deg);
        const yk = T0 + upper.sill + upper.h + 0.35;
        for (const x of [-A + W + BAY / 2, A - W - BAY / 2]) {
          cherub(g, { s: 0.75, x, y: yk, z: 0.2 });
          g.garland([x - 1.55, yk + 0.35, 0.12], [x - 0.35, yk + 0.05, 0.16], 0.35, 0.07);
          g.garland([x + 0.35, yk + 0.05, 0.16], [x + 1.55, yk + 0.35, 0.12], 0.35, 0.07);
        }
        cartouche(g, { w: 1.3, h: 1.6, x: 0, y: T1 - 1.15, z: 0.12, fill: m.gold });
        g.pop();
      }
    }
  }

  /* -------------------------------------------------------------- the doors: steps, balconies */
  for (const deg of DOORS) {
    g.push().rotY(deg);
    // six granite steps up to the floor of the lower church, between the piers of the middle bay
    g.mat(m.steps);
    g.stairs({ w: 4.6, n: 6, rise: PL / 6, run: 0.34, y: 0, z: Z + 0.2 + 6 * 0.34 });
    // the balcony on consoles, the width of the middle bay, at the floor of the upper church
    const bw = MID + 0.6, bd = 1.5, by = T0 + 0.25;
    g.mat(m.white);
    g.box({ w: bw, h: 0.28, d: bd, y: by - 0.28, z: Z + bd / 2 });
    if (!g.far) {
      g.box({ w: bw + 0.12, h: 0.1, d: bd + 0.06, y: by - 0.02, z: Z + bd / 2 + 0.03 });
      for (const x of [-bw / 2 + 0.4, -1.1, 1.1, bw / 2 - 0.4]) {
        // a scrolled console under the slab
        g.push().at(x, by - 0.28, Z).rotY(-90);
        g.extrude({ pts: [[0, 0], [0, -1.1], [0.15, -1.1], [0.35, -0.75], [0.9, -0.25], [1.3, -0.05], [1.3, 0]], z0: -0.15, z1: 0.15 });
        g.pop();
      }
      g.mat(m.iron);
      ironRail(g, { x0: -bw / 2 + 0.05, x1: bw / 2 - 0.05, y: by, z: Z + bd - 0.05, h: 1.05 });
      g.push().rotY(90);
      ironRail(g, { x0: -Z - bd + 0.05, x1: -Z, y: by, z: bw / 2 - 0.05, h: 1.05, scrolls: false });
      g.pop();
      g.push().rotY(-90);
      ironRail(g, { x0: Z, x1: Z + bd - 0.05, y: by, z: bw / 2 - 0.05, h: 1.05, scrolls: false });
      g.pop();
    }
    g.pop();
  }

  /* -------------------------------------------------------------- roofs and pediments */
  for (const deg of [0, 90, 180, 270]) {
    g.push().rotY(deg);
    g.mat(m.white).flood(1);
    const pd = g.pediment({ type: 'triangle', w: 2 * (A + P) + 0.4, x: 0, y: TOP, z: 0.02 + Z, rise: PED_RISE, recess: 0.35, depth: Z, roofMat: m.roof, tympanumMat: m.wall, cornice: { h: 0.9, proj: 0.9 } });
    if (!g.far) {
      // an oval window with a gilded glory in the tympanum
      g.mat(m.white);
      g.push().at(0, TOP + 1.55, Z - 0.3).scale(1.25, 1, 0.3);
      g.torus({ R: 0.95, r: 0.16, segments: g.seg(18, 10), tube: 4 });
      g.pop();
      g.mat(m.gold).flood(1.4);
      g.push().at(0, TOP + 1.55, Z - 0.35).scale(1.1, 0.9, 0.12);
      g.ball({ r: 0.9, segments: g.seg(14, 8), rings: 4 });
      g.pop();
      g.flood(1);
    }
    void pd;
    g.pop();
  }
  // the corner blocks: low hipped roofs
  g.mat(m.roof).flood(0.3);
  for (const deg of [0, 90, 180, 270]) {
    const sq = [[A, A + SIDE], [A + SIDE, A + SIDE], [A + SIDE, A], [A, A]].map((p) => rot(p, deg));
    g.roof({ path: sq, y: TOP, h: 1.2, run: 3.0 });
  }

  /* -------------------------------------------------------------- the central drum, dome, lantern */
  const yTop = centre(k, g, m);
  for (const [sx, sz] of [[1, 1], [1, -1], [-1, -1], [-1, 1]]) corner(k, g, m, sx * CD.at, sz * CD.at);
  void yTop;
  void f;
  return g;
}

/** The central drum over the crossing: an octagonal pedestal, the drum with paired columns, the cupola. */
function centre(k, g, m) {
  g.flood(1);
  // the pedestal rises out of the crossing of the four roofs
  const oct = circle(DR.r + 1.0, 8, 0, 0, 22.5);
  g.mat(m.wall);
  g.prism({ pts: oct, y0: DR.base - 0.2, y1: DR.y0, bottom: false, top: false });
  g.mat(m.white);
  g.sweep({ path: oct, closed: true, y: DR.y0 - 0.6, profile: g.far ? [[0.3, 0], [0.3, 0.6], [0, 0.6]] : k.profiles.cornice(0.6, 0.35) });
  g.prism({ pts: circle(DR.r + 0.6, 8, 0, 0, 22.5), y0: DR.y0 - 0.01, y1: DR.y0, bottom: false, sides: false });
  // the drum: eight tall round-headed windows, a pair of columns at every pier
  const d = g.drum({
    r: DR.r, h: DR.h, n: 8, y: DR.y0, mat: m.wall, trimMat: m.white,
    window: { w: 1.5, h: 4.6, sill: 1.6, head: 'round', surround: { type: 'architrave', w: 0.22, proj: 0.08 }, keystone: true, bars: [2, 5], lit: 0.4 },
    cornice: { h: 1.0, proj: 0.85, entablature: true },
    base: { h: 0.5, proj: 0.2 },
  });
  if (!g.far) {
    g.mat(m.white);
    const col = g.part((p) => p.column({ order: 'corinthian', h: DR.h - 1.0 - 0.5, d: 0.62 }));
    for (let i = 0; i < 8; i++) {
      for (const da of [-5.2, 5.2]) {
        const a = (i * 45 + 22.5 + da) * (Math.PI / 180), rr = DR.r + 0.34;
        g.put(col, rr * Math.sin(a), DR.y0 + 0.5, rr * Math.cos(a), i * 45 + 22.5 + da);
      }
    }
    // a ressaut of the entablature over every pair
    for (let i = 0; i < 8; i++) {
      g.push().rotY(i * 45 + 22.5);
      g.box({ w: 1.9, h: 1.0, d: 0.75, y: DR.y0 + DR.h - 1.0 + 0.02, z: DR.r + 0.3 });
      g.box({ w: 2.1, h: 0.18, d: 0.95, y: DR.y0 + DR.h - 0.18 + 0.02, z: DR.r + 0.38 });
      g.pop();
    }
  }
  return baroqueCupola(g, {
    r: DR.r + 0.35, h: 9.0, y: d.top, lantern: { r: 1.25, h: 2.0 }, onion: { r: 0.62, h: 1.8 }, cross: 2.7,
    gold: m.gold, ribGold: m.goldRibs, lanternMat: m.wall, trimMat: m.white, lanternWindows: 8,
  });
}

/** One of the four corner cupolas: a square base on the corner block, a small drum, the gilded cupola. */
function corner(k, g, m, x, z) {
  g.push().at(x, 0, z);
  g.flood(1);
  g.mat(m.wall);
  g.box({ w: 5.4, d: 5.4, h: CD.y0 - TOP + 0.3, y: TOP - 0.3, open: 'b' });
  g.mat(m.white);
  if (!g.far) g.sweep({ path: k.rectPath(5.4, 5.4), closed: true, y: CD.y0 - 0.45, profile: k.profiles.cornice(0.45, 0.3) });
  const d = g.drum({
    r: CD.r, h: CD.h, n: 4, y: CD.y0, mat: m.wall, trimMat: m.white,
    window: { w: 1.0, h: 2.9, sill: 0.9, head: 'round', surround: { type: 'band', w: 0.16 }, bars: [1, 3], lit: 0.3 },
    pilasters: { order: 'corinthian', w: 0.42 },
    cornice: { h: 0.55, proj: 0.4 },
  });
  // turn the cupola so that its windows look along the diagonals
  baroqueCupola(g, {
    r: CD.r + 0.25, h: 3.6, y: d.top, lantern: { r: 0.48, h: 1.0 }, onion: { r: 0.27, h: 0.95 }, cross: 1.7,
    gold: m.gold, ribGold: m.goldRibs, lanternMat: m.wall, trimMat: m.white, lanternWindows: 4,
  });
  g.pop();
}
