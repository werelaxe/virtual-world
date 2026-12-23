/**
 * Египетский мост: the four cast-iron sphinxes, the obelisk lamps and the granite wings of the bridge over the Fontanka.
 * Sculpture of 1826 by P. Sokolov from the chain bridge that fell in 1905; the bridge of today is of 1954–1955. Dossier:
 * docs/style/landmarks.md §4.5, docs/style/street.md §8.3.
 *
 * The bridges layer draws the deck, the steel span and the railing with Egyptian motifs; this model draws the four corners and
 * replaces no OSM building. Their plan was measured on a photograph of Wikimedia Commons (the sphinx before its obelisk): its
 * camera was fitted to the figure, whose plate gives the scale; then the heading of the sphinx, the obelisks and the horizon were
 * fitted to 16 more points, 0.2 to 3 pixels off. The place of the figure was held near its OSM node «Сфинкс» (it moved 0.2 m). It
 * looks straight away from the river, square to the bank (335.2°; the bank runs 65°), and the obelisks came out within 1.3 m of the
 * notches in the OSM outline of the bridge, 7.3 m of iron each. So: an obelisk on a granite pier at the end of the iron railing, where
 * the steel span meets its abutment; from there a parapet of granite blocks swings out along the edge of the abutment to the bank; and
 * at its end, its back to the water, the sphinx. The points of `CORNERS` are the baked outline of the deck
 * (tests/south-west-bridges.test.js). The two corners of the south bank mirror those of the north through the middle of the bridge.
 * (Until wave 4 the sphinxes lay on corner posts that the bridges layer sets by a rule, 7 to 20 m from the nodes, two of them on the
 * carriageway. Those posts are gone: `embankments/rules.js`.)
 *
 * Look: cast iron (street.md gives black `#1C1E1F` [E−]; photographs show a dull grey-green: `#545E5A`, which the
 * patina kind turns to the measured colour, matte) with
 * gilded head-dresses. The sphinx is carved offline (scripts/beasts/sphinx.js, recipe `egyptian-bridge`; landmark/sculpt.js)
 * in two parts, the iron and the gold. Its shape was measured on five photographs at once, one of this bridge and four of the
 * twin pair on the Malaya Nevka (malaya-nevka-sphinxes.js): five cameras and 17 points were fitted together, 2.3 to 4.6
 * pixels off, and the edges of the hood seen from two sides then met within a millimetre. The iron plate, taken as 2.9 m
 * long, gives the scale: 2.75 m from the rump to the toes. A lion's body with the forelegs stretched and the tail tucked
 * under the rump, a round shoulder with the half-moon of the blade behind it, the breast and the calm full face of a
 * woman, her nose in one line with the forehead. The hood is one stiff cloth, half as wide again as the head: from a point
 * at the back of the skull two flaps part over a tongue that runs out between the shoulder blades and ends in a cut edge;
 * the flaps hang to the shoulders. Gilded are the border of the diadem, its buds and drops, the row of shells over it that
 * grows into the plume (its tip bends back), and the lappets with 31 bars each, from beside the diadem down the front edge
 * of the hood to the breast. All four are casts of one model.
 * Without the baked files the sphinx of the beast kit (`kit/beast/sphinx.js`, style `'empire'`) stands in. (The hexagonal lanterns the
 * sphinxes of 1826 carried on their heads were not put back in 1955: today they hang on the obelisks.)
 *
 * The obelisks (two photographs): a needle of green iron, 6.3 m from foot to shoulder, each face framed by ribs into tall plain panels
 * and four square ones, a dull gilt rosette in each square; a wide moulded foot; near the top a scrolled bracket towards the roadway
 * with a hexagonal lantern. All four are alike.
 *
 * The wings: blocks of the same coarse granite, 1.2 m high over the deck (they stand round the iron railing that the bridges layer
 * runs along parts of that edge), open joints, a cornice, and under it the wall of the abutment down into the water.
 *
 * Local frame: origin = a point near the middle of the bridge (planar −1032, −2462) on the roadway level (ground 'road', local y =
 * world y), facing 90: +z = east, +x = north. Points of the plan are written `[e, n]`, metres from there.
 */
