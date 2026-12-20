/**
 * Аничков дворец (M. Zemtsov, G. Dmitriev, F. B. Rastrelli, 1741–1754; rebuilt in the classical manner by
 * I. Starov, 1778) with the two garden pavilions of Carlo Rossi (1817–1818). Dossier: docs/style/landmarks.md
 * §4.3 (row `anichkov-palace`, P3): the palace stands side-on to Nevsky, its main front faced the Fontanka;
 * three storeys, plain, wall `#ECDCA8`; two small Rossi pavilions with statues of warriors in niches.
 *
 * What is built [E unless marked]: the palace on its OSM outline (20.2 m to the top of the roof, roof 3.8 m,
 * wall `#ECDCA8` [S:O]): a rusticated ground floor 5.0 m, piano nobile 5.8 m, upper storey 4.4 m, entablature
 * 1.2 m, low hipped roof. The Fontanka front (east, the old main front: two end wings and a central risalit
 * round a cour d'honneur, all in the outline) has six Corinthian pilasters and a triangular pediment on the
 * risalit; the Nevsky end (north) has its three middle bays under a pediment on four pilasters. White
 * window surrounds; segmental pediments over the piano nobile windows of the two show fronts.
 *
 * The Rossi pavilions stand where OSM has them: at the west edge of the garden, facing Ostrovsky Square, one
 * at each end of the garden railing (the dossier says "along Nevsky"; the outlines put them on the square
 * side). Each is a one-storey yellow block with a rounded apse towards the garden. Their square front [E]: a
 * round-headed central window between two niches with dark cast-iron warriors in helmets with spear and
 * shield, a frieze under the cornice, a solid attic. No inscription: none is verified.
 *
 * Local frame: origin = the middle of the palace's box, facing 104 (+z = east, towards the Fontanka; +x =
 * north, towards Nevsky).
 */
import { nicheFront } from '../../../world/landmark/ext/nevsky/common.js';

export const meta = {
  id: 'anichkov-palace',
  name: 'Аничков дворец',
  replaces: [-3798383, -6754928, -6754929],
  at: { e: 1341.3, n: -672.2 },
  facing: 104,
  ground: 'curb',
  radius: 130,
  height: 21,
  flood: { color: '#FFE6C4', strength: 0.8 },
  studio: { detail: [0, 9, 30, 36, 20, 6] },
};

const PALACE = -3798383;
const PAVILIONS = [-6754928, -6754929];
const LEVEL = { ground: 5.0, nobile: 5.8, upper: 4.4, cornice: 1.2, roof: 2.8 };
const WALL = LEVEL.ground + LEVEL.nobile + LEVEL.upper;
const EAVE = WALL + LEVEL.cornice;

function materials(k) {
  const K = k.KIND;
  return {
    wall: k.mat(K.plaster, '#ECDCA8'),
    rustic: k.mat(K.plaster, '#E6D49C', { pattern: k.PATTERN.rustic, param: 42 }),
    trim: k.mat(K.plaster, '#F3EFE4'),
    plinth: k.mat(K.stone, '#8C8780'),
    roof: k.mat(K.roof, '#6E7478', { pattern: k.PATTERN.seams, param: 55 }),
    pavWall: k.mat(K.plaster, '#E8CC78'),
    pavRustic: k.mat(K.plaster, '#E2C46E', { pattern: k.PATTERN.rustic, param: 36 }),
    iron: k.mat(K.iron, '#2C2E2D'),
    door: k.mat(K.wood, '#4A3A2C'),
  };
}

/** Index of the ring edge whose middle is closest to `[x, z]` (and at least `minLen` long). */
function edgeNear(ring, x, z, minLen = 0) {
  let best = -1, bd = Infinity;
  for (let i = 0; i < ring.length; i++) {
    const a = ring[i], b = ring[(i + 1) % ring.length];
    if (Math.hypot(b[0] - a[0], b[1] - a[1]) < minLen) continue;
    const d = Math.hypot((a[0] + b[0]) / 2 - x, (a[1] + b[1]) / 2 - z);
    if (d < bd) { bd = d; best = i; }
  }
  return best;
}

