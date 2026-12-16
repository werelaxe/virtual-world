/**
 * Таврический дворец: the palace of Prince Potemkin, I. Starov, 1783–1789; the State Duma sat here in 1906–1917.
 * Dossier: docs/style/landmarks.md §4.6 (P2).
 *
 * Deliberately bare [S:W]: a two-storey centre with a six-column white portico (Roman Doric, triglyph frieze) and
 * a flat green dome on a low drum; one-storey galleries lead to two-storey wings that enclose a wide forecourt
 * towards Shpalernaya Street. Wall `#ECD484`.
 *
 * A blocked-out model on the OSM outline `-3801092` (243 × 166 m, one height of 13.1 m for the whole). The
 * outline is cut into pieces by axis-aligned rectangles (`PIECES`): the centre block and the two wings keep the
 * full height, the two gallery strips that join them along the forecourt (≈ 40 × 14 m each) are drawn one storey
 * high [E: 7.4 m]. The portico stands on the outline's projection in the middle of the north front
 * (25.6 × 5.7 m), the dome over the hall behind it.
 *
 * Estimated [E]: storey heights, the portico (six columns at 3.7 m, 10.4 m high, pediment 3.2 m), the drum (r 10 m,
 * 13.1–15.6 m) and the dome (5 m, `#5C7A68`), its place (13 m behind the portico).
 *
 * Local frame: facing 2 (the forecourt front on Shpalernaya), +z = north, +x = west; ground 'curb'.
 */
import { buildBlock, blockCollision } from '../../../world/landmark/ext/palace-square/block.js';
import { column } from '../../../world/landmark/ext/palace-square/classic.js';

const ID = -3801092;

export const meta = {
  id: 'tauride-palace',
  name: 'Таврический дворец',
  replaces: [ID],
  at: { lat: 59.94791, lon: 30.37585 },
  facing: 2,
  ground: 'curb',
  radius: 125,
  height: 21,
  flood: { color: '#FFF1DC', strength: 1.0 },
  studio: { detail: [-5, 8, 45, 40, 0, 10] },
};

const LV = { plinth: 0.8, base: 0, cornice: 11.0, entH: 1.4, top: 13.1 };
const COLORS = { wall: '#ECD484', trim: '#F4F1E8', plinth: '#8D918C', roof: '#6E7478' };
/** The portico on the projection of the north front: its x range, the wall behind, the front. */
const POR = { x0: -17.7, x1: 7.9, back: 23.5, front: 29.1, n: 6, step: 3.7, d: 1.1, h: 10.4 };
const DOME = { x: -4.9, z: 10.5, r: 10.0, y0: LV.top, y1: 15.6, h: 5.0 };

/** Gallery levels: one tall storey under a plain cornice [E]. */
const LV_GAL = { plinth: 0.8, base: 0, cornice: 6.2, entH: 0.9, top: 7.4 };
const INF = 1e6;
/**
 * The pieces of the outline in the model frame, as rectangles [x0, x1, z0, z1]: `low` = a gallery. The cut lines
 * keep clear of the real walls (the centre's side walls at x −35.4…−35.1 and 26.4…26.6, the side wings' walls at
 * x −86.0 and 71.4…71.6) so that no piece gets a sliver of wall.
 */
const PIECES = [
  { r: [-INF, -85.8, -INF, INF] }, // west wing
  { r: [-85.8, -35.45, 24.6, INF] }, // west wing, its arm along the forecourt
  { r: [-85.8, -35.45, -INF, 0] }, // the south-west annex of the centre
  { r: [-85.8, -35.45, 0, 24.6], low: true }, // west gallery
  { r: [-35.45, 26.7, -INF, INF] }, // the centre with the portico and the dome
  { r: [26.7, 71.3, -INF, 0] }, // the east bulge of the centre
  { r: [26.7, 71.3, 0, 24.6], low: true }, // east gallery
  { r: [26.7, 71.3, 24.6, INF] }, // east wing, its arm along the forecourt
  { r: [71.3, INF, -INF, INF] }, // east wing
];

