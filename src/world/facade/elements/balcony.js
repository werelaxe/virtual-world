/**
 * Balconies and bay windows (docs/style/architecture.md 2.3): what breaks the plane of a Petersburg front.
 */
import { SURF_TRIM, SURF_STONE, SURF_PLAIN, SURF_IRON, SURF_METAL, TRIM_PLAIN, TRIM_BALUSTERS, TRIM_MOULD } from '../writer.js';
import { MAT_PLASTER, MAT_PANEL, MAT_GLASS } from '../styles.js';
import { IRON, ZINC } from '../colors.js';
import { hashFloat } from '../../../core/rng.js';
import { COL_WIN } from '../plan.js';
import { KIND_STREET } from '../segments.js';
import { modernBalcony } from './modern.js';

const lin = (c) => c.map((v) => Math.round(Math.pow(v / 255, 2.2) * 255));
const IRON_LIN = lin(IRON);
const ZINC_LIN = lin(ZINC);
/** Soviet balcony screens (architecture.md 5.5). */
const SCREENS = [[159, 183, 198], [169, 192, 166], [217, 207, 154], [201, 199, 191], [184, 111, 85]].map(lin);

/**
 * @param {Object} E emission context @param {Object} seg segment
 * @param {{fi: number, x0: number, x1: number, depth: number, kind: number}} b kind: 0 iron railing on
 *   consoles, 1 stone balustrade, 2 slab with a screen, 3 slab with glass
 */
export function balcony(E, seg, b) {
  // Soviet and contemporary balconies and loggias, with what the present day did to them: elements/modern.js.
  if (b.kind >= 2 && modernBalcony(E, seg, b)) return;
  const { W, vp, level } = E;
  const fl = vp.stack.floors[b.fi];
  if (!fl) return;
  const relief = level === 2;
  const y = fl.y0 + 0.08;
  const t = 0.14;
  const d = b.depth;
  const { x0, x1 } = b;
  const L = E.lin;
  W.wOff = seg.ris && seg.ris[b.k0] && relief ? vp.B.risDepth : 0;
  W.target(E.shell);
  W.cell().win();
  if (b.kind >= 2) W.surf(SURF_PLAIN, MAT_PANEL).col([150, 148, 142]);
  else W.surf(SURF_TRIM).cell(TRIM_MOULD).col(L.trim);
  W.box(x0, x1, y - t, y, 0, d, 31);
  const rh = 1.0;
  if (b.kind === 0) {
    if (relief) {
      // Iron consoles.
      W.target(E.detail);
      W.surf(SURF_IRON).cell(4).col(IRON_LIN);
      const n = x1 - x0 > 2.6 ? 3 : 2;
      for (let i = 0; i < n; i++) {
        const u = x0 + 0.12 + ((x1 - x0 - 0.24) * i) / (n - 1);
        const dd = d * 0.85;
        W.quad([u, y - t - 0.5, 0, u, y - t - 0.5, dd, u, y - t, dd, u, y - t, 0], [-1, 0, 0], [0, 0, dd, 0, dd, 0.5, 0, 0.5]);
        W.quad([u, y - t - 0.5, dd, u, y - t - 0.5, 0, u, y - t, 0, u, y - t, dd], [1, 0, 0], [dd, 0, 0, 0, 0, 0.5, dd, 0.5]);
      }
    }
    W.target(relief ? E.detail : E.shell);
    W.surf(SURF_IRON).cell(vp.B.orn % 4, relief ? 0 : 1).col(IRON_LIN);
    W.face(x0, y, x1, y + rh, d - 0.03, 0, 0, x1 - x0, rh);
    W.quad([x0 + 0.02, y, 0, x0 + 0.02, y, d, x0 + 0.02, y + rh, d, x0 + 0.02, y + rh, 0], [-1, 0, 0], [0, 0, d, 0, d, rh, 0, rh]);
    W.quad([x1 - 0.02, y, d, x1 - 0.02, y, 0, x1 - 0.02, y + rh, 0, x1 - 0.02, y + rh, d], [1, 0, 0], [d, 0, 0, 0, 0, rh, d, rh]);
  } else if (b.kind === 1) {
    W.surf(SURF_TRIM).cell(TRIM_BALUSTERS).col(L.trim);
    W.face(x0, y, x1, y + 0.85, d - 0.04);
    W.side(x0 + 0.03, y, y + 0.85, 0, d, -1);
    W.side(x1 - 0.03, y, y + 0.85, 0, d, 1);
    W.cell(TRIM_PLAIN);
    W.box(x0 - 0.02, x1 + 0.02, y + 0.85, y + 0.95, d - 0.16, d + 0.02, 1 | 8 | 16);
    if (relief) {
      W.target(E.detail);
      const n = x1 - x0 > 2.6 ? 3 : 2;
      for (let i = 0; i < n; i++) {
        const u = x0 + 0.2 + ((x1 - x0 - 0.4) * i) / (n - 1);
        W.surf(SURF_TRIM).cell(TRIM_PLAIN).col(L.trim, 0.92);
        W.box(u - 0.1, u + 0.1, y - t - 0.42, y - t, 0, d * 0.7, 1 | 2 | 4 | 16);
      }
    }
  } else {
    const screen = b.kind === 3 ? [120, 150, 165] : SCREENS[Math.floor(hashFloat('screen', vp.bid) * SCREENS.length)];
    W.surf(b.kind === 3 ? SURF_METAL : SURF_PLAIN, b.kind === 3 ? 1 : MAT_PLASTER).col(screen, b.kind === 3 ? 0.5 : 1);
    W.face(x0, y, x1, y + rh, d);
    W.side(x0, y, y + rh, 0, d, -1);
    W.side(x1, y, y + rh, 0, d, 1);
  }
  W.wOff = 0;
  W.target(E.shell);
}

