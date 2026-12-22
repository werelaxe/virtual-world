/**
 * The rig of the sculpted horse: from a pose (a few angles and where the hooves stand) to the turn of every
 * joint, and from there to the place of any point of the skin.
 *
 * The skin is built once, standing square (the rest pose of kit/horse/anatomy.js). A pose turns it about the
 * joints of the skeleton: every vertex follows a joint by a weight that depends on where it lies at rest, and a
 * weight between 0 and 1 turns the vertex by that share of the angle about the joint, so a bent knee or an arched
 * neck stays as thick as it was (no collapsing elbows) and the skin over the shoulder and the quarter stretches
 * with the leg. Legs that stand are solved from the hoof up: the hoof flat on its support, the pastern as it
 * stands, the cannon upright, the knee locked (a foreleg carries like a column; its length is taken up by the
 * shoulder sliding on the ribs) or the stifle and the hock folded as far as the height of the hip asks.
 *
 * Angles are degrees. An angle of a limb is measured from the plumb line, + = towards the front of the horse; a
 * turn of the trunk or the neck is + = nose up. Everything is in units of the withers height.
 */
import { PART } from './anatomy.js';
import { DEG, TAU, clamp, smooth, mix, rotAxis } from './mesh.js';

/** The angle from the plumb line of the direction a -> b in the side view. */
const ang = (a, b) => Math.atan2(b[2] - a[2], a[1] - b[1]) / DEG;
const dist = (a, b) => Math.hypot(b[1] - a[1], b[2] - a[2]);

/** Turn `p` about the cross axis through `J` by `deg`: a hanging limb swings forward, a body tips nose up. */
export function rx(p, J, deg) {
  if (!deg) return p;
  const a = deg * DEG, c = Math.cos(a), s = Math.sin(a);
  const dy = p[1] - J[1], dz = p[2] - J[2];
  return [p[0], J[1] + dy * c + dz * s, J[2] - dy * s + dz * c];
}
/** Turn `p` about the unit `axis` through `J` by `deg`. */
function ra(p, J, axis, deg) {
  if (!deg) return p;
  const m = rotAxis(axis, deg);
  const x = p[0] - J[0], y = p[1] - J[1], z = p[2] - J[2];
  return [J[0] + m[0] * x + m[1] * y + m[2] * z, J[1] + m[3] * x + m[4] * y + m[5] * z, J[2] + m[6] * x + m[7] * y + m[8] * z];
}

const LEGS = ['FL', 'FR', 'HL', 'HR'];
const LEG_PART = { FL: PART.FL, FR: PART.FR, HL: PART.HL, HR: PART.HR };

/** The joints of one leg at rest, mirrored to its side. */
function legRest(R, name) {
  const side = name[1] === 'L' ? 1 : -1;
  const front = name[0] === 'F';
  const J = R.J;
  const m = (p) => [p[0] * side, p[1], p[2]];
  if (front) {
    const root = m(J.fRoot), knee = m(J.fKnee), fet = m(J.fFet), cof = m(J.fCof), sole = m(J.fSole);
    return { name, side, front, part: LEG_PART[name], root, knee, fet, cof, sole, a1: ang(root, knee), a2: ang(knee, fet), a3: ang(fet, cof), L1: dist(root, knee), L2: dist(knee, fet) };
  }
  const root = m(J.hHip), stifle = m(J.hStifle), hock = m(J.hHock), fet = m(J.hFet), cof = m(J.hCof), sole = m(J.hSole);
  // the thigh and the gaskin seen from the stifle: the fan the back of the thigh folds in
  const aThigh = Math.atan2(root[2] - stifle[2], root[1] - stifle[1]), aGask = Math.atan2(hock[2] - stifle[2], hock[1] - stifle[1]);
  return {
    name, side, front, part: LEG_PART[name], root, stifle, hock, fet, cof, sole, a1: ang(root, stifle), a2: ang(stifle, hock), a3: ang(hock, fet), a4: ang(fet, cof),
    L1: dist(root, stifle), L2: dist(stifle, hock), L3: dist(hock, fet), aThigh, aSect: (aThigh - aGask + TAU * 2) % TAU,
  };
}

