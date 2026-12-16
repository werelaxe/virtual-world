/**
 * Sculpted beasts of the south-west bridges, finer than the kit's creatures (kit/sculpture.js), for the
 * sculpture people photograph at arm's length: the seated lions of Lion Bridge, the winged lions ("griffins")
 * of Bank Bridge and the couchant sphinxes of Egyptian Bridge (P. Sokolov, 1825–1826; docs/style/landmarks.md
 * §4.5). Pure and DOM-free like every model file.
 *
 * Bodies are smooth lofts over a spine of elliptical sections (`body`), so a torso reads as one modelled mass
 * rather than a heap of capsules; heads, manes, paws and tails are ellipsoids and tubes on top of it. Every
 * creature sits on the origin of the current frame (the top of its pedestal) and faces +z, in the current
 * material (wings and head-dresses take the material passed). Sizes are metres; `h` is the height of the
 * creature to the crown of its head.
 *
 * Levels: near = full (locks of the mane, toes, eyes, feathers); mid = the same masses with fewer segments and no
 * small parts; far = a silhouette of a few boxes.
 */

const DEG = Math.PI / 180;

/* ------------------------------------------------------------------------------------------ helpers */

function lerp(a, b, t) {
  return a + (b - a) * t;
}

/** Catmull-Rom point between p1 and p2 (each `[x, y, z]`). */
function cr(p0, p1, p2, p3, t) {
  const t2 = t * t, t3 = t2 * t;
  const out = [0, 0, 0];
  for (let k = 0; k < 3; k++) {
    out[k] = 0.5 * (2 * p1[k] + (-p0[k] + p2[k]) * t + (2 * p0[k] - 5 * p1[k] + 4 * p2[k] - p3[k]) * t2 + (-p0[k] + 3 * p1[k] - 3 * p2[k] + p3[k]) * t3);
  }
  return out;
}

function norm(v) {
  const l = Math.hypot(v[0], v[1], v[2]) || 1;
  return [v[0] / l, v[1] / l, v[2] / l];
}

