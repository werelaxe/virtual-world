/**
 * Hotel Astoria: the plan, the heights and the rhythm of the fronts. Pure data, worker-safe.
 *
 * The plan is the baked outline; the heights and the axes were measured on three photographs whose cameras were solved
 * together (the west front from the colonnade of St Isaac's, 1996; the corner from the garden, 1992; the entrance, 1988).
 * Metres above the pavement; local frame: +z = out of the west front onto the square, +x = south along it.
 */
export const AT = { e: -376, n: -668 };
export const FACING = 270.5;

const RAD = Math.PI / 180, SF = Math.sin(FACING * RAD), CF = Math.cos(FACING * RAD);
/** A planar point (east, north) in the local frame `[x, z]`. */
export const local = (e, n) => {
  const de = e - AT.e, dn = n - AT.n;
  return [-de * CF + dn * SF, de * SF + dn * CF];
};

/** N = the joint with the Angleterre, W and E = the two ends of the corner face, S = the joint with Bolshaya Morskaya 37. */
export const N = local(-398.3, -635.49), W = local(-398.94, -696.57), E = local(-388.08, -704.27), S = local(-336.82, -681.26);
/** The outline behind the street fronts, from S round the back to N. */
export const BACK = [S, local(-359.23, -647.77), local(-368.35, -634.29), local(-384.91, -642), local(-384.84, -636.99), local(-387.75, -631.24), N];
export const COURT = [[-381.49, -679.28], [-380.59, -659.39], [-368.93, -654.83], [-360.82, -673.13], [-380.42, -681.46]].map((p) => local(...p));
/** The outer edge of the bowed terrace, from W to E. */
export const TERRACE = [W, local(-399.02, -699.21), local(-397.68, -702.6), local(-394.11, -704.98), local(-390.85, -705.32), E];

export const Y = {
  belt: 7.6, plaster: 7.9, frieze: 18.72, cornice: 19.95, attic: 22.35, cornice2: 22.95, parapet: 23.8,
  terrace: 5.0, mansard: 26.65, gutter: 27.0, upper: 27.32, ridge: 29.7, court: 25.4,
};

/** The profile of the roof as `[metres in from the front, height]`: bell-cast mansard, the walk with its railing, the upper slope, the court side. */
export const ROOF = {
  steep: [[0.45, 23.0], [0.72, 23.35], [0.92, 24.2], [1.9, 26.65]],
  walk: [[1.9, 26.65], [3.95, 26.95]],
  upper: [[3.7, 27.32], [8.8, 29.7]],
  back: [[8.8, 29.7], [12.25, 28.05], [18.0, 25.4]],
};

/**
 * The rhythm of a street front. `axes`: windows; `third`: what crowns and carries the window of the third floor: `P` a shelf with
 * a round relief, `G` a panel with a festoon and a little head, `S` the great window with two putti over the entrance; a small
 * letter has a sill on brackets instead of the balcony. `panel`: between the fourth and the fifth floor, `B` = fluted with a
 * cartouche. `piers`: what stands between axis i and i + 1: `f` a fluted pilaster, `p` a plain one, `d` plain with a drainpipe.
 */
export const WEST = {
  len: Math.hypot(W[0] - N[0], W[1] - N[1]),
  axes: [2.87, 7.08, 11.24, 15.42, 19.6, 23.86, 28.09, 32.36, 36.6, 40.8, 45.13, 49.45, 53.79, 58.15],
  third: 'GGPPPgPGSGPgPP',
  panel: 'AABBBAAABAAABB',
  piers: 'dffffdpffpdff',
  ground: 'GAAAAAANENAAAA',
  endPiers: [null, 'f'],
  pipes: [5.0, 25.95, 47.3],
  atticPipes: [1.6, 8.3, 16.5, 25, 33.5, 41.9, 50.7, 59.7],
};
export const SOUTH = {
  len: Math.hypot(S[0] - E[0], S[1] - E[1]),
  axes: Array.from({ length: 14 }, (_, i) => 2.45 + i * 3.93),
  third: 'PPgGgPPPPPpGgP',
  panel: 'BBAAABBBBBAAAB',
  piers: 'ffffdffffdfff',
  ground: 'WWWWWWWCWWWWWW',
  endPiers: ['s', 's'],
  pipes: [0.4, 20.1, 39.75, 55.75],
  atticPipes: [1.2, 9.5, 17.3, 25.3, 33, 40.7, 48.2, 54.6],
};

const cross = (p, u, q, v) => {
  const d = u[0] * v[1] - u[1] * v[0];
  const t = ((q[0] - p[0]) * v[1] - (q[1] - p[1]) * v[0]) / d;
  return [p[0] + u[0] * t, p[1] + u[1] * t];
};
const line = (a, b, d) => {
  const l = Math.hypot(b[0] - a[0], b[1] - a[1]), u = [(b[0] - a[0]) / l, (b[1] - a[1]) / l];
  return [[a[0] + u[1] * d, a[1] - u[0] * d], u]; // moved in by d (outwards is (-uz, ux))
};
/** The four corners of the street fronts moved in by `d`: the end at N slides along the party wall, the end at S along its own. */
export function rail(d) {
  const w = line(N, W, d), c = line(W, E, d), s = line(E, S, d);
  const nLine = d <= 10.55 ? [N, BACK[5]] : [BACK[4], BACK[3]];
  const n0 = d <= 10.55 ? cross(w[0], w[1], N, [nLine[1][0] - N[0], nLine[1][1] - N[1]]) : [w[0][0] + w[1][0] * 5.5, w[0][1] + w[1][1] * 5.5];
  const s0 = cross(s[0], s[1], S, [BACK[1][0] - S[0], BACK[1][1] - S[1]]);
  let a = cross(w[0], w[1], c[0], c[1]), b = cross(c[0], c[1], s[0], s[1]);
  if ((b[0] - a[0]) * c[1][0] + (b[1] - a[1]) * c[1][1] <= 0.02) a = b = cross(w[0], w[1], s[0], s[1]);
  return [n0, a, b, s0];
}

export function materials(k) {
  const K = k.KIND, P = k.PATTERN;
  return {
    granite: k.mat(K.stone, '#8B7D6F', { pattern: P.ashlar, param: 47 }),
    smooth: k.mat(K.stone, '#918276'),
    wall: k.mat(K.plaster, '#947059'),
    pier: k.mat(K.plaster, '#8F6C55'),
    relief: k.mat(K.plaster, '#9B785F'),
    ledge: k.mat(K.plaster, '#A0806A'),
    court: k.mat(K.plaster, '#B2A087'),
    frame: k.mat(K.wood, '#B99B73'),
    timber: k.mat(K.wood, '#9A5B2A'),
    dark: k.mat(K.wood, '#5B3A22'),
    iron: k.mat(K.flat, '#1C1F1E'),
    canopy: k.mat(K.flat, '#27382F'),
    awning: k.mat(K.flat, '#97161F'),
    gold: k.M.gold,
    gilt: k.mat(K.flat, '#D2A94E', { flood: 1.5 }),
    brass: k.mat(K.flat, '#A98B4E'),
    pipe: k.mat(K.plaster, '#BFAB8C'),
    gap: k.mat(K.roof, '#7E8385'),
    metal: k.mat(K.roof, '#A9ADAE'),
    roof: k.mat(K.roof, '#A4A9AB', { pattern: P.seams, param: 62, flood: 0.35 }),
    white: k.mat(K.flat, '#F2F2EE', { flood: 1.6 }),
  };
}
