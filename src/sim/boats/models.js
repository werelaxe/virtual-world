/**
 * Procedural vessel models (life.md 8.1), DOM-free: every type of types.js with its true dimensions, built once in a
 * worker and handed to the renderer (batch.js). The parts come from kit.js, the people from figures.js.
 *
 * ```js
 * const m = buildModel(TYPES.fontanka, 0);   // { position, normal, color, uv, aux, index, triangles, lights, glass, ... }
 * ```
 * Levels: 0 close (real panes, benches, every person as a figure of the street), 1 middle (simple people, opaque
 * panes), 2 far (hull and masses, coloured dots for the people).
 *
 * The outlines keep within `roof` of types.js, less a hand's breadth: the fairway survey lets a boat pass every vault
 * that outline clears.
 */
import { Rng, seedFrom } from '../../core/rng.js';
import { FEAT, REGION } from '../people/model.js';
import { CODE, CREW, Soup, hull, house, roof, bench, seat, rail, flag, names, fenders, lifebuoy, navLights } from './kit.js';
import { putFigure, putBlanket, putSitter, somebody } from './figures.js';
import { catamaran, police, rescue, pilot, jetski, barque, corvette, sweeper, submarine } from './ships.js';

export { CODE, PERSON_FROM, CREW, lin, Soup } from './kit.js';

/* ------------------------------------------------------------------------------------------------ people */

/** Everybody has a generator of his own, by his number: he is the same person at every level of detail. */
let boatId = '';
const own = (n, x, z) => new Rng(seedFrom('boat-person', boatId, n >= CREW ? Math.round(x * 100 + z * 1000) + 10000 : n));

/** Coarse person for the far level: a coat and a head. */
function dot(g, x, y, z, n, h) {
  g.set(0xffffff, CODE.TOP, n);
  g.box(x - 0.2, y, z - 0.13, x + 0.2, y + h - 0.24, z + 0.13, 'b');
  g.set(0xc99a7c, CODE.SKIN, n);
  g.box(x - 0.085, y + h - 0.24, z - 0.1, x + 0.085, y + h, z + 0.08, 'b');
}

/** The place the player takes on a boat: `[x, eye y, z]`, local. */
const RIDE = {
  fontanka: [1.95, 1.68, 4.74],
  moika: [1.62, 1.58, -3.61],
  launch: [0.32, 1.46, 3.4],
  runabout: [0.54, 1.32, 1.6],
  rib: [0.36, 1.78, 1.95],
  taxi: [0.7, 1.42, 3.75],
  neva: [2.08, 3.68, -3.08],
};
/** The same of the boat being built. */
let rideAt = null;

/** Somebody on a bench or a seat: `y` the deck, `h` the seat above it. Close to 0.05 m behind the bench's middle. */
export function sitter(g, lod, _, n, x, y, z, h, o = {}) {
  const rng = own(n, x, z);
  if (lod === 2) {
    dot(g, x, y + h, z, n, 0.86);
    return;
  }
  const p = somebody(rng, { seat: h, yaw: 0, ...o });
  // some lean to the neighbour, some hold up a phone, some rest an arm on the back
  const act = o.act ?? rng.next();
  const k = p.height / 1.75;
  // those about the place the player takes are looked at from a metre away: no arms held up across his view
  const off = lod === 0 && rideAt && Math.abs(y + 1.25 - rideAt[1]) < 0.8 ? Math.hypot(x - rideAt[0], z - rideAt[2]) : 99;
  if (p.height > 1.45 && off > 2.6) {
    if (act < 0.09) {
      p.left = [-0.1 * k, 0.62 * k, -0.34 * k];
      p.right = [0.1 * k, 0.62 * k, -0.34 * k];
      p.flags |= FEAT.PHONE;
      p.headYaw *= 0.2;
    } else if (act < 0.16) p.right = [0.42 * k, 0.38 * k, 0.02];
    else if (act < 0.24) p.left = [0.02, 0.2 * k, -0.24 * k];
  }
  p.lean = rng.range(-0.14, 0.05);
  const beside = off < 1.75 && z < rideAt[2] + 0.3;
  p.hands = off < 3.2; // fingers instead of blocks
  if (lod > 0) {
    // from forty metres on: the light sitter
    putSitter(g, x, y, z, n, p, o.blanket !== false);
    return;
  }
  putFigure(g, beside ? 0 : o.coarse && off > 4.5 ? 2 : 1, x, y, z, n, p);
  if (o.blanket !== false) putBlanket(g, x, y, z, n, p, 9);
}

/** Somebody standing: `yaw` where he faces (0 the bow). */
export function stander(g, lod, _, n, x, y, z, yaw, o = {}) {
  const rng = own(n, x, z);
  if (lod === 2) {
    g.set(0x1d2533, CODE.LEGS, n);
    g.box(x - 0.13, y, z - 0.09, x + 0.13, y + 0.85, z + 0.09, 'bt');
    dot(g, x, y + 0.83, z, n, 0.88);
    return;
  }
  putFigure(g, o.fine && lod === 0 ? 0 : o.coarse || lod > 0 ? 2 : 1, x, y, z, n, somebody(rng, { pose: 'stand', yaw, headYaw: rng.range(-0.4, 0.4), ...o }));
}

/** The guide: at the front, facing the passengers, a microphone at the mouth (life.md 8.1). */
function guide(g, lod, rng, x, y, z, yaw = Math.PI) {
  const h = 1.68;
  stander(g, lod, rng, CREW, x, y, z, yaw, { height: h, fine: true, crew: 0x9e1f2c, right: [0.1, 0.56, -0.2], left: rng.chance(0.5) ? [-0.5, 0.42, -0.3] : [-0.26, -0.02, -0.12], headYaw: 0.1, headPitch: 0 });
  if (lod === 0) {
    g.set(0x111214, CODE.PLAIN);
    const s = Math.cos(yaw), c = Math.sin(yaw);
    const p = (dx, dy, dz) => [x + dx * s + dz * c, y + dy, z - dx * c + dz * s];
    g.tube([p(0.1, 1.39, -0.25), p(0.05, 1.47, -0.17)], [0.014, 0.024], 6, true);
  }
}

/**
 * The skipper at the wheel, `y` the floor. The cabins of the boats that pass under the canal bridges are too low to
 * stand in: there he sits on a high stool (`o.sit`, the seat above the floor).
 */
export function skipper(g, lod, rng, x, y, z, o = {}) {
  const sit = o.sit ?? 0;
  const wy = sit ? sit + 0.36 : 1.0;
  if (sit && lod < 2) {
    g.set(0x2c3036, CODE.RUBBER);
    g.box(x - 0.2, y + sit - 0.07, z - 0.16, x + 0.2, y + sit, z + 0.2);
    g.box(x - 0.19, y + sit + 0.08, z + 0.19, x + 0.19, y + sit + 0.4, z + 0.24);
    g.set(0x8f9496, CODE.METAL);
    g.tube([[x, y, z + 0.03], [x, y + sit - 0.06, z + 0.03]], 0.04, 5);
  }
  const hands = sit ? [0.17, 0.3, -0.4] : [0.17, 0.2, -0.36];
  stander(g, lod, rng, CREW, x, y - (sit && lod === 2 ? 0.35 : 0), z, 0, { crew: 0x1c2940, height: 1.7, left: [-hands[0], hands[1], hands[2]], right: hands, headYaw: 0, flags: FEAT.CAP, coarse: true, ...(sit ? { pose: 'sit', seat: sit, spread: 0.2, lean: 0.03 } : null), ...o });
  if (lod === 0) {
    g.set(0x2a2320, CODE.WOOD);
    g.torus(x, y + wy, z - 0.43, 0.2, 0.016, 'z', 12, 4);
  }
}

/** Rows of benches over an open deck, two blocks with an aisle, everyone facing the bow. Returns the next number. */
function benches(g, lod, rng, n, o) {
  for (let z = o.z0; z <= o.z1 + 0.01; z += o.step) {
    const w = Math.min(o.w, o.wAt ? o.wAt(z) : 99);
    for (const s of [-1, 1]) {
      const a = o.aisle / 2, x0 = s > 0 ? a : -w, x1 = s > 0 ? w : -a;
      if (lod < 2) bench(g, lod, x0, x1, z, o.y, o.h ?? 0.44, o.hex);
      else {
        g.set(o.hex ?? 0x7a4e2c, CODE.WOOD);
        g.box(x0, o.y + 0.38, z - 0.2, x1, o.y + 0.44, z + 0.2, 'bfrls');
        g.box(x0, o.y + 0.44, z + 0.2, x1, o.y + 0.86, z + 0.24, 'brls');
      }
      const m = Math.max(1, Math.round((x1 - x0) / 0.52));
      for (let k = 0; k < m; k++) sitter(g, lod, rng, n++, x0 + ((k + 0.5) * (x1 - x0)) / m, o.y, z + 0.04, o.h ?? 0.44, o.edge && (s > 0 ? k < m - 1 : k > 0) ? { coarse: true } : undefined);
    }
  }
  return n;
}

/** Rows of padded seats inside a saloon. */
function saloon(g, lod, rng, n, o) {
  if (lod > 0) {
    // the numbers go on as at the close level
    const w = o.w - 0.08 - o.aisle / 2;
    for (let z = o.z0; z <= o.z1 + 0.01; z += o.step) n += 2 * Math.max(1, Math.round(w / 0.56));
    return n;
  }
  const v0 = g.p.length / 3;
  g.set(o.floorHex ?? 0x7b6a58, CODE.ROOM);
  g.quad([-o.w, o.y, o.z0 - 0.6], [o.w, o.y, o.z0 - 0.6], [o.w, o.y, o.z1 + 0.5], [-o.w, o.y, o.z1 + 0.5], 0, 1, 0);
  for (let z = o.z0; z <= o.z1 + 0.01; z += o.step) {
    for (const s of [-1, 1]) {
      const x0 = s > 0 ? o.aisle / 2 : -o.w + 0.08, x1 = s > 0 ? o.w - 0.08 : -o.aisle / 2;
      seat(g, x0, x1, z, o.y, 0.44, o.hex ?? 0x274a78);
      const m = Math.max(1, Math.round((x1 - x0) / 0.56));
      for (let k = 0; k < m; k++) sitter(g, lod, rng, n++, x0 + ((k + 0.5) * (x1 - x0)) / m, o.y, z + 0.03, 0.44, { coarse: true, blanket: false });
    }
  }
  g.indoor(v0);
  // lamps along the ceiling
  g.set(0xffe2b0, CODE.BULB);
  for (let z = o.z0; z <= o.z1; z += 1.6) g.cbox(0, o.ceil - 0.03, z, 0.5, 0.03, 0.14, 't');
  return n;
}

/** Mooring bitts, a coil of rope and an anchor on a foredeck. */
function foredeck(g, lod, y, z, w = 0.35) {
  if (lod > 0) return;
  g.set(0x2c2f33, CODE.METAL);
  for (const s of [-1, 1]) g.cyl(s * w, y, z, 0.055, 0.24, 7);
  g.tube([[-w - 0.12, y + 0.17, z], [w + 0.12, y + 0.17, z]], 0.03, 5, true);
  g.set(0xcbbf9e, CODE.PLAIN);
  g.torus(0.55, y + 0.045, z + 0.55, 0.17, 0.045, 'y', 10, 4);
  g.torus(0.55, y + 0.11, z + 0.55, 0.13, 0.04, 'y', 9, 4);
}

/* ---------------------------------------------------------------------------------------- the canal fleet */

