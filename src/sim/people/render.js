/**
 * Drawing the people: one draw call per level of detail however many there are, plus umbrellas and soft
 * contact shadows.
 *
 * - four instanced figure meshes (levels 0 and 1 near.js, 2 and 3 model.js) sharing one vertex shader: it builds the
 *   skeleton of every instance from its body (height, build, sex, age), poses it (walking, running,
 *   standing with weight shifts and a turning head, sitting; arm poses for phones, umbrellas, bags, flags)
 *   and moves each vertex with its bone; colours come from sixteen per-instance slots. Every person walks
 *   a little differently (stride, arm swing and its lag, posture, toe-out, hip sway: from the seed); the
 *   shoulders turn against the hips, the head stays level and the shoe bends at the ball of the foot;
 * - the two near levels are one net for everybody: the head and the hair take their corners from a row of a table
 *   (shapes.js, `uPedShape`: one fetch a corner), cloth over an elbow, a knee, a hip or a shoulder follows both bones,
 *   and lies as close or as loose as the garment has it;
 * - what geometry would waste triangles on is painted in the fragment shader (paint.js) from the place on the master
 *   head and along the garment: eyes, brows, lips, stubble, blushes, strands of hair; the cut of the clothes (outfit.js:
 *   plackets, zips, pockets, seams, ribbing, prints, checks, denim), and their folds from one sheet (cloth.js,
 *   `uPedCloth`: the only texture read these levels add). The near levels are drawn once both tables have come from
 *   the worker (`setTables`), a second or so after the start;
 * - one instanced umbrella (only the people holding one pay for it);
 * - one instanced soft shadow disc under every figure (a decal), which grounds the crowd at any distance.
 *
 * The simulation writes `STRIDE` floats per figure (look.js `LAYOUT`) into the arrays of `lods[i]` and calls
 * `commit()`. Lit materials (Lambert) extended through core/shader.js: fog, received shadows and tone mapping
 * apply; the close level casts shadows into the sun's cascades when `castShadows` is on.
 */
import {
  ClampToEdgeWrapping,
  DataTexture,
  FloatType,
  LinearFilter,
  LinearMipmapLinearFilter,
  NearestFilter,
  RepeatWrapping,
  DynamicDrawUsage,
  InstancedBufferGeometry,
  InstancedInterleavedBuffer,
  InterleavedBufferAttribute,
  BufferAttribute,
  Mesh,
  MeshLambertMaterial,
  MeshBasicMaterial,
  MeshDepthMaterial,
  RGBADepthPacking,
  DoubleSide,
} from 'three';
import { extendMaterial } from '../../core/shader.js';
import { DecalLevel, makeDecalMaterial, setupDecalMesh } from '../../core/decal.js';
import { nearShadowsOnly } from '../../render/sky/cascades.js';
import { buildFigure, buildUmbrella, BONE, REGION, FEAT, SKEL } from './model.js';
import { buildPerson, FINGERS } from './near.js';
import { SIZE_COL, LINE_COL, CAP } from './shapes.js';
import { CUT, LEGS, MARK, QUILTED } from './outfit.js';
import { PERSON_FRAG_HEADER, PERSON_PAINT, PERSON_GLOSS } from './paint.js';
import { STRIDE, UMB_STRIDE } from './look.js';
import { BIKE, SCOOTER, ACT, DOVE_HOLD, PUSH_X, DOVE_UP } from './rig.js';

/**
 * What goes from the vertex to the fragment shader, packed: colour and place with the two coordinates along the cloth; flat: bone, region, bulk + 4 *
 * quilted, seed | skin, cut | hair, pattern | mask, flags, long top + 2 * hips in the colour of the trousers, trousers + 8 * shoes | inner layer, open +
 * 2 * painted lips | female, old, child, how far the eyes are open. The far levels carry the first two and the tag.
 */
const VARYINGS = (near) => /* glsl */ `
varying vec4 vPedCu;
varying vec4 vPedLu;
flat varying vec4 vPedTag;
flat varying vec4 vPedSk;
#define vPedCol vPedCu.xyz
#define vPedLoc vPedLu.xyz
#define vPedUv vec2(vPedCu.w, vPedLu.w)
#define vPedSkin vPedSk.xyz
${near ? `flat varying vec4 vPedHa;
flat varying vec4 vPedMF;
flat varying vec4 vPedIn;
flat varying vec4 vPedBody;
#define vPedHair vPedHa.xyz
#define vPedInner vPedIn.xyz` : ''}
`;

/** GLSL shared by the figure materials (colour, depth). */
const FIGURE_VERT_HEADER = /* glsl */ `
attribute vec4 aInfo;
attribute vec4 iA;
attribute vec4 iB;
attribute vec4 iC;
attribute vec4 iD;
attribute vec4 iE;
attribute vec4 iF0;
attribute vec4 iF1;
attribute vec4 iF2;
attribute vec4 iF3;
attribute vec4 iG;
uniform float uTime;

mat3 pedRx(float a) { float c = cos(a); float s = sin(a); return mat3(1.0, 0.0, 0.0, 0.0, c, s, 0.0, -s, c); }
mat3 pedRy(float a) { float c = cos(a); float s = sin(a); return mat3(c, 0.0, -s, 0.0, 1.0, 0.0, s, 0.0, c); }
mat3 pedRz(float a) { float c = cos(a); float s = sin(a); return mat3(c, s, 0.0, -s, c, 0.0, 0.0, 0.0, 1.0); }

vec3 pedUnpack(float f) {
  float v = round(f); // exact integers up to 2^24: no +0.5 (it rounds to even above 2^23)
  float r = floor(v / 65536.0);
  float g = floor((v - r * 65536.0) / 256.0);
  float b = v - r * 65536.0 - g * 256.0;
  vec3 c = vec3(r, g, b) / 255.0;
  return mix(c / 12.92, pow((c + 0.055) / 1.055, vec3(2.4)), step(0.04045, c));
}

float pedSlot(int i) {
  int q = i / 4;
  int k = i - q * 4;
  vec4 v = q == 0 ? iF0 : q == 1 ? iF1 : q == 2 ? iF2 : iF3;
  return k == 0 ? v.x : k == 1 ? v.y : k == 2 ? v.z : v.w;
}

// Two-bone leg in the plane of walking: hip above the ankle by dy, ankle f metres in front of the hip.
// th: thigh angle from straight down (forward positive), kn: knee flexion (>= 0).
void pedIK(float f, float dy, float Lt, float Ls, out float th, out float kn) {
  float d = clamp(length(vec2(f, dy)), 0.05, (Lt + Ls) * 0.9995);
  float al = atan(f, dy);
  float cb = clamp((Lt * Lt + d * d - Ls * Ls) / (2.0 * Lt * d), -1.0, 1.0);
  float ck = clamp((Lt * Lt + Ls * Ls - d * d) / (2.0 * Lt * Ls), -1.0, 1.0);
  th = al + acos(cb);
  kn = 3.14159265 - acos(ck);
}

// Where the ankle of a leg is at phase p (0 = heel strike): x forward of the hip, y above its standing height;
// z: the pitch of the foot (toe up positive); w: 1 while the foot carries weight.
// push: the angle at which the foot leaves the ground (a stroller hardly rolls off his toes)
vec4 pedFootPath(float p, float S, float D, float lift, float toe, float push) {
  float reach = S * D;
  if (p < D) {
    float u = p / D;
    float heel = 1.0 - smoothstep(0.0, 0.18, u);
    float rise = smoothstep(0.5, 1.0, u);
    float ang = push * rise * rise;
    float f = reach * (0.44 - u) + toe * (1.0 - cos(ang));
    float y = toe * sin(ang);
    return vec4(f, y, 0.3 * heel - ang, 1.0);
  }
  float w = (p - D) / (1.0 - D);
  float e = w * w * (3.0 - 2.0 * w);
  float f0 = reach * (0.44 - 1.0) + toe * (1.0 - cos(push));
  float f1 = reach * 0.44;
  float f = mix(f0, f1, e);
  float y = toe * sin(push) * (1.0 - w) * (1.0 - w) + lift * sin(3.14159265 * pow(w, 0.7));
  float pitch = mix(-push, 0.3, smoothstep(0.0, 0.75, w));
  return vec4(f, y, pitch, 0.0);
}

// Arm pose for a code: x shoulder flexion, y elbow flexion, z abduction (outwards positive), w wrist.
// sw: the walking swing of this arm (-1 back .. 1 forward), amp: its amplitude, t: time.
// swl: the swing a moment earlier (the forearm lags the upper arm), eb: this person's resting elbow bend.
vec4 pedArm(int code, float sw, float swl, float amp, float run, float t, float bulk, float eb) {
  float abd0 = 0.028 + 0.075 * bulk;
  vec4 swing = vec4(amp * sw + 0.01, eb + amp * (0.3 + 1.25 * max(0.0, swl) * max(0.0, swl) + 0.25 * swl) + run * 1.25, abd0 + 0.05 * amp * max(0.0, -sw), 0.1 - 0.35 * amp * (sw - swl));
  if (code == 1) return vec4(0.15, 2.1, 0.05, 0.25);             // phone in front of the chest
  if (code == 2) return vec4(1.39, 2.62, 0.19, -0.15);           // phone at the ear (solved for the ear of the close head)
  if (code == 3) return vec4(0.55, 1.05, -0.06, 0.0);            // umbrella
  if (code == 4) return vec4(0.06, 0.32, 0.2 + 0.08 * bulk, 0.0); // hands in pockets
  if (code == 5) return vec4(0.35 * amp * sw, 0.06, 0.14 + 0.08 * bulk, 0.0); // a heavy bag
  if (code == 6) return vec4(0.12 + 0.3 * amp * sw, 0.22, 0.33, 0.1); // holding hands
  if (code == 7) return vec4(2.8, 0.25, 0.18, 0.0);              // raised (a guide's flag)
  if (code == 8) return vec4(1.05, 1.7, 0.45, 0.15);            // taking a photograph: the phone 1.53 m up, both hands
  if (code == 9) return vec4(0.35 + 0.25 * bulk, 2.75, 0.1, 0.0); // arms crossed over the chest (and the coat)
  if (code == 10) return vec4(-0.42, 0.75, 0.12, 0.0);           // hands behind the back
  if (code == 11) return vec4(0.5 + 0.22 * sin(t * 2.4), 0.45, -0.22, 0.0); // sweeping
  if (code == 12) return vec4(0.1, 2.0, 0.1, 0.0);               // a cup
  if (code == 13) return vec4(0.03, 0.14, abd0, 0.05);           // hanging, at rest
  if (code == 14) return vec4(0.6 + 0.08 * sin(t * 3.0), 1.1, 0.1, 0.0); // gesturing
  return swing;
}

// How far the forearm turns in towards the body, out of the plane of the upper arm (radians, negative = in):
// crossed arms, a phone before the chest or the face, a cup, the hand at the ear
float pedFin(int code) {
  if (code == 1) return -0.85;
  if (code == 2) return -0.025;
  if (code == 8) return -1.25;
  if (code == 9) return -1.4;
  if (code == 12) return -0.6;
  if (code == 0) return -0.13;
  return 0.0;
}

// How far a hand is closed (x: 0 flat .. 1 a fist) and how much of that is a hook (y: the knuckles straight and the fingers bent, as round the handle of
// a bag): by what the arm does. bag: a bag hangs from this hand; q: this person's own share (0..1).
vec2 pedGrip(int code, bool bag, float q) {
  if (code == 3 || code == 7 || code == 11) return vec2(1.0, 0.0);  // an umbrella, a flag, a broom
  if (code == 12) return vec2(0.46, 0.0);                           // round a paper cup
  if (code == 1 || code == 2 || code == 8) return vec2(0.03, 0.0);  // flat behind the phone
  if (code == 5 || (bag && (code == 0 || code == 13))) return vec2(0.92, 1.0); // the handle of a bag
  if (code == 6) return vec2(0.5, 0.3);                             // another hand
  if (code == 14) return vec2(0.12, 0.0);                           // speaking with the hands
  if (code == 15) return vec2(0.55, 0.0);                           // a bow, a rod, a lead
  if (code == 9 || code == 10) return vec2(0.4, 0.0);
  return vec2(0.2 + 0.22 * q, 0.2);                                 // hanging: loosely bent, everyone a little differently
}

// The sitting weight carried by iB.z, which also carries the low seats, the riders and the acts (rig.js ACT)
float pedSitOf(float zs) {
  if (zs <= 2.5) return min(zs, 1.0);
  return zs >= 6.5 ? min(fract(zs + 0.001) * 1.03, 1.0) : 0.0;
}

// Where the wrist of an acting hand is: metres at a height of 1.75, from the hips (x right, y up, z back)
vec3 pedActHand(int act, float side, float t) {
  if (act == ${ACT.GUITAR}) return side < 0.0 ? vec3(-0.37, 0.31, -0.14) : vec3(0.1, 0.12 + 0.035 * sin(t * 9.0), -0.21);
  if (act == ${ACT.VIOLIN}) {
    float b = sin(t * 3.1);
    return side < 0.0 ? vec3(-0.36, 0.47, -0.43) : vec3(0.09 + 0.083 * b, 0.47, -0.38 - 0.073 * b);
  }
  if (act == ${ACT.SAX}) return side < 0.0 ? vec3(-0.03, 0.34, -0.2) : vec3(0.05, 0.17, -0.24);
  if (act == ${ACT.FLUTE}) return side < 0.0 ? vec3(0.075, 0.6, -0.235) : vec3(0.345, 0.585 + 0.006 * step(0.3, sin(t * 6.0)), -0.235);
  if (act == ${ACT.BRASS}) return side < 0.0 ? vec3(-0.085, 0.525, -0.25) : vec3(0.095, 0.52 + 0.006 * step(0.4, sin(t * 7.0)), -0.255);
  if (act == ${ACT.ACCORDION}) return vec3(side < 0.0 ? -0.19 - 0.07 * (0.5 + 0.5 * sin(t * 1.7)) : 0.24, 0.26, -0.21);
  if (act == ${ACT.ROD}) return side < 0.0 ? vec3(-0.03, 0.19, -0.27) : vec3(0.12, 0.1, -0.3);
  if (act == ${ACT.PHONE_UP}) return vec3(side * 0.07 + 0.05, 0.84 + 0.02 * sin(t * 0.7), -0.25);
  if (act == ${ACT.LEAD}) return vec3(side * 0.25, 0.03, -0.16);
  // (the grips of a bicycle that is walked: rig.js ACT.PUSH)
  if (act == ${ACT.PUSH}) return vec3(${PUSH_X.toFixed(2)} + (side < 0.0 ? -${(BIKE.barHalf - 0.02).toFixed(3)} : ${(BIKE.barHalf - 0.06).toFixed(3)}), ${(BIKE.barY - 0.875).toFixed(3)}, ${(BIKE.barZ + 0.065).toFixed(3)});
  // (the reins gathered over the lap, giving with the horses' heads; the rim of a steering wheel)
  if (act == ${ACT.REINS}) return vec3(side * 0.07, 0.255 + 0.008 * sin(t * 2.3 + side), -0.3 - 0.012 * sin(t * 1.9));
  if (act == ${ACT.WHEEL}) return vec3(side * 0.175, 0.27 + 0.02 * side * sin(t * 0.6), -0.4);
  if (act == ${ACT.BOUQUET}) return vec3(side * 0.05, 0.2, -0.2);
  // (a dove let go: rig.js ACT.DOVE)
  if (act >= ${ACT.DOVE}) {
    float u = float(act - ${ACT.DOVE});
    vec3 q = mix(vec3(side * 0.23, -0.04, -0.06), vec3(side * 0.05, 0.2, -0.24), smoothstep(0.0, ${DOVE_HOLD.toFixed(1)}, u));
    return mix(q, vec3(side * 0.15, 0.86, -0.3), smoothstep(${DOVE_HOLD.toFixed(1)}, ${DOVE_UP.toFixed(1)}, u));
  }
  // (small circles that keep the burning balls turning, half a turn apart: gear.js FIRE_POI)
  if (act == ${ACT.FIRE}) {
    float w = t * 6.4 + (side > 0.0 ? 3.14159 : 0.0);
    return vec3(side * 0.37, 0.215 + 0.05 * cos(w), -0.27 - 0.05 * sin(w));
  }
  return vec3(side * 0.17, -0.02 + 0.09 * max(0.0, sin(t * 11.0 + side * 1.6)), -0.36);
}

