/**
 * Small rounded solids shared by the car and the transit builders (pure, no three.js): a superquadric "rounded
 * box" for mirror housings and similar parts, emitted as triangles with smooth normals through a callback, so
 * that each builder keeps its own vertex layout.
 *
 * ```js
 * roundedBox({ c: [x, y, z], r: [rx, ry, rz], e: 0.45, lat: 6, lon: 10, flatBack: 0.4 },
 *   (a, na, b, nb, c, nc, back) => soup.triN(a, na, b, nb, c, nc, back ? MAT.CHROME : MAT.TRIM));
 * ```
 */

const sgnPow = (v, e) => (v < 0 ? -Math.pow(-v, e) : Math.pow(v, e));

/**
 * A superquadric: |x/rx|^(2/e) + |y/ry|^(2/e) + |z/rz|^(2/e) = 1 (e = 1 an ellipsoid, small e a box with
 * rounded edges). With `flatBack` the +z side is cut flat at `c.z + flatBack * rz` (a mirror's glass face);
 * triangles lying in that face are passed with `back = true`. `skew` shears the solid: x += skew[0] * y,
 * z += skew[1] * y (a housing that leans).
 * @param {{c: number[], r: number[], e?: number, lat?: number, lon?: number, flatBack?: number, skew?: number[]}} o
 * @param {(a: number[], na: number[], b: number[], nb: number[], c: number[], nc: number[], back: boolean) => void} emit
 *   called with counter-clockwise (seen from outside) triangles
 */
export function roundedBox(o, emit) {
  const [cx, cy, cz] = o.c;
  const [rx, ry, rz] = o.r;
  const e = o.e || 0.5;
  const lat = o.lat || 6;
  const lon = o.lon || 10;
  const cut = o.flatBack !== undefined ? cz + o.flatBack * rz : Infinity;
  const sk = o.skew || [0, 0];
  const grid = [];
  for (let i = 0; i <= lat; i++) {
    const u = -Math.PI / 2 + (Math.PI * i) / lat;
    const cu = Math.cos(u);
    const su = Math.sin(u);
    const row = [];
    for (let j = 0; j <= lon; j++) {
      const v = -Math.PI + (2 * Math.PI * j) / lon;
      const cv = Math.cos(v);
      const sv = Math.sin(v);
      const px = rx * sgnPow(cu, e) * sgnPow(cv, e);
      const py = ry * sgnPow(su, e);
      let pz = rz * sgnPow(cu, e) * sgnPow(sv, e);
      // normal of the superquadric: gradient (|x|^(2/e-1) sign / r ...)
      const g = (p, r) => {
        const t = Math.abs(p / r);
        return (Math.sign(p) * Math.pow(t, 2 / e - 1)) / r;
      };
      let nx = g(px, rx);
      let ny = g(py, ry);
      let nz = g(pz, rz);
      let flat = false;
      if (cz + pz > cut) {
        pz = cut - cz;
        nx = 0;
        ny = 0;
        nz = 1;
        flat = true;
      }
      const l = Math.hypot(nx, ny, nz) || 1;
      row.push({ p: [cx + px + sk[0] * py, cy + py, cz + pz + sk[1] * py], n: [nx / l, ny / l, nz / l], flat });
    }
    grid.push(row);
  }
  for (let i = 0; i < lat; i++) {
    for (let j = 0; j < lon; j++) {
      const a = grid[i][j];
      const b = grid[i][j + 1];
      const c = grid[i + 1][j + 1];
      const d = grid[i + 1][j];
      const back = a.flat && b.flat && c.flat && d.flat;
      // longitude runs -x -> -z -> +x -> +z (counter-clockwise seen from above), latitude bottom -> top:
      // (a, b, c) is counter-clockwise seen from outside
      tri(a, c, b, back, emit);
      tri(a, d, c, back, emit);
    }
  }
}

function tri(a, b, c, back, emit) {
  const ux = b.p[0] - a.p[0];
  const uy = b.p[1] - a.p[1];
  const uz = b.p[2] - a.p[2];
  const vx = c.p[0] - a.p[0];
  const vy = c.p[1] - a.p[1];
  const vz = c.p[2] - a.p[2];
  const fx = uy * vz - uz * vy;
  const fy = uz * vx - ux * vz;
  const fz = ux * vy - uy * vx;
  if (fx * fx + fy * fy + fz * fz < 1e-14) return;
  // in the flat face use the face normal; elsewhere the smooth ones (wound to match them)
  const d = fx * (a.n[0] + b.n[0] + c.n[0]) + fy * (a.n[1] + b.n[1] + c.n[1]) + fz * (a.n[2] + b.n[2] + c.n[2]);
  if (d < 0) emit(a.p, a.n, c.p, c.n, b.p, b.n, back);
  else emit(a.p, a.n, b.p, b.n, c.p, c.n, back);
}
