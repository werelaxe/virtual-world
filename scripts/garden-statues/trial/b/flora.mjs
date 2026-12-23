#!/usr/bin/env node
/**
 * Флора (ЛС-57, Г. Мейеринг), the sculpt of position 49 of the Summer Garden: the generator.
 *
 *   node scripts/sculpt/flora.mjs --bake          # the full statue: master mesh and the baked levels
 *   node scripts/sculpt/flora.mjs --voxel=3 --shots=M,C --png=x.png        # a quick look
 *   node scripts/sculpt/flora.mjs --roi=head --voxel=1 --stages=body,head --cam=...   # one region, fine
 *
 * Technique: the kit armature refined in a volume. The figure kit of the city draws a body on a skeleton whose
 * joints are placed for this statue (lib/armature.mjs); the triangle soup becomes a signed distance volume
 * (lib/volume.mjs). The clothes are not shells over that body: each garment is its own piece of clay
 * (lib/clay.mjs), a mass lofted through its silhouettes, with the folds drawn over it as strokes, cut along its
 * own hem and hollowed under its free edges, and then laid over the pieces before it. Head, hair, hands and flowers
 * are carved the same way. The surface is taken off the volume, shaded and simplified (lib/finish.mjs).
 * Everything is deterministic; nothing is read but the kit.
 *
 * Statue frame: origin at the middle of the slab's underside, +y up, +z her front, +x her left; metres.
 * The photographs were for the eyes only: the numbers below were set by looking, and corrected by comparing
 * renders from the same viewpoints with them.
 */
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { performance } from 'node:perf_hooks';
import { kitBody } from './lib/armature.mjs';
import { Volume, voxeliseSoup } from './lib/volume.mjs';
import { Clay, loft, table, noise3 } from './lib/clay.mjs';
import { face, hair, onHead } from './lib/face.mjs';
import { flowerAt } from './lib/flowers.mjs';
import * as fm from './lib/forms.mjs';
import { skin, openness, quickOpenness, shadeCurve, paint, bake, picture, writeMaster } from './lib/finish.mjs';
import { camOf, namedView, PHOTO } from './view.mjs';
import { camera } from './lib/raster.mjs';

const { add, sub, mul, madd, norm, cross, dot, len, lerp, mix, clamp, smooth, frame, tube, sheet, smin, smax } = fm;

/* ------------------------------------------------------------------------------------------- options */

const argv = process.argv.slice(2);
const opt = (name, dflt) => {
  const a = argv.find((s) => s.startsWith(`--${name}=`));
  return a ? a.slice(name.length + 3) : dflt;
};
const flag = (name) => argv.includes(`--${name}`);
const VOX = Number(opt('voxel', 1.5)) / 1000;
const OUT = opt('out', '.shots/sculpt-b/master');
const ROOT = new URL('../../', import.meta.url).pathname;

/** Regions for partial builds: `[lo, hi]`. */
const ROIS = {
  all: [[-0.27, 0, -0.246], [0.43, 2.03, 0.264]],
  head: [[-0.1, 1.6, -0.246], [0.26, 2.03, 0.13]],
  bust: [[-0.27, 1.2, -0.246], [0.43, 2.03, 0.27]],
  hips: [[-0.27, 0.5, -0.225], [0.43, 1.25, 0.27]],
  dress: [[-0.27, 0.4, -0.225], [0.43, 1.65, 0.27]],
  legs: [[-0.27, 0, -0.225], [0.36, 0.95, 0.27]],
  feet: [[-0.27, 0, -0.225], [0.3, 0.4, 0.26]],
  handR: [[-0.27, 0.95, -0.05], [0.03, 1.3, 0.27]],
  handL: [[0.2, 1.3, 0.0], [0.43, 1.62, 0.27]],
  flowers: [[-0.02, 0.85, 0.0], [0.34, 1.1, 0.27]],
  hipL: [[0.15, 0.6, -0.2], [0.4, 1.1, 0.1]],
  waist: [[0.12, 1.1, 0.0], [0.28, 1.35, 0.2]],
};
const roiName = opt('roi', 'all');
const ROI = ROIS[roiName];
if (!ROI) throw new Error(`no region "${roiName}"`);
const STAGES = opt('stages', ''), SKIP = opt('skip', '').split(',');
/** Whether a stage of the build is on (`--stages=a,b` builds only those; `--skip=a,b` leaves some out). */
const on = (name) => (PART ? false : STAGES ? STAGES.split(',').includes(name) : !SKIP.includes(name));

const T0 = performance.now();
const log = (...a) => console.log(`[${((performance.now() - T0) / 1000).toFixed(1).padStart(6)} s]`, ...a);

/** `--part=head` builds the head alone, upright in its own space (the rounds on the face). */
const PART = opt('part', '');
const vol = PART === 'head' ? new Volume([-0.19, -0.17, -0.19], [0.19, 0.21, 0.17], VOX, 0.01) : new Volume(ROI[0], ROI[1], VOX, 0.01);
log(`volume ${vol.nx} x ${vol.ny} x ${vol.nz} = ${(vol.d.length / 1e6).toFixed(1)} M voxels of ${VOX * 1000} mm, region ${roiName}`);
// `--base=x.vol` starts from a block saved with `--save=x.vol` (then build only the stages that are to change)
if (opt('base', '')) { const b = readFileSync(ROOT + opt('base')); vol.d.set(new Float32Array(b.buffer, b.byteOffset, b.length / 4)); }
const STEP = Math.max(0.0012, VOX * 0.8);

/** Splat spheres into the volume: `mode` add | cut, join radius `k`. */
function put(spheres, mode = 'add', k = 0.003) {
  if (!spheres.length) return;
  const [lo, hi] = fm.boundsOfSpheres(spheres);
  const L = vol.layer(lo, hi);
  if (!L.d.length) return;
  L.spheres(spheres);
  vol.merge(L, mode, k);
}
const fn = (lo, hi, f, mode = 'add', k = 0.003) => vol.csg(lo, hi, f, mode, k);

/* ------------------------------------------------------------------------------- the statue's numbers */

/** The slab: width, height, depth. */
const SLAB = { w: 0.45, h: 0.1, d: 0.4 };
const H = 1.87;
/** FLORA in strokes `[x0, y0, x1, y1, half width]`, in metres on the front of the slab. */
const INSCRIPTION = (() => {
  // the letters: `[x0, y0, x1, y1, half width]` in units of their height
  const T = 0.052, L = 0.022, I = [[-0.06, 0, 0.14, 0, L], [-0.06, 1, 0.14, 1, L]];
  const arc = (cx, cy, rx, ry, a0, a1, w0, w1) => Array.from({ length: 14 }, (_, i) => {
    const at = (t) => { const q = ((a0 + (a1 - a0) * t) * Math.PI) / 180; return [cx + rx * Math.cos(q), cy + ry * Math.sin(q)]; };
    const p = at(i / 14), q = at((i + 1) / 14), m = Math.abs(Math.cos(((a0 + (a1 - a0) * (i + 0.5)) / 14 * Math.PI) / 180));
    return [...p, ...q, w0 + (w1 - w0) * m];
  });
  const FACE = {
    F: [0, [[0.04, 0, 0.04, 1, 0.05], ...I, [0.04, 1, 0.55, 1, L], [0.55, 1, 0.57, 0.86, L], [0.04, 0.53, 0.42, 0.53, L], [0.42, 0.6, 0.42, 0.45, L]]],
    L: [0.86, [[0.04, 0, 0.04, 1, 0.05], ...I, [0.04, 0, 0.56, 0, L], [0.56, 0, 0.6, 0.17, L]]],
    O: [1.72, arc(0.42, 0.5, 0.42, 0.5, 0, 360, L, 0.05)],
    R: [2.9, [[0.04, 0, 0.04, 1, 0.05], ...I, [0.04, 1, 0.26, 1, L], ...arc(0.26, 0.76, 0.25, 0.24, -90, 90, L, 0.045), [0.04, 0.52, 0.26, 0.52, L], [0.27, 0.52, 0.66, 0.0, 0.045], [0.66, 0, 0.76, 0.0, L]]],
    A: [3.88, [[0.03, 0, 0.4, 1, L], [0.4, 1, 0.78, 0, 0.05], [0.14, 0.35, 0.65, 0.35, L], [-0.06, 0, 0.13, 0, L], [0.66, 0, 0.88, 0, L]]],
  };
  return Object.values(FACE).flatMap(([x, l]) => l.map((q) => [-0.121 + (q[0] + x) * T, 0.024 + q[1] * T, -0.121 + (q[2] + x) * T, 0.024 + q[3] * T, q[4] * T * 1.15]));
})();

/** The joints of the statue: she stands on her left leg, the hip thrown out to her left, the trunk leaning back. */
const JOINTS = {
  legR: { hip: [0.035, 0.99, 0.0], knee: [-0.04, 0.6, 0.085], ankle: [-0.092, 0.166, -0.03], toe: -29 },
  legL: { hip: [0.175, 1.02, -0.01], knee: [0.13, 0.6, 0.045], ankle: [0.062, 0.166, -0.01], toe: 3 },
  armR: { sh: [-0.076, 1.52, -0.06], el: [-0.146, 1.312, -0.09], wr: [-0.128, 1.168, 0.062] },
  armL: { sh: [0.205, 1.572, -0.06], el: [0.278, 1.265, -0.105], wr: [0.344, 1.376, 0.008] },
  // the axis of the trunk by height: x, z, roll (degrees, + = her left side up), width
  spine: [[0.98, 0.115, -0.012, 7, 1.0], [1.12, 0.118, 0.0, 5, 1.0], [1.28, 0.098, -0.008, 2, 0.98], [1.45, 0.07, -0.03, 1, 0.93], [1.6, 0.056, -0.055, 3, 0.86], [1.68, 0.06, -0.068, 3, 0.86]],
  // `low`: the head is carved upright to a longer canon and set on a little lower than it is made
  head: { c: [0.076, 1.797, -0.07], look: 29, up: -4, tilt: 2.5, hu: 0.136, low: 0.925 },
};
const HEAD = (() => {
  const { c, look, up, tilt, hu, low } = JOINTS.head, D = Math.PI / 180;
  const cy = Math.cos(look * D), sy = Math.sin(look * D), cx = Math.cos(-up * D), sx = Math.sin(-up * D), cz = Math.cos(tilt * D), sz = Math.sin(tilt * D);
  // R = Ry * Rx * Rz
  const X = [cy * cz + sy * sx * sz, cx * sz, -sy * cz + cy * sx * sz], Y = [-cy * sz + sy * sx * cz, cx * cz, sy * sz + cy * sx * cz], Z = [sy * cx, -sx, cy * cx];
  return { c, X, Y, Z, hu, low };
})();
const hp = (x, y, z) => [0, 1, 2].map((k) => HEAD.c[k] + (HEAD.X[k] * x + HEAD.Y[k] * y * HEAD.low + HEAD.Z[k] * z) * HEAD.hu);
const hd = (x, y, z) => norm([0, 1, 2].map((k) => HEAD.X[k] * x + HEAD.Y[k] * y + HEAD.Z[k] * z));

/* --------------------------------------------------------------------------------------- the armature */

const FIG = [0, SLAB.h - 0.004, 0];
const body = kitBody({
  H, female: true, pose: { weight: 'L' }, parts: ['torso', 'feet'],
  rig(S) {
    const at = (p) => sub(p, FIG);
    for (const [side, L] of [[-1, JOINTS.legR], [1, JOINTS.legL]]) {
      const l = S.legs[side];
      l.hip = at(L.hip); l.knee = at(L.knee); l.ankle = at(L.ankle);
      l.th = norm(sub(l.knee, l.hip)); l.sh = norm(sub(l.ankle, l.knee));
      l.heel = 0;
      const a = (L.toe * Math.PI) / 180;
      l.fwd = [Math.sin(a), 0, Math.cos(a)];
    }
    const T = table(JOINTS.spine.map((r) => [r[0] - FIG[1], ...r.slice(1)]));
    S.spine = (p) => {
      const [x, z, roll, w] = T(p[1]), a = (roll * Math.PI) / 180, dx = (p[0] - S.pivot[0]) * w;
      return [x + dx * Math.cos(a), p[1] + dx * Math.sin(a), z + p[2]];
    };
    for (const [side, A] of [[-1, JOINTS.armR], [1, JOINTS.armL]]) {
      const a = S.arms[side];
      a.sh = at(A.sh); a.el = at(A.el); a.wr = at(A.wr);
      a.up = norm(sub(a.el, a.sh)); a.fo = norm(sub(a.wr, a.el));
    }
    S.limb = 1.16;
    S.neck = S.spine([S.pivot[0], H * 0.845, 0]);
    S.headC = at(HEAD.c);
    const { X, Y, Z } = HEAD;
    S.Rh = [X[0], Y[0], Z[0], X[1], Y[1], Z[1], X[2], Y[2], Z[2]];
    S.Rc = [1, 0, 0, 0, 1, 0, 0, 0, 1];
  },
});
for (let i = 0; i < body.pos.length; i += 3) for (let k = 0; k < 3; k++) body.pos[i + k] += FIG[k];
const coarse = PART ? null : voxeliseSoup(body.pos, body.idx, body.nrm, [-0.3, 0.08, -0.28], [0.48, 1.9, 0.32], 0.004, 0.03, 0.09).blur(0.006);
log(`armature: ${body.idx.length / 3} kit triangles in a 4 mm field`);

