/**
 * Петропавловская крепость: the walls, bastions, ravelins and gates (dossier docs/style/landmarks.md §4.1; night:
 * life.md §10.2, walls 2 700 K). The cathedral inside is its own model (`peter-paul`), the buildings inside the
 * walls stay generic.
 *
 * Local frame: origin at the dossier's centre of the fortress; +z = azimuth 154° (towards the Neva, the main
 * front), +x = 64° (east-north-east, towards the Petrovsky Gate), −z = the Kronverk Strait.
 *
 * The rampart follows the OSM outline of relation 227969 (outer ring, the inner face round the yard and the court
 * of the Trubetskoy Bastion): a band 12 m high above the island (sourced) with a battered face going down under the
 * water line, a parapet 0.9 m thick, turf on top; granite in 0.6 m courses on the Neva front, limewashed dark
 * red brick (`#A4523F`) with a white string course on the landward fronts; a rounded string course at ≈ 9 m.
 * Round granite sentry turrets at the salients of the Neva front. Gates: Nevsky (granite portico with banded
 * Tuscan columns and the Commandant's Pier), Petrovsky (Trezzini's Baroque arch, the lead eagle, Bellona and
 * Minerva), Ioannovsky (in the east ravelin). The Naryshkin Bastion carries the Flag Tower and the two noon
 * guns. The ravelins Ioannovsky and Alekseevsky and the two low walls that close the moat at the east end are
 * built the same way, lower.
 */
import { rampart, planRampart, rampartSolids, turret, fieldGun, simplify, turnAt, offsetRing } from '../../../world/landmark/ext/neva-north/fortress.js';
import { volute } from '../../../world/landmark/ext/neva-north/baroque.js';

const MAIN = -227969, IOANN = -2594679, ALEX = -2594690, BAT_S = -16219162, BAT_N = -16219164, FLAG = 422056236;

/** Heights of the main rampart: foot of the face, the walk on top, the parapet top, batter, string course. */
const FOOT = -3, WALK = 10.9, TOP = 12.0, BATTER = 0.45, STRING = 8.8;

/** Gates, as points on the outer outline (local metres, from the OSM gate nodes). */
const NEVSKY = { x: 57.1, z: 133.6, w: 4.4, h: 7.0 };
const PETROVSKY = { x: 229.2, z: 23.9, w: 4.0, h: 6.4 };
/** Васильевские and Никольские ворота: plain vaulted drives through the west and the north curtain, where the roads of
 * the map run through the walls; their width is the road's, their height an estimate. */
const VASILIEVSKY = { x: -224.5, z: 0.3, w: 4.0, h: 5.0 };
const NIKOLSKY = { x: 103.4, z: -128.7, w: 4.0, h: 5.0 };
const IOANNOVSKY = { x: 335.9, z: 2.5, w: 3.4, h: 5.0 };
/** The noon guns on the Naryshkin Bastion (OSM cannon nodes); `gunSpots` sets them on the parapet, facing out. */
const GUNS = [[-48.8, 166.4], [-36.2, 172.5]];

export const meta = {
  id: 'peter-paul-fortress',
  name: 'Петропавловская крепость',
  replaces: [MAIN, IOANN, ALEX, BAT_S, BAT_N, FLAG],
  at: { e: 38.48, n: 1233.42 },
  facing: 154,
  ground: 'curb',
  radius: 320,
  height: 30,
  // the mapped noon guns are drawn here, on the bastion
  clear: [
    { x: -42.6, z: 169.5, r: 12, props: ['cannon'] },
    { x: -9.4, z: 179.0, r: 8, props: ['cannon'] },
  ],
  flood: { color: '#FFD9A0', strength: 0.95 },
  studio: { detail: [57, 6, 136, 34, 15, 8] },
};

