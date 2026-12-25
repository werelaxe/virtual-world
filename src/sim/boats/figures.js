/**
 * The people on the boats and the landings: the figures of the street (close ones the net of src/sim/people/near.js with
 * its heads and hair, coarse ones model.js) posed once on the CPU and written into the vessel models, so that a passenger
 * is the same kind of person as a walker on the embankment. DOM-free; runs in the models worker.
 *
 * A passenger is part of the model of the boat: `seat` numbers him, and the shader (batch.js) shows only as many as
 * are aboard. What he wears is coloured per boat by the shader too (codes TOP, LEGS, HAIR), so two boats of one type
 * do not carry the same people.
 *
 * Frame: x to the right, y up, -z forward (as the figures and the boats).
 */
import { buildFigure, pieceShown, BONE, REGION, FEAT, SKEL } from '../people/model.js';
import { plainPerson } from '../people/near.js';
import { facesOf, HAIR_OF } from '../people/shapes.js';
import { CODE, FACE_U, FACE_V } from './kit.js';

/* 3x3 matrices as nine numbers by rows */
const mul = (a, b) => {
  const o = new Array(9);
  for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) o[i * 3 + j] = a[i * 3] * b[j] + a[i * 3 + 1] * b[3 + j] + a[i * 3 + 2] * b[6 + j];
  return o;
};
const rx = (t) => [1, 0, 0, 0, Math.cos(t), -Math.sin(t), 0, Math.sin(t), Math.cos(t)];
const ry = (t) => [Math.cos(t), 0, Math.sin(t), 0, 1, 0, -Math.sin(t), 0, Math.cos(t)];
const rz = (t) => [Math.cos(t), -Math.sin(t), 0, Math.sin(t), Math.cos(t), 0, 0, 0, 1];
const app = (m, x, y, z) => [m[0] * x + m[1] * y + m[2] * z, m[3] * x + m[4] * y + m[5] * z, m[6] * x + m[7] * y + m[8] * z];
const back = (m, x, y, z) => [m[0] * x + m[3] * y + m[6] * z, m[1] * x + m[4] * y + m[7] * z, m[2] * x + m[5] * y + m[8] * z];
const add = (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];

const FIG = [];
const figure = (lod) => FIG[lod] || (FIG[lod] = buildFigure(lod));

/** The face and the hair of a passenger: rows of people/shapes.js, from his own size so that the generator's order of questions stays as it is. */
function headOf(o, flags) {
  const q = Math.floor((o.height ?? 1.7) * 99991), woman = (o.female ?? 0) > 0.5, child = (o.height ?? 1.7) < 1.5;
  const faces = facesOf(woman ? 1 : 0, child ? 'c' : ['y', 'm', 'y', 'm', 'o'][q % 5]);
  const H = HAIR_OF;
  const list = flags & FEAT.PONYTAIL ? H.pony : flags & FEAT.HAIR_BUN ? H.bun : flags & FEAT.HAIR_LONG ? H.long : woman ? H.short : child ? H.boy : H.man;
  return { face: faces[(q >> 3) % faces.length], style: list[(q >> 6) % list.length], hat: !!(flags & (FEAT.CAP | FEAT.BEANIE | FEAT.TRICORN)) };
}
/** Heights over the eyes on the head of people/heads.js, metres, and where the paint of batch.js has the same place of the face. */
const PAINT = [[-0.2, -0.2], [-0.0714, -0.0522], [-0.051, -0.0285], [0, 0.0115], [0.0168, 0.0305], [0.09, 0.09]];
const painted = (y) => { let i = 0; while (i < PAINT.length - 2 && y > PAINT[i + 1][0]) i++; const [a, b] = PAINT[i], [c, d] = PAINT[i + 1]; return b + ((d - b) * (y - a)) / (c - a); };