import { bridgeDeckHeight } from '../../../core/geo.js';
import { sphinx } from '../../../world/landmark/ext/south-west/beasts.js';
import { drawSculpt, sculptFiles } from '../../../world/landmark/sculpt.js';
import { ownLight } from '../../../world/landmark/kit/beast/light.js';
import ironFar from './beasts/egyptian-bridge.far.js';
import goldFar from './beasts/egyptian-bridge-gold.far.js';

const RAD = Math.PI / 180;
/** The deck of the bake (docs/data-format.md, BridgePiece), its axis from the origin of the model. */
export const DECK = Object.freeze({ ax: [-7.71, 30.64, -7.1, 22.93, -5.2, -11.42, -4.46, -24.14, -3.83, -34.91], L: 65.66, rise: 1.43, ramp: 0.5 });
const CURB = 0.15;
/** Height of the deck at a point of the plan. */
export const deckAt = (e, n) => bridgeDeckHeight(DECK, e, n, CURB);

/**
 * The four corners: the pier of the obelisk (middle, width across the bridge, depth along it, height over the deck), the edge of the
 * abutment from the pier to the outer corner of the sphinx's pedestal, on which side of that line the river lies, where the sphinx looks,
 * the top of its pedestal (world y; the deck of the two higher corners lies half a metre above the pavement, as in the photograph), and `back`,
 * the length from that corner to the bank.
 */
export const CORNERS = Object.freeze([
  { id: 'ne', pier: { e: 12.65, n: 28.35, w: 1.5, d: 1.7, h: 1.8 }, river: 1, look: 335, top: 1.3, back: 1.95,
    edge: [[13.17, 28.16], [13.31, 31.83], [13.99, 35.77], [16.31, 38.9], [19.6, 41.05]] },
  { id: 'nw', pier: { e: -15.15, n: 15.3, w: 1.9, d: 1.55, h: 1.35 }, river: -1, look: 335, top: 1.71, back: 2.05,
    edge: [[-15.97, 14.51], [-16.18, 17.05], [-17.1, 18.88], [-17.98, 19.91], [-19.28, 20.7], [-21.96, 21.16], [-25.04, 20.28]] },
  { id: 'sw', pier: { e: -12.35, n: -27.1, w: 1.9, d: 1.6, h: 1.8 }, river: 1, look: 155, top: 1.3, back: 1.95,
    edge: [[-13.02, -26.85], [-12.77, -31.01], [-13.07, -32.71], [-13.57, -34.25], [-14.57, -36.07], [-16.03, -37.85], [-19.45, -40.24]] },
  { id: 'se', pier: { e: 15.95, n: -16.65, w: 1.5, d: 1.5, h: 1.35 }, river: -1, look: 155, top: 1.9, back: 2.3,
    edge: [[16.23, -15.95], [17.19, -18.48], [18.54, -20.19], [20.63, -20.81], [25.3, -19.68]] },
]);
/** Azimuth of the bridge (from the south to the north bank). */
const AXIS = -4;
/** The pedestal of a sphinx: its stones and joints, and how far it goes into the ground. */
const PED = { along: 3.0, across: 1.3, block: 1.15, stones: [0.96, 1.02, 1.07], joint: 0.012, sink: 0.1 };
/** Length of the sphinx that stands in when the baked files are missing (`ext/south-west/beasts.js`). */
const L = 2.75;
/** The iron plate under a sphinx (its proportions from the photograph). */
const PLATE = { w: 1.1, d: 2.9, h: 0.06 };
/** Planar offsets of the OSM `artwork=sculpture` nodes «Сфинкс», in the order of `CORNERS`. */
export const OSM_STATUES = Object.freeze([[18.6, 41.71], [-24.86, 21.42], [-18.77, -41.04], [25.26, -21.09]]);
/** The parapet of a wing: out over the edge, thickness, height over the deck (the posts of the railing in it are 1.2 m), a stone, the joint. */
const WING = { out: 0.03, thick: 0.58, h: 1.22, stone: 1.35, joint: 0.014, foot: -3.7, wet: -2.3 };

/**
 * The obelisk [E, measured]: foot (height, width), needle (width at foot and shoulder, height), point; the frames are ribs `rib` wide that
 * stand `up` proud of the panels, at the heights `bars` over the foot of the needle; `ros` the rosettes [height, radius].
 */
