/** The body test of the traffic: two oriented rectangles on the ground (no dependencies). */

/**
 * Does the body of `c` stretched `ext` metres forwards overlap the body of `o`? Separating-axis test of two
 * oriented rectangles; the probe is 0.1 m narrower than the car, so neighbours in their own lanes never hit.
 */
export function probeHits(c, ext, o) {
  const ax = c.bx;
  const az = c.bz;
  const bx = o.bx;
  const bz = o.bz;
  const cx = c.x + ax * (ext / 2);
  const cz = c.z + az * (ext / 2);
  const dx = o.x - cx;
  const dz = o.z - cz;
  const aL = c.L / 2 + ext / 2;
  const aW = c.W / 2 - 0.05;
  const bL = o.L / 2;
  const bW = o.W / 2;
  // axis 1: c forward
  let ra = aL;
  let rb = bL * Math.abs(bx * ax + bz * az) + bW * Math.abs(-bz * ax + bx * az);
  if (Math.abs(dx * ax + dz * az) > ra + rb) return false;
  // axis 2: c right
  ra = aW;
  rb = bL * Math.abs(-bx * az + bz * ax) + bW * Math.abs(bz * az + bx * ax);
  if (Math.abs(-dx * az + dz * ax) > ra + rb) return false;
  // axis 3: o forward
  ra = aL * Math.abs(ax * bx + az * bz) + aW * Math.abs(-az * bx + ax * bz);
  if (Math.abs(dx * bx + dz * bz) > ra + bL) return false;
  // axis 4: o right
  ra = aL * Math.abs(-ax * bz + az * bx) + aW * Math.abs(az * bz + ax * bx);
  if (Math.abs(-dx * bz + dz * bx) > ra + bW) return false;
  return true;
}

/**
 * How deep the body of `c`, moved `go` metres along its heading, stands in the body of `o`, metres (0: apart).
 */
export function depthOf(c, go, o) {
  const ax = c.bx;
  const az = c.bz;
  const bx = o.bx;
  const bz = o.bz;
  const dx = o.x - c.x - ax * go;
  const dz = o.z - c.z - az * go;
  const aL = c.L / 2;
  const aW = c.W / 2;
  const bL = o.L / 2;
  const bW = o.W / 2;
  const cos = Math.abs(ax * bx + az * bz);
  const sin = Math.abs(ax * bz - az * bx);
  const a = aL + bL * cos + bW * sin - Math.abs(dx * ax + dz * az);
  const b = aW + bL * sin + bW * cos - Math.abs(dz * ax - dx * az);
  const e = bL + aL * cos + aW * sin - Math.abs(dx * bx + dz * bz);
  const f = bW + aL * sin + aW * cos - Math.abs(dz * bx - dx * bz);
  return Math.max(0, Math.min(a, b, e, f));
}

/**
 * How far the nose of `c` goes straight on before it meets the body of `o`, metres: exact to 1/32 of `ext`, for a pair
 * that `probeHits(c, ext, o)` has found (0 when they touch already).
 */
export function reachOf(c, ext, o) {
  let lo = 0;
  let hi = ext;
  for (let k = 0; k < 5; k++) {
    const m = (lo + hi) / 2;
    if (probeHits(c, m, o)) hi = m;
    else lo = m;
  }
  return lo;
}