/**
 * @typedef {Object} FigureOptions
 * @property {number} [height] metres (1.7) @property {number} [female] 0..1 @property {number} [heavy] 0..1
 * @property {number} [flags] FEAT bits (hair, hats, bags)
 * @property {'sit'|'stand'} [pose] @property {number} [seat] height of the seat above the feet, metres
 * @property {number} [yaw] turn of the whole body @property {number} [lean] of the back, forward +
 * @property {number} [headYaw] @property {number} [headPitch] down +
 * @property {number[]|null} [left] @property {number[]|null} [right] where the wrists are, metres from the middle of
 *   the hips (x right, y up, z back); null: on the lap or hanging
 * @property {number} [spread] how far the knees or the feet are apart, radians
 * @property {boolean} [hands] fingers at the close level too
 * @property {Object<number, [number, number]>} colors region -> [sRGB hex, code]
 */

/** The middle of the head in the frame of its bone (people/model.js). */
const HEAD_Y = 0.18;

/** The bones of a pose: rotation and origin of each. */
function skeleton(o) {
  const k = (o.height ?? 1.7) / SKEL.height;
  const fem = o.female ?? 0;
  const sit = o.pose !== 'stand';
  const wid = 1 - 0.03 * fem;
  const hipY = sit ? (o.seat ?? 0.45) + 0.075 * k : SKEL.hip * k;
  const R = [];
  const T = [];
  const Lt = SKEL.thigh * k;
  const Ls = SKEL.shin * k;
  const pel = [0, hipY, 0];
  const Rp = rx(0);
  const Rt = rx(-(o.lean ?? (sit ? -0.06 : 0.02)));
  R[BONE.PELVIS] = Rp;
  T[BONE.PELVIS] = pel;
  R[BONE.SKIRT] = Rp;
  T[BONE.SKIRT] = pel;
  const waist = add(pel, [0, SKEL.waist * k, 0]);
  R[BONE.TORSO] = Rt;
  T[BONE.TORSO] = waist;
  R[BONE.HEAD] = mul(mul(Rt, ry(-(o.headYaw ?? 0))), rx(-(o.headPitch ?? 0.04) + (o.lean ?? 0) * 0.7));
  T[BONE.HEAD] = add(waist, app(Rt, 0, SKEL.torso * k, 0));
  for (const side of [-1, 1]) {
    const left = side < 0;
    const hip = add(pel, [side * SKEL.hipHalf * wid * k, 0, 0]);
    const splay = (o.spread ?? (sit ? 0.07 : 0.035)) * side;
    let th = 0.02;
    let kn = 0.03;
    if (sit) {
      // the thigh lies on the seat, the foot stands on the deck
      const drop = Math.max(-0.5, Math.min(0.9, (hipY - SKEL.ankle * k - Ls) / Lt));
      th = Math.acos(Math.max(-1, Math.min(1, drop)));
      kn = th + 0.05;
    } else if (o.step) th = side * o.step;
    const Rth = mul(mul(Rp, sit ? ry(-splay) : rz(splay)), rx(th));
    const Rsh = mul(Rth, rx(-kn));
    const knee = add(hip, app(Rth, 0, -Lt, 0));
    R[left ? BONE.THIGH_L : BONE.THIGH_R] = Rth;
    T[left ? BONE.THIGH_L : BONE.THIGH_R] = hip;
    R[left ? BONE.SHIN_L : BONE.SHIN_R] = Rsh;
    T[left ? BONE.SHIN_L : BONE.SHIN_R] = knee;
    R[left ? BONE.FOOT_L : BONE.FOOT_R] = rz(0);
    T[left ? BONE.FOOT_L : BONE.FOOT_R] = add(knee, app(Rsh, 0, -Ls, 0));
    // arms
    const sh = add(waist, app(Rt, side * (SKEL.shoulderHalf - 0.024 * fem) * wid * k, SKEL.shoulderY * k, 0));
    let a = sit ? [0.2, 1.0, -0.02, 0.1] : [0.04, 0.22, 0.09, 0.12];
    let yaw = 0;
    const to = left ? o.left : o.right;
    if (to) {
      const p = add(pel, [to[0], to[1], to[2]]);
      const v = back(Rt, p[0] - sh[0], p[1] - sh[1], p[2] - sh[2]);
      const Lu = SKEL.uarm * k;
      const Lf = (SKEL.farm + 0.03) * k;
      const fz = -v[2];
      const dn = -v[1];
      const dx = side * v[0];
      const fwd = fz > 0.08;
      yaw = fwd ? Math.max(-0.9, Math.min(0.9, Math.atan2(dx, fz))) : 0;
      const fw = fwd ? Math.hypot(dx, fz) : fz;
      const d = Math.max(0.08, Math.min((Lu + Lf) * 0.999, Math.hypot(fw, dn)));
      const al = Math.atan2(fw, dn);
      const cb = Math.max(-1, Math.min(1, (Lu * Lu + d * d - Lf * Lf) / (2 * Lu * d)));
      const ck = Math.max(-1, Math.min(1, (Lu * Lu + Lf * Lf - d * d) / (2 * Lu * Lf)));
      a = [al - Math.acos(cb), Math.PI - Math.acos(ck), fwd ? 0 : Math.asin(Math.max(-0.5, Math.min(0.9, dx / Math.max(d, 0.1)))), 0.2];
    }
    const Rua = mul(mul(mul(Rt, rz(side * a[2])), ry(-side * yaw)), rx(a[0]));
    const Rfa = mul(Rua, rx(a[1]));
    const elbow = add(sh, app(Rua, 0, -SKEL.uarm * k, 0));
    R[left ? BONE.UARM_L : BONE.UARM_R] = Rua;
    T[left ? BONE.UARM_L : BONE.UARM_R] = sh;
    R[left ? BONE.FARM_L : BONE.FARM_R] = Rfa;
    T[left ? BONE.FARM_L : BONE.FARM_R] = elbow;
    R[left ? BONE.HAND_L : BONE.HAND_R] = mul(Rfa, rx(a[3]));
    T[left ? BONE.HAND_L : BONE.HAND_R] = add(elbow, app(Rfa, 0, -SKEL.farm * k, 0));
  }
  return { R, T, k };
}

