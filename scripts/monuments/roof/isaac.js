/**
 * The bronze that stands on St Isaac's (I. Vitali, 1841-1846, electroplated and cast): the angels with the gas lamps on the corners of the
 * attic, the evangelists on the tops of the four pediments, the apostles on their ends and the angels of the balustrade over the colonnade.
 * Metres of the original.
 */
import { settle, body, clad, limb, ellipsoid, union, add, intersect, side, move, scale, lathe, slab, staff, cone, box, torus, sphere, roll, hanging, V, M3, D, hash, noise3, flipX, offset } from '../lib/roof.js';
import { pinned, folded as fold, soaring, cloaked } from '../../chariots/lib/lady.js';
import { saint } from '../lib/saint.js';

export async function build({ part = 'lamp' } = {}) { return { lamp, matthew, john, mark, luke, peter, paul, andrew, elder, watch, guard }[part](); }
/** A folded wing, its feathers thick enough for a figure that is seen from the street 30 m below. */
const folded = (o) => offset(fold(o), 0.009);
/** The seated evangelists and the standing apostles are of one size: 3.5 m if they all stood. */
const EV = 1.95;
const book = (c, w, h, R, t = 0.035) => box(c, [w / 2, h / 2, t], 0.008, R);

/** One of the two angels that kneel round the lamp: turned to it, both hands on its stem, the wing swept out and down to the plinth. */
function kneeler() {
  const { f, b } = saint({
    pose: 'adore', female: true, hair: 'long', mantle: 'none', sash: 'L', sleeve: 0.7, seed: 4, head: { look: [0.25, 0.3, 1] },
    up: [0, 1, 0.08], arms: { L: { at: [0.1, 1.42, 0.44], hint: [0.9, -0.5, 0], dir: [-0.2, 1, 0.3], back: [0.7, 0, -0.6] }, R: { at: [-0.12, 1.02, 0.5], hint: [-0.9, -0.5, 0], dir: [0.2, 0.5, 0.8], back: [-0.8, 0, -0.5] } },
  });
  const train = hanging([b.at, V.add(b.at, [0.15, 0.06, -0.12]), V.add(b.at, [0, 0.12, -0.19]), V.add(b.at, [-0.15, 0.06, -0.12])].slice(1), [[0.36, 0.02, -0.5], [0, 0.02, -0.78], [-0.36, 0.02, -0.5]], { n: 6, amp: 0.05, seed: 3, thick: 0.05 });
  const w = soaring({ len: 1.02, thick: 0.02 }), sh = (s) => V.add(b.neck, [0.09 * s, -0.08, -0.13]);
  // from the shoulder up over the head, then the long feathers sweep out and down behind
  const wl = pinned(folded({ len: 1.1, wide: 0.36 }), V.add(sh(1), [0, 0.1, 0]), [0.32, 0.72, 0.62], [0.72, 0.1, -0.75], 1.18), wr = pinned(folded({ len: 1.1, wide: 0.36 }), V.add(sh(-1), [0, 0.1, 0]), [-0.32, 0.72, 0.62], [-0.72, 0.1, -0.75], 1.18);
  void w;
  return add(f, [[train, 0.02], [wl, 0.02], [wr, 0.02]]);
}
function lamp() {
  const k = 2.75, L = [];
  let f = lathe([[0, 0.62], [0.35, 0.62], [0.5, 0.5], [1.0, 0.42], [1.2, 0.36], [1.35, 0.42], [1.5, 0.33], [2.2, 0.27], [3.9, 0.3], [4.6, 0.26], [4.75, 0.36], [4.9, 0.3], [5.2, 0.24], [5.45, 0.3], [5.62, 0.62], [5.8, 0.82], [5.95, 0.84], [6.05, 0.5], [6.2, 0.12]]);
  for (let i = 0; i < 12; i++) { const a = i * 30 * D; L.push([cone([Math.sin(a) * 0.28, 1.6, Math.cos(a) * 0.28], [Math.sin(a) * 0.27, 4.55, Math.cos(a) * 0.27], 0.05, 0.05), 0.02]); }
  f = add(f, L);
  const a = scale(kneeler(), k);
  // the two look at each other over the lamp; both turn a little to the street
  return union(0.02, f, move(a, M3.rotY(-72), [1.72, 0.0, 0.1]), move(flipX(a), M3.rotY(72), [-1.72, 0.0, 0.1]), box([0, -0.2, 0], [3.0, 0.22, 1.5], 0.04));
}

