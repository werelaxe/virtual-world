/**
 * A seated allegory: a big calm woman in a gown and a mantle, as the academy of the 1850s modelled them. The breast,
 * the arms and the feet are clay; the cloth lies over a body of clay that is felt but not drawn, each piece in folds
 * that run the way cloth hangs there: the gown from the belt over the lap and the knees to the hem, the mantle in
 * bows from one hip across the lap to the other knee, its other end from the shoulder over the arm to the ground.
 *
 * Frame: the feet stand at y = 0 at the origin, she looks along +z, +x is her left. Lengths in figure heights
 * (the height she would have standing).
 */
import { skeleton } from '../../../src/world/landmark/kit/figure/body.js';
import { mv } from '../../../src/world/landmark/kit/figure/mesh.js';
import { Clay, cone, ell, loft, frameTo, add, sub, madd, norm, smooth, mix } from '../lib/clay.js';
import { torsoOf, armOf, footOf, wrinkles, drawHead, drawHand } from '../lib/rider.js';
import { cloth, strap, finishOf } from '../lib/dress.js';

const DEG = Math.PI / 180;
const mix3 = (a, b, t) => [mix(a[0], b[0], t), mix(a[1], b[1], t), mix(a[2], b[2], t)];

/**
 * The skeleton of a seated figure, in the shape `torsoOf`, `armOf`, `footOf`, `drawHead`, `drawHand` take (`B` of
 * rider.js). `o.seat`: the height of the hip joints; `o.legR`, `o.legL`: `{ a, out, b, in, toe, turn }`: the rise of the
 * thigh over the level, how far the knee goes out, the shin forward and inward of the plumb line, the fall of the toe, its turn
 * outward (degrees).
 */
export function seat(H, o) {
  const P = { armR: [25, 20, 60], armL: [25, 20, 60], legR: [82, 80, 8], legL: [82, 80, 8], ...o.pose };
  const S = skeleton(H, P, { female: true, build: o.build, handR: o.handR, handL: o.handL });
  const off = [0, (o.seat || 0.275) * H - S.pivot[1], (o.back || -0.19) * H];
  const at = (p) => add(p, off);
  const B = {
    S, H, off, at, P, o,
    p: (x, y, z) => at(S.spine([S.pivot[0] + x * H, y * H, z * H])),
    d: (v, y = 0.8) => mv(S.rotAt(y * H), v),
    arm: {}, leg: {},
  };
  for (const s of [-1, 1]) {
    const a = S.arms[s];
    B.arm[s] = { sh: at(a.sh), el: at(a.el), wr: at(a.wr), hand: at(a.hand), fo: a.fo, up: a.up, pn: a.pn };
    const l = { a: 0, out: 10, b: 2, in: 4, toe: 10, turn: 14, ...(s < 0 ? o.legR : o.legL) };
    const hip = at([S.pivot[0] + s * 0.056 * H, S.pivot[1], 0]);
    const knee = madd(hip, [s * Math.sin(l.out * DEG), Math.sin(l.a * DEG), Math.cos(l.a * DEG) * Math.cos(l.out * DEG)], 0.245 * H);
    const ankle = madd(knee, norm([-s * Math.sin(l.in * DEG), -Math.cos(l.b * DEG), Math.sin(l.b * DEG)]), 0.232 * H);
    B.leg[s] = { ...l, hip, knee, ankle, toe: norm([s * Math.sin(l.turn * DEG), -Math.sin(l.toe * DEG), Math.cos(l.turn * DEG)]) };
  }
  return B;
}

/**
 * Draw the woman. `o` as for `seat` and: `over` (1 = the mantle hangs from her left shoulder, -1 = from the right one),
 * `veil` (a cloth over the head, falling on the shoulders and the arms), `head` (options of `drawHead`), `seed`. What is
 * seen of her body goes into the clay `E`; `drapeVirtue` puts the cloth, the head and the hands on it.
 */
