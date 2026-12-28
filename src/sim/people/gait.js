/**
 * How people walk (docs/style/life.md 6.6). Pure numbers, no three.js.
 *
 * - `GAIT_GLSL`: the gait as small functions of plain numbers, written once, in GLSL, for the figure shader (render.js): the stride and the share of
 *   a cycle a foot stands, the roll of the foot from the heel over the ball to the tip of the toes, the path of a swinging foot, the rise and fall
 *   and the sway of the hips. Every one has a twin of the same name in JavaScript below; tests/people.gait.test.js turns the GLSL text into
 *   JavaScript and holds the two against each other, so the simulation, the measuring tools and the shader cannot drift apart.
 * - `Steps`: where the feet of the people near the camera stand. The shader alone can only draw a walk as a function of the phase: a foot then
 *   slides whenever the speed changes, on every turn, at every start and stop. `Steps` keeps for each foot the place where it was put down, in the
 *   world, until it is lifted again; a lifted foot travels to where the body will be when it lands (a last step that closes beside the other foot
 *   when the body stops, a first step out of standing, steps round on the spot when the body turns or is pushed aside). What goes to the shader is
 *   the ankle of each foot in the frame of the body, packed into the four numbers `LAYOUT.FEET` of the record (`packFoot`).
 *
 * Phase 0 is the heel strike of the left foot; the right foot is half a cycle on. A foot's own phase q runs 0 (its heel strike) .. D (toe-off)
 * .. 1. Lengths are metres; the functions that describe the foot itself are in metres of a foot of scale 1 (a body of 1.75 m).
 */

/** The foot of the figure (model.js shoe, render.js toes): metres at scale 1, from the ankle joint. */
export const FOOT = Object.freeze({
  ankle: 0.075, // the ankle above the sole
  heel: 0.05, // the heel's edge behind the ankle
  ball: 0.095, // the joint of the toes before the ankle
  joint: 0.062, // that joint below the ankle (0.013 above the ground)
  toes: 0.105, // from the joint to the tip
  bend: 0.6, // how far the toes bend back before the foot rolls on over their tip, radians
});

/** GLSL: the gait as functions of plain numbers (included in the figure shader before `pedPose`). Scalars only: see the test's translator. */
export const GAIT_GLSL = /* glsl */ `
// Metres of one cycle (two steps) of a body H tall at v m/s; k: this person's own factor. Step and cadence both grow as the root of the speed
// (life.md 6.6): at 0.5 m/s some 72 steps a minute, at 1.3 m/s 112, at 1.8 m/s 130; a queue shuffles, nobody strides on the spot.
float gaitStride(float H, float v, float k, float run) {
  return H * mix(0.7 * sqrt(clamp(v, 0.0, 2.2)), 0.55 + 0.25 * v, run) * k;
}

// The share of a cycle a foot stands on the ground: 0.62 at an easy walk, more at a stroll (both feet stand longer), less in a hurry; a runner flies
float gaitDuty(float v, float run) { return mix(clamp(0.705 - 0.065 * v, 0.56, 0.7), 0.38, run); }

// How far before the hips a foot is put down, as a share of the stride
float gaitLead(float D, float run) { return mix(0.385 * D, 0.17, run); }

// The pitch of the foot (toe up positive) at heel strike and, as a positive number, at toe-off
float gaitStrike(float v, float run) { return mix((0.1 + 0.16 * min(v, 2.0)) * smoothstep(0.0, 0.5, v), 0.1, run); }
float gaitPush(float v, float run) { return mix((0.5 + 0.5 * min(v, 1.6)) * smoothstep(0.0, 0.5, v), 1.05, run); }

// How high a swinging foot is carried over the ground, and how far the heel is thrown up behind just after toe-off (it bends the knee)
float gaitLift(float v, float run) { return mix((0.014 + 0.012 * min(v, 2.0)) * smoothstep(0.0, 0.4, v), 0.05, run); }
float gaitKick(float v, float run) { return mix((0.01 + 0.036 * min(v, 2.0)) * smoothstep(0.0, 0.5, v), 0.3, run); }

// The pitch of a foot on the ground, u = 0 (heel strike) .. 1 (toe-off): down on the heel, flat by a sixth of the stance, the heel rising from
// the middle on, ever faster
float gaitStance(float u, float strike, float push) {
  float heel = 1.0 - smoothstep(0.0, 0.16, u);
  float t = clamp((u - 0.53) / 0.47, 0.0, 1.0);
  return strike * heel * heel - push * t * t * (1.12 - 0.12 * t);
}

// The pitch of a foot in the air, w = 0 (toe-off) .. 1 (heel strike), from the pitch it left the ground with
float gaitSwingPitch(float w, float from, float strike) { return mix(from, strike, smoothstep(0.04, 0.8, w)); }

// How far the toes are bent back: as far as the heel has risen, up to FOOT.bend (they lie flat on the ground until the foot rolls over their tip)
float gaitToes(float pitch) { return min(max(-pitch, 0.0), ${FOOT.bend}); }

// How high the ankle stands when the lowest point of the sole touches the ground (foot scale 1): the heel's edge, the joint of the toes or their tip
float gaitLow(float pitch, float bend) {
  float c = cos(pitch);
  float s = sin(pitch);
  float joint = ${FOOT.joint} * c - ${FOOT.ball} * s;
  float phi = pitch + bend;
  float tip = joint - ${FOOT.toes} * sin(phi) + ${(FOOT.ankle - FOOT.joint).toFixed(3)} * cos(phi);
  return max(${FOOT.ankle} * c + ${FOOT.heel} * s, max(joint + ${(FOOT.ankle - FOOT.joint).toFixed(3)}, tip));
}

// How far the ankle of a foot that stands moves forward as the foot rolls (foot scale 1): back over the heel's edge with the toe up, forward
// over the joint of the toes as the heel rises, and on over their tip
float gaitRock(float pitch) {
  if (pitch >= 0.0) return ${FOOT.heel} * (cos(pitch) - 1.0) - ${FOOT.ankle} * sin(pitch);
  float psi = -pitch;
  float tau = max(psi - ${FOOT.bend}, 0.0);
  return ${FOOT.ball} * (1.0 - cos(psi)) + ${FOOT.joint} * sin(psi) + ${FOOT.toes} * (1.0 - cos(tau)) + ${(FOOT.ankle - FOOT.joint).toFixed(3)} * sin(tau);
}

// How far along its way through the air a foot is, w = 0 .. 1: quick off the mark, and it comes down still moving a little (the heel strikes)
float gaitGo(float w) {
  float x = w * (1.3 - 0.3 * w);
  return 0.88 * x * x * (3.0 - 2.0 * x) + 0.12 * w;
}

// The ankle of a foot in the air above the ground (foot scale 1): from the height h0 it left with, over the kick and the carry, to the height h1
// it lands with
float gaitSwingH(float w, float h0, float h1, float lift, float kick) {
  float a = 1.0 - smoothstep(0.0, 0.62, w);
  float b = smoothstep(0.7, 1.0, w);
  float up = sin(3.14159265 * min(w / 0.56, 1.0));
  return h0 * a + h1 * b + ${FOOT.ankle} * (1.0 - a - b) + kick * up * up + lift * sin(3.14159265 * w);
}

// The foot of a steady walk at its own phase q (0 its heel strike): its pitch; how far it has rolled (gaitRock: rock0 at toe-off, rock1 at heel
// strike); the ankle before the hips without that roll, metres; the ankle above the ground (foot scale 1; h0 at toe-off, h1 at heel strike)
float gaitFootPitch(float q, float D, float strike, float push) {
  if (q < D) return gaitStance(q / D, strike, push);
  return gaitSwingPitch((q - D) / (1.0 - D), -push, strike);
}
float gaitFootRock(float q, float D, float pitch, float rock0, float rock1) {
  if (q < D) return gaitRock(pitch);
  return mix(rock0, rock1, gaitGo((q - D) / (1.0 - D)));
}
float gaitFootBase(float q, float S, float D, float lead) {
  if (q < D) return S * (lead - q);
  float w = (q - D) / (1.0 - D);
  return S * (lead - D + gaitGo(w) - (1.0 - D) * w);
}
float gaitFootH(float q, float D, float pitch, float h0, float h1, float lift, float kick) {
  if (q < D) return gaitLow(pitch, gaitToes(pitch));
  return gaitSwingH((q - D) / (1.0 - D), h0, h1, lift, kick);
}

// The rise and fall of the hips, twice a cycle. Its size is what the legs allow: when both feet stand, a step apart, the hips are as low as
// the nearly straight leading leg lets them be, and that grows with the step (some 2 cm at a stroll, 3.5 at an easy walk, 4.5 in a hurry:
// life.md 6.6). top: the hips' highest place above the ankle of a standing foot; legMax: the leg nearly straight; fx, lat: how far before and
// beside its hip joint the leading foot is put down; up: its ankle above its standing height then. And how far below their highest place
// the hips are at phase p when that place is at phase top
float gaitDepth(float top, float legMax, float fx, float lat, float up) { return max(top - up - sqrt(max(legMax * legMax - fx * fx - lat * lat, 0.0)), 0.0); }
// (the far levels, whose simpler feet need no such care: the same depth for a body of 1.75 m as a line over the speed)
float gaitBobA(float v, float run) { return mix(max(0.035 * min(v, 2.2) - 0.0075, 0.0), 0.085, run); }
float gaitBob(float p, float A, float top) { return A * (0.5 - 0.5 * cos(12.5663706 * (p - top))); }
float gaitTop(float D, float run) { return mix(0.26, 0.5 * D + 0.25, run); }

// The hips from side to side, metres at 1.75 m (towards the foot that carries: wide at a stroll, narrow in a hurry), their turn about the upright
// (the side of the swinging leg goes forward) and their list (that side drops), radians
float gaitSwayA(float v) { return max(0.04 - 0.012 * v, 0.012) * smoothstep(0.0, 0.4, v); }
float gaitTurnA(float v, float run) { return mix(0.05 + 0.02 * min(v, 2.2), 0.12, run); }
float gaitListA(float v) { return 0.05 + 0.012 * min(v, 2.2); }

// Standing: on which leg the weight rests (-1 the left .. 1 the right). It stays on one for a good while, goes over to the other within a second,
// and never lies quite still
float gaitShift(float t, float seed) {
  float T = 6.0 + 10.0 * fract(seed * 12.7);
  float x = t / T + 7.0 * fract(seed * 5.3);
  float k = floor(x);
  float f = x - k;
  float a = 1.0 - 2.0 * (k - 2.0 * floor(k * 0.5));
  return a * (1.0 - 2.0 * smoothstep(0.88, 1.0, f)) * (0.6 + 0.4 * fract(seed * 3.3)) + 0.1 * sin(t * 0.37);
}
`;