function palette(k) {
  const { KIND, PATTERN } = k;
  return {
    // The Neva facing: big blocks in ≈ 0.5 m courses, each block its own shade. The kit's ashlar joints are 4 mm
    // and vanish beyond a few metres, which left the wall a smooth pink plane from the beach and the pier; the
    // brick bond at its largest course (param 255 = 0.51 m courses, 1.76 m blocks) varies the tone block by block.
    granite: k.mat(KIND.stone, '#AC978E', { pattern: PATTERN.brick, param: 255 }),
    graniteFoot: k.mat(KIND.stone, '#857069', { pattern: PATTERN.brick, param: 255 }),
    graniteRough: k.mat(KIND.stone, '#9C8981', { pattern: PATTERN.rustic, param: 50 }),
    granitePlain: k.mat(KIND.stone, '#AE9A92'),
    graniteLight: k.mat(KIND.stone, '#B9A79F'),
    brick: k.M.brickOf('#A4523F'),
    white: k.mat(KIND.plaster, '#ECE6D8'),
    turf: k.mat(KIND.porous, '#66773F'),
    boards: k.mat(KIND.wood, '#806B55', { pattern: PATTERN.planks, param: 16 }),
    inner: k.mat(KIND.plaster, '#CDAE86'),
    vault: k.mat(KIND.plaster, '#B8AD9B'),
    sett: k.mat(KIND.stone, '#77716B', { pattern: PATTERN.ashlar, param: 18 }),
    dark: k.M.flat('#1B1A18'),
    petrovsky: k.M.rustic('#B5665A', 0.42),
    petrovskyPlain: k.M.plaster('#B5665A'),
    ioann: k.M.plaster('#A3503F'),
    ioannRustic: k.M.rustic('#A3503F', 0.4),
    lead: k.mat(KIND.iron, '#2A2C2E'),
    gold: k.M.gold,
    bronze: k.M.bronze,
    gun: k.mat(KIND.iron, '#24272A'),
    carriage: k.mat(KIND.flat, '#3B4A3A'),
    relief: k.mat(KIND.wood, '#6E5136'),
    statue: k.mat(KIND.plaster, '#E9E4D6'),
    door: k.M.wood('#4A3426'),
    pole: k.mat(KIND.flat, '#E8E6E0'),
    flagW: k.mat(KIND.flat, '#F2F2EE'),
    flagB: k.mat(KIND.flat, '#1C3F94'),
    flagR: k.mat(KIND.flat, '#C8242C'),
  };
}

/* ============================================================================================ plans */

function mainPlan(env, far) {
  const o = env.outline(MAIN);
  if (!o) return null;
  const tol = far ? 1.5 : 0.35;
  return {
    outer: simplify(o.ring, tol),
    holes: o.holes.map((h) => simplify(h, tol)),
    foot: FOOT, walk: WALK, top: TOP, thick: 0.9, batter: BATTER, stringY: STRING,
    gates: [{ ...NEVSKY, id: 'nevsky' }, { ...PETROVSKY, id: 'petrovsky' }, { ...VASILIEVSKY, id: 'vasilievsky' }, { ...NIKOLSKY, id: 'nikolsky' }],
  };
}

function ravelinPlan(env, id, far) {
  const o = env.outline(id);
  if (!o) return null;
  const tol = far ? 1.5 : 0.35;
  const low = id === ALEX ? 6.6 : id === IOANN ? 8.0 : 6.1;
  return {
    outer: simplify(o.ring, tol),
    holes: o.holes.map((h) => simplify(h, tol)),
    foot: -2.8, walk: low - 0.75, top: low, thick: 0.7, batter: 0, stringY: low - 2.2,
    gates: id === IOANN ? [{ ...IOANNOVSKY, id: 'ioannovsky', maxDepth: 40 }] : [],
  };
}

/** The Neva front: granite. Everything that faces the Kronverk Strait and the ravelins: brick. */
function isGranite(e) {
  return e.mid[1] > -20 && (e.n[1] > 0.3 || (e.mid[1] > 60 && e.n[1] > -0.5));
}

/* ============================================================================================ build */

