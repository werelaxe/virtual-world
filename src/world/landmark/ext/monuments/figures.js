/**
 * Monument figures: the kit's carved figure (kit/sculpture.js `figure`, kit/figure/) with the clothes of the
 * 18th- and 19th-century bronze monuments of the city that the kit does not have: a heavy cloak hanging from the
 * shoulders round the body to the plinth (the field-marshals of Kazan Square, Catherine's marshals, her ermine
 * mantle), high boots, a wig with side rolls and a queue, a field-marshal's baton.
 *
 * `statue(g, o)` takes every option of `figure` (`h`, `pose`, `detail`, `robe`, `coatLen`, `fur`, `mantle`, `hair`,
 * `holdR`, ...) and draws the figure in the current frame (origin between the feet, +z front) WITHOUT a transform
 * of its own, so the skeleton it returns is in the caller's frame: `{ S, R, F, handR, handL, head }` (`S` the
 * skeleton of kit/figure/body.js: `S.legs[±1].knee`, `S.arms[±1].hand`, `S.headC`, `S.spine(p)`; side −1 = the
 * figure's right). At the far level it draws the kit's silhouette and returns `S: null`.
 *
 * Extra options:
 * - `cloak2`: `{ range: [a0, a1], top, hem, ease, folds, amp, seed, arms, wrap }` (see `cloakDrape`);
 * - `boots`: `true` or `{ top, r }`: riding boots to below the knee over breeches;
 * - `wig`: `true`: an 18th-century wig: rolls over the ears, a queue tied at the nape;
 * - `bulk`: `[sx, sz]`: widen the whole figure (a coat over a heavy body; Catherine's courtiers).
 *
 * Built in workers: deterministic (seeded by the options), DOM-free.
 */
import { drawFigure } from '../../kit/figure/index.js';
import { POSES } from '../../kit/sculpture.js';
import { Finish, add, madd, norm, clamp, smooth, mix, lerp3, grid, tube, blob, prng, TAU } from '../../kit/figure/mesh.js';
import { bodySupport, hangAxis } from '../../kit/figure/drapery.js';

/** The merged pose of `figure` (a name, or `{ base, ... }` over a named pose, over `stand`). */
function poseOf(o) {
  const pIn = typeof o.pose === 'string' ? POSES[o.pose] : o.pose;
  return { ...POSES.stand, ...(pIn && pIn.base ? POSES[pIn.base] : null), ...pIn };
}

/**
 * A monument figure with the extra clothes above; see the header.
 * @param {import('../../kit/geo.js').Geo} g
 * @param {Object} o
 */
export function statue(g, o) {
  const H = o.h || 2;
  if (g.far) {
    const f = g.figure({ h: H, pose: o.pose, female: o.female });
    return { S: null, R: null, F: null, handR: f.handR, handL: f.handL, head: f.head };
  }
  const bulk = o.bulk || null;
  if (bulk) g.push().scale(bulk[0], 1, bulk[1]);
  const fig = drawFigure(g, o, poseOf(o));
  const S = fig.S, R = fig.R;
  const F = new Finish(g, H, o.finish !== false);
  if (o.boots) boots(g, F, S, R, o.boots === true ? {} : o.boots);
  if (o.wig) wig(g, F, S, R);
  if (o.cloak2) cloakDrape(g, F, S, R, o.cloak2);
  const out = { S, R, F, handR: S.arms[-1].hand, handL: S.arms[1].hand, head: S.headC };
  if (bulk) {
    const sc = (p) => [p[0] * bulk[0], p[1], p[2] * bulk[1]];
    out.handR = sc(out.handR);
    out.handL = sc(out.handL);
    out.head = sc(out.head);
    out.scale = sc;
    g.pop();
  } else out.scale = (p) => p;
  return out;
}

