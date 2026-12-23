/**
 * Drawing the people: one draw call per level of detail however many there are, plus umbrellas and soft
 * contact shadows.
 *
 * - four instanced figure meshes (model.js levels 0..3) sharing one vertex shader: it builds the
 *   skeleton of every instance from its body (height, build, sex, age), poses it (walking, running,
 *   standing with weight shifts and a turning head, sitting; arm poses for phones, umbrellas, bags, flags)
 *   and moves each vertex with its bone; colours come from sixteen per-instance slots. Every person walks
 *   a little differently (stride, arm swing, posture, toe-out, hip sway: from the seed);
 * - the close and middle levels paint what geometry would waste triangles on, from the bone-local position
 *   in the fragment shader: eyes, brows, lips and nostrils (close only, faded out by 16 m), strands of hair,
 *   the quilting of down jackets and coats (a real bump: lit relief), zips, hems and cuffs, a faint weave;
 * - one instanced umbrella (only the people holding one pay for it);
 * - one instanced soft shadow disc under every figure (a decal), which grounds the crowd at any distance.
 *
 * The simulation writes `STRIDE` floats per figure (look.js `LAYOUT`) into the arrays of `lods[i]` and calls
 * `commit()`. Lit materials (Lambert) extended through core/shader.js: fog, received shadows and tone mapping
 * apply; the close level casts shadows into the sun's cascades when `castShadows` is on.
 */