/** A piece of clay over a metric box. */
const clay = (lo, hi) => new Clay(vol, lo, hi);
/** A piece of cloth: its folds wander; `wear` afterwards gives its surface the unevenness of worked stone. */
const cloth = (lo, hi, loose = 1) => { const c = clay(lo, hi); c.loose = loose; return c; };
const wear = (c, seed, a = 1) => c.swell((x, y, z) => a * (0.0019 * noise3(x * 24, y * 13, z * 24, seed) + 0.0009 * noise3(x * 58, y * 34, z * 58, seed + 1)));
/** Strokes from one side with one profile: `st(az, 'round', [[u, v, w, h], ...], ...)`. */
const st = (az, p, ...lines) => lines.map((pts) => ({ az, p, pts }));

/**
 * Folds with their hollows: each line `[u, v, width, height]` is raised, and a sharper valley sinks along either side
 * of it, deep on the one (`deep` > 0: to the right as the eye sees it), shallow on the other: cloth lying over cloth.
 */
function folds(az, list, deep = 1) {
  const out = [];
  list.forEach((pts, i) => {
    out.push({ az, p: i % 3 === 1 ? 'broad' : 'round', pts });
    for (const s of [1, -1]) {
      const g = s * deep > 0 ? 1.15 : 0.55;
      out.push({ az, p: 'sharp', pts: pts.map(([u, v, w, h], k) => {
        const a = pts[Math.max(0, k - 1)], b = pts[Math.min(pts.length - 1, k + 1)], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
        // across the run of the fold; the lines go downwards, so this is to the right for s > 0
        return [u + (-(b[1] - a[1]) / l) * w * 1.02 * s, v + ((b[0] - a[0]) / l) * w * 1.02 * s, w * 0.72, -h * g];
      }) });
    }
  });
  return out;
}

/** Shoulders, breast and neck are not the kit's: a piece of clay of their own, soft and round. */
const F0 = frame([0, 0, 0], [1, 0, 0], [0, 1, 0], [0, 0, 1]);
const FLESH_Y = 1.36;
const flesh = PART ? null : new Clay(vol, [-0.2, 1.24, -0.2], [0.3, 1.8, 0.14]);
if (flesh) {
  const { armR, armL } = JOINTS;
  const ell = (c, r) => fm.ellipsoid(F0, c, r);
  flesh.add(loft([
    [1.24, -0.042, 0.2, -0.112, 0.055], [1.3, -0.045, 0.205, -0.116, 0.056], [1.36, -0.055, 0.212, -0.124, 0.057], [1.42, -0.068, 0.222, -0.132, 0.052], [1.48, -0.08, 0.236, -0.137, 0.042], [1.52, -0.084, 0.242, -0.138, 0.028],
    [1.55, -0.072, 0.235, -0.135, 0.01], [1.575, -0.042, 0.196, -0.131, -0.007], [1.592, -0.004, 0.14, -0.114, -0.028], [1.606, 0.034, 0.086, -0.088, -0.054], [1.612, 0.054, 0.066, -0.076, -0.066],
  ], { n: 2.3 }));
  flesh.addFn(fm.roundCone([0.056, 1.58, -0.068], [0.08, 1.75, -0.072], 0.056, 0.056), 0.045);
  flesh.addFn(fm.roundCone([-0.04, 1.528, -0.062], [-0.076, 1.506, -0.062], 0.05, 0.054), 0.05);
  flesh.addFn(fm.roundCone([-0.076, 1.506, -0.066], armR.el, 0.054, 0.044), 0.04);
  flesh.addFn(ell([-0.07, 1.498, -0.088], [0.058, 0.066, 0.062]), 0.05);
  flesh.addFn(fm.roundCone([0.17, 1.56, -0.062], armL.sh, 0.05, 0.05), 0.05);
  flesh.addFn(fm.roundCone(armL.sh, armL.el, 0.054, 0.044), 0.03);
  flesh.addFn(ell([-0.014, 1.456, 0.013], [0.071, 0.07, 0.058]), 0.052);
  flesh.addFn(ell([-0.022, 1.452, 0.067], [0.0065, 0.0065, 0.004]), 0.01);
  flesh.addFn(ell([0.135, 1.462, 0.012], [0.07, 0.072, 0.054]), 0.07);
  flesh.strokes([
    // the collar bones, the pit of the neck, the cords from it to behind the ears
    { az: 0, p: 'round', pts: [[0.036, 1.602, 0.014, 0.001], [0.0, 1.595, 0.02, 0.003], [-0.04, 1.576, 0.022, 0.003], [-0.07, 1.555, 0.02, 0]] },
    { az: 0, p: 'round', pts: [[0.074, 1.61, 0.012, 0.002], [0.115, 1.607, 0.02, 0.003], [0.16, 1.592, 0.02, 0.002]] },
    { az: 0, p: 'round', pts: [[0.054, 1.618, 0.022, -0.003], [0.056, 1.612, 0.022, -0.003]] },
    { az: 0, p: 'round', pts: [[0.03, 1.578, 0.024, -0.003], [-0.02, 1.572, 0.026, -0.004], [-0.065, 1.552, 0.024, -0.002]] },
    { az: -15, p: 'round', pts: [[0.05, 1.622, 0.014, 0.002], [0.035, 1.66, 0.02, 0.003], [0.018, 1.72, 0.022, 0.002]] },
    // the crease of the arm
    { az: -10, p: 'sharp', pts: [[-0.074, 1.425, 0.02, -0.008], [-0.076, 1.455, 0.02, -0.005], [-0.074, 1.485, 0.018, 0]] },
  ]);
}
const bodyD = (x, y, z) => {
  const t = smooth(1.26, 1.335, y);
  return t <= 0 ? coarse.sample(x, y, z) : t >= 1 ? flesh.sample(x, y, z) : mix(coarse.sample(x, y, z), Math.min(0.09, flesh.sample(x, y, z)), t);
};

if (on('body')) {
  const { legR, legL, armR, armL } = JOINTS;
  vol.upsampleFrom(coarse);
  // the kit's breast and shoulders give way to the clay
  fn([-0.3, 1.24, -0.225], [0.43, 2.03, 0.27], (x, y) => FLESH_Y - y, 'cut', 0.01);
  flesh.merge('add', 0.02);
  // the back below the shoulders is all under the cloth: keep it clear of it
  fn([-0.3, 0.6, -0.225], [0.43, 1.4, 0.0], (x, y, z) => Math.max(0.6 - y, z + 0.108 - 0.02 * smooth(1.3, 1.4, y)), 'cut', 0.004);
  // the legs: round and full, the calf behind the shin, the knee cap, the ankle bones
  for (const L of [legR, legL]) {
    const a = (L.toe * Math.PI) / 180, fw = [Math.sin(a), 0, Math.cos(a)];
    const c = clay([Math.min(L.hip[0], L.knee[0], L.ankle[0]) - 0.13, 0.12, -0.16], [Math.max(L.hip[0], L.knee[0], L.ankle[0]) + 0.13, L.hip[1], 0.2]);
    const at = (t, back) => madd(lerp(L.knee, L.ankle, t), fw, -back);
    const line = [[0, -0.004, 0.056], [0.14, 0.004, 0.0535], [0.3, 0.014, 0.0555], [0.46, 0.014, 0.052], [0.64, 0.009, 0.0425], [0.82, 0.003, 0.034], [0.95, 0, 0.0315], [1.04, -0.004, 0.034]].map(([t, q, r]) => [...at(t, q), r]);
    c.addFn(fm.roundCone(L.hip, madd(L.knee, fw, 0.004), 0.08, 0.057));
    const w = fm.walk(fm.curve(line), 0.005);
    const shank = w.slice(1).map((p, i) => fm.roundCone(w[i], p, w[i][3], p[3]));
    c.addFn((x, y, z) => { let d = 1; for (const f of shank) d = Math.min(d, f(x, y, z)); return d; }, 0.006);
    c.soften(0.004, 2);
    const az = L.toe;
    const V = (p) => [p[0] * Math.cos(a) - p[2] * Math.sin(a), p[1]];
    const S = (t, du) => { const q = V(at(t, 0)); return [q[0] + du, q[1]]; };
    c.strokes([
      // the knee cap, hardly raised, the hollows beside it, the tendon under it
      { az, p: 'round', pts: [[...S(-0.05, 0), 0.03, 0.0], [...S(0.01, 0), 0.036, 0.0035], [...S(0.08, 0), 0.028, 0.0]] },
      { az, p: 'round', pts: [[...S(0.1, 0.002), 0.016, 0.0], [...S(0.15, 0.003), 0.018, 0.0025], [...S(0.24, 0.004), 0.018, 0.0015]] },
      { az, p: 'round', pts: [[...S(0.12, -0.026), 0.024, 0], [...S(0.05, -0.034), 0.024, -0.003], [...S(-0.05, -0.034), 0.026, -0.003]] },
      { az, p: 'round', pts: [[...S(0.12, 0.026), 0.024, 0], [...S(0.05, 0.034), 0.024, -0.003], [...S(-0.05, 0.034), 0.026, -0.003]] },
      // the edge of the shin bone
      { az, p: 'round', pts: [[...S(0.2, 0.004), 0.02, 0.002], [...S(0.5, 0.004), 0.018, 0.0025], [...S(0.85, 0.002), 0.014, 0.001]] },
    ]);
    c.merge('add', 0.02);
  }
  for (const A of [armR, armL]) {
    const m = lerp(A.el, A.wr, 0.3);
    const lo = [Math.min(A.sh[0], A.el[0], A.wr[0]) - 0.1, Math.min(A.el[1], A.wr[1]) - 0.1, -0.2], hi = [Math.max(A.sh[0], A.el[0], A.wr[0]) + 0.1, A.sh[1] + 0.1, 0.25];
    const up = fm.roundCone(A.sh, A.el, 0.05, 0.043), f1 = fm.roundCone(A.el, m, 0.043, 0.046), f2 = fm.roundCone(m, A.wr, 0.046, 0.028);
    fn(lo, hi, (x, y, z) => smin(up(x, y, z), smin(f1(x, y, z), f2(x, y, z), 0.01), 0.02), 'add', 0.02);
  }
}

if (on('slab')) {
  // the slab: worn edges, the front one cut back, a face that is not quite flat
  const { w, h, d } = SLAB, core = fm.box(F0, [0, h / 2 - 0.02, 0], [w / 2, h / 2 + 0.02, d / 2], 0.005);
  fn([-0.3, -0.01, -0.3], [0.3, h + 0.02, 0.3], (x, y, z) => {
    const n = noise3(x * 22, y * 22, z * 22, 7) * 0.0011 + noise3(x * 60, y * 60, z * 60, 8) * 0.0004;
    const wear = 0.0035 * Math.max(0, noise3(x * 30, y * 30, z * 30, 9));
    let q = smax(core(x, y, z), (y - h + z - d / 2 + 0.011) * 0.7071 + wear, 0.006);
    q = smax(q, (y - h + Math.abs(x) - w / 2 + 0.006) * 0.7071 + wear, 0.004);
    return q + n * smooth(h + 0.001, h - 0.004, y) + 0.4 * n;
  }, 'add', 0.004);
  // FLORA, cut with a chisel into the front
  const segs = INSCRIPTION;
  fn([-0.15, 0.01, d / 2 - 0.012], [0.15, 0.085, d / 2 + 0.01], (x, y, z) => {
    let best = 1;
    for (const [x0, y0, x1, y1, r] of segs) {
      const ux = x1 - x0, uy = y1 - y0, t = clamp(((x - x0) * ux + (y - y0) * uy) / (ux * ux + uy * uy));
      const e = Math.hypot(x - x0 - ux * t, y - y0 - uy * t) - r;
      if (e < best) best = e;
    }
    return (best + (d / 2 - 0.0006 - z)) * 0.7071;
  }, 'cut', 0.0004);
}

