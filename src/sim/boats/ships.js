/**
 * More vessels (life.md 8.1, 8.5), as models.js: the catamaran to Kronstadt, the boats of the river services, jet skis, and the
 * guests that lie in the Neva: a sail-training barque and the grey ships of Navy Day, dressed overall. DOM-free, bow -Z.
 */
import { CODE, CREW, hull, house, rail, flag, names, lifebuoy, fenders, navLights } from './kit.js';
import { sitter, skipper, stander, ports } from './models.js';

/* ----------------------------------------------------------------------------------------------- under way */

/** Twin slim hulls, a glazed saloon across them, a wheelhouse above (life.md 8.1: 25-30 × 9 × 6). */
export function catamaran(g, t, lod, rng) {
  const L = t.length, H = t.beam / 2, deck = 2.05;
  let hl = null;
  for (const s of [-1, 1]) {
    const v0 = g.p.length;
    const h = hull(g, lod, { L, B: 2.7, fb: 1.75, dr: t.draught, bow: 0.36, bp: 1.8, bq: 1.3, stern: 0.08, transom: 0.92, rake: 2.6, sheer: 0.55, band: 0.4, decks: null, deckHex: 0xd9d9d4, deckCode: CODE.PLAIN, bottom: 0x24406a, boot: 0x1b2c44, strake: 0.05, bowFlare: 0.3 });
    for (let i = v0; i < g.p.length; i += 3) g.p[i] += s * (H - 1.35);
    // names and lights follow the outer sides
    hl = { at: (z, y) => H - 1.35 + h.at(z, y), top: h.top, bow: h.bow };
  }
  // the bridge between the hulls, its rounded front edge
  g.set(0xf2f2ee, CODE.PLAIN);
  const zf = -L / 2 + 5.2, zb = L / 2 - 0.6;
  g.box(-H + 0.12, 1.2, zf + 1.2, H - 0.12, deck, zb);
  g.quad([-H + 0.5, 1.45, zf + 1.2], [H - 0.5, 1.45, zf + 1.2], [H - 0.9, deck, zf], [-H + 0.9, deck, zf], 0, -0.6, -1);
  g.quad([-H + 0.9, deck, zf], [H - 0.9, deck, zf], [H - 0.12, deck, zf + 1.3], [-H + 0.12, deck, zf + 1.3], 0, 1, 0);
  g.set(0x9c958a, CODE.DECK);
  g.quad([-H + 0.14, deck + 0.012, 9.2], [H - 0.14, deck + 0.012, 9.2], [H - 0.14, deck + 0.012, zb], [-H + 0.14, deck + 0.012, zb], 0, 1, 0);
  // the saloon: a raked front, a long dark band of glass
  house(g, lod, { plan: [[2.6, zf + 1.2, 0.8], [3.7, zf + 2.4, 0.5], [H - 0.42, zf + 4.6, 0.12], [H - 0.42, 9.2, 0]], y0: deck, ys: deck + 0.72, yh: deck + 1.72, yr: deck + 2.12, yc: deck + 2.3, lean: 0.1, pane: 1.5, pillar: 0.07, over: 0.06, fascia: 0.12, fasciaCode: CODE.BAND, glass: CODE.WINDOW });
  // wheelhouse, exhausts, the mast with the radar, benches on the roof for the brave
  house(g, lod, { plan: [[1.0, -4.6, 0.55], [1.6, -3.9, 0.35], [1.75, -2.9, 0.08], [1.75, -0.4, 0]], y0: deck + 2.2, ys: deck + 2.62, yh: deck + 3.3, yr: deck + 3.42, yc: deck + 3.55, lean: 0.12, pane: 0.9, pillar: 0.07, over: 0.12, fascia: 0.08, see: true });
  skipper(g, lod, rng, 0.3, deck + 1.62, -2.8, { height: 1.6 });
  g.set(0xd8d8d4, CODE.METAL);
  if (lod < 2) {
    g.tube([[-0.5, deck + 3.5, -1.2], [0, t.height - 0.05, -0.8], [0.5, deck + 3.5, -1.2]], 0.045, 5);
    g.set(0xf2f1ec, CODE.PLAIN);
    g.box(-0.7, t.height - 0.42, -1.0, 0.7, t.height - 0.3, -0.75);
    for (const s of [-1, 1]) {
      g.set(0xe4e4e0, CODE.PLAIN);
      g.box(s * 3.4 - 0.45, deck + 2.15, 6.6, s * 3.4 + 0.45, deck + 2.75, 8.4, 'b');
      rail(g, lod, [[s * (H - 0.2), deck, 9.4], [s * (H - 0.2), deck, zb - 0.1], [s * 0.7, deck, zb - 0.1]], 1.0, 1.2, { wires: 2 });
      rail(g, lod, [[s * 1.1, deck, zf + 0.35], [s * (H - 0.9), deck, zf + 0.5], [s * (H - 0.3), deck, zf + 2.0]], 0.95, 1.2, { wires: 2 });
      lifebuoy(g, lod, s * (H - 0.24), deck + 0.5, 11.2);
    }
    for (const [x, z] of [[-1.8, 11.2], [1.4, 12.0], [2.6, 10.6]]) stander(g, lod, rng, 40 + Math.round(z), x, deck, z, z * 1.7, { coarse: true });
  }
  if (lod < 2) names(g, hl, -7.8, 3.6, 0.95, 1.35, lod);
  flag(g, lod, 0, deck, zb - 0.15, 0.7, 1.7);
  navLights(g, lod, 1.85, deck + 3.2, -3.2, [deck + 1.3, zb], [t.height, -0.8]);
  return { deck };
}

/** A blue flashing lamp and its bar on a roof. */
function beacon(g, lod, x, y, z, w = 0.9) {
  g.set(0x2a5cd8, CODE.PLAIN);
  g.box(x - w / 2, y, z - 0.1, x + w / 2, y + 0.14, z + 0.1, 'b');
  void lod;
}