/** "Фонтанка": a glazed saloon forward, the wheelhouse behind it, open benches aft (life.md 8.1). */
function fontanka(g, t, lod, rng) {
  const L = t.length, B = t.beam, fb = 0.98;
  const hl = hull(g, lod, { L, B, fb, dr: t.draught, bow: 0.27, bp: 2.3, bq: 1.7, stern: 0.12, transom: 0.88, rake: 0.75, sheer: 0.14, band: 0.27, decks: [{ z0: -L / 2, z1: -7.7, y: 0.72, hex: 0x9a9184 }, { z0: -7.7, z1: L / 2, y: 0.42, hex: 0x8d7a62 }], strake: 0.055 });
  // the saloon: raked windscreen of three panes, big side windows, a low white roof with hatches
  house(g, lod, { plan: [[1.12, -8.55, 0.62], [1.86, -7.75, 0.5], [2.13, -6.7, 0.12], [2.13, -0.35, 0]], y0: 0.42, ys: 1.06, yh: 1.8, yr: 1.88, yc: 2.05, lean: 0.05, pane: 1.28, pillar: 0.07, see: true, over: 0.05, fascia: 0.06, blind: 'b' });
  let n = saloon(g, lod, rng, 1, { y: 0.2, z0: -6.7, z1: -1.1, step: 0.92, w: 2.0, aisle: 0.7, ceil: 1.82 });
  // its after wall, a metre from those on the first bench: a glazed door on either side of the wheelhouse
  if (lod < 2) for (const s of [-1, 1]) {
    g.set(0xc9ccca, CODE.METAL);
    g.box(s * 1.5 - 0.36, 0.44, -0.36, s * 1.5 + 0.36, 1.76, -0.325, 'f');
    g.set(0xf4f3ee, CODE.PLAIN);
    g.box(s * 1.5 - 0.325, 0.47, -0.34, s * 1.5 + 0.325, 1.73, -0.31, 'f');
    g.set(0x1a2228, CODE.GLASS);
    g.box(s * 1.5 - 0.24, 1.0, -0.33, s * 1.5 + 0.24, 1.64, -0.3, 'f');
    g.set(0x9ea3a4, CODE.METAL);
    g.box(s * 1.24 - 0.02, 0.82, -0.32, s * 1.24 + 0.02, 0.96, -0.27, 'f');
  }
  // and the window the skipper looks through, over the heads of those in the saloon
  if (lod < 2) {
    g.set(0xf4f3ee, CODE.PLAIN);
    g.box(-0.72, 1.08, -0.35, 0.72, 1.8, -0.32, 'f');
    g.set(0x1a2228, CODE.GLASS);
    for (const s of [-1, 1]) g.box(s * 0.35 - 0.32, 1.13, -0.335, s * 0.35 + 0.32, 1.75, -0.305, 'f');
  }
  if (lod === 0) {
    for (const z of [-5.6, -3.6, -1.6]) {
      g.set(0x26323c, CODE.GLASS);
      g.box(-0.55, 2.03, z - 0.45, 0.55, 2.075, z + 0.45, 'b');
      g.set(0xe2e1db, CODE.PLAIN);
      for (const s of [-1, 1]) g.box(s * 0.57 - 0.03, 2.02, z - 0.48, s * 0.57 + 0.03, 2.085, z + 0.48, 'b');
    }
    g.set(0xdcdcd6, CODE.METAL);
    for (const s of [-1, 1]) g.tube([[s * 1.5, 1.98, -6.2], [s * 1.5, 2.04, -6.1], [s * 1.5, 2.04, -1], [s * 1.5, 1.98, -0.9]], 0.014, 4);
  }
  // the wheelhouse, a hand higher than the roof
  house(g, lod, { plan: [[0.72, -0.35, 0.2], [0.95, 0.0, 0.1], [0.95, 1.15, 0]], y0: 0.42, ys: 1.15, yh: 1.94, yr: 2.0, yc: 2.09, lean: 0.03, pane: 0.8, pillar: 0.06, see: true, over: 0.06, fascia: 0.05 });
  skipper(g, lod, rng, 0, 0.42, 0.5, { sit: 0.52, coarse: false, flags: FEAT.PEAKED | FEAT.HAIR_SHORT });
  // the open deck
  const first = n;
  n = benches(g, lod, rng, n, { y: 0.42, z0: 3.0, z1: 9.0, step: 0.86, w: 2.3, aisle: 0.62, wAt: (z) => hl.at(z, 0.9) - 0.26 });
  guide(g, lod, rng, -1.45, 0.42, 1.75);
  const edge = (z) => hl.at(z, fb) - 0.05;
  for (const s of [1, -1]) rail(g, lod, [1.3, 4, 7, L / 2 - 0.3].map((z) => [s * edge(z), hl.top(z), z]), 0.32, 1.4, { wires: 0 });
  rail(g, lod, [-1, 1].map((s) => [s * (edge(L / 2 - 0.3) - 0.02), hl.top(L / 2), L / 2 - 0.12]), 0.32, 1.4, { wires: 0 });
  rail(g, lod, [[-1.15, fb + 0.04, -8.95], [-0.62, fb + 0.1, -9.75], [0, fb + 0.13, -10.2], [0.62, fb + 0.1, -9.75], [1.15, fb + 0.04, -8.95]], 0.5, 0.8);
  foredeck(g, lod, 0.72, -9.35);
  fenders(g, lod, hl, [-6.2, -2.4, 1.6, 5.4], 0.62);
  if (lod === 0) {
    lifebuoy(g, lod, -0.98, 1.05, 0.6);
    lifebuoy(g, lod, 0.98, 1.05, 0.6);
    // the raft in its white drum, the locker at the stern
    g.set(0xf0efe9, CODE.PLAIN);
    g.cyl(-0.5, 0.68, L / 2 - 0.55, 0.24, 1.0, 10, 'x');
    // a string of lamps from the wheelhouse to the stern staff
    for (let k = 0; k <= 16; k++) for (const s of [1, -1]) if (k % 2 === (s > 0 ? 0 : 1)) g.lamp(CODE.BULB, s * (edge(1.4 + k * 0.52) - 0.02), hl.top(4) + 0.34, 1.4 + k * 0.52, 0.045);
  } else for (let k = 0; k < 8; k++) g.lamp(CODE.BULB, (k % 2 ? 1 : -1) * 2.3, 1.32, 1.8 + k, 0);
  flag(g, lod, 0, hl.top(L / 2) + 0.02, L / 2 - 0.12, 0.42, 0.98);
  if (lod < 2) flag(g, lod, 0, hl.top(-L / 2) + 0.05, -L / 2 + 0.3, 0.2, 0.5, 0x1d3f8a, -0.1);
  if (lod < 2) names(g, hl, -8.9, 2.9, 0.4, 0.64, lod);
  navLights(g, lod, 0.98, 1.9, -0.05, [1.42, L / 2 - 0.2]);
  return { deck: 0.42, ride: rideAt, open: first };
}

/** "Мойка": benches along the whole length under a canvas canopy on thin posts, a low wheelhouse at the stern. */
function moika(g, t, lod, rng) {
  const L = t.length, B = t.beam, fb = 0.92;
  const hl = hull(g, lod, { L, B, fb, dr: t.draught, bow: 0.3, bp: 2.1, bq: 1.6, stern: 0.12, transom: 0.86, rake: 0.7, sheer: 0.16, band: 0.24, decks: [{ z0: -L / 2, z1: -7.0, y: 0.66, hex: 0x9a9184 }, { z0: -7.0, z1: L / 2, y: 0.34, hex: 0x82705a }], strake: 0.05 });
  const z0 = -6.55, z1 = 6.7, y = 0.34, w = 1.86;
  // the canopy: shallow arch, a scalloped valance, hoops under it
  const eave = 1.82, crown = 2.04;
  const cs = lod === 2 ? [-1, 0, 1] : lod === 1 ? [-1, -0.6, 0, 0.6, 1] : [-1, -0.88, -0.6, -0.3, 0, 0.3, 0.6, 0.88, 1];
  // the stations of the cloth: its two ends, the hoops, and between them (near) where it hangs a little
  const hoops = lod === 0 ? 7 : 4, bay = (z1 - z0 - 0.24) / (hoops - 1);
  const zs = [[z0, 0]];
  if (lod === 2) zs.push([z1, 0]);
  else {
    for (let k = 0; k < hoops; k++) {
      zs.push([z0 + 0.12 + bay * k, 0]);
      if (lod === 0 && k < hoops - 1) for (const f of [0.17, 0.5, 0.83]) zs.push([z0 + 0.12 + bay * (k + f), 0.17 * f * (1 - f)]);
    }
    zs.push([z1, 0]);
  }
  const nz = zs.length - 1;
  const top = zs.map(([z, sag]) => cs.map((c) => [c * w, eave + (crown - eave) * (1 - Math.pow(Math.abs(c), 2.2)) - sag * (1 - c ** 4), z]));
  g.set(0xffffff, CODE.CLOTH);
  g.sheet(top, null, [0, -6, 0]);
  if (lod < 2) {
    g.set(0xd8d8d8, CODE.CLOTH);
    g.sheet(top.map((r) => r.map(([x, q, z]) => [x * 0.995, q - 0.015, z])), null, [0, -6, 0], -1);
    g.set(0xffffff, CODE.CLOTH);
    for (const s of [-1, 1]) {
      const n = lod === 0 ? 34 : 8;
      for (let k = 0; k < n; k++) {
        const a = z0 + ((z1 - z0) * k) / n, b = z0 + ((z1 - z0) * (k + 1)) / n;
        for (const f of [1, -1]) {
          g.quad([s * w, eave, a], [s * w, eave, b], [s * w, eave - 0.08, b], [s * w, eave - 0.08, a], f, 0, 0);
          // rounded scallops: from the bench they are an arm's length away
          if (lod === 0) for (let i = 0; i < 6; i++) {
            const p = (j) => a + ((b - a) * j) / 6, drop = (j) => eave - 0.08 - 0.065 * Math.sqrt(Math.max(0, 1 - (j / 3 - 1) ** 2));
            if (i === 0 || i === 5) g.tri([s * w, eave - 0.08, p(i)], [s * w, eave - 0.08, p(i + 1)], [s * w, drop(i ? 5 : 1), p(i ? 5 : 1)], f, 0, 0);
            else g.quad([s * w, eave - 0.08, p(i)], [s * w, eave - 0.08, p(i + 1)], [s * w, drop(i + 1), p(i + 1)], [s * w, drop(i), p(i)], f, 0, 0);
          }
        }
      }
    }
    for (const [e, f] of [[top[0], -1], [top[nz], 1]]) for (let k = 0; k < cs.length - 1; k++) for (const d of [1, -1]) g.quad(e[k], e[k + 1], [e[k + 1][0], e[k + 1][1] - 0.1, e[k + 1][2]], [e[k][0], e[k][1] - 0.1, e[k][2]], 0, 0, f * d);
    g.set(0xd9dad6, CODE.METAL);
    for (let k = 0; k < hoops; k++) {
      const z = z0 + 0.12 + bay * k;
      const foot = Math.min(1.98, hl.at(z, fb) - 0.06);
      const arch = cs.map((c) => [c * (w - 0.03), eave - 0.045 + (crown - eave) * (1 - Math.pow(Math.abs(c), 2.2)), z]);
      g.tube([[-foot, hl.top(z), z], ...arch, [foot, hl.top(z), z]], 0.018, lod === 0 ? 5 : 3);
    }
  }
  for (const s of [1, -1]) for (let k = 0; k < 20; k++) if (lod === 0 || k % 3 === 0) g.lamp(CODE.BULB, s * (w - 0.1), eave - 0.06, z0 + 0.35 + k * 0.66, lod === 0 ? 0.036 : 0);
  const n = benches(g, lod, rng, 1, { y, z0: -5.35, z1: 5.9, step: 0.86, w: 2.02, aisle: 0.56, h: 0.42, hex: 0x6b4226, wAt: (z) => hl.at(z, 0.8) - 0.24 });
  // ahead of the canopy, his head would be in the cloth under it
  guide(g, lod, rng, 0.35, y, -6.84);
  // the wheelhouse
  house(g, lod, { plan: [[0.62, 7.0, 0.16], [0.82, 7.25, 0.08], [0.82, 8.25, 0]], y0: y, ys: 1.08, yh: 1.82, yr: 1.88, yc: 1.97, lean: 0.03, pane: 0.8, pillar: 0.055, see: true, over: 0.05, fascia: 0.05 });
  skipper(g, lod, rng, 0, y, 7.75, { sit: 0.5, coarse: false, flags: FEAT.PEAKED | FEAT.HAIR_SHORT });
  rail(g, lod, [[-1.0, fb + 0.06, -7.45], [-0.5, fb + 0.12, -8.2], [0, fb + 0.15, -8.62], [0.5, fb + 0.12, -8.2], [1.0, fb + 0.06, -7.45]], 0.45, 0.8);
  foredeck(g, lod, 0.66, -7.8, 0.3);
  fenders(g, lod, hl, [-4.8, -1.5, 1.8, 5.2], 0.58, 'tyre');
  if (lod === 0) {
    lifebuoy(g, lod, -0.86, 1.0, 7.8);
    lifebuoy(g, lod, 0.86, 1.0, 7.8);
  }
  flag(g, lod, 0, hl.top(L / 2) + 0.02, L / 2 - 0.12, 0.4, 0.94);
  if (lod < 2) names(g, hl, -7.6, 2.5, 0.38, 0.6, lod);
  navLights(g, lod, w - 0.04, eave - 0.14, z0 + 0.1, [1.3, L / 2 - 0.2]);
  return { deck: y, ride: rideAt, open: 1, n };
}

/** Cushioned bench along a side: the sitters face across. */
function cushions(g, x0, x1, z0, z1, y, h, hex, back = 0) {
  g.set(0xe9e4d8, CODE.PLAIN);
  g.box(x0, y, z0, x1, y + h - 0.1, z1, 'bt');
  g.set(hex, CODE.PLAIN);
  g.box(x0, y + h - 0.1, z0, x1, y + h, z1, 'b');
  if (back) {
    const a = back > 0 ? x1 - 0.1 : x0, b = back > 0 ? x1 : x0 + 0.1;
    g.box(a, y + h, z0, b, y + h + 0.32, z1, 'b');
  }
}

/** A cabin boat: a small wheelhouse cabin forward, cushions round the open cockpit under a folding top. */
function launch(g, t, lod, rng) {
  const L = t.length, B = t.beam, fb = 0.92, y = 0.24;
  const hl = hull(g, lod, { L, B, fb, dr: t.draught, bow: 0.42, bp: 1.9, bq: 1.25, stern: 0.12, transom: 0.86, rake: 0.75, sheer: 0.26, band: 0.16, decks: [{ z0: -L / 2, z1: -1.35, y: 0.98, hex: 0xf0eee6, code: CODE.PLAIN }, { z0: -1.35, z1: L / 2, y, hex: 0xa98a62 }], strake: 0.045, cap: 0xf0eee6, capCode: CODE.PLAIN });
  house(g, lod, { plan: [[0.52, -2.35, 0.75], [0.88, -1.75, 0.55], [0.98, -0.95, 0.1], [0.98, 0.35, 0]], y0: 0.92, ys: 1.1, yh: 1.6, yr: 1.65, yc: 1.74, lean: 0.12, pane: 1.1, pillar: 0.055, see: true, over: 0.05, fascia: 0.05, open: true });
  if (lod < 2) {
    for (const s of [-1, 1]) cushions(g, s > 0 ? 0.68 : -1.14, s > 0 ? 1.14 : -0.68, 0.9, 3.5, y, 0.42, 0x8a2f2b, s);
    cushions(g, -0.68, 0.68, 3.1, 3.6, y, 0.42, 0x8a2f2b);
    g.set(0xf0eee6, CODE.PLAIN);
    g.box(-0.98, y, -1.35, 0.98, 1.1, -1.2, 'b');
    g.set(0x3a2c22, CODE.WOOD);
    g.box(0.1, y, -1.0, 0.8, 1.12, -0.75, 'b');
  }
  skipper(g, lod, rng, 0.45, y, -0.28, { sit: 0.44, coarse: false });
  let n = 1;
  for (const [x, z, yaw] of [[-0.95, 1.3, Math.PI / 2], [-0.95, 1.9, Math.PI / 2], [-0.95, 2.6, Math.PI / 2], [0.95, 1.35, -Math.PI / 2], [0.95, 2.05, -Math.PI / 2], [0.95, 2.7, -Math.PI / 2], [-0.3, 3.4, 0], [0.32, 3.4, 0]]) sitter(g, lod, rng, n++, x, y, z, 0.42, { yaw: -yaw, headYaw: rng.range(-0.8, 0.8) });
  rail(g, lod, [[-0.75, fb + 0.1, -2.5], [-0.35, fb + 0.2, -3.5], [0, fb + 0.24, -3.95], [0.35, fb + 0.2, -3.5], [0.75, fb + 0.1, -2.5]], 0.35, 0.9);
  // the folding top, furled over the cockpit
  if (lod < 2) {
    g.set(0xffffff, CODE.CLOTH);
    g.tube([[-0.98, 1.5, 0.62], [-0.8, 1.66, 0.6], [0, 1.72, 0.6], [0.8, 1.66, 0.6], [0.98, 1.5, 0.62]], 0.07, 6);
    g.set(0xd9dad6, CODE.METAL);
    for (const s of [-1, 1]) g.tube([[s * 1.12, fb, 1.4], [s * 0.98, 1.5, 0.62]], 0.014, 4);
  }
  fenders(g, lod, hl, [-0.8, 2.2], 0.6, 'sausage');
  flag(g, lod, 0.75, hl.top(L / 2), L / 2 - 0.1, 0.3, 0.8);
  if (lod < 2) names(g, hl, -2.9, 1.5, 0.5, 0.68, lod);
  navLights(g, lod, 0.93, 1.55, -0.6, [1.3, L / 2 - 0.1]);
  return { deck: y, ride: rideAt };
}

