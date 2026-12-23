/**
 * The head of Peter I as Bartolomeo Rastrelli took it from life in 1719 and Mikhail Shemyakin set it, bald and small, on his seated figure (1991). Measured on
 * two photographs of the statue: an egg as broad at the jowls as at the temples, eyes wide apart and narrowed under heavy lids, two folds of a frown over the
 * short nose, a long upper lip, a straight closed mouth with its corners down, a chin lost in the flesh, big ears that stand off low. No moustache: the mask has none.
 * Real metres, head 0.21 high; y = 0 a little under the eyes, +z the face.
 */
import { V, M3, union, add, carve, displace, noise3, smoothstep } from '../../horse-tamers/lib/sdf.js';
import { limb } from '../../garden-statues/lib/anatomy.js';
import { visage } from '../../garden-statues/lib/visage.js';
import { E, onto } from './general.js';

export const HIGH = { crown: 0.082, brow: 0.0205, eye: 0.004, nose: -0.0325, mouth: -0.0565, chin: -0.102 };
export function peterHead() {
  let f = visage({ high: HIGH, width: 1.04, jaw: 1.1, taper: 1.15, cheek: 0.004, bone: 0.0005, chin: 0.0062, under: 0.011, male: 1, age: 0.5, eye: { gap: 0.0341, w: 0.0146, open: 0.0122, lid: 0.0034, fold: 0.0042, ball: 0.0022, deep: 1.35, pupil: 0.0036, tilt: -0.0006 }, brow: { edge: 0.8, arch: 0.0046, deep: 0.0155, out: 0.0058 }, nose: { root: 0.0152, tip: 0.0242, hump: 0.0048, bridge: 0.0102, ball: 0.0124, wings: 0.0172, up: 0.0004 }, mouth: { w: 0.0305, upper: 0.0052, lower: 0.0096, full: 0.0034, bow: 0.0008, smile: -0.0054, part: 0.0016 } });
  // the bare round skull, the jowls, the neck
  f = add(f, [[union(0.03, E([0, 0.01, -0.01], [0.0775, 0.083, 0.0935]), E([0, 0.012, -0.006], [0.066, 0.0865, 0.08]), ...[-1, 1].map((s) => E([0.024 * s, 0.014, -0.004], [0.0535, 0.0725, 0.0865]))), 0.016]]);
  for (const s of [-1, 1]) f = add(f, [[E([0.0365 * s, -0.057, 0.022], [0.0395, 0.044, 0.05], M3.rotY(20 * s)), 0.03], [E([0.023 * s, -0.09, 0.032], [0.031, 0.028, 0.042]), 0.03]]);
  f = add(f, [[limb([[0, -0.05, -0.028, 0.06], [0, -0.11, -0.03, 0.06], [0, -0.19, -0.03, 0.062]]), 0.03]]);
  const parts = [], skin = (x, y, lift) => V.add(onto(f, [x, y, 0.3], [0, 0, 1], 0.4), [0, 0, lift]);
  const line = (list, lift, k) => parts.push([limb(list.map(([x, y, q]) => [...skin(x, y, lift), q])), k]);
  for (const s of [-1, 1]) {
    // the ear stands off, its lobe free
    const at = (y, z, r, o = 0) => [s * (0.0875 + o), -0.02 + y * 1.14 - 0.2 * z, -0.014 + z + 0.2 * y, r];
    parts.push([carve(E([0.0815 * s, -0.022, -0.012], [0.009, 0.028, 0.0165], M3.rotX(-11)), [[E([0.0895 * s, -0.02, -0.01], [0.0065, 0.0165, 0.0085], M3.rotX(-11)), 0.003]]), 0.004], [limb([at(-0.003, 0.012, 0.0036, -0.005), at(0.014, 0.013, 0.0046), at(0.026, 0.003, 0.0052, 0.003), at(0.022, -0.013, 0.0052, 0.007), at(0.006, -0.0185, 0.0048, 0.008), at(-0.012, -0.013, 0.0046, 0.005), at(-0.0245, -0.001, 0.0068, 0.001)]), 0.0025]);
    // the brow is a soft roll of flesh that hangs over the outer corner of the eye; inwards it is drawn down and knit
    line([[s * 0.0135, 0.0145, 0.0046], [s * 0.0215, 0.0185, 0.0056], [s * 0.034, 0.0218, 0.0056], [s * 0.047, 0.019, 0.0052], [s * 0.057, 0.0105, 0.0042], [s * 0.0615, 0.001, 0.0028]], -0.0034, 0.009);
    // heavy lids, a soft pouch under each eye
    line([[s * 0.021, 0.0035, 0.0018], [s * 0.0275, 0.0098, 0.0026], [s * 0.0358, 0.0112, 0.0028], [s * 0.0446, 0.0074, 0.0026], [s * 0.0525, 0.0008, 0.0018]], -0.0004, 0.004);
    line([[s * 0.0225, -0.0032, 0.0016], [s * 0.035, -0.0074, 0.0022], [s * 0.0485, -0.0045, 0.0018]], -0.0004, 0.0038);
    line([[s * 0.0195, -0.0105, 0.0034], [s * 0.033, -0.0165, 0.0046], [s * 0.048, -0.0125, 0.0036]], -0.0046, 0.012);
    // the cheek rolls down from the wing of the nose past the corner of the mouth
    line([[s * 0.0265, -0.03, 0.0046], [s * 0.0385, -0.0425, 0.0066], [s * 0.0435, -0.057, 0.0064], [s * 0.04, -0.071, 0.0044]], -0.0062, 0.018);
    // the frown: a short upright fold on each side of the root of the nose
    line([[s * 0.0062, 0.0128, 0.0026], [s * 0.0078, 0.0188, 0.0036], [s * 0.0092, 0.025, 0.0034], [s * 0.0105, 0.0305, 0.002]], -0.0014, 0.0045);
  }
  // the upper lip hangs a little over the closed mouth, the lower one pushes up against it
  line([-1, -0.62, -0.25, 0.25, 0.62, 1].map((t) => [t * 0.0262, -0.0532 - 0.0046 * t * t, 0.003 - 0.0008 * t * t]), -0.0022, 0.0065);
  line([-1, -0.5, 0, 0.5, 1].map((t) => [t * 0.02, -0.0632 - 0.0016 * t * t, 0.0046 - 0.0014 * t * t]), -0.0054, 0.012);
  // the double chin: a soft roll under the jaw
  parts.push([limb([-1, -0.5, 0, 0.5, 1].map((t) => [0.052 * t, -0.112 + 0.012 * t * t, 0.05 - 0.028 * t * t, 0.019])), 0.02]);
  // the parting: a dark line drawn down at both ends, opened after everything else
  f = add(f, parts);
  f = carve(f, [[limb([-1, -0.8, -0.45, -0.15, 0.15, 0.45, 0.8, 1].map((t) => [...skin(t * 0.0305, -0.0572 - 0.0062 * Math.abs(t) ** 2.4, 0.0004), 0.0026 - 0.0009 * t * t])), 0.0012]]);
  return displace(f, (x, y, z) => (z > 0.02 ? 0.0009 * noise3(x * 90, y * 150, 3.1) * smoothstep(0.016, 0.03, y) * smoothstep(0.075, 0.05, y) * smoothstep(0.05, 0.02, Math.abs(x)) + 0.0006 * noise3(x * 60, y * 60, z * 60) : 0), 0.002, 0.006);
}