/** St Matthew: old, bald, on a block, the stylus at his chin, the tablet on the left knee; a tall angel leans over him and points to heaven. */
function matthew() {
  const { f, b } = saint({
    pose: 'sit', hair: 'bald', beard: 0.11, mantle: 'L', hem: 0.16, seed: 2, at: [0.1, 0.6, -0.05], up: [0.03, 1, 0.06], legs: { L: { ankle: [0.3, 0.085, 0.42] }, R: { ankle: [-0.02, 0.085, 0.2] } }, head: { look: [-0.35, -0.02, 1], jaw: 1 },
    arms: { R: { at: [-0.02, 1.2, 0.3], hint: [-0.7, -0.7, 0.1], dir: [0.2, 0.9, 0.1], back: [-0.5, 0, 1], kind: 'grip' }, L: { at: [0.5, 0.86, 0.36], hint: [0.9, -0.2, -0.4], dir: [0, 0.3, 1], back: [1, 0, 0] } },
    props: [book([0.36, 0.93, 0.44], 0.36, 0.48, M3.mul(M3.rotY(20), M3.rotX(-18)), 0.024), staff([-0.02, 1.1, 0.36], [-0.03, 1.36, 0.36], { r: 0.012 })],
  });
  const g = saint({
    pose: 'stand', female: true, hair: 'long', mantle: 'none', sleeve: 0.45, low: 0.12, seed: 6, at: [0, 1.0, 0], up: [0.08, 1, 0.16], front: [0, 0, 1], legs: { L: { ankle: [0.1, 0.16, -0.1], bend: 40, toe: [0.1, -0.5, 1] }, R: { ankle: [-0.1, 0.32, -0.3], front: [-0.1, 0, 1], bend: 50, toe: [0, -0.9, 0.5] } }, head: { look: [0.45, -0.42, 0.9] },
    arms: { R: { at: [-0.26, 2.05, 0.12], hint: [-0.9, 0.2, 0.2], dir: [0.12, 1, 0], back: [-0.4, 0, -0.9] }, L: { at: [0.46, 1.42, 0.36], hint: [0.5, 0.2, -0.8], dir: [0.8, -0.3, 0.4], back: [0, 0.8, -0.3] } },
  });
  const W = (s) => pinned(folded({ len: 1.2, wide: 0.34 }), V.add(g.b.neck, [0.07 * s, 0.02, -0.12]), [0.3 * s, 0.94, 0.05], [0.55 * s, 0.12, -0.85], 1.1), point = cone(V.mad([-0.25, 2.12, 0.12], [0.1, 1, 0], 0.02), [-0.235, 2.26, 0.12], 0.014, 0.012);
  const angel = move(add(g.f, [[W(1), 0.02], [W(-1), 0.02], [point, 0.008]]), M3.rotY(48), [-0.45, 0.02, -0.12]);
  const rock = union(0.05, box([0.12, 0.26, -0.1], [0.27, 0.26, 0.24], 0.02), ellipsoid([-0.15, 0.1, -0.05], [0.42, 0.2, 0.3]));
  return settle(union(0.012, f, angel, intersect(rock, side([0, 0, 0], [0, -1, 0])), slab(1.25, 0.12, 0.92, [-0.05, 0.02, 0.05])), EV, [0, 0.1, 0]);
}