export function modelVirtue(E, o) {
  const H = o.H, S = (v) => v * H, sd = o.seed || 1;
  const B = seat(H, o), m = o.over || 1;
  const C = new Clay(); // the body, the lap and the seat as the cloth feels them; `E`: the same with the feet and the wrinkles of the sleeves
  const L = B.leg, hipY = L[1].hip[1] / H, hz = L[1].hip[2] / H;

  /* the body under the gown */
  for (const D of [C, E]) {
    torsoOf(D, B, { t: 0.004, w: 0.9, k: 0.02 });
    for (const s of [-1, 1]) {
      D.add(ell(B.p(s * 0.042, 0.738, 0.046), [S(0.037), S(0.037), S(0.036)]), S(0.018));
      armOf(D, B, s, { fat: 0.92, t: 0.002, to: 1 });
    }
  }
  // the sleeve, wide and open above the elbow
  for (const s of [-1, 1]) {
    const A = B.arm[s], d = norm(sub(A.el, A.sh)), [X, U] = frameTo(d, [0, 1, 0]);
    const sl = loft([[0, 0.044], [0.4, 0.048], [0.78, 0.047], [0.98, 0.052]].map(([t, r]) => ({ c: madd(mix3(A.sh, A.el, t), [0, -1, 0], S(0.008) * t), u: U, s: X, rs: S(r) * 0.9, ru: S(r) * 0.86, rd: S(r) * 1.12 })), { capB: S(0.006) });
    C.add(sl, S(0.014));
    if (s === m && !o.bareMantle) continue;
    E.add(sl, S(0.014));
    wrinkles(E, madd(A.sh, d, S(0.02)), madd(A.el, [0, -1, 0], S(0.004)), () => S(0.045), 6, S(0.01), { seed: sd + 31 + s, slant: 1.2 });
  }
  /* the seat, the lap and what the skirt falls over */
  for (const D of [C, E]) D.add(loft([[0.012, 0.13, 0.12], [0.1, 0.125, 0.115], [0.24, 0.115, 0.1]].map(([y, w, d]) => ({ c: [0, S(y), S(hz)], u: [0, 0, 1], s: [1, 0, 0], rs: S(w), ru: S(d), n: 3 })), { capA: S(0.012), capB: S(0.02) }), S(0.02));
  for (const s of [-1, 1]) {
    for (const D of [C, E]) {
      D.add(cone(L[s].hip, L[s].knee, S(0.07), S(0.052)), S(0.045));
      D.add(cone(L[s].knee, L[s].ankle, S(0.046), S(0.034)), S(0.03));
    }
    footOf(E, B, s, { sandal: true });
  }
  return { B, C, E, o, fine: [{ c: B.p(0, 0.94, 0.02), r: S(0.1) }, ...[-1, 1].map((s) => ({ c: B.arm[s].hand, r: S(0.062) }))] };
}