function palace(g, k, M, o) {
  const ring = o.ring;
  const RIS = edgeNear(ring, 0, 18.6, 15); // the central risalit of the Fontanka front
  const NEV = edgeNear(ring, 42.6, 0, 40); // the Nevsky end
  const show = (seg) => seg === RIS || seg === NEV;
  const midBays = (seg, bays) => {
    const c = (bays - 1) / 2;
    return (j) => Math.abs(j - c) <= (seg === RIS ? 1.5 : 0.5);
  };
  const W = {
    ground: { w: 1.4, h: 2.3, sill: 1.3, head: 'segment', rise: 0.2, bars: [2, 3], lit: 0.35, keystone: true },
    nobile: { w: 1.6, h: 3.2, sill: 0.95, bars: [2, 4], lit: 0.4, surround: { type: 'eared', w: 0.2 }, apron: { h: 0.45 } },
    upper: { w: 1.5, h: 2.3, sill: 0.9, bars: [2, 3], lit: 0.35, surround: { type: 'band', w: 0.16 } },
  };
  const f = g.facade({
    path: ring,
    closed: true,
    y: 0,
    bay: 4.0,
    margin: 1.4,
    plinth: { h: 0.6, proj: 0.08, mat: M.plinth },
    segments: { [RIS]: { bays: 5, margin: 1.0 }, [NEV]: { bays: 9, margin: 1.6 } },
    storeys: [
      { h: LEVEL.ground - 0.6, mat: M.rustic, window: W.ground, belt: { h: 0.4, proj: 0.14 } },
      { h: LEVEL.nobile, mat: M.wall, window: W.nobile, belt: { h: 0.22, proj: 0.08 } },
      { h: LEVEL.upper, mat: M.wall, window: W.upper },
    ],
    trimMat: M.trim,
    orders: [
      {
        order: 'corinthian', from: 1, to: 2, type: 'pilaster', d: 0.62,
        where: (j, bays, seg) => (seg === RIS ? true : seg === NEV ? Math.abs(j - bays / 2) <= 1.5 : false),
      },
    ],
    cornice: { h: LEVEL.cornice, proj: 0.8, entablature: true, dentils: true },
    each: ({ seg, bay, bays, storey }) => {
      if (!show(seg)) return undefined;
      const mid = midBays(seg, bays)(bay);
      if (storey === 0 && bay === (bays - 1) / 2) return { door: { w: 2.4, h: 3.6, head: 'round', leaves: 2, mat: M.door, panels: [1, 3], keystone: true } };
      if (storey === 1) return { ...W.nobile, pediment: mid ? { type: 'triangle', h: 0.5, proj: 0.16 } : { type: 'segment', h: 0.3, proj: 0.14 } };
      return undefined;
    },
  });
  // pediments over the two show fronts
  for (const si of [RIS, NEV]) {
    const s = f.segments[si];
    if (!s || !s.bays) continue;
    const span = si === RIS ? s.len - 0.6 : s.bw * 3 + 1.4;
    s.frame(() => {
      g.mat(M.trim);
      g.pediment({ w: span, rise: span * 0.2, x: s.len / 2, y: EAVE, z: 0.05, depth: 1.0, roofMat: M.roof });
    });
  }
  // roof
  g.mat(M.roof);
  g.roof({ path: ring, y: EAVE, h: LEVEL.roof, run: 5.2, inset: -0.4 });
  // chimneys on the ridge line
  if (!g.far) {
    g.mat(M.wall);
    for (const [x, z] of [[-20, -4], [-6, -4], [8, -4], [22, -4], [36, 0], [-36, 4]]) g.box({ w: 1.0, h: 1.8, d: 1.6, x, y: EAVE + LEVEL.roof - 0.6, z });
  }
}

