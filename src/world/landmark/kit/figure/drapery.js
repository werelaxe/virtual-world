/**
 * Drapery of the sculpted figure: cloth as real geometry with folds that catch light and shadow.
 *
 * The cloth is computed ring by ring from the top down ("ring drape"): along every direction round a hanging axis
 * it rests on the body (torso sections and the leg bones), keeps a little ease, and falls almost vertically
 * from whatever pushes it out (a forward knee, a seated lap), bridging the gaps between the legs like a curtain.
 * Folds are ridges in (angle, height) with rounded crests and sharp troughs; they are shallow where the cloth is
 * pulled taut over the body and deep where it hangs free, widen towards the hem, and lift the hem between them,
 * so it breaks over the feet. On top of that: the girdle, the diagonal mantle (a rolled sash from one shoulder
 * to the other hip, an apron of swags hanging from it, and a pleated cascade falling from the shoulder), a cloak
 * from both shoulders, and a 19th-century coat with an optional fur trim.
 */
import {
  TAU, add, sub, mul, madd, dot, cross, norm, clamp, smooth, mix, grid, tube, blob, capRing, hull2, rayHull, prng, lerp3,
} from './mesh.js';
import { torsoShape } from './body.js';

/* -------------------------------------------------------------------------------- what the cloth rests on */

/** Leg spheres of the skeleton (centres in the figure frame, radii in metres). `extra` inflates them. */
function legSpheres(S, extra = 0) {
  const H = S.H;
  const out = [];
  // the legs as the cloth meets them: with their muscles (`leg` in body.js) and the build of the figure
  const k = (S.child ? 1.2 : 1) * (1 + ((S.limb || 1) - 1) * 0.8);
  const TH = [0.064, 0.065, 0.061, 0.052, 0.045], SH = [0.045, 0.047, 0.044, 0.034, 0.025];
  const at = (T, t) => {
    const u = t * (T.length - 1), i = Math.min(T.length - 2, Math.floor(u));
    return T[i] + (T[i + 1] - T[i]) * (u - i);
  };
  for (const side of [-1, 1]) {
    const l = S.legs[side];
    const seg = (a, b, T, n) => {
      for (let i = 0; i <= n; i++) {
        const t = i / n;
        out.push({ c: lerp3(a, b, t), r: (at(T, t) * k + extra) * H });
      }
    };
    seg(l.hip, l.knee, TH, 8);
    seg(l.knee, l.ankle, SH, 8);
  }
  return out;
}

/**
 * The support of the body for cloth: `at(y)` prepares a height (figure frame metres) and returns
 * `hit(ax, az, dx, dz)`: the distance from the axis point (ax, az) along the horizontal direction (dx, dz) to the
 * outside of the torso section and the leg spheres at that height (0 if none).
 */
export function bodySupport(S, o = {}) {
  const H = S.H;
  const legs = legSpheres(S, o.legExtra || 0);
  // the round of the shoulders as the body has it (a deltoid of 0.038 H about a point just under the joint, and
  // what is worn on it): a bigger ball here hangs every cloak and mantle in the air beside the shoulder
  const extraArms = o.shoulders ? [-1, 1].map((s) => ({ c: [S.pivot[0] + s * S.shW, H * 0.797, 0], r: H * (0.041 + (o.shoulderEase || 0)) })) : [];
  // whole arms under a cape or a cloak: `arms: [1]` (the left), `[-1, 1]` (both)
  // (the arms stand where the pose puts them; a cloth that is hung round the upright body and bent into the pose
  // afterwards needs them where they were before the bend: `unbend(point)`)
  const un = o.unbend || ((c) => c);
  for (const s of o.arms || []) {
    const A = S.arms[s];
    for (let i = 0; i <= 6; i++) extraArms.push({ c: un(lerp3(A.sh, A.el, i / 6)), r: H * mix(0.043, 0.036, i / 6) });
    for (let i = 1; i <= 6; i++) extraArms.push({ c: un(lerp3(A.el, A.wr, i / 6)), r: H * mix(0.036, 0.026, i / 6) });
  }
  // only the upper arm, as it is (a mantle over one shoulder lies on the shoulder and leaves the forearm bare):
  // the round of the deltoid, then the arm
  for (const s of o.upperArms || []) {
    const A = S.arms[s];
    for (let i = 0; i <= 6; i++) {
      const c = lerp3(A.sh, A.el, i / 6);
      if (i === 0) c[1] -= 0.008 * H;
      extraArms.push({ c: un(c), r: H * (mix(0.039, 0.037, i / 6) + (o.armEase || 0)) });
    }
  }
  // ... and the forearm with it, where it is folded back against the body under the cloth
  for (const s of o.foreArms || []) {
    const A = S.arms[s];
    for (let i = 1; i <= 6; i++) extraArms.push({ c: un(lerp3(A.el, A.wr, i / 6)), r: H * mix(0.035, 0.027, i / 6) });
    // (the point of the bent elbow)
    extraArms.push({ c: un(A.el), r: H * 0.043 });
  }
  const spheres = legs.concat(extraArms);
  const tEase = o.torsoEase || 0;
  return (y) => {
    const yy = y / H;
    let poly = null;
    if (yy > 0.465 && yy < 0.87) {
      poly = [];
      for (let j = 0; j < 20; j++) {
        const a = (j / 20) * TAU;
        const [x, z] = torsoShape(S.fem, a, yy, S.bld || S.brawn);
        const l = Math.hypot(x, z) || 1;
        poly.push([S.pivot[0] + (x + (x / l) * tEase) * H, (z + (z / l) * tEase) * H]);
      }
      // buttocks and breasts push the section out
      const bump = (bx, bz, r) => {
        for (let j = 0; j < 8; j++) {
          const a = (j / 8) * TAU;
          poly.push([S.pivot[0] + (bx + r * Math.sin(a)) * H, (bz + r * Math.cos(a)) * H]);
        }
      };
      if (yy > 0.47 && yy < 0.57) for (const s of [-1, 1]) bump(s * 0.046, -0.04, 0.045 * Math.sqrt(Math.max(0, 1 - ((yy - 0.515) / 0.055) ** 2)));
      if (S.fem && yy > 0.7 && yy < 0.77) for (const s of [-1, 1]) bump(s * 0.047, 0.035, 0.035 * Math.sqrt(Math.max(0, 1 - ((yy - 0.735) / 0.04) ** 2)));
    }
    const sl = [];
    for (const s of spheres) {
      const dy = y - s.c[1];
      if (Math.abs(dy) < s.r) sl.push([s.c[0], s.c[2], Math.sqrt(s.r * s.r - dy * dy)]);
    }
    const hull = poly ? hull2(poly) : null;
    return (ax, az, dx, dz) => {
      let best = 0;
      if (hull) {
        const local = hull.map((p) => [p[0] - ax, p[1] - az]);
        best = rayHull(local, [dx, dz]);
      }
      for (const [cx, cz, q] of sl) {
        const vx = cx - ax, vz = cz - az;
        const along = vx * dx + vz * dz;
        const p2 = vx * vx + vz * vz - along * along;
        if (p2 < q * q) {
          const e = along + Math.sqrt(q * q - p2);
          if (e > best) best = e;
        }
      }
      return best;
    };
  };
}

/** The axis the skirt hangs round: from the pelvis down to between the feet (a seated figure: the pelvis). */
export function hangAxis(S) {
  const top = [S.pivot[0], S.pivot[2]];
  const a = S.legs[-1].ankle, b = S.legs[1].ankle;
  const bot = S.sitting ? top : [(a[0] + b[0]) / 2, (a[2] + b[2]) / 2 - S.H * 0.01];
  return (y) => {
    const t = clamp(y / S.hipY, 0, 1);
    return [mix(bot[0], top[0], t), mix(bot[1], top[1], t)];
  };
}

/* ------------------------------------------------------------------------------------------- folds */

/**
 * Fold ridges round a skirt: `n` main folds (deep, starting at various heights below the top) and `gathers`
 * (shallow, from the top, gone by `gatherTo` below it). Heights in metres.
 * The carving of the folds: `vary` (0..1: how unequal their depths are; 0.3), `p` (the section of a fold: 1 a
 * soft wave, 0.6 a tube with a flat back and steep sides; 0.8), `lean` (0..1: how far the crest hangs over the
 * valley beside it, an undercut; 0.5), `swell` (how much deeper the folds get towards the hem; 0), `pipes`
 * (every n-th fold a deep tube from high up: cloth falling free from the hip or between the legs).
 */
export function makeFolds(seed, o) {
  const rnd = prng(seed);
  const F = [];
  const range = o.range || TAU;
  const a0 = o.from || 0;
  const n = o.n;
  const vary = o.vary === undefined ? 0.3 : o.vary;
  const lean = o.lean === undefined ? 0.5 : o.lean;
  for (let k = 0; k < n; k++) {
    const sp = range / n;
    const pipe = o.pipes && k % o.pipes === (o.pipes >> 1);
    const q = rnd();
    F.push({
      th: a0 + (k + 0.5 + (rnd() - 0.5) * 0.5) * sp,
      drift: (rnd() - 0.5) * (o.drift || 0.5),
      y0: o.yTop - (pipe ? o.startMin : o.startMin + rnd() * (o.startMax - o.startMin)),
      grow: o.grow,
      amp: o.amp * (pipe ? 1.45 : 1 - vary + 2 * vary * q * q * 1.5),
      w0: sp * (0.45 + 0.25 * rnd()) * (pipe ? 0.85 : 1),
      w1: sp * (0.62 + 0.3 * rnd()),
      p: o.p === undefined ? 0.8 : o.p,
      lean: lean * (rnd() < 0.5 ? -1 : 1) * (0.5 + 0.5 * rnd()),
      swell: o.swell || 0,
      sharp: (o.sharp === undefined ? 1 : o.sharp) * (0.2 + 0.8 * rnd()),
    });
  }
  // deep tubes where the cloth falls free (between the legs, beside the hips): the nearest fold moves there
  // (an entry may be `{ a, k, w }`: the angle, the depth and the width of that fold against the others, so that
  // a bundle of narrow flutes can be set between the legs)
  for (const e of o.pipeAt || []) {
    const a = typeof e === 'number' ? e : e.a;
    let best = null, bd = 9;
    for (const f of F) {
      const d = Math.abs(wrapA(f.th - a));
      if (d < bd && !f.pipe) bd = d, best = f;
    }
    if (best && bd < (range / n) * 1.6) {
      best.th += wrapA(a - best.th);
      best.pipe = true;
      best.amp = o.amp * (e.k || 1.5);
      best.y0 = o.yTop - o.startMin * (e.k && e.k < 1 ? 2.5 : 1);
      best.drift = 0;
      best.sharp = 0;
      if (e.w) best.w0 *= e.w, best.w1 *= e.w;
    }
  }
  for (let k = 0; k < (o.gathers || 0); k++) {
    const sp = range / o.gathers;
    F.push({ th: a0 + (k + 0.5 + (rnd() - 0.5) * 0.3) * sp, drift: 0, y0: o.yTop + 1, grow: 0.001, yEnd: o.yTop - o.gatherTo, amp: o.gatherAmp, w0: sp * 0.55, w1: sp * 0.7, p: 1, lean: 0, swell: 0 });
  }
  return F;
}

