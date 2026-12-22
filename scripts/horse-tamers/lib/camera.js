/**
 * The camera a photograph was taken with, so that a joint can be marked where the photograph shows it: a pixel and
 * the distance from the middle plane of the horse give a point in the frame of the group.
 *
 * Group frame: metres, +z the way the horse looks, +y up from the top of the bronze slab, +x the horse's left.
 */
const RAD = Math.PI / 180;

/**
 * @param {{eye: number[], yaw: number, pitch: number, focal: number, cx: number, cy: number}} c `yaw` 0 = the camera
 *   stands in front of the horse, 90 = at its left side; `pitch` > 0 looks down; focal and centre in pixels; `roll` leans the camera to its left
 */
export function camera(c) {
  const a = c.yaw * RAD, p = c.pitch * RAD;
  const dir = [Math.sin(a) * Math.cos(p), Math.sin(p), Math.cos(a) * Math.cos(p)]; // from the scene to the eye
  const l = Math.hypot(dir[0], dir[2]);
  let right = [dir[2] / l, 0, -dir[0] / l];
  let up = [dir[1] * right[2] - dir[2] * right[1], dir[2] * right[0] - dir[0] * right[2], dir[0] * right[1] - dir[1] * right[0]];
  if (c.roll) {
    const r = c.roll * RAD, co = Math.cos(r), si = Math.sin(r), r0 = right, u0 = up;
    right = r0.map((v, i) => v * co + u0[i] * si);
    up = r0.map((v, i) => u0[i] * co - v * si);
  }
  const E = c.eye;
  return {
    ...c, dir, right, up,
    /** @returns {number[]} pixel x, y and the depth in metres */
    project(q) {
      const x = q[0] - E[0], y = q[1] - E[1], z = q[2] - E[2];
      const d = -(x * dir[0] + y * dir[1] + z * dir[2]);
      const f = c.focal / d;
      return [c.cx + (x * right[0] + y * right[1] + z * right[2]) * f, c.cy - (x * up[0] + y * up[1] + z * up[2]) * f, d];
    },
    /** The point seen at a pixel, `x` metres to the horse's left of its middle plane. */
    at(px, py, x = 0) {
      const u = (px - c.cx) / c.focal, v = -(py - c.cy) / c.focal;
      const r = [0, 1, 2].map((i) => right[i] * u + up[i] * v - dir[i]);
      const t = (x - E[0]) / r[0];
      return [x, E[1] + r[1] * t, E[2] + r[2] * t];
    },
    /** The point seen at a pixel, `z` metres towards the horse's head: for views from the front. */
    atZ(px, py, z = 0) {
      const u = (px - c.cx) / c.focal, v = -(py - c.cy) / c.focal, r = [0, 1, 2].map((i) => right[i] * u + up[i] * v - dir[i]), t = (z - E[2]) / r[2];
      return [E[0] + r[0] * t, E[1] + r[1] * t, z];
    },
    /** Metres per pixel at a point. */
    scale(q) { return this.project(q)[2] / c.focal; },
  };
}

/** The point nearest to two lines of sight: a joint marked on two photographs of the same statue. */
export function meet(camA, a, camB, b) {
  const ray = (c, q) => { const u = (q[0] - c.cx) / c.focal, v = -(q[1] - c.cy) / c.focal, r = [0, 1, 2].map((i) => c.right[i] * u + c.up[i] * v - c.dir[i]), l = Math.hypot(...r); return r.map((x) => x / l); };
  const u = ray(camA, a), v = ray(camB, b), w = [0, 1, 2].map((i) => camA.eye[i] - camB.eye[i]), dot = (p, q) => p[0] * q[0] + p[1] * q[1] + p[2] * q[2];
  const k = dot(u, v), d = dot(u, w), e = dot(v, w), n = 1 - k * k || 1e-9, s = (k * e - d) / n, t = (e - k * d) / n;
  return [0, 1, 2].map((i) => (camA.eye[i] + u[i] * s + camB.eye[i] + v[i] * t) / 2);
}