/**
 * Write a figure into a soup.
 * @param {import('./kit.js').Soup} g
 * @param {number} lod 1 close, 2 coarse @param {number} x @param {number} y the soles @param {number} z
 * @param {number} seat passenger number (aux.y) @param {FigureOptions} o
 */
export function putFigure(g, lod, x, y, z, seat, o) {
  const { R, T, k } = skeleton(o);
  let flags = o.flags ?? FEAT.HAIR_SHORT;
  // the far figure has no cap of its own: the mass of the hair takes its colour
  const cap = lod > 1 && !!(flags & FEAT.CAP) && (flags & FEAT.PEAKED) !== FEAT.PEAKED;
  const colors = cap && lod > 1 ? { ...o.colors, [REGION.HAIR]: o.colors[REGION.HAT] } : o.colors;
  if (cap && lod > 1) flags |= FEAT.HAIR_SHORT;
  const fem = o.female ?? 0;
  const hv = o.heavy ?? 0;
  const yaw = ry(o.yaw ?? 0);
  const isHand = (b) => b === BONE.HAND_L || b === BONE.HAND_R;
  // the bones on either side of a joint and the way from one frame to the other (as people/render.js blends them)
  const shoulder = SKEL.shoulderHalf - 0.024 * fem + 0.025 * hv;
  const other = (b, up, s) => {
    if (b === BONE.UARM_L || b === BONE.UARM_R) return up ? [BONE.TORSO, s * shoulder, SKEL.shoulderY] : [b === BONE.UARM_L ? BONE.FARM_L : BONE.FARM_R, 0, SKEL.uarm];
    if (b === BONE.FARM_L || b === BONE.FARM_R) return [b === BONE.FARM_L ? BONE.UARM_L : BONE.UARM_R, 0, -SKEL.uarm];
    if (b === BONE.THIGH_L || b === BONE.THIGH_R) return up ? [BONE.PELVIS, s * SKEL.hipHalf, 0] : [b === BONE.THIGH_L ? BONE.SHIN_L : BONE.SHIN_R, 0, SKEL.thigh];
    if (b === BONE.SHIN_L || b === BONE.SHIN_R) return [b === BONE.SHIN_L ? BONE.THIGH_L : BONE.THIGH_R, 0, -SKEL.thigh];
    return null;
  };
  /** `want` 0 all of the figure, 1 without the hands, 2 the hands alone, 3 the spectacles alone */
  const put = (f, faces, want) => {
    const map = new Map();
    const P = f.position, N = f.normal, I = f.info, M = f.morph, V = f.heavy, E = f.ext;
    const vert = (i) => {
      let q = map.get(i);
      if (q !== undefined) return q;
      const b = Math.round(I[i * 4]);
      const r = Math.round(I[i * 4 + 1]);
      const c = colors[r] || colors[REGION.TOP];
      const nx = N[i * 3], ny = N[i * 3 + 1], nz = N[i * 3 + 2];
      let lx = P[i * 3] + M[i * 3] * fem + V[i * 3] * hv, ly = P[i * 3 + 1] + M[i * 3 + 1] * fem + V[i * 3 + 1] * hv, lz = P[i * 3 + 2] + M[i * 3 + 2] * fem + V[i * 3 + 2] * hv;
      const joint = E && I[i * 4 + 2] === 0 ? E[i * 4] : 0;
      // (a bare arm has no slack of cloth round it)
      if (E && I[i * 4 + 2] === 0 && c[1] === CODE.SKIN && b !== BONE.HEAD) { const s = E[i * 4 + 1]; lx -= nx * s; ly -= ny * s; lz -= nz * s; }
      let p = add(T[b], app(R[b], lx * k, ly * k, lz * k));
      let m = app(R[b], nx, ny, nz);
      const j = joint ? other(b, joint > 0, b === BONE.UARM_L || b === BONE.THIGH_L ? -1 : 1) : null;
      if (j) {
        const h = Math.abs(joint), p2 = add(T[j[0]], app(R[j[0]], (lx + j[1]) * k, (ly + j[2]) * k, lz * k)), m2 = app(R[j[0]], nx, ny, nz);
        p = [0, 1, 2].map((q2) => p[q2] + (p2[q2] - p[q2]) * h);
        m = [0, 1, 2].map((q2) => m[q2] + (m2[q2] - m[q2]) * h);
        const l = Math.hypot(...m) || 1;
        m = m.map((q2) => q2 / l);
      }
      const w = app(yaw, p[0], p[1], p[2]);
      const n = app(yaw, m[0], m[1], m[2]);
      // the shade baked into the figure (creases, the inside of a hood, the sockets of the eyes)
      const ao = Math.min(1, Math.max(0.25, I[i * 4 + 3]));
      const face = faces && b === BONE.HEAD && r === REGION.SKIN;
      q = g.vertex(x + w[0], y + w[1], z + w[2], n[0], n[1], n[2], c[0], face ? CODE.FACE : c[1], seat, ao);
      if (face) {
        const fy = E ? painted(ly - 0.183) : ly - HEAD_Y;
        g.u[q * 2] = Math.min(0.98, Math.max(0.02, 0.5 + lx * FACE_U));
        g.u[q * 2 + 1] = lz > -0.03 ? 0 : Math.min(0.98, Math.max(0, 0.5 + fy * FACE_V));
      }
      map.set(i, q);
      return q;
    };
    const idx = f.index;
    for (let t = 0; t < idx.length; t += 3) {
      if (!pieceShown(I[idx[t] * 4 + 2], flags)) continue;
      if (E && I[idx[t] * 4 + 2] === FEAT.GLASSES && I[idx[t] * 4 + 1] === REGION.EYE) continue; // (clear glasses)
      if (want === 3) {
        if (I[idx[t] * 4 + 2] !== FEAT.GLASSES) continue;
      } else if (want && isHand(Math.round(I[idx[t] * 4])) !== (want === 2)) continue;
      const r = Math.round(I[idx[t] * 4 + 1]);
      if (r === REGION.SKIRT && !(flags & FEAT.SKIRT)) continue;
      g.index(vert(idx[t]), vert(idx[t + 1]), vert(idx[t + 2]));
    }
  };
  const fine = o.hands && lod === 1;
  const hd = lod < 2 ? headOf(o, flags) : null;
  const person = (l) => (hd ? plainPerson(l, hd.face, hd.style, hd.hat) : figure(l));
  put(person(lod), lod < 2, fine ? 1 : 0);
  if (fine) put(person(0), false, 2);
  if (lod === 1 && flags & FEAT.GLASSES) put(person(0), false, 3);
  if (lod > 1) {
    // the far figure of the street has no neck: seen over a bench its head would float
    const at = (dy) => {
      const p = app(yaw, ...add(T[BONE.HEAD], app(R[BONE.HEAD], 0, dy * k, 0.012 * k)));
      return [x + p[0], y + p[1], z + p[2]];
    };
    g.set(o.colors[REGION.SKIN][0], CODE.SKIN, seat);
    g.tube([at(-0.05), at(0.11)], 0.05 * k, 4);
  }
}