function wrapA(a) {
  a = (a + Math.PI) % TAU;
  if (a < 0) a += TAU;
  return a - Math.PI;
}

/**
 * Ridge height at angle `th`, height `y` (`t` 0 top .. 1 hem); `ref` = typical amplitude there; `lean` = how far
 * (radians) the point moves sideways, so that a crest overhangs the valley beside it.
 */
function foldAt(F, th, y, t, H) {
  let best = 0, ref = 0, lean = 0;
  for (const f of F) {
    let a = f.amp * smooth(f.y0, f.y0 - f.grow, y);
    if (f.swell) a *= 1 + f.swell * t;
    if (f.yEnd !== undefined) a *= smooth(f.yEnd, f.yEnd + (f.y0 - f.yEnd) * 0.5, y);
    if (a <= 0) continue;
    if (a > ref) ref = a;
    const c = f.th + (f.drift * (f.y0 - y)) / H;
    const d = Math.abs(wrapA(th - c));
    const w = f.w0 + (f.w1 - f.w0) * t;
    if (d < w) {
      let sh = 0.5 + 0.5 * Math.cos((Math.PI * d) / w);
      if (f.p && f.p !== 1) sh = Math.pow(sh, f.p);
      const b = a * sh;
      if (b > best) {
        best = b;
        lean = (f.lean || 0) * w * 0.32 * sh * Math.min(1, a / (0.012 * H));
      }
    }
  }
  return { best, ref, lean };
}

/* ---------------------------------------------------------------------------------------- ring drape */

/** The section of a carved fold from its crest (0) to the valley beside it (1): a tube with a rounded back. */
/** The section of a fold from its crest (x = 0) to its valley (1): round, or (`sharp` 1) a broken ridge. */
const foldProfile = (x, sharp = 0) => {
  // round: a tube with a narrow valley beside it; sharp: a narrow ridge that catches the light between broad
  // hollows that stay in shade, which is how carved drapery reads from a distance
  const round = Math.pow(Math.max(0, 1 - x * x), 0.75);
  return sharp ? round + (Math.pow(Math.max(0, 1 - x), 1.6) - round) * sharp : round;
};
/** The shade of that section: how much of it is hollow. */
const foldShade = (x, sharp = 0) => {
  const round = Math.pow(x, 2.2) * 0.75;
  return sharp ? round + (smooth(0.15, 0.9, x) * 0.92 - round) * sharp : round;
};
/** Where the columns of one fold stand between its valleys (-1 .. 1), and how far each leans with the crest. */
const FOLD_COLS = {
  6: [[-1, 0], [-0.8, 0.22], [-0.42, 0.5], [0, 0.55], [0.42, 0.5], [0.8, 0.22]],
  4: [[-1, 0], [-0.5, 0.45], [0, 0.5], [0.5, 0.45]],
};

/** A value from a row of the regular table at angle `th` (closed: all round; open: over `[a0, a1]`). */
function tableAt(row, th, open, a0, a1) {
  const n = row.length;
  if (open) {
    const u = clamp((th - a0) / (a1 - a0), 0, 1) * (n - 1);
    const j = Math.min(n - 2, Math.floor(u)), t = u - j;
    return row[j] + (row[j + 1] - row[j]) * t;
  }
  const u = ((((th % TAU) + TAU) % TAU) / TAU) * n;
  const j = Math.floor(u) % n, t = u - Math.floor(u);
  return row[j] + (row[(j + 1) % n] - row[j]) * t;
}

/**
 * Hang a skirt of rings from `yTop` down to `yBot` (metres) round `axis(y)` and draw it.
 * `o`: `U` points round, `V` rings, `range` `[a0, a1]` for an open sheet (radians from the front towards +x),
 * `ease`, `fall` (how fast the cloth comes back in below a bulge, per metre of drop), `hullK` (0..1: how much
 * it bridges hollows), `flare` (hem widening), `folds` (from `makeFolds`), `hemWave` (metres the hem lifts
 * between folds), `lift(th)` extra hem lift (where the feet come out), `support` (from `bodySupport`),
 * `under(th, y)` the radius of cloth already there (a mantle over a gown), `xform(p)` bend into the pose,
 * `cap` close the bottom, `flip`, `taut` (0..1: how much the folds flatten where the cloth lies on the body).
 *
 * `aligned` (4 or 6): carve the folds instead of sampling them: the columns of the grid follow the folds, that
 * many to a fold (valley, flanks, shoulders, crest), so every fold has a sharp valley and a rounded back whatever
 * its width, its crest can hang over the valley beside it (`lean` of `makeFolds`), and `U` is not used.
 * `twist` (radians per figure height of drop): the folds wind round the body instead of falling plumb, the
 * diagonal sweep of baroque drapery. `hem(th)`: the height of the lower edge at angle `th` (metres) when it is
 * not level (a mantle hanging lower on one side); `yBot` is then its lowest point; `top(th)` the same for the
 * upper edge (`yTop` its highest point). `blow` (`{ a, w, amount,
 * from }`): the hem blown out round angle `a` (half width `w` radians) by `amount` metres, from height `from`
 * down. `lining: true` draws the inside of an open sheet too (surfaces show from one side only).
 * Returns `{ rows, ys, ths, radius(th, y), axis }`; `radius` is the outside of the folds (their crests).
 */
