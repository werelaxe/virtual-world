/**
 * The four seated bronze women of the monument to Nicholas I (R. Zaleman, 1858) in clay: one piece each, `virtues:strength`,
 * `virtues:faith`, `virtues:wisdom`, `virtues:justice`. Frame: the feet at the origin on the pier, she looks along +z.
 */
import { modelVirtue, drapeVirtue } from './seated.js';
import { gripOf } from '../lib/rider.js';
import { body, strap, lockMesh, finishOf } from '../lib/dress.js';
import { part } from '../lib/soup.js';
import { ell, cone, loft, tube, madd, norm, cross, dot, prng } from '../lib/clay.js';

export const cast = { cell: 0.0095, edge: 0.014, safety: 3.5 };

const VIRTUE_H = 4.2;

/**
 * Four seated bronze women (Zaleman; said to carry the likenesses of the empress and the daughters), round from +z to +x, after
 * the prints of 1859: each sits before her scroll, the toes over the edge of the pier.
 */
const VIRTUES = [
  {
    id: 'strength',
    // Strength: a wreath of oak, a long spear slanting from her right shoulder down to her foot, the round shield behind her left hand; she sits on a
    // lion: its haunch and tail come out at her right, the head and the paws at her left
    o: { seed: 5, over: 1, bareMantle: true, handR: 'hold', handL: 'flat', head: { headdress: 'wreath', hair: 'bun' }, pose: { armR: { to: [-0.105, 0.618, 0.25], pole: [-0.9, -0.3, -0.5] }, armL: { to: [0.24, 0.66, 0.02], pole: [0.6, -0.2, -0.8] }, look: 24, bow: 3, lean: 4, twist: 6 }, legR: { a: 3, out: 12, b: 4, turn: 8 }, legL: { a: -3, out: 20, b: 14, turn: 22 } },
    hold(g, F, B, S) {
      const c = gripOf(B, -1), d = norm([0.31, -0.8, 0.56]);
      strap(g, F, null, [madd(c, d, -S(0.46)), c, madd(c, d, S(0.36))], S(0.014), S(0.007), { free: true, up: [0.6, 0.2, -0.7], n: 3 });
      blade(g, F, madd(c, d, S(0.35)), d, [0.6, 0.2, -0.7], S(0.15), S(0.024));
      // the shield hangs on her forearm: its plane runs along the arm, a strap goes round the wrist
      const A = B.arm[1], ax = norm(madd([0.85, -0.3, 0.1], A.fo, -dot([0.85, -0.3, 0.1], A.fo))), q = cross(A.fo, ax), e = madd(madd(A.wr, A.fo, -S(0.03)), ax, S(0.034)), w = madd(A.wr, A.fo, -S(0.035)), loop = [];
      for (let i = 0; i <= 8; i++) { const t = (i / 8) * Math.PI; loop.push(madd(madd(madd(w, q, Math.cos(t) * S(0.03)), ax, -Math.sin(t) * S(0.026)), ax, i % 8 ? 0 : S(0.024))); }
      strap(g, F, null, loop, S(0.006), S(0.007), { free: true, up: A.fo, n: 16 }); // stands on its edge: `up` is one direction for the whole loop
      g.push().at(...e).rotY((Math.atan2(ax[0], ax[2]) * 180) / Math.PI).rotX((Math.acos(ax[1]) * 180) / Math.PI);
      g.lathe({ profile: [[S(0.01), -S(0.03)], [S(0.1), -S(0.016)], [S(0.142), 0], [S(0.148), S(0.012)], [S(0.13), S(0.012)], [S(0.12), S(0.004)], [0, -S(0.018)]], segments: 72 });
      g.pop();
    },
  },
  {
    id: 'faith',
    // Faith: a cloth over the head, a small cross held at the breast, the left hand on the book on her knee
    o: { seed: 11, over: 1, bareMantle: true, veil: true, handR: 'fist', handL: 'flat', head: { hair: 'parted' }, pose: { armR: { to: [-0.012, 0.745, 0.125], pole: [-0.8, -0.6, -0.1] }, armL: { to: [0.075, 0.605, 0.2], pole: [0.9, -0.3, -0.3] }, look: -14, bow: 7, lean: 3 }, legR: { a: 2, out: 14, b: 10, turn: 16 }, legL: { a: 5, out: 10, b: -4, turn: 12 } },
    hold(g, F, B, S) {
      const c = gripOf(B, -1);
      g.push().at(c[0], c[1], c[2]).rotX(-12).rotZ(-8);
      g.box({ w: S(0.011), h: S(0.15), d: S(0.009), y: -S(0.055) });
      g.box({ w: S(0.066), h: S(0.011), d: S(0.009), y: S(0.052) });
      g.pop();
      const h = B.arm[1].hand;
      g.push().at(h[0] - S(0.005), h[1] - S(0.052), h[2] + S(0.01)).rotY(-22).rotX(9);
      g.box({ w: S(0.12), h: S(0.006), d: S(0.155) });
      g.box({ w: S(0.112), h: S(0.026), d: S(0.147), y: S(0.005), x: S(0.002) });
      g.box({ w: S(0.12), h: S(0.006), d: S(0.155), y: S(0.03) });
      g.pop();
    },
  },
  {
    id: 'wisdom',
    // Wisdom: a diadem, the mirror raised by its handle in the left hand, the right on a serpent in her lap, the mantle falling at her right
    o: { seed: 17, over: -1, handR: 'fist', handL: 'hold', head: { headdress: 'diadem', hair: 'bun' }, pose: { armL: { to: [0.29, 0.725, 0.16], pole: [0.5, -0.9, -0.2] }, armR: { to: [-0.055, 0.605, 0.19], pole: [-0.9, -0.3, -0.4] }, look: 14, bow: 0, lean: 1 }, legR: { a: 4, out: 12, b: 2, turn: 10 }, legL: { a: -2, out: 18, b: 12, turn: 24 } },
    hold(g, F, B, S) {
      const c = gripOf(B, 1);
      g.push().at(c[0], c[1], c[2]).rotZ(-5).rotY(35);
      g.lathe({ profile: [[0, -S(0.05)], [S(0.011), -S(0.04)], [S(0.006), -S(0.026)], [S(0.008), S(0.03)], [S(0.013), S(0.04)], [S(0.006), S(0.05)]], segments: 24 });
      g.at(0, S(0.115), 0).scale(0.62, 1, 1).rotX(90);
      g.lathe({ profile: [[0, -S(0.009)], [S(0.058), -S(0.009)], [S(0.068), -S(0.002)], [S(0.068), S(0.004)], [S(0.058), S(0.009)], [S(0.052), S(0.004)], [0, S(0.004)]], segments: 60 });
      g.pop();
      const h = gripOf(B, -1), p = [];
      for (let i = 0; i <= 14; i++) p.push([h[0] + S(-0.05 + 0.021 * i), h[1] + S(0.012 * Math.cos(i * 0.9) - 0.0006 * i * i), h[2] + S(0.016 * Math.sin(i * 1.05) + 0.004 * i)]);
      g.tube({ path: p, r: S(0.0075), segments: 24 });
      blade(g, F, p[14], norm([1, 0.35, 0.3]), [0, 1, 0], S(0.03), S(0.011));
    },
  },
  {
    id: 'justice',
    // Justice: a diadem, the right arm held out on the hilt of a sword that stands on its point, both pans of the scales hanging by their chains from the hand on her knee
    o: { seed: 23, over: 1, handR: 'hold', handL: 'fist', head: { headdress: 'diadem', hair: 'parted' }, pose: { armR: { to: [-0.29, 0.69, 0.14], pole: [-0.3, -0.9, -0.3] }, armL: { to: [0.085, 0.618, 0.25], pole: [0.9, -0.3, -0.3] }, look: 12, bow: 3, lean: 3, tilt: 2 }, legR: { a: -2, out: 18, b: 13, turn: 20 }, legL: { a: 4, out: 10, b: 0, turn: 10 } },
    hold(g, F, B, S) {
      const c = gripOf(B, -1), top = c[1] + S(0.05), ln = top - S(0.012);
      blade(g, F, [c[0], top - S(0.115), c[2]], [0, -1, 0], [0.5, 0, 0.86], ln - S(0.115), S(0.0145), 1);
      g.push().at(c[0], 0, c[2]).rotY(-30);
      g.box({ w: S(0.092), h: S(0.013), d: S(0.015), y: top - S(0.122) });
      g.lathe({ profile: [[S(0.0085), top - S(0.11)], [S(0.011), top - S(0.06)], [S(0.0085), top - S(0.018)], [S(0.018), top - S(0.008)], [S(0.018), top + S(0.008)], [0, top + S(0.02)]], segments: 24 });
      g.pop();
      // the beam under her fingers, clear of the knee; one pan has swung up against the skirt and shows its hollow, the other hangs level
      const h = gripOf(B, 1), z0 = Math.max(h[2] + S(0.012), B.leg[1].knee[2] + S(0.088)), Y = h[1] - S(0.007), ends = [-1, 1].map((e) => [h[0] + S(0.006 + 0.1 * e), Y + S(0.004 * e), z0]);
      strap(g, F, null, [ends[0], madd(h, [0, -1, 0.6], S(0.01)), ends[1]], S(0.0085), S(0.0055), { free: true, up: [0, 0, 1], n: 12 });
      for (const e of ends) ball(g, e, S(0.0085));
      const pan = (c, n, r, from) => {
        const X = norm(cross([0, 1, 0.01], n)), Z = cross(n, X), ring = (a, k) => madd(madd(madd(c, X, Math.sin(a) * r), Z, Math.cos(a) * r), n, k);
        body(g, F, [[0.05, -0.3], [0.55, -0.26], [0.88, -0.13], [1, 0.02], [1.02, 0.09], [0.93, 0.09], [0.8, -0.03], [0.5, -0.14], [0.05, -0.18]].map(([q, k]) => Array.from({ length: 40 }, (_, i) => { const a = (i / 40) * Math.PI * 2; return madd(madd(madd(c, X, Math.sin(a) * r * q), Z, Math.cos(a) * r * q), n, r * k); })), { k: 0.002 });
        for (const a of [0.5, 2.6, 4.7]) chain(g, from, ring(a, r * 0.06), S(0.012), S);
      };
      pan([ends[0][0] + S(0.012), Y - S(0.125), z0 + S(0.012)], norm([-0.12, 0.3, 1]), S(0.052), ends[0]);
      pan([ends[1][0] - S(0.012), Y - S(0.165), z0 + S(0.03)], norm([0.05, 1, 0.22]), S(0.05), ends[1]);
      // the slack of the chains between them
      chain(g, madd(ends[1], [-1, -0.2, 0], S(0.01)), [ends[0][0] + S(0.05), Y - S(0.15), z0 + S(0.04)], S(0.06), S);
    },
  },
];