/** The launch of the river police: grey-blue hull, a white cabin, the blue lamps, the word on its sides (life.md 8.1). */
export function police(g, t, lod, rng) {
  const L = t.length, B = t.beam, fb = 1.05;
  const hl = hull(g, lod, { L, B, fb, dr: t.draught, bow: 0.42, bp: 1.9, bq: 1.4, stern: 0.12, transom: 0.92, rake: 1.5, sheer: 0.5, band: 0.32, bandHex: 0xf2f2ee, bandCode: CODE.PLAIN, decks: [{ z0: -L / 2, z1: 2.4, y: 0.95, hex: 0x9aa4ab, code: CODE.PLAIN }, { z0: 2.4, z1: L / 2, y: 0.45, hex: 0x6d757b, code: CODE.PLAIN }], bottom: 0x1a2430, boot: 0x1a2430, strake: 0.09, capCode: CODE.PLAIN, cap: 0xc9ced2 });
  house(g, lod, { plan: [[0.62, -2.5, 0.7], [1.08, -1.9, 0.4], [1.2, -0.9, 0.1], [1.2, 2.3, 0]], y0: 0.95, ys: 1.62, yh: 2.32, yr: 2.5, yc: 2.62, lean: 0.08, pane: 0.95, pillar: 0.09, over: 0.14, fascia: 0.08, see: true, hex: 0xf0f1f0 });
  g.set(0x1d3f8a, CODE.PLAIN);
  for (const s of [-1, 1]) g.quad([s * 1.225, 1.2, -0.7], [s * 1.225, 1.2, 2.2], [s * 1.2, 1.46, 2.2], [s * 1.2, 1.46, -0.7], s, 0, 0);
  skipper(g, lod, rng, 0.35, 0.5, -0.5, { height: 1.72 });
  beacon(g, lod, 0, 2.6, 0.2, 1.1);
  if (lod < 2) {
    g.set(0xd8dade, CODE.METAL);
    g.tube([[-0.9, 2.55, 1.6], [-0.7, 3.2, 1.8], [0.7, 3.2, 1.8], [0.9, 2.55, 1.6]], 0.035, 5);
    g.tube([[0, 3.2, 1.8], [0, t.height - 0.02, 1.8]], 0.025, 4);
    g.set(0xf2f1ec, CODE.PLAIN);
    g.cyl(0, 3.16, 1.8, 0.27, 0.16, 10, 'y');
    rail(g, lod, [[-1.35, 1.0, 0.2], [-1.25, 1.12, -2.2], [-0.62, 1.42, -4.4], [0, 1.52, -5.5], [0.62, 1.42, -4.4], [1.25, 1.12, -2.2], [1.35, 1.0, 0.2]], 0.62, 1.1);
    fenders(g, lod, hl, [-1.2, 1.4, 3.8], 0.6, 'rope');
    lifebuoy(g, lod, -1.24, 1.55, 1.9);
    stander(g, lod, rng, CREW, -0.55, 0.45, 3.5, -0.5, { crew: 0x1c2940, coarse: true });
    g.set(0x1a1c1f, CODE.PLAIN);
    for (const s of [-1, 1]) g.box(s * 0.62 - 0.24, 0.1, L / 2 - 0.02, s * 0.62 + 0.24, 1.25, L / 2 + 0.55);
  }
  flag(g, lod, 0, 1.05, L / 2 - 0.25, 0.4, 1.0);
  navLights(g, lod, 1.24, 2.4, -1.2, [1.5, L / 2 - 0.2], [t.height - 0.05, 1.8]);
  return { deck: 0.45 };
}

/** The rescuers: an orange rigid inflatable with white reflecting bands, a frame with the blue lamp (life.md 8.1). */
export function rescue(g, t, lod, rng) {
  const L = t.length, B = t.beam;
  hull(g, lod, { L: L - 0.4, B: B - 0.85, fb: 0.46, dr: t.draught, bow: 0.42, bp: 1.7, bq: 1.2, stern: 0.05, transom: 0.95, rake: 0.8, sheer: 0.34, band: 0.1, hullHex: 0xe9ebec, hullCode: CODE.PLAIN, bandHex: 0xe9ebec, bandCode: CODE.PLAIN, bottom: 0xe9ebec, boot: 0xe9ebec, decks: null, deckHex: 0x6a7075, deckCode: CODE.PLAIN, strake: 0 });
  const half = [];
  const nh = lod === 0 ? 10 : 7;
  for (let k = 0; k <= nh; k++) {
    const u = k / nh, q = Math.max(0, (u - 0.52) / 0.48);
    half.push([(B / 2 - 0.3) * Math.pow(Math.max(0, 1 - Math.pow(q, 2.1)), 0.62), 0.46 + 0.38 * q * q, L / 2 - 0.1 - u * (L - 0.5)]);
  }
  half[nh][0] = 0;
  const path = [...half.map(([x, q, z]) => [-x, q, z]), ...half.slice(0, nh).reverse()];
  g.set(0xffffff, CODE.HULL);
  g.tube([[path[0][0], path[0][1], L / 2 + 0.12], ...path, [path[path.length - 1][0], path[path.length - 1][1], L / 2 + 0.12]], [0.05, ...path.map(() => 0.28), 0.05], lod === 0 ? 10 : lod === 1 ? 6 : 4);
  g.set(0xf4f4f0, CODE.PLAIN);
  if (lod < 2) for (const k of [2, 4]) for (const s of [-1, 1]) {
    const a = half[k], b = half[k + 1];
    const m = (f) => [s * (a[0] + (b[0] - a[0]) * f), a[1] + (b[1] - a[1]) * f, a[2] + (b[2] - a[2]) * f];
    g.tube([m(0.3), m(0.7)], 0.29, lod === 0 ? 10 : 6);
  }
  // console with a wind screen, seats, the frame over the stern
  g.set(0xf0f1f0, CODE.PLAIN);
  g.box(-0.42, 0.46, -1.0, 0.42, 1.25, -0.4, 'b');
  if (lod < 2) {
    g.set(0x26323c, CODE.GLASS);
    g.quad([-0.4, 1.25, -0.98], [0.4, 1.25, -0.98], [0.3, 1.7, -0.7], [-0.3, 1.7, -0.7], 0, 0.3, -1);
    for (const [x, z] of [[0, 0.2], [-0.42, 1.1], [0.42, 1.1]]) {
      g.set(0x26292c, CODE.RUBBER);
      g.box(x - 0.18, 0.46, z - 0.3, x + 0.18, 1.02, z + 0.3, 'b');
      g.box(x - 0.18, 1.02, z + 0.2, x + 0.18, 1.32, z + 0.3, 'b');
    }
    g.set(0xe2571c, CODE.PLAIN);
    g.tube([[-0.95, 0.7, 2.5], [-0.8, 2.2, 2.75], [0.8, 2.2, 2.75], [0.95, 0.7, 2.5]], 0.05, 6);
    g.tube([[0, 2.2, 2.75], [0, t.height - 0.02, 2.75]], 0.022, 4);
    lifebuoy(g, lod, -0.7, 1.4, 2.62, 'z');
  }
  beacon(g, lod, 0, 2.24, 2.75, 0.8);
  const o = { act: 0.5, blanket: false, crew: 0xe2571c, spread: 0.3 };
  sitter(g, lod, rng, CREW, 0, 0.46, 0.15, 0.6, { ...o, left: [-0.14, 0.32, -0.42], right: [0.14, 0.32, -0.42], headYaw: 0 });
  sitter(g, lod, rng, CREW, -0.42, 0.46, 1.05, 0.6, { ...o, left: [-0.12, 0.26, -0.36], right: [0.12, 0.26, -0.36] });
  g.set(0x1a1c1f, CODE.PLAIN);
  for (const s of lod < 2 ? [-1, 1] : [0]) g.box(s * 0.42 - 0.2, -0.2, L / 2 - 0.05, s * 0.42 + 0.2, 1.2, L / 2 + 0.4, 'b');
  flag(g, lod, 0.45, 1.6, 2.8, 0.28, 0.7);
  navLights(g, lod, 0.82, 2.2, 2.75, [2.1, 2.8]);
  return { deck: 0.46 };
}

