/**
 * Марсово поле: the Memorial to the Fighters of the Revolution (Lev Rudnev, 1917–1919) and the eternal flame
 * (1957). Dossier: docs/style/landmarks.md §3.17. The lawn, paths, lilac and lamps are the city's layers; the
 * Suvorov monument on the north side is its own model (`suvorov-monument`).
 *
 * Local frame: origin = the centre of the four mapped corner walls [M] (the flame), +z = azimuth 338.8°, so the
 * sides of the square run along the axes (the field's long axis is x).
 *
 * The plan [M]: a square ring 47.6 m outside (the dossier's 53 m is an estimate; the mapped walls win), four
 * L-shaped corner walls 3.6 m thick with arms 18 m long, open 11.6 m in the middle of every side. The walls [E]:
 * stacks of big plain blocks of pink and grey granite in several shades, ≈ 3 m at the corners stepping down to
 * 1.2 m at the openings; on the end faces the texts by Lunacharsky (only the first lines of the best known are
 * drawn). Inside: 12 flat grave slabs and, in the middle, the flame in a low square granite frame.
 */

const S = 23.8, T = 3.6, ARM = 18.0;
// the steps of every arm, from the corner towards the opening: [distance from the corner where it ends, height]
const STEPS = [[9.6, 3.0], [11.8, 2.6], [13.9, 2.2], [16.0, 1.75], [ARM, 1.25]];
const SHADES = ['#A08C86', '#8E8782', '#977F79'];

export const meta = {
  id: 'field-of-mars',
  name: 'Марсово поле',
  replaces: [],
  at: { e: 896.95, n: 505.72 },
  facing: 338.8,
  ground: 'curb',
  radius: 36,
  height: 3.2,
  clear: [{ r: 27, props: true, barriers: true }],
  flood: { color: '#FFE6C4', strength: 0.7 },
  studio: { detail: [0, 1.5, S, 26, 25, 12] },
};

/** A stable hash in 0..1 of two integers. */
function hash(a, b) {
  let h = Math.imul(a + 0x9e37, 0x85ebca6b) ^ Math.imul(b + 0x632b, 0xc2b2ae35);
  h ^= h >>> 15;
  h = Math.imul(h, 0x27d4eb2f);
  return ((h ^ (h >>> 13)) >>> 0) / 4294967296;
}

/**
 * The eight arms in local frames: each `[x0, z0, deg]` puts its outer face on the local x axis from the corner
 * (x = 0) towards the opening (x = ARM), the wall body at local z ∈ [−T, 0], seen from outside.
 */
function arms() {
  const out = [];
  // the four sides in kit order seen from outside: front (+z), right (+x), back (−z), left (−x)
  const sides = [[-S, S, 0], [S, S, 90], [S, -S, 180], [-S, -S, 270]];
  for (const [x, z, deg] of sides) {
    const a = (deg * Math.PI) / 180;
    const ux = Math.cos(a), uz = -Math.sin(a); // along the side, left to right seen from outside
    out.push([x, z, deg, 1]); // from the left corner
    out.push([x + ux * 2 * S, z + uz * 2 * S, deg, -1]); // from the right corner, running back
  }
  return out;
}