import {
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
import { STRIDE, UMB_STRIDE } from './look.js';
import { BIKE, SCOOTER, ACT, DOVE_HOLD, PUSH_X, DOVE_UP } from './rig.js';

/** GLSL shared by the figure materials (colour, depth). */
export const FIGURE_VERT_HEADER = /* glsl */ `
attribute vec4 aInfo;
attribute vec3 aMorph;
attribute vec3 aHeavy;
attribute vec4 iA;
attribute vec4 iB;
attribute vec4 iC;
attribute vec4 iD;
attribute vec4 iE;
attribute vec4 iF0;
attribute vec4 iF1;
attribute vec4 iF2;
attribute vec4 iF3;
uniform float uTime;
varying vec3 vPedCol;
varying vec3 vPedLoc;
flat varying vec4 vPedTag;
flat varying vec3 vPedSkin;
flat varying vec3 vPedHair;
flat varying vec3 vPedMF;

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
vec4 pedFootPath(float p, float S, float D, float lift, float toe) {
  float reach = S * D;
  if (p < D) {
    float u = p / D;
    float heel = 1.0 - smoothstep(0.0, 0.18, u);
    float rise = smoothstep(0.5, 1.0, u);
    float ang = 0.78 * rise * rise;
    float f = reach * (0.44 - u) + toe * (1.0 - cos(ang));
    float y = toe * sin(ang);
    return vec4(f, y, 0.3 * heel - ang, 1.0);
  }
  float w = (p - D) / (1.0 - D);
  float e = w * w * (3.0 - 2.0 * w);
  float f0 = reach * (0.44 - 1.0) + toe * (1.0 - cos(0.78));
  float f1 = reach * 0.44;
  float f = mix(f0, f1, e);
  float y = toe * sin(0.78) * (1.0 - w) * (1.0 - w) + lift * sin(3.14159265 * pow(w, 0.7));
  float pitch = mix(-0.78, 0.3, smoothstep(0.0, 0.75, w));
  return vec4(f, y, pitch, 0.0);
}

// Arm pose for a code: x shoulder flexion, y elbow flexion, z abduction (outwards positive), w wrist.
// sw: the walking swing of this arm (-1 back .. 1 forward), amp: its amplitude, t: time.
// swl: the swing a moment earlier (the forearm lags the upper arm), eb: this person's resting elbow bend.
vec4 pedArm(int code, float sw, float swl, float amp, float run, float t, float bulk, float eb) {
  float abd0 = 0.07 + 0.1 * bulk;
  vec4 swing = vec4(amp * sw + 0.03, eb + amp * 0.7 * max(0.0, swl) + run * 1.25, abd0 + 0.04 * amp * max(0.0, -sw), 0.1);
  if (code == 1) return vec4(0.15, 2.1, 0.05, 0.25);             // phone in front of the chest
  if (code == 2) return vec4(1.15, 2.75, 0.2, 0.2);              // phone at the ear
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
  if (code == 2) return -0.1;
  if (code == 8) return -1.25;
  if (code == 9) return -1.4;
  if (code == 12) return -0.6;
  return 0.0;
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
  float hipY0 = H * mix(${(SKEL.hip / SKEL.height).toFixed(4)}, 0.47, child);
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
  float lift = mix(0.05 + 0.035 * spd, 0.26, run) * legS;
  float toe = 0.13 * kH;

  vec4 fl = pedFootPath(fract(ph), S, D, lift, toe);
  vec4 fr = pedFootPath(fract(ph + 0.5), S, D, lift, toe);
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
  float sitTh = 1.48;
  float sitKn = 1.5;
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

  float sway = walk * (1.0 - run) * 0.022 * kH * (1.0 + 0.45 * fem) * sin(6.2831853 * ph) + (1.0 - walk) * (1.0 - sitW) * (1.0 - ride) * 0.018 * shift * kH;
  float pelYaw = -walk * (0.07 + 0.04 * run) * cos(6.2831853 * ph);
  float pelRoll = walk * (1.0 - run) * 0.035 * (1.0 + 0.6 * fem) * sin(6.2831853 * ph);
  float lean = -(walk * (0.035 + 0.025 * min(spd, 2.0)) + run * 0.13 + old * 0.22 + iE.w + gPost * (1.0 - sitW)) + sitW * 0.08 - low * 0.3;
  vec3 pelvisPos = vec3(sway, hipY, pelZ);
  mat3 Rp = pedRy(pelYaw) * pedRz(pelRoll);
  mat3 Rt = Rp * pedRy(-pelYaw * 1.6) * pedRz(-pelRoll * 1.4) * pedRx(lean);
  vec3 waist = pelvisPos + Rp * vec3(0.0, ${SKEL.waist} * trunkS, 0.0);
  skirtA = vec3(0.0);
  sc = vec3(1.0);

  // thigh angles of both legs (the skirt follows them)
  float thL; float knL; float thR; float knR;
  pedIK(fl.x, hipY - ankle - fl.y, Lt, Ls, thL, knL);
  pedIK(fr.x, hipY - ankle - fr.y, Lt, Ls, thR, knR);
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
    sc = vec3(wid * thin, p0.y > 0.0 ? trunkS : legS, wid * thin);
    return;
  }
  if (bone == ${BONE.TORSO}) {
    R = Rt;
    T = waist;
    sc = vec3(wid * thin, trunkS, wid * thin);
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
    float pitch = old * 0.17 - down + walk * 0.04 - sitW * 0.05;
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
    R = Rt * pedRz(roll) * pedRy(look - pelYaw * 0.3) * pedRx(pitch - lean * 0.6);
    T = waist + Rt * vec3(0.0, ${SKEL.torso} * trunkS, 0.0);
    sc = vec3(headS);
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
    sc = vec3(wid * mix(thin, max(thin, min(1.05 * half0, 1.0)), slim), p0.y < 0.0 ? len * kH : trunkS, wid * mix(thin, max(thin, min(half0, 1.0)), slim));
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
    vec3 hip = pelvisPos + Rp * vec3(side * ${SKEL.hipHalf} * wid * mix(1.0, 1.12, fem), 0.0, 0.0);
    mat3 Rth = Rp * pedRz(splay) * pedRx(th);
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
    R = Rp * pedRz(splay) * pedRy(-side * (0.03 + 0.1 * fract(seed * 2.37))) * pedRx(pitch);
    T = knee + Rsh * vec3(0.0, -Ls, 0.0);
    sc = vec3(kH * (1.0 - 0.08 * child) * (1.0 - 0.06 * fem));
    return;
  }
  // arms
  bool left = bone == ${BONE.UARM_L} || bone == ${BONE.FARM_L} || bone == ${BONE.HAND_L};
  float side = left ? -1.0 : 1.0;
  float codeF = left ? floor(iD.z / 16.0) : mod(iD.z, 16.0);
  int code = int(codeF + 0.5);
  float opp = left ? fract(ph + 0.5) : fract(ph);
  float sw = cos(6.2831853 * opp);
  float swl = cos(6.2831853 * (opp - 0.07));
  float amp = walk * mix((0.16 + 0.12 * min(spd, 2.0)) * gArm, 0.55, run);
  vec4 a = pedArm(code, sw, swl, amp, run, t, bulk, 0.1 + 0.16 * fract(seed * 11.3));
  // sitting: hands on the lap unless the pose says otherwise
  // (the upper arm a little forward, the forearm along the thigh: the hands rest on the lap, over the knees' half)
  // (a bag held in the hand is put on the seat: render the hand on the lap too)
  if (code == 0 || code == 13 || code == 5) a = mix(a, vec4(0.17, 0.97, -0.05, 0.1), sitW);
  // standing still: let the swinging arms hang
  // (each a little differently: a straight, stiff, identical hang reads as a row of dolls)
  float pedEb = fract(seed * 11.3);
  if (code == 0) a = mix(vec4(0.02 + 0.06 * fract(seed * 5.71), 0.12 + 0.2 * pedEb, 0.06 + 0.1 * bulk, 0.08 + 0.1 * pedEb), a, max(walk, sitW));
  float shX = (${SKEL.shoulderHalf} - 0.024 * fem + 0.025 * hv) * wid * thin;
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
    grip = act == ${ACT.PUSH};
    tgt = pelvisPos + pedActHand(act, side, t) * kH;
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
  }
  mat3 Rua = Rt * pedRz(side * a.z) * pedRy(-side * armYaw) * pedRx(a.x);
  if (bone == ${BONE.UARM_L} || bone == ${BONE.UARM_R}) {
    R = Rua;
    T = sh;
    sc = vec3(limb * mix(1.0, 0.88, fem), armS, limb * mix(1.0, 0.88, fem));
    return;
  }
  mat3 Rfa = Rua * pedRz(-side * pedFin(code)) * pedRx(a.y) * pedRy(-side * 0.25 * clamp(a.y, 0.0, 1.0));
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

/**
 * The body of the vertex extension: computes `transformed`, `objectNormal` and `vPedCol`.
 * @param {number} lod
 */
function poseCode(lod) {
  return /* glsl */ `
  int pedBone = int(aInfo.x + 0.5);
  int pedRegion = int(aInfo.y + 0.5);
  int pedMask = int(round(aInfo.z));
  int pedFlags = int(round(iD.x));
  // the peaked cap is CAP and TRICORN together (model.js pieceShown): then neither the baseball cap nor the tricorn
  bool pedPeak = (pedFlags & ${FEAT.PEAKED}) == ${FEAT.PEAKED};
  // further away the headscarf and the baseball cap are a knitted hat; the peaked cap has its own far shape
  ${lod > 0 ? `if (!pedPeak && (pedFlags & ${FEAT.HEADSCARF | FEAT.CAP}) != 0) pedFlags |= ${FEAT.BEANIE};` : ''}
  bool pedHidden = pedMask != 0 && (pedFlags & pedMask) == 0;
  if (pedMask == ${FEAT.PEAKED}) pedHidden = !pedPeak;
  else if (pedPeak && (pedMask == ${FEAT.CAP} || (pedMask & ${FEAT.TRICORN}) != 0)) pedHidden = true;
  ${
    lod < 2
      ? `// the hussar's shako is BEANIE and TRICORN together; a courtier's powdered head (TRICORN and WIG) is bare
  bool pedShako = !pedPeak && (pedFlags & ${FEAT.SHAKO}) == ${FEAT.SHAKO};
  if (pedMask == ${FEAT.SHAKO}) pedHidden = !pedShako;
  else if (pedShako && (pedMask == ${FEAT.BEANIE} || pedMask == ${FEAT.TRICORN})) pedHidden = true;
  if (pedMask == ${FEAT.TRICORN} && (pedFlags & ${FEAT.WIG}) != 0) pedHidden = true;`
      : ''
  }
  // a headscarf covers all the hair
  ${lod < 3 ? `if (pedRegion == ${REGION.HAIR} && pedMask != ${FEAT.BEARD} && (int(round(iD.x)) & ${FEAT.HEADSCARF}) != 0) pedHidden = true;` : ''}
  vec3 pedP = position + aMorph * iC.z + aHeavy * clamp((iC.y - 1.0) / 0.35, 0.0, 1.0);
  // under the peaked service cap the bun is worn low, at the nape (look.js serviceHair)
  if (pedPeak && pedMask == ${FEAT.HAIR_BUN}) pedP += vec3(0.0, -0.112, 0.018);
  // a jacket that covers the hips (the hips slot carries the top's colour and there is no coat tail): its hem
  // drops over the tops of the thighs, and the pelvis under it shows the trousers
  bool pedLong = ${lod < 3 ? 'true' : 'false'} && (pedFlags & ${FEAT.SKIRT}) == 0 && pedSlot(${REGION.HIPS}) == pedSlot(${REGION.TOP});
  if (pedLong && pedBone == ${BONE.TORSO} && pedRegion == ${REGION.TOP} && pedMask == 0 && position.y < -0.05) {
    pedP.y -= 0.11;
    pedP.x *= 1.1;
    pedP.z = 0.006 + (pedP.z - 0.006) * 1.14;
  }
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
  vec3 pedN = normalize(normal / pedSc);
  vec3 pedLocal = pedP * pedSc;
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
  float pedQuilt = (iD.w > 0.6 && fract(iE.y * 5.31) < 0.62) ? 1.0 : 0.0;
  float pedInfl = 0.0;
  bool pedCloth = pedRegion == ${REGION.TOP} || pedRegion == ${REGION.INNER} || pedRegion == ${REGION.UARM} || pedRegion == ${REGION.FARM} || pedRegion == ${REGION.HIPS} || pedRegion == ${REGION.SKIRT};
  if (pedCloth) pedInfl = 0.032 * iD.w + 0.012 * pedQuilt;
  else if (pedRegion == ${REGION.THIGH} || pedRegion == ${REGION.SHIN}) pedInfl = 0.006 * iD.w;
  if (pedBone == ${BONE.TORSO} && pedMask != 0 && pedMask != ${FEAT.COLLAR}) {
    // straps, bags and the scarf's end lie on the clothes: they move out with them, along the body's normal
    // (a strap is a single face whose normal is the body's: over the shoulder it rises with the cloth)
    float pedLay = (0.032 * iD.w + 0.012 * pedQuilt) * iC.x / 1.75;
    if (pedRegion == ${REGION.STRAP}) pedLocal += normal * (pedLay + 0.002);
    else {
      vec2 pedOut = vec2(pedP.x * 34.6, pedP.z * 69.4);
      pedOut /= max(length(pedOut), 1e-4);
      pedLocal.xz += pedOut * pedLay;
    }
  }
  if (pedBone == ${BONE.HEAD} || (pedMask != 0 && pedMask != ${FEAT.COLLAR} && pedMask != ${FEAT.SKIRT})) pedInfl = 0.0;
  pedLocal += normal * pedInfl * iC.x / 1.75;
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
  if (pedMask == ${FEAT.HANDBAG} && pedSitW > 0.0) {
    // a sitter puts the bag held in the hand on the seat beside the left hip (the hand goes to the lap)
    float pedKs = smoothstep(0.35, 0.9, pedSitW);
    float pedKh = iC.x / 1.75;
    vec3 pedOn = vec3(-0.3 * pedKh, 0.45 * mix(1.0, 0.85, iC.w) + 0.28 * pedSc.y, 0.02);
    pedBody = mix(pedBody, pedLocal + pedOn, pedKs);
    pedN = normalize(mix(pedN, pedN0, pedKs));
  }
  float pedFade = iE.z;
  mat3 pedYaw = pedRy(iA.w);
  vec3 pedTransformed = pedHidden ? iA.xyz : iA.xyz + pedYaw * (pedBody * pedFade);
  vec3 objectNormal = pedYaw * pedN;
  // colour
  vec3 pedSkin = pedUnpack(iF0.x);
  vec3 pedHair = pedUnpack(iF0.y);
  vec3 pedBag = pedUnpack(iF2.w);
  int pedSlotR = (pedLong && pedRegion == ${REGION.HIPS}) ? ${REGION.THIGH} : pedRegion;
  ${
    lod === 3
      ? `// the far capsule has no hat pieces: its crown takes the colour of what is worn on the head (a peaked cap
  // stays the white or dark top it was a level nearer, a knitted hat its own colour)
  if (pedRegion == ${REGION.HAIR} && (pedFlags & ${FEAT.BEANIE | FEAT.CAP | FEAT.HEADSCARF | FEAT.TRICORN}) != 0) pedSlotR = ${REGION.HAT};`
      : ''
  }
  vec3 pedCol = pedRegion < 16 ? pedUnpack(pedSlot(pedSlotR)) : pedFixed(pedRegion, pedSkin, pedHair, pedBag);
  // the shade of a jacket's hem is not there on a coat: its tail (the skirt piece) carries on below the waist
  float pedAo = aInfo.w;
  if ((pedFlags & ${FEAT.SKIRT}) != 0 && pedBone == ${BONE.TORSO} && pedRegion == ${REGION.TOP} && pedMask == 0 && position.y < 0.0) pedAo = 1.0;
  vPedCol = pedCol * pedAo;
  vPedLoc = pedP;
  vPedTag = vec4(float(pedBone), float(pedRegion), iD.w + 4.0 * pedQuilt, iE.y);
  vPedSkin = pedSkin;
  vPedHair = pedHair;
  vPedMF = vec3(float(pedMask), float(pedFlags), pedLong ? 1.0 : 0.0);
`;
}

/** Fragment declarations and helpers of the figure materials. */
const FIGURE_FRAG_HEADER = /* glsl */ `
varying vec3 vPedCol;
varying vec3 vPedLoc;
flat varying vec4 vPedTag;
flat varying vec3 vPedSkin;
flat varying vec3 vPedHair;
flat varying vec3 vPedMF;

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

/**
 * Painted detail (see the header): `PED_DETAIL` 2 close (face, hair, cloth), 1 middle (cloth only), 0 none.
 * Works in the canonical bone frame of model.js: the head centre is (0, 0.18, -0.008), the eyes at
 * x = +-0.031, 0.0115 above it, the mouth 0.052 below.
 */
const FIGURE_FRAG_DETAIL = /* glsl */ `
  diffuseColor.rgb *= vPedCol;
  float pedBumpH = 0.0;
#if PED_DETAIL > 0
  {
    int pb = int(vPedTag.x + 0.5);
    int pr = int(vPedTag.y + 0.5);
    int pmask = int(vPedMF.x + 0.5);
    int pflags = int(vPedMF.y + 0.5);
    float quilt = step(2.0, vPedTag.z);
    float bulk = vPedTag.z - 4.0 * quilt;
    vec3 q = vPedLoc;
    // the size of a pixel on the figure (metres): painted features never get finer than it (no flicker)
    float px = length(fwidth(q));
    float dist = length(vViewPosition);
    float nearK = 1.0 - smoothstep(9.0, 16.0, dist);
    float midK = 1.0 - smoothstep(30.0, 50.0, dist);
    vec3 col = diffuseColor.rgb;
    // who is in costume (life.md 6.5): 1 "Peter I" (the tricorn), 2 a hussar (the shako), 3 a courtier in his wig
    int costume = (pflags & ${FEAT.PEAKED}) == ${FEAT.TRICORN} ? ((pflags & ${FEAT.WIG}) != 0 ? 3 : (pflags & ${FEAT.BEANIE}) != 0 ? 2 : 1) : 0;
    const vec3 PED_GOLD = vec3(0.62, 0.38, 0.07);
    bool cloth = pr == ${REGION.TOP} || pr == ${REGION.UARM} || pr == ${REGION.FARM} || pr == ${REGION.HIPS} || pr == ${REGION.SKIRT};
    if (pb == ${BONE.HEAD} && pr == ${REGION.SKIN}) {
      float dy = q.y - 0.18;
      float ax = abs(q.x);
      float fr = 1.0 - smoothstep(-0.07, -0.035, q.z);
      // living skin: warmer cheeks, nose, lips and ears, a little shade under the jaw
      vec2 ck = vec2((ax - 0.04) / 0.022, (dy + 0.024) / 0.02);
      vec2 nk = vec2(q.x / 0.011, (dy + 0.014) / 0.02);
      float ear = smoothstep(0.066, 0.076, ax) * (1.0 - smoothstep(0.018, 0.04, abs(dy + 0.006)));
      float warm = clamp(0.75 * exp(-dot(ck, ck)) * fr + 0.55 * exp(-dot(nk, nk)) * fr + 0.45 * ear, 0.0, 1.0);
      col *= mix(vec3(1.0), vec3(1.06, 0.9, 0.86), warm * midK);
      col *= 1.0 - 0.12 * (1.0 - smoothstep(-0.1, -0.07, dy)) * midK;
      // the features seen from afar: eye sockets, the line of the brows and the mouth as soft shadows, as
      // broad as a pixel at least (the close level paints them sharp below)
      float farF = (1.0 - nearK) * midK * fr;
      if (farF > 0.0) {
        float pw = 0.35 * px;
        vec2 ee = vec2((ax - 0.031) / (0.0125 + pw), (dy - 0.0115) / (0.0055 + pw));
        float eyeF = (1.0 - smoothstep(0.3, 1.0, dot(ee, ee))) * min(1.0, 0.0075 / max(pw, 0.0075));
        vec2 bb = vec2((ax - 0.032) / (0.017 + pw), (dy - 0.029) / (0.0035 + pw));
        float browF = (1.0 - smoothstep(0.3, 1.0, dot(bb, bb))) * min(1.0, 0.005 / max(pw, 0.005));
        vec2 mm = vec2(q.x / (0.016 + pw), (dy + 0.052) / (0.0035 + pw));
        float mouthF = (1.0 - smoothstep(0.3, 1.0, dot(mm, mm))) * min(1.0, 0.005 / max(pw, 0.005));
        col *= 1.0 - farF * (0.62 * eyeF + 0.32 * mouthF);
        col = mix(col, vPedHair * 0.4, farF * 0.6 * browF);
      }
    }
#if PED_DETAIL > 1
    if (pb == ${BONE.HEAD} && pr == ${REGION.SKIN} && q.z < -0.05 && nearK > 0.0) {
      float dy = q.y - 0.18;
      float ax = abs(q.x);
      // eyes: a dark almond, the iris darkest, the whites barely lighter than the shaded skin
      vec2 e = vec2((ax - 0.031) / 0.0105, (dy - 0.0115) / 0.005);
      float eye = 1.0 - smoothstep(0.7, 1.0, dot(e, e));
      vec2 ir = vec2((ax - 0.0305) / 0.0053, (dy - 0.011) / 0.0055);
      float iris = 1.0 - smoothstep(0.5, 1.0, dot(ir, ir));
      vec3 eyeCol = mix(vec3(0.42, 0.4, 0.38) * (0.4 + dot(vPedSkin, vec3(0.3, 0.5, 0.2))), vec3(0.025, 0.018, 0.014), iris);
      // the upper lid: a dark line over the eye, and a soft shadow of the lid fold above it
      float lid = (1.0 - smoothstep(0.0011, 0.0021 + px, abs(dy - 0.0115 - 0.0046 * (1.0 - min(e.x * e.x, 1.0))))) * (1.0 - smoothstep(0.9, 1.15, abs(e.x)));
      vec2 fo = vec2((ax - 0.031) / 0.014, (dy - 0.0185) / 0.004);
      float fold = 1.0 - smoothstep(0.3, 1.0, dot(fo, fo));
      col = mix(col, eyeCol, eye * nearK);
      col *= 1.0 - (0.55 * lid + 0.12 * fold) * nearK;
      // brows: hair colour, darker, arched, thinning towards the temples
      float bx = (ax - 0.032) / 0.018;
      float by = dy - 0.0305 - 0.0045 * (1.0 - bx * bx);
      float brow = (1.0 - smoothstep(0.7, 1.0, abs(bx))) * (1.0 - smoothstep(0.0013 + 0.0007 * (1.0 - bx), 0.0032 + px, abs(by)));
      col = mix(col, vPedHair * 0.5, brow * 0.85 * nearK);
      // lips: the upper one darker, the lower one catching the light, and the line between them
      vec2 lp = vec2(q.x / 0.019, (dy + 0.0525) / 0.0062);
      float lip = 1.0 - smoothstep(0.55, 1.0, dot(lp, lp));
      col *= mix(vec3(1.0), dy > -0.052 ? vec3(0.78, 0.55, 0.52) : vec3(0.88, 0.66, 0.62), lip * nearK);
      col *= 1.0 - 0.45 * nearK * (1.0 - smoothstep(0.0005, 0.0013 + px, abs(dy + 0.052))) * (1.0 - smoothstep(0.014, 0.018, ax));
      // the moustache of "Peter I" and of the hussar, turned up at the ends
      if (costume == 1 || costume == 2) {
        float mx = ax / 0.026;
        float my = dy + 0.0415 - 0.006 * mx * mx;
        col = mix(col, vPedHair * 0.45, (1.0 - smoothstep(0.8, 1.0, mx)) * (1.0 - smoothstep(0.0032 * (1.25 - 0.8 * mx), 0.0032 * (1.25 - 0.8 * mx) + px, abs(my))) * nearK);
      }
      // nostrils
      vec2 ns = vec2((ax - 0.0075) / 0.0035, (dy + 0.0285) / 0.0022);
      col *= 1.0 - 0.45 * nearK * (1.0 - smoothstep(0.4, 1.0, dot(ns, ns)));
    }
    if (pr == ${REGION.HAIR} && pmask != ${FEAT.BEARD}) {
      // strands radiating from the whorl of the crown (a little behind the top): up and back from the hairline
      // of the forehead, down at the sides and the nape; a little wavy
      vec2 hq = q.xz - vec2(0.0, 0.022);
      if (dot(hq, hq) > 1e-8) {
        float ang = atan(hq.x, hq.y);
        float st = sin(ang * 55.0 + sin(q.y * 70.0 + ang * 3.0) * 1.6);
        float st2 = sin(ang * 131.0 - q.y * 40.0);
        col *= mix(1.0, 0.9 + 0.08 * st + 0.04 * st2, max(nearK, 0.35 * midK));
      }
      // a parting: scalp showing along a fine line from the forehead back towards the crown (on one side, or in
      // the middle for some long hair)
      float sd = vPedTag.w * 7.31;
      float pp = (pmask == ${FEAT.HAIR_SHORT} ? 0.022 : fract(sd) < 0.4 ? 0.0 : 0.02) * (fract(sd * 3.1) < 0.5 ? 1.0 : -1.0);
      float part = (1.0 - smoothstep(0.0008, 0.0018 + px, abs(q.x - pp))) * smoothstep(0.05, 0.075, q.y - 0.18) * (1.0 - smoothstep(-0.01, 0.03, q.z)) * step(fract(sd * 1.7), 0.7);
      col = mix(col, vPedSkin * 0.7, part * 0.75 * nearK);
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
    // the open front of a down jacket keeps the relief of its edges (no seam of the bump at the border)
    bool innerQ = pr == ${REGION.INNER} && quilt > 0.5;
    if ((cloth || innerQ || (costume == 2 && pr == ${REGION.INNER})) && midK > 0.0) {
      // the weave and the slack of cloth: a faint, irregular variation
      col *= 1.0 + 0.035 * midK * sin(q.x * 37.0 + q.y * 23.0) * sin(q.z * 41.0 - q.y * 19.0);
      if (quilt > 0.5) {
        // down jackets and coats: puffed bands round the body and the sleeves, darker in the seams
        float qb = fract(q.y / 0.085 + 0.3);
        float puff = pow(max(sin(qb * 3.14159265), 0.0), 0.55);
        pedBumpH = 0.006 * puff * midK;
        if (cloth) col *= mix(0.72, 1.04, mix(1.0, puff, midK));
      } else if (pb == ${BONE.TORSO} && pr == ${REGION.TOP} && bulk > 0.2 && q.z < -0.03) {
        // the zip or the buttoned edge of a jacket or a coat down the middle of the front
        float zl = 1.0 - smoothstep(0.0015, 0.0035, abs(q.x));
        col *= 1.0 - 0.35 * zl * midK;
        pedBumpH = -0.002 * zl * midK;
      }
      // the hem of a jacket and the cuffs of long sleeves; a coat (its tail is the skirt piece) has its hem
      // lower down, so the waist shows no step of tone
      if (pb == ${BONE.TORSO} && pr == ${REGION.TOP} && (pflags & ${FEAT.SKIRT}) == 0 && q.y < (vPedMF.z > 0.5 ? -0.168 : -0.05)) col *= mix(1.0, 0.88, midK);
      if (pb == ${BONE.FARM_L} || pb == ${BONE.FARM_R}) {
        float sleeve = step(0.06, length(vPedCol - vPedSkin));
        float cuff = (1.0 - smoothstep(-0.236, -0.228, q.y)) * sleeve;
        col *= 1.0 - 0.16 * cuff * midK;
        pedBumpH += 0.0025 * cuff * midK;
        // the wide cuffs of the costumes: red for "Peter I", blue under a gold chevron for the hussar, a pair of
        // gold braids for the courtier
        if (costume > 0) {
          float cuffK = (1.0 - smoothstep(-0.142, -0.138, q.y)) * sleeve;
          if (costume == 1) col = mix(col, vec3(0.366, 0.016, 0.025), cuffK);
          else if (costume == 2) {
            col = mix(col, vec3(0.018, 0.045, 0.16), cuffK);
            col = mix(col, PED_GOLD, (1.0 - smoothstep(0.004, 0.004 + px, abs(q.y + 0.13 + 0.5 * abs(q.x)))) * sleeve * midK);
          } else col = mix(col, PED_GOLD, (1.0 - smoothstep(0.0045, 0.0045 + px, min(abs(q.y + 0.142), abs(q.y + 0.2)))) * cuffK * midK);
        }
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
          if (costume == 1) gold = max(tail && q.y < -0.16 ? 0.0 : btn, 1.0 - smoothstep(0.003, 0.003 + px, abs(ax - (tail ? 0.003 : edge + 0.004))));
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
#endif
  {
    // Black cloth is not black: worn wool, denim and leather send back 4-6 % of the light, and a black coat in the sun
    // reads 20-27 of 255 in photographs, its folds visible. The dyes of look.js go down to 1 %: lift those, not skin.
    // (the pattern of a sole or a seam can go below zero: exp of it would be a lamp on the shoe)
    diffuseColor.rgb = max(diffuseColor.rgb, vec3(0.0));
    float pl = dot(diffuseColor.rgb, vec3(0.2126, 0.7152, 0.0722));
    diffuseColor.rgb += vec3(0.048, 0.048, 0.0495) * exp(-pl / 0.02) * (distance(vPedCol, vPedSkin) < 0.004 ? 0.0 : 1.0);
  }
`;

/** Skin catches light softly: warmer, lighter shade (light scattered under the skin). After the lights. */
const FIGURE_FRAG_SKIN = /* glsl */ `
#if PED_DETAIL > 0
  {
    int ps = int(vPedTag.y + 0.5);
    if (ps == ${REGION.SKIN} || (ps == ${REGION.HANDS} && length(vPedCol - vPedSkin) < 0.06)) {
      reflectedLight.indirectDiffuse *= vec3(1.22, 1.07, 0.97);
      reflectedLight.directDiffuse *= vec3(1.02, 0.99, 0.97);
    } else {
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
  }
#endif
`;

function figureExtension(lod, uniforms) {
  return {
    id: 'vw-people-' + lod,
    uniforms,
    defines: { PED_DETAIL: lod === 0 ? 2 : lod === 1 ? 1 : 0 },
    vertexHeader: FIGURE_VERT_HEADER,
    vertex: {
      beginnormal_vertex: { replace: poseCode(lod) },
      begin_vertex: { replace: 'vec3 transformed = pedTransformed;' },
    },
    fragmentHeader: FIGURE_FRAG_HEADER,
    fragment: { color_fragment: FIGURE_FRAG_DETAIL, normal_fragment_maps: FIGURE_FRAG_BUMP, lights_fragment_end: FIGURE_FRAG_SKIN },
  };
}

/** Depth material for shadows: the same vertex code, no colour. */
function depthExtension(lod, uniforms) {
  return {
    id: 'vw-people-depth-' + lod,
    uniforms,
    vertexHeader: FIGURE_VERT_HEADER,
    vertex: {
      begin_vertex: { replace: poseCode(lod) + '\n  vec3 transformed = pedTransformed;' },
    },
  };
}

/** Geometry with the instanced, interleaved per-figure attributes. */
function figureGeometry(fig, capacity) {
  const g = new InstancedBufferGeometry();
  g.setIndex(new BufferAttribute(fig.index, 1));
  g.setAttribute('position', new BufferAttribute(fig.position, 3));
  g.setAttribute('normal', new BufferAttribute(fig.normal, 3));
  g.setAttribute('aInfo', new BufferAttribute(fig.info, 4));
  g.setAttribute('aMorph', new BufferAttribute(fig.morph, 3));
  g.setAttribute('aHeavy', new BufferAttribute(fig.heavy, 3));
  const data = new Float32Array(capacity * STRIDE);
  const buf = new InstancedInterleavedBuffer(data, STRIDE, 1);
  buf.setUsage(DynamicDrawUsage);
  const names = ['iA', 'iB', 'iC', 'iD', 'iE', 'iF0', 'iF1', 'iF2', 'iF3'];
  names.forEach((n, k) => g.setAttribute(n, new InterleavedBufferAttribute(buf, 4, k * 4)));
  g.instanceCount = 0;
  return { geometry: g, buffer: buf, data };
}

/** One level of detail: its mesh and the array the simulation fills. */
class FigureLod {
  constructor(lod, capacity, uniforms, scene) {
    this.lod = lod;
    this.fig = buildFigure(lod);
    this.triangles = this.fig.triangles;
    this.capacity = capacity;
    const { geometry, buffer, data } = figureGeometry(this.fig, capacity);
    this.geometry = geometry;
    this.buffer = buffer;
    /** Float32Array of `capacity * STRIDE`: write figures here, then set `count`. */
    this.data = data;
    this.count = 0;
    const mat = new MeshLambertMaterial({ color: 0xffffff });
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
    this.mesh.visible = n > 0;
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
    const u = { uTime: uniforms.uTime };
    /** @type {FigureLod[]} */
    this.lods = [0, 1, 2, 3].map((l) => new FigureLod(l, l === 0 ? 64 : capacity, u, scene));
    this.umbrellas = new Umbrellas(64, u, scene);
    this.shadows = new Shadows(capacity, scene);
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
    for (const l of this.lods) l.dispose();
    this.umbrellas.dispose();
    this.shadows.dispose();
  }
}