/** Riding boots: a shaft from below the knee to the ankle, a turned-down top (the shoe is the kit's). */
function boots(g, F, S, R, o) {
  const H = S.H;
  const seg = R.r >= 3 ? 12 : R.r === 2 ? 9 : 6;
  for (const side of [-1, 1]) {
    const l = S.legs[side];
    const a = lerp3(l.knee, l.ankle, o.top === undefined ? 0.08 : o.top);
    const b = madd(l.ankle, l.sh, -0.012 * H);
    const r0 = (o.r || 0.031) * H;
    tube(g, F, [a, lerp3(a, b, 0.45), b], [[0, r0 * 1.12, r0 * 1.12], [0.12, r0 * 1.06, r0 * 1.06], [0.18, r0, r0 * 0.98], [1.2, r0 * 0.86, r0 * 0.92, -0.003 * H], [2, r0 * 0.74, r0 * 0.86]], { seg, ref: l.fwd, startCap: true, capRings: 1, cav: (u) => (u < 0.15 ? 0.3 : 0.05) });
  }
}

/** An 18th-century wig over the kit's short hair: a roll over each ear and a queue tied with a bow at the nape. */
function wig(g, F, S, R) {
  if (R.r < 1) return;
  const H = S.H;
  const M = S.Rh;
  const at = (x, y, z) => add(S.headC, [M[0] * x + M[1] * y + M[2] * z, M[3] * x + M[4] * y + M[5] * z, M[6] * x + M[7] * y + M[8] * z].map((v) => v * H));
  const seg = R.r >= 3 ? 8 : 5;
  for (const s of [-1, 1]) {
    // a horizontal roll of curls over the ear, from the temple to behind the ear
    tube(g, F, [at(s * 0.046, 0.0, 0.022), at(s * 0.052, -0.004, -0.004), at(s * 0.045, -0.002, -0.03)], [[0, 0.011 * H, 0.011 * H], [1, 0.013 * H, 0.012 * H], [2, 0.01 * H, 0.01 * H]], { seg, ref: [0, 1, 0], startCap: true, endCap: true, capRings: 1, cav: () => 0.25 });
  }
  // the queue: a short tail of hair behind the neck, and its bow
  tube(g, F, [at(0, -0.035, -0.05), at(0, -0.075, -0.058), at(0, -0.11, -0.05)], [[0, 0.012 * H, 0.01 * H], [1, 0.01 * H, 0.009 * H], [2, 0.006 * H, 0.006 * H]], { seg, ref: [0, 0, -1], startCap: true, endCap: true, capRings: 1, cav: () => 0.2 });
  blob(g, F, at(0, -0.045, -0.058), [0.022 * H, 0.012 * H, 0.008 * H], { seg: 8, rings: 4, cav: 0.25 });
}

/**
 * A heavy cloak (or a mantle) hanging from the shoulders round the body to a hem: an open sheet of rings from the
 * top edge down, resting on the shoulders, the torso, the legs and (`arms`) the arms under it, falling straight
 * from whatever pushes it out, with deep vertical folds that widen and deepen towards the hem.
 * `o`: `range: [a0, a1]` angles round the body (radians from the front towards the figure's left, increasing; the
 * gap between a1 and a0 + 2π is the opening), `top(th)` / `hem(th)` heights in figure heights (numbers or
 * functions of the angle), `ease` (figure heights; the fullness), `folds` (count), `amp` (fold depth, figure
 * heights), `seed`, `arms: [-1, 1]` (the arms it covers), `flare` (the hem spreads on the plinth), `fur` (a
 * rolled fur edge on the hem and the fronts: Catherine's ermine), `collar` (a turned-down collar round the top),
 * `roll` (the thickness of the gathered top edge, figure heights; default 0.008), `neck: false` (no cloth over
 * the shoulders up to the neck), `neckR` (figure heights).
 * Returns the rows drawn.
 */