export function build(k, env) {
  const g = k.geo(env);
  const Q = palette(k);
  const plan = mainPlan(env, g.far);
  if (!plan) {
    g.mat(Q.granite);
    g.box({ w: 10, h: 12, d: 10 });
    return g;
  }

  /* ---------------------------------------------------------------------------- the main rampart */
  const R = rampart(g, {
    ...plan,
    faceMat: (e) => (isGranite(e) ? Q.granite : Q.brick),
    capMat: (e) => (isGranite(e) ? Q.granitePlain : Q.brick),
    stringMat: (e) => (isGranite(e) ? Q.granitePlain : Q.white),
    // the granite darkened by the river and the wet sand up to ≈ 0.6 m above the beach
    footY: 0.6,
    footMat: (e) => (isGranite(e) ? Q.graniteFoot : null),
    innerMat: Q.inner,
    topMat: Q.turf,
    gates: plan.gates.map((gt) => ({ ...gt, floorMat: Q.sett, passMat: gt.id === 'nevsky' ? Q.granitePlain : Q.vault })),
  });
  turrets(g, Q, R);
  boardwalk(g, Q, R);

  /* ---------------------------------------------------------------------------- the ravelins and the moat walls */
  for (const id of [IOANN, ALEX, BAT_S, BAT_N]) {
    const p = ravelinPlan(env, id, g.far);
    if (!p) continue;
    const granite = id === BAT_S;
    const RR = rampart(g, {
      ...p,
      faceMat: () => (granite ? Q.granite : Q.brick),
      capMat: () => (granite ? Q.granitePlain : Q.brick),
      stringMat: () => (granite ? Q.granitePlain : Q.white),
      innerMat: Q.brick,
      topMat: Q.turf,
      gates: p.gates.map((gt) => ({ ...gt, floorMat: Q.sett, passMat: Q.vault })),
    });
    for (const gt of RR.gates) if (gt.id === 'ioannovsky') ioannovskyGate(g, k, Q, gt, p.top);
  }

  /* ---------------------------------------------------------------------------- gates */
  for (const gt of R.gates) {
    if (gt.id === 'nevsky') {
      nevskyGate(g, k, Q, gt, R.tan);
      pier(g, Q, gt);
    } else if (gt.id === 'petrovsky') petrovskyGate(g, k, Q, gt, R.tan);
  }

  /* ---------------------------------------------------------------------------- the Naryshkin Bastion */
  flagTower(g, Q, env);
  if (g.near) {
    for (const s of gunSpots(R)) {
      g.push().at(s.x, WALK, s.z).rotY(s.deg);
      g.withLod('mid', () => fieldGun(g, { l: 2.5, mat: Q.gun, woodMat: Q.carriage }));
      g.pop();
    }
  }
  return g;
}

/**
 * The noon guns stand on the walk of the Naryshkin Bastion behind the parapet, muzzles over the Neva. The OSM
 * cannon nodes lie in the open gorge of the bastion (the yard, 11 m below the walk), so each is moved to the
 * nearest point of the parapet line and 3.2 m back from it onto the walk, turned to face out of the wall.
 */
function gunSpots(R) {
  const pin = R.pin, n = pin.length;
  const out = [];
  for (const [gx, gz] of GUNS) {
    let best = null;
    for (let i = 0; i < n; i++) {
      const a = pin[i], b = pin[(i + 1) % n];
      const dx = b[0] - a[0], dz = b[1] - a[1];
      const l2 = dx * dx + dz * dz;
      if (l2 < 1) continue;
      const t = Math.max(0.15, Math.min(0.85, ((gx - a[0]) * dx + (gz - a[1]) * dz) / l2));
      const px = a[0] + dx * t, pz = a[1] + dz * t;
      const d = Math.hypot(gx - px, gz - pz);
      if (!best || d < best.d) {
        const l = Math.sqrt(l2);
        best = { d, px, pz, nx: -dz / l, nz: dx / l };
      }
    }
    if (!best) continue;
    // the normal of the parapet line points out of the fortress (the rings are in kit order)
    out.push({ x: best.px - best.nx * 3.2, z: best.pz - best.nz * 3.2, deg: (Math.atan2(best.nx, best.nz) * 180) / Math.PI });
  }
  return out;
}

/* ============================================================================================ parts */

/** Round granite turrets at the salients of the Neva front. */
function turrets(g, Q, R) {
  const { outer, edges, topRing } = R;
  const byStart = new Map(edges.map((e) => [e.i, e]));
  const n = outer.length;
  for (let i = 0; i < n; i++) {
    const prev = edges.find((e) => (e.i + 1) % n === i), next = byStart.get(i);
    if (!prev || !next || !isGranite(prev) || !isGranite(next)) continue;
    if (turnAt(outer, i) < 50) continue;
    let bx = prev.n[0] + next.n[0], bz = prev.n[1] + next.n[1];
    const bl = Math.hypot(bx, bz) || 1;
    bx /= bl;
    bz /= bl;
    const p = topRing[i];
    g.mat(Q.granitePlain).flood(1);
    turret(g, { x: p[0] + bx * 0.35, z: p[1] + bz * 0.35, r: 1.1, y0: STRING - 0.4, y1: TOP, wall: 2.3, deg: (Math.atan2(bx, bz) * 180) / Math.PI, domeMat: Q.granitePlain, dark: Q.dark });
  }
}