/**
 * Solve a pose. `P` (all optional):
 * - `pitch` of the trunk (nose up) about a point between the hind legs, `drop` (h) lowers the whole horse onto
 *   its hocks, `shift` (h) moves it forward, `lift` (h) raises it;
 * - `FL`, `FR`: a foreleg, either standing `{ z, y, toe }` (where the middle of the sole is, in h from the
 *   origin; `y` above 0 = on a support or in the air; `toe` = how far the hoof hangs back from its standing
 *   attitude) or free `[forearm, cannon, pastern]` (angles from the plumb line);
 * - `HL`, `HR`: a hind leg, either `{ z, y, tilt, toe }` (`tilt` of the cannon from its standing attitude) or free
 *   `[thigh, gaskin, cannon, pastern]`;
 * - `neck` (degrees above the horizontal, measured on the trunk), `arch` (how much the neck curls: + = the poll
 *   is brought over, the crest rounds), `turn` (+ = to the horse's left), `head` (the face from the vertical,
 *   + = nose forward), `tilt` (the head rolled about the nose), `mouth` (opening);
 * - `ground`: false to leave a horse without a standing leg where its angles put it (by default it is lowered or
 *   raised until its lowest hoof touches y = 0).
 * @returns the state `S` for `skinPoint`.
 */
export function solvePose(R, P = {}) {
  const S = {
    R,
    pitch: P.pitch || 0,
    pivot: R.pivot,
    tr: [0, (P.lift || 0) - (P.drop || 0), P.shift || 0],
    legs: {},
    rest: {},
    planted: 0,
  };
  for (const k of LEGS) S.rest[k] = legRest(R, k);

  /* the neck and the head */
  const nk = R.neck;
  const dN = (P.neck === undefined ? nk.rest : P.neck) - nk.rest;
  const arch = P.arch || 0, turn = P.turn || 0;
  const share = [0.5, 0.3, 0.2], archShare = [0.6, -0.05, -0.55];
  S.neck = nk.joints.map((J, i) => ({ J, pitch: dN * share[i] + arch * archShare[i], yaw: turn * 0.2, d: nk.dj[i] }));
  const head = P.head === undefined ? R.head.angle : P.head;
  S.poll = { J: R.head.o, pitch: head - R.head.angle - dN, yaw: turn * 0.4, tilt: P.tilt || 0 };
  S.dorsal = [0, nk.dorsal[1], nk.dorsal[0]];
  S.neckAx = [0, nk.ax[1], nk.ax[0]];
  S.mouth = P.mouth || 0;
  // the joint of the jaw, under the ear
  const H = R.head;
  S.tmj = [0, H.o[1] + H.L * 0.2 * H.dl[1], H.o[2] + H.L * 0.2 * H.dl[2]];

  /* the legs: standing ones may ask the body to come down to them */
  for (let it = 0; it < 4; it++) {
    let gap = 0;
    S.planted = 0;
    for (const k of LEGS) {
      const L = S.rest[k];
      const spec = P[k];
      const st = L.front ? solveFore(S, L, spec) : solveHind(S, L, spec);
      S.legs[k] = st;
      if (st.planted) S.planted++;
      if (st.gap > gap) gap = st.gap;
    }
    if (gap < 1e-4) break;
    S.tr[1] -= gap;
  }
  if (!S.planted && P.ground !== false) {
    // a horse given by angles only: stand it on its lowest hoof
    let low = Infinity;
    for (const k of LEGS) {
      const L = S.rest[k];
      for (const dz of [-0.04, 0, 0.045]) low = Math.min(low, skinPoint(S, [L.sole[0], L.sole[1], L.sole[2] + dz], L.part)[1]);
    }
    S.tr[1] -= low;
  }
  return S;
}

/** A point of the frame the horse is drawn in, taken back into the trunk at rest. */
function toRest(S, p) {
  return rx([p[0] - S.tr[0], p[1] - S.tr[1], p[2] - S.tr[2]], S.pivot, -S.pitch);
}

/** A joint moved `dz` along the horse (h): null when it stays. */
function hinge(J, dz) {
  return Math.abs(dz) > 1e-5 ? [J[0], J[1], J[2] + dz] : null;
}