// The pose of every bone; returns the frame of 'bone' (R, T in the body frame) and the scale of its geometry.
// skirtA (the skirt bone only): x its turn with the legs, y the length of the thigh and z the bend at the knee of a
// sitter (the tail lies on the thighs and falls over the knees)
void pedPose(int bone, vec3 p0, out mat3 R, out vec3 T, out vec3 sc, out vec3 skirtA) {
  float H = iC.x;
  float build = iC.y;
  float fem = iC.z;
  float child = iC.w;
  float old = iE.x;
  float seed = iE.y;
  float kH = H / 1.75;
  float headS = mix(pow(kH, 0.5), pow(kH, 0.3), child);
  float ankle = ${SKEL.ankle} * kH;
  // no two bodies alike: long and short legs, broad shoulders on narrow hips and the other way round, a straight back or a round one
  float grown = 1.0 - child;
  float shW = 1.0 + 0.12 * (fract(seed * 17.9) - 0.5) * grown;
  float hpW = 1.0 + 0.12 * (fract(seed * 31.3) - 0.5) * grown;
  float slouch = (0.1 * fract(seed * 41.7) * fract(seed * 41.7) - 0.02) * grown;
  float hipY0 = H * (mix(${(SKEL.hip / SKEL.height).toFixed(4)}, 0.47, child) + 0.02 * (fract(seed * 37.1) - 0.5) * grown);
  float legS = (hipY0 - ankle) / ${(SKEL.thigh + SKEL.shin).toFixed(3)};
  float Lt = ${SKEL.thigh} * legS;
  float Ls = ${SKEL.shin} * legS;
  float headLen = ${SKEL.head} * headS;
  float trunkS = (H - hipY0 - headLen) / ${(SKEL.waist + SKEL.torso).toFixed(3)};
  float wid = kH * (1.0 - 0.12 * child);
  float thin = min(build, 1.0);
  float hv = clamp((build - 1.0) / 0.35, 0.0, 1.0);
  float limb = kH * (1.0 - 0.1 * child) * mix(1.0, build, 0.5);
  float armS = kH * mix(1.0, 0.94, child);
  float bulk = iD.w;
  float t = uTime + seed * 61.0;

  float spd = iB.y;
  // iB.z: sitting 0..1, a low seat 1..2, then a whole-body pose or an act of the hands (rig.js ACT)
  float zs = iB.z;
  int act = zs > 2.5 ? int(floor(zs + 0.001)) : 0;
  float actF = zs > 2.5 ? fract(zs + 0.001) : 0.0;
  float low = (zs > 1.0 && zs <= 2.5) ? min(zs - 1.0, 1.0) : 0.0;
  float sitW = pedSitOf(zs);
  float bike = act == ${ACT.BIKE} ? 1.0 : 0.0;
  float scoot = act == ${ACT.SCOOTER} ? 1.0 : 0.0;
  float ride = bike + scoot;
  float put = ride * actF;
  float walk = smoothstep(0.04, 0.5, spd) * (1.0 - sitW) * (1.0 - ride);
  float run = smoothstep(2.3, 3.0, spd);
  float ph = iB.x;
  // how this person walks (look.js strideK keeps the simulation's gait phase in step with the stride)
  float gStride = 0.92 + 0.16 * fract(seed * 17.31);
  float gArm = 0.7 + 0.6 * fract(seed * 7.13);
  float gPost = (fract(seed * 3.71) - 0.5) * 0.07;
  float S = H * mix(0.48 + 0.25 * min(spd, 2.2), 0.55 + 0.25 * spd, run) * gStride;
  float D = mix(0.61, 0.4, run);
  // (the foot of a slow walker clears the ground by little: lifted as in a march, he crouches on his bent knees)
  float lift = mix(0.012 + 0.03 * spd, 0.26, run) * legS;
  float push = 0.78 * mix(0.35, 1.0, smoothstep(0.1, 1.2, spd));
  float toe = 0.13 * kH;

  vec4 fl = pedFootPath(fract(ph), S, D, lift, toe, push);
  vec4 fr = pedFootPath(fract(ph + 0.5), S, D, lift, toe, push);
  // standing: the weight moves slowly from foot to foot, one knee a little bent
  float shift = sin(t * 0.37) * 0.7 + sin(t * 0.13 + 1.7) * 0.3;
  vec4 sl = vec4(0.02 * kH + 0.02 * shift * kH, 0.0, 0.0, 1.0);
  vec4 sr = vec4(-0.015 * kH - 0.02 * shift * kH, 0.0, 0.0, 1.0);
  fl = mix(sl, fl, walk);
  fr = mix(sr, fr, walk);
  if (scoot > 0.5) {
    // on the deck: one foot before the other; stopped, the left one on the road
    fl = vec4(mix(0.15, 0.04, put) * kH, -${SCOOTER.deckY} * put, 0.0, 1.0);
    fr = vec4(-0.13 * kH, 0.0, 0.0, 1.0);
  }
  float L2 = (Lt + Ls) * (Lt + Ls) * 0.997;
  float hipTop = ankle + (Lt + Ls) * mix(0.993, 0.985, walk) - (1.0 - walk) * (0.006 + 0.006 * abs(shift)) * kH;
  float hipL = ankle + fl.y + sqrt(max(L2 - fl.x * fl.x, 0.0));
  float hipR = ankle + fr.y + sqrt(max(L2 - fr.x * fr.x, 0.0));
  float hipY = hipTop;
  if (fl.w > 0.5) hipY = min(hipY, hipL);
  if (fr.w > 0.5) hipY = min(hipY, hipR);
  hipY = max(hipY, hipTop - (0.045 + 0.06 * run) * legS);
  // running: the body is highest in flight
  hipY += run * 0.03 * legS * sin(6.2831853 * (ph - D * 0.5) * 2.0 + 1.57);

  // sitting
  float seat = 0.45 * mix(1.0, 0.85, child) + 0.06 * kH;
  // (a coachman's feet stand on a board before the box, a little higher and further out than from a chair)
  float sitTh = act == ${ACT.REINS} ? 1.56 : 1.48;
  float sitKn = act == ${ACT.REINS} ? 1.28 : 1.5;
  hipY = mix(hipY, seat, sitW);
  float pelZ = sitW * 0.02;
  // a low seat: the hips come down to it, the feet stay out in front and the knees go up
  float lowF = 0.0;
  if (low > 0.0) {
    hipY = 0.45 * (1.0 - low) * mix(1.0, 0.85, child) + 0.075 * kH;
    lowF = mix(0.4, 0.5, low) * kH * mix(1.0, 0.85, child);
  }
  if (scoot > 0.5) hipY = hipTop - (0.035 + 0.16 * put) * kH;
  // cycling: the hips on the saddle, the ankles on the pedals (iB.x turns the cranks)
  vec2 pdL = vec2(0.0);
  vec2 pdR = vec2(0.0);
  if (bike > 0.5) {
    float lr = Lt + Ls;
    float hipB = ${(BIKE.bbY - BIKE.crank + 0.02).toFixed(3)} + ankle + lr * 0.93;
    float hipDown = min(hipB, ankle + lr * 0.955);
    hipY = mix(hipB, hipDown, put);
    pelZ = ${BIKE.saddleZ.toFixed(3)} - 0.14 * put;
    float a1 = 6.2831853 * ph;
    vec2 bb = vec2(pelZ - ${(BIKE.bbZ + 0.075).toFixed(3)}, hipY - ankle - ${(BIKE.bbY + 0.015).toFixed(3)});
    pdL = bb + ${BIKE.crank.toFixed(3)} * vec2(sin(a1), -cos(a1));
    pdR = bb - ${BIKE.crank.toFixed(3)} * vec2(sin(a1), -cos(a1));
    // stopped: the left foot on the road, a little ahead of the hips
    pdL = mix(pdL, vec2(0.1, hipY - ankle), put);
  }

  float idle = (1.0 - walk) * (1.0 - sitW) * (1.0 - ride);
  float sway = walk * (1.0 - run) * 0.022 * kH * (1.0 + 0.45 * fem) * sin(6.2831853 * ph) + idle * 0.026 * shift * kH;
  float pelYaw = -walk * (0.07 + 0.04 * run) * cos(6.2831853 * ph) + idle * 0.1 * (fract(seed * 13.9) - 0.5);
  // (standing on one leg more than on the other, the hip over it stands higher)
  float pelRoll = walk * (1.0 - run) * 0.035 * (1.0 + 0.6 * fem) * sin(6.2831853 * ph) + idle * 0.05 * shift;
  float lean = -(walk * (0.035 + 0.025 * min(spd, 2.0)) + run * 0.13 + old * 0.22 + iE.w + gPost * (1.0 - sitW)) + sitW * 0.08 - low * 0.3 - 2.0 * sitW * (1.0 - sitW) - slouch * (1.0 - ride); // (rising from a seat: the chest over the feet)
  vec3 pelvisPos = vec3(sway, hipY, pelZ);
  mat3 Rp = pedRy(pelYaw) * pedRz(pelRoll);
  // (the shoulders turn against the hips, some people's more than others')
  float gTurn = 1.5 + 0.8 * fract(seed * 5.77);
  // (one shoulder a little lower: from a bag, from a desk)
  mat3 Rt = Rp * pedRy(-pelYaw * gTurn) * pedRz(-pelRoll * 1.4 + 0.05 * (fract(seed * 8.1) - 0.5) * grown * (1.0 - ride)) * pedRx(lean);
  vec3 waist = pelvisPos + Rp * vec3(0.0, ${SKEL.waist} * trunkS, 0.0);
  skirtA = vec3(0.0);
  sc = vec3(1.0);

  // thigh angles of both legs (the skirt follows them). A foot on the ground stays there: the pelvis turns, rolls and sways over it, so the ankle's
  // place (its track beside the line of walking, narrower than the hips) is what the leg is bent to, from wherever the hip joint is now
  float thL; float knL; float thR; float knR;
  float free = (1.0 - ride) * (low > 0.0 ? 0.0 : 1.0);
  float hipX = ${SKEL.hipHalf} * wid * hpW * mix(1.0, 1.12, fem);
  vec3 hipR3 = Rp * vec3(hipX, 0.0, 0.0);
  float track = kH * mix((0.078 + 0.05 * fract(seed * 29.1)) * mix(1.0, 0.8, fem), mix(0.05, 0.036, fem) * (1.0 - 0.5 * run) + 0.025 * smoothstep(0.1, 0.35, old + max(build - 1.1, 0.0)), walk);
  float latL = -track - (sway - hipR3.x);
  float latR = track - (sway + hipR3.x);
  float dyL = hipY - ankle - fl.y;
  float dyR = hipY - ankle - fr.y;
  float fxL = fl.x;
  float fxR = fr.x;
  if (free > 0.5) {
    dyL = length(vec2(latL, dyL - hipR3.y));
    dyR = length(vec2(latR, dyR + hipR3.y));
    fxL -= hipR3.z;
    fxR += hipR3.z;
  }
  pedIK(fxL, dyL, Lt, Ls, thL, knL);
  pedIK(fxR, dyR, Lt, Ls, thR, knR);
  thL = mix(thL, sitTh, sitW);
  thR = mix(thR, sitTh, sitW);
  knL = mix(knL, sitKn, sitW);
  knR = mix(knR, sitKn, sitW);
  if (low > 0.0) {
    // one foot a little further out than the other: nobody sits on a step like a soldier
    float lowA = (fract(seed * 9.7) - 0.5) * 0.1 * kH;
    pedIK(lowF + lowA, hipY - ankle, Lt, Ls, thL, knL);
    pedIK(lowF - lowA, hipY - ankle, Lt, Ls, thR, knR);
  }
  if (bike > 0.5) {
    pedIK(pdL.x, pdL.y, Lt, Ls, thL, knL);
    pedIK(pdR.x, pdR.y, Lt, Ls, thR, knR);
  }

  if (bone == ${BONE.PELVIS}) {
    R = Rp * pedRx(lean * 0.3);
    T = pelvisPos;
    sc = vec3(wid * thin * hpW, p0.y > 0.0 ? trunkS : legS, wid * thin);
    return;
  }
  if (bone == ${BONE.TORSO}) {
    R = Rt;
    T = waist;
    sc = vec3(wid * thin * mix(hpW, shW, smoothstep(-0.02, 0.28, p0.y)), trunkS, wid * thin);
    if (p0.y < 0.0) {
      // the hem below the waist hangs with the hips, not with the leaning and twisting chest
      float w = clamp(-p0.y / 0.07, 0.0, 1.0);
      mat3 Rb = Rp * pedRx(lean * 0.3);
      R = Rt * (1.0 - w) + Rb * w;
      T = mix(waist, pelvisPos + Rb * vec3(0.0, ${SKEL.waist} * trunkS, 0.0), w);
    }
    return;
  }
  if (bone == ${BONE.HEAD}) {
    float look = iB.w + (1.0 - walk) * 0.12 * sin(t * 0.21);
    float code = mod(iD.z, 16.0);
    float down = (code > 0.5 && code < 1.5) ? 0.42 : 0.0;
    if (code > 1.5 && code < 2.5) look *= 0.25; // (the ear stays at the phone)
    // (nobody looks at the horizon: a little down, at the way ahead)
    float pitch = old * 0.17 - down + walk * 0.03 - sitW * 0.05 - 0.02 - 0.09 * fract(seed * 23.1) * (1.0 - child);
    // the lips stay at the mouthpiece; the violinist's chin lies on the violin
    float roll = 0.0;
    if (act == ${ACT.SAX} || act == ${ACT.BRASS}) look = pitch = 0.0;
    if (act == ${ACT.FLUTE}) {
      // the head turned a little to the left and tilted along the flute
      look = 0.2;
      pitch = -0.04;
    }
    if (act == ${ACT.VIOLIN}) {
      look = 0.42 + 0.3 * (look - iB.w);
      pitch = -0.1;
      roll = 0.17;
    }
    // (the head stays steady over the turning, rolling chest)
    R = Rt * pedRz(roll + 0.35 * pelRoll) * pedRy(look + pelYaw * (gTurn - 1.0) * 0.8) * pedRx(pitch - lean * 0.6);
    // (a round back carries the head forward)
    T = waist + Rt * vec3(0.0, ${SKEL.torso} * trunkS, -0.14 * max(slouch, 0.0) * kH);
    sc = vec3(headS * 1.055);
    // (a little larger than measured and sunk into the collar by as much: a wide lens makes heads small and necks long)
    T -= Rt * vec3(0.0, 0.016 * headS, 0.0);
    return;
  }
  if (bone == ${BONE.SKIRT}) {
    R = Rp;
    T = pelvisPos;
    float len = iD.y / 0.4;
    // (a slim figure's hip joints stand as wide as anyone's: under its waist the skirt keeps the width of the
    // thighs, or bare skin comes through the cloth at the hips; a coat is thick enough by itself)
    float slim = clamp((0.08 - p0.y) / 0.08, 0.0, 1.0) * (1.0 - sitW) * (1.0 - smoothstep(0.2, 0.6, bulk));
    float half0 = mix(1.0, build, 0.5);
    sc = vec3(wid * hpW * mix(thin, max(thin, min(1.05 * half0, 1.0)), slim), p0.y < 0.0 ? len * kH : trunkS, wid * mix(thin, max(thin, min(half0, 1.0)), slim));
    float wr = clamp(0.5 + p0.x / 0.3, 0.0, 1.0);
    // turns with the legs fully from a hand below the hip joints (a ramp down to the hem left mid-thigh
    // behind the thigh, which came through)
    // (a hand of cloth, not of the pattern: a long one is stretched)
    float tt = clamp(-p0.y * mix(max(len, 1.0), 1.0, sitW) / 0.15, 0.0, 1.0);
    // each side follows the leg on that side; the front follows the leg that is ahead and the back the one
    // behind (th > 0 swings forward), so no knee comes through the skirt or the coat
    float fb = clamp(-p0.z / 0.09, -1.0, 1.0);
    float ext = fb > 0.0 ? max(thL, thR) : min(thL, thR);
    skirtA = vec3(mix(mix(thL, thR, wr), ext, abs(fb)) * tt, Lt, -sitKn * sitW);
    if ((int(round(iD.x)) & ${FEAT.COURT}) == ${FEAT.WIG}) {
      // the hooped gown: 1.3 m across at the hem, barely moved by the legs
      float hoop = clamp(-p0.y / 0.15, 0.0, 1.0);
      sc.x *= 1.0 + 2.6 * hoop * hoop;
      sc.z *= 1.0 + 1.9 * hoop * hoop;
      skirtA.x *= 0.15;
      skirtA.z *= 0.15;
    }
    return;
  }
  if (bone >= ${BONE.THIGH_L} && bone <= ${BONE.FOOT_R}) {
    bool left = bone == ${BONE.THIGH_L} || bone == ${BONE.SHIN_L} || bone == ${BONE.FOOT_L};
    float side = left ? -1.0 : 1.0;
    float th = left ? thL : thR;
    float kn = left ? knL : knR;
    vec4 fp = left ? fl : fr;
    float pitch = mix(fp.z, 0.0, sitW);
    float splay = side * (0.02 + 0.03 * sitW + 0.07 * low + (left ? 0.2 * put : 0.0) + 0.04 * scoot);
    vec3 hip = pelvisPos + side * hipR3;
    // (the plane of a free leg goes from the hip joint to the foot's track, whatever the pelvis does)
    mat3 Rl = free > 0.5 ? pedRz(mix(left ? atan(latL, max(hipY - ankle - fl.y - hipR3.y, 0.1)) : atan(latR, max(hipY - ankle - fr.y + hipR3.y, 0.1)), splay, sitW)) : Rp * pedRz(splay);
    mat3 Rth = Rl * pedRx(th);
    if (bone == ${BONE.THIGH_L} || bone == ${BONE.THIGH_R}) {
      R = Rth;
      T = hip;
      sc = vec3(limb, legS, limb);
      return;
    }
    mat3 Rsh = Rth * pedRx(-kn);
    vec3 knee = hip + Rth * vec3(0.0, -Lt, 0.0);
    if (bone == ${BONE.SHIN_L} || bone == ${BONE.SHIN_R}) {
      R = Rsh;
      T = knee;
      sc = vec3(limb * 0.95, legS, limb * 0.95);
      return;
    }
    R = (free > 0.5 ? mat3(1.0) : Rp * pedRz(splay)) * pedRy(-side * (0.05 + 0.12 * fract(seed * 2.37) + 0.16 * idle * fract(seed * 6.3))) * pedRx(pitch);
    T = knee + Rsh * vec3(0.0, -Ls, 0.0);
    sc = vec3(kH * (1.0 - 0.08 * child) * (1.0 - 0.06 * fem));
    // how far the toes bend: they stay on the ground while the heel rises, and straighten in the air (poseCode)
    float pedUp = max(0.0, -pitch);
    skirtA.x = fp.w > 0.5 ? pedUp : pedUp * pedUp / 0.78;
    return;
  }
  // arms
  bool left = bone == ${BONE.UARM_L} || bone == ${BONE.FARM_L} || bone == ${BONE.HAND_L};
  float side = left ? -1.0 : 1.0;
  float codeF = left ? floor(iD.z / 16.0) : mod(iD.z, 16.0);
  int code = int(codeF + 0.5);
  float opp = left ? fract(ph + 0.5) : fract(ph);
  // no metronome: the arm lingers behind or in front, and one arm swings more than the other
  float gLag = 0.35 * (fract(seed * 31.7) - 0.5);
  float swa = 6.2831853 * opp;
  float sw = cos(swa + 0.22 * sin(swa) + gLag);
  float swl = cos(swa - 0.5 + 0.22 * sin(swa - 0.5) + gLag);
  float amp = walk * mix((0.14 + 0.12 * min(spd, 2.0)) * gArm * (1.0 + side * 0.5 * (fract(seed * 41.3) - 0.5)), 0.55, run);
  vec4 a = pedArm(code, sw, swl, amp, run, t, bulk, 0.14 + 0.2 * fract(seed * 11.3));
  // sitting: hands on the lap unless the pose says otherwise
  // (the upper arm a little forward, the forearm along the thigh: the hands rest on the lap, over the knees' half)
  // (a bag held in the hand is put on the seat: render the hand on the lap too)
  if (code == 0 || code == 13 || code == 5) a = mix(a, vec4(0.17, 0.97 + 0.16 * smoothstep(0.68, 0.73, iD.y), -0.05, 0.1), sitW); // (higher on a rug)
  // standing still: let the swinging arms hang
  // (each a little differently: a straight, stiff, identical hang reads as a row of dolls)
  float pedEb = fract(seed * 11.3);
  float abd0s = 0.026 + 0.075 * bulk;
  if (code == 0) a = mix(vec4(0.02 + 0.06 * fract(seed * 5.71), 0.14 + 0.2 * pedEb, abd0s, 0.08 + 0.1 * pedEb), a, max(walk, sitW));
  float shX = (${SKEL.shoulderHalf} - 0.024 * fem + 0.025 * hv) * wid * thin * shW;
  vec3 sh = waist + Rt * vec3(side * shX, ${SKEL.shoulderY} * trunkS, 0.0);
  // a hand that has somewhere to be: on the handlebars, on the knee of a low seat, on an instrument, a rod, a lead
  bool rest = code == 0 || code == 13 || code == 5;
  bool reach = false;
  // hands that hold a bar: the palm on it, the fingers closed over its front
  bool grip = false;
  vec3 tgt = vec3(0.0);
  if (bike > 0.5 && (rest || code == 15)) {
    reach = grip = true;
    tgt = vec3(side * ${(BIKE.barHalf - 0.02).toFixed(3)}, ${(BIKE.barY + 0.05).toFixed(3)}, ${(BIKE.barZ + 0.065).toFixed(3)});
  } else if (scoot > 0.5 && (rest || code == 15)) {
    reach = grip = true;
    tgt = vec3(side * ${(SCOOTER.barHalf - 0.03).toFixed(3)}, ${(SCOOTER.barY - SCOOTER.deckY + 0.05).toFixed(3)}, ${(SCOOTER.barZ + 0.055).toFixed(3)});
  } else if (low > 0.0 && rest) {
    reach = true;
    float thK = left ? thL : thR;
    tgt = pelvisPos + vec3(side * (${SKEL.hipHalf} * wid + 0.05 * kH), -Lt * cos(thK) + 0.07 * kH, -Lt * sin(thK) + 0.05 * kH);
  } else if (act >= 7 && code == 15) {
    reach = true;
    grip = act == ${ACT.PUSH} || act >= ${ACT.REINS};
    tgt = pelvisPos + pedActHand(act, side, t) * kH;
  }
  // a hand that holds a thing upright before the chest: the handle of the umbrella where pedestrians.js writeUmbrella puts it (the wrist behind it,
  // the handle across the palm), a paper cup; the forearm level, the thumb up
  bool hold = false;
  if (!reach && code == 3 && !left) {
    reach = hold = true;
    tgt = vec3(0.07 * kH + 0.02, 1.2 * kH - 0.05, -0.3 * kH + 0.066);
  } else if (!reach && code == 12) {
    reach = hold = true;
    tgt = sh + Rt * (vec3(-side * 0.085, -0.27, -0.25) * kH);
  }
  float armYaw = 0.0;
  if (reach) {
    vec3 v = (tgt - sh) * Rt;
    float Lu = ${SKEL.uarm} * armS;
    float Lf = ${SKEL.farm} * armS + 0.03 * kH;
    float fz = -v.z;
    float dn = -v.y;
    float dx = side * v.x;
    bool fwd = fz > 0.08;
    armYaw = fwd ? clamp(atan(dx, fz), -0.9, 0.9) : 0.0;
    float fw = fwd ? length(vec2(dx, fz)) : fz;
    float d = clamp(length(vec2(fw, dn)), 0.08, (Lu + Lf) * 0.999);
    float al = atan(fw, dn);
    float cb = clamp((Lu * Lu + d * d - Lf * Lf) / (2.0 * Lu * d), -1.0, 1.0);
    float ck = clamp((Lu * Lu + Lf * Lf - d * d) / (2.0 * Lu * Lf), -1.0, 1.0);
    a = vec4(al - acos(cb), 3.14159265 - acos(ck), fwd ? 0.0 : asin(clamp(dx / max(d, 0.1), -0.5, 0.9)), 0.0);
    if (grip) a.w = clamp(0.72 - a.x - a.y, -1.0, 0.3);
    if (hold) a.w = clamp(1.5708 - a.x - a.y, -0.7, 0.7);
  }
  mat3 Rua = Rt * pedRz(side * a.z) * pedRy(-side * armYaw) * pedRx(a.x);
  if (bone == ${BONE.UARM_L} || bone == ${BONE.UARM_R}) {
    R = Rua;
    T = sh;
    sc = vec3(limb * mix(1.0, 0.88, fem), armS, limb * mix(1.0, 0.88, fem));
    return;
  }
  mat3 Rfa = Rua * pedRz(-side * (hold ? 0.0 : pedFin(code))) * pedRx(a.y) * pedRy(-side * (hold ? 0.0 : code == 2 ? -0.11 : 0.25 * clamp(a.y, 0.0, 1.0)));
  vec3 elbow = sh + Rua * vec3(0.0, -${SKEL.uarm} * armS, 0.0);
  if (bone == ${BONE.FARM_L} || bone == ${BONE.FARM_R}) {
    R = Rfa;
    T = elbow;
    sc = vec3(limb * mix(1.0, 0.88, fem), armS, limb * mix(1.0, 0.88, fem));
    return;
  }
  R = Rfa * pedRx(a.w);
  T = elbow + Rfa * vec3(0.0, -${SKEL.farm} * armS, 0.0);
  sc = vec3(kH * (1.0 - 0.1 * fem)) * (grip ? vec3(1.1, 0.74, 1.05) : vec3(1.0));
}