/** The boardwalk of the "Nevskaya Panorama" along the parapet of the Naryshkin Bastion and the Neva Curtain. */
function boardwalk(g, Q, R) {
  if (g.far) return;
  const { pin, edges } = R;
  const inner = offsetRing(pin, -3.2);
  const n = pin.length;
  g.push().mat(Q.boards).flood(0);
  for (const e of edges) {
    if (!isGranite(e) || e.mid[0] < -85 || e.mid[0] > 150 || e.mid[1] < 100) continue;
    const a = pin[e.i], b = pin[(e.i + 1) % n], c = inner[(e.i + 1) % n], d = inner[e.i];
    const y = WALK + 0.08;
    g.face([[a[0], y, a[1]], [d[0], y, d[1]], [c[0], y, c[1]], [b[0], y, b[1]]]);
  }
  g.pop();
}

/**
 * The Nevsky Gate (N. Lvov, 1784–1787): a granite portico 12 m wide and 12 m high, two pairs of Tuscan columns
 * banded with rough blocks, entablature, a pediment with an anchor and crossed palm branches; flood marks under
 * the arch. Gate frame: x along the wall, z out of it from the foot line of the battered face.
 */
function nevskyGate(g, k, Q, gt, tan) {
  g.push().at(gt.x, 0, gt.z).rotY(gt.deg);
  const W = 12.4, Hb = 8.2, zf = 0.7, zb = -0.4 - tan * 12;
  // the backing wall with the arch, rusticated granite
  g.mat(Q.graniteRough).flood(1);
  const archW = gt.w + 0.3, archH = gt.h + 0.15;
  const hole = k.openingOutline({ x: 0, y: 0, w: archW, h: archH, head: 'round' }, g.seg(14, 7, 3));
  if (g.far) g.box({ w: W, h: Hb, d: zf - zb, y: 0, z: (zf + zb) / 2 });
  else g.extrude({ pts: [[-W / 2, 0], [W / 2, 0], [W / 2, Hb], [-W / 2, Hb]], holes: [hole], z0: zb, z1: zf });
  if (!g.far) {
    // archivolt and keystone
    g.mat(Q.granitePlain);
    g.arch({ w: archW, rise: archW / 2, thick: 0.55, depth: 0.12, y: archH - archW / 2, z: zf + 0.06, faces: 'fe' });
    g.box({ w: 0.7, h: 0.95, d: 0.3, y: archH - 0.2, z: zf + 0.1 });
    // impost bands
    for (const s of [-1, 1]) g.box({ w: 1.2, h: 0.3, d: 0.15, x: s * (archW / 2 + 0.6), y: archH - archW / 2 - 0.3, z: zf + 0.06 });
  }
  // pedestals and the banded columns
  const colH = 6.6, colD = 0.86, colY = 1.0, colZ = zf + 0.65;
  g.mat(Q.granitePlain);
  for (const x of [-5.25, -3.65, 3.65, 5.25]) {
    g.box({ w: 1.25, h: colY, d: 1.25, x, y: 0, z: colZ });
    if (!g.near) {
      g.box({ w: colD, h: colH, d: colD, x, y: colY, z: colZ });
      continue;
    }
    g.column({ order: 'tuscan', h: colH, d: colD, x, y: colY, z: colZ });
    // the bands: square rough blocks round the shaft
    g.push().mat(Q.graniteRough);
    for (let j = 0; j < 4; j++) g.box({ w: colD * 1.24, h: 0.5, d: colD * 1.24, x, y: colY + 0.95 + j * 1.35, z: colZ });
    g.pop();
  }
  // entablature over the whole front, broken forward over the column pairs
  const eY = colY + colH, eH = 1.3;
  g.mat(Q.granitePlain);
  if (g.far) g.box({ w: W + 0.4, h: eH, d: colZ + 0.6 - zb, y: eY, z: (colZ + 0.6 + zb) / 2 });
  else {
    g.box({ w: W, h: eH, d: colZ - zb, y: eY, z: (colZ + zb) / 2 });
    g.entablature({ w: W + 0.2, y: eY, h: eH, order: 'tuscan', z: colZ + 0.48, proj: 0.4, depth: 0 });
  }
  // the pediment and the attic block behind it
  const pY = eY + eH;
  g.mat(Q.granitePlain);
  const ped = g.pediment({ w: W + 0.4, rise: 2.4, y: pY, z: colZ + 0.45, depth: colZ + 0.45 - zb, roofMat: Q.granitePlain, tympanumMat: Q.granite });
  if (!g.far) tympanum(g, k, Q, pY, colZ + 0.36);
  // flood marks inside the passage (1824, 1924, 1777, 1955): small bronze plates on the right wall
  if (g.near) {
    g.push().mat(Q.bronze).flood(0);
    const water = -2.75;
    for (const [hgt, z] of [[4.21, -1.2], [3.8, -1.75], [3.21, -2.3], [2.93, -2.85]]) {
      g.box({ w: 0.04, h: 0.1, d: 0.5, x: gt.w / 2 - 0.03, y: water + hgt - 0.05, z });
      g.box({ w: 0.03, h: 0.02, d: 0.8, x: gt.w / 2 - 0.02, y: water + hgt - 0.01, z });
    }
    g.pop();
  }
  g.pop();
  return ped;
}