/* ------------------------------------------------------------------------------------------ the twins */

const mix = (a, b, t) => a + (b - a) * t;
const clamp = (x, a, b) => (x < a ? a : x > b ? b : x);
const smoothstep = (a, b, x) => {
  const t = clamp((x - a) / (b - a), 0, 1);
  return t * t * (3 - 2 * t);
};
const fract = (x) => x - Math.floor(x);
const TOE_UP = FOOT.ankle - FOOT.joint;

export const gaitStride = (H, v, k, run) => H * mix(0.7 * Math.sqrt(clamp(v, 0, 2.2)), 0.55 + 0.25 * v, run) * k;
export const gaitDuty = (v, run) => mix(clamp(0.705 - 0.065 * v, 0.56, 0.7), 0.38, run);
export const gaitLead = (D, run) => mix(0.385 * D, 0.17, run);
export const gaitStrike = (v, run) => mix((0.1 + 0.16 * Math.min(v, 2)) * smoothstep(0, 0.5, v), 0.1, run);
export const gaitPush = (v, run) => mix((0.5 + 0.5 * Math.min(v, 1.6)) * smoothstep(0, 0.5, v), 1.05, run);
export const gaitLift = (v, run) => mix((0.014 + 0.012 * Math.min(v, 2)) * smoothstep(0, 0.4, v), 0.05, run);
export const gaitKick = (v, run) => mix((0.01 + 0.036 * Math.min(v, 2)) * smoothstep(0, 0.5, v), 0.3, run);
export function gaitStance(u, strike, push) {
  const heel = 1 - smoothstep(0, 0.16, u);
  const t = clamp((u - 0.53) / 0.47, 0, 1);
  return strike * heel * heel - push * t * t * (1.12 - 0.12 * t);
}
export const gaitSwingPitch = (w, from, strike) => mix(from, strike, smoothstep(0.04, 0.8, w));
export const gaitToes = (pitch) => Math.min(Math.max(-pitch, 0), FOOT.bend);
export function gaitLow(pitch, bend) {
  const c = Math.cos(pitch);
  const s = Math.sin(pitch);
  const joint = FOOT.joint * c - FOOT.ball * s;
  const phi = pitch + bend;
  const tip = joint - FOOT.toes * Math.sin(phi) + TOE_UP * Math.cos(phi);
  return Math.max(FOOT.ankle * c + FOOT.heel * s, Math.max(joint + TOE_UP, tip));
}
export function gaitRock(pitch) {
  if (pitch >= 0) return FOOT.heel * (Math.cos(pitch) - 1) - FOOT.ankle * Math.sin(pitch);
  const psi = -pitch;
  const tau = Math.max(psi - FOOT.bend, 0);
  return FOOT.ball * (1 - Math.cos(psi)) + FOOT.joint * Math.sin(psi) + FOOT.toes * (1 - Math.cos(tau)) + TOE_UP * Math.sin(tau);
}
export function gaitGo(w) {
  const x = w * (1.3 - 0.3 * w);
  return 0.88 * x * x * (3 - 2 * x) + 0.12 * w;
}
export function gaitSwingH(w, h0, h1, lift, kick) {
  const a = 1 - smoothstep(0, 0.62, w);
  const b = smoothstep(0.7, 1, w);
  const up = Math.sin(Math.PI * Math.min(w / 0.56, 1));
  return h0 * a + h1 * b + FOOT.ankle * (1 - a - b) + kick * up * up + lift * Math.sin(Math.PI * w);
}
export function gaitFootPitch(q, D, strike, push) {
  if (q < D) return gaitStance(q / D, strike, push);
  return gaitSwingPitch((q - D) / (1 - D), -push, strike);
}
export function gaitFootRock(q, D, pitch, rock0, rock1) {
  if (q < D) return gaitRock(pitch);
  return mix(rock0, rock1, gaitGo((q - D) / (1 - D)));
}
export function gaitFootBase(q, S, D, lead) {
  if (q < D) return S * (lead - q);
  const w = (q - D) / (1 - D);
  return S * (lead - D + gaitGo(w) - (1 - D) * w);
}
export function gaitFootH(q, D, pitch, h0, h1, lift, kick) {
  if (q < D) return gaitLow(pitch, gaitToes(pitch));
  return gaitSwingH((q - D) / (1 - D), h0, h1, lift, kick);
}
export const gaitBobA = (v, run) => mix(Math.max(0.035 * Math.min(v, 2.2) - 0.0075, 0), 0.085, run);
export const gaitDepth = (top, legMax, fx, lat, up) => Math.max(top - up - Math.sqrt(Math.max(legMax * legMax - fx * fx - lat * lat, 0)), 0);
export const gaitBob = (p, A, top) => A * (0.5 - 0.5 * Math.cos(12.5663706 * (p - top)));
export const gaitTop = (D, run) => mix(0.26, 0.5 * D + 0.25, run);
export const gaitSwayA = (v) => Math.max(0.04 - 0.012 * v, 0.012) * smoothstep(0, 0.4, v);
export const gaitTurnA = (v, run) => mix(0.05 + 0.02 * Math.min(v, 2.2), 0.12, run);
export const gaitListA = (v) => 0.05 + 0.012 * Math.min(v, 2.2);
export function gaitShift(t, seed) {
  const T = 6 + 10 * fract(seed * 12.7);
  const x = t / T + 7 * fract(seed * 5.3);
  const k = Math.floor(x);
  const f = x - k;
  const a = 1 - 2 * (k - 2 * Math.floor(k * 0.5));
  return a * (1 - 2 * smoothstep(0.88, 1, f)) * (0.6 + 0.4 * fract(seed * 3.3)) + 0.1 * Math.sin(t * 0.37);
}

