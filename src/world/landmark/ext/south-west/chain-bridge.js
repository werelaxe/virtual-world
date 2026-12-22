/**
 * Shared pieces of the sculpture on the canal bridges of the south-west: Bank Bridge (griffins), Lion Bridge
 * (lions), Egyptian Bridge (sphinxes). Models: src/cities/spb/landmarks/{bank,lion,egyptian}-bridge.js.
 *
 * The bridges layer (src/world/bridges/) draws the deck, the railings and the granite pedestals at the corners
 * and publishes the pedestal tops as anchors; a model is built in a worker without the bridges, so each model
 * carries its pedestals as constants (checked against the bake by tests/south-west-bridges.test.js).
 *
 * Model frame of these models: facing 90, so +z = east and +x = north; the origin is the middle of the four
 * pedestals, ground 'road' (local y = world y).
 *
 * Pedestal records: `{ e, n, y, away }` = planar metres, world y of the top, azimuth (degrees clockwise from
 * north) of the bridge axis pointing away from the middle of the bridge.
 */

const DEG = Math.PI / 180;

/** The middle of the pedestals, planar `{ e, n }`. */
export function centreOf(peds) {
  let e = 0, n = 0;
  for (const p of peds) {
    e += p.e;
    n += p.n;
  }
  return { e: e / peds.length, n: n / peds.length };
}

/**
 * Frame of a sculpture on its pedestal in the model frame: position of the top and the turn `ry` (degrees, for
 * `g.rotY`) that makes the sculpture's +z look towards the middle of the bridge (`look: 'out'` turns it away).
 * @param {{e: number, n: number, y: number, away: number}} p
 * @param {{e: number, n: number}} c the model origin
 */
export function frameOf(p, c, look = 'in') {
  const A = p.away + (look === 'out' ? 0 : 180);
  return { x: p.n - c.n, y: p.y, z: p.e - c.e, ry: 90 - A };
}

/** Model-frame point of a point `(lx, ly, lz)` given in the sculpture frame `f`. */
export function inFrame(f, lx, ly, lz) {
  const c = Math.cos(f.ry * DEG), s = Math.sin(f.ry * DEG);
  return [f.x + lx * c + lz * s, f.y + ly, f.z - lx * s + lz * c];
}

/**
 * The two sides of the bridge: for each pedestal at one end, the pedestal on the same side at the other end.
 * `out` is the model-frame unit vector `[x, z]` across the bridge from its axis towards that side.
 * @returns {{a: number, b: number, out: number[]}[]} indices into `peds`
 */
export function sidesOf(peds) {
  const c = centreOf(peds);
  const u = [Math.sin(peds[0].away * DEG), Math.cos(peds[0].away * DEG)]; // (e, n) along the axis
  const v = [u[1], -u[0]]; // across
  const info = peds.map((p, i) => {
    const de = p.e - c.e, dn = p.n - c.n;
    return { i, end: Math.sign(de * u[0] + dn * u[1]), across: de * v[0] + dn * v[1] };
  });
  const sides = [];
  for (const s of [-1, 1]) {
    const here = info.filter((q) => Math.sign(q.across) === s);
    const a = here.find((q) => q.end > 0), b = here.find((q) => q.end < 0);
    if (!a || !b) continue;
    // model frame: x = north, z = east
    sides.push({ a: a.i, b: b.i, out: [v[1] * s, v[0] * s] });
  }
  return sides;
}

/**
 * Points of a chain from a sculpture's mouth down to the edge of the deck: a slack curve from the mouth to the
 * deck beam that steps out across the line of the railing in its upper half, while it is still above the rail.
 * @param {number[]} m mouth, model frame `[x, y, z]`
 * @param {number[]} d where it meets the deck beam, on the line of the mouth (before the step out)
 * @param {number[]} lat the step out across the bridge, `[x, z]` metres
 * @param {number} sag metres of slack below the straight line, at the middle
 * @param {number} n segments
 */
export function chainPath(m, d, lat, sag, n) {
  const pts = [];
  for (let i = 0; i <= n; i++) {
    const t = i / n;
    const u = Math.min(1, t / 0.45);
    const e = u * u * (3 - 2 * u);
    pts.push([
      m[0] + (d[0] - m[0]) * t + lat[0] * e,
      m[1] + (d[1] - m[1]) * t - sag * 4 * t * (1 - t),
      m[2] + (d[2] - m[2]) * t + lat[1] * e,
    ]);
  }
  return pts;
}

/**
 * Roadway of the humped plank deck between two pedestals, `t` from 0 at `fa` to 1 at `fb`: level with their feet at the
 * ends, `mid` half-way (`buildBridges` draws a smooth hump, not a parabola).
 * @param {{y: number}} fa @param {{y: number}} fb frames of the pedestal tops @param {number} top height of a pedestal
 * @param {number} mid roadway y half-way
 */
export function humpDeck(fa, fb, top, mid) {
  const a = fa.y - top, b = fb.y - top;
  return (t) => a + (b - a) * t + (mid - (a + b) / 2) * Math.sin(Math.PI * t) ** 2;
}

