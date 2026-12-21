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
 * - `bulk`: `[sx, sz]`: widen the whole figure (a coat over a heavy body; Catherine's courtiers);
 * - `lap`: `true` or `{ to, amp, seed, over }` for a seated figure: the skirts of a coat laid over the thighs and
 *   falling between the knees to the shins (`to`: 0 knee .. 1 ankle; `over`: how far past the thighs it spreads).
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
  if (o.lap && S.sitting !== false) lapDrape(g, F, S, R, o.lap === true ? {} : o.lap);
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
 * The skirts of a coat over the lap of a seated figure, falling between the knees (see the `lap` option): a sheet
 * over both thighs from the hips to the knees, then hanging between the shins in a few folds.
 */
export function lapDrape(g, F, S, R, o) {
  const H = S.H;
  const r = R.r;
  const LR = S.legs[-1], LL = S.legs[1];
  const U = r >= 3 ? 12 : r === 2 ? 8 : 4;
  const to = o.to === undefined ? 0.75 : o.to;
  const over = (o.over === undefined ? 0.05 : o.over) * H;
  const amp = (o.amp === undefined ? 0.012 : o.amp) * H;
  const rnd = prng(o.seed || 9);
  const ph = [rnd() * TAU, rnd() * TAU];
  const up = [0, 1, 0];
  // the stations down the legs: [point on the right leg, point on the left leg, spread past them, sag, hang]
  const st = [];
  const thighTop = 0.058 * H;
  for (const t of [0.12, 0.55, 0.9]) st.push([madd(lerp3(LR.hip, LR.knee, t), up, thighTop), madd(lerp3(LL.hip, LL.knee, t), up, thighTop), over, 0.035 * H * (t < 0.5 ? 1 : 0.7), 0]);
  st.push([madd(madd(LR.knee, up, 0.025 * H), [0, 0, 1], 0.035 * H), madd(madd(LL.knee, up, 0.025 * H), [0, 0, 1], 0.035 * H), 0.0, 0.03 * H, 1]);
  const ks = r >= 2 ? [0.2, 0.45, 0.7, 1] : [0.5, 1];
  for (const k of ks) {
    const t = k * to;
    st.push([madd(lerp3(LR.knee, LR.ankle, t), [0, 0, 1], 0.03 * H), madd(lerp3(LL.knee, LL.ankle, t), [0, 0, 1], 0.03 * H), -0.035 * H * Math.min(1, k * 2), 0, 1 + k]);
  }
  const rows = [], cav = [];
  for (const [a, b, spread, sag, hang] of st) {
    const row = [], cr = [];
    const ax = norm([b[0] - a[0], 0, b[2] - a[2]]);
    const A = madd(a, ax, -spread), B = madd(b, ax, spread);
    for (let j = 0; j <= U; j++) {
      const u = j / U;
      let p = lerp3(A, B, u);
      const mid = Math.sin(Math.PI * u);
      p = madd(p, up, -sag * mid);
      if (hang > 0) {
        // folds deepen down the fall; the middle hangs a little back between the legs
        const f = amp * Math.min(1, hang) * (Math.sin(u * TAU * 1.5 + ph[0]) * 0.7 + Math.sin(u * TAU * 2.5 + ph[1]) * 0.3);
        p = madd(p, [0, 0, 1], f - 0.012 * H * mid * Math.min(1, hang));
      }
      row.push(p);
      cr.push(hang > 0 ? clamp(0.5 - 0.5 * Math.sin(u * TAU * 1.5 + ph[0]), 0, 1) * 0.6 : 0.1);
    }
    rows.push(row);
    cav.push(cr);
  }
  grid(g, F, rows, { closed: false, flip: true, cav });
  if (r >= 2) {
    const hem = rows[rows.length - 1];
    tube(g, F, hem, hem.map((_, i) => [i, H * 0.006, H * 0.005]), { seg: 4, ref: [0, 1, 0], cav: () => 0.3 });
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


/*
 * The animals of a relief (Krylov's fables round his pedestal): built from rounded parts, standing on y = 0,
 * facing +x, centred on z = 0, `s` metres to the withers (or the top of a bird's back). `pose`: 'stand' | 'sit'
 * (the haunches down) | 'lie'. A relief caller flattens them with a scale in z.
 */
const BEASTS = {
  // l: body length, w: body thickness, hd: head size, nk: neck rise, sn: snout length, ear: [size, kind], tl: tail
  bear: { l: 1.35, w: 0.42, hd: 0.3, nk: 0.05, sn: 0.16, ear: [0.07, 'round'], tl: [0.08, 0.06], leg: 0.11, low: 0.1 },
  wolf: { l: 1.3, w: 0.3, hd: 0.24, nk: 0.18, sn: 0.22, ear: [0.1, 'point'], tl: [0.45, 0.06], leg: 0.065 },
  fox: { l: 1.25, w: 0.26, hd: 0.2, nk: 0.15, sn: 0.22, ear: [0.1, 'point'], tl: [0.7, 0.1], leg: 0.05 },
  dog: { l: 1.2, w: 0.28, hd: 0.23, nk: 0.25, sn: 0.17, ear: [0.1, 'drop'], tl: [0.35, 0.05], leg: 0.06 },
  goat: { l: 1.15, w: 0.3, hd: 0.22, nk: 0.35, sn: 0.16, ear: [0.08, 'drop'], tl: [0.1, 0.04], leg: 0.05, horns: true, beard: true },
  donkey: { l: 1.25, w: 0.32, hd: 0.26, nk: 0.4, sn: 0.22, ear: [0.24, 'point'], tl: [0.45, 0.04], leg: 0.06 },
  sheep: { l: 1.15, w: 0.42, hd: 0.2, nk: 0.2, sn: 0.13, ear: [0.07, 'drop'], tl: [0.1, 0.06], leg: 0.05, fleece: true },
  pig: { l: 1.3, w: 0.42, hd: 0.25, nk: 0.02, sn: 0.12, ear: [0.08, 'drop'], tl: [0.1, 0.03], leg: 0.06, low: 0.15 },
  cat: { l: 1.15, w: 0.26, hd: 0.24, nk: 0.22, sn: 0.07, ear: [0.08, 'point'], tl: [0.6, 0.05], leg: 0.05 },
  lion: { l: 1.35, w: 0.34, hd: 0.3, nk: 0.25, sn: 0.15, ear: [0.06, 'round'], tl: [0.6, 0.045], leg: 0.08, mane: true },
};

/**
 * A relief animal (see `BEASTS`, or a bird: 'crane', 'crow', 'cock'), `s` metres high, in the current frame.
 * @param {import('../../kit/geo.js').Geo} g
 * @param {string} kind
 * @param {{ s?: number, pose?: string }} [o]
 */
export function beast(g, kind, o = {}) {
  const s = o.s || 0.5;
  if (kind === 'crane' || kind === 'crow' || kind === 'cock') return bird(g, kind, s);
  const B = BEASTS[kind] || BEASTS.dog;
  const seg = g.seg(10, 6, 4);
  const L = B.l * s, W = B.w * s, low = B.low || 0;
  const sit = o.pose === 'sit', lie = o.pose === 'lie';
  const h = lie ? s * 0.42 : s * (1 - low);
  const by = lie ? h * 0.55 : h * 0.72;
  // the body (tilted up at the front when sitting)
  g.push().at(0, sit ? by * 0.85 : by, 0).rotZ(sit ? 32 : 0);
  g.ball({ rx: L * 0.5, ry: s * (B.fleece ? 0.3 : 0.24) * (lie ? 0.8 : 1), rz: W * 0.5, segments: seg, rings: g.seg(6, 4, 3) });
  if (B.mane) g.ball({ rx: L * 0.22, ry: s * 0.34, rz: W * 0.62, x: L * 0.3, y: s * 0.06, segments: seg, rings: g.seg(6, 4, 3) });
  g.pop();
  const front = sit ? [L * 0.3, by * 0.85 + L * 0.28 * Math.sin(32 * Math.PI / 180)] : [L * 0.42, by];
  // legs: capsules to the ground (folded under when lying, the hind legs folded when sitting)
  const lr = B.leg * s * 2.6;
  for (const zs of [-1, 1]) {
    const z = zs * W * 0.28;
    if (lie) {
      g.capsule([L * 0.3, lr, z], [L * 0.7, lr, z * 1.1], lr, lr * 0.85, { segments: g.seg(7, 5, 3) });
      g.capsule([-L * 0.3, lr, z], [-L * 0.05, lr, z * 1.2], lr * 1.2, lr, { segments: g.seg(7, 5, 3) });
    } else if (sit) {
      g.capsule([L * 0.28, by * 0.7, z], [L * 0.36, lr, z], lr, lr * 0.85, { segments: g.seg(7, 5, 3) });
      g.ball({ rx: L * 0.22, ry: s * 0.18, rz: W * 0.25, x: -L * 0.15, y: s * 0.17, z, segments: g.seg(8, 5, 3), rings: 4 });
    } else {
      g.capsule([L * 0.32, by - s * 0.05, z], [L * 0.36, lr * 0.8, z], lr * 1.1, lr * 0.8, { segments: g.seg(7, 5, 3) });
      g.capsule([-L * 0.32, by - s * 0.05, z], [-L * 0.36, lr * 0.8, z], lr * 1.25, lr * 0.8, { segments: g.seg(7, 5, 3) });
    }
  }
  // neck and head
  const hx = front[0] + B.sn * s * 0.6 + B.hd * s * 0.3, hy = front[1] + B.nk * s + B.hd * s * 0.3;
  g.capsule([front[0] - L * 0.05, front[1], 0], [hx - B.hd * s * 0.3, hy, 0], W * 0.3, B.hd * s * 0.4, { segments: g.seg(8, 5, 3) });
  g.ball({ rx: B.hd * s * 0.55, ry: B.hd * s * 0.5, rz: B.hd * s * 0.45, x: hx, y: hy, segments: seg, rings: g.seg(6, 4, 3) });
  // the snout
  g.capsule([hx + B.hd * s * 0.3, hy - B.hd * s * 0.05, 0], [hx + B.hd * s * 0.3 + B.sn * s, hy - B.hd * s * 0.15, 0], B.hd * s * 0.26, B.hd * s * 0.15, { segments: g.seg(7, 5, 3) });
  if (g.near) {
    // ears
    const [es, ek] = B.ear;
    for (const zs of [-1, 1]) {
      const ez = zs * B.hd * s * 0.28;
      if (ek === 'round') g.ball({ rx: es * s * 0.5, ry: es * s * 0.5, rz: es * s * 0.25, x: hx - B.hd * s * 0.15, y: hy + B.hd * s * 0.42, z: ez, segments: 6, rings: 3 });
      else if (ek === 'point') g.capsule([hx - B.hd * s * 0.15, hy + B.hd * s * 0.35, ez], [hx - B.hd * s * 0.25, hy + B.hd * s * 0.35 + es * s, ez * 1.2], es * s * 0.3, es * s * 0.06, { segments: 5 });
      else g.capsule([hx - B.hd * s * 0.2, hy + B.hd * s * 0.3, ez * 1.3], [hx - B.hd * s * 0.25, hy - es * s * 0.6, ez * 1.6], es * s * 0.3, es * s * 0.2, { segments: 5 });
    }
    if (B.horns) for (const zs of [-1, 1]) g.capsule([hx - B.hd * s * 0.1, hy + B.hd * s * 0.4, zs * B.hd * s * 0.15], [hx - B.hd * s * 0.7, hy + B.hd * s * 1.1, zs * B.hd * s * 0.25], B.hd * s * 0.09, B.hd * s * 0.03, { segments: 5 });
    if (B.beard) g.capsule([hx + B.hd * s * 0.3, hy - B.hd * s * 0.3, 0], [hx + B.hd * s * 0.25, hy - B.hd * s * 0.8, 0], B.hd * s * 0.12, B.hd * s * 0.04, { segments: 5 });
    // the tail
    const [tl, tr] = B.tl;
    const tx = sit ? -L * 0.35 : -L * 0.5;
    const ty = sit ? s * 0.1 : by + s * 0.05;
    g.capsule([tx, ty, 0], [tx - tl * s * 0.8, sit ? s * 0.04 : ty - tl * s * 0.6, sit ? W * 0.5 : 0], tr * s * 1.6, tr * s * (kind === 'fox' ? 2.2 : 0.8), { segments: 6 });
  }
}

function bird(g, kind, s) {
  const seg = g.seg(9, 6, 4);
  const crane = kind === 'crane';
  const legH = crane ? s * 0.55 : s * 0.25;
  const bl = crane ? s * 0.45 : s * 0.5;
  const by = legH + bl * 0.3;
  g.ball({ rx: bl * 0.55, ry: bl * 0.32, rz: bl * 0.3, y: by, segments: seg, rings: 4 });
  for (const zs of [-1, 1]) g.capsule([0, by - bl * 0.2, zs * bl * 0.1], [bl * 0.05, 0.01, zs * bl * 0.12], s * 0.018, s * 0.014, { segments: 5 });
  const nx = bl * 0.45, ny = by + (crane ? s * 0.45 : bl * 0.35);
  g.capsule([bl * 0.35, by + bl * 0.1, 0], [nx, ny, 0], bl * (crane ? 0.08 : 0.2), bl * (crane ? 0.06 : 0.16), { segments: 6 });
  g.ball({ rx: bl * 0.17, ry: bl * 0.15, rz: bl * 0.13, x: nx, y: ny, segments: 7, rings: 4 });
  g.capsule([nx + bl * 0.12, ny, 0], [nx + bl * (crane ? 0.6 : 0.35), ny - bl * 0.05, 0], bl * 0.05, bl * 0.01, { segments: 5 });
  // the tail feathers; a cock's comb
  g.capsule([-bl * 0.45, by + bl * 0.05, 0], [-bl * (kind === 'cock' ? 0.75 : 0.85), by + bl * (kind === 'cock' ? 0.55 : 0.0), 0], bl * 0.14, bl * 0.06, { segments: 6 });
  if (kind === 'cock' && g.near) g.ball({ rx: bl * 0.1, ry: bl * 0.08, rz: bl * 0.03, x: nx, y: ny + bl * 0.16, segments: 6, rings: 3 });
}