export function ringDrape(g, Fi, S, o) {
  const H = S.H;
  const V = o.V;
  const open = !!o.range;
  const a0 = open ? o.range[0] : 0, a1 = open ? o.range[1] : TAU;
  const mains = (o.folds || []).filter((f) => f.yEnd === undefined && (!open || (f.th > a0 + 0.02 && f.th < a1 - 0.02))).sort((p, q) => p.th - q.th);
  const gathers = (o.folds || []).filter((f) => f.yEnd !== undefined);
  const aligned = o.aligned && mains.length >= 2 ? (FOLD_COLS[o.aligned] ? o.aligned : 6) : 0;
  const sp = o.spacing || 0.9;
  const twist = o.twist || 0;
  // the regular table of the cloth without folds, on level rings: where it rests, bridges and falls
  const nb = aligned ? (open ? Math.max(7, Math.round(((a1 - a0) / TAU) * 44) + 1) : 44) : open ? o.U + 1 : o.U;
  const tth = [];
  for (let j = 0; j < nb; j++) tth.push(open ? a0 + ((a1 - a0) * j) / (nb - 1) : (j / nb) * TAU);
  const ys = [];
  for (let i = 0; i <= V; i++) ys.push(mix(o.yTop, o.yBot, Math.pow(i / V, sp)));
  const baseT = [], supT = [];
  let prev = null;
  for (let i = 0; i <= V; i++) {
    const y = ys[i];
    const ax = o.axis(y);
    const hit = o.support(y);
    const base = new Array(nb), sup = new Array(nb);
    for (let j = 0; j < nb; j++) {
      const dx = Math.sin(tth[j]), dz = Math.cos(tth[j]);
      let q = hit(ax[0], ax[1], dx, dz);
      if (o.under) q = Math.max(q, o.under(tth[j], y));
      q = Math.max(q, (o.minR || 0.03) * H);
      sup[j] = q;
      let r = q + (i === 0 ? o.ease * 0.15 : o.ease);
      if (prev) r = Math.max(r, prev[j] - (o.fall || 0.25) * (ys[i - 1] - y));
      base[j] = r;
    }
    // a little smoothing round the ring: cloth does not follow every kink of the body
    for (let pass = 0; pass < 2; pass++) {
      const b0 = base.slice();
      for (let j = 0; j < nb; j++) {
        const jm = open ? Math.max(0, j - 1) : (j + nb - 1) % nb, jp = open ? Math.min(nb - 1, j + 1) : (j + 1) % nb;
        base[j] = Math.max(b0[j], 0.25 * b0[jm] + 0.5 * b0[j] + 0.25 * b0[jp]);
      }
    }
    if (o.hullK && !open) {
      const pts = base.map((r, j) => [r * Math.sin(tth[j]), r * Math.cos(tth[j])]);
      const h = hull2(pts);
      for (let j = 0; j < nb; j++) {
        const rh = rayHull(h, [Math.sin(tth[j]), Math.cos(tth[j])]);
        if (rh > base[j]) base[j] = mix(base[j], rh, o.hullK);
      }
    }
    prev = base.slice();
    baseT.push(base);
    supT.push(sup);
  }
  // the table at any height: between two of its rings
  const rowOf = (y) => {
    const u = Math.pow(clamp((o.yTop - y) / Math.max(1e-9, o.yTop - o.yBot), 0, 1), 1 / sp) * V;
    const i = Math.min(V - 1, Math.floor(u));
    return [i, u - i];
  };
  const at2 = (T, th, y) => {
    const [i, f] = rowOf(y);
    const p = tableAt(T[i], th, open, a0, a1);
    return f > 1e-6 ? p + (tableAt(T[i + 1], th, open, a0, a1) - p) * f : p;
  };
  const yBotAt = (th) => (o.hem ? Math.max(o.yBot, o.hem(th)) : o.yBot);
  const slant = !!(o.hem || o.top);
  // flare and wind act on the cloth near its own lower edge
  const spread = (r, th, y, yb) => {
    r *= 1 + (o.flare || 0) * smooth(yb + 0.14 * H, yb, y);
    if (o.blow) {
      const bl = o.blow;
      const d = Math.abs(wrapA(th - bl.a));
      if (d < bl.w) {
        const down = smooth(bl.from === undefined ? o.yTop : bl.from, yb, y);
        r += bl.amount * down * down * (0.5 + 0.5 * Math.cos((Math.PI * d) / bl.w));
      }
    }
    return r;
  };
  const tautK = o.taut === undefined ? 0.88 : o.taut;
  // the cloth is drawn smooth where it lies on a form that pushes out under it (a knee, a thigh, a hip: `prom`,
  // how far the body stands out there beyond what is beside it); where it merely rests on the body, or hangs
  // in a hollow, it keeps its folds
  const tautOf = (sup, r0, prom) => 1 - tautK * smooth(0.8, 0.985, (sup + o.ease) / r0) * (prom === undefined ? 1 : 0.3 + 0.7 * smooth(0.001 * H, 0.012 * H, prom));
  const PROM = 0.42;
  const rows = [], cav = [], refs = [];
  let ths0 = tth;
  const n = mains.length;
  const cols = aligned ? FOLD_COLS[aligned] : null;
  const gap = n ? (o.gap || 0.3) * ((a1 - a0) / n) : 0;
  const c = new Array(n), w = new Array(n), amp = new Array(n), vR = new Array(n);
  for (let i = 0; i <= V; i++) {
    const t = i / V, tp = Math.pow(t, sp);
    const yN = ys[i];
    const row = [], cr = [], ths = [];
    let ref = 0;
    // one vertex: the cloth at angle `th` with a fold `h` high there (`cv` its shade), on its own lower edge
    const put = (th, h, cv, lit) => {
      const yb = yBotAt(th);
      const y = slant ? mix(o.top ? Math.min(o.yTop, o.top(th)) : o.yTop, yb, tp) : yN;
      const ax = o.axis(y);
      const r0 = spread(slant ? at2(baseT, th, y) : tableAt(baseT[i], th, open, a0, a1), th, y, yb);
      const supAt = (a) => (slant ? at2(supT, a, y) : tableAt(supT[i], a, open, a0, a1));
      const s0 = supAt(th);
      const taut = tautOf(s0, r0, aligned ? s0 - 0.5 * (supAt(th - PROM) + supAt(th + PROM)) : undefined);
      const rf = ref * taut;
      let hh = h * taut;
      if (aligned && gathers.length) hh += foldAt(gathers, th, yN, t, H).best;
      // a valley is cut into the cloth, never through it into what the cloth lies on
      let r = Math.max(r0 * 0.6, r0 + hh - 0.55 * rf, s0 + 0.4 * o.ease);
      // the hem lifts between the folds and over the feet; faded in over the last rows so they never cross
      const hw = smooth(yb + 0.1 * H, yb, y);
      const rel = rf > 1e-6 ? clamp(hh / rf, 0, 1) : 1;
      const yy = y + hw * ((o.hemWave || 0) * (1 - rel) + (o.lift ? o.lift(th) : 0));
      if (!aligned && i === V) r *= 1 + 0.03 * (1 - rel);
      const p = [ax[0] + r * Math.sin(th), yy, ax[1] + r * Math.cos(th)];
      row.push(o.xform ? o.xform(p) : p);
      ths.push(th);
      cr.push(aligned ? clamp(cv * taut * (smooth(0, 0.014 * H, ref) * 0.75 + smooth(0.014 * H, 0.034 * H, ref) * 0.25) + (i === V ? 0.15 : 0), 0, 1.5) : rf > 1e-6 ? (1 - rel) * smooth(0, 0.014 * H, rf) * 0.95 + (i === V ? 0.15 : 0) : 0);
      void lit;
    };
    if (!aligned) {
      // sampled folds (the cheap levels): the columns are the table's
      const fs = o.folds ? tth.map((th) => foldAt(o.folds, th - (twist * (o.yTop - yN)) / H, yN, t, H)) : null;
      if (fs) for (const f of fs) if (f.ref > ref) ref = f.ref;
      for (let j = 0; j < nb; j++) put(tth[j], fs ? fs[j].best : 0, 0);
    } else {
      // carved folds: the columns follow the folds
      for (let k = 0; k < n; k++) {
        const f = mains[k];
        c[k] = f.th + (f.drift * Math.max(0, f.y0 - yN)) / H + (twist * (o.yTop - yN)) / H;
        w[k] = f.w0 + (f.w1 - f.w0) * t;
        amp[k] = f.amp * smooth(f.y0, f.y0 - f.grow, yN) * (1 + (f.swell || 0) * t);
        if (amp[k] > ref) ref = amp[k];
      }
      // keep the folds in order and apart
      if (open) c[0] = Math.max(c[0], a0 + gap * 0.6);
      for (let k = 1; k < n; k++) c[k] = Math.max(c[k], c[k - 1] + gap);
      const lim = open ? a1 - gap * 0.6 : c[0] + TAU - gap;
      if (c[n - 1] > lim) {
        const lo = open ? a0 + gap * 0.6 : c[0];
        const sc = (lim - lo) / Math.max(1e-6, c[n - 1] - lo);
        for (let k = 0; k < n; k++) c[k] = lo + (c[k] - lo) * sc;
      }
      const rMean = baseT[i][nb >> 1] || 0.08 * H;
      for (let k = 0; k < n; k++) {
        const kn = (k + 1) % n;
        const cn = k + 1 < n ? c[k + 1] : open ? a1 : c[0] + TAU;
        vR[k] = k + 1 < n || !open ? c[k] + (cn - c[k]) * (w[k] / (w[k] + w[kn])) : a1;
      }
      for (let k = 0; k < n; k++) {
        const vL = k > 0 ? vR[k - 1] : open ? a0 : vR[n - 1] - TAU;
        const f = mains[k];
        const hl = c[k] - vL, hr = vR[k] - c[k];
        const lean = (f.lean || 0) * Math.min(hl, hr) * Math.min(1, amp[k] / (0.016 * H));
        // a deep narrow valley is dark even in full light: its floor is in its own shadow
        const kp = (k + n - 1) % n;
        const deepV = clamp(Math.max(amp[k] / Math.max(1e-6, hl * rMean), amp[kp] / Math.max(1e-6, hl * rMean)) - 0.35, 0, 0.5);
        for (const [fr, ln] of cols) {
          const x = Math.abs(fr);
          // the side the crest leans over is in its shadow
          const shade = lean * fr > 0 ? 0.35 * x : 0;
          put(c[k] + fr * (fr < 0 ? hl : hr) + lean * ln, amp[k] * foldProfile(x, f.sharp || 0), x >= 1 ? 1 + deepV : foldShade(x, f.sharp || 0) * (1 + 0.6 * deepV) + shade);
        }
      }
      if (open) put(a1, 0, 1);
    }
    if (i === 0) ths0 = ths;
    rows.push(row);
    cav.push(cr);
    refs.push(ref);
  }
  grid(g, Fi, rows, { closed: !open, cav, flip: o.flip === undefined ? true : !o.flip });
  // the inside of an open sheet (a cloak seen from the front, a flying end): the same folds from behind, in shade
  if (open && o.lining) grid(g, Fi, rows, { closed: false, cav: cav.map((cr) => cr.map((c) => Math.min(1, 0.55 + 0.4 * (1 - Math.min(1, c))))), flip: !(o.flip === undefined ? true : !o.flip) });
  if (o.cap) capRing(g, Fi, rows[rows.length - 1], [0, -1, 0], 0.8);
  const radius = (th, y) => {
    // the outside of the cloth at (th, y): the table, its flare, and the crests of the folds there
    if (y > (o.top ? Math.min(o.yTop, o.top(th)) : o.yTop)) return 0;
    const yb = yBotAt(th);
    if (y < yb) return 0;
    const r0 = spread(at2(baseT, th, y), th, y, yb);
    const [i, f] = rowOf(slant ? mix(o.yTop, o.yBot, clamp((o.yTop - y) / Math.max(1e-9, o.yTop - yb), 0, 1)) : y);
    return r0 + 0.45 * mix(refs[i], refs[i + 1], f) * tautOf(at2(supT, th, y), r0);
  };
  return { rows, ys, ths: ths0, radius, axis: o.axis };
}

/** Bend a skirt point into the pose: the upper part follows the torso, the hanging part stays plumb. */
export function skirtXform(S) {
  const H = S.H;
  return (p) => {
    const w = smooth(H * 0.5, H * 0.63, p[1]);
    if (w <= 0) return p;
    return lerp3(p, S.spine(p), w);
  };
}

/* ------------------------------------------------------------------------------------- the garments */

/** Where the feet come out from under a long hem: angles round the axis and the lift there. */
function footLift(S, axis, amount) {
  const H = S.H;
  const dirs = [-1, 1].map((s) => {
    const l = S.legs[s];
    const toe = madd([l.ankle[0], 0, l.ankle[2]], l.fwd, H * 0.09);
    const a = axis(H * 0.02);
    return Math.atan2(toe[0] - a[0], toe[2] - a[1]);
  });
  return (th) => {
    let v = 0;
    for (const d of dirs) v = Math.max(v, Math.exp(-((wrapA(th - d) / 0.32) ** 2)));
    return v * amount * H;
  };
}

/**
 * A skirt: `kind` 'long' (a chiton to the feet, high-waisted for a woman), 'short' (a tunic to the knees),
 * 'coat' (the skirts of a coat, open at the front). Returns the drape (for a mantle laid over it) and the top.
 */
