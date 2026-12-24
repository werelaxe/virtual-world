/** A head as clay on its bust: skin, eyes, ears, hair, drill, set on a neck that belongs to the body. */
import { V, M3, tube, sphere, noise3, add, carve, move, scale } from '../../../horse-tamers/lib/sdf.js';
import { normals } from './net.js';
import { solid, globe } from './solid.js';
import { shown } from './chisel.js';
import { ear, press } from './ear.js';

const RAD = Math.PI / 180, ss = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
/** Rotation from yaw (the face turns to the figure's left), pitch (+ looks up) and tilt (+ towards the figure's left shoulder), degrees. */
export function turn(yaw = 0, pitch = 0, tilt = 0) {
  const a = yaw * RAD, b = -pitch * RAD, c = -tilt * RAD, Y = [Math.cos(a), 0, Math.sin(a), 0, 1, 0, -Math.sin(a), 0, Math.cos(a)], X = [1, 0, 0, 0, Math.cos(b), -Math.sin(b), 0, Math.sin(b), Math.cos(b)], Z = [Math.cos(c), -Math.sin(c), 0, Math.sin(c), Math.cos(c), 0, 0, 0, 1];
  return M3.mul(Y, M3.mul(X, Z));
}
/**
 * From the camera in which the fit found the head to its place on the bust: the turn and the tilt come from the photograph, only how far forward the head stands must be told.
 * @param {object} cam photo() of the bust, metres  @param {object} lens the camera of the fit in the pixels of the same photograph (`bareLens`)
 * @param {{ z?: number, size?: number }} [o] `z` of the point between the ears; `size` instead of it: metres a millimetre of the master (0.001 = life size), and the head stands where it must to look as big as it does
 * @returns {{ R: number[], t: number[], k: number }} for `headClay`
 */
export function seatFrom(cam, lens, { z = 0, size = null } = {}) {
  const r = cam.ray(lens.x, lens.y), cos = -V.dot(r.d, cam.dir), d = size ? size * cam.focal / lens.s : (z - r.o[2]) / r.d[2] * cos, t = V.mad(r.o, r.d, d / cos), k = size || d * lens.s / cam.focal;
  // the axes of the picture, leant to the line of sight through the head
  const b = V.mul(r.d, -1), u = V.norm(V.sub(cam.up, V.mul(b, V.dot(cam.up, b)))), C = [V.cross(u, b), u, b], R = []; for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) R.push(C[0][i] * lens.R[0][j] + C[1][i] * lens.R[1][j] + C[2][i] * lens.R[2][j]);
  return { R, t, k };
}
/** Where the head would stand if it looked straight ahead over a neck whose pit is at `pit`: the lower end of the neck. `R` the turn of the chest. */
export const neckOn = (pit, k = 0.001, R = M3.ident()) => ({ t: V.add(pit, M3.apply(R, [0, 0.204 * k * 1000, -0.047 * k * 1000])), R });
const slerp = (A, B, w) => { const D = M3.mul(B, M3.transpose ? M3.transpose(A) : [A[0], A[3], A[6], A[1], A[4], A[7], A[2], A[5], A[8]]), c = Math.max(-1, Math.min(1, (D[0] + D[4] + D[8] - 1) / 2)), a = Math.acos(c) * w; if (Math.abs(a) < 1e-6) return A; const n = V.norm([D[7] - D[5], D[2] - D[6], D[3] - D[1]]), s = Math.sin(a), q = 1 - Math.cos(a), [x, y, z] = n; return M3.mul([1 - q * (y * y + z * z), q * x * y - s * z, q * x * z + s * y, q * x * y + s * z, 1 - q * (x * x + z * z), q * y * z - s * x, q * x * z - s * y, q * y * z + s * x, 1 - q * (x * x + y * y)], A); };

/**
 * @param {object} o a person (person.js)  @param {{ R: number[], t: number[], k?: number, neck?: { t: number[], R?: number[] } }} seat the head: rotation, origin (between the ears at the height of the eyes) and metres a millimetre;
 *   `neck` the same for a head that looks straight ahead: the lower end of the neck stands there and the neck turns between the two
 * @param {{ hair?: Function }} [q] `hair(o)` works on `o.skin` (hair.js) and returns more parts `[[field in metres of the head or a mesh in mm, k], ...]`
 * @returns {{ field: Function, to: Function, dir: Function, skin: object }} the clay in the frame of the bust; `to(mm point)` where a point of the head is there, `o` the person
 */
