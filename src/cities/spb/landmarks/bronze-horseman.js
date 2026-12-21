/**
 * Медный всадник (1768–1782, É. M. Falconet; head by M.-A. Collot, serpent by F. Gordeev). Dossier:
 * docs/style/landmarks.md §3.6.
 *
 * Local frame: origin = the mapped point of the monument (node «Петру Великому») on the ground of the lawn,
 * +z = where the horse looks: the Neva (324°); +x = towards the Senate (234°), −x = towards the Admiralty (54°).
 *
 * The Thunder Stone: one granite boulder shaped as a breaking wave, 14 m long and 6 m wide at the foot [K]: a ramp
 * 1.5 m high at the back rising at about 20° to a crest 5.1 m high that overhangs the front. On it the horse
 * rears on its hind legs, the long tail sweeping down to the rock (the third support) over the serpent; the rider
 * sits upright, bareheaded with a laurel wreath, the right arm stretched forward, palm down. Total 10.4 m [S].
 * Inscriptions in bronze letters on the long sides [S:W for the texts; which side holds which is not confirmed,
 * the dossier's table is followed: Russian towards the Senate, Latin towards the Admiralty].
 * At the near level the horse is the extension's `fineHorse` (lofted body, arched neck, modelled head, jointed
 * legs); the mid and far levels use the kit's cheapest horseman.
 */
import { rng, fineRider } from '../../../world/landmark/ext/isaac-admiralty/index.js';

export const meta = {
  id: 'bronze-horseman',
  name: 'Медный всадник',
  replaces: [],
  at: { e: -757.9, n: -291.75 },
  facing: 324,
  ground: 'curb',
  radius: 12,
  height: 10.4,
  clear: [{ x: 0, z: -1.5, r: 9.5, props: true, barriers: true }],
  flood: { color: '#FFE2B8', strength: 1.15 },
  studio: { detail: [0, 7.4, 3.6, 9, 40, 8] },
};

const L0 = -8.9, L1 = 5.6; // the rock from the back to the tip of the overhanging crest
const CREST = 3.0; // where the top reaches its full height

/** Height of the top of the rock along its length (z), the wave profile. */
function topAt(z) {
  if (z < L0) return 0;
  const t = (z - L0) / (CREST - L0); // 0 at the back, 1 at the crest
  if (t <= 1) return 1.4 + 3.7 * Math.pow(Math.max(0, t), 1.25);
  return 5.1 + 0.08 * Math.sin((z - CREST) * 2.4);
}

