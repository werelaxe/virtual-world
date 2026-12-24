/**
 * Where everything of the two Rostral Columns stands, shared by the columns (`rostral-columns.js`) and by the sculpture at their feet
 * (`rostral-rivers-north.js`, `rostral-rivers-south.js`). Frame of the pair: origin half-way between the columns, +z = azimuth 59° (the axis of the Exchange,
 * towards the river), +x = 329° (north). The frame of one column is the same, moved to its centre.
 *
 * Both columns stand the same way round: the women look south, the men north (photographs: docs/style/landmarks.md §3.11, "What the photographs say").
 */

/** The origin of the pair, planar metres, and the azimuth of +z. */
export const AT = { e: -546.86, n: 540.73 }, FACING = 59;

/** Column centres (OSM outlines) and who sits before them. */
export const COLS = {
  north: { id: -19710429, x: 101.43, z: 0.34, woman: 'volga', man: 'dnieper' },
  south: { id: -3084697, x: -101.7, z: -0.18, woman: 'neva', man: 'volkhov' },
};

/** The planar point of a place in the frame of the pair. */
export function planar(x, z) {
  const a = (FACING * Math.PI) / 180, s = Math.sin(a), c = Math.cos(a);
  return { e: AT.e + z * s - x * c, n: AT.n + z * c + x * s };
}

/** Heights, metres: the paving round the base, the ledge, the slab the figures sit on, the top of the pedestal, of the drum, of the shaft, of the platform. */
export const H = { terrace: 0.2, ledge: 1.42, slab: 2.2, ped: 5.65, drum: 6.9, shaft: 26.2, cap: 27.35, plat: 28.3, bowl: 31.1 };
/** Half the side of the pedestal; the slab; how far the ledge and the step reach from the pedestal, and half their width. */
export const PED = 3.05, BASE = { w: 5.8, d: 5.8 }, LEDGE = { out: 5.0, half: 3.15 }, STEP = { out: 4.15, half: 2.3 };
/** Radii of the shaft at its foot and top. */
export const R0 = 1.95, R1 = 1.58;
/** The three pairs of prows on the shaft: the height of the band under the rail, the axis (90: over the rivers), which of the two kinds. */
export const TIERS = [{ y: 12.5, turn: 90, kind: 'boar' }, { y: 18.1, turn: 0, kind: 'mask' }, { y: 23.7, turn: 90, kind: 'boar' }];
/** The radius of the shaft at a height. */
export const radiusAt = (y) => R0 + ((R1 - R0) * (y - H.drum)) / (H.shaft - H.drum);
/** The terrace: half sides and the notches of its corners. */
export const TER = { x: 10.96, z: 8.9, nx: 2.05, nz: 3.1 };

/** The green of the copper: prows, anchors, capital, oars. */
export const GREEN = '#56805A';
/** Metres to one unit of the rivers' clay; how far below the slab the front foot of each stands (in the clay's units). */
export const CLAY = 2.75, DROP = { volga: 0.11, neva: 0.12, dnieper: 0.13, volkhov: 0.125 };
/** The prows: metres to a unit of clay. The sirens' y = 0 is the slab, z = 0 the pedestal; on the shaft y = 0 is the band, z = 0 the shaft. */
export const SIREN = 2.2;

/** Granite bollards on the terrace: `[x, z]` in order round it, for the chains between them. */
export function bollards() {
  const q = 0.55, X = TER.x - q, Z = TER.z - q, a = TER.x - TER.nx - q, b = TER.z - TER.nz - q, out = [];
  const line = (x0, z0, x1, z1, n) => { for (let i = 0; i < n; i++) out.push([x0 + ((x1 - x0) * i) / n, z0 + ((z1 - z0) * i) / n]); };
  line(X, b, X, -b, 3); line(X, -b, a, -b, 1); line(a, -b, a, -Z, 1); line(a, -Z, -a, -Z, 5); line(-a, -Z, -a, -b, 1); line(-a, -b, -X, -b, 1);
  line(-X, -b, -X, b, 3); line(-X, b, -a, b, 1); line(-a, b, -a, Z, 1); line(-a, Z, a, Z, 5); line(a, Z, a, b, 1); line(a, b, X, b, 1);
  return out;
}
