/**
 * Мост Ломоносова (Lomonosov Bridge over the Fontanka, 1785–1787): the four granite tower-pavilions and the iron
 * chains between them. Dossier: docs/style/landmarks.md §4.5, docs/style/street.md §8.2, §8.3 (`B-TOWER`).
 *
 * The bridge itself (three spans, the stone side arches and the steel middle span, the piers, the footways, the
 * `R-FON` railing, the round obelisks at the corners) is the bridges layer's: its type table marks the bridge
 * `pavilion: true` but draws no pavilions. The OSM outline of the deck has the four platforms the pavilions stand
 * on: trapezoids 2.2 m proud of each side, two per side, the two sides 5 m apart along the axis because the
 * piers follow the river, which the bridge crosses at a skew. The layer draws the deck and its railing round
 * them, so this model puts a pavilion on each platform, its outer piers on the line of the railing (which then
 * runs between them, as in life) and its inner piers on the footway; a granite pier head under each platform,
 * down into the water (the layer sets its own piers by a nominal span scheme, square to the axis, so they do not
 * meet the platforms); and the chains sagging between the two pavilions of each side over the middle span.
 * It replaces no OSM building.
 *
 * Positions come from the bake (bridge «мост Ломоносова», tile 4,−5: the axis, the deck profile, the outline of the
 * platforms); tests/south-west-bridges.test.js fails when they move.
 *
 * Local frame: origin on the axis at roadway level 0 (ground 'road', so local y = world y); facing = the azimuth of
 * the north-east side, so local +z points across the bridge to its north-east footway and +x along the axis to
 * the west end, Lomonosov Square.
 */
import { frameOf, toLocal } from '../../../world/landmark/frame.js';
import { pavilion, PAVILION, CHAIN_AT } from '../../../world/landmark/ext/south-west/tower-bridge.js';
import { chain, chainPath } from '../../../world/landmark/ext/south-west/chain-bridge.js';

/**
 * The bridge as the bake and the bridges layer have it: axis start and unit direction (planar), its length, the
 * hump of the deck (`deckProfile`: curb + rise · smoothstep(0, ramp, min(t, 1 − t))), the half-widths to the left
 * (north-east) and the right, and the platforms of the deck outline as `[s, d]` points (station along the axis,
 * signed distance to its left): where each leaves the deck edge, the two ends of its outer edge, where it returns.
 */
export const BRIDGE = Object.freeze({
  name: 'мост Ломоносова',
  a: [1090.21, -1159.47],
  u: [0.82114, -0.57074],
  L: 55.89,
  rise: 1.29,
  ramp: 0.5,
  hw: [7.162, 7.764],
  platforms: [
    [[15.09, 6.74], [16.84, 8.97], [20.1, 8.96], [21.32, 6.84]],
    [[29.94, 7.0], [31.96, 9.0], [35.03, 9.02], [36.62, 7.11]],
    [[8.96, -7.65], [10.23, -9.89], [14.25, -9.75], [16.27, -7.6]],
    [[24.21, -7.64], [25.57, -10.05], [29.49, -9.77], [31.06, -7.7]],
  ],
});

const CURB = 0.15;
/** Left (north-east) normal of the axis, planar. */
const NL = [-BRIDGE.u[1], BRIDGE.u[0]];
const smooth = (x) => (x <= 0 ? 0 : x >= 1 ? 1 : x * x * (3 - 2 * x));
/** Deck surface height at station `s` (metres along the axis). */
export function deckAt(s) {
  const t = s / BRIDGE.L;
  return CURB + BRIDGE.rise * smooth(Math.min(t, 1 - t) / BRIDGE.ramp);
}
/** Planar point at station `s`, `d` metres to the left of the axis. */
function at(s, d) {
  return [BRIDGE.a[0] + BRIDGE.u[0] * s + NL[0] * d, BRIDGE.a[1] + BRIDGE.u[1] * s + NL[1] * d];
}
/** Inset of the layer's railing from the edge of the deck outline (`R-FON` post 0.45: half of it + 0.03). */
const RAIL_IN = 0.255;
/** The pavilion stands this far in from the outer edge of its platform: the railing runs through its outer piers. */
const BACK = RAIL_IN + PAVILION.w / 2 - PAVILION.pier / 2;