const ball = (g, p, r) => part(g, 0.002, () => { g.push().at(...p); g.lathe({ profile: [[0, -r], [r * 0.7, -r * 0.7], [r, 0], [r * 0.7, r * 0.7], [0, r]], segments: 12 }); g.pop(); });
/** A chain of `a` to `b` that hangs through by `sag`: link after link. */
function chain(g, a, b, sag, S) {
  const l = Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]), n = Math.max(4, Math.round((l + sag) / S(0.0095))), at = (t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t - sag * 4 * t * (1 - t), a[2] + (b[2] - a[2]) * t + sag * 0.3 * 4 * t * (1 - t)];
  g.tube({ path: Array.from({ length: n + 1 }, (_, i) => at(i / n)), r: S(0.0021), segments: 8 });
  for (let i = 0; i < n; i++) ball(g, at((i + 0.5) / n), S(0.0036));
}

/** A blade from `p` along `d`, `l` long, `w` half wide, a ridge on each side; `straight` 0..1: how far its edges run parallel. */
function blade(g, F, p, d, up, l, w, straight = 0) {
  const X = norm(cross(d, up)), N = norm(cross(X, d)), rows = straight ? [[0, 1], [0.93, 0.8], [1, 0.02]] : [[0, 0.4], [0.3, 1], [1, 0.03]];
  body(g, F, rows.map(([t, a]) => [[-1, 0], [0, 0.32], [1, 0], [0, -0.32]].map(([x, z]) => madd(madd(madd(p, d, l * t), X, w * a * x), N, w * a * z))), { k: 0.001 });
}