/* ------------------------------------------------------------------------------------------- the head */

/** Head, hair and wreath, carved upright in a volume of their own. */
function carveHead(h) {
  const V = h === VOX && PART === 'head' ? vol : new Volume([-0.19, -0.17, -0.19], [0.19, 0.21, 0.17], h, 0.01);
  const hu = HEAD.hu;
  face(V, hu).merge('add', 0.002);
  hair(V, hu, (spheres, k) => {
    const L = V.layer(...fm.boundsOfSpheres(spheres));
    if (!L.d.length) return;
    L.spheres(spheres);
    V.merge(L, 'add', k);
  });
  // ---- the wreath: `[kind, azimuth, height angle, radius, sunk]`, the large rose over the brow first
  const W = [
    ['rose', 3, 37, 0.29, 0.12], ['rose', -38, 33, 0.225, 0.1], ['rose', 42, 33, 0.235, 0.1], ['daisy', -18, 43, 0.19, 0.1], ['daisy', 23, 46, 0.2, 0.1],
    ['bud', -74, 14, 0.25, 0.2], ['cup', 77, 14, 0.25, 0.1], ['daisy', -55, 27, 0.165, 0.1], ['bud', 58, 24, 0.17, 0.1],
    ['bud', -103, -21, 0.215, 0.3], ['bud', 104, -20, 0.215, 0.3], ['daisy', -90, 1, 0.15, 0.2], ['daisy', 92, 0, 0.16, 0.2],
    ['daisy', -8, 55, 0.2, 0.1], ['rose', 14, 62, 0.21, 0.1], ['daisy', -34, 52, 0.19, 0.1], ['bud', 40, 52, 0.18, 0.1], ['cup', -62, 45, 0.18, 0.2], ['daisy', 66, 43, 0.19, 0.2],
    ['daisy', -22, 72, 0.18, 0.2], ['bud', 40, 76, 0.18, 0.2],
    ['daisy', -96, 33, 0.18, 0.2], ['rose', 98, 31, 0.2, 0.2], ['rose', -124, 32, 0.2, 0.3], ['daisy', 126, 34, 0.18, 0.3], ['daisy', -150, 36, 0.18, 0.3], ['bud', 151, 34, 0.18, 0.3], ['rose', 179, 36, 0.21, 0.3], ['bud', -84, 58, 0.16, 0.3], ['daisy', 100, 56, 0.17, 0.3],
  ];
  W.map(([kind, az, el, r, sunk], i) => ({ kind, r, i, ...onHead(V, hu, az, el), sunk })).forEach(({ kind, r, i, p, d, sunk }) => {
    const c = [0, 1, 2].map((k) => (p[k] + d[k] * r * (kind === 'daisy' ? 0.35 : 0.62 - sunk)) * hu);
    const j = fm.rng(31 + i * 17);
    flowerAt((lo, hi, f, k) => V.csg(lo, hi, f, 'add', k), kind, c, norm([d[0] + (j() - 0.5) * 0.35, d[1] * 0.6 + (j() - 0.5) * 0.3, d[2] + (j() - 0.5) * 0.2]), r * hu, i + 1, 0.002);
  });
  return V;
}

if (PART === 'head') carveHead(VOX);
else if (on('head')) {
  const V = carveHead(Math.min(VOX, 0.0015));
  const { c, X, Y, Z } = HEAD;
  const r = 0.24;
  fn([c[0] - r, c[1] - r, c[2] - r], [c[0] + r, c[1] + r, c[2] + r], (x, y, z) => {
    const a = x - c[0], b = y - c[1], e = z - c[2];
    return V.sample(a * X[0] + b * X[1] + e * X[2], (a * Y[0] + b * Y[1] + e * Y[2]) / HEAD.low, a * Z[0] + b * Z[1] + e * Z[2]);
  }, 'add', 0.006);
  // the throat: the full underside of the chin goes over into the neck without a step
  fn([-0.06, 1.55, -0.15], [0.22, 1.76, 0.09], (x, y, z) => smin(fm.roundCone(hp(0, -0.8, 0.34), [0.066, 1.655, -0.06], 0.034, 0.046)(x, y, z), fm.roundCone(hp(0, -0.86, 0.1), [0.066, 1.64, -0.062], 0.046, 0.052)(x, y, z), 0.02), 'add', 0.018);
  vol.soften(hp(0, -1.02, 0.35), 0.05, 12);
  vol.soften([0.05, 1.615, -0.01], 0.035, 10);
  vol.soften([0.06, 1.625, -0.075], 0.1, 24);
  log('head');
}

/* ------------------------------------------------------------------------------------------- the dress */

