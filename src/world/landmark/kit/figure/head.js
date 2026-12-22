/**
 * The carved head of the sculpted figure: a skull with a jaw line, and a face modelled the way a carver cuts it:
 * the brow ridge over deep sockets, eyeballs between lids with the shadow line under the upper lid, a nose with
 * its bridge, tip, wings and nostrils, the dip above modelled lips, the mouth line and its corners, the groove
 * under the lower lip, a chin, cheekbones, the jaw line with the shaded plane under it, and ears.
 *
 * The face is a set of numbers (`FACE` below): one preset per type (a classical goddess, a baroque garden marble,
 * a youth, a mature bearded god, an old man, a matron, a child, a portrait) and any number may be overridden per
 * statue (`face: { type: 'portrait', noseHook: 0.6, chin: 1.2, jawW: 1.1, ... }`), so no two heads need be alike
 * and a portrait head can be given its own profile.
 *
 * Head space: origin at the centre of the skull, +y up, +z the face, +x the figure's left, lengths in "head
 * units": 1 hu = half the height of the head (chin to crown = 2 hu = 0.126 of the figure). Landmarks: the eyes
 * lie at Y = 0, the brow at 0.15, the base of the nose at -0.36, the mouth at -0.55, the chin ends at -1.
 * The surface is a grid of rows (heights, bent to follow the lid margins and the jaw line, so those stay crisp
 * edges on a coarse grid) and columns (angles round the vertical axis, crowded over the face).
 */
import { DEG, TAU, add, mv, norm, clamp, smooth, mix, grid, lerp3 } from './mesh.js';

/* ------------------------------------------------------------------------------------------- the face types */

/**
 * The numbers of a face. 1 (or 0 where the neutral value is "none") is the classical ideal.
 * - proportions: `eyeY`, `noseY` (base of the nose), `mouthY`, `chinY` (heights in hu), `headW` (width);
 * - brow: `brow` (ridge strength), `browArch`;
 * - eyes: `eyeW`, `eyeOpen`, `eyeDepth` (socket), `lid` (weight of the upper lid), `bags`, `eyeTilt`, `pupils`
 *   (drilled pupils: baroque marbles and every bronze portrait);
 * - nose: `noseProj` (how far it stands out), `noseW`, `noseDip` (0 = the Greek profile, brow and nose in one
 *   line; 1 = a deep root), `noseHook` (an aquiline bridge), `noseTip` (the ball of the tip), `noseUp` (turned up);
 * - mouth: `lips` (fullness), `mouthW`, `smile`;
 * - chin and jaw: `chin` (how far forward), `chinW`, `cleft`, `jawW`, `jawSq` (a square angle under the ear),
 *   `doubleChin`, `jowls`;
 * - cheeks: `cheekbone`, `cheeks` (+ full, − hollow), `nasolabial` (the fold from the nose to the mouth);
 * - `forehead` (+ sloping back, − bulging), `wrinkles`.
 */
export const FACE = Object.freeze({
  classical: {
    eyeY: 0, noseY: -0.36, mouthY: -0.555, chinY: -0.84, headW: 1,
    brow: 1, browArch: 1, eyeW: 1, eyeOpen: 1, eyeDepth: 1, lid: 1, bags: 0, eyeTilt: 0, pupils: false,
    noseProj: 1, noseW: 1, noseDip: 0, noseHook: 0, noseTip: 1, noseUp: 0,
    lips: 1, mouthW: 1, smile: 0,
    chin: 1, chinW: 1, cleft: 0, jawW: 1, jawSq: 0, doubleChin: 0, jowls: 0,
    cheekbone: 1, cheeks: 0, nasolabial: 0, forehead: 0, wrinkles: 0,
  },
  /** The Venetian marbles of the Summer Garden: a round full face, heavy lids, a small full mouth, drilled pupils. */
  baroque: { cheeks: 0.9, lips: 1.2, mouthW: 0.88, noseDip: 0.35, noseTip: 1.15, chin: 1.05, lid: 1.25, eyeOpen: 0.92, pupils: true, smile: 0.3, jawW: 1.07, headW: 1.03, doubleChin: 0.25, cheekbone: 0.7 },
  /** A smooth young man: an ephebe, Apollo, Antinous. */
  youth: { cheeks: 0.25, brow: 0.9, lips: 1.1, chin: 1.05 },
  /** A man in his strength: a bearded god, a general. */
  mature: { brow: 1.4, noseDip: 0.4, noseHook: 0.22, noseProj: 1.06, nasolabial: 0.55, cheeks: -0.15, eyeDepth: 1.2, jawSq: 0.5, lips: 0.9, chin: 1.1 },
  /** An old man: sunken cheeks, a hooked nose, bags under the eyes, a furrowed brow. */
  old: { brow: 1.6, noseDip: 0.6, noseHook: 0.5, noseProj: 1.14, noseTip: 1.2, nasolabial: 1, cheeks: -0.75, cheekbone: 1.35, bags: 1, eyeDepth: 1.4, eyeOpen: 0.85, lid: 1.3, lips: 0.6, wrinkles: 1, jowls: 0.55, pupils: true },
  /** A full-faced woman of middle years. */
  matron: { cheeks: 0.8, doubleChin: 0.8, jowls: 0.5, nasolabial: 0.5, lips: 1.0, noseDip: 0.35, noseHook: 0.15, chin: 0.95, jawW: 1.1, headW: 1.03, pupils: true, lid: 1.2 },
  /** A putto: a low small face under a big skull, round cheeks, a button nose. */
  child: { eyeY: -0.1, noseY: -0.4, mouthY: -0.565, chinY: -0.83, cheeks: 1.9, jawW: 1.12, noseProj: 0.55, noseDip: 1, noseUp: 0.7, noseTip: 1.3, noseW: 1.05, brow: 0.2, browArch: 0.6, lips: 1.2, mouthW: 0.74, chin: 0.6, chinW: 0.9, eyeW: 1.05, eyeOpen: 1.05, eyeDepth: 0.6, cheekbone: 0.3, doubleChin: 0.5, forehead: -0.6, smile: 0.4 },
  /** A portrait of the 18th or 19th century: a natural root of the nose, drilled pupils. Override the rest. */
  portrait: { noseDip: 0.7, noseHook: 0.1, brow: 1.1, pupils: true, nasolabial: 0.3, lid: 1.1 },
});

