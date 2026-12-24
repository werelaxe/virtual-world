/**
 * The artists on the walls of the New Hermitage (models by J. Halbig, V. Demut-Malinovsky's pupils and others, cast in zinc, 1840s): some thirty of them
 * stand on brackets of the upper floor and in the framed niches of the lower one. Three of them here, after photographs from the street: a young painter
 * of the Renaissance with a cloak over a short coat, an old master in a long gown with a cap and a book, a sculptor of antiquity in a mantle with mallet
 * and head. Metres of the original: 2.35 with the slab.
 */
import { settle, union, intersect, side, slab, limb, box, cone, sphere, ellipsoid, crop, staff, M3, hanging } from '../lib/roof.js';
import { saint, longHair } from '../lib/saint.js';

export async function build({ part = 'painter' } = {}) { return { painter, master, sculptor }[part](); }
const S = 1.27, stood = (f, w = 0.74, x = 0.04) => settle(union(0.01, intersect(f, side([0, 0, 0], [0, -1, 0])), slab(w, 0.07, 0.56, [x, 0.03, 0.02])), S, [0, 0.04, 0]);
const cap = () => union(0.012, ellipsoid([0.0, 0.1, -0.02], [0.125, 0.045, 0.125], M3.rotZ(-10)), ellipsoid([0, 0.075, -0.012], [0.1, 0.04, 0.105]));

function painter() {
  const g = saint({
    pose: 'stand', dress: 'armour', hair: union(0.004, crop({ size: 1.05 }), longHair({ len: 0.03 })), mantle: 'none', cape: true, capeLow: 0.4, seed: 3, up: [0.03, 1, -0.01], head: { look: [0.55, 0.12, 1], jaw: 0.7 },
    arms: { R: { at: [-0.08, 1.12, 0.26], hint: [-0.9, -0.3, -0.2], dir: [0.8, 0.2, 0.4], back: [-0.3, 0.3, 1] }, L: { at: [0.32, 0.98, 0.08], hint: [0.9, -0.1, -0.5], dir: [0, -1, 0.3], back: [1, 0, 0] } },
  });
  // the cloak is thrown over the left shoulder and falls before the arm
  const fall = hanging([[0.1, 1.46, 0.12], [0.22, 1.47, 0.08], [0.32, 1.4, 0.0], [0.34, 1.32, -0.1]], [[0.14, 0.7, 0.22], [0.32, 0.52, 0.2], [0.46, 0.5, 0.04], [0.42, 0.56, -0.16]], { n: 5, amp: 0.04, seed: 5, thick: 0.05 });
  return stood(union(0.012, g.f, fall, limb([[-0.16, 1.4, 0.13, 0.04], [0.0, 1.32, 0.17, 0.045], [0.16, 1.42, 0.13, 0.045]]), limb([[0.34, 0.02, -0.12, 0.09], [0.32, 0.4, -0.14, 0.075], [0.33, 0.7, -0.14, 0.05]])));
}
function master() {
  const g = saint({
    pose: 'stand', dress: 'robe', hair: union(0.006, cap(), crop({ n: 24 })), beard: 0.17, mantle: 'R', hem: 0.35, sleeve: 1.1, seed: 7, up: [-0.02, 1, 0.04], head: { look: [-0.35, -0.12, 1], jaw: 1 },
    arms: { R: { at: [-0.06, 1.24, 0.27], hint: [-0.9, -0.6, 0], dir: [0.5, 0.8, 0.2], back: [-0.5, 0, 1] }, L: { at: [0.26, 0.98, 0.26], hint: [0.9, -0.3, -0.4], dir: [-0.2, 0.1, 1], back: [0.9, -0.4, 0] } },
  });
  return stood(union(0.012, g.f, box([0.2, 1.05, 0.33], [0.13, 0.17, 0.03], 0.01, M3.mul(M3.rotY(20), M3.rotX(-14)))));
}
function sculptor() {
  const g = saint({
    pose: 'stand', dress: 'half', hair: 'curls', beard: 0.11, mantle: 'L', hem: 0.3, seed: 12, up: [0.03, 1, 0], head: { look: [0.5, -0.15, 1], jaw: 0.95 },
    arms: { R: { at: [-0.34, 0.94, 0.14], hint: [-0.8, 0, -0.7], dir: [0, -0.8, 0.6], back: [-1, 0, 0], kind: 'grip' }, L: { at: [0.4, 1.2, 0.16], hint: [0.9, -0.3, -0.3], dir: [0.4, -0.3, 0.8], back: [0, 1, 0] } },
  });
  const mallet = union(0.008, staff([-0.34, 0.98, 0.1], [-0.35, 0.72, 0.3], { r: 0.017 }), cone([-0.41, 0.72, 0.3], [-0.29, 0.72, 0.3], 0.05, 0.05));
  const bust = union(0.015, box([0.45, 0.36, 0.2], [0.115, 0.36, 0.115], 0.012), box([0.45, 0.73, 0.2], [0.14, 0.03, 0.14], 0.01), ellipsoid([0.45, 0.84, 0.2], [0.14, 0.08, 0.1]), cone([0.45, 0.86, 0.2], [0.45, 0.99, 0.2], 0.05, 0.05), ellipsoid([0.45, 1.06, 0.22], [0.072, 0.105, 0.085]), sphere([0.45, 1.1, 0.18], 0.085));
  return stood(union(0.012, g.f, mallet, bust), 1.0, 0.1);
}