/** The pilot launch: a black hull with an orange house, «ЛОЦМАН» white over red (life.md 8.1). */
export function pilot(g, t, lod, rng) {
  const L = t.length, B = t.beam, fb = 1.5;
  const hl = hull(g, lod, { L, B, fb, dr: t.draught, bow: 0.42, bp: 2.0, bq: 1.5, stern: 0.14, transom: 0.86, rake: 1.7, sheer: 0.75, band: 0.24, bandHex: 0xe8e6de, bandCode: CODE.PLAIN, decks: [{ z0: -L / 2, z1: L / 2, y: 1.2, hex: 0x4d5a56, code: CODE.PLAIN }], bottom: 0x5a2420, boot: 0x5a2420, strake: 0.14, inner: 0xd9d7ce, capCode: CODE.PLAIN, cap: 0x3a3d40 });
  const orange = 0xe2571c;
  house(g, lod, { plan: [[1.1, -2.6, 0.12], [1.5, -2.0, 0.05], [1.55, -1.2, 0], [1.55, 3.6, 0]], y0: 1.2, ys: 1.95, yh: 2.4, yr: 2.72, yc: 2.8, lean: 0.02, pane: 1.2, pillar: 0.45, over: 0.1, fascia: 0.1, glass: CODE.WINDOW, hex: orange, roofHex: 0xe8e6de });
  house(g, lod, { plan: [[0.75, -2.1, -0.18], [1.2, -1.6, -0.1], [1.3, -0.8, 0], [1.3, 1.2, 0]], y0: 2.75, ys: 3.1, yh: 3.75, yr: 3.9, yc: 4.02, lean: 0.03, pane: 0.8, pillar: 0.08, over: 0.18, fascia: 0.1, see: true, hex: orange, roofHex: 0xe8e6de });
  skipper(g, lod, rng, 0.2, 2.3, -0.8, { height: 1.6 });
  g.set(0xf2f2ee, CODE.PLAIN);
  if (lod < 2) {
    // a white field on both sides for the flag «H» of the pilots: white and red halves
    for (const s of [-1, 1]) {
      const x = s * 1.575;
      g.set(0xf2f2ee, CODE.PLAIN);
      g.quad([x, 1.35, 1.6], [x, 1.35, 2.1], [x, 1.85, 2.1], [x, 1.85, 1.6], s, 0, 0);
      g.set(0xc8242c, CODE.PLAIN);
      g.quad([x, 1.35, 2.1], [x, 1.35, 2.6], [x, 1.85, 2.6], [x, 1.85, 2.1], s, 0, 0);
      rail(g, lod, [[s * (hl.at(3.8, 1.5) - 0.15), 1.5, 3.8], [s * (hl.at(0, 1.5) - 0.15), 1.5, 0], [s * (hl.at(-3.4, 1.7) - 0.12), 1.6, -3.4], [s * 0.35, 2.2, -L / 2 + 0.5]], 0.75, 1.3, { hex: 0xf2c21b });
    }
    g.set(0xd8d8d4, CODE.METAL);
    g.tube([[0, 4.0, 0.5], [0, t.height - 0.02, 0.5]], 0.05, 5);
    g.set(0xf2f1ec, CODE.PLAIN);
    g.box(-0.55, 4.12, 0.3, 0.55, 4.24, 0.5);
    g.set(0x3b4045, CODE.METAL);
    g.tube([[-0.7, 2.75, 2.6], [-0.7, 3.5, 2.7]], 0.12, 7);
    fenders(g, lod, hl, [-3.2, -1.0, 1.4, 3.8, 6.0], 0.95);
    stander(g, lod, rng, CREW, 0.9, 1.2, 5.2, 2.6, { crew: orange, coarse: true });
    lifebuoy(g, lod, 1.6, 2.1, 0.2);
    names(g, hl, -6.2, 2.4, 0.78, 1.1, lod);
  }
  flag(g, lod, 0, hl.top(L / 2), L / 2 - 0.3, 0.5, 1.2);
  navLights(g, lod, 1.34, 3.6, -1.3, [2.5, L / 2 - 0.3], [t.height - 0.1, 0.5]);
  return { deck: 1.2 };
}

/** A jet ski with its rider (life.md 8.1: 3.3 × 1.2). */
export function jetski(g, t, lod, rng) {
  const L = t.length;
  const st = [[-L / 2, 0.05, 0.3, 0.6], [-1.35, 0.34, 0.12, 0.68], [-0.85, 0.52, 0.02, 0.78], [-0.2, 0.6, 0, 0.72], [0.6, 0.6, 0, 0.46], [L / 2 - 0.05, 0.54, 0.02, 0.4]];
  const list = lod === 2 ? [st[0], st[2], st[5]] : st;
  g.set(0xffffff, CODE.HULL);
  g.sheet(list.map(([z, w, b, y]) => [[-w * 0.5, b - 0.18, z], [-w, b + 0.12, z], [-w * 0.94, b + 0.26, z], [-w * 0.45, y, z], [0, y + 0.03, z], [w * 0.45, y, z], [w * 0.94, b + 0.26, z], [w, b + 0.12, z], [w * 0.5, b - 0.18, z]]), null, [0, 0.28, 0.3]);
  g.quad([-0.5, 0.05, L / 2 - 0.05], [0.5, 0.05, L / 2 - 0.05], [0.45, 0.4, L / 2 - 0.05], [-0.45, 0.4, L / 2 - 0.05], 0, 0, 1);
  // the cowl in the second colour, the seat, the handlebar, the screen
  g.set(0xffffff, CODE.BAND);
  if (lod < 2) {
    g.sheet([[-1.25, 0.12, 0.76], [-0.85, 0.34, 0.88], [-0.5, 0.3, 0.92], [-0.25, 0.16, 0.86]].map(([z, w, y]) => [[-w, y - 0.16, z], [-w * 0.6, y, z], [0, y + 0.04, z], [w * 0.6, y, z], [w, y - 0.16, z]]), null, [0, 0.4, -0.75]);
    g.set(0x1c1e21, CODE.RUBBER);
    g.sheet([[-0.25, 0.14, 0.72], [0.0, 0.17, 0.78], [0.5, 0.19, 0.74], [0.95, 0.2, 0.8], [1.2, 0.16, 0.7]].map(([z, w, y]) => [[-w, y - 0.3, z], [-w * 0.8, y, z], [0, y + 0.03, z], [w * 0.8, y, z], [w, y - 0.3, z]]), null, [0, 0.4, 0.5]);
    g.tube([[-0.34, 1.0, -0.34], [0, 1.02, -0.42], [0.34, 1.0, -0.34]], 0.022, 5);
    g.tube([[0, 0.85, -0.55], [0, 1.02, -0.42]], 0.04, 5);
    // the rubber strake around the hull, the numbers' white flash above it
    for (const s of [1, -1]) {
      g.tube(st.map(([z, w, b], i) => [i ? s * (w + 0.01) : 0, b + 0.2, z]), 0.04, 4);
      g.set(0xf2f2ee, CODE.PLAIN);
      g.tube(st.slice(1, 5).map(([z, w, b, y]) => [s * w * 0.72, (b + 0.26 + y) / 2 + 0.03, z]), 0.035, 3);
      g.set(0x1c1e21, CODE.RUBBER);
    }
    g.set(0x222a33, CODE.GLASS);
    g.quad([-0.17, 0.94, -0.72], [0.17, 0.94, -0.72], [0.12, 1.1, -0.56], [-0.12, 1.1, -0.56], 0, 0.6, -1);
  } else g.box(-0.18, 0.5, -0.3, 0.18, 0.78, 1.1, 'b');
  const vest = rng.pick([0xd8341c, 0x1f5fa8, 0xe2a51c]);
  sitter(g, lod, rng, CREW, 0, 0.2, 0.24, 0.56, { act: 0.5, blanket: false, crew: vest, spread: 0.34, left: [-0.3, 0.2, -0.62], right: [0.3, 0.2, -0.62], headYaw: 0 });
  return { deck: 0.3 };
}