export function skirt(g, Fi, S, R, kind, o = {}) {
  const H = S.H;
  const axis = hangAxis(S);
  const long = kind === 'long';
  const coat = kind === 'coat';
  const yTop = H * (o.waist || (long ? (S.fem ? 0.69 : 0.62) : 0.6));
  const yBot = coat ? H * (o.coatLen || 0.2) : H * (o.hem === undefined ? (long ? 0.008 : 0.27) : o.hem);
  const U = coat ? Math.max(8, Math.round(R.k(R.skirtU) * 0.75)) : R.k(R.skirtU);
  const V = Math.max(2, R.k(R.skirtV) - (long ? 0 : Math.round(R.skirtV * 0.35)));
  const seed = o.seed || 1;
  const deep = (long ? 0.027 : coat ? 0.01 : 0.015) * (o.deep || 1);
  // how much the cloth clings to the legs instead of hanging as a bell from the hips (a wet, baroque drapery)
  const cling = long && R.r >= 1 ? clamp(o.cling || 0, 0, 1) : 0;
  // the fall between the legs, seen from the hanging axis
  const kn = lerp3(S.legs[-1].knee, S.legs[1].knee, 0.5), ak = axis(kn[1]);
  const between = Math.atan2(kn[0] - ak[0], kn[2] - ak[1] + 0.06 * H);
  let folds = null;
  if (R.r >= 1) {
    const n = o.folds || (R.r >= 3 ? (long ? 14 : 11) : R.r === 2 ? (long ? 10 : 8) : 6);
    // between the legs the cloth falls free in a bundle of narrow flutes; a single broad fold or a single valley
    // there splits the gown into two trouser legs
    const flutes = R.r >= 3 ? [{ a: between - 0.2, k: 1.25, w: 0.55 }, { a: between + 0.01, k: 0.85, w: 0.5 }, { a: between + 0.21, k: 1.4, w: 0.55 }] : [{ a: between - 0.13, k: 1.2, w: 0.6 }, { a: between + 0.13, k: 1.35, w: 0.6 }];
    folds = makeFolds(seed, {
      n,
      yTop,
      startMin: 0.03 * H,
      startMax: (long ? 0.28 : 0.12) * H,
      grow: 0.1 * H,
      amp: deep * H * (R.r === 1 ? 0.6 : 1),
      drift: 0.35,
      vary: coat ? 0.3 : 0.5,
      p: 1,
      lean: R.r >= 2 && !coat ? (o.lean === undefined ? 0.75 : o.lean) : 0,
      swell: long ? 0.45 : 0.2,
      pipeAt: long && R.r >= 2 ? [...flutes, between + 1.75, between - 1.75, { a: between + Math.PI, k: 1.2 }] : null,
      gathers: R.r >= 2 && !coat ? Math.round(n * 1.4) : 0,
      gatherAmp: 0.0045 * H,
      gatherTo: 0.12 * H,
      range: coat ? TAU - 2 * (o.open === undefined ? 0.3 : o.open) : TAU,
      from: coat ? (o.open === undefined ? 0.3 : o.open) : 0,
    });
  }
  // a frock coat hangs straight from the hips, open at the front and split at the back (the vent from the waist
  // seam), so it never bridges between the legs like a skirt; a fur coat (Krylov) and a seated figure have no vent
  const vent = coat && !o.fur && !S.sitting && o.vent !== false && yBot < 0.5 * H;
  const gapF = o.open === undefined ? 0.27 : o.open;
  const ranges = coat ? (vent ? [[gapF, Math.PI - 0.035], [Math.PI + 0.035, TAU - gapF]] : [[gapF, TAU - gapF]]) : [null];
  const support = bodySupport(S, { legExtra: o.trousers || 0, torsoEase: 0.004 });
  let dr = null;
  for (const range of ranges) {
    const d = ringDrape(g, Fi, S, {
      U: range && vent ? Math.max(6, Math.round(U / 2)) : U,
      V,
      yTop,
      yBot,
      range,
      ease: (coat ? 0.012 : long ? 0.008 - 0.004 * cling : 0.006) * H,
      // a long gown hangs as one skirt: it bridges between the legs completely and falls almost plumb from the
      // hips and from the advanced knee (a cloth that comes back in round the shins reads as trousers)
      fall: long ? 0.06 + 0.1 * cling : coat ? 0.12 : 0.3,
      hullK: long ? 1 - 0.8 * cling : 0.6,
      flare: o.flare !== undefined ? o.flare : long ? 0.11 + 0.05 * cling : coat ? 0.02 : 0.08,
      taut: long ? 0.5 + 0.4 * cling : undefined,
      folds,
      hemWave: long ? 0.02 * H : 0.008 * H,
      lift: long ? footLift(S, axis, 0.022) : null,
      support,
      axis,
      xform: skirtXform(S),
      cap: long,
      spacing: long ? 0.85 : 1,
      aligned: R.r >= 3 ? 6 : R.r === 2 ? 4 : 0,
      blow: o.blow ? { a: o.blow.a === undefined ? -1.9 : o.blow.a, w: o.blow.w || 1.1, amount: (o.blow.amount === undefined ? 0.06 : o.blow.amount) * H, from: (o.blow.from || 0.4) * H } : null,
    });
    if (!dr) dr = d;
    if (R.r >= 2) {
      // a rolled hem (thickness), on the open edges of a coat too
      const hemRow = d.rows[d.rows.length - 1];
      const ring = coat ? hemRow : hemRow.concat([hemRow[0]]);
      const rr = H * (o.fur ? 0.011 : coat ? 0.005 : 0.0045);
      tube(g, Fi, ring, ring.map((_, i) => [i, rr * (o.fur ? (i % 2 ? 1.2 : 0.85) : 1), rr * (o.fur ? (i % 2 ? 1.15 : 0.9) : 0.8)]), { seg: 4, ref: [0, 1, 0], cav: () => 0.3 });
      if (coat) {
        for (const j of [0, d.rows[0].length - 1]) {
          const edge = d.rows.map((r) => r[j]);
          // the front edges: a broad band of fur (wide across, flat against the coat), or a plain facing
          tube(g, Fi, edge, edge.map((_, i) => [i, rr * (o.fur ? (i % 2 ? 2.3 : 2.0) : 1.1), rr * (o.fur ? 0.9 : 0.9), 0, null, o.fur && R.r >= 3 ? { n: 5, a: 0.2, ph: i * 0.7 } : null]), { seg: o.fur ? 7 : 5, ref: [0, 0, 1], cav: () => 0.25 });
        }
      }
    }
  }
  return { ...dr, yTop, yBot };
}

/** The girdle under the breasts (or a belt at the waist): a band round the bodice. */
export function girdle(g, Fi, S, R, y, o = {}) {
  const H = S.H;
  if (R.r < 2) return;
  const n = R.k(R.r >= 3 ? 22 : 14);
  const pts = [];
  for (let j = 0; j <= n; j++) {
    const a = (j / n) * TAU;
    const [x, z] = torsoShape(S.fem, a, y / H, S.bld || S.brawn);
    const l = Math.hypot(x, z) || 1;
    const e = (o.ease || 0.012) * H;
    pts.push(S.spine([S.pivot[0] + x * H + (x / l) * e, y, z * H + (z / l) * e]));
  }
  const r = H * (o.r || 0.006);
  tube(g, Fi, pts, pts.map((_, i) => [i, r * 1.4, r]), { seg: 5, ref: [0, 1, 0], cav: () => 0.2 });
  if (o.knot) {
    // a knot in front
    const k = pts[0];
    blob(g, Fi, madd(k, [0, 0, 1], H * 0.004), [H * 0.012, H * 0.009, H * 0.007], { seg: 6, rings: 3 });
  }
}

/**
 * The cloth of the bodice for `torso({ cloth })`: ease, a neckline, folds from the shoulders gathered towards
 * the girdle. Returns `(a, yRel) => [offset, cavity]` in figure heights.
 */
export function bodiceCloth(S, R, o = {}) {
  const yG = o.girdle || 0.69;
  const coat = !!o.coat;
  const ease = coat ? 0.009 : 0.0045;
  const n = R.r >= 3 ? 11 : 7;
  const rnd = prng(o.seed || 7);
  // the folds run from the shoulders towards the middle of the girdle, where the cloth is gathered: `flow`
  // carries an angle at the shoulders down to where its fold is at height `y`. The torso draws its columns along
  // the same lines (and closer together in front), so that every fold is carved by columns of its own
  const yN = 0.815;
  const tOf = (y) => clamp((yN - y) / Math.max(0.01, yN - yG), 0, 1);
  const flow = (aw, y) => aw - 0.3 * tOf(y) * Math.sin(aw);
  const front = (u) => u - 0.45 * Math.sin(u);
  const ridges = [];
  for (let k = 0; k < n; k++) {
    const u = ((k + 0.5 + (rnd() - 0.5) * 0.5) / n) * TAU;
    ridges.push({ a: wrapA(front(u)), w: (TAU / n) * (1 - 0.45 * Math.cos(u)) * (0.4 + 0.25 * rnd()), amp: (o.deep || 1) * 0.0105 * (0.5 + 0.9 * rnd()) });
  }
  // the neckline: round under the throat, or (`bare` -1 | 1: a chiton slipped off that shoulder) slanting from the
  // other shoulder across the chest to under the bare breast and round the flank
  const bs = coat ? 0 : o.bare || 0;
  const neckOf = (aw) => (coat ? 0.86 : bs ? mix(0.828, 0.7, smooth(0.25, 2.3, Math.abs(wrapA(aw + bs * 1.5)))) : mix(S.fem ? 0.79 : 0.808, 0.828, smooth(0.35, 1.4, Math.abs(aw))));
  const fn = (a, y) => {
    const aw = wrapA(a);
    const neck = neckOf(aw);
    const on = smooth(neck + 0.004, neck - 0.004, y);
    if (on <= 0) return [0, 0];
    let d = 0, cv = 0;
    if (!coat && R.r >= 2) {
      const t = clamp((neck - y) / Math.max(0.01, neck - yG), 0, 1);
      const tf = tOf(y);
      for (const r of ridges) {
        const dd = Math.abs(wrapA(aw - flow(r.a, y)));
        const w = r.w * (1 - 0.3 * tf * Math.cos(r.a));
        if (dd < w) {
          // a ridge between hollows, rising as the cloth leaves the shoulders
          const b = r.amp * Math.pow(1 - dd / w, 1.3) * smooth(0, 0.35, t) * (1 - 0.35 * smooth(0.8, 1, t));
          if (b > d) d = b;
        }
      }
      // drawn tight over the breasts: no folds on them
      if (S.fem) d *= 1 - 0.8 * Math.exp(-(((Math.abs(aw) - 0.48) / 0.24) ** 2) - ((y - 0.735) / 0.03) ** 2);
      if (y < yG + 0.035 && y > yG - 0.004) d += 0.0025 * (0.5 + 0.5 * Math.sin(aw * 16));
      // under the girdle the bodice is inside the skirt: its folds end there (they would tear through the skirt)
      d *= smooth(yG - 0.022, yG - 0.004, y);
      // and they die out towards the shoulders, where the sleeve grows out of the bodice in one smooth seam
      d *= 1 - smooth(0.7, 1.1, Math.abs(aw)) * smooth(0.735, 0.775, y);
      cv = clamp(1 - d / 0.005, 0, 1) * 0.75 * smooth(0, 0.3, t);
    }
    // inside the skirt the bodice keeps clear of it (the skirt hangs from the hips, the bodice bends with the spine)
    return [(ease + d - 0.0015) * on - (coat ? 0 : 0.008 * smooth(yG - 0.005, yG - 0.022, y)), cv * on];
  };
  fn.neck = neckOf;
  // column `u` (evenly spaced round the body) at height `y` is drawn at this angle
  if (!coat && R.r >= 2) fn.flow = (u, y) => {
    const a0 = front(u);
    return a0 - 0.3 * tOf(y) * Math.sin(a0);
  };
  return fn;
}