const SKINS = [0xe3b79c, 0xd9a888, 0xecc5ab, 0xcf9d7e, 0xc08a68];

/**
 * Somebody: sex, build, hair and clothes from the generator. The colours of the clothes and the hair are made by the
 * shader (codes TOP, LEGS, HAIR), the rest is fixed here.
 * @param {Rng} rng @param {FigureOptions} [o]
 */
export function somebody(rng, o = {}) {
  const female = rng.chance(0.54) ? 1 : 0;
  const child = !o.crew && rng.chance(0.09);
  const hair = female ? rng.pick([FEAT.HAIR_LONG, FEAT.HAIR_LONG, FEAT.HAIR_BUN, FEAT.PONYTAIL, FEAT.HAIR_SHORT]) : FEAT.HAIR_SHORT;
  let flags = hair;
  if (!o.crew && rng.chance(0.14)) flags = (female ? hair : 0) | FEAT.CAP;
  if (rng.chance(0.16)) flags |= FEAT.GLASSES;
  if (!female && rng.chance(0.16)) flags |= FEAT.BEARD;
  const skin = rng.pick(SKINS);
  const bare = rng.chance(0.42);
  const colors = {
    [REGION.SKIN]: [skin, CODE.SKIN],
    [REGION.HANDS]: [skin, CODE.SKIN],
    [REGION.HAIR]: [0xffffff, CODE.HAIR],
    [REGION.BROW]: [0x3a2a20, CODE.SKIN],
    [REGION.TOP]: [0xffffff, CODE.TOP],
    [REGION.INNER]: [0xe8e4da, CODE.CLOTHES],
    [REGION.UARM]: [0xffffff, CODE.TOP],
    [REGION.FARM]: bare ? [skin, CODE.SKIN] : [0xffffff, CODE.TOP],
    [REGION.HIPS]: [0xffffff, CODE.LEGS],
    [REGION.THIGH]: [0xffffff, CODE.LEGS],
    [REGION.SHIN]: rng.chance(0.18) ? [skin, CODE.SKIN] : [0xffffff, CODE.LEGS],
    [REGION.SHOES]: [rng.pick([0xe8e6e2, 0x2a2624, 0x4a3a2c, 0xb8b4ac]), CODE.CLOTHES],
    [REGION.SOLE]: [0xd8d6d0, CODE.CLOTHES],
    [REGION.HAT]: [rng.pick([0xb83a3a, 0x2a3a6a, 0xd8d0c0, 0x2c2c2e, 0x3f6b4a]), CODE.CLOTHES],
    [REGION.EYE]: [0x1c1a1a, CODE.SKIN],
    [REGION.LIP]: [0xb06a5c, CODE.SKIN],
    [REGION.WHITE]: [0xf2f0ea, CODE.CLOTHES],
    [REGION.PHONE]: [0x111214, CODE.CLOTHES],
  };
  if (o.crew) {
    colors[REGION.TOP] = colors[REGION.UARM] = colors[REGION.FARM] = [o.crew, CODE.CLOTHES];
    colors[REGION.HIPS] = colors[REGION.THIGH] = colors[REGION.SHIN] = [0x1a2233, CODE.CLOTHES];
    // a skipper's peaked cap: white top, black band, the badge
    if ((o.flags & FEAT.PEAKED) === FEAT.PEAKED) colors[REGION.HAT] = [0xf0eee6, CODE.CLOTHES];
    colors[REGION.GOLD] = [0xc09a3e, CODE.CLOTHES];
  }
  const height = (child ? rng.range(1.18, 1.42) : female ? rng.range(1.58, 1.72) : rng.range(1.7, 1.86));
  return { height, female, heavy: child ? 0 : Math.max(0, rng.range(-0.5, 0.9)), flags, colors, headYaw: rng.range(-0.9, 0.9), headPitch: rng.range(-0.12, 0.12), ...o };
}