/* ---------------------------------------------------------------------------------- the guests of the river */

const SIGNALS = [[0xc8242c, 0xf2f2ee], [0x1c3f94, 0xf2f2ee], [0xf2c21b, 0x1c3f94], [0xf2f2ee, 0x1c3f94], [0xc8242c, 0xf2c21b], [0xf2c21b, 0xf2c21b], [0x1c3f94, 0xf2c21b], [0xf2f2ee, 0xc8242c], [0x1a1c1f, 0xf2c21b]];

/** Signal flags on a halyard, close together: dressed overall. At night the same line is a string of lamps. */
function dressed(g, lod, pts, size = 0.9) {
  g.set(0x3b4045, CODE.METAL);
  if (lod < 2) for (let i = 1; i < pts.length; i++) g.tube([pts[i - 1], pts[i]], 0.025, 3);
  let q = 0;
  for (let i = 1; i < pts.length; i++) {
    const [a, b] = [pts[i - 1], pts[i]];
    const len = Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]);
    const step = size * (lod === 2 ? 3.2 : 1.6), n = Math.floor(len / step);
    const W = size * (lod === 2 ? 2.4 : 1.2);
    for (let k = 0; k < n; k++, q++) {
      const f = (k + 0.4) / n;
      const p = [a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f - 0.05, a[2] + (b[2] - a[2]) * f];
      const c = SIGNALS[(q * 7) % SIGNALS.length];
      // the cloth hangs from the line and blows aft
      for (const [h, u0, u1] of lod === 0 ? [[0, 0, 0.5], [1, 0.5, 1]] : [[q & 1, 0, 1]]) {
        g.set(c[h], CODE.SIGNAL);
        for (const s of [1, -1]) g.quad([p[0], p[1] - size, p[2] + u0 * W], [p[0], p[1] - size, p[2] + u1 * W], [p[0], p[1], p[2] + u1 * W], [p[0], p[1], p[2] + u0 * W], s, 0, 0, false, [u0, 0, u1, 0, u1, 1, u0, 1]);
      }
    }
    const lamps = Math.max(1, Math.round(len / (lod === 0 ? 2.4 : 5)));
    for (let k = 0; k < lamps; k++) g.lamp(CODE.BULB, a[0] + ((b[0] - a[0]) * k) / lamps, a[1] + ((b[1] - a[1]) * k) / lamps + 0.12, a[2] + ((b[2] - a[2]) * k) / lamps, lod === 0 ? 0.13 : 0);
  }
}

/** A deckhouse with leaning walls: `z0..z1` at the foot, half width `w`, from `y` up `h`, the walls drawn in by `k` m per m. */
function block(g, hex, z0, z1, w, y, h, k = 0.12, kf = k, kb = k) {
  g.set(hex, CODE.PLAIN);
  const a = [[-w, z0], [w, z0], [w, z1], [-w, z1]];
  const b = [[-w + k * h, z0 + kf * h], [w - k * h, z0 + kf * h], [w - k * h, z1 - kb * h], [-w + k * h, z1 - kb * h]];
  const n = [[0, 0, -1], [1, 0, 0], [0, 0, 1], [-1, 0, 0]];
  for (let i = 0; i < 4; i++) {
    const j = (i + 1) % 4;
    g.quad([a[i][0], y, a[i][1]], [a[j][0], y, a[j][1]], [b[j][0], y + h, b[j][1]], [b[i][0], y + h, b[i][1]], ...n[i]);
  }
  g.quad([b[0][0], y + h, b[0][1]], [b[1][0], y + h, b[1][1]], [b[2][0], y + h, b[2][1]], [b[3][0], y + h, b[3][1]], 0, 1, 0);
}

/** A lattice or closed pyramid of a mast with its yards and aerials. */
function mast(g, lod, hex, z, y, h, w) {
  g.set(hex, CODE.PLAIN);
  block(g, hex, z - w, z + w, w * 0.9, y, h * 0.7, (w * 0.62) / (h * 0.7));
  g.set(hex, CODE.PLAIN);
  g.tube([[0, y + h * 0.68, z], [0, y + h, z]], [0.16, 0.06], lod === 2 ? 3 : 6);
  if (lod === 2) return;
  for (const f of [0.55, 0.74]) g.tube([[-w * 1.7, y + h * f, z], [w * 1.7, y + h * f, z]], 0.07, 4);
  g.box(-1.5, y + h * 0.62, z - 0.9, 1.5, y + h * 0.66, z + 0.9);
  g.set(0xd8dadb, CODE.PLAIN);
  g.box(-1.3, y + h * 0.68, z - 0.75, 1.3, y + h * 0.8, z - 0.55);
  for (const s of [-1, 1]) g.tube([[s * w * 0.9, y + h * 0.34, z - 0.2], [s * w * 0.9, y + h * 0.42, z - 0.2], [s * w * 0.9, y + h * 0.46, z - 0.2]], [0.55, 0.55, 0.1], lod === 0 ? 9 : 5, true);
}

/** A gun in its faceted house. */
function gun(g, lod, hex, z, y, s, len) {
  g.set(hex, CODE.PLAIN);
  g.cyl(0, y + 0.15 * s, z, 1.3 * s, 0.3 * s, lod === 0 ? 14 : 8, 'y');
  block(g, hex, z - 1.35 * s, z + 1.5 * s, 1.15 * s, y + 0.3 * s, 1.5 * s, 0.28, 0.5, 0.15);
  g.set(0x5a6167, CODE.METAL);
  g.tube([[0, y + 1.05 * s, z - 0.8 * s], [0, y + 1.05 * s + len * 0.12, z - 0.8 * s - len]], [0.14 * s, 0.09 * s], lod === 2 ? 3 : 7, true);
}

/** Sailors manning the side, in white (the last days before the parade). */
function manned(g, lod, rng, hl, z0, z1, y, step) {
  if (lod === 2) return;
  for (let z = z0; z <= z1; z += step) for (const s of [-1, 1]) stander(g, lod, rng, CREW, s * (hl.at(z, y) - 0.55), y, z, s > 0 ? -Math.PI / 2 : Math.PI / 2, { crew: 0xf0f0ec, coarse: true, height: 1.76, headYaw: 0 });
}