function cross(a, b) {
  return [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
}

/**
 * A smooth body lofted over a spine. `spine`: `[{ p: [x, y, z], w, up, lo }]`, the half width `w` and the half
 * heights above (`up`) and below (`lo`) the spine of an elliptical section square to the spine; `h` stands for
 * both. Sections are interpolated (Catmull-Rom) into `samples` rings of `ring` points; both ends are closed.
 * `sq` (0..1) squares the sections a little (shoulders, hips).
 * @param {import('../../kit/geo.js').Geo} g
 * @param {{p: number[], w: number, up?: number, lo?: number, h?: number}[]} spine
 * @param {{samples?: number, ring?: number, sq?: number, side?: number[]}} [o]
 */
export function body(g, spine, o = {}) {
  const ns = o.samples || g.seg(22, 8, 5);
  const nr = o.ring || g.seg(16, 7, 6);
  const sq = o.sq || 0;
  const n = spine.length;
  const P = (i) => spine[Math.max(0, Math.min(n - 1, i))];
  const samples = [];
  for (let s = 0; s <= ns; s++) {
    const u = (s / ns) * (n - 1);
    const i = Math.min(n - 2, Math.floor(u)), t = u - i;
    const a = P(i - 1), b = P(i), c = P(i + 1), d = P(i + 2);
    const p = cr(a.p, b.p, c.p, d.p, t);
    const q = (key) => {
      const f = (x) => (x[key] !== undefined ? x[key] : x.h);
      // smooth step between the two sections: no overshoot on the radii
      const e = t * t * (3 - 2 * t);
      return lerp(f(b), f(c), e);
    };
    samples.push({ p, w: q('w'), up: q('up'), lo: q('lo') });
  }
  const side0 = o.side || [1, 0, 0];
  const rings = samples.map((S, i) => {
    const a = samples[Math.max(0, i - 1)].p, b = samples[Math.min(samples.length - 1, i + 1)].p;
    const T = norm([b[0] - a[0], b[1] - a[1], b[2] - a[2]]);
    // the side axis: `side0` made square to the tangent; up = T x side
    const k = side0[0] * T[0] + side0[1] * T[1] + side0[2] * T[2];
    const X = norm([side0[0] - k * T[0], side0[1] - k * T[1], side0[2] - k * T[2]]);
    const U = cross(T, X);
    const ring = [];
    for (let j = 0; j < nr; j++) {
      const ang = (j / nr) * Math.PI * 2;
      let c = Math.cos(ang), s = Math.sin(ang);
      if (sq) {
        // superellipse: pushes the section towards a rounded square
        const e = 1 - sq * 0.45;
        c = Math.sign(c) * Math.pow(Math.abs(c), e);
        s = Math.sign(s) * Math.pow(Math.abs(s), e);
      }
      const hh = s >= 0 ? S.up : S.lo;
      ring.push([S.p[0] + X[0] * S.w * c + U[0] * hh * s, S.p[1] + X[1] * S.w * c + U[1] * hh * s, S.p[2] + X[2] * S.w * c + U[2] * hh * s]);
    }
    return ring;
  });
  g.loft({ rings, smooth: true, capStart: true, capEnd: true });
  return g;
}

/** An ellipsoid centred on `c`, radii `r = [rx, ry, rz]`, tipped by `rx` degrees about x then `ry` about y. */
function egg(g, c, r, o = {}) {
  g.push().at(c[0], c[1], c[2]);
  if (o.ry) g.rotY(o.ry);
  if (o.rx) g.rotX(o.rx);
  if (o.rz) g.rotZ(o.rz);
  g.ball({ rx: r[0], ry: r[1], rz: r[2], segments: g.near && o.seg ? o.seg : g.seg(12, 6, 4), rings: g.near && o.rings ? o.rings : g.seg(7, 3, 3) });
  g.pop();
}

/** A tapered limb from `a` to `b` (radii `ra`, `rb`). */
function limb(g, a, b, ra, rb) {
  g.capsule(a, b, ra, rb, { segments: g.seg(10, 5, 4), rings: g.near ? 2 : 1 });
}

/** A cat's paw resting on the ground at `p` (`[x, z]`), pointing +z: a pad and, near, three toes. */
function paw(g, x, z, s) {
  egg(g, [x, s * 0.42, z], [s * 0.62, s * 0.42, s * 0.85]);
  if (g.near) for (const dx of [-0.36, 0, 0.36]) egg(g, [x + dx * s, s * 0.3, z + s * 0.72], [s * 0.24, s * 0.28, s * 0.3], { seg: 6, rings: 4 });
}

/* --------------------------------------------------------------------------------------------- lion */

/**
 * A lion's head with its mane, looking along +z, centred on `c` (the middle of the skull); `u` = the creature's
 * height. `open`: the jaw a little open (a chain or a ring in it). Returns the mouth point.
 */
function lionHead(g, c, u, o = {}) {
  const [x, y, z] = c;
  // skull, brow, cheeks, muzzle, nose, chin
  egg(g, [x, y + u * 0.01, z], [u * 0.092, u * 0.09, u * 0.1]);
  egg(g, [x, y - u * 0.035, z + u * 0.085], [u * 0.07, u * 0.058, u * 0.075]);
  if (g.near) {
    egg(g, [x, y + u * 0.005, z + u * 0.15], [u * 0.034, u * 0.03, u * 0.05], { rx: -12 }); // bridge of the nose
    egg(g, [x, y - u * 0.012, z + u * 0.168], [u * 0.026, u * 0.02, u * 0.018]); // the nose
    egg(g, [x, y - u * 0.072, z + u * 0.1], [u * 0.045, u * 0.022, u * 0.055], { rx: o.open ? 14 : 4 }); // the lower jaw
    for (const s of [-1, 1]) {
      egg(g, [x + s * u * 0.04, y - u * 0.04, z + u * 0.13], [u * 0.034, u * 0.03, u * 0.035]); // whisker pads
      egg(g, [x + s * u * 0.042, y + u * 0.04, z + u * 0.09], [u * 0.03, u * 0.013, u * 0.02], { rz: s * -12 }); // brows
      egg(g, [x + s * u * 0.038, y + u * 0.022, z + u * 0.096], [u * 0.012, u * 0.01, u * 0.008]); // eyes
    }
  }
  return [x, y - u * 0.06, z + u * 0.17];
}

/**
 * The mane of a lion around the head centred on `c`: a ruff of curling locks round the face, a heavy mass over
 * the neck and shoulders and locks falling down the chest. `t` = the mane's spread (1 normal).
 */
function lionMane(g, c, u, o = {}) {
  const [x, y, z] = c;
  const sp = o.spread || 1;
  // the mass behind the face, over the neck and the withers, falling on the shoulders and the chest
  egg(g, [x, y - u * 0.05, z - u * 0.08], [u * 0.16 * sp, u * 0.17 * sp, u * 0.15], { rx: 20 });
  egg(g, [x, y - u * 0.15, z - u * 0.1], [u * 0.165 * sp, u * 0.16, u * 0.16], { rx: 35 });
  egg(g, [x, y - u * 0.2, z + u * 0.01], [u * 0.13 * sp, u * 0.17, u * 0.1], { rx: -10 });
  // the ruff: a deep hood of tufts round the face, its axis along +z
  g.push().at(x, y, z + u * 0.03).rotX(90);
  g.lathe({
    profile: [[u * 0.1, -u * 0.17], [u * 0.16 * sp, -u * 0.11], [u * 0.172 * sp, -u * 0.04], [u * 0.15 * sp, u * 0.025], [u * 0.085, u * 0.06]],
    segments: g.seg(28, 10, 6), lobes: g.far ? 0 : 14, lobeDepth: 0.09, crease: 70,
  });
  g.pop();
  if (!g.near) return;
  // curling locks on the rim of the ruff and down the chest
  const locks = 14;
  for (let i = 0; i < locks; i++) {
    const a = ((i + 0.5) / locks) * Math.PI * 2;
    const ca = Math.cos(a), sa = Math.sin(a);
    if (ca < -0.6) continue; // under the chin: the chest locks take over
    const r = u * 0.16 * sp;
    g.push().at(x + sa * r, y + ca * r, z + u * 0.0).rotZ((-a / DEG)).rotX(-25);
    g.ball({ rx: u * 0.038, ry: u * 0.06, rz: u * 0.035, segments: 7, rings: 4 });
    g.pop();
  }
  for (let i = 0; i < 5; i++) {
    const s = i - 2;
    egg(g, [x + s * u * 0.045, y - u * (0.16 + 0.03 * Math.abs(s)), z + u * 0.03 - Math.abs(s) * u * 0.01], [u * 0.035, u * 0.075, u * 0.035], { rx: 12, rz: s * 8, seg: 7, rings: 4 });
  }
  for (let i = 0; i < 4; i++) {
    const s = i - 1.5;
    egg(g, [x + s * u * 0.05, y - u * 0.26, z - u * 0.06], [u * 0.04, u * 0.08, u * 0.035], { rx: 10, rz: s * 6, seg: 7, rings: 4 });
  }
}

/**
 * A lion sitting on its haunches, forelegs straight, head up and looking along +z: the lions of Lion Bridge and
 * (with `wings`) the winged lions of Bank Bridge. `h` = height to the crown of the head (default 2.1).
 * `turn`: degrees the head turns towards +x. `tail`: +1 curls the tail round the right flank, -1 the left.
 * Returns `{ mouth, crown, head }` in the current frame.
 * @param {import('../../kit/geo.js').Geo} g
 * @param {{h?: number, turn?: number, tail?: number, open?: boolean, mane?: number, wingMat?: Object}} o
 */
export function seatedLion(g, o = {}) {
  const u = o.h || 2.1;
  const turn = o.turn || 0;
  const tail = o.tail || 1;
  const head = [0, u * 0.86, u * 0.2];
  if (g.far) {
    g.box({ w: u * 0.42, h: u * 0.42, d: u * 0.62, y: 0, z: -u * 0.12 });
    g.box({ w: u * 0.3, h: u * 0.44, d: u * 0.3, y: u * 0.42, z: u * 0.08 });
    g.box({ w: u * 0.34, h: u * 0.28, d: u * 0.3, y: u * 0.72, z: u * 0.18 });
    if (o.wingMat) {
      g.push().mat(o.wingMat);
      for (const s of [-1, 1]) g.box({ w: u * 0.06, h: u * 0.7, d: u * 0.4, x: s * u * 0.2, y: u * 0.75, z: -u * 0.12 });
      g.pop();
    }
    return { mouth: [0, u * 0.8, u * 0.37], crown: [0, u, u * 0.2], head };
  }
  // the torso: from the rump on the plinth up to the withers, about 50 degrees
  body(g, [
    { p: [0, u * 0.12, -u * 0.43], w: u * 0.03, h: u * 0.03 },
    { p: [0, u * 0.16, -u * 0.38], w: u * 0.16, up: u * 0.13, lo: u * 0.12 },
    { p: [0, u * 0.26, -u * 0.27], w: u * 0.185, up: u * 0.16, lo: u * 0.16 },
    { p: [0, u * 0.41, -u * 0.15], w: u * 0.16, up: u * 0.15, lo: u * 0.14 },
    { p: [0, u * 0.55, -u * 0.03], w: u * 0.165, up: u * 0.14, lo: u * 0.19 },
    { p: [0, u * 0.66, u * 0.06], w: u * 0.15, up: u * 0.12, lo: u * 0.17 },
    { p: [0, u * 0.75, u * 0.13], w: u * 0.11, up: u * 0.09, lo: u * 0.11 },
    { p: [0, u * 0.8, u * 0.16], w: u * 0.04, h: u * 0.04 },
  ], { sq: 0.25 });
  // the haunches: the folded thighs, the hocks and the hind paws in front of them
  for (const s of [-1, 1]) {
    egg(g, [s * u * 0.14, u * 0.2, -u * 0.2], [u * 0.085, u * 0.16, u * 0.24], { rx: -14 });
    limb(g, [s * u * 0.17, u * 0.07, -u * 0.36], [s * u * 0.18, u * 0.05, u * 0.02], u * 0.05, u * 0.042);
    paw(g, s * u * 0.18, u * 0.07, u * 0.065);
  }
  // the chest between the forelegs
  egg(g, [0, u * 0.5, u * 0.11], [u * 0.12, u * 0.17, u * 0.1], { rx: 8 });
  // the forelegs, straight and a little apart, the shoulders over them
  for (const s of [-1, 1]) {
    egg(g, [s * u * 0.11, u * 0.57, u * 0.07], [u * 0.07, u * 0.13, u * 0.1], { rx: 10 });
    limb(g, [s * u * 0.115, u * 0.56, u * 0.11], [s * u * 0.12, u * 0.36, u * 0.14], u * 0.075, u * 0.06);
    limb(g, [s * u * 0.12, u * 0.36, u * 0.14], [s * u * 0.125, u * 0.07, u * 0.19], u * 0.058, u * 0.046);
    paw(g, s * u * 0.125, u * 0.23, u * 0.07);
  }
  // the tail round the flank, its tuft by the hind paw
  if (!g.far) {
    const t = tail;
    const path = [[0, u * 0.1, -u * 0.43], [t * u * 0.1, u * 0.045, -u * 0.47], [t * u * 0.22, u * 0.035, -u * 0.4], [t * u * 0.25, u * 0.035, -u * 0.2], [t * u * 0.25, u * 0.035, -u * 0.02], [t * u * 0.24, u * 0.04, u * 0.08]];
    g.tube({ path, radii: [u * 0.032, u * 0.03, u * 0.027, u * 0.025, u * 0.024, u * 0.024], segments: g.seg(7, 5) });
    egg(g, [t * u * 0.235, u * 0.05, u * 0.12], [u * 0.035, u * 0.035, u * 0.055]);
  }
  // head and mane, turned if asked
  g.push().at(head[0], head[1], head[2]).rotY(turn).at(-head[0], -head[1], -head[2]);
  lionMane(g, head, u, { spread: o.mane || 1 });
  const mouth0 = lionHead(g, head, u * 1.12, { open: o.open !== false });
  if (g.near) {
    // ears in the mane
    for (const s of [-1, 1]) egg(g, [s * u * 0.075, head[1] + u * 0.085, head[2] - u * 0.015], [u * 0.03, u * 0.035, u * 0.018], { rz: s * -20, seg: 7, rings: 4 });
  }
  g.pop();
  // the mouth and the crown of the head in the caller's frame (the head turned about its own centre)
  const rt = turn * DEG;
  const rel = (p) => {
    const dx = p[0] - head[0], dz = p[2] - head[2];
    return [head[0] + dx * Math.cos(rt) + dz * Math.sin(rt), p[1], head[2] - dx * Math.sin(rt) + dz * Math.cos(rt)];
  };
  if (o.wingMat) {
    g.push().mat(o.wingMat);
    for (const s of [-1, 1]) wing(g, { side: s, u, root: [s * u * 0.1, u * 0.66, -u * 0.02], len: u * 0.78 });
    g.pop();
  }
  return { mouth: rel(mouth0), crown: rel([head[0], head[1] + u * 0.1, head[2]]), head };
}

/* --------------------------------------------------------------------------------------------- wings */

/**
 * A feathered wing raised high and swept back, as on the winged lions of Bank Bridge: a curved leading edge
 * (the arm), coverts in two rows along it and long primaries at the tip, all thin plates in the plane of the
 * wing. `side` +1 = the right wing (+x); `root` = the shoulder; `len` = the reach of the leading edge.
 */
export function wing(g, o) {
  const s = o.side, L = o.len;
  g.push().at(o.root[0], o.root[1], o.root[2]);
  if (s < 0) g.mirrorX();
  // the plane of the wing: square to x after a splay outwards and a sweep back
  g.rotZ(-24).rotY(-26);
  const th = Math.max(0.012, L * 0.018);
  // leading edge: up and a little forward, then curling back at the tip
  const edge = [[0, 0, 0], [0, L * 0.34, L * 0.07], [0, L * 0.66, L * 0.05], [0, L * 0.9, -L * 0.08], [0, L * 1.0, -L * 0.26]];
  const at = (t) => {
    const u = t * (edge.length - 1);
    const i = Math.min(edge.length - 2, Math.floor(u)), f = u - i;
    return cr(edge[Math.max(0, i - 1)], edge[i], edge[i + 1], edge[Math.min(edge.length - 1, i + 2)], f);
  };
  if (!g.far) {
    const path = [];
    for (let i = 0; i <= 8; i++) path.push(at(i / 8));
    g.tube({ path, radii: path.map((_, i) => L * (0.05 - i * 0.004)), segments: g.seg(7, 4) });
  }
  // a feather: a long leaf in the y-z plane of its own frame, pointing along -y'
  const feather = (len, wd) => {
    const pts = [[0, 0], [wd * 0.5, -len * 0.12], [wd * 0.5, -len * 0.78], [wd * 0.15, -len * 0.98], [0, -len], [-wd * 0.3, -len * 0.9], [-wd * 0.5, -len * 0.7], [-wd * 0.5, -len * 0.1]];
    g.push().rotY(90);
    g.extrude({ pts, z0: -th / 2, z1: th / 2 });
    g.pop();
  };
  // rows: [first t, last t, count, length, width, angle at the root, angle at the tip] (angle from -y towards -z)
  const rows = g.far
    ? [[0.05, 1.0, 5, 0.62, 0.3, 105, 160]]
    : g.mid
      ? [[0.05, 1.0, 7, 0.62, 0.24, 105, 165]]
      : [[0.04, 1.0, 13, 0.64, 0.16, 105, 168], [0.06, 0.85, 10, 0.4, 0.14, 98, 145], [0.08, 0.7, 8, 0.22, 0.12, 95, 130]];
  rows.forEach(([t0, t1, n, len, wd, a0, a1], r) => {
    for (let i = 0; i < n; i++) {
      const t = lerp(t0, t1, i / Math.max(1, n - 1));
      const p = at(t);
      const ang = lerp(a0, a1, t);
      // primaries grow towards the tip
      const fl = L * len * (r === 0 ? lerp(0.7, 1.0, t) : 1);
      g.push().at(p[0] + (r - 1) * th * 0.9, p[1], p[2]).rotX(-ang);
      feather(fl, L * wd);
      g.pop();
    }
  });
  g.pop();
}

/* ------------------------------------------------------------------------------------------- sphinx */

/**
 * A couchant sphinx of the Egyptian Bridge: a lion's body lying on the plinth, forelegs stretched forward, the
 * chest raised, a woman's face framed by a head-cloth (nemes) with lappets on the chest, and a tall crown.
 * `l` = length from the rump to the forepaws (default 2.5); `dress` = material of head-cloth and crown (gilded).
 * Returns `{ crown }`.
 * @param {import('../../kit/geo.js').Geo} g
 * @param {{l?: number, dress?: Object, tail?: number}} o
 */
export function sphinx(g, o = {}) {
  const L = o.l || 2.5;
  const t = o.tail || 1;
  const head = [0, L * 0.47, L * 0.16];
  if (g.far) {
    g.box({ w: L * 0.28, h: L * 0.3, d: L * 0.9, y: 0, z: -L * 0.02 });
    g.box({ w: L * 0.24, h: L * 0.26, d: L * 0.2, y: L * 0.24, z: L * 0.14 });
    if (o.dress) g.push().mat(o.dress);
    g.box({ w: L * 0.2, h: L * 0.14, d: L * 0.14, y: L * 0.38, z: L * 0.13 });
    g.box({ w: L * 0.12, h: L * 0.14, d: L * 0.12, y: L * 0.52, z: L * 0.15 });
    if (o.dress) g.pop();
    return { crown: [0, L * 0.645, L * 0.15] };
  }
  // the body: rump at the back on the plinth, broad raised forequarters at the front (the head-cloth covers the
  // neck: no neck shows)
  body(g, [
    { p: [0, L * 0.12, -L * 0.47], w: L * 0.03, h: L * 0.03 },
    { p: [0, L * 0.15, -L * 0.43], w: L * 0.115, up: L * 0.1, lo: L * 0.12 },
    { p: [0, L * 0.165, -L * 0.3], w: L * 0.13, up: L * 0.1, lo: L * 0.145 },
    { p: [0, L * 0.175, -L * 0.12], w: L * 0.12, up: L * 0.09, lo: L * 0.15 },
    { p: [0, L * 0.2, 0], w: L * 0.135, up: L * 0.11, lo: L * 0.18 },
    { p: [0, L * 0.25, L * 0.08], w: L * 0.13, up: L * 0.11, lo: L * 0.16 },
    { p: [0, L * 0.3, L * 0.13], w: L * 0.1, up: L * 0.09, lo: L * 0.13 },
    { p: [0, L * 0.33, L * 0.15], w: L * 0.03, h: L * 0.03 },
  ], { sq: 0.3 });
  // the breast under the lappets
  egg(g, [0, L * 0.28, L * 0.15], [L * 0.1, L * 0.11, L * 0.07]);
  // haunches folded under, hind paws by the belly
  for (const s of [-1, 1]) {
    egg(g, [s * L * 0.115, L * 0.13, -L * 0.3], [L * 0.065, L * 0.12, L * 0.17], { rx: -6 });
    paw(g, s * L * 0.15, -L * 0.12, L * 0.04);
  }
  // forelegs stretched forward along the plinth
  for (const s of [-1, 1]) {
    egg(g, [s * L * 0.09, L * 0.17, L * 0.07], [L * 0.05, L * 0.1, L * 0.08], { rx: 20 });
    limb(g, [s * L * 0.095, L * 0.1, L * 0.08], [s * L * 0.1, L * 0.045, L * 0.33], L * 0.045, L * 0.036);
    paw(g, s * L * 0.1, L * 0.38, L * 0.045);
  }
  // the tail along the flank, the tip on the haunch
  if (!g.far) {
    g.tube({ path: [[0, L * 0.12, -L * 0.47], [t * L * 0.09, L * 0.035, -L * 0.5], [t * L * 0.17, L * 0.03, -L * 0.42], [t * L * 0.19, L * 0.035, -L * 0.25], [t * L * 0.18, L * 0.05, -L * 0.12]], radii: [L * 0.02, L * 0.02, L * 0.018, L * 0.017, L * 0.017], segments: g.seg(6, 4) });
    egg(g, [t * L * 0.175, L * 0.055, -L * 0.09], [L * 0.022, L * 0.022, L * 0.035]);
  }
  // the face
  const [x, y, z] = head;
  egg(g, [x, y, z + L * 0.005], [L * 0.052, L * 0.068, L * 0.058]);
  egg(g, [x, y - L * 0.035, z + L * 0.03], [L * 0.04, L * 0.04, L * 0.04]); // cheeks and chin
  if (!g.far) {
    egg(g, [x, y - L * 0.005, z + L * 0.06], [L * 0.011, L * 0.02, L * 0.012], { rx: -10 }); // nose
    if (g.near) {
      egg(g, [x, y - L * 0.035, z + L * 0.056], [L * 0.018, L * 0.006, L * 0.006]); // lips
      for (const s of [-1, 1]) egg(g, [x + s * L * 0.02, y + L * 0.015, z + L * 0.05], [L * 0.011, L * 0.006, L * 0.006]); // eyes
    }
  }
  // the head-cloth and the crown
  if (o.dress) g.push().mat(o.dress);
  // the cloth: a hood over the crown of the head, flaring to the shoulders behind the face
  body(g, [
    { p: [x, y + L * 0.085, z - L * 0.005], w: L * 0.02, h: L * 0.02 },
    { p: [x, y + L * 0.06, z - L * 0.01], w: L * 0.06, up: L * 0.03, lo: L * 0.03 },
    { p: [x, y + L * 0.0, z - L * 0.02], w: L * 0.075, up: L * 0.05, lo: L * 0.04 },
    { p: [x, y - L * 0.06, z - L * 0.04], w: L * 0.1, up: L * 0.055, lo: L * 0.04 },
    { p: [x, y - L * 0.11, z - L * 0.06], w: L * 0.115, up: L * 0.05, lo: L * 0.035 },
    { p: [x, y - L * 0.12, z - L * 0.065], w: L * 0.02, h: L * 0.02 },
  ], { side: [1, 0, 0], ring: g.seg(14, 8), samples: g.seg(12, 6) });
  // the lappets hanging on the chest either side of the face
  for (const s of [-1, 1]) {
    g.push().at(x + s * L * 0.058, y - L * 0.075, z + L * 0.02).rotX(-12);
    g.box({ w: L * 0.034, h: L * 0.13, d: L * 0.022, y: -L * 0.065 });
    g.pop();
  }
  if (g.near) {
    // the band across the brow and the uraeus
    g.push().at(x, y + L * 0.048, z + L * 0.01).rotX(90);
    g.torus({ R: L * 0.052, r: L * 0.006, segments: 12, tube: 4 });
    g.pop();
    g.tube({ path: [[x, y + L * 0.05, z + L * 0.055], [x, y + L * 0.07, z + L * 0.065], [x, y + L * 0.085, z + L * 0.055]], r: L * 0.006, segments: 4 });
  }
  // the crown: a flaring cylinder with a moulded rim and a disc on top
  const cy = y + L * 0.075;
  g.lathe({ profile: [[L * 0.04, cy], [L * 0.044, cy + L * 0.015], [L * 0.054, cy + L * 0.075], [L * 0.064, cy + L * 0.083], [L * 0.064, cy + L * 0.095], [L * 0.028, cy + L * 0.1], [0, cy + L * 0.1]], z: z - L * 0.01, segments: g.seg(14, 8) });
  if (o.dress) g.pop();
  return { crown: [x, cy + L * 0.1, z - L * 0.01] };
}
