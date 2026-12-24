#!/usr/bin/env node
/**
 * The heads of the passers-by: `node scripts/people/bake-heads.mjs [--preview=<file.png>] [--dry]` writes src/sim/people/heads.js.
 *
 * One hand-built head of our own (scripts/people/head/: the control net of the statue workshop, scripts/garden-statues/, copied so that a bake can be
 * repeated) is bent to fourteen people (head/persons.js), smoothed, and all fourteen are thinned together: the same corners are dropped on every head, so
 * they share one list of triangles and differ only in places. The eyes, the lips and the nose keep the finest net. The middle level goes on from the close
 * one and uses some of its corners, so both levels read one table. Nothing here comes from outside the project.
 */
import { writeFileSync } from 'node:fs';
import { master } from './head/master.js';
import { subdivide, through, triangles, normals } from './head/net.js';
import { earNet, setEar } from './head/ear.js';
import { PERSONS, bend } from './head/persons.js';
import { picture } from '../garden-statues/trial/head-b/lib/look.js';
import { view, strip, stack } from '../garden-statues/trial/head-b/lib/tools.js';
import { writePNG } from '../horse-tamers/lib/png.js';

const args = Object.fromEntries(process.argv.slice(2).map((a) => { const m = /^--([^=]+)(?:=(.*))?$/.exec(a); return [m[1], m[2] ?? true]; }));
const NEAR = Number(args.near || 900), MID = Number(args.mid || 210);

/** Skin and ears of one person as one mesh of triangles, millimetres. */
function headOf(o) {
  const M = master(); const D = bend(M, o);
  const skin = triangles(subdivide(through(M), 2));
  const [W, H, Z] = o.size || [1, 1, 1];
  const size = (p) => { p[0] *= W; p[1] *= H; p[2] *= Z; };
  const kid = D.child ? 1 - 0.15 * D.child : 1;
  const ears = [1, -1].map((side) => triangles(subdivide(setEar(earNet({ size: (o.ear || 1) * 0.96 * (0.5 + 0.5 * kid) }), (p) => [-1.6, p[1] < 0 ? p[1] * (kid - 1) : 0, 0], { side, flare: o.flare ?? 13 }), 1)));
  const nv = (skin.pos.length + ears[0].pos.length * 2) / 3, pos = new Float32Array(nv * 3), idx = [], part = new Uint8Array(nv);
  let a = 0;
  for (const m of [skin, ...ears]) { pos.set(m.pos, a * 3); for (const i of m.idx) idx.push(i + a); part.fill(m === skin ? 0 : 1, a, a + m.pos.length / 3); a += m.pos.length / 3; }
  const nrm = normals(pos, Uint32Array.from(idx));
  for (let i = 0; i < nv; i++) { const p = [pos[i * 3], pos[i * 3 + 1], pos[i * 3 + 2]]; size(p); pos.set(p, i * 3); const n = [nrm[i * 3] / W, nrm[i * 3 + 1] / H, nrm[i * 3 + 2] / Z], l = Math.hypot(...n) || 1; nrm.set(n.map((v) => v / l), i * 3); }
  return { pos, nrm, idx: Uint32Array.from(idx), part };
}

const heads = PERSONS.map(headOf);
const base = headOf({});
const nv = base.pos.length / 3;
console.log(`${heads.length} heads, ${nv} corners, ${base.idx.length / 3} triangles each before thinning`);