/** The corvette (life.md 8.5: grey, 60-130 m, dressed overall): a flush hull with a high bow, a stepped closed superstructure. */
export function corvette(g, t, lod, rng) {
  const L = t.length, B = t.beam, H = B / 2, fb = 4.6, grey = 0x8d979d, dark = 0x737d84;
  const hl = hull(g, lod, { L, B, fb, dr: t.draught, bow: 0.42, bp: 1.7, bq: 1.3, stern: 0.12, transom: 0.84, rake: 6.5, trake: -0.4, sheer: 2.6, sternSheer: -0.6, band: 0.3, bandHex: grey, bandCode: CODE.PLAIN, hullHex: grey, hullCode: CODE.PLAIN, decks: null, deckHex: 0x5b4a40, deckCode: CODE.PLAIN, bottom: 0x3d5a48, boot: 0x23282c, strake: 0, flare: 0.02, bowFlare: 0.5 });
  // the superstructure, in one leaning mass from the bridge to the hangar
  block(g, grey, -22, 25, H - 0.35, fb - 0.05, 3.0, 0.14, 0.45, 0.1);
  block(g, grey, -19.5, 8, H - 1.1, fb + 2.95, 2.9, 0.16, 0.4, 0.3);
  block(g, grey, -17.8, -7, H - 1.9, fb + 5.85, 2.6, 0.14, 0.32, 0.2);
  block(g, dark, 1, 12, 2.4, fb + 5.85, 3.4, 0.16);
  block(g, grey, 14, 24.6, H - 1.6, fb + 2.95, 2.8, 0.1, 0.4, 0.02);
  // the windows of the bridge, scuttles, the hangar door
  g.set(0x1e2a36, CODE.WINDOW);
  const yb = fb + 7.1, w0 = H - 2.08;
  const n = lod === 0 ? 9 : 5;
  for (let k = 0; k < n; k++) {
    const a = -w0 + 0.15 + ((2 * w0 - 0.3) * k) / n, b = a + (2 * w0 - 0.3) / n - 0.16;
    g.quad([a, yb, -17.42], [b, yb, -17.42], [b, yb + 0.85, -17.15], [a, yb + 0.85, -17.15], 0, 0.3, -1);
  }
  for (const s of [-1, 1]) for (let k = 0; k < 4; k++) {
    const z = -16.4 + k * 2.1, x = s * (H - 2.03);
    g.quad([x, yb, z], [x, yb, z + 1.7], [x - s * 0.12, yb + 0.85, z + 1.7], [x - s * 0.12, yb + 0.85, z], s, 0.1, 0);
  }
  if (lod < 2) for (const s of [-1, 1]) for (let z = -17; z < 23; z += 3.1) {
    const x = s * (H - 0.55);
    g.quad([x, fb + 1.45, z], [x, fb + 1.45, z + 0.5], [x - s * 0.06, fb + 1.95, z + 0.5], [x - s * 0.06, fb + 1.95, z], s, 0, 0);
  }
  g.set(dark, CODE.PLAIN);
  g.quad([-2.6, fb + 0.1, 24.72], [2.6, fb + 0.1, 24.72], [2.6, fb + 4.8, 24.5], [-2.6, fb + 4.8, 24.5], 0, 0, 1);
  // the deck of the helicopter with its circle
  g.set(0x3f484d, CODE.PLAIN);
  g.box(-H + 0.6, fb - 0.12, 26, H - 0.6, fb + 0.03, L / 2 - 2.5, 'b');
  if (lod < 2) {
    g.set(0xe8e8e2, CODE.PLAIN);
    const seg = lod === 0 ? 24 : 12;
    for (let k = 0; k < seg; k++) {
      const a = (k / seg) * 6.2832, b = ((k + 1) / seg) * 6.2832, zc = 37;
      g.quad([Math.cos(a) * 4.1, fb + 0.05, zc + Math.sin(a) * 4.1], [Math.cos(b) * 4.1, fb + 0.05, zc + Math.sin(b) * 4.1], [Math.cos(b) * 3.8, fb + 0.05, zc + Math.sin(b) * 3.8], [Math.cos(a) * 3.8, fb + 0.05, zc + Math.sin(a) * 3.8], 0, 1, 0);
    }
  }
  gun(g, lod, grey, -34.5, hl.top(-34.5), 1.25, 5.6);
  gun(g, lod, grey, 19.5, fb + 5.75, 0.8, 1.9);
  mast(g, lod, grey, -5.4, fb + 8.4, t.height + 0 - fb - 8.4, 2.1);
  // the radar dome, the funnels, launchers, boats in their bays
  g.set(0xc3c9cc, CODE.PLAIN);
  g.tube([[0, fb + 9.2, 7], [0, fb + 10.3, 7], [0, fb + 11.4, 7], [0, fb + 12.0, 7]], [1.0, 1.5, 1.1, 0.1], lod === 0 ? 14 : 7, true);
  if (lod < 2) {
    g.set(dark, CODE.PLAIN);
    for (const s of [-1, 1]) for (const z of [9.6, 11.4]) g.tube([[s * 3.3, fb + 6.4, z], [s * 3.6, fb + 7.7, z - 0.2], [s * 5.8, fb + 8.8, z - 0.4]], 0.42, lod === 0 ? 9 : 5, true);
    g.set(0xe2571c, CODE.PLAIN);
    for (const s of [-1, 1]) g.tube([[s * (H - 1.0), fb + 3.6, 9.6], [s * (H - 1.0), fb + 3.5, 10.4], [s * (H - 1.0), fb + 3.5, 14.6], [s * (H - 1.0), fb + 3.6, 15.6]], [0.2, 0.7, 0.7, 0.3], 7);
    for (const s of [-1, 1]) {
      const pts = [];
      for (let z = -L / 2 + 6; z <= L / 2 - 1; z += 6) if (z < -24 || z > 25) pts.push([s * (hl.at(z, hl.top(z)) - 0.15), hl.top(z), z]);
      const cut = pts.findIndex((p) => p[2] > 0);
      rail(g, lod, pts.slice(0, cut), 1.0, 2.2, { wires: 2, hex: 0xb9c0c4 });
      rail(g, lod, pts.slice(cut), 1.0, 2.2, { wires: 2, hex: 0xb9c0c4 });
      // the anchor and the number of the side
      g.set(0x2c3136, CODE.METAL);
      const q = hl.at(-L / 2 + 13, 5.0);
      g.box(s * (q + 0.1) - 0.14, 3.6, -L / 2 + 12.6, s * (q + 0.1) + 0.14, 5.0, -L / 2 + 13.5);
      digits(g, hl, s, [5, 3, 0], -L / 2 + 20, 2.2, 1.7);
    }
    manned(g, lod, rng, hl, 27, L / 2 - 4, fb + 0.04, lod === 0 ? 2.6 : 5.2);
    manned(g, lod, rng, hl, -L / 2 + 17, -26, hl.top(-30), lod === 0 ? 2.6 : 5.2);
  }
  g.set(0x2c3136, CODE.METAL);
  g.tube([[0, hl.top(-L / 2) - 1.3, -L / 2 + 1.0], [0, -0.4, -L / 2 - 4.6]], 0.09, 4);
  dressed(g, lod, [[0, hl.top(-L / 2) + 1, -L / 2 + 0.4], [0, t.height - 0.4, -5.4], [0, fb + 11.8, 7], [0, fb + 0.8, L / 2 - 1]], 0.95);
  flag(g, lod, 0, fb - 0.5, L / 2 - 0.8, 1.7, 4.2, 0, 0.18);
  flag(g, lod, 0, hl.top(-L / 2), -L / 2 + 0.8, 1.0, 2.6, 0xc8242c, 0);
  navLights(g, lod, H - 1.7, yb + 1.3, -13, [fb + 1.6, L / 2 - 0.4], [t.height - 1, -5.4]);
  return { deck: fb };
}