/** Anchor and two crossed palm branches in the tympanum (relief, `z` = the tympanum plane). */
function tympanum(g, k, Q, y, z) {
  g.push().mat(Q.graniteLight).flood(1);
  const cy = y + 0.95;
  // anchor: shank, stock, ring, crown arms
  g.box({ w: 0.14, h: 1.2, d: 0.1, y: cy - 0.55, z });
  g.box({ w: 0.8, h: 0.1, d: 0.12, y: cy + 0.42, z });
  g.push().at(0, cy + 0.72, z).rotX(90);
  g.torus({ R: 0.13, r: 0.035, segments: g.seg(10, 6, 4), tube: 4 });
  g.pop();
  const arm = [];
  const n = g.seg(8, 4, 3);
  for (let i = 0; i <= n; i++) {
    const a = Math.PI * (0.08 + (0.84 * i) / n);
    arm.push([-Math.cos(a) * 0.55, cy - 0.45 - Math.sin(a) * 0.32]);
  }
  for (let i = n; i >= 0; i--) {
    const a = Math.PI * (0.08 + (0.84 * i) / n);
    arm.push([-Math.cos(a) * 0.43, cy - 0.45 - Math.sin(a) * 0.22]);
  }
  g.extrude({ pts: arm, z0: z - 0.05, z1: z + 0.06 });
  // palm branches: a curved stem with leaf blades on each side
  for (const s of [-1, 1]) {
    g.push().at(s * 0.2, cy - 0.7, z).rotZ(s * -38);
    g.box({ w: 0.06, h: 1.8, d: 0.06, y: 0, x: s * 0.6 });
    if (g.near) {
      for (let j = 0; j < 7; j++) {
        for (const side of [-1, 1]) {
          g.push().at(s * 0.6, 0.25 + j * 0.22, 0).rotZ(side * 55);
          g.box({ w: 0.05, h: 0.34 - j * 0.025, d: 0.04, y: 0 });
          g.pop();
        }
      }
    }
    g.pop();
  }
  g.pop();
}

/** The Commandant's Pier in front of the Nevsky Gate: a granite causeway to the river with steps down both sides. */
function pier(g, Q, gt) {
  g.push().at(gt.x, 0, gt.z).rotY(gt.deg);
  const deck = 0.3, z0 = 2.2, z1 = 40, zl = 48, hw = 4.5, lw = 7.8, foot = -3.2;
  g.mat(Q.granite).flood(0.6);
  // the causeway body and the landing
  g.box({ w: hw * 2, h: deck - foot, d: z1 - z0, y: foot, z: (z0 + z1) / 2, open: 'b' });
  g.box({ w: lw * 2, h: deck - foot, d: zl - z1, y: foot, z: (z1 + zl) / 2, open: 'b' });
  if (!g.far) {
    g.mat(Q.sett).flood(0);
    g.box({ w: hw * 2 - 0.2, h: 0.02, d: z1 - z0, y: deck, z: (z0 + z1) / 2, open: 'b' });
    g.box({ w: lw * 2 - 0.2, h: 0.02, d: zl - z1 - 0.2, y: deck, z: (z1 + zl) / 2, open: 'b' });
    // parapets along the causeway and the river side of the landing
    g.mat(Q.granitePlain).flood(0.6);
    for (const s of [-1, 1]) g.box({ w: 0.5, h: 0.85, d: z1 - z0 - 1, x: s * (hw - 0.25), y: deck, z: (z0 + z1) / 2 - 0.5 });
    g.box({ w: lw * 2, h: 0.85, d: 0.5, y: deck, z: zl - 0.25 });
    // flights of steps from the landing down to the water on both sides
    const n = g.near ? 18 : 6, run = 6.84 / n;
    for (const s of [-1, 1]) {
      // climbing towards −z of the flight = towards the landing
      g.push().at(s * (lw + n * run), 0, z1 + 3.6).rotY(s * 90);
      g.mat(Q.granitePlain);
      g.stairs({ w: 6.4, n, rise: (deck + 2.9) / n, run, y: -2.9, z: 0, sides: true });
      g.pop();
    }
  }
  g.pop();
}