/** How much a corner of the master matters. */
function worth(i) {
  const x = Math.abs(base.pos[i * 3]), y = base.pos[i * 3 + 1], z = base.pos[i * 3 + 2];
  if (base.part[i]) return 1.5;
  let w = 1;
  if (z > 40 && y > -125) w = 1.9;
  if (z > 36 && y > 4 && y < 82) w = 2.6; // the brow and the forehead: long triangles dent them
  if (z > 52 && x > 12 && x < 62 && y < -6 && y > -48) w = 2.6; // under the eye
  if (Math.hypot((x - 31.5) / 19, y / 13) < 1 && z > 55) w = 6;
  if (x < 27 && Math.abs(y + 72) < 14 && z > 66) w = 4.2;
  if (x < 24 && y < 8 && y > -54 && z > 84) w = 3.4;
  if (x < 23 && y < -43 && y > -62 && z > 80) w = 7;
  if ((y > 82 || z < -10)) w = Math.min(w, y < -60 ? 0.7 : 0.34); // under the hair
  if (y < -150) w = 0.7;
  return w;
}

/** Collapse corners into their neighbours, both halves of the face alike, by the error summed over all heads. */
function thin(goals) {
  const mirror = new Int32Array(nv), key = (x, y, z) => `${Math.round(x * 50)},${Math.round(y * 50)},${Math.round(z * 50)}`, at = new Map();
  for (let i = 0; i < nv; i++) at.set(key(base.pos[i * 3], base.pos[i * 3 + 1], base.pos[i * 3 + 2]) + base.part[i], i);
  let lost = 0;
  for (let i = 0; i < nv; i++) { const j = at.get(key(-base.pos[i * 3] || 0, base.pos[i * 3 + 1], base.pos[i * 3 + 2]) + base.part[i]); if (j === undefined) lost++; mirror[i] = j === undefined ? i : j; }
  if (lost) console.log(`${lost} corners without a mirror`);
  const all = [base, ...heads], K = all.length;
  const Q = new Float64Array(nv * K * 10), W = Float64Array.from({ length: nv }, (_, i) => worth(i));
  const tri = Array.from({ length: base.idx.length / 3 }, (_, t) => [base.idx[t * 3], base.idx[t * 3 + 1], base.idx[t * 3 + 2]]), live = new Uint8Array(tri.length).fill(1), of = Array.from({ length: nv }, () => new Set());
  tri.forEach((f, t) => f.forEach((v) => of[v].add(t)));
  const nor = (P, a, b, c, o) => { const ux = P[b * 3] - P[a * 3], uy = P[b * 3 + 1] - P[a * 3 + 1], uz = P[b * 3 + 2] - P[a * 3 + 2], vx = P[c * 3] - P[a * 3], vy = P[c * 3 + 1] - P[a * 3 + 1], vz = P[c * 3 + 2] - P[a * 3 + 2]; o[0] = uy * vz - uz * vy; o[1] = uz * vx - ux * vz; o[2] = ux * vy - uy * vx; return Math.hypot(o[0], o[1], o[2]); };
  const n = [0, 0, 0], n2 = [0, 0, 0];
  all.forEach((h, k) => tri.forEach((f) => {
    const l = nor(h.pos, f[0], f[1], f[2], n); if (l < 1e-9) return; const a = n[0] / l, b = n[1] / l, c = n[2] / l, d = -(a * h.pos[f[0] * 3] + b * h.pos[f[0] * 3 + 1] + c * h.pos[f[0] * 3 + 2]);
    for (const v of f) { const o = (v * K + k) * 10, w = l * 0.5; const q = [a * a, a * b, a * c, a * d, b * b, b * c, b * d, c * c, c * d, d * d]; for (let i = 0; i < 10; i++) Q[o + i] += q[i] * w; }
  }));
  const err = (u, v) => { // u moves to v
    let s = 0; for (let k = 0; k < K; k++) { const P = all[k].pos, x = P[v * 3], y = P[v * 3 + 1], z = P[v * 3 + 2], a = (u * K + k) * 10, b = (v * K + k) * 10, q = (i) => Q[a + i] + Q[b + i]; s += q(0) * x * x + 2 * q(1) * x * y + 2 * q(2) * x * z + 2 * q(3) * x + q(4) * y * y + 2 * q(5) * y * z + 2 * q(6) * y + q(7) * z * z + 2 * q(8) * z + q(9); }
    const P = base.pos, len = (P[u * 3] - P[v * 3]) ** 2 + (P[u * 3 + 1] - P[v * 3 + 1]) ** 2 + (P[u * 3 + 2] - P[v * 3 + 2]) ** 2;
    return (Math.max(0, s) / K + len * 0.03) * W[u] * W[u];
  };
  const near = (u) => { const s = new Set(); for (const t of of[u]) for (const v of tri[t]) if (v !== u) s.add(v); return s; };
  const flips = (u, v) => { // would a face turn over or an edge be shared by three
    const a = near(u), b = near(v); let common = 0; for (const x of a) if (b.has(x)) common++; if (common > 2) return true;
    for (const h of [base, heads[5], heads[8], heads[12]]) for (const t of of[u]) { const f = tri[t]; if (f.includes(v)) continue; const g = f.map((x) => (x === u ? v : x)), l1 = nor(h.pos, f[0], f[1], f[2], n), l2 = nor(h.pos, g[0], g[1], g[2], n2); if (l2 < 1e-6) return true; if ((n[0] * n2[0] + n[1] * n2[1] + n[2] * n2[2]) < 0.25 * l1 * l2) return true; }
    return false;
  };
  const best = new Array(nv), stamp = new Int32Array(nv);
  const heap = []; const push = (e) => { heap.push(e); let i = heap.length - 1; while (i) { const p = (i - 1) >> 1; if (heap[p][0] <= heap[i][0]) break; [heap[p], heap[i]] = [heap[i], heap[p]]; i = p; } }, pop = () => { const r = heap[0], l = heap.pop(); if (heap.length) { heap[0] = l; let i = 0; for (;;) { let c = 2 * i + 1; if (c >= heap.length) break; if (c + 1 < heap.length && heap[c + 1][0] < heap[c][0]) c++; if (heap[i][0] <= heap[c][0]) break; [heap[c], heap[i]] = [heap[i], heap[c]]; i = c; } } return r; };
  const mid = (i) => mirror[i] === i;
  const rate = (u) => { stamp[u]++; best[u] = null; if (!of[u].size) return; for (const v of near(u)) { if (mid(u) && !mid(v)) continue; if (mirror[u] === v) continue; if (base.part[u] !== base.part[v]) continue; const e = err(u, v); push([e, u, v, stamp[u]]); } };
  for (let u = 0; u < nv; u++) rate(u);
  let count = tri.length; const out = [];
  const gone = (u, v) => { for (const t of [...of[u]]) { const f = tri[t]; if (f.includes(v)) { live[t] = 0; count--; for (const x of f) of[x].delete(t); } else { f[f.indexOf(u)] = v; of[v].add(t); } } of[u].clear(); for (let i = 0; i < K * 10; i++) Q[v * K * 10 + i] += Q[u * K * 10 + i]; W[v] = Math.max(W[v], W[u] * 0.8); };
  for (const goal of goals) {
    while (count > goal && heap.length) {
      const [, u, v, s] = pop(); if (s !== stamp[u] || !of[u].size || !of[v].size) continue;
      if (flips(u, v)) continue; const mu = mirror[u], mv = mirror[v];
      gone(u, v); if (mu !== u && of[mu].size && of[mv].size && near(mu).has(mv)) gone(mu, mv);
      for (const x of new Set([v, mv, ...near(v), ...near(mv)])) rate(x);
    }
    out.push(tri.filter((_, t) => live[t]).map((f) => f.slice())); console.log(`thinned to ${count}`);
  }
  return out;
}

