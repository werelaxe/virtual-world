/**
 * Stieglitz Museum: the ornament of the front. Every piece stands on the plane z = 0 of its own frame, facing +z, its middle at
 * x = 0. Drawn after photographs (Wikimedia Commons, PastVu 1591241, 1583603, 2717653, 1131223); sizes are read off them [P].
 */

/** Spiral of acanthus `w` x `h` running to the right from its foot at the origin: a stalk that rolls in, leaves on its back. */
export function scroll(g, { w = 0.9, h = 0.6, r = 0.045 }) {
  const c = [w - h / 2, 0], n = g.near ? 16 : 7, path = [[0, -h * 0.25, 0.03], [w * 0.3, -h * 0.46, 0.05]];
  for (let i = 0; i <= n; i++) {
    const t = i / n, a = -Math.PI / 2 + t * Math.PI * 3.1, q = (h / 2) * (1 - t * 0.78);
    path.push([c[0] + Math.cos(a) * q, c[1] + Math.sin(a) * q, 0.06]);
  }
  g.tube({ path, r, segments: 4 });
  if (!g.near) return;
  g.ball({ r: h * 0.13, x: c[0], y: c[1], z: 0.07, segments: 6, rings: 3 });
  for (const [x, y, a, l] of [[w * 0.18, -h * 0.1, 55, 0.5], [w * 0.36, -h * 0.02, 20, 0.42], [w * 0.98, h * 0.3, -35, 0.36], [w * 0.98, -h * 0.34, -130, 0.36]]) {
    g.push().at(x, y, 0.05).rotZ(a);
    g.ball({ rx: h * 0.09, ry: h * l * 0.62, rz: 0.05, segments: 6, rings: 3 });
    g.pop();
  }
}

/** A name on blue in a stone frame of strapwork: `w` x `h` the plate, its middle at the origin. */
export function namePlate(g, { w, h, text, m }) {
  g.mat(m.stone);
  g.box({ w: w + 0.34, h: h + 0.26, d: 0.08, y: -h / 2 - 0.13, z: 0.04, open: 'k' });
  g.mat(m.blue).quad([-w / 2, -h / 2, 0.095], [w / 2, -h / 2, 0.095], [w / 2, h / 2, 0.095], [-w / 2, h / 2, 0.095]);
  if (!g.near) return;
  if (text) g.text({ text, y: -h * 0.29, z: 0.1, h: h * 0.6, w: Math.min(w * 0.9, text.length * h * 0.56), bold: true, mat: m.letters });
  g.mat(m.stone);
  for (const s of [-1, 1]) {
    for (const t of [-1, 1]) {
      g.push().at(s * (w / 2 + 0.17), t * (h / 2 + 0.05), 0.08).rotX(90);
      g.torus({ R: 0.1, r: 0.035, segments: 8, sides: 4 });
      g.pop();
      g.tube({ path: [[0, t * (h / 2 + 0.2), 0.09], [s * w * 0.25, t * (h / 2 + 0.13), 0.09], [s * w * 0.42, t * (h / 2 + 0.2), 0.09]], r: 0.035, segments: 4 });
    }
  }
}

/** A round portrait on red: a head in profile looking to the side `s`. */
export function medallion(g, { r = 0.42, s = 1, seed = 1, m }) {
  g.mat(m.red);
  g.push().rotX(90);
  g.cyl({ r, h: 0.05, segments: g.seg(20, 10), caps: true });
  g.mat(m.stone).torus({ R: r + 0.05, r: 0.075, y: 0.06, segments: g.seg(22, 10), sides: 4 });
  g.pop();
  g.mat(m.pale);
  if (!g.near) {
    g.ball({ rx: r * 0.36, ry: r * 0.5, rz: 0.06, y: 0.03, z: 0.05, segments: 6, rings: 4 });
    return;
  }
  g.push().at(0, -r * 0.72, 0.05).scale(1, 1, 0.42).rotY(s * 82);
  g.bust({ h: r * 1.5, socle: 0, detail: 'low', beard: seed % 3 === 0 ? 'full' : seed % 3 === 1 ? 'short' : undefined, hair: ['short', 'curls', 'long'][seed % 3], headdress: seed % 4 === 2 ? 'cap' : undefined, drape: true });
  g.pop();
}

