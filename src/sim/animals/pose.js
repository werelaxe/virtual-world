/**
 * Poses and gaits of the rat and the cat: the numbers the vertex shader needs to re-pose a model (models.js).
 * Pure JS, no three.js: the simulation owns one `Poser` per animal, steers it with a posture, a speed and a
 * look direction, and `write` packs `STRIDE` floats per animal into the instance buffer every frame.
 *
 * A posture is a key pose in modelling space (x right, y up, z forward, metres at scale 1, origin on the ground
 * under the body): where the hip and shoulder joints are, the head joint, each foot and the angle of each paw
 * (0 = straight down from the wrist or hock, positive = toes forward), the tail's curve and the arch of the back.
 * Postures blend linearly with weights that move smoothly, so a cat sits down and gets up instead of snapping.
 * A gait moves the feet in a cycle around their stance positions: stance (the foot stays on the ground and
 * slides back under the body as fast as the body moves forward, so it does not skate), then swing (lifted and
 * carried forward). Leg phases follow the real gaits: lateral-sequence walk, trot, rotary gallop, and the rat's
 * half-bound.
 *
 * Instance layout (`STRIDE` = 36 floats, read by render.js as nine vec4 attributes):
 * ```
 * iA  x, y, z, yaw            world position of the origin (on the ground or the perch), compass heading (rad)
 * iB  hipY, hipZ, shY, shZ    hip and shoulder joints
 * iC  neckY, neckZ, headPitch, headYaw
 * iD  front-left foot y, z, front-right foot y, z
 * iE  hind-left foot y, z, hind-right foot y, z
 * iF  paw angles FL, FR, HL, HR
 * iG  tail: pitch at the base, curl (pitch change base to tip), side (yaw change base to tip), wave amplitude
 * iH  look (coat), scale, ears flattened 0..1, eyes open 0..1
 * iI  arch of the back, random seed 0..1, waterline (model y; 0 = not swimming; < 0 perched: the tail may
 *     hang below the feet), sniffing 0..1
 * ```
 */

export const STRIDE = 36;

/** Cat postures. */
export const CAT_POSE = Object.freeze({ STAND: 0, SIT: 1, LOAF: 2, SPHINX: 3, STRETCH: 4, CROUCH: 5, WASH: 6 });
/** Rat postures. */
export const RAT_POSE = Object.freeze({ STAND: 0, SITUP: 1, CROUCH: 2 });

/** Gaits: index into the gait weights. */
export const GAIT = Object.freeze({ WALK: 0, TROT: 1, GALLOP: 2 });

/**
 * A key pose. Feet are `[y, z]` front-left, front-right, hind-left, hind-right; paws in the same order.
 * `tail` is `[pitch, curl, side, wave]`; the side is mirrored per animal (tails wrap left or right).
 * @typedef {{hip: number[], sh: number[], neck: number[], feet: number[][], paws: number[], head: number,
 *   tail: number[], arch: number}} KeyPose
 */

const both = (y, z) => [
  [y, z],
  [y, z],
];