/* --------------------------------------------------------------------------------------- the mantle */

/**
 * The ways a mantle is worn: `path` of its rolled upper edge for the left shoulder ([angle (rad), height (H)];
 * mirrored for the right), `s0` where the hanging apron begins along it, `hem` and `slant` of its lower edge,
 * `rise` of the hem towards its end, `vol` the fullness, `casc` where the bunched end falls ([angle, top]).
 */
export const WRAPS = Object.freeze({
  /** A himation: over one shoulder, across the chest to the other hip, an apron of swags to the knees. */
  diagonal: { path: [[2.9, 0.745], [1.66, 0.832], [1.05, 0.79], [0.42, 0.718], [-0.3, 0.648], [-0.95, 0.585], [-1.6, 0.548], [-2.35, 0.558]], s0: 0.27, hem: 0.34, slant: 0.12, rise: 0.12, vol: 1, casc: [2.35, 0.79] },
  /** A toga: the same way round, down to the ankles, fuller. */
  toga: { kind: 'skirt', path: [[2.9, 0.745], [1.66, 0.832], [1.05, 0.79], [0.42, 0.71], [-0.3, 0.63], [-0.95, 0.57], [-1.6, 0.54], [-2.35, 0.555]], s0: 0.27, hem: 0.075, slant: 0.07, rise: 0.2, vol: 1.2, casc: [2.35, 0.79], twist: -1.6, shoulders: true },
  /** Slipped to the hips: a thick roll round them, the cloth hanging to the knees, its end bunched at one side. */
  hips: { kind: 'skirt', path: [[2.75, 0.6], [1.9, 0.578], [1.1, 0.55], [0.3, 0.525], [-0.5, 0.522], [-1.3, 0.545], [-2.1, 0.572], [-2.95, 0.592]], s0: 0, hem: 0.2, slant: 0.1, rise: 0.04, vol: 1.15, casc: [2.25, 0.6], twist: 2.6 },
  /**
   * A baroque swag: slung from the forearm on the `over` side down across the hips and round the back, the
   * folds sweeping with it, the hem lowest and flying on that side (the allegories of the Summer Garden).
   */
  swag: { kind: 'skirt', path: [[2.7, 0.625], [1.75, 0.64], [1.05, 0.622], [0.4, 0.585], [-0.4, 0.548], [-1.2, 0.538], [-2.0, 0.562], [-2.9, 0.6]], s0: 0, hem: 0.2, slant: 0.16, rise: 0.04, vol: 1.2, casc: [2.2, 0.63], twist: 2.3, low: 1.0, cling: 0.45, folds: 12 },
});

function sashPath(sO, wrap) {
  return wrap.path.map(([a, y]) => [a * sO, y]);
}

function pathAt(P, s) {
  const u = clamp(s, 0, 1) * (P.length - 1);
  const i = Math.min(P.length - 2, Math.floor(u)), t = u - i;
  return [mix(P[i][0], P[i + 1][0], t), mix(P[i][1], P[i + 1][1], t)];
}

/**
 * The radius of what the figure already wears at (angle, height) from the hanging axis: the bodice above the
 * top of the skirt, the skirt below it. Shoulders (deltoids) included.
 */
export function outerAt(S, sk, o = {}) {
  const H = S.H;
  const sup = bodySupport(S, { shoulders: true, torsoEase: o.torsoEase || 0.006, legExtra: o.legExtra || 0, shoulderEase: o.legExtra ? 0.008 : 0 });
  const cache = new Map();
  return (a, y) => {
    let r = 0;
    if (sk && y <= sk.yTop && y >= sk.yBot) r = sk.radius(a, y);
    // below the hem of a coat the cloth over it comes in to the legs gradually (a step there tears its folds)
    else if (sk && o.legExtra && y < sk.yBot) r = sk.radius(a, sk.yBot) - (sk.yBot - y) * 0.55;
    const key = Math.round(y / (H * 0.004));
    let hit = cache.get(key);
    if (!hit) {
      hit = sup(key * H * 0.004);
      cache.set(key, hit);
    }
    const ax = sk ? sk.axis(y) : [S.pivot[0], 0];
    return Math.max(r, hit(ax[0], ax[1], Math.sin(a), Math.cos(a)));
  };
}

/**
 * The rolled edge of a mantle laid round the body: a bunch of three pleats twisted like a rope, lying flat on
 * what it crosses. `path`: [[angle (rad, from the front towards the figure's left), height (figure heights)]],
 * `outer(a, y)` the radius of what is worn under it, `axisAt(y)` the hanging axis, `vol` its bulk (1),
 * `thinStart` thins the first fifth (the end that goes on down the back).
 */
export function clothRoll(g, Fi, S, R, o) {
  const H = S.H;
  const P = o.path, outer = o.outer, axisAt = o.axisAt, vol = o.vol || 1;
  const place = (a, y, off) => {
    const ax = axisAt(y);
    const r = outer(a, y) + off;
    const p = [ax[0] + r * Math.sin(a), y, ax[1] + r * Math.cos(a)];
    return lerp3(p, S.spine(p), smooth(H * 0.5, H * 0.63, y));
  };
  const nP = o.n || (R.r >= 3 ? 30 : R.r === 2 ? 18 : 8);
  const sash = [], flat = [];
  for (let k = 0; k <= nP; k++) {
    const [a, y] = pathAt(P, -0.02 + (1.04 * k) / nP);
    sash.push(place(a, y * H, H * 0.009 * vol));
    // the way out of the body there: level round the waist, tilting up where the body closes in above (the
    // top of a shoulder), so that the bunch of pleats lies flat on it and does not stand on edge
    const d = H * 0.012;
    const slope = clamp((outer(a, y * H - d) - outer(a, y * H + d)) / (2 * d), 0, 2.5);
    const l = Math.hypot(1, slope);
    flat.push([Math.sin(a) / l, slope / l, Math.cos(a) / l]);
  }
  // cloth takes a corner of its path in a curve (over the shoulder above all)
  for (let pass = 0; pass < (R.r >= 2 ? 2 : 0); pass++) {
    const q = sash.map((p) => p.slice()), f = flat.map((p) => p.slice());
    for (let k = 1; k < nP; k++) {
      for (let c = 0; c < 3; c++) {
        sash[k][c] = 0.25 * q[k - 1][c] + 0.5 * q[k][c] + 0.25 * q[k + 1][c];
        flat[k][c] = 0.25 * f[k - 1][c] + 0.5 * f[k][c] + 0.25 * f[k + 1][c];
      }
    }
  }
  for (let k = 0; k <= nP; k++) flat[k] = norm(flat[k], [0, 1, 0]);
  // a bunch of pleats lying flat on the body (a round roll reads as a sausage); where it starts behind the
  // shoulder it thins out into the end that hangs down the back
  const thin = (i) => (o.thinStart ? mix(0.5, 1, smooth(0, 0.22, i / nP)) : 1) * mix(1, o.thinEnd === undefined ? 0.75 : o.thinEnd, smooth(0.85, 1, i / nP));
  // three pleats twisted together like a rope: the ring needs four points to a pleat to carve them
  const tw = R.r >= 3 ? 0.42 : 0.6;
  const wide = o.wide || 1;
  tube(g, Fi, sash, sash.map((_, i) => [i, H * 0.0235 * vol * wide * thin(i), H * 0.014 * vol * thin(i), 0, null, R.r >= 2 ? { n: 3, a: R.r >= 3 ? 0.3 : 0.22, ph: i * tw } : null]), {
    seg: R.r >= 3 ? 12 : R.r === 2 ? 9 : 4,
    refAt: (u) => flat[Math.round(clamp(u, 0, nP))],
    startCap: true,
    endCap: true,
    capRings: 1,
    cav: (u, a) => 0.15 + 0.3 * smooth(0.3, 1, -Math.cos(a)) + (R.r >= 2 ? 0.85 * Math.pow(Math.max(0, -Math.cos(3 * a + u * tw)), 1.5) : 0),
  });
  return sash;
}

/**
 * The mantle: `o.wrap` 'diagonal' (a himation over shoulder `over` 'L' | 'R', across the chest to the other
 * hip, an apron of swags hanging from it to a slanting hem) | 'toga' | 'hips' (a roll round the hips, the end
 * bunched on side `over`), or a record like those of WRAPS. `hem` (height of the lower edge, H), `vol` (the
 * fullness: stand-off, depth of the swags, thickness of the roll), `fly` (0..1: the end of the apron blown out
 * sideways), `folds` (number of swags), `pull` (0..1.6: the swags of the apron run down from the shoulder to the far
 * hip instead of sagging evenly), `cascade` (false = none), `cascadeTo`. `sk` = the skirt it lies over
 * (from `skirt`), or null over bare legs.
 */