function solveFore(S, L, spec) {
  const P = S.pitch;
  if (Array.isArray(spec)) {
    const A0 = spec[0];
    const A1 = spec[1] == null ? A0 - L.a1 + L.a2 : spec[1];
    const fold = A0 - L.a1 - (A1 - L.a2); // how far the knee is bent
    const A2 = spec[2] == null ? A1 + (L.a3 - L.a2) - 0.45 * Math.max(0, fold) : spec[2];
    const tr = A0 - L.a1 - P, tk = A1 - L.a2 - (A0 - L.a1), tf = A2 - L.a3 - (A1 - L.a2);
    return {
      planted: false, gap: 0, th: [tr, tk, tf, clamp(tf * 0.3, -25, 10)], delta: [0, 0, 0],
      // a joint folded far turns about its hollow side, so that the skin there creases instead of crossing itself
      knee: hinge(L.knee, -0.026 * smooth(20, 80, -tk)),
      fet: hinge(L.fet, -0.016 * smooth(15, 60, -tf)),
    };
  }
  const sp = spec || {};
  const toe = sp.toe || 0;
  const sole = [L.sole[0], sp.y || 0, sp.z === undefined ? L.sole[2] : sp.z];
  // the hoof as it stands (turned back by `toe` when it hangs), the fetlock above it
  const off = rx([0, L.fet[1] - L.sole[1], L.fet[2] - L.sole[2]], [0, 0, 0], -toe);
  const fr = toRest(S, [sole[0], sole[1] + off[1], sole[2] + off[2]]);
  const d = dist(L.root, fr), phi = ang(L.root, fr);
  const full = L.L1 + L.L2;
  let fore = phi, cannon = phi, delta = 0, gap = 0;
  if (d >= full) {
    delta = Math.min(d - full, 0.035);
    gap = d - full - delta;
  } else {
    delta = -Math.min(full - d, 0.03);
    const dd = d - delta;
    if (dd < full - 1e-6) {
      const a1 = Math.acos(clamp((L.L1 * L.L1 + dd * dd - L.L2 * L.L2) / (2 * L.L1 * dd), -1, 1)) / DEG;
      const a2 = Math.acos(clamp((L.L2 * L.L2 + dd * dd - L.L1 * L.L1) / (2 * L.L2 * dd), -1, 1)) / DEG;
      fore = phi + a1;
      cannon = phi - a2;
    }
  }
  const tr = fore - L.a1, tk = cannon - L.a2 - tr;
  const dir = [0, -Math.cos(phi * DEG), Math.sin(phi * DEG)];
  return {
    planted: !sp.y || sp.y < 0.02 || sp.support === true,
    gap: sp.y > 0.02 && !sp.support ? 0 : gap,
    th: [tr, tk, -P - tr - tk - toe, 0],
    delta: [0, dir[1] * delta, dir[2] * delta],
  };
}

function solveHind(S, L, spec) {
  const P = S.pitch;
  if (Array.isArray(spec)) {
    const A0 = spec[0];
    const A1 = spec[1] == null ? A0 - L.a1 + L.a2 : spec[1];
    const A2 = spec[2] == null ? A1 - L.a2 + L.a3 : spec[2];
    const A3 = spec[3] == null ? A2 - L.a3 + L.a4 - 0.4 * Math.max(0, A1 - L.a2 - (A2 - L.a3)) : spec[3];
    const tr = A0 - L.a1 - P, ts = A1 - L.a2 - (A0 - L.a1), th = A2 - L.a3 - (A1 - L.a2), tf = A3 - L.a4 - (A2 - L.a3);
    return {
      planted: false, gap: 0, th: [tr, ts, th, tf, clamp(tf * 0.3, -25, 10)], delta: [0, 0, 0],
      hock: hinge(L.hock, 0.024 * smooth(20, 80, th)),
      fet: hinge(L.fet, -0.016 * smooth(15, 60, -tf)),
    };
  }
  const sp = spec || {};
  const toe = sp.toe || 0, tilt = sp.tilt || 0;
  const sole = [L.sole[0], sp.y || 0, sp.z === undefined ? L.sole[2] : sp.z];
  const off = rx([0, L.fet[1] - L.sole[1], L.fet[2] - L.sole[2]], [0, 0, 0], -toe);
  const fw = [sole[0], sole[1] + off[1], sole[2] + off[2]];
  // the cannon stands as at rest, leaned by `tilt`; the hock is at its top
  const ca = (L.a3 + tilt) * DEG;
  const hr = toRest(S, [fw[0], fw[1] + Math.cos(ca) * L.L3, fw[2] - Math.sin(ca) * L.L3]);
  const d = dist(L.root, hr), phi = ang(L.root, hr);
  const full = L.L1 + L.L2;
  let femur = phi, tibia = phi, gap = 0;
  if (d >= full - 1e-6) gap = Math.max(0, d - full);
  else {
    const dd = Math.max(d, Math.abs(L.L1 - L.L2) + 1e-4);
    const a1 = Math.acos(clamp((L.L1 * L.L1 + dd * dd - L.L2 * L.L2) / (2 * L.L1 * dd), -1, 1)) / DEG;
    const a2 = Math.acos(clamp((L.L2 * L.L2 + dd * dd - L.L1 * L.L1) / (2 * L.L2 * dd), -1, 1)) / DEG;
    femur = phi + a1;
    tibia = phi - a2;
  }
  const tr = femur - L.a1, ts = tibia - L.a2 - tr, th = tilt - P - tr - ts;
  return {
    planted: !sp.y || sp.y < 0.02 || sp.support === true,
    gap: sp.y > 0.02 && !sp.support ? 0 : gap,
    th: [tr, ts, th, -tilt - toe, 0],
    delta: [0, 0, 0],
  };
}

