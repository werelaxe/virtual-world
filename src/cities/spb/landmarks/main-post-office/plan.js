/**
 * Main Post Office: the mapped outline, the heights and the axes every other file of the model takes from here.
 *
 * Heights and rhythm were read off orthophotos of three photographs (PastVu 1216661, 2711686 and 117730, cameras solved on
 * the mapped corners) and checked against people at the wall on a fourth (236338): ± 0.4 m on the eaves.
 */

const AT = { e: -836, n: -737 }, FACING = 149.94;
const RAD = Math.PI / 180, SF = Math.sin(FACING * RAD), CF = Math.cos(FACING * RAD);
export const at = AT, facing = FACING;
export const local = (e, n) => {
  const de = e - AT.e, dn = n - AT.n;
  return [-de * CF + dn * SF, de * SF + dn * CF];
};
export const len = (a, b) => Math.hypot(b[0] - a[0], b[1] - a[1]);

/**
 * The outline from the south-west corner along Pochtamtskaya, Pochtamtsky lane and the back street, left to right seen from
 * outside; the last side (from N to 0) is the party wall in the west.
 */
export const RING = [
  [-838.3, -799.17], [-829.34, -793.87], [-829.89, -792.93], [-814.87, -784.1], [-814.2, -785.23], [-802.54, -778.48], [-803.29, -777.31],
  [-788.34, -768.53], [-787.57, -769.83], [-777.72, -764.05], [-783.26, -754.53], [-784.21, -755.08], [-802.53, -723.61], [-801.45, -722.99],
  [-807.92, -711.87], [-809.01, -712.5], [-827.62, -680.53], [-826.5, -679.88], [-832.05, -670.35], [-841.43, -675.91], [-840.77, -677.02],
  [-855.86, -685.95], [-856.52, -684.84], [-868.14, -691.72], [-867.46, -692.87], [-882.92, -702.03], [-883.6, -700.88], [-893.11, -706.5],
].map((p) => local(...p));
export const PARTY = [RING[RING.length - 1], local(-869.45, -746.44), RING[0]];
export const YARD = [[-869.12, -707.25], [-842.24, -691.47], [-833.96, -705.33], [-860.6, -720.87]].map((p) => local(...p));
/** The gallery over the street: K, J = its long side to the square (left to right), J2, K2 = the one to the west. */
export const GALLERY = { K: local(-820.12, -809.75), J: local(-829.34, -793.87), J2: local(-833.8, -796.48), K2: local(-824.59, -812.34) };

export const Y = {
  base: 0.4, plinth: 1.3, impost: 2.62, impostTop: 2.92, spring: 3.4, arch: 4.42, string: 5.05, belt: 5.52, foot: 5.72,
  sill2: 6.7, head2: 9.6, band: 10.84, sill3: 11.0, head3: 12.32, cap: 12.55, frieze: 12.95, bed: 13.14, corona: 13.34, eave: 13.93, ridge: 17.35,
};
/** The upper wall stands this far behind the rusticated ground floor. */
export const BACK = 0.2;
/** The arches of the ground floor and the windows over them. */
export const ARCH = { w: 1.8, band: 0.25 };
export const F2 = { w: 1.35, y: Y.sill2, h: Y.head2 - Y.sill2 }, F3 = { w: 1.35, y: Y.sill3, h: Y.head3 - Y.sill3 };

const row = (first, n, step) => Array.from({ length: n }, (_, i) => first + i * step);
const bays = (l) => { const n = Math.round(l / 3.4); return row((l - (n - 1) * 3.3) / 2, n, 3.3); };
const three = (l, step = 3.35) => row(l / 2 - step, 3, step);
/**
 * One entry per side of RING: `kind` 'risalit' (three axes, no order), 'recess' (pilasters between the axes, modillions), 'portico',
 * 'jog' (the short returns). `gate`: the axis next to the portico goes down to the ground; `blind`: a niche in place of a window.
 */
export const SIDES = RING.slice(0, -1).map((a, i) => {
  const l = len(a, RING[i + 1]), s = { i, a, b: RING[i + 1], len: l };
  if (i === 0) return { ...s, kind: 'risalit', axes: [2.6] };
  if (i === 2) return { ...s, kind: 'recess', axes: row(l - 15.75, 5, 3.3), gate: 4 };
  if (i === 4) return { ...s, kind: 'portico', axes: [] };
  if (i === 6) return { ...s, kind: 'recess', axes: row(2.55, 5, 3.3), gate: 0 };
  if (i === 8) return { ...s, kind: 'risalit', axes: three(l), rail: 1 };
  if (i === 9) return { ...s, kind: 'risalit', axes: three(l), blind: 1 };
  if (l < 2) return { ...s, kind: 'jog', axes: [] };
  if (l < 15) return { ...s, kind: 'risalit', axes: three(l), rail: 1 };
  return { ...s, kind: 'recess', axes: bays(l) };
});
/** The portico: three portals, over them four columns, the middle pair wide apart; `back` = the wall behind them. */
export const PORTICO = { side: 4, len: SIDES[4].len, arches: [{ x: 2.53, r: 0.91 }, { x: 6.735, r: 1.65 }, { x: 10.94, r: 0.91 }], columns: [0.9, 4.2, 9.27, 12.57], back: 1.55, d: 0.98 };

/** A closed ring moved out by `d` with mitred corners. */
export function offset(ring, d) {
  const n = ring.length;
  return ring.map((p, i) => {
    const a = ring[(i + n - 1) % n], b = ring[(i + 1) % n], u = [p[0] - a[0], p[1] - a[1]], v = [b[0] - p[0], b[1] - p[1]];
    const lu = Math.hypot(...u), lv = Math.hypot(...v), nu = [-u[1] / lu, u[0] / lu], nv = [-v[1] / lv, v[0] / lv];
    const k = 1 + nu[0] * nv[0] + nu[1] * nv[1];
    return [p[0] + ((nu[0] + nv[0]) * d) / k, p[1] + ((nu[1] + nv[1]) * d) / k];
  });
}

/** The street sides moved out by `d` while the two ends stay on the party wall. */
export function streetLine(d) {
  const out = offset(RING, d), n = RING.length;
  for (const [i, a, b] of [[0, RING[0], RING[1]], [n - 1, RING[n - 2], RING[n - 1]]]) {
    const l = len(a, b);
    out[i] = [RING[i][0] - ((b[1] - a[1]) * d) / l, RING[i][1] + ((b[0] - a[0]) * d) / l];
  }
  return out;
}