/**
 * The four pavilions in `[s, d]`: middle, outward unit normal `o` of the platform's outer edge, side (+1 north-east),
 * deck height under the middle.
 */
export const PAVILIONS = Object.freeze(
  BRIDGE.platforms.map((pl) => {
    const [p, q] = [pl[1], pl[2]];
    const len = Math.hypot(q[0] - p[0], q[1] - p[1]);
    const e = [(q[0] - p[0]) / len, (q[1] - p[1]) / len];
    const side = Math.sign(p[1]);
    let o = [-e[1], e[0]];
    if (Math.sign(o[1]) !== side) o = [-o[0], -o[1]];
    const s = (p[0] + q[0]) / 2 - o[0] * BACK, d = (p[1] + q[1]) / 2 - o[1] * BACK;
    return { s, d, o, side, len, y: deckAt(s) };
  }),
);

const S0 = PAVILIONS.reduce((a, p) => a + p.s, 0) / PAVILIONS.length;
const MID = at(S0, 0);
const FACING = (Math.atan2(NL[0], NL[1]) * 180) / Math.PI;
const F = frameOf({ at: { e: MID[0], n: MID[1] }, facing: FACING });
/** Model-frame `[x, z]` of a point `[s, d]` of the bridge. */
const local = (s, d) => toLocal(F, ...at(s, d));

/** Each pavilion in the model frame: middle `x, z`, deck `y`, `ry` = rotY that turns its +z outwards. */
const LOCAL = PAVILIONS.map((p) => {
  const [x, z] = local(p.s, p.d);
  const [x1, z1] = local(p.s + p.o[0], p.d + p.o[1]);
  return { x, z, y: p.y, side: p.side, ry: (Math.atan2(x1 - x, z1 - z) * 180) / Math.PI };
});

export const meta = {
  id: 'lomonosov-bridge',
  name: 'Мост Ломоносова',
  replaces: [],
  at: { e: MID[0], n: MID[1] },
  facing: FACING,
  ground: 'road',
  radius: 21,
  height: 7,
  clear: LOCAL.map((p) => ({ x: p.x, z: p.z, r: 2.1, props: true })),
  flood: { color: '#FFE2BC', strength: 0.32 }, // low: the pale granite pavilions glow white at night above this
  studio: { detail: [LOCAL[0].x, 3, LOCAL[0].z, 10, 30, 8] },
};

function materials(k) {
  return {
    granite: k.M.granitePink,
    rustic: k.M.granitePinkBlocks,
    gold: k.M.gold,
    chain: k.mat(k.KIND.iron, '#232526'),
  };
}

/** A point given in a pavilion's own frame, in the model frame. */
function onPavilion(p, lx, ly, lz) {
  const r = (p.ry * Math.PI) / 180, c = Math.cos(r), s = Math.sin(r);
  return [p.x + lx * c + lz * s, p.y + ly, p.z - lx * s + lz * c];
}

/**
 * The granite head of the pier under a platform: its outline (pulled 6 cm inside the layer's deck edges, so that
 * the faces never meet theirs) carried down from under the deck slab into the river.
 */