vec3 pedFixed(int region, vec3 skin, vec3 hair, vec3 bag) {
  if (region == ${REGION.EYE}) return vec3(0.012, 0.01, 0.009);
  if (region == ${REGION.PHONE}) return vec3(0.012);
  if (region == ${REGION.CUP}) return vec3(0.75, 0.72, 0.68);
  if (region == ${REGION.LIP}) return skin * vec3(0.72, 0.42, 0.4);
  if (region == ${REGION.WHITE}) return vec3(0.75);
  if (region == ${REGION.WOOD}) return vec3(0.12, 0.07, 0.035);
  if (region == ${REGION.STRAP}) return bag * 0.55;
  if (region == ${REGION.GOLD}) return vec3(0.6, 0.38, 0.09);
  return hair * 0.6;
}
`;

/** The attributes of the two near levels and the table of the heads. */
const NEAR_VERT_HEADER = /* glsl */ `
attribute vec4 aMorph;
attribute vec4 aHeavy;
uniform highp sampler2D uPedShape;
// a normal and a shade from one number (shapes.js packNormal)
vec3 pedOct(float w, out float shade) {
  float v = round(w);
  float a = floor(v / 65536.0);
  float b = floor((v - a * 65536.0) / 256.0);
  shade = (v - a * 65536.0 - b * 256.0) / 255.0;
  vec2 e = vec2(a, b) / 255.0 * 2.0 - 1.0;
  vec3 n = vec3(e, 1.0 - abs(e.x) - abs(e.y));
  if (n.z < 0.0) n.xy = (1.0 - abs(n.yx)) * vec2(n.x >= 0.0 ? 1.0 : -1.0, n.y >= 0.0 ? 1.0 : -1.0);
  return n / max(length(n), 1e-4);
}
`;
const vertHeader = (lod) => VARYINGS(lod < 2) + (lod < 2 ? NEAR_VERT_HEADER : 'attribute vec3 aMorph;\nattribute vec3 aHeavy;\n') + FIGURE_VERT_HEADER;

/**
 * The body of the vertex extension: computes `transformed`, `objectNormal` and `vPedCol`.
 * @param {number} lod
 */
function poseCode(lod, depth = false) {
  const near = lod < 2;
  return /* glsl */ `
  ${
    near
      ? `// (packed: figureGeometry)
  int pedPk = int(aInfo.x + 0.5);
  int pedBone = pedPk & 15;
  int pedRegion = (pedPk >> 4) & 31;
  int pedMask = int(round(aInfo.y));
  float pedAo = aInfo.z;
  vec4 pedExt = vec4(aMorph.w, aHeavy.w, aInfo.w, float(pedPk >> 9) / 16383.0);`
      : `int pedBone = int(aInfo.x + 0.5);
  int pedRegion = int(aInfo.y + 0.5);
  int pedMask = int(round(aInfo.z));
  float pedAo = aInfo.w;`
  }
  int pedFlags = int(round(iD.x));
  // the hats of model.js coachHats: HEADSCARF with another hat
  int pedSpecial = pedFlags & ${FEAT.HEADSCARF | FEAT.TRICORN | FEAT.BEANIE | FEAT.CAP};
  if (pedSpecial != ${FEAT.TOPHAT} && pedSpecial != ${FEAT.FURHAT} && pedSpecial != ${FEAT.FLATCAP}) pedSpecial = 0;
  ${lod > 1 ? `if (pedSpecial != 0) pedFlags = (pedFlags & ~pedSpecial) | ${FEAT.BEANIE};` : `if (pedSpecial != 0) pedFlags &= ~${FEAT.HEADSCARF};`}
  // the peaked cap is CAP and TRICORN together (model.js pieceShown): then neither the baseball cap nor the tricorn
  bool pedPeak = (pedFlags & ${FEAT.PEAKED}) == ${FEAT.PEAKED};
  // from the third level on the headscarf and the baseball cap are a knitted hat; the peaked cap has its own far shape
  ${lod > 1 ? `if (!pedPeak && (pedFlags & ${FEAT.HEADSCARF | FEAT.CAP}) != 0) pedFlags |= ${FEAT.BEANIE};` : ''}
  bool pedHidden = pedMask != 0 && (pedFlags & pedMask) == 0;
  if (pedMask == ${FEAT.PEAKED}) pedHidden = !pedPeak;
  else if (pedPeak && (pedMask == ${FEAT.CAP} || (pedMask & ${FEAT.TRICORN}) != 0)) pedHidden = true;
  ${
    lod < 2
      ? `// the hussar's shako is BEANIE and TRICORN together; a courtier's powdered head (TRICORN and WIG) is bare
  bool pedShako = !pedPeak && (pedFlags & ${FEAT.SHAKO}) == ${FEAT.SHAKO};
  if (pedMask == ${FEAT.SHAKO}) pedHidden = !pedShako;
  else if (pedShako && (pedMask == ${FEAT.BEANIE} || pedMask == ${FEAT.TRICORN})) pedHidden = true;
  if (pedMask == ${FEAT.TRICORN} && (pedFlags & ${FEAT.WIG}) != 0) pedHidden = true;
  if (pedMask == ${FEAT.TOPHAT} || pedMask == ${FEAT.FURHAT} || pedMask == ${FEAT.FLATCAP}) pedHidden = pedSpecial != pedMask;
  else if (pedSpecial != 0 && pedMask != 0 && (pedMask & pedSpecial) == pedMask) pedHidden = true;`
      : ''
  }
  // a headscarf covers all the hair
  ${lod < 3 ? `if (pedRegion == ${REGION.HAIR} && pedMask != ${FEAT.BEARD} && (pedFlags & ${FEAT.HEADSCARF}) != 0) pedHidden = true;` : ''}
  ${near ? `// the head and the hair: a corner of the table (shapes.js); a shaven head has no hair, clear glasses no dark panes
  bool pedHead = pedBone == ${BONE.HEAD} && pedMask == 0;${depth ? `
  // (fingers are finer than the shadow map: their shadow would only be scribbles on the hand itself)
  if (pedBone >= ${BONE.HAND_L} && pedBone <= ${BONE.HAND_R} && pedMask == 0) pedHidden = true;` : ''}
  bool pedStrand = pedHead && pedRegion == ${REGION.HAIR};
  int pedMarks = int(iG.y + 0.5);
  if (pedStrand && (iG.w < 0.0 || ((pedFlags & ${FEAT.HOOD}) != 0 && int(aMorph.x + 0.5) >= ${CAP.cols * CAP.rows}))) pedHidden = true; // (long hair stays inside a hood)
  if (pedMask == ${FEAT.GLASSES} && pedRegion == ${REGION.EYE} && (pedMarks & ${MARK.SUN}) == 0) pedHidden = true;` : ''}
  vec3 pedTransformed = iA.xyz;
  vec3 objectNormal = vec3(0.0, 1.0, 0.0);
  vPedCu = vec4(0.0);
  vPedLu = vec4(0.0);
  vPedTag = vec4(0.0);
  vPedSk = vec4(0.0);
  ${near ? 'vPedHa = vPedMF = vPedIn = vPedBody = vec4(0.0);' : ''}
  // (a corner that is not drawn costs nothing more)
  if (!pedHidden) {
  vec3 pedNor = normal;
  float pedHv = clamp((iC.y - 1.0) / 0.35, 0.0, 1.0);
  vec3 pedP = position + aMorph.xyz * iC.z + aHeavy.xyz * pedHv;
  float pedShade = 1.0;
  ${near ? `int pedCut = int(mod(iG.x, 16.0) + 0.5);
  vec2 pedLn = vec2(0.0);
  if (pedHead) {
    int pedCol0 = int(aMorph.x + 0.5);
    int pedRow = int(iG.z + 0.5);
    if (pedStrand) {
      bool pedHat = (pedFlags & ${FEAT.BEANIE | FEAT.CAP | FEAT.HOOD | FEAT.HEADSCARF | FEAT.TRICORN}) != 0 && (pedFlags & ${FEAT.COURT}) != ${FEAT.COURT};
      vec4 pedTx = texelFetch(uPedShape, ivec2(pedCol0, int(iG.w + 0.5) + (pedHat ? 1 : 0)), 0);
      vec3 pedSz = texelFetch(uPedShape, ivec2(${SIZE_COL}, pedRow), 0).xyz;
      pedP = vec3(0.0, 0.183, -0.008) + (pedTx.xyz - vec3(0.0, 0.183, -0.008)) * pedSz;
      pedNor = pedOct(pedTx.w, pedShade);
      // long hair lies on the coat, however thick
      float pedFl = length(pedP.xz);
      pedP.xz *= 1.0 + 0.036 * iD.w * (1.0 - smoothstep(-0.03, 0.075, pedP.y)) / max(pedFl, 0.05);
      // and goes into the scarf, a little loose over its edge
      if ((pedFlags & ${FEAT.SCARF}) != 0 && pedCol0 >= ${CAP.cols * CAP.rows}) {
        float pedIn2 = 1.0 - smoothstep(0.052, 0.074, pedP.y);
        pedP.xz *= mix(1.0 + 0.07 * (1.0 - smoothstep(0.075, 0.11, pedP.y)), 0.062 / max(length(pedP.xz), 0.062), pedIn2);
        pedP.y = max(pedP.y, 0.036);
      }
    } else {
      vec4 pedTx = texelFetch(uPedShape, ivec2(pedCol0, pedRow), 0);
      pedP = pedTx.xyz;
      pedNor = pedOct(pedTx.w, pedShade);
      // the hairline of the style, painted on the skin (paint.js); a shaven head shows its stubble; hanging hair presses the ears flat
      if (iG.w >= 0.0) {
        vec4 pedSt = texelFetch(uPedShape, ivec2(${LINE_COL}, int(iG.w + 0.5)), 0);
        pedLn = vec2(pedSt.x, 1.0);
        // (the forehead and the scalp keep a little below the hair that lies on them)
        vec3 pedO = pedP - vec3(0.0, 0.183, -0.008);
        pedP -= pedO * 0.035 * smoothstep(0.05, 0.07, pedO.y) * (1.0 - smoothstep(-0.05, -0.01, pedO.z)) * (1.0 - smoothstep(4.0, 10.0, pedSt.x)); // (a bald one has nothing on it)
        if ((pedSt.y > 0.5 || (pedFlags & ${FEAT.BEANIE}) != 0) && pedP.y > 0.12 && pedP.y < 0.225 && pedP.z > -0.022) pedP.x = clamp(pedP.x, -0.071 + 0.004 * pedSt.y, 0.071 - 0.004 * pedSt.y);
      } else pedLn = vec2(0.0, 0.34);
      // a full beard stands off the jaw
      if ((pedFlags & ${FEAT.BEARD}) != 0) {
        vec3 pedM = vec3(position.x, position.y - 0.183, -position.z - 0.008) * 1000.0;
        float pedBd = (1.0 - smoothstep(-72.0, -48.0, pedM.y - 0.1 * pedM.z + 6.0)) * smoothstep(-128.0, -108.0, pedM.y) * smoothstep(-2.0, 24.0, pedM.z);
        pedP += (pedNor * 0.8 + vec3(0.0, -0.4, 0.0)) * 0.012 * pedBd * smoothstep(0.55, 1.0, length(vec2(pedM.x / 24.0, (pedM.y + 72.5) / 11.0)));
      }
    }
  }
  // (a hat sits on the skull of the master head: as wide, high and deep as this one's)
  if (pedBone == ${BONE.HEAD} && (pedMask == ${FEAT.BEANIE} || pedMask == ${FEAT.CAP} || pedMask == ${FEAT.PEAKED} || pedMask == ${FEAT.TOPHAT} || pedMask == ${FEAT.FURHAT} || pedMask == ${FEAT.FLATCAP}))
    pedP = vec3(0.0, 0.183, -0.008) + (pedP - vec3(0.0, 0.183, -0.008)) * texelFetch(uPedShape, ivec2(${SIZE_COL}, int(iG.z + 0.5)), 0).xyz;
  // (and the straps that lie on it)
  if (pedBone == ${BONE.TORSO} && (pedMask == 0 && pedRegion == ${REGION.TOP} || pedRegion == ${REGION.STRAP})) {
    float pedFr = clamp(-pedP.z / 0.09, 0.0, 1.0);
    // some men's belly, from forty on most often; a jacket hangs straight past the waist of a woman, a blouse does not
    float pedBy = smoothstep(0.62 - 0.4 * smoothstep(0.02, 0.3, iE.x), 1.0, fract(iE.y * 71.3)) * (1.0 - iC.z) * (1.0 - iC.w) * (1.0 - 0.6 * pedHv);
    float pedWy = (position.y - 0.045) / 0.085;
    pedP.z -= 0.034 * pedBy * pedFr * pedFr * exp(-pedWy * pedWy);
    if (pedCut == ${CUT.JACKET} || pedCut == ${CUT.COAT} || pedCut == ${CUT.HOODIE} || pedCut == ${CUT.SWEATER} || pedCut == ${CUT.DENIM} || pedCut == ${CUT.PUFFER}) pedP.x *= 1.0 + 0.085 * iC.z * exp(-pedWy * pedWy);
  }
  if (pedMask == ${FEAT.COLLAR} && (pedCut == ${CUT.SHIRT} || pedCut == ${CUT.COAT} || pedCut == ${CUT.BLAZER} || pedCut == ${CUT.DENIM})) pedP += pedExt.xyz;
  // the cloth over an arm or a leg: gone where the skin is bare, close on tights and narrow trousers, wide on wide ones
  if (pedMask == 0 && pedBone >= ${BONE.THIGH_L} && pedBone <= ${BONE.FARM_R}) {
    float pedSl = 0.0;
    if (pedSlot(pedRegion) == iF0.x) pedSl = 1.0;
    else if (pedRegion == ${REGION.THIGH} || pedRegion == ${REGION.SHIN}) {
      int pedLg = pedMarks & 7;
      float pedQ = fract(iE.y * 67.3);
      pedSl = pedLg == ${LEGS.TIGHTS} ? 0.95 : pedLg == ${LEGS.JEANS} ? (0.2 + 0.7 * pedQ) * (0.45 + 0.55 * iC.z) : pedLg == ${LEGS.WIDE} ? -1.3 : pedLg == ${LEGS.SWEAT} ? 0.15 : 0.1;
    }
    pedP -= pedNor * pedExt.y * pedSl;
  }` : ''}
  // (at the ear the phone lies in the palm, between the fingers and the head)
  if (pedMask == ${FEAT.PHONE} && mod(iD.z, 16.0) > 1.5 && mod(iD.z, 16.0) < 2.5) pedP.x -= 0.026;
  // read or held up for a photograph it lies on the palm, not in it
  else if (pedMask == ${FEAT.PHONE} && pedBone == ${BONE.HAND_R}) pedP.x -= 0.019;
  // a bag hangs from the bent fingers, not from the wrist
  if (pedMask == ${FEAT.HANDBAG} && pedBone == ${BONE.HAND_L}) pedP += vec3(0.011, -0.1, 0.0);
  // a cup stands upright in the hand that is closed round it (the model has it along the hand)
  if (pedMask == ${FEAT.CUP} && pedBone == ${BONE.HAND_L} && floor(iD.z / 16.0) == 12.0) {
    vec3 pedCr = pedP - vec3(0.0, -0.075, -0.04);
    pedP = vec3(0.048, -0.071, -0.012) + vec3(pedCr.x, pedCr.z, -pedCr.y);
    pedNor = vec3(pedNor.x, pedNor.z, -pedNor.y);
  }
  // under the peaked service cap the bun is worn low, at the nape (look.js serviceHair)
  if (pedPeak && pedMask == ${FEAT.HAIR_BUN}) pedP += vec3(0.0, -0.112, 0.018);
  // a jacket that covers the hips (the hips slot carries the top's colour and there is no coat tail): its hem
  // drops over the tops of the thighs, and the pelvis under it shows the trousers
  bool pedLong = ${lod < 3 ? 'true' : 'false'} && (pedFlags & ${FEAT.SKIRT}) == 0 && pedSlot(${REGION.HIPS}) == pedSlot(${REGION.TOP});
  if (pedLong && pedBone == ${BONE.TORSO} && pedRegion == ${REGION.TOP} && pedMask == 0 && position.y < -0.02) {
    ${near ? `float pedHm = smoothstep(-0.02, -0.12, position.y);
    pedP.y -= 0.065 * pedHm;
    pedP.x *= 1.0 + 0.045 * pedHm;
    pedP.z = 0.006 + (pedP.z - 0.006) * (1.0 + 0.07 * pedHm);` : `if (position.y < -0.05) {
      pedP.y -= 0.11;
      pedP.x *= 1.1;
      pedP.z = 0.006 + (pedP.z - 0.006) * 1.14;
    }`}
  }
  ${near ? `if (pedLong && pedRegion == ${REGION.STRAP} && pedBone == ${BONE.TORSO} && position.y < -0.02) {
    float pedHm = smoothstep(-0.02, -0.12, position.y);
    pedP.x *= 1.0 + 0.045 * pedHm;
    pedP.z = 0.006 + (pedP.z - 0.006) * (1.0 + 0.07 * pedHm);
  }` : ''}
  if (pedLong && pedBone == ${BONE.PELVIS} && pedRegion == ${REGION.HIPS}) {
    // the hips under the jacket give a little, so they stay inside its hem as they swing
    float pedK = 1.0 - 0.14 * smoothstep(-0.085, -0.03, position.y);
    pedP.x *= pedK;
    pedP.z = 0.012 + (pedP.z - 0.012) * pedK;
  }
  if (pedLong && (pedBone == ${BONE.THIGH_L} || pedBone == ${BONE.THIGH_R}) && position.y > -0.08) {
    // so do the tops of the thighs (they reach above the hip joints and would poke out behind)
    float pedK = 1.0 - 0.2 * smoothstep(-0.08, 0.03, position.y);
    pedP.x *= pedK;
    pedP.z = 0.004 + (pedP.z - 0.004) * pedK;
  }
  if ((pedFlags & ${FEAT.SKIRT}) != 0 && (pedBone == ${BONE.THIGH_L} || pedBone == ${BONE.THIGH_R})) {
    // under a skirt too: the bare tops of the thighs stood out of the hips and of the skirt's waist at every step
    float pedK = 1.0 - 0.5 * smoothstep(-0.15, 0.0, position.y) * (1.0 - pedSitOf(iB.z));
    pedP.x *= pedK;
    pedP.z *= pedK;
  }
  // a handbag slides to the crook of the arm when its hand has something else to do (a phone, a photograph, a cup,
  // crossed arms), and hangs from there; in the raised hand it covered the face
  bool pedCrook = false;
  if (pedMask == ${FEAT.HANDBAG} && pedSitOf(iB.z) < 0.35) {
    int pedLc = int(floor(iD.z / 16.0) + 0.5);
    pedCrook = pedLc == 1 || pedLc == 2 || pedLc == 3 || pedLc == 8 || pedLc == 9 || pedLc == 12 || pedLc >= 14;
    if (pedCrook) pedBone = ${BONE.FARM_L};
  }
  mat3 pedR; vec3 pedT; vec3 pedSc; vec3 pedSkirt;
  pedPose(pedBone, pedP, pedR, pedT, pedSc, pedSkirt);
  if (pedCrook) {
    float pedKc = iC.x / 1.75;
    pedT += pedR * vec3(0.0, -0.05 * pedKc, 0.0) + vec3(-0.012, 0.06, 0.0) * pedKc;
    pedR = mat3(1.0);
    pedSc = vec3(pedKc);
  }
  vec3 pedPc = pedP;
  ${lod === 0 ? `// the fingers (near.js FINGERS: numbered, straight, the joints at 0.45 and 0.75 of each): bent at the three joints by what the hand does; the
  // paint keeps the straight place (vPedLoc)
  if ((pedBone == ${BONE.HAND_L} || pedBone == ${BONE.HAND_R}) && pedMask == 0 && pedExt.z > 0.5) {
    bool pedHl = pedBone == ${BONE.HAND_L};
    float pedHk = pedHl ? 1.0 : -1.0; // the side the palm looks to
    int pedHc = int((pedHl ? floor(iD.z / 16.0) : mod(iD.z, 16.0)) + 0.5);
    vec2 pedGr = pedGrip(pedHc, pedHl && (pedFlags & ${FEAT.HANDBAG}) != 0, fract(iE.y * 23.7 + (pedHl ? 0.37 : 0.0)));
    int pedFi = int(pedExt.z + 0.5);
    float pedFx = pedHk * pedP.x - 0.004; // towards the palm, from the middle of the finger
    float pedPhi = 0.0;
    if (pedFi < 5) {
      float pedFl = pedFi == 1 ? ${FINGERS[0][1]} : pedFi == 2 ? ${FINGERS[1][1]} : pedFi == 3 ? ${FINGERS[2][1]} : ${FINGERS[3][1]};
      // (the little finger closes a little more than the index)
      vec3 pedFa = pedGr.x * mix(vec3(1.35, 1.7, 1.0), vec3(0.3, 1.75, 0.8), pedGr.y) * (0.88 + 0.05 * float(pedFi));
      float pedFs = -0.084 - pedP.y;
      float pedS1 = 0.45 * pedFl; float pedS2 = 0.75 * pedFl;
      float pedT1 = pedFa.x; float pedT2 = pedT1 + pedFa.y; float pedT3 = pedT2 + pedFa.z;
      vec2 pedD1 = vec2(sin(pedT1), -cos(pedT1)); vec2 pedD2 = vec2(sin(pedT2), -cos(pedT2)); vec2 pedD3 = vec2(sin(pedT3), -cos(pedT3));
      vec2 pedFc;
      if (pedFs < pedS1) { pedFc = pedFs * pedD1; pedPhi = mix(0.5 * pedT1, 0.5 * (pedT1 + pedT2), clamp(pedFs / pedS1, 0.0, 1.0)); }
      else if (pedFs < pedS2) { pedFc = pedS1 * pedD1 + (pedFs - pedS1) * pedD2; pedPhi = mix(0.5 * (pedT1 + pedT2), 0.5 * (pedT2 + pedT3), (pedFs - pedS1) / (pedS2 - pedS1)); }
      else { pedFc = pedS1 * pedD1 + (pedS2 - pedS1) * pedD2 + (pedFs - pedS2) * pedD3; pedPhi = mix(0.5 * (pedT2 + pedT3), pedT3, clamp((pedFs - pedS2) / (pedFl - pedS2), 0.0, 1.0)); }
      float pedCp = cos(pedPhi); float pedSp = sin(pedPhi);
      pedPc.x = pedHk * (0.004 + pedFc.x + pedFx * pedCp);
      pedPc.y = -0.084 + pedFc.y + pedFx * pedSp;
      vec2 pedFn = vec2(pedHk * pedNor.x, pedNor.y);
      pedNor.x = pedHk * (pedFn.x * pedCp - pedFn.y * pedSp);
      pedNor.y = pedFn.x * pedSp + pedFn.y * pedCp;
    } else {
      // the thumb comes round before the palm, over what the fingers hold
      pedPhi = (0.12 + 0.95 * pedGr.x * (1.0 - 0.7 * pedGr.y)) * (1.0 - smoothstep(-0.045, -0.004, pedP.y));
      float pedCp = cos(pedPhi); float pedSp = sin(pedPhi);
      float pedFz = pedP.z + 0.018;
      pedPc.x = pedHk * (0.004 + pedFx * pedCp - pedFz * pedSp);
      pedPc.z = -0.018 + pedFx * pedSp + pedFz * pedCp;
      vec2 pedFn = vec2(pedHk * pedNor.x, pedNor.z);
      pedNor.x = pedHk * (pedFn.x * pedCp - pedFn.y * pedSp);
      pedNor.z = pedFn.x * pedSp + pedFn.y * pedCp;
    }
  }` : ''}
  vec3 pedN = normalize(pedNor / pedSc);
  vec3 pedLocal = pedPc * pedSc;
  float pedSitW = pedSitOf(iB.z);
  ${
    lod > 0
      ? `// the coarse lap of a sitter's coat or skirt cuts through the thighs and the hips under it: these give way
  if (pedSitW > 0.0 && (pedFlags & ${FEAT.SKIRT}) != 0 && pedBone >= ${Math.min(BONE.PELVIS, BONE.THIGH_L)} && pedBone <= ${Math.max(BONE.SHIN_L, BONE.SHIN_R)}) {
    // (the knees too, where the lap turns down over them: they came through its fold as two dark slits)
    float pedGive = pedBone == ${BONE.PELVIS} ? 0.3 : pedBone == ${BONE.THIGH_L} || pedBone == ${BONE.THIGH_R} ? mix(0.26, 0.3, smoothstep(-0.36, -0.2, position.y)) : pedBone == ${BONE.SHIN_L} || pedBone == ${BONE.SHIN_R} ? 0.26 * smoothstep(-0.24, -0.08, position.y) : 0.0;
    pedLocal.xz *= 1.0 - pedGive * pedSitW;
  }`
      : ''
  }
  // clothing bulk: winter coats are thicker than shirts, down jackets (quilted) thicker still
  float pedQuilt = (iD.w > 0.6 && fract(iE.y * 5.31) < (iD.w > 0.9 ? ${QUILTED[1]} : ${QUILTED[0]})) ? 1.0 : 0.0;
  float pedInfl = 0.0;
  bool pedCloth = pedRegion == ${REGION.TOP} || pedRegion == ${REGION.INNER} || pedRegion == ${REGION.UARM} || pedRegion == ${REGION.FARM} || pedRegion == ${REGION.HIPS} || pedRegion == ${REGION.SKIRT};
  if (pedCloth) pedInfl = 0.028 * iD.w + 0.011 * pedQuilt;
  else if (pedRegion == ${REGION.THIGH} || pedRegion == ${REGION.SHIN}) pedInfl = 0.006 * iD.w;
  if (pedBone == ${BONE.TORSO} && pedMask != 0 && pedMask != ${FEAT.COLLAR}) {
    // straps, bags and the scarf's end lie on the clothes: they move out with them, along the body's normal
    // (a strap is a single face whose normal is the body's: over the shoulder it rises with the cloth)
    float pedLay = (0.028 * iD.w + 0.011 * pedQuilt) * iC.x / 1.75;
    if (pedRegion == ${REGION.STRAP}) pedLocal += pedNor * (pedLay${near ? ' * (1.0 - 0.8 * smoothstep(0.36, 0.42, position.y)) + mix(0.017, 0.006, smoothstep(0.26, 0.38, position.y))' : ' + 0.002'});
    else {
      vec2 pedOut = vec2(pedP.x * 34.6, pedP.z * 69.4);
      pedOut /= max(length(pedOut), 1e-4);
      pedLocal.xz += pedOut * pedLay;
    }
  }
  if (pedBone == ${BONE.HEAD} || (pedMask != 0 && pedMask != ${FEAT.COLLAR} && pedMask != ${FEAT.SKIRT})) pedInfl = 0.0;
  ${near ? `if (pedBone == ${BONE.TORSO} && pedMask == 0) pedInfl *= 1.0 - pedExt.y; // (the neck of the garment stays at the neck)
  // (over the armhole the sleeve is no thicker than the shoulder of the trunk beside it: a step there cuts a notch into the outline)
  if (pedMask == 0 && (pedBone == ${BONE.UARM_L} || pedBone == ${BONE.UARM_R})) pedInfl *= 1.0 - 0.58 * clamp(pedExt.x, 0.0, 1.0);
  if (pedBone == ${BONE.FARM_L} || pedBone == ${BONE.FARM_R}) pedInfl *= 0.38 + 0.62 * smoothstep(-0.225, -0.13, position.y); // (and a padded sleeve is gathered at the wrist)
  if (pedBone == ${BONE.FOOT_L} || pedBone == ${BONE.FOOT_R}) {
    // the shoe bends at the ball of the foot
    float pedTo = clamp((-0.088 - position.z) / 0.03, 0.0, 1.0) * pedSkirt.x;
    vec3 pedBl = vec3(0.0, -0.062, -0.095) * pedSc;
    mat3 pedTb = pedRx(pedTo);
    pedLocal = pedBl + pedTb * (pedLocal - pedBl);
    pedN = pedTb * pedN;
  }` : ''}
  pedLocal += pedNor * pedInfl * iC.x / 1.75;
  if (pedBone == ${BONE.SKIRT}) {
    // a sitter's coat or skirt lies along the thighs and falls from the knees over the shins
    if (pedSkirt.z < 0.0) {
      // on the lap the cloth lies on the thighs: its front (on top once turned along them) follows the two of them,
      // dipping between them, down to the hem, which closes on them; its back, sat on, is pressed flat. Without
      // this the bell turned forward is a round cushion over the lap, open at the knees
      float pedLap = clamp(-pedSkirt.z / 1.5, 0.0, 1.0) * clamp(-pedP.y / 0.15, 0.0, 1.0);
      float pedKh2 = iC.x / 1.75;
      float pedU = clamp(-pedLocal.y / pedSkirt.y, 0.0, 1.0);
      // the thigh under this point (pose: hip joints apart by the hips, splayed a little; model.js leg): its axis
      // from the middle and its radius with the trousers and this cloth's thickness
      float pedXt = (0.088 * mix(1.0, 1.12, iC.z) + 0.02 * pedU) * pedKh2;
      // (a little more over the knees, which are thicker than the thigh's end and came through the cloth as two
      // dark slits at the fold)
      float pedRt = (mix(0.096, 0.062, pedU) + 0.018 * clamp((iC.y - 1.0) / 0.35, 0.0, 1.0) * (1.0 - pedU)) * pedKh2 + 0.046 + 0.03 * iD.w + 0.012 * smoothstep(0.7, 1.0, pedU);
      // the cloth bridges the gap between the thighs, falls round their outer sides
      float pedDx = max(abs(pedLocal.x) - pedXt, 0.0);
      float pedTop = sqrt(max(pedRt * pedRt - pedDx * pedDx, 0.0)) - 0.006 * (1.0 - smoothstep(0.0, pedXt, abs(pedLocal.x)));
      float pedKx = 1.0 - 0.06 * pedLap;
      pedLocal.x *= pedKx;
      if (pedLocal.z < 0.0) pedLocal.z = mix(pedLocal.z, -max(pedTop, -0.3 * pedLocal.z), pedLap);
      else {
        pedLocal.z *= 1.0 - 0.6 * pedLap;
        pedN = normalize(pedN / vec3(pedKx, 1.0, 1.0 - 0.6 * pedLap));
      }
      if (pedLocal.y < -pedSkirt.y) {
        mat3 pedKr = pedRx(pedSkirt.z);
        // beyond the knees the hem falls as a sheet before the shins, gathered to the width of the knees, instead
        // of a bell round them
        float pedOver = -pedSkirt.y - pedLocal.y;
        float pedHem = clamp(pedOver / 0.3, 0.0, 1.0);
        float pedFall = smoothstep(0.0, 0.12, pedOver) * pedLap;
        float pedZ = mix(pedLocal.z, -0.096 * iC.x / 1.75 + 0.35 * pedLocal.z, pedFall);
        pedLocal = vec3(pedLocal.x * (1.0 - 0.25 * pedHem), -pedSkirt.y, 0.0) + pedKr * vec3(0.0, pedLocal.y + pedSkirt.y, pedZ);
        pedN = pedKr * normalize(pedN / vec3(1.0, 1.0, mix(1.0, 0.35, pedFall)));
      }
    }
    mat3 pedSr = pedRx(pedSkirt.x);
    pedLocal = pedSr * pedLocal;
    pedN = pedSr * pedN;
  }
  // a sitter's shoulder bag rests on the seat at the hip, clear of the lap
  if (pedMask == ${FEAT.SHOULDERBAG} && pedRegion == ${REGION.BAG}) pedLocal += vec3(-0.012, -0.035, 0.035) * pedSitW * iC.x / 1.75;
  vec3 pedBody = pedR * pedLocal + pedT;
  vec3 pedN0 = pedN;
  pedN = pedR * pedN;
  ${near ? `if (pedMask == 0 && pedExt.x != 0.0 && pedBone >= ${BONE.THIGH_L} && pedBone != ${BONE.SKIRT}) {
    // cloth over a joint follows both bones: where this corner would be on the other one (their frames differ by the length of a bone)
    bool pedUp0 = pedExt.x > 0.0;
    float pedSd = (pedBone == ${BONE.THIGH_L} || pedBone == ${BONE.SHIN_L} || pedBone == ${BONE.UARM_L} || pedBone == ${BONE.FARM_L}) ? -1.0 : 1.0;
    int pedB2 = pedBone;
    vec3 pedOf = vec3(0.0);
    if (pedBone == ${BONE.UARM_L} || pedBone == ${BONE.UARM_R}) {
      if (pedUp0) { pedB2 = ${BONE.TORSO}; pedOf = vec3(pedSd * (${SKEL.shoulderHalf} - 0.024 * iC.z + 0.025 * pedHv), ${SKEL.shoulderY}, 0.0); }
      else { pedB2 = pedBone + 2; pedOf = vec3(0.0, ${SKEL.uarm}, 0.0); }
    } else if (pedBone == ${BONE.FARM_L} || pedBone == ${BONE.FARM_R}) { pedB2 = pedBone - 2; pedOf = vec3(0.0, -${SKEL.uarm}, 0.0); }
    else if (pedBone == ${BONE.THIGH_L} || pedBone == ${BONE.THIGH_R}) {
      if (pedUp0) { pedB2 = ${BONE.PELVIS}; pedOf = vec3(pedSd * ${SKEL.hipHalf} * mix(1.0, 1.12, iC.z), 0.0, 0.0); }
      else { pedB2 = pedBone + 2; pedOf = vec3(0.0, ${SKEL.thigh}, 0.0); }
    } else if (pedBone == ${BONE.SHIN_L} || pedBone == ${BONE.SHIN_R}) { pedB2 = pedBone - 2; pedOf = vec3(0.0, -${SKEL.thigh}, 0.0); }
    mat3 pedR2; vec3 pedT2; vec3 pedSc2; vec3 pedSk2;
    pedPose(pedB2, pedP + pedOf, pedR2, pedT2, pedSc2, pedSk2);
    vec3 pedL2 = (pedP + pedOf) * pedSc2 + pedNor * pedInfl * iC.x / 1.75;
    pedBody = mix(pedBody, pedR2 * pedL2 + pedT2, abs(pedExt.x));
    pedN = mix(pedN, pedR2 * normalize(pedNor / pedSc2), abs(pedExt.x));
    pedN /= max(length(pedN), 1e-4);
  }` : ''}
  if (pedMask == ${FEAT.HANDBAG} && pedSitW > 0.0) {
    // a sitter puts the bag held in the hand on the seat beside the left hip (the hand goes to the lap)
    float pedKs = smoothstep(0.35, 0.9, pedSitW);
    float pedKh = iC.x / 1.75;
    vec3 pedOn = vec3(-0.3 * pedKh, 0.45 * mix(1.0, 0.85, iC.w) + 0.28 * pedSc.y, 0.02);
    pedBody = mix(pedBody, pedLocal + pedOn, pedKs);
    pedN = normalize(mix(pedN, pedN0, pedKs));
  }
  float pedFade = min(iE.z, 1.0); // (above 1: a person inside a vehicle, aboard.js CABIN)
  mat3 pedYaw = pedRy(iA.w);
  pedTransformed = iA.xyz + pedYaw * (pedBody * pedFade);
  objectNormal = pedYaw * pedN;
  // colour
  vec3 pedSkin = pedUnpack(iF0.x);
  pedSkin = mix(vec3(dot(pedSkin, vec3(0.3, 0.55, 0.15))), pedSkin, 0.74) * vec3(1.0, 0.972, 0.985);
  vec3 pedHair = pedUnpack(iF0.y);
  vec3 pedBag = pedUnpack(iF2.w);
  int pedSlotR = (pedLong && pedRegion == ${REGION.HIPS}) ? ${REGION.THIGH} : pedRegion;
  // (a sitter's hips look out between the coat and its tail turned along the thighs)
  if ((pedFlags & ${FEAT.SKIRT}) != 0 && (pedRegion == ${REGION.HIPS} || (pedRegion == ${REGION.THIGH} && (pedBone == ${BONE.PELVIS} || position.y > -0.17)))) pedSlotR = ${REGION.SKIRT};
  ${
    lod === 3
      ? `// the far capsule has no hat pieces: its crown takes the colour of what is worn on the head (a peaked cap
  // stays the white or dark top it was a level nearer, a knitted hat its own colour)
  if (pedRegion == ${REGION.HAIR} && (pedFlags & ${FEAT.BEANIE | FEAT.CAP | FEAT.HEADSCARF | FEAT.TRICORN}) != 0) pedSlotR = ${REGION.HAT};`
      : ''
  }
  ${near ? '' : `// a closed garment hides its inner layer (the slot holds the second colour of a print then: outfit.js)
  {
    int pedCt = int(mod(iG.x, 16.0) + 0.5);
    if (pedRegion == ${REGION.INNER} && iG.x < 256.0 && pedCt != ${CUT.NONE} && pedCt != ${CUT.COAT} && pedCt != ${CUT.BLAZER}) pedSlotR = ${REGION.TOP};
  }`}
  vec3 pedCol = pedRegion < 16 ? (pedSlot(pedSlotR) == iF0.x ? pedSkin : pedUnpack(pedSlot(pedSlotR))) : pedFixed(pedRegion, pedSkin, pedHair, pedBag);
  // the shade of a jacket's hem is not there on a coat: its tail (the skirt piece) carries on below the waist
  if ((pedFlags & ${FEAT.SKIRT}) != 0 && pedBone == ${BONE.TORSO} && pedRegion == ${REGION.TOP} && pedMask == 0 && position.y < 0.0) pedAo = 1.0;
  // dyes in cloth are duller than their names, blues most of all under an open sky; skin less orange than its swatch
  if (pedRegion < 16 && (pedFlags & ${FEAT.TRICORN}) == 0) {
    float pedLu = dot(pedCol, vec3(0.2126, 0.7152, 0.0722));
    float pedSat = pedRegion == ${REGION.HAIR} ? 0.9 : mix(0.82, 0.6, clamp((pedCol.b - pedCol.r) / max(pedCol.b, 0.02), 0.0, 1.0));
    // (no two dye lots alike, and the older coat is the greyer one)
    if (pedSlot(pedSlotR) != iF0.x) pedCol = mix(vec3(pedLu), pedCol, pedSat - 0.16 * fract(iE.y * 91.7)) * (0.9 + 0.2 * fract(iE.y * 53.3));
  }
  vPedCol = pedCol * pedAo * pedShade;
  vPedLoc = pedP;
  // (+16 for every half step above 1 of the fading channel: how a person inside a vehicle is lit, aboard.js CABIN)
  vPedTag = vec4(float(pedBone), float(pedRegion), iD.w + 4.0 * pedQuilt + 16.0 * max(0.0, floor(iE.z * 2.0 - 1.75)), iE.y);
  vPedSkin = pedSkin;
  ${near ? `if (pedHead && !pedStrand) vPedLoc = position; // the face is painted on the master head
  // a sleeve and a trouser leg are one piece each: the lower half counts on in the frame of the upper one
  if (pedMask == 0 && (pedBone == ${BONE.FARM_L} || pedBone == ${BONE.FARM_R})) vPedLu.y -= ${SKEL.uarm};
  if (pedMask == 0 && (pedBone == ${BONE.SHIN_L} || pedBone == ${BONE.SHIN_R})) vPedLu.y -= ${SKEL.thigh};
  vPedCu.w = pedMask == ${FEAT.COLLAR} ? 0.5 : pedBone == ${BONE.HAND_L} || pedBone == ${BONE.HAND_R} ? 0.0 : pedExt.z;
  vPedLu.w = pedMask == ${FEAT.COLLAR} ? 0.0 : pedExt.w;
  if (pedHead && !pedStrand) { vPedCu.w = pedLn.x; vPedLu.w = pedLn.y; }
  vPedSk.w = float(pedCut);
  vPedHa = vec4(pedHair, pedStrand ? float(int(aMorph.x + 0.5) >= ${CAP.cols * CAP.rows}) : floor(mod(iG.x, 256.0) / 16.0));
  // (the head has no pattern: dark glasses there; the trunk no hair: the colour of the bag, for its straps)
  if (pedHead && !pedStrand) vPedHa.w = (pedMarks & ${MARK.SUN}) != 0 ? 1.0 : 0.0;
  if (pedBone == ${BONE.TORSO}) vPedHa.rgb = pedBag * 0.55;
  float pedTr = pedLong || pedSlot(${REGION.HIPS}) == pedSlot(${REGION.THIGH}) ? 2.0 : 0.0;
  vPedMF = vec4(float(pedMask), float(pedSpecial != 0 ? pedFlags | ${FEAT.HEADSCARF} : pedFlags), (pedLong ? 1.0 : 0.0) + pedTr, float(pedMarks & 63));
  vPedIn = vec4(pedUnpack(iF0.w), floor(iG.x / 256.0) / 15.0 + ((pedMarks & ${MARK.LIPS}) != 0 ? 2.0 : 0.0));
  // a blink every four to seven seconds
  float pedBk = fract(uTime * (0.14 + 0.1 * fract(iE.y * 3.3)) + iE.y * 19.0) / 0.018;
  vPedBody = vec4(iC.z, iE.x, iC.w, clamp(abs(pedBk - 1.0), 0.0, 1.0));` : ''}
  }
