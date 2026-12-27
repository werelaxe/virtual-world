/**
 * The nine domes of the Savior on Blood, as the photographs show them (docs/style/landmarks.md 3.8):
 * five of enamel, each with its own relief and colours, and four gilded ones. Pure, DOM-free.
 *
 *  - `ropeOnion`: the dome of the tent, thick lobes of white, green and blue twisted like a rope;
 *  - `studdedOnion`: an onion covered with four-sided points (the domes round the tent), the colour of every
 *    point given by a pattern; a pattern may leave a cell flat (the smooth crosses of the north-east dome);
 *  - `PATTERNS`: the four patterns;
 *  - `openCross`: the gilded openwork cross on its ball with the chains to the dome.
 */

/**
 * The cross of a dome: a spike, a ball, an eight-pointed cross with a crescent-like anchor at its foot and (near)
 * four chains with beads down to the shoulder of the dome. `y` = the tip of the onion, `h` = total height above
 * it, `r` = radius of the onion's widest ring (where the chains end, `rAt` metres below the tip).
 * Returns the top.
 */
export function openCross(g, o) {
  const h = o.h, y = o.y, x = o.x || 0, z = o.z || 0;
  g.push().at(x, 0, z);
  if (o.mat) g.mat(o.mat);
  const sh = h * 0.2;
  if (!g.far) g.lathe({ profile: [[h * 0.075, y - h * 0.1], [h * 0.035, y + sh * 0.5], [h * 0.02, y + sh]], segments: g.seg(8, 5) });
  const ch = h - sh;
  g.cross({ h: ch, type: 'orthodox', y: y + sh, thick: Math.max(0.07, ch * 0.05), ball: ch * 0.11 });
  if (g.near) {
    // the anchor under the cross: two curved arms
    const ay = y + sh + ch * 0.3, t = Math.max(0.05, ch * 0.035);
    for (const s of [-1, 1]) g.tube({ path: [[0, ay - ch * 0.02, 0], [s * ch * 0.1, ay - ch * 0.04, 0], [s * ch * 0.16, ay + ch * 0.05, 0]], r: t * 0.6, segments: 3 });
    if (o.chains !== false && o.r) {
      const by = y + sh + ch * 0.74, bw = ch * 0.27, fy = y - (o.rAt || o.r * 0.9);
      for (const sx of [-1, 1]) {
        for (const sz of [-1, 1]) {
          const a = [sx * bw, by, 0], b = [sx * o.r * 0.62, fy, sz * o.r * 0.62];
          g.tube({ path: [a, [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2 - ch * 0.06, (a[2] + b[2]) / 2], b], r: 0.02, segments: 3 });
        }
      }
    }
  }
  g.pop();
  return y + h;
}

/**
 * The twisted dome of the tent: `lobes` thick ribs in the colours `mats` taking turns, turning by `twist`
 * degrees from foot to tip. `r` = radius of the neck, `bulge`, `h`, `y`. Returns the y of the tip.
 */
export function ropeOnion(g, k, o) {
  const lobes = o.lobes || 12, mats = o.mats;
  const per = g.far ? 1 : g.mid ? 2 : 4;
  const segs = g.far ? 9 : lobes * per; // far: nine facets, three of each colour
  const d = g.dome({
    type: 'onion', r: o.r, h: o.h, bulge: o.bulge, x: o.x, y: o.y, z: o.z, segments: segs, rings: g.seg(12, 7, 3),
    lobes: g.far ? 0 : lobes, lobeDepth: 0.085, twist: o.twist,
    paint: (a, t, i) => mats[Math.round(((i + 0.5) * lobes) / segs) % mats.length],
  });
  return d.top;
}

/**
 * Patterns of the studded domes: `(i, j, cols, rows) => { m, flat }` with `i` round (0 = towards +z, growing
 * towards +x), `j` up from the foot; `m` a key of the enamel table, `flat` = a smooth plate instead of a point.
 */
export const PATTERNS = {
  /** South-east: gilded points in a chequer with white, blue and green ones (PastVu 1029097). */
  goldChequer: (i, j) => {
    if ((i + j) % 2 === 0) return { m: 'gold' };
    return { m: j % 2 === 0 ? 'white' : (i >> 1) % 2 ? 'blue' : 'green' };
  },
  /** North-east: white and green points, and smooth crosses of five plates, gold and blue in turn (PastVu 1721746). */
  crosses: (i, j, cols) => {
    // crosses stand on a lattice: every 4 cells round, every 4 rows up, each second row of crosses shifted by 2
    const row = Math.floor((j + 1) / 4), jj = ((j + 1) % 4) - 1; // -1 lower arm, 0 the bar, 1 upper arm, 2 none
    const sh = row % 2 ? 2 : 0;
    const ii = (((i - sh) % 4) + 4) % 4; // 1 = the upright of the cross
    const inCross = jj <= 1 && ((jj === 0 && ii <= 2) || ii === 1);
    if (inCross) return { m: row % 2 ? 'gold' : 'blue', flat: true };
    return { m: (i + j) % 2 ? 'white' : 'green' };
  },
  /** North-west: upright stripes of smooth plates, blue and green in turn, parted by a row of small white and dark points. */
  lobes: (i, j) => {
    if (i % 4 === 3) return { m: j % 2 ? 'white' : 'navy' };
    return { m: Math.floor(i / 4) % 2 ? 'green' : 'blue', flat: true };
  },
  /** South-west: points in runs going up to the right: blue, white, blue, green (Je-str 2016). */
  diagonal: (i, j) => ({ m: ['blue', 'white', 'sky', 'green'][(((i - j) % 4) + 4) % 4] }),
};