/** Integer hash of a lattice point to 0..1 (deterministic, no Math.random). */
function hash3(x, y, z) {
  let h = (Math.imul(x, 374761393) + Math.imul(y, 668265263) + Math.imul(z, 1274126177)) | 0;
  h = Math.imul(h ^ (h >>> 13), 1103515245);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

/** Smooth value noise in 0..1. */
function noise3(x, y, z) {
  const xi = Math.floor(x), yi = Math.floor(y), zi = Math.floor(z);
  const fx = x - xi, fy = y - yi, fz = z - zi;
  const sx = fx * fx * (3 - 2 * fx), sy = fy * fy * (3 - 2 * fy), sz = fz * fz * (3 - 2 * fz);
  const l = (a, b, t) => a + (b - a) * t;
  const c = (i, j, m) => hash3(xi + i, yi + j, zi + m);
  return l(
    l(l(c(0, 0, 0), c(1, 0, 0), sx), l(c(0, 1, 0), c(1, 1, 0), sx), sy),
    l(l(c(0, 0, 1), c(1, 0, 1), sx), l(c(0, 1, 1), c(1, 1, 1), sx), sy),
    sz,
  );
}

/** Rugged granite: two octaves of noise plus horizontal ledges (the stone was split along its bedding). */
function rough(x, y, z) {
  const n = noise3(x * 0.8 + 11, y * 0.9, z * 0.8) * 0.55 + noise3(x * 2.1, y * 2.3 + 5, z * 2.1) * 0.3 + noise3(x * 5, y * 5, z * 5 + 3) * 0.12;
  const ledge = 0.12 * Math.abs(((y * 1.35 + noise3(z * 0.5, 0, x * 0.5) * 1.2) % 1) - 0.5);
  return n - 0.48 + ledge;
}

/**
 * The Thunder Stone as a loft of rough cross-sections from the back to the overhanging crest.
 */
function thunderStone(g, k, M) {
  const R = rng(1782);
  const nz = g.near ? 52 : g.mid ? 12 : 6;
  const np = g.near ? 34 : g.mid ? 10 : 6;
  const amp = g.near ? 0.7 : g.mid ? 0.3 : 0;
  const rings = [];
  for (let j = 0; j <= nz; j++) {
    const z = L0 + ((L1 - L0) * j) / nz;
    const top = j === 0 ? 1.0 : Math.max(1.2, topAt(Math.min(z, 4.9)));
    // width: 6 m at the foot, narrowing a little to the crest; the nose of the wave is thinner
    const nose = z > 3.4 ? (z - 3.4) / (L1 - 3.4) : 0;
    const back = Math.min(1, (z - L0) / 3);
    const wb = (4.4 + 1.6 * back) * (1 - 0.3 * nose);
    // a ridge rather than a loaf: the top is much narrower than the foot, the crest a sharp wave
    const wt = wb * (0.42 - 0.12 * nose);
    // the undercut: the front of the crest overhangs, its underside lifts off the ground
    const yb = z > 3.9 ? Math.min(top - 0.7, (z - 3.9) * 2.6) : 0;
    const end = j === 0 || j === nz ? 0.35 : 1;
    const ring = [];
    for (let i = 0; i < np; i++) {
      // a rounded outline: up the left side, over the top, down the right side, along the bottom
      const a = (i / np) * Math.PI * 2;
      const c = Math.cos(a), s = Math.sin(a);
      const ex = Math.sign(c) * Math.pow(Math.abs(c), 0.55), ey = Math.sign(s) * Math.pow(Math.abs(s), 0.55);
      const yy = yb + ((ey + 1) / 2) * (top - yb);
      const w = wb + (wt - wb) * ((ey + 1) / 2);
      let x = (ex * w) / 2, y = yy;
      // the hooves stand on a calmer top; elsewhere the granite is torn and stepped
      const calm = (ey > 0.5 && z > 2.2 && z < 4.9 && Math.abs(x) < 1.1) || (Math.abs(z - INSCR.z) < INSCR.w / 2 + 0.4 && Math.abs(y - INSCR.y) < INSCR.h / 2 + 0.4) ? 0.15 : 1;
      const d = amp * end * calm * rough(x, y, z);
      x += ex * d;
      if (ey > -0.6) y += Math.max(-0.5, ey * d * 0.8);
      const jit = g.far ? 0 : 0.05;
      ring.push([x + (R() - 0.5) * jit, Math.max(yb, y), z + (R() - 0.5) * jit * 2 * end]);
    }
    // the bottom on the ground
    rings.push(ring.map((p) => (p[1] < 0.02 ? [p[0], 0, p[2]] : p)));
  }
  g.mat(k.mat(k.KIND.stone, '#8E8782')).flood(0.85);
  g.loft({ rings, closed: true, smooth: !g.far, capStart: true, capEnd: true });
}

/** The flank of the rock without its roughness: |x| of the surface at (y, z) (the inscriptions sit on it). */
function flankX(z, y) {
  const top = Math.max(1.2, topAt(Math.min(z, 4.9)));
  const back = Math.min(1, (z - L0) / 3);
  const wb = 4.4 + 1.6 * back, wt = wb * 0.42;
  const t = Math.min(1, Math.max(0, y / top));
  const ey = 2 * t - 1;
  const sAbs = Math.pow(Math.abs(ey), 1 / 0.55);
  const ex = Math.pow(Math.sqrt(Math.max(0, 1 - sAbs * sAbs)), 0.55);
  return (ex * (wb + (wt - wb) * t)) / 2;
}

/** Where the inscriptions are: along the flank (z) and their middle height. */
const INSCR = { z: -1.4, y: 2.0, w: 4.0, h: 1.25 };

/** The bronze inscription on one flank (x > 0, the Senate side, when `side` = 1), on a smoothed band of the rock. */
function inscription(g, k, side, text) {
  // a smoothed band of the flank with the letters, leaning back with the rock; +z out of the flank
  const xs = flankX(INSCR.z, INSCR.y) + 0.06;
  g.push().rotY(side * 90).at(-side * INSCR.z, INSCR.y, xs).rotX(-16);
  g.mat(k.mat(k.KIND.stone, '#99928C'));
  g.box({ w: INSCR.w, h: INSCR.h, d: 1.2, y: -INSCR.h / 2, z: -0.6 });
  g.text({ text, h: 0.24, w: INSCR.w - 0.3, x: 0, y: 0.34, z: 0.012, mat: k.mat(k.KIND.bronze, '#5A5238'), font: 'serif', spacing: 0.06 });
  g.pop();
}

export function build(k, env) {
  const g = k.geo(env);
  const M = k.M;
  const bronze = k.mat(k.KIND.patina, '#3F4A40'); // dark bronze, greener in the folds

  thunderStone(g, k, M);
  if (!g.far) {
    inscription(g, k, 1, 'ПЕТРУ перьвому\nЕКАТЕРИНА вторая\nлѣта 1782');
    inscription(g, k, -1, 'PETRO primo\nCATHARINA secunda\nMDCCLXXXII');
  }

  /* the horseman, rearing on the crest */
  const HZ = 4.35; // the horse's origin: the hind hooves stand on the crest, the forelegs over the drop
  g.mat(bronze).flood(1.3);
  const H = 2.85; // withers: the group is 5.35 m high over the crest [S]
  const hy = topAt(HZ - 0.36 * H) - 0.08;
  g.push().at(0, hy, HZ);
  const horseman = () =>
    fineRider(g, {
      h: H,
      pose: { base: 'rear', pitch: 38, FL: [72, -115], FR: [55, -100], HL: [16, -22], HR: [6, -8], neck: 24, turn: 7 },
      tail: false,
      rider: {
        // Peter in a loose Russian shirt and a cloak flowing back over the croup, bareheaded with long curls under
        // a laurel wreath; the right arm stretched out over the river, palm down; the left hand on the reins
        pose: { base: 'command', armR: [84, 22, 4], armL: [30, 15, 70], look: -6, lean: -4 },
        handR: 'open',
        cloak: true,
        robe: 'short',
        hair: 'curls',
        headdress: 'wreath',
        detail: 'high',
        seed: 17,
        h: H * 1.16,
      },
    });
  // beyond the near range the group is a few dozen pixels high: the cheapest horseman will do
  if (g.mid) g.withLod('far', horseman);
  else horseman();
  g.pop();
  // the long tail sweeping down to the rock behind the hind hooves, the third support
  if (g.near) {
    const tz = HZ - 0.36 * H; // the hind hips
    const path = [[0, hy + 1.85, tz - 0.55], [0, hy + 1.45, tz - 1.0], [0.05, hy + 0.8, tz - 1.35], [0.12, hy + 0.15, tz - 1.6], [0.1, topAt(tz - 1.8) - 0.1, tz - 1.85]];
    g.tube({ path, radii: [0.12, 0.16, 0.17, 0.15, 0.12], segments: g.seg(8, 5) });
    // the serpent writhing under the hind hooves and the tail, about 3 m
    const sp = [];
    for (let t = 0; t <= 16; t++) {
      const z = tz + 0.9 - t * 0.2;
      sp.push([Math.sin(t * 0.9) * 0.45 + (t > 12 ? (t - 12) * 0.25 : 0), topAt(z) + 0.1 + Math.abs(Math.sin(t * 0.7)) * 0.12, z]);
    }
    g.tube({ path: sp, radii: sp.map((_, t) => 0.13 - t * 0.0065), segments: g.seg(7, 4) });
    g.ball({ r: 0.15, x: sp[0][0], y: sp[0][1] + 0.05, z: sp[0][2] + 0.1, segments: g.seg(8, 5), rings: g.seg(6, 4) });
  }
  return g;
}

/** The rock as a solid you walk round (its foot is too high to climb onto), the statue out of reach on top. */
export function collision(c) {
  c.box({ x: 0, z: (L0 + L1) / 2, w: 6.2, d: L1 - L0, y0: 0, y1: 5.2 });
}