/** A varnished mahogany runabout: planked decks, chrome, cream leather. */
function runabout(g, t, lod, rng) {
  const L = t.length, B = t.beam, fb = 0.74, y = 0.12;
  const wood = { hullHex: 0x8a4a22, hullCode: CODE.WOOD, bandHex: 0x7a3d1a, bandCode: CODE.WOOD };
  const hl = hull(g, lod, { L, B, fb, dr: t.draught, bow: 0.5, bp: 1.7, bq: 1.15, stern: 0.3, transom: 0.72, rake: 0.8, trake: -0.22, sheer: 0.1, band: 0.12, ...wood, boot: 0xe8e4da, bottom: 0x3a2018, decks: [{ z0: -L / 2, z1: -0.75, y: 0.8, hex: 0x9a5426, code: CODE.WOOD }, { z0: -0.75, z1: 2.35, y, hex: 0x6e3d1e, code: CODE.WOOD }, { z0: 2.35, z1: L / 2, y: 0.74, hex: 0x9a5426, code: CODE.WOOD }], inner: 0x9a5426, innerCode: CODE.WOOD, strake: 0.03, strakeHex: 0xd8dade, strakeCode: CODE.METAL, cap: 0x8a4a22 });
  if (lod === 0) {
    // the caulked seams of the foredeck and the king plank
    g.set(0xe6ddc8, CODE.PLAIN);
    for (let k = -4; k <= 4; k++) {
      if (!k) continue;
      let zf = -0.8;
      while (zf > -L / 2 + 0.2 && hl.at(zf - 0.1, 0.8) - 0.12 > Math.abs(k) * 0.19) zf -= 0.1;
      g.quad([k * 0.19 - 0.006, 0.806, -0.78], [k * 0.19 + 0.006, 0.806, -0.78], [k * 0.19 + 0.006, 0.806, zf], [k * 0.19 - 0.006, 0.806, zf], 0, 1, 0);
      if (Math.abs(k) < 4) g.quad([k * 0.19 - 0.006, 0.746, 2.38], [k * 0.19 + 0.006, 0.746, 2.38], [k * 0.19 + 0.006, 0.746, L / 2 - 0.1], [k * 0.19 - 0.006, 0.746, L / 2 - 0.1], 0, 1, 0);
    }
    g.set(0xd8dade, CODE.METAL);
    g.cyl(0, 0.8, -L / 2 + 0.7, 0.03, 0.14, 6);
    g.tube([[-0.12, 0.93, -L / 2 + 0.7], [0.12, 0.93, -L / 2 + 0.7]], 0.02, 5, true);
    g.tube([[0, 0.81, -L / 2 + 0.55], [0, 0.82, -0.9]], 0.012, 4);
  }
  // windscreen in a chrome frame
  const ws = [[-0.86, 0.82, -0.7], [-0.5, 0.82, -1.0], [0.5, 0.82, -1.0], [0.86, 0.82, -0.7]];
  const wt = ws.map(([x, q, z]) => [x * 0.9, q + 0.42, z + 0.3]);
  if (lod < 2) {
    if (lod === 0 && !g.glass) g.glass = new Soup();
    const gl = lod === 0 ? g.glass : g;
    gl.set(0x26323c, CODE.GLASS);
    for (let k = 0; k < 3; k++) gl.quad(ws[k], ws[k + 1], wt[k + 1], wt[k], (ws[k][0] + ws[k + 1][0]) / 2, 0.2, -1);
    g.set(0xe2e4e8, CODE.METAL);
    g.tube(wt, 0.016, 5);
    for (let k = 0; k < 4; k++) g.tube([ws[k], wt[k]], 0.013, 4);
    // cream leather: two rows
    for (const [z, h] of [[0.35, 0.4], [1.65, 0.42]]) {
      g.set(0xe8dcc0, CODE.PLAIN);
      g.box(-0.86, y, z - 0.28, 0.86, y + h, z + 0.2, 'b');
      g.box(-0.86, y + h, z + 0.16, 0.86, y + h + 0.42, z + 0.3, 'b');
      if (lod === 0) {
        g.set(0xb9a27c, CODE.PLAIN);
        for (let k = -3; k <= 3; k++) g.box(k * 0.24 - 0.006, y + h + 0.04, z + 0.152, k * 0.24 + 0.006, y + h + 0.4, z + 0.16, 'brt');
      }
    }
    g.set(0x3a1f10, CODE.WOOD);
    g.box(-0.9, 0.55, -0.75, 0.9, 0.82, -0.68, 'b');
    g.set(0xe8e4da, CODE.PLAIN);
    g.torus(0.42, 0.72, -0.42, 0.17, 0.015, 'z', 12, 4);
  }
  // the skipper sits at the wheel
  sitter(g, lod, rng, CREW, 0.42, y, 0.3, 0.4, { act: 0.5, blanket: false, left: [-0.12, 0.28, -0.4], right: [0.14, 0.28, -0.4], headYaw: 0.05, crew: 0xf0eee6 });
  let n = 1;
  for (const [x, z, h] of [[-0.42, 0.3, 0.4], [-0.52, 1.6, 0.42], [0.02, 1.6, 0.42], [0.54, 1.6, 0.42]]) sitter(g, lod, rng, n++, x, y, z, h);
  flag(g, lod, 0, 0.76, L / 2 - 0.15, 0.32, 0.72);
  if (lod < 2) names(g, hl, 2.35, 1.0, 0.36, 0.5, lod);
  navLights(g, lod, 0.5, 0.86, -2.3, [1.2, L / 2 - 0.1]);
  return { deck: y, ride: rideAt };
}

/** A rigid inflatable: grey or coloured tubes, a console, jockey seats, orange life-jackets, an outboard. */
function rib(g, t, lod, rng) {
  const L = t.length, B = t.beam;
  const hl = hull(g, lod, { L: L - 0.3, B: B - 0.75, fb: 0.42, dr: t.draught, bow: 0.42, bp: 1.7, bq: 1.2, stern: 0.05, transom: 0.95, rake: 0.7, sheer: 0.3, band: 0.1, hullHex: 0xc9ccce, hullCode: CODE.PLAIN, bandHex: 0xc9ccce, bandCode: CODE.PLAIN, bottom: 0xc9ccce, boot: 0xc9ccce, decks: null, deckHex: 0x5d6266, deckCode: CODE.PLAIN, strake: 0 });
  // the collar in one piece: along both sides, meeting over the stem
  const half = [];
  for (let k = 0; k <= 8; k++) {
    const u = k / 8;
    const z = L / 2 - 0.1 - u * (L - 0.45);
    const q = Math.max(0, (u - 0.52) / 0.48);
    half.push([(B / 2 - 0.27) * Math.pow(Math.max(0, 1 - Math.pow(q, 2.1)), 0.62), 0.42 + 0.34 * q * q, z]);
  }
  half[8][0] = 0;
  const path = [...half.map(([x, q, z]) => [-x, q, z]), ...half.slice(0, 8).reverse()];
  g.set(0xffffff, CODE.BAND);
  g.tube([[path[0][0], path[0][1], L / 2 + 0.12], ...path, [path[path.length - 1][0], path[path.length - 1][1], L / 2 + 0.12]], [0.05, ...path.map((p, i) => (i === 0 || i === path.length - 1 ? 0.24 : 0.25)), 0.05], lod === 0 ? 10 : lod === 1 ? 6 : 4);
  if (lod === 0) {
    g.set(0x2a2d30, CODE.RUBBER);
    g.tube(path.map(([x, q, z]) => [x * 1.0 + Math.sign(x) * 0.245, q - 0.02, z - (x === 0 ? 0.245 : 0)]), 0.035, 4);
    g.set(0xe8e6df, CODE.PLAIN);
    for (const s of [-1, 1]) g.tube([[s * (B / 2 - 0.24), 0.68, 2.2], [s * (B / 2 - 0.24), 0.72, 1.4], [s * (B / 2 - 0.24), 0.68, 0.6], [s * (B / 2 - 0.24), 0.72, -0.2]], 0.012, 3);
  }
  // console
  g.set(0xe9ebec, CODE.PLAIN);
  if (lod < 2) {
    g.box(-0.36, 0.42, -0.75, 0.36, 1.15, -0.25, 'b');
    if (lod === 0 && !g.glass) g.glass = new Soup();
    const gl = lod === 0 ? g.glass : g;
    gl.set(0x26323c, CODE.GLASS);
    gl.quad([-0.34, 1.15, -0.72], [0.34, 1.15, -0.72], [0.26, 1.52, -0.5], [-0.26, 1.52, -0.5], 0, 0.3, -1);
    g.set(0xd8dade, CODE.METAL);
    g.tube([[-0.36, 1.15, -0.72], [-0.27, 1.54, -0.49], [0.27, 1.54, -0.49], [0.36, 1.15, -0.72]], 0.014, 4);
    // jockey seats
    for (const [x, z] of [[0, 0.35], [-0.36, 1.2], [0.36, 1.2], [-0.36, 2.0], [0.36, 2.0]]) {
      g.set(0x26292c, CODE.RUBBER);
      g.box(x - 0.17, 0.42, z - 0.3, x + 0.17, 0.98, z + 0.3, 'b');
      g.box(x - 0.17, 0.98, z + 0.2, x + 0.17, 1.24, z + 0.3, 'b');
    }
  } else g.box(-0.36, 0.42, -0.75, 0.36, 1.3, -0.25, 'b');
  const vest = 0xe2571c;
  sitter(g, lod, rng, CREW, 0, 0.42, 0.3, 0.58, { act: 0.5, blanket: false, crew: vest, left: [-0.14, 0.3, -0.42], right: [0.14, 0.3, -0.42], headYaw: 0, spread: 0.3 });
  let n = 1;
  for (const [x, z] of [[-0.36, 1.15], [0.36, 1.15], [-0.36, 1.95], [0.36, 1.95]]) sitter(g, lod, rng, n++, x, 0.42, z, 0.58, { blanket: false, crew: vest, spread: 0.28, left: [-0.12, 0.25, -0.36], right: [0.12, 0.25, -0.36] });
  // outboard
  g.set(0x1a1c1f, CODE.PLAIN);
  if (lod === 0) {
    g.tube([[0, 0.56, L / 2 + 0.1], [0, 0.66, L / 2 + 0.1], [0, 0.95, L / 2 + 0.13], [0, 1.12, L / 2 + 0.16]], [0.12, 0.2, 0.21, 0.08], 9, true);
    g.box(-0.07, -0.3, L / 2, 0.07, 0.6, L / 2 + 0.22);
  } else g.box(-0.18, 0.3, L / 2 - 0.05, 0.18, 1.1, L / 2 + 0.35, 'b');
  // the arch with the lights
  if (lod < 2) {
    g.set(0xd8dade, CODE.METAL);
    g.tube([[-0.8, 0.6, 2.75], [-0.62, 1.6, 2.95], [0.62, 1.6, 2.95], [0.8, 0.6, 2.75]], 0.025, 5);
  }
  flag(g, lod, 0.3, 1.0, 2.96, 0.26, 0.7);
  navLights(g, lod, 0.62, 1.66, 2.95, [1.72, 2.95]);
  void hl;
  return { deck: 0.42, ride: rideAt };
}

/** The water taxi: a glazed cabin on a fast hull, chequers along the side. */
function taxi(g, t, lod, rng) {
  const L = t.length, B = t.beam, fb = 0.95, y = 0.22;
  const hl = hull(g, lod, { L, B, fb, dr: t.draught, bow: 0.42, bp: 1.8, bq: 1.2, stern: 0.12, transom: 0.88, rake: 0.95, sheer: 0.22, band: 0.2, bandHex: 0xf2b705, bandCode: CODE.PLAIN, decks: [{ z0: -L / 2, z1: -2.9, y: 1.0, hex: 0xf2f1ec, code: CODE.PLAIN }, { z0: -2.9, z1: L / 2, y, hex: 0x8d7a62 }], strake: 0.045, cap: 0xf2f1ec, capCode: CODE.PLAIN, hullHex: 0xf4f3ee, hullCode: CODE.PLAIN });
  house(g, lod, { plan: [[0.66, -3.35, 0.95], [1.08, -2.5, 0.6], [1.2, -1.4, 0.12], [1.2, 2.5, 0]], y0: 0.9, ys: 1.12, yh: 1.8, yr: 1.86, yc: 1.98, lean: 0.12, pane: 1.25, pillar: 0.06, pillarHex: 0x22262b, see: true, over: 0.05, fascia: 0.06, fasciaHex: 0xf2b705 });
  if (lod === 0) {
    g.set(0x7b6a58, CODE.ROOM);
    g.quad([-1.1, y + 0.01, -1.9], [1.1, y + 0.01, -1.9], [1.15, y + 0.01, 2.5], [-1.15, y + 0.01, 2.5], 0, 1, 0);
    for (let k = 0; k < 22; k++) {
      const a = -1.6 + k * 0.17;
      for (const s of [1, -1]) for (const r of [0, 1]) {
        g.set((k + r) % 2 ? 0x17181a : 0xf2b705, CODE.PLAIN);
        const p = (z, q) => [(hl.at(z, q) + 0.012) * s, q, z];
        g.quad(p(a, 0.42 + r * 0.1), p(a + 0.17, 0.42 + r * 0.1), p(a + 0.17, 0.52 + r * 0.1), p(a, 0.52 + r * 0.1), s, 0, 0);
      }
    }
    // the lamp on the roof
    g.set(0xf2b705, CODE.BULB);
    g.box(-0.3, 1.97, -0.6, 0.3, 2.04, -0.35, 'b');
  }
  let n = 1;
  if (lod < 2) for (const z of [-1.0, -0.1, 0.8, 1.7]) for (const s of [-1, 1]) {
    const v0 = g.p.length / 3;
    if (lod === 0) seat(g, s > 0 ? 0.3 : -1.0, s > 0 ? 1.0 : -0.3, z, y, 0.44, 0x2c3440);
    sitter(g, lod, rng, n++, s * 0.66, y, z + 0.03, 0.44, { coarse: true, blanket: false });
    if (lod === 0) g.indoor(v0);
  }
  skipper(g, lod, rng, 0.45, y, -1.75, { height: 1.55, pose: 'stand' });
  // the after cockpit
  for (const x of [-0.7, 0.7]) sitter(g, lod, rng, n++, x, y, 3.75, 0.42);
  if (lod < 2) cushions(g, -1.1, 1.1, 3.6, 4.1, y, 0.42, 0x3a4048);
  rail(g, lod, [[-0.8, fb + 0.1, -3.5], [-0.4, fb + 0.18, -4.35], [0, fb + 0.2, -4.7], [0.4, fb + 0.18, -4.35], [0.8, fb + 0.1, -3.5]], 0.35, 0.9);
  fenders(g, lod, hl, [-1.2, 2.6], 0.62, 'sausage');
  flag(g, lod, 0, hl.top(L / 2), L / 2 - 0.1, 0.32, 0.85);
  if (lod < 2) names(g, hl, -3.7, 1.7, 0.45, 0.65, lod);
  navLights(g, lod, 1.1, 1.8, -1.2, [1.45, L / 2 - 0.1]);
  return { deck: y, ride: rideAt };
}