if (on('robe')) {
  // ---- the chemise: one loose garment from the shoulder to the slab, drawn up in front by the right hand
  const c = cloth([-0.26, 0.09, -0.225], [0.4, 1.68, 0.2]);
  c.add(loft([
    // y, her right, her left, back, front
    [0.55, 0.04, 0.12, -0.06, 0.0], [0.64, -0.03, 0.21, -0.1, 0.05], [0.74, -0.075, 0.275, -0.135, 0.09], [0.84, -0.098, 0.307, -0.158, 0.122], [0.93, -0.105, 0.322, -0.168, 0.14], [1.03, -0.092, 0.32, -0.158, 0.15],
    [1.12, -0.07, 0.3, -0.142, 0.148], [1.22, -0.055, 0.265, -0.132, 0.128], [1.31, -0.055, 0.232, -0.138, 0.104], [1.4, -0.07, 0.222, -0.149, 0.084], [1.48, -0.088, 0.235, -0.154, 0.058],
    [1.56, -0.1, 0.262, -0.145, 0.028], [1.6, -0.06, 0.246, -0.128, 0.008], [1.625, 0.04, 0.218, -0.112, -0.02], [1.642, 0.1, 0.178, -0.09, -0.045],
  ], { n: 2.2 }));
  c.addFn((x, y, z) => (y > 1.2 ? bodyD(x, y, z) - 0.006 + 0.06 * smooth(1.32, 1.2, y) + 0.06 * smooth(-0.07, -0.1, x) * smooth(1.48, 1.42, y) : 1), 0.02);
  // ---- its back falls to the slab behind her legs
  c.add(loft([
    [0.09, -0.17, 0.222, -0.178, -0.05], [0.16, -0.158, 0.236, -0.176, -0.052], [0.25, -0.16, 0.262, -0.174, -0.05], [0.33, -0.172, 0.27, -0.172, -0.048], [0.44, -0.165, 0.26, -0.17, -0.045], [0.52, -0.166, 0.27, -0.17, -0.04],
    [0.61, -0.18, 0.292, -0.17, -0.035], [0.7, -0.18, 0.298, -0.172, -0.02], [0.82, -0.165, 0.308, -0.174, 0.0], [0.93, -0.135, 0.312, -0.17, 0.02], [1.02, -0.1, 0.3, -0.152, 0.02], [1.1, -0.05, 0.26, -0.12, 0.0], [1.16, 0.0, 0.2, -0.08, -0.02],
  ], { n: 2.4 }), 0.05);
  // the seat under the cloth
  c.addFn(fm.ellipsoid(F0, [0.03, 0.965, -0.105], [0.085, 0.09, 0.06]), 0.07);
  c.addFn(fm.ellipsoid(F0, [0.195, 0.985, -0.108], [0.09, 0.092, 0.06]), 0.07);
  // the folds of the front: fine pleats from the hem of the neckline that die on the belly, long soft falls beside it
  c.strokes([
    ...st(0, 'round',
      [[-0.047, 1.39, 0.011, 0.005], [-0.047, 1.3, 0.014, 0.007], [-0.04, 1.19, 0.015, 0.006], [-0.052, 1.06, 0.018, 0.006]],
      [[-0.022, 1.39, 0.009, 0.005], [-0.024, 1.31, 0.011, 0.0055], [-0.017, 1.21, 0.012, 0.0035], [-0.02, 1.12, 0.012, 0]],
      [[-0.001, 1.39, 0.008, 0.0048], [-0.003, 1.33, 0.01, 0.0045], [0.002, 1.24, 0.011, 0]],
      [[0.021, 1.4, 0.007, 0.0045], [0.019, 1.35, 0.009, 0.004], [0.021, 1.28, 0.01, 0]],
      [[0.041, 1.41, 0.007, 0.0045], [0.041, 1.35, 0.009, 0.0042], [0.044, 1.25, 0.011, 0]],
      [[0.063, 1.43, 0.008, 0.0045], [0.065, 1.36, 0.009, 0.004], [0.069, 1.28, 0.01, 0]],
      [[0.085, 1.45, 0.008, 0.0045], [0.089, 1.37, 0.01, 0.0045], [0.097, 1.25, 0.012, 0]],
      [[0.108, 1.49, 0.009, 0.004], [0.113, 1.4, 0.011, 0.0045], [0.121, 1.28, 0.013, 0.003], [0.13, 1.16, 0.013, 0]],
      [[0.136, 1.53, 0.01, 0.003], [0.143, 1.42, 0.012, 0.004], [0.152, 1.3, 0.014, 0.005], [0.168, 1.17, 0.016, 0.005], [0.176, 1.05, 0.018, 0.006]],
      [[0.185, 1.4, 0.016, 0.005], [0.2, 1.28, 0.02, 0.01], [0.222, 1.17, 0.022, 0.011], [0.232, 1.05, 0.022, 0.009]],
      [[0.215, 1.36, 0.016, 0.006], [0.24, 1.25, 0.02, 0.011], [0.27, 1.14, 0.022, 0.013], [0.285, 1.0, 0.024, 0.011]]),
    ...st(0, 'sharp',
      [[-0.034, 1.38, 0.008, -0.005], [-0.035, 1.28, 0.01, -0.008], [-0.027, 1.18, 0.012, -0.008], [-0.034, 1.06, 0.012, -0.007]],
      [[-0.011, 1.39, 0.006, -0.005], [-0.013, 1.31, 0.008, -0.005], [-0.006, 1.2, 0.008, 0]],
      [[0.011, 1.39, 0.006, -0.0045], [0.009, 1.33, 0.007, -0.004], [0.011, 1.25, 0.008, 0]],
      [[0.031, 1.4, 0.006, -0.0045], [0.03, 1.34, 0.007, -0.004], [0.032, 1.26, 0.008, 0]],
      [[0.052, 1.42, 0.006, -0.0045], [0.053, 1.35, 0.007, -0.004], [0.056, 1.27, 0.008, 0]],
      [[0.074, 1.44, 0.006, -0.0045], [0.077, 1.37, 0.008, -0.0045], [0.083, 1.26, 0.009, 0]],
      [[0.097, 1.47, 0.007, -0.005], [0.102, 1.38, 0.009, -0.005], [0.11, 1.26, 0.01, -0.002], [0.116, 1.16, 0.01, 0]],
      [[0.122, 1.5, 0.008, -0.004], [0.128, 1.4, 0.01, -0.005], [0.137, 1.28, 0.012, -0.006], [0.15, 1.15, 0.013, -0.005], [0.156, 1.05, 0.014, -0.005]],
      [[0.166, 1.42, 0.012, -0.004], [0.176, 1.3, 0.016, -0.009], [0.197, 1.17, 0.018, -0.01], [0.205, 1.05, 0.018, -0.008]],
      [[0.2, 1.37, 0.012, -0.004], [0.221, 1.26, 0.016, -0.011], [0.247, 1.15, 0.018, -0.013], [0.26, 1.02, 0.018, -0.009]]),
    // her left side, from under the arm to the hip
    ...st(80, 'round',
      [[0.06, 1.4, 0.016, 0.004], [0.05, 1.25, 0.022, 0.01], [0.03, 1.1, 0.026, 0.012], [0.005, 0.98, 0.03, 0.007], [-0.03, 0.88, 0.034, 0]],
      [[0.1, 1.38, 0.016, 0.005], [0.1, 1.22, 0.022, 0.011], [0.085, 1.05, 0.028, 0.014], [0.07, 0.9, 0.036, 0.016], [0.075, 0.72, 0.038, 0.018], [0.09, 0.5, 0.034, 0.016], [0.08, 0.3, 0.034, 0.016], [0.095, 0.1, 0.036, 0.014]]),
    ...st(80, 'sharp',
      [[0.08, 1.4, 0.012, -0.004], [0.076, 1.24, 0.016, -0.01], [0.06, 1.08, 0.02, -0.014], [0.035, 0.92, 0.026, -0.016], [0.03, 0.74, 0.03, -0.018], [0.045, 0.5, 0.028, -0.016], [0.035, 0.3, 0.026, -0.012]],
      [[0.13, 1.1, 0.016, 0], [0.12, 0.95, 0.022, -0.01], [0.118, 0.74, 0.026, -0.016], [0.13, 0.5, 0.024, -0.016], [0.12, 0.28, 0.024, -0.014], [0.13, 0.1, 0.024, -0.012]]),
  ]);
  // the turned hem of the neckline
  c.strokes(st(0, 'broad', [[-0.129, 1.432, 0.011, 0.004], [-0.09, 1.374, 0.011, 0.0045], [-0.039, 1.365, 0.011, 0.0045], [0.038, 1.383, 0.011, 0.0045], [0.095, 1.428, 0.011, 0.0045], [0.143, 1.505, 0.011, 0.004], [0.17, 1.59, 0.011, 0.003]]));
  // ---- the back: from the shoulders the cloth is drawn in to the small of the back, goes over the seat, and falls to
  // the slab in long folds of unequal strength that swing towards her left foot; some part in two, some die
  c.strokes(folds(180, [
    [[0.07, 1.37, 0.014, 0.004], [0.045, 1.24, 0.02, 0.012], [0.03, 1.1, 0.025, 0.015], [0.0, 0.95, 0.034, 0.016], [-0.045, 0.78, 0.044, 0.02], [-0.078, 0.55, 0.046, 0.024], [-0.066, 0.3, 0.048, 0.025], [-0.03, 0.09, 0.052, 0.022]],
    [[-0.1, 1.5, 0.014, 0.004], [-0.118, 1.34, 0.022, 0.014], [-0.125, 1.18, 0.027, 0.016], [-0.15, 1.0, 0.034, 0.016], [-0.172, 0.82, 0.042, 0.02], [-0.172, 0.6, 0.042, 0.022], [-0.15, 0.36, 0.042, 0.024], [-0.135, 0.09, 0.048, 0.022]],
  ]));
  c.strokes(folds(180, [
    [[0.052, 1.2, 0.012, 0.0], [0.066, 1.08, 0.02, 0.009], [0.08, 0.94, 0.029, 0.013], [0.062, 0.76, 0.036, 0.018], [0.036, 0.52, 0.036, 0.021], [0.056, 0.28, 0.038, 0.022], [0.094, 0.09, 0.044, 0.019]],
    [[-0.2, 1.14, 0.018, 0.0], [-0.235, 1.0, 0.026, 0.01], [-0.25, 0.84, 0.03, 0.014], [-0.248, 0.62, 0.032, 0.017], [-0.226, 0.42, 0.03, 0.017], [-0.22, 0.2, 0.03, 0.017], [-0.214, 0.09, 0.034, 0.014]],
  ], -1));
  c.strokes(folds(180, [
    [[0.02, 1.4, 0.01, 0.003], [0.0, 1.27, 0.015, 0.009], [-0.022, 1.14, 0.017, 0.009], [-0.05, 1.0, 0.02, 0.008], [-0.082, 0.88, 0.018, 0]],
    [[-0.05, 1.44, 0.01, 0.003], [-0.066, 1.3, 0.016, 0.01], [-0.078, 1.16, 0.018, 0.01], [-0.1, 1.02, 0.02, 0.008], [-0.122, 0.9, 0.016, 0]],
    [[0.145, 0.9, 0.018, 0.0], [0.152, 0.76, 0.024, 0.012], [0.132, 0.56, 0.026, 0.016], [0.13, 0.34, 0.026, 0.016], [0.152, 0.09, 0.03, 0.014]],
    [[0.05, 1.02, 0.014, 0.0], [0.028, 0.88, 0.02, 0.009], [0.0, 0.74, 0.02, 0.01], [-0.012, 0.6, 0.02, 0.011], [-0.008, 0.42, 0.022, 0.012], [0.012, 0.22, 0.022, 0.012], [0.034, 0.09, 0.026, 0.01]],
    [[-0.112, 0.7, 0.012, 0.0], [-0.122, 0.54, 0.018, 0.009], [-0.108, 0.34, 0.02, 0.012], [-0.084, 0.09, 0.024, 0.01]],
    [[-0.205, 0.56, 0.01, 0.0], [-0.198, 0.4, 0.014, 0.008], [-0.182, 0.2, 0.016, 0.009], [-0.175, 0.09, 0.018, 0.008]],
  ]));
  // across: where it breaks above the slab
  c.strokes([
    ...st(180, 'round', [[-0.1, 0.2, 0.016, 0], [-0.06, 0.17, 0.022, 0.007], [-0.02, 0.18, 0.018, 0]], [[0.02, 0.24, 0.014, 0], [0.06, 0.2, 0.02, 0.006], [0.1, 0.205, 0.016, 0]]),
  ]);
  c.keepFn((x, y, z) => -0.1975 - z - Math.max(0, y - 0.13) * 0.1, 0.008);
  c.strokes([
    ...st(-40, 'round', [[-0.09, 0.7, 0.02, 0.006], [-0.085, 0.58, 0.024, 0.012], [-0.075, 0.44, 0.024, 0.012], [-0.088, 0.32, 0.022, 0.012], [-0.075, 0.2, 0.022, 0.01], [-0.09, 0.1, 0.022, 0.01]]),
    ...st(-90, 'round', [[-0.12, 0.8, 0.022, 0.006], [-0.12, 0.64, 0.028, 0.014], [-0.1, 0.46, 0.028, 0.016], [-0.115, 0.3, 0.026, 0.016], [-0.1, 0.1, 0.028, 0.014]], [[-0.07, 0.95, 0.02, 0.004], [-0.065, 0.78, 0.024, 0.01], [-0.07, 0.66, 0.02, 0.006]]),
    ...st(-90, 'sharp', [[-0.09, 0.9, 0.018, -0.004], [-0.092, 0.7, 0.024, -0.014], [-0.075, 0.5, 0.024, -0.016], [-0.09, 0.3, 0.024, -0.016], [-0.075, 0.1, 0.024, -0.014]], [[-0.15, 0.85, 0.018, -0.004], [-0.15, 0.62, 0.022, -0.012], [-0.135, 0.4, 0.024, -0.016], [-0.14, 0.1, 0.022, -0.014]]),
  ]);
  c.strokes([
    // her right side: from under the arm the cloth is drawn round the hip to the back
    ...st(-90, 'round', [[0.03, 1.28, 0.012, 0.003], [0.006, 1.16, 0.018, 0.008], [-0.022, 1.03, 0.022, 0.01], [-0.04, 0.9, 0.024, 0.009], [-0.035, 0.76, 0.02, 0.004]],
      [[-0.02, 1.32, 0.012, 0.003], [-0.045, 1.18, 0.018, 0.009], [-0.08, 1.04, 0.024, 0.012], [-0.105, 0.9, 0.026, 0.01], [-0.11, 0.8, 0.02, 0.003]], [[0.055, 1.18, 0.01, 0.002], [0.04, 1.08, 0.015, 0.007], [0.02, 0.96, 0.017, 0.006], [0.012, 0.86, 0.014, 0]]),
    ...st(-90, 'sharp', [[0.006, 1.29, 0.01, -0.003], [-0.018, 1.16, 0.014, -0.008], [-0.05, 1.03, 0.018, -0.011], [-0.07, 0.9, 0.018, -0.008], [-0.07, 0.8, 0.014, 0]],
      [[0.04, 1.2, 0.008, -0.002], [0.022, 1.08, 0.012, -0.006], [0.0, 0.95, 0.013, -0.006], [-0.008, 0.85, 0.01, 0]]),
  ]);
  c.soften(0.003, 2);
  c.keepFn((x, y, z) => SLAB.h - 0.007 - y, 0.002);
  wear(c, 3);
  // ---- outlines: the neckline, before and behind; the wavering sides of the fall
  // before, the neckline goes down under the breast and up to the clasp
  const front = table([[-0.2, 1.44], [-0.129, 1.44], [-0.09, 1.382], [-0.039, 1.373], [0.038, 1.391], [0.095, 1.436], [0.138, 1.51], [0.165, 1.6], [0.2, 1.68], [0.4, 1.68]]);
  c.keepFn((x, y, z) => (z >= -0.07 ? (y - front(x)[0]) * (x > 0.06 ? 0.55 : 0.9) : -1), 0.003);
  // behind, the edge crosses the back from the right arm to the left shoulder
  c.keepFn((x, y, z) => (z < -0.07 ? y - (1.505 - 0.075 * smooth(-0.1, 0.0, x) + 0.03 * smooth(0.04, 0.1, x) + 0.16 * smooth(0.09, 0.16, x)) : -1), 0.003);
  c.trim({ k: 0.004, poly: [
    [-0.178, 0.05], [-0.166, 0.13], [-0.156, 0.22], [-0.158, 0.31], [-0.166, 0.39], [-0.164, 0.48], [-0.17, 0.58], [-0.186, 0.69], [-0.198, 0.82], [-0.2, 1.1], [-0.2, 1.3], [-0.2, 1.68], [0.3, 1.68], [0.36, 1.5],
    [0.36, 1.2], [0.38, 1.0], [0.36, 0.8], [0.31, 0.7], [0.292, 0.6], [0.274, 0.49], [0.268, 0.4], [0.268, 0.31], [0.262, 0.22], [0.25, 0.14], [0.254, 0.05]] });
  c.merge('add', 0.004);
  log('robe');
}