export function mantle(g, Fi, S, R, sk, o = {}) {
  const H = S.H;
  if (R.r < 1) return;
  const sO = o.over === 'R' ? -1 : 1;
  const W = typeof o.wrap === 'object' && o.wrap ? { ...WRAPS.diagonal, ...o.wrap } : WRAPS[o.wrap] || WRAPS.diagonal;
  const vol = (o.vol || 1) * W.vol;
  const P = sashPath(sO, W);
  // (over a coat: the coat's skirt, the trousers below it and the padded chest are what it lies on)
  const outer = outerAt(S, sk, o.overCoat ? { legExtra: 0.014, torsoEase: 0.016 } : {});
  const axisAt = (y) => (sk ? sk.axis(y) : [S.pivot[0], 0]);
  const place = (a, y, off) => {
    const ax = axisAt(y);
    const r = outer(a, y) + off;
    const p = [ax[0] + r * Math.sin(a), y, ax[1] + r * Math.cos(a)];
    return lerp3(p, S.spine(p), smooth(H * 0.5, H * 0.63, y));
  };
  // the rolled upper edge: a thick twisted roll
  const rollOf = () => clothRoll(g, Fi, S, R, { path: P, outer, axisAt, vol, thinStart: W.path[0][1] > 0.7 });
  if (W.kind === 'skirt') {
    // slipped to the hips: the cloth hangs from the roll as a wrapped skirt, its folds winding round the body
    // towards the side where it is gathered, its hem lower in front of the far leg
    const top = (th) => {
      // the roll's height at this angle
      const q = wrapA(th * sO);
      for (let k = 0; k + 1 < W.path.length; k++) {
        const p0 = W.path[k], p1 = W.path[k + 1];
        if (q <= p0[0] && q >= p1[0]) return H * mix(p0[1], p1[1], (p0[0] - q) / Math.max(1e-6, p0[0] - p1[0]));
      }
      // behind, between the two ends of the roll
      const pa = W.path[0], pb = W.path[W.path.length - 1];
      const u = q > pa[0] ? (q - pa[0]) / Math.max(1e-6, pb[0] + TAU - pa[0]) : (q + TAU - pa[0]) / Math.max(1e-6, pb[0] + TAU - pa[0]);
      return H * mix(pa[1], pb[1], clamp(u, 0, 1));
    };
    const hemLo = (o.hem !== undefined ? o.hem : W.hem) * H;
    const aLow = W.low !== undefined ? sO * W.low : -sO * 0.55;
    const nf = o.folds || (R.r >= 3 ? W.folds || 10 : R.r === 2 ? 8 : 5);
    const yTop = H * Math.max(...W.path.map((q) => q[1]));
    // how closely the cloth is drawn round the legs (0 a loose bell, 1 wound tight: the thighs show through)
    const cling = clamp(o.cling !== undefined ? o.cling : W.cling || 0, 0, 1);
    const folds = makeFolds(o.seed || 11, { n: nf, yTop, startMin: 0.0 * H, startMax: 0.06 * H, grow: 0.06 * H, amp: 0.025 * H * vol * (o.deep || 1) * (R.r === 1 ? 0.5 : 1), drift: 0.5, vary: 0.6, lean: R.r >= 2 ? 0.8 : 0, swell: 0.6 });
    // (`off`: over bare legs the cloth stands off the flesh, for the muscles of a bent thigh swell past the round support)
    const sup = bodySupport(S, { torsoEase: 0.006, shoulders: !!W.shoulders, legExtra: sk || !W.off ? 0 : S.fem ? 0.007 : 0.012 });
    const tall = yTop - hemLo > 0.45 * H;
    const dr = ringDrape(g, Fi, S, {
      U: R.r >= 1 ? 14 : 8,
      V: Math.round((R.r >= 3 ? 11 : R.r === 2 ? 7 : 3) * (tall ? 1.5 : 1)),
      yTop,
      yBot: hemLo,
      top,
      hem: (th) => hemLo + W.slant * H * (0.5 - 0.5 * Math.cos(wrapA(th - aLow))),
      ease: mix(0.012, 0.0055, cling) * H * vol,
      fall: 0.1,
      hullK: (tall ? 0.85 : 0.55) * (1 - 0.65 * cling),
      flare: mix(0.1, 0.035, cling),
      folds,
      aligned: R.r >= 3 ? 6 : R.r === 2 ? 4 : 0,
      twist: sO * (o.twist === undefined ? W.twist || 0 : o.twist),
      hemWave: 0.014 * H,
      taut: (sk ? 0.3 : 0.6) + 0.3 * cling,
      blow: o.fly ? { a: sO * 1.9, w: 1.25, amount: o.fly * 0.1 * H, from: yTop } : null,
      support: (y) => {
        const hit = sup(y);
        return (ax, az, dx, dz) => Math.max(hit(ax, az, dx, dz), sk && y <= sk.yTop && y >= sk.yBot ? sk.radius(Math.atan2(dx, dz), y) : 0);
      },
      axis: axisAt,
      xform: skirtXform(S),
      spacing: 0.95,
    });
    if (R.r >= 2) {
      const hem = dr.rows[dr.rows.length - 1];
      const ring = hem.concat([hem[0]]);
      tube(g, Fi, ring, ring.map((_, i) => [i, H * 0.006, H * 0.005]), { seg: 4, ref: [0, 1, 0], cav: () => 0.35 });
    }
    rollOf();
    if (o.cascade !== false && R.r >= 2) cascade(g, Fi, S, R, outer, axisAt, { a: sO * W.casc[0], yTop: W.casc[1] * H, yEnd: (o.cascadeTo || Math.min(0.3, W.casc[1] - 0.3)) * H, seed: o.seed, vol });
    return;
  }
  // the apron: from the sash down to a slanting hem
  const s0 = W.s0, s1 = 1;
  const hemLo = o.hem !== undefined ? o.hem : W.hem, hemHi = hemLo + W.slant;
  const carve = R.r >= 2;
  const nS = R.r >= 3 ? 30 : R.r === 2 ? 18 : 8;
  const rnd = prng(o.seed || 11);
  const swags = [];
  const nF = o.folds || (R.r >= 3 ? 5 : R.r === 2 ? 4 : 2);
  for (let k = 0; k < nF; k++) swags.push({ t: (k + 0.6 + (rnd() - 0.5) * 0.35) / (nF + 0.2), sag: 0.1 + 0.16 * rnd(), w: (0.5 + 0.3 * rnd()) / nF, amp: (0.009 + 0.018 * rnd()) * H * vol * (R.r === 1 ? 0.7 : 1), droop: 0.35 + 0.5 * rnd(), fa: 0.22 * rnd(), fb: 1 - 0.3 * rnd() });
  const fly = o.fly || 0;
  // folds pulled from the shoulder run down towards the far hip instead of sagging evenly
  const pull = o.pull || 0;
  // the rows: sampled evenly at the cheap level; carved, they follow the swags (valley, back, crest, underside)
  const per = R.r >= 3 ? [[-1, 0], [-0.5, 0.3], [0, 0.5], [0.5, 0.45]] : [[-1, 0], [0, 0.45], [0.55, 0.4]];
  const nT = carve ? nF * per.length + 2 : 4;
  const tc = new Array(nF);
  const rows = [], cav = [];
  for (let i = 0; i <= nT; i++) rows.push([]), cav.push([]);
  for (let j = 0; j <= nS; j++) {
    const s = s0 + ((s1 - s0) * j) / nS;
    const [a, ys] = pathAt(P, s);
    const sj = (s - s0) / (s1 - s0);
    // the hem dips in the middle of the front and rises to the knot at the hip
    const yh = H * (mix(hemHi, hemLo, Math.min(1, sj * 1.4)) - 0.05 * Math.sin(Math.PI * Math.min(1, sj * 1.2)) + W.rise * smooth(0.75, 1, sj));
    const yEnd = Math.min(yh, ys * H - 0.05 * H);
    const fade = smooth(0, 0.12, sj) * smooth(1, 0.82, sj);
    let ref = 0;
    for (let k = 0; k < nF; k++) {
      const f = swags[k];
      tc[k] = Math.max(0, f.t + f.sag * Math.sin(Math.PI * sj) * (1 - f.t * 0.5) + pull * 0.5 * (sj - 0.35) * (1 - f.t));
      if (f.amp > ref) ref = f.amp;
    }
    ref *= fade;
    // where each row of this column is: [t, height of the fold, cavity]
    const col = [];
    if (carve) {
      for (let k = 1; k < nF; k++) tc[k] = Math.max(tc[k], tc[k - 1] + 0.08);
      if (tc[nF - 1] > 0.9) for (let k = 0; k < nF; k++) tc[k] *= 0.9 / tc[nF - 1];
      col.push([0, 0.5 * ref, 0]);
      for (let k = 0; k < nF; k++) {
        const f = swags[k];
        const up = k > 0 ? (tc[k] - tc[k - 1]) * 0.5 : tc[k] * 0.55;
        const dn = k + 1 < nF ? (tc[k + 1] - tc[k]) * 0.5 : (1 - tc[k]) * 0.45;
        const amp = f.amp * fade * smooth(0, 0.15, tc[k]) * (0.25 + 0.75 * smooth(f.fa - 0.1, f.fa + 0.12, sj) * smooth(f.fb + 0.1, f.fb - 0.12, sj));
        for (const [fr, ln] of per) {
          const x = Math.abs(fr);
          const t = tc[k] + fr * (fr < 0 ? up : dn) + f.droop * fade * ln * dn;
          col.push([t, amp * foldProfile(x), x >= 1 ? 1 : (fr > 0 ? 0.55 : 0.12) * x]);
        }
      }
      const tl = tc[nF - 1] + (1 - tc[nF - 1]) * 0.45;
      col.push([tl, 0, 0.9]);
      col.push([1, 0.4 * ref, 0.1]);
    } else {
      for (let i = 0; i <= nT; i++) {
        const t = i / nT;
        let best = 0;
        for (let k = 0; k < nF; k++) {
          const f = swags[k];
          const d = Math.abs(t - tc[k]);
          if (d < f.w) best = Math.max(best, f.amp * fade * smooth(0, 0.15, t) * (0.5 + 0.5 * Math.cos((Math.PI * d) / f.w)));
        }
        col.push([t, best, ref > 0 ? clamp(1 - best / ref, 0, 1) * 0.8 : 0]);
      }
    }
    let prevR = 0, prevY = 0;
    for (let i = 0; i <= nT; i++) {
      const [t, h, cv] = col[i];
      const y = mix(ys * H, yEnd, Math.pow(clamp(t, 0, 1), 0.95));
      const ax = axisAt(y);
      let r = outer(a, y) + H * mix(0.016, 0.034, t) * vol;
      // cloth hanging from a bulge above does not come straight back in
      if (i > 0) r = Math.max(r, prevR - 0.25 * Math.abs(prevY - y));
      prevR = r;
      prevY = y;
      // the end of the cloth blown out to the side, its hem fluttering
      if (fly) r += fly * 0.1 * H * smooth(0.55, 1, sj) * Math.pow(t, 1.4);
      if (carve && t > 0.8) r += 0.009 * H * vol * smooth(0.8, 1, t) * Math.sin(sj * Math.PI * 9 + (o.seed || 0));
      const rad = r + h - 0.5 * ref;
      const p = [ax[0] + rad * Math.sin(a), y, ax[1] + rad * Math.cos(a)];
      rows[i].push(lerp3(p, S.spine(p), smooth(H * 0.5, H * 0.63, y)));
      cav[i].push(clamp(cv * (0.8 + 0.5 * smooth(0.012 * H, 0.028 * H, ref)) * smooth(0, 0.006 * H, ref), 0, 1.3));
    }
  }
  grid(g, Fi, rows, { closed: false, flip: sO < 0, cav });
  // a full apron, or one over a coat, stands off the body and is seen from behind: it has an inside
  if (R.r >= 2 && (o.overCoat || vol > 1.1)) grid(g, Fi, rows, { closed: false, flip: !(sO < 0), cav: cav.map((r) => r.map((c) => Math.max(0.6, c))) });
  // its edges: the hem and the free edge at the shoulder, rolled
  if (R.r >= 2) {
    const hem = rows[rows.length - 1];
    tube(g, Fi, hem, hem.map((_, i) => [i, H * 0.0065, H * 0.005]), { seg: 4, ref: [0, 1, 0], cav: () => 0.35 });
    const edge = rows.map((r) => r[0]);
    tube(g, Fi, edge, edge.map((_, i) => [i, H * 0.007, H * 0.005]), { seg: 4, ref: [0, 0, 1], cav: () => 0.3 });
  }
  rollOf();
  if (o.cascade !== false && R.r >= 2) cascade(g, Fi, S, R, outer, axisAt, { a: sO * W.casc[0], yTop: W.casc[1] * H, yEnd: (o.cascadeTo || Math.min(0.3, W.casc[1] - 0.3)) * H, seed: o.seed, vol });
}