/** A paddle board: someone standing on it with a paddle (canals on summer mornings). */
function sup(g, t, lod, rng) {
  const L = t.length, W = t.beam / 2;
  const n = lod === 2 ? 2 : 6;
  const ring = (y, f) => {
    const out = [];
    for (let k = 0; k <= n * 2; k++) {
      const u = k / (n * 2);
      const s = Math.pow(Math.max(0, 1 - Math.pow(Math.abs(u * 2 - 1), 3)), 0.6);
      out.push([W * f * s, y, -L / 2 + u * L]);
    }
    return out;
  };
  const a = ring(0.09, 0.93), b = ring(0.05, 1), c = ring(-0.03, 0.9);
  g.set(0xffffff, CODE.BAND);
  for (const s of [1, -1]) g.sheet([a, b, c].map((r) => r.map(([x, y, z]) => [x * s, y, z])), null, [0, 0, 0]);
  g.set(0xf2f1ec, CODE.PLAIN);
  g.sheet([a.map(([x, y, z]) => [-x, y, z]), a.map(([x, y, z]) => [0, y + 0.004, z]), a], null, [0, -3, 0]);
  g.set(0x3a4048, CODE.RUBBER);
  g.quad([-0.24, 0.099, -0.5], [0.24, 0.099, -0.5], [0.24, 0.099, 0.7], [-0.24, 0.099, 0.7], 0, 1, 0);
  if (lod === 2) {
    stander(g, lod, rng, CREW, 0, 0.1, 0.05, 0);
    return { deck: 0.1 };
  }
  // both hands on the paddle, the blade in the water to starboard
  const p = somebody(rng, { pose: 'stand', height: 1.72, spread: 0.16, lean: 0.12, left: [0.1, 0.42, -0.34], right: [0.36, 0.05, -0.28], headYaw: 0, headPitch: 0.08 });
  p.colors[REGION.UARM] = p.colors[REGION.TOP] = [0xe2571c, CODE.CLOTHES];
  p.hands = true;
  putFigure(g, lod === 0 ? 1 : 2, 0, 0.1, 0.05, CREW, p);
  g.set(0x2a2d30, CODE.PLAIN);
  g.tube([[0.06, 1.42, -0.27], [0.4, 0.93, -0.24], [0.62, 0.12, -0.2]], 0.014, 4);
  g.box(0.56, -0.3, -0.24, 0.74, 0.14, -0.2);
  return { deck: 0.1 };
}

/* ------------------------------------------------------------------------------------------- the Neva fleet */

/** The two-deck excursion ship ("Москва"): a glazed saloon in the hull, an open upper deck, the wheelhouse forward. */
function neva(g, t, lod, rng) {
  const L = t.length, B = t.beam, fb = 1.25;
  const yu = 2.42;
  const hl = hull(g, lod, { L, B, fb, dr: t.draught, bow: 0.26, bp: 1.9, bq: 1.45, stern: 0.14, transom: 0.82, rake: 1.5, sheer: 0.55, band: 0.34, decks: [{ z0: -L / 2, z1: -10.6, y: 1.12, hex: 0x8a5b45, code: CODE.PLAIN }, { z0: -10.6, z1: L / 2, y: 0.95, hex: 0x8a5b45, code: CODE.PLAIN }], strake: 0.09 });
  // the lower saloon
  house(g, lod, { plan: [[1.5, -11.9, 0.28], [2.35, -10.7, 0.2], [2.62, -9.2, 0.05], [2.62, 12.3, 0]], y0: 0.95, ys: 1.32, yh: 2.12, yr: 2.42, lean: 0.02, pane: 1.35, pillar: 0.12, see: true });
  let n = saloon(g, lod, rng, 1, { y: 0.32, z0: -9.4, z1: 11.0, step: 1.22, w: 2.5, aisle: 0.9, ceil: 2.36, hex: 0x7a2f2b });
  // the upper deck: its edge a white band, planks on top
  const plan = [[1.6, -11.9], [2.5, -10.7], [2.78, -9.2], [2.78, 13.6]];
  const deckRing = [...plan.map(([x, z]) => [x, yu, z]), ...plan.map(([x, z]) => [-x, yu, z]).reverse()];
  roof(g, lod, { ring: deckRing, half: 4, yr: yu, yc: yu + 0.02, hex: 0x8d7a62, code: CODE.DECK, fascia: 0.16, fasciaHex: 0xffffff, fasciaCode: CODE.BAND });
  // wheelhouse and the forward shelter
  house(g, lod, { plan: [[0.95, -9.6, 0.16], [1.42, -9.0, 0.08], [1.5, -8.3, 0.02], [1.5, -6.9, 0]], y0: yu, ys: yu + 0.85, yh: yu + 1.72, yr: yu + 1.86, yc: yu + 1.98, lean: 0.03, pane: 0.85, pillar: 0.09, see: true, over: 0.14, fascia: 0.08, blind: 'b' });
  skipper(g, lod, rng, 0.3, yu, -8.7, { flags: FEAT.PEAKED | FEAT.HAIR_SHORT });
  // the awning over the forward half of the deck
  const aw = [[2.3, -6.6], [2.55, -6.2], [2.55, 2.4]];
  const ay = yu + 1.86;
  roof(g, lod, { ring: [...aw.map(([x, z]) => [x, ay, z]), ...aw.map(([x, z]) => [-x, ay, z]).reverse()], half: 3, yr: ay, yc: ay + 0.14, hex: 0xffffff, code: CODE.CLOTH, fascia: 0.12, fasciaHex: 0xf2f1ec, fasciaCode: CODE.PLAIN });
  if (lod < 2) {
    g.set(0xe6e6e0, CODE.METAL);
    for (const z of lod === 0 ? [-6.1, -3.3, -0.5, 2.2] : [-6.1, 2.2]) for (const s of [-1, 1]) g.tube([[s * 2.45, yu, z], [s * 2.45, ay - 0.05, z]], 0.03, lod === 0 ? 6 : 4);
  }
  n = benches(g, lod, rng, n, { y: yu, z0: -5.2, z1: 11.6, step: 1.05, w: 2.42, aisle: 0.9, hex: 0x6e4a30, edge: true });
  guide(g, lod, rng, 0.0, yu, -6.15);
  const R = 2.7;
  rail(g, lod, [[-1.55, yu, -11.75], [-2.42, yu, -10.65], [-R, yu, -9.2], [-R, yu, 13.5]], 0.98, 1.5, { wires: 2, hex: 0xf2f2ee });
  rail(g, lod, [[1.55, yu, -11.75], [2.42, yu, -10.65], [R, yu, -9.2], [R, yu, 13.5]], 0.98, 1.5, { wires: 2, hex: 0xf2f2ee });
  rail(g, lod, [[-1.55, yu, -11.75], [1.55, yu, -11.75]], 0.98, 1.5, { wires: 2, hex: 0xf2f2ee });
  rail(g, lod, [[-R, yu, 13.5], [0.34, yu, 13.5]], 0.98, 1.5, { wires: 2, hex: 0xf2f2ee });
  rail(g, lod, [[1.26, yu, 13.5], [R, yu, 13.5]], 0.98, 1.5, { wires: 2, hex: 0xf2f2ee });
  // the stair to the after deck
  if (lod < 2) {
    g.set(0xe6e4de, CODE.PLAIN);
    for (let k = 0; k < 6; k++) g.box(0.4, 0.95 + k * 0.245 - 0.03, 15.0 - k * 0.26, 1.2, 0.95 + k * 0.245, 15.24 - k * 0.26, '');
    // its two cheeks and the handrails
    for (const x of [0.38, 1.22]) {
      for (const f of [1, -1]) g.quad([x, 0.95, 15.3], [x, yu, 13.62], [x, yu - 0.2, 13.55], [x, 0.95, 15.02], f, 0, 0);
      g.set(0xf2f2ee, CODE.METAL);
      g.tube([[x, 0.95, 15.2], [x, 1.85, 15.2], [x, yu + 0.95, 13.6]], 0.02, lod === 0 ? 5 : 3);
      g.set(0xe6e4de, CODE.PLAIN);
    }
    rail(g, lod, [[-1.9, hl.top(15.6), 15.7], [1.9, hl.top(15.6), 15.7]], 0.75, 1.2);
    for (const s of [-1, 1]) rail(g, lod, [[s * 2.4, hl.top(12.6), 12.6], [s * 2.3, hl.top(15.6), 15.7]], 0.75, 1.2);
    // bow rail, windlass, anchors in the bows
    rail(g, lod, [[-1.9, hl.top(-12.3), -12.3], [-1.0, hl.top(-14.6), -14.6], [0, hl.top(-16.2), -16.0], [1.0, hl.top(-14.6), -14.6], [1.9, hl.top(-12.3), -12.3]], 0.75, 1.3, { wires: 2 });
    g.set(0x2c2f33, CODE.METAL);
    g.cyl(-0.45, 1.36, -13.6, 0.2, 0.9, 8, 'x');
    for (const s of [-1, 1]) g.box(s * (hl.at(-14.2, 0.95) + 0.02) - 0.05, 0.62, -14.4, s * (hl.at(-14.2, 0.95) + 0.02) + 0.05, 1.0, -14.0);
    for (const s of [-1, 1]) for (const z of [-7.0, 4.2]) lifebuoy(g, lod, s * (R + 0.05), yu + 0.55, z);
  }
  // funnel, the folded mast, the life rafts
  g.set(0xf2f1ec, CODE.PLAIN);
  if (lod < 2) {
    g.box(-0.55, yu, 12.1, 0.55, yu + 1.2, 13.0, 'b');
    g.set(0xffffff, CODE.BAND);
    g.box(-0.57, yu + 0.7, 12.08, 0.57, yu + 1.0, 13.02, 'bt');
    g.set(0xd8d8d4, CODE.METAL);
    g.tube([[0, yu + 2.0, -8.2], [0, yu + 2.08, -5.4]], 0.035, 5);
    g.set(0xf0efe9, CODE.PLAIN);
    if (lod === 0) for (const s of [-1, 1]) g.cyl(s * 1.7 - 0.5, yu + 0.32, 12.6, 0.28, 1.0, 10, 'x');
  }
  for (const s of [-1, 1]) for (let k = 0; k < (lod === 0 ? 26 : 9); k++) g.lamp(CODE.BULB, s * R, yu + 1.0, -8.6 + k * (lod === 0 ? 0.86 : 2.5), lod === 0 ? 0.05 : 0);
  fenders(g, lod, hl, [-8, -2.5, 3, 8.5], 0.8);
  flag(g, lod, 0, hl.top(L / 2) + 0.02, L / 2 - 0.2, 0.7, 1.7);
  if (lod < 2) flag(g, lod, 0, hl.top(-L / 2) + 0.05, -L / 2 + 0.5, 0.35, 1.0, 0x1d3f8a, -0.1);
  if (lod < 2) names(g, hl, -13.6, 4.2, 0.62, 0.94, lod);
  navLights(g, lod, 1.56, yu + 1.5, -8.6, [2.0, L / 2 - 0.2], [yu + 2.06, -8.0]);
  return { deck: yu, ride: rideAt, open: 72 };
}

/** The banquet ship: two wide glazed decks, lit from inside, people on the terraces. */
function banquet(g, t, lod, rng) {
  const L = t.length, B = t.beam, fb = 1.25, yu = 2.75;
  const hl = hull(g, lod, { L, B, fb, dr: t.draught, bow: 0.24, bp: 2.3, bq: 1.7, stern: 0.1, transom: 0.9, rake: 1.3, sheer: 0.4, band: 0.3, decks: [{ z0: -L / 2, z1: L / 2, y: 1.0, hex: 0x9c8a72 }], strake: 0.09 });
  house(g, lod, { plan: [[2.0, -13.2, 0.3], [3.3, -11.9, 0.22], [3.95, -10.2, 0.05], [3.95, 14.6, 0]], y0: 1.0, ys: 1.35, yh: 2.5, yr: 2.75, lean: 0.02, pane: 1.7, pillar: 0.1, see: true });
  const plan = [[2.1, -13.3], [3.45, -12], [4.12, -10.2], [4.12, 15.2]];
  roof(g, lod, { ring: [...plan.map(([x, z]) => [x, yu, z]), ...plan.map(([x, z]) => [-x, yu, z]).reverse()], half: 4, yr: yu, yc: yu + 0.02, hex: 0x9c8a72, code: CODE.DECK, fascia: 0.18, fasciaHex: 0xf2f1ec });
  house(g, lod, { plan: [[1.7, -8.6, 0.35], [2.8, -7.4, 0.2], [3.1, -6, 0.04], [3.1, 8.5, 0]], y0: yu, ys: yu + 0.3, yh: yu + 1.6, yr: yu + 1.75, yc: yu + 1.88, lean: 0.03, pane: 1.6, pillar: 0.09, see: true, over: 0.2, fascia: 0.12 });
  let n = 1;
  if (lod === 0) {
    const v0 = g.p.length / 3;
    // round tables with white cloths, people about them
    for (const [y, w, z0, z1] of [[1.0, 2.6, -9, 13], [yu + 0.02, 2.0, -5, 7.5]]) {
      g.set(0x6b5440, CODE.ROOM);
      g.quad([-w - 1.2, y + 0.01, z0 - 2], [w + 1.2, y + 0.01, z0 - 2], [w + 1.2, y + 0.01, z1 + 1.4], [-w - 1.2, y + 0.01, z1 + 1.4], 0, 1, 0);
      for (let z = z0; z <= z1; z += 2.9) for (const s of [-1, 1]) {
        const x = s * w * 0.72;
        g.set(0xf2efe6, CODE.ROOM);
        g.tube([[x, y + 0.1, z], [x, y + 0.72, z], [x, y + 0.75, z]], [0.62, 0.6, 0.6], 10, true);
        for (let k = 0; k < 4; k++) {
          const a = k * 1.571 + 0.6;
          sitter(g, lod, rng, n++, x + Math.sin(a) * 0.82, y, z - Math.cos(a) * 0.82, 0.45, { coarse: true, blanket: false, yaw: Math.PI - a });
        }
      }
      g.set(0xffe2b0, CODE.BULB);
      for (let z = z0; z <= z1; z += 1.45) g.cbox(0, y + 1.66, z, 0.7, 0.04, 0.2, 't');
    }
    g.indoor(v0);
  }
  n = 200;
  for (const [x, z, a] of [[-2.6, 10.6, 2.2], [-2.0, 11.2, -0.8], [1.8, 12.4, 3.0], [2.7, 11.6, 1.5], [3.5, 13.8, 1.7], [-3.4, 13.4, -1.6], [0.4, 14.3, 3.1], [-1.2, -10.8, 0.1], [1.0, -11.2, -0.2], [2.6, -10.2, 0.6]]) stander(g, lod, rng, n++, x, yu, z, -a, { coarse: true });
  for (const s of [-1, 1]) {
    rail(g, lod, [[s * 2.0, yu, -13.1], [s * 3.35, yu, -11.9], [s * 4.02, yu, -10.2], [s * 4.02, yu, 15.1]], 1.0, 1.7, { wires: 2, hex: 0xf2f2ee });
    for (let k = 0; k < (lod === 0 ? 30 : 9); k++) g.lamp(CODE.BULB, s * 3.25, yu + 1.7, -7 + k * (lod === 0 ? 0.54 : 1.8), lod === 0 ? 0.05 : 0);
  }
  rail(g, lod, [[-4.02, yu, 15.1], [4.02, yu, 15.1]], 1.0, 1.7, { wires: 2, hex: 0xf2f2ee });
  rail(g, lod, [[-2.0, yu, -13.1], [2.0, yu, -13.1]], 1.0, 1.7, { wires: 2, hex: 0xf2f2ee });
  fenders(g, lod, hl, [-9, -3, 4, 10], 0.8);
  flag(g, lod, 0, yu + 0.3, 15.1, 0.7, 1.55);
  if (lod < 2) names(g, hl, -14.8, 4.2, 0.6, 0.92, lod);
  navLights(g, lod, 3.1, yu + 1.5, -6.4, [yu + 1.2, 15.2], [yu + 1.98, -6]);
  return { deck: yu };
}

