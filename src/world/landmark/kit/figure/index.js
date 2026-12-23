/**
 * The sculpted figure put together (used by kit/sculpture.js `figure`): skeleton and pose, the body, the clothes
 * over it, the head with its hair and headdress, the hands and what they hold, a support (tree stump, column)
 * and a seat. Everything is drawn in the frame of the figure: origin between the feet, +y up, +z front.
 */
import { Finish, TAU, add, madd, mv, tube, blob, prng } from './mesh.js';
import { resOf, resTable, skeleton, torso, neck, arm, leg, hand, foot, head, headdress } from './body.js';
import { skirt, girdle, bodiceCloth, mantle, cloak, coatTop, clothRoll, outerAt } from './drapery.js';
import { holdItem, itemHand, rod, lathe, cuboid, rockMass } from './attributes.js';
import { carvedHead, faceParams } from './head.js';
import { carvedHair, hairSpec, beardSpec, hidesEars } from './hair.js';
import { fuse } from './fuse.js';
import { dressOf, overfold, armDrape, cuirassTrim, epaulettes, orderSash, orderStar, standCollar, jabot, lapels, cuffs, bootCuffs } from './garments.js';

/**
 * The head of a figure or a bust with its hair, beard and headdress. At medium and high detail the carved head
 * of head.js and the hair of hair.js; at the low step one surface with the hair on it.
 */
function headAndHair(g, F, S, R, o, dflt) {
  const hd = o.headdress || (o.helmet ? 'helmet' : null);
  const hs = hairSpec(o.hair ? o : { ...o, hair: dflt }, S);
  const bs = beardSpec(o);
  if (R.r >= 2) {
    // under a veil or a cap the hair lies flat: only its edge round the face shows
    const flat = (hd === 'veil' || hd === 'cap') && hs;
    const worn = hd === 'helmet' ? null : flat ? { ...hs, st: { ...hs.st, T: Math.min(hs.st.T, 0.05), G: Math.min(hs.st.G, 0.022), curl: null, puff: 0, roll: 0, knot: null, back: false, falls: 0, sideRolls: 0, queue: false } } : hs;
    const hf = carvedHead(g, F, S, R, { face: faceParams(o, S), covered: !!worn || hd === 'helmet', ears: !(hidesEars(worn) || hd === 'helmet' || hd === 'veil') });
    carvedHair(g, F, S, R, hf, worn, bs, { moustache: o.moustache, seed: o.seed });
  } else head(g, F, S, R, { hair: hd === 'helmet' || !hs ? null : hs.low, beard: bs ? bs.low : null, headdress: hd });
  if (hd) headdress(g, F, S, R, hd, { hair: hs ? hs.low : 'bald' });
}

/** Pose of a child (a putto) standing by the figure; the arm on its side reaches up to her hand. */
const CHILD_POSE = { armR: [12, 60, 25], armL: [12, 60, 25], legR: [0, 0, 4], legL: [10, 18, 6], look: 10, bow: -6 };

/**
 * Draw the figure (not the far silhouette: the caller keeps that). `o` = the options of `figure`, `P` = the
 * merged pose. Returns the skeleton and the hand points (figure frame).
 * @param {import('../geo.js').Geo} g
 */