/**
 * The lion of Strength, couched across the pier under her: the haunch with the tail drawn round it on a small block at her right,
 * the maned head and the forepaws at her left. `S`: figure heights to metres.
 */
function lion(C, S) {
  const q = (x, y, z) => [S(x), S(y), S(z)], r = (...v) => v.map(S);
  // the barrel under the skirt, the croup, the shoulder
  C.add(loft([[-0.235, 0.135, -0.175, 0.075, 0.09], [-0.12, 0.15, -0.2, 0.09, 0.1], [0.05, 0.14, -0.2, 0.085, 0.1], [0.2, 0.15, -0.17, 0.085, 0.105]].map(([x, y, z, w, u]) => ({ c: q(x, y, z), u: [0, 1, 0], s: [0, 0, 1], rs: S(w), ru: S(u) })), { capA: S(0.06), capB: S(0.05) }));
  C.add(ell(q(-0.235, 0.14, -0.13), r(0.075, 0.105, 0.1)), S(0.03));
  // the thigh drawn up beside the body, the hock, the long hind foot lying forward
  C.add(ell(q(-0.268, 0.115, -0.09), r(0.052, 0.088, 0.088), frame(-14)), S(0.018));
  C.add(tube([q(-0.27, 0.13, -0.035), q(-0.285, 0.075, -0.0), q(-0.282, 0.05, -0.05)], [S(0.04), S(0.032), S(0.026)]), S(0.018));
  C.add(tube([q(-0.278, 0.052, -0.085), q(-0.284, 0.049, -0.02), q(-0.288, 0.05, 0.035)], [r(0.026, 0.018), r(0.029, 0.018), r(0.034, 0.021)], { up: [0, 1, 0] }), S(0.01));
  for (let i = 0; i < 4; i++) C.add(ell(q(-0.312 + 0.0165 * i, 0.049, 0.062 - 0.004 * Math.abs(i - 1.4)), r(0.0105, 0.0165, 0.02)), S(0.004));
  // the tail: out of the croup, down behind, round the foot of the block to the front
  C.add(tube([q(-0.24, 0.17, -0.225), q(-0.31, 0.11, -0.235), q(-0.352, 0.062, -0.17), q(-0.355, 0.052, -0.07), q(-0.335, 0.052, 0.03), q(-0.285, 0.05, 0.088), q(-0.225, 0.055, 0.105)], [0.016, 0.0165, 0.0165, 0.016, 0.0155, 0.017, 0.021].map(S)), S(0.006));
  C.add(ell(q(-0.2, 0.062, 0.108), r(0.036, 0.021, 0.022), frame(8)), S(0.008));
  // the shoulder, the forelegs laid over the edge
  C.add(ell(q(0.235, 0.13, -0.12), r(0.07, 0.1, 0.085)), S(0.03));
  for (const [x, z] of [[0.215, 0.05], [0.285, 0.02]]) {
    C.add(tube([q(x + 0.02, 0.09, -0.11), q(x + 0.02, 0.04, -0.05), q(x + 0.012, 0.028, 0.01), q(x, 0.026, z + 0.02)], [S(0.045), S(0.033), S(0.027), S(0.027)]), S(0.014));
    C.add(ell(q(x - 0.002, 0.025, z + 0.045), r(0.034, 0.024, 0.034)), S(0.008));
    for (let i = 0; i < 4; i++) C.add(ell(q(x - 0.028 + 0.0175 * i, 0.021, z + 0.074 - 0.005 * Math.abs(i - 1.5)), r(0.0105, 0.018, 0.0185)), S(0.004));
  }
  // the neck in its mane, the head turned out and forward
  C.add(ell(q(0.262, 0.2, -0.1), r(0.082, 0.092, 0.088)), S(0.03));
  const H = lionHead(), P = (x, y, z) => S3(H, x, y, z, S);
  C.add(ell(P(0, 0.02, 0), r(0.058, 0.057, 0.062), H.ax), S(0.015));
  C.add(ell(P(0, 0.034, 0.03), r(0.046, 0.032, 0.04), H.ax), S(0.012)); // the brow
  C.add(loft([[0.02, 0.04, 0.036], [0.062, 0.0365, 0.033], [0.1, 0.035, 0.0315], [0.114, 0.027, 0.024]].map(([z, w, u]) => ({ c: P(0, -0.014, z), u: H.ax[1], s: H.ax[0], rs: S(w), ru: S(u), n: 2.6 })), { capB: S(0.008) }), S(0.01));
  C.add(ell(P(0, -0.049, 0.074), r(0.024, 0.0165, 0.034), H.ax), S(0.007)); // the chin
  C.add(tube([P(0, 0.034, 0.05), P(0, 0.024, 0.085), P(0, 0.016, 0.112)], [r(0.02, 0.012), r(0.0185, 0.012), r(0.02, 0.011)], { up: H.ax[1] }), S(0.007)); // the broad bridge of the nose
  C.cut(tube([P(-0.04, -0.041, 0.056), P(-0.024, -0.037, 0.104), P(0, -0.027, 0.124), P(0.024, -0.037, 0.104), P(0.04, -0.041, 0.056)], S(0.0045)), S(0.004)); // the mouth
  C.add(ell(P(0, 0.006, 0.119), r(0.0205, 0.0125, 0.0125), H.ax), S(0.003));
  C.cut(cone(P(0, -0.004, 0.13), P(0, -0.028, 0.127), S(0.0035)), S(0.003));
  for (const s of [-1, 1]) {
    C.cut(ell(P(s * 0.011, 0.003, 0.13), r(0.0055, 0.0042, 0.007), H.ax), S(0.002));
    C.cut(ell(P(s * 0.026, 0.022, 0.06), r(0.014, 0.0095, 0.012), H.ax), S(0.005));
    C.add(ell(P(s * 0.026, 0.021, 0.054), r(0.0088, 0.0078, 0.0085), H.ax), S(0.0012));
    C.add(tube([P(s * 0.009, 0.03, 0.068), P(s * 0.026, 0.0345, 0.066), P(s * 0.041, 0.024, 0.054)], S(0.0055)), S(0.004)); // the lid
    C.add(ell(P(s * 0.0195, -0.017, 0.105), r(0.0185, 0.0165, 0.0185), H.ax), S(0.004)); // the pad of the whiskers
    C.add(ell(P(s * 0.051, 0.054, 0.0), r(0.0165, 0.0165, 0.011), H.ax), S(0.004));
    C.cut(ell(P(s * 0.051, 0.054, 0.01), r(0.01, 0.01, 0.008), H.ax), S(0.004));
  }
}
const frame = (deg) => { const a = (deg * Math.PI) / 180; return [[1, 0, 0], [0, Math.cos(a), Math.sin(a)], [0, -Math.sin(a), Math.cos(a)]]; };
/** The head of the lion: its middle and its axes (across, up, out of the muzzle), turned out to her left and a little down. */
const lionHead = () => { const z = norm([0.62, -0.1, 0.78]), x = norm(cross([0, 1, 0], z)); return { c: [0.288, 0.222, -0.035], ax: [x, cross(z, x), z] }; };
const S3 = (H, x, y, z, S) => H.c.map((c, k) => S(c + H.ax[0][k] * x + H.ax[1][k] * y + H.ax[2][k] * z));
/** Its mane: rings of flames round the face and down over the neck and the shoulder; the tuft of the tail; the block it lies on. */
function dressLion(g, F, S) {
  const H = lionHead(), rnd = prng(29);
  [[0.057, 0.014, 25, 0.07], [0.068, -0.012, 27, 0.095], [0.079, -0.04, 27, 0.11], [0.089, -0.072, 25, 0.115], [0.095, -0.11, 23, 0.11]].forEach(([r, z, n, l], k) => {
    for (let i = 0; i < n; i++) {
      const a = ((i + 0.5 * (k % 2)) / n) * Math.PI * 2 + 0.12 * (rnd() - 0.5), c = Math.sin(a), u = Math.cos(a), fall = Math.max(0, 0.45 - u) * 0.5, P = [];
      for (const [t, out] of [[0, 0.8], [0.25, 1.08], [0.5, 1.12], [0.75, 1.02], [1, 0.84]]) P.push(S3(H, c * r * out + 0.22 * l * Math.sin(t * 4.2 + i * 2.1) * t, u * r * out - l * t * fall, z + 0.012 - l * t * 0.8, S));
      const up = norm([0, 1, 2].map((q) => H.ax[0][q] * c + H.ax[1][q] * u + H.ax[2][q] * 0.25));
      lockMesh(g, F, P, S(0.0125 + 0.004 * rnd()), S(0.0085), { up, ridges: 2, cut: 0.6, root: 0.6, full: 0.4, tip: 0.05 });
    }
  });
  for (let i = 0; i < 9; i++) {
    const a = (i / 9) * Math.PI * 2;
    lockMesh(g, F, [[-0.235, 0], [-0.205, 0.016], [-0.165, 0.004]].map(([x, o]) => [S(x), S(0.06 + 0.9 * o * Math.sin(a)), S(0.107 + o * Math.cos(a) + 0.25 * (x + 0.235))]), S(0.011), S(0.006), { up: [0, Math.sin(a), Math.cos(a)], ridges: 1, root: 0.5, full: 0.5, tip: 0.1 });
  }
  part(g, 0.006, () => {
    const o = [[-0.36, -0.2], [-0.36, 0.055], [-0.33, 0.095], [-0.2, 0.095], [-0.17, 0.055], [-0.17, -0.2]].map(([x, z]) => [S(x), S(z)]);
    body(g, F, [0, 0.032].map((y) => o.map(([x, z]) => [x, S(y), z])), { k: 0.003, flip: true });
  });
}

export function model(E, { piece }) {
  const v = VIRTUES.find((e) => e.id === piece);
  if (!v) throw new Error(`which of the four? ${VIRTUES.map((e) => e.id).join(', ')}`);
  const st = { ...modelVirtue(E, { H: VIRTUE_H, ...v.o, head: { face: 'classical', ...v.o.head } }), v };
  if (piece === 'strength') {
    lion(E, (x) => x * VIRTUE_H);
    st.fine.push({ c: lionHead().c.map((x) => x * VIRTUE_H), r: 0.12 * VIRTUE_H });
  }
  return st;
}

export function trim(g, st) {
  drapeVirtue(g, st);
  // every solid she holds is a part of its own
  for (const k of ['box', 'lathe', 'tube']) g[k] = (o) => part(g, 0.003, () => Object.getPrototypeOf(g)[k].call(g, o));
  st.v.hold(g, finishOf(g, 5), st.B, (x) => x * VIRTUE_H);
  if (st.v.id === 'strength') dressLion(g, finishOf(g, 5), (x) => x * VIRTUE_H);
}
