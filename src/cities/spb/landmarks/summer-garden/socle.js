/**
 * The white waisted socle between a bust of the Summer Garden and its granite block: plinth with the name, roll, the waist, a cap with a slab on it, all square.
 * The same profile is drawn in the game (statuary.js) and in the studio of the sculptor (scripts/garden-statues/bust.mjs), so that what is compared with the photograph is what stands in the garden.
 * Measured on the museum photographs of ЛС-7, ЛС-22 and ЛС-33: 0.20 to 0.25 m high, the plinth 0.22 to 0.26 m wide.
 */
export const SOCLE = { h: 0.23, w: 0.25, plinth: 0.24, cap: 0.7, waist: 0.5, text: null };

/** Half width and height of the socle from its foot (y = -h) to the slab the bust stands on (y = 0): `[[half, y, sharp], ...]`; `fine` steps of every curve. */
export function socleProfile(o = {}, fine = 5) {
  const S = { ...SOCLE, ...o }, W = S.w / 2, H = S.h, c = W * S.cap, n = W * S.waist, y = (t) => -H * (1 - t), P = S.plinth, out = [[W, 0], [W, P - 0.006], [W * 0.985, P]];
  if (!fine) return [[W, 0], [W * 0.97, 0.24], [n, 0.5], [c, 1]].map(([x, t]) => [x, y(t)]); // from 20 m on: eleven pixels of white, narrow in the middle
  // the roll over the plinth, a fillet, the hollow curve up to the waist and out again under the cap, the cap a wave, the slab
  for (let i = 0; i <= fine; i++) { const a = -Math.PI / 2 + i / fine * Math.PI * 0.86; out.push([W * (0.945 + 0.05 * Math.cos(a)), P + 0.066 + 0.062 * Math.sin(a)]); }
  out.push([W * 0.87, P + 0.14], [W * 0.87, P + 0.165]);
  for (let i = 1; i <= fine; i++) { const a = i / fine * Math.PI / 2; out.push([n + (W * 0.84 - n) * (1 - Math.sin(a)), P + 0.165 + 0.27 * (1 - Math.cos(a))]); }
  for (let i = 1; i <= Math.max(2, fine - 2); i++) { const a = i / Math.max(2, fine - 2) * Math.PI / 2; out.push([n + (c * 0.86 - n) * (1 - Math.cos(a)), P + 0.435 + 0.075 * Math.sin(a)]); }
  out.push([c * 0.86, 0.79], [c * 0.96, 0.8]);
  for (let i = 0; i <= Math.max(2, fine - 2); i++) { const a = i / Math.max(2, fine - 2) * Math.PI / 2; out.push([c * (0.96 + 0.04 * Math.cos(a)) - 0.1 * c * Math.max(0, Math.sin(a) - 0.6), 0.82 + 0.1 * Math.sin(a)]); }
  out.push([c * 0.8, 0.93], [c * 0.8, 1]);
  return out.map(([x, t]) => [x, y(t)]);
}

/** The socle as triangles `{ pos, nrm, idx }`, flat shaded on its four sides, smooth over its curves; `fine` 5 near, 2 further off. */
export function socleMesh(o = {}, fine = 5) {
  const L = socleProfile(o, fine), n = L.length, pos = [], nrm = [], idx = [];
  const N = L.map((_, i) => { const f = (a, b) => { const x = L[b][1] - L[a][1], y = L[a][0] - L[b][0], l = Math.hypot(x, y) || 1; return [x / l, y / l]; }; return [i ? f(i - 1, i) : null, i + 1 < n ? f(i, i + 1) : null]; });
  for (const [ux, uz, vx, vz] of [[1, 0, 0, 1], [0, -1, 1, 0], [-1, 0, 0, -1], [0, 1, -1, 0]]) for (let i = 0; i + 1 < n; i++) {
    // a corner sharper than 32 degrees stays an edge
    const m = (j, own, other) => { if (!other || own[0] * other[0] + own[1] * other[1] < 0.85) return own; const a = own[0] + other[0], b = own[1] + other[1], l = Math.hypot(a, b); return [a / l, b / l]; }, a = m(i, N[i][1], N[i][0]), b = m(i + 1, N[i + 1][0], N[i + 1][1]), k = pos.length / 3;
    for (const [[r, y], q] of [[L[i], a], [L[i + 1], b]]) for (const s of [-1, 1]) { pos.push((ux * s + vx) * r, y, (uz * s + vz) * r); nrm.push(vx * q[0], q[1], vz * q[0]); }
    idx.push(k, k + 1, k + 3, k, k + 3, k + 2);
  }
  const k = pos.length / 3, r = L[n - 1][0], y = L[n - 1][1]; pos.push(-r, y, r, r, y, r, r, y, -r, -r, y, -r); nrm.push(0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1, 0); idx.push(k, k + 1, k + 2, k, k + 2, k + 3);
  return { pos: Float32Array.from(pos), nrm: Float32Array.from(nrm), idx: Uint32Array.from(idx) };
}
