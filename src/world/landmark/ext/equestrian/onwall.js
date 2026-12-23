/** Ornament modelled against a flat wall, laid round a curved one. */

/**
 * Bend what was drawn since vertex `from`: it was modelled facing +z with the wall at z = 0, x along it. Afterwards x runs along the
 * curved wall and z stands square on it.
 * @param {import('../../kit/geo.js').Geo} g
 * @param {number} from `g.nv` before the ornament was drawn (in a frame that is only raised and scaled, not turned)
 * @param {(u: number) => {p: number[], n: number[]}} at the point `[x, z]` of the wall `u` metres to the right of the middle of the
 *   ornament as one faces it, and its direction `[nx, nz]` outwards
 */
export function bendOn(g, from, at) {
  const P = g.pos, N = g.nrm;
  for (let i = from; i < g.nv; i++) {
    const a = i * 3, z = P[a + 2], w = at(P[a]), [nx, nz] = w.n, x1 = N[a], z1 = N[a + 2];
    P[a] = w.p[0] + nx * z;
    P[a + 2] = w.p[1] + nz * z;
    N[a] = nz * x1 + nx * z1;
    N[a + 2] = -nx * x1 + nz * z1;
  }
}
