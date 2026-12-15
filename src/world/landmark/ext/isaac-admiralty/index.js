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

const DEG = Math.PI / 180;
const addv = (p, d, s) => [p[0] + d[0] * s, p[1] + d[1] * s, p[2] + d[2] * s];

/** Rings of an ellipse-like section in the plane of the frame's x and y, at depth `z` (superellipse `e`). */
function section(n, cx, cy, z, rx, ry, e = 2.4, belly = 1) {
  const pts = [];
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2;
    const c = Math.cos(a), s = Math.sin(a);
    const px = Math.sign(c) * Math.pow(Math.abs(c), 2 / e), py = Math.sign(s) * Math.pow(Math.abs(s), 2 / e);
    pts.push([cx + px * rx, cy + py * ry * (py < 0 ? belly : 1), z]);
  }
  return pts;
}

/**
 * A finer horse for the near level of a hero monument: a lofted body with croup, barrel, shoulders and breast,
 * a deep arched neck with a crest and mane, a modelled head with jaw, muzzle and ears, muscled legs with joints.
 * Same frame, proportions and pose options as the kit's `horse` (`h` at the withers, `pose: { pitch, FL, FR,
 * HL, HR, neck }`, standing on the origin facing +z; it turns about the hind hips when it rears), so that a rider
 * placed as `rider` places it sits in the saddle; one more pose option, `turn`: degrees by which the neck and
 * head turn, + to the horse's left (+x). Below the near level it draws the kit's horse.
 * @param {Object} g @param {{h: number, pose: Object, tail?: boolean}} o
 */
