// Numbers of the walk (docs/style/life.md 6.6), without a browser: how far a planted foot slides, how far a foot sinks into or floats over the
// ground, the angles of hip, knee and ankle over a cycle, the rise and fall of the hips, the turn and list of the pelvis, the swing of the arms,
// and that nothing jumps over the phase or across the blends between standing, walking and running.
//
//   node scripts/people/gait-measure.mjs [--json=.shots/p2-gait/numbers.json] [--plot=.shots/p2-gait/curves.svg] [--models=before,far,walk,steps]
//
// Models: `steps` the people near the camera (feet planned by gait.js `Steps`), `walk` the same shader without planned feet, `far` the simpler walk
// of the far levels, `before` the walk as it was before 2026-12-27 (mirrored here by hand from the shader of that day).
// tests/people.gait.test.js runs `measure` with limits.
import { writeFileSync } from 'node:fs';
import * as G from '../../src/sim/people/gait.js';

const fract = (x) => x - Math.floor(x);
const mix = (a, b, t) => a + (b - a) * t;
const clamp = (x, a, b) => Math.min(b, Math.max(a, x));
const sst = (a, b, x) => {
  const t = clamp((x - a) / (b - a), 0, 1);
  return t * t * (3 - 2 * t);
};
const DEG = 180 / Math.PI;

/** The person of the studio pictures: a man of 1.75 m. */
export const PERSON = { H: 1.75, build: 1, fem: 0, child: 0, old: 0, seed: 0.37 };

/** The walk before 2026-12-27 (render.js pedFootPath and pedPose of that day), for the numbers "before". */
export function legacyPose(P, ph, spd, t, o) {
  const b = (o.body = G.bodyOf(P));
  const { kH, ankle, legS, Lt, Ls } = b;
  const { fem, old, seed } = P;
  const walk = sst(0.04, 0.5, spd);
  const run = sst(2.3, 3.0, spd);
  const S = P.H * mix(0.48 + 0.25 * Math.min(spd, 2.2), 0.55 + 0.25 * spd, run) * (0.92 + 0.16 * fract(seed * 17.31));
  const D = mix(0.61, 0.4, run);
  const lift = mix(0.012 + 0.03 * spd, 0.26, run) * legS;
  const push = 0.78 * mix(0.35, 1, sst(0.1, 1.2, spd));
  const toe = 0.13 * kH;
  const tt = t + seed * 61;
  const shift = Math.sin(tt * 0.37) * 0.7 + Math.sin(tt * 0.13 + 1.7) * 0.3;
  const idle = 1 - walk;
  const feet = (o.feet ||= new Float64Array(12));
  const bend = (o.bend ||= [0, 0]);
  const track = kH * mix((0.078 + 0.05 * fract(seed * 29.1)) * mix(1, 0.8, fem), mix(0.05, 0.036, fem) * (1 - 0.5 * run) + 0.025 * sst(0.1, 0.35, old + Math.max(P.build - 1.1, 0)), walk);
  for (let f = 0; f < 2; f++) {
    const side = f ? 1 : -1;
    const k = f * 6;
    const p = fract(ph + 0.5 * f);
    const reach = S * D;
    let fx;
    let y;
    let pitch;
    let w;
    if (p < D) {
      const u = p / D;
      const rise = sst(0.5, 1, u);
      const ang = push * rise * rise;
      fx = reach * (0.44 - u) + toe * (1 - Math.cos(ang));
      y = toe * Math.sin(ang);
      pitch = 0.3 * (1 - sst(0, 0.18, u)) - ang;
      w = 1;
    } else {
      const q = (p - D) / (1 - D);
      const f0 = reach * (0.44 - 1) + toe * (1 - Math.cos(push));
      fx = mix(f0, reach * 0.44, q * q * (3 - 2 * q));
      y = toe * Math.sin(push) * (1 - q) * (1 - q) + lift * Math.sin(Math.PI * Math.pow(q, 0.7));
      pitch = mix(-push, 0.3, sst(0, 0.75, q));
      w = 0;
    }
    const stand = f ? -0.015 * kH - 0.02 * shift * kH : 0.02 * kH + 0.02 * shift * kH;
    feet[k] = mix(stand, fx, walk);
    feet[k + 1] = y * walk;
    feet[k + 2] = pitch * walk;
    feet[k + 3] = mix(1, w, walk) > 0.5 ? 1 : 0;
    feet[k + 4] = side * track;
    feet[k + 5] = -side * (0.05 + 0.12 * fract(seed * 2.37) + 0.16 * idle * fract(seed * 6.3));
    const up = Math.max(0, -feet[k + 2]);
    bend[f] = feet[k + 3] > 0.5 ? up : (up * up) / 0.78;
  }
  const L2 = (Lt + Ls) * (Lt + Ls) * 0.997;
  const hipTop = ankle + (Lt + Ls) * mix(0.993, 0.985, walk) - idle * (0.006 + 0.006 * Math.abs(shift)) * kH;
  let hipY = hipTop;
  for (let f = 0; f < 2; f++) if (feet[f * 6 + 3] > 0.5) hipY = Math.min(hipY, ankle + feet[f * 6 + 1] + Math.sqrt(Math.max(L2 - feet[f * 6] * feet[f * 6], 0)));
  hipY = Math.max(hipY, hipTop - (0.045 + 0.06 * run) * legS);
  hipY += run * 0.03 * legS * Math.sin(6.2831853 * (ph - D * 0.5) * 2 + 1.57);
  o.S = S;
  o.D = D;
  o.sway = walk * (1 - run) * 0.022 * kH * (1 + 0.45 * fem) * Math.sin(6.2831853 * ph) + idle * 0.026 * shift * kH;
  o.hipY = hipY;
  o.pelYaw = -walk * (0.07 + 0.04 * run) * Math.cos(6.2831853 * ph) + idle * 0.1 * (fract(seed * 13.9) - 0.5);
  o.pelRoll = walk * (1 - run) * 0.035 * (1 + 0.6 * fem) * Math.sin(6.2831853 * ph) + idle * 0.05 * shift;
  o.leg ||= [];
  G.legChain(o, o);
  const gArm = 0.7 + 0.6 * fract(seed * 7.13);
  const gLag = 0.35 * (fract(seed * 31.7) - 0.5);
  o.arm ||= [0, 0];
  for (let f = 0; f < 2; f++) {
    const side = f ? 1 : -1;
    const swa = 6.2831853 * fract(ph + (f ? 0 : 0.5));
    const amp = walk * mix((0.14 + 0.12 * Math.min(spd, 2)) * gArm * (1 + side * 0.5 * (fract(seed * 41.3) - 0.5)), 0.55, run);
    o.arm[f] = amp * Math.cos(swa + 0.22 * Math.sin(swa) + gLag) + 0.01;
  }
  return o;
}
const legacyStride = (P, v) => P.H * (0.48 + 0.25 * Math.min(v, 2.2)) * (0.92 + 0.16 * fract(P.seed * 17.31));