function pierHead(g, pl, waterLevel) {
  const side = Math.sign(pl[1][1]);
  const pts = [[pl[3][0], pl[3][1] - side * 0.7], [pl[0][0], pl[0][1] - side * 0.7], ...pl];
  const c = pts.reduce((a, p) => [a[0] + p[0] / pts.length, a[1] + p[1] / pts.length], [0, 0]);
  const ring = pts.map((p) => {
    const dx = p[0] - c[0], dd = p[1] - c[1], l = Math.hypot(dx, dd) || 1;
    return local(p[0] - (dx / l) * 0.06, p[1] - (dd / l) * 0.06);
  });
  const s0 = (pl[0][0] + pl[3][0]) / 2;
  const y0 = waterLevel - 1.2, y1 = deckAt(s0) - 0.4;
  for (let i = 0; i < ring.length; i++) {
    const a = ring[i], b = ring[(i + 1) % ring.length];
    // outward = away from the middle of the outline
    const [mx, mz] = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
    const [cx, cz] = local(c[0], c[1]);
    const nx = b[1] - a[1], nz = -(b[0] - a[0]);
    const out = nx * (mx - cx) + nz * (mz - cz) > 0;
    const [p, q] = out ? [a, b] : [b, a];
    g.quad([p[0], y0, p[1]], [q[0], y0, q[1]], [q[0], y1, q[1]], [p[0], y1, p[1]]);
  }
}

export function build(k, env) {
  const g = k.geo(env);
  const M = materials(k);
  const wl = Number.isFinite(env.waterLevel) ? env.waterLevel : -2.6;
  for (const p of LOCAL) {
    g.push().at(p.x, p.y, p.z).rotY(p.ry);
    pavilion(g, M);
    if (env.studio) {
      // a slab of the platform and the footway to stand on in the studio
      g.mat(M.granite);
      g.box({ w: 5, d: 4.4, h: 0.3, y: -0.3, z: -0.6, open: 'b' });
    }
    g.pop();
  }
  if (!env.studio) {
    // the floodlight stands on the pavilions: down at the water the piers stay dark
    g.mat(M.rustic).flood(0);
    for (const pl of BRIDGE.platforms) pierHead(g, pl, wl);
  }
  // the chains: from the faces of the two pavilions of each side that look at each other, on the line of the outer
  // piers (over the railing), sagging over the middle span to about 1.8 m above the hump of the deck
  if (!g.far) {
    g.mat(M.chain);
    const half = PAVILION.w / 2;
    for (const side of [1, -1]) {
      const [p, q] = LOCAL.filter((l) => l.side === side).sort((a, b) => a.x - b.x);
      // the pavilion's +x runs along the bridge; which end faces the other pavilion depends on its turn
      const toward = (from, to) => {
        const a = onPavilion(from, 1, 0, 0);
        return Math.sign((a[0] - from.x) * (to.x - from.x) + (a[2] - from.z) * (to.z - from.z));
      };
      const lat = half - CHAIN_AT.inset;
      const A = onPavilion(p, toward(p, q) * (half - 0.05), CHAIN_AT.y, lat);
      const B = onPavilion(q, toward(q, p) * (half - 0.05), CHAIN_AT.y, lat);
      const sag = (A[1] + B[1]) / 2 - (deckAt(BRIDGE.L / 2) + 1.8);
      chain(g, chainPath(A, B, [0, 0], sag, g.seg(28, 12)), { link: 0.42, wire: 0.04 });
    }
  }
  return g;
}

export function collision(c) {
  const half = PAVILION.w / 2, pw = PAVILION.pier;
  for (const p of LOCAL) {
    for (const sx of [-1, 1]) {
      for (const sz of [-1, 1]) {
        const [x, , z] = onPavilion(p, sx * (half - pw / 2), 0, sz * (half - pw / 2));
        c.box({ x, z, w: pw + 0.1, d: pw + 0.1, deg: p.ry, y0: p.y - 0.4, y1: p.y + PAVILION.pierH });
      }
    }
    // the entablature and the dome: a roof to land on when flying, high enough to walk under
    c.box({ x: p.x, z: p.z, w: PAVILION.w + 0.3, d: PAVILION.w + 0.3, deg: p.ry, y0: p.y + PAVILION.pierH, y1: p.y + PAVILION.pierH + PAVILION.ent + PAVILION.ring + PAVILION.dome * 0.7 });
  }
}
