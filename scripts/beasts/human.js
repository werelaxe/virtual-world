/**
 * A human face pressed in clay, for the sphinxes: the classical woman of the Empire and the pharaoh of the eighteenth
 * dynasty are the same masses in other proportions.
 *
 * Head units: 1 = half the width of the face at the cheekbones; the origin lies in the middle of the head on the line
 * of the eyes; the chin stands at -1.6, the crown at 1.53, the front of the eyes at z = 1, the tip of the nose at 1.45.
 * The thin things (lids, brows, lips, painted lines) are first laid on the skin with `C.onto`, so that they stand out
 * of it evenly wherever the masses below have been moved.
 */
import { madd, mix } from '../../src/world/landmark/kit/beast/mesh.js';
import { headFrame } from './face.js';

/**
 * `f`: `lips` (how full), `mouth` (how wide), `noseWide`, `noseLong`, `eyeLong`, `eyeHigh`, `slant` (how far the outer
 * corner stands above the inner one), `cheeks`, `jaw`, `brow`, `browIn` (its inner end lifted: a calm look), `browUp` (the whole brow lifted), `smile`, `ears` (size, 0 = none), `earUp`, `earOut`,
 * `greek` (0 .. 1: the bridge of the nose runs on straight into the forehead), `mouthUp` (the mouth nearer to the nose), `skull` (how far the
 * back of the head stands out: under a close hood less than 1), `skullTop` (how high it stands, under a low cap less than 1), `full` (0 .. 1: round cheeks without a hollow, a full oval),
 * `duct` (the flesh in the inner corner of the eye, 0 = none: an open pit),
 * `earFront` (how far forward they sit), `earSide` (how far they stand off the head), `earTall` (their height against their depth), `noseOut` (how far the nose stands out),
 * `lidLow` (how far the lower lid drops), `ballTall` (the height of the eyeball in a head pressed flat),
 * `bold` (how broad and deep the thin lines are cut, 1: a big face needs them broader than the grid of its skin),
 * `cosmetic` (the painted lines of the Egyptians in low relief: brows and the tails of the eyes).
 */