const OB = {
  foot: 0.4, footW: 1.11, w0: 0.76, w1: 0.457, shaft: 6.3, tip: 0.6, rib: 0.065, up: 0.032,
  bars: [0.03, 1.08, 1.56, 2.69, 3.08, 4.1, 4.41, 5.27, 5.58, 6.27], ros: [[1.32, 0.185], [2.885, 0.17], [4.255, 0.14], [5.425, 0.125]],
};
/** Height of an obelisk over its pier. */
export const OB_H = OB.foot + OB.shaft + OB.tip;

/** A point of the plan in the model frame. */
const P = (e, n) => [n, e];
/** Turn (degrees, for `g.rotY`) that makes +z look along an azimuth. */
const turn = (az) => 90 - az;

/** Middle of the pedestal and heading of the sphinx of a corner: its outer back corner is the end of the edge. */
export function statueOf(c) {
  const [e, n] = c.edge[c.edge.length - 1], d = [Math.sin(c.look * RAD), Math.cos(c.look * RAD)];
  // (towards the bridge: against the side on which the edge ends)
  const s = [d[1], -d[0]], t = -Math.sign(e * s[0] + n * s[1]) || 1;
  return {
    e: e + (d[0] * PED.along) / 2 + (s[0] * t * PED.across) / 2, n: n + (d[1] * PED.along) / 2 + (s[1] * t * PED.across) / 2,
    y: c.top, ry: turn(c.look), foot: CURB,
  };
}

/** The four obelisks in the model frame: foot `[x, y, z]`, and `ry` that turns +z towards the roadway. */
export function obelisks() {
  return CORNERS.map((c) => {
    const [x, z] = P(c.pier.e, c.pier.n);
    return { x, y: deckAt(c.pier.e, c.pier.n) + c.pier.h, z, ry: turn(AXIS + (c.pier.e < 0 ? 90 : -90)) };
  });
}

export const meta = {
  id: 'egyptian-bridge',
  name: 'Египетский мост',
  replaces: [],
  at: { e: -1032, n: -2462 },
  facing: 90,
  ground: 'road',
  radius: 48,
  height: 9.9,
  nearTo: 130, // carved finer than a pixel further out (landmark/README.md §11)
  midTo: 620,
  clear: [
    ...CORNERS.map((c) => ({ x: statueOf(c).n, z: statueOf(c).e, r: 1.7, props: true })),
    ...CORNERS.map((c) => ({ x: c.pier.n, z: c.pier.e, r: 1.2, props: true })),
    ...OSM_STATUES.map(([e, n]) => ({ x: n, z: e, r: 1.5, props: ['artwork'] })),
  ],
  flood: { color: '#FFE4C0', strength: 0.6, axes: true },
  // the lanterns of the four obelisks, 0.95 m before them towards the roadway (landmark/pools.js)
  lamps: obelisks().map((o) => ({ x: o.x + Math.sin(o.ry * RAD) * 0.95, y: o.y + OB.foot + 5.1, z: o.z + Math.cos(o.ry * RAD) * 0.95, I: 120, R: 27 })),
  studio: { detail: [42.1, 2.1, 18.4, 5, 70, 8] },
};

/**
 * The edge of a wing with its corners rounded, as samples `{ e, n, ne, nn, s, y }`: the point, the direction out over the river,
 * the length so far, the height of the deck there.
 */
function edgeOf(c, near) {
  const p = c.edge, line = [p[0]];
  for (let i = 1; i + 1 < p.length; i++) {
    const [a, b, q] = [p[i - 1], p[i], p[i + 1]], la = Math.hypot(a[0] - b[0], a[1] - b[1]), lb = Math.hypot(q[0] - b[0], q[1] - b[1]);
    const t = Math.min(0.8, la * 0.45, lb * 0.45), A = [b[0] + ((a[0] - b[0]) * t) / la, b[1] + ((a[1] - b[1]) * t) / la], B = [b[0] + ((q[0] - b[0]) * t) / lb, b[1] + ((q[1] - b[1]) * t) / lb];
    const m = near ? 4 : 2;
    for (let k = 0; k <= m; k++) {
      const u = k / m, v = 1 - u;
      line.push([v * v * A[0] + 2 * u * v * b[0] + u * u * B[0], v * v * A[1] + 2 * u * v * b[1] + u * u * B[1]]);
    }
  }
  line.push(p[p.length - 1]);
  const out = [];
  let s = 0;
  line.forEach((q, i) => {
    const a = line[Math.max(0, i - 1)], b = line[Math.min(line.length - 1, i + 1)], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
    if (i) s += Math.hypot(q[0] - a[0], q[1] - a[1]);
    out.push({ e: q[0], n: q[1], ne: (c.river * (b[1] - a[1])) / l, nn: (-c.river * (b[0] - a[0])) / l, s, y: deckAt(q[0], q[1]) });
  });
  return out;
}