/* ------------------------------------------------------------------------- what a person brings to it */

/** Running begins between these speeds (m/s): render.js blends the same way. */
export const runOf = (v) => smoothstep(2.3, 3.0, v);

/**
 * This person's own stride factor (render.js `gStride`): 0.92 .. 1.08 from the seed, shorter with age (life.md 6.6: the old take shorter steps) and
 * a little shorter for a small child, whose steps are quick.
 * @param {number} seed LAYOUT.SEED @param {number} [old] LAYOUT.OLD @param {number} [child] LAYOUT.CHILD
 */
export function strideK(seed, old = 0, child = 0) {
  return (0.92 + 0.16 * fract(seed * 17.31)) * (1 - 0.16 * old) * (1 - 0.06 * child);
}

/** The scale of the foot of a body (render.js): the shoe is a little smaller on women and children. */
export const footScale = (h, fem, child) => (h / 1.75) * (1 - 0.08 * child) * (1 - 0.06 * fem);

/** How far from the middle line a walking foot is put down, metres (render.js `track`): wider with age and weight, narrower in a run. */
export function trackOf(kH, fem, old, build, run) {
  return kH * (mix(0.05, 0.036, fem) * (1 - 0.5 * run) + 0.03 * smoothstep(0.1, 0.5, old + Math.max(build - 1.1, 0)));
}
/** The same for one who stands. */
export const trackStand = (kH, fem, seed) => kH * (0.078 + 0.05 * fract(seed * 29.1)) * mix(1, 0.8, fem);
/** How far the toes point outwards, radians: walking, and more when standing. */
export const toeOut = (seed, idle) => 0.05 + 0.12 * fract(seed * 2.37) + 0.16 * idle * fract(seed * 6.3);

/* ---------------------------------------------------------------------------------- packing the feet */

const F_STEP = 0.000625;
const F_MIN = -1.28;
const LAT_STEP = 0.001;
const LAT_MIN = -0.512;
const Y_STEP = 0.00075;
const Y_MIN = -0.3;
const YAW_STEP = 3.2 / 255;
const YAW_MIN = -1.6;
const PITCH_STEP = 0.029;
const PITCH_MIN = -48 * PITCH_STEP;
/** A pitch as the record keeps it (a flat foot stays flat). */
const pitchQ = (pitch) => PITCH_MIN + clamp(Math.round((pitch - PITCH_MIN) / PITCH_STEP), 0, 63) * PITCH_STEP;

/** GLSL: unpack one foot of `LAYOUT.FEET` (a, b): f = forward, above, pitch, weight; g = to the right, yaw. */
export const FEET_GLSL = /* glsl */ `
void gaitFeet(float a, float b, out vec4 f, out vec2 g) {
  float a1 = a - 1.0;
  float w = floor(a1 / 4194304.0);
  a1 -= w * 4194304.0;
  float li = floor(a1 / 4096.0);
  float pi = floor(b / 262144.0);
  float b1 = b - pi * 262144.0;
  float ya = floor(b1 / 1024.0);
  f = vec4((a1 - li * 4096.0) * ${F_STEP} + ${F_MIN.toFixed(2)}, (b1 - ya * 1024.0) * ${Y_STEP} + ${Y_MIN.toFixed(1)}, pi * ${PITCH_STEP} + ${PITCH_MIN.toFixed(3)}, w);
  g = vec2(li * ${LAT_STEP} + ${LAT_MIN.toFixed(3)}, ya * ${YAW_STEP.toFixed(8)} + ${YAW_MIN.toFixed(1)});
}
`;