/** How fast crowd.js turns a body, rad/s: walking and standing. */
export const TURN_WALK = 2.2;
export const TURN_STAND = 1.8;

/** What a body does over time: [seconds, speed wanted m/s, heading wanted rad, sideways m/s]. Moved as crowd.js moves people. */
export const SCRIPTS = {
  steady08: [[12, 0.8, 0, 0]],
  steady13: [[12, 1.3, 0, 0]],
  steady18: [[12, 1.8, 0, 0]],
  run: [[8, 3.2, 0, 0]],
  // from standing to a walk and to a halt, twice
  startstop: [[2, 0, 0, 0], [4, 1.3, 0, 0], [3, 0, 0, 0], [3, 1.3, 0, 0], [3, 0, 0, 0]],
  // the pace changes: a stroll, a hurry, a run, a stroll
  pace: [[3, 0.8, 0, 0], [3, 1.8, 0, 0], [3, 3.2, 0, 0], [4, 0.8, 0, 0]],
  // a corner to the right, then back
  turn: [[3, 1.3, 0, 0], [3, 1.3, -1.5708, 0], [3, 1.3, 0, 0]],
  // a step aside for someone and back
  aside: [[3, 1.3, 0, 0], [1.2, 1.3, 0, 0.45], [2, 1.3, 0, 0], [1.2, 1.3, 0, -0.45], [2, 1.3, 0, 0]],
  // standing: turning on the spot, being pushed aside
  spot: [[3, 0, 0, 0], [3, 0, 1.5708, 0], [2, 0, 1.5708, 0.3], [3, 0, -0.8, 0]],
  // a queue shuffles forward
  queue: [[3, 0, 0, 0], [2.5, 0.35, 0, 0], [5, 0, 0, 0], [2.5, 0.35, 0, 0], [4, 0, 0, 0]],
};