if (on('fall')) {
  // ---- the skirt over her left thigh: it falls between the legs in a strip and slants away round the knee
  const c = cloth([-0.03, 0.09, -0.19], [0.36, 1.05, 0.2]);
  c.add(loft([
    [0.09, 0.1, 0.23, -0.16, 0.0], [0.2, 0.08, 0.232, -0.16, 0.024], [0.3, 0.05, 0.235, -0.16, 0.05], [0.4, 0.045, 0.238, -0.16, 0.071], [0.5, 0.03, 0.245, -0.16, 0.1], [0.6, 0.018, 0.255, -0.16, 0.128], [0.7, 0.01, 0.27, -0.15, 0.142], [0.82, 0.0, 0.29, -0.09, 0.145], [1.0, 0.0, 0.31, -0.1, 0.13],
  ], { n: 2.3 }));
  c.strokes([
    ...st(0, 'round',
      [[0.05, 0.86, 0.022, 0.012], [0.044, 0.74, 0.026, 0.02], [0.044, 0.62, 0.028, 0.022], [0.052, 0.5, 0.03, 0.02]],
      [[0.12, 0.72, 0.028, 0.006], [0.132, 0.62, 0.03, 0.012], [0.142, 0.53, 0.026, 0.011], [0.15, 0.44, 0.02, 0.006]],
      [[0.215, 0.74, 0.02, 0.006], [0.204, 0.62, 0.024, 0.012], [0.2, 0.5, 0.024, 0.013], [0.212, 0.36, 0.022, 0.009]]),
    ...st(0, 'sharp',
      [[0.075, 0.86, 0.02, -0.014], [0.074, 0.74, 0.024, -0.016], [0.08, 0.62, 0.026, -0.012], [0.095, 0.5, 0.024, -0.008]],
      [[0.098, 0.68, 0.014, 0], [0.108, 0.58, 0.018, -0.009], [0.118, 0.48, 0.016, -0.006]],
      [[0.178, 0.7, 0.016, -0.004], [0.17, 0.6, 0.022, -0.013], [0.171, 0.5, 0.022, -0.015], [0.182, 0.4, 0.018, -0.01]]),
  ]);
  // its outer side, round the thigh to the fold that hangs from the hip
  c.strokes([
    ...st(80, 'round',
      [[-0.03, 0.8, 0.02, 0.004], [-0.04, 0.66, 0.026, 0.012], [-0.034, 0.52, 0.026, 0.013], [-0.018, 0.38, 0.024, 0.012], [-0.006, 0.26, 0.02, 0.008]],
      [[0.05, 0.78, 0.02, 0.004], [0.05, 0.62, 0.028, 0.014], [0.046, 0.46, 0.03, 0.017], [0.05, 0.3, 0.03, 0.017], [0.058, 0.1, 0.03, 0.014]],
      [[0.11, 0.76, 0.02, 0.003], [0.112, 0.58, 0.024, 0.012], [0.104, 0.4, 0.026, 0.015], [0.112, 0.22, 0.026, 0.015], [0.118, 0.1, 0.028, 0.012]]),
    ...st(80, 'sharp',
      [[0.008, 0.78, 0.018, -0.003], [0.004, 0.64, 0.024, -0.014], [0.008, 0.5, 0.026, -0.017], [0.018, 0.34, 0.026, -0.017], [0.026, 0.2, 0.024, -0.014], [0.03, 0.1, 0.022, -0.01]],
      [[0.08, 0.74, 0.016, -0.003], [0.082, 0.6, 0.022, -0.015], [0.076, 0.44, 0.024, -0.02], [0.082, 0.28, 0.024, -0.02], [0.09, 0.1, 0.024, -0.016]],
      [[-0.066, 0.7, 0.014, -0.002], [-0.07, 0.58, 0.018, -0.009], [-0.06, 0.46, 0.016, -0.007]]),
  ]);
  c.soften(0.002);
  wear(c, 7);
  c.hollow(0.013, (x, y) => smooth(0.62, 0.55, y - 0.3 * Math.max(0, x - 0.1)));
  c.trim({ k: 0.005, poly: [[0.018, 0.98], [0.02, 0.8], [0.024, 0.65], [0.026, 0.565], [0.038, 0.535], [0.058, 0.52], [0.078, 0.505], [0.1, 0.484], [0.122, 0.466], [0.146, 0.446], [0.168, 0.416], [0.184, 0.374], [0.194, 0.32], [0.196, 0.26], [0.192, 0.2], [0.196, 0.14], [0.215, 0.105], [0.25, 0.1], [0.268, 0.2], [0.272, 0.36], [0.277, 0.5], [0.285, 0.66], [0.305, 0.8], [0.34, 0.98]] });
  c.merge('add', 0.003);
  // behind it the thick fold that hangs from the hip to the slab and turns over there
  {
    const c = cloth([0.1, 0.09, -0.16], [0.32, 0.8, 0.08]);
    const line = fm.walk(fm.curve([[0.246, 0.74, -0.04, 0.028], [0.236, 0.62, -0.04, 0.03], [0.222, 0.5, -0.04, 0.031], [0.21, 0.38, -0.046, 0.032], [0.2, 0.27, -0.05, 0.032], [0.196, 0.19, -0.046, 0.033], [0.2, 0.14, -0.034, 0.03], [0.208, 0.118, -0.014, 0.02]]), 0.02);
    for (let i = 0; i + 1 < line.length; i++) c.addFn(fm.roundCone(line[i], line[i + 1], line[i][3], line[i + 1][3]), i ? 0.012 : 0);
    c.strokes([
      ...st(15, 'sharp', [[0.226, 0.66, 0.016, -0.004], [0.22, 0.52, 0.02, -0.012], [0.206, 0.38, 0.022, -0.016], [0.194, 0.25, 0.022, -0.016], [0.2, 0.16, 0.018, -0.012], [0.222, 0.128, 0.014, -0.006]]),
      ...st(15, 'round', [[0.244, 0.6, 0.014, 0.004], [0.24, 0.45, 0.016, 0.007], [0.228, 0.32, 0.016, 0.008], [0.222, 0.2, 0.016, 0.006]]),
      ...st(85, 'sharp', [[0.06, 0.6, 0.018, -0.004], [0.065, 0.44, 0.022, -0.012], [0.055, 0.28, 0.024, -0.014], [0.06, 0.14, 0.02, -0.01]]),
    ]);
    c.keepFn((x, y, z) => SLAB.h - 0.004 - y, 0.002);
    c.merge('add', 0.004);
    // the hem lies on the slab in a loop
    put(tube([[0.165, 0.108, -0.05, 0.008], [0.182, 0.11, -0.012, 0.0095], [0.206, 0.114, 0.004, 0.0105], [0.217, 0.126, -0.012, 0.0105], [0.213, 0.138, -0.04, 0.01], [0.2, 0.146, -0.07, 0.008]], { min: STEP * 0.6 }), 'add', 0.004);
  }
  log('fall');
}

if (on('panel')) {
  // ---- the broad panel from the hand to the right knee
  const c = cloth([-0.24, 0.5, -0.12], [0.14, 1.14, 0.22]);
  c.add(loft([
    [0.5, -0.196, 0.1, -0.1, 0.165], [0.6, -0.196, 0.1, -0.1, 0.166], [0.7, -0.19, 0.095, -0.1, 0.166], [0.84, -0.168, 0.09, -0.1, 0.16], [0.95, -0.15, 0.08, -0.09, 0.15], [1.01, -0.14, 0.04, -0.02, 0.135], [1.07, -0.12, -0.03, 0.06, 0.12],
  ], { n: 2.3, cz: 0.02 }));
  // caught between her fingers, spreading into the panel and the edge of the bag
  c.add(loft([
    [0.8, -0.15, -0.03, 0.02, 0.12], [0.88, -0.152, -0.032, 0.04, 0.142], [0.95, -0.15, -0.032, 0.055, 0.154], [1.02, -0.14, -0.042, 0.07, 0.157], [1.07, -0.126, -0.066, 0.085, 0.151], [1.1, -0.116, -0.082, 0.095, 0.144], [1.118, -0.11, -0.09, 0.1, 0.136],
  ], { n: 2.1 }), 0.02);
  c.strokes([
    ...st(0, 'round',
      [[-0.112, 1.05, 0.016, 0.008], [-0.12, 0.94, 0.024, 0.014], [-0.136, 0.82, 0.03, 0.016], [-0.155, 0.7, 0.032, 0.014]],
      [[-0.095, 1.05, 0.014, 0.007], [-0.094, 0.94, 0.02, 0.012], [-0.1, 0.82, 0.026, 0.01], [-0.108, 0.7, 0.03, 0.007]],
      [[-0.07, 1.05, 0.016, 0.012], [-0.058, 0.94, 0.026, 0.022], [-0.044, 0.82, 0.032, 0.019], [-0.034, 0.7, 0.036, 0.012], [-0.03, 0.62, 0.036, 0.008]]),
    ...st(0, 'sharp',
      [[-0.103, 1.05, 0.01, -0.006], [-0.107, 0.94, 0.016, -0.012], [-0.119, 0.82, 0.022, -0.012], [-0.133, 0.7, 0.022, -0.009]],
      [[-0.084, 1.05, 0.012, -0.008], [-0.079, 0.94, 0.02, -0.016], [-0.075, 0.82, 0.024, -0.014], [-0.073, 0.7, 0.026, -0.008]],
      [[-0.04, 1.03, 0.014, -0.008], [-0.02, 0.93, 0.022, -0.02], [-0.006, 0.84, 0.026, -0.024], [0.001, 0.72, 0.026, -0.02], [0.012, 0.58, 0.026, -0.014]],
      [[-0.14, 0.95, 0.014, -0.002], [-0.158, 0.82, 0.02, -0.008], [-0.176, 0.71, 0.02, -0.008]],
      // its side, from her right
      [[-0.151, 0.9, 0.01, 0], [-0.17, 0.78, 0.014, -0.004], [-0.184, 0.69, 0.014, -0.004]],
      // small breaks where the cloth turns over the thigh
      [[-0.125, 0.86, 0.014, 0], [-0.105, 0.838, 0.016, -0.005], [-0.085, 0.832, 0.014, 0]],
      [[-0.052, 0.9, 0.012, 0], [-0.034, 0.868, 0.016, -0.006], [-0.02, 0.85, 0.012, 0]]),
  ]);
  c.strokes([
    ...st(-80, 'round', [[0.09, 1.02, 0.018, 0.003], [0.075, 0.88, 0.026, 0.01], [0.06, 0.7, 0.03, 0.012]], [[0.12, 1.0, 0.014, 0.002], [0.12, 0.85, 0.022, 0.008], [0.118, 0.68, 0.026, 0.01]]),
    ...st(-80, 'sharp', [[0.107, 1.02, 0.012, -0.003], [0.1, 0.86, 0.02, -0.012], [0.09, 0.68, 0.022, -0.014]], [[0.04, 0.9, 0.016, -0.002], [0.03, 0.72, 0.02, -0.01]]),
  ]);
  // its side hangs in shallow folds too
  c.swell((x, y, z) => 0.012 * Math.sin(z * 105 - y * 9 + 0.6) * smooth(1.06, 0.86, y) * smooth(-0.1, -0.135, x + 0.12 * (y - 0.95)));
  c.soften(0.002);
  wear(c, 9);
  c.hollow(0.01, (x, y) => smooth(0.8, 0.74, y) * smooth(-0.165, -0.145, x));
  c.trim({ k: 0.004, poly: [[-0.118, 1.128], [-0.13, 1.08], [-0.144, 1.0], [-0.158, 0.86], [-0.172, 0.76], [-0.188, 0.702], [-0.176, 0.69], [-0.158, 0.689], [-0.13, 0.683], [-0.11, 0.668], [-0.088, 0.659], [-0.062, 0.659], [-0.04, 0.652], [-0.018, 0.63], [0.002, 0.602], [0.012, 0.572], [0.028, 0.54], [0.05, 0.54], [0.08, 0.7], [0.09, 0.9], [0.0, 1.03], [-0.06, 1.08], [-0.085, 1.128]] });
  // from her right it is a sheet that stands before the thigh
  c.trim({ az: -90, k: 0.006, poly: [[0.3, 1.2], [0.3, 0.45], [0.15, 0.45], [0.142, 0.62], [0.124, 0.69], [0.104, 0.708], [0.088, 0.7], [0.07, 0.716], [0.056, 0.75], [0.042, 0.752], [0.03, 0.77], [0.026, 0.82], [0.03, 0.88], [0.048, 0.96], [0.075, 1.04], [0.092, 1.12], [0.095, 1.2]] });
  c.merge('add', 0.003);
  log('panel');
}