`;
}

/** Fragment declarations and helpers of the figure materials. */
const FIGURE_FRAG_HEADER = /* glsl */ `

// Bump from a height's screen derivatives turned into a slope per metre (so the relief does not grow with
// distance); guarded against degenerate derivatives (a NaN here would black out the frame through bloom).
vec3 pedPerturb(vec3 dpx, vec3 dpy, vec3 n, vec2 g, float fd) {
  vec3 sx = dpx * inversesqrt(max(dot(dpx, dpx), 1e-24));
  vec3 sy = dpy * inversesqrt(max(dot(dpy, dpy), 1e-24));
  vec3 r1 = cross(sy, n);
  vec3 r2 = cross(n, sx);
  float det = dot(sx, r1) * fd;
  vec3 v = abs(det) * n - sign(det) * (g.x * r1 + g.y * r2);
  float l = dot(v, v);
  return l > 1e-12 ? v * inversesqrt(l) : n;
}
`;

/** Colour of the far levels, and the end of every level's colour. */
const FIGURE_FRAG_LIFT = /* glsl */ `
  {
    // Black cloth is not black: worn wool, denim and leather send back 4-6 % of the light, and a black coat in the sun
    // reads 20-27 of 255 in photographs, its folds visible. The dyes of look.js go down to 1 %: lift those, not skin.
    // (the pattern of a sole or a seam can go below zero: exp of it would be a lamp on the shoe)
    diffuseColor.rgb = max(diffuseColor.rgb, vec3(0.0));
    float pl = dot(diffuseColor.rgb, vec3(0.2126, 0.7152, 0.0722));
    diffuseColor.rgb += vec3(0.048, 0.048, 0.0495) * exp(-pl / 0.02) * (distance(vPedCol, vPedSkin) < 0.004 ? 0.0 : 1.0);
  }