/** "Метеор": a long hull with a flying bow, three saloons faired like an aircraft, the wheelhouse on the first of them. */
function meteor(g, t, lod) {
  const L = t.length, B = 5.8, fb = 1.55;
  const hl = hull(g, lod, { L, B, fb, dr: 1.15, bow: 0.46, bp: 1.75, bq: 1.25, stern: 0.1, transom: 0.86, rake: 3.4, sheer: 0.5, band: 0.42, decks: null, deckHex: 0xd9d9d4, deckCode: CODE.PLAIN, bottom: 0x9aa2aa, boot: 0xd9d9d4, strake: 0, bowFlare: 0.5 });
  // the superstructure lofted over stations: [z, half width, height, glazed]
  const st = [
    [-11.6, 0.35, 0.08], [-11.1, 0.95, 0.42], [-10.3, 1.45, 0.86], [-9.2, 1.9, 1.28], [-7.8, 2.2, 1.58], [-6.2, 2.38, 1.72], [-4.6, 2.45, 1.75],
    [-4.0, 2.48, 1.9], [-2.6, 2.5, 2.12], [2.0, 2.5, 2.15], [5.2, 2.48, 2.1], [6.4, 2.45, 1.85], [7.0, 2.45, 1.78], [11.6, 2.4, 1.72], [12.6, 2.35, 1.45],
  ];
  const m = lod === 0 ? 16 : lod === 1 ? 10 : 6;
  const row = ([z, w, h]) => {
    const r = [];
    for (let k = 0; k <= m; k++) {
      const a = (k / m) * Math.PI;
      const c = Math.cos(a), s = Math.sin(a);
      // a rounded box: the sides nearly straight, the roof a flat arch
      r.push([Math.sign(c) * Math.pow(Math.abs(c), 0.42) * w, hl.top(z) - 0.03 + Math.pow(s, 0.62) * h, z]);
    }
    return r;
  };
  const list = lod === 2 ? st.filter((_, i) => i % 2 === 0) : st;
  const grid = list.map(row);
  g.set(0xf0f0ec, CODE.PLAIN);
  g.sheet(grid, null, [0, 0.5, 0]);
  // panes laid on it: the wrap-round front, the long rows of windows
  const onRow = (row, y) => {
    for (let k = 0; k < row.length / 2; k++) if (y <= row[k + 1][1]) return row[k][0] + (row[k + 1][0] - row[k][0]) * ((y - row[k][1]) / (row[k + 1][1] - row[k][1] || 1));
    return 0;
  };
  const skin = (z, y, out) => {
    for (let i = 0; i < list.length - 1; i++) {
      if (z < list[i][0] || z > list[i + 1][0]) continue;
      const f = (z - list[i][0]) / (list[i + 1][0] - list[i][0]);
      return onRow(grid[i], y) * (1 - f) + onRow(grid[i + 1], y) * f + out;
    }
    return 0;
  };
  g.set(0x16202a, CODE.GLASS);
  const win = (z0, z1, y0, y1, n, gap = 0.09) => {
    const k0 = lod === 2 ? 1 : n;
    for (let k = 0; k < k0; k++) {
      const a = z0 + ((z1 - z0) * k) / k0 + (lod === 2 ? 0 : gap / 2), b = z0 + ((z1 - z0) * (k + 1)) / k0 - (lod === 2 ? 0 : gap / 2);
      for (const s of [1, -1]) {
        const ys = lod < 2 ? [y0, y0 * 0.65 + y1 * 0.35, y0 * 0.3 + y1 * 0.7, y1] : [y0, y1];
        for (let q = 0; q < ys.length - 1; q++) g.quad([s * skin(a, ys[q], 0.035), ys[q], a], [s * skin(b, ys[q], 0.035), ys[q], b], [s * skin(b, ys[q + 1], 0.035), ys[q + 1], b], [s * skin(a, ys[q + 1], 0.035), ys[q + 1], a], s, 0.2, 0);
      }
    }
  };
  win(-4.3, 5.8, fb + 0.72, fb + 1.5, 9);
  win(6.7, 11.9, fb + 0.62, fb + 1.28, 5);
  win(-7.9, -4.6, fb + 0.62, fb + 1.25, 3);
  // the rounded glass front of the bow saloon
  if (lod < 2) {
    const zs = lod === 0 ? [-10.75, -10.1, -9.4, -8.7, -8.05] : [-10.7, -9.4, -8.05];
    for (let i = 0; i < zs.length - 1; i++) {
      const A = zs[i] + 0.04, Bz = zs[i + 1] - 0.03;
      const P = (z, k) => {
        let q = 0;
        while (q < st.length - 2 && st[q + 1][0] < z) q++;
        const f = (z - st[q][0]) / (st[q + 1][0] - st[q][0]);
        const w = st[q][1] + (st[q + 1][1] - st[q][1]) * f, h = st[q][2] + (st[q + 1][2] - st[q][2]) * f;
        const a = Math.PI * k, c = Math.cos(a), s = Math.sin(a);
        return [Math.sign(c) * Math.pow(Math.abs(c), 0.42) * (w + 0.02), hl.top(z) - 0.03 + Math.pow(s, 0.62) * (h + 0.02), z];
      };
      const ks = [0.1, 0.2, 0.32, 0.44, 0.56, 0.68, 0.8, 0.9];
      for (let k = 0; k < ks.length - 1; k++) {
        if (k === 3 && i === zs.length - 2) continue;
        const e = 0.008;
        g.quad(P(A, ks[k] + e), P(Bz, ks[k] + e), P(Bz, ks[k + 1] - e), P(A, ks[k + 1] - e), 0, 0.5, -20, true);
      }
    }
  }
  // the wheelhouse over the step between the saloons
  house(g, lod, { plan: [[0.75, -6.2, 0.55], [1.2, -5.5, 0.35], [1.32, -4.6, 0.1], [1.32, -3.0, 0]], y0: fb + 1.6, ys: fb + 1.95, yh: fb + 2.55, yr: fb + 2.62, yc: fb + 2.8, lean: 0.14, pane: 0.8, pillar: 0.07, over: 0.06, fascia: 0.05, blind: 'b' });
  // the open after deck, the ventilators, the mast with the radar
  rail(g, lod, [[-2.3, fb + 0.05, 13.0], [-2.25, fb + 0.05, L / 2 - 0.5], [2.25, fb + 0.05, L / 2 - 0.5], [2.3, fb + 0.05, 13.0]], 0.95, 1.1, { wires: 2 });
  rail(g, lod, [[-1.3, hl.top(-12.6), -12.4], [-0.55, hl.top(-15), -15.0], [0, hl.top(-16.4), -16.2], [0.55, hl.top(-15), -15.0], [1.3, hl.top(-12.6), -12.4]], 0.6, 1.2);
  if (lod < 2) {
    g.set(0xe4e4e0, CODE.PLAIN);
    for (const s of [-1, 1]) for (const z of [8.4, 9.9, 11.2]) g.tube([[s * 1.05, fb + 1.6, z], [s * 1.05, fb + 1.95, z], [s * 1.05, fb + 2.08, z - 0.16], [s * 1.05, fb + 2.08, z - 0.34]], [0.17, 0.17, 0.2, 0.24], lod === 0 ? 9 : 5, true);
    g.tube([[0, fb, 13.0], [0, fb + 0.02, 13.1], [0, fb + 0.02, 14.3], [0, fb, 14.4]], [0.3, 0.75, 0.75, 0.3], lod === 0 ? 10 : 6, true);
    for (const s of [-1, 1]) lifebuoy(g, lod, s * 2.3, fb + 0.55, 14.6);
    g.set(0xd8d8d4, CODE.METAL);
    g.tube([[-0.35, fb + 2.75, -3.4], [0, t.height - 0.1, -3.0], [0.35, fb + 2.75, -3.4]], 0.045, 5);
    g.set(0xf2f1ec, CODE.PLAIN);
    g.box(-0.75, t.height - 0.42, -3.2, 0.75, t.height - 0.3, -3.0);
  }
  // bow and stern foils with their struts, wider than the hull
  g.set(0x9aa0a6, CODE.METAL);
  if (lod < 2) for (const [z, w, y] of [[-9.0, 4.75, -1.62], [8.8, 4.2, -1.62]]) {
    g.sheet([[[-w, y + 0.35, z - 0.5], [-w * 0.7, y, z - 0.6], [0, y, z - 0.7], [w * 0.7, y, z - 0.6], [w, y + 0.35, z - 0.5]], [[-w, y + 0.37, z + 0.4], [-w * 0.7, y + 0.03, z + 0.5], [0, y + 0.03, z + 0.55], [w * 0.7, y + 0.03, z + 0.5], [w, y + 0.37, z + 0.4]]], null, [0, y - 3, z]);
    g.sheet([[[-w, y + 0.33, z - 0.5], [0, y - 0.05, z - 0.7], [w, y + 0.33, z - 0.5]], [[-w, y + 0.33, z + 0.4], [0, y - 0.05, z + 0.55], [w, y + 0.33, z + 0.4]]], null, [0, y + 3, z]);
    for (const s of [-1, 1]) {
      g.tube([[s * w * 0.96, y + 0.3, z], [s * 2.55, 0.5, z]], 0.1, 5);
      g.tube([[s * w * 0.45, y, z], [s * 1.7, 0.2, z]], 0.1, 5);
      // the fenders over the foil tips
      g.tube([[s * 2.75, 0.72, z - 1.0], [s * w * 0.98, 0.62, z - 0.7], [s * w * 0.98, 0.62, z + 0.7], [s * 2.75, 0.72, z + 1.0]], 0.06, 5);
    }
  }
  flag(g, lod, 0, fb + 0.05, L / 2 - 0.4, 0.7, 1.7);
  if (lod < 2) names(g, hl, -11.8, 4.2, 0.78, 1.14, lod);
  navLights(g, lod, 1.36, fb + 2.5, -4.8, [fb + 1.7, L / 2 - 0.4], [t.height - 0.05, -3.0]);
  return { deck: fb };
}

/* ------------------------------------------------------------------------------------------------ working ships */

/** Doors and rows of single windows on the face of a deckhouse, `face` f r l s. */
export function ports(g, lod, x0, x1, z0, z1, y, n, face, w = 0.6, h = 0.62) {
  g.set(0x1e2a36, CODE.WINDOW);
  const e = 0.03;
  for (let k = 0; k < n; k++) {
    const u = (k + 0.5) / n;
    if (face === 'f' || face === 'r') {
      const x = x0 + (x1 - x0) * u, z = face === 'f' ? z0 - e : z1 + e;
      g.quad([x - w / 2, y, z], [x + w / 2, y, z], [x + w / 2, y + h, z], [x - w / 2, y + h, z], 0, 0, face === 'f' ? -1 : 1);
    } else {
      const z = z0 + (z1 - z0) * u, x = face === 'l' ? x0 - e : x1 + e;
      g.quad([x, y, z - w / 2], [x, y, z + w / 2], [x, y + h, z + w / 2], [x, y + h, z - w / 2], face === 'l' ? -1 : 1, 0, 0);
    }
  }
  void lod;
}

