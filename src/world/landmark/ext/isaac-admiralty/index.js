/**
 * Kit extensions shared by the models of the St Isaac's / Admiralty / Senate Square ensemble
 * (`isaac`, `admiralty`, `bronze-horseman`, `nicholas-monument`, `manege`, `senate-synod`).
 *
 * Pure functions `(g, k, options)` like the kit's own: no DOM, no three.js, no `Math.random()`; they run in the
 * landmark workers and in node. Sizes in metres, angles in degrees, `y` is the foot unless stated otherwise.
 */

/** Deterministic numbers 0..1 from a seed (an LCG; never `Math.random()`). */
export function rng(seed) {
  let s = (seed >>> 0) || 1;
  return () => (s = (Math.imul(s, 1664525) + 1013904223) >>> 0) / 4294967296;
}

/** Points of a circle in plan, the kit way round (left to right seen from outside), `n` points from angle `a0`. */
export function circle(r, n, a0 = 0) {
  const out = [];
  for (let i = 0; i < n; i++) {
    const a = ((a0 + (i * 360) / n) * Math.PI) / 180;
    out.push([r * Math.sin(a), r * Math.cos(a)]);
  }
  return out.reverse();
}

/**
 * A portico against the wall plane `z` (the wall faces +z) with its own materials for the shafts, capitals and
 * bases (red granite columns under a grey marble entablature) and with extra rows of columns behind the front
 * row (the Pantheon porticos of St Isaac's: 8 in front, 4 + 4 behind).
 *
 * - `x`, `y` (ground at the foot of the steps), `z` (wall plane), `w` (between the outer column axes), `n`,
 *   `depth` (wall to the axes of the front row), `order`, `h`, `d`, `fluted`;
 * - `colMat`, `capMat`, `baseMat` for the columns; the current material for the stonework; `stepMat`;
 * - `steps`, `stepRise`, `stepRun`, `stepSides` (`'flr'`), `landing` (flat floor in front of the columns);
 * - `rows`: `[{ dz, idx: [column indices] }]` extra columns `dz` metres behind the front row;
 * - `pilasters` (default true) on the wall behind the front columns, `pilasterMat`;
 * - `entablature`: options (`h`, `proj`, `dentils`, `modillions`), `beams: true` adds the transverse beams over
 *   inner rows; `ceilingMat`;
 * - `pediment`: options of `pediment` (`rise`), `roofMat`; `false` for none.
 * Returns `{ floor, colTop, entY, entTop, friezeY, friezeH, zf, xl, xr, apex, rise, xs, front, d, cornice }`.
 * @param {Object} g @param {Object} k @param {Object} o
 */
