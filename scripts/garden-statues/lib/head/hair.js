/**
 * Hair and beards carved out of the skin itself: one surface, no loose strands, nothing hidden under anything, so all triangles of the packed statue are seen.
 *
 * First the mass (`mass`: the skin swells inside a hair line), then the locks (`lay`): every lock is a line on the skin with a width and a lift; where locks cross, the
 * higher one covers the lower, with a step between them, as a chisel leaves it. Few broad locks of unequal width make waved hair, short pointed ones a Roman fringe,
 * snails make curls, leaves a wreath. Lines are drawn in degrees of the globe (`G.on`), in pixels of a photograph (`pen`) or in millimetres of the head.
 */
import { V, M3, add, carve, ellipsoid, intersect, spline, hash, smoothstep, noise3, union } from '../../../horse-tamers/lib/sdf.js';
import { shown } from './chisel.js';
import { calm, loosen, normals, refine, unfold } from './net.js';
import { globe, solid } from './solid.js';
import { snail, waveLock } from '../hair.js';
import { limb } from '../anatomy.js';
import { plate, rounded } from '../bust.js';

/** A curve over the azimuth from knots `[[az, value], ...]`, azimuth rising from -180 to 180 (0 = the face, + the figure's left). */
export const curve = (knots) => (az) => { const n = knots.length; if (az <= knots[0][0]) return knots[0][1]; for (let i = 1; i < n; i++) if (az <= knots[i][0]) { const [a, u] = knots[i - 1], [b, v] = knots[i], t = (az - a) / (b - a); return u + (v - u) * t * t * (3 - 2 * t); } return knots[n - 1][1]; };
/** The same line on both sides, written for azimuth 0 to 180. */
export const mirrored = (half) => curve([...half.slice().reverse().filter((k) => k[0] > 0).map(([a, e]) => [-a, e]), ...half]);

/** How many degrees a place lies inside the hair: above a hair line, or whatever the line says itself (`beardLine`). */
const overOf = (line) => line.over || ((az, el) => el - line(az));

/**
 * Where a beard grows, for `mass`, `curls`, `aim`, `drawn` in place of a hair line: between `top(az)` (read it off the photograph with `lineOf(o, on, { rest: [] })`: from the middle under the lip along the cheek up to the ear) and `low(az)`, where the throat begins, from one ear to the other (`to` degrees to each side: the ear stands at 80 to 95 and nothing grows on it).
 *   const chin = beardLine(lineOf(o, [...], { rest: [[88, 6]] })), B = mass(o.skin, o.G, chin, (az, el, over) => 9 * Math.min(1, over / 16), 6, 2);      then curls(B, { line: chin, list }) and drawn(B, aim(o, 0, { line: chin, G: B }), [...])
 * The mass gives the beard its body and its outline (6 mm cropped, 10 to 16 full; more towards the chin than on the cheek), the curls and locks lie on it: never lay locks on the bare jaw, they look glued on. What hangs far below the chin wants solids: `roll` and `hook`.
 */
export function beardLine(top, low = mirrored([[0, -62], [45, -62], [80, -56], [100, -44], [180, -44]]), to = 78) { const f = (az) => top(az); f.over = (az, el) => (Math.abs(az) > to ? -90 : Math.min(top(az) - el, el - low(az))); f.top = top; f.low = low; return f; }

/** The skin swells inside the hair line: `lift(az, el, over)` mm, `over` degrees above the line; `soft` degrees over which it rises, `uneven` mm of a slow swell. The hair gets a finer net (`edge` mm) for the locks. Returns the new globe. */
export function mass(skin, G, line, lift, soft = 6, uneven = 0, edge = 1) {
  const deepIn = overOf(line);
  if (edge) { const hairy = (x, y, z) => { const q = G.at([x / 1000, y / 1000, z / 1000]); return deepIn(q[0], q[1]) > -6 && q[2] > 0.045; }, m = refine(loosen(skin, (...p) => (hairy(...p) ? edge * 0.62 : 0)), (...p) => (hairy(...p) ? edge * 1.15 : Infinity), 3); calm(m, (x, y, z) => { const q = G.at([x / 1000, y / 1000, z / 1000]); return q[2] > 0.045 ? smoothstep(-2, 5, deepIn(q[0], q[1])) : 0; }); skin.pos = m.pos; skin.idx = m.idx; skin.nrm = m.nrm; }
  const { pos, nrm } = skin, n = pos.length / 3;
  for (let i = 0; i < n; i++) {
    const p = [pos[i * 3] / 1000, pos[i * 3 + 1] / 1000, pos[i * 3 + 2] / 1000], [az, el, r] = G.at(p), over = deepIn(az, el); if (over <= 0 || r < G.rad(az, el) - 0.012) continue;
    const h = (lift(az, el, over) + uneven * noise3(p[0] * 55, p[1] * 55, p[2] * 55)) * Math.sqrt(smoothstep(0, soft, over)); if (!h) continue; const o = V.norm([p[0] - G.c[0], p[1] - G.c[1], p[2] - G.c[2]]);
    for (let c = 0; c < 3; c++) pos[i * 3 + c] += h * (0.6 * nrm[i * 3 + c] + 0.4 * o[c]);
  }
  unfold(skin, Float32Array.from(nrm)); return globe(skin, G.c);
}

/**
 * How thick the hair is: millimetres from the skin to the `hair` outline drawn on a photograph, as a lift for `mass`: `reach(o)(az, el)`. Where the head turns its edge to the camera the line says it, in between it goes over to `rest` mm;
 * `share` of it (the locks laid on top want their part), never under `least` nor over `most`. So a wrong skull is not needed to fill the hair of the photograph.
 */
export function reach(o, photo = 0, { rest = 9, share = 0.7, least = 2, most = 45, mid = [0, 20, -12] } = {}) {
  const c = o.cams[photo], N = 180, T = new Float32Array(N).fill(-1), m = c.project(...mid).slice(), S = new Float32Array(N), q = [0, 0, 0], bin = (x, y) => Math.floor((Math.atan2(m[1] - y, x - m[0]) / Math.PI + 1) * N / 2) % N;
  for (const l of o.p.photos[photo].outline?.hair || []) for (let i = 0; i + 1 < l.length; i++) for (let k = 0; k < 40; k++) { const x = l[i][0] + (l[i + 1][0] - l[i][0]) * k / 40, y = l[i][1] + (l[i + 1][1] - l[i][1]) * k / 40, b = bin(x, y); T[b] = Math.max(T[b], Math.hypot(x - m[0], y - m[1])); }
  const P = o.skin.pos; for (let i = 0; i < P.length; i += 3) { if (P[i + 1] < -60) continue; c.project(P[i], P[i + 1], P[i + 2], q); const b = bin(q[0], q[1]); S[b] = Math.max(S[b], Math.hypot(q[0] - m[0], q[1] - m[1])); }
  const L = Array.from({ length: N }, (_, b) => (T[b] > 0 && S[b] > 0 ? (T[b] - S[b]) / c.s : null)), at = (b) => { for (let k = 0; k < 14; k++) for (const s of [1, -1]) { const v = L[((Math.floor(b) + s * k) % N + N) % N]; if (v !== null) return [v, 1 - k / 14]; } return [rest, 0]; };
  return (az, el) => {
    const a = az * Math.PI / 180, e = el * Math.PI / 180, d = [Math.sin(a) * Math.cos(e), Math.sin(e), Math.cos(a) * Math.cos(e)], u = V.dot(d, c.R[0]), v = V.dot(d, c.R[1]), r = Math.hypot(u, v), f = (Math.atan2(v, u) / Math.PI + 1) * N / 2; let s = 0, w = 0;
    for (let j = -6; j <= 6; j++) { const [x, k] = at(f + j), g = Math.exp(-j * j / 14); s += g * (x * k + rest * (1 - k)); w += g; }
    const k = smoothstep(0.55, 0.95, r); return Math.min(most, Math.max(least, share * (k * s / w + (1 - k) * rest)));
  };
}