/**
 * A pleated cascade of cloth hanging at angle `a` round the body (from the shoulder, or the end of a mantle
 * over the forearm when `at` gives the top point and `dir` the side): zigzag pleats widening downwards, its
 * hem stepping down diagonally.
 */
export function cascade(g, Fi, S, R, outer, axisAt, o) {
  const H = S.H;
  const np = R.r >= 3 ? 4 : R.r === 2 ? 3 : 2;
  const K = 4 * np; // four points to a pleat: rounded crests and troughs
  const nT = R.r >= 3 ? 10 : R.r === 2 ? 6 : 3;
  const thick = 0.007 * H;
  const rows = [], cav = [];
  const pts = [];
  for (let k = 0; k <= K; k++) pts.push([k, 0]);
  for (let k = K; k >= 0; k--) pts.push([k, 1]);
  for (let i = 0; i <= nT; i++) {
    const t = i / nT;
    const row = [], cr = [];
    for (const [k, back] of pts) {
      const u = k / K - 0.5;
      const dep = 0.5 - 0.5 * Math.cos((k * Math.PI) / 2);
      // the hem steps down from the inner edge to the outer, each crest hanging lower than its trough
      const yb = o.yEnd + (1 - dep) * 0.03 * H + (k / K) * 0.1 * H;
      const y = mix(o.yTop, yb, t);
      let p, d;
      if (o.at) {
        const w = mix(0.035, 0.1, t) * H * (o.vol || 1);
        p = add(add(o.at, [0, y - o.yTop, 0]), mul(o.dir, u * w));
        d = norm(cross(o.dir, [0, 1, 0]));
      } else {
        const a = o.a + u * mix(0.35, 0.85, t) * (0.9 + 0.2 * (o.vol || 1));
        const ax = axisAt(y);
        const r = outer(a, y) + H * 0.008;
        p = [ax[0] + r * Math.sin(a), y, ax[1] + r * Math.cos(a)];
        d = [Math.sin(a), 0, Math.cos(a)];
      }
      const depth = dep * mix(0.008, 0.03, t) * H * (o.vol || 1);
      const q = madd(p, d, depth + (back ? 0 : thick));
      row.push(lerp3(q, S.spine(q), smooth(H * 0.5, H * 0.63, y)));
      cr.push(0.6 * (1 - dep));
    }
    rows.push(row);
    cav.push(cr);
  }
  grid(g, Fi, rows, { closed: true, flip: true, cav });
}

/**
 * A cloak outside everything else: an open sheet of deep vertical folds with rolled edges and a clasp.
 * `style`: `'back'` (a paludamentum from both shoulders down the back, fastened on the right shoulder; the
 * default), `'chlamys'` (short, pinned on the right shoulder, covering the left shoulder and arm and the back),
 * `'cape'` (round both shoulders and arms, open in front: a traveller's cloak, a field marshal's greatcoat worn
 * on the shoulders), `'ermine'` (a robe of state: a cape to the ground with a broad fur border and a fur
 * shoulder cape), `'shoulder'` (the end of a mantle thrown over one shoulder, `side` 'L' | 'R': it covers that
 * shoulder and upper arm and falls to the hip, its hem blown out sideways by `fly` 0..1; worn with a mantle
 * `wrap: 'swag'` or `'hips'` it is the baroque mantle that leaves the breast free). `to` = its hem (figure
 * heights), `fur` a fur border, `deep` the depth of the folds (1), `blow` (`{ a, w, amount }`) the hem blown out.
 */
const SHOULDER_FLIP = false;
export function cloak(g, Fi, S, R, sk, o = {}) {
  const H = S.H;
  const style = o.style || 'back';
  const ermine = style === 'ermine';
  const fur = ermine || !!o.fur;
  const axisAt = (y) => (sk ? sk.axis(y) : hangAxis(S)(y));
  const chl = style === 'chlamys';
  const shd = style === 'shoulder';
  const sS = o.side === 'R' ? -1 : 1;
  const yTop = (shd ? 0.828 : 0.815) * H;
  const yBot = (o.to !== undefined ? o.to : chl ? 0.36 : ermine ? 0.03 : shd ? 0.5 : 0.2) * H;
  const range = shd ? (sS > 0 ? [0.72, 2.9] : [TAU - 2.9, TAU - 0.72]) : chl ? [-0.5, TAU - 2.0] : style === 'cape' || ermine ? [0.42, TAU - 0.42] : [1.55, TAU - 1.55];
  const span = (range[1] - range[0]) / (TAU - 3.1);
  const arms = style === 'chlamys' ? [1] : style === 'cape' || ermine ? [-1, 1] : null;
  const U = Math.round((R.r >= 3 ? 40 : R.r === 2 ? 24 : R.r === 1 ? 10 : 6) * Math.min(1.6, span));
  const V = Math.round((R.r >= 3 ? 16 : R.r === 2 ? 10 : R.r === 1 ? 4 : 2) * (yBot < 0.1 * H && R.r >= 2 ? 1.25 : shd ? 0.7 : 1));
  const nf = Math.round((R.r >= 3 ? 9 : R.r === 2 ? 7 : 4) * Math.min(1.7, span) * (shd ? 1.2 : 1));
  const folds = R.r >= 1 ? makeFolds(o.seed || 5, { n: nf, yTop, startMin: (shd ? 0.008 : 0.03) * H, startMax: (chl ? 0.1 : shd ? 0.05 : 0.25) * H, grow: (shd ? 0.05 : 0.1) * H, amp: (chl ? 0.024 : shd ? 0.03 : 0.021) * H * (o.deep || 1) * (R.r === 1 ? 0.7 : 1), drift: 0.2, range: range[1] - range[0], from: range[0], vary: 0.45, lean: R.r >= 2 ? 0.6 : 0, swell: 0.4 }) : null;
  // the cloth hangs round the upright body and is bent into the pose afterwards (`xf`); the arms are given where
  // the pose has them, so they are taken back through the bend first
  const xf = (p) => lerp3(p, S.spine(p), smooth(H * 0.5, H * 0.7, p[1]));
  const unbend = (c) => {
    let q = c;
    for (let i = 0; i < 3; i++) {
      const b = xf(q);
      q = [q[0] - (b[0] - c[0]), q[1] - (b[1] - c[1]), q[2] - (b[2] - c[2])];
    }
    return q;
  };
  // (the end over a shoulder lies on the shoulder itself: the generous shoulders of a cloak would make a box of it)
  // a forearm folded back against the body lies under the cloth (it would pierce it); one held away comes out
  // from under the hem
  const As = S.arms[sS];
  const folded = shd && Math.hypot(As.wr[0] - S.pivot[0], As.wr[2]) < Math.hypot(As.el[0] - S.pivot[0], As.el[2]) - 0.02 * H && As.wr[1] > yBot;
  const sup = bodySupport(S, { shoulders: !shd, torsoEase: shd ? 0.004 : 0.008, arms, upperArms: shd ? [sS] : null, foreArms: folded ? [sS] : null, armEase: shd ? o.armEase || 0 : 0, unbend });
  const fly = o.fly === undefined ? 1 : o.fly;
  // how far round to the outside of the shoulder an angle of the hanging ring is (0 in front and behind)
  const shOut = (th) => {
    const t = sS > 0 ? th : TAU - th;
    return smooth(0.85, 1.3, t) * smooth(2.6, 1.9, t);
  };
  const dr = ringDrape(g, Fi, S, {
    U,
    V,
    yTop,
    yBot,
    range,
    ease: (shd ? 0.009 : 0.02) * H,
    fall: shd ? 0.22 : arms ? 0.07 : 0.12,
    // the inside shows where the cloak hangs free of the body: from the front between the legs, under a flying end
    lining: R.r >= 2 && (style === 'back' || chl || shd),
    folds,
    aligned: R.r >= 3 ? 6 : R.r === 2 ? 4 : 0,
    hemWave: 0.015 * H,
    taut: shd ? 0.2 : 0.6,
    twist: shd ? -sS * 0.5 : 0,
    // a chlamys is pinned on the right shoulder: its front edge runs from the pin down across the chest to the
    // left hip, and it hangs longest on the left side
    // the end over a shoulder hangs longest in front and outside the arm, shorter behind
    hem: chl ? (th) => mix(yTop - 0.02 * H, yBot, smooth(-0.5, 1.15, th)) + 0.1 * H * smooth(3.0, TAU - 2.0, th) : shd ? (th) => yBot + 0.14 * H * smooth(1.3, 2.9, sS > 0 ? th : TAU - th) + 0.06 * H * smooth(1.25, 0.72, sS > 0 ? th : TAU - th) : null,
    // the rings of an end over a shoulder dip round the point of the shoulder (level rings stand on it as a shelf)
    top: shd ? (th) => yTop - 0.03 * H * shOut(th) : null,
    flare: yBot < 0.1 * H ? 0.1 : chl ? 0.06 : shd ? 0.025 : 0,
    blow: o.blow ? { a: o.blow.a === undefined ? Math.PI : o.blow.a, w: o.blow.w || 1.2, amount: (o.blow.amount === undefined ? 0.08 : o.blow.amount) * H, from: (o.blow.from || 0.6) * H } : shd && fly ? { a: sS * 1.7, w: 0.8, amount: 0.028 * H * fly, from: mix(yBot, yTop, 0.6) } : null,
    support: (y) => {
      const hit = sup(y);
      return (ax, az, dx, dz) => Math.max(hit(ax, az, dx, dz), sk && y <= sk.yTop && y >= sk.yBot ? sk.radius(Math.atan2(dx, dz), y) : 0);
    },
    axis: axisAt,
    xform: xf,
    // (the rings of an end over a shoulder crowd at its top, to round the shoulder)
    spacing: shd ? 1.7 : 1,
  });
  if (shd && R.r >= 2) {
    // the cloth on top of the shoulder: from the rings round the arm up over the slope of the shoulder to the
    // side of the neck (rings that only start at the point of the shoulder are a box hung on it)
    const top = dr.rows[0];
    const nk = S.spine([S.pivot[0] + sS * 0.043 * H, 0.858 * H, -0.004 * H]);
    const K = R.r >= 3 ? 5 : R.r === 2 ? 3 : 2;
    const rows = [], cav = [];
    for (let k = 0; k <= K; k++) {
      const t = k / K;
      const row = [], cr = [];
      for (let j = 0; j < top.length; j++) {
        const P = top[j];
        const N = [nk[0], nk[1], nk[2] + (P[2] - nk[2]) * 0.42];
        const q = lerp3(P, N, t);
        // ... over the round of the shoulder outside, a flat slope in front and behind
        const w = shOut(dr.ths[j]);
        q[1] = P[1] + (N[1] - P[1]) * mix(t, Math.pow(Math.sin((t * Math.PI) / 2), 0.62), w) + 0.005 * H * Math.sin(Math.PI * t) * (1 - w);
        row.push(q);
        // a few soft folds run over the shoulder from front to back
        cr.push(0.1 + 0.22 * Math.max(0, Math.sin(t * 9 + j * 0.2)) + (k === K ? 0.2 : 0));
      }
      rows.push(row);
      cav.push(cr);
    }
    // (the columns of the drape run with the angle: towards +x on the left side, so the winding turns with it)
    grid(g, Fi, rows, { closed: false, cav, flip: SHOULDER_FLIP });
    if (R.r >= 2) {
      const inner = rows[K];
      tube(g, Fi, inner, inner.map((_, i) => [i, H * 0.006, H * 0.0055]), { seg: 4, ref: [0, 1, 0], startCap: true, endCap: true, capRings: 1, cav: () => 0.3 });
      for (const j of [0, top.length - 1]) {
        const edge = rows.map((r) => r[j]);
        tube(g, Fi, edge, edge.map((_, i) => [i, H * 0.0055, H * 0.005]), { seg: 4, ref: [0, 1, 0], cav: () => 0.25 });
      }
    }
  }
  if (R.r >= 2) {
    const top = dr.rows[0];
    const fr = H * (fur ? 0.02 : 0.007);
    if (!shd) tube(g, Fi, top, top.map((_, i) => [i, H * 0.012, H * 0.01]), { seg: 5, ref: [0, 1, 0], startCap: true, endCap: true, capRings: 1, cav: () => 0.25 });
    for (const j of [0, top.length - 1]) {
      const edge = dr.rows.map((r) => r[j]);
      // the front edges: rolled, or a broad band of fur lying flat against the cloak
      tube(g, Fi, edge, edge.map((_, i) => [i, fur ? fr * (i % 2 ? 1.7 : 1.5) : fr, fur ? fr * 0.55 : H * 0.006, 0, null, fur && R.r >= 3 ? { n: 5, a: 0.16, ph: i * 0.7 } : null]), { seg: fur ? 7 : 4, ref: [0, 0, 1], cav: () => 0.25, endCap: fur, capRings: 1 });
    }
    {
      // the lower edge: a band of fur, or the thickness of the cloth
      const hem = dr.rows[dr.rows.length - 1];
      if (fur) tube(g, Fi, hem, hem.map((_, i) => [i, fr * 0.7, fr * (i % 2 ? 1.5 : 1.3)]), { seg: 6, ref: [0, 1, 0], cav: () => 0.3 });
      else tube(g, Fi, hem, hem.map((_, i) => [i, H * 0.0055, H * 0.0045]), { seg: 4, ref: [0, 1, 0], cav: () => 0.3 });
    }
    // the clasp: on the right shoulder, or at the throat of a cape
    const clasp = style === 'cape' || ermine ? S.spine([S.pivot[0], H * 0.805, H * 0.062]) : S.spine([S.pivot[0] - S.shW * 0.75, H * 0.81, H * 0.045]);
    if (!shd) blob(g, Fi, clasp, [H * 0.013, H * 0.013, H * 0.007], { seg: 8, rings: 4 });
  }
  if (ermine && R.r >= 1) pelerine(g, Fi, S, R, { seed: o.seed });
  return dr;
}