`;
const FIGURE_FRAG_FAR = /* glsl */ `
  diffuseColor.rgb *= vPedCol;
` + FIGURE_FRAG_LIFT;

/**
 * Painted detail of the two near levels (see the header): the person (paint.js), then what is particular: the costumes of life.md 6.5, knitted hats, the
 * fur of a hood, the courier's cube. `PED_DETAIL` 2 close, 1 middle (no strands, no weave), 0 none.
 */
const FIGURE_FRAG_DETAIL = /* glsl */ `
  diffuseColor.rgb *= vPedCol;
  float pedBumpH = 0.0;
  // half of the people have the folds the other way round
  float pedFlip = 1.0;
  vec2 pedCuv = vPedUv;
  {
    int pb = int(vPedTag.x + 0.5);
    if (fract(vPedTag.w * 97.3) < 0.5 && (pb == ${BONE.TORSO} || pb == ${BONE.SKIRT})) {
      pedCuv.x = 1.0 - pedCuv.x;
      pedFlip = -1.0;
    }
  }
  vec4 pedFold = texture2D(uPedCloth, pedCuv);
  {
    int pb = int(vPedTag.x + 0.5);
    int pr = int(vPedTag.y + 0.5);
    int pmask = int(vPedMF.x + 0.5);
    int pflags = int(vPedMF.y + 0.5);
    float seed = vPedTag.w;
    float bulk = mod(vPedTag.z, 16.0);
    float quilt = step(2.0, bulk);
    bulk -= 4.0 * quilt;
    vec3 q = vPedLoc;
    // the size of a pixel on the figure (metres): painted features never get finer than it (no flicker)
    float px = length(fwidth(q));
    float dist = length(vViewPosition);
    float nearK = 1.0 - smoothstep(9.0, 16.0, dist);
    float midK = 1.0 - smoothstep(30.0, 50.0, dist);
    vec3 col = diffuseColor.rgb;
    // who is in costume (life.md 6.5): 1 "Peter I" (the tricorn), 2 a hussar (the shako), 3 a courtier in his wig
    // and 4 the livery of a coachman (life.md 5.3): the tricorn without the long hair of "Peter I"
    int costume = (pflags & ${FEAT.PEAKED | FEAT.HEADSCARF}) == ${FEAT.TRICORN} ? ((pflags & ${FEAT.WIG}) != 0 ? 3 : (pflags & ${FEAT.BEANIE}) != 0 ? 2 : (pflags & ${FEAT.HAIR_LONG}) != 0 ? 1 : 4) : 0;
    const vec3 PED_GOLD = vec3(0.62, 0.38, 0.07);
    bool cloth = pr == ${REGION.TOP} || pr == ${REGION.UARM} || pr == ${REGION.FARM} || pr == ${REGION.HIPS} || pr == ${REGION.SKIRT};
` + PERSON_PAINT + /* glsl */ `
#if PED_DETAIL > 1
    if (pmask == ${FEAT.TOPHAT} && pr == ${REGION.HAT}) {
      // silk plush with a ribbon round the foot of the crown
      float hy = q.y - 0.18;
      float rb = step(0.056, hy) * (1.0 - smoothstep(0.086, 0.086 + px, hy));
      col *= mix(1.0 + 0.5 * smoothstep(0.3, 0.9, abs(sin(atan(q.x, q.z + 0.009) * 1.5))), 0.45, rb * midK);
    }
    if (costume == 4 && pmask == ${FEAT.TRICORN}) col = mix(col, PED_GOLD, (1.0 - smoothstep(0.006, 0.006 + px, abs(q.y - 0.2935))) * step(0.13, length(q.xz)) * midK); // (a gold lace round the brims)
    if (pmask == ${FEAT.FURHAT}) {
      // tufts of fur: a cell pattern drawn out along the hair
      float fa = atan(q.x, q.z + 0.0085) * 3.0;
      vec3 fq = vec3(fa * 9.0, q.y * 105.0, length(q.xz) * 130.0);
      float bend = sin(fa * 2.0 + q.y * 60.0) + 0.6 * sin(fa * 5.0 - q.y * 43.0);
      float tuft = 0.55 * sin(fq.x + 1.9 * bend) * sin(fq.y + 2.3 * bend) + 0.45 * sin(fq.x * 3.7 + fq.y * 0.6 + fq.z + 2.6 * bend) * sin(fq.y * 0.7 + 1.1 * bend);
      col *= mix(1.0, 1.0 + 0.5 * tuft, nearK);
    }
    if (costume > 0 && costume < 3 && pb == ${BONE.HEAD} && pr == ${REGION.SKIN} && q.z < -0.05) {
      // the moustache of "Peter I" and of the hussar, turned up at the ends
      float mx = abs(q.x) / 0.028;
      float my = q.y - 0.183 + 0.0585 - 0.006 * mx * mx;
      col = mix(col, vPedHair * 0.45, (1.0 - smoothstep(0.8, 1.0, mx)) * (1.0 - smoothstep(0.004 * (1.25 - 0.8 * mx), 0.004 * (1.25 - 0.8 * mx) + px, abs(my))) * nearK);
    }
    if (pmask == ${FEAT.SHAKO} && pr == ${REGION.HAT}) {
      // the shako: a gold band at the top, white cords hung across the front and a gold badge
      float hy = q.y - 0.24;
      float band = 1.0 - smoothstep(0.007, 0.007 + px, abs(hy - 0.158));
      float sag = 0.085 + 0.05 * clamp(q.x * q.x / 0.0081, 0.0, 1.6);
      float cord = (1.0 - smoothstep(0.005, 0.005 + px, abs(hy - sag))) * step(q.z, 0.02);
      float badge = (1.0 - smoothstep(0.023, 0.023 + px, length(vec2(q.x, hy - 0.05) * vec2(1.0, 0.8)))) * step(q.z, 0.0);
      col = mix(col, vec3(0.75, 0.74, 0.7), cord * midK);
      col = mix(col, PED_GOLD, max(band, badge) * midK);
    }
    if (pmask == ${FEAT.BEANIE} || pmask == ${FEAT.SCARF}) {
      // knitting: ribs round the hat (up the crown) and along the scarf
      float rib;
      if (pmask == ${FEAT.BEANIE}) {
        // (no atan at the very crown, where it is undefined: a NaN would black out the frame through bloom)
        vec2 bq = vec2(q.x, q.z + 0.008);
        float br = length(bq);
        rib = br > 1e-4 ? sin(atan(bq.x, bq.y) * 72.0) * smoothstep(0.004, 0.02, br) : 0.0;
      }
      else if (pb == ${BONE.HEAD}) rib = sin(q.y * 430.0);
      else rib = sin(q.x * 430.0);
      float k = nearK * (1.0 - smoothstep(0.002, 0.004, px));
      col *= 1.0 + 0.07 * rib * k;
      pedBumpH += 0.0007 * rib * k;
    }
    if (pr == ${REGION.ACC} && pmask == ${FEAT.HOOD}) {
      // the rim of the hood: soft pile (fur on cold days, fleece on others)
      float pile = sin(q.x * 900.0 + sin(q.y * 700.0) * 2.0) * sin(q.y * 820.0 + q.z * 610.0);
      col *= 1.0 + 0.12 * pile * nearK;
    }
#endif
    if (pmask == ${FEAT.CUBE}) {
      // the courier's cube: a lid seam, piping on the edges, a reflective band and an emblem on the back and sides
      vec3 c = q - vec3(0.0, 0.27, 0.332);
      float w = 0.0015 + px;
      float seam = 1.0 - smoothstep(0.0, w, abs(c.y - 0.17));
      float edge = (1.0 - smoothstep(0.012, 0.012 + w, 0.205 - abs(c.x))) * (1.0 - smoothstep(0.012, 0.012 + w, 0.195 - abs(c.z)));
      col *= 1.0 - 0.4 * max(seam, edge) * midK;
      float band = (1.0 - smoothstep(0.011, 0.011 + w, abs(c.y + 0.11))) * step(-0.17, c.z);
      col = mix(col, vec3(0.55, 0.56, 0.58), band * midK);
      vec2 em = abs(c.z) > 0.19 ? vec2(c.x, c.y - 0.02) : vec2(c.z + 0.01, c.y - 0.02);
      float r = length(em);
      float ring = (1.0 - smoothstep(0.072, 0.072 + w, r)) * smoothstep(0.052, 0.052 + w, r);
      float dot0 = 1.0 - smoothstep(0.03, 0.03 + w, r);
      col = mix(col, col * 0.22, (ring + dot0) * midK * step(0.0, c.z + 0.19));
    }
    if (costume > 0 && cloth && midK > 0.0) {
      if (pb == ${BONE.FARM_L} || pb == ${BONE.FARM_R}) {
        float fy = q.y + ${SKEL.uarm}; // down the forearm
        // the wide cuffs of the costumes: red for "Peter I", blue under a gold chevron for the hussar, a pair of
        // gold braids for the courtier
        float sleeve = step(0.06, length(vPedCol - vPedSkin));
        if (costume > 0) {
          float cuffK = (1.0 - smoothstep(-0.142, -0.138, fy)) * sleeve;
          if (costume == 1) col = mix(col, vec3(0.366, 0.016, 0.025), cuffK);
          else if (costume == 4) {
            col = mix(col, vPedInner * 0.85, cuffK);
            col = mix(col, PED_GOLD, (1.0 - smoothstep(0.006, 0.006 + px, abs(fy + 0.146))) * sleeve * midK);
          }
          else if (costume == 2) {
            col = mix(col, vec3(0.018, 0.045, 0.16), cuffK);
            col = mix(col, PED_GOLD, (1.0 - smoothstep(0.004, 0.004 + px, abs(fy + 0.13 + 0.5 * abs(q.x)))) * sleeve * midK);
          } else col = mix(col, PED_GOLD, (1.0 - smoothstep(0.0045, 0.0045 + px, min(abs(fy + 0.142), abs(fy + 0.2)))) * cuffK * midK);
        }
      }
      // the waistcoat or the shirt between the edges of the coat
      if (costume != 2 && pb == ${BONE.TORSO} && pr == ${REGION.TOP} && pmask == 0 && q.z < -0.02) {
        float eg = max(0.0, (q.y - 0.17) * 0.36);
        if (eg > 0.0) col = mix(col, vPedInner * (0.75 + 0.25 * smoothstep(eg, 0.0, abs(q.x))), 1.0 - smoothstep(eg, eg + 0.002 + px, abs(q.x)));
      }
      if (costume > 0 && midK > 0.0) {
        float edge = max(0.0, (q.y - 0.17) * 0.36);
        float ax = abs(q.x);
        bool tors = pb == ${BONE.TORSO} && (pr == ${REGION.TOP} || costume == 2) && pmask == 0 && q.z < -0.02;
        bool tail = pb == ${BONE.SKIRT} && q.z < 0.0;
        float gold = 0.0;
        if (costume == 2) {
          if (tors && q.y > 0.0) {
            // the dolman: nine gold cords across the chest, shorter towards the waist, with three rows of buttons
            float half0 = 0.07 + 0.16 * q.y;
            float r = (fract(q.y / 0.036) - 0.5) * 0.036;
            float row = 1.0 - smoothstep(0.0038, 0.0038 + px, abs(r));
            float inside = 1.0 - smoothstep(half0, half0 + 0.004 + px, ax);
            vec2 bt = vec2(min(ax, abs(ax - half0)), r);
            gold = max(row * inside, (1.0 - smoothstep(0.0075, 0.0075 + px, length(bt))) * step(ax, half0 + 0.01));
          } else if (pb == ${BONE.TORSO} && pmask == 0 && q.y <= 0.0) {
            // the sash: blue cords with gold slides
            col = vec3(0.018, 0.045, 0.16);
            gold = 1.0 - smoothstep(0.3, 0.36, abs(fract(atan(q.x, q.z + 1e-4) * 2.5) - 0.5));
          } else if (pmask == ${FEAT.COLLAR}) {
            col = vec3(0.018, 0.045, 0.16);
            gold = 1.0 - smoothstep(0.004, 0.004 + px, abs(q.y - 0.462));
          }
        } else if (tors || tail) {
          // the coat's front: gold buttons down both edges, on "Peter I" beside a narrow braid, on the courtier in
          // a broad band of embroidery that runs on round the hem
          float yy = tail ? q.y : q.y + 0.4;
          vec2 bt = vec2(ax - (tail ? 0.02 : edge + 0.02), (fract(yy / 0.052) - 0.5) * 0.052);
          float btn = 1.0 - smoothstep(0.008, 0.008 + px, length(bt));
          // (a livery: a broad braid down the front edges and flat bars from the buttons)
          if (costume == 4) gold = max(1.0 - smoothstep(0.007, 0.007 + px, abs(ax - (tail ? 0.008 : edge + 0.008))), tail ? 0.0 : (1.0 - smoothstep(0.004, 0.004 + px, abs(bt.y))) * step(edge, ax) * (1.0 - smoothstep(edge + 0.055, edge + 0.055 + px, ax)));
          else if (costume == 1) gold = max(tail && q.y < -0.16 ? 0.0 : btn, 1.0 - smoothstep(0.003, 0.003 + px, abs(ax - (tail ? 0.003 : edge + 0.004))));
          else {
            float w = (tail ? ax : ax - edge) / 0.036;
            float leaf = 0.5 + 0.5 * sin(q.y * 190.0) * sin(ax * 260.0 + q.y * 95.0);
            gold = max(btn, step(0.0, w) * (1.0 - smoothstep(0.92, 1.0, w)) * mix(0.45, 0.95, smoothstep(0.35, 0.6, leaf)));
          }
        }
        if (costume == 3 && pb == ${BONE.SKIRT}) gold = max(gold, (1.0 - smoothstep(0.008, 0.008 + px, abs(q.y + 0.37))) * 0.9);
        col = mix(col, PED_GOLD, clamp(gold, 0.0, 1.0) * midK);
      }
    }
    diffuseColor.rgb = col;
  }