export function portico(g, k, o) {
  const O = k.ORDERS[o.order || 'corinthian'];
  const h = o.h || 8;
  const d = o.d || h / O.ratio;
  const n = o.n || 6;
  const w = o.w || (n - 1) * d * 3;
  const depth = o.depth || d * 3;
  const x = o.x || 0, y = o.y || 0, z = o.z || 0;
  const steps = o.steps || 0, rise = o.stepRise || 0.16, run = o.stepRun || 0.34;
  const aw = (O.capW * d) / 2;
  const half = w / 2 + aw;
  const front = z + depth;
  const landing = o.landing || 0;
  g.push();
  const base = g.cur.slice();
  let floor = y;
  if (steps > 0) {
    if (o.stepMat) g.mat(o.stepMat);
    const sides = o.stepSides || 'flr';
    const sw = sides.includes('l') ? steps * run : 0;
    const pw = (half + landing + sw) * 2, pd = depth + aw + landing + steps * run;
    const top = g.stylobate({ w: pw, d: pd, x, z: z + pd / 2, y, n: steps, rise, run, sides });
    floor = top.y;
    g.cur = base.slice();
  } else if (o.floor !== undefined) floor = o.floor;
  // columns: one part, stamped
  const one = g.part((p) => {
    p.cur = base.slice();
    k.column(p, { order: o.order || 'corinthian', h, d, fluted: o.fluted, mat: o.colMat, capMat: o.capMat, baseMat: o.baseMat });
  });
  const xs = [];
  for (let i = 0; i < n; i++) xs.push(x - w / 2 + (n === 1 ? w / 2 : (w * i) / (n - 1)));
  for (const cx of xs) g.put(one, cx, floor, front);
  for (const row of o.rows || []) for (const i of row.idx) g.put(one, xs[i], floor, front - row.dz);
  if (o.pilasters !== false && !g.far) {
    const pl = g.part((p) => {
      p.cur = base.slice();
      if (o.pilasterMat) p.mat(o.pilasterMat);
      k.pilaster(p, { order: o.order || 'corinthian', h, w: d * 0.92, capMat: o.capMat, baseMat: o.baseMat });
    });
    for (const cx of xs) g.put(pl, cx, floor, z);
  }
  // the entablature round three sides, a beam over the columns
  const e = o.entablature || {};
  const eh = e.h || h * O.ent;
  const rT = (d * 0.85) / 2;
  const xl = x - w / 2 - rT, xr = x + w / 2 + rT, zf = front + rT;
  const ent = k.entablature(g, { order: o.order || 'corinthian', ...e, h: eh, y: floor + h, depth: rT * 2, path: [[xl, z], [xl, zf], [xr, zf], [xr, z]], caps: false });
  const parts = e.parts || O.parts;
  const ha = eh * parts[0], hf = eh * parts[1];
  // transverse beams over the inner rows and the coffered ceiling above them
  let ceil = floor + h;
  if (e.beams && (o.rows || []).length && !g.far) {
    const idx = new Set();
    for (const row of o.rows) for (const i of row.idx) idx.add(i);
    for (const i of idx) {
      if (i === 0 || i === n - 1) continue;
      g.box({ w: rT * 2, h: ha + hf * 0.5, d: zf - z - rT * 2, x: xs[i], y: floor + h, z: (z + zf - rT * 2) / 2, open: 't' });
    }
    ceil = floor + h + ha + hf * 0.5;
  }
  g.push();
  if (o.ceilingMat) g.mat(o.ceilingMat);
  g.ao(0.55);
  g.quad([xl + rT * 2, ceil, z], [xr - rT * 2, ceil, z], [xr - rT * 2, ceil, zf - rT * 2], [xl + rT * 2, ceil, zf - rT * 2]);
  g.pop();
  g.cur = base.slice();
  let apex = ent.top, prise = 0, cornice = null;
  if (o.pediment !== false) {
    const p = o.pediment === true || !o.pediment ? {} : o.pediment;
    cornice = { h: eh * parts[2], proj: ent.proj };
    const r = k.pediment(g, { w: xr - xl, x, y: ent.top, z: zf, cornice, depth: zf - z + 0.01, roofMat: o.roofMat, ...p });
    apex = r.apex;
    prise = r.rise;
  }
  g.pop();
  return { floor, colTop: floor + h, entY: floor + h, entTop: ent.top, friezeY: floor + h + ha, friezeH: hf, zf, xl, xr, apex, rise: prise, xs, front, d, half, proj: ent.proj, cornice, eh };
}

/**
 * A high relief filling a pediment: flattened figures standing on the cornice, tallest in the middle, kneeling
 * and reclining towards the corners, all turned a little to the centre. `w` = width of the tympanum at its
 * foot, `rise` = its height, `x`, `y` (its foot), `z` (the tympanum plane, figures stand out towards +z).
 * `centre`: options of `figure` for the middle figure (`h` as a share of the rise, default 0.86); `poses`: a
 * list the others pick from; `figures` (default 9, odd); `depth` (how far they stand out, 0.45); `seed`.
 * Near only: at mid and far the tympanum stays plain (the kit's pediment draws it).
 * @param {Object} g @param {Object} k @param {Object} o
 */