if (on('bag')) {
  // ---- the bag: the lifted front of the skirt sagging from the hand to her left hip, full of flowers
  const c = cloth([-0.13, 0.55, -0.12], [0.4, 1.12, 0.26], 0.7);
  c.add(loft([
    [0.58, 0.12, 0.262, -0.06, 0.13], [0.64, 0.09, 0.276, -0.06, 0.16], [0.72, 0.04, 0.298, -0.07, 0.186], [0.8, -0.01, 0.315, -0.08, 0.202], [0.9, -0.06, 0.328, -0.09, 0.206], [0.98, -0.09, 0.33, -0.09, 0.2], [1.06, -0.11, 0.31, -0.09, 0.165], [1.12, -0.11, 0.29, -0.09, 0.13],
  ], { n: 2.15, cz: 0.03 }));
  c.strokes([
    ...st(0, 'round',
      // each runs on into one of the ropes that go round the hip (below), and ends where that one comes out
      [[-0.075, 1.07, 0.018, 0.008], [-0.02, 1.0, 0.026, 0.014], [0.03, 0.93, 0.03, 0.014], [0.09, 0.885, 0.034, 0.01], [0.16, 0.868, 0.034, 0.01], [0.23, 0.878, 0.03, 0.01], [0.29, 0.897, 0.026, 0.006]],
      [[-0.05, 1.01, 0.018, 0.008], [0.015, 0.905, 0.03, 0.014], [0.067, 0.832, 0.034, 0.016], [0.145, 0.783, 0.036, 0.017], [0.21, 0.778, 0.034, 0.016], [0.265, 0.783, 0.03, 0.013], [0.305, 0.8, 0.026, 0.006]],
      [[0.11, 0.822, 0.02, 0.0], [0.165, 0.826, 0.026, 0.009], [0.225, 0.836, 0.028, 0.013], [0.285, 0.853, 0.026, 0.008]],
      [[-0.035, 0.955, 0.018, 0.006], [0.0, 0.9, 0.022, 0.012], [0.06, 0.812, 0.026, 0.018], [0.121, 0.754, 0.03, 0.02], [0.178, 0.716, 0.03, 0.02], [0.226, 0.708, 0.028, 0.017], [0.27, 0.717, 0.026, 0.012], [0.305, 0.735, 0.022, 0.005]],
      [[0.17, 0.688, 0.02, 0.006], [0.215, 0.66, 0.026, 0.014], [0.255, 0.654, 0.026, 0.012], [0.292, 0.668, 0.022, 0.005]]),
    ...st(0, 'sharp',
      [[-0.052, 1.04, 0.014, -0.008], [0.005, 0.945, 0.022, -0.016], [0.045, 0.875, 0.026, -0.018], [0.09, 0.844, 0.028, -0.016], [0.158, 0.848, 0.026, -0.012], [0.23, 0.857, 0.026, -0.013], [0.29, 0.874, 0.022, -0.008]],
      [[0.13, 0.806, 0.014, 0], [0.18, 0.803, 0.02, -0.01], [0.235, 0.809, 0.022, -0.013], [0.29, 0.826, 0.02, -0.008]],
      [[-0.03, 0.975, 0.014, -0.006], [0.01, 0.89, 0.02, -0.012], [0.055, 0.82, 0.02, -0.014], [0.12, 0.768, 0.022, -0.012], [0.185, 0.747, 0.024, -0.016], [0.24, 0.744, 0.024, -0.016], [0.295, 0.76, 0.022, -0.008]],
      [[0.17, 0.694, 0.012, -0.004], [0.21, 0.684, 0.018, -0.012], [0.255, 0.683, 0.018, -0.012], [0.295, 0.698, 0.016, -0.006]],
      // the crests of the swags, and the small folds that die between them
      [[-0.05, 1.012, 0.012, 0.002], [0.013, 0.908, 0.016, 0.005], [0.066, 0.836, 0.018, 0.006], [0.144, 0.788, 0.018, 0.006], [0.21, 0.78, 0.016, 0.004], [0.26, 0.786, 0.014, 0]],
      [[-0.01, 0.89, 0.01, 0.002], [0.056, 0.808, 0.014, 0.005], [0.118, 0.75, 0.015, 0.006], [0.178, 0.714, 0.015, 0.005], [0.23, 0.708, 0.013, 0]],
      [[0.1, 0.9, 0.014, 0], [0.16, 0.89, 0.018, -0.005], [0.23, 0.898, 0.016, -0.004], [0.28, 0.914, 0.012, 0]]),
  ]);
  c.soften(0.002);
  wear(c, 5);
  // the mouth of the bag: the cloth stands off the belly there, and the flowers lie in the gap
  c.hollow(0.012, (x, y) => smooth(-0.075, -0.02, y - (1.03 - 0.45 * clamp(x + 0.02, 0, 0.3))) * smooth(-0.04, 0.0, x));
  c.trim({ k: 0.006, poly: [[-0.115, 1.1], [-0.05, 1.08], [-0.03, 1.05], [0.005, 1.02], [0.06, 0.995], [0.122, 0.974], [0.177, 0.958], [0.215, 0.938], [0.245, 0.908], [0.284, 0.888], [0.325, 0.9], [0.38, 0.92], [0.38, 0.72], [0.3, 0.64], [0.264, 0.622], [0.236, 0.63], [0.2, 0.657], [0.16, 0.7], [0.118, 0.744], [0.054, 0.805], [0.012, 0.862], [-0.024, 0.92], [-0.06, 0.985], [-0.11, 1.04]] });
  // it is a sheet before the body: on her right it ends behind the hand
  c.keepFn((x, y, z) => mix(0.075, -0.1, smooth(-0.04, 0.1, x)) - z, 0.01);
  c.swell((x, y, z) => (x > 0.15 ? -0.05 * smooth(0.07, -0.05, z - 0.12 * (0.8 - y)) : 0));
  c.merge('add', 0.012);
  // the swags are drawn up round the hip into the back of the skirt: they rise, close together and sink into it
  {
    const c = cloth([0.12, 0.55, -0.19], [0.4, 1.14, 0.22]);
    const sw = [
      [[0.236, 0.905, 0.138, 0.012], [0.284, 0.893, 0.105, 0.0165], [0.318, 0.918, 0.052, 0.018], [0.328, 0.968, -0.012, 0.0165], [0.312, 1.03, -0.07, 0.012], [0.28, 1.09, -0.105, 0.006]],
      [[0.216, 0.86, 0.16, 0.014], [0.275, 0.85, 0.122, 0.022], [0.319, 0.873, 0.06, 0.026], [0.333, 0.922, -0.01, 0.024], [0.32, 0.985, -0.075, 0.018], [0.29, 1.05, -0.115, 0.009]],
      [[0.2, 0.795, 0.166, 0.014], [0.268, 0.783, 0.126, 0.024], [0.318, 0.806, 0.062, 0.029], [0.336, 0.86, -0.012, 0.028], [0.325, 0.93, -0.082, 0.021], [0.295, 1.0, -0.125, 0.01]],
      [[0.2, 0.725, 0.146, 0.014], [0.262, 0.716, 0.108, 0.023], [0.311, 0.737, 0.046, 0.028], [0.332, 0.792, -0.024, 0.027], [0.324, 0.866, -0.09, 0.021], [0.296, 0.94, -0.13, 0.01]],
      [[0.2, 0.668, 0.118, 0.012], [0.252, 0.655, 0.084, 0.02], [0.298, 0.67, 0.026, 0.0235], [0.322, 0.72, -0.038, 0.0235], [0.318, 0.795, -0.098, 0.018], [0.292, 0.875, -0.135, 0.009]],
    ];
    for (const line of sw) {
      const w = fm.walk(fm.curve(line), 0.008);
      const parts = w.slice(1).map((p, i) => fm.roundCone(w[i], p, w[i][3], p[3]));
      c.addFn((x, y, z) => { let d = 1; for (const f of parts) d = Math.min(d, f(x, y, z)); return d; }, 0.012);
    }
    // the cloth under them
    c.addFn(fm.ellipsoid(F0, [0.255, 0.79, 0.0], [0.066, 0.16, 0.115]), 0.03);
    c.strokes([
      ...st(70, 'sharp', [[-0.1, 0.835, 0.012, -0.002], [-0.03, 0.838, 0.016, -0.007], [0.04, 0.875, 0.016, -0.008], [0.1, 0.94, 0.014, -0.003]], [[-0.1, 0.765, 0.012, -0.003], [-0.03, 0.765, 0.016, -0.007], [0.04, 0.8, 0.016, -0.008], [0.11, 0.875, 0.014, -0.003]],
        [[-0.07, 0.7, 0.012, -0.003], [-0.01, 0.703, 0.016, -0.007], [0.055, 0.745, 0.016, -0.007], [0.115, 0.82, 0.014, -0.002]]),
      ...st(70, 'round', [[-0.05, 0.86, 0.01, 0.0], [0.01, 0.875, 0.014, 0.004], [0.07, 0.925, 0.012, 0]], [[-0.06, 0.79, 0.01, 0.0], [0.0, 0.795, 0.014, 0.004], [0.06, 0.84, 0.012, 0]]),
    ]);
    wear(c, 11);
    c.merge('add', 0.016);
  }
  vol.soften([0.262, 0.885, 0.115], 0.055, 14);
  vol.soften([0.255, 0.79, 0.14], 0.07, 8);
  log('bag');
}

/* ----------------------------------------------------------------------------------------- the sleeves */

/** The height of the chemise's upper edge on her right side, by x: it goes up from the breast round the arm. */
const neckline = (x) => 1.375 + 0.018 * smooth(-0.045, -0.085, x) + 0.06 * smooth(-0.08, -0.115, x) + 0.05 * smooth(-0.105, -0.14, x);