/**
 * The Petrovsky Gate (D. Trezzini, 1717): a Baroque triumphal arch 12 x 12 m in front of the east curtain. A
 * rusticated wall with one arched passage, paired pilasters, niches with Bellona and Minerva, the black lead
 * double-headed eagle over the arch, a tall attic with the relief of St Peter and Simon Magus between volutes,
 * a segmental pediment. Wall `#B5665A`, trim white.
 */
function petrovskyGate(g, k, Q, gt, tan) {
  g.push().at(gt.x, 0, gt.z).rotY(gt.deg);
  const W = 12.0, Hb = 8.1, zf = 0.9, zb = -0.4 - tan * 12;
  const archW = gt.w + 0.3, archH = gt.h + 0.15;
  g.flood(1);
  g.mat(Q.petrovsky);
  const hole = k.openingOutline({ x: 0, y: 0, w: archW, h: archH, head: 'round' }, g.seg(14, 7, 3));
  if (g.far) g.box({ w: W, h: Hb, d: zf - zb, y: 0, z: (zf + zb) / 2 });
  else g.extrude({ pts: [[-W / 2, 0], [W / 2, 0], [W / 2, Hb], [-W / 2, Hb]], holes: [hole], z0: zb, z1: zf });
  if (!g.far) {
    g.mat(Q.white);
    // plinth, archivolt, keystone, imposts
    g.box({ w: W + 0.2, h: 0.7, d: 0.2, y: 0, z: zf + 0.05, open: 'b' });
    g.arch({ w: archW, rise: archW / 2, thick: 0.45, depth: 0.12, y: archH - archW / 2, z: zf + 0.06, faces: 'fe' });
    g.box({ w: 0.6, h: 0.9, d: 0.28, y: archH - 0.25, z: zf + 0.1 });
    // paired pilasters
    if (g.near) for (const x of [-5.55, -3.05, 3.05, 5.55]) g.pilaster({ order: 'ionic', h: Hb - 0.7, w: 0.62, x, y: 0.7, z: zf, proj: 0.16 });
    // niches with Bellona (left) and Minerva (right)
    for (const s of [-1, 1]) {
      const x = s * 4.3;
      g.push().mat(Q.petrovskyPlain);
      g.niche({ w: 1.3, h: 3.3, depth: 0.55, x, y: 1.9, z: zf + 0.001 });
      g.pop();
      g.mat(Q.white);
      g.box({ w: 1.5, h: 0.18, d: 0.25, x, y: 1.72, z: zf + 0.05 });
      g.push().at(x, 1.9, zf - 0.25).mat(Q.statue);
      g.withLod(g.near ? 'mid' : 'far', () => g.figure({ h: 2.5, female: true, helmet: true, robe: 'long', pose: { base: 'stand', armR: s < 0 ? [-30, 10, 20] : [20, 5, 15] }, holdR: s < 0 ? 'sword' : 'spear' }));
      g.pop();
    }
  }
  // entablature
  g.mat(Q.white);
  if (g.far) g.box({ w: W + 0.4, h: 0.9, d: zf + 0.4 - zb, y: Hb, z: (zf + 0.4 + zb) / 2 });
  else g.entablature({ w: W + 0.3, y: Hb, h: 0.9, order: 'ionic', z: zf + 0.16, proj: 0.4, depth: 0 });
  // the attic with the relief between volutes, and the segmental pediment
  const aY = Hb + 0.9, aH = 2.6, aW = 7.4;
  g.mat(Q.petrovskyPlain);
  g.box({ w: aW, h: aH, d: zf - zb, y: aY, z: (zf + zb) / 2 });
  if (!g.far) {
    g.mat(Q.white);
    for (const s of [-1, 1]) {
      g.push().at(s * aW / 2, aY, 0);
      if (s < 0) g.mirrorX();
      volute(g, { w: 1.9, h: aH - 0.1, z0: zb + 0.2, z1: zf - 0.1, mat: Q.white });
      g.pop();
    }
    g.push().mat(Q.relief).flood(0.8);
    g.relief({ w: 5.4, h: 1.9, x: 0, y: aY + 0.35, z: zf, figures: 4, seed: 17, frame: 0.12, depth: 0.12 });
    g.pop();
  }
  g.mat(Q.white);
  g.box({ w: aW + 0.5, h: 0.4, d: zf - zb + 0.3, y: aY + aH, z: (zf + zb) / 2 + 0.05 });
  g.pediment({ w: aW + 0.5, type: 'segment', rise: 1.1, y: aY + aH + 0.4, z: zf + 0.1, depth: zf - zb, roofMat: Q.white, tympanumMat: Q.petrovskyPlain });
  // the eagle over the arch: black lead, gilt crowns
  g.push().at(0, archH + 0.1, zf + 0.35).mat(Q.lead).flood(0.9);
  if (g.far) g.box({ w: 2.2, h: 1.3, d: 0.2, y: 0 });
  else g.withLod(g.near ? 'mid' : 'far', () => g.eagle({ h: 1.6, heads: 2, crown: false, spread: 1.0 }));
  if (g.near) {
    g.mat(Q.gold);
    for (const s of [-1, 1]) g.ball({ r: 0.16, x: s * 0.32, y: 1.75, segments: 8, rings: 5 });
    g.ball({ r: 0.2, y: 2.05, segments: 8, rings: 5 });
  }
  g.pop();
  g.pop();
}

