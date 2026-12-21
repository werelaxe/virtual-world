/**
 * The sculpted figure put together (used by kit/sculpture.js `figure`): skeleton and pose, the body, the clothes
 * over it, the head with its hair and headdress, the hands and what they hold, a support (tree stump, column)
 * and a seat. Everything is drawn in the frame of the figure: origin between the feet, +y up, +z front.
 */
import { Finish, TAU, add, madd, mv, tube, blob, prng } from './mesh.js';
import { resOf, resTable, skeleton, torso, neck, arm, leg, hand, foot, head, hair, headdress } from './body.js';
import { skirt, girdle, bodiceCloth, mantle, cloak, coatTop } from './drapery.js';
import { holdItem, itemHand, rod, lathe, cuboid } from './attributes.js';

/** Pose of a child (a putto) standing by the figure; the arm on its side reaches up to her hand. */
const CHILD_POSE = { armR: [12, 60, 25], armL: [12, 60, 25], legR: [0, 0, 4], legL: [10, 18, 6], look: 10, bow: -6 };

/**
 * Draw the figure (not the far silhouette: the caller keeps that). `o` = the options of `figure`, `P` = the
 * merged pose. Returns the skeleton and the hand points (figure frame).
 * @param {import('../geo.js').Geo} g
 */
export function drawFigure(g, o, P) {
  const H = o.h || 2;
  const r = Math.max(0, resOf(g, o.detail));
  const R = resTable(g, r);
  const F = new Finish(g, H, o.finish !== false);
  let robe = o.robe === undefined ? 'long' : o.robe;
  if (robe === true) robe = 'long';
  if (robe === false) robe = 'none';
  const coat = robe === 'coat';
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
  if (robe === 'long' || robe === 'short' || coat) {
    sk = skirt(g, F, S, R, coat ? 'coat' : robe, { seed, fur: o.fur, trousers: coat ? 0.012 : 0, coatLen: o.coatLen, hem: o.hem });
    y0 = Math.max(0.46, sk.yTop / H - 0.035);
    if (coat) y0 = 0.46;
    cloth = bodiceCloth(S, R, { girdle: robe === 'long' ? (fem ? 0.69 : 0.62) : 0.6, coat, seed: seed + 3 });
  }
  torso(g, F, S, R, { y0, cloth, coat });
  if (robe === 'long') girdle(g, F, S, R, (fem ? 0.69 : 0.62) * H, { knot: fem, r: fem ? 0.005 : 0.006 });
  else if (robe === 'short') girdle(g, F, S, R, 0.6 * H, { r: 0.006 });
  else if (coat) girdle(g, F, S, R, 0.6 * H, { r: 0.004, ease: 0.016 });
  if (coat) coatTop(g, F, S, R, { fur: o.fur });

  // ----------------------------------------------------------------------------------- legs and feet
  const legsShown = robe !== 'long';
  for (const side of [-1, 1]) {
    if (legsShown) leg(g, F, S, R, side, { trousers: coat ? 0.012 : 0, from: robe === 'none' ? 0 : 0.3 });
    const shoe = coat || o.shoes;
    const sandal = !shoe && (o.sandals || (o.sandals === undefined && robe === 'short'));
    if (robe === 'long') {
      // under a long robe only the toes show: cheap feet unless the statue is walked up to
      if (r >= 1) foot(g, F, S, r >= 2 ? R : { ...R, r: 0 }, side, { shoe, sandal });
    } else foot(g, F, S, R, side, { shoe, sandal });
  }

  // ------------------------------------------------------------------------------------------ arms
  const sleeve = coat
    ? { sleeve: 0.012, sleeveTo: 3, sleeveFolds: r >= 2, cuff: 0.004, coat: true }
    : robe === 'long'
      ? { sleeve: 0.006, sleeveTo: fem ? 1.6 : 1.45, sleeveFolds: r >= 2 }
      : robe === 'short'
        ? { sleeve: 0.006, sleeveTo: 1.35, sleeveFolds: r >= 2 }
        : {};
  for (const side of [-1, 1]) {
    arm(g, F, S, R, side, sleeve);
    hand(g, F, S, R, side, shapes[side]);
  }

  // ----------------------------------------------------------------------------------------- head
  neck(g, F, S, R, { coat });
  const hairStyle = o.hair || (o.child ? 'curls' : fem ? 'bun' : o.helmet || o.headdress === 'helmet' ? 'short' : 'curls');
  const beard = o.beard === true ? 'short' : o.beard || null;
  const hd = o.headdress || (o.helmet ? 'helmet' : null);
  const drawn = head(g, F, S, R, { hair: hd === 'helmet' ? null : hairStyle, beard, headdress: hd });
  if (drawn || (r >= 2 && beard)) hair(g, F, S, R, { hair: drawn, beard });
  if (hd) headdress(g, F, S, R, hd, { hair: hairStyle });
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
    mantle(g, F, S, R, sk && !coat ? sk : null, { over: m.over || 'L', hem: m.hem, cascade: m.cascade, cascadeTo: m.cascadeTo, seed: (m.seed || seed) + 11 });
  }
  if (o.cloak) {
    const c = o.cloak === true ? {} : o.cloak;
    cloak(g, F, S, R, sk, { to: c.to, seed: (c.seed || seed) + 5 });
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
      const pose = { ...CHILD_POSE, [cs < 0 ? 'armR' : 'armL']: { to: target, pole: [cs * 0.5, -0.7, -0.4], hand: 'hold' } };
      g.push().at(at[0], at[1], at[2]);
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
    blob(g, F, [c[0], top * 0.55, c[2]], [w * 0.6, top * 0.6, d * 0.65], { seg: R.r >= 2 ? 12 : 7, rings: R.r >= 2 ? 6 : 4, cav: 0.15 });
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
  const cloth = o.clothed ? bodiceCloth(S, R, { coat: o.clothed === 'coat', seed: (o.seed >>> 0) + 3 }) : null;
  torso(g, F, S, R, { y0: 0.64, cloth, capBottom: true, coat: o.clothed === 'coat' });
  neck(g, F, S, R, { coat: o.clothed === 'coat' });
  const hairStyle = o.hair || (fem ? 'bun' : 'curls');
  const beard = o.beard === true ? 'short' : o.beard || null;
  const hd = o.headdress || (o.helmet ? 'helmet' : null);
  const drawn = head(g, F, S, R, { hair: hd === 'helmet' ? null : hairStyle, beard, headdress: hd });
  if (drawn || (r >= 2 && beard)) hair(g, F, S, R, { hair: drawn, beard });
  if (hd) headdress(g, F, S, R, hd, { hair: hairStyle });
  if (o.drape && r >= 1) {
    // a fold of the mantle over the left shoulder, across the chest to the right
    const sp = (x, y, z) => S.spine([S.pivot[0] + x * H, y * H, z * H]);
    const pts = [sp(0.05, 0.66, -0.07), sp(0.085, 0.78, -0.05), sp(0.1, 0.825, 0.0), sp(0.07, 0.79, 0.065), sp(0.0, 0.71, 0.08), sp(-0.075, 0.655, 0.07)];
    const n = pts.length - 1;
    // a rolled fold, thick and soft, thinning towards both ends (a flat band reads as a plank)
    tube(g, F, pts, [[0, 0.02 * H, 0.012 * H, 0, null, r >= 2 ? { n: 3, a: 0.2 } : null], [n * 0.25, 0.03 * H, 0.019 * H, 0, null, r >= 2 ? { n: 3, a: 0.3, ph: 0.5 } : null], [n * 0.6, 0.034 * H, 0.021 * H, 0, null, r >= 2 ? { n: 3, a: 0.3, ph: 1.2 } : null], [n, 0.02 * H, 0.011 * H, 0, null, r >= 2 ? { n: 3, a: 0.2, ph: 2 } : null]], {
      seg: r >= 3 ? 14 : r === 2 ? 10 : 6,
      refAt: (u) => {
        const k = Math.min(n, Math.max(0, Math.round(u)));
        const p = pts[k];
        return [p[0] - S.pivot[0], 0, p[2]];
      },
      startCap: true,
      endCap: true,
      capRings: 1,
      cav: () => 0.25,
    });
  }
  return { S };
}
