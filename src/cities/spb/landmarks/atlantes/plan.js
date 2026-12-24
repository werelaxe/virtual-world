/**
 * The porch of the New Hermitage on Millionnaya (Leo von Klenze, 1842–1851) in numbers, shared by the building
 * (`atlantes.js`, which draws the porch) and by its ten giants (`atlantes-giants.js`, a model of their own).
 *
 * Measured on the map (outline of the porch, its passage, ramps and steps) and on photographs taken straight at the front:
 * a covered carriage drive as high as the ground floor, open on three sides, on a podium of red granite as tall as a man's eyes.
 * Four piers carry its front, a narrow one at each corner and a double one on either side of the middle, and leave three
 * openings; at each end a fourth and a fifth, for the carriages. In every opening two giants stand face to face with their backs
 * against the stone: ten in all, six under the front and two under each end.
 *
 * Frame: x along the wall from its left end to the right as seen from the street, 0 the middle of the porch; z = 0 the wall, the
 * street on +z; y = 0 the pavement.
 */

/** The run of the wall on Millionnaya, planar metres (outline of relation 1202918), and the middle of the porch along it. */
export const RUN = { a: [75.44, 223.52], b: [125.72, 261.69], mid: -0.3 };

export const P = {
  half: 10.1, depth: 5.45,          // to the outer faces of the piers
  floor: 1.35,                       // the podium over the pavement
  pier: 0.95, thick: 0.75,          // a pier (its front, its depth)
  inner: [2.3, 5.0],                 // the double pier: from the middle opening to the side one
  wallPier: 0.5,                     // the piers at the wall
  soffit: 6.0, arch: 0.46, frieze: 0.86, cornice: 0.62, out: 0.55,      // over the floor: the beam and its three parts
  ped: { w: 0.95, d: 0.95, h: 1.15, slab: 0.2 },
  scale: 4.9 / 1.904, back: 0.335,   // metres of the giant for one of the clay; from the pier to his axis
  ramp: 10.5, rampZ: [0.55, 4.65],   // the drive outside the porch
  stairs: { z: [5.95, 8.3], half: 2.35, n: 10, run: 0.36 },
};

/** Where the ten stand: the face of the stone behind each and the way he looks (degrees from +z towards +x). */
export const GIANTS = (() => {
  const z = P.depth - P.thick / 2, x = P.half - P.thick / 2, out = [];
  for (const s of [-1, 1]) {
    out.push({ x: s * (P.half - P.pier), z, ry: -90 * s }, { x: s * P.inner[1], z, ry: 90 * s }, { x: s * P.inner[0], z, ry: -90 * s });
    out.push({ x: s * x, z: P.wallPier, ry: 0 }, { x: s * x, z: P.depth - P.thick, ry: 180 });
  }
  return out;
})();

/** A point `d` metres in front of the stone behind a giant. */
export const before = (o, d) => { const a = (o.ry * Math.PI) / 180; return [o.x + Math.sin(a) * d, o.z + Math.cos(a) * d]; };

/** The two lanterns on brackets beside the door: x, y, z of the foot of the glass. */
export const LANTERNS = [[-5.75, P.floor + 2.5, 0.75], [5.75, P.floor + 2.5, 0.75]];

/** The wreaths of the frieze: metres apart, how many on the front and on each end. */
export const WREATHS = { pitch: 1.8, front: 11, side: 3 };
