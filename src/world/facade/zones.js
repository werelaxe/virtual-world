/**
 * Where things may go on a wall (DOM-free, pure): the public answer of the facade generator for everyone who
 * mounts something on a building after it — address plates and shop signs, wall lamps, span-wire anchors,
 * drainpipes, plaques, flags, air conditioners.
 *
 * It reads the same plan as the mesh builders (plan.js), so a plate placed on a pier here lands on a pier of
 * the drawn facade, a sign in the sign band sits between the shop-window heads and belt A, and nothing lands on
 * a window, a door or an arch. Follows docs/style/street.md 3.5 (plates) and 4.1 (signs), architecture.md 2.4
 * ("Reserved zones") and README section 4.4 ("What hangs at what height").
 *
 * ## Coordinates
 *
 * A wall run is a straight stretch of one volume's outline with one kind (street, courtyard, party, passage).
 * Along it, `u` is metres from its start `a` towards its end `b`; the building is on the left of that direction,
 * the street on the right: the outward normal in plan is `(dir[1], -dir[0])`.
 * Plan points `a`, `b` are tile-local metres as in the data (x east, y north from the tile's south-west corner):
 * the tile-local three.js position of plan point `(x, y)` at height `h` is `(x, h, -y)`, and the world position
 * adds the tile origin `(i * T, 0, -j * T)`.
 * Every height (`y`, `y0`, `y1`) is a world height in metres above the roadway (y = 0; the pavement is at 0.15).
 *
 * The wall plane is at the outline, except on risalits, which stand `depthAt(u)` metres in front of it at the
 * near levels of detail (0 everywhere at the mid level). Mount things at `depthAt(u)` in front of the outline.
 *
 * ## Use
 *
 *     import { facadeZones } from '../facade/zones.js';
 *     const z = facadeZones(tile, manifest.style);          // once per tile (the plan takes 20-60 ms)
 *     for (const w of z.walls) if (w.kind === 'street') { ... w.signBand, w.groundPiers, w.plateY ... }
 *     const w = z.forEdge(building, ring, edge);             // the run that carries one edge of the data
 *
 * Everything is seeded from the building ids exactly as the drawn facade: the answer is the same in every
 * worker, at every level of detail and on every visit.
 */
import { planTile, windowAt, COL_WIN, COL_DOOR, COL_ARCH, COL_SHOP, COL_SHOPDOOR, COL_STAIR, COL_BLIND } from './plan.js';
import { KIND_STREET, KIND_COURT, KIND_PARTY, KIND_PASSAGE } from './segments.js';

const KIND_NAMES = ['court', 'street', 'party', 'passage'];
const TYPE_NAMES = { [COL_WIN]: 'window', [COL_DOOR]: 'door', [COL_ARCH]: 'arch', [COL_SHOP]: 'shop', [COL_SHOPDOOR]: 'shopdoor' };
/** Clear margin kept around an opening (its surround) when piers are computed, metres. */
const SURROUND = 0.2;
const PAVEMENT = 0.15;

/**
 * @typedef {Object} Opening an opening of the ground floor, in wall coordinates
 * @property {'window'|'door'|'arch'|'shop'|'shopdoor'} type `arch` is a carriage arch: `real` when it is the
 *   mouth of a carved passage (walkable), else a closed arch with shut gates
 * @property {number} u0 @property {number} u1 metres along the run
 * @property {number} y0 @property {number} y1 world heights of the sill (threshold) and the head
 * @property {boolean} [real]
 */