export function drawFigure(g, o, P) {
  o = dressOf(o);
  const H = o.h || 2;
  const r = Math.max(0, resOf(g, o.detail));
  const R = resTable(g, r);
  const F = new Finish(g, H, o.finish !== false);
  // the robe: a name, or `{ kind, cling, deep, folds, lean, blow, hem }`
  const ro = o.robe && typeof o.robe === 'object' ? o.robe : {};
  let robe = o.robe === undefined ? 'long' : typeof o.robe === 'object' ? o.robe.kind || 'long' : o.robe;
  if (robe === true) robe = 'long';
  if (robe === false) robe = 'none';
  const cassock = robe === 'cassock';
  if (cassock) robe = 'long';
  const coat = robe === 'coat';
  const co = coat && o.coat && typeof o.coat === 'object' ? o.coat : {};
  const cut = coat ? co.cut || 'frock' : null;
  const armor = o.armor ? (typeof o.armor === 'object' ? o.armor : {}) : null;
  const fem = !!o.female;
  const seed = (o.seed >>> 0) || 1;
  // hands first: the shape of a hand turns its palm
  const shapes = {};
  for (const side of [-1, 1]) {
    const opt = side < 0 ? o.handR : o.handL;
    const A = side < 0 ? P.armR : P.armL;
    const item = side < 0 ? o.holdR : o.holdL;
    shapes[side] = (typeof opt === 'string' && opt) || (A && !Array.isArray(A) && A.hand) || itemHand(item, A) || 'open';
  }
  const S = skeleton(H, P, { female: fem, child: !!o.child, build: o.build, handR: shapes[-1], handL: shapes[1] });

  // ---------------------------------------------------------------- clothes below the waist, and the bodice
  let sk = null;
  let cloth = null;
  let y0 = 0.46;
  const breeches = cut === 'justaucorps';
  const legCloth = coat ? (breeches ? 0.006 : 0.019) : 0;
  const waist = robe === 'long' ? (fem && !cassock ? 0.69 : 0.62) : 0.6;
  // a chiton slipped off one shoulder: that shoulder, its arm and the breast are bare
  const bareSide = !coat && !cassock && !armor && (robe === 'long' || robe === 'short') && ro.bare ? (ro.bare === 'L' ? 1 : -1) : 0;
  if (robe === 'long' || robe === 'short' || coat) {
    sk = skirt(g, F, S, R, coat ? 'coat' : robe, {
      seed,
      fur: o.fur,
      trousers: legCloth,
      open: co.open !== undefined ? co.open : o.fur ? 0.27 : cut === 'uniform' ? 0.05 : cut === 'justaucorps' ? 0.2 : 0.1,
      coatLen: o.coatLen !== undefined ? o.coatLen : co.len !== undefined ? co.len : cut === 'uniform' ? 0.4 : cut === 'justaucorps' ? 0.29 : undefined,
      hem: ro.hem !== undefined ? ro.hem : o.hem,
      cling: ro.cling !== undefined ? ro.cling : o.cling,
      deep: ro.deep !== undefined ? ro.deep : cut === 'justaucorps' ? 1.7 : cassock ? 0.8 : undefined,
      folds: ro.folds,
      lean: ro.lean,
      blow: ro.blow,
      flare: cut === 'justaucorps' ? 0.16 : cassock ? 0.1 : undefined,
      waist: cassock ? waist : undefined,
    });
    y0 = Math.max(0.46, sk.yTop / H - 0.035);
    if (coat) y0 = 0.46;
    if (!armor) cloth = bodiceCloth(S, R, { girdle: waist, coat: coat || cassock, seed: seed + 3, bare: bareSide });
  }
  // the meshes of the body, as ranges of vertices: the joints between them are fused at the end (fuse.js)
  const part = (draw) => { const from = g.nv; draw(); return [from, g.nv]; };
  const body = { legs: {}, arms: {} };
  if (armor) torso(g, F, S, R, { y0: Math.min(y0, 0.54), shell: armor.shell === undefined ? 0.008 : armor.shell });
  else body.torso = part(() => torso(g, F, S, R, { y0, cloth, coat }));
  const over = o.overfold && robe === 'long' ? overfold(g, F, S, R, { ...(o.overfold === true ? {} : o.overfold), seed }) : null;
  if (armor) {
    cuirassTrim(g, F, S, R, sk, { ...armor, shell: armor.shell === undefined ? 0.008 : armor.shell });
    if (armor.belt !== false) girdle(g, F, S, R, 0.655 * H, { knot: true, r: 0.0055, ease: 0.017 });
  } else if (cassock) girdle(g, F, S, R, waist * H, { r: 0.0045, ease: 0.014 });
  else if (robe === 'long') {
    if (!over) girdle(g, F, S, R, waist * H, { knot: fem, r: fem ? 0.005 : 0.006 });
  } else if (robe === 'short') girdle(g, F, S, R, 0.6 * H, { r: 0.006 });
  else if (coat) girdle(g, F, S, R, 0.6 * H, { r: 0.004, ease: 0.016 });
  if (coat) {
    const uni = cut === 'uniform';
    const collar = co.collar || (uni ? 'stand' : cut === 'justaucorps' ? 'none' : 'lapel');
    // a fur coat keeps its thick fur collar; a cloth coat has a cut collar and lapels
    // a fur coat keeps its thick fur collar, and so does every coat at the cheap levels; a cloth coat seen close
    // has a cut collar, lapels and a cravat
    const cutCollar = collar === 'lapel' && !o.fur && r >= 2;
    coatTop(g, F, S, R, { fur: o.fur, collar: collar === 'lapel' && !cutCollar ? 'lapel' : 'none', buttons: co.buttons !== undefined ? co.buttons : uni ? 2 : 1, buttonsTo: cut === 'justaucorps', neckcloth: collar === 'lapel' && !cutCollar });
    if (cutCollar) lapels(g, F, S, R, {});
    if (collar === 'stand') standCollar(g, F, S, R);
    if (cut === 'justaucorps' || co.jabot) jabot(g, F, S, R, { seed });
  }
  if (cassock) standCollar(g, F, S, R, { gap: 0.06, h: 0.012 });
  // trim worn over any dress: epaulettes, the ribbon and the star of an order
  const trim = { epaulettes: co.epaulettes, sash: co.sash, star: co.star, ...(o.epaulettes !== undefined ? { epaulettes: o.epaulettes } : null), ...(o.sash !== undefined ? { sash: o.sash } : null), ...(o.star !== undefined ? { star: o.star } : null) };
  const tOff = coat ? 0.013 : 0.008;
  if (trim.sash) orderSash(g, F, S, R, { over: trim.sash === true ? 'R' : trim.sash, off: tOff });
  if (trim.star) orderStar(g, F, S, R, { ...(trim.star === true ? {} : trim.star), off: tOff });

  // ----------------------------------------------------------------------------------- legs and feet
  const legsShown = robe !== 'long';
  const boot = o.boots ? 0.007 : 0;
  for (const side of [-1, 1]) {
    if (legsShown) body.legs[side] = part(() => leg(g, F, S, R, side, { trousers: legCloth, trTo: breeches ? 1.08 : 0, boot, from: robe === 'none' ? 0 : 0.3 }));
    const shoe = coat || o.shoes || o.boots || cassock;
    const sandal = !shoe && (o.sandals || (o.sandals === undefined && (robe === 'short' || !!armor)));
    if (robe === 'long') {
      // under a long robe only the toes show: cheap feet unless the statue is walked up to
      if (r >= 1) foot(g, F, S, r >= 3 ? R : { ...R, r: 0 }, side, { shoe, sandal });
    } else foot(g, F, S, R, side, { shoe, sandal, buckle: breeches });
  }
  if (o.boots && legsShown) bootCuffs(g, F, S, R);

  // ------------------------------------------------------------------------------------------ arms
  const bareArms = o.sleeves === false || !!armor;
  const sleeve = bareArms
    ? {}
    : coat
      ? { sleeve: o.fur ? 0.011 : 0.0075, sleeveTo: 3, sleeveFolds: r >= 2, cuff: cut === 'justaucorps' ? (r >= 2 ? 0 : 0.012) : cut === 'uniform' ? 0.005 : 0.004, coat: true }
      : cassock
        ? { sleeve: 0.009, sleeveTo: 3, sleeveFolds: r >= 2, cuff: 0.003 }
        : robe === 'long'
          ? { sleeve: 0.006, sleeveTo: fem ? 1.6 : 1.45, sleeveFolds: r >= 2 }
          : robe === 'short'
            ? { sleeve: 0.006, sleeveTo: 1.35, sleeveFolds: r >= 2 }
            : {};
  for (const side of [-1, 1]) {
    body.arms[side] = part(() => arm(g, F, S, R, side, side === bareSide ? {} : sleeve));
    hand(g, F, S, R, side, shapes[side]);
    // the sleeve of a gown or a tunic is one cloth with the bodice: it lies over the shoulder from the root of the
    // neck to the arm in one slope (an arm that only butts against the bodice is a pauldron)
    if (sleeve.sleeve && !sleeve.coat && r >= 2 && side !== bareSide) {
      const A = S.arms[side];
      const X = mv(S.Rc, [side, 0, 0]), Y = mv(S.Rc, [0, 1, 0]), Z = mv(S.Rc, [0, 0, 1]);
      const along = [X[0] * 0.95 - Y[0] * 0.31, X[1] * 0.95 - Y[1] * 0.31, X[2] * 0.95 - Y[2] * 0.31];
      const upn = [Y[0] * 0.95 + X[0] * 0.31, Y[1] * 0.95 + X[1] * 0.31, Y[2] * 0.95 + X[2] * 0.31];
      const c = madd(madd(A.sh, X, -H * 0.012), Y, -H * 0.012);
      const kk = fem ? 1 : 1.07;
      blob(g, F, c, [H * 0.054 * kk, H * 0.0465 * kk, H * 0.047 * kk], { seg: r >= 3 ? 14 : 8, rings: r >= 3 ? 7 : 4, axes: [along, upn, Z], cav: 0.04 });
    }
  }
  if (bareSide && r >= 2) {
    // the turned edge of the slipped chiton, from the clasp on the shoulder across the chest and round the back
    const outer = outerAt(S, null, {});
    const path = [];
    for (let i = 0; i <= 18; i++) {
      const a = -bareSide * 1.5 + bareSide * (0.3 + (i / 18) * (TAU - 0.6));
      path.push([a, cloth.neck(a) + 0.003]);
    }
    const edge = clothRoll(g, F, S, R, { path, outer, axisAt: () => [S.pivot[0], 0], vol: 0.42, wide: 1.1, thinStart: true, thinEnd: 0.5, n: r >= 3 ? 36 : 20 });
    // the round clasp that holds it on the shoulder
    const out = mv(S.Rc, [-bareSide * 0.5, 0.45, 0.74]);
    blob(g, F, madd(edge[1], out, H * 0.007), [H * 0.0135, H * 0.0135, H * 0.006], { seg: 10, rings: 4, axes: [mv(S.Rc, [0.83, 0, bareSide * 0.56]), mv(S.Rc, [-bareSide * 0.25, 0.86, -0.36]), out], cav: 0 });
  }
  if ((cut === 'justaucorps' || co.cuffs) && r >= 2) cuffs(g, F, S, R, co.cuffs && typeof co.cuffs === 'object' ? co.cuffs : {});
  if (trim.epaulettes) epaulettes(g, F, S, R, trim.epaulettes === true ? {} : trim.epaulettes);

  // ----------------------------------------------------------------------------------------- head
  body.neck = part(() => neck(g, F, S, R, { coat }));
  if (r >= 2 && body.torso && !coat && !cassock) {
    // flesh runs on from the chest into the arm, the neck and the thigh: no ball joints, no collar
    const K = H * Math.hypot(g.m[0], g.m[4], g.m[8]), join = [{ a: body.torso, b: body.neck, k: 0.036 * K }];
    for (const side of [-1, 1]) {
      join.push({ a: body.torso, b: body.arms[side], k: (!sleeve.sleeve || side === bareSide ? 0.034 : 0.022) * K, at: g.point(...S.arms[side].sh), r: 0.115 * K });
      // (a mantle or a cloak is laid close over the hips: flesh must not swell through it)
      if (robe === 'none' && !o.mantle && !o.cloak && body.legs[side]) join.push({ a: body.torso, b: body.legs[side], k: 0.026 * K });
    }
    fuse(g, join);
  }
  headAndHair(g, F, S, R, o, o.child ? 'curls' : fem ? 'bun' : o.helmet || o.headdress === 'helmet' ? 'short' : 'curls');
  if (o.halo) {
    const n = R.r >= 2 ? 24 : R.r === 1 ? 12 : 8;
    const c = add(S.headC, mv(S.Rc, [0, H * 0.008, -H * 0.05]));
    const X = mv(S.Rc, [1, 0, 0]), Y = mv(S.Rc, [0, 1, 0]);
    const pts = [];
    for (let i = 0; i <= n; i++) {
      const a = (i / n) * TAU;
      pts.push(madd(madd(c, X, Math.cos(a) * H * 0.09), Y, Math.sin(a) * H * 0.09));
    }
    tube(g, F, pts, pts.map((_, i) => [i, H * 0.006, H * 0.006]), { seg: 4, ref: mv(S.Rc, [0, 0, 1]) });
  }

  // ---------------------------------------------------------------------- the mantle and the cloak
  if (o.mantle) {
    const m = o.mantle === true ? {} : typeof o.mantle === 'string' ? { over: o.mantle } : o.mantle;
    mantle(g, F, S, R, sk || null, { ...m, over: m.over || 'L', seed: (m.seed || seed) + 11, overCoat: !!coat });
    if (m.arm) armDrape(g, F, S, R, m.arm === 'R' ? -1 : 1, { vol: m.vol, to: m.armTo, seed: (m.seed || seed) + 13 });
  }
  if (o.cloak) {
    const c = o.cloak === true ? {} : o.cloak;
    const cs = typeof o.cloak === 'string' ? { style: o.cloak } : c;
    cloak(g, F, S, R, sk, { ...cs, seed: (cs.seed || seed) + 5, armEase: sleeve.sleeve ? sleeve.sleeve + 0.004 : 0 });
  }

  // ------------------------------------------------------------------------------- what it holds
  const mouth = add(S.headC, mv(S.Rh, [0, -H * 0.035, H * 0.052]));
  const ctx = {
    mouth,
    child: (hf, it) => {
      const Hc = (it.h || 0.42) * H;
      const s = hf.side;
      const at = it.at ? it.at.map((v) => v * H) : [hf.grip[0] + s * 0.1 * H, 0, Math.max(0.02 * H, hf.grip[2]) + 0.06 * H];
      const cs = -s; // the child's arm towards the figure
      const target = [(hf.grip[0] - at[0]) / Hc, (hf.grip[1] - at[1]) / Hc, (hf.grip[2] - at[2]) / Hc];
      // a child that stands beside the figure reaches for its hand; one that is carried (`rot`: degrees about x, y
      // and z, turned about its own feet at `at`) has its own pose (`pose`)
      const pose = it.pose ? { ...CHILD_POSE, ...it.pose } : it.rot ? CHILD_POSE : { ...CHILD_POSE, [cs < 0 ? 'armR' : 'armL']: { to: target, pole: [cs * 0.5, -0.7, -0.4], hand: 'hold' } };
      g.push().at(at[0], at[1], at[2]);
      if (it.rot) g.rotZ(it.rot[2] || 0).rotX(it.rot[0] || 0).rotY(it.rot[1] || 0);
      drawFigure(g, { h: Hc, child: true, robe: 'none', hair: 'curls', detail: r >= 3 ? 'medium' : 'low', finish: o.finish, ...(it.figure || {}) }, pose);
      g.pop();
    },
  };
  for (const side of [-1, 1]) {
    const item = side < 0 ? o.holdR : o.holdL;
    if (item) holdItem(g, F, S, R, side, item, shapes[side], ctx);
  }

  // ------------------------------------------------------------------------------- support, seat
  if (o.support) support(g, F, S, R, o.support);
  if (o.seat) seat(g, F, S, R, o.seat);
  return { S, R, hands: { [-1]: S.arms[-1].hand, [1]: S.arms[1].hand } };
}