export function cloakDrape(g, F, S, R, o) {
  const H = S.H;
  const r = R.r;
  const [a0, a1] = o.range || [1.2, TAU - 1.2];
  const span = a1 - a0;
  const U = Math.max(6, Math.round((r >= 3 ? 64 : r === 2 ? 36 : r === 1 ? 14 : 8) * Math.min(1, span / 4.5)));
  const V = r >= 3 ? 22 : r === 2 ? 13 : r === 1 ? 5 : 3;
  const topF = typeof o.top === 'function' ? o.top : () => (o.top === undefined ? 0.815 : o.top);
  const hemF = typeof o.hem === 'function' ? o.hem : () => (o.hem === undefined ? 0.02 : o.hem);
  const ease = (o.ease === undefined ? 0.018 : o.ease) * H;
  const axis = hangAxis(S);
  const sup = bodySupport(S, { shoulders: true, torsoEase: 0.012, legExtra: o.legExtra || 0.008 });
  // the arms under the cloak: spheres along the upper arm and the forearm
  const armBalls = [];
  for (const side of o.arms || []) {
    const A = S.arms[side];
    for (let i = 0; i <= 6; i++) armBalls.push({ c: lerp3(A.sh, A.el, i / 6), r: H * 0.042 });
    for (let i = 1; i <= 5; i++) armBalls.push({ c: lerp3(A.el, A.wr, i / 5), r: H * 0.034 });
  }
  const rnd = prng(o.seed || 7);
  const nF = Math.max(3, Math.round((o.folds || 12) * (r >= 3 ? 1 : r === 2 ? 0.75 : 0.45)));
  const amp = (o.amp === undefined ? 0.022 : o.amp) * H * (r >= 2 ? 1 : 0.7);
  const folds = [];
  for (let k = 0; k < nF; k++) {
    const sp = span / nF;
    folds.push({ th: a0 + (k + 0.5 + (rnd() - 0.5) * 0.6) * sp, w: sp * (0.55 + 0.3 * rnd()), a: amp * (0.6 + 0.7 * rnd()), start: 0.05 + 0.35 * rnd(), drift: (rnd() - 0.5) * 0.25 });
  }
  const ths = [];
  for (let j = 0; j <= U; j++) ths.push(a0 + (span * j) / U);
  const cache = new Map();
  const supAt = (y) => {
    const key = Math.round(y / (H * 0.003));
    let hit = cache.get(key);
    if (!hit) {
      hit = sup(key * H * 0.003);
      cache.set(key, hit);
    }
    return hit;
  };
  const rows = [], cav = [];
  let prev = null, prevY = null;
  for (let i = 0; i <= V; i++) {
    const t = i / V;
    const base = [], ysRow = [];
    for (let j = 0; j <= U; j++) {
      const th = ths[j];
      const yT = topF(th) * H, yB = hemF(th) * H;
      const y = mix(yT, yB, Math.pow(t, 0.85));
      ysRow.push(y);
      const ax = axis(y);
      const dx = Math.sin(th), dz = Math.cos(th);
      let s = supAt(y)(ax[0], ax[1], dx, dz);
      for (const b of armBalls) {
        const dy = y - b.c[1];
        if (Math.abs(dy) >= b.r) continue;
        const q = Math.sqrt(b.r * b.r - dy * dy);
        const vx = b.c[0] - ax[0], vz = b.c[2] - ax[1];
        const along = vx * dx + vz * dz;
        const p2 = vx * vx + vz * vz - along * along;
        if (p2 < q * q) s = Math.max(s, along + Math.sqrt(q * q - p2));
      }
      s = Math.max(s, 0.045 * H);
      let rr = s + ease * (0.35 + 0.65 * t);
      // the cloth falls straight from what pushes it out
      if (prev) rr = Math.max(rr, prev[j] - 0.12 * Math.max(0, prevY[j] - y));
      base.push(rr);
    }
    // cloth does not follow every kink round the body
    for (let pass = 0; pass < 3; pass++) {
      const b0 = base.slice();
      for (let j = 1; j < U; j++) base[j] = Math.max(b0[j], 0.25 * b0[j - 1] + 0.5 * b0[j] + 0.25 * b0[j + 1]);
    }
    prev = base.slice();
    prevY = ysRow;
    const fl = 1 + (o.flare || 0.08) * smooth(0.75, 1, t);
    const row = [], cr = [];
    for (let j = 0; j <= U; j++) {
      const th = ths[j];
      let best = 0, ref = 0;
      for (const f of folds) {
        const grow = smooth(f.start, f.start + 0.35, t);
        const a = f.a * grow;
        if (a <= 0) continue;
        if (a > ref) ref = a;
        const c = f.th + f.drift * t;
        const d = Math.abs(th - c);
        const w = f.w * (0.7 + 0.5 * t);
        if (d < w) best = Math.max(best, a * (0.5 + 0.5 * Math.cos((Math.PI * d) / w)));
      }
      // the edges stay flat (a rolled edge, not a ridge cut through)
      const edge = smooth(0, 0.12, (th - a0) / span) * smooth(1, 0.88, (th - a0) / span);
      const rr = base[j] * fl + (best - 0.45 * ref) * edge;
      const ax = axis(ysRow[j]);
      const rel = ref > 1e-6 ? best / ref : 1;
      // the hem lifts a little between the folds
      const y = ysRow[j] + (i === V ? 0.01 * H * (1 - rel) * edge : 0);
      let p = [ax[0] + rr * Math.sin(th), y, ax[1] + rr * Math.cos(th)];
      p = lerp3(p, S.spine(p), smooth(H * 0.5, H * 0.72, p[1]));
      row.push(p);
      cr.push(ref > 1e-6 ? clamp(1 - rel, 0, 1) * smooth(0, 0.012 * H, ref) * 0.9 : 0);
    }
    rows.push(row);
    cav.push(cr);
  }
  // where the cloak hangs from the shoulders the cloth lies over them up to the neck: one more row above the
  // first, drawn in to the neck (a small lip where the top edge is lower, never a zero-area strip)
  if (o.neck !== false) {
    const row0 = rows[0], lip = [], lipCav = [];
    for (let j = 0; j <= U; j++) {
      const th = ths[j];
      const w = smooth(0.7, 0.8, topF(th));
      const y = row0[j][1] + mix(0.004, 0.03, w) * H;
      const ax = axis(y);
      const rr0 = Math.hypot(row0[j][0] - axis(row0[j][1])[0], row0[j][2] - axis(row0[j][1])[1]);
      const rr = mix(rr0 - 0.008 * H, (o.neckR || 0.058) * H, w);
      let p = [ax[0] + rr * Math.sin(th), y, ax[1] + rr * Math.cos(th)];
      p = lerp3(p, S.spine(p), smooth(H * 0.5, H * 0.72, p[1]));
      lip.push(p);
      lipCav.push(0.1);
    }
    rows.unshift(lip);
    cav.unshift(lipCav);
  }
  grid(g, F, rows, { closed: false, flip: true, cav });
  if (r >= 1) {
    // rolled edges: the hem, the two fronts, the top (a fur border is thicker and lumpy)
    const fur = !!o.fur;
    const k = fur ? 2.2 : 1;
    const segE = r >= 3 ? (fur ? 8 : 5) : 4;
    const hem = rows[rows.length - 1];
    tube(g, F, hem, hem.map((_, i) => [i, H * 0.006 * k, H * 0.005 * k, 0, null, fur && r >= 2 ? { n: 5, a: 0.18, ph: i } : null]), { seg: segE, ref: [0, 1, 0], cav: () => 0.3 });
    for (const j of [0, U]) {
      const e = rows.map((rw) => rw[j]);
      tube(g, F, e, e.map((_, i) => [i, H * 0.007 * k * (fur ? 1.3 : 1), H * 0.005 * k, 0, null, fur && r >= 2 ? { n: 5, a: 0.18, ph: i * 1.3 } : null]), { seg: segE, ref: [0, 0, 1], cav: () => 0.25 });
    }
    const top = rows[0];
    const rl = o.roll ? o.roll / 0.008 : 1;
    tube(g, F, top, top.map((_, i) => [i, H * (o.collar ? 0.016 : 0.008) * k * rl, H * (o.collar ? 0.01 : 0.006) * k * rl, 0, null, fur && r >= 2 ? { n: 6, a: 0.2, ph: i * 0.7 } : null]), { seg: segE, ref: [0, 1, 0], startCap: true, endCap: true, capRings: 1, cav: () => 0.25 });
  }
  return rows;
}

/**
 * A field-marshal's baton from `a` along `dir` (normalised here), `l` long and `r` thick: a rod with a collar at
 * each end.
 */
export function baton(g, a, dir, l, r) {
  const d = norm(dir);
  const b = [a[0] + d[0] * l, a[1] + d[1] * l, a[2] + d[2] * l];
  g.capsule(a, b, r, r, { segments: g.seg(8, 5, 3) });
  if (!g.near) return;
  for (const p of [a, b]) g.ball({ rx: r * 1.45, ry: r * 1.45, rz: r * 1.45, x: p[0], y: p[1], z: p[2] });
}