if (on('sleeves')) {
  // ---- the cloth between the breast and the right arm: it goes from one to the other without a break, and folds
  {
    const c = clay([-0.17, 1.16, -0.12], [0.02, 1.52, 0.1]);
    c.addFn(fm.roundCone([-0.045, 1.24, -0.01], [-0.06, 1.36, 0.0], 0.03, 0.06));
    c.addFn(fm.roundCone([-0.06, 1.36, 0.0], [-0.098, 1.45, -0.03], 0.06, 0.06), 0.03);
    c.strokes([
      ...st(-10, 'sharp', [[-0.055, 1.37, 0.014, -0.006], [-0.06, 1.33, 0.02, -0.013], [-0.05, 1.27, 0.02, -0.01], [-0.045, 1.21, 0.018, -0.003]], [[-0.09, 1.42, 0.012, -0.003], [-0.09, 1.37, 0.018, -0.008], [-0.078, 1.3, 0.018, -0.01]]),
      ...st(-10, 'round', [[-0.07, 1.39, 0.014, 0.003], [-0.076, 1.34, 0.018, 0.008], [-0.064, 1.27, 0.018, 0.007], [-0.056, 1.21, 0.016, 0]], [[-0.03, 1.37, 0.012, 0.003], [-0.034, 1.31, 0.016, 0.006], [-0.028, 1.22, 0.016, 0.003]]),
    ]);
    c.keepFn((x, y, z) => y - neckline(x), 0.004);
    c.merge('add', 0.012);
  }
  /** Pleats of a sleeve: lines `[u0, v0, u1, v1, width, height]` over it (u round, v down); they rise from nothing. */
  const pleats = (list) => (u, v) => {
    let h = 0;
    for (const [u0, v0, u1, v1, w, a] of list) {
      const t = (v - v0) / (v1 - v0);
      if (t < 0 || t > 1.4) continue;
      let d = Math.abs(u - (u0 + (u1 - u0) * t + 0.012 * Math.sin(t * 5 + u0 * 40)));
      d = Math.min(d, 1 - d) / w;
      if (d < 1) h += a * smooth(0, 0.35, t) * (1 - 0.8 * smooth(0.72, 1, v)) * (1 - d * d) ** 2;
    }
    return h;
  };
  const rough = (f, seed) => (u, v) => f(u, v) * (1 + 0.35 * noise3(u * 9, v * 3.5, seed * 31, 23)) + 0.003 * noise3(Math.cos(u * 6.2832) * 1.6, Math.sin(u * 6.2832) * 1.6, v * 4 + seed * 7, 29);
  const sheetOf = (loops, lines, t) => put(fm.sleeve(loops, { t, step: STEP * 0.85, fold: rough(pleats(lines), loops[0][0][0]) }), 'add', 0.006);
  // the loops run: front, and then round by her own right (or left) side and the back
  // ---- her right: from the neckline round the arm, wide, turned back in a thick roll over the elbow, hanging behind
  {
    const edge = [[-0.142, 1.336, -0.02], [-0.19, 1.318, -0.04], [-0.205, 1.272, -0.088], [-0.195, 1.198, -0.148], [-0.153, 1.13, -0.18], [-0.107, 1.18, -0.155], [-0.084, 1.258, -0.09], [-0.096, 1.312, -0.042]];
    sheetOf([
      [[-0.084, 1.4, 0.006], [-0.118, 1.462, -0.014], [-0.136, 1.494, -0.07], [-0.124, 1.5, -0.132], [-0.078, 1.505, -0.154], [-0.028, 1.5, -0.142], [-0.03, 1.42, -0.08], [-0.046, 1.375, -0.004]],
      [[-0.112, 1.366, -0.008], [-0.163, 1.39, -0.028], [-0.184, 1.388, -0.086], [-0.172, 1.36, -0.148], [-0.13, 1.325, -0.172], [-0.086, 1.335, -0.146], [-0.066, 1.345, -0.085], [-0.072, 1.345, -0.022]],
      edge,
    ], [[0.99, 0, 1.02, 1, 0.05, 0.007], [0.1, 0.02, 0.085, 1, 0.045, 0.015], [0.19, 0.1, 0.18, 1, 0.032, 0.012], [0.27, 0.0, 0.285, 1, 0.045, 0.02], [0.37, 0.15, 0.385, 1, 0.03, 0.013], [0.46, 0.05, 0.48, 1, 0.048, 0.018], [0.58, 0.15, 0.6, 1, 0.045, 0.012], [0.9, 0.1, 0.9, 1, 0.045, 0.007]], 0.009);
    const n = norm(cross(sub(edge[2], edge[6]), sub(edge[0], edge[4])));
    const out = dot(n, sub(JOINTS.armR.wr, JOINTS.armR.el)) > 0 ? n : mul(n, -1);
    const lift = [1, 0.95, 0.7, 0.25, 0, 0.15, 0.55, 0.9], centre = [-0.145, 1.28, -0.07];
    const at = (i, off, grow, r) => [...madd(madd(edge[i], out, off), norm(sub(edge[i], centre)), grow), r];
    put(tube(edge.map((p, i) => at(i, 0.002, -0.002 * lift[i], 0.0055 + 0.009 * lift[i])), { closed: true, min: STEP * 0.6 }), 'add', 0.003);
    // the turned-back cloth lies over the elbow in two more folds, which sink into the sleeve behind
    put(tube([6, 7, 0, 1, 2].map((i, k) => at(i, -0.02, [-0.012, 0.005, 0.006, 0.004, -0.014][k], 0.003 + 0.0098 * [0.2, 0.9, 1, 0.9, 0.1][k])), { min: STEP * 0.6 }), 'add', 0.005);
    put(tube([[7, 0, -0.012], [7, 1, 0.003], [0, 0.5, 0.005], [1, 0, 0.004], [1, 0.8, -0.012]].map(([i, f, g], k) => { const p = at(i, -0.042 - 0.005 * k, g, 0), q = at((i + 1) % 8, -0.042 - 0.005 * k, g, 0); return [...lerp(p, q, f), [0.003, 0.0085, 0.0095, 0.0085, 0.003][k]]; }), { min: STEP * 0.6 }), 'add', 0.008);
  }
  // ---- her left: from the clasp over the arm, long and wide open under the raised forearm
  {
    const edge = [[0.332, 1.386, -0.036], [0.376, 1.345, -0.042], [0.394, 1.255, -0.055], [0.384, 1.165, -0.07], [0.342, 1.128, -0.078], [0.298, 1.168, -0.064], [0.262, 1.262, -0.048], [0.28, 1.35, -0.03]];
    sheetOf([
      [[0.2, 1.572, -0.035], [0.216, 1.572, -0.04], [0.224, 1.57, -0.062], [0.216, 1.57, -0.084], [0.2, 1.57, -0.09], [0.182, 1.57, -0.084], [0.176, 1.57, -0.062], [0.184, 1.572, -0.04]],
      [[0.222, 1.545, 0.002], [0.268, 1.55, -0.016], [0.286, 1.545, -0.064], [0.268, 1.545, -0.112], [0.215, 1.55, -0.134], [0.17, 1.55, -0.112], [0.15, 1.55, -0.062], [0.17, 1.55, -0.018]],
      [[0.262, 1.45, -0.012], [0.31, 1.45, -0.036], [0.328, 1.43, -0.085], [0.312, 1.41, -0.135], [0.268, 1.4, -0.158], [0.222, 1.42, -0.14], [0.196, 1.44, -0.085], [0.214, 1.45, -0.028]],
      [[0.308, 1.405, -0.03], [0.352, 1.38, -0.056], [0.374, 1.3, -0.108], [0.366, 1.2, -0.138], [0.33, 1.14, -0.142], [0.286, 1.19, -0.135], [0.244, 1.3, -0.102], [0.25, 1.39, -0.04]],
      edge,
    ], [[0.02, 0, 0.0, 1, 0.045, 0.007], [0.1, 0.05, 0.11, 1, 0.04, 0.01], [0.19, 0.0, 0.2, 1, 0.045, 0.015], [0.28, 0.2, 0.29, 1, 0.03, 0.012], [0.36, 0.05, 0.365, 1, 0.045, 0.018], [0.46, 0.15, 0.45, 1, 0.032, 0.013], [0.55, 0.0, 0.55, 1, 0.045, 0.016], [0.67, 0.1, 0.69, 1, 0.045, 0.012], [0.9, 0.05, 0.88, 1, 0.05, 0.009]], 0.009);
    put(tube(edge.map((p) => [...p, 0.0072]), { closed: true, min: STEP * 0.6 }), 'add', 0.004);
  }
  // the cloth over the left shoulder, one round form from the neck to the arm
  fn([0.1, 1.44, -0.18], [0.32, 1.67, 0.05], fm.ellipsoid(F0, [0.212, 1.545, -0.067], [0.076, 0.085, 0.076]), 'add', 0.03);
  vol.soften([0.2, 1.585, -0.065], 0.1, 60);
  for (const f of [
    [[0.15, 1.612, -0.02, 0.003], [0.185, 1.631, -0.045, 0.008], [0.238, 1.616, -0.07, 0.0095], [0.282, 1.562, -0.085, 0.0095], [0.306, 1.49, -0.095, 0.004]],
    [[0.15, 1.618, -0.07, 0.003], [0.19, 1.625, -0.095, 0.008], [0.234, 1.598, -0.123, 0.0095], [0.264, 1.542, -0.14, 0.0085], [0.281, 1.47, -0.148, 0.004]],
    [[0.19, 1.6, 0.0, 0.003], [0.23, 1.597, -0.007, 0.008], [0.27, 1.552, -0.018, 0.009], [0.291, 1.49, -0.028, 0.004]],
  ]) put(tube(f, { min: STEP * 0.6 }), 'add', 0.014);
  vol.soften([0.23, 1.57, -0.075], 0.13, 7);
  // the hem of the chemise, a rolled band all the way round: over the breast, round the arm, across the back, over the
  // left shoulder to the clasp: `[from which side, u, v]`
  const edge = [
    ...[0.172, 0.152, 0.124, 0.092, 0.055, 0.02].map((x, i) => [0, x, [1.575, 1.53, 1.475, 1.43, 1.394, 1.374][i]]),
    ...[-0.02, -0.046, -0.07, -0.088, -0.102, -0.115, -0.127].map((x) => [0, x, neckline(x) - 0.006]),
    [-90, -0.05, 1.492], [-90, -0.085, 1.497], [-90, -0.12, 1.499], [180, 0.11, 1.498], [180, 0.075, 1.493], [180, 0.045, 1.472],
    [180, 0.02, 1.44], [180, -0.02, 1.418], [180, -0.06, 1.424], [180, -0.095, 1.448], [180, -0.124, 1.492], [180, -0.146, 1.545], [180, -0.158, 1.592],
  ];
  // laid as a flat ribbon: four thin cords side by side on the cloth, fused
  const cords = [0, 0.0058, 0.0116, 0.0166].map((off, c) => {
    const band = [];
    edge.forEach(([az, u, v], i) => {
      const A = edge[i - 1] && edge[i - 1][0] === az ? edge[i - 1] : edge[i], B = edge[i + 1] && edge[i + 1][0] === az ? edge[i + 1] : edge[i];
      const du = B[1] - A[1], dv = B[2] - A[2], l = Math.hypot(du, dv) || 1, s = du > 0 ? 1 : -1;
      const uu = u + ((s * dv) / l) * off, vv = v - ((s * du) / l) * off;
      const t = (az * Math.PI) / 180, f = [Math.sin(t), 0, Math.cos(t)], r = [Math.cos(t), 0, -Math.sin(t)];
      for (let w = 0.3; w > -0.1; w -= 0.0015) {
        const p = [r[0] * uu + f[0] * w, vv, r[2] * uu + f[2] * w];
        if (vol.sample(...p) < 0) { band.push([...madd(p, f, 0.0004), c === 0 || c === 3 ? 0.0047 : 0.0043]); break; }
      }
    });
    return band;
  });
  for (const c of cords) put(tube(c, { min: STEP * 0.6 }), 'add', 0.005);
  log('sleeves');
}

/* ------------------------------------------------------------------------------------------- the hands */

/**
 * A hand set joint by joint: `wrist` and its radius, `knuckles` = four points (index first), `fingers` = the next
 * three joints of each, `thumb` = four points from its root. `s` scales the thickness.
 */
function hand({ wrist, back, knuckles, fingers, thumb, s = 1 }) {
  const all = [wrist, ...knuckles, ...fingers.flat(), ...thumb];
  const lo = [0, 1, 2].map((k) => Math.min(...all.map((p) => p[k])) - 0.035), hi = [0, 1, 2].map((k) => Math.max(...all.map((p) => p[k])) + 0.035);
  // the back of the hand: the four bones from the wrist fused into one form
  const bones = knuckles.map((k, i) => fm.roundCone(lerp(wrist, k, 0.06), k, 0.0185 * s, (0.0138 - 0.0006 * i) * s));
  const pad = fm.roundCone(lerp(wrist, thumb[0], 0.5), lerp(thumb[0], knuckles[0], 0.35), 0.019 * s, 0.015 * s);
  fn(lo, hi, (x, y, z) => {
    let d = pad(x, y, z);
    for (const b of bones) d = smin(d, b(x, y, z), 0.012);
    return d;
  }, 'add', 0.01);
  const R = [0.0104, 0.0108, 0.0102, 0.009];
  // each finger is one smooth line through its joints, a little thinner between them; it is put on its own, so that
  // the fingers touch but do not melt together
  const chain = (pts, r) => {
    const w = fm.walk(fm.curve(pts.map((p, i) => [...p, r[i]])), Math.max(STEP * 0.5, 0.0006));
    put(new Float32Array(w.flatMap((p) => { let d = 1; for (const q of pts) d = Math.min(d, len(sub(p, q))); return [p[0], p[1], p[2], p[3] * (1 - 0.05 * smooth(0.003, 0.011, d))]; })), 'add', 0.0022);
  };
  fingers.forEach((f, i) => chain([knuckles[i], ...f], [knuckles[i], ...f].map((_, k) => mix(1.08, 0.82, (k / f.length) ** 1.3) * R[i] * s)));
  chain(thumb, [0.0145, 0.0125, 0.0116, 0.0092].map((q) => q * s));
  if (back) for (const p of knuckles) put(new Float32Array([...madd(p, back, 0.0022), 0.0092 * s]), 'add', 0.008);
}

if (on('hands')) {
  hand({
    wrist: JOINTS.armR.wr, back: norm([-0.3, 0.3, 0.88]),
    knuckles: [[-0.096, 1.116, 0.128], [-0.114, 1.109, 0.131], [-0.131, 1.106, 0.123], [-0.146, 1.109, 0.11]],
    fingers: [
      [[-0.082, 1.084, 0.151], [-0.077, 1.058, 0.158], [-0.074, 1.04, 0.156]],
      [[-0.119, 1.07, 0.153], [-0.1225, 1.043, 0.157], [-0.123, 1.026, 0.152]],
      [[-0.1385, 1.068, 0.144], [-0.1425, 1.043, 0.147], [-0.143, 1.027, 0.142]],
      [[-0.1555, 1.076, 0.129], [-0.16, 1.055, 0.131], [-0.1605, 1.042, 0.125]],
    ],
    thumb: [[-0.1, 1.142, 0.085], [-0.07, 1.118, 0.095], [-0.052, 1.092, 0.11], [-0.047, 1.072, 0.122]], s: 1.17,
  });
  // the cloth she has drawn up between the first finger and the second
  put(tube([[-0.099, 1.1, 0.14, 0.006], [-0.1, 1.078, 0.158, 0.0105], [-0.0995, 1.045, 0.164, 0.012], [-0.098, 1.0, 0.159, 0.0115], [-0.099, 0.95, 0.15, 0.009], [-0.102, 0.9, 0.146, 0.005]], { min: STEP * 0.6 }), 'add', 0.005);
  // ---- her left hand: a fist closed round the stems, the palm to the front
  const U = norm([-0.16, 0.95, -0.24]), Pc = [0.367, 1.433, 0.052];
  // the palm
  fn([0.3, 1.35, -0.05], [0.43, 1.51, 0.13], fm.ellipsoid(frame(Pc, [1, 0, 0], norm(cross([0, 0, 1], [1, 0, 0])), [0, 0, 1]), [-0.004, -0.004, -0.004], [0.034, 0.042, 0.022]), 'add', 0.012);
  const kn = [0.029, 0.0095, -0.0095, -0.0265].map((a, i) => add(add(Pc, mul(U, a)), [[0.033, 0.036, 0.032, 0.0255][i], 0, [-0.004, 0, -0.001, -0.005][i]]));
  hand({
    wrist: JOINTS.armL.wr, back: null,
    knuckles: kn,
    // each finger goes round the stems
    fingers: kn.map((k, i) => [6, 46, 86, 124, [148, 168, 160, 140][i]].map((g, n) => { const q = [0.032, 0.034, 0.0325, 0.029][i] * (1 - 0.035 * n), a = (g * Math.PI) / 180; return [Pc[0] + 0.008 + Math.cos(a) * q, k[1] + 0.002 + [0.0055, 0.0035, 0.0025, 0.004][i] * n, Pc[2] + 0.022 + Math.sin(a) * q + (k[2] - Pc[2]) * 0.6]; })),
    thumb: [[-0.026, -0.024, -0.012], [-0.039, 0.012, 0.012], [-0.032, 0.04, 0.028], [-0.018, 0.058, 0.036]].map((d) => add(Pc, d)), s: 1.08,
  });
  const axis = add(Pc, [0.008, 0, 0.022]);
  for (let q = 0; q < 7; q++) {
    const a = q * 0.898, d = q ? [Math.cos(a) * 0.0105, 0, Math.sin(a) * 0.0075] : [0, 0, 0];
    put(tube([[...madd(add(axis, mul(d, 1.25)), U, -0.058 + 0.003 * Math.cos(q * 2.4)), 0.006], [...madd(add(axis, d), U, -0.03), 0.0062], [...madd(add(axis, d), U, 0.05), 0.0065]], { min: STEP * 0.6 }), 'add', 0.002);
  }
  // the elbow, round where the kit's forearm and the clay of the upper arm meet
  vol.soften([JOINTS.armL.el[0], JOINTS.armL.el[1] + 0.005, JOINTS.armL.el[2] + 0.02], 0.06, 14);
  log('hands');
}

/* ----------------------------------------------------------------------------------------- the flowers */