/**
 * One foot as two numbers of the record: the ankle `f` metres before the body's origin, `y` above its standing height there, `lat` to the right;
 * the foot's `yaw` against the body's and its `pitch`; whether it carries weight. Whole numbers up to 2^24, which a float keeps exactly.
 * @param {Float32Array} out @param {number} o offset of the pair
 */
export function packFoot(out, o, f, y, lat, yaw, pitch, weight) {
  const fi = clamp(Math.round((f - F_MIN) / F_STEP), 0, 4095);
  const li = clamp(Math.round((lat - LAT_MIN) / LAT_STEP), 0, 1023);
  out[o] = 1 + fi + 4096 * li + (weight ? 4194304 : 0);
  const yi = clamp(Math.round((y - Y_MIN) / Y_STEP), 0, 1023);
  const ya = clamp(Math.round((yaw - YAW_MIN) / YAW_STEP), 0, 255);
  const pi = clamp(Math.round((pitch - PITCH_MIN) / PITCH_STEP), 0, 63);
  out[o + 1] = yi + 1024 * ya + 262144 * pi;
}

/** The twin of `gaitFeet`: [f, y, pitch, weight, lat, yaw] into `q`. */
export function unpackFoot(a, b, q) {
  let a1 = a - 1;
  const w = Math.floor(a1 / 4194304);
  a1 -= w * 4194304;
  const li = Math.floor(a1 / 4096);
  const pi = Math.floor(b / 262144);
  const b1 = b - pi * 262144;
  const ya = Math.floor(b1 / 1024);
  q[0] = (a1 - li * 4096) * F_STEP + F_MIN;
  q[1] = (b1 - ya * 1024) * Y_STEP + Y_MIN;
  q[2] = pi * PITCH_STEP + PITCH_MIN;
  q[3] = w;
  q[4] = li * LAT_STEP + LAT_MIN;
  q[5] = ya * YAW_STEP + YAW_MIN;
  return q;
}

/* ------------------------------------------------------------------------------- the planner of steps */

/** Offsets of the record the planner reads and writes (look.js LAYOUT; kept here so that this file needs nothing of the look). */
const R_H = 8;
const R_BUILD = 9;
const R_FEM = 10;
const R_CHILD = 11;
const R_OLD = 16;
const R_SEED = 17;
/** Offset of the four numbers of the feet in the record (look.js `LAYOUT.FEET`). */
export const FEET = 40;

/** Below this speed (m/s) a person stands: the feet are moved by need, not by the gait. */
const V_STAND = 0.05;
/** A foot of one who stands is set down afresh when it is this far from its place (m) or turned this far from the body (rad). */
const STAND_OFF = 0.11;
const STAND_TURN = 0.35;
/** Seconds a step on the spot takes, and the rest before the next. */
const STAND_STEP = 0.32;
const STAND_REST = 0.08;
/** A foot that stands lets the body turn this far over it (rad) before it turns on its ball. */
const TWIST = 0.85;
const PLANTED = -1;
const TAU = Math.PI * 2;
const wrap = (a) => a - Math.round(a / TAU) * TAU;

/**
 * The feet of up to `cap` people. Per person and frame: `advance` (moves the gait on and the feet with it; returns the new phase), then `write`
 * (the feet into a record that is drawn). `reset` forgets a person's feet: the next `advance` stands them where the gait of that moment has them.
 * `groundAt(x, z, y)`, when set, gives the height of the ground where a foot comes down (y: what the ground under the body and its slope
 * say; that is used when it is not set).
 * Allocation-free after the constructor; deterministic.
 */
export class Steps {
  /** @param {number} cap */
  constructor(cap) {
    this.cap = cap;
    /** @type {?(x: number, z: number) => number} */
    this.groundAt = null;
    const f2 = () => new Float32Array(cap * 2);
    const d2 = () => new Float64Array(cap * 2);
    /** Where each foot stands (the point of the ground under the ankle of the flat foot) and how it is turned, in the world. */
    this.px = d2();
    this.pz = d2();
    this.py = f2();
    this.pyaw = f2();
    /** Where a foot in the air came from and goes to. */
    this.sx = d2();
    this.sz = d2();
    this.sy = f2();
    this.syaw = f2();
    this.tx = d2();
    this.tz = d2();
    this.ty = f2();
    this.tyaw = f2();
    /** Its way through the air 0..1, or PLANTED; the foot phase it left the ground at; the pitch and the height of the ankle it left with. */
    this.w = f2().fill(PLANTED);
    this.q0 = d2();
    this.pitch0 = f2();
    this.h0 = f2();
    /** 1: a step of the gait, 2: a step on the spot; whether its landing place is settled. */
    this.kind = new Uint8Array(cap * 2);
    this.froze = new Uint8Array(cap * 2);
    /** What is drawn: the ankle in the world, the pitch and the turn of the foot, whether it carries weight. */
    this.ax = d2();
    this.az = d2();
    this.ay = f2();
    this.pitch = f2();
    this.yawNow = f2();
    this.on = new Uint8Array(cap * 2);
    /** Per person: set up (1); the last place; the velocity, smoothed; how much of a walk the feet show (0 standing .. 1); the rest before a step on the spot; standing. */
    this.ready = new Uint8Array(cap);
    this.lx = new Float64Array(cap);
    this.lz = new Float64Array(cap);
    this.ly = new Float32Array(cap);
    this.vx = new Float32Array(cap);
    this.vz = new Float32Array(cap);
    this.vy = new Float32Array(cap);
    this.lyaw = new Float32Array(cap);
    this.wy = new Float32Array(cap);
    this.amp = new Float32Array(cap);
    this.rest = new Float32Array(cap);
    this.stood = new Uint8Array(cap);
  }

  /** Forget the feet of person `i`. */
  reset(i) {
    this.ready[i] = 0;
  }