export function humanFace(C, H, face, o = {}) {
  const f = { lips: 1, mouth: 1, noseWide: 1, noseLong: 1, eyeLong: 1, eyeHigh: 1, slant: 0, cheeks: 1, jaw: 1, brow: 1, browIn: 0, browUp: 0, smile: 0, ears: 1, earUp: 0, earOut: 0, earFront: 0, earSide: 0, earTall: 1, noseOut: 1, lidLow: 1, ballTall: 0, greek: 0, mouthUp: 0, skull: 1, skullTop: 1, full: 0, duct: 0, bold: 1, cosmetic: 0, ...(o.human || {}) };
  const { hs, at, ax, r } = headFrame(H);
  const E = (x, y, z, rx, ry, rz, k, more) => C.ell(at(x, y, z), r(rx, ry, rz), { ax, k: k * hs, ...more });
  const sec = (st) => st.map((q) => [q[0], ...q.slice(1).map((v) => v * hs)]);
  const L = (pts, st, k, more) => C.chain(pts.map((p) => at(...p)), sec(st), { k: k * hs, x: ax[0], ...more });
  const D = (p, q, rad, a) => C.dent(at(...p), typeof rad === 'number' ? rad * hs : r(...rad), a * hs, { to: q ? at(...q) : undefined, ax });
  /** Points on the skin under `pts`, lifted by `lift`. */
  const skin = (pts, lift = 0) => {
    C.table = null;
    const q = pts.map((p) => C.onto(at(...p), hs * 7));
    C.table = null;
    return q.map((a) => madd(a.p, a.n, lift * hs));
  };
  /** A thin line on the skin. */
  const line = (pts, st, k, lift, more) => C.chain(skin(pts, lift), sec(st), { k: k * hs, x: ax[2], ...more });
  /** A furrow along `pts`, laid on the skin. */
  const furrow = (pts, rad, a) => {
    C.crease(skin(pts), r(...rad), a * hs, { ax });
  };
  const two = (fn) => {
    fn(-1);
    fn(1);
  };
  const J = f.jaw, ck = f.cheeks;
  // the skull and the oval of the face
  E(0, 0.55 * f.skullTop, -0.25, 1.0, 0.98 * f.skullTop, 1.25 * f.skull, 0.2);
  E(0, -0.2, 0.22, 0.9, 0.98, 0.84, 0.2);
  E(0, 0.55, 0.42, 0.82, 0.55, 0.65, 0.2);
  L([[-0.78 * J, -0.5, 0], [-0.52 * J, -1.06, 0.44], [0, -1.36, 0.78], [0.52 * J, -1.06, 0.44], [0.78 * J, -0.5, 0]], [[0, 0.2], [1, 0.2], [2, 0.2], [3, 0.2], [4, 0.2]], 0.22, { x: ax[1] });
  E(0, -1.38, 0.88, 0.22 * mix(1, J, 0.5), 0.19, 0.2, 0.14);
  two((s) => {
    E(s * 0.56, -0.3, 0.56, 0.32, 0.24, 0.27, 0.22);
    E(s * 0.4 * mix(1, J, 0.5), -0.72, 0.6, 0.33 * ck, 0.42, 0.32 * ck, 0.24);
    // the temple
    D([s * 0.92, 0.35, 0.42], null, [0.16, 0.26, 0.26], -0.05);
  });
  E(0, -0.86, 0.78, 0.38, 0.34, 0.34, 0.22);
  if (f.full) {
    two((s) => E(s * 0.46, -0.58, 0.42, 0.42 * f.full, 0.62 * f.full, 0.5 * f.full, 0.26));
    E(0, -1.12, 0.6, 0.5 * f.full, 0.4 * f.full, 0.42 * f.full, 0.25);
  }

  // the sockets under the brow; then the lids as a shell over the ball, cut open along the almond of the eye, and the
  // ball inside: so the edge of a lid is one clean line and stands off the ball by its own thickness
  // (in a head that is pressed flat the ball stays round)
  const tall = f.ballTall || 1 / (H.sy || 1);
  const bd = f.bold, back = 0.035 * (bd - 1);
  const eL = f.eyeLong, eH = f.eyeHigh, sl = f.slant, ex = 0.43;
  two((s) => {
    E(s * 0.45, 0.02, 1.24, 0.3, 0.17, 0.24, 0.2, { cut: true });
    D([s * 0.2, 0.0, 1.0], null, [0.08, 0.12, 0.12], -0.05);
    E(s * ex, -0.01, 0.75, 0.32 * mix(1, eL, 0.5), 0.245 * tall, 0.295, 0.09);
    const x0 = ex - 0.215 * eL, x1 = ex + 0.225 * eL;
    const P = (t) => [s * mix(x0, x1, t), mix(-0.035, 0.01 + sl, t), 1.0 - 0.18 * Math.abs(t - 0.45) ** 1.5];
    const hi = 0.092 * eH, lo = 0.058 * eH * f.lidLow;
    const rows = [[0, 0.004, 0.004], [1, hi * 0.72, lo * 0.6], [2, hi, lo], [3, hi * 0.92, lo], [4, hi * 0.6, lo * 0.72], [5, 0.004, 0.004]];
    // the section of the cut: deep along the axis of the head, `hi` above the line between the corners, `lo` below it
    const st = rows.map(([t, a, b]) => (s > 0 ? [t, 0.2, b, a] : [t, 0.2, a, b]));
    C.chain([0, 1, 2, 3, 4, 5].map((i) => at(...P(i / 5))), sec(st), { x: ax[2], n: 5, k: 0.012 * hs, cut: true });
    E(s * ex, -0.005, 0.755 - back, 0.25 * mix(1, eL, 0.5), 0.235 * tall, 0.25, 0.004);
    // the inner corner is filled with flesh, or it is a pit beside the nose
    if (f.duct) E(s * (ex - 0.17), -0.02, 0.85, 0.1, 0.075, 0.095 * f.duct, 0.05);
    if (o.pupil) {
      const q = skin([[s * (ex - 0.02), 0.012, 1.01]])[0];
      C.ell(q, 0.07 * hs, { k: 0.01 * hs, cut: true });
    }
    // the fold over the upper lid, and the line under the lower one
    const arc = (up, a = 0.02, b = 0.98) => [0, 1, 2, 3, 4].map((i) => {
      const t = mix(a, b, i / 4), p = P(t);
      return [p[0], p[1] + up * Math.sin(Math.PI * mix(0.12, 0.88, t)), p[2] + 0.02];
    });
    furrow(arc(hi + 0.075 * bd), [0.05, 0.022 * bd, 0.05], -0.022 * bd);
    furrow(arc(-lo - 0.08, 0.05, 0.75), [0.05, 0.035, 0.05], -0.014);
    // the brow
    const br = f.brow, bu = f.browUp;
    L([[s * 0.13, 0.2 + f.browIn + bu, 1.0 + 0.08 * f.greek], [s * 0.4, 0.33 + f.browIn * 0.3 + bu, 0.97], [s * 0.72, 0.26 + bu, 0.74], [s * 0.88, 0.1 + bu, 0.5]], [[0, 0.07 * br], [1, 0.085 * br], [2, 0.07 * br], [3, 0.04]], 0.18);
    if (f.cosmetic) {
      const c = 0.032 * f.cosmetic;
      line([[s * 0.17, 0.24 + f.browIn + bu, 1.1], [s * 0.38, 0.35 + f.browIn * 0.3 + bu, 1.06], [s * 0.66, 0.35 + bu, 0.88], [s * 0.93, 0.24 + bu, 0.52]], [[0, c * 1.2, c], [1, c * 1.7, c], [2, c * 1.5, c], [3, c, c * 0.8]], 0.02, 0, { x: ax[1], n: 5 });
      const e = P(0.97);
      line([e, [s * 0.86, 0.02 + sl, 0.66], [s * 0.98, 0.02 + sl, 0.42]], [[0, c, c * 0.7], [2, c * 1.4, c * 0.8]], 0.02, 0, { x: ax[1], n: 5 });
    }
  });

  // the nose: a straight bridge that grows out of the brow, the tip, the wings, the nostrils
  const nw = f.noseWide, nz = (z) => (f.noseOut === 1 ? z : 1 + (z - 1) * f.noseOut), ny = (y) => 0.1 + (y - 0.1) * f.noseLong;
  L([[0, 0.32 + 0.1 * f.greek, 0.98 + 0.1 * f.greek], [0, 0.06, nz(1.05) + 0.12 * f.greek], [0, ny(-0.22), nz(1.18) + 0.07 * f.greek], [0, ny(-0.44), nz(1.29)]], [[0, 0.11 + 0.11 * f.greek, 0.1, 0.2], [1, (0.08 + 0.05 * f.greek) * nw, 0.09, 0.24], [2, 0.09 * nw, 0.1, 0.26], [3, 0.115 * nw, 0.1, 0.2]], 0.1 + 0.05 * f.greek);
  E(0, ny(-0.47), nz(1.3), 0.12 * nw, 0.1, 0.13, 0.09);
  two((s) => {
    E(s * 0.135 * nw, ny(-0.52), nz(1.13), 0.085 * nw, 0.08, 0.14, 0.1);
    E(s * 0.075 * nw, ny(-0.61), nz(1.21), 0.045 * nw, 0.04, 0.08, 0.02, { cut: true });
    D([s * 0.235 * nw, ny(-0.46), 1.06], [s * 0.25 * nw, ny(-0.56), 1.02], [0.035, 0.05, 0.08], -0.022);
    D([s * 0.21, -0.12, 1.05], [s * 0.27, -0.34, 1.0], [0.07, 0.08, 0.1], -0.02);
  });
  furrow([[0, -0.68, 1.12], [0, -0.78, 1.14]], [0.04, 0.04, 0.06], -0.028);

  // the mouth: two lips on the mound, parted by one line that runs a little past them
  const lp = f.lips, mw = f.mouth, sm = f.smile * 0.05;
  const m = (x, y, z) => [x * mw, y + f.mouthUp + sm * (Math.abs(x) / 0.34) ** 2, z];
  const lift = -0.012;
  const upper = skin([m(-0.29, -0.885, 1.0), m(-0.13, -0.835, 1.12), m(0, -0.852, 1.14), m(0.13, -0.835, 1.12), m(0.29, -0.885, 1.0)], lift);
  const lower = skin([m(-0.27, -0.915, 1.0), m(-0.13, -0.965, 1.1), m(0, -0.985, 1.12), m(0.13, -0.965, 1.1), m(0.27, -0.915, 1.0)], lift);
  const cut = [m(-0.33, -0.89, 0.98), m(-0.16, -0.9, 1.12), m(0, -0.912, 1.15), m(0.16, -0.9, 1.12), m(0.33, -0.89, 0.98)];
  C.chain(upper, sec([[0, 0.012 * bd], [1, 0.058 * lp, 0.062 * lp], [2, 0.052 * lp, 0.066 * lp], [3, 0.058 * lp, 0.062 * lp], [4, 0.012 * bd]]), { k: 0.03 * bd * hs, x: ax[1], n: 5 });
  C.chain(lower, sec([[0, 0.012 * bd], [1, 0.062 * lp, 0.062 * lp], [2, 0.074 * lp, 0.074 * lp], [3, 0.062 * lp, 0.062 * lp], [4, 0.012 * bd]]), { k: 0.03 * bd * hs, x: ax[1], n: 5 });
  furrow(cut, [0.03, 0.02 * bd, 0.05], -0.05);
  two((s) => D(m(s * 0.37, -0.89, 0.94), null, [0.05, 0.06, 0.06], -0.022));
  furrow([[-0.12, -1.12, 1.03], [0.12, -1.12, 1.03]], [0.09, 0.05, 0.1], -0.045);

  // the ears: a shell with its rolled rim, the hollow, the lobe
  if (f.ears) two((s) => {
    const q = f.ears, y0 = f.earUp, tilt = f.earOut, et = f.earTall;
    const P = (y, z, d = 0) => [s * (0.97 + f.earSide + d + tilt * (0.2 - z)), y0 + y * q * et, -0.16 + f.earFront + z * q];
    C.ell(at(...P(-0.1, 0)), r(0.075, 0.34 * q * et, 0.2 * q), { ax, k: 0.05 * hs });
    const rim = [[-0.02, 0.15], [0.17, 0.12], [0.27, -0.03], [0.17, -0.18], [-0.05, -0.2], [-0.27, -0.12], [-0.4, 0.03]].map(([y, z]) => P(y, z, 0.06));
    L(rim, [[0, 0.03], [2, 0.048 * q], [4, 0.045 * q], [6, 0.05]], 0.03, { x: ax[0] });
    C.ell(at(...P(-0.05, 0.02, 0.12)), r(0.09, 0.18 * q * et, 0.1 * q), { ax, k: 0.05 * hs, cut: true });
    C.ell(at(...P(-0.42, 0.06, 0.03)), r(0.06, 0.1 * q * et, 0.085 * q), { ax, k: 0.06 * hs });
    C.ell(at(...P(-0.08, 0.17, 0.04)), r(0.04, 0.07 * q * et, 0.05 * q), { ax, k: 0.04 * hs });
  });
  return {
    mouth: at(0, -0.9, 1.15), nose: at(0, ny(-0.47), nz(1.3) + 0.14), crown: at(0, 1.53, -0.2), brow: at(0, 0.45, 1.05), chin: at(0, -1.57, 0.92),
    region: { c: at(0, -0.1, 0.4), half: r(1.2, 1.7, 1.2), ax },
  };
}