/**
 * @typedef {Object} WallZones
 * @property {number} bid id of the building (Building `id`; for a part its `b`)
 * @property {number} id id of the drawn volume (Building or Part `id`)
 * @property {'street'|'court'|'party'|'passage'} kind
 * @property {number} flag wall flags of the data on this run (1 PARTY, 2 STREET, 4 PASSAGE)
 * @property {string} ar style class of the building
 * @property {number[]} a start, plan metres @property {number[]} b end
 * @property {number[]} dir unit direction in plan @property {number[]} normal outward unit normal in plan
 * @property {number} L length, metres
 * @property {number} base world height of the foot of the wall (0 for a house on the ground)
 * @property {number} top world height of the eaves (top of the wall, the roof starts here)
 * @property {boolean} blank the volume has no windows (shed, monument, drum, `nw`)
 * @property {number} plinthTop top of the plinth
 * @property {number} groundTop top of the ground floor: the underside of belt A (or of the first floor)
 * @property {{y0: number, y1: number, proj: number}|null} beltA belt course over the ground floor
 * @property {{y0: number, y1: number}|null} signBand where shop signs go: between the heads of the ground floor
 *   openings and belt A, at most 0.8 high (street.md 4.1); null when there is no room or no ground floor.
 *   Carriage arches are left out of the heads: check `isFree` before hanging a sign over one
 * @property {number} plateY world height of the bottom edge of the address-plate pair (street.md 3.5: 3.0-4.2 above
 *   the pavement; on belt A when the belt lies in that range, else on the pier under it)
 * @property {Array<{y0: number, y1: number, role: string, win: {y0: number, y1: number}|null}>} floors storeys,
 *   bottom up, with the sill and head of their windows (null: no windows on that floor)
 * @property {{y0: number, y1: number, proj: number, frieze: number}} cornice crown (or courtyard) cornice; `frieze`
 *   is the bottom of the frieze under it
 * @property {Array<{y0: number, y1: number, proj: number}>} lines every horizontal line that stands out of the
 *   wall, bottom up (plinth top, belt A, sill belts, the cornice): a drainpipe kinks around each
 * @property {{m0: number, pitch: number, count: number}} axes window axes: axis k is centred at
 *   `m0 + (k + 0.5) * pitch`
 * @property {Opening[]} ground openings of the ground floor, sorted by `u0`
 * @property {Array<number[]>} groundPiers free stretches `[u0, u1]` of the ground floor between the openings and
 *   their surrounds (plates, plaques, lamps, intercoms)
 * @property {Array<number[]>} upperPiers free stretches `[u0, u1]` of the wall above belt A: between the window
 *   columns, bay windows and balconies of every upper floor (drainpipes, span-wire anchors, wall lamps)
 * @property {Array<{u0: number, u1: number, y0: number, y1: number, proj: number, top: number}>} bays bay windows
 *   (`top` 1: a balcony stands on it)
 * @property {Array<{u0: number, u1: number, y: number, depth: number}>} balconies `y` is the slab top
 * @property {Array<{u0: number, u1: number, depth: number}>} risalits stretches that stand forward at near
 * @property {(u: number) => number} depthAt how far the wall stands in front of the outline at `u` (near)
 * @property {(u0: number, u1: number, y0: number, y1: number) => boolean} isFree true when the rectangle touches no
 *   window, door, arch, shop window, bay or balcony (with their surrounds)
 * @property {Object} vp the volume plan (internal; its shape may change)
 * @property {Object} seg the planned segment (internal)
 */

function complement(L, busy, minW) {
  busy.sort((p, q) => p[0] - q[0]);
  const out = [];
  let x = 0;
  for (const [a, b] of busy) {
    if (a - x >= minW) out.push([x, Math.min(a, L)]);
    if (b > x) x = b;
  }
  if (L - x >= minW) out.push([x, L]);
  return out;
}

/**
 * Zones of one planned wall segment.
 * @param {Object} vp volume plan (plan.js)
 * @param {Object} seg planned segment
 * @returns {WallZones}
 */