/**
 * Where a pixel of the photograph lies on the head: `aim(o)(px, py, lift)` -> `{ p, n }`, the point in mm (`lift` mm off the skin) and the way out of the head there. A pixel beside the outline (hair stands off the skull)
 * gives the point of its line of sight that comes nearest to the skin. Pixels are those of the marks (enlarged when the photograph has a `zoom`); `whole: true` takes pixels of the photograph itself;
 * nothing stands further than `reach` mm off the skin.
 *
 * Hair wants `line` (the hair line of `mass`) and `G` (the globe `mass` gives back): on the far side of a turned head the nearest skin beside the outline is the temple and the cheek, and curls would stick to the face. With them the point
 * is looked for further back along the line of sight, where hair grows; a pixel that shows bare skin gives null (and a word), unless it lies less than `below` degrees under the line. `aim(...).lost` counts them.
 */
export function aim(o, photo = 0, { whole = false, reach: far = 16, mid = [0, 20, -12], line = null, G = o.G, below = 9 } = {}) {
  const c = o.cams[photo], z = o.p.photos[photo].zoom, f = solid(o.skin), D = c.dist || 3200, R = c.R, grows = (p) => { if (!line) return true; const [az, el] = G.at(p.map((v) => v / 1000)); return overOf(line)(az, el) > -below; };
  const go = (x, y, lift = 0) => {
    if (whole && z) { x = (x - z[0]) * z[2]; y = (y - z[1]) * z[2]; }
    const at = (d) => { const g = c.s / (1 - d / D), u = (x - c.x) / g, v = (c.y - y) / g; return [0, 1, 2].map((i) => R[0][i] * u + R[1][i] * v + R[2][i] * d); }, val = (d) => { const p = at(d); return f(p[0] / 1000, p[1] / 1000, p[2] / 1000, 0.2) * 1000; };
    let best = null, least = 1e9; for (let d = 130; d > -130; d -= 3) { const v = val(d); if (v < least && grows(at(d))) { least = v; best = d; } if (v <= 0) { let a = d + 3, b = d; for (let i = 0; i < 12; i++) { const m = (a + b) / 2; if (val(m) > 0) a = m; else b = m; } if (grows(at((a + b) / 2))) { best = (a + b) / 2; least = 0; } else if (least > 6) best = null; break; } }
    if (best === null || least > 3 * far) { go.lost++; console.warn(`aim: ${Math.round(x)}, ${Math.round(y)} of photo ${photo} shows ${best === null ? 'bare skin' : 'nothing of the head'}, no hair there`); return null; }
    const p = at(best), n = V.norm(V.sub(p, mid)); return { p: V.mad(p, n, least > 0 ? Math.min(lift, far) - Math.max(0, least - Math.max(lift, 0)) : lift), n };
  };
  go.lost = 0; return go;
}

/**
 * The hair line as it is drawn on a photograph, for `mass`: `on` `[[px, py], ...]` in the pixels of the marks, from the middle of the forehead over the temple to the ear; `rest` the knots `[az, el]` behind the ear, which no photograph of a face shows.
 * A pixel on the very edge of the head falls on the wrong place: such a point makes a notch in the line, and the locks there hang into it as a dagger over the temple. It is left out with a warning.
 * Never set it by guess: a line two fingers too high gives another person. The side the camera sees well is taken for both (`other` `{ photo, on }` for the second side, when a photograph shows it). `.knots` holds what was found, `[az, el]`.
 */
export function lineOf(o, on, { photo = 0, rest = [[100, -22], [112, -45], [140, -54], [180, -56]], other = null } = {}) {
  const read = (k, l) => { const go = aim(o, k); return l.map(([x, y]) => go(x, y)).filter(Boolean).map((q) => o.G.at(q.p.map((v) => v / 1000)).slice(0, 2)); }, a = read(photo, on), side = Math.sign(a.reduce((t, q) => t + q[0], 0)) || 1;
  const half = (l, s) => { const k = l.map(([az, el]) => [az * s, el]).filter((q) => q[0] > -1).map(([az, el]) => [Math.max(0, az), el]).sort((p, q) => p[0] - q[0]), out = []; for (const q of k) if (!out.length || q[0] > out[out.length - 1][0] + 1.5) out.push(q); for (let i = out.length - 2; i > 0; i--) { const [p, q, r] = out.slice(i - 1, i + 2), u = q[1] - p[1], v = q[1] - r[1]; if (r[0] - p[0] < 8 && u * v > 0 && Math.min(Math.abs(u), Math.abs(v)) > 10) { console.warn(`lineOf: the point at azimuth ${Math.round(q[0])}, height ${Math.round(q[1])} makes a notch in the hair line and is left out: its pixel lies on the edge of the head`); out.splice(i, 1); } } if (out[0][0] > 0) out.unshift([0, out[0][1]]); const e = out[out.length - 1][0]; return [...out, ...rest.filter((q) => q[0] > e + 4)]; };
  const A = half(a, side), B = other ? half(read(other.photo ?? photo, other.on), -side) : A, all = [...B.slice().reverse().filter((q) => q[0] > 0).map(([az, el]) => [-side * az, el]), ...A.map(([az, el]) => [side * az, el])]; all.sort((p, q) => p[0] - q[0]);
  const f = curve(all); f.knots = all; return f;
}

/**
 * Locks as they are drawn on a photograph, for `lay`: `list` `[{ on: [[px, py], ...], w: half width mm, lift: mm, strands, deep, ... }, ...]`, every one from its loose tip to its root, `to` the `aim(o, photo, { line, G })` they are read by. `both` lays the like of them on the other side too
 * (a little shifted, so that the two sides are not one; `both: false` in a lock keeps that one to its side). `.near(az, el)` says whether a place is taken: give it to the locks that fill the rest as `skip`.
 */