/** White side numbers of a warship, seven-stroke figures along the plating. */
function digits(g, hl, s, list, z0, y0, h) {
  const on = { 0: 'abcdef', 1: 'bc', 2: 'abged', 3: 'abgcd', 4: 'fgbc', 5: 'afgcd', 6: 'afgedc', 7: 'abc', 8: 'abcdefg', 9: 'abcdfg' };
  const w = h * 0.52, t = h * 0.16;
  g.set(0xf2f2ee, CODE.PLAIN);
  list.forEach((d, i) => {
    // read from the left on either side
    const base = z0 + (s < 0 ? i : list.length - 1 - i) * h * 0.86;
    const Z = (u) => (s < 0 ? base + u : base + w - u);
    const P = (u, v) => [s * (hl.at(Z(u), y0 + v) + 0.05), y0 + v, Z(u)];
    const bar = (u0, u1, v0, v1) => g.quad(P(u0, v0), P(u1, v0), P(u1, v1), P(u0, v1), s, 0, 0);
    for (const c of on[d]) {
      if (c === 'a') bar(0, w, h - t, h);
      if (c === 'g') bar(0, w, h / 2 - t / 2, h / 2 + t / 2);
      if (c === 'd') bar(0, w, 0, t);
      if (c === 'f') bar(0, t, h / 2, h);
      if (c === 'e') bar(0, t, 0, h / 2);
      if (c === 'b') bar(w - t, w, h / 2, h);
      if (c === 'c') bar(w - t, w, 0, h / 2);
    }
  });
}

/** The minesweeper: a raised forecastle, a compact house amidships, a working deck aft. */
export function sweeper(g, t, lod, rng) {
  const L = t.length, B = t.beam, H = B / 2, fb = 2.6, grey = 0x929ca2, dark = 0x727c83;
  const hl = hull(g, lod, { L, B, fb, dr: t.draught, bow: 0.44, bp: 1.9, bq: 1.4, stern: 0.12, transom: 0.86, rake: 3.6, trake: 0, sheer: 2.4, sternSheer: 0, band: 0.24, bandHex: grey, bandCode: CODE.PLAIN, hullHex: grey, hullCode: CODE.PLAIN, decks: null, deckHex: 0x5b4a40, deckCode: CODE.PLAIN, bottom: 0x3d5a48, boot: 0x23282c, strake: 0, flare: 0.03, bowFlare: 0.45 });
  block(g, grey, -15, 9, H - 0.7, fb - 0.05, 2.8, 0.06, 0.2, 0.05);
  block(g, grey, -13.4, -1.5, H - 1.2, fb + 2.75, 2.7, 0.08, 0.2, 0.12);
  block(g, dark, 0.5, 6, 1.5, fb + 2.75, 3.3, 0.12);
  g.set(0x1e2a36, CODE.WINDOW);
  const yb = fb + 4.1, w0 = H - 1.36, n = lod === 0 ? 7 : 4;
  for (let k = 0; k < n; k++) {
    const a = -w0 + 0.1 + ((2 * w0 - 0.2) * k) / n, b = a + (2 * w0 - 0.2) / n - 0.15;
    g.quad([a, yb, -13.17], [b, yb, -13.17], [b, yb + 0.85, -13.0], [a, yb + 0.85, -13.0], 0, 0.2, -1);
  }
  for (const s of [-1, 1]) for (let k = 0; k < 4; k++) {
    const x = s * (H - 1.27), z = -12.4 + k * 1.9;
    g.quad([x, yb, z], [x, yb, z + 1.4], [x - s * 0.06, yb + 0.85, z + 1.4], [x - s * 0.06, yb + 0.85, z], s, 0, 0);
  }
  if (lod < 2) for (const s of [-1, 1]) for (let z = -13; z < 8; z += 2.6) {
    const x = s * (H - 0.76);
    g.quad([x, fb + 1.4, z], [x, fb + 1.4, z + 0.42], [x, fb + 1.82, z + 0.42], [x, fb + 1.82, z], s, 0, 0);
  }
  gun(g, lod, grey, -20.5, hl.top(-20.5), 0.8, 2.6);
  mast(g, lod, grey, -4.2, fb + 5.4, t.height - fb - 5.4, 1.4);
  if (lod < 2) {
    // winches, cable drums, the crane and the davits of the working deck
    g.set(0xb8862e, CODE.PLAIN);
    g.cyl(0, fb + 1.0, 13.5, 1.0, 3.0, lod === 0 ? 14 : 8, 'x');
    g.set(dark, CODE.PLAIN);
    for (const s of [-1, 1]) {
      g.box(s * 1.8 - 0.15, fb, 12.6, s * 1.8 + 0.15, fb + 1.7, 14.4, 'b');
      g.tube([[s * 3.6, fb, L / 2 - 3], [s * 3.7, fb + 3.0, L / 2 - 2.6], [s * 3.5, fb + 3.8, L / 2 - 0.4]], 0.16, 6);
      const pts = [];
      for (let z = -L / 2 + 3.5; z <= -16; z += 3.4) pts.push([s * (hl.at(z, hl.top(z)) - 0.12), hl.top(z), z]);
      rail(g, lod, pts, 1.0, 1.7, { wires: 2, hex: 0xb9c0c4 });
      rail(g, lod, [[s * (H - 0.4), fb, 10], [s * (H - 0.55), fb, L / 2 - 1]], 1.0, 1.7, { wires: 2, hex: 0xb9c0c4 });
      digits(g, hl, s, [5, 6, 1], -L / 2 + 10.5, 1.0, 1.3);
    }
    g.tube([[0, fb, 18.5], [0, fb + 2.6, 18.5], [0, fb + 4.2, 14.5]], [0.35, 0.3, 0.12], 7);
    g.set(0xe2571c, CODE.PLAIN);
    g.tube([[2.9, fb + 3.5, 1.0], [2.9, fb + 3.4, 1.7], [2.9, fb + 3.4, 5.2], [2.9, fb + 3.5, 5.9]], [0.2, 0.6, 0.6, 0.2], 7);
    manned(g, lod, rng, hl, 10.5, L / 2 - 4, fb, lod === 0 ? 2.4 : 5);
  }
  g.set(0x2c3136, CODE.METAL);
  g.tube([[0, hl.top(-L / 2) - 1.0, -L / 2 + 0.7], [0, -0.4, -L / 2 - 3.2]], 0.08, 4);
  dressed(g, lod, [[0, hl.top(-L / 2) + 1, -L / 2 + 0.4], [0, t.height - 0.3, -4.2], [0, fb + 0.8, L / 2 - 1]], 0.8);
  flag(g, lod, 0, fb, L / 2 - 0.7, 1.3, 3.2, 0, 0.18);
  navLights(g, lod, H - 1.1, yb + 1.1, -10, [fb + 1.4, L / 2 - 0.4], [t.height - 0.8, -4.2]);
  return { deck: fb };
}