/** The mouth and the holes of the nose are closed inside: throw away what nobody can see. */
function hidden(f) { const c = [0, 1, 2].map((k) => (base.pos[f[0] * 3 + k] + base.pos[f[1] * 3 + k] + base.pos[f[2] * 3 + k]) / 3); return c[1] < -232; }
const [near0, mid0] = thin([NEAR, MID]);
const near = near0.filter((f) => !hidden(f)), midl = mid0.filter((f) => !hidden(f));

// corners: those of the middle level first
const order = [], num = new Map(); for (const l of [midl, near]) for (const f of l) for (const v of f) if (!num.has(v)) { num.set(v, order.length); order.push(v); }
const nMid = new Set(midl.flat()).size;
console.log(`close ${near.length} triangles, ${order.length} corners; middle ${midl.length}, ${nMid}`);

/** How much of the sky a corner of the master sees (its own head in the way). */
function sky() {
  const T = base.idx, P = base.pos, m = T.length / 3, n = 72, g = Math.PI * (3 - Math.sqrt(5)), out = new Float32Array(order.length);
  const E = new Float64Array(m * 9), C = new Float64Array(m * 4);
  for (let t = 0; t < m; t++) { const a = T[t * 3] * 3, b = T[t * 3 + 1] * 3, c = T[t * 3 + 2] * 3; for (let k = 0; k < 3; k++) { E[t * 9 + k] = P[a + k]; E[t * 9 + 3 + k] = P[b + k] - P[a + k]; E[t * 9 + 6 + k] = P[c + k] - P[a + k]; C[t * 4 + k] = (P[a + k] + P[b + k] + P[c + k]) / 3; } C[t * 4 + 3] = Math.max(...[a, b, c].map((q) => Math.hypot(P[q] - C[t * 4], P[q + 1] - C[t * 4 + 1], P[q + 2] - C[t * 4 + 2]))); }
  order.forEach((v, i) => {
    const N = [base.nrm[v * 3], base.nrm[v * 3 + 1], base.nrm[v * 3 + 2]], O = [0, 1, 2].map((k) => P[v * 3 + k] + N[k] * 0.5); let s = 0, w = 0;
    const list = []; for (let t = 0; t < m; t++) { const d = Math.hypot(C[t * 4] - O[0], C[t * 4 + 1] - O[1], C[t * 4 + 2] - O[2]); if (d - C[t * 4 + 3] < 45) list.push(t); }
    for (let q = 0; q < n; q++) {
      const y = 1 - 2 * (q + 0.5) / n, r = Math.sqrt(1 - y * y), d = [Math.cos(g * q) * r, y, Math.sin(g * q) * r], c = d[0] * N[0] + d[1] * N[1] + d[2] * N[2]; if (c <= 0.05) continue; w += c; let hit = false;
      for (const t of list) { const e = t * 9, ax = E[e + 3], ay = E[e + 4], az = E[e + 5], bx = E[e + 6], by = E[e + 7], bz = E[e + 8], px = d[1] * bz - d[2] * by, py = d[2] * bx - d[0] * bz, pz = d[0] * by - d[1] * bx, det = ax * px + ay * py + az * pz; if (Math.abs(det) < 1e-9) continue; const iv = 1 / det, tx = O[0] - E[e], ty = O[1] - E[e + 1], tz = O[2] - E[e + 2], u = (tx * px + ty * py + tz * pz) * iv; if (u < 0 || u > 1) continue; const qx = ty * az - tz * ay, qy = tz * ax - tx * az, qz = tx * ay - ty * ax, vv = (d[0] * qx + d[1] * qy + d[2] * qz) * iv; if (vv < 0 || u + vv > 1) continue; const h = (bx * qx + by * qy + bz * qz) * iv; if (h > 0.3 && h < 45) { hit = true; break; } }
      if (!hit) s += c;
    }
    out[i] = w ? s / w : 1;
  });
  return out;
}

