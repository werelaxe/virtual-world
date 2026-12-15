/**
 * Shared pieces of the "east gardens" ensemble (Mikhailovsky Castle, Russian Museum, Smolny, Summer Garden,
 * Field of Mars, Lavra): plan paths with arcs, a hipped roof over a building round a courtyard, obelisks,
 * pedestals, statues on pedestals, a straight flight of steps with cheek walls, iron fences.
 * Pure functions of the landmark kit (no DOM, no three.js): they run in the worker.
 */

const DEG = Math.PI / 180;

/**
 * A plan path builder: `path().to(x, z).arc(cx, cz, r, a0, a1, n).pts`. Angles in degrees from +z towards +x
 * (the convention of `k.arcPath`); the arc runs from `a0` to `a1` and its first point is left out when it
 * coincides with the last point already on the path. `tag(name)` names the runs that follow: segment `i`
 * (from point `i` to `i + 1`) carries the tag that was current when point `i + 1` was added (`kind(i)`); call
 * `close()` at the end of a ring to drop a last point equal to the first.
 */
export function path() {
  const pts = [];
  const tags = [];
  let cur = '';
  const api = {
    pts,
    tags,
    tag(t) {
      cur = t;
      return api;
    },
    to(x, z) {
      const l = pts[pts.length - 1];
      if (!l || Math.hypot(l[0] - x, l[1] - z) > 1e-3) {
        pts.push([x, z]);
        tags.push(cur);
      }
      return api;
    },
    arc(cx, cz, r, a0, a1, n) {
      for (let i = 0; i <= n; i++) {
        const a = (a0 + ((a1 - a0) * i) / n) * DEG;
        api.to(cx + r * Math.sin(a), cz + r * Math.cos(a));
      }
      return api;
    },
    close() {
      const a = pts[0], b = pts[pts.length - 1];
      if (pts.length > 2 && Math.hypot(a[0] - b[0], a[1] - b[1]) < 1e-3) {
        pts.pop();
        tags[0] = tags.pop();
      }
      return api;
    },
    /** The tag of segment `i` of the ring. */
    kind(i) {
      return tags[(i + 1) % pts.length];
    },
  };
  return api;
}

/** Signed area of a plan ring (positive = the kit order of an outer ring seen from above with z down... sign only). */
export function area2(r) {
  let a = 0;
  for (let i = 0; i < r.length; i++) {
    const p = r[i], q = r[(i + 1) % r.length];
    a += p[0] * q[1] - q[0] * p[1];
  }
  return a;
}

/**
 * A hipped roof over a building round courtyards: the planes rise `h` over `run` metres from the outer eaves
 * inwards and from every court's eaves outwards; the band between is flat. `outer` is in kit order (left to
 * right seen from outside), every ring of `courts` in kit order seen from inside the court.
 * @param {*} k kit @param {*} g geo
 * @param {{outer: number[][], courts?: number[][][], y: number, h: number, run: number, mat?: Object}} o
 */
export function ringRoof(k, g, o) {
  const y = o.y, h = o.h, run = o.run;
  g.push();
  if (o.mat) g.mat(o.mat);
  const slopes = (ring) => {
    const top = k.offsetPath(ring, true, -run);
    const n = ring.length;
    for (let i = 0; i < n; i++) {
      const j = (i + 1) % n;
      g.quad([ring[i][0], y, ring[i][1]], [ring[j][0], y, ring[j][1]], [top[j][0], y + h, top[j][1]], [top[i][0], y + h, top[i][1]]);
    }
    return top;
  };
  const outerTop = slopes(o.outer);
  const holes = (o.courts || []).map((c) => slopes(c));
  const s = Math.sign(area2(outerTop));
  const hs = holes.map((r) => (Math.sign(area2(r)) === s ? r.slice().reverse() : r));
  g.face(outerTop.map((p) => [p[0], y + h, p[1]]), { holes: hs.map((r) => r.map((p) => [p[0], y + h, p[1]])) });
  g.pop();
}

/**
 * A flat deck over a plan ring with holes at height `y` (top face only): closes the roof over projections,
 * so nothing is open from the air.
 */
export function deck(g, ring, holes, y) {
  const s = Math.sign(area2(ring));
  const hs = (holes || []).map((r) => (Math.sign(area2(r)) === s ? r.slice().reverse() : r));
  g.face(ring.map((p) => [p[0], y, p[1]]), { holes: hs.map((r) => r.map((p) => [p[0], y, p[1]])) });
}

/**
 * An obelisk on its pedestal, standing on the origin: a square base, a tapered needle with a pyramidion.
 * `h` total height, `w` width of the needle at its foot. Returns the y of the foot of the needle.
 * @param {*} g @param {{h: number, w: number, baseH?: number, baseMat?: Object, mat?: Object}} o
 */
export function obelisk(g, o) {
  const h = o.h, w = o.w;
  const bh = o.baseH === undefined ? h * 0.22 : o.baseH;
  const R2 = Math.SQRT2;
  g.push();
  if (o.baseMat) g.mat(o.baseMat);
  // pedestal: a plinth, the die, a cornice
  g.box({ w: w * 1.9, d: w * 1.9, h: bh * 0.18 });
  g.box({ w: w * 1.6, d: w * 1.6, h: bh * 0.64, y: bh * 0.18 });
  g.box({ w: w * 1.8, d: w * 1.8, h: bh * 0.1, y: bh * 0.82 });
  g.box({ w: w * 1.3, d: w * 1.3, h: bh * 0.08, y: bh * 0.92 });
  if (o.mat) g.mat(o.mat);
  const nh = h - bh;
  g.lathe({ profile: [[(w / 2) * R2, bh], [(w * 0.62 / 2) * R2, bh + nh * 0.9], [0, h]], sides: 4, crease: 20 });
  g.pop();
  return bh;
}