/** What sex changes when the type does not say. */
const FEMALE = { brow: 0.42, eyeDepth: 0.72, jawW: 0.91, chin: 0.88, chinW: 0.85, noseProj: 0.88, noseW: 0.86, lips: 1.25, cheeks: 0.35, eyeOpen: 1.08, noseTip: 0.9 };
const MALE = { brow: 1.2, jawW: 1.04, jawSq: 0.35, noseProj: 1.04, chin: 1.06 };

/**
 * The face of a figure: `o.face` is a type name or `{ type, ...numbers }`; the sex and the age of the figure
 * choose the type when none is given.
 */
export function faceParams(o, S) {
  const f = typeof o.face === 'string' ? { type: o.face } : o.face || {};
  const child = !!(S ? S.child : o.child), fem = !!(S ? S.fem : o.female);
  const type = f.type || (child ? 'child' : 'classical');
  const base = { ...FACE.classical, ...(FACE[type] || null) };
  // the sex: factors on what the type gives (additions where the neutral value is 0)
  if (type !== 'child') {
    const sex = fem ? FEMALE : MALE;
    for (const k in sex) base[k] = FACE.classical[k] === 0 ? base[k] + sex[k] : base[k] * sex[k];
  }
  for (const k in f) if (k !== 'type' && f[k] !== undefined) base[k] = f[k];
  base.type = type;
  return base;
}

/* ------------------------------------------------------------------------------------------------ the skull */

/** Head half sizes in figure heights: `[half width, half height, half depth]`. A child's head is larger. */
export function headDims(S) {
  const k = S.child ? 1.55 : 1;
  return [0.047 * k, 0.063 * k, 0.056 * k];
}

// Horizontal sections of the bare skull by height Y (hu): half width, front depth, back depth.
const SK_Y = [-1.0, -0.86, -0.7, -0.55, -0.38, -0.2, 0.0, 0.15, 0.3, 0.5, 0.68, 0.82, 0.93, 1.0];
const SK_A = [0.3, 0.42, 0.515, 0.582, 0.64, 0.686, 0.715, 0.725, 0.73, 0.705, 0.625, 0.49, 0.3, 0.0];
const SK_F = [0.735, 0.79, 0.815, 0.83, 0.84, 0.845, 0.85, 0.87, 0.855, 0.795, 0.68, 0.52, 0.32, 0.0];
const SK_B = [0.3, 0.38, 0.5, 0.66, 0.8, 0.9, 0.945, 0.96, 0.955, 0.91, 0.79, 0.61, 0.38, 0.0];

/** A smooth curve through the table `ys` → `vs` at `y`. */
export function tab(ys, vs, y) {
  if (y <= ys[0]) return vs[0];
  const n = ys.length;
  if (y >= ys[n - 1]) return vs[n - 1];
  let i = 1;
  while (ys[i] < y) i++;
  // smooth (Catmull-Rom) through the table: the skull has no creases
  const t = (y - ys[i - 1]) / (ys[i] - ys[i - 1]);
  const p1 = vs[i - 1], p2 = vs[i];
  const p0 = i > 1 ? vs[i - 2] : 2 * p1 - p2, p3 = i + 1 < n ? vs[i + 1] : 2 * p2 - p1;
  const m1 = ((p2 - p0) / 2) * (i > 1 ? (ys[i] - ys[i - 1]) / ((ys[i] - ys[i - 2]) / 2) : 1);
  const m2 = ((p3 - p1) / 2) * (i + 1 < n ? (ys[i] - ys[i - 1]) / ((ys[i + 1] - ys[i - 1]) / 2) : 1);
  const t2 = t * t, t3 = t2 * t;
  return (2 * t3 - 3 * t2 + 1) * p1 + (t3 - 2 * t2 + t) * m1 + (-2 * t3 + 3 * t2) * p2 + (t3 - t2) * m2;
}