/** A sample of an edge at the length `s`. */
function along(line, s) {
  let i = 1;
  while (i < line.length - 1 && line[i].s < s) i++;
  const a = line[i - 1], b = line[i], t = Math.max(0, Math.min(1, (s - a.s) / (b.s - a.s || 1))), m = (k) => a[k] + (b[k] - a[k]) * t;
  const l = Math.hypot(m('ne'), m('nn')) || 1;
  return { e: m('e'), n: m('n'), ne: m('ne') / l, nn: m('nn') / l, s, y: m('y') };
}

/** The samples between two lengths, the two ends included. */
const between = (line, s0, s1) => [along(line, s0), ...line.filter((q) => q.s > s0 + 0.02 && q.s < s1 - 0.02), along(line, s1)];

/**
 * Run a profile along samples: `prof` is a list of `[d, y]`, `d` metres out over the river, `y` a height or a function of the height of
 * the deck; `round` closes it and puts a face on either end.
 */
function sweep(g, list, prof, round) {
  const at = (q, [d, y]) => [q.n + q.nn * d, typeof y === 'function' ? y(q.y) : y, q.e + q.ne * d];
  const rows = list.map((q) => prof.map((r) => at(q, r)));
  // (the hand of the plan: along the edge with the river to the right the profile runs from the river inwards)
  const flip = hand(list) < 0, quad = (a, b, c, d) => (flip ? g.quad(d, c, b, a) : g.quad(a, b, c, d));
  const m = prof.length;
  for (let i = 0; i + 1 < rows.length; i++) for (let k = 0; k < (round ? m : m - 1); k++) quad(rows[i][k], rows[i + 1][k], rows[i + 1][(k + 1) % m], rows[i][(k + 1) % m]);
  if (!round) return;
  const a = rows[0].slice(), b = rows[rows.length - 1].slice().reverse();
  g.face(flip ? a.reverse() : a);
  g.face(flip ? b.reverse() : b);
}

/** +1 if the river is on the right of the way along the samples. */
function hand(list) {
  const a = list[0], b = list[list.length - 1], q = list[list.length >> 1], de = b.e - a.e, dn = b.n - a.n;
  return Math.sign(q.ne * dn - q.nn * de) || 1;
}