  /**
   * Move person `i` on by `dt` seconds: the body is now at (x, y, z), turned `yaw`. Reads height, build, sex, age and seed from the record at
   * `rec[o..]`.
   * @param {number} ivx @param {number} ivz the velocity the simulation believes in, m/s: used for one who is new here (from then on the feet
   *   follow what the body really does)
   * @param {number} [k2] this person's stride factor on top of `strideK` (short careful steps on ice: below 1)
   * @returns {number} the new gait phase 0..1
   */
  advance(i, phase, dt, x, y, z, yaw, rec, o, ivx, ivz, k2 = 1) {
    const H = rec[o + R_H];
    const kH = H / 1.75;
    const fem = rec[o + R_FEM];
    const child = rec[o + R_CHILD];
    const old = rec[o + R_OLD];
    const seed = rec[o + R_SEED];
    const fk = footScale(H, fem, child);
    const kS = strideK(seed, old, child) * k2;
    let fresh = false;
    if (this.ready[i] !== 1 || Math.abs(x - this.lx[i]) + Math.abs(z - this.lz[i]) > 2.5) {
      fresh = true;
      this.vx[i] = ivx;
      this.vz[i] = ivz;
      this.vy[i] = 0;
      this.wy[i] = 0;
    } else if (dt > 1e-5) {
      // the velocity the body really has, a little smoothed (the lane's speed knows no step aside)
      const k = Math.min(1, dt * 14);
      this.vx[i] += ((x - this.lx[i]) / dt - this.vx[i]) * k;
      this.vz[i] += ((z - this.lz[i]) / dt - this.vz[i]) * k;
      this.vy[i] += ((y - this.ly[i]) / dt - this.vy[i]) * k;
      this.wy[i] += (wrap(yaw - this.lyaw[i]) / dt - this.wy[i]) * k;
    }
    this.lyaw[i] = yaw;
    this.lx[i] = x;
    this.lz[i] = z;
    this.ly[i] = y;
    const vx = this.vx[i];
    const vz = this.vz[i];
    const v = Math.sqrt(vx * vx + vz * vz);
    const run = runOf(v);
    const S = gaitStride(H, v, kS, run);
    const D = gaitDuty(v, run);
    const lead = gaitLead(D, run);
    const sn = Math.sin(yaw);
    const cs = Math.cos(yaw);
    const track = trackOf(kH, fem, old, rec[o + R_BUILD], run);
    const wide = trackStand(kH, fem, seed);
    const L = i * 2;
    if (fresh) {
      // the feet where the steady gait of this moment has them
      const walking = v >= V_STAND;
      const push = gaitPush(v, run);
      for (let f = 0; f < 2; f++) {
        const side = f ? 1 : -1;
        const j = L + f;
        const q = fract(phase + 0.5 * f);
        const fwd = walking ? S * (lead - q) : side * -0.018 * kH;
        const lat = side * (walking ? track : wide);
        this.px[j] = x - sn * fwd + cs * lat;
        this.pz[j] = z - cs * fwd - sn * lat;
        this.py[j] = y;
        this.pyaw[j] = yaw - side * toeOut(seed, walking ? 0 : 1);
        this.w[j] = PLANTED;
        this.kind[j] = 0;
        this.pitch[j] = 0;
        if (walking && q >= D) this._lift(j, D, -push, fk, 1);
      }
      this.amp[i] = walking ? 1 : 0;
      this.rest[i] = 0;
      this.stood[i] = walking ? 0 : 1;
      this.ready[i] = 1;
    }
    const airL = this.w[L] >= 0;
    const airR = this.w[L + 1] >= 0;
    const gaitAir = (airL && this.kind[L] === 1) || (airR && this.kind[L + 1] === 1);
    let standing = v < V_STAND && !gaitAir;
    if (!standing && this.stood[i]) {
      if (airL || airR) standing = true; // (a step on the spot is finished first)
      else {
        // out of standing: the foot that is further behind on the way goes first, and soon
        const bl = (this.px[L] - x) * vx + (this.pz[L] - z) * vz;
        const br = (this.px[L + 1] - x) * vx + (this.pz[L + 1] - z) * vz;
        const first = Math.abs(bl - br) < 0.02 * v ? (fract(seed * 91.7) < 0.5 ? 0 : 1) : bl < br ? 0 : 1;
        phase = fract(D - 0.02 - 0.5 * first);
        this.stood[i] = 0;
      }
    }
    if (standing) this.stood[i] = 1;
    // how much of a walk the feet show
    this.amp[i] += clamp((standing ? 0 : 1) - this.amp[i], -dt * 5, dt * 4);
    const amp = this.amp[i];
    const strike = gaitStrike(v, run) * amp;
    const push = gaitPush(v, run) * amp;
    const lift = gaitLift(v, run);
    const kick = gaitKick(v, run) * amp;
    let rate = 0;
    if (!standing) {
      rate = v / Math.max(S, 0.05);
      // nobody stops with a leg in the air, and no leg hangs there: the step is finished at a walker's pace
      if (gaitAir) rate = Math.max(rate, (1 - D) / (v < 0.3 ? 0.45 : 0.7));
    }
    const p1 = phase + rate * dt;
    let need = -1;
    let needBy = 1;
    for (let f = 0; f < 2; f++) {
      const side = f ? 1 : -1;
      const j = L + f;
      const qb = fract(p1 + 0.5 * f);
      if (this.w[j] === PLANTED) {
        // how far through its stance the foot is: by the gait, or further, when the body has left it further behind than a steady walk would
        // (it slowed, it turned): the heel rises as the leg needs it, and the foot leaves early
        let qe = qb;
        if (!standing) {
          const bx = this.px[j] - x;
          const bz = this.pz[j] - z;
          if (bx * vx + bz * vz < 0) qe = Math.max(qe, lead + Math.sqrt(bx * bx + bz * bz) / Math.max(S, 0.3));
        }
        if (!standing && (qb >= D || qe >= D + 0.06) && (this.w[L + 1 - f] === PLANTED || run > 0.5)) this._lift(j, qb, gaitStance(Math.min(qe / D, 1), strike, push), fk, 1);
        else {
          let pitch = standing ? this.pitch[j] * Math.max(0, 1 - dt * 9) : gaitStance(Math.min(qe / D, 1), strike, push);
          if (pitch < 1e-4 && pitch > -1e-4) pitch = 0;
          // (the body has turned far over a foot that stands: the foot turns on its ball)
          const twist = wrap(this.pyaw[j] - yaw);
          if (twist > TWIST || twist < -TWIST) {
            const to = yaw + (twist > 0 ? TWIST : -TWIST);
            const ball = FOOT.ball * fk;
            this.px[j] += ball * (Math.sin(to) - Math.sin(this.pyaw[j]));
            this.pz[j] += ball * (Math.cos(to) - Math.cos(this.pyaw[j]));
            this.pyaw[j] = to;
          }
          this._stand(j, pitch, fk);
          if (standing) {
            // is this foot still where one who stands has it?
            const fwd = side * -0.018 * kH;
            const lat = side * wide;
            const ox = this.px[j] - (x - sn * fwd + cs * lat);
            const oz = this.pz[j] - (z - cs * fwd - sn * lat);
            const by = Math.max(Math.sqrt(ox * ox + oz * oz) / STAND_OFF, Math.abs(wrap(this.pyaw[j] - (yaw - side * toeOut(seed, 1)))) / STAND_TURN);
            if (by > needBy) {
              need = f;
              needBy = by;
            }
          }
          continue;
        }
      }
      const gaitStep = this.kind[j] === 1;
      let w;
      if (gaitStep) {
        const q0 = this.q0[j];
        w = qb < q0 - 1e-6 ? 1 : (qb - q0) / Math.max(1 - q0, 1e-3);
        if (w < this.w[j]) w = this.w[j];
      } else w = this.w[j] + dt / STAND_STEP;
      if (w > 1) w = 1;
      // where it comes down: under the body as it will be then, the stride's lead before the hips
      if (!this.froze[j]) {
        const tr = gaitStep ? ((1 - w) * (1 - this.q0[j])) / Math.max(rate, 0.2) : (1 - w) * STAND_STEP;
        const walking = gaitStep && v >= V_STAND;
        const fwd = walking ? S * lead * amp : side * -0.018 * kH;
        const lat = side * (walking ? mix(wide, track, amp) : wide);
        // (along the way the body goes, when it goes: a step aside lands where the body will be)
        let fxd = -sn;
        let fzd = -cs;
        if (walking && v > 0.3) {
          const m = Math.min(1, (v - 0.3) / 0.3);
          fxd += (vx / v - fxd) * m;
          fzd += (vz / v - fzd) * m;
          const n = Math.sqrt(fxd * fxd + fzd * fzd) || 1;
          fxd /= n;
          fzd /= n;
        }
        // (and turned as the body will be turned)
        const turn = clamp(this.wy[i] * tr, -0.9, 0.9);
        if (turn !== 0) {
          const ct = Math.cos(turn);
          const st = Math.sin(turn);
          const rx = fxd * ct + fzd * st;
          fzd = fzd * ct - fxd * st;
          fxd = rx;
        }
        this.tx[j] = x + vx * tr + fxd * fwd - fzd * lat;
        this.tz[j] = z + vz * tr + fzd * fwd + fxd * lat;
        this.tyaw[j] = yaw + turn - side * toeOut(seed, walking ? 0 : 1);
        if (w >= 0.78) {
          this.froze[j] = 1;
          const yEst = y + this.vy[i] * tr + (v > 0.2 ? (this.vy[i] / v) * fwd : 0);
          this.ty[j] = this.groundAt ? this.groundAt(this.tx[j], this.tz[j], yEst) : yEst;
        } else this.ty[j] = y + this.vy[i] * tr + (v > 0.2 ? (this.vy[i] / v) * fwd : 0);
      }
      if (w >= 1) {
        this.px[j] = this.tx[j];
        this.pz[j] = this.tz[j];
        this.py[j] = this.ty[j];
        this.pyaw[j] = this.tyaw[j];
        this.w[j] = PLANTED;
        this.kind[j] = 0;
        this._stand(j, gaitStep && !standing ? gaitStance(0, strike, push) : 0, fk);
        if (!gaitStep) this.rest[i] = STAND_REST;
        continue;
      }
      this.w[j] = w;
      const land = gaitStep ? strike : 0;
      const pitch = gaitStep ? gaitSwingPitch(w, this.pitch0[j], land) : this.pitch0[j] * (1 - w) - 0.1 * Math.sin(Math.PI * w);
      const g = gaitGo(w);
      // from the ankle as it left to the ankle as it lands
      const r0 = fk * gaitRock(this.pitch0[j]);
      const r1 = fk * gaitRock(land);
      const x0 = this.sx[j] - Math.sin(this.syaw[j]) * r0;
      const z0 = this.sz[j] - Math.cos(this.syaw[j]) * r0;
      this.ax[j] = x0 + (this.tx[j] - Math.sin(this.tyaw[j]) * r1 - x0) * g;
      this.az[j] = z0 + (this.tz[j] - Math.cos(this.tyaw[j]) * r1 - z0) * g;
      this.ay[j] = this.sy[j] + (this.ty[j] - this.sy[j]) * g + fk * gaitSwingH(w, this.h0[j], gaitLow(land, 0), gaitStep ? lift : 0.035, gaitStep ? kick : 0.012);
      this.pitch[j] = pitch;
      this.yawNow[j] = this.syaw[j] + wrap(this.tyaw[j] - this.syaw[j]) * smoothstep(0, 1, w);
      this.on[j] = 0;
    }
    // a step on the spot, one foot at a time
    if (standing) {
      if (this.rest[i] > 0) this.rest[i] -= dt;
      else if (need >= 0 && this.w[L] === PLANTED && this.w[L + 1] === PLANTED) this._lift(L + need, 0, this.pitch[L + need], fk, 2);
    }
    return p1 - Math.floor(p1);
  }