/** The lower edge of the head by angle (hu): the chin, the jaw rising to the ear lobe, the base of the skull. */
export function jawLine(fp, at) {
  const sq = fp.jawSq || 0;
  // chin flat to about 20°, the body of the jaw to the angle under the ear (80°), then up to the lobe and round
  const chin = -1.0;
  const angleY = -0.66 - 0.06 * sq;
  if (at < 0.3) return chin;
  if (at < 1.4) return mix(chin, angleY, Math.pow(smooth(0.3, 1.4, at), 1.15 + 0.5 * sq));
  if (at < 1.78) return mix(angleY, -0.4, smooth(1.4, 1.78, at));
  return mix(-0.4, -0.5, smooth(1.78, 3.0, at));
}

/**
 * The bare skull at angle `th` (0 = the face, towards +x) and height `Y`: the horizontal radius in hu (no
 * features). `fp` gives the width of the head and of the jaw, the fullness of the cheeks and the forehead.
 */
export function skullRadius(fp, th, Y) {
  const s = Math.sin(th), c = Math.cos(th);
  const low = smooth(-0.2, -0.75, Y);
  let a = tab(SK_Y, SK_A, Y) * (fp.headW || 1) * (1 + ((fp.jawW || 1) - 1) * low);
  let f = tab(SK_Y, SK_F, Y);
  const b = tab(SK_Y, SK_B, Y);
  if (fp.forehead) f *= 1 - 0.06 * fp.forehead * smooth(0.2, 0.75, Y) * smooth(1, 0.8, Y);
  // the lower face is a rounded U seen from below (a plain ellipse would give a pointed, long face)
  const p = c > 0 ? mix(2.0, 2.2 + 0.45 * (fp.jawSq || 0), low) : 2.0;
  const d = c > 0 ? f : b;
  const q = Math.pow(Math.abs(s) / Math.max(a, 1e-4), p) + Math.pow(Math.abs(c) / Math.max(d, 1e-4), p);
  return q > 1e-12 ? Math.pow(q, -1 / p) : 0;
}

/** Skull point in head units for angle `th` and height `Y` (no features), pushed out by `lift` hu. */
export function skullPoint(fp, th, Y, lift = 0) {
  const r = skullRadius(fp, th, Y) + lift * Math.sqrt(Math.max(0, 1 - Math.max(0, Y) ** 6));
  return [r * Math.sin(th), Y + lift * Math.max(0, Y) ** 3, r * Math.cos(th)];
}

/** Outward unit normal of the skull at (th, Y) in head space (finite differences). */
export function skullNormal(fp, th, Y) {
  const e = 0.02;
  const y0 = clamp(Y, -0.98, 0.985);
  const a = skullPoint(fp, th - e, y0), b = skullPoint(fp, th + e, y0);
  const c = skullPoint(fp, th, y0 - e), d = skullPoint(fp, th, y0 + e);
  const du = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], dv = [d[0] - c[0], d[1] - c[1], d[2] - c[2]];
  // columns turn from +z towards +x, rows climb: du x dv points out
  return norm([du[1] * dv[2] - du[2] * dv[1], du[2] * dv[0] - du[0] * dv[2], du[0] * dv[1] - du[1] * dv[0]], [Math.sin(th), 0, Math.cos(th)]);
}

/**
 * The head frame of a figure for everything that sits on the head (hair, headdresses, ears): `hu` (metres to a
 * head unit), `at(p)` (head units to the figure frame), `dir(v)` (a direction), the face numbers `fp`.
 */
export function headFrame(S, fp) {
  const [, ry] = headDims(S);
  const hu = ry * S.H;
  const C = S.headC, M = S.Rh;
  return {
    S, fp, hu, C, M,
    at: (p) => add(C, mv(M, [p[0] * hu, p[1] * hu, p[2] * hu])),
    dir: (v) => mv(M, v),
    /** A point on the skull, `lift` hu off it. */
    skin: (th, Y, lift = 0) => add(C, mv(M, skullPoint(fp, th, Y, lift).map((v) => v * hu))),
    /** A point on the carved face (the skull with its features), `lift` hu off it along the horizontal radius. */
    face: (th, Y, lift = 0) => add(C, mv(M, facePoint(fp, th, Y, lift).map((v) => v * hu))),
    normal: (th, Y) => mv(M, skullNormal(fp, th, Y)),
  };
}

/* ------------------------------------------------------------------------------------------ the features */