/** The Ioannovsky Gate (1740) in the east ravelin: an arch between paired pilasters, triangular pediment with the date. */
function ioannovskyGate(g, k, Q, gt, top) {
  g.push().at(gt.x, 0, gt.z).rotY(gt.deg);
  const W = 9.0, Hb = top - 0.6, zf = 0.7, zb = -0.6;
  const archW = gt.w + 0.3, archH = gt.h + 0.15;
  g.flood(1);
  g.mat(Q.ioannRustic);
  const hole = k.openingOutline({ x: 0, y: 0, w: archW, h: archH, head: 'round' }, g.seg(12, 6, 3));
  if (g.far) g.box({ w: W, h: Hb, d: zf - zb, y: 0, z: (zf + zb) / 2 });
  else g.extrude({ pts: [[-W / 2, 0], [W / 2, 0], [W / 2, Hb], [-W / 2, Hb]], holes: [hole], z0: zb, z1: zf });
  g.mat(Q.white);
  if (!g.far) {
    g.arch({ w: archW, rise: archW / 2, thick: 0.4, depth: 0.1, y: archH - archW / 2, z: zf + 0.05, faces: 'fe' });
    if (g.near) for (const x of [-4.05, -3.15, 3.15, 4.05]) g.pilaster({ order: 'tuscan', h: Hb, w: 0.55, x, y: 0, z: zf, proj: 0.14 });
    g.entablature({ w: W + 0.3, y: Hb, h: 0.8, order: 'tuscan', z: zf + 0.14, proj: 0.35, depth: 0 });
  } else g.box({ w: W + 0.3, h: 0.8, d: zf - zb + 0.3, y: Hb, z: (zf + zb) / 2 });
  g.mat(Q.ioann);
  g.box({ w: W, h: 0.8, d: zf - zb, y: Hb, z: (zf + zb) / 2 });
  g.mat(Q.white);
  g.pediment({ w: W + 0.4, rise: 1.6, y: Hb + 0.8, z: zf + 0.14, depth: zf - zb, roofMat: Q.white, tympanumMat: Q.ioann });
  if (g.near) {
    g.push().mat(Q.white);
    g.text({ text: '1740', x: 0, y: Hb + 1.05, z: zf + 0.12, h: 0.42, mat: Q.white });
    g.pop();
  }
  g.pop();
}