/**
 * A blanket over the shoulders and the knees of a sitter (life.md 8.1): red tartan or grey fleece by the shader, worn
 * by half of them when it is cold. `seat` as the passenger's.
 */
export function putBlanket(g, x, y, z, seat, o, segs = 8) {
  const k = (o.height ?? 1.7) / 1.75;
  const hip = (o.seat ?? 0.45) + 0.075 * k;
  // rings from the neck down: y above the hips, half widths across and front to back, middle z
  const rings = [
    [0.53, 0.085, 0.085, -0.005],
    [0.47, 0.19, 0.12, 0.0],
    [0.33, 0.275, 0.17, -0.015],
    [0.12, 0.29, 0.21, -0.05],
    [-0.03, 0.3, 0.25, -0.08],
  ];
  g.set(0xffffff, CODE.BLANKET, seat);
  const grid = rings.map(([h, a, b, c]) => {
    const row = [];
    for (let i = 0; i <= segs; i++) {
      // open in front
      const t = Math.PI * (0.5 + 0.08 + (1.84 * i) / segs);
      row.push([x + Math.cos(t) * a * k, y + hip + h * k, z + (-Math.sin(t) * b + c) * k]);
    }
    return row;
  });
  g.sheet(grid, (i, j) => [j / segs, i / rings.length * 0.8], [x, y + hip + 0.2, z]);
  // the lap
  const lap = [[0.13, -0.12], [0.115, -0.3], [0.1, -0.47], [-0.02, -0.55], [-0.24, -0.53]].map(([h, d], i) => {
    const row = [];
    for (let j = 0; j <= 3; j++) row.push([x + (j / 1.5 - 1) * (0.25 - 0.012 * i) * k, y + hip + (h - 0.03 * Math.abs(j / 1.5 - 1)) * k, z + d * k]);
    return row;
  });
  g.sheet(lap, (i, j) => [j / 3, i / 5], [x, y + hip - 0.35, z + 0.1]);
}