export function segmentZones(vp, seg) {
  const st = vp.stack;
  const base = vp.base;
  const front = !!seg.front;
  const blank = !!vp.blank || seg.kind === KIND_PARTY || seg.kind === KIND_PASSAGE;
  const raised = !!vp.raised;
  const fl = st.floors;
  const lv = st.lv;
  const plinthTop = base + (raised ? 0 : front ? st.plinth : Math.min(st.plinth, 0.5));
  const groundTop = base + (front && st.beltA ? st.beltA.y0 : fl[0].y1);
  const beltA = front && st.beltA && !raised ? { y0: base + st.beltA.y0, y1: base + st.beltA.y1, proj: Math.min(0.14, (st.beltA.y1 - st.beltA.y0) * 0.45) } : null;

  // Openings of the ground floor.
  const ground = [];
  if (!blank && !raised && seg.N) {
    for (const o of seg.open) ground.push({ type: TYPE_NAMES[o.type] || 'door', u0: o.x0, u1: o.x1, y0: base + o.y0, y1: base + o.y1, real: o.type === COL_ARCH ? !!o.real : undefined });
    for (let k = 0; k < seg.N; k++) {
      if (seg.cols[k] !== COL_WIN) continue;
      const w = windowAt(vp, seg, k, 0);
      if (w) ground.push({ type: 'window', u0: w.x0, u1: w.x1, y0: base + w.y0, y1: base + Math.min(w.y1, groundTop - base - 0.1) });
    }
  } else if (seg.mouths) {
    for (const m of seg.mouths) ground.push({ type: 'arch', u0: m.x0, u1: m.x1, y0: base, y1: base + m.h, real: true });
  }
  ground.sort((p, q) => p.u0 - q.u0);
  const groundPiers = complement(seg.L, ground.map((o) => [o.u0 - SURROUND, o.u1 + SURROUND]), 0.3);

  // Floors and their windows (the row of a plain axis).
  const rows = front ? vp.rowsS : vp.rowsC;
  const floors = fl.map((f, i) => {
    const r = !blank && rows ? rows[i] : null;
    return { y0: base + f.y0, y1: base + f.y1, role: f.role, win: r ? { y0: base + r.y0, y1: base + r.y1 } : null };
  });

  // Window columns, bays and balconies above the ground floor.
  const busyUp = [];
  if (!blank && seg.N) {
    for (let k = 0; k < seg.N; k++) {
      if (seg.cols[k] === COL_BLIND) continue;
      let w0 = Infinity;
      let w1 = -Infinity;
      for (let i = raised ? 0 : 1; i < lv; i++) {
        const w = windowAt(vp, seg, k, i);
        if (!w) continue;
        if (w.x0 < w0) w0 = w.x0;
        if (w.x1 > w1) w1 = w.x1;
      }
      if (w1 > w0) busyUp.push([w0 - SURROUND, w1 + SURROUND]);
    }
  }
  const bays = [];
  for (const b of seg.bays || []) {
    const f1 = Math.min(b.f1, lv - 1);
    if (b.f0 > f1) continue;
    bays.push({ u0: b.x0, u1: b.x1, y0: base + fl[b.f0].y0 - 0.45, y1: base + fl[f1].y1, proj: b.proj, top: b.top || 0 });
    busyUp.push([b.x0 - 0.1, b.x1 + 0.1]);
  }
  const balconies = [];
  for (const b of seg.balc || []) {
    const f = fl[b.fi];
    if (!f) continue;
    balconies.push({ u0: b.x0, u1: b.x1, y: base + f.y0 + 0.08, depth: b.depth });
    busyUp.push([b.x0 - 0.1, b.x1 + 0.1]);
  }
  const upperPiers = complement(seg.L, busyUp, 0.3);

  // Risalits (the near levels push them forward).
  const risalits = [];
  if (front && seg.ris && seg.N) {
    let k0 = -1;
    for (let k = 0; k <= seg.N; k++) {
      const on = k < seg.N && seg.ris[k];
      if (on && k0 < 0) k0 = k;
      else if (!on && k0 >= 0) {
        risalits.push({ u0: k0 === 0 ? 0 : seg.m0 + k0 * seg.a, u1: k === seg.N ? seg.L : seg.m0 + k * seg.a, depth: vp.B.risDepth });
        k0 = -1;
      }
    }
  }
  const depthAt = (u) => {
    for (const r of risalits) if (u >= r.u0 && u <= r.u1) return r.depth;
    return 0;
  };

  // Horizontal lines.
  const top = base + vp.H;
  const cornice = front
    ? { y0: base + st.corniceY, y1: top, proj: st.corP, frieze: base + st.friezeY }
    : { y0: top - Math.min(0.28, vp.H * 0.05), y1: top, proj: Math.min(0.25, vp.H * 0.05), frieze: top - Math.min(0.28, vp.H * 0.05) };
  const lines = [];
  if (!raised && plinthTop - base > 0.12) lines.push({ y0: plinthTop - 0.03, y1: plinthTop + 0.03, proj: front ? 0.07 : 0.03 });
  if (beltA) lines.push({ y0: beltA.y0, y1: beltA.y1, proj: beltA.proj });
  if (front && vp.B && vp.B.beltSill && !blank) {
    for (let i = 1; i < lv; i++) {
      const r = rows && rows[i];
      if (r) lines.push({ y0: base + r.y0 - 0.1, y1: base + r.y0, proj: 0.07 });
    }
  }
  if (!blank || front) lines.push({ y0: cornice.y0, y1: cornice.y1, proj: cornice.proj });

  // The sign band: under belt A, over the heads of the ground floor openings (street.md 4.1).
  let signBand = null;
  if (seg.kind === KIND_STREET && !raised && !blank && lv > 1) {
    // Carriage arches rise into the band; a sign there is refused by isFree, not by the band.
    let heads = plinthTop;
    for (const o of ground) if (o.type !== 'arch' && o.y1 > heads) heads = o.y1;
    const y1 = groundTop - 0.06;
    const y0 = Math.max(heads + 0.1, y1 - 0.8);
    if (y1 - y0 >= 0.35) signBand = { y0, y1 };
  }
  // Address plates: bottom edge 3.0-4.2 above the pavement (street.md 3.5, README 4.4).
  let plateY;
  if (beltA && beltA.y1 - PAVEMENT >= 3.0 && beltA.y1 - PAVEMENT <= 4.2) plateY = beltA.y1;
  else {
    const under = (beltA ? beltA.y0 : groundTop) - 0.8;
    plateY = Math.max(PAVEMENT + 3.0, Math.min(PAVEMENT + 4.2, under));
  }

  const busyAll = [];
  for (const o of ground) busyAll.push([o.u0 - SURROUND, o.u1 + SURROUND, o.y0 - 0.1, o.y1 + SURROUND]);
  if (!blank && seg.N) {
    for (let k = 0; k < seg.N; k++) {
      for (let i = raised ? 0 : 1; i < lv; i++) {
        const w = windowAt(vp, seg, k, i);
        if (w) busyAll.push([w.x0 - SURROUND, w.x1 + SURROUND, base + w.y0 - 0.15, base + w.y1 + 0.45]);
      }
    }
  }
  for (const b of bays) busyAll.push([b.u0 - 0.1, b.u1 + 0.1, b.y0, b.y1 + (b.top ? 1.1 : 0.6)]);
  for (const b of balconies) busyAll.push([b.u0 - 0.1, b.u1 + 0.1, b.y - 0.75, b.y + 1.1]);
  const isFree = (u0, u1, y0, y1) => {
    if (u0 < 0 || u1 > seg.L) return false;
    for (const r of busyAll) if (u0 < r[1] && u1 > r[0] && y0 < r[3] && y1 > r[2]) return false;
    return true;
  };

  return {
    bid: vp.bid,
    id: vp.v.id,
    kind: KIND_NAMES[seg.kind],
    flag: seg.flag,
    ar: vp.st.name,
    a: [seg.ax, seg.ay],
    b: [seg.bx, seg.by],
    dir: [seg.tx, seg.ty],
    normal: [seg.ty, -seg.tx],
    L: seg.L,
    base,
    top,
    blank,
    plinthTop,
    groundTop,
    beltA,
    signBand,
    plateY,
    floors,
    cornice,
    lines,
    axes: { m0: seg.m0 || 0, pitch: seg.a || 0, count: seg.N || 0 },
    ground,
    groundPiers,
    upperPiers,
    bays,
    balconies,
    risalits,
    depthAt,
    isFree,
    vp,
    seg,
  };
}