/** One wing: the parapet block by block, the cornice under it, the wall of the abutment down into the water. */
function wing(g, c, M) {
  const line = edgeOf(c, g.near), total = line[line.length - 1].s;
  const o = WING.out, i = WING.out - WING.thick, top = (y) => y + WING.h, foot = (y) => y - 0.02;
  // it begins in the pier and ends in the pedestal of the sphinx
  const s0 = 0.55, s1 = total - 0.75;
  if (g.far) {
    g.mat(M.plain);
    sweep(g, [s0, (s0 + s1) / 2, s1].map((t) => along(line, t)), [[o, WING.foot], [o, top], [i, top], [i, foot]], false);
    return;
  }
  const e = 0.018, prof = [[o, foot], [o, (y) => top(y) - e], [o - e, top], [i + e, top], [i, (y) => top(y) - e], [i, foot]];
  const n = Math.round((s1 - s0) / WING.stone), J = WING.joint / 2, l = (s1 - s0) / n;
  if (g.near) {
    // (a few stones at a time share their night light: it goes round them)
    for (let k = 0, from = g.nv; k < n; k++) {
      g.mat(M.stones[(k * 5 + c.edge.length) % M.stones.length]);
      sweep(g, between(line, s0 + k * l + J, s0 + (k + 1) * l - J), prof, true);
      if (k % 4 < 3 && k + 1 < n) continue;
      ownLight(g, from);
      from = g.nv;
    }
    // the depth of the joints
    g.mat(M.dark);
    sweep(g, between(line, s0, s1), [[o - 0.02, foot], [o - 0.02, (y) => top(y) - 0.02], [i + 0.02, (y) => top(y) - 0.02], [i + 0.02, foot]], false);
  } else {
    for (let k = 0; k < n; k += 4) {
      const from = g.nv;
      g.mat(M.granite);
      sweep(g, between(line, s0 + k * l, s0 + Math.min(n, k + 4) * l), [[o, foot], [o, top], [i, top], [i, foot]], false);
      ownLight(g, from);
    }
  }
  // the wall goes on round the pedestal to the bank; the two runs meet at the corner, `x` out from the edge
  const z = line[line.length - 1], d = [Math.sin(c.look * RAD), Math.cos(c.look * RAD)], az = (c.look + c.river * 90) * RAD;
  const end = (t) => ({ e: z.e + d[0] * t, n: z.n + d[1] * t, ne: Math.sin(az), nn: Math.cos(az), y: z.y });
  const runs = (x) => [[...line, { ...z, e: z.e - c.river * z.nn * x, n: z.n + c.river * z.ne * x }], [end(-x), end(c.back)]];
  // (its top lies over the dark edge of the deck)
  const over = (y) => y + 0.04;
  for (const r of runs(0.17)) {
    g.mat(M.plain);
    if (g.near) sweep(g, r, [[-0.2, (y) => y - 0.3], [0.13, (y) => y - 0.3], [0.17, (y) => y - 0.24], [0.17, (y) => y + 0.01], [0.14, over], [-0.2, over]], true);
    else sweep(g, r, [[0.15, (y) => y - 0.3], [0.15, over], [-0.2, over]], false);
  }
  for (const r of runs(0.1)) {
    g.mat(M.wall);
    sweep(g, r, [[0.1, WING.wet], [0.1, (y) => y - 0.28]], false);
    g.mat(M.wet);
    sweep(g, r, [[0.11, WING.foot], [0.11, WING.wet]], false);
  }
}

/** The pier under an obelisk: the block, a plinth stone on it, and its foot in the water. */
function pier(g, c, M) {
  const [x, z] = P(c.pier.e, c.pier.n), y = deckAt(c.pier.e, c.pier.n), { w, d, h } = c.pier, step = 0.28;
  g.push().at(x, 0, z).rotY(turn(AXIS));
  // (+z along the bridge to the north, +x to the west)
  g.mat(M.granite);
  if (g.far) g.box({ w, d, h: y + h - WING.foot, y: WING.foot, open: 'b' });
  else {
    const t = Math.min(w, d, OB.footW + 0.3);
    g.box({ w: t, d: t, h: step, y: y + h - step, open: 'b' });
    if (g.near) {
      // two stones and the joint between them, on either side
      const J = PED.joint, q = (w - J) / 2;
      for (const s of [-1, 1]) g.box({ w: q, d, x: (s * (q + J)) / 2, h: h - step + 0.3, y: y - 0.3, open: 'b' });
      g.mat(M.dark).box({ w: w - 0.04, d: d - 0.04, h: h - step + 0.28, y: y - 0.3, open: 'b' });
      g.mat(M.granite).box({ w: w + 0.24, d: d + 0.24, h: 0.3, y: y - 0.3 });
    } else g.box({ w, d, h: h - step + 0.3, y: y - 0.3, open: 'b' });
    g.mat(M.wall).box({ w: w + 0.06, d: d + 0.06, h: y - 0.3 - WING.wet, y: WING.wet, open: 'bt' });
    g.mat(M.wet).box({ w: w + 0.1, d: d + 0.1, h: WING.wet - WING.foot, y: WING.foot, open: 'b' });
  }
  g.pop();
}