export function drawn(G, to, list, { w = 7, lift = 4, both = true, seed = 1, spare = 9 } = {}) {
  const out = [], seen = []; list.forEach((L, i) => {
    const k = spline(L.on.map(([x, y]) => [x, y, 0]), Math.max(4, L.on.length * 3)).map(([x, y]) => to(x, y)).filter(Boolean).map((q) => G.at(q.p.map((v) => v / 1000))); if (k.length < 3) return; const n = k.length - 1, { on, w: W = w, lift: l = lift, both: two = both, ...o } = L;
    for (const s of two ? [1, -1] : [1]) { const d = s > 0 ? [0, 0] : [3 * (hash(i, 3, seed) - 0.5), 3 * (hash(i, 4, seed) - 0.5)], z = s > 0 ? 1 : 0.86 + 0.28 * hash(i, 5, seed); out.push(lock(G, k.map(([az, el], j) => [s * az + d[0], el + d[1], l * (0.45 + 0.55 * smoothstep(0, 0.3, j / n)), W * z * (0.42 + 0.58 * smoothstep(0, 0.35, j / n)) * (1 - 0.25 * smoothstep(0.75, 1, j / n))]), { round: 0.5, strands: 3, deep: 1.3, twist: 0.3, lean: 0.8 * (hash(i, 6, seed) - 0.5), seed: seed * 50 + i + (s > 0 ? 0 : 25), ...o })); for (const p of k) seen.push(G.on(s * p[0], p[1]).map((v) => v * 1000)); }
  });
  out.near = (az, el) => { const p = G.on(az, el); return seen.some((q) => (q[0] - p[0] * 1000) ** 2 + (q[1] - p[1] * 1000) ** 2 + (q[2] - p[2] * 1000) ** 2 < spare * spare); }; return out;
}

/**
 * Curls grown out of the hair itself, a relief for `lay` (no ball can come loose from it): over the whole field above `line` short thick locks bent to hooks, each round a drilled eye, no two of a size, a few running into the next.
 * @param {object} o `line(az)`; `r` mm the radius of a curl; `lift` mm its back stands over the mass; `turns` how far a hook goes round (0.6 a comma, 1.2 a ring); `eye` share of curls with a drilled hole, in the eye or beside them; `gap` how close they stand; `skip(az, el)`; `fall` 0..1 how surely the ends hang down; `list`: curls
 *   seen on the photograph, `[{ p, r?, hand?, at? }, ...]` from `aim`: they come first, the others keep off them
 */
export function curls(G, { line, r = 11, lift = 6, turns = 0.8, eye = 0.55, gap = 1.45, skip = null, fall = 0.5, seed = 1, list = [], strands = 2, deep = 1.1, hole = 6, vary = 0.65 } = {}) {
  const out = [], done = [], put = (p, R, i, o = {}) => {
    const h = (k) => hash(i, k, seed), n = V.norm(V.sub(p, G.c.map((v) => v * 1000))), up = V.norm(V.sub([0, 1, 0], V.mul(n, n[1]))), x = V.cross(up, n), hand = o.hand || (h(1) < 0.5 ? 1 : -1), a0 = o.at !== undefined ? o.at * Math.PI / 180 : (1 - fall) * (h(2) - 0.5) * 6.28 + (hand > 0 ? 0.4 : 2.7) + 0.9 * (h(12) - 0.5), T = turns * (0.75 + 0.6 * h(3)), N = 7, pts = [];
    for (let j = 0; j <= N; j++) { const t = j / N, a = a0 + hand * t * T * 6.28, q = R * (0.62 - 0.5 * t ** 1.4 * Math.min(1, T)), y = -0.25 * R * (1 - t); pts.push([...V.add(p, V.add(V.mul(x, Math.cos(a) * q), V.mul(up, Math.sin(a) * q + y))), lift * (0.75 + 0.5 * h(4)) * (0.55 + 0.75 * Math.sin(Math.PI * Math.min(1, 0.18 + 0.72 * t))), R * (0.58 - 0.16 * t)]); }
    out.push({ pts, strands, deep, round: 0.6, lean: 0.7 * hand, twist: 0.12, seed: i + seed * 31 }); if (o.eye ?? h(5) < eye) { const a = a0 + hand * (T + 0.12) * 6.28, q = R * (h(7) < 0.35 ? 0.3 : 1.02); out.push({ hole: V.add(p, V.add(V.mul(x, Math.cos(a) * q), V.mul(up, Math.sin(a) * q))), r: R * 0.2, deep: hole * (0.7 + 0.6 * h(6)) }); }
    done.push([p, R]);
  };
  list.filter(Boolean).forEach((q, i) => { const g = G.at(q.p.map((v) => v / 1000)); put(G.on(g[0], g[1]).map((v) => v * 1000), q.r || r, 900 + i, q); });
  const M = 1400; for (let i = 0; i < M; i++) {
    // places in the order of a sunflower, shuffled, the first come first served
    const j = (i * 617) % M, y = 1 - 2 * (j + 0.5) / M, el = Math.asin(y) * 180 / Math.PI, az = ((j * 137.508) % 360) - 180, R = r * (1 - vary / 2 + vary * hash(i, 8, seed)); if (overOf(line)(az, el) < 3 || (skip && skip(az, el))) continue;
    const p = G.on(az, el).map((v) => v * 1000); if (done.some(([q, s]) => V.dist(p, q) < gap * 0.5 * (R + s))) continue; put(p, R, i);
  }
  return out;
}

/** One hook of hair that stands off as a solid (a curl at the hair line, on the neck or on the shoulder; metres of the head): a tapering roll bent round, its back in two strands. `r` mm, `hand`, `at` degrees where it starts, `turns` of the round it makes. */
export function hook({ p, n }, r, { hand = 1, at = 90, turns = 0.75, thick = 0.42, rise = 0.25 } = {}) {
  const y = V.norm(V.sub([0, 1, 0], V.mul(n, n[1]))), x = V.cross(y, n), pts = []; for (let j = 0; j <= 8; j++) { const t = j / 8, a = at * Math.PI / 180 + hand * t * turns * 6.28, q = r * (0.66 - 0.34 * t * t), w = r * thick * (1 - 0.5 * t * t) * (j === 0 ? 0.8 : 1); pts.push([...V.mul(V.add(p, V.add(V.mul(n, rise * r * Math.sin(Math.PI * t)), V.add(V.mul(x, Math.cos(a) * q), V.mul(y, Math.sin(a) * q)))), 0.001), w / 1000]); }
  return waveLock(pts, () => n, { strands: 2, wind: 0.7, steps: 5, thin: 0.66, k: 0.0014 });
}

/** What hangs free of the head (the end of a cap, a beard far below the chin, a plume, a ribbon) has no skin to lie on: `to` for `roll` and `limb` that takes a pixel at the depth `d` mm before (+) or behind (-) the ear holes along the line of sight. */
export const free = (o, photo = 0, d = 0) => (x, y, l = 0) => { const c = o.cams[photo], R = c.R, g = c.s / (1 - (d + l) / (c.dist || 3200)), u = (x - c.x) / g, v = (c.y - y) / g; return { p: [0, 1, 2].map((i) => R[0][i] * u + R[1][i] * v + R[2][i] * (d + l)), n: R[2] }; };