if (args.preview) {
  const rows = []; const pick = args.who ? String(args.who).split(',') : null;
  const list = heads.map((h, k) => [h, PERSONS[k].id]).filter(([, id]) => !pick || pick.includes(id));
  const H = Number(args.size || 300), yaws = String(args.yaw || '0,40,90').split(',').map(Number), per = Number(args.per || 2);
  const cells = list.map(([h]) => {
    const pos = new Float32Array(order.length * 3), nrm = new Float32Array(order.length * 3); order.forEach((v, i) => { for (let c = 0; c < 3; c++) { pos[i * 3 + c] = h.pos[v * 3 + c]; nrm[i * 3 + c] = h.nrm[v * 3 + c]; } });
    const mesh = args.dense ? h : { pos, nrm, idx: Uint32Array.from((args.level === 'mid' ? midl : near).flat().map((v) => num.get(v))) };
    return yaws.map((y) => { const cam = view({ yaw: y, pitch: 2, span: Number(args.span || 300), at: args.at ? args.at.split(',').map(Number) : [0, -15, 0], W: Math.round(H * 0.82), H }); return { W: cam.W, H, rgb: picture(mesh, cam, cam.W, H, {}).rgb }; });
  });
  for (let i = 0; i < cells.length; i += per) rows.push(strip(cells.slice(i, i + per).flat()));
  writePNG(args.preview, ...stack(rows)); console.log(args.preview);
}

