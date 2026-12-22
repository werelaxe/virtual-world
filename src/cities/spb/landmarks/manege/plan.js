/**
 * The terrace before the portico of the Manege: shared by the hall (`manege.js`, which draws it) and the Dioscuri
 * (`manege-dioscuri.js`, which stand on it). Metres in the frame of the hall: +z = towards the avenue, x to the right
 * of a viewer inside looking out.
 *
 * The lines are those of the map: the retaining walls and the flight of steps of OSM around the portico (2 cm off here
 * at most). The height is read off a day photograph of the pavement side (Commons, 2016): 1.15 to 1.2 m, nine steps.
 */

/** Floor of the terrace and of the portico over the pavement. */
export const TERRACE = 1.17;
export const STEPS = Object.freeze({ n: 9, x0: -7.85, x1: 10.55, z0: 69.5, z1: 74.3 });
/** The two blocks beside the steps, each under a Dioscurus. */
export const FLANKS = Object.freeze([[-14.8, STEPS.x0, STEPS.z0, STEPS.z1], [STEPS.x1, 17.4, STEPS.z0, STEPS.z1]]);
/** The wider part behind them, with a ramp down along each long wall of the hall. */
export const WIDE = Object.freeze({ x0: -17.5, x1: 19.35, z0: 54.2, z1: 69.5, ramp: 7 });

/** Middle of each group: the two `artwork=statue` nodes «Диоскур» of OSM. */
export const DIOSCURI = Object.freeze({ south: [-11.3, 72.1], north: [13.9, 71.9] });

/** The pedestal of a Dioscurus: grey granite courses from the terrace up, a white marble slab on top. */
export const PED = Object.freeze({ base: 2.62, die: 2.33, h: 1.95, slab: 0.19, slabW: 2.16, slabD: 2.2 });