/** A lock that hangs free (the great lock of a beard, curls on the shoulder, a plait), a solid part: `pts` `[[px, py, half width mm, lift mm = 0], ...]` from the root to the tip through `to` (`free`, or an `aim`), a core with `strands` rolls on it, deep grooves between them. */
export const strand = (to, pts, { strands = 4, wind = 0.35, steps = 14, wave = 0, waves = 1.5, phase = 0 } = {}) => { const q = pts.map(([x, y, r, l = 0]) => { const a = to(x, y, l); return a && [...a.p.map((v) => v / 1000), r / 1000, a.n]; }).filter(Boolean), out = q[0][4], thin = 1.16 / (strands - 1);
  return union(0.0008, limb(q.map(([x, y, z, r]) => [...V.mad([x, y, z], out, -0.34 * r), r * 0.72]), steps), waveLock(q.map(([x, y, z, r]) => [...V.mad([x, y, z], out, 0.12 * r), r]), () => out, { strands, wind, steps, thin, wave, waves, phase, k: 0.0004 })); };

/**
 * Hair that falls loose on the neck and the shoulder: `locks` strands wind round a core, their ends roll up to one side and the other. `path` `[[x, y, z, radius], ...]` in metres from the hair line to the tips, in the frame of the head (inside `hair`) or of the bust (`head.to(mm)` gives the place where it leaves the hair,
 * `CAM.onto` where it lies on the breast: a head that is turned carries a tress of its own frame past the shoulder); `face` the way it looks, `wave` how far each lock swings, `loose` by how many knots of the path some locks end earlier in a curl of their own (0: all together); with `short` (knots) the core is covered by short curls instead, one over the other as they fall. Solids: `out.push(...tress(...))`, `add(f, tress(...))`.
 */
export function tress(path, { locks = 5, face = [0, 0, 1], fan = 1.5, turn = 0.5, curl = 1, strands = 4, seed = 1, wide = 0.5, wave = 0.35, waves = 1.5, loose = 0, short = 0, k: join = 0.002 } = {}) {
  const m = path.length - 1, P = path.map((p) => p.slice(0, 3)), F = P.map((p, i) => { const t = V.norm(V.sub(P[Math.min(m, i + 1)], P[Math.max(0, i - 1)])), n = V.norm(V.sub(face, V.mul(t, V.dot(face, t)))); return { t, n, b: V.cross(t, n) }; }), out = [[limb(path.map(([x, y, z, r]) => [x, y, z, r * 0.74])), 0.004]];
  for (let j = 0; j < locks; j++) {
    const J = (i, q, a) => (hash(j, i, seed * 10 + q) - 0.5) * a, on = (u, a, i) => { const v = Math.min(m - 1e-6, Math.max(0, u)), c = Math.floor(v), g = v - c, L = (x, y) => V.lerp(x, y, g), n = V.norm(V.add(V.mul(L(F[c].n, F[c + 1].n), Math.cos(a)), V.mul(L(F[c].b, F[c + 1].b), Math.sin(a)))), w = path[c][3] * (1 - g) + path[c + 1][3] * g; return { p: V.mad(L(P[c], P[c + 1]), n, w * 0.6), n, r: w * wide * (1 + J(i, 2, 0.3)) }; };
    // a long lock runs the whole way, a short one only `short` knots, somewhere on the core
    const u0 = short ? (j + 0.2) / locks * (m - 0.3 * short) : 0, side = fan * (2 * ((j * 0.618) % 1) - 1), q = short ? [0, 1, 2, 3].map((i) => on(u0 + short * i / 3, side + turn * i / 6 + J(i, 1, 0.3), i)) : P.map((p, i) => on(i, fan * ((2 * j + 1) / locks - 1) + turn * i / m + J(i, 1, 0.3), i));
    const M = short ? 3 : Math.max(2, m - (j % (loose + 1))); q.length = M + 1; const e = q[M], h = (j + seed) % 2 ? 1 : -1, { t } = F[short ? Math.min(m, Math.round(u0 + short)) : M], s = V.mul(V.norm(V.cross(t, e.n)), h), R = Math.max(e.r, path[0][3] * 0.36), drop = J(9, 3, 1.6) * R;
    q.push(...[[1.1, 0.35, 0.8], [1.5, 1.2, 0.68], [0.7, 1.7, 0.55], [0.1, 1.1, 0.4]].map(([d, w, g]) => ({ p: V.add(V.mad(e.p, t, (d * curl + 0.2) * R + drop), V.mul(s, w * curl * R)), n: e.n, r: R * g })));
    out.push([strand((i) => ({ p: V.mul(q[i].p, 1000), n: q[i].n }), q.map((v, i) => [i, 0, v.r * 1000]), { strands, wind: 0.5, steps: 26, wave: wave * 0.6, waves, phase: j * 2.1 }), join]);
  }
  return out;
}

/**
 * A lock that hangs free and is seen from every side (from the knot in the nape over the neck on the shoulder): `n` strands of unlike thickness laid round one line, turning `turns` times on their way. `tress` lays its strands only to the side of `face` and shows a bare core from behind.
 * `path` `[[x, y, z, radius], ...]` metres, as for `tress`. Solids: `add(f, plait(...))`.
 */
export function plait(path, { n = 5, turns = 0.8, seed = 1, k: join = 0.0015 } = {}) {
  const S = spline(path, 26), m = S.length - 1, out = [[limb(path.map(([x, y, z, r]) => [x, y, z, 0.55 * r])), 0.002]];
  for (let i = 0; i < n; i++) {
    const w = 0.8 + 0.4 * hash(i, seed, 71), g0 = (i + 0.4 * hash(i, seed, 72)) / n * 2 * Math.PI, l = [];
    for (let j = 0; j <= m; j++) { const t = j / m, d = V.norm(V.sub(S[Math.min(m, j + 1)].slice(0, 3), S[Math.max(0, j - 1)].slice(0, 3))), x = V.norm(V.cross(d, [0.3, 0.2, 0.93])), y = V.cross(d, x), r = S[j][3], g = g0 + turns * 2 * Math.PI * t + 0.35 * Math.sin(9 * t + i); l.push([...V.add(S[j].slice(0, 3), V.add(V.mul(x, 0.56 * r * Math.cos(g)), V.mul(y, 0.56 * r * Math.sin(g)))), r * 0.5 * w * (j === m ? 0.5 : 1)]); }
    out.push([limb(l), join]);
  }
  return out;
}