/** The Flag Tower (1731) on the Naryshkin Bastion: two round stone tiers and the flagstaff with the flag. */
function flagTower(g, Q, env) {
  const o = env.outline(FLAG);
  if (!o) return;
  let cx = 0, cz = 0;
  for (const p of o.ring) {
    cx += p[0];
    cz += p[1];
  }
  cx /= o.ring.length;
  cz /= o.ring.length;
  const seg = g.seg(24, 12, 8);
  const y0 = WALK;
  g.push().at(cx, 0, cz).flood(1);
  g.mat(Q.granitePlain);
  g.cyl({ r: 3.7, h: 2.8, y: y0, segments: seg });
  if (!g.far) g.lathe({ profile: [[3.7, y0 + 2.8], [3.95, y0 + 2.95], [3.95, y0 + 3.15], [2.5, y0 + 3.15]], segments: seg });
  g.cyl({ r: 2.45, h: 2.4, y: y0 + 3.15, segments: seg });
  if (!g.far) {
    g.lathe({ profile: [[2.45, y0 + 5.55], [2.7, y0 + 5.7], [2.7, y0 + 5.9], [0.2, y0 + 6.05]], segments: seg });
    // doors and small windows
    g.push().mat(Q.door);
    g.box({ w: 1.1, h: 2.0, d: 0.1, y: y0, z: 3.68 });
    g.pop();
    g.push().mat(Q.dark).flood(0);
    for (let i = 0; i < 4; i++) {
      g.push().rotY(45 + i * 90);
      g.box({ w: 0.5, h: 0.9, d: 0.06, y: y0 + 4.0, z: 2.44 });
      g.pop();
    }
    g.pop();
  } else g.cyl({ r: 2.7, h: 0.3, y: y0 + 5.55, segments: seg });
  // flagstaff and the flag
  const fy = y0 + 5.9, fh = 12;
  g.mat(Q.pole);
  g.cyl({ r: 0.12, r2: 0.07, h: fh, y: fy, segments: g.seg(8, 6, 4) });
  if (g.near) g.ball({ r: 0.16, y: fy + fh + 0.1, segments: 8, rings: 5 });
  const fw = 3.6, bh = 0.8;
  for (const [m, j] of [[Q.flagW, 0], [Q.flagB, 1], [Q.flagR, 2]]) {
    g.mat(m);
    g.box({ w: 0.04, h: bh, d: fw, y: fy + fh - 0.3 - (j + 1) * bh, z: -fw / 2 - 0.12 });
  }
  g.pop();
}

/* ============================================================================================ collision */

export function collision(c, env) {
  const p = mainPlan(env, false);
  if (!p) return;
  const plan = planRampart(p);
  rampartSolids(c, plan);
  for (const id of [IOANN, ALEX, BAT_S, BAT_N]) {
    const rp = ravelinPlan(env, id, false);
    if (rp) rampartSolids(c, planRampart(rp));
  }
  for (const gt of plan.gates) {
    if (gt.id !== 'nevsky') continue;
    // the pier deck and its parapets, in the gate frame
    const P = (x, z) => [gt.x + gt.e.d[0] * x + gt.e.n[0] * z, gt.z + gt.e.d[1] * x + gt.e.n[1] * z];
    const deg = gt.deg;
    const mid = P(0, 21.1), land = P(0, 44);
    c.box({ x: mid[0], z: mid[1], w: 9, d: 37.8, deg, y0: -3.2, y1: 0.3 });
    c.box({ x: land[0], z: land[1], w: 15.6, d: 8, deg, y0: -3.2, y1: 0.3 });
    for (const s of [-1, 1]) {
      const q = P(s * 4.25, 20.6);
      c.box({ x: q[0], z: q[1], w: 0.5, d: 36.8, deg, y0: 0.3, y1: 1.15 });
      // columns of the portico
      for (const x of [3.65, 5.25]) {
        const cpos = P(s * x, 1.35 - 0.03 * 12 + 0.36);
        c.cylinder({ x: cpos[0], z: cpos[1], r: 0.6, n: 8, y0: 0, y1: 7.6 });
      }
    }
  }
  // the Flag Tower
  const f = env.outline(FLAG);
  if (f) {
    let cx = 0, cz = 0;
    for (const q of f.ring) {
      cx += q[0];
      cz += q[1];
    }
    c.cylinder({ x: cx / f.ring.length, z: cz / f.ring.length, r: 3.7, n: 12, y0: WALK, y1: WALK + 5.9 });
  }
}