const g1 = (t) => Math.exp(-t * t);
const g2 = (a, b) => Math.exp(-(a * a + b * b));

/** Eye geometry of a face: centre, half width, the lid margins at lateral position `ax` (hu). */
function eyeShape(fp) {
  const xc = 0.262, hw = 0.122 * fp.eyeW;
  const up = 0.062 * fp.eyeOpen, dn = 0.04 * fp.eyeOpen;
  return {
    xc, hw, up, dn,
    /** Upper and lower margin heights at `ax`; `t` -1 inner corner .. 1 outer corner. */
    lids(ax) {
      const t = (ax - xc) / hw;
      const tc = clamp(t, -1, 1);
      const k = 1 - tc * tc;
      const mid = fp.eyeY + 0.014 * fp.eyeTilt * tc - 0.006 * (1 - tc) * 0.5;
      // the upper lid peaks a little to the inner side of the middle, the lower lid to the outer side
      return { t, yU: mid + up * k * (1 - 0.12 * tc), yL: mid - dn * k * (1 + 0.15 * tc), mid };
    },
  };
}

/**
 * The face at lateral position `X` (hu, signed) and height `Y`: `d` the relief standing out of the skull (hu,
 * along the horizontal radius) and `cv` the cavity (above 1 the stone itself is kept dark: sockets, nostrils,
 * the mouth line).
 */