/** Curls that stand off the head as solids (metres of the head, for the parts `hair` returns). A whole head of these is a heap of marbles: use `curls` for the mass and `hook` for the single ones; a snail is for a beard (ЛС-16) or a wig. A lump wound like a snail with a drilled eye, `r` mm. `drills` collects the holes: hand them on as `parts.drill`. */
export function boss({ p, n }, r, { hand = 1, at = 0, turns = 1.35, thick = 0.38, eye = 0.17, rise = 0.32, drills = null } = {}) {
  if (drills && eye) { const x = V.norm(V.cross(Math.abs(n[1]) < 0.9 ? [0, 1, 0] : [1, 0, 0], n)), y = V.cross(n, x), a = at * 0.0175 + hand * turns * 6.28 + 2.2; drills.push({ mm: V.add(V.mad(p, n, r * 0.45), V.add(V.mul(x, Math.cos(a) * r * 0.24), V.mul(y, Math.sin(a) * r * 0.24))), r: [eye * r, eye * r * 0.7], to: V.mul(n, -r * 0.8), k: 0.5 }); }
  return snail(V.mul(p, 0.001), n, r * 0.001, { thick, turns, hand, at, rise, k: 0.0016 });
}
/**
 * One thick leaf of a wreath in marble as a solid: a slab that follows the head, pointed at both ends, swelling along the middle, with a groove for its rib and a soft wave in it.
 * `pts` three or more points in mm from the stalk to the tip (from `aim` or `G.on`, lifted 6 to 14 mm over the hair, the tip highest), `out` the direction it looks (one for all, or a function of the point), `wide` half its width in mm;
 * `thick` half its thickness, `rib` depth of the groove, `turn` how far it is tipped along its axis (degrees). A leaf is 4 to 6 times as long as wide.
 * `bent`: for a leaf that curves sideways; without it the outer edge of such a leaf splits like fingers.
 */
export function leaf(pts, out, wide, { thick = 5, rib = 1.4, turn = 0, seed = 1, bent = false } = {}) {
  const N = 12, P = spline(pts.map((p) => p.slice(0, 3)), N), n = typeof out === 'function' ? out : () => out, S = [], s1 = hash(seed, 3) * 6.28, ca = Math.cos(turn * Math.PI / 180), sa = Math.sin(turn * Math.PI / 180), pad = (wide + thick + 3) / 1000;
  for (let i = 0; i + 1 < P.length; i++) { const u = V.sub(P[i + 1], P[i]), L = V.len(u), d = V.mul(u, 1 / L), o = n(V.lerp(P[i], P[i + 1], 0.5)), m = V.norm(V.sub(o, V.mul(d, V.dot(o, d)))), v = V.cross(m, d); S.push({ a: P[i], d, L, m: V.add(V.mul(m, ca), V.mul(v, sa)), v: V.sub(V.mul(v, ca), V.mul(m, sa)) }); }
  // the frame turns evenly along the leaf: one frame for each piece makes a stair of a leaf that winds round the head
  const F = Array.from({ length: S.length + 1 }, (_, i) => { const a = S[Math.max(0, i - 1)], b = S[Math.min(S.length - 1, i)], d = V.norm(V.add(a.d, b.d)), g = V.add(a.m, b.m), m = V.norm(V.mad(g, d, -V.dot(g, d))); return { d, m }; });
  const f = (x, y, z) => {
    const p = [x * 1000, y * 1000, z * 1000]; let best = 1e9, B = S[0], bt = 0, bi = 0; for (let i = 0; i < S.length; i++) { const s = S[i], e = V.sub(p, s.a), t = Math.min(s.L, Math.max(0, V.dot(e, s.d))), q = V.dist(p, V.mad(s.a, s.d, t)); if (q < best - 1e-9) { best = q; B = s; bt = t; bi = i; } }
    const e0 = V.sub(p, B.a), l = V.dot(e0, B.d), h = bt / B.L, A0 = F[bi], A1 = F[bi + 1], D = V.norm(V.lerp(A0.d, A1.d, h)), M0 = V.lerp(A0.m, A1.m, h), M = V.norm(V.mad(M0, D, -V.dot(M0, D))), X = V.cross(M, D), e = V.mad(e0, B.d, -bt), c = Math.min(1, Math.max(0, (bi + bt / B.L) / S.length)), W = Math.max(1.2, wide * Math.min(1, 1.12 * Math.sin(Math.PI * (0.06 + 0.94 * c) ** 0.72) ** 0.8)), q = V.dot(e, X) + wide * 0.1 * Math.sin(4 * c + s1), T = thick * (0.45 + 0.55 * Math.sqrt(W / wide)), w = V.dot(e, M) + 0.16 * q * q / W - 0.8 * Math.sin(7 * c + s1) * q / W;
    const over = bent && (l < 0 ? bi > 0 : bi < S.length - 1) ? 0 : l < 0 ? -l : Math.max(0, l - B.L), g = (Math.hypot(q / W, w / T, over / 4) - 1) * Math.min(W, T) * 0.75; return (g + (w > 0 ? rib * Math.exp(-((q / 1.6) ** 2)) * Math.max(0, 1 - Math.abs(g) / 4) * Math.min(1, W / 6) : 0)) / 1000;
  };
  f.b = [0, 1, 2].map((i) => Math.min(...P.map((p) => p[i])) / 1000 - pad).concat([0, 1, 2].map((i) => Math.max(...P.map((p) => p[i])) / 1000 + pad)); f.slack = rib / 1000; return f;
}

/** A roll through pixels of a photograph, a solid part (metres of the head): the brim and the folds of a cap, a turban, a thick lock. `to` from `aim`, `pts` `[[px, py, radius mm, lift mm = 0], ...]`: the middle of the roll stands `lift` over the skin. */
export const roll = (to, pts) => limb(pts.map(([x, y, r, l = 0]) => { const q = to(x, y, l); return [q.p[0] / 1000, q.p[1] / 1000, q.p[2] / 1000, r / 1000]; }));

/**
 * A cap, a turban, a hood: soft stuff whose outline is drawn on the photograph (`line`, closed, marked pixels; where it crosses the forehead it is the edge of the brim), swollen like a cushion: `round` mm the radius of its edge at the forehead, up to `brim` mm above the eyes, `behind` its radius over that and at the back of the head (a hat with one small radius all round looks like a box from the side), `front` and `back` mm
 * how far it reaches before and behind the ear holes along the line of sight. `folds` `[[[px, py, half width mm, depth mm], ...], ...]`: a groove (depth > 0) or a ridge (< 0) drawn on its front. From the side it is
 * its front edge goes back `rake` mm for each mm below the brim (0 stands upright like a board; 0.8 for a cap that is pulled down over the ears), its crown sinks `droop` mm towards the front and the back (a drawn outline alone is as high there as in the middle, a box from the side), and it is domed by an egg round `mid` (mm of the head), as large as the outline wants; `dome` its half axes in mm when it must be flatter (a warning tells what it cuts off). A solid part (metres of the head).
 */