export function build(k, env) {
  const g = k.geo(env);
  const K = k.KIND;
  // the stacks read as dressed granite: one solid body per step with the ashlar joints of big blocks drawn by
  // the shader (they fade out with distance, so nothing shimmers from the air), the shades alternating from step
  // to step as the "ready stones" of several quarries do, a projecting footing course and a capping course
  const body = SHADES.map((h) => k.mat(K.stone, h, { pattern: 'ashlar', param: 68 }));
  const caps = ['#8C8580', '#968681', '#86807C'].map((h) => k.mat(K.stone, h));
  const foot = k.mat(K.stone, '#7E7874', { pattern: 'ashlar', param: 45 });
  g.flood(0.7);
  let seed = 1;
  for (const [x, z, deg, dir] of arms()) {
    g.push().at(x, 0, z).rotY(deg);
    if (dir < 0) g.mirrorX();
    // the corner block is the full thickness; the arm runs along x with its outer face on z = 0
    let u0 = 0;
    // the footing course under the whole arm, a little proud of both faces (near: separate long blocks)
    if (g.near) {
      let u = -0.25, j = 0;
      while (u < ARM - 0.05) {
        const len = Math.min(ARM - u, 1.9 + hash(seed + 11, j) * 1.2);
        g.mat(foot);
        g.box({ w: len - 0.015, h: 0.42, d: T + 0.5, x: u + len / 2, z: -T / 2, open: 'b' });
        u += len;
        j++;
      }
    }
    STEPS.forEach(([u1, h], si) => {
      const shade = Math.floor(hash(seed, si * 7 + 3) * 3);
      g.mat(body[shade]);
      const ch = g.near ? 0.28 : 0; // the capping course
      g.box({ w: u1 - u0, h: h - ch, d: T, x: (u0 + u1) / 2, z: -T / 2, open: 'b' });
      if (g.near) {
        // the capping slabs, each a separate stone of its own shade, overhanging both faces and the riser
        const last = si === STEPS.length - 1;
        const end = u1 + (last ? 0.12 : 0.06);
        let u = u0, j = 0;
        while (u < end - 0.05) {
          const len = Math.min(end - u, 1.3 + hash(seed + 5, si * 31 + j) * 0.8);
          g.mat(caps[Math.floor(hash(seed + 9, si * 17 + j) * caps.length)]);
          g.box({ w: len - 0.012, h: ch, d: T + 0.14, x: u + len / 2, y: h - ch, z: -T / 2, open: 'b' });
          u += len;
          j++;
        }
      }
      u0 = u1;
    });
    seed++;
    g.pop();
  }
  // the return arms of each corner (along the other side) are the next side's first arm: the corners close
  // themselves because every side starts at its left corner and the previous side ends at it
  if (!g.far) {
    // the eight end faces beside the openings carry Lunacharsky's texts: the first lines of the two best known
    // are written out; the other six faces get the carved lines of a text without words (not invented ones)
    const e = S - ARM - 0.02, c = S - T / 2;
    const faces = [
      [-e, c, 90, 'НЕ ЖЕРТВЫ — ГЕРОИ\nЛЕЖАТ ПОД ЭТОЙ\nМОГИЛОЙ'],
      [e, c, -90, 'БЕССМЕРТЕН ПАВШИЙ\nЗА ВЕЛИКОЕ ДЕЛО'],
      [-e, -c, 90, null], [e, -c, -90, null],
      [-c, -e, 0, null], [-c, e, 180, null],
      [c, -e, 0, null], [c, e, 180, null],
    ];
    const carved = k.mat(K.stone, '#5E5450');
    for (const [x, z, deg, text] of faces) {
      g.push().at(x, 0, z).rotY(deg);
      if (text) g.text({ text, h: 0.12, w: 3.0, x: 0, y: 0.75, z: 0, mat: carved, font: 'serif', spacing: 0.04 });
      else if (g.near) {
        g.mat(carved);
        for (let i = 0; i < 5; i++) {
          const w = i === 4 ? 1.1 : 2.2 - (i % 2) * 0.3;
          g.quad([-w / 2, 0.84 - i * 0.12, 0.005], [w / 2, 0.84 - i * 0.12, 0.005], [w / 2, 0.9 - i * 0.12, 0.005], [-w / 2, 0.9 - i * 0.12, 0.005]);
        }
      }
      g.pop();
    }
  }
  if (g.near) {
    // the grave slabs, three along each inner face: a low polished stone with a raised name plate
    for (let side = 0; side < 4; side++) {
      g.push().rotY(side * 90);
      for (const x of [-12, 0, 12]) {
        g.mat(k.mat(K.polished, '#6E5E5A')).flood(0.4);
        g.box({ w: 2.4, h: 0.14, d: 1.3, x, z: S - T - 2.4 });
        g.mat(k.mat(K.polished, '#5E5452'));
        g.box({ w: 1.6, h: 0.05, d: 0.7, x, y: 0.14, z: S - T - 2.4 });
      }
      g.pop();
    }
  }
  // the eternal flame: a low square granite frame round a bronze star-shaped burner, the flame always alight
  g.mat(k.mat(K.polished, '#8E8782')).flood(0.6);
  g.box({ w: 2.3, h: 0.35, d: 2.3, open: 'b' });
  g.mat(k.mat(K.stone, '#3A3634'));
  g.box({ w: 1.5, h: 0.05, d: 1.5, y: 0.35 });
  g.mat(k.mat(K.flat, '#FFB347')).flood(2);
  g.lathe({ profile: [[0.32, 0.38], [0.36, 0.55], [0.22, 0.8], [0.08, 1.0], [0, 1.08]], segments: g.seg(10, 6, 4), lobes: 5, lobeDepth: 0.35, twist: 70 });
  g.flood(1);
  return g;
}

export function collision(c) {
  for (const [x, z, deg, dir] of arms()) {
    const a = (deg * Math.PI) / 180;
    const ux = Math.cos(a) * dir, uz = -Math.sin(a) * dir;
    const nx = -Math.sin(a), nz = -Math.cos(a); // inwards
    let u0 = 0;
    for (const [u1, h] of STEPS) {
      const um = (u0 + u1) / 2;
      c.box({ x: x + ux * um + nx * T / 2, z: z + uz * um + nz * T / 2, w: u1 - u0, d: T, deg, y0: 0, y1: h });
      u0 = u1;
    }
  }
  c.box({ x: 0, z: 0, w: 2.3, d: 2.3, y0: 0, y1: 0.35 });
}