  /** Foot `j` leaves the ground at its phase `q` with the pitch it has. */
  _lift(j, q, pitch, fk, kind) {
    this.sx[j] = this.tx[j] = this.px[j];
    this.sz[j] = this.tz[j] = this.pz[j];
    this.sy[j] = this.ty[j] = this.py[j];
    this.syaw[j] = this.tyaw[j] = this.pyaw[j];
    this.q0[j] = q;
    this.pitch0[j] = pitch;
    this.h0[j] = gaitLow(pitch, gaitToes(pitch));
    this.w[j] = 0;
    this.kind[j] = kind;
    this.froze[j] = 0;
    const r = fk * gaitRock(pitch);
    this.ax[j] = this.px[j] - Math.sin(this.pyaw[j]) * r;
    this.az[j] = this.pz[j] - Math.cos(this.pyaw[j]) * r;
    this.ay[j] = this.py[j] + fk * this.h0[j];
    this.pitch[j] = pitch;
    this.yawNow[j] = this.pyaw[j];
    this.on[j] = 0;
  }

  /** Foot `j` stands where it was put, rolled to `pitch`. */
  _stand(j, pitch, fk) {
    const r = fk * gaitRock(pitch);
    this.ax[j] = this.px[j] - Math.sin(this.pyaw[j]) * r;
    this.az[j] = this.pz[j] - Math.cos(this.pyaw[j]) * r;
    this.ay[j] = this.py[j] + fk * gaitLow(pitch, gaitToes(pitch));
    this.pitch[j] = pitch;
    this.yawNow[j] = this.pyaw[j];
    this.on[j] = 1;
  }

  /**
   * The feet of person `i` into the record at `out[p..]`, for a body drawn at (x, y, z) turned `yaw`.
   * @param {Float32Array} out @param {number} p offset of the record
   */
  write(i, out, p, x, y, z, yaw) {
    if (this.ready[i] !== 1) {
      out[p + FEET] = out[p + FEET + 1] = out[p + FEET + 2] = out[p + FEET + 3] = 0;
      return;
    }
    const sn = Math.sin(yaw);
    const cs = Math.cos(yaw);
    const fk = footScale(out[p + R_H], out[p + R_FEM], out[p + R_CHILD]);
    for (let f = 0; f < 2; f++) {
      const j = i * 2 + f;
      let dx = this.ax[j] - x;
      let dz = this.az[j] - z;
      let ay = this.ay[j];
      if (this.on[j]) {
        // (a foot that stands: the ankle for the pitch as the record keeps it, so that its point of support does not creep)
        const pq = pitchQ(this.pitch[j]);
        const r = fk * gaitRock(pq);
        dx = this.px[j] - Math.sin(this.pyaw[j]) * r - x;
        dz = this.pz[j] - Math.cos(this.pyaw[j]) * r - z;
        ay = this.py[j] + fk * gaitLow(pq, gaitToes(pq));
      }
      packFoot(out, p + FEET + 2 * f, -(dx * sn + dz * cs), ay - y - fk * FOOT.ankle, dx * cs - dz * sn, wrap(this.yawNow[j] - yaw), this.pitch[j], this.on[j]);
    }
  }
}