export function cushion(o, line, { photo = 0, front = 108, back = -104, round = 32, behind = 62, brim = 62, rake = 0, droop = 30, folds = [], soft = 0.004, dome: egg = null, mid: m0 = [0, 36, -6] } = {}) {
  const c = o.cams[photo], D = c.dist || 3200, R = c.R, L = plate(rounded(line.map(([x, y]) => [(x - c.x) / c.s / 1000, (c.y - y) / c.s / 1000])), 0.002), mid = (front + back) / 2000, T = (front - back) / 2000, q = [0, 0, 0];
  const slab = (x, y, z) => { c.project(x * 1000, y * 1000, z * 1000, q); const w = R[2][0] * x + R[2][1] * y + R[2][2] * z - mid, e = -L((q[0] - c.x) / c.s / 1000, (c.y - q[1]) / c.s / 1000 + droop / 1000 * Math.min(1.2, (w / T) ** 2) * smoothstep(brim / 1000 + 0.008, brim / 1000 + 0.08, y)), r = Math.min(T, (round + (behind - round) * (w < 0 ? smoothstep(0, -0.03, w) : smoothstep(brim / 1000, brim / 1000 + 0.045, y))) / 1000), a = r - e, b = Math.abs(w) - (T - r), m = Math.max(a, b); return (m <= 0 ? m : Math.hypot(Math.max(0, a), Math.max(0, b))) - r; };
  // the egg is as large as the outline wants, but no deeper; one that is given and too small cuts the drawn cap, and says so
  const dome = [...(egg || [132, 104, 122])], reachOf = () => Math.max(...line.map(([x, y]) => { const d = (front + back) / 2, u = (x - c.x) / c.s, v = (c.y - y) / c.s; return Math.hypot(...[0, 1, 2].map((i) => (R[0][i] * u + R[1][i] * v + R[2][i] * d - m0[i]) / dome[i])); })), far = reachOf();
  if (!egg) for (let k = 0; k < 40 && reachOf() > 0.97; k++) for (const i of [0, 1, 2]) dome[i] *= 1 + 0.02 * (1 - Math.abs(R[2][i]));
  if (egg && far > 1.02) console.warn(`cushion: the dome [${egg}] cuts up to ${Math.round((far - 1) * 110)} mm off the outline that is drawn`);
  slab.b = [-0.24, -0.24, -0.24, 0.24, 0.24, 0.24]; const egged = intersect(slab, ellipsoid(m0.map((v) => v / 1000), dome.map((v) => v / 1000)), 0.02), steep = Math.hypot(1, rake);
  const board = (x, y, z) => (R[2][0] * x + R[2][1] * y + R[2][2] * z - mid - T + rake * Math.max(0, brim / 1000 - y)) / steep; board.b = slab.b;
  const f = rake ? intersect(egged, board, 0.018) : egged;
  const at = (px, py, d) => { const g = c.s / (1 - d / D), u = (px - c.x) / g, v = (c.y - py) / g; return [0, 1, 2].map((i) => (R[0][i] * u + R[1][i] * v + R[2][i] * d) / 1000); }, on = (px, py) => { let d = front + 1; while (d > mid * 1000 && f(...at(px, py, d)) > 0) d -= 0.5; return d; };
  f.b = [-0.24, -0.24, -0.24, 0.24, 0.24, 0.24]; f.slack = 0.004 + droop / 2000;
  const cut = [], up = []; for (const l of folds) { const out = l.some((p) => p[3] < 0), part = [limb(l.map(([x, y, w, h]) => [...at(x, y, on(x, y) + (out ? -w - h : w - h)), w / 1000])), soft]; (out ? up : cut).push(part); }
  return add(carve(f, cut), up);
}

/** A lock through `[[az, el, lift mm, half width mm], ...]` on the globe, or through points `[x, y, z, lift, half width]` in mm (`at`). */
export const lock = (G, knots, o = {}) => ({ pts: knots.map(([az, el, l, w]) => [...G.on(az, el).map((v) => v * 1000), l, w]), ...o });
export const at = (pts, o = {}) => ({ pts, ...o });
/** A pen on the photograph: `[[px, py, lift mm, half width mm], ...]` -> a lock on the skin that shows there. A pixel beside the head falls on its edge. */
export function pen(skin, cam) {
  const look = shown(skin, cam), m = cam.project(0, 20, 0).slice();
  return (pts, o = {}) => ({ pts: pts.map(([x, y, l, w]) => { let q = look(x, y); for (let i = 1; !q && i < 60; i++) q = look(x + (m[0] - x) * i / 60, y + (m[1] - y) * i / 60); return [...q, l, w]; }), ...o });
}

const cell = 7, key = (x, y, z) => (Math.floor(x / cell) + 64) * 65536 + (Math.floor(y / cell) + 128) * 256 + Math.floor(z / cell) + 64;
/**
 * Lay locks on a skin (mm). A lock: `{ pts: [[x, y, z, lift, half width], ...] }` and
 *   `round` share of the half width its back is rounded (0.45), `strands` grooves along it, `deep` mm of them, `lean` share by which its left side stands higher than its right (-1 .. 1),
 *   `twist` how far the strands wander across it, `rib` mm of a midrib (a leaf), `seed`;
 * a curl: `{ curl: [x, y, z], r, lift, turns, hand: 1 | -1, drill: mm, at: degrees }` a snail with a drilled eye; a hole: `{ hole: [x, y, z], r, deep }` between curls.
 * @param {object} skin `{ pos, idx, nrm }` changed in place  @param {object[]} locks later ones win where two are equally high  @param {{ blend?: number, keep?: Function }} o `blend` mm of the join; `keep(p)` 0..1 fades the hair out
 */