/**
 * A shoulder cape (the ermine pelerine of a robe of state, the cape of a greatcoat): a short ring of cloth or fur
 * from the neck over both shoulders to `to` (figure heights; 0.725), with the tails of ermine as tufts.
 */
export function pelerine(g, Fi, S, R, o = {}) {
  const H = S.H;
  const yTop = 0.842 * H, yBot = (o.to || 0.725) * H;
  const sup = bodySupport(S, { shoulders: true, torsoEase: 0.014, arms: [-1, 1] });
  const U = R.r >= 3 ? 30 : R.r === 2 ? 20 : 10, V = R.r >= 3 ? 6 : R.r === 2 ? 4 : 2;
  const dr = ringDrape(g, Fi, S, {
    U,
    V,
    yTop,
    yBot,
    ease: 0.012 * H,
    fall: 0.5,
    hullK: 0.8,
    minR: 0.04,
    support: sup,
    axis: () => [S.pivot[0], 0],
    xform: (p) => S.spine(p),
    spacing: 1,
  });
  if (R.r >= 2) {
    const hem = dr.rows[dr.rows.length - 1];
    const ring = hem.concat([hem[0]]);
    tube(g, Fi, ring, ring.map((_, i) => [i, H * 0.008, H * 0.011]), { seg: 5, ref: [0, 1, 0], cav: () => 0.3 });
    if (o.tails !== false) {
      // the black tails of ermine: small tufts set in staggered rows
      const rnd = prng(o.seed || 3);
      for (let i = 1; i < dr.rows.length; i++) {
        const row = dr.rows[i], up = dr.rows[i - 1];
        const stp = R.r >= 3 ? 2 : 3;
        for (let j = (i % 2) * (stp >> 1); j < row.length; j += stp) {
          const p = lerp3(up[j], row[j], 0.35 + 0.3 * rnd());
          const d = norm(sub(row[j], up[j]));
          const n = norm([p[0] - S.pivot[0], 0.3, p[2]]);
          blob(g, Fi, madd(p, n, H * 0.004), [H * 0.0035, H * 0.011, H * 0.0035], { seg: 4, rings: 2, axes: [norm(cross(d, n)), d, n], cav: 0.9 });
        }
      }
    }
  }
  return dr;
}

/**
 * The top of a coat: the collar round the neck and over the shoulders (`collar`: 'lapel' the default, a fur
 * roll with `fur`, or 'none'), `buttons` down the front (rows: 1, 2 for a double-breasted uniform, 0), and a
 * `neckcloth` at the throat (false for a uniform or a jabot).
 */
export function coatTop(g, Fi, S, R, o = {}) {
  const H = S.H;
  if (R.r < 1) return;
  const n = R.r >= 3 ? 26 : R.r === 2 ? 16 : 8;
  const pts = [];
  for (let j = 0; j <= n; j++) {
    const a = 0.5 + ((TAU - 1.0) * j) / n;
    const front = Math.cos(a);
    const y = mix(0.83, 0.765, smooth(0.2, 0.95, front));
    const [x, z] = torsoShape(S.fem, a, y, S.bld || S.brawn);
    const l = Math.hypot(x, z) || 1;
    const e = 0.016 * H;
    pts.push(S.spine([S.pivot[0] + x * H + (x / l) * e, y * H, z * H + (z / l) * e]));
  }
  const fur = !!o.fur;
  const collar = o.collar || 'lapel';
  const r = H * (fur ? 0.024 : 0.013);
  if (collar !== 'none') tube(g, Fi, pts, pts.map((_, i) => [i, r * (fur ? 1.1 + 0.25 * Math.sin(i * 2.3) : 1.3), r * (fur ? 1 + 0.2 * Math.cos(i * 1.7) : 0.7), 0, null, fur && R.r >= 2 ? { n: 6, a: 0.18, ph: i } : null]), {
    seg: R.r >= 3 ? 9 : 6,
    refAt: (u) => {
      const p = pts[Math.round(clamp(u, 0, n))];
      return norm([p[0] - S.pivot[0], 0.6, p[2]]);
    },
    startCap: true,
    endCap: true,
    capRings: 1,
    cav: () => (fur ? 0.3 : 0.15),
  });
  if (R.r >= 2) {
    // buttons down the front
    const rowsB = o.buttons === undefined ? 1 : o.buttons;
    const ys = rowsB >= 2 ? [0.775, 0.745, 0.715, 0.685, 0.655, 0.625] : o.buttonsTo ? [0.77, 0.74, 0.71, 0.68, 0.65, 0.62, 0.59, 0.56] : [0.735, 0.7, 0.665, 0.63];
    for (const y of rowsB ? ys : []) {
      for (const sx of rowsB >= 2 ? [-1, 1] : [0]) {
        const a = sx * mix(0.5, 0.34, (0.775 - y) / 0.15);
        const [x, z] = torsoShape(S.fem, a, y, S.bld || S.brawn);
        const l = Math.hypot(x, z) || 1;
        blob(g, Fi, S.spine([S.pivot[0] + (x + (x / l) * 0.011) * H, y * H, (z + (z / l) * 0.011) * H]), [H * 0.0055, H * 0.0055, H * 0.0055], { seg: 6, rings: 3 });
      }
    }
    // a neckcloth at the throat
    if (o.neckcloth !== false) blob(g, Fi, S.spine([S.pivot[0], 0.81 * H, 0.04 * H]), [H * 0.022, H * 0.016, H * 0.012], { seg: 8, rings: 4, cav: 0.2 });
  }
}