/* ------------------------------------------------------------------- the twin of the shader's lower body */

/** The twin of render.js `pedIK`: thigh angle from straight down (forward positive) and knee flexion into `o.th`, `o.kn`. */
export function legIK(f, dy, Lt, Ls, o) {
  const d = clamp(Math.hypot(f, dy), 0.05, (Lt + Ls) * 0.9995);
  const al = Math.atan2(f, dy);
  o.th = al + Math.acos(clamp((Lt * Lt + d * d - Ls * Ls) / (2 * Lt * d), -1, 1));
  o.kn = Math.PI - Math.acos(clamp((Lt * Lt + Ls * Ls - d * d) / (2 * Lt * Ls), -1, 1));
  return o;
}

/**
 * The measures of a body as render.js `pedPose` has them.
 * @param {{H: number, build: number, fem: number, child: number, old: number, seed: number}} P
 */
export function bodyOf(P) {
  const kH = P.H / 1.75;
  const grown = 1 - P.child;
  const ankle = FOOT.ankle * kH;
  const hipY0 = P.H * (mix(0.5229, 0.47, P.child) + 0.02 * (fract(P.seed * 37.1) - 0.5) * grown);
  const legS = (hipY0 - ankle) / 0.84;
  const wid = kH * (1 - 0.12 * P.child);
  return {
    kH,
    ankle,
    legS,
    Lt: 0.415 * legS,
    Ls: 0.425 * legS,
    hipX: 0.088 * wid * (1 + 0.12 * (fract(P.seed * 31.3) - 0.5) * grown) * mix(1, 1.12, P.fem),
    fk: footScale(P.H, P.fem, P.child),
  };
}

const IK = { th: 0, kn: 0 };
/**
 * From the pelvis and the two feet to the joints, as the shader does it: `c` = { body (of `bodyOf`), sway, hipY, pelYaw, pelRoll, feet: twelve numbers
 * (per foot: forward of the body, the ankle above its standing height, pitch, weight, to the right of the body, yaw), bend: [left, right] of the toes }.
 * Fills `o`: th, kn, hip, knee, ankle ([x up-y z] per leg, body frame: x right, z back), heel, ball, tip (points of the sole), tibia and dorsi (radians).
 */
export function legChain(c, o) {
  const b = c.body;
  const cy = Math.cos(c.pelYaw);
  const sy = Math.sin(c.pelYaw);
  const cr = Math.cos(c.pelRoll);
  const sr = Math.sin(c.pelRoll);
  const hx = b.hipX * cr * cy;
  const hy = b.hipX * sr;
  const hz = -b.hipX * cr * sy;
  for (let f = 0; f < 2; f++) {
    const side = f ? 1 : -1;
    const k = f * 6;
    const lat = c.feet[k + 4] - (c.sway + side * hx);
    const up = c.hipY - b.ankle - c.feet[k + 1] + side * hy;
    const fx = c.feet[k] + side * hz;
    legIK(fx, Math.hypot(lat, up), b.Lt, b.Ls, IK);
    const a = Math.atan2(lat, Math.max(up, 0.1));
    const ca = Math.cos(a);
    const sa = Math.sin(a);
    const hipP = [c.sway + side * hx, c.hipY + side * hy, side * hz];
    const kneeP = [hipP[0] + b.Lt * Math.cos(IK.th) * sa, hipP[1] - b.Lt * Math.cos(IK.th) * ca, hipP[2] - b.Lt * Math.sin(IK.th)];
    const sh = IK.th - IK.kn;
    const an = [kneeP[0] + b.Ls * Math.cos(sh) * sa, kneeP[1] - b.Ls * Math.cos(sh) * ca, kneeP[2] - b.Ls * Math.sin(sh)];
    const pitch = c.feet[k + 2];
    const yaw = c.feet[k + 5];
    const cp = Math.cos(pitch);
    const sp = Math.sin(pitch);
    const cw = Math.cos(yaw);
    const sw = Math.sin(yaw);
    // a point of the foot (0, y, z), pitched about the ankle and turned
    const at = (y, z) => {
      const y1 = cp * y - sp * z;
      const z1 = sp * y + cp * z;
      return [an[0] + sw * z1, an[1] + y1, an[2] + cw * z1];
    };
    const bend = c.bend[f];
    const cb = Math.cos(bend);
    const sb = Math.sin(bend);
    const L = (o.leg[f] ||= {});
    L.th = IK.th;
    L.kn = IK.kn;
    L.hip = hipP;
    L.knee = kneeP;
    L.ankle = an;
    L.heel = at(-FOOT.ankle * b.fk, FOOT.heel * b.fk);
    L.ball = at(-FOOT.ankle * b.fk, -FOOT.ball * b.fk);
    L.tip = at((-FOOT.joint + (cb * -TOE_UP - sb * -FOOT.toes)) * b.fk, (-FOOT.ball + (sb * -TOE_UP + cb * -FOOT.toes)) * b.fk);
    L.tibia = IK.kn - IK.th;
    L.dorsi = IK.kn - IK.th + pitch;
    L.pitch = pitch;
    L.on = c.feet[k + 3];
  }
  return o;
}

const UNP = new Float64Array(6);
/**
 * The twin of the walking part of render.js `pedPose` (kept by hand, line for line; the functions it calls are the tested twins): the pelvis and the
 * feet of a person at gait phase `ph`, speed `spd`, time `t`.
 * @param {Float32Array|null} rec a record whose `FEET` hold planned feet (at `p`), or null: the walk as a function of the phase
 * @param {boolean} near the levels near the camera (the full foot); else the simpler walk of the far levels
 * @param {number} k2 the stride factor of the weather (the shader's `uPedStep`)
 * @returns `o`: { body, S, D, sway, hipY, pelYaw, pelRoll, feet, bend, leg: [left, right] of `legChain`, arm: [left, right] shoulder flexion }
 */