/** Keystone with a bearded or helmeted head. */
export function mask(g, { h = 0.6, helmet, m, seed = 1 }) {
  g.mat(m.stone);
  g.extrude({ pts: [[-h * 0.3, 0], [h * 0.3, 0], [h * 0.42, h], [-h * 0.42, h]], z0: 0, z1: 0.14, back: false });
  g.push().at(0, h * 0.5, 0.17);
  g.ball({ rx: h * 0.24, ry: h * 0.33, rz: h * 0.2, segments: 8, rings: 6 });
  g.ball({ rx: h * 0.05, ry: h * 0.1, rz: h * 0.08, y: -h * 0.02, z: h * 0.2, segments: 5, rings: 3 });
  for (const s of [-1, 1]) {
    g.ball({ rx: h * 0.09, ry: h * 0.04, rz: h * 0.05, x: s * h * 0.1, y: h * 0.09, z: h * 0.17, segments: 5, rings: 3 });
    g.ball({ rx: h * 0.1, ry: h * 0.28, rz: h * 0.12, x: s * h * 0.24, y: -h * 0.02, z: 0, segments: 5, rings: 4 });
    if (!helmet) g.capsule([s * h * 0.05, -h * 0.13, h * 0.15], [s * h * (0.06 + 0.03 * (seed % 2)), -h * 0.46, h * 0.06], h * 0.09, h * 0.04, { segments: 5 });
  }
  if (helmet) g.ball({ rx: h * 0.3, ry: h * 0.24, rz: h * 0.24, y: h * 0.22, segments: 8, rings: 4 });
  g.pop();
}

/** An S-shaped bracket `h` high under a sill. */
export function console_(g, { h = 0.75, w = 0.2, d = 0.3 }) {
  g.push().rotY(90);
  const p = [[0, 0], [-d * 0.5, 0.02], [-d * 0.55, h * 0.14], [-d * 0.3, h * 0.34], [-d * 0.42, h * 0.6], [-d, h * 0.8], [-d, h], [0, h]];
  g.extrude({ pts: p.slice().reverse().map(([x, y]) => [x, y]), z0: -w / 2, z1: w / 2 });
  g.pop();
}

/** A bunch of fruit and ribbons hung between two points. */
export function swag(g, { w = 0.9, h = 0.32 }) {
  g.garland([-w / 2, h / 2, 0.04], [w / 2, h / 2, 0.04], h, 0.08);
  for (const s of [-1, 1]) g.capsule([s * w * 0.5, h * 0.5, 0.03], [s * w * 0.54, -h * 0.5, 0.03], 0.045, 0.02, { segments: 5 });
}

/** Ironwork before a round-headed window `w` x `h`: rails with rings and scrolls, turned bars, a crest of points. */
export function ironwork(g, { w, h, m }) {
  if (!g.near) return;
  g.mat(m.iron);
  const top = h - w / 2 + 0.12, n = Math.max(3, Math.round(w / 0.26));
  for (const y of [0.08, 0.42, top * 0.5 - 0.14, top * 0.5 + 0.14, top - 0.34, top]) g.box({ w: w - 0.04, h: 0.03, d: 0.03, y, open: 'lrk' });
  const bar = g.part((p) => {
    p.cyl({ r: 0.013, y: 0.05, h: top + 0.02, segments: 4 });
    for (const y of [top * 0.27, top * 0.72]) p.ball({ r: 0.035, y, segments: 5, rings: 3 });
    p.cyl({ r: 0.03, r2: 0, y: top + 0.06, h: 0.16, segments: 4 });
  });
  const ring = g.part((p) => {
    for (const y of [0.25, top * 0.5, top - 0.17]) {
      p.push().at(0, y, 0).rotX(90);
      p.torus({ R: 0.095, r: 0.012, segments: 8, sides: 3 });
      p.pop();
    }
  });
  for (let i = 0; i <= n; i++) g.put(bar, -w / 2 + 0.03 + ((w - 0.06) * i) / n, 0, 0);
  for (let i = 0; i < n; i++) g.put(ring, -w / 2 + 0.03 + ((w - 0.06) * (i + 0.5)) / n, 0, 0);
}