/** @type {Object<string, KeyPose[]>} */
const KEYS = {
  cat: [
    // STAND
    { hip: [0.192, -0.13], sh: [0.197, 0.1], neck: [0.25, 0.19], feet: [...both(0, 0.115), ...both(0, -0.1)], paws: [0.5, 0.5, 0.55, 0.55], head: 0, tail: [-0.1, 1.0, 0, 0.18], arch: 0 },
    // SIT: rump on the ground, front legs straight, haunches folded, tail round the feet
    { hip: [0.075, -0.025], sh: [0.2, 0.085], neck: [0.258, 0.118], feet: [...both(0, 0.1), ...both(0, 0.072)], paws: [0.25, 0.25, 1.45, 1.45], head: -0.1, tail: [-0.75, 0.25, 2.5, 0.08], arch: 0.04 },
    // LOAF: lying with every paw tucked under
    { hip: [0.08, -0.11], sh: [0.084, 0.095], neck: [0.122, 0.175], feet: [...both(0.012, 0.05), ...both(0.012, -0.045)], paws: [-1.45, -1.45, 1.45, 1.45], head: -0.14, tail: [-0.55, 0.1, 1.7, 0.04], arch: 0.03 },
    // SPHINX: lying, front legs stretched out in front
    { hip: [0.082, -0.125], sh: [0.09, 0.105], neck: [0.142, 0.185], feet: [...both(0.008, 0.215), ...both(0.012, -0.055)], paws: [1.45, 1.45, 1.45, 1.45], head: 0, tail: [-0.55, 0.1, 1.5, 0.06], arch: 0.02 },
    // STRETCH: the bow, front paws far out, rump up
    { hip: [0.215, -0.13], sh: [0.112, 0.085], neck: [0.15, 0.17], feet: [...both(0, 0.25), ...both(0, -0.12)], paws: [1.35, 1.35, 0.35, 0.35], head: 0.22, tail: [1.25, 0.4, 0, 0.1], arch: -0.06 },
    // CROUCH: low, legs gathered, watching (birds) or ready to bolt
    { hip: [0.135, -0.125], sh: [0.125, 0.1], neck: [0.165, 0.195], feet: [...both(0, 0.125), ...both(0, -0.095)], paws: [0.65, 0.65, 0.95, 0.95], head: 0.05, tail: [-0.12, 0.05, 0.15, 0.3], arch: 0.02 },
    // WASH: sitting, the right fore paw raised to the face
    {
      hip: [0.075, -0.025],
      sh: [0.2, 0.085],
      neck: [0.266, 0.118],
      feet: [
        [0, 0.1],
        [0.19, 0.165],
        [0, 0.072],
        [0, 0.072],
      ],
      paws: [0.25, -0.6, 1.45, 1.45],
      head: -0.5,
      tail: [-0.75, 0.25, 2.5, 0.05],
      arch: 0.06,
    },
  ],
  rat: [
    // STAND: low and hunched, nose down
    { hip: [0.04, -0.062], sh: [0.036, 0.044], neck: [0.05, 0.082], feet: [...both(0, 0.052), ...both(0, -0.03)], paws: [0.8, 0.8, 1.3, 1.3], head: -0.12, tail: [-0.12, 0.05, 0.35, 0.12], arch: 0.09 },
    // SITUP: on the haunches, fore paws off the ground, nose up
    {
      hip: [0.03, -0.042],
      sh: [0.122, 0.0],
      neck: [0.142, 0.03],
      feet: [
        [0.085, 0.034],
        [0.085, 0.034],
        [0, 0.002],
        [0, 0.002],
      ],
      paws: [-0.3, -0.3, 1.45, 1.45],
      head: 0.35,
      tail: [-0.35, 0.05, 0.25, 0.05],
      arch: 0.08,
    },
    // CROUCH: flat to the ground (freezing)
    { hip: [0.033, -0.064], sh: [0.029, 0.047], neck: [0.04, 0.085], feet: [...both(0, 0.056), ...both(0, -0.032)], paws: [0.95, 0.95, 1.4, 1.4], head: -0.05, tail: [-0.08, 0, 0, 0], arch: 0.02 },
  ],
};

/**
 * Gaits per species: leg phase offsets (FL, FR, HL, HR), duty factor (share of the cycle a foot is on the
 * ground), foot lift, the largest stance half-length the legs reach, cycle frequency as a function of speed,
 * vertical bob of the body, arch of the back flexing with the cycle.
 */
const GAITS = {
  cat: [
    { legs: [0.25, 0.75, 0, 0.5], duty: 0.62, lift: 0.03, reach: 0.11, freq: (v) => 1.1 + v * 0.75, bob: 0.004, flex: 0 },
    { legs: [0, 0.5, 0.5, 0], duty: 0.45, lift: 0.042, reach: 0.12, freq: (v) => 1.8 + v * 0.55, bob: 0.008, flex: 0 },
    { legs: [0.58, 0.68, 0, 0.1], duty: 0.24, lift: 0.06, reach: 0.15, freq: (v) => 2.6 + v * 0.18, bob: 0.016, flex: 0.08 },
  ],
  rat: [
    { legs: [0.25, 0.75, 0, 0.5], duty: 0.6, lift: 0.012, reach: 0.028, freq: (v) => 3 + v * 3, bob: 0.002, flex: 0.02 },
    { legs: [0, 0.5, 0.5, 0], duty: 0.48, lift: 0.016, reach: 0.036, freq: (v) => 4 + v * 2.6, bob: 0.003, flex: 0.03 },
    { legs: [0.5, 0.56, 0, 0.06], duty: 0.36, lift: 0.024, reach: 0.05, freq: (v) => 5.5 + v * 1.0, bob: 0.008, flex: 0.22 },
  ],
};