export function pose(P, ph, spd, t, rec, p, near, k2, o) {
  const b = (o.body = bodyOf(P));
  const { kH, ankle, legS, Lt, Ls, fk } = b;
  const { fem, old, seed, child } = P;
  const walk = smoothstep(0.04, 0.5, spd);
  const run = runOf(spd);
  const S = gaitStride(P.H, spd, strideK(seed, old, child) * k2, run);
  const D = gaitDuty(spd, run);
  const lead = gaitLead(D, run);
  const feet = (o.feet ||= new Float64Array(12));
  const bend = (o.bend ||= [0, 0]);
  const idle = 1 - walk;
  const shift = gaitShift(t + seed * 61, seed);
  const track = mix(trackStand(kH, fem, seed), trackOf(kH, fem, old, P.build, run), walk);
  const plan = near && rec && rec[p + FEET] > 0.5;
  for (let f = 0; f < 2; f++) {
    const side = f ? 1 : -1;
    const k = f * 6;
    const q = fract(ph + 0.5 * f);
    const stand = side * -(0.0175 + 0.02 * shift) * kH + 0.0025 * kH;
    if (plan) {
      unpackFoot(rec[p + FEET + 2 * f], rec[p + FEET + 2 * f + 1], UNP);
      for (let j = 0; j < 6; j++) feet[k + j] = UNP[j];
    } else if (near) {
      const strike = gaitStrike(spd, run) * walk;
      const push = gaitPush(spd, run) * walk;
      const pitch = gaitFootPitch(q, D, strike, push);
      const rock = fk * gaitFootRock(q, D, pitch, gaitRock(-push), gaitRock(strike));
      const out = -side * toeOut(seed, idle);
      feet[k] = mix(stand, gaitFootBase(q, S, D, lead), walk) + rock;
      feet[k + 1] = fk * (gaitFootH(q, D, pitch, gaitLow(-push, gaitToes(-push)), gaitLow(strike, 0), gaitLift(spd, run), gaitKick(spd, run) * walk) - FOOT.ankle);
      feet[k + 2] = pitch;
      feet[k + 3] = q < D ? 1 : 0;
      feet[k + 4] = side * track - out * rock;
      feet[k + 5] = out;
    } else {
      const lift = mix(0.012 + 0.03 * spd, 0.26, run) * legS;
      const push = gaitPush(spd, run);
      const toe = 0.15 * kH;
      let fx;
      let y;
      let pitch;
      if (q < D) {
        const u = q / D;
        const rise = smoothstep(0.5, 1, u);
        const ang = push * rise * rise;
        fx = S * (lead - q) + toe * (1 - Math.cos(ang));
        y = toe * Math.sin(ang);
        pitch = 0.3 * (1 - smoothstep(0, 0.18, u)) - ang;
      } else {
        const w = (q - D) / (1 - D);
        const f0 = S * (lead - D) + toe * (1 - Math.cos(push));
        fx = mix(f0, S * lead, w * w * (3 - 2 * w));
        y = toe * Math.sin(push) * (1 - w) * (1 - w) + lift * Math.sin(Math.PI * Math.pow(w, 0.7));
        pitch = mix(-push, 0.3, smoothstep(0, 0.75, w));
      }
      feet[k] = mix(stand, fx, walk);
      feet[k + 1] = y * walk;
      feet[k + 2] = pitch * walk;
      feet[k + 3] = q < D ? 1 : 0;
      feet[k + 4] = side * track;
      feet[k + 5] = -side * toeOut(seed, idle);
    }
    bend[f] = gaitToes(feet[k + 2]);
  }
  const wp = TAU * ph;
  const sway = -walk * (1 - run) * gaitSwayA(spd) * kH * (1 + 0.3 * fem) * Math.sin(wp - 0.31) + idle * 0.04 * shift * kH;
  const pelYaw = -walk * gaitTurnA(spd, run) * Math.cos(wp) + idle * 0.1 * (fract(seed * 13.9) - 0.5);
  const pelRoll = -walk * (1 - run) * gaitListA(spd) * (1 + 0.5 * fem) * Math.sin(wp - 0.25) + idle * 0.06 * shift;
  const cr = Math.cos(pelRoll);
  const hx = b.hipX * cr * Math.cos(pelYaw);
  const hy = b.hipX * Math.sin(pelRoll);
  const hz = -b.hipX * cr * Math.sin(pelYaw);
  const reach = (Lt + Ls) * 0.9985;
  // (the hip of the leg that carries stays up, the other side sinks: the middle of the pelvis is lower by that)
  const hipTop = ankle + (Lt + Ls) * mix(0.9965, 0.9976, walk) - idle * 0.004 * Math.abs(shift) * kH - walk * (1 - run) * gaitListA(spd) * (1 + 0.5 * fem) * b.hipX;
  const strike0 = gaitStrike(spd, run) * walk;
  const bobA = near || plan ? mix(gaitDepth(hipTop - ankle, reach, (S * lead - b.hipX * gaitTurnA(spd, run)) * walk - 0.075 * fk * strike0, b.hipX - track, 0.05 * fk * strike0) + 0.0015 * kH * walk, 0.085 * kH, run) : gaitBobA(spd, run) * kH * walk;
  let hipY = hipTop - gaitBob(ph, bobA, gaitTop(D, run));
  o.top = hipTop;
  o.limit = 9;
  for (let f = 0; f < 2; f++) {
    const side = f ? 1 : -1;
    const k = f * 6;
    const lat = feet[k + 4] - (sway + side * hx);
    const fx = feet[k] + side * hz;
    const lim = ankle + feet[k + 1] - side * hy + Math.sqrt(Math.max(reach * reach - lat * lat - fx * fx, 0));
    o.limit = Math.min(o.limit, lim);
    // (the far levels do without: their leg is bent to wherever the foot is, and stretched where it does not reach)
    if (near || plan) hipY = Math.min(hipY, lim);
  }
  hipY = Math.max(hipY, hipTop - 0.14 * legS);
  o.S = S;
  o.D = D;
  o.sway = sway;
  o.hipY = hipY;
  o.pelYaw = pelYaw;
  o.pelRoll = pelRoll;
  o.leg ||= [];
  legChain(o, o);
  // the swing of the arms (the upper arm from the shoulder, forward positive)
  const gArm = 0.7 + 0.6 * fract(seed * 7.13);
  const gLag = 0.35 * (fract(seed * 31.7) - 0.5);
  o.arm ||= [0, 0];
  for (let f = 0; f < 2; f++) {
    const side = f ? 1 : -1;
    const swa = TAU * fract(ph + (f ? 0 : 0.5));
    const amp = walk * mix((0.14 + 0.12 * Math.min(spd, 2)) * gArm * (1 + side * 0.5 * (fract(seed * 41.3) - 0.5)), 0.55, run);
    o.arm[f] = amp * (Math.cos(swa + 0.22 * Math.sin(swa) + gLag) - 0.4 * (1 - run)) + 0.01;
  }
  return o;
}