export function faceRelief(fp, X, Y) {
  const ax = Math.abs(X);
  const eY = fp.eyeY, nY = fp.noseY, mY = fp.mouthY, cY = fp.chinY;
  let d = 0, cv = 0;

  // ---- the brow: an arch over each eye, joined over the root of the nose, fading at the temples
  const bY = eY + 0.155;
  const browLine = bY + 0.035 * fp.browArch * smooth(0.04, 0.27, ax) - 0.09 * smooth(0.3, 0.62, ax);
  d += 0.058 * fp.brow * (Y < browLine ? g1((Y - browLine) / 0.05) : g1((Y - browLine) / 0.085)) * smooth(0.68, 0.34, ax) * (0.6 + 0.4 * smooth(0.02, 0.14, ax));
  d += 0.024 * fp.brow * g2(X / 0.11, (Y - bY + 0.01) / 0.08);
  d -= 0.022 * g2((ax - 0.62) / 0.16, (Y - eY - 0.22) / 0.22); // the temples

  // ---- the sockets: the eye lies well behind the brow; deepest at the inner upper corner, by the root of the nose
  const sockA = 0.118 * fp.eyeDepth * g2((ax - 0.275) / 0.165, (Y - eY - 0.03) / 0.118);
  const sockB = 0.045 * fp.eyeDepth * g2((ax - 0.13) / 0.06, (Y - eY - 0.06) / 0.07);
  d -= sockA + sockB;
  cv += Math.min(1.25, fp.eyeDepth) * (0.6 * clamp(sockA / (0.118 * fp.eyeDepth), 0, 1) * smooth(0.0, 0.1, Y - eY) + 0.8 * clamp(sockB / (0.045 * fp.eyeDepth), 0, 1));

  // ---- the eye: a ball between the lids
  const E = eyeShape(fp);
  const L = E.lids(ax);
  if (L.t > -1.3 && L.t < 1.3) {
    const rho2 = ((ax - E.xc) ** 2 + (Y - L.mid) ** 2) / (0.175 * 0.175);
    const dome = 0.058 * Math.sqrt(Math.max(0, 1 - rho2));
    const inside = Math.abs(L.t) < 1 && Y < L.yU && Y > L.yL;
    const side = smooth(1.25, 0.95, Math.abs(L.t));
    // the lids stand over the ball in the middle and die away into the corners
    const edge = Math.pow(Math.max(0, 1 - Math.min(1, L.t * L.t)), 0.45);
    if (inside) {
      d += dome;
      // the ball lies in the shade of the lids: darkest under the upper lid and in the corners; a drilled pupil
      const sh = smooth(L.yU - 0.045, L.yU, Y);
      cv = 0.45 + 0.95 * sh + 0.45 * smooth(L.yL + 0.014, L.yL, Y) + 0.6 * smooth(-0.55, -1, L.t) + 0.4 * smooth(0.7, 1, L.t);
      if (fp.pupils) cv += 1.3 * g2((ax - E.xc + 0.01) / 0.03, (Y - L.mid - 0.012) / 0.03);
    } else if (Y >= L.yU) {
      // the upper lid: a clear band standing over the ball, the crease above it, then the hollow under the brow
      const k = smooth(0.062, 0.012, Y - L.yU);
      d += (dome + 0.032 * fp.lid * edge) * k * side;
      const cr = g1((Y - L.yU - 0.056) / 0.016) * side;
      d -= 0.012 * cr;
      cv = cv * (1 - 0.85 * k * side) + 0.7 * cr;
    } else {
      // the lower lid: a thin rim, then down to the cheek
      const k = smooth(0.045, 0.006, L.yL - Y);
      d += (dome + 0.02 * fp.lid * edge) * k * side;
      cv = cv * (1 - 0.85 * k * side);
      if (fp.bags) {
        d += 0.016 * fp.bags * g2((ax - E.xc) / 0.11, (Y - L.yL + 0.075) / 0.035);
        const gr = g2((ax - E.xc - 0.01) / 0.13, (Y - L.yL + 0.13) / 0.02);
        d -= 0.012 * fp.bags * gr;
        cv += 0.5 * fp.bags * gr;
      }
    }
  }

  // ---- the nose: root, bridge, tip, the underside cut back to the lip, wings and nostrils
  const rootY = eY + 0.11, tipY = nY + 0.085 + 0.03 * fp.noseUp;
  const proj = 0.235 * fp.noseProj;
  if (Y < rootY + 0.08 && Y > nY - 0.03) {
    let h;
    const u = clamp((rootY - Y) / (rootY - tipY), 0, 1.4);
    if (Y >= tipY) {
      const h0 = 0.36 * (1 - 0.8 * fp.noseDip);
      h = mix(h0, 1, Math.pow(u, 0.95 + 0.5 * fp.noseDip)) + 0.17 * fp.noseHook * Math.sin(Math.PI * Math.pow(u, 0.8)) * (1 - u * 0.5) - 0.07 * fp.noseUp * Math.sin(Math.PI * u);
      if (Y > rootY) h *= smooth(rootY + 0.08, rootY, Y);
    } else {
      const q = clamp((tipY - Y) / (tipY - nY + 0.03), 0, 1);
      h = mix(1, 0.25, Math.pow(q, 1.6));
    }
    // a narrow ridge with a flattened back, its flanks running down to the cheeks; broader at the tip
    const wt = mix(0.024, 0.045, smooth(0.45, 1, u)) * fp.noseW, wb = mix(0.072, 0.14, smooth(0.1, 1, u)) * fp.noseW;
    const sl = clamp((wb - ax) / (wb - wt), 0, 1);
    // hollow flanks: steep by the ridge, sweeping out into the cheek
    d += proj * h * (0.3 * sl + 0.7 * sl * sl * sl) * (ax < wt ? 1 + 0.06 * (1 - (ax / wt) ** 2) : 1);
  }
  d += 0.052 * fp.noseTip * g2(X / 0.072, (Y - tipY - 0.004) / 0.066); // the ball of the tip
  const wing = g2((ax - 0.122 * fp.noseW) / 0.042, (Y - nY - 0.058) / 0.048);
  d += 0.075 * fp.noseProj * wing;
  const groove = g2((ax - 0.165 * fp.noseW) / 0.022, (Y - nY - 0.06) / 0.055);
  d -= 0.012 * groove;
  const nostril = g2((ax - 0.064 * fp.noseW) / 0.03, (Y - nY - 0.018) / 0.017);
  d -= 0.03 * nostril;
  cv += 1.5 * nostril + 0.45 * groove;

  // ---- the mouth: the muzzle, the dip above the lip, the lips, the line between them, its corners
  const mw = 0.168 * fp.mouthW;
  const lineY = mY + 0.007 * g1((ax - 0.07) / 0.05) + (0.03 * fp.smile - 0.012) * smooth(0.55 * mw, 1.05 * mw, ax);
  d += 0.022 * g2(X / 0.3, (Y - mY - 0.02) / 0.2);
  d -= 0.015 * g2(X / 0.03, (Y - mY - 0.125) / 0.05); // philtrum
  d += 0.008 * g2((ax - 0.042) / 0.018, (Y - mY - 0.12) / 0.055);
  const full = 0.55 + 0.45 * fp.lips;
  // the upper lip: a bow with two peaks, its red border a crisp edge; the lower lip full in the middle
  const envU = ax < mw ? Math.pow(1 - (ax / mw) ** 2, 0.55) : 0;
  const envL = ax < mw * 0.88 ? Math.pow(1 - (ax / (mw * 0.88)) ** 2, 0.75) : 0;
  const bow = 1 - 0.28 * g1(X / 0.035) + 0.1 * g1((ax - 0.06) / 0.04);
  const topU = lineY + 0.072 * full * envU * (0.72 + 0.28 * bow), dyU = Y - lineY;
  if (dyU > 0) {
    // rising quickly from the line, full to the red border, a crisp edge there
    const tb = topU - lineY;
    d += 0.05 * fp.lips * envU * bow * smooth(-0.01, 0.02, dyU) * (0.4 + 0.6 * smooth(tb + 0.008, tb - 0.012, dyU)) * smooth(tb + 0.05, tb - 0.012, dyU);
    cv += 0.22 * envU * smooth(tb + 0.01, tb - 0.01, dyU);
  } else {
    const botL = 0.074 * full;
    d += 0.056 * fp.lips * envL * smooth(-0.01, 0.028, -dyU) * (0.3 + 0.7 * smooth(botL + 0.004, botL - 0.03, -dyU)) * smooth(botL + 0.05, botL - 0.02, -dyU);
  }
  const line = g1(dyU / 0.0105) * smooth(mw * 1.06, mw * 0.85, ax);
  d -= 0.034 * line;
  cv += 1.5 * line;
  const corner = g2((ax - mw * 1.0) / 0.028, (Y - lineY + 0.004) / 0.03);
  d -= 0.014 * corner;
  cv += 0.5 * corner;
  const sulcus = g2(X / 0.15, (Y - mY + 0.074 * full + 0.07) / 0.045);
  d -= 0.035 * sulcus;
  cv += 0.5 * sulcus;

  // ---- the chin
  d += 0.11 * fp.chin * g2(X / (0.19 * fp.chinW), (Y - cY) / 0.13);
  if (fp.cleft) {
    const cl = g2(X / 0.022, (Y - cY) / 0.07);
    d -= 0.016 * fp.cleft * cl;
    cv += 0.5 * fp.cleft * cl;
  }

  // ---- cheeks: the cheekbone high and outward, the cheek full or hollow under it, the fold from the nose
  d += 0.04 * fp.cheekbone * g2((ax - 0.47) / 0.17, (Y - eY + 0.17) / 0.12);
  d += 0.045 * fp.cheeks * g2((ax - 0.4) / 0.2, (Y - mY - 0.1) / 0.21);
  if (fp.cheeks < 0) cv += -0.35 * fp.cheeks * g2((ax - 0.42) / 0.14, (Y - mY - 0.08) / 0.15);
  {
    // distance to the fold: from beside the wing of the nose down to outside the corner of the mouth
    const x0 = 0.15 * fp.noseW, y0 = nY + 0.07, x1 = mw + 0.085, y1 = mY - 0.03;
    const ex = x1 - x0, ey = y1 - y0;
    const t = clamp(((ax - x0) * ex + (Y - y0) * ey) / (ex * ex + ey * ey), 0, 1);
    const q = Math.hypot(ax - x0 - ex * t, Y - y0 - ey * t);
    const fold = g1(q / 0.03) * (0.25 + 0.75 * fp.nasolabial) * Math.sin(Math.PI * clamp(t * 0.9 + 0.1, 0, 1));
    d -= 0.018 * fold;
    cv += 0.4 * fold;
  }
  if (fp.jowls) d += 0.04 * fp.jowls * g2((ax - 0.33) / 0.12, (Y - cY - 0.03) / 0.11);
  if (fp.wrinkles) {
    const w = (g1((Y - eY - 0.34) / 0.014) + g1((Y - eY - 0.43) / 0.014)) * smooth(0.52, 0.3, ax) + 0.8 * g2((ax - 0.05) / 0.016, (Y - eY - 0.2) / 0.05);
    d -= 0.007 * fp.wrinkles * w;
    cv += 0.55 * fp.wrinkles * w;
  }
  return { d, cv };
}

