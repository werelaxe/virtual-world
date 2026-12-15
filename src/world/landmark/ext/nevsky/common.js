/**
 * Shared pieces of the Nevsky Prospekt ensemble (Kazan Cathedral, Savior on the Blood, Singer House, Anichkov
 * Bridge, the Duma tower, Moskovsky station, the obelisk): plan geometry on arcs, granite pedestals, standing
 * bronze generals, a cheap baluster run and a lettered plaque. Pure and DOM-free: runs in the landmark workers
 * and in node.
 *
 * Every function takes the kit `k` and a `Geo` `g` and draws in the current frame. Angles are degrees measured
 * from local +z towards +x (as `k.arcPath`), so increasing angle runs left to right seen from outside a circle.
 */

export const DEG = Math.PI / 180;

/** Point at angle `a` (degrees from +z towards +x) on the circle of radius `r` round `c = [x, z]`. */
export function onArc(c, r, a) {
  return [c[0] + r * Math.sin(a * DEG), c[1] + r * Math.cos(a * DEG)];
}

/** `n + 1` points on an arc from `a0` to `a1` (degrees), in that order. */
export function arcPts(c, r, a0, a1, n) {
  const out = [];
  for (let i = 0; i <= n; i++) out.push(onArc(c, r, a0 + ((a1 - a0) * i) / n));
  return out;
}

/** Plan polygon of the band between radii `r0 < r1` from `a0` to `a1` (for `prism`, `c.floor`). */
export function bandPoly(c, r0, r1, a0, a1, n) {
  return [...arcPts(c, r1, a0, a1, n), ...arcPts(c, r0, a1, a0, n)];
}

/** Twice the signed area of a plan ring (negative = the kit's order, left to right seen from outside). */
export function area2(r) {
  let a = 0;
  for (let i = 0; i < r.length; i++) {
    const p = r[i], q = r[(i + 1) % r.length];
    a += p[0] * q[1] - q[0] * p[1];
  }
  return a;
}

/** The ring in kit order (outside on the left of travel seen from above = clockwise in x-z). */
export function kitOrder(r) {
  return area2(r) < 0 ? r : r.slice().reverse();
}

/**
 * A granite pedestal: a stepped base, a die with mouldings and a cornice. `w`, `d` = the die, `h` = total height
 * (top = where the statue stands). Returns `{ top, dieY, dieH }`.
 * `mat` = the granite, `steps` = number of base steps (2), `text` = `{ text, h, mat }` in front of the die (+z).
 */
export function pedestal(g, k, o) {
  const w = o.w || 2.4, d = o.d || w, h = o.h || 4;
  const nSteps = o.steps === undefined ? 2 : o.steps;
  const stepH = o.stepH || 0.3, stepRun = o.stepRun || 0.4;
  g.push();
  if (o.mat) g.mat(o.mat);
  let y = 0;
  for (let i = 0; i < nSteps; i++) {
    const m = (nSteps - i) * stepRun + 0.35;
    g.box({ w: w + 2 * m, h: stepH, d: d + 2 * m, y, open: 'b' });
    y += stepH;
  }
  // plinth with a moulded top
  const plH = Math.max(0.35, h * 0.11);
  g.box({ w: w + 0.5, h: plH, d: d + 0.5, y, open: 'b' });
  y += plH;
  if (!g.far) {
    g.lathe({ profile: [[(w + 0.5) / 2 * Math.SQRT2, y], [(w + 0.3) / 2 * Math.SQRT2, y + 0.12], [(w + 0.12) / 2 * Math.SQRT2, y + 0.2], [w / 2 * Math.SQRT2, y + 0.26]].map(([r, yy]) => [r, yy]), sides: 4, crease: 20 });
    y += 0.26;
  }
  const corH = Math.max(0.45, h * 0.1);
  const dieY = y, dieH = h - corH - y;
  g.box({ w, h: dieH, d, y, open: 'tb' });
  y += dieH;
  // cornice
  if (g.far) g.box({ w: w + 0.4, h: corH, d: d + 0.4, y });
  else {
    const q = (a, b) => [a * Math.SQRT2, b];
    g.lathe({ profile: [q(w / 2, y), q(w / 2 + 0.06, y + corH * 0.18), q(w / 2 + 0.06, y + corH * 0.3), q(w / 2 + 0.2, y + corH * 0.62), q(w / 2 + 0.22, y + corH * 0.82), q(w / 2 + 0.22, y + corH)], sides: 4, crease: 20 });
    g.box({ w: w + 0.44, h: 0.001, d: d + 0.44, y: y + corH - 0.001, open: 'b' });
  }
  if (o.text && !g.far) {
    g.text({ text: o.text.text, h: o.text.h || 0.16, w: w * 0.86, x: 0, y: dieY + dieH * (o.text.at || 0.62), z: d / 2 + 0.02, mat: o.text.mat, font: 'serif', spacing: 0.06 });
  }
  g.pop();
  return { top: h, dieY, dieH };
}