/** A tree stump or a short column beside the weight leg (marble statues lean on one), or under a hand. */
function support(g, F, S, R, spec) {
  const H = S.H;
  const o = typeof spec === 'string' ? { type: spec } : spec === true ? { type: 'stump' } : spec;
  const side = S.ws || -1;
  const type = o.type || 'stump';
  let x, z, h;
  if (o.at) [x, z] = [o.at[0] * H, o.at[1] * H];
  else if (o.under === 'R' || o.under === 'L') {
    const hp = S.arms[o.under === 'R' ? -1 : 1].hand;
    x = hp[0];
    z = hp[2];
  } else {
    x = side * 0.14 * H;
    z = -0.05 * H;
  }
  if (o.h) h = o.h * H;
  else if (o.under === 'R' || o.under === 'L') h = S.arms[o.under === 'R' ? -1 : 1].hand[1] - 0.02 * H;
  else h = (type === 'column' ? 0.5 : 0.36) * H;
  const base = [x, 0, z];
  const sg = R.r >= 3 ? 16 : R.r === 2 ? 11 : 6;
  if (type === 'column') {
    const rr = 0.045 * H;
    lathe(g, F, base, [0, 1, 0], [[0, 0], [rr * 1.45, 0, true], [rr * 1.45, 0.03 * H, true], [rr * 1.2, 0.045 * H], [rr * 1.05, 0.06 * H], [rr, h * 0.5], [rr * 0.92, h - 0.07 * H], [rr * 1.05, h - 0.06 * H], [rr * 1.4, h - 0.02 * H, true], [rr * 1.45, h, true], [0, h]], sg, { cav: (u) => (u < 0.06 * H ? 0.2 : 0) });
    return;
  }
  // a stump: bark ridges, a cut branch, roots spreading at the foot
  const rnd = prng(29);
  const st = [];
  const n = R.r >= 2 ? 6 : 2;
  for (let i = 0; i <= n; i++) {
    const u = i / n;
    const rr = H * (0.06 - 0.018 * u + (i === 0 ? 0.02 : 0));
    st.push([u * h * 0.94, rr, rr * 0.9, 0, R.r >= 2 && i > 0 && i < n ? [rnd() * 360, rr * 0.2, 60] : null, R.r >= 2 ? { n: 7, a: 0.06, ph: u * 1.3 } : null]);
  }
  // the top is broken and weathered round, not sawn flat (a flat cut beside the thigh reads as the hem of shorts)
  const r1 = H * 0.042;
  st.push([h, r1 * 0.7, r1 * 0.6, 0, null, R.r >= 2 ? { n: 5, a: 0.18, ph: 2 } : null]);
  tube(g, F, [base, madd(base, [0, 1, 0], 1)], st, { seg: sg, ref: [0, 0, 1], endCap: 'pole', cav: (u) => (u > h * 0.9 ? 0.1 : 0.2) });
  if (R.r >= 2) rod(g, F, madd(base, [0, 1, 0], h * 0.6), add(base, [side * 0.07 * H, h * 0.75, 0.02 * H]), 0.016 * H, 0.012 * H, 6, { end: true });
}