/** A point of the carved face in head units: the skull at (th, Y) with the relief of the features, plus `lift`. */
export function facePoint(fp, th, Y, lift = 0) {
  let t = th % TAU;
  if (t > Math.PI) t -= TAU;
  if (t < -Math.PI) t += TAU;
  const at = Math.abs(t), sgn = t < 0 ? -1 : 1;
  const Yc = clamp(Y, -1, 0.995);
  let r = skullRadius(fp, at, Yc);
  const fw = smooth(0.12, 0.5, Math.cos(at));
  if (fw > 0) r += faceRelief(fp, sgn * r * Math.sin(at), Y).d * fw;
  r += lift;
  return [sgn * r * Math.sin(at), Y, r * Math.cos(at)];
}

/* ------------------------------------------------------------------------------------------------ the grid */

/** Row heights (hu, before the bends) from the landmarks of a face: `hi` = the high detail step. */
function faceRows(fp, E, hi) {
  const eY = fp.eyeY, nY = fp.noseY, mY = fp.mouthY, cY = fp.chinY;
  const vU = eY + E.up, vL = eY - E.dn;
  const full = 0.55 + 0.45 * fp.lips;
  const r = hi
    ? [
      -1.0, -0.955, cY - 0.06, cY, cY + 0.06,
      mY - 0.074 * full - 0.075, mY - 0.074 * full - 0.012, mY - 0.074 * full + 0.012, mY - 0.05 * full, mY - 0.026, mY - 0.009, mY + 0.009, mY + 0.024, mY + 0.048 * full, mY + 0.076 * full, mY + 0.12,
      nY - 0.012, nY + 0.02, nY + 0.05, nY + 0.085 + 0.03 * fp.noseUp, nY + 0.13, mix(nY + 0.13, vL - 0.07, 0.4), mix(nY + 0.13, vL - 0.07, 0.75),
      vL - 0.07, vL - 0.03, vL - 0.002, vL + 0.002, mix(vL, vU, 0.27), mix(vL, vU, 0.52), mix(vL, vU, 0.78), vU - 0.002, vU + 0.002, vU + 0.026, vU + 0.052, vU + 0.078,
      eY + 0.165, eY + 0.21, eY + 0.27, eY + 0.35, eY + 0.45,
    ]
    : [
      -1.0, cY - 0.07, cY + 0.02,
      mY - 0.074 * full - 0.07, mY - 0.062 * full, mY - 0.03, mY - 0.009, mY + 0.009, mY + 0.03, mY + 0.066 * full, mY + 0.12,
      nY - 0.012, nY + 0.025, nY + 0.085 + 0.03 * fp.noseUp, nY + 0.16,
      vL - 0.06, vL - 0.002, vL + 0.002, mix(vL, vU, 0.5), vU - 0.002, vU + 0.002, vU + 0.055,
      eY + 0.18, eY + 0.27, eY + 0.42,
    ];
  // strictly rising (a child's low face squeezes the chin rows)
  r.sort((a, b) => a - b);
  const out = [r[0]];
  for (let i = 1; i < r.length; i++) if (r[i] > out[out.length - 1] + 0.0015) out.push(r[i]);
  return out;
}
const TOP_BARE = [0.56, 0.66, 0.76, 0.85, 0.93, 0.98];
const TOP_HAIR = [0.8]; // hidden under the hair: one ring closes it (chords of a convex skull stay inside it)
const COLS_HI = [0, 2.2, 4.6, 7.2, 9.6, 12, 15, 18, 21.5, 25, 28.5, 32.5, 37, 42, 48, 55, 63, 72, 82, 93, 106, 122, 142, 162];
const COLS_MD = [0, 3, 7, 11, 15, 19.5, 24.5, 30, 37, 46, 58, 73, 92, 116, 146];
const BACK_HAIR_HI = [0, 2.2, 4.6, 7.2, 9.6, 12, 15, 18, 21.5, 25, 28.5, 32.5, 37, 42, 48, 55, 63, 72, 82, 93, 110, 145];
const BACK_HAIR_MD = [0, 3, 7, 11, 15, 19.5, 24.5, 30, 37, 46, 58, 73, 96, 140];