` + FIGURE_FRAG_LIFT;

/** The light from all round: less of it where the body itself is in the way, from below, and at the turn of a black sleeve a little of the sky. After the lights. */
const FIGURE_FRAG_SKIN = /* glsl */ `
#if PED_DETAIL > 0
  {
    // (a street is open above and closed below: the undersides of a face, an arm and a jacket are what gives them their form in the shade)
    float up = (vec4(geometryNormal, 0.0) * viewMatrix).y;
    reflectedLight.indirectDiffuse *= pedOcc * mix(0.7, 1.12, 0.5 + 0.5 * up);
    if (pedKind == 1) {
      // blood shines in the shade of the skin
      reflectedLight.indirectDiffuse *= mix(vec3(1.22, 0.96, 0.88), vec3(1.1, 1.04, 1.0), clamp(pedOcc, 0.0, 1.0));
    } else if (pedKind == 0) {
      // the nap of dark cloth catches the sky at the turn of a sleeve: its outline and folds stand off the black
      float dk = exp(-max(dot(diffuseColor.rgb, vec3(0.2126, 0.7152, 0.0722)), 0.0) / 0.06);
      float rim = 1.0 - clamp(dot(geometryNormal, geometryViewDir), 0.0, 1.0);
      reflectedLight.indirectDiffuse *= 1.0 + 1.6 * dk * rim * rim * rim;
    }
  }