if (!args.dry) {
  const b64 = (a) => Buffer.from(a.buffer, a.byteOffset, a.byteLength).toString('base64');
  const q = (v) => Math.max(-32767, Math.min(32767, Math.round(v * 100)));
  const oct = (x, y, z) => { const l = Math.abs(x) + Math.abs(y) + Math.abs(z) || 1; let a = x / l, b = y / l; if (z < 0) { const t = (1 - Math.abs(b)) * (a >= 0 ? 1 : -1); b = (1 - Math.abs(a)) * (b >= 0 ? 1 : -1); a = t; } return [Math.round(a * 127), Math.round(b * 127)]; };
  const pack = (h) => { const p = new Int16Array(order.length * 3), n = new Int8Array(order.length * 2); order.forEach((v, i) => { for (let c = 0; c < 3; c++) p[i * 3 + c] = q(h.pos[v * 3 + c]); n.set(oct(h.nrm[v * 3], h.nrm[v * 3 + 1], h.nrm[v * 3 + 2]), i * 2); }); return `p: '${b64(p)}', n: '${b64(n)}'`; };
  const ao = Uint8Array.from(sky(), (v) => Math.round(255 * v)), idx = (l) => b64(Uint16Array.from(l.flat().map((v) => num.get(v))));
  const body = PERSONS.map((o, k) => `  { id: '${o.id}', sex: ${o.sex}, age: '${o.age}', kin: '${o.kin}', size: [${o.size.join(', ')}], eye: ${o.eye || 1}, ${pack(heads[k])} },`).join('\n');
  writeFileSync(new URL('../../src/sim/people/heads.js', import.meta.url), `/**
 * GENERATED by scripts/people/bake-heads.mjs: do not edit. The heads of the passers-by, our own work: one anatomical net bent to fourteen invented people
 * (scripts/people/head/persons.js). All share the triangles \`near\` (${near.length}) and \`mid\` (${midl.length}, which uses the first ${nMid} corners) and the ${order.length} corners.
 *
 * Little-endian numbers in base64. Places \`p\` int16 x 0.01 mm, x to the figure's left, y up from the line of the eyes, z forward from the ear hole;
 * normals \`n\` int8 pairs (octahedral); \`master\` the head they were bent from: the paint of the face is written in its millimetres; \`sky\` uint8 how much
 * of the sky a corner sees; \`size\` how the skull differs from the master's (hats and hair follow it).
 */
export const HEADS = {
  corners: ${order.length},
  midCorners: ${nMid},
  near: '${idx(near)}',
  mid: '${idx(midl)}',
  sky: '${b64(ao)}',
  master: { ${pack(base)} },
  people: [
${body.replace(/^ {2}/gm, '    ')}
  ],
};
`);
  console.log('written src/sim/people/heads.js');
}