/**
 * A square pedestal with a base moulding and a cornice (`w` square, `h` high), standing on the origin.
 * Returns its top.
 */
export function pedestal(g, o) {
  const w = o.w, h = o.h, d = o.d || w;
  g.push();
  if (o.mat) g.mat(o.mat);
  const b = Math.min(0.35, h * 0.12);
  g.box({ w: w + 0.16, d: d + 0.16, h: b });
  g.box({ w, d, h: h - 2 * b, y: b });
  g.box({ w: w + 0.2, d: d + 0.2, h: b, y: h - b });
  g.pop();
  return h;
}

/**
 * A straight flight of steps, `w` wide, centred on `x`, its foot on the line `z0`, climbing `n` steps of
 * `rise` x `run` towards −z (`dir: -1`, default) or towards +z (`dir: 1`); with a solid cheek wall on each side
 * (`cheek` wide, its top following the flight + `cheekH`) that also closes the space under the flight.
 * @param {*} g @param {{x?: number, z0: number, y?: number, w: number, n: number, rise: number, run: number, dir?: number, cheek?: number, cheekH?: number, cheekMat?: Object, mat?: Object}} o
 */
export function flight(g, o) {
  g.push().at(o.x || 0, o.y || 0, o.z0);
  if (o.dir > 0) g.rotY(180);
  if (o.mat) g.mat(o.mat);
  if (!g.near) {
    // mid and far: one sloping solid
    const L = o.n * o.run, H = o.n * o.rise;
    g.push().at(-o.w / 2 - (o.cheek || 0), 0, 0).rotY(90);
    g.extrude({ pts: [[0, 0], [L, 0], [L, H], [0, 0.01]], z0: 0, z1: o.w + 2 * (o.cheek || 0) });
    g.pop();
    g.pop();
    return;
  }
  g.stairs({ w: o.w, n: o.n, rise: o.rise, run: o.run, x: 0, y: 0, z: 0, sides: !o.cheek });
  if (o.cheek) {
    if (o.cheekMat) g.mat(o.cheekMat);
    const L = o.n * o.run, H = o.n * o.rise, ch = o.cheekH === undefined ? 0.9 : o.cheekH;
    for (const sx of [-1, 1]) {
      // side profile: local u = −z (up the flight), v = up
      g.push().at(sx * (o.w / 2 + o.cheek / 2), 0, 0).rotY(90);
      g.extrude({ pts: [[0, 0], [L, 0], [L, H + ch], [0, ch]], z0: -o.cheek / 2, z1: o.cheek / 2 });
      g.pop();
    }
  }
  g.pop();
}

/**
 * Draw small statues one level coarser than the model: near gets the kit's mid figures, mid and far its
 * silhouettes. For statues on attics and pedestals that nobody sees at arm's length.
 */
export function statues(g, fn) {
  g.withLod(g.near ? 'mid' : 'far', fn);
}

/**
 * Iron railing of square pickets between rails along a straight line from `a` to `b` (`[x, z]`), `h` high,
 * pickets every `pitch` m ending in spearheads (`tipMat`, e.g. gilded). Near: pickets; mid: rails and a few
 * posts; far: nothing. Returns the number of pickets.
 */
export function railing(g, a, b, o) {
  if (g.far) return 0;
  const h = o.h || 2, pitch = o.pitch || 0.15;
  const dx = b[0] - a[0], dz = b[1] - a[1], L = Math.hypot(dx, dz);
  const deg = Math.atan2(-dz, dx) / DEG;
  g.push().at(a[0], o.y || 0, a[1]).rotY(deg);
  if (o.mat) g.mat(o.mat);
  for (const ry of o.rails || [0.12, h * 0.85]) g.box({ w: L, h: 0.05, d: 0.04, x: L / 2, y: ry });
  let n = 0;
  if (g.near) {
    const cnt = Math.max(1, Math.round(L / pitch));
    for (let i = 0; i < cnt; i++) {
      const x = ((i + 0.5) * L) / cnt;
      g.box({ w: 0.022, h: h - 0.05, d: 0.022, x, y: 0 });
      n++;
    }
    if (o.tipMat) g.mat(o.tipMat);
    if (o.tips !== false) {
      for (let i = 0; i < cnt; i++) {
        const x = ((i + 0.5) * L) / cnt;
        g.lathe({ profile: [[0.035, h - 0.05], [0.04, h], [0, h + 0.12]], sides: 4, x, y: 0 });
      }
    }
  } else {
    const cnt = Math.max(1, Math.round(L / 2));
    for (let i = 0; i <= cnt; i++) g.box({ w: 0.04, h, d: 0.04, x: (i * L) / cnt });
    g.mat({ pattern: 10, param: Math.round(pitch * 100) });
    g.quad([0, 0.1, 0], [L, 0.1, 0], [L, h, 0], [0, h, 0]);
    g.quad([L, 0.1, 0], [0, 0.1, 0], [0, h, 0], [L, h, 0]);
  }
  g.pop();
  return n;
}