/** Sutherland–Hodgman: the part of a ring inside the rectangle `[x0, x1, z0, z1]`. */
function clipRect(ring, [x0, x1, z0, z1]) {
  let pts = ring;
  const planes = [[0, x0, 1], [0, x1, -1], [1, z0, 1], [1, z1, -1]];
  for (const [ax, v, sg] of planes) {
    if (Math.abs(v) >= INF) continue;
    const out = [];
    const ins = (p) => sg * (p[ax] - v) >= 0;
    for (let i = 0; i < pts.length; i++) {
      const a = pts[i], b = pts[(i + 1) % pts.length];
      const ia = ins(a), ib = ins(b);
      if (ia) out.push(a);
      if (ia !== ib) {
        const t = (v - a[ax]) / (b[ax] - a[ax]);
        const q = [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];
        q[ax] = v;
        out.push(q);
      }
    }
    pts = out;
    if (pts.length < 3) return null;
  }
  return pts;
}

/** The outline cut into its pieces: `[{ low, env, ring }]` with an env whose `outline(ID)` is the piece. */
function pieces(env) {
  const o = env.outline(ID);
  if (!o) return [];
  const inR = (h, [x0, x1, z0, z1]) => {
    const cx = h.reduce((a, p) => a + p[0], 0) / h.length, cz = h.reduce((a, p) => a + p[1], 0) / h.length;
    return cx >= x0 && cx < x1 && cz >= z0 && cz < z1;
  };
  const out = [];
  for (const P of PIECES) {
    const ring = clipRect(o.ring, P.r);
    if (!ring) continue;
    const e = Object.create(env);
    const piece = { ...o, ring, holes: o.holes.filter((h) => inR(h, P.r)) };
    e.outline = (id) => (id === ID ? piece : env.outline(id));
    out.push({ low: !!P.low, env: e, ring });
  }
  return out;
}

/** Specs of every piece: tall pieces see the other tall ones as neighbours (their cuts are party walls and get no
 * facade), so a tall wall over a gallery roof keeps its windows; a gallery sees every other piece. */
function pieceSpecs(env) {
  const ps = pieces(env);
  return ps.map((p) => ({
    env: p.env,
    spec: {
      ...(p.low ? galSpec() : spec()),
      neighbours: ps.filter((q) => q !== p && (p.low || !q.low)).map((q) => q.ring),
    },
  }));
}

const galSpec = () => ({
  ids: [ID],
  colors: COLORS,
  levels: LV_GAL,
  storeys: [{ sill: 1.3, w: 1.8, h: 3.8, head: 'round', sw: 0.14 }],
  bay: 4.4,
  courtMin: 12,
});

const inPortico = (e) => e.mid[1] > POR.back + 0.3 && e.mid[0] > POR.x0 - 0.5 && e.mid[0] < POR.x1 + 0.5;

const spec = () => ({
  ids: [ID],
  colors: COLORS,
  levels: LV,
  storeys: [
    { sill: 1.5, w: 1.5, h: 3.0, head: 'flat', sw: 0.14 },
    { sill: 6.3, w: 1.6, h: 3.3, head: 'flat', sw: 0.16 },
  ],
  bay: 4.4,
  courtMin: 12,
  classOf: (e) => (inPortico(e) ? 'skip' : null),
});