/**
 * Walk a script with a model and measure. dt 1/120 s.
 * @returns {{slide: number, slideMean: number, sink: number, float: number, air: number, jump: number, stances: number}} metres: the longest path the
 *   point of a foot that carries makes over the ground in one stance (and the mean); how far the sole goes below the ground at the worst; how far above
 *   it a carrying foot's point of support is at the worst; `air`: the longest time a foot is more than 5 mm off the ground while the body stands still, seconds; `jump`: the largest move of a
 *   joint in the body's frame within one step of time, beyond what its speed explains
 */
export function measure(model, script, P = PERSON, trace = null) {
  const dt = 1 / 120;
  const steps = model === 'steps' ? new G.Steps(1) : null;
  const rec = new Float32Array(48);
  rec[8] = P.H;
  rec[9] = P.build;
  rec[10] = P.fem;
  rec[11] = P.child;
  rec[16] = P.old;
  rec[17] = P.seed;
  const o = {};
  let x = 0;
  let z = 0;
  let yaw = 0;
  let v = 0;
  let ph = 0.13;
  let t = 0;
  const first = script[0];
  v = first[1];
  const R = { slide: 0, slideMean: 0, sink: 0, float: 0, air: 0, jump: 0, stances: 0 };
  let slideSum = 0;
  const cur = [null, null];
  const acc = [0, 0];
  const hang = [0, 0];
  let prev = null;
  let side = 0;
  for (const [dur, goal, head, lat] of script) {
    for (let n = Math.round(dur / dt); n > 0; n--) {
      v = goal > v ? Math.min(goal, v + 1.1 * dt) : Math.max(goal, v - 3.2 * dt);
      const dy = head - yaw;
      yaw += clamp(dy, -(goal > 0 ? TURN_WALK : TURN_STAND) * dt, (goal > 0 ? TURN_WALK : TURN_STAND) * dt);
      side += clamp(lat - side, -1.5 * dt, 1.5 * dt);
      const sn = Math.sin(yaw);
      const cs = Math.cos(yaw);
      const vx = -sn * v + cs * side;
      const vz = -cs * v - sn * side;
      x += vx * dt;
      z += vz * dt;
      t += dt;
      if (steps) {
        ph = steps.advance(0, ph, dt, x, 0, z, yaw, rec, 0, vx, vz);
        steps.write(0, rec, 0, x, 0, z, yaw);
        G.pose(P, ph, v, t, rec, 0, true, 1, o);
      } else if (model === 'before') {
        if (v > 0.01) ph = fract(ph + (dt * v) / legacyStride(P, v));
        legacyPose(P, ph, v, t, o);
      } else {
        if (v > 0.01) ph = fract(ph + (dt * v) / G.gaitStride(P.H, v, G.strideK(P.seed, P.old, P.child), G.runOf(v)));
        G.pose(P, ph, v, t, null, 0, model !== 'far', 1, o);
      }
      const now = { hip: o.hipY, a: [o.leg[0].ankle.slice(), o.leg[1].ankle.slice()] };
      for (let f = 0; f < 2; f++) {
        const L = o.leg[f];
        const W = (q) => [x + cs * q[0] + sn * q[2], q[1], z - sn * q[0] + cs * q[2]];
        const heel = W(L.heel);
        const ball = W(L.ball);
        const tip = W(L.tip);
        const low = Math.min(heel[1], ball[1], tip[1]);
        if (low < R.sink) R.sink = low;
        if (L.on > 0.5) {
          // (what a foot stands on: the edge of the heel while the toe is up, else the toes, which lie flat until the foot rolls over their tip)
          const id = L.pitch > 0.004 ? 0 : 2;
          const pt = id === 0 ? heel : tip;
          if (Math.abs(low) > Math.abs(R.float)) R.float = low;
          // (how far the point of support is from where it first touched)
          const c = cur[f];
          if (c && c.id === id) {
            acc[f] = Math.max(acc[f], c.base + Math.hypot(pt[0] - c.pt[0], pt[2] - c.pt[2]));
          } else cur[f] = { id, pt, base: acc[f] };
        } else if (cur[f]) {
          R.slide = Math.max(R.slide, acc[f]);
          slideSum += acc[f];
          R.stances++;
          acc[f] = 0;
          cur[f] = null;
        }
        // (the longest time a foot is in the air while the body stands)
        hang[f] = low > 0.005 && Math.hypot(vx, vz) < 0.02 ? hang[f] + dt : 0;
        if (hang[f] > R.air) R.air = hang[f];
        if (prev) {
          const d = Math.hypot(now.a[f][0] - prev.a[f][0], now.a[f][1] - prev.a[f][1], now.a[f][2] - prev.a[f][2]) - (2.6 * v + 2.2) * dt;
          if (d > R.jump) R.jump = d;
        }
      }
      if (prev && Math.abs(now.hip - prev.hip) - 1.2 * dt > R.jump) R.jump = Math.abs(now.hip - prev.hip) - 1.2 * dt;
      prev = now;
      if (trace) trace(t, o, x, z, yaw, v, ph);
    }
  }
  for (let f = 0; f < 2; f++) {
    if (cur[f]) {
      R.slide = Math.max(R.slide, acc[f]);
      slideSum += acc[f];
      R.stances++;
    }
  }
  R.slideMean = R.stances ? slideSum / R.stances : 0;
  return R;
}