/** One of the two candelabra before the entrance: a bellied pedestal, a vase, four globes on branches, the big lantern. */
export function candelabrum(g, { m, h = 5.9 }) {
  const s = h / 5.9;
  g.push().scale(s);
  g.mat(m.granite).box({ w: 1.7, h: 0.32, d: 1.7 });
  if (g.far) {
    g.mat(m.iron).box({ w: 0.7, h: 3.4, d: 0.7, y: 0.3 }).box({ w: 1.6, h: 0.5, d: 1.6, y: 4 });
    g.pop();
    return;
  }
  g.mat(m.iron);
  const n = g.seg(14, 8);
  g.lathe({ y: 0.32, segments: n, profile: [[0.62, 0], [0.62, 0.1], [0.5, 0.2], [0.66, 0.42], [0.62, 0.62], [0.42, 0.9], [0.4, 1.02], [0.5, 1.08], [0.5, 1.16], [0.3, 1.2], [0.27, 1.5], [0.32, 1.62], [0.2, 1.74], [0.16, 1.9], [0.36, 2.04], [0.4, 2.2], [0.3, 2.3], [0.13, 2.38], [0.17, 2.5], [0.17, 2.82], [0.22, 2.88], [0.14, 3.0], [0.24, 3.22], [0.12, 3.5], [0.12, 3.62], [0.17, 3.7], [0.06, 3.82], [0.06, 3.95]] });
  if (g.near) {
    // four children sit round the pedestal
    for (let i = 0; i < 4; i++) {
      g.push().rotY(45 + i * 90).at(0, 1.42 - 0.13, 0.34);
      g.figure({ h: 0.62, child: true, pose: 'sit', detail: 'low', seed: i });
      g.pop();
    }
    for (let i = 0; i < 4; i++) {
      g.push().rotY(i * 90).at(0, 0.32, 0.58);
      g.ball({ rx: 0.11, ry: 0.16, rz: 0.14, y: 0.1, segments: 6, rings: 4 });
      g.pop();
    }
  }
  for (let i = 0; i < 4; i++) {
    g.push().rotY(45 + i * 90);
    g.mat(m.iron);
    g.tube({ path: [[0, 3.35, 0.12], [0, 3.22, 0.42], [0, 3.3, 0.72], [0, 3.62, 0.86]], radii: [0.055, 0.045, 0.04, 0.035], segments: 5 });
    if (g.near) g.tube({ path: [[0, 3.3, 0.36], [0, 3.6, 0.5], [0, 3.66, 0.38], [0, 3.56, 0.36]], r: 0.025, segments: 4 });
    g.lathe({ z: 0.86, y: 3.6, segments: g.seg(8, 5), profile: [[0.05, 0], [0.13, 0.05], [0.06, 0.12], [0.1, 0.2]] });
    g.mat(m.light).ball({ rx: 0.19, ry: 0.24, rz: 0.19, y: 4.02, z: 0.86, segments: g.seg(10, 6), rings: g.seg(6, 4) });
    g.mat(m.iron).lathe({ z: 0.86, y: 4.2, segments: g.seg(8, 5), profile: [[0.21, 0], [0.21, 0.05], [0.11, 0.13], [0.03, 0.2], [0.03, 0.28], [0, 0.31]] });
    g.pop();
  }
  g.mat(m.light).lathe({ y: 4.3, segments: 6, sides: 6, profile: [[0.15, 0], [0.27, 0.72]] });
  g.mat(m.iron).lathe({ y: 5.0, segments: 6, sides: 6, profile: [[0.34, 0], [0.34, 0.07], [0.24, 0.2], [0.16, 0.36], [0.05, 0.42], [0.05, 0.55], [0, 0.62]] });
  g.lathe({ y: 4.2, segments: 6, sides: 6, profile: [[0.06, 0], [0.19, 0.06], [0.19, 0.11], [0.12, 0.13]] });
  if (g.near) for (let i = 0; i < 6; i++) {
    const a = ((i + 0.5) * Math.PI) / 3;
    g.tube({ path: [[Math.sin(a) * 0.15, 4.3, Math.cos(a) * 0.15], [Math.sin(a) * 0.275, 5.02, Math.cos(a) * 0.275]], r: 0.016, segments: 4 });
  }
  g.pop();
}