/** The cloth, the head and the hands; returns `drawHead`'s handle. */
export function drapeVirtue(g, { B, C, o }) {
  const H = o.H, S = (v) => v * H, sd = o.seed || 1, m = o.over || 1, L = B.leg, hipY = L[1].hip[1] / H, hz = L[1].hip[2] / H;
  const F = finishOf(g, 5);

  /* points of the cloth (figure heights): on a thigh, before a knee, down a shin */
  const q = (x, y, z) => [S(x), S(y), S(z)];
  const W = (e, y = 0.684, r = 1) => B.p(0.08 * r * Math.sin(e), y, 0.074 * r * Math.cos(e) + 0.004);
  const thigh = (s, t, out, up) => add(mix3(L[s].hip, L[s].knee, t), q(s * out, up, 0));
  const shin = (s, t, out, fwd) => add(mix3(L[s].knee, L[s].ankle, t), q(s * out, 0, fwd));
  const floor = (p, y) => [p[0], S(y), p[2]];
  const mx = (L[1].knee[0] + L[-1].knee[0]) / 2, kz = (L[1].knee[2] + L[-1].knee[2]) / 2, ky = (L[1].knee[1] + L[-1].knee[1]) / 2, az = (L[1].ankle[2] + L[-1].ankle[2]) / 2;
  const inside = [0, S(hipY - 0.05), S(hz + 0.08)];
  const fold = (G, p) => cloth(g, F, C, G, { th: S(0.0045), lean: 0.75, soft: 0.75, back: inside, ...p });
  {
    /* the gown: from the belt over the belly, the lap and the knees to the hem */
    const side = (s) => [
      [W(s * 1.9), B.p(s * 0.105, 0.56, -0.02), q(s * 0.13, hipY + 0.0, hz - 0.03), q(s * 0.145, hipY * 0.7, hz - 0.03), q(s * 0.155, hipY * 0.35, hz - 0.02), q(s * 0.165, 0.008, hz - 0.01)],
      [W(s * 1.25), B.p(s * 0.1, 0.57, 0.045), thigh(s, 0.4, 0.075, 0.015), thigh(s, 0.55, 0.09, -0.08), thigh(s, 0.6, 0.095, -0.16), floor(thigh(s, 0.62, 0.105, 0), 0.008)],
      [W(s * 0.85), B.p(s * 0.08, 0.565, 0.085), thigh(s, 0.5, 0.045, 0.058), add(L[s].knee, q(s * 0.05, 0.012, 0.02)), shin(s, 0.5, 0.06, 0.01), floor(shin(s, 1, 0.085, 0.01), 0.008)],
      [W(s * 0.5), B.p(s * 0.045, 0.565, 0.1), thigh(s, 0.55, 0.0, 0.07), add(L[s].knee, q(s * 0.004, 0.022, 0.05)), shin(s, 0.5, 0.01, 0.055), floor(shin(s, 1, 0.014, 0.072), 0.042)],
      [W(s * 0.22), B.p(s * 0.018, 0.565, 0.105), thigh(s, 0.55, -0.04, 0.055), add(L[s].knee, q(-s * 0.045, -0.004, 0.035)), shin(s, 0.5, -0.045, 0.035), floor(shin(s, 1, -0.04, 0.06), 0.012)],
    ];
    const G = [...side(-1), [W(0), B.p(0, 0.565, 0.105), q(mx / H, hipY + 0.045, mix(hz, kz / H, 0.55)), [mx, ky - S(0.045), kz + S(0.0)], [mx, ky * 0.5, mix(kz, az, 0.5) + S(0.0)], [mx, S(0.008), az + S(0.035)]], ...side(1).reverse()];
    fold(G, { n: 23, depth: S(0.02), soft: 1.05, seed: sd, top: 0.3, wander: 1.2, born: 0.5, roll: 1.8, swell: S(0.004), env: (v, u) => 1 - 0.45 * Math.exp(-(((u - 0.55) / 0.12) ** 2)) });
    /* the breast: from the shoulders into the belt */
    const br = [[-1.45, 0.094, 0.842, -0.004], [-0.85, 0.072, 0.852, 0.012], [-0.32, 0.036, 0.826, 0.044], [0.32, -0.036, 0.812, 0.052], [0.85, -0.072, 0.852, 0.012], [1.45, -0.094, 0.842, -0.004]].map(([e, tx, ty, tz]) => {
      const x = Math.sin(e), z = Math.cos(e);
      return [B.p(-Math.abs(tx) * -Math.sign(e), ty, tz), B.p(0.092 * x, 0.785, 0.07 * z), B.p(0.09 * x, 0.73, 0.088 * z), W(e, 0.68)];
    });
    // the back of the gown, from the shoulders into the belt
    fold([1.75, 2.4, 3.1416, 3.88, 4.53].map((e) => {
      const x = Math.sin(e), z = Math.cos(e);
      return [B.p(0.094 * x, 0.846 - 0.012 * Math.abs(z), -0.01 + 0.03 * z), B.p(0.094 * x, 0.78, 0.066 * z), B.p(0.088 * x, 0.73, 0.074 * z), W(e, 0.68)];
    }), { n: 8, depth: S(0.009), th: S(0.003), back: B.p(0, 0.74, 0.0), seed: sd + 37, top: 0.5, wander: 0.8, env: (v, u) => 1 - 0.4 * smooth(0.85, 1, u) });
    fold(br, { n: 9, depth: S(0.0105), th: S(0.003), back: B.p(0, 0.74, -0.03), seed: sd + 31, top: 0.5, wander: 0.9, env: (v, u) => 1 - 0.4 * smooth(0.85, 1, u) });
    const belt = [];
    for (let i = 0; i <= 12; i++) belt.push(W((i / 12) * 6.2832, 0.682, 1.05));
    strap(g, F, null, belt, S(0.014), S(0.005), { free: true, up: [0, 1, 0], n: 24 });

    /* the mantle over the lap: bows from the hip it hangs from to the other knee */
    if (!o.noLap) {
      const M = [
        [B.p(m * 0.115, 0.56, -0.04), B.p(m * 0.085, 0.575, 0.075), B.p(0, 0.575, 0.115), B.p(-m * 0.085, 0.565, 0.075), q(-m * 0.145, hipY + 0.05, hz + 0.01), q(-m * 0.165, hipY - 0.08, hz - 0.01)],
        [q(m * 0.145, hipY + 0.05, hz + 0.03), thigh(m, 0.45, 0.0, 0.082), q(0, hipY + 0.072, hz + 0.15), thigh(-m, 0.5, 0.0, 0.082), thigh(-m, 0.45, 0.085, 0.0), thigh(-m, 0.42, 0.105, -0.12)],
        [q(m * 0.155, hipY - 0.0, hz + 0.09), thigh(m, 0.85, 0.01, 0.07), [mx, ky + S(0.02), kz - S(0.02)], thigh(-m, 0.9, 0.0, 0.07), add(L[-m].knee, q(-m * 0.075, -0.03, -0.03)), add(L[-m].knee, q(-m * 0.095, -0.15, -0.035))],
        [q(m * 0.16, hipY - 0.06, hz + 0.12), add(L[m].knee, q(m * 0.01, 0.01, 0.062)), [mx, ky - S(0.05), kz + S(0.035)], add(L[-m].knee, q(0, 0.035, 0.05)), add(L[-m].knee, q(-m * 0.075, -0.05, 0.02)), shin(-m, 0.75, 0.09, 0.015)],
        [q(m * 0.165, hipY - 0.12, hz + 0.13), shin(m, 0.3, 0.02, 0.066), [mx + m * S(0.01), ky - S(0.135), kz + S(0.055)], add(L[-m].knee, q(m * 0.005, -0.03, 0.068)), shin(-m, 0.45, 0.055, 0.055), shin(-m, 0.95, 0.075, 0.055)],
      ];
      // many narrow crests with broad hollows between them: thick even rolls read as a stuffed cushion
      fold(M, { n: 15, depth: S(0.0165), soft: 1.25, lean: 1.0, seed: sd + 5, top: 0.6, wander: 1.5, born: 0.6, roll: 1, out: S(0.014), span: 2 });
    }
    /* the mantle from the shoulder over the arm down to the seat and the ground */
    if (!o.bareMantle) {
      const A = B.arm[m], arm = (t, x, y, z) => add(mix3(A.sh, A.el, t), q(m * x, y, z));
      const M = [
        [B.p(m * 0.04, 0.85, 0.025), arm(0.45, -0.012, 0.0, 0.056), arm(0.95, 0.0, 0.01, 0.052), arm(1, 0.02, -0.1, 0.045), q(m * 0.17, hipY + 0.0, hz + 0.11), q(m * 0.195, 0.13, hz + 0.13), q(m * 0.21, 0.008, hz + 0.15)],
        [B.p(m * 0.075, 0.865, 0.005), arm(0.45, 0.045, 0.012, 0.025), arm(0.95, 0.058, 0.01, 0.01), arm(1, 0.055, -0.1, 0.01), q(m * 0.2, hipY - 0.01, hz + 0.06), q(m * 0.23, 0.13, hz + 0.07), q(m * 0.255, 0.008, hz + 0.085)],
        [B.p(m * 0.075, 0.868, -0.03), arm(0.45, 0.035, 0.0, -0.04), arm(0.95, 0.045, 0.0, -0.045), arm(1, 0.045, -0.1, -0.04), q(m * 0.19, hipY - 0.01, hz - 0.02), q(m * 0.225, 0.13, hz - 0.015), q(m * 0.24, 0.008, hz - 0.01)],
        [B.p(m * 0.03, 0.87, -0.05), B.p(m * 0.08, 0.75, -0.085), B.p(m * 0.085, 0.65, -0.095), B.p(m * 0.09, 0.55, -0.12), q(m * 0.15, hipY - 0.01, hz - 0.12), q(m * 0.17, 0.13, hz - 0.12), q(m * 0.18, 0.008, hz - 0.12)],
      ];
      fold(M, { n: 14, depth: S(0.018), soft: 1.15, lean: 0.9, seed: sd + 9, top: 0.55, wander: 1.2, born: 0.5, roll: 1.5, back: B.p(0, 0.6, 0) });
    }
  }
  const hd = drawHead(g, B, { female: true, hair: 'parted', seed: sd, ...o.head });
  if (o.veil) {
    // the hood from the brow round the back of the head, falling over both shoulders
    const V = new Clay(), P = (x, y, z) => hd.at(x, y, z);
    V.add(ell(P(0, 0.12, -0.08), [hd.hu * 0.86, hd.hu * 1.12, hd.hu * 1.0], [hd.dir([1, 0, 0]), hd.dir([0, 1, 0]), hd.dir([0, 0, 1])]), 0);
    for (const s of [-1, 1]) armOf(V, B, s, { fat: 1.15, to: 1 });
    torsoOf(V, B, { t: 0.012 });
    const el = (s, x, y, z) => add(B.arm[s].el, q(s * x, y, z)), sh = (s, x, y, z) => add(B.arm[s].sh, q(s * x, y, z));
    const G = [];
    for (const s of [-1, 1]) {
      const e = [
        [P(s * 0.12, 1.12, 0.42), P(s * 0.82, 0.45, 0.45), P(s * 0.86, -0.45, 0.3), B.p(s * 0.052, 0.83, 0.05), B.p(s * 0.09, 0.73, 0.085), B.p(s * 0.1, 0.62, 0.07)],
        [P(s * 0.1, 1.2, 0.1), P(s * 0.95, 0.45, 0.05), P(s * 0.95, -0.5, -0.05), sh(s, 0.03, 0.03, 0.03), sh(s, 0.05, -0.08, 0.04), el(s, 0.05, 0.02, 0.04)],
        [P(s * 0.06, 1.18, -0.35), P(s * 0.75, 0.4, -0.7), P(s * 0.8, -0.6, -0.65), sh(s, 0.02, 0.03, -0.04), sh(s, 0.05, -0.08, -0.03), el(s, 0.05, 0, -0.04)],
      ];
      G.push(...(s < 0 ? e : e.reverse()));
    }
    G.splice(3, 0, [P(0, 1.16, -0.5), P(0, 0.4, -1.12), P(0, -0.6, -0.95), B.p(0, 0.83, -0.07), B.p(0, 0.74, -0.095), B.p(0, 0.62, -0.1)]);
    cloth(g, F, V, G, { n: 13, depth: S(0.013), th: S(0.005), back: B.p(0, 0.8, 0), seed: sd + 41, top: 0.15, wander: 0.4, born: 0.5, roll: 1.4, lean: 0.6 });
  }
  for (const s of [-1, 1]) drawHand(g, B, s, (s < 0 ? o.handR : o.handL) || 'open');
  return hd;
}