const setFlower = (kind, c, n, r, seed) => flowerAt((lo, hi, f, k) => fn(lo, hi, f, 'add', k), kind, c, norm(n), r, seed);

if (on('posy')) {
  const P = [0.361, 1.499, 0.068];
  put(new Float32Array([...P, 0.03, ...add(P, [0.003, -0.016, 0.004]), 0.026]), 'add', 0.004);
  const list = [['rose', -0.42, 0.2, 0.9, 0.0215], ['rose', 0.5, 0.5, 0.8, 0.0205], ['rose', -0.95, 0.3, 0.1, 0.02], ['daisy', 0.95, 0.2, 0.35, 0.019], ['daisy', -0.4, 0.95, 0.5, 0.021], ['rose', 0.5, 0.95, 0.3, 0.021], ['bud', 0.05, 1, -0.4, 0.02], ['daisy', -0.9, 0.5, -0.4, 0.02], ['bud', 0.9, 0.4, -0.5, 0.019], ['daisy', 0.1, 0.4, -1, 0.021], ['daisy', 0.12, -0.32, 0.95, 0.0165], ['daisy', 0.78, -0.35, 0.65, 0.015], ['daisy', -0.75, -0.35, 0.6, 0.015]];
  list.forEach(([k, x, y, z, r], i) => { const n = norm([x, y, z]); setFlower(k, madd(P, n, 0.024 + r * 0.42), n, r * 1.08, 60 + i); });
}

if (on('clasp')) {
  // the flowers that pin the chemise on her left shoulder: `[kind, x, y (as seen from the front), faces, radius]`
  [['daisy', 0.166, 1.534, [-0.25, 0.1, 0.95], 0.034], ['cup', 0.212, 1.578, [-0.2, 0.35, 0.9], 0.03], ['cup', 0.252, 1.603, [0.35, 0.55, 0.75], 0.029], ['cup', 0.243, 1.486, [0.3, -0.45, 0.85], 0.029], ['rose', 0.298, 1.546, [0.8, 0.3, 0.55], 0.025], ['daisy', 0.262, 1.557, [0.5, 0.2, 0.85], 0.018], ['bud', 0.2, 1.515, [0, -0.4, 1], 0.014], ['bud', 0.228, 1.532, [0.2, -0.2, 1], 0.016]]
    .forEach(([k, x, y, n, r], i) => {
      let z = 0.2;
      while (z > -0.12 && vol.sample(x, y, z) > 0) z -= 0.002;
      setFlower(k, [x + n[0] * r * 0.4, y + n[1] * r * 0.4, z + r * (k === 'bud' ? 0.3 : 0.45)], n, r, 80 + i);
    });
}

if (on('heap')) {
  // the flowers in the bag, as the eye finds them from the front: `[kind, x, y, radius]`; each lies on what is there
  const L = [
    ['bud', -0.005, 1.035, 0.014], ['cup', 0.008, 1.022, 0.0182], ['rose', 0.026, 1.03, 0.024], ['daisy', 0.052, 1.014, 0.0217], ['cup', 0.07, 1.038, 0.0194], ['daisy', 0.074, 0.996, 0.0171], ['bud', 0.092, 1.028, 0.027], ['rose', 0.104, 0.982, 0.029],
    ['bud', 0.12, 1.012, 0.0189], ['daisy', 0.119, 1.055, 0.0228], ['cup', 0.143, 1.04, 0.0194], ['daisy', 0.146, 1.015, 0.0182], ['cup', 0.148, 0.988, 0.0182], ['daisy', 0.166, 0.975, 0.0239], ['cup', 0.168, 1.038, 0.0205], ['daisy', 0.176, 1.01, 0.0182],
    ['bud', 0.187, 0.99, 0.0158], ['rose', 0.213, 1.035, 0.028], ['daisy', 0.2, 0.966, 0.0194], ['cup', 0.215, 0.99, 0.0182], ['daisy', 0.234, 1.006, 0.0182], ['cup', 0.197, 0.928, 0.02], ['bud', 0.232, 0.945, 0.019], ['bud', 0.232, 0.894, 0.031], ['cup', 0.252, 0.98, 0.0182], ['daisy', 0.095, 1.057, 0.0171], ['cup', 0.19, 1.058, 0.0182], ['daisy', 0.25, 1.03, 0.0182], ['bud', 0.27, 1.0, 0.017],
    ['daisy', 0.034, 1.004, 0.0145], ['daisy', 0.09, 1.006, 0.0135], ['daisy', 0.128, 0.996, 0.0135], ['daisy', 0.157, 1.056, 0.015], ['daisy', 0.182, 0.95, 0.0145], ['daisy', 0.216, 0.962, 0.0135], ['daisy', 0.232, 1.052, 0.015], ['daisy', 0.215, 0.918, 0.0135], ['bud', 0.05, 1.045, 0.0145], ['daisy', 0.268, 0.97, 0.014],
  ];
  const j = fm.rng(4903);
  L.forEach(([k, x, y, r], i) => {
    // where the eye meets the marble there (or the gap of the bag, filled to the lip)
    let z = 0.26;
    while (z > 0.05 && vol.sample(x, y, z) > 0) z -= 0.002;
    z = Math.max(z, 0.166 + 0.02 * smooth(1.06, 0.96, y) - 0.25 * Math.max(0, x - 0.2));
    setFlower(k, [x, y, z + r * (k === 'daisy' ? 0.1 : 0.32)], [(j() - 0.5) * 0.7 + (x - 0.12) * 1.5, 0.35 + (j() - 0.5) * 0.6, 1], r, 100 + i);
  });
  // what lies under them
  put(new Float32Array(L.filter((f) => f[2] > 0.95).flatMap(([, x, y, r]) => [x, y - 0.008, 0.157 - 0.25 * Math.max(0, x - 0.2), r * 0.95])), 'add', 0.01);
  log('flowers');
}

/* ------------------------------------------------------------------------------------------- the feet */

if (on('feet')) {
  for (const [L, sgn] of [[JOINTS.legR, -1], [JOINTS.legL, 1]]) {
    const a = (L.toe * Math.PI) / 180, fw = [Math.sin(a), 0, Math.cos(a)], med = mul([fw[2], 0, -fw[0]], -sgn);
    const y0 = SLAB.h - 0.002;
    const ACR = [0.031, 0.012, -0.004, -0.0185, -0.0315], TIP = [0.196, 0.198, 0.19, 0.178, 0.164], RAD = [0.0152, 0.0112, 0.0105, 0.0099, 0.0092];
    for (let i = 0; i < 5; i++) {
      const base = madd(madd(L.ankle, fw, 0.13), med, ACR[i] * 0.92), tip = madd(madd(L.ankle, fw, TIP[i]), med, ACR[i] * 1.13), r = RAD[i];
      const at = (t, y, q) => [mix(base[0], tip[0], t), y0 + y, mix(base[2], tip[2], t), r * q];
      put(tube([at(0, r * 2.1, 1.05), at(0.45, r * 1.95, 1.0), at(0.75, r * 1.25, 1.0), at(1, r * 0.95, 0.97)], { min: STEP * 0.6 }), 'add', 0.0035);
    }
    put(new Float32Array([...madd(add(L.ankle, [0, 0.012, 0]), med, 0.025), 0.016, ...madd(add(L.ankle, [0, 0.002, -0.004]), med, -0.024), 0.015]), 'add', 0.012);
  }
  log('feet');
}

/* ----------------------------------------------------------------------------- the lock on her shoulder */

if (on('lock')) {
  // the hair let down from the nape: one broad lock over the left shoulder, one down the back; each is a sheaf of
  // strands that wave together, and part and curl at the end
  for (const [ph, wide, ctrl] of [
    [0.4, 0.05, [[0.058, 1.74, -0.158], [0.09, 1.7, -0.15], [0.124, 1.66, -0.135], [0.158, 1.626, -0.118], [0.184, 1.588, -0.122], [0.192, 1.54, -0.142], [0.18, 1.49, -0.158], [0.168, 1.45, -0.166]]],
    [1.6, 0.046, [[0.044, 1.745, -0.165], [0.032, 1.695, -0.17], [0.02, 1.65, -0.165], [0.008, 1.605, -0.155], [0.006, 1.56, -0.152], [0.014, 1.515, -0.154], [0.02, 1.475, -0.158]]],
  ]) {
    const path = fm.curve(ctrl.map((p) => [...p, 0]));
    for (let k = 0; k < 6; k++) {
      const pts = [], o = k / 5 - 0.5, long = 1 - 0.16 * ((k * 5) % 7) / 6;
      for (let q = 0; q <= 34; q++) {
        const t = (q / 34) * long, p = path(t), n = path(Math.min(1, t + 0.01)), m = path(Math.max(0, t - 0.01));
        const T = norm(sub(n, m)), S = norm(cross(T, [0.25, 0.1, -1])), N = norm(cross(S, T));
        const full = 0.72 + 0.5 * smooth(0, 0.3, t) - 1.02 * smooth(0.4, 1, t), end = smooth(1.02, 0.7, t / long);
        const side = o * wide * full + 0.011 * Math.sin(t * 15 + ph + k * 0.22) * smooth(0, 0.2, t) + 0.006 * Math.sin(t * 7 + k * 1.9) * t;
        const up = 0.012 * Math.sqrt(Math.max(0, 1 - 3.4 * o * o)) + 0.004 * Math.sin(k * 2.4 + t * 6);
        pts.push([...madd(madd(p, S, side), mul(N, dot(N, [0.2, 0, -1]) > 0 ? 1 : -1), up), 0.0108 * (0.5 + 0.5 * end) * (0.9 + 0.2 * ((k * 3) % 5) / 4)]);
      }
      put(tube(pts, { min: STEP * 0.6 }), 'add', 0.0025);
    }
  }
}

/* ----------------------------------------------------------------------- surface, shading, the levels */

if (opt('save', '')) writeFileSync(ROOT + opt('save'), Buffer.from(vol.d.buffer));
mkdirSync(ROOT + OUT.replace(/\/[^/]*$/, ''), { recursive: true });
const mesh = skin(vol, log);
// the slab lies flat on the pedestal
if (!PART && ROI[0][1] === 0) for (let i = 1; i < mesh.pos.length; i += 3) if (mesh.pos[i] < 0.004) mesh.pos[i] = 0;
if (flag('ao')) {
  const ao = flag('rays') ? openness(vol, mesh, 16, 5) : quickOpenness(vol, mesh);
  paint(mesh, ao, opt('shade', PART ? 'plain' : '') === 'plain' ? (a) => clamp(0.25 + 0.75 * ((a - 0.15) / 0.45)) : shadeCurve(ao));
  log('ambient shading of the master');
}
if (flag('bake') || flag('master')) writeMaster(`${ROOT}${OUT}.mesh`, mesh);

const cams = [];
const [pw, ph] = opt('size', '480x720').split('x').map(Number);
for (const name of opt('shots', '').split(',').filter(Boolean)) cams.push(camera(PHOTO[name]));
for (const name of opt('views', '').split(',').filter(Boolean)) cams.push(camOf(namedView(name, 2.0)));
for (const a of argv.filter((s) => s.startsWith('--cam='))) cams.push(camOf(a.slice(6).split(',').map(Number)));
if (cams.length) {
  const file = `${ROOT}${opt('png', OUT + '.png')}`;
  picture(file, mesh, cams, pw, ph);
  log(`picture ${file}`);
}

if (flag('bake')) {
  // the lids and the lips are the finest work on the statue: the simplifier sees them larger still
  const FACE_FOCUS = [[hp(-0.28, -0.01, 0.6), 0.034, 1.5], [hp(0.28, -0.01, 0.6), 0.034, 1.5], [hp(0, -0.55, 0.68), 0.036, 1.5]];
  await bake(vol, mesh, {
    dir: `${ROOT}${opt('levels', 'src/cities/spb/landmarks/summer-garden/flora')}`, log,
    front: { lo: [-0.15, 0.014, SLAB.d / 2 - 0.012], hi: [0.15, 0.084, SLAB.d / 2 + 0.01], z: SLAB.d / 2 - 0.0005, strokes: INSCRIPTION.map(([a, b, c, d, r]) => [a, b, c, d, Math.max(r, 0.0017)]) },
    focus: [[hp(0, -0.2, 0.55), 0.17, 1.2], ...FACE_FOCUS, [JOINTS.armR.wr, 0.09, 0.8], [add(JOINTS.armL.wr, [0.01, 0.05, 0.03]), 0.09, 0.8], [[-0.06, 0.05, 0.2], 0.07, 2.0], [[0.06, 0.05, 0.2], 0.07, 2.0]],
  });
}
log('done');