/** Key poses of a species (for the tests and the line-up). */
export function keyPoses(kind) {
  return KEYS[kind];
}

/** Gait table of a species. */
export function gaits(kind) {
  return GAITS[kind];
}

/**
 * Cycle frequency of a gait at a speed (Hz): the table's cadence, raised when the stride would need a longer
 * stance than the legs reach, so a planted foot never slides over the ground.
 * @param {{duty: number, reach: number, freq: (v: number) => number}} G @param {number} v m/s
 */
export function cycleFreq(G, v) {
  return Math.max(G.freq(v), (v * G.duty) / (2 * G.reach));
}

/** Which gait a speed asks for (m/s), as target weights `[walk, trot, gallop]`. */
export function gaitFor(kind, speed, out) {
  out[0] = out[1] = out[2] = 0;
  if (kind === 'cat') {
    if (speed < 1.4) out[0] = 1;
    else if (speed < 3.5) out[1] = 1;
    else out[2] = 1;
  } else if (speed < 1.3) out[1] = 1;
  else out[2] = 1;
  return out;
}

const smooth = (cur, target, rate, dt) => cur + (target - cur) * (1 - Math.exp(-rate * dt));
const TAU = Math.PI * 2;

/**
 * Foot offset along the body (z) and its lift (y) for a leg at phase `p` of a gait with stance half-length `A`.
 * @param {number} p 0..1 @param {number} duty @param {number} A @param {number} lift
 * @param {{z: number, y: number, swing: number}} out `swing` 0 in stance, 0..1 through the swing
 */
export function footCycle(p, duty, A, lift, out) {
  p -= Math.floor(p);
  if (p < duty) {
    out.z = A - (2 * A * p) / duty;
    out.y = 0;
    out.swing = 0;
  } else {
    const t = (p - duty) / (1 - duty);
    const e = t * t * (3 - 2 * t);
    out.z = -A + 2 * A * e;
    out.y = lift * Math.sin(Math.PI * t);
    out.swing = t;
  }
  return out;
}

const _foot = { z: 0, y: 0, swing: 0 };
const _gaitT = [0, 0, 0];

/** One animal's pose: smoothed postures and gaits, the gait cycle, the head and the tail. */
export class Poser {
  /**
   * @param {'cat'|'rat'} kind
   * @param {number} seed 0..1
   */
  constructor(kind, seed = 0) {
    this.kind = kind;
    this.keys = KEYS[kind];
    this.gaits = GAITS[kind];
    const n = this.keys.length;
    /** Current and target posture weights. */
    this.w = new Float64Array(n);
    this.wt = new Float64Array(n);
    this.w[0] = this.wt[0] = 1;
    /** Gait weights (walk, trot, gallop), current; the target comes from the speed. */
    this.g = new Float64Array(3);
    /** Speed over the ground, m/s (set by the simulation). */
    this.speed = 0;
    this._v = 0;
    this.phase = seed * 7.3;
    this.seed = seed;
    /** Tail wraps to this side (+1 right, -1 left). */
    this.side = seed < 0.5 ? -1 : 1;
    /** Head look relative to the body: targets and current, radians. */
    this.lookYaw = 0;
    this.lookPitch = 0;
    this._hy = 0;
    this._hp = 0;
    /** 0..1 ears back (fear, anger). */
    this.ears = 0;
    this._ears = 0;
    /** 0..1 eyes open (1 awake; a dozing cat half closes them). */
    this.eyes = 1;
    this._eyes = 1;
    /** Waterline in model y while swimming, else 0. */
    this.swim = 0;
    /** 0..1 nose twitching. */
    this.sniff = 0;
    /** Extra tail: added wave (irritation, hunting), tail held up (greeting), tail straight out (running). */
    this.tailUp = 0;
    this.tailStraight = 0;
    this._tu = 0;
    this._ts = 0;
    /** How fast postures change, per second (a startled animal is quick). */
    this.rate = 4;
  }

  /** Set the posture target (one posture, or blend of two). */
  setPosture(k, k2 = -1, f = 0) {
    this.wt.fill(0);
    this.wt[k] = 1 - (k2 >= 0 ? f : 0);
    if (k2 >= 0) this.wt[k2] += f;
  }