/** The submarine at anchor: a black round back, a long sail with its planes, the rudder, the crew on the casing. */
export function submarine(g, t, lod, rng) {
  const L = t.length, B = t.beam, black = 0x1b1e21;
  const st = [];
  const m = lod === 0 ? 15 : lod === 1 ? 9 : 5;
  const N = lod === 0 ? 26 : lod === 1 ? 14 : 8;
  for (let i = 0; i <= N; i++) {
    const u = i / N, z = -L / 2 + u * L;
    // a full round bow, a long tapering stern that goes under
    const f = u < 0.16 ? Math.pow(Math.sin(((u / 0.16) * Math.PI) / 2), 0.62) : u > 0.62 ? 1 - Math.pow((u - 0.62) / 0.38, 1.7) * 0.93 : 1;
    const R = (B / 2) * Math.max(0.03, f), axis = -2.75 - (u > 0.7 ? (u - 0.7) * 1.6 : 0);
    st.push([z, R, axis]);
  }
  g.set(black, CODE.PLAIN);
  g.sheet(st.map(([z, R, c]) => {
    const row = [];
    for (let k = 0; k <= m; k++) {
      const a = Math.PI * (k / m);
      // a flat casing on top of the round hull
      row.push([-Math.cos(a) * R, Math.min(c + Math.sin(a) * R * 1.02, c + R * 0.985), z]);
    }
    return row;
  }), null, [0, -8, 0]);
  // the sail: rounded in front, a fine tail
  const zs = -9, sl = 13, sh = 5.4, y0 = 1.95;
  const out = [[0, 0], [0.5, 0.62], [1.4, 1.02], [3.4, 1.22], [7.2, 1.15], [10.4, 0.72], [sl, 0.05]];
  const row = (y, k) => [...out.map(([z, w]) => [w * k, y, zs + z + (1 - k) * 2]), ...out.slice(1, -1).reverse().map(([z, w]) => [-w * k, y, zs + z + (1 - k) * 2]), [0, y, zs + (1 - k) * 2]];
  g.set(black, CODE.PLAIN);
  g.sheet([row(y0 - 0.4, 1.08), row(y0 + sh * 0.5, 1), row(y0 + sh, 0.9)], null, [0, y0 + 2, zs + 5]);
  const cap = row(y0 + sh, 0.9);
  for (let i = 1; i < out.length - 1; i++) {
    const j = cap.length - 1 - i;
    g.quad(cap[i], cap[i + 1], cap[Math.max(out.length - 1, j - 1)], cap[j], 0, 1, 0);
  }
  if (lod < 2) {
    g.set(0x9aa2a6, CODE.WINDOW);
    for (const s of [-1, 1]) for (let k = 0; k < 4; k++) g.quad([s * (0.62 + k * 0.12), y0 + sh - 0.9, zs + 0.75 + k * 0.42], [s * (0.72 + k * 0.12), y0 + sh - 0.9, zs + 1.1 + k * 0.42], [s * (0.68 + k * 0.12), y0 + sh - 0.45, zs + 1.15 + k * 0.42], [s * (0.58 + k * 0.12), y0 + sh - 0.45, zs + 0.8 + k * 0.42], s, 0.1, -0.5);
    // the planes on the sail, slots along the casing, hatches, cleats
    g.set(black, CODE.PLAIN);
    for (const s of [-1, 1]) g.sheet([[[s * 1.0, y0 + 2.6, zs + 3.2], [s * 1.0, y0 + 2.78, zs + 4.2], [s * 1.0, y0 + 2.6, zs + 5.6]], [[s * 3.6, y0 + 2.6, zs + 3.7], [s * 3.6, y0 + 2.7, zs + 4.4], [s * 3.6, y0 + 2.6, zs + 5.2]]], null, [s * 2, y0 - 5, zs + 4]);
    g.set(0x0d0f10, CODE.PLAIN);
    for (const s of [-1, 1]) for (let z = -26; z < 20; z += 1.3) if (z < zs - 1 || z > zs + sl + 1) g.quad([s * 2.95, 1.12, z], [s * 2.95, 1.12, z + 0.8], [s * 2.78, 1.34, z + 0.8], [s * 2.78, 1.34, z], s, 0.6, 0);
    g.set(0xe9e8e2, CODE.PLAIN);
    for (const z of [-22, 11]) g.torus(0, 2.16, z, 0.5, 0.05, 'y', 12, 4);
    // the crew: a file on the casing before and behind the sail
    for (let z = -25; z < 20; z += 1.7) if (z < zs - 2 || z > zs + sl + 1.5) stander(g, lod, rng, CREW, (z * 7) % 1 * 0.2, 2.12, z, -Math.PI / 2, { crew: z < -12 ? 0x16202e : 0xf0f0ec, coarse: true, height: 1.76, headYaw: 0 });
    for (const x of [-0.4, 0.4]) stander(g, lod, rng, CREW, x, y0 + sh - 0.35, zs + 2.4, 0, { crew: 0x16202e, coarse: true, headYaw: 0 });
  }
  // periscopes and aerials
  g.set(0x5b6368, CODE.METAL);
  for (const [z, h, r] of [[3.8, t.height, 0.13], [4.9, t.height - 1.0, 0.11], [6.6, t.height - 2.0, 0.16]]) g.tube([[0, y0 + sh - 0.1, zs + z], [0, h, zs + z]], r, lod === 2 ? 3 : 7, true);
  // the upright rudder at the stern
  g.set(black, CODE.PLAIN);
  block(g, black, L / 2 - 5.4, L / 2 - 2.4, 0.22, -1.2, 3.4, 0.02, 0.24, 0.02);
  dressed(g, lod, [[0, 2.4, -L / 2 + 4], [0, t.height - 0.4, zs + 3.8], [0, 2.0, L / 2 - 6]], 0.8);
  flag(g, lod, 0, y0 + sh - 0.1, zs + 9.6, 1.2, 2.6, 0, 0.15);
  navLights(g, lod, 1.15, y0 + sh - 0.8, zs + 3, [2.2, L / 2 - 3]);
  return { deck: 2.1 };
}