#endif
`;

/** Bends the normal by the painted relief (quilting, zips, cuffs). Derivatives in uniform control flow. */
const FIGURE_FRAG_BUMP = /* glsl */ `
#if PED_DETAIL > 0
  {
    vec3 pdx = dFdx(-vViewPosition);
    vec3 pdy = dFdy(-vViewPosition);
    vec2 pslope = vec2(dFdx(pedBumpH) * inversesqrt(max(dot(pdx, pdx), 1e-16)), dFdy(pedBumpH) * inversesqrt(max(dot(pdy, pdy), 1e-16)));
    pslope = clamp(pslope, vec2(-1.5), vec2(1.5));
    normal = pedPerturb(pdx, pdy, normal, pslope, faceDirection);
    normal = pedBend(normal, -vViewPosition, vPedUv, clamp(pedSlope, vec2(-1.9), vec2(1.9)), faceDirection);
  }
#endif
`;

/**
 * People inside a vehicle (aboard.js CABIN): behind its glass the colours come through the tint, with the lamps of the
 * saloon on them and the pale sky on the pane; with the watcher inside only the lamps are added. The factors are those of
 * the painted passengers farther off (transit/render.js ttGlass).
 */
const FIGURE_FRAG_CABIN = /* glsl */ `
#if PED_DETAIL > 0
  {
    float pedCab = floor(vPedTag.z / 16.0 + 0.01);
    if (pedCab > 0.5) {
      float pedLit = step(0.5, mod(pedCab, 2.0));
      float pedTop = dot(normal, normalize((viewMatrix * vec4(0.0, 1.0, 0.0, 0.0)).xyz)); // (the lamps are in the ceiling)
      vec3 pedLamp = pedLit * (0.74 + 0.34 * pedTop) * vec3(1.0, 0.92, 0.78) * diffuseColor.rgb;
      outgoingLight = pedCab > 3.5 ? outgoingLight * 0.36 + pedLamp * 0.27 + uSkyHorizon * 0.022 * (1.0 - uNight) : outgoingLight + pedLamp * 0.3;
    }
  }