/** The face of the abutment under the span, from pier to pier on either bank. */
function abutments(g, M) {
  if (g.far) return;
  for (const [a, b] of [[CORNERS[1], CORNERS[0]], [CORNERS[3], CORNERS[2]]]) {
    const n = 6, A = a.pier, B = b.pier, list = [], de = B.e - A.e, dn = B.n - A.n, l = Math.hypot(de, dn);
    for (let k = 0; k <= n; k++) {
      const e = A.e + (de * k) / n, m = A.n + (dn * k) / n;
      list.push({ e, n: m, ne: dn / l, nn: -de / l, s: (l * k) / n, y: deckAt(e, m) });
    }
    g.mat(M.wall);
    sweep(g, list, [[0.05, WING.wet], [0, (y) => y - 0.6]], false);
    g.mat(M.wet);
    sweep(g, list, [[0.1, WING.foot], [0.05, WING.wet]], false);
  }
}

/** Rings of a square moulding: `[half width, y]` from below. */
function squares(g, rings) {
  const at = ([h, y]) => [[-h, y, h], [h, y, h], [h, y, -h], [-h, y, -h]];
  for (let i = 0; i + 1 < rings.length; i++) {
    const a = at(rings[i]), b = at(rings[i + 1]);
    for (let k = 0; k < 4; k++) g.quad(a[k], a[(k + 1) % 4], b[(k + 1) % 4], b[k]);
  }
}

/** An obelisk standing on y = 0, +z towards the roadway. */
function obelisk(g, M) {
  const half = (h) => (OB.w0 + ((OB.w1 - OB.w0) * h) / OB.shaft) / 2, y0 = OB.foot, W = OB.footW / 2;
  g.mat(M.iron);
  if (g.far) {
    squares(g, [[W, 0], [W, 0.12], [OB.w0 / 2, OB.foot], [OB.w1 / 2, y0 + OB.shaft], [0.004, OB_H]]);
    return;
  }
  // the moulded foot, a hollow between two flat bands
  squares(g, g.near
    ? [[W, 0], [W, 0.1], [W - 0.03, 0.125], [W - 0.065, 0.15], [W - 0.1, 0.2], [W - 0.125, 0.27], [W - 0.132, 0.31], [W - 0.115, 0.315], [W - 0.115, 0.365], [W - 0.14, 0.38], [OB.w0 / 2, OB.foot]]
    : [[W, 0], [W, 0.11], [W - 0.125, 0.28], [W - 0.115, 0.36], [OB.w0 / 2, OB.foot]]);
  const deep = g.near ? OB.up : 0;
  squares(g, [[half(0) - deep, y0], [half(OB.shaft) - deep, y0 + OB.shaft]]);
  squares(g, [[OB.w1 / 2 - deep, y0 + OB.shaft], [OB.w1 / 2 + 0.008, y0 + OB.shaft], [OB.w1 / 2 + 0.008, y0 + OB.shaft + 0.02], [0.004, OB_H]]);
  if (g.near) {
    // the ribs of the frames: on every face the two edges and the bars across
    for (let f = 0; f < 4; f++) {
      g.push().rotY(f * 90).at(0, y0, 0);
      const pt = (x, h, d) => [x, h, half(h) - d];
      for (const s of [-1, 1]) {
        const H = OB.shaft, x = (h, d) => s * (half(h) - d), a = [pt(x(0, 0), 0, 0), pt(x(H, 0), H, 0)], b = [pt(x(0, OB.rib), 0, 0), pt(x(H, OB.rib), H, 0)], c = [pt(x(0, OB.rib), 0, deep), pt(x(H, OB.rib), H, deep)];
        if (s > 0) {
          g.quad(b[0], a[0], a[1], b[1]);
          g.quad(c[0], b[0], b[1], c[1]);
        } else {
          g.quad(a[0], b[0], b[1], a[1]);
          g.quad(b[0], c[0], c[1], b[1]);
        }
      }
      for (const h of OB.bars) {
        const r = OB.rib / 2, x = half(h) - OB.rib, u = h - r, v = h + r;
        g.quad(pt(-x, u, 0), pt(x, u, 0), pt(x, v, 0), pt(-x, v, 0));
        g.quad(pt(-x, v, 0), pt(x, v, 0), pt(x, v, deep), pt(-x, v, deep));
        g.quad(pt(-x, u, deep), pt(x, u, deep), pt(x, u, 0), pt(-x, u, 0));
      }
      g.pop();
    }
  }
  // the bracket: an arm, a scroll under it that ends in a curl, a knob where they meet
  const ya = y0 + 5.28, za = half(5.28) - 0.03, zl = 0.95, R = 0.018, seg = g.seg(7, 4);
  g.tube({ path: [[0, ya, za], [0, ya + 0.02, za + 0.2], [0, ya, zl - 0.2]], radii: [R * 1.3, R, R], segments: seg });
  if (g.near) {
    g.tube({ path: [[0, ya - 0.36, za + 0.07], [0, ya - 0.41, za + 0.03], [0, ya - 0.44, za + 0.08], [0, ya - 0.4, za + 0.13], [0, ya - 0.27, za + 0.13], [0, ya - 0.13, za + 0.24], [0, ya - 0.04, za + 0.42]], radii: [R * 0.7, R * 0.9, R, R, R, R, R * 0.8], segments: seg });
    g.push().at(0, ya + 0.03, za + 0.36).cyl({ r: 0.028, r2: 0.012, h: 0.09, sides: 8 }).pop();
  }
  // the lantern: a six-sided hood with a knob, six panes of glass narrower below, an iron bottom
  g.push().at(0, y0 + 4.88, zl);
  g.cyl({ r: 0.15, r2: 0.18, h: 0.05, sides: 6 });
  g.cyl({ r: 0.29, r2: 0.29, h: 0.03, y: 0.455, sides: 6 });
  g.cyl({ r: 0.28, r2: 0.17, h: 0.09, y: 0.485, sides: 6, caps: false });
  g.cyl({ r: 0.17, r2: 0.03, h: 0.05, y: 0.575, sides: 6, caps: false });
  g.cyl({ r: 0.022, r2: 0.012, h: 0.12, y: 0.62, sides: g.near ? 8 : 4 });
  if (g.near) {
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2, c = Math.sin(a), n = Math.cos(a);
      g.tube({ path: [[c * 0.18, 0.05, n * 0.18], [c * 0.255, 0.455, n * 0.255]], radii: [0.011, 0.011], segments: 4 });
    }
  }
  g.mat(M.glass);
  g.cyl({ r: 0.172, r2: 0.246, h: 0.405, y: 0.05, sides: 6, caps: false });
  g.pop();
  // the rosettes: a rim, a hollow, a ring and a boss
  g.mat(M.gilt);
  for (const [h, r] of OB.ros) {
    for (let f = 0; f < 4; f++) {
      g.push().rotY(f * 90).at(0, y0 + h, half(h) - deep - 0.004).rotX(90);
      g.cyl({ r, r2: r * 0.96, h: 0.016, sides: g.near ? 14 : 6 });
      if (g.near) {
        g.torus({ R: r * 0.86, r: r * 0.12, y: 0.018, segments: 14, sides: 4 });
        g.torus({ R: r * 0.5, r: r * 0.11, y: 0.018, segments: 10, sides: 4 });
        g.cyl({ r: r * 0.26, r2: r * 0.1, h: 0.045, sides: 6 });
      }
      g.pop();
    }
  }
}