/** The river-sea cargo ship: a long low hull, hatches from the forecastle to the white house at the stern. */
function cargo(g, t, lod, rng) {
  const L = t.length, B = t.beam, H = B / 2, fb = 3.3;
  const hl = hull(g, lod, { L, B, fb, dr: t.draught, bow: 0.13, bp: 2.4, bq: 1.8, stern: 0.1, transom: 0.86, rake: 3.2, trake: 1.6, sheer: 1.5, sternSheer: 1.2, band: 0.3, decks: null, deckHex: 0x6a2f26, deckCode: CODE.PLAIN, bottom: 0x6e2a22, boot: 0x6e2a22, strake: 0.14, bowFlare: 0.45, flare: 0.0 });
  // forecastle
  g.set(0xffffff, CODE.HULL);
  const zf = -L / 2;
  if (lod < 2) {
    const pts = [-H * 0.98, 0, H * 0.98];
    void pts;
    for (const s of [-1, 1]) for (let k = 0; k < 6; k++) {
      const a = zf + 10 - k * 1.95, b = zf + 10 - (k + 1) * 1.95;
      const wa = Math.max(0.05, hl.at(a, hl.top(a))), wb = Math.max(0.05, hl.at(b, hl.top(b)));
      g.quad([s * wa, hl.top(a), a], [s * wb, hl.top(b), b], [s * (wb + 0.12), hl.top(b) + 1.0, b - 0.1], [s * (wa + 0.12), hl.top(a) + 1.0, a - 0.1], s, 0, -0.2);
      g.quad([s * wa, hl.top(a), a], [s * wb, hl.top(b), b], [s * (wb + 0.12), hl.top(b) + 1.0, b - 0.1], [s * (wa + 0.12), hl.top(a) + 1.0, a - 0.1], -s, 0, 0.2);
    }
  }
  // coamings and hatch covers with their folds
  const zh = zf + 14, ze = L / 2 - 24, nh = 4, len = (ze - zh) / nh;
  for (let k = 0; k < nh; k++) {
    const a = zh + k * len + 0.9, b = zh + (k + 1) * len - 0.9;
    g.set(0x7a3a2e, CODE.PLAIN);
    g.box(-H + 1.5, fb - 0.1, a, H - 1.5, fb + 1.5, b, 'bt');
    const nf = lod === 0 ? 7 : 1;
    for (let q = 0; q < nf; q++) {
      const c = a + ((b - a) * q) / nf, d = a + ((b - a) * (q + 1)) / nf - (lod === 0 ? 0.12 : 0);
      g.set(0x9aa39a, CODE.PLAIN);
      g.box(-H + 1.3, fb + 1.5, c, H - 1.3, fb + 1.95, d, 'bt');
      g.quad([-H + 1.3, fb + 1.95, c], [0, fb + 2.15, c], [0, fb + 2.15, d], [-H + 1.3, fb + 1.95, d], 0, 1, 0);
      g.quad([H - 1.3, fb + 1.95, c], [0, fb + 2.15, c], [0, fb + 2.15, d], [H - 1.3, fb + 1.95, d], 0, 1, 0);
    }
    if (lod === 0) {
      g.set(0x7a3a2e, CODE.PLAIN);
      for (let z = a + 1; z < b; z += 2.2) for (const s of [-1, 1]) g.box(s * (H - 1.5) - (s < 0 ? 0.16 : 0), fb, z, s * (H - 1.5) + (s > 0 ? 0.16 : 0), fb + 1.45, z + 0.12, 'b');
    }
  }
  // the deckhouse: four storeys, each a little shorter, open galleries
  const zb = L / 2 - 22;
  const storeys = [[H - 0.7, zb, L / 2 - 3.5, fb + 0.2, 2.7], [H - 1.3, zb + 0.3, L / 2 - 7.0, fb + 2.9, 2.5], [H - 1.7, zb + 0.6, L / 2 - 9.5, fb + 5.4, 2.5]];
  storeys.forEach(([w, a, b, y, h], k) => {
    g.set(0xeeece4, CODE.PLAIN);
    g.box(-w, y, a, w, y + h, b, 'b');
    // (from far too: a house with its cabins lit, not a grey stack)
    ports(g, lod, -w, w, a, b, y + 1.15, 5, 'f');
    for (const f of ['l', 's']) ports(g, lod, -w, w, a, b, y + 1.15, Math.round((b - a) / 2.3), f);
    ports(g, lod, -w, w, a, b, y + 1.15, 4, 'r');
    if (lod === 2) return;
    g.set(0xd8d6cc, CODE.PLAIN);
    g.box(-w - 0.5, y + h - 0.08, a - 0.4, w + 0.5, y + h + 0.06, b + 1.2);
    rail(g, lod, [[-w - 0.42, y + h + 0.06, b + 1.1], [-w - 0.42, y + h + 0.06, a - 0.3], [w + 0.42, y + h + 0.06, a - 0.3], [w + 0.42, y + h + 0.06, b + 1.1], [-w - 0.42, y + h + 0.06, b + 1.1]], 1.0, 1.9, { wires: 2, hex: 0xf4f3ee, r: 0.03 });
    void k;
  });
  // the bridge with its wings
  const yb = fb + 7.95;
  house(g, lod, { plan: [[3.2, zb + 0.9, -0.12], [H - 2.0, zb + 1.5, -0.08], [H - 2.0, zb + 7.2, 0]], y0: yb, ys: yb + 1.0, yh: yb + 2.0, yr: yb + 2.35, yc: yb + 2.5, lean: 0, pane: 1.25, pillar: 0.12, over: 0.3, fascia: 0.14, glass: CODE.WINDOW, hex: 0xeeece4, blind: 'b' });
  g.set(0xeeece4, CODE.PLAIN);
  for (const s of [-1, 1]) g.box(s * (H - 1.1) - 0.95, yb, zb + 1.4, s * (H - 1.1) + 0.95, yb + 1.05, zb + 3.4, 'b');
  // funnel with the band of the company, the lifeboat on its slip, the masts
  g.set(0xeeece4, CODE.PLAIN);
  g.box(-1.5, yb, L / 2 - 12.5, 1.5, yb + 2.2, L / 2 - 9.6, 'b');
  g.set(0xffffff, CODE.BAND);
  g.box(-1.52, yb + 0.9, L / 2 - 12.52, 1.52, yb + 1.6, L / 2 - 9.58, 'bt');
  g.set(0x1c1d1f, CODE.PLAIN);
  g.box(-1.5, yb + 2.2, L / 2 - 12.5, 1.5, yb + 2.6, L / 2 - 9.6, 'b');
  g.set(0xe2571c, CODE.PLAIN);
  g.tube([[0, fb + 3.6, L / 2 - 6.4], [0, fb + 3.4, L / 2 - 5.6], [0, fb + 2.6, L / 2 - 1.8], [0, fb + 2.4, L / 2 - 1.1]], [0.4, 1.15, 1.15, 0.4], lod === 0 ? 10 : 6, true);
  g.set(0xd8d2be, CODE.METAL);
  g.tube([[0, fb + 1.2, zf + 7], [0, fb + 10.2, zf + 7]], [0.2, 0.12], lod === 2 ? 3 : 6);
  g.tube([[0, yb + 2.4, zb + 3], [0, t.height + 0.0, zb + 3.2]], [0.14, 0.08], lod === 2 ? 3 : 6);
  if (lod < 2) {
    g.tube([[-1.4, yb + 3.0, zb + 3.05], [1.4, yb + 3.0, zb + 3.05]], 0.07, 4);
    g.box(-1.1, yb + 3.35, zb + 2.6, 1.1, yb + 3.5, zb + 2.85);
    g.set(0x2c2f33, CODE.METAL);
    for (const s of [-1, 1]) {
      g.cyl(s * 2.2 - 0.5, fb + 1.9, zf + 6.2, 0.45, 1.0, 9, 'x');
      const q = hl.at(zf + 5.2, 2.6);
      g.box(s * (q + 0.1) - 0.14, 1.7, zf + 4.8, s * (q + 0.1) + 0.14, 3.1, zf + 5.7);
      rail(g, lod, [[s * (H - 0.25), fb + 0.05, zf + 11.5], [s * (H - 0.25), fb + 0.05, zb - 0.5]], 1.0, 3, { wires: 2, hex: 0xd8d2be, r: 0.03 });
    }
    names(g, hl, zf + 9.5, 9, 1.9, 2.9, lod);
  }
  if (lod === 0) {
    skipper(g, lod, rng, 0.8, yb + 0.02, zb + 2.2);
    stander(g, lod, rng, CREW, -2.4, fb + 1.25, zf + 7.6, 0.4, { crew: 0xe2571c, coarse: true });
    stander(g, lod, rng, CREW, H - 1.0, yb, zb + 2.3, 0.7, { crew: 0x1c2940, coarse: true });
  }
  // lights: side lights on the wings, two white ones on the masts, the stern light, deck lamps on the house
  const s = lod === 0 ? 0.22 : 0.3;
  g.lamp(CODE.RED, -(H - 0.15), yb + 1.25, zb + 1.6, s);
  g.lamp(CODE.GREEN, H - 0.15, yb + 1.25, zb + 1.6, s);
  g.lamp(CODE.WHITE, 0, fb + 10.3, zf + 7, s);
  g.lamp(CODE.WHITE, 0, t.height - 0.2, zb + 3.2, s);
  g.lamp(CODE.WHITE, 0, fb + 3.0, L / 2 - 0.2, s);
  for (const q of [-1, 1]) for (const y of [fb + 2.6, fb + 5.1]) g.lamp(CODE.BULB, q * (H - 1.4), y, zb - 0.1, lod === 0 ? 0.16 : 0);
  return { deck: fb };
}

/** The harbour tug: black hull, white house, tyres all round. */
function tug(g, t, lod, rng) {
  const L = t.length, B = t.beam, fb = 1.15;
  const hl = hull(g, lod, { L, B, fb, dr: t.draught, bow: 0.4, bp: 2.4, bq: 1.6, stern: 0.3, transom: 0.7, rake: 0.7, sheer: 0.95, sternSheer: 0.1, band: 0.22, hullHex: 0x17191c, hullCode: CODE.PLAIN, bandHex: 0xb3262a, bandCode: CODE.PLAIN, decks: [{ z0: -L / 2, z1: L / 2, y: 0.85, hex: 0x5a3a2e, code: CODE.PLAIN }], strake: 0.16, inner: 0x3a3d40 });
  house(g, lod, { plan: [[1.2, -4.6, 0.05], [1.85, -3.9, 0.02], [1.95, -3.0, 0], [1.95, 2.6, 0]], y0: 0.85, ys: 1.65, yh: 2.15, yr: 2.75, yc: 2.85, lean: 0, pane: 1.4, pillar: 0.55, over: 0.12, fascia: 0.1, glass: CODE.WINDOW });
  house(g, lod, { plan: [[0.85, -3.6, 0.1], [1.35, -3.0, 0.06], [1.5, -2.2, 0], [1.5, -0.4, 0]], y0: 2.8, ys: 3.35, yh: 4.1, yr: 4.25, yc: 4.38, lean: 0.02, pane: 0.8, pillar: 0.08, over: 0.18, fascia: 0.1, see: true });
  skipper(g, lod, rng, 0, 2.45, -2.3, { height: 1.62 }); // the floor of the wheelhouse is sunk into the house below
  g.set(0xf2b705, CODE.PLAIN);
  g.tube([[0, 2.8, 1.2], [0, 4.3, 1.25]], [0.55, 0.5], lod === 0 ? 12 : 6);
  g.set(0x17191c, CODE.PLAIN);
  g.tube([[0, 4.3, 1.25], [0, 4.6, 1.26]], [0.51, 0.49], lod === 0 ? 12 : 6, true);
  g.set(0x2c2f33, CODE.METAL);
  if (lod < 2) {
    g.cyl(-0.5, 1.2, 4.2, 0.4, 1.0, 10, 'x');
    g.tube([[-1.2, 0.85, 5.6], [-1.2, 1.7, 5.6], [1.2, 1.7, 5.6], [1.2, 0.85, 5.6]], 0.09, 6);
    g.set(0xd8d8d4, CODE.METAL);
    g.tube([[0, 4.3, -1.4], [0, 4.72, -1.4]], 0.05, 5);
    fenders(g, lod, hl, [-3.9, -2.4, -0.8, 1.1, 3.0, 4.9, 6.8], 0.95); // (none over the name)
    g.set(0x17181a, CODE.RUBBER);
    g.tube([[-0.75, 1.5, -8.95], [-0.4, 1.5, -9.4], [0, 1.52, -9.6], [0.4, 1.5, -9.4], [0.75, 1.5, -8.95]], 0.2, 7);
    stander(g, lod, rng, CREW, 1.2, 0.85, 4.8, 2.4, { crew: 0xe2571c, coarse: true });
    names(g, hl, -7.4, 2.6, 0.62, 0.86, lod);
  }
  flag(g, lod, 0, hl.top(L / 2), L / 2 - 0.3, 0.6, 1.4);
  navLights(g, lod, 1.55, 3.9, -2.0, [2.6, L / 2 - 0.3], [4.76, -1.4]);
  return { deck: 0.85 };
}

/* --------------------------------------------------------------------------------------- ships that do not move */