export function lay(skin, locks, { blend = 0.5, keep = null } = {}) {
  const { pos, nrm } = skin, n = pos.length / 3, grid = new Map(), H = new Float32Array(n).fill(-1e9), D = new Float32Array(n);
  for (let i = 0; i < n; i++) { const k = key(pos[i * 3], pos[i * 3 + 1], pos[i * 3 + 2]), l = grid.get(k); if (l) l.push(i); else grid.set(k, [i]); }
  const near = (p, r, fn) => { const a = p.map((v) => Math.floor((v - r) / cell)), b = p.map((v) => Math.floor((v + r) / cell)); for (let x = a[0]; x <= b[0]; x++) for (let y = a[1]; y <= b[1]; y++) for (let z = a[2]; z <= b[2]; z++) { const l = grid.get((x + 64) * 65536 + (y + 128) * 256 + z + 64); if (l) for (const i of l) fn(i); } };
  const join = (i, h) => { const a = H[i]; if (a < -1e8) { H[i] = h; return; } const d = Math.abs(a - h), k = blend; H[i] = Math.max(a, h) + (d < k ? (k - d) ** 2 / (4 * k) : 0); };
  let e = 0;
  for (const L of locks) {
    e++;
    if (L.hole) { near(L.hole, L.r * 1.8, (i) => { const d = Math.hypot(pos[i * 3] - L.hole[0], pos[i * 3 + 1] - L.hole[1], pos[i * 3 + 2] - L.hole[2]) / L.r; D[i] = Math.max(D[i], L.deep * Math.exp(-(d ** 4))); }); continue; }
    if (L.curl) {
      const c = L.curl, R = L.r, hand = L.hand || 1, turns = L.turns ?? 1.6; let N = [0, 0, 0]; near(c, 5, (i) => { for (let k = 0; k < 3; k++) N[k] += nrm[i * 3 + k]; }); N = V.norm(N); const X = V.norm(V.cross(Math.abs(N[1]) < 0.9 ? [0, 1, 0] : [1, 0, 0], N)), Y = V.cross(N, X), a0 = (L.at || 0) * Math.PI / 180;
      near(c, R * 1.25, (i) => {
        const d = [pos[i * 3] - c[0], pos[i * 3 + 1] - c[1], pos[i * 3 + 2] - c[2]], u = V.dot(d, X), v = V.dot(d, Y), a = Math.atan2(v, u) * hand - a0, wob = 1 + 0.08 * Math.sin(2 * a + e), r = Math.hypot(u, v) / (R * wob); if (r >= 1 || Math.abs(V.dot(d, N)) > R * 1.2) return;
        const s = r * turns - a / 6.2832, ridge = 0.5 + 0.5 * Math.cos(6.2832 * s), dome = Math.sqrt(1 - r * r);
        join(i, L.lift + R * 0.5 * (dome - 0.6) + R * 0.2 * (ridge - 0.6) * smoothstep(0, 0.35, r) - (L.drill || 0) * Math.exp(-((r * R / (0.2 * R)) ** 2)));
      });
      continue;
    }
    const src = L.pts, m = src.length < 2 ? 1 : Math.max(6, (src.length - 1) * 6), P = src.length > 1 ? spline(src, m) : src, len = [0], wmax = Math.max(...P.map((p) => p[4])), done = new Set(), seed = L.seed ?? e;
    for (let j = 1; j < P.length; j++) len.push(len[j - 1] + V.dist(P[j], P[j - 1])); const total = len[P.length - 1] || 1, { round = 0.45, strands = 3, deep = 0.9, lean = 0, twist = 0.25, rib = 0 } = L, p1 = hash(seed, 3) * 6.28, p2 = hash(seed, 5) * 6.28, w0 = 0.7 + 0.6 * hash(seed, 7);
    for (const p of P) near(p.slice(0, 3), wmax * 1.1, (i) => done.add(i));
    for (const i of done) {
      const x = pos[i * 3], y = pos[i * 3 + 1], z = pos[i * 3 + 2]; let best = 1e9, bj = 0, bt = 0;
      for (let j = 0; j + 1 < P.length; j++) { const a = P[j], b = P[j + 1], ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2], l = ux * ux + uy * uy + uz * uz || 1e-9, t = Math.min(1, Math.max(0, ((x - a[0]) * ux + (y - a[1]) * uy + (z - a[2]) * uz) / l)), d = (x - a[0] - ux * t) ** 2 + (y - a[1] - uy * t) ** 2 + (z - a[2] - uz * t) ** 2; if (d < best) { best = d; bj = j; bt = t; } }
      const a = P[bj], b = P[bj + 1], w = a[4] + (b[4] - a[4]) * bt, d = Math.sqrt(best); if (d >= w) continue;
      const T = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], E = [x - a[0], y - a[1], z - a[2]], C = V.cross(T, E), u = (C[0] * nrm[i * 3] + C[1] * nrm[i * 3 + 1] + C[2] * nrm[i * 3 + 2] > 0 ? 1 : -1) * d / w, s = (len[bj] + bt * (len[bj + 1] - len[bj])) / total;
      let h = a[3] + (b[3] - a[3]) * bt - w * round * (1 - Math.sqrt(1 - u * u)) + lean * w * 0.3 * u; const rim = 1 - (w - d) / 1.2; if (rim > 0) h -= 1.5 * rim * rim;
      if (strands) { const q = (u + twist * Math.sin(5 * s + p1)) * strands * 0.5 + p2, g = 0.5 + 0.5 * Math.cos(6.2832 * q), k = 0.6 + 0.4 * Math.sin(2.1 * Math.floor(q + 0.5) * w0 + p1); h -= deep * g * g * g * k * Math.min(1, w / 3.5) * smoothstep(0, 0.12, s) * (1 - 0.6 * smoothstep(0.85, 1, s)); }
      if (rib) h += rib * (Math.exp(-((d / 1.1) ** 2)) - 0.5 * Math.exp(-(((d - 1.9) / 0.9) ** 2)));
      // a lock runs out into the skin: its rim never cuts deeper than a third of its lift, or a thin tip on a bare temple gets a groove all round and looks like a chip or a claw
      join(i, Math.max(h, -(L.sink ?? Math.min(1.2, 0.35 * Math.max(0, a[3] + (b[3] - a[3]) * bt)))));
    }
  }
  for (let i = 0; i < n; i++) { H[i] = (H[i] < -1e8 ? 0 : H[i]) - D[i]; if (keep && H[i]) H[i] *= keep([pos[i * 3], pos[i * 3 + 1], pos[i * 3 + 2]]); }
  for (let i = 0; i < n; i++) if (H[i]) for (let c = 0; c < 3; c++) pos[i * 3 + c] += H[i] * nrm[i * 3 + c];
  if (skin.pos.length) unfold(skin, Float32Array.from(nrm)); return skin;
}

/** Going from the crown `pole` [az, el] in the bearing `b` (0 = towards the face, degrees, + to the figure's left) by `d` degrees: `(b, d) -> [az, el]`. */
export function from(G, pole) {
  const p = G.dir(...pole), z = [0, 0, 1], t = V.norm(V.sub(z, V.mul(p, V.dot(z, p)))), s = V.cross(p, t);
  return (b, d) => { const a = b * Math.PI / 180, e = d * Math.PI / 180, h = V.add(V.mul(t, Math.cos(a)), V.mul(s, Math.sin(a))), q = V.add(V.mul(p, Math.cos(e)), V.mul(h, Math.sin(e))); return [Math.atan2(q[0], q[2]) * 180 / Math.PI, Math.asin(q[1]) * 180 / Math.PI]; };
}
/**
 * Rows of short pointed locks from the crown to the hair line, the lowest first, each row over the roots of the one below (Roman hair).
 * @param {object} o `pole`, `line(az)`, `long` degrees a lock, `step` degrees between rows, `wide` mm half width, `n` locks in a full round at 90 degrees, `lift` mm, `hook(b, d)` degrees a tip swings, `skip(az, el)`, `seed`, `last` how close to the crown, `lock` options of every lock
 */