#endif
`;

function figureExtension(lod, uniforms) {
  const near = lod < 2;
  return {
    id: 'vw-people-' + lod,
    uniforms,
    defines: { PED_DETAIL: lod === 0 ? 2 : lod === 1 ? 1 : 0 },
    vertexHeader: vertHeader(lod),
    vertex: {
      beginnormal_vertex: { replace: poseCode(lod) },
      begin_vertex: { replace: 'vec3 transformed = pedTransformed;' },
    },
    fragmentHeader: VARYINGS(near) + (near ? 'uniform vec3 uSkyHorizon;\nuniform float uNight;\n' + FIGURE_FRAG_HEADER + PERSON_FRAG_HEADER : ''),
    fragment: near
      ? { color_fragment: FIGURE_FRAG_DETAIL, normal_fragment_maps: FIGURE_FRAG_BUMP, lights_fragment_end: FIGURE_FRAG_SKIN + PERSON_GLOSS, opaque_fragment: { before: FIGURE_FRAG_CABIN } }
      : { color_fragment: FIGURE_FRAG_FAR },
  };
}

/** Depth material for shadows: the same vertex code, no colour. */
function depthExtension(lod, uniforms) {
  return {
    id: 'vw-people-depth-' + lod,
    uniforms,
    vertexHeader: vertHeader(lod),
    vertex: {
      begin_vertex: { replace: poseCode(lod, true) + '\n  vec3 transformed = pedTransformed;' },
    },
  };
}

/**
 * The two near levels carry more per corner than sixteen attributes hold one by one: bone, region and the place down the cloth in one exact number, the
 * share of the second bone and the slack of the cloth beside the two shapes of the body (a folded collar has the way of its edge there).
 */
function packNear(fig) {
  const n = fig.vertices;
  const info = new Float32Array(n * 4);
  const morph = new Float32Array(n * 4);
  const heavy = new Float32Array(n * 4);
  for (let i = 0; i < n; i++) {
    const o = i * 4;
    const E = fig.ext;
    const collar = fig.info[o + 2] === FEAT.COLLAR;
    info[o] = fig.info[o] + 16 * fig.info[o + 1] + (collar ? 0 : 512 * Math.round(Math.min(1, Math.max(0, E[o + 3])) * 16383));
    info[o + 1] = fig.info[o + 2];
    info[o + 2] = fig.info[o + 3];
    info[o + 3] = collar ? E[o + 3] : E[o + 2];
    for (let k = 0; k < 3; k++) {
      morph[o + k] = fig.morph[i * 3 + k];
      heavy[o + k] = fig.heavy[i * 3 + k];
    }
    morph[o + 3] = collar ? E[o + 1] : E[o];
    heavy[o + 3] = collar ? E[o + 2] : E[o + 1];
  }
  return { index: fig.index, position: fig.position, normal: fig.normal, info, morph, heavy, size: 4 };
}

/** Geometry with the instanced, interleaved per-figure attributes. */
function figureGeometry(fig, capacity) {
  const g = new InstancedBufferGeometry();
  g.setIndex(new BufferAttribute(fig.index, 1));
  g.setAttribute('position', new BufferAttribute(fig.position, 3));
  g.setAttribute('normal', new BufferAttribute(fig.normal, 3));
  g.setAttribute('aInfo', new BufferAttribute(fig.info, 4));
  g.setAttribute('aMorph', new BufferAttribute(fig.morph, fig.size || 3));
  g.setAttribute('aHeavy', new BufferAttribute(fig.heavy, fig.size || 3));
  const data = new Float32Array(capacity * STRIDE);
  const buf = new InstancedInterleavedBuffer(data, STRIDE, 1);
  buf.setUsage(DynamicDrawUsage);
  const names = ['iA', 'iB', 'iC', 'iD', 'iE', 'iF0', 'iF1', 'iF2', 'iF3', 'iG'];
  names.forEach((n, k) => g.setAttribute(n, new InterleavedBufferAttribute(buf, 4, k * 4)));
  g.instanceCount = 0;
  return { geometry: g, buffer: buf, data };
}

/** One level of detail: its mesh and the array the simulation fills. */
class FigureLod {
  constructor(lod, capacity, uniforms, scene) {
    this.lod = lod;
    const fig = lod < 2 ? buildPerson(lod) : buildFigure(lod);
    this.triangles = fig.triangles;
    this.fig = lod < 2 ? packNear(fig) : fig;
    this.capacity = capacity;
    /** The two near levels wait for the table of the heads (`PeopleRenderer.setTables`). */
    this.ready = lod > 1;
    const { geometry, buffer, data } = figureGeometry(this.fig, capacity);
    this.geometry = geometry;
    this.buffer = buffer;
    /** Float32Array of `capacity * STRIDE`: write figures here, then set `count`. */
    this.data = data;
    this.count = 0;
    const mat = new MeshLambertMaterial({ color: 0xffffff });
    mat.userData.lampBody = true; // the street lamps light what stands upright (lamps/light.js)
    extendMaterial(mat, figureExtension(lod, uniforms));
    this.material = mat;
    const mesh = new Mesh(geometry, mat);
    mesh.name = `people lod${lod}`;
    // the close level (within ~18 m, in view) stands on one's own bank, behind the parapet in the mirror, and
    // wholly inside shadow cascade 0: no reflection pass, no wider shadow map (src/render/sky/cascades.js)
    if (lod === 0) {
      mesh.userData.noWaterReflection = true;
      nearShadowsOnly(mesh);
    }
    mesh.frustumCulled = false;
    mesh.castShadow = false;
    mesh.receiveShadow = true;
    const depth = new MeshDepthMaterial({ depthPacking: RGBADepthPacking });
    extendMaterial(depth, depthExtension(lod, uniforms));
    mesh.customDepthMaterial = depth;
    this.depth = depth;
    this.mesh = mesh;
    scene.add(mesh);
  }

  /** Make room for `n` figures (keeps nothing: called before filling). */
  reserve(n) {
    if (n <= this.capacity) return;
    let cap = this.capacity;
    while (cap < n) cap *= 2;
    this.capacity = cap;
    const old = this.geometry;
    const { geometry, buffer, data } = figureGeometry(this.fig, cap);
    this.geometry = geometry;
    this.buffer = buffer;
    this.data = data;
    this.mesh.geometry = geometry;
    old.dispose();
  }

  commit() {
    const n = this.count;
    this.geometry.instanceCount = n;
    this.mesh.visible = n > 0 && this.ready;
    if (n > 0) {
      this.buffer.clearUpdateRanges();
      this.buffer.addUpdateRange(0, n * STRIDE);
      this.buffer.needsUpdate = true;
    }
  }

  dispose() {
    this.mesh.removeFromParent();
    this.geometry.dispose();
    this.material.dispose();
    this.depth.dispose();
  }
}

const UMB_VERT = /* glsl */ `
attribute vec4 aInfo;
attribute vec4 iU0;
attribute vec4 iU1;
varying vec3 vUmbCol;
vec3 umbUnpack(float f) {
  float v = round(f); // exact integers up to 2^24: no +0.5 (it rounds to even above 2^23)
  float r = floor(v / 65536.0);
  float g = floor((v - r * 65536.0) / 256.0);
  float b = v - r * 65536.0 - g * 256.0;
  vec3 c = vec3(r, g, b) / 255.0;
  return mix(c / 12.92, pow((c + 0.055) / 1.055, vec3(2.4)), step(0.04045, c));
}
`;

/** Umbrellas: x y z yaw | tilt-forward, tilt-right, colour, scale. */
class Umbrellas {
  constructor(capacity, uniforms, scene) {
    this.capacity = capacity;
    this.fig = buildUmbrella();
    this.triangles = this.fig.triangles;
    this._make(capacity);
    const mat = new MeshLambertMaterial({ color: 0xffffff, side: DoubleSide });
    mat.userData.lampBody = true; // the street lamps light what stands upright (lamps/light.js)
    extendMaterial(mat, {
      id: 'vw-people-umbrella',
      uniforms,
      vertexHeader: UMB_VERT,
      vertex: {
        begin_vertex: { replace: 'vec3 transformed = umbT;' },
        beginnormal_vertex: {
          replace: /* glsl */ `
  float uc = cos(iU0.w); float us = sin(iU0.w);
  mat3 uYaw = mat3(uc, 0.0, -us, 0.0, 1.0, 0.0, us, 0.0, uc);
  float tc = cos(iU1.x); float ts = sin(iU1.x);
  mat3 uTilt = mat3(1.0, 0.0, 0.0, 0.0, tc, ts, 0.0, -ts, tc);
  float rc = cos(iU1.y); float rs = sin(iU1.y);
  mat3 uRoll = mat3(rc, rs, 0.0, -rs, rc, 0.0, 0.0, 0.0, 1.0);
  mat3 uR = uYaw * uRoll * uTilt;
  vec3 umbT = iU0.xyz + uR * (position * iU1.w);
  vec3 objectNormal = uR * normal;
  vec3 uCol = umbUnpack(iU1.z);
  vUmbCol = aInfo.y > 1.5 ? vec3(0.02) : uCol * aInfo.w;`,
        },
      },
      fragmentHeader: 'varying vec3 vUmbCol;',
      fragment: { color_fragment: 'diffuseColor.rgb *= vUmbCol;' },
    });
    this.material = mat;
    this.mesh = new Mesh(this.geometry, mat);
    this.mesh.name = 'people umbrellas';
    this.mesh.frustumCulled = false;
    scene.add(this.mesh);
    this.count = 0;
  }

  _make(cap) {
    const g = new InstancedBufferGeometry();
    g.setIndex(new BufferAttribute(this.fig.index, 1));
    g.setAttribute('position', new BufferAttribute(this.fig.position, 3));
    g.setAttribute('normal', new BufferAttribute(this.fig.normal, 3));
    g.setAttribute('aInfo', new BufferAttribute(this.fig.info, 4));
    this.data = new Float32Array(cap * UMB_STRIDE);
    this.buffer = new InstancedInterleavedBuffer(this.data, UMB_STRIDE, 1);
    this.buffer.setUsage(DynamicDrawUsage);
    g.setAttribute('iU0', new InterleavedBufferAttribute(this.buffer, 4, 0));
    g.setAttribute('iU1', new InterleavedBufferAttribute(this.buffer, 4, 4));
    g.instanceCount = 0;
    if (this.geometry) this.geometry.dispose();
    this.geometry = g;
    if (this.mesh) this.mesh.geometry = g;
  }

  reserve(n) {
    if (n <= this.capacity) return;
    let cap = this.capacity;
    while (cap < n) cap *= 2;
    this.capacity = cap;
    this._make(cap);
  }

  commit() {
    const n = this.count;
    this.geometry.instanceCount = n;
    this.mesh.visible = n > 0;
    if (n > 0) {
      this.buffer.clearUpdateRanges();
      this.buffer.addUpdateRange(0, n * UMB_STRIDE);
      this.buffer.needsUpdate = true;
    }
  }

  dispose() {
    this.mesh.removeFromParent();
    this.geometry.dispose();
    this.material.dispose();
  }
}

/** Soft contact shadows: x y z radius per figure. */
class Shadows {
  constructor(capacity, scene) {
    this.capacity = capacity;
    this._make(capacity);
    const mat = makeDecalMaterial(new MeshBasicMaterial({ color: 0x000000, transparent: true, fog: true }), DecalLevel.STAIN);
    extendMaterial(mat, {
      id: 'vw-people-shadow',
      vertexHeader: 'attribute vec4 iS;\nvarying vec2 vShUv;',
      vertex: {
        begin_vertex: {
          replace: /* glsl */ `
  vec3 transformed = vec3(iS.x + position.x * iS.w * 1.2, iS.y, iS.z + position.z * iS.w);
  vShUv = position.xz;`,
        },
      },
      fragmentHeader: 'varying vec2 vShUv;',
      fragment: { color_fragment: 'float shR = dot(vShUv, vShUv); diffuseColor.a *= 0.42 * (1.0 - smoothstep(0.15, 1.0, shR));' },
    });
    this.material = mat;
    this.mesh = setupDecalMesh(new Mesh(this.geometry, mat), DecalLevel.STAIN, 5);
    this.mesh.name = 'people shadows';
    this.mesh.userData.noWaterReflection = true;
    this.mesh.frustumCulled = false;
    this.mesh.receiveShadow = false;
    this.mesh.userData.noShadow = true;
    scene.add(this.mesh);
    this.count = 0;
  }

  _make(cap) {
    const g = new InstancedBufferGeometry();
    g.setIndex(new BufferAttribute(new Uint16Array([0, 2, 1, 0, 3, 2]), 1));
    g.setAttribute('position', new BufferAttribute(new Float32Array([-1, 0, -1, 1, 0, -1, 1, 0, 1, -1, 0, 1]), 3));
    this.data = new Float32Array(cap * 4);
    this.buffer = new InstancedInterleavedBuffer(this.data, 4, 1);
    this.buffer.setUsage(DynamicDrawUsage);
    g.setAttribute('iS', new InterleavedBufferAttribute(this.buffer, 4, 0));
    g.instanceCount = 0;
    if (this.geometry) this.geometry.dispose();
    this.geometry = g;
    if (this.mesh) this.mesh.geometry = g;
  }

  reserve(n) {
    if (n <= this.capacity) return;
    let cap = this.capacity;
    while (cap < n) cap *= 2;
    this.capacity = cap;
    this._make(cap);
  }

  commit() {
    const n = this.count;
    this.geometry.instanceCount = n;
    this.mesh.visible = n > 0;
    if (n > 0) {
      this.buffer.clearUpdateRanges();
      this.buffer.addUpdateRange(0, n * 4);
      this.buffer.needsUpdate = true;
    }
  }

  dispose() {
    this.mesh.removeFromParent();
    this.geometry.dispose();
    this.material.dispose();
  }
}

export class PeopleRenderer {
  /**
   * @param {import('three').Scene} scene
   * @param {Object} uniforms shared uniforms (`uTime` from `ctx.env.uniforms`)
   * @param {number} [capacity]
   */
  constructor(scene, uniforms, capacity = 256) {
    const flat = new DataTexture(new Uint8Array([128, 128, 255, 128]), 1, 1);
    flat.needsUpdate = true;
    const u = { uTime: uniforms.uTime, uPedShape: { value: flat }, uPedCloth: { value: flat }, uSkyHorizon: uniforms.uSkyHorizon || { value: [0.6, 0.65, 0.7] }, uNight: uniforms.uNight || { value: 0 } };
    this.uniforms = u;
    /** @type {FigureLod[]} */
    this.lods = [0, 1, 2, 3].map((l) => new FigureLod(l, l === 0 ? 64 : capacity, u, scene));
    this.umbrellas = new Umbrellas(64, u, scene);
    this.shadows = new Shadows(capacity, scene);
  }

  /**
   * The heads, the hair and the folds of the near levels (worker task `people.tables`).
   * @param {{shapes: {data: Float32Array, width: number, height: number}, cloth?: {data: Uint8Array, size: number}}} t
   */
  setTables(t) {
    const u = this.uniforms;
    const old = [u.uPedShape.value, u.uPedCloth.value];
    const shape = new DataTexture(t.shapes.data, t.shapes.width, t.shapes.height, undefined, FloatType);
    shape.minFilter = shape.magFilter = NearestFilter;
    shape.generateMipmaps = false;
    shape.needsUpdate = true;
    u.uPedShape.value = shape;
    if (t.cloth) {
      const c = new DataTexture(t.cloth.data, t.cloth.size, t.cloth.size);
      c.wrapS = RepeatWrapping;
      c.wrapT = ClampToEdgeWrapping;
      c.magFilter = LinearFilter;
      c.minFilter = LinearMipmapLinearFilter;
      c.generateMipmaps = true;
      c.anisotropy = 4;
      c.needsUpdate = true;
      u.uPedCloth.value = c;
    }
    for (const x of old) if (x !== u.uPedShape.value && x !== u.uPedCloth.value) x.dispose();
    for (const l of this.lods) l.ready = true;
  }

  /** Cast shadows from the close level (costs one draw call per shadow cascade). */
  setCastShadows(on) {
    this.lods[0].mesh.castShadow = !!on;
    this.lods[1].mesh.castShadow = false;
  }

  commit() {
    for (const l of this.lods) l.commit();
    this.umbrellas.commit();
    this.shadows.commit();
  }

  /** Draw calls and triangles of the last commit. */
  stats() {
    let draws = 0;
    let tris = 0;
    for (const l of this.lods) {
      if (l.count > 0) {
        draws++;
        tris += l.count * l.triangles;
      }
    }
    if (this.umbrellas.count) {
      draws++;
      tris += this.umbrellas.count * this.umbrellas.triangles;
    }
    if (this.shadows.count) {
      draws++;
      tris += this.shadows.count * 2;
    }
    const L = this.lods;
    return { draws, triangles: tris, lod0: L[0].count, lod1: L[1].count, lod2: L[2].count, lod3: L[3].count, umbrellas: this.umbrellas.count };
  }

  dispose() {
    this.uniforms.uPedShape.value.dispose();
    this.uniforms.uPedCloth.value.dispose();
    for (const l of this.lods) l.dispose();
    this.umbrellas.dispose();
    this.shadows.dispose();
  }
}