/** A block or a rock under a seated figure. */
function seat(g, F, S, R, spec) {
  const H = S.H;
  const o = spec === true ? { type: 'block' } : typeof spec === 'string' ? { type: spec } : spec;
  const top = S.pivot[1] - 0.055 * H;
  const w = (o.w || 0.42) * H, d = (o.d || 0.34) * H;
  const c = [S.pivot[0], top / 2, -0.04 * H];
  if (o.type === 'rock') {
    rockMass(g, F, [c[0], c[2]], w * 0.52, top, d * 0.56, R.r >= 2 ? 11 : 7);
    return;
  }
  cuboid(g, F, c, [1, 0, 0], [0, 1, 0], [0, 0, 1], w / 2, top / 2, d / 2);
}


/**
 * A bust: head, neck, shoulders and chest cut flat under the breast (`o` as for `figure`: `h` is the height of
 * the whole figure the bust is cut from; `drape` lays a fold of cloth over the left shoulder; `clothed` puts the
 * chest in a tunic). Drawn in the figure frame: the cut lies at 0.64 h.
 */
export function drawBust(g, o, P) {
  const H = o.h || 2;
  const r = Math.max(0, resOf(g, o.detail));
  const R = resTable(g, r);
  const F = new Finish(g, H, o.finish !== false);
  const fem = !!o.female;
  const S = skeleton(H, P, { female: fem, child: !!o.child, build: o.build });
  const uni = o.clothed === 'uniform';
  const coat = o.clothed === 'coat' || uni;
  const cloth = o.clothed ? bodiceCloth(S, R, { coat, seed: (o.seed >>> 0) + 3 }) : null;
  torso(g, F, S, R, { y0: 0.64, cloth, capBottom: true, coat });
  neck(g, F, S, R, { coat });
  headAndHair(g, F, S, R, o, fem ? 'bun' : 'curls');
  // a coat has its collar: lapels and a cravat, a fur roll, or the standing collar of a uniform; and what is
  // worn on it
  if (coat && r >= 1) {
    if (uni) standCollar(g, F, S, R);
    else if (r >= 2) lapels(g, F, S, R, {});
    if (o.sash) orderSash(g, F, S, R, { over: o.sash === true ? 'R' : o.sash, off: 0.013, bust: true });
    if (o.star) orderStar(g, F, S, R, { ...(o.star === true ? {} : o.star), off: 0.013 });
  }
  // the round of the shoulders, the arms cut off under them (a chest sawn off straight at the armpits is a block)
  if (r >= 1 && o.stumps !== false) {
    const X = mv(S.Rc, [1, 0, 0]), Y = mv(S.Rc, [0, 1, 0]), Z = mv(S.Rc, [0, 0, 1]);
    const kk = (fem ? 0.9 : 1) * (S.limb || 1);
    for (const side of [-1, 1]) {
      // (the stump of the upper arm against the chest, down to the cut of the bust)
      const c = madd(madd(S.arms[side].sh, Y, -H * 0.058), X, -side * H * 0.012);
      blob(g, F, c, [H * 0.036 * kk, H * 0.088, H * 0.043 * kk], { seg: r >= 3 ? 10 : r === 2 ? 8 : 6, rings: r >= 3 ? 6 : r === 2 ? 5 : 3, axes: [X, Y, Z], cav: 0.05 });
    }
  }
  if (o.drape && r >= 1) {
    // a mantle over the left shoulder and across the chest to under the right arm: two bunches of pleats, the
    // lower one hanging in a swag, as the busts of the garden wear it
    const outer = outerAt(S, null, {});
    const axisAt = () => [S.pivot[0], 0];
    clothRoll(g, F, S, R, { path: [[2.75, 0.69], [2.15, 0.785], [1.66, 0.834], [1.12, 0.806], [0.55, 0.762], [0.0, 0.722], [-0.6, 0.692], [-1.25, 0.676], [-1.95, 0.68]], outer, axisAt, vol: 1.45, wide: 1.25, thinStart: true, n: r >= 3 ? 26 : r === 2 ? 16 : 8 });
    if (r >= 2) clothRoll(g, F, S, R, { path: [[2.3, 0.7], [1.75, 0.775], [1.3, 0.765], [0.7, 0.712], [0.1, 0.678], [-0.5, 0.664], [-1.1, 0.668]], outer, axisAt, vol: 1.15, wide: 1.3, thinStart: true, n: r >= 3 ? 20 : 12 });
  }
  if (coat && o.epaulettes && r >= 1) epaulettes(g, F, S, R, o.epaulettes === true ? {} : o.epaulettes);
  return { S };
}