/** A three-masted frigate, the restaurant opposite the Strelka: dark hull, ochre gun-strake, bare yards. */
function frigate(g, t, lod) {
  const L = 46, B = t.beam, fb = 3.4;
  const o = { L, B, fb, dr: 2.6, bow: 0.3, bp: 2.3, bq: 1.5, stern: 0.2, transom: 0.66, rake: 2.0, trake: 0.5, sheer: 1.5, sternSheer: 1.3, band: 0.5, hullHex: 0x2a1c14, hullCode: CODE.WOOD, bandHex: 0x2a1c14, bandCode: CODE.WOOD, flare: -0.08, bowFlare: 0.3, decks: [{ z0: -L / 2, z1: L / 2, y: 2.7, hex: 0xa98a62 }], strake: 0.12, strakeHex: 0xc89a3a, strakeCode: CODE.PLAIN, inner: 0x7a2a22, wall: 0.2 };
  const hl = hull(g, lod, o);
  // the ochre strake with its gun ports
  for (const s of [1, -1]) {
    const nq = lod === 2 ? 6 : 22;
    for (let k = 0; k < nq; k++) {
      const a = -L / 2 + 5 + ((L - 7) * k) / nq, b = -L / 2 + 5 + ((L - 7) * (k + 1)) / nq;
      const P = (z, y) => [(hl.at(z, y) + 0.09) * s, y, z];
      g.set(0xc89a3a, CODE.PLAIN);
      for (const [u, v] of [[1.55, 1.95], [1.95, 2.35]]) g.quad(P(a, u), P(b, u), P(b, v), P(a, v), s, 0, 0);
      if (lod === 0 && k % 2 === 0) {
        const m = (a + b) / 2;
        const Q = (z, y) => [(hl.at(z, y) + 0.12) * s, y, z];
        g.set(0x1e2a36, CODE.WINDOW);
        g.quad(Q(m - 0.38, 1.62), Q(m + 0.38, 1.62), Q(m + 0.38, 2.26), Q(m - 0.38, 2.26), s, 0, 0);
        g.set(0x7a2a22, CODE.PLAIN);
        g.box(Q(m, 2.3)[0] - (s < 0 ? 0.5 : 0), 2.28, m - 0.4, Q(m, 2.3)[0] + (s > 0 ? 0.5 : 0), 2.34, m + 0.4);
      }
    }
  }
  // quarterdeck with the stern windows
  const zq = L / 2 - 9;
  const wq = hl.at(L / 2 - 2, 4) - 0.1;
  g.set(0x3a261a, CODE.WOOD);
  g.box(-wq, 2.7, zq, wq, 5.2, L / 2 - 0.4, 'b');
  g.set(0xc89a3a, CODE.PLAIN);
  g.box(-wq - 0.1, 5.1, zq - 0.1, wq + 0.1, 5.3, L / 2 - 0.2);
  ports(g, lod, -wq, wq, zq, L / 2 - 0.4, 3.6, 6, 'r', 0.75, 1.0);
  ports(g, lod, -wq, wq, zq, L / 2 - 0.4, 3.6, 3, 'l', 0.8, 0.9);
  ports(g, lod, -wq, wq, zq, L / 2 - 0.4, 3.6, 3, 's', 0.8, 0.9);
  rail(g, lod, [[-wq, 5.3, zq], [-wq, 5.3, L / 2 - 0.5], [wq, 5.3, L / 2 - 0.5], [wq, 5.3, zq]], 0.9, 1.2, { hex: 0x3a261a });
  // the restaurant under its awning amidships
  g.set(0xe9e2cf, CODE.PLAIN);
  if (lod < 2) for (const f of [1, -1]) for (const s of [-1, 1]) g.quad([0, 5.4, -8], [s * 4.4, 4.7, -8], [s * 4.4, 4.7, 8], [0, 5.4, 8], 0, f, 0);
  // masts, yards with furled sails, stays, shrouds
  const masts = [[-L / 2 + 10, 30], [0, 34.5], [L / 2 - 12, 25]];
  const seg = lod === 0 ? 7 : lod === 1 ? 5 : 3;
  for (const [z, h] of masts) {
    g.set(0xb98a4a, CODE.WOOD);
    g.tube([[0, 2.6, z], [0, h * 0.42, z + 0.2], [0, h, z + 0.5]], [0.36, 0.28, 0.1], seg);
    const yards = [0.32, 0.52, 0.69, 0.84];
    yards.forEach((f, k) => {
      const y = h * f + 1.5, w = (h * 0.27) * (1 - k * 0.2);
      g.set(0x3a261a, CODE.WOOD);
      g.tube([[-w, y, z - 0.3], [0, y, z - 0.35], [w, y, z - 0.3]], [0.07, 0.16, 0.07], lod === 0 ? 6 : 3);
      if (lod < 2) {
        g.set(0xe6dfca, CODE.PLAIN);
        g.tube([[-w * 0.9, y + 0.2, z - 0.3], [-w * 0.45, y + 0.24, z - 0.33], [0, y + 0.3, z - 0.35], [w * 0.45, y + 0.24, z - 0.33], [w * 0.9, y + 0.2, z - 0.3]], [0.06, 0.16, 0.2, 0.16, 0.06], lod === 0 ? 6 : 4);
      }
    });
    if (lod < 2) {
      g.set(0xb98a4a, CODE.WOOD);
      g.box(-1.2, h * 0.42 - 0.1, z - 0.7, 1.2, h * 0.42 + 0.05, z + 0.9);
      g.set(0x1c1813, CODE.PLAIN);
      for (const s of [-1, 1]) {
        const n = lod === 0 ? 5 : 3;
        for (let k = 0; k < n; k++) g.tube([[s * (hl.at(z + k * 0.8, 3.4) + 0.2), 3.6, z + k * 0.8 + 0.2], [s * 0.9, h * 0.42, z + 0.25]], 0.028, 3);
        for (let k = 0; k < 2; k++) g.tube([[s * (hl.at(z + 3 + k, 3.4) + 0.1), 3.6, z + 3.4 + k], [0, h * 0.86, z + 0.45]], 0.02, 3);
        if (lod === 0) for (let q = 1; q < 12; q++) {
          const f = q / 12, y = 3.6 + (h * 0.42 - 3.6) * f;
          const x = (hl.at(z + 1.5, 3.4) + 0.2) * (1 - f) + 0.9 * f;
          g.tube([[s * x, y, z + 0.2 + 0.05 * f], [s * x, y, z + (n - 1) * 0.8 * (1 - f) + 0.2]], 0.012, 3);
        }
      }
    }
    for (let k = 0; k < 6; k++) g.lamp(CODE.BULB, 0, h * (0.35 + k * 0.12), z - 0.3, lod === 0 ? 0.12 : 0);
  }
  g.set(0xb98a4a, CODE.WOOD);
  g.tube([[0, 4.6, -L / 2 + 2], [0, 7.4, -L / 2 - 8]], [0.3, 0.12], seg);
  g.set(0x1c1813, CODE.PLAIN);
  for (const [a, b] of [[[0, 7.3, -L / 2 - 7.6], [0, 27, masts[0][0] + 0.4]], [[0, 6.4, -L / 2 - 4.5], [0, 16, masts[0][0] + 0.2]], [[0, 13, masts[0][0]], [0, 30, masts[1][0] + 0.4]], [[0, 14, masts[1][0]], [0, 22, masts[2][0] + 0.4]], [[0, 6.2, L / 2 - 1], [0, 24, masts[2][0] + 0.5]]]) g.tube([a, b], lod === 2 ? 0.05 : 0.025, 3);
  for (const s of [-1, 1]) for (let k = 0; k < 18; k++) if (lod === 0 || k % 3 === 0) g.lamp(CODE.BULB, s * 4.4, 4.65, -7.8 + k * 0.92, lod === 0 ? 0.08 : 0);
  flag(g, lod, 0, 5.3, L / 2 - 0.5, 1.4, 3.2);
  navLights(g, lod, 4.4, 4.4, -8, [6.2, L / 2 - 0.4]);
  return { deck: 2.7 };
}

/** The floating restaurant: a pontoon with a two-storey glazed pavilion. */
function restaurant(g, t, lod, rng) {
  const L = t.length, B = t.beam, H = B / 2;
  g.set(0x23303a, CODE.PLAIN);
  g.box(-H, -0.6, -L / 2, H, 0.75, L / 2, 'bt');
  g.set(0x9c8a72, CODE.DECK);
  g.quad([-H, 0.75, -L / 2], [H, 0.75, -L / 2], [H, 0.75, L / 2], [-H, 0.75, L / 2], 0, 1, 0);
  g.set(0xf2f1ec, CODE.PLAIN);
  g.box(-H - 0.05, 0.6, -L / 2 - 0.05, H + 0.05, 0.8, L / 2 + 0.05, 'bt');
  const a = L / 2 - 2.5;
  house(g, lod, { plan: [[H - 2.4, -a, 0], [H - 1.4, -a + 1, 0], [H - 1.4, a, 0]], y0: 0.75, ys: 1.25, yh: 3.35, yr: 3.75, lean: 0, pane: 2.1, pillar: 0.16, see: true, hex: 0xefe9da });
  const ring = [[H - 1.6, -a - 0.8], [H - 0.5, -a + 0.5], [H - 0.5, a + 0.9]];
  roof(g, lod, { ring: [...ring.map(([x, z]) => [x, 3.78, z]), ...ring.map(([x, z]) => [-x, 3.78, z]).reverse()], half: 3, yr: 3.78, yc: 3.8, hex: 0x9c8a72, code: CODE.DECK, fascia: 0.28, fasciaHex: 0xf2f1ec });
  house(g, lod, { plan: [[H - 3.8, -a + 5.5, 0], [H - 2.8, -a + 6.5, 0], [H - 2.8, a - 5, 0]], y0: 3.8, ys: 4.2, yh: 6.1, yr: 6.4, yc: 7.3, lean: 0, pane: 2.0, pillar: 0.14, see: true, hex: 0xefe9da, over: 0.7, fascia: 0.22, roofHex: 0x4f6b58, fasciaHex: 0xf2f1ec });
  let n = 1;
  const v0 = g.p.length / 3;
  if (lod === 0) for (const [y, w, z0, z1] of [[0.77, 2.9, -a + 2.5, a - 2], [3.82, 2.0, -a + 8, a - 7]]) {
    g.set(0x6b5440, CODE.ROOM);
    g.quad([-w - 1.6, y, z0 - 2.2], [w + 1.6, y, z0 - 2.2], [w + 1.6, y, z1 + 1.8], [-w - 1.6, y, z1 + 1.8], 0, 1, 0);
    for (let z = z0; z <= z1; z += 3.4) for (const s of [-1, 1]) {
      g.set(0xf2efe6, CODE.ROOM);
      g.tube([[s * w, y + 0.1, z], [s * w, y + 0.72, z], [s * w, y + 0.75, z]], [0.6, 0.58, 0.58], 9, true);
      for (let k = 0; k < 3; k++) sitter(g, lod, rng, n++, s * w + Math.sin(k * 2.1 + 1) * 0.8, y, z - Math.cos(k * 2.1 + 1) * 0.8, 0.45, { coarse: true, blanket: false, yaw: Math.PI - (k * 2.1 + 1) });
      g.set(0xffe2b0, CODE.BULB);
      g.tube([[s * w, y + 1.95, z], [s * w, y + 2.12, z], [s * w, y + 2.2, z]], [0.3, 0.22, 0.03], 8);
    }
  }
  g.indoor(v0);
  for (const y of [0.8, 3.8]) {
    const w = y > 2 ? H - 0.65 : H - 0.15, b = y > 2 ? a + 0.7 : L / 2 - 0.15;
    rail(g, lod, [[-w, y, -b], [w, y, -b], [w, y, b], [-w, y, b], [-w, y, -b]], 1.0, 2.0, { wires: 2, hex: 0xf2f2ee });
  }
  for (const s of [-1, 1]) for (let k = 0; k < 40; k++) if (lod === 0 || k % 4 === 0) g.lamp(CODE.BULB, s * (H - 0.6), 3.42, -a + k * ((a * 2) / 40), lod === 0 ? 0.07 : 0);
  flag(g, lod, 2, 7.0, -4, 0.9, 2.0);
  navLights(g, lod, H, 1.5, -L / 2 + 1, [1.6, L / 2]);
  return { deck: 0.75 };
}

/** A river liner of the "Владимир Ильич" kind: four white decks, rows of cabin windows, boats, a raked funnel. */
function cruise(g, t, lod) {
  const L = t.length, B = t.beam, H = B / 2, fb = 3.2;
  const hl = hull(g, lod, { L, B, fb, dr: t.draught, bow: 0.16, bp: 2.0, bq: 1.5, stern: 0.1, transom: 0.84, rake: 5.5, trake: 1.8, sheer: 1.6, sternSheer: 0.2, band: 0.4, decks: null, deckHex: 0x8a8278, deckCode: CODE.PLAIN, strake: 0.12, bowFlare: 0.45, flare: 0 });
  if (lod < 2) {
    g.set(0x1e2a36, CODE.WINDOW);
    for (const s of [-1, 1]) for (let z = -L / 2 + 17; z < L / 2 - 8; z += 2.1) {
      const x = s * (hl.at(z, 1.9) + 0.03);
      g.quad([x, 1.45, z - 0.35], [x, 1.45, z + 0.35], [x, 2.2, z + 0.35], [x, 2.2, z - 0.35], s, 0, 0);
    }
  }
  const decks = [[H - 0.35, -L / 2 + 15, L / 2 - 5, 0], [H - 0.6, -L / 2 + 19, L / 2 - 9, 1], [H - 0.9, -L / 2 + 23, L / 2 - 14, 2], [H - 2.6, -L / 2 + 25, L / 2 - 30, 3]];
  for (const [w, a, b, k] of decks) {
    const y = fb + 0.05 + k * 2.65;
    const h = 2.55;
    g.set(0xf2f1ec, CODE.PLAIN);
    // rounded front
    const plan = [[w * 0.45, a, 0.18], [w * 0.8, a + 1.6, 0.1], [w, a + 4, 0], [w, b, 0]];
    house(g, Math.max(1, lod), { plan, y0: y, ys: y + 0.95, yh: y + 1.9, yr: y + h, lean: 0, pane: lod === 2 ? 200 : 2.3, pillar: 0.9, glass: CODE.WINDOW });
    const e = [[w * 0.5, a - 1.2], [w * 0.86, a + 0.7], [H - 0.05 - k * 0.22, a + 3.6], [H - 0.05 - k * 0.22, b + (k === 3 ? 1 : 3.2)]];
    roof(g, lod, { ring: [...e.map(([x, z]) => [x, y + h + 0.05, z]), ...e.map(([x, z]) => [-x, y + h + 0.05, z]).reverse()], half: 4, yr: y + h + 0.05, yc: y + h + 0.09, hex: 0xb9b2a4, code: CODE.PLAIN, fascia: 0.18, fasciaHex: 0xffffff, fasciaCode: k === 1 ? CODE.BAND : CODE.PLAIN });
    if (k < 3) for (const s of [-1, 1]) rail(g, lod, [[s * (e[1][0] - 0.1), y + h + 0.09, e[1][1] + 0.2], [s * (e[2][0] - 0.1), y + h + 0.09, e[2][1]], [s * (e[3][0] - 0.1), y + h + 0.09, e[3][1] - 0.1]], 1.0, 3.2, { wires: 2, hex: 0xf4f3ee, r: 0.03 });
    if (k < 3) rail(g, lod, [[-e[3][0] + 0.1, y + h + 0.09, e[3][1] - 0.1], [e[3][0] - 0.1, y + h + 0.09, e[3][1] - 0.1]], 1.0, 3, { wires: 2, hex: 0xf4f3ee, r: 0.03 });
    for (const s of [-1, 1]) for (let z = a + 5; z < b; z += lod === 0 ? 4.6 : 14) g.lamp(CODE.BULB, s * (w + 0.1), y + 2.3, z, lod === 0 ? 0.1 : 0);
  }
  // wheelhouse, funnel, boats, mast
  const yt = fb + 4 * 2.65 + 0.1;
  g.set(0xffffff, CODE.BAND);
  g.box(-2.0, yt, 16, 2.0, yt + 1.35, 21, 'b');
  g.set(0xf2f1ec, CODE.PLAIN);
  g.box(-2.05, yt + 0.5, 15.95, 2.05, yt + 0.85, 21.05, 'bt');
  if (lod < 2) {
    for (const s of [-1, 1]) for (const z of [-12, 0, 12, 24]) {
      g.set(0xe2571c, CODE.PLAIN);
      g.tube([[s * (H - 1.5), yt - 1.75, z - 3.2], [s * (H - 1.5), yt - 1.8, z - 2.4], [s * (H - 1.5), yt - 1.8, z + 2.4], [s * (H - 1.5), yt - 1.75, z + 3.2]], [0.15, 0.75, 0.75, 0.15], lod === 0 ? 9 : 5);
      g.set(0xd8d8d4, CODE.METAL);
      for (const d of [-2, 2]) g.tube([[s * (H - 2.6), yt - 2.5, z + d], [s * (H - 2.4), yt - 0.7, z + d], [s * (H - 1.4), yt - 0.6, z + d]], 0.08, 4);
    }
    g.set(0xd8d8d4, CODE.METAL);
    g.tube([[0, yt, -L / 2 + 31], [0, t.height, -L / 2 + 32]], [0.16, 0.08], 5);
    names(g, hl, -L / 2 + 13, 11, 2.2, 3.2, lod);
  }
  flag(g, lod, 0, hl.top(L / 2) + 0.05, L / 2 - 0.5, 1.4, 3.4);
  navLights(g, lod, H - 1.2, yt - 1.0, -L / 2 + 26, [5, L / 2 - 0.5], [t.height - 0.1, -L / 2 + 32]);
  return { deck: fb };
}

/* ---------------------------------------------------------------------------------------------- the landings */

