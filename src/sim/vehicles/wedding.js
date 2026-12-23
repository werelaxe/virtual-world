/**
 * What a wedding car wears (life.md §3.3: "ribbons and rings on the roof"): two gilt rings, one through the other,
 * on a white pad with flowers across the roof; ribbons from the badge over the bonnet to the foot of the
 * windscreen and a posy where they meet; a bow on the door handles. Pure, called by `buildBody` (build.js).
 *
 * The ribbons are `MAT.ACCENT`: the second colour of the look. The mid level keeps the rings, the ribbons and the
 * posy in a few triangles, so that the car is still a wedding car across the square; the far one has none.
 */
import { MAT } from './catalog.js';

const PETALS = [MAT.WHITE, MAT.ACCENT, MAT.WHITE, MAT.ACCENT, MAT.WHITE, MAT.WHITE];

/** Height of the skin at `x` (over the bonnet, the roof) on a cross-section `ring` (build.js `section`). */
function skinY(ring, x) {
  for (let i = ring.length - 1; i > 0; i--) {
    const a = ring[i];
    const b = ring[i - 1];
    if (x >= a[0] && x <= b[0]) return b[0] > a[0] ? a[1] + ((b[1] - a[1]) * (x - a[0])) / (b[0] - a[0]) : Math.max(a[1], b[1]);
  }
  return ring[ring.length - 1][1];
}

/** A ring of radius `R` and thickness `r` standing at `c`, its axis turned by `yaw` from the length of the car. */
function ring(soup, c, R, r, yaw, n, m, code) {
  const cy = Math.cos(yaw);
  const sy = Math.sin(yaw);
  const P = (i, j) => {
    const a = (i / n) * Math.PI * 2;
    const b = (j / m) * Math.PI * 2;
    const k = R + r * Math.cos(b);
    // in the ring's plane (across, up), then along its axis
    const q = k * Math.sin(a);
    const h = k * Math.cos(a);
    const w = r * Math.sin(b);
    const nq = Math.cos(b) * Math.sin(a);
    const nh = Math.cos(b) * Math.cos(a);
    const nw = Math.sin(b);
    return [[c[0] + q * cy + w * sy, c[1] + h, c[2] - q * sy + w * cy], [nq * cy + nw * sy, nh, -nq * sy + nw * cy]];
  };
  for (let i = 0; i < n; i++) {
    for (let j = 0; j < m; j++) {
      const [a, na] = P(i, j);
      const [b, nb] = P(i, j + 1);
      const [d, nd] = P(i + 1, j + 1);
      const [e, ne] = P(i + 1, j);
      soup.triN(a, na, b, nb, d, nd, code);
      soup.triN(a, na, d, nd, e, ne, code);
    }
  }
}

/** Half a rounded solid sitting on the skin: a flower, a pad. `n` sides, open below. */
function dome(soup, c, r, code, n) {
  const P = (k, h) => {
    const a = (k / n) * Math.PI * 2;
    const q = Math.sqrt(1 - h * h);
    const v = [q * Math.sin(a), h, q * Math.cos(a)];
    const m = [v[0] / r[0], v[1] / r[1], v[2] / r[2]];
    const l = Math.hypot(m[0], m[1], m[2]);
    return [[c[0] + v[0] * r[0], c[1] + v[1] * r[1], c[2] + v[2] * r[2]], [m[0] / l, m[1] / l, m[2] / l]];
  };
  const [t, nt] = [[c[0], c[1] + r[1], c[2]], [0, 1, 0]];
  for (let k = 0; k < n; k++) {
    const [a, na] = P(k, 0);
    const [b, nb] = P(k + 1, 0);
    const [d, nd] = P(k + 1, 0.72);
    const [e, ne] = P(k, 0.72);
    soup.triN(a, na, b, nb, d, nd, code);
    soup.triN(a, na, d, nd, e, ne, code);
    soup.triN(e, ne, d, nd, t, nt, code);
  }
}

/**
 * @param {Object} soup the triangles of the body (build.js `Soup`)
 * @param {import('./catalog.js').BodyDef} b @param {{cowl: number, wsEnd: number, axles: number[]}} info
 * @param {boolean} near the nearest level
 * @param {(u: number) => {ring: number[][], hw: number, belt: number}} section the cross-section at `u`
 */
export function dressWedding(soup, b, info, near, section) {
  const L2 = b.L / 2;
  // the ribbons: from the middle of the nose, spreading to the corners of the windscreen
  const from = soup.tris;
  const n = near ? 5 : 2;
  const u0 = 0.2;
  const u1 = info.cowl - 0.06;
  const w = near ? 0.035 : 0.045;
  const at = (k) => {
    const t = k / n;
    const u = u0 + (u1 - u0) * t;
    const sec = section(u);
    const x = 0.05 + (sec.hw - 0.3) * t;
    const pt = (px) => [px, skinY(sec.ring, px) + 0.008, u - L2];
    return [pt(x - w), pt(x + w)];
  };
  for (let k = 0; k < n; k++) {
    const [a, c] = at(k);
    const [d, e] = at(k + 1);
    soup.quad(a, d, e, c, MAT.ACCENT);
  }
  if (near) {
    // a bow on the handle of the front door
    const u = b.doors[1] - 0.24;
    const sec = section(u);
    const y = sec.belt - 0.11;
    const x = sec.hw + 0.012;
    const z = u - L2;
    for (const s of [-1, 1]) {
      soup.tri(x, y, z, x + 0.012, y + 0.05, z + s * 0.085, x + 0.012, y - 0.03, z + s * 0.095, MAT.ACCENT);
      soup.tri(x, y, z, x + 0.012, y - 0.03, z + s * 0.095, x + 0.012, y + 0.05, z + s * 0.085, MAT.ACCENT);
      soup.tri(x, y, z, x, y - 0.17, z + s * 0.06, x, y - 0.18, z + s * 0.02, MAT.ACCENT);
      soup.tri(x, y, z, x, y - 0.18, z + s * 0.02, x, y - 0.17, z + s * 0.06, MAT.ACCENT);
    }
  }
  soup.mirrorFrom(from);
  // the posy where the ribbons meet
  {
    const u = 0.42;
    const y = skinY(section(u).ring, 0);
    const z = u - L2;
    if (near) for (let k = 0; k < 6; k++) dome(soup, [k < 5 ? 0.064 * Math.sin(k * 1.257) : 0, y + (k < 5 ? 0 : 0.022), z + (k < 5 ? 0.064 * Math.cos(k * 1.257) : 0)], [0.045, 0.05, 0.045], PETALS[k], 5);
    else dome(soup, [0, y, z], [0.11, 0.06, 0.11], MAT.WHITE, 5);
  }
  // the rings on the front of the roof, their pad across it
  {
    const u = info.wsEnd + 0.38;
    const y = skinY(section(u).ring, 0);
    const z = u - L2;
    dome(soup, [0, y - 0.004, z], [0.31, 0.045, 0.11], MAT.WHITE, near ? 10 : 6);
    const R = 0.14;
    const cy = y + 0.02 + R;
    for (const s of [-1, 1]) ring(soup, [s * 0.085, cy, z], R, near ? 0.018 : 0.023, -s * 0.5, near ? 14 : 7, near ? 4 : 3, MAT.GOLD);
    if (near) for (let k = 0; k < 6; k++) dome(soup, [-0.25 + 0.1 * k, y + 0.022, z + (k % 2 ? 0.055 : -0.055)], [0.042, 0.045, 0.042], PETALS[(k + 1) % 6], 5);
  }
}