export function tympanum(g, k, o) {
  if (!g.near) return;
  const R = rng(o.seed || 7);
  const n = o.figures || 9;
  const hw = o.w / 2, rise = o.rise;
  const depth = o.depth || 0.45;
  const poses = o.poses || ['contrapposto', 'blessing', 'stride', 'orant', 'stand', 'victory'];
  g.push().at(o.x || 0, o.y || 0, o.z || 0);
  if (o.mat) g.mat(o.mat);
  // the ground of the relief: a shallow ledge on the cornice
  g.box({ w: o.w * 0.96, h: 0.08, d: depth * 0.6 });
  const mid = (n - 1) / 2;
  for (let i = 0; i < n; i++) {
    const off = i - mid;
    const side = Math.sign(off);
    const fx = (off / (mid + 0.5)) * hw * 0.95;
    const room = rise * (1 - Math.abs(fx) / hw) - 0.1;
    if (room < 0.45) continue;
    let fo, fh, reclining = false;
    if (off === 0) {
      fh = rise * ((o.centre && o.centre.h) || 0.86);
      fo = { robe: 'long', pose: 'blessing', ...(o.centre || {}), h: fh };
    } else if (room < rise * 0.36) {
      // reclining figure at the corner, head towards the middle
      reclining = true;
      fh = Math.min(room * 2.3, hw * 0.3);
      fo = { h: fh, robe: R() > 0.5 ? 'long' : 'short', pose: 'sit', female: R() > 0.5 };
    } else {
      const kneel = room < rise * 0.6;
      fh = Math.min(room * (kneel ? 1.22 : 0.97), rise * 0.82);
      fo = {
        h: fh,
        robe: R() > 0.35 ? 'long' : 'short',
        cloak: R() > 0.6,
        female: R() > 0.55,
        pose: kneel ? { base: 'stand', legR: [80, 95, 6], legL: [-12, 100, 6], armR: [60 + R() * 60, 30, 40], armL: [40 + R() * 40, 30, 60], bow: 15 } : poses[Math.floor(R() * poses.length)],
        holdL: R() > 0.7 ? 'staff' : undefined,
      };
      if (kneel) fo.dy = -fh * 0.22;
    }
    g.push();
    if (reclining) {
      g.at(fx, 0.06, 0.12).scale(1, 1, depth / (fh * 0.25)).rotY(-side * 80).rotZ(side * 62);
      g.at(0, -fh * 0.22, 0);
    } else {
      g.at(fx, 0.06 + (fo.dy || 0), 0.1).scale(1, 1, depth / (fh * 0.25)).rotY(-side * (12 + R() * 18));
    }
    delete fo.dy;
    g.figure(fo);
    g.pop();
  }
  g.pop();
}

/**
 * A standing robed statue for a roofline or a pediment: `h`, a pose, a cloak, an attribute; on a low plinth.
 * `cheap`: one level coarser than the model (statues nobody walks up to: mid figures at near, silhouettes at mid).
 * @param {Object} g @param {Object} o figure options plus `plinth`, `cheap`
 */
export function statue(g, o) {
  const draw = () => g.figure({ robe: 'long', cloak: true, ...o });
  if (o.cheap && !g.far) g.withLod(g.near ? 'mid' : 'far', draw);
  else draw();
}

/**
 * A kneeling winged angel holding a torch up with both hands (the attic groups of St Isaac's). `h` = its standing
 * height; it kneels on the origin facing +z.
 * @param {Object} g @param {{h: number, mirror?: boolean}} o
 */
export function kneelingAngel(g, o) {
  const h = o.h || 4;
  g.push();
  if (o.mirror) g.mirrorX();
  g.at(0, -h * 0.2, 0);
  g.figure({
    h,
    robe: 'short',
    female: true,
    wings: { span: 0.55, raise: 35, sweep: 55 },
    pose: { base: 'stand', legR: [85, 92, 8], legL: [-20, 105, 8], armR: [120, 25, 30], armL: [115, 15, 35], bow: -6, lean: 4 },
  });
  g.pop();
}

/**
 * A rough block of granite: a box whose corners are pulled in and out by a seeded jitter, drawn as a loft of
 * rings (the Thunder Stone, rough pedestals). `rings`: `[{ y, w, d, x, z }]` bottom to top; `n` points a ring.
 * @param {Object} g @param {{rings: Object[], n?: number, seed?: number, jitter?: number}} o
 */
export function roughBlock(g, o) {
  const R = rng(o.seed || 3);
  const n = o.n || 16;
  const jit = o.jitter === undefined ? 0.12 : o.jitter;
  const rings = o.rings.map((r, j) => {
    const pts = [];
    for (let i = 0; i < n; i++) {
      // a rounded rectangle traced clockwise seen from above (kit order)
      const a = -((i + 0.5) / n) * Math.PI * 2;
      const c = Math.cos(a), s = Math.sin(a);
      const p = 4;
      const ex = Math.sign(s) * Math.pow(Math.abs(s), 2 / p), ez = Math.sign(c) * Math.pow(Math.abs(c), 2 / p);
      const jj = j === 0 ? 0.3 : 1;
      const dx = 1 + (R() - 0.5) * jit * jj, dz = 1 + (R() - 0.5) * jit * jj;
      pts.push([(r.x || 0) + (ex * r.w * dx) / 2, r.y + (j > 0 && j < o.rings.length - 1 ? (R() - 0.5) * jit * 0.6 : 0), (r.z || 0) + (ez * r.d * dz) / 2]);
    }
    return pts;
  });
  g.loft({ rings, closed: true, smooth: false, capEnd: true });
}