/**
 * A standing general in a long military coat and a cloak: the field-marshal statues of Kazan Square (Boris
 * Orlovsky, 1837). `h` = height of the figure; `pose` = `'forward'` (left arm thrust forward with the baton, the
 * sword lowered in the right: Kutuzov) or `'still'` (baton held low in the right hand, the left hand on the
 * cloak: Barclay de Tolly). Faces +z. Draws in the current material (bronze).
 */
export function general(g, k, o) {
  const h = o.h || 4;
  const forward = o.pose === 'forward';
  const pose = forward
    ? { base: 'stand', armL: [70, 12, 8], armR: [14, 18, 10], legR: [0, 0, 4], legL: [12, 10, 5], look: 6, twist: -6 }
    : { base: 'stand', armR: [22, 10, 30], armL: [30, 50, 85], legR: [0, 0, 3], legL: [8, 8, 4], look: -8 };
  const f = g.figure({
    h,
    pose,
    robe: 'short',
    cloak: true,
    holdR: forward ? { type: 'sword', h: 0.3 } : undefined,
  });
  // the field-marshal's baton in the hand (the kit's `staff` is a pole standing on the ground)
  if (!g.far) {
    const hd = forward ? f.handL : f.handR;
    const d = forward ? [0, 0.035 * h, 0.06 * h] : [0, -0.07 * h, 0.03 * h];
    g.capsule([hd[0] - d[0] * 0.3, hd[1] - d[1] * 0.3, hd[2] - d[2] * 0.3], [hd[0] + d[0], hd[1] + d[1], hd[2] + d[2]], 0.012 * h, 0.012 * h, { segments: g.seg(6, 4, 3) });
  }
  if (!g.far) {
    // the field-marshal's cloak thrown over the shoulders and falling to the plinth: what gives these statues
    // their broad silhouette
    g.push().at(0, 0, -h * 0.03).scale(1, 1, 0.75);
    g.lathe({
      profile: [[h * 0.2, h * 0.04], [h * 0.19, h * 0.25], [h * 0.165, h * 0.55], [h * 0.15, h * 0.74], [h * 0.11, h * 0.82], [h * 0.05, h * 0.845]],
      segments: g.seg(14, 8, 4),
      start: forward ? 70 : 95,
      sweep: forward ? 205 : 170,
      lobes: 11,
      lobeDepth: 0.07,
      crease: 60,
    });
    g.pop();
    // the long coat to below the knees, opened at the front: a flared skirt round the legs
    g.lathe({ profile: [[h * 0.11, h * 0.2], [h * 0.105, h * 0.34], [h * 0.095, h * 0.5], [h * 0.085, h * 0.56]], segments: g.seg(14, 7, 4), lobes: 5, lobeDepth: 0.06 });
    // epaulettes
    for (const s of [-1, 1]) g.ball({ rx: h * 0.04, ry: h * 0.014, rz: h * 0.035, x: s * h * 0.12, y: h * 0.795, z: 0 });
  }
  if (forward && g.near) {
    // French standards lying under his feet
    g.push().at(0.1 * h, 0.03, 0.05 * h);
    g.tube({ path: [[-0.18 * h, 0.02, 0.1 * h], [0.2 * h, 0.04, -0.1 * h]], r: 0.012 * h, segments: 5 });
    g.box({ w: 0.16 * h, h: 0.008 * h, d: 0.12 * h, x: 0.04 * h, y: 0.03, z: 0.02 * h });
    g.tube({ path: [[-0.2 * h, 0.03, -0.06 * h], [0.15 * h, 0.03, 0.14 * h]], r: 0.01 * h, segments: 5 });
    g.pop();
  }
  return f;
}

/**
 * A run of plain square balusters between a plinth and a handrail along a plan path: cheaper than the kit's
 * turned ones (a 4-sided lathe of 32 triangles) for long parapets out of reach. Mid and far draw the kit
 * balustrade's slotted panel instead.
 */
export function balusterRun(g, k, o) {
  if (!g.near) return g.balustrade(o);
  return g.balustrade({ ...o, spacing: o.spacing || 0.36 });
}