/** A ticket kiosk with its window, a price board and a striped blind. */
function kiosk(g, lod, x, y, z) {
  const w = 1.0, d = 0.75, h = 2.15;
  g.set(0xf0ece0, CODE.PLAIN);
  g.box(x - d, y, z - w, x + d, y + h, z + w, 'b');
  g.set(0xffffff, CODE.BAND);
  g.box(x - d - 0.12, y + h, z - w - 0.12, x + d + 0.12, y + h + 0.16, z + w + 0.12);
  if (lod === 2) return;
  g.set(0x1e2a36, CODE.WINDOW);
  g.quad([x + d + 0.01, y + 1.0, z - 0.6], [x + d + 0.01, y + 1.0, z + 0.35], [x + d + 0.01, y + 1.75, z + 0.35], [x + d + 0.01, y + 1.75, z - 0.6], 1, 0, 0);
  g.quad([x - 0.5, y + 1.0, z - w - 0.01], [x + 0.5, y + 1.0, z - w - 0.01], [x + 0.5, y + 1.75, z - w - 0.01], [x - 0.5, y + 1.75, z - w - 0.01], 0, 0, -1);
  g.set(0xd8d2c4, CODE.WOOD);
  g.box(x + d, y + 0.93, z - 0.7, x + d + 0.22, y + 0.98, z + 0.45);
  // blind of the livery colour with white stripes
  for (let k = 0; k < 6; k++) {
    g.set(k % 2 ? 0xf4f3ee : 0xffffff, k % 2 ? CODE.PLAIN : CODE.CLOTH);
    const a = z - 0.8 + k * 0.23, b = a + 0.23;
    for (const f of [1, -1]) g.quad([x + d, y + 2.05, a], [x + d, y + 2.05, b], [x + d + 0.55, y + 1.8, b], [x + d + 0.55, y + 1.8, a], 0.3 * f, f, 0);
  }
  // price boards
  g.set(0x1d3f8a, CODE.PLAIN);
  g.box(x + d, y + 1.0, z + 0.5, x + d + 0.03, y + 1.85, z + 0.92);
  g.set(0xf4f3ee, CODE.PLAIN);
  for (let k = 0; k < 5; k++) g.box(x + d + 0.03, y + 1.1 + k * 0.14, z + 0.55, x + d + 0.035, y + 1.17 + k * 0.14, z + 0.87 - (k % 2) * 0.1, 'b');
}

/** An easel board with the routes, facing the shore. */
function board(g, x, y, z, hex) {
  for (const s of [-1, 1]) {
    g.set(hex, CODE.PLAIN);
    g.quad([x + s * 0.2, y, z - 0.32], [x + s * 0.2, y, z + 0.32], [x, y + 1.1, z + 0.32], [x, y + 1.1, z - 0.32], s, 0.2, 0);
    g.set(0xf4f3ee, CODE.PLAIN);
    for (let k = 0; k < 5; k++) {
      const f = 0.2 + k * 0.14, x0 = x + s * (0.2 * (1 - f) + 0.012), x1 = x + s * (0.2 * (1 - f - 0.07) + 0.012);
      g.quad([x0, y + f * 1.1, z - 0.25], [x0, y + f * 1.1, z + 0.22 - (k % 3) * 0.08], [x1, y + (f + 0.07) * 1.1, z + 0.22 - (k % 3) * 0.08], [x1, y + (f + 0.07) * 1.1, z - 0.25], s, 0.2, 0);
    }
  }
}

/**
 * A landing pontoon: a steel box with a planked deck 0.55 above the water, rails towards the shore and at the ends,
 * bollards and tyres at the water side (+X), a ticket kiosk, a board, flags, people waiting.
 */
function pontoon(g, t, lod, rng) {
  const L = t.length, B = t.beam, H = B / 2, y = 0.55;
  const big = L > 12, stage = L > 20;
  g.set(0x2a3138, CODE.PLAIN);
  g.box(-H, -0.35, -L / 2, H, y - 0.05, L / 2, 'bt');
  g.set(0x9a8468, CODE.DECK);
  g.quad([-H, y, -L / 2], [H, y, -L / 2], [H, y, L / 2], [-H, y, L / 2], 0, 1, 0);
  g.set(0xffffff, CODE.BAND);
  g.box(-H - 0.03, y - 0.16, -L / 2 - 0.03, H + 0.03, y, L / 2 + 0.03, 'bt');
  if (lod < 2) {
    g.set(0x17181a, CODE.RUBBER);
    for (let z = -L / 2 + 1.2; z <= L / 2 - 1; z += (L - 2.4) / Math.round((L - 2.4) / 2.4)) if (lod === 0) g.torus(H + 0.09, 0.22, z, 0.24, 0.09, 'x', 12, 6);
    else g.cyl(H, 0.22, z, 0.32, 0.14, 7, 'x');
    g.set(0x2c2f33, CODE.METAL);
    for (const z of [-L / 2 + 0.7, 0, L / 2 - 0.7]) {
      g.cyl(H - 0.22, y, z, 0.07, 0.3, 7);
      g.cyl(H - 0.22, y + 0.26, z, 0.11, 0.06, 7);
    }
  }
  // the granite step of the descent meets the shore side: in the middle, or towards the stern end (fairway.js)
  const gap = stage ? 1.7 : 2.2;
  const R = { wires: 1, hex: 0x3a3f44 };
  rail(g, lod, [[-H + 0.08, y, -gap], [-H + 0.08, y, -L / 2 + 0.08], [H - 0.55, y, -L / 2 + 0.08]], 1.0, 1.3, R);
  if (stage) rail(g, lod, [[-H + 0.08, y, gap], [-H + 0.08, y, L / 2 - 0.08], [H - 0.55, y, L / 2 - 0.08]], 1.0, 1.3, R);
  else rail(g, lod, [[-H + 0.5, y, L / 2 - 0.08], [H - 0.55, y, L / 2 - 0.08]], 1.0, 1.3, R);
  let n = 1;
  if (stage) {
    // the landing stage of the Neva: a long glazed waiting room under a deep roof
    house(g, lod, { plan: [[1.7, -8.2, 0], [1.7, 5.0, 0]], y0: y, ys: y + 0.7, yh: y + 2.0, yr: y + 2.35, lean: 0, pane: 1.7, pillar: 0.1, see: true, hex: 0xefeade });
    const e = [[2.75, -10.2], [2.75, 9.6]];
    roof(g, lod, { ring: [...e.map(([x, z]) => [x, y + 2.45, z]), ...e.map(([x, z]) => [-x, y + 2.45, z]).reverse()], half: 2, yr: y + 2.45, yc: y + 2.8, hex: 0xffffff, code: CODE.BAND, fascia: 0.24, fasciaHex: 0xf4f3ee });
    g.set(0xe6e6e0, CODE.METAL);
    if (lod < 2) for (const z of [-9.8, -4.5, 0.6, 5.2, 9.2]) for (const s of [-1, 1]) g.tube([[s * 2.45, y, z], [s * 2.45, y + 2.3, z]], 0.05, 6);
    const v0 = g.p.length / 3;
    for (let z = -7; z < 4; z += 1.9) for (const s of [-1, 1]) {
      if (lod === 0) sitter(g, lod, rng, n, s * 1.15, y, z, 0.45, { coarse: true, blanket: false, yaw: (s * Math.PI) / 2 });
      n++;
    }
    g.indoor(v0);
    kiosk(g, lod, -0.6, y, 7.2);
    for (let k = 0; k < 22; k++) for (const s of [-1, 1]) if (lod === 0 || k % 3 === 0) g.lamp(CODE.BULB, s * 2.6, y + 2.15, -9.9 + k * 0.92, lod === 0 ? 0.07 : 0);
  } else {
    kiosk(g, lod, -H + 0.95, y, -L / 2 + 1.35);
    // a light awning on posts over the queue
    const z0 = -L / 2 + 2.75, z1 = big ? 2.6 : 2.0;
    const w = H - 0.35, yr = y + 2.35;
    const e = [[w, z0], [w, z1]];
    roof(g, lod, { ring: [...e.map(([x, z]) => [x - 0.15, yr, z]), ...e.map(([x, z]) => [-x - 0.15, yr, z]).reverse()], half: 2, yr, yc: yr + 0.32, hex: 0xffffff, code: CODE.CLOTH, fascia: 0.16, fasciaHex: 0xf4f3ee });
    g.set(0xe6e6e0, CODE.METAL);
    if (lod < 2) for (const z of [z0 + 0.15, (z0 + z1) / 2, z1 - 0.15]) for (const s of [-1, 1]) g.tube([[s * (w - 0.1) - 0.15, y, z], [s * (w - 0.1) - 0.15, yr - 0.1, z]], 0.035, 5);
    for (let k = 0; k < 14; k++) for (const s of [-1, 1]) if ((lod === 0 || k % 3 === 0) && z0 + 0.3 + k * 0.7 < z1) g.lamp(CODE.BULB, s * (w - 0.05) - 0.15, yr - 0.2, z0 + 0.3 + k * 0.7, lod === 0 ? 0.06 : 0);
    if (lod < 2 && big) bench(g, lod, -H + 0.3, -H + 1.9, z0 + 0.9, y);
  }
  if (lod < 2) {
    board(g, H - 0.7, y, L / 2 - 1.2, 0xb3262a);
    if (big) board(g, H - 0.8, y, -L / 2 + 3.4, 0x1d6a4a);
    for (const s of stage ? [-1, 1] : [-1]) lifebuoy(g, lod, -H + 0.03, y + 0.6, stage ? s * (L / 2 - 1.2) : -gap - 0.35);
  }
  // flags of the company and of the country
  flag(g, lod, -H + 0.12, y, L / 2 - 0.15, 0.55, 3.0);
  flag(g, lod, -H + 0.12, y, -L / 2 + 0.15, 0.5, 2.9, 0x1d3f8a);
  // people waiting: a queue at the kiosk, others along the edge looking at the water
  const q = stage ? 16 : big ? 11 : 6;
  for (let k = 0; k < q; k++) {
    const own2 = own(500 + n, 0, 0);
    let x, z, a;
    if (k < q * 0.4) {
      x = (stage ? 1.05 : -H + 2.05) + k * 0.07 + own2.range(-0.1, 0.1);
      z = stage ? 7.0 - k * 0.66 : -L / 2 + 1.5 + k * 0.66;
      if (stage) x = Math.max(x, k > 1 ? 2.0 : 0);
      a = (stage ? Math.PI : 0) + own2.range(-0.4, 0.4);
    } else if (stage) {
      x = own2.range(1.95, H - 0.4) * (own2.chance(0.75) ? 1 : -1);
      z = own2.range(-9.5, 4.5);
      a = own2.range(-3, 3);
    } else {
      x = own2.range(big ? -0.2 : 0.1, H - 0.45);
      z = own2.range(-L / 2 + 3.6, L / 2 - 2.2);
      a = own2.range(-2.6, 2.6);
    }
    stander(g, lod, rng, n++, x, y, z, a, { coarse: lod > 0 });
  }
  g.lamp(CODE.WHITE, H - 0.2, y + 1.0, -L / 2 + 0.2, lod === 0 ? 0.1 : 0);
  return { deck: y };
}

const BUILDERS = { fontanka, moika, launch, runabout, rib, taxi, sup, neva, banquet, meteor, cargo, tug, frigate, restaurant, cruise, pontoon, pontoonS: pontoon, stage: pontoon, catamaran, police, rescue, pilot, jetski, barque, corvette, sweeper, submarine };

/** Levels of detail of every model. */
export const LEVELS = 3;

/**
 * @typedef {Object} VesselModel
 * @property {Float32Array} position @property {Int8Array} normal four per vertex, normalised @property {Uint8Array} color
 *   four per vertex, the square root of the linear colour @property {Uint16Array} uv normalised @property {Uint16Array} aux
 *   (code, number of the passenger) @property {Uint32Array} index @property {number} triangles
 * @property {Float32Array} lights `[x, y, z, kind]` per lamp (0 red, 1 green, 2 white, 3 warm bulb)
 * @property {Object|null} glass the same for the see-through panes (level 0)
 * @property {number} deck height of the deck of the passengers
 * @property {number[]|null} ride where a rider sits `[x, eye y, z]` (local), or null
 * @property {number} seats passengers drawn (numbers 1..seats) @property {number} rideSeat whose place the rider takes (this one and the next stay empty)
 * @property {number} rideFront the place in front of him, empty too with the next one, or 0
 */

/**
 * Build the model of a vessel type at a level of detail.
 * @param {import('./types.js').VesselType} t
 * @param {number} lod 0 close, 1 middle, 2 far
 * @returns {VesselModel}
 */
export function buildModel(t, lod = 0) {
  const fn = BUILDERS[t.id];
  if (!fn) throw new Error(`no model for vessel type ${t.id}`);
  const g = new Soup();
  boatId = t.id;
  rideAt = RIDE[t.id] || null;
  const info = fn(g, t, lod, new Rng(seedFrom('boat-model', t.id))) || {};
  const out = g.pack();
  const sum = new Map();
  let seats = 0;
  for (let v = 0; v < out.aux.length / 2; v++) {
    const n = out.aux[v * 2 + 1];
    if (!n || n >= CREW) continue;
    seats = Math.max(seats, n);
    if (!info.ride) continue;
    const e = sum.get(n) || [0, 0, 0];
    e[0] += out.position[v * 3];
    e[1] += out.position[v * 3 + 2];
    e[2]++;
    sum.set(n, e);
  }
  // the passenger whose place a rider takes (hidden while the player rides)
  let rideSeat = 0;
  let bd = 0.6;
  if (info.ride) for (const [n, e] of sum) {
    const d = Math.hypot(e[0] / e[2] - info.ride[0], e[1] / e[2] - info.ride[2]);
    if (d < bd) (bd = d), (rideSeat = n);
  }
  // a neighbour at his elbow would be cut open by the near plane: the place beside goes too (the lower number is kept)
  const by = rideSeat && sum.get(rideSeat - 1);
  if (by && Math.hypot(by[0] / by[2] - info.ride[0], by[1] / by[2] - info.ride[2]) < 0.9) rideSeat--;
  // and on the big boats nobody sits straight in front of him: a trip is for looking out
  const across = (n) => {
    const e = sum.get(n);
    const ahead = e ? info.ride[2] - e[1] / e[2] : 0;
    return ahead > 0.45 && ahead < 1.4 ? Math.abs(e[0] / e[2] - info.ride[0]) : Infinity;
  };
  let rideFront = 0;
  if (info.ride && seats > 20) {
    for (const n of sum.keys()) if (across(n) < Math.min(0.5, rideFront ? across(rideFront) : 1)) rideFront = n;
    if (rideFront && across(rideFront - 1) < across(rideFront + 1)) rideFront--;
  }
  return { ...out, glass: g.glass && lod === 0 ? g.glass.pack() : null, deck: info.deck ?? 0.5, ride: info.ride || null, seats, rideSeat, rideFront };
}
