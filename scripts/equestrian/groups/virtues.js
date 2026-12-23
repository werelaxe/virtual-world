/**
 * The four seated bronze women of the monument to Nicholas I (R. Zaleman, 1858) in clay: one piece each, `virtues:strength`,
 * `virtues:faith`, `virtues:wisdom`, `virtues:justice`. Frame: the feet at the origin on the pier, she looks along +z.
 */
import { modelVirtue, drapeVirtue } from './seated.js';
import { gripOf } from '../lib/rider.js';
import { body, strap, finishOf } from '../lib/dress.js';
import { part } from '../lib/soup.js';
import { madd, norm, cross, dot } from '../lib/clay.js';

export const cast = { cell: 0.0095, edge: 0.014, safety: 3.5 };

const VIRTUE_H = 4.2;

/**
 * Four seated bronze women (Zaleman; said to carry the likenesses of the empress and the daughters), round from +z to +x, after
 * the prints of 1859: each sits before her scroll, the toes over the edge of the pier.
 */
const VIRTUES = [
  {
    id: 'strength',
    // Strength: a wreath of oak, a long spear slanting from her right shoulder down to her foot, the round shield behind her left hand
    o: { seed: 5, over: 1, bareMantle: true, handR: 'hold', handL: 'flat', head: { headdress: 'wreath', hair: 'bun' }, pose: { armR: { to: [-0.105, 0.6, 0.16], pole: [-0.9, -0.3, -0.5] }, armL: { to: [0.24, 0.66, 0.02], pole: [0.6, -0.2, -0.8] }, look: 24, bow: 2, lean: 2, twist: 6 }, legR: { a: 3, out: 12, b: 4, turn: 8 }, legL: { a: -3, out: 20, b: 14, turn: 22 } },
    hold(g, F, B, S) {
      const c = gripOf(B, -1), d = norm([0.42, -0.8, 0.44]);
      strap(g, F, null, [madd(c, d, -S(0.42)), c, madd(c, d, S(0.34))], S(0.014), S(0.007), { free: true, up: [0.6, 0.2, -0.7], n: 3 });
      blade(g, F, madd(c, d, S(0.33)), d, [0.6, 0.2, -0.7], S(0.15), S(0.024));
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
    // Justice: a diadem, the right arm held out on the hilt of a sword that stands on its point, the scales hanging from the hand on her knee
    o: { seed: 23, over: 1, handR: 'hold', handL: 'fist', head: { headdress: 'diadem', hair: 'parted' }, pose: { armR: { to: [-0.29, 0.69, 0.14], pole: [-0.3, -0.9, -0.3] }, armL: { to: [0.05, 0.61, 0.2], pole: [0.9, -0.3, -0.3] }, look: 12, bow: 1, lean: -1, tilt: 2 }, legR: { a: -2, out: 18, b: 13, turn: 20 }, legL: { a: 4, out: 10, b: 0, turn: 10 } },
    hold(g, F, B, S) {
      const c = gripOf(B, -1), top = c[1] + S(0.05), ln = top - S(0.012);
      blade(g, F, [c[0], top - S(0.115), c[2]], [0, -1, 0], [0.5, 0, 0.86], ln - S(0.115), S(0.0145), 1);
      g.push().at(c[0], 0, c[2]).rotY(-30);
      g.box({ w: S(0.092), h: S(0.013), d: S(0.015), y: top - S(0.122) });
      g.lathe({ profile: [[S(0.0085), top - S(0.11)], [S(0.011), top - S(0.06)], [S(0.0085), top - S(0.018)], [S(0.018), top - S(0.008)], [S(0.018), top + S(0.008)], [0, top + S(0.02)]], segments: 24 });
      g.pop();
      const h = gripOf(B, 1);
      g.box({ w: S(0.17), h: S(0.008), d: S(0.008), x: h[0], y: h[1] - S(0.012), z: h[2] + S(0.02) });
      for (const s of [-1, 1]) {
        const e = [h[0] + s * S(0.082), h[1] - S(0.01), h[2] + S(0.022)], y = e[1] - S(s > 0 ? 0.085 : 0.1), z = e[2] + S(0.035);
        for (const k of [-1, 0, 1]) g.tube({ path: [e, [e[0] + k * S(0.035), y, z + (k ? 0 : S(0.03))]], r: S(0.0028), segments: 12 });
        g.lathe({ profile: [[0, y - S(0.014)], [S(0.026), y - S(0.01)], [S(0.04), y], [S(0.036), y], [0, y - S(0.008)]], x: e[0], z, segments: 48 });
      }
    },
  },
];

/** A blade from `p` along `d`, `l` long, `w` half wide, a ridge on each side; `straight` 0..1: how far its edges run parallel. */
function blade(g, F, p, d, up, l, w, straight = 0) {
  const X = norm(cross(d, up)), N = norm(cross(X, d)), rows = straight ? [[0, 1], [0.93, 0.8], [1, 0.02]] : [[0, 0.4], [0.3, 1], [1, 0.03]];
  body(g, F, rows.map(([t, a]) => [[-1, 0], [0, 0.32], [1, 0], [0, -0.32]].map(([x, z]) => madd(madd(madd(p, d, l * t), X, w * a * x), N, w * a * z))), { k: 0.001 });
}

export function model(E, { piece }) {
  const v = VIRTUES.find((e) => e.id === piece);
  if (!v) throw new Error(`which of the four? ${VIRTUES.map((e) => e.id).join(', ')}`);
  return { ...modelVirtue(E, { H: VIRTUE_H, ...v.o, head: { face: 'classical', ...v.o.head } }), v };
}

export function trim(g, st) {
  drapeVirtue(g, st);
  // every solid she holds is a part of its own
  for (const k of ['box', 'lathe', 'tube']) g[k] = (o) => part(g, 0.003, () => Object.getPrototypeOf(g)[k].call(g, o));
  st.v.hold(g, finishOf(g, 5), st.B, (x) => x * VIRTUE_H);
}