/**
 * The head at medium and high detail: the skull and the carved face in one surface, and the ears. `o`: `face`
 * (numbers from `faceParams`), `covered` (the hair hides the top and the back: fewer rows and columns there),
 * `ears` (false under long hair, a helmet or a veil).
 */
export function carvedHead(g, F, S, R, o) {
  const fp = o.face;
  const hf = headFrame(S, fp);
  const hi = R.r >= 3;
  const E = eyeShape(fp);
  const top = o.covered ? TOP_HAIR : TOP_BARE;
  const rowsV = faceRows(fp, E, hi).concat(top.map((v) => mix(fp.eyeY + 0.45, 1, (v - 0.46) / 0.54)).filter((v) => v > fp.eyeY + 0.47));
  const half = o.covered ? (hi ? BACK_HAIR_HI : BACK_HAIR_MD) : hi ? COLS_HI : COLS_MD;
  const ths = [];
  for (const a of half) ths.push(a * DEG);
  ths.push(Math.PI);
  for (let i = half.length - 1; i >= 1; i--) ths.push(TAU - half[i] * DEG);
  const U = ths.length;
  const vU = fp.eyeY + E.up, vL = fp.eyeY - E.dn; // rows that follow the lid margins
  const rows = [], cav = [];
  // under the jaw: a shaded plane running back to the throat, closed inside the neck
  const pole = [0, -1.2, -0.12];
  const jawPts = [];
  const point = (th, v) => {
    const at = th > Math.PI ? TAU - th : th;
    const sgn = th > Math.PI ? -1 : 1;
    // bend the row: down to the jaw line at the sides, and onto the lid margins across the eyes
    // (behind the ear, where the edge is high, evenly: the smooth step would fold the rows over each other)
    const jl = jawLine(fp, at) + 1;
    let Y = v + mix(smooth(-0.3, -1, v), clamp((-0.3 - v) / 0.7, 0, 1), smooth(0.3, 0.45, jl)) * jl;
    const r0 = skullRadius(fp, at, clamp(v, -1, 1));
    const X0 = r0 * Math.sin(at);
    const front = Math.cos(at) > 0.2;
    if (front && v > vL - 0.12 && v < vU + 0.16) {
      const L = E.lids(X0);
      const tt = Math.abs(L.t);
      // beyond the corners the two margin rows keep a small gap and drift back to their own heights
      const gap = 0.22;
      const kc = tt < 1 ? 1 : smooth(2.3, 1, tt);
      const yU = mix(vU, Math.max(L.yU, L.mid + gap * E.up), kc), yL = mix(vL, Math.min(L.yL, L.mid - gap * E.dn), kc);
      if (v >= vU) Y = v + (yU - vU) * smooth(vU + 0.16, vU, v);
      else if (v <= vL) Y = v + (yL - vL) * smooth(vL - 0.12, vL, v);
      else Y = mix(yL, yU, (v - vL) / (vU - vL));
    }
    const Yc = clamp(Y, -1, 0.995);
    let r = skullRadius(fp, at, Yc);
    let cv = 0;
    const fw = smooth(0.12, 0.5, Math.cos(at));
    if (fw > 0) {
      const f = faceRelief(fp, sgn * r * Math.sin(at), Y);
      r += f.d * fw;
      cv = f.cv * fw;
    }
    // the angle of the jaw under the ear (a square jaw), and the hollow behind it
    if (fp.jawSq) r += 0.035 * fp.jawSq * g2((at - 1.3) / 0.3, (Y + 0.66) / 0.14);
    return { p: [sgn * r * Math.sin(at), Y, r * Math.cos(at)], cv };
  };
  for (let j = 0; j < U; j++) jawPts.push(point(ths[j], -1).p);
  const dc = fp.doubleChin || 0;
  for (const s of [1, 0.62, 0.3]) {
    const row = [], cr = [];
    for (let j = 0; j < U; j++) {
      const q = lerp3(jawPts[j], pole, s);
      if (s < 1) {
        // the plane under the jaw sags a little; a double chin swells forward and down from it
        const at = ths[j] > Math.PI ? TAU - ths[j] : ths[j];
        const fr = smooth(1.6, 0.3, at);
        q[1] -= (0.03 + 0.13 * dc * fr) * Math.sin(Math.PI * s);
        q[2] += 0.1 * dc * fr * Math.sin(Math.PI * s) * (s > 0.5 ? 0.6 : 1);
      }
      row.push(hf.at(q));
      cr.push(s === 1 ? 0.7 : 0.55);
    }
    if (s === 1) for (let j = 1; j < U; j++) row[j] = row[0];
    rows.push(row);
    cav.push(cr);
  }
  for (const v of rowsV) {
    const row = [], cr = [];
    for (let j = 0; j < U; j++) {
      const q = point(ths[j], v);
      row.push(hf.at(q.p));
      // the edge of the jaw catches less light from below
      cr.push(q.cv + (v <= -0.99 ? 0.3 : 0));
    }
    rows.push(row);
    cav.push(cr);
  }
  rows.push(new Array(U).fill(hf.at([0, 1, 0])));
  cav.push(new Array(U).fill(0));
  // rows climb, columns turn from the front towards +x: the outside is on the side of (dP/dcol) x (dP/drow)
  grid(g, F, rows, { closed: true, cav });
  if (o.ears !== false) for (const s of [-1, 1]) ear(g, F, hf, R, s);
  return hf;
}