/** Shape of the end of a bay: 0 a metal roof, 1 a balcony with a door to the floor above (`bays[].top`). */
export const BAY_ROOF = 0;
export const BAY_BALCONY = 1;

/**
 * Windows across one face of a bay window. Every face that can hold a pane is glazed: a slim light on the cheeks,
 * one to three windows between posts on the front (architecture.md 2.3 `bay.rect`, `bay.trap`).
 * @param {number} len length of the face, metres @param {boolean} front the middle face
 * @param {number} pick 0..1, seeded per bay
 * @returns {number}
 */
export function bayAxes(len, front, pick) {
  if (len < 0.55) return 0;
  if (!front) return len > 2.2 ? 2 : 1;
  if (len >= 2.9) return pick < 0.5 ? 3 : 2;
  if (len >= 1.75) return pick < 0.62 ? 2 : 1;
  return 1;
}

/**
 * A bay window: a prism standing out of the wall over floors `f0..f1`, glazed on every storey, on a stepped corbel,
 * with a little cornice of its own and a balcony or a metal roof on top.
 * @param {Function} emitFace `(E, face, f0, f1)` draws the floors of one face (a pseudo segment)
 */
export function bayWindow(E, seg, b, emitFace) {
  const { W, vp, level } = E;
  const st = vp.stack;
  const L = E.lin;
  const fl = st.floors;
  const relief = level === 2;
  const f1 = Math.min(b.f1, st.lv - 1);
  if (b.f0 > f1) return;
  const y0 = fl[b.f0].y0;
  const yTop = fl[f1].y1;
  const c = b.cham;
  const p = b.proj;
  // plan points of the prism in the wall frame (u, w)
  const pts = [b.x0, 0, b.x0 + c, p, b.x1 - c, p, b.x1, 0];
  const nx = seg.ty;
  const ny = -seg.tx;
  const toPlan = (u, w) => [seg.ax + seg.tx * u + nx * w, seg.ay + seg.ty * u + ny * w];
  // mitres of its mouldings: outer corners at the front edges, inner ones at the wall
  const turn = Math.tan(Math.atan2(p, c) / 2);
  const pick = hashFloat('bayaxes', vp.bid, seg.key);
  const trimmed = vp.st.pre1917 || vp.st.housePlan;
  for (let f = 0; f < 3; f++) {
    const [ax, ay] = toPlan(pts[2 * f], pts[2 * f + 1]);
    const [bx, by] = toPlan(pts[2 * f + 2], pts[2 * f + 3]);
    const len = Math.hypot(bx - ax, by - ay);
    if (len < 0.05) continue;
    const N = bayAxes(len, f === 1, pick);
    const m0 = N > 1 ? 0.08 : 0;
    const face = {
      ax, ay, bx, by, tx: (bx - ax) / len, ty: (by - ay) / len, L: len, flag: seg.flag, kind: KIND_STREET, front: true,
      key: (seg.key * 7 + b.k * 3 + f + 1) | 0, N, a: N ? (len - 2 * m0) / N : 0, m0,
      cols: new Uint8Array(N).fill(COL_WIN), ris: new Uint8Array(N), open: [], balc: [], bays: [], prev: -1, next: -1,
      turn0: 0, turn1: 0, archTop: 0, bay: true,
    };
    W.frame(ax, ay, face.tx, face.ty, vp.base, len, vp.H);
    if (N) {
      // Only the floors of the bay; the face has no ground floor of its own.
      const save = vp.raised;
      vp.raised = true;
      emitFace(E, face, b.f0, f1);
      vp.raised = save;
    } else {
      W.target(E.shell);
      W.surf(SURF_PLAIN, vp.wallMat === MAT_GLASS ? MAT_PLASTER : vp.wallMat).cell().win().col(L.wall, 0.96);
      W.face(0, y0, len, yTop, 0);
    }
    const k0 = f === 0 ? -turn : turn;
    const k1 = f === 2 ? -turn : turn;
    W.target(E.shell);
    W.surf(SURF_TRIM).cell(TRIM_PLAIN).win().col(L.trim);
    // the cornice of the bay, and the moulding at its foot
    W.extrude([0, yTop - 0.3, 0.05, yTop - 0.25, 0.05, yTop - 0.13, 0.17, yTop - 0.06, 0.17, yTop + 0.02], 0, len, k0, k1);
    if (relief) {
      W.target(E.detail);
      W.extrude([0, y0 - 0.02, 0.06, y0 + 0.03, 0.06, y0 + 0.11, 0, y0 + 0.17], 0, len, k0, k1);
      // a string course at each floor inside the bay
      if (trimmed) for (let i = b.f0 + 1; i <= f1; i++) W.extrude([0, fl[i].y0 - 0.09, 0.04, fl[i].y0 - 0.06, 0.04, fl[i].y0 + 0.03, 0, fl[i].y0 + 0.06], 0, len, k0, k1);
    }
  }
  W.frame(seg.ax, seg.ay, seg.tx, seg.ty, vp.base, seg.L, vp.H);
  W.target(E.shell);
  W.cell().win();
  // Underside and a corbel in two steps below it.
  W.surf(SURF_TRIM).cell(TRIM_MOULD).col(L.trim, 0.8);
  W.quad([pts[0], y0, 0, pts[6], y0, 0, pts[4], y0, p, pts[2], y0, p], [0, -1, 0]);
  const ins = Math.min(0.35, (b.x1 - b.x0) * 0.18);
  const steps = [
    { y: y0, u0: pts[0], v0: pts[2], v1: pts[4], u1: pts[6], w: p },
    { y: y0 - 0.17, u0: b.x0 + ins * 0.35, v0: b.x0 + ins * 0.35 + c * 0.55, v1: b.x1 - ins * 0.35 - c * 0.55, u1: b.x1 - ins * 0.35, w: p * 0.52 },
    { y: y0 - 0.45, u0: b.x0 + ins, v0: b.x0 + ins, v1: b.x1 - ins, u1: b.x1 - ins, w: 0 },
  ];
  for (let i = 0; i < 2; i++) {
    const a = steps[i];
    const d = steps[i + 1];
    const dy = a.y - d.y;
    const dw = a.w - d.w;
    W.col(L.trim, i ? 0.82 : 0.92);
    W.quad([d.v0, d.y, d.w, d.v1, d.y, d.w, a.v1, a.y, a.w, a.v0, a.y, a.w], [0, -dw, dy]);
    if (d.w > 0) {
      W.quad([d.u0, d.y, 0, d.v0, d.y, d.w, a.v0, a.y, a.w, a.u0, a.y, 0], [-1, -0.5, 0.35]);
      W.quad([d.v1, d.y, d.w, d.u1, d.y, 0, a.u1, a.y, 0, a.v1, a.y, a.w], [1, -0.5, 0.35]);
    } else {
      W.tri([d.u0, d.y, 0, a.v0, a.y, a.w, a.u0, a.y, 0], [-1, -0.5, 0.35]);
      W.tri([d.u1, d.y, 0, a.u1, a.y, 0, a.v1, a.y, a.w], [1, -0.5, 0.35]);
    }
  }
  if (b.top === BAY_BALCONY) bayBalcony(E, pts, yTop + 0.02, c, p);
  else if (yTop < vp.H - 0.1) {
    // A little metal roof, up to the sill of the window above it.
    const above = fl[f1 + 1] && vp.rowsS && vp.rowsS[f1 + 1];
    const rh = Math.min(0.62, Math.max(0.15, Math.min(vp.H - yTop - 0.05, above ? above.y0 - yTop - 0.12 : 9)));
    const e = 0.18;
    W.surf(SURF_METAL).cell().col(ZINC_LIN, 0.8);
    const a1 = b.x0 + c * 0.6 + 0.1;
    const a2 = b.x1 - c * 0.6 - 0.1;
    const y = yTop + 0.02;
    W.quad([pts[2] - e * 0.4, y, p + e, pts[4] + e * 0.4, y, p + e, a2, y + rh, 0, a1, y + rh, 0], [0, p, rh]);
    W.tri([pts[0] - e, y, 0, pts[2] - e * 0.4, y, p + e, a1, y + rh, 0], [-rh, p * 0.6, 0.2]);
    W.tri([pts[4] + e * 0.4, y, p + e, pts[6] + e, y, 0, a2, y + rh, 0], [rh, p * 0.6, 0.2]);
  }
}