/** A sail-training barque (life.md 8.5: 100-117 m, masts to 50-55): a white hull, three masts, furled sails, strings of lamps. */
export function barque(g, t, lod, rng) {
  const L = 94, B = t.beam, H = B / 2, fb = 4.4;
  const hl = hull(g, lod, { L, B, fb, dr: 3.0, bow: 0.34, bp: 1.9, bq: 1.4, stern: 0.22, transom: 0.5, rake: 7.5, trake: 3.2, sheer: 1.9, sternSheer: 1.2, band: 0.3, bandHex: 0xc9a54a, bandCode: CODE.PLAIN, hullHex: 0xf2f1ec, hullCode: CODE.PLAIN, decks: null, deckHex: 0xb28f63, deckCode: CODE.DECK, bottom: 0x4a6b54, boot: 0x1d3f8a, strake: 0.1, strakeHex: 0x1d3f8a, strakeCode: CODE.PLAIN, flare: 0.0, bowFlare: 0.3 });
  // bulwark, scuttles, deckhouses in white with varnished doors
  if (lod < 2) {
    for (const s of [-1, 1]) {
      g.set(0x1e2a36, CODE.WINDOW);
      for (let z = -L / 2 + 14; z < L / 2 - 8; z += 2.2) {
        const x = s * (hl.at(z, 2.5) + 0.03);
        g.quad([x, 2.3, z - 0.2], [x, 2.3, z + 0.2], [x, 2.7, z + 0.2], [x, 2.7, z - 0.2], s, 0, 0);
      }
      const pts = [];
      for (let z = -L / 2 + 1; z <= L / 2 - 1; z += lod === 0 ? 4 : 9) pts.push([s * (Math.max(0.1, hl.at(z, hl.top(z))) - 0.12), hl.top(z), z]);
      rail(g, lod, pts, 1.05, 2, { wires: 3, hex: 0xf4f3ee, r: 0.035 });
    }
  }
  for (const [z0, z1, w, h] of [[-29, -20, 2.6, 2.4], [-10, 6, 3.0, 2.5], [20, 38, 3.4, 2.5]]) {
    g.set(0xf2f1ec, CODE.PLAIN);
    g.box(-w, fb - 0.1, z0, w, fb + h, z1, 'b');
    g.set(0xb98a4a, CODE.WOOD);
    g.box(-w - 0.25, fb + h, z0 - 0.25, w + 0.25, fb + h + 0.14, z1 + 0.25);
    ports(g, lod, -w, w, z0, z1, fb + 1.1, Math.round((z1 - z0) / 1.9), 'l', 0.5, 0.6);
    ports(g, lod, -w, w, z0, z1, fb + 1.1, Math.round((z1 - z0) / 1.9), 's', 0.5, 0.6);
  }
  if (lod < 2) for (const s of [-1, 1]) for (const z of [-6, 2, 24, 32]) {
    g.set(0xf2f1ec, CODE.PLAIN);
    g.tube([[s * 5.1, fb + 2.4, z - 3.2], [s * 5.1, fb + 2.2, z - 2.2], [s * 5.1, fb + 2.2, z + 2.2], [s * 5.1, fb + 2.4, z + 3.2]], [0.1, 0.62, 0.62, 0.1], lod === 0 ? 8 : 5);
  }
  // the masts: lower mast, topmast, topgallant in one tapering line; six yards on two of them, a gaff on the third
  const masts = [[-L / 2 + 24, 0.95, true], [1, 1, true], [L / 2 - 22, 0.88, false]];
  const seg = lod === 0 ? 8 : lod === 1 ? 5 : 3;
  const line = lod === 0 ? 0.03 : 0.045;
  for (const [z, f, square] of masts) {
    const h = t.height * f, y0 = fb - 0.2;
    g.set(0xd2a85a, CODE.WOOD);
    g.tube([[0, y0, z], [0, h * 0.45, z + 0.3], [0, h * 0.72, z + 0.6], [0, h, z + 0.95]], [0.42, 0.36, 0.24, 0.08], seg);
    if (square) for (let k = 0; k < 6; k++) {
      const y = h * (0.25 + k * 0.118), w = 13.2 * f * (1 - k * 0.12);
      g.set(0xd2a85a, CODE.WOOD);
      g.tube([[-w, y, z - 0.35], [0, y, z - 0.42], [w, y, z - 0.35]], [0.1, 0.22, 0.1], lod === 0 ? 6 : 3);
      // the sail furled along the yard, fuller in the bunt
      g.set(0xf0ece0, CODE.PLAIN);
      const n = lod === 0 ? 8 : lod === 1 ? 4 : 2, pts = [], r = [];
      for (let q = 0; q <= n; q++) {
        const u = (q / n) * 2 - 1;
        pts.push([u * w * 0.92, y + 0.26, z - 0.42]);
        r.push(0.1 + 0.2 * (1 - u * u) + (lod === 0 && q % 2 ? 0.05 : 0));
      }
      g.tube(pts, r, lod === 0 ? 7 : lod === 1 ? 4 : 3);
      if (lod === 0) {
        g.set(0x2a2620, CODE.PLAIN);
        for (const s of [-1, 1]) g.tube([[s * w * 0.96, y, z - 0.35], [0, y + h * 0.075, z + 0.3]], 0.022, 3);
      }
    } else {
      g.set(0xd2a85a, CODE.WOOD);
      g.tube([[0, fb + 4.2, z + 0.4], [0, fb + 5.0, z + 14]], 0.22, seg);
      g.tube([[0, h * 0.62, z + 0.5], [0, h * 0.78, z + 9]], 0.17, seg);
      g.set(0xf0ece0, CODE.PLAIN);
      g.tube([[0, fb + 4.7, z + 0.8], [0, fb + 5.2, z + 7], [0, fb + 5.45, z + 13]], [0.3, 0.42, 0.2], lod === 0 ? 7 : 4);
    }
    // tops, shrouds, backstays
    g.set(0xd2a85a, CODE.WOOD);
    if (lod < 2) g.box(-1.7, h * 0.44, z - 0.7, 1.7, h * 0.445 + 0.08, z + 1.3);
    g.set(0x231f1a, CODE.PLAIN);
    for (const s of [-1, 1]) {
      const n = lod === 0 ? 6 : lod === 1 ? 3 : 1;
      const foot = (k) => [s * (hl.at(z + 0.6 + k, fb) + 0.05), fb + 0.4, z + 0.6 + k];
      for (let k = 0; k < n; k++) g.tube([foot(k * (5 / n)), [s * 1.5, h * 0.44, z + 0.5]], lod === 2 ? 0.07 : line, 3);
      for (let k = 0; k < (lod === 0 ? 3 : 1); k++) g.tube([foot(6 + k * 0.9), [0, h * (0.7 + k * 0.12), z + 0.8]], lod === 2 ? 0.05 : line, 3);
      if (lod === 0) for (let q = 1; q < 14; q++) {
        const u = q / 14, a = foot(0), b = foot((5 * 5) / 6);
        const p = (c) => [c[0] + (s * 1.5 - c[0]) * u, c[1] + (h * 0.44 - c[1]) * u, c[2] + (z + 0.5 - c[2]) * u];
        g.tube([p(a), p(b)], 0.014, 3);
      }
    }
    for (let k = 0; k < 9; k++) g.lamp(CODE.BULB, 0, h * (0.2 + k * 0.095), z - 0.5, lod === 0 ? 0.12 : 0);
    if (square) for (const s of [-1, 1]) for (let k = 1; k < 7; k++) g.lamp(CODE.BULB, s * k * 1.9, h * 0.25 + 0.55, z - 0.4, lod === 0 ? 0.1 : 0);
  }
  // the bowsprit, stays from it and between the masts, with their lamps
  const zb = -L / 2, tip = [0, hl.top(zb) + 5.2, zb - 12.5];
  g.set(0xd2a85a, CODE.WOOD);
  g.tube([[0, hl.top(zb) - 0.4, zb + 2.5], tip], [0.42, 0.14], seg);
  g.set(0x231f1a, CODE.PLAIN);
  const top = (i, f) => [0, t.height * masts[i][1] * f, masts[i][0] + 0.4 + f * 0.5];
  const stays = [[tip, top(0, 0.92)], [[0, tip[1] - 1.8, zb - 8], top(0, 0.7)], [[0, tip[1] - 3.4, zb - 4], top(0, 0.45)], [top(0, 0.2), top(1, 0.7)], [top(0, 0.45), top(1, 0.95)], [top(1, 0.2), top(2, 0.7)], [top(1, 0.45), top(2, 0.95)], [[0, fb + 2.4, L / 2 - 1.5], top(2, 0.95)]];
  for (const [a, b] of stays) g.tube([a, b], lod === 2 ? 0.05 : line, 3);
  for (const [a, b] of [stays[0], stays[4], stays[7]]) for (let k = 1; k < 16; k++) g.lamp(CODE.BULB, 0, a[1] + ((b[1] - a[1]) * k) / 16, a[2] + ((b[2] - a[2]) * k) / 16, lod === 0 ? 0.11 : 0);
  if (lod === 0) {
    // cadets about the deck
    for (const [x, z, a] of [[3.6, -34, 0.4], [-3.4, -16, 2], [4.4, 10, 1.2], [-4.2, 14, -1.3], [3.2, 40, 2.8]]) stander(g, lod, rng, CREW, x, fb, z, a, { crew: 0x1c2940, coarse: true });
    names(g, hl, zb + 9, 6.5, 3.2, 3.9, lod);
  }
  flag(g, lod, 0, hl.top(L / 2), L / 2 - 0.6, 1.9, 4.4, 0, 0.3);
  navLights(g, lod, H - 0.6, fb + 1.6, -20, [fb + 1.8, L / 2 - 0.4]);
  return { deck: fb };
}