  /** Current weight of a posture. */
  weight(k) {
    return this.w[k];
  }

  /**
   * Advance the smoothing and the gait cycle.
   * @param {number} dt seconds
   */
  step(dt) {
    const r = this.rate;
    let sum = 0;
    for (let k = 0; k < this.w.length; k++) {
      this.w[k] = smooth(this.w[k], this.wt[k], r, dt);
      sum += this.w[k];
    }
    if (sum > 0) for (let k = 0; k < this.w.length; k++) this.w[k] /= sum;
    // speed eases in (legs need a step or two to get going)
    this._v = smooth(this._v, this.speed, 12, dt);
    gaitFor(this.kind, this._v, _gaitT);
    const moving = this._v > 0.03 ? 1 : 0;
    for (let k = 0; k < 3; k++) this.g[k] = smooth(this.g[k], _gaitT[k] * moving, 9, dt);
    // cycle frequency from the blended gaits
    let f = 0;
    let gw = 0;
    for (let k = 0; k < 3; k++) {
      f += this.g[k] * cycleFreq(this.gaits[k], this._v);
      gw += this.g[k];
    }
    if (gw > 1e-3) this.phase += (f / gw) * dt * Math.min(1, gw * 3);
    if (this.phase > 1e4) this.phase -= 1e4;
    this._hy = smooth(this._hy, this.lookYaw, 6, dt);
    this._hp = smooth(this._hp, this.lookPitch, 6, dt);
    this._ears = smooth(this._ears, this.ears, 10, dt);
    this._eyes = smooth(this._eyes, this.eyes, 5, dt);
    this._tu = smooth(this._tu, this.tailUp, 3, dt);
    this._ts = smooth(this._ts, this.tailStraight, 6, dt);
  }

  /**
   * Pack the pose into `out` at `o`.
   * @param {Float32Array} out @param {number} o
   * @param {number} x @param {number} y @param {number} z world position of the origin
   * @param {number} yaw compass heading, radians
   * @param {number} look coat or rat look @param {number} scale
   */
  write(out, o, x, y, z, yaw, look, scale) {
    const K = this.keys;
    const w = this.w;
    let hy = 0;
    let hz = 0;
    let sy = 0;
    let sz = 0;
    let ny = 0;
    let nz = 0;
    let head = 0;
    let arch = 0;
    let t0 = 0;
    let t1 = 0;
    let t2 = 0;
    let t3 = 0;
    for (let f = 12; f < 24; f++) out[o + f] = 0;
    for (let k = 0; k < K.length; k++) {
      const wk = w[k];
      if (wk < 1e-4) continue;
      const P = K[k];
      hy += P.hip[0] * wk;
      hz += P.hip[1] * wk;
      sy += P.sh[0] * wk;
      sz += P.sh[1] * wk;
      ny += P.neck[0] * wk;
      nz += P.neck[1] * wk;
      head += P.head * wk;
      arch += P.arch * wk;
      t0 += P.tail[0] * wk;
      t1 += P.tail[1] * wk;
      t2 += P.tail[2] * wk;
      t3 += P.tail[3] * wk;
      for (let l = 0; l < 4; l++) {
        out[o + 12 + l * 2] += P.feet[l][0] * wk;
        out[o + 13 + l * 2] += P.feet[l][1] * wk;
        out[o + 20 + l] += P.paws[l] * wk;
      }
    }
    // ---- the gait: feet cycle round their stance positions (only from the standing-type postures)
    const stand = w[0] + (this.kind === 'cat' ? w[CAT_POSE.CROUCH] : w[RAT_POSE.CROUCH]);
    const v = this._v;
    let bobH = 0;
    let bobS = 0;
    let flex = 0;
    for (let gk = 0; gk < 3; gk++) {
      const gw = this.g[gk] * stand;
      if (gw < 1e-3) continue;
      const G = this.gaits[gk];
      const f = cycleFreq(G, v);
      const stride = v / Math.max(0.1, f);
      const A = Math.min(G.reach, (stride * G.duty) / 2);
      const amp = Math.min(1, A / (G.reach * 0.35));
      for (let l = 0; l < 4; l++) {
        footCycle(this.phase + G.legs[l], G.duty, A, G.lift * amp, _foot);
        out[o + 12 + l * 2] += _foot.y * gw;
        out[o + 13 + l * 2] += _foot.z * gw;
        // the paw folds back while it is carried forward
        out[o + 20 + l] += (l < 2 ? -1.1 : -0.5) * Math.sin(Math.PI * _foot.swing) * gw * amp;
      }
      const ph = this.phase * TAU;
      if (gk === GAIT.GALLOP) {
        bobH += G.bob * Math.sin(ph) * gw * amp;
        bobS += G.bob * Math.sin(ph + Math.PI) * gw * amp;
        flex += G.flex * Math.sin(ph + 0.6) * gw * amp;
      } else {
        const b = -G.bob * Math.abs(Math.cos(ph * 2)) * gw * amp;
        bobH += b;
        bobS += b;
        flex += G.flex * Math.sin(ph * 2) * gw * amp;
      }
    }
    // a running animal keeps low and level; a running rat's tail goes straight out
    out[o] = x;
    out[o + 1] = y;
    out[o + 2] = z;
    out[o + 3] = yaw;
    out[o + 4] = hy + bobH;
    out[o + 5] = hz;
    out[o + 6] = sy + bobS;
    out[o + 7] = sz;
    out[o + 8] = ny + bobS * 0.8;
    out[o + 9] = nz;
    out[o + 10] = head + this._hp;
    out[o + 11] = this._hy;
    const ts = this._ts;
    const tu = this._tu;
    out[o + 24] = (t0 + (1.25 - t0) * tu) * (1 - ts) + -0.02 * ts;
    out[o + 25] = (t1 + (0.9 - t1) * tu) * (1 - ts);
    out[o + 26] = t2 * this.side * (1 - ts) * (1 - tu);
    out[o + 27] = t3 * (1 - 0.7 * ts) + 0.25 * ts * (this.kind === 'rat' ? 1 : 0);
    out[o + 28] = look;
    out[o + 29] = scale;
    out[o + 30] = this._ears;
    out[o + 31] = this._eyes;
    out[o + 32] = arch + flex;
    out[o + 33] = this.seed;
    out[o + 34] = this.swim;
    out[o + 35] = this.sniff;
  }
}