/** One cycle of a steady walk at `v` m/s, `n` samples: the curves of the left leg and of the body. */
export function cycle(model, v, P = PERSON, n = 100) {
  const o = {};
  const C = { thigh: [], knee: [], ankle: [], hip: [], sway: [], turn: [], list: [], arm: [], on: [], pitch: [] };
  for (let i = 0; i < n; i++) {
    const ph = i / n;
    if (model === 'before') legacyPose(P, ph, v, 0, o);
    else G.pose(P, ph, v, 0, null, 0, model !== 'far', 1, o);
    const L = o.leg[0];
    C.thigh.push(L.th * DEG);
    C.knee.push(L.kn * DEG);
    C.ankle.push(L.dorsi * DEG);
    C.hip.push(o.hipY);
    C.sway.push(o.sway);
    C.turn.push(o.pelYaw * DEG);
    C.list.push(o.pelRoll * DEG);
    C.arm.push(o.arm[0] * DEG);
    C.on.push(L.on);
    C.pitch.push(L.pitch * DEG);
  }
  const range = (a) => Math.max(...a) - Math.min(...a);
  const S = o.S;
  return {
    v,
    stride: S,
    cadence: (v / S) * 120,
    stance: o.D,
    curves: C,
    hipRange: range(C.hip),
    swayRange: range(C.sway),
    turnRange: range(C.turn),
    listRange: range(C.list),
    armRange: range(C.arm),
    kneeStrike: C.knee[0],
    kneeLoad: Math.max(...C.knee.slice(0, Math.round(n * 0.25))),
    kneeMid: Math.min(...C.knee.slice(Math.round(n * 0.2), Math.round(n * 0.45))),
    kneeOff: C.knee[Math.round(n * o.D) % n],
    kneeSwing: Math.max(...C.knee.slice(Math.round(n * 0.5))),
    kneeSwingAt: C.knee.indexOf(Math.max(...C.knee.slice(Math.round(n * 0.5)))) / n,
    thighRange: [Math.min(...C.thigh), Math.max(...C.thigh)],
    ankleRange: [Math.min(...C.ankle), Math.max(...C.ankle)],
  };
}

/** The largest move of an ankle or of the hips between two neighbouring phases (of `n`) and between two neighbouring speeds 0.005 m/s apart, metres. */
export function jumps(model, P = PERSON, n = 2000) {
  const o = {};
  const at = (ph, v) => {
    if (model === 'before') legacyPose(P, ph, v, 0, o);
    else G.pose(P, ph, v, 0, null, 0, model !== 'far', 1, o);
    return [o.hipY, ...o.leg[0].ankle, ...o.leg[1].ankle, o.sway, o.leg[0].pitch * 0.2, o.leg[1].pitch * 0.2, o.bend[0] * 0.1, o.bend[1] * 0.1];
  };
  const far = (a, b) => a.reduce((m, x, i) => Math.max(m, Math.abs(x - b[i])), 0);
  let phase = 0;
  for (const v of [0.3, 0.8, 1.3, 1.8, 2.6, 3.2]) {
    let p0 = at(0, v);
    for (let i = 1; i <= n; i++) {
      const p1 = at((i % n) / n, v);
      // (beyond what the speed of the foot explains: a foot swings at up to some three times the speed of the body)
      phase = Math.max(phase, far(p0, p1) - ((3.5 * v + 1.5) * o.S) / Math.max(v, 0.3) / n);
      p0 = p1;
    }
  }
  let speed = 0;
  for (let k = 0; k < 40; k++) {
    const ph = k / 40 + 0.0125;
    let p0 = at(ph, 0);
    for (let v = 0.005; v <= 3.6; v += 0.005) {
      const p1 = at(ph, v);
      speed = Math.max(speed, far(p0, p1));
      p0 = p1;
    }
  }
  return { phase, speed };
}