/**
 * The two chains of one side of a chain bridge, from the mouths of the sculptures at both ends down to the deck
 * beam a fraction `reach` of the way between the pedestals.
 * @param {Object} o `{ fa, fb, mouth: [lx, ly, lz] (sculpture frame), out: [x, z], step, deck(t), reach, sag }`
 * @returns {number[][][]} two point paths
 */
export function sideChains(o) {
  const ma = inFrame(o.fa, ...o.mouth), mb = inFrame(o.fb, ...o.mouth);
  const lat = [o.out[0] * o.step, o.out[1] * o.step];
  const at = (t) => [o.fa.x + (o.fb.x - o.fa.x) * t, o.deck(t), o.fa.z + (o.fb.z - o.fa.z) * t];
  return [chainPath(ma, at(o.reach), lat, o.sag, 14), chainPath(mb, at(1 - o.reach), lat, o.sag, 14)];
}

/**
 * Draws a chain along `path`: oval links at the near level (alternately turned by 90°), a plain rod at mid,
 * nothing at far (a few centimetres of iron vanish beyond 2 km).
 * @param {Object} g Geo
 * @param {number[][]} path model-frame points
 * @param {{link?: number, wire?: number}} o link length and wire radius, metres
 */
export function chain(g, path, o = {}) {
  if (g.far) return;
  const link = o.link || 0.3, wire = o.wire || 0.02;
  if (!g.near) {
    g.tube({ path, r: wire * 1.6, segments: 4 });
    return;
  }
  // resample the path into links of equal length
  let k = 0, carry = 0;
  for (let i = 1; i < path.length; i++) {
    const a = path[i - 1], b = path[i];
    const dx = b[0] - a[0], dy = b[1] - a[1], dz = b[2] - a[2];
    const len = Math.hypot(dx, dy, dz);
    let s = carry;
    while (s + link * 0.8 <= len) {
      const t = (s + link * 0.4) / len;
      g.push().at(a[0] + dx * t, a[1] + dy * t, a[2] + dz * t).aim(dx, dy, dz);
      // local +y runs along the chain; the torus lies in the plane of local x and y
      if (k % 2) g.rotY(90);
      g.rotX(90).scale(1, 1, (link * 0.5 + wire) / (link * 0.3 + wire));
      g.torus({ R: link * 0.3, r: wire, tube: 4, segments: 8 });
      g.pop();
      s += link * 0.8;
      k++;
    }
    carry = s - len;
  }
}

/**
 * Draws a chain of long round bars along `path`: the "chains" of the Lion and the Bank bridges are iron rods a
 * metre and more long, linked by forged eyes, and a rod comes straight out of each mouth. Near: bars with a
 * collar and a pin at every joint; mid: one thin tube; far: nothing.
 * @param {Object} g Geo
 * @param {number[][]} path model-frame points
 * @param {{link?: number, r?: number}} o bar length and radius, metres
 */
export function rods(g, path, o = {}) {
  if (g.far) return;
  const r = o.r || 0.03, link = o.link || 1.1;
  if (!g.near) {
    g.tube({ path, r: r * 1.3, segments: 4 });
    return;
  }
  // resample the path into bars of equal length
  const acc = [0];
  for (let i = 1; i < path.length; i++) acc.push(acc[i - 1] + Math.hypot(path[i][0] - path[i - 1][0], path[i][1] - path[i - 1][1], path[i][2] - path[i - 1][2]));
  const total = acc[acc.length - 1];
  const n = Math.max(1, Math.round(total / link));
  const at = (d) => {
    let i = 1;
    while (i < acc.length - 1 && acc[i] < d) i++;
    const t = (d - acc[i - 1]) / Math.max(1e-6, acc[i] - acc[i - 1]);
    return [0, 1, 2].map((q) => path[i - 1][q] + (path[i][q] - path[i - 1][q]) * t);
  };
  let a = at(0);
  for (let i = 1; i <= n; i++) {
    const b = at((total * i) / n);
    g.tube({ path: [a, b], r, segments: 8 });
    if (i < n) {
      // the joint: a collar across the chain with the head of its pin
      g.push().at(b[0], b[1], b[2]).aim(b[0] - a[0], b[1] - a[1], b[2] - a[2]);
      g.cyl({ r: r * 1.9, h: r * 3.2, y: -r * 1.6, segments: 8 });
      g.rotZ(90);
      g.cyl({ r: r * 0.8, h: r * 5, y: -r * 2.5, segments: 6 });
      g.pop();
    }
    a = b;
  }
}

/**
 * The granite pedestal of the bridges layer, drawn only in the studio (in the city the bridges layer draws it):
 * `top` metres high, `along` the bridge axis (the sculpture's z), `across` it. Call in the sculpture frame.
 */
export function studioPedestal(g, mat, ped) {
  g.mat(mat);
  g.box({ w: ped.across, h: 0.25, d: ped.along, y: -ped.top });
  g.box({ w: ped.across - 0.16, h: ped.top - 0.45, d: ped.along - 0.16, y: -ped.top + 0.25 });
  g.box({ w: ped.across, h: 0.2, d: ped.along, y: -0.2 });
}