export function headClay(o, seat, { hair = o.p.hair, grain = o.p.grain ?? 0.00005 } = {}) {
  const { R, t, k = 0.001 } = seat, N = seat.neck ? { R: M3.ident(), ...seat.neck } : null, H = (v) => V.add(t, M3.apply(R, v.map((x) => x * k)));
  o.G ||= globe(o.skin, [0, 0.02, -0.012]);
  const more = hair ? hair(o) || [] : [];
  // the neck between the head and the body
  const to = (v) => { const w = N ? ss(-92, -222, v[1]) : 0; if (!w) return H(v); const c = [0, v[1], -18], a = H(c), b = V.add(N.t, M3.apply(N.R, c.map((x) => x * k))), Q = w > 0.999 ? N.R : slerp(R, N.R, w); const e = 1 - 0.4 * ss(-198, -226, v[1]), g = (1 - 0.42 * ss(-130, -205, v[1]) * ss(-8, -45, v[2])) * e; return V.add(V.lerp(a, b, w), M3.apply(Q, [v[0] * k * g, 0, (v[2] + 18) * k * g])); };   // the nape runs into the back, the lower end draws in: an edge that ends on the skin of the breast tears a slit into it
  const bent = (m) => { const pos = new Float32Array(m.pos.length); for (let i = 0; i < pos.length; i += 3) pos.set(to([m.pos[i], m.pos[i + 1], m.pos[i + 2]]), i); return { pos, idx: m.idx, nrm: normals(pos, m.idx) }; };
  const place = (f) => { const m = move(scale(f, k * 1000), R, t), r = 1.5 * Math.hypot(1, 1, 1); m.b = m.b.map((v, i) => v + (i < 3 ? -r : r) * 0.0005); return m; };
  const skin = bent(o.skin), box = [1e9, 1e9, 1e9, -1e9, -1e9, -1e9]; for (let c = 0; c < 8; c++) { const q = H([c & 1 ? 58 : -58, c & 2 ? 24 : -102, c & 4 ? 200 : 48]); for (let i = 0; i < 3; i++) { box[i] = Math.min(box[i], q[i]); box[i + 3] = Math.max(box[i + 3], q[i]); } }
  const pits = o.balls.map(({ c }) => [place(tube([[c[0], c[1], c[2] - 4, 13], [c[0] * 0.9, c[1], c[2] - 24, 19], [c[0] * 0.8, c[1], c[2] - 44, 20]].map((v) => v.map((q) => q / 1000)))), 0.0004]);
  let f = add(solid(skin, 1, box), [...o.eyes.map((m) => [solid(bent(m), 1), 0.0005]), ...(o.plug ? [[place(tube(o.plug)), 0.0008]] : []), ...pits, ...o.extra.map((m) => [m.b ? place(m) : solid(bent(m), 1), (m.k || 0.5) / 1000])]);
  if (o.p.ear !== null) for (const s of [1, -1]) { const e = s > 0 ? o.p.earLeft : o.p.earRight; if (e !== null) f = press(f, ear(o.field, { ...o.p.ear, ...e }, s).map(([g, j, cut]) => [place(g), j, cut])); }
  // the drill: `{ head: 'nostril' }` both nostrils (`by`, `r: [r0, r1]`, `to` only for another nose: the wall over them is 2 mm thick, a wider or deeper drill breaks it into rags), `{ mm: [x, y, z], ... }` a place of the head, `{ at: [px, py], photo }` a pixel; r and to in mm
  const holes = []; let pick = {};
  for (const d of [...(o.p.drill || []), ...(more.drill || [])].map((d) => (d.head === 'nostril' ? { by: [-0.9, 0, -1], r: [1.35, 0.8], to: [-0.6, 3.2, -0.6], ...d } : d))) for (const s of d.head || d.both ? [1, -1] : [1]) { const q = d.head ? [0, 1, 2].map((c) => [0, 1, 2, 3, 4, 5].reduce((a, i) => a + o.at(`o.${i}${s < 0 ? '~' : ''}`)[c] / 6, 0) + (d.by ? d.by[c] * (c ? 1 : s) : 0)) : d.mm ? [d.mm[0] * s, d.mm[1], d.mm[2]] : (pick[d.photo || 0] ||= shown(o.skin, o.cams[d.photo || 0]))(...d.at), e = [d.to[0] * s, d.to[1], d.to[2]], m = (u, r) => [...q.map((v, c) => (v + e[c] * u) / 1000), r / 1000]; holes.push([place(tube([m(-0.25, d.r[0]), m(0.3, d.r[0]), m(1, d.r[1])])), (d.k ?? 0.9) / 1000]); }
  // an engraved iris and a drilled pupil: a ring groove and a pit where the eye looks
  for (const b of o.balls) if (b.iris || b.pupil) {
    const d = M3.apply(turn(b.gaze[0], b.gaze[1]), [0, 0, 1]), c = V.mad(b.c, d, b.r), x = V.norm(V.cross([0, 1, 0], d)), y = V.cross(d, x);
    if (b.iris) holes.push([place(tube(Array.from({ length: 25 }, (_, i) => { const a = i / 24 * 6.2832; return [...V.mad(V.add(b.c, V.add(V.mul(x, b.iris * Math.cos(a)), V.mul(y, b.iris * Math.sin(a)))), d, Math.sqrt(Math.max(0, b.r ** 2 - b.iris ** 2)) + 0.25).map((v) => v / 1000), 0.0007]; }))), 0.0004]);
    if (b.pupil) holes.push([place(sphere(V.mad(c, d, -0.2).map((v) => v / 1000), b.pupil / 1000)), 0.0006]);
  }
  if (more.length) f = add(f, more.map(([g, j]) => [place(g.pos ? solid(g) : g), j]));
  if (holes.length) f = carve(f, holes);
  // the hand and the weather: nothing is quite even
  const a = grain, h = (x, y, z, lim = 1e9) => { const d = f(x, y, z, lim + 0.001); return d > 0.004 || d < -0.004 ? d : d + a * (noise3(x * 90, y * 90, z * 90) + 0.6 * noise3(x * 260 + 7, y * 260, z * 260) + 0.35 * noise3(x * 620, y * 620 + 3, z * 620)); };
  h.b = f.b; h.slack = (f.slack || 0) + 2 * a; h.local = f.local ? (c, r) => { const g = f.local(c, r) || f, q = (x, y, z, lim = 1e9) => { const d = g(x, y, z, lim + 0.001); return d > 0.004 || d < -0.004 ? d : d + a * (noise3(x * 90, y * 90, z * 90) + 0.6 * noise3(x * 260 + 7, y * 260, z * 260) + 0.35 * noise3(x * 620, y * 620 + 3, z * 620)); }; q.b = g.b; q.slack = h.slack; return q; } : null;
  return { field: h, to, place, skin, o };
}