/**
 * A many-figured relief frieze `w` x `h` on the wall plane z = 0 (facing +z), `x` = middle, `y` = bottom:
 * a sunk ground in `ground`, a moulded frame and flattened figures in `fig`, so the figures read as light
 * bodies on a shaded ground from the street. `n` figures, `seed` varies poses; `groups` of two leaning
 * towards each other give the rhythm of a narrative frieze. Near: figures; mid: ground and frame; far: nothing.
 */
export function frieze(g, k, o) {
  if (g.far) return;
  const w = o.w, h = o.h, x = o.x || 0, y = o.y || 0;
  const fr = o.frame === undefined ? 0.16 : o.frame;
  g.push().at(x, y, o.z || 0);
  g.mat(o.ground);
  g.box({ w: w - 2 * fr, h: h - 2 * fr, d: 0.04, y: fr, z: -0.02 });
  g.mat(o.fig);
  for (const [bw, bh, bx, by] of [[w, fr, 0, 0], [w, fr, 0, h - fr], [fr, h - 2 * fr, -w / 2 + fr / 2, fr], [fr, h - 2 * fr, w / 2 - fr / 2, fr]]) g.box({ w: bw, h: bh, d: 0.16, x: bx, y: by, z: 0.0, open: 'k' });
  if (g.near) {
    const n = o.n || Math.max(2, Math.round(w / (h * 0.45)));
    const names = ['stand', 'contrapposto', 'blessing', 'stride', 'orant', 'victory', 'atlas'];
    let s = (o.seed || 7) >>> 0;
    const rnd = () => ((s = (Math.imul(s, 1664525) + 1013904223) >>> 0) / 4294967296);
    const ih = h - 2 * fr - 0.06;
    g.withLod('mid', () => {
      for (let i = 0; i < n; i++) {
        const fx = -w / 2 + fr + ((i + 0.5) * (w - 2 * fr)) / n;
        const fh = ih * (0.82 + rnd() * 0.16);
        g.push().at(fx, fr + 0.02, 0.0).scale(1, 1, o.depth || 0.3).rotY((rnd() - 0.5) * 70).rotZ((rnd() - 0.5) * 8);
        g.figure({ h: fh, pose: names[Math.floor(rnd() * names.length)], robe: rnd() > 0.35 ? 'long' : 'short', cloak: rnd() > 0.6, female: rnd() > 0.55 });
        g.pop();
      }
    });
  }
  g.pop();
}

/**
 * A projecting frontispiece with a real round-headed niche in it: a slab `sw` x `sh`, `proj` thick in front of
 * the wall plane z = 0, cut by a niche `nw` x `nh` from `ny`, with a moulded surround. `x` = middle, `y` = foot.
 * Returns the floor of the niche `[x, y, z]` to stand a statue on (facing +z).
 */
export function nicheFront(g, k, o) {
  const x = o.x || 0, y = o.y || 0;
  const sw = o.sw || 3, sh = o.sh || 8, proj = o.proj || 0.9;
  const nw = o.nw || 1.8, nh = o.nh || 5, ny = o.ny || 1.5, depth = Math.min(o.depth || 0.8, proj + 0.3);
  g.push().at(x, y, 0);
  if (g.far) {
    g.box({ w: sw, h: sh, d: proj, open: 'kb' });
    g.pop();
    return [x, y + ny, proj - depth];
  }
  // sides and top of the slab
  g.quad([-sw / 2, 0, 0], [-sw / 2, 0, proj], [-sw / 2, sh, proj], [-sw / 2, sh, 0]);
  g.quad([sw / 2, 0, proj], [sw / 2, 0, 0], [sw / 2, sh, 0], [sw / 2, sh, proj]);
  g.quad([-sw / 2, sh, proj], [sw / 2, sh, proj], [sw / 2, sh, 0], [-sw / 2, sh, 0]);
  // the face with the hole, the niche behind it
  g.wallOpenings({ x0: -sw / 2, y0: 0, w: sw, h: sh, holes: [{ x: 0, y: ny, w: nw, h: nh, head: 'round' }], z: proj });
  g.niche({ w: nw, h: nh, depth, x: 0, y: ny, z: proj });
  if (g.near) {
    const out = k.openingOutline({ x: 0, y: ny - 0.02, w: nw + 0.3, h: nh + 0.17, head: 'round' }, 12);
    g.sweepV({ path: out.slice(1).reverse(), profile: [[0, 0], [0.07, 0.04], [0.14, 0.07], [0.18, 0]], z: proj });
    g.box({ w: nw + 0.5, h: 0.16, d: 0.22, y: ny - 0.16, z: proj - 0.02 });
  }
  g.pop();
  return [x, y + ny, proj - depth * 0.55];
}