/** The eagle on its block: breast out, head thrown up to the saint, the wings half open, their joints high, the feathers sweeping back below its feet. */
function eagle() {
  const w = folded({ len: 0.85, wide: 0.3 });
  return union(0.02, ellipsoid([0, 0.3, 0.02], [0.13, 0.22, 0.14], M3.rotX(-14)), ellipsoid([0, 0.5, 0.05], [0.085, 0.14, 0.09]), ellipsoid([0.02, 0.63, 0.07], [0.058, 0.06, 0.075], M3.rotX(-24)), limb([[0.03, 0.66, 0.12, 0.034], [0.05, 0.69, 0.18, 0.024], [0.055, 0.665, 0.205, 0.008]]), ...[1, -1].map((s) => pinned(w, [0.08 * s, 0.42, 0.0], [0.5 * s, 0.86, 0.1], [0.86 * s, -0.15, -0.5], 0.85)), ...[1, -1].map((s) => cone([0.075 * s, 0.2, 0.05], [0.08 * s, 0.02, 0.07], 0.06, 0.035)), ellipsoid([0, 0.02, -0.16], [0.09, 0.22, 0.05], M3.rotX(26)));
}
/** St John: young, long hair, the face turned to the eagle at his right hand, that arm lifted to heaven; a scroll over the other knee. */
function john() {
  const { f } = saint({
    pose: 'sit', hair: 'long', mantle: 'L', hem: 0.12, seed: 5, sleeve: 0.12, at: [0.08, 0.62, -0.06], up: [0.05, 1, -0.02], legs: { L: { ankle: [0.32, 0.085, 0.42] }, R: { ankle: [-0.06, 0.085, 0.16] } }, head: { look: [-1, 0.12, 0.45] },
    arms: { R: { at: [-0.5, 1.72, 0.22], el: [-0.4, 1.38, 0.2], hint: [-0.6, -0.8, 0], dir: [0.08, 1, 0], back: [-0.6, 0, -0.8] }, L: { at: [0.52, 0.84, 0.28], hint: [0.9, -0.2, -0.6], dir: [-0.2, -0.3, 1], back: [0.7, 0.7, 0] } },
    props: [union(0.01, cone([0.5, 0.78, 0.26], [0.5, 0.78, 0.5], 0.045, 0.045), box([0.36, 0.8, 0.4], [0.15, 0.09, 0.012], 0.006, M3.rotX(80)))],
  });
  const perch = union(0.03, box([-0.52, 0.17, 0.02], [0.17, 0.2, 0.17], 0.02));
  return settle(union(0.012, f, move(scale(eagle(), 1.05), M3.rotY(35), [-0.56, 0.36, 0.02]), perch, box([0.08, 0.28, -0.12], [0.3, 0.28, 0.24], 0.02), slab(1.25, 0.12, 0.9, [-0.06, 0.02, 0.05])), EV, [0, 0.1, 0]);
}

/** A beast at rest beside an evangelist: the lion or the calf. Head along +x. */
function beast(lion) {
  const L = [ellipsoid([-0.05, 0.3, 0], [0.46, 0.19, 0.17]), ellipsoid([0.28, 0.36, 0], [0.22, 0.23, 0.18]), ellipsoid([-0.4, 0.27, 0.03], [0.2, 0.2, 0.19]), limb([[0.35, 0.18, 0.14, 0.08], [0.62, 0.08, 0.16, 0.055], [0.76, 0.06, 0.16, 0.06]]), limb([[0.35, 0.18, -0.14, 0.08], [0.62, 0.08, -0.12, 0.055], [0.76, 0.06, -0.12, 0.06]]), limb([[-0.42, 0.2, 0.17, 0.1], [-0.15, 0.1, 0.22, 0.06], [0.02, 0.06, 0.22, 0.05]]), limb([[-0.58, 0.25, 0, 0.03], [-0.75, 0.12, 0.08, 0.022], [-0.62, 0.05, 0.22, 0.03]])];
  if (lion) { L.push(ellipsoid([0.5, 0.72, 0.03], [0.14, 0.13, 0.12]), ellipsoid([0.63, 0.67, 0.03], [0.09, 0.07, 0.075])); for (let i = 0; i < 26; i++) { const a = i * 2.4, y = 1 - 2 * (i + 0.5) / 26, r = Math.sqrt(1 - y * y), d = [-0.35 + 0.4 * Math.cos(a) * r, y, Math.sin(a) * r]; L.push(limb([[0.42 + d[0] * 0.12, 0.66 + d[1] * 0.16, 0.03 + d[2] * 0.14, 0.06], [0.38 + d[0] * 0.2, 0.6 + d[1] * 0.26, 0.03 + d[2] * 0.2, 0.025]])); } }
  else L.push(cone([0.38, 0.45, 0], [0.55, 0.7, 0.02], 0.15, 0.1), ellipsoid([0.62, 0.72, 0.03], [0.17, 0.09, 0.09], M3.rotZ(-24)), ellipsoid([0.75, 0.65, 0.03], [0.065, 0.055, 0.065]), ...[1, -1].flatMap((s) => [limb([[0.52, 0.8, 0.03 + 0.06 * s, 0.025], [0.5, 0.88, 0.03 + 0.13 * s, 0.018], [0.53, 0.95, 0.03 + 0.12 * s, 0.006]]), ellipsoid([0.5, 0.74, 0.03 + 0.15 * s], [0.03, 0.025, 0.07])]));
  return union(0.03, ...L);
}
/** St Mark writes in the great book on his knee, the lion lies at his feet and looks up. */
function mark() {
  const { f } = saint({
    pose: 'sit', hair: 'curls', beard: 0.08, mantle: 'L', hem: 0.16, seed: 8, at: [0.02, 0.64, -0.08], up: [-0.02, 1, 0.1], legs: { L: { ankle: [0.2, 0.085, 0.3] }, R: { ankle: [-0.16, 0.085, 0.4] } }, head: { look: [-0.12, -0.35, 1], jaw: 1 },
    arms: { R: { at: [-0.1, 1.04, 0.38], hint: [-0.9, -0.3, -0.2], dir: [0.7, -0.3, 0.5], back: [-0.2, 0.9, 0.2], kind: 'grip' }, L: { at: [0.3, 0.96, 0.36], hint: [0.9, -0.3, -0.3], dir: [-0.3, 0, 1], back: [0.8, 0, 0] } },
    props: [book([0.1, 0.96, 0.43], 0.46, 0.36, M3.rotX(-52), 0.03), staff([-0.05, 1.0, 0.42], [-0.13, 1.24, 0.4], { r: 0.011 })],
  });
  return settle(union(0.012, f, move(beast(true), M3.rotY(-158), [0.52, 0.03, 0.24]), box([0.02, 0.28, -0.12], [0.3, 0.29, 0.24], 0.02), slab(1.6, 0.12, 1.0, [0.12, 0.02, 0.08])), EV, [0, 0.1, 0]);
}
/** St Luke shows the icon he has painted; the calf lies at his other side. */
function luke() {
  const { f } = saint({
    pose: 'sit', hair: 'curls', beard: 0.06, mantle: 'R', hem: 0.18, seed: 11, at: [-0.02, 0.62, -0.06], up: [-0.05, 1, 0], legs: { L: { ankle: [0.16, 0.085, 0.42] }, R: { ankle: [-0.18, 0.085, 0.24] } }, head: { look: [0.5, 0.05, 1], jaw: 0.9 },
    arms: { L: { at: [0.36, 1.12, 0.3], hint: [0.8, -0.6, -0.2], dir: [0.1, 0.9, 0.4], back: [0.9, 0, -0.2] }, R: { at: [-0.3, 0.92, 0.24], hint: [-0.9, 0, -0.5], dir: [0.4, -0.1, 1], back: [-0.5, 0.8, 0], kind: 'grip' } },
    props: [book([0.28, 1.0, 0.43], 0.34, 0.48, M3.mul(M3.rotY(16), M3.rotX(-10)), 0.022)],
  });
  return settle(union(0.012, f, move(beast(false), M3.rotY(-24), [-0.55, 0.03, 0.14]), box([-0.02, 0.27, -0.12], [0.3, 0.28, 0.24], 0.02), slab(1.65, 0.12, 0.95, [-0.16, 0.02, 0.05])), EV, [0, 0.1, 0]);
}