/** The pedestal as the photograph shows it, its top on y = 0: three stones one behind the other, no plinth, no cornice. */
function pedestal(g, M, foot) {
  const w = PED.across, d = PED.along, deep = foot + PED.sink, h = Math.min(PED.block, deep);
  g.mat(M.granite);
  if (!g.near) {
    g.box({ w, d, h: deep, y: -deep, open: 'b' });
    return;
  }
  const sum = PED.stones.reduce((a, b) => a + b, 0), clear = d - PED.joint * (PED.stones.length - 1);
  let z = -d / 2;
  PED.stones.forEach((q, i) => {
    const l = (q / sum) * clear;
    g.mat(M.stones[(i * 2 + 1) % M.stones.length]);
    g.push().at(0, 0, z + l / 2).box({ w, d: l, h, y: -h, open: 'b' }).pop();
    z += l + PED.joint;
  });
  // where the wing stands high over the pavement, a course under them
  g.mat(M.granite);
  if (deep > h) g.box({ w: w + 0.08, d: d + 0.08, h: deep - h, y: -deep, open: 'b' });
  // the depth of the joints
  g.mat(M.dark).box({ w: w - 0.03, d: d - 0.1, h: h - 0.006, y: -h, open: 'bt' });
}

export const sculpts = (q) => sculptFiles(['egyptian-bridge', 'egyptian-bridge-gold'], q, (name) => new URL(`./beasts/${name}.vws`, import.meta.url));