/* ------------------------------------------------------------------------------------------- weights */

/** How much a point at rest follows each joint of a foreleg: `[root, knee, fetlock, coffin]`. */
function foreWeights(R, L, p, out, limb) {
  const sy = R.sy, y = p[1], z = p[2], q = p[0] * L.side;
  const wy = 1 - smooth(sy(0.53), sy(0.69), y);
  if (wy <= 0) {
    out[0] = out[1] = out[2] = out[3] = 0;
    return out;
  }
  // the skin of the trunk follows the leg only over the shoulder and the arm, not under the brisket; the leg
  // itself follows wholly once it is clear of the body
  const mask = smooth(0.015, 0.07, q) * smooth(0.13, 0.22, z) * (1 - smooth(0.44, 0.54, z));
  const relax = limb ? 1 - smooth(sy(0.52), sy(0.58), y) : 0;
  out[0] = wy * mix(mask, 1, relax);
  const yK = L.knee[1], yF = L.fet[1], yC = L.cof[1];
  out[1] = 1 - smooth(yK - 0.032, yK + 0.032, y);
  out[2] = 1 - smooth(yF - 0.024, yF + 0.024, y);
  out[3] = 1 - smooth(yC - 0.012, yC + 0.016, y);
  return out;
}

/** The same for a hind leg: `[hip, stifle, hock, fetlock, coffin]`. */
function hindWeights(R, L, p, out, limb) {
  const sy = R.sy, y = p[1], z = p[2], q = p[0] * L.side;
  const wy = 1 - smooth(sy(0.6), sy(0.86), y);
  if (wy <= 0) {
    out[0] = out[1] = out[2] = out[3] = out[4] = 0;
    return out;
  }
  const mask = smooth(0.01, 0.075, q) * (1 - smooth(-0.2, -0.08, z));
  const relax = limb ? 1 - smooth(sy(0.55), sy(0.62), y) : 0;
  const m = mix(mask, 1, relax);
  out[0] = wy * m;
  // the stifle: by the direction from the joint, not by height, so that the back of the thigh, far behind it,
  // folds like a fan when the leg is gathered under the body and never through itself
  const st = L.stifle;
  const da = (L.aThigh - Math.atan2(z - st[2], y - st[1]) + TAU * 2) % TAU;
  const t = da <= L.aSect ? da / L.aSect : 1 - (da - L.aSect) / (TAU - L.aSect);
  out[1] = (da <= L.aSect ? smooth(0.22, 0.78, t) : smooth(0.3, 0.7, t)) * m;
  const yH = L.hock[1], yF = L.fet[1], yC = L.cof[1];
  out[2] = 1 - smooth(yH - 0.035, yH + 0.03, y);
  out[3] = 1 - smooth(yF - 0.024, yF + 0.024, y);
  out[4] = 1 - smooth(yC - 0.012, yC + 0.016, y);
  return out;
}

const W = [0, 0, 0, 0, 0];