/**
 * Where the eyes of a written pose are in the world (for the night glints): applies the head joint, pitch and
 * yaw and the instance placement to the rest eye centres, without the shader's small motions.
 * @param {Float32Array} a instance array @param {number} o offset
 * @param {number[]} rest `[neckY, neckZ]` rest head joint @param {number[]} eye `[x, y, z]` right eye at rest
 * @param {{x: number, y: number, z: number}} right @param {{x: number, y: number, z: number}} left outputs
 * @param {{x: number, z: number}} dir receives the direction the head looks, world (x, z), unit
 */
export function eyesWorld(a, o, rest, eye, right, left, dir) {
  const s = a[o + 29];
  const pitch = a[o + 10];
  const hyaw = a[o + 11];
  const cy = Math.cos(a[o + 3]);
  const sy = Math.sin(a[o + 3]);
  const cp = Math.cos(pitch);
  const sp = Math.sin(pitch);
  const ch = Math.cos(hyaw);
  const sh = Math.sin(hyaw);
  for (let k = 0; k < 2; k++) {
    const side = k === 0 ? 1 : -1;
    const out = k === 0 ? right : left;
    let ox = side * eye[0];
    let oy = eye[1] - rest[0];
    let oz = eye[2] - rest[1];
    const ry = oy * cp + oz * sp;
    oz = -oy * sp + oz * cp;
    oy = ry;
    const rx = ox * ch + oz * sh;
    oz = -ox * sh + oz * ch;
    ox = rx;
    const mx = ox * s;
    const my = (a[o + 8] + oy) * s;
    const mz = (a[o + 9] + oz) * s;
    out.x = a[o] + cy * mx + sy * mz;
    out.y = a[o + 1] + my;
    out.z = a[o + 2] + sy * mx - cy * mz;
  }
  // forward of the head, in the model then the world
  const fx = Math.sin(hyaw) * cp;
  const fz = Math.cos(hyaw) * cp;
  const wx = cy * fx + sy * fz;
  const wz = sy * fx - cy * fz;
  const l = Math.hypot(wx, wz) || 1;
  dir.x = wx / l;
  dir.z = wz / l;
  return dir;
}