export function rows(G, { pole, line, long = 22, step = 11, wide = 6, n = 32, lift = 1.8, hook = () => 0, skip = null, seed = 1, last = 8, below = 0, lock: o = {} }) {
  const go = from(G, pole), end = (b) => { for (let d = 10; d < 170; d += 1) { const [az, el] = go(b, d); if (el < line(az) - below) return d; } return 170; }, out = [];
  for (let r = 0; r < 20; r++) {
    let any = false;
    for (let i = 0; i < n; i++) {
      const h = (k) => hash(i * 7 + k, r * 13 + seed, seed) - 0.5, b0 = (i + (r % 2) * 0.5 + 0.5 * h(1)) / n * 360 - 180, d1 = end(b0) - r * step - step * 0.4 * (h(2) + 0.5) * (r ? 1 : 0.5); if (d1 < last) continue;
      const need = Math.sin(Math.min(90, d1) * Math.PI / 180); if (hash(i, r, seed + 9) > need * 1.15) continue; any = true;
      const L = Math.min(long * (0.8 + 0.5 * (h(3) + 0.5)), d1 - 2), s = hook(b0, d1) * (0.6 + 0.9 * (h(4) + 0.5)), w = wide * (0.75 + 0.55 * (h(5) + 0.5)), l = lift * (0.8 + 0.5 * (h(6) + 0.5)), p = (t, k, q) => { const d = d1 - L * (1 - t), a = go(b0 + s * t * t / Math.max(0.3, Math.sin(d * Math.PI / 180)), d); return [...a, l * k, w * q]; };
      const K = [p(0, 0.2, 0.6), p(0.3, 0.8, 1), p(0.65, 1.1, 0.95), p(0.9, 1, 0.55), p(1.06, 0.6, 0.16)]; if (skip && skip(K[2][0], K[2][1])) continue;
      out.push(lock(G, K, { seed: i * 31 + r, lean: 0.8 * Math.sign(s || h(7)), ...o }));
    }
    if (!any) break;
  }
  return out;
}

/** A wreath: leaves in pairs along `path(t)` (t -1 .. 1 -> [az, el], 0 where the two branches meet), `n` pairs a branch, `long` and `wide` mm of a leaf, `lift` mm of its tip, `skip(t)` a gap; none like its neighbour, one in seven broken short. */
export function wreath(G, path, { n = 12, long = 34, wide = 7.5, lift = 6, spread = 32, seed = 1, skip = null, both = true, from: t0 = 0.02 } = {}) {
  const out = [];
  for (const s of both ? [1, -1] : [1]) for (let i = 0; i < n; i++) for (const q of [-1, 0, 1]) {
    const j = (k) => hash(i * 11 + k, q + 5, seed + (s > 0 ? 0 : 50)) - 0.5, t = 1 - (i + 0.35 * j(1)) / n, a = path(s * Math.max(t0, t)), b = path(s * Math.max(0, t - 0.03)); if (skip && skip(s * t)) continue;
    const A = G.on(...a), B = G.on(...b), d = V.norm(V.sub(B, A)), o = V.norm(V.sub(A, G.c)), side = V.cross(o, d), g = (q * spread + 16 * j(2)) * Math.PI / 180, dir = V.add(V.mul(d, Math.cos(g)), V.mul(side, Math.sin(g))), L = long * (q ? 1 : 0.9) * (0.85 + 0.35 * (j(3) + 0.5)) * (hash(i, q + 9, seed) > 0.86 ? 0.55 : 1) / 1000, w = wide * (0.8 + 0.45 * (j(4) + 0.5)), top = lift * (0.75 + 0.6 * (j(5) + 0.5)) * (q ? 0.85 : 1.1), foot = V.add(A, V.mul(side, q * 0.0025));
    const at = (u) => { const p = V.add(foot, V.mul(dir, u * L)), z = G.at(p); return G.on(z[0], z[1]).map((v) => v * 1000); };
    out.push({ pts: [[0, 0.25, 0.25], [0.25, 0.6, 0.85], [0.52, 0.9, 1], [0.8, 1.05, 0.6], [1, 1, 0.1]].map(([u, l, k]) => [...at(u), top * l, w * k]), round: 0.16, strands: 0, rib: 0.7, lean: 0.9 * Math.sign(j(6)), seed: i });
  }
  return out;
}
export { spline, hash, smoothstep, noise3, V, limb };

/**
 * A skin of its own for what stands off the head (a fan, a knot, a bun, a tuft, the crown of a cap): a round body through `rows` `[[share of the way 0..1 ignored, y mm, radius share, dx, dz], ...]` from its foot to its top, half axes `rx`, `rz` mm round `c`.
 * Lay locks on it like on the head (`on(az, t, lift, w)` gives their points), then `solid(mesh)` is its clay. `turn` (M3) tips it.
 */
export function tuft({ c = [0, 0, 0], rx = 60, rz = 50, rows, edge = 1.1, R = M3.ident() }) {
  const S = spline(rows.map(([y, r, dx = 0, dz = 0]) => [y, r, dx, dz]), (rows.length - 1) * 16), len = [0]; for (let i = 1; i < S.length; i++) len.push(len[i - 1] + Math.hypot(S[i][0] - S[i - 1][0], (S[i][1] - S[i - 1][1]) * (rx + rz) / 2)); const L = len[S.length - 1];
  const at = (t) => { const d = Math.min(1, Math.max(0, t)) * L; let i = 1; while (i < S.length - 1 && len[i] < d) i++; const u = (d - len[i - 1]) / (len[i] - len[i - 1] || 1); return S[i].map((v, k) => S[i - 1][k] + (v - S[i - 1][k]) * u); };
  const P = (az, t) => { const [y, r, dx, dz] = at(t), a = az * Math.PI / 180; return V.add(c, M3.apply(R, [Math.sin(a) * rx * Math.max(r, 0) + dx, y, Math.cos(a) * rz * Math.max(r, 0) + dz])); };
  const nt = Math.ceil(L / edge), na = Math.ceil(Math.PI * (rx + rz) * Math.max(...S.map((q) => q[1])) / edge / 1.1), pos = [...P(0, 0)], idx = []; for (let j = 1; j < nt; j++) for (let i = 0; i < na; i++) pos.push(...P(i / na * 360, j / nt)); pos.push(...P(0, 1)); const at2 = (j, i) => 1 + (j - 1) * na + i % na, top = pos.length / 3 - 1;
  for (let i = 0; i < na; i++) { idx.push(0, at2(1, i + 1), at2(1, i)); idx.push(top, at2(nt - 1, i), at2(nt - 1, i + 1)); for (let j = 1; j < nt - 1; j++) idx.push(at2(j, i), at2(j, i + 1), at2(j + 1, i + 1), at2(j, i), at2(j + 1, i + 1), at2(j + 1, i)); }
  if (S[S.length - 1][0] < S[0][0]) for (let i = 0; i < idx.length; i += 3) { const v = idx[i + 1]; idx[i + 1] = idx[i + 2]; idx[i + 2] = v; }
  const p = Float32Array.from(pos), q = Uint32Array.from(idx); return { pos: p, idx: q, nrm: normals(p, q), on: (az, t, l, w) => [...P(az, t), l, w] };
}