export function build(k, env) {
  const g = k.geo(env);
  // dark cast iron, matte like the monument bronzes, so that the modelling reads against the light
  // (the floodlight weights are low: at night these stand in the light of the street lamps, not in a spotlight)
  const iron = k.mat(k.KIND.patina, '#545E5A', { flood: 0.7 }), gold = { ...k.M.gold, aux: 100 };
  // (param 3: cut coarse granite, pink-grey with black flecks, as the photograph of the block shows it)
  const stone = (hex, o) => k.mat(k.KIND.stone, hex, { flood: 0.2, ...o });
  const M = {
    granite: stone('#A29490', { param: 3 }), stones: ['#A29490', '#A6978F', '#9C8F8C', '#A09188'].map((h) => stone(h, { param: 3 })),
    plain: stone('#A29490', { flood: 0.07 }), dark: stone('#4E4644', { flood: 0.1 }), wall: stone('#97897F', { pattern: 'ashlar', param: 56, flood: 0.07 }), wet: stone('#4F4B42', { pattern: 'ashlar', param: 56, flood: 0.1 }),
    iron: k.mat(k.KIND.patina, '#486058', { flood: 0.4 }), gilt: k.mat(k.KIND.bronze, '#A8874A', { flood: 0.5 }), glass: k.M.lamp,
  };
  abutments(g, M);
  for (const c of CORNERS) {
    wing(g, c, M);
    const from = g.nv;
    pier(g, c, M);
    ownLight(g, from);
  }
  for (const c of CORNERS) {
    const f = statueOf(c);
    g.push().at(f.n, f.y, f.e).rotY(f.ry);
    const under = g.nv;
    pedestal(g, M, f.y - f.foot);
    ownLight(g, under);
    const from = g.nv;
    g.mat(iron);
    // the cast-iron lion body, the woman's face and the plain head-cloth; lappets, diadem and crest gilded
    // the flat iron plate it is cast on
    if (!g.far) g.box({ w: PLATE.w, d: PLATE.d, h: PLATE.h, open: 'b' });
    g.push().at(0, g.far ? 0 : PLATE.h, 0.19);
    if (drawSculpt(g, env, 'egyptian-bridge', { far: ironFar, height: 1.6 })) {
      g.mat(gold);
      drawSculpt(g, env, 'egyptian-bridge-gold', { far: goldFar, height: 1.6 });
    } else sphinx(g, { l: L, dress: gold, detail: 'medium', tail: 1 });
    g.pop();
    g.pop();
    ownLight(g, from);
  }
  for (const o of obelisks()) {
    g.push().at(o.x, o.y, o.z).rotY(o.ry);
    const from = g.nv;
    obelisk(g, M);
    ownLight(g, from);
    g.pop();
  }
  return g;
}

export function collision(c) {
  for (const q of CORNERS) {
    const f = statueOf(q);
    c.box({ x: f.n, z: f.e, w: PED.across, d: PED.along, deg: f.ry, y0: 0, y1: f.y });
    c.box({ x: f.n, z: f.e, w: 0.95, d: 2.75, deg: f.ry, y0: f.y, y1: f.y + 1.65 });
    const [x, z] = P(q.pier.e, q.pier.n), y = deckAt(q.pier.e, q.pier.n);
    c.box({ x, z, w: q.pier.w, d: q.pier.d, deg: turn(AXIS), y0: WING.foot, y1: y + q.pier.h });
    c.box({ x, z, w: OB.w0, d: OB.w0, deg: turn(AXIS), y0: y + q.pier.h, y1: y + q.pier.h + OB_H });
    // the parapet, a ring of its own for every straight piece
    const line = edgeOf(q, false);
    for (let i = 0; i + 1 < line.length; i++) {
      const a = line[i], b = line[i + 1], at = (p, d) => [p.n + p.nn * d, p.e + p.ne * d];
      if (b.s - a.s < 0.02) continue;
      c.ring([at(a, WING.out), at(b, WING.out), at(b, WING.out - WING.thick), at(a, WING.out - WING.thick)], WING.foot, Math.max(a.y, b.y) + WING.h);
    }
  }
}