/** The balcony on top of a bay window: a floor over the cornice and a railing round its three free sides. */
function bayBalcony(E, pts, y, c, p) {
  const { W, vp, level } = E;
  const L = E.lin;
  const relief = level === 2;
  W.target(E.shell);
  W.surf(SURF_STONE, 1).cell().win().col(L.trim, 0.7);
  W.quad([pts[2] - 0.07, y, p + 0.17, pts[4] + 0.07, y, p + 0.17, pts[6] + 0.17, y, 0, pts[0] - 0.17, y, 0], [0, 1, 0]);
  const stone = !!vp.st.balcony.stone;
  const rh = stone ? 0.9 : 1.0;
  W.target(relief ? E.detail : E.shell);
  if (stone) W.surf(SURF_TRIM).cell(TRIM_BALUSTERS).win().col(L.trim);
  else W.surf(SURF_IRON).cell(vp.B.orn % 4, relief ? 0 : 1).win().col(IRON_LIN);
  const q = [pts[0] + 0.04, 0, pts[2] + 0.03, p - 0.05, pts[4] - 0.03, p - 0.05, pts[6] - 0.04, 0];
  const nrm = [[-p, 0, c], [0, 0, 1], [p, 0, c]];
  for (let i = 0; i < 3; i++) {
    const ua = q[2 * i], wa = q[2 * i + 1], ub = q[2 * i + 2], wb = q[2 * i + 3];
    const len = Math.hypot(ub - ua, wb - wa);
    if (len < 0.1) continue;
    W.quad([ua, y, wa, ub, y, wb, ub, y + rh, wb, ua, y + rh, wa], nrm[i], [0, 0, len, 0, len, rh, 0, rh]);
    // the iron is seen from behind too, over the edge of the slab
    if (!stone) W.quad([ub, y, wb, ua, y, wa, ua, y + rh, wa, ub, y + rh, wb], nrm[i].map((v) => -v), [len, 0, 0, 0, 0, rh, len, rh]);
  }
  if (stone) {
    W.cell(TRIM_PLAIN);
    W.box(q[2] - 0.05, q[4] + 0.05, y + rh, y + rh + 0.1, p - 0.2, p + 0.02, 31);
  }
  W.target(E.shell);
  W.cell().win();
}