export function fineHorse(g, o) {
  if (!g.near) return g.horse(o);
  const h = o.h || 2;
  const P = { pitch: 0, FL: [4, -4], FR: [-2, 2], HL: [4, -6], HR: [-4, 2], neck: 0, ...o.pose };
  const hipY = h * 0.66, hipZ = -h * 0.36;
  const B = (y, z) => [0, y - hipY, z - hipZ];
  const n = 18;
  g.push();
  g.at(0, hipY, hipZ).rotX(-(P.pitch || 0));
  // the body: croup, barrel, shoulder, breast (y centre, half width, half height, at z), all in h
  const body = [
    [-0.53, 0.85, 0.05, 0.05],
    [-0.5, 0.82, 0.12, 0.13],
    [-0.44, 0.79, 0.175, 0.19],
    [-0.34, 0.77, 0.195, 0.215],
    [-0.2, 0.755, 0.19, 0.215],
    [-0.04, 0.745, 0.2, 0.225],
    [0.12, 0.755, 0.205, 0.23],
    [0.26, 0.785, 0.185, 0.225],
    [0.38, 0.8, 0.155, 0.2],
    [0.46, 0.79, 0.115, 0.15],
    [0.51, 0.8, 0.05, 0.07],
  ];
  g.loft({
    rings: body.map(([z, y, rx, ry]) => section(n, 0, 0, 0, rx * h, ry * h, 2.3, 1.05).map((p) => {
      const b = B(y * h, z * h);
      return [p[0], b[1] + p[1], b[2]];
    })),
    smooth: true,
    capStart: true,
    capEnd: true,
  });
  // muscle: shoulders and hindquarters swell out of the body
  for (const s of [-1, 1]) {
    const sh = B(0.76 * h, 0.3 * h), hq = B(0.79 * h, -0.36 * h);
    g.ball({ rx: h * 0.07, ry: h * 0.15, rz: h * 0.11, x: s * h * 0.13, y: sh[1], z: sh[2], segments: 10, rings: 7 });
    g.ball({ rx: h * 0.08, ry: h * 0.16, rz: h * 0.14, x: s * h * 0.12, y: hq[1] - h * 0.04, z: hq[2] - h * 0.02, segments: 10, rings: 7 });
  }
  // the neck: an arched loft from the breast to the poll, deep at its root
  const nk = (P.neck || 0) * DEG;
  const n0 = B(h * 0.86, h * 0.36), n1 = B(h * (1.2 + 0.04 * Math.sin(nk)), h * (0.6 + 0.06 * Math.sin(nk)));
  const dy = n1[1] - n0[1], dz = n1[2] - n0[2], nl = Math.hypot(dy, dz);
  const ang = Math.atan2(dy, dz) / DEG; // above the horizontal
  // neck and head turn together about the root of the neck (`pose.turn`, degrees, + = to the horse's left)
  g.push().at(0, n0[1], n0[2]).rotY(P.turn || 0).at(0, -n0[1], -n0[2]);
  g.push().at(0, n0[1], n0[2]).rotX(-ang);
  const neck = [
    [-0.06, 0.0, 0.12, 0.2],
    [0.15, 0.02, 0.105, 0.175],
    [0.4, 0.035, 0.085, 0.135],
    [0.65, 0.03, 0.07, 0.105],
    [0.88, 0.015, 0.06, 0.085],
    [1.02, 0.0, 0.05, 0.07],
  ];
  g.loft({ rings: neck.map(([t, up, rx, ry]) => section(n, 0, up * h, t * nl, rx * h, ry * h, 2.2)), smooth: true, capStart: true, capEnd: true });
  // the mane: a lobed crest along the top of the neck
  const crest = neck.slice(0, 5).map(([t, up, , ry]) => [0, up * h + ry * h * 0.9, t * nl]);
  g.tube({ path: crest, radii: [h * 0.03, h * 0.04, h * 0.035, h * 0.03, h * 0.02], segments: 6 });
  g.pop();
  // the head: from the poll down to the muzzle, jaw at the back
  const hd0 = [0, n1[1] + h * 0.03, n1[2] - h * 0.01], hd1 = [0, hd0[1] - h * 0.27, hd0[2] + h * 0.22];
  const hdy = hd1[1] - hd0[1], hdz = hd1[2] - hd0[2], hl = Math.hypot(hdy, hdz);
  g.push().at(0, hd0[1], hd0[2]).rotX(-Math.atan2(hdy, hdz) / DEG);
  const head = [
    [-0.03, 0.0, 0.045, 0.06],
    [0.08, -0.01, 0.07, 0.11],
    [0.3, -0.005, 0.06, 0.085],
    [0.62, 0.0, 0.048, 0.06],
    [0.88, -0.005, 0.045, 0.055],
    [1.0, -0.01, 0.035, 0.045],
  ];
  g.loft({ rings: head.map(([t, dn, rx, ry]) => section(14, 0, dn * h, t * hl, rx * h, ry * h, 2.6)), smooth: true, capStart: true, capEnd: true });
  // ears, nostrils
  for (const s of [-1, 1]) {
    g.push().at(s * h * 0.035, h * 0.06, h * 0.02).rotX(-25).rotZ(-s * 12);
    g.lathe({ profile: [[h * 0.02, 0], [h * 0.022, h * 0.04], [0, h * 0.085]], sides: 5 });
    g.pop();
    g.ball({ r: h * 0.016, x: s * h * 0.03, y: -h * 0.01, z: hl * 0.96, segments: 6, rings: 4 });
  }
  g.pop();
  g.pop();
  // legs: the kit's construction with joints and more sides
  const pr = (P.pitch || 0) * DEG;
  const dirAt = (a) => [0, -Math.cos(a - pr), Math.sin(a - pr)];
  const limb = (a, b, ra, rb) => g.capsule(a, b, ra, rb, { segments: 10, rings: 2 });
  const leg = (x, y, z, A, front) => {
    const a1 = A[0] * DEG, a2 = (A[0] + A[1]) * DEG;
    const p0 = B(y, z);
    p0[0] = x;
    const k1 = addv(p0, dirAt(a1), h * 0.3);
    limb(p0, k1, h * (front ? 0.08 : 0.1), h * 0.042);
    g.ball({ r: h * 0.045, x: k1[0], y: k1[1], z: k1[2], segments: 8, rings: 5 });
    let end, hd;
    if (front) {
      hd = dirAt(a2);
      end = addv(k1, hd, h * 0.26);
      limb(k1, end, h * 0.034, h * 0.03);
    } else {
      const k2 = addv(k1, dirAt(a2 - 0.5), h * 0.168);
      hd = dirAt(a2 + 0.25);
      end = addv(k2, hd, h * 0.168);
      limb(k1, k2, h * 0.05, h * 0.034);
      g.ball({ r: h * 0.04, x: k2[0], y: k2[1], z: k2[2], segments: 8, rings: 5 });
      limb(k2, end, h * 0.032, h * 0.03);
    }
    // fetlock and hoof
    g.ball({ r: h * 0.036, x: end[0], y: end[1], z: end[2], segments: 8, rings: 5 });
    g.capsule(end, addv(end, hd, h * 0.065), h * 0.034, h * 0.048, { segments: 10, caps: false, flatCaps: true });
  };
  leg(-h * 0.1, h * 0.62, h * 0.3, P.FR, true);
  leg(h * 0.1, h * 0.62, h * 0.3, P.FL, true);
  leg(-h * 0.11, h * 0.66, -h * 0.36, P.HR, false);
  leg(h * 0.11, h * 0.66, -h * 0.36, P.HL, false);
  if (o.tail !== false) {
    const t0 = B(h * 0.84, -h * 0.5);
    g.tube({ path: [t0, [0, t0[1] + h * 0.04, t0[2] - h * 0.12], [0, t0[1] - h * 0.2, t0[2] - h * 0.26], [0, t0[1] - h * 0.5, t0[2] - h * 0.24]], radii: [h * 0.04, h * 0.06, h * 0.065, h * 0.02], segments: 8 });
  }
  g.pop();
  return g;
}

/**
 * An equestrian statue with `fineHorse` at the near level (the kit's `rider` below it): `h`, `pose`, `tail`,
 * `rider` (options of `figure`, height default 1.12 h). The rider is placed exactly as the kit places it.
 * @param {Object} g @param {Object} o
 */
export function fineRider(g, o) {
  if (!g.near) return g.rider(o);
  const h = o.h || 2;
  fineHorse(g, { h, pose: o.pose, tail: o.tail });
  const fo = o.rider || {};
  const fh = fo.h || h * 1.12;
  const pitch = (o.pose && o.pose.pitch) || 0;
  const hipY = h * 0.66, hipZ = -h * 0.36;
  g.push().at(0, hipY, hipZ).rotX(-pitch).at(0, h * 0.95 - hipY, -h * 0.02 - hipZ);
  g.rotX(pitch * 0.65);
  g.at(0, -fh * 0.5, 0);
  g.figure({ robe: 'short', pose: 'ride', ...fo, h: fh });
  g.pop();
  return g;
}