/** Sides of the light sitter; the ring starts at his left hand and runs round the front (-z). */
const RING = 6;

/**
 * Somebody on a bench as he is seen from forty metres and more: some seventy triangles for shoulders, head and knees,
 * with the same clothes, hair, size and turn of the head as the figure he stands for. The arms are part of the
 * shoulders. A blanket comes with him (shown when they are given out). A canal boat carries a hundred sitters and a
 * Neva ship a hundred and forty on deck: with the coarse figure of the street each they were nine tenths of the
 * triangles of a boat a hundred metres off.
 * @param {import('./kit.js').Soup} g @param {number} x @param {number} y the deck @param {number} z
 * @param {number} seat passenger number @param {FigureOptions} o @param {boolean} [blanket]
 */
export function putSitter(g, x, y, z, seat, o, blanket = true) {
  const k = (o.height ?? 1.7) / 1.75;
  const hip = (o.seat ?? 0.45) + 0.075 * k;
  const wide = k * (1 + 0.07 * (o.heavy ?? 0) - 0.05 * (o.female ?? 0));
  const yaw = o.yaw ?? 0;
  const cy = Math.cos(yaw);
  const sy = Math.sin(yaw);
  const lean = o.lean ?? -0.06;
  const cl = Math.cos(lean);
  const sl = Math.sin(lean);
  /** A point `h` up the back, `a` to the right, `b` behind; the back leans, the body turns. */
  const at = (a, h, b) => {
    const v = h * cl + b * sl;
    const w = -h * sl + b * cl;
    return [x + a * cy + w * sy, y + hip + v, z - a * sy + w * cy];
  };
  /** Ring `[height, half width, half depth, middle]` as points and outward normals (`up` the slope of the side). */
  const ring = ([h, a, b, m], up, turn = 0) => {
    const out = [];
    for (let i = 0; i < RING; i++) {
      const t = Math.PI + (2 * Math.PI * i) / RING;
      const c = Math.cos(t);
      const s = Math.sin(t);
      const q = [c * a * Math.cos(turn) - s * b * Math.sin(turn), c * a * Math.sin(turn) + s * b * Math.cos(turn)];
      const n = [c, up, s];
      const l = Math.hypot(...n);
      const nx = (n[0] * Math.cos(turn) - n[2] * Math.sin(turn)) / l;
      const nz = (n[0] * Math.sin(turn) + n[2] * Math.cos(turn)) / l;
      out.push([...at(q[0], h, q[1] + m), nx * cy + nz * sy, n[1] / l, -nx * sy + nz * cy]);
    }
    return out;
  };
  const put = (v, col, shade = 1) => g.vertex(v[0], v[1], v[2], v[3], v[4], v[5], col[0], col[1], seat, shade);
  /** The band between two rings, lower first, on the sides `from` .. `to` (all round by default). */
  const band = (lo, hi, col, from = 0, to = RING, shade = [1, 1]) => {
    let a = put(lo[from % RING], col, shade[0]);
    let b = put(hi[from % RING], col, shade[1]);
    for (let i = from + 1; i <= to; i++) {
      const c = put(lo[i % RING], col, shade[0]);
      const d = put(hi[i % RING], col, shade[1]);
      g.index(a, b, c);
      g.index(c, b, d);
      a = c;
      b = d;
    }
  };
  const C = o.colors;
  const skin = C[REGION.SKIN];
  const flags = o.flags ?? FEAT.HAIR_SHORT;
  const hair = flags & FEAT.CAP ? C[REGION.HAT] : C[REGION.HAIR];
  const long = !!(flags & (FEAT.HAIR_LONG | FEAT.PONYTAIL)) && !(flags & FEAT.CAP);
  // the trunk with the upper arms: the hips, the elbows, the shoulders sloping to the neck
  const low = ring([-0.07 * k, 0.155 * wide, 0.12 * wide, 0.01], 0);
  const mid = ring([0.24 * k, 0.215 * wide, 0.12 * wide, 0], 0.05);
  const top = ring([0.46 * k, 0.195 * wide, 0.085 * k, 0.005], 0.8);
  const neck = ring([0.55 * k, 0.05 * k, 0.05 * k, 0], 0.6);
  band(low, mid, C[REGION.TOP], 0, RING, [0.8, 1]);
  band(mid, top, C[REGION.TOP]);
  // (behind, the hair of a woman falls over the collar)
  band(top, neck, C[REGION.TOP], 0, 3);
  if (!long) band(top, neck, C[REGION.TOP], 3, 6);
  // the head: a face in front, hair behind and over it
  const turn = Math.max(-1, Math.min(1, o.headYaw ?? 0));
  const h0 = 0.565 * k;
  const chin = ring([h0, 0.05 * k, 0.06 * k, -0.02 * k], -0.6, turn);
  const brow = ring([h0 + 0.165 * k, 0.082 * k, 0.1 * k, 0], 0.35, turn);
  const nape = ring([long ? h0 - 0.13 * k : h0 + 0.02 * k, (long ? 0.1 : 0.06) * k, (long ? 0.12 : 0.07) * k, 0], 0, turn);
  band(chin, brow, skin, 0, 3, [0.8, 1]);
  band(nape, brow, hair, 3, 6, [0.85, 1]);
  const crown = put([...at(0, h0 + 0.245 * k, 0.005), 0, 1, 0], hair);
  const rim = brow.map((v) => put(v, hair));
  for (let i = 0; i < RING; i++) g.index(rim[i], crown, rim[(i + 1) % RING]);
  // the thighs on the seat and the shins down to the deck, one shape for both legs
  const legs = C[REGION.THIGH];
  const kn = -0.45 * k;
  const w0 = 0.17 * wide;
  const flat = (a, h, b) => [x + a * cy + b * sy, y + h, z - a * sy + b * cy];
  const face = (P, n, col, shade) => {
    const nn = [n[0] * cy + n[2] * sy, n[1], -n[0] * sy + n[2] * cy];
    const q = P.map((v, i) => put([...flat(...v), ...nn], col, shade ? shade[i] : 1));
    g.index(q[0], q[1], q[2]);
    g.index(q[0], q[2], q[3]);
  };
  const th = hip + 0.06 * k;
  face([[-w0, th, 0], [w0, th, 0], [w0 * 0.9, th - 0.02, kn], [-w0 * 0.9, th - 0.02, kn]], [0, 1, 0], legs);
  face([[-w0 * 0.9, 0.02, kn], [-w0 * 0.9, th - 0.02, kn], [w0 * 0.9, th - 0.02, kn], [w0 * 0.9, 0.02, kn]], [0, 0, -1], C[REGION.SHIN], [0.7, 1, 1, 0.7]);
  for (const s of [-1, 1]) {
    const P = [[s * w0, hip - 0.08 * k, 0], [s * w0, th, 0], [s * w0 * 0.9, th - 0.02, kn], [s * w0 * 0.9, hip - 0.1 * k, kn]];
    face(s < 0 ? P : P.reverse(), [s, 0, 0], legs);
  }
  // the forearms on the lap
  for (const s of [-1, 1]) {
    const P = [[s * 0.21 * wide, hip + 0.2 * k, -0.03], [s * 0.13 * wide, hip + 0.22 * k, -0.06], [s * 0.05 * k, hip + 0.12 * k, -0.3 * k], [s * 0.11 * k, hip + 0.09 * k, -0.31 * k]];
    face(s < 0 ? P : P.reverse(), [s * 0.5, 0.8, -0.3], C[REGION.FARM]);
  }
  if (!blanket) return;
  // the blanket: from the neck over the back and the arms to the seat, and one over the knees
  const wrap = [0xffffff, CODE.BLANKET];
  band(ring([-0.06 * k, 0.29 * k, 0.24 * k, -0.02], 0.2), ring([0.36 * k, 0.26 * k, 0.16 * k, 0], 0.4), wrap, 3, 6);
  band(ring([0.36 * k, 0.26 * k, 0.16 * k, 0], 0.4), ring([0.53 * k, 0.085 * k, 0.08 * k, 0], 0.8), wrap, 3, 6);
  face([[-0.24 * k, hip + 0.13 * k, 0.1 * -k], [0.24 * k, hip + 0.13 * k, 0.1 * -k], [0.23 * k, hip + 0.09 * k, kn - 0.04], [-0.23 * k, hip + 0.09 * k, kn - 0.04]], [0, 1, 0], wrap);
  face([[-0.23 * k, hip - 0.2 * k, kn - 0.04], [-0.23 * k, hip + 0.09 * k, kn - 0.04], [0.23 * k, hip + 0.09 * k, kn - 0.04], [0.23 * k, hip - 0.2 * k, kn - 0.04]], [0, 0, -1], wrap);
}