/**
 * An onion dome covered with points. `r` = radius of the neck, `bulge`, `h`, `y` = foot; `cols` round and `rows`
 * up; `pattern` = one of `PATTERNS`; `E` = the enamel materials by key; `ground` = material of the valleys' rim
 * and of the pointed top. Near: a four-sided point (or a plate) a cell; mid: a flat cell; far: the lathe painted
 * in the colours of the cells. Returns the y of the tip.
 */
export function studdedOnion(g, k, o) {
  const cols = o.cols || 20, rows = o.rows || 9;
  const E = o.E, pattern = o.pattern;
  g.push().at(o.x || 0, 0, o.z || 0);
  const keep = g.cur.slice();
  const y0 = o.y || 0;
  // the profile of the kit's onion; the points cover it up to `cover` of its height, a smooth tip stands above
  const N = rows + 3;
  const prof = k.domeProfile('onion', o.r, o.h, N, 0, o.bulge || 1.5);
  const top = y0 + prof[prof.length - 1][1];
  if (g.far) {
    // six rings, eight sides: every facet in the colour of the point in its middle
    const fp = k.domeProfile('onion', o.r, o.h, 6, 0, o.bulge || 1.5);
    g.lathe({
      profile: fp.map((p) => [p[0], y0 + p[1]]), segments: 8,
      paint: (a, t, i, kk) => (kk >= 4 ? o.ground || E.gold : E[pattern(Math.floor(a * cols), Math.min(rows - 1, Math.round((kk * rows) / 5)), cols, rows).m]),
    });
    g.cur = keep;
    g.pop();
    return top;
  }
  const ring = (kk, i) => {
    const a = (i / cols) * 2 * Math.PI;
    const p = prof[kk];
    return [p[0] * Math.sin(a), y0 + p[1], p[0] * Math.cos(a)];
  };
  for (let j = 0; j < rows; j++) {
    const p0 = prof[j], p1 = prof[j + 1];
    // outward normal of the profile segment (in the r, y plane)
    let nr = p1[1] - p0[1], ny = -(p1[0] - p0[0]);
    const nl = Math.hypot(nr, ny) || 1;
    nr /= nl;
    ny /= nl;
    const cw = ((p0[0] + p1[0]) * Math.PI) / cols, chh = Math.hypot(p1[0] - p0[0], p1[1] - p0[1]);
    const lift = Math.min(cw, chh) * 0.42;
    for (let i = 0; i < cols; i++) {
      const c = pattern(i, j, cols, rows);
      g.mat(E[c.m]);
      const a = ring(j, i), b = ring(j, i + 1), cc = ring(j + 1, i + 1), d = ring(j + 1, i);
      if (g.mid || c.flat) {
        if (c.flat && g.near) {
          // a plate, bowed a little: its middle stands out by a fifth of a point
          const am = ((i + 0.5) / cols) * 2 * Math.PI, rm = (p0[0] + p1[0]) / 2 + nr * lift * 0.25;
          const m = [rm * Math.sin(am), y0 + (p0[1] + p1[1]) / 2 + ny * lift * 0.25, rm * Math.cos(am)];
          g.face([a, b, m]);
          g.face([b, cc, m]);
          g.face([cc, d, m]);
          g.face([d, a, m]);
        } else g.quad(a, b, cc, d);
        continue;
      }
      const am = ((i + 0.5) / cols) * 2 * Math.PI, rm = (p0[0] + p1[0]) / 2 + nr * lift;
      const m = [rm * Math.sin(am), y0 + (p0[1] + p1[1]) / 2 + ny * lift, rm * Math.cos(am)];
      g.face([a, b, m]);
      g.face([b, cc, m]);
      g.face([cc, d, m]);
      g.face([d, a, m]);
    }
  }
  // the smooth pointed top
  g.mat(o.ground || E.gold);
  g.lathe({ profile: prof.slice(rows).map((p) => [p[0], y0 + p[1]]), segments: g.seg(cols, 10) });
  g.cur = keep;
  g.pop();
  return top;
}