/** An ear: the rim of the helix round a shaded hollow, the lobe, standing a little off the skull at the back. */
function ear(g, F, hf, R, s) {
  const fp = hf.fp;
  const hi = R.r >= 3;
  const n = hi ? 12 : 8;
  const th0 = 1.6, Yc = fp.eyeY - 0.12;
  const lean = 0.22;
  // rings from the hollow outwards: [relative radius, lift off the skull, cavity]
  const rings = hi ? [[0, -0.012, 1.1], [0.4, 0.004, 0.85], [0.74, 0.032, 0.2], [1, 0.026, 0], [0.9, -0.02, 0.5]] : [[0, -0.01, 1.1], [0.55, 0.02, 0.5], [1, 0.026, 0], [0.85, -0.02, 0.5]];
  const rows = [], cav = [];
  for (const [k, lift, cv] of rings) {
    const row = [], cr = [];
    for (let j = 0; j < n; j++) {
      const a = (j / n) * TAU;
      // an egg: broad at the top, the lobe narrower
      const ca = Math.cos(a), sa = Math.sin(a);
      const ru = 0.085 * (1 + 0.18 * sa), rv = 0.175;
      const u = ru * ca * k, v = rv * sa * k;
      const back = Math.max(0, ca); // the rear half stands off the head
      const off = lift + (k > 0.5 ? 0.04 * back * k : 0.01 * back);
      // along the skull: u moves the angle, v the height
      const thE = th0 + (u + v * lean) / 0.72, Y = Yc + v;
      const r = skullRadius(fp, thE, clamp(Y, -0.95, 0.95)) + off;
      row.push(hf.at([s * r * Math.sin(thE), Y, r * Math.cos(thE)]));
      cr.push(cv);
    }
    if (k === 0) for (let j = 1; j < n; j++) row[j] = row[0];
    rows.push(row);
    cav.push(cr);
  }
  // rings run from the hollow outwards; on the figure's left (+x) the columns turn so that the outside is out
  grid(g, F, rows, { closed: true, cav, flip: s > 0 });
}