function portico(k, g, M) {
  const cx = (POR.x0 + POR.x1) / 2, w = POR.x1 - POR.x0;
  // the wall behind the columns, with three doors and windows over them
  g.mat(M.wall);
  const doors = [-1, 0, 1].map((i) => ({ x: cx + i * POR.step * 1.5, y: LV.plinth, w: 1.8, h: 3.6, head: 'flat' }));
  const wins = [-1, 0, 1].map((i) => ({ x: cx + i * POR.step * 1.5, y: 6.3, w: 1.6, h: 3.3, head: 'flat' }));
  g.push().at(0, 0, POR.back);
  if (g.near) k.wallOpenings(g, { x0: POR.x0, y0: LV.plinth, w, h: LV.cornice - LV.plinth, holes: [...doors, ...wins], depth: 0.4 });
  else g.quad([POR.x0, LV.plinth, 0], [POR.x1, LV.plinth, 0], [POR.x1, LV.cornice, 0], [POR.x0, LV.cornice, 0]);
  if (!g.far) {
    g.mat(M.dark);
    for (const o of [...doors, ...wins]) g.box({ w: o.w, h: o.h, d: 0.02, x: o.x, y: o.y, z: g.near ? -0.4 : 0.02 });
  }
  g.pop();
  // the floor of the portico and the steps
  g.mat(M.plinth);
  g.box({ w: w - 1.0, h: LV.plinth, d: POR.front - POR.back + 1.2, x: cx, z: (POR.front + POR.back + 1.2) / 2 });
  // six Roman Doric columns
  const stand = POR.front - POR.back - POR.d * 0.7;
  for (let i = 0; i < POR.n; i++) {
    g.push().at(cx + (i - (POR.n - 1) / 2) * POR.step, LV.plinth, POR.back);
    column(k, g, { order: 'doric', h: POR.h - LV.plinth, d: POR.d, stand, capMat: M.trim });
    g.pop();
  }
  // the entablature with its triglyphs, the pediment
  const d = POR.front - POR.back;
  g.mat(M.trim);
  g.box({ w: w - 2.2, h: LV.top - POR.h, d: d + 0.2, x: cx, y: POR.h, z: POR.back + (d + 0.2) / 2, open: 'b' });
  if (g.near) {
    g.mat(M.dark);
    for (let x = POR.x0 + 1.6; x < POR.x1 - 1.4; x += POR.step / 2) g.box({ w: 0.5, h: 0.8, d: 0.04, x, y: POR.h + 0.75, z: POR.front + 0.22 });
  }
  g.mat(M.trim);
  g.push().at(cx, LV.top, POR.back + (d + 0.2) / 2).rotY(90);
  g.wedge({ w: d + 0.2, h: 3.2, d: w - 2.2, apex: 0.5 });
  g.pop();
}

function dome(k, g, M) {
  const D = DOME;
  g.push().at(D.x, 0, D.z);
  g.mat(M.wall);
  g.lathe({ profile: [[D.r, D.y0 - 0.5], [D.r, D.y1], [D.r + 0.4, D.y1 + 0.2], [D.r + 0.4, D.y1 + 0.6], [0, D.y1 + 0.6]], segments: g.seg(40, 20, 10) });
  if (!g.far) {
    g.mat(M.glass);
    for (let i = 0; i < 12; i++) {
      g.push().rotY(i * 30);
      g.face(k.openingOutline({ x: 0, y: D.y0 + 0.4, w: 1.4, h: 1.3, head: 'round' }, 6).map((p) => [p[0], p[1], D.r + 0.03]));
      g.pop();
    }
  }
  const y = D.y1 + 0.6;
  g.mat(M.dome);
  g.lathe({ profile: [[D.r + 0.3, y], [D.r * 0.92, y + D.h * 0.4], [D.r * 0.66, y + D.h * 0.8], [D.r * 0.3, y + D.h * 0.98], [0, y + D.h]], segments: g.seg(40, 20, 10), rings: g.seg(6, 4, 3) });
  g.mat(M.wall);
  g.lathe({ profile: [[1.4, y + D.h - 0.2], [1.4, y + D.h + 1.2], [1.6, y + D.h + 1.4], [0, y + D.h + 1.4]], sides: 8 });
  g.mat(M.dome);
  g.lathe({ profile: [[1.6, y + D.h + 1.4], [0.9, y + D.h + 2.1], [0, y + D.h + 2.4]], segments: g.seg(12, 8, 6) });
  g.pop();
}

export function build(k, env) {
  const g = k.geo(env);
  const M = {
    wall: k.M.plaster(COLORS.wall),
    trim: k.mat(k.KIND.plaster, COLORS.trim),
    plinth: k.mat(k.KIND.stone, COLORS.plinth),
    dome: k.mat(k.KIND.roof, '#5C7A68', { pattern: k.PATTERN.seams, param: 70 }),
    glass: k.M.glass,
    dark: k.mat(k.KIND.flat, '#3B3A36'),
  };
  for (const p of pieceSpecs(env)) buildBlock(k, g, p.env, p.spec);
  portico(k, g, M);
  dome(k, g, M);
  return g;
}

export function collision(c, env) {
  for (const p of pieceSpecs(env)) blockCollision(c, p.env, p.spec);
  c.cylinder({ x: DOME.x, z: DOME.z, r: DOME.r, n: 16, y0: LV.top, y1: DOME.y1 + DOME.h });
}