const stood = (f, w = 0.72) => settle(union(0.01, f, slab(w, 0.1, 0.62, [0, 0.03, 0.02])), EV, [0, 0.07, 0]);
/** St Peter with the keys lifted and a book. */
function peter() {
  const key = union(0.004, staff([-0.33, 1.2, 0.33], [-0.3, 1.52, 0.33], { r: 0.014 }), torus([-0.335, 1.15, 0.33], 0.05, 0.014, M3.rotX(90)), box([-0.26, 1.48, 0.33], [0.045, 0.035, 0.012]), staff([-0.36, 1.2, 0.33], [-0.42, 1.5, 0.33], { r: 0.014 }), box([-0.46, 1.45, 0.33], [0.045, 0.035, 0.012]));
  return stood(saint({ pose: 'stand', hair: 'curls', beard: 0.07, mantle: 'L', hem: 0.42, seed: 3, head: { look: [-0.3, 0.05, 1], jaw: 1 }, arms: { R: { at: [-0.32, 1.2, 0.27], hint: [-0.7, -0.6, -0.3], dir: [0.1, 0.4, 0.9], back: [-1, 0, 0.2], kind: 'grip' }, L: { at: [0.24, 1.08, 0.2], hint: [0.8, -0.4, -0.5], dir: [-0.5, 0.1, 0.8], back: [0.6, -0.6, 0] } }, props: [key, book([0.2, 1.16, 0.22], 0.2, 0.27, M3.mul(M3.rotY(20), M3.rotZ(-14)))] }).f);
}
/** St Paul with the long sword on its point. */
function paul() {
  const sword = union(0.004, cone([0.34, 1.12, 0.3], [0.36, 0.1, 0.34], 0.03, 0.02), box([0.338, 1.14, 0.3], [0.13, 0.02, 0.022]), cone([0.338, 1.14, 0.3], [0.334, 1.34, 0.29], 0.018, 0.018), sphere([0.333, 1.37, 0.29], 0.034));
  return stood(saint({ pose: 'stand', hair: 'bald', beard: 0.13, mantle: 'R', hem: 0.36, seed: 7, head: { look: [0.35, 0, 1], jaw: 1 }, arms: { L: { at: [0.33, 1.22, 0.25], hint: [0.8, -0.4, -0.5], dir: [0.2, -0.5, 0.7], back: [0.2, 0.9, 0.3], kind: 'grip' }, R: { at: [-0.06, 1.2, 0.22], hint: [-0.9, -0.5, 0], dir: [0.9, 0.2, 0.2], back: [0, 0.2, 1] } }, props: [sword] }).f, 0.85);
}
/** St Andrew before his slanting cross. */
function andrew() {
  const c = [0.05, 0.92, -0.2], beam = (s) => box(c, [0.055, 1.02, 0.045], 0.01, M3.rotZ(33 * s));
  return stood(saint({ pose: 'stand', hair: 'long', beard: 0.12, mantle: 'L', hem: 0.4, seed: 12, head: { look: [0.2, 0.2, 1], jaw: 1 }, arms: { L: { at: [0.47, 1.34, -0.08], hint: [0.9, -0.5, 0], dir: [0.4, 0.8, 0], back: [0.8, -0.3, 0.4] }, R: { at: [-0.34, 1.02, 0.2], hint: [-0.8, -0.2, -0.6], dir: [-0.4, 0.1, 0.9], back: [0, -1, 0] } }, props: [beam(1), beam(-1)] }).f, 1.0);
}
/** One of the other apostles: a hand on the breast, a book held low, or (turned) a staff. */
function elder() {
  return stood(saint({ pose: 'step', hair: 'curls', beard: 0.1, mantle: 'R', hem: 0.4, seed: 15, at: [0, 0.9, 0], head: { look: [-0.45, 0.1, 1], jaw: 1 }, arms: { R: { at: [-0.5, 1.38, 0.24], hint: [-0.6, -0.8, 0], dir: [-0.6, 0.6, 0.5], back: [0.3, 0.5, -0.8] }, L: { at: [0.28, 1.0, 0.18], hint: [0.9, 0, -0.5], dir: [-0.3, -0.2, 0.9], back: [0.9, 0, 0.3] } }, props: [book([0.3, 0.97, 0.3], 0.06, 0.32, M3.rotX(12), 0.12)] }).f, 0.8);
}