/**
 * @typedef {Object} FacadeZones
 * @property {WallZones[]} walls every wall run of every drawn volume of the tile
 * @property {(b: Object) => WallZones[]} forBuilding the runs of a Building (all its drawn parts) or of one Part
 * @property {(b: Object, ring: number, edge: number) => WallZones|null} forEdge the run that carries edge `edge`
 *   of ring `ring` of `b.p` (for a Building replaced by parts: the run of the lowest part standing on that edge);
 *   the result also has `s0`, `s1`: where the edge lies along the run, metres
 */

/**
 * Plan a tile once and answer where things may go on its walls.
 * @param {Object} tile decoded Tile of the data format
 * @param {Object} [cityStyle] `manifest.style` (the same object the building worker gets)
 * @returns {FacadeZones}
 */
export function facadeZones(tile, cityStyle) {
  const plan = planTile(tile || {}, cityStyle);
  const walls = [];
  for (const vp of plan.volumes) {
    if (vp.passageOnly) continue;
    for (const seg of vp.segs) {
      if (seg.L < 0.05) continue;
      walls.push(segmentZones(vp, seg));
    }
  }
  const byBid = new Map();
  for (const w of walls) {
    let l = byBid.get(w.bid);
    if (!l) byBid.set(w.bid, (l = []));
    l.push(w);
  }
  const forBuilding = (b) => {
    if (!b) return [];
    const bid = b.b !== undefined ? b.b : b.id;
    const list = byBid.get(bid) || [];
    return b.b !== undefined && b.id !== b.b ? list.filter((w) => w.id === b.id) : list;
  };
  const forEdge = (b, ring, edge) => {
    const r = b && b.p && b.p[ring];
    if (!r) return null;
    const n = r.length >> 1;
    if (!(edge >= 0 && edge < n)) return null;
    const e1 = (edge + 1) % n;
    const ax = r[2 * edge] / 100;
    const ay = r[2 * edge + 1] / 100;
    const bx = r[2 * e1] / 100;
    const by = r[2 * e1 + 1] / 100;
    const el = Math.hypot(bx - ax, by - ay) || 1e-9;
    const tx = (bx - ax) / el;
    const ty = (by - ay) / el;
    const mx = (ax + bx) / 2;
    const my = (ay + by) / 2;
    let best = null;
    let bestScore = Infinity;
    for (const w of forBuilding(b)) {
      if (w.dir[0] * tx + w.dir[1] * ty < 0.98) continue;
      const px = mx - w.a[0];
      const py = my - w.a[1];
      const s = px * w.dir[0] + py * w.dir[1];
      const d = Math.abs(px * w.dir[1] - py * w.dir[0]);
      if (d > 0.25 || s < -0.05 || s > w.L + 0.05) continue;
      // the lowest volume standing on the edge; a dressed run before a blind one
      const score = w.base * 10 + d + (w.kind === 'party' || w.kind === 'passage' ? 0.5 : 0);
      if (score < bestScore) {
        bestScore = score;
        best = w;
      }
    }
    if (!best) return null;
    const s0 = (ax - best.a[0]) * best.dir[0] + (ay - best.a[1]) * best.dir[1];
    const s1 = (bx - best.a[0]) * best.dir[0] + (by - best.a[1]) * best.dir[1];
    return { ...best, s0: Math.max(0, Math.min(s0, s1)), s1: Math.min(best.L, Math.max(s0, s1)) };
  };
  return { walls, forBuilding, forEdge, stats: plan.stats };
}

export { KIND_STREET, KIND_COURT, KIND_PARTY, KIND_PASSAGE, COL_STAIR };