function applyLeg(S, L, p0, p, limb) {
  const st = S.legs[L.name];
  const th = st.th;
  if (L.front) {
    foreWeights(S.R, L, p0, W, limb);
    if (W[0] <= 0) return p;
    if (W[3] > 0) p = rx(p, L.cof, th[3] * W[3]);
    if (W[2] > 0) p = rx(p, st.fet || L.fet, th[2] * W[2]);
    if (W[1] > 0) p = rx(p, st.knee || L.knee, th[1] * W[1]);
    p = rx(p, L.root, th[0] * W[0]);
    const d = st.delta;
    if (d[1] || d[2]) p = [p[0], p[1] + d[1] * W[0], p[2] + d[2] * W[0]];
    return p;
  }
  hindWeights(S.R, L, p0, W, limb);
  if (W[0] <= 0) return p;
  if (W[4] > 0) p = rx(p, L.cof, th[4] * W[4]);
  if (W[3] > 0) p = rx(p, st.fet || L.fet, th[3] * W[3]);
  if (W[2] > 0) p = rx(p, st.hock || L.hock, th[2] * W[2]);
  if (W[1] > 0) p = rx(p, L.stifle, th[1] * W[1]);
  return rx(p, L.root, th[0] * W[0]);
}

/**
 * Where the point `p0` of the horse at rest (h) is in the pose `S`. `part` says what it belongs to (a leg follows
 * only its own joints; the trunk follows the roots of the legs and the neck); for the head `a1` is how much it
 * follows the poll (the nape of the neck less than the skull) and `a2` how much the lower jaw.
 */
export function skinPoint(S, p0, part = PART.trunk, a1 = 1, a2 = 0) {
  let p = p0;
  const R = S.R;
  if (part === PART.trunk) {
    const y = p0[1];
    if (y < R.sy(0.69) && p0[2] > 0.1) p = applyLeg(S, p0[0] >= 0 ? S.rest.FL : S.rest.FR, p0, p);
    else if (y < R.sy(0.86) && p0[2] < 0) p = applyLeg(S, p0[0] >= 0 ? S.rest.HL : S.rest.HR, p0, p);
    const d = R.neck.d(p0[2], p0[1]);
    const b = 0.09;
    if (d > -b) {
      const wp = smooth(R.neck.dPoll - 0.13, R.neck.dPoll, d);
      if (wp > 0) p = turnPoll(S, p, wp);
      for (let k = 2; k >= 0; k--) {
        const j = S.neck[k];
        const w = smooth(j.d - b, j.d + b, d);
        if (w > 0) p = rx(ra(p, j.J, S.dorsal, j.yaw * w), j.J, j.pitch * w);
      }
    }
  } else if (part === PART.head) {
    if (a2 > 0 && S.mouth) p = rx(p, S.tmj, -S.mouth * a2);
    p = turnPoll(S, p, a1);
    for (let k = 2; k >= 0; k--) {
      const j = S.neck[k];
      p = rx(ra(p, j.J, S.dorsal, j.yaw), j.J, j.pitch);
    }
  } else if (part >= PART.FL && part <= PART.HR) {
    p = applyLeg(S, S.rest[LEGS[part - 1]], p0, p, true);
  }
  // the trunk itself
  p = rx(p, S.pivot, S.pitch);
  return [p[0] + S.tr[0], p[1] + S.tr[1], p[2] + S.tr[2]];
}

function turnPoll(S, p, w) {
  const o = S.poll;
  if (o.tilt) p = ra(p, o.J, S.R.head.dl, o.tilt * w);
  if (o.yaw) p = ra(p, o.J, S.neckAx, o.yaw * w);
  return rx(p, o.J, o.pitch * w);
}

/** A direction of the head at rest (unit vector), turned with the head. */
export function headDir(S, v) {
  const o = S.R.head.o;
  const a = skinPoint(S, o, PART.head, 1, 0), b = skinPoint(S, [o[0] + v[0], o[1] + v[1], o[2] + v[2]], PART.head, 1, 0);
  return [b[0] - a[0], b[1] - a[1], b[2] - a[2]];
}

/** A direction of the trunk at rest, tipped with the trunk. */
export function trunkDir(S, v) {
  return rx(v, [0, 0, 0], S.pitch);
}