/** A cast-iron warrior of the pavilions: helmet, cloak, spear in the right hand, shield on the left arm. */
function warrior(g, k, M, x, y, z, flip) {
  g.push().at(x, y, z);
  g.mat(M.iron).flood(0.9);
  if (flip) g.mirrorX();
  const draw = () => g.figure({ h: 2.1, pose: { base: 'contrapposto', armR: [25, 10, 30], armL: [30, 25, 70] }, robe: 'short', cloak: true, helmet: true, holdR: 'spear', holdL: 'shield', plinth: 0.2 });
  if (g.near) draw();
  else if (g.mid) g.withLod('far', draw);
  g.pop();
}

function pavilion(g, k, M, o) {
  const ring = o.ring;
  // the square front: the longest edge facing ~283
  let fi = 0;
  for (let i = 0; i < o.edges.length; i++) if (o.edges[i].len > o.edges[fi].len) fi = i;
  const front = o.edges[fi];
  const FI = edgeNear(ring, front.mid[0], front.mid[1], front.len - 0.1);
  const H = 6.4;
  const f = g.facade({
    path: ring,
    closed: true,
    y: 0,
    bay: 3.6,
    margin: 0.8,
    plinth: { h: 0.5, proj: 0.08, mat: M.plinth },
    segments: { [FI]: { bays: 5, margin: 1.2 } },
    storeys: [{ h: H - 0.5, mat: M.pavWall, window: { w: 1.4, h: 2.8, sill: 1.1, head: 'round', bars: [2, 3], lit: 0.25, surround: { type: 'band', w: 0.16 }, keystone: true } }],
    trimMat: M.trim,
    cornice: { h: 0.9, proj: 0.55, entablature: true, dentils: true },
    parapet: { type: 'solid', h: 1.1 },
    each: ({ seg, bay }) => {
      if (seg !== FI) return undefined;
      if (bay === 2) return { w: 2.3, h: 3.6, sill: 0.7, head: 'round', bars: [3, 4], lit: 0.25, surround: { type: 'architrave', w: 0.22 }, keystone: true };
      return null;
    },
  });
  const s = f.segments[FI];
  if (s && s.bays) {
    s.frame(() => {
      // rusticated piers framing the middle, two niches with the warriors
      for (const b of [0, 4]) {
        g.mat(M.pavRustic);
        const floor = nicheFront(g, k, { x: s.centres[b], y: 0.5, sw: 2.6, sh: H - 0.6, proj: 0.5, nw: 1.5, nh: 3.5, ny: 0.9, depth: 0.6 });
        warrior(g, k, M, floor[0], floor[1], floor[2], b === 4);
      }
      // a frieze band of trophies (shields and crossed spears) between the niches, under the cornice
      if (g.near) {
        g.mat(M.trim);
        for (let i = 0; i < 7; i++) {
          const x = s.centres[1] - 1.6 + (i * (s.centres[3] - s.centres[1] + 3.2)) / 6;
          g.push().at(x, H - 0.55, 0.06);
          g.cyl({ r: 0.22, h: 0.06, segments: g.seg(10, 6) });
          g.pop();
          g.push().at(x, H - 0.55, 0.12).rotZ(35);
          g.box({ w: 0.05, h: 0.9, d: 0.04, y: -0.45 });
          g.pop();
          g.push().at(x, H - 0.55, 0.12).rotZ(-35);
          g.box({ w: 0.05, h: 0.9, d: 0.04, y: -0.45 });
          g.pop();
        }
      }
    });
  }
  g.mat(M.roof);
  g.roof({ path: ring, y: H + 0.9 + 0.6, h: 1.4, run: 3.0, inset: 0.5 });
}

export function build(k, env) {
  const g = k.geo(env);
  const M = materials(k);
  const o = env.outline(PALACE);
  if (o) palace(g, k, M, o);
  for (const id of PAVILIONS) {
    const p = env.outline(id);
    if (p) pavilion(g, k, M, p);
  }
  return g;
}