/** Two angels of the balustrade: one prays with bent head, one plays the pipe or holds a wreath. */
function watch() {
  const g = saint({ pose: 'stand', female: true, hair: 'long', mantle: 'none', sash: 'L', sleeve: 0.8, seed: 9, head: { look: [0.12, -0.35, 1] }, arms: { L: { at: [0.03, 1.25, 0.24], hint: [0.9, -0.6, 0], dir: [-0.3, 0.9, 0.2], back: [0.9, 0.2, 0] }, R: { at: [-0.03, 1.22, 0.24], hint: [-0.9, -0.6, 0], dir: [0.3, 0.9, 0.2], back: [-0.9, 0.2, 0] } } });
  return withWings(g, 0.45);
}
function guard() {
  const g = saint({ pose: 'stand', female: true, hair: 'long', mantle: 'R', noFall: true, hem: 0.5, sleeve: 0.5, seed: 13, head: { look: [-0.5, 0.12, 1] }, arms: { L: { at: [0.3, 1.02, 0.12], hint: [0.8, 0, -0.6], dir: [0, -0.8, 0.5], back: [1, 0, 0], kind: 'grip' }, R: { at: [-0.2, 1.47, 0.3], hint: [-0.9, -0.4, 0], dir: [0.3, 0.7, 0.3], back: [-0.6, 0, -0.6], kind: 'grip' } }, props: [cone([-0.02, 1.6, 0.16], [-0.24, 1.34, 0.62], 0.018, 0.03)] });
  return withWings(g, 0.8);
}
function withWings(g, open) {
  const W = (s) => pinned(folded({ len: 0.95, wide: 0.3 }), V.add(g.b.neck, [0.06 * s, 0.02, -0.12]), [0.25 * s, 0.95, 0], [open * s, 0.12, -0.75], 1.05);
  return settle(union(0.01, add(g.f, [[W(1), 0.02], [W(-1), 0.02]]), slab(0.66, 0.1, 0.6, [0, 0.03, 0])), 1.88, [0, 0.07, 0]);
}
void [body, clad, roll, noise3, hash, cloaked];