/**
 * What gait analysis measures on healthy adults at their own pace (about 1.3 m/s), as key values at the ends of the eight phases of the cycle
 * (Perry & Burnfield 2010, Gait Analysis: Normal and Pathological Function, 2nd ed.: per cent of the cycle; thigh against the upright, knee
 * flexion, ankle dorsiflexion, degrees). Joined by straight lines in the plot: the book's curves are smooth.
 */
export const REFERENCE = {
  at: [0, 2, 12, 31, 50, 62, 75, 87, 100],
  thigh: [20, 20, 20, 0, -20, -10, 15, 25, 20],
  knee: [5, 5, 18, 5, 5, 40, 60, 25, 5],
  ankle: [0, -5, -5, 5, 10, -15, -5, 0, 0],
};

function plot(file, sets) {
  // three small charts, one above the other, sharing the cycle axis; reference grey, before orange dashes, after blue
  const W = 860;
  const H = 210;
  const m = { l: 56, r: 210, t: 26, b: 30 };
  const rows = [['thigh', 'Бедро к вертикали, °', -30, 40], ['knee', 'Сгибание колена, °', 0, 75], ['ankle', 'Голеностоп (тыльное +), °', -30, 20]];
  const col = { ref: '#6b7280', before: '#c2410c', walk: '#1d4ed8', far: '#0f766e' };
  const name = { ref: 'измерения (Perry 2010)', before: 'было', walk: 'стало (вблизи)', far: 'стало (вдали)' };
  let s = `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${rows.length * H + 20}" font-family="system-ui, sans-serif" font-size="12"><rect width="100%" height="100%" fill="#ffffff"/>`;
  rows.forEach(([key, title, lo, hi], r) => {
    const y0 = r * H + m.t;
    const h = H - m.t - m.b;
    const w = W - m.l - m.r;
    const X = (p) => m.l + (p / 100) * w;
    const Y = (v) => y0 + h - ((v - lo) / (hi - lo)) * h;
    s += `<text x="${m.l}" y="${y0 - 9}" fill="#111827" font-weight="600">${title}</text>`;
    for (let v = Math.ceil(lo / 10) * 10; v <= hi; v += 10) s += `<line x1="${m.l}" x2="${m.l + w}" y1="${Y(v)}" y2="${Y(v)}" stroke="${v === 0 ? '#9ca3af' : '#e5e7eb'}"/><text x="${m.l - 6}" y="${Y(v) + 4}" text-anchor="end" fill="#4b5563">${v}</text>`;
    for (let p = 0; p <= 100; p += 10) s += `<text x="${X(p)}" y="${y0 + h + 16}" text-anchor="middle" fill="#4b5563">${p}</text>`;
    s += `<line x1="${X(62)}" x2="${X(62)}" y1="${y0}" y2="${y0 + h}" stroke="#9ca3af" stroke-dasharray="2 3"/>`;
    if (r === 0) s += `<text x="${X(62) + 4}" y="${y0 + 11}" fill="#4b5563">отрыв носка</text>`;
    const line = (pts, c, dash, wd) => `<polyline fill="none" stroke="${c}" stroke-width="${wd}" ${dash ? `stroke-dasharray="${dash}"` : ''} points="${pts.map(([p, v]) => `${X(p).toFixed(1)},${Y(clamp(v, lo, hi)).toFixed(1)}`).join(' ')}"/>`;
    s += line(REFERENCE.at.map((p, i) => [p, REFERENCE[key][i]]), col.ref, '', 5).replace('stroke-width="5"', 'stroke-width="5" stroke-opacity="0.35" stroke-linejoin="round"');
    let ly = y0 + 8;
    s += `<line x1="${m.l + w + 12}" x2="${m.l + w + 34}" y1="${ly}" y2="${ly}" stroke="${col.ref}" stroke-width="5" stroke-opacity="0.35"/><text x="${m.l + w + 40}" y="${ly + 4}" fill="#111827">${name.ref}</text>`;
    for (const [id, c] of Object.entries(sets)) {
      const a = c.curves[key];
      s += line([...a.map((v, i) => [(i / a.length) * 100, v]), [100, a[0]]], col[id], id === 'before' ? '6 4' : id === 'far' ? '2 3' : '', 2);
      ly += 18;
      s += `<line x1="${m.l + w + 12}" x2="${m.l + w + 34}" y1="${ly}" y2="${ly}" stroke="${col[id]}" stroke-width="2" ${id === 'before' ? 'stroke-dasharray="6 4"' : id === 'far' ? 'stroke-dasharray="2 3"' : ''}/><text x="${m.l + w + 40}" y="${ly + 4}" fill="#111827">${name[id]}</text>`;
    }
  });
  s += `<text x="${m.l + (W - m.l - m.r) / 2}" y="${rows.length * H + 12}" text-anchor="middle" fill="#4b5563">доля цикла шага, % (0 — пятка левой ноги касается земли); шаг 1,3 м/с</text></svg>`;
  writeFileSync(file, s);
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const arg = Object.fromEntries(process.argv.slice(2).map((a) => a.replace(/^--/, '').split('=')));
  const models = (arg.models || 'before,far,walk,steps').split(',');
  const out = {};
  const cm = (x) => (x * 100).toFixed(1);
  for (const model of models) {
    const M = (out[model] = { cycles: {}, scripts: {} });
    if (model !== 'steps') {
      for (const v of [0.8, 1.3, 1.8, 3.2]) {
        const c = cycle(model, v);
        M.cycles[v] = c;
        console.log(
          `${model.padEnd(6)} ${v} m/s: stride ${c.stride.toFixed(2)} m, ${c.cadence.toFixed(0)} steps/min, stance ${(c.stance * 100).toFixed(0)} %, hips rise ${cm(c.hipRange)} cm, sway ${cm(c.swayRange)} cm, turn ${c.turnRange.toFixed(1)}°, list ${c.listRange.toFixed(1)}°, arm ${c.armRange.toFixed(0)}°; knee strike ${c.kneeStrike.toFixed(0)}° load ${c.kneeLoad.toFixed(0)}° mid ${c.kneeMid.toFixed(0)}° toe-off ${c.kneeOff.toFixed(0)}° swing ${c.kneeSwing.toFixed(0)}° at ${(c.kneeSwingAt * 100).toFixed(0)} %; thigh ${c.thighRange.map((x) => x.toFixed(0)).join('..')}°, ankle ${c.ankleRange.map((x) => x.toFixed(0)).join('..')}°`,
        );
      }
      M.jumps = jumps(model);
      console.log(`${model.padEnd(6)} largest jump over the phase ${cm(M.jumps.phase)} cm, between speeds 0.005 m/s apart ${cm(M.jumps.speed)} cm`);
    }
    for (const [id, script] of Object.entries(SCRIPTS)) {
      const r = measure(model, script);
      M.scripts[id] = r;
      console.log(`${model.padEnd(6)} ${id.padEnd(9)} slide ${cm(r.slide)} cm (mean ${cm(r.slideMean)}), sinks ${cm(-r.sink)} cm, support off the ground ${cm(r.float)} cm, stands with a foot off the ground at most ${r.air.toFixed(2)} s, jump ${cm(r.jump)} cm, stances ${r.stances}`);
    }
  }
  if (arg.json) {
    for (const M of Object.values(out)) for (const c of Object.values(M.cycles)) for (const k of Object.keys(c.curves)) c.curves[k] = c.curves[k].map((x) => +x.toFixed(3));
    writeFileSync(arg.json, JSON.stringify(out));
  }
  if (arg.plot) {
    const sets = {};
    for (const id of ['before', 'far', 'walk']) if (out[id]) sets[id] = out[id].cycles[1.3];
    plot(arg.plot, sets);
  }
}
