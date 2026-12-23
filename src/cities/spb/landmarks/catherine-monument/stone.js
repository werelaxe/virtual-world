/**
 * The stone and the bronze plates of the monument to Catherine II: the platform with its four piers and flights of steps, the drum
 * with the inscription, the bell of dark granite, the ring with the names, the core behind the nine, the cornice under the empress.
 *
 * Heights and radii were measured through the solved cameras of three photographs (rms 1.3 px), the platform on the frontal one.
 */
const D = Math.PI / 180;
const row = (n, fn) => Array.from({ length: n }, (_, i) => fn(i, { length: n }));

/** Heights over the garden, metres, and the radii that go with them. */
export const H = { foot: 1.15, drum: 2.23, plate: 4.83, bench: 5.79, neck: 8.2, cornice: 8.82, feet: 9.01 };
/** The four steps: [radius, top]; between them stand the piers on the diagonals. */
export const STEPS = [[6.89, 0.31], [6.14, 0.6], [5.39, 0.88], [4.66, H.foot]];
export const PIER = { r: 6.78, half: 1.17, y: 1.07 };
export const R = { drum: 3.44, plate: 2.243, bench: 1.77, core: 1.05, cornice: 1.38 };
/** Names on the ring, at the azimuth of each man (degrees from the front towards +x). */
export const NAMES = [[-25, 'ГР. РУМЯНЦЕВЪ'], [10, 'КН. ПОТЕМКИНЪ'], [52, 'КН. СУВОРОВЪ'], [88, 'КН. БЕЗБОРОДКО'], [118, 'БЕЦКОЙ'], [163, 'ЧИЧАГОВЪ'], [207, 'ГР. ОРЛОВЪ ЧЕСМ.'], [246, 'ДЕРЖАВИНЪ'], [288, 'КН. ДАШКОВА']];

/** A circle of `n` points of radius `r` in kit order. */
export function circle(r, n) {
  return Array.from({ length: n }, (_, i) => [r * Math.sin((-i / n) * 2 * Math.PI), r * Math.cos((-i / n) * 2 * Math.PI)]);
}

/** Platform: paving, steps, piers. */
export function platform(g, M) {
  const seg = g.seg(72, 36, 10);
  if (!g.far) {
    // slabs of light granite between the steps and the bollards
    g.mat(M.paving);
    g.lathe({ profile: [[9.62, 0], [9.62, 0.06], [6.8, 0.085]], segments: seg, crease: 10 });
  }
  g.mat(M.red);
  for (let i = 0; i < STEPS.length; i++) {
    const [r, top] = STEPS[i], y0 = i ? STEPS[i - 1][1] : 0, inner = i + 1 < STEPS.length ? STEPS[i + 1][0] : R.drum - 0.05;
    // a tread falls a little outwards, so that the rain runs off
    g.lathe({ profile: [[r, y0], [r, top - 0.03], [r - 0.02, top - 0.015], [inner - 0.02, top + 0.012]], segments: seg, crease: 20 });
  }
  // the piers: they run in from the drum and stand a little lower in front
  for (const a of [45, 135, 225, 315]) {
    const w = PIER.half, b = 2.9, f = PIER.r, y = PIER.y, top = H.foot + 0.035;
    g.push().rotY(a);
    g.quad([-w, y, f], [w, y, f], [w, top, b], [-w, top, b]);
    g.quad([-w, 0, f], [w, 0, f], [w, y, f], [-w, y, f]);
    g.quad([w, 0, f], [w, 0, b], [w, top, b], [w, y, f]);
    g.quad([-w, 0, b], [-w, 0, f], [-w, y, f], [-w, top, b]);
    g.pop();
  }
}

/** The drum, the bell and the bronze ring: everything below the feet of the nine. */
export function bell(g, M) {
  const seg = g.seg(72, 28, 10), y = H.drum;
  g.mat(M.redPolished);
  g.lathe({ profile: g.far ? [[3.44, H.foot], [3.4, y], [3.2, y]] : [[3.46, H.foot], [3.43, y - 0.09], [3.4, y - 0.06], [3.4, y - 0.03], [3.36, y], [3.2, y + 0.01]], segments: seg, crease: 25 });
  g.mat(M.dark);
  if (g.far) g.lathe({ profile: [[3.3, y], [3.26, 2.72], [3.02, 2.9], [2.5, 3.4], [2.27, 4.05], [2.41, 4.27], [2.2, 4.5], [2.24, H.plate - 0.32]], segments: seg });
  else {
    const torus = row(g.near ? 7 : 4, (i, A) => { const t = (i / (A.length - 1) - 0.5) * Math.PI; return [3.08 + 0.2 * Math.cos(t), 2.545 + 0.225 * Math.sin(t)]; });
    const flare = row(g.near ? 9 : 5, (i, A) => { const t = i / (A.length - 1); return [2.27 + 0.72 * (1 - t) ** 2.35, 2.93 + 1.13 * t]; });
    const upper = row(g.near ? 5 : 3, (i, A) => { const t = (i / (A.length - 1) - 0.5) * Math.PI; return [2.3 + 0.11 * Math.cos(t), 4.235 + 0.095 * Math.sin(t)]; });
    g.lathe({ profile: [[3.31, y], [3.31, y + 0.05], [3.27, y + 0.085], ...torus, [3.08, 2.79], [3.05, 2.8], [3.05, 2.85], [3.0, 2.88], ...flare, [2.3, 4.08], [2.3, 4.13], ...upper, [2.3, 4.345], [2.27, 4.36], [2.2, 4.4], [2.18, 4.45], [2.2, 4.48]], segments: seg, crease: 32 });
  }
  g.mat(M.bronze);
  g.lathe({ profile: g.far ? [[2.243, H.plate - 0.32], [2.243, H.plate], [0.9, H.plate]] : [[2.2, H.plate - 0.35], [2.25, H.plate - 0.345], [2.25, H.plate - 0.305], [2.225, H.plate - 0.295], [2.222, H.plate - 0.06], [2.243, H.plate - 0.045], [2.243, H.plate - 0.012], [2.232, H.plate], [1.6, H.plate + 0.004]], segments: seg, crease: 25 });
  if (g.near) for (const [az, name] of NAMES) {
    // three letters to a panel, so that they follow the ring; a point and a space are narrow
    const wide = (c) => (c === '.' ? 0.045 : c === ' ' ? 0.05 : 0.103), total = [...name].reduce((v, c) => v + wide(c), 0);
    for (let i = 0, x = -total / 2; i < name.length; i += 3) {
      const s = name.slice(i, i + 3), w = [...s].reduce((v, c) => v + wide(c), 0);
      g.push().rotY(az + (x + w / 2) / 2.225 / D);
      g.text({ text: s, h: 0.115, w: w + 0.04, spacing: 0, bold: true, y: H.plate - 0.238, z: 2.222, mat: M.letters });
      g.pop();
      x += w;
    }
  }
}

/** The core of polished stone, the bronze bench round it, the cornice of bound laurel. */
export function core(g, M) {
  const seg = g.seg(48, 24, 9), b = H.bench, p = H.plate, c = H.cornice;
  g.mat(M.bronze);
  g.lathe({ profile: g.far ? [[1.8, p], [R.bench, b], [1.0, b]] : [[1.9, p], [1.9, p + 0.1], [1.84, p + 0.13], [1.8, p + 0.2], [1.74, p + 0.24], [1.72, b - 0.34], [1.76, b - 0.3], [1.76, b - 0.24], [1.7, b - 0.2], [1.74, b - 0.13], [1.8, b - 0.09], [1.8, b - 0.03], [R.bench, b], [1.0, b]], segments: seg, crease: 28 });
  g.mat(M.core);
  g.lathe({ profile: [[1.09, b], [1.06, b + 0.25], [1.03, H.neck]], segments: seg });
  g.mat(M.bronze);
  if (g.far) return g.lathe({ profile: [[1.05, H.neck], [1.3, 8.46], [1.4, 8.66], [1.3, c], [0.9, c + 0.1], [0.75, H.feet], [0, H.feet]], segments: seg });
  g.lathe({ profile: [[1.04, H.neck - 0.1], [1.12, H.neck - 0.07], [1.12, H.neck], [1.07, H.neck + 0.03], [1.14, 8.36], [1.27, 8.47], [1.27, 8.53], [1.24, 8.55]], segments: seg, crease: 28 });
  g.lathe({ profile: [[1.24, c - 0.05], [1.3, c - 0.035], [1.3, c - 0.01], [1.27, c], [0.96, c], [0.96, c + 0.08], [0.94, c + 0.095], [0.8, c + 0.095], [0.8, H.feet - 0.015], [0.785, H.feet], [0, H.feet]], segments: seg, crease: 20 });
  // the roll of laurel rods
  const roll = 0.115, y = 8.655, r = 1.275;
  if (!g.near) return g.torus({ R: r, r: roll, y });
  g.torus({ R: r, r: roll * 0.86, y, segments: 64 });
  const leaf = g.part((q) => { q.push().scale(1, 1, 1); q.ball({ rx: 0.024, ry: 0.06, rz: 0.013, segments: 4, rings: 3 }); q.pop(); }), n = 72;
  for (let i = 0; i < n; i++) for (let j = 0; j < 3; j++) {
    const a = ((i + (j % 2) * 0.5) / n) * 360, t = -34 + 52 * j;
    // the leaves lie over each other from the back of the cornice to the cartouche in front
    const side = a < 180 ? 1 : -1;
    g.push().rotY(a).at(0, y + roll * Math.sin(t * D), r + roll * Math.cos(t * D)).rotX(-t).rotZ(side * (78 + 10 * (j % 2))).rotX(-14);
    g.stamp(leaf);
    g.pop();
  }
  // ribbons cross over it
  for (let i = 0; i < 16; i++) for (const s of [1, -1]) {
    const path = Array.from({ length: 6 }, (_, k) => { const t = (-70 + 44 * k) * D, a = (i * 22.5 + 11.25 + s * (k - 2.5) * 1.5) * D, q = r + (roll + 0.012) * Math.cos(t); return [Math.sin(a) * q, y + (roll + 0.012) * Math.sin(t), Math.cos(a) * q]; });
    g.tube({ path, r: 0.013, segments: 3 });
  }
  // the band of upright leaves below
  const up = g.part((q) => { q.loft({ rings: [[[-0.045, 0, 0], [0, 0, 0.012], [0.045, 0, 0]], [[-0.05, 0.07, 0.03], [0, 0.07, 0.052], [0.05, 0.07, 0.03]], [[-0.012, 0.135, 0.082], [0, 0.135, 0.09], [0.012, 0.135, 0.082]]], closed: false, smooth: true }); });
  for (let i = 0; i < 64; i++) { g.push().rotY((i / 64) * 360).at(0, H.neck + 0.05, 1.085); g.stamp(up); g.pop(); }
}

/** The inscription on the front of the drum: a bronze table in a frame, scrolls at its sides, the attributes of her reign above. */
export function table(g, M) {
  if (g.far) return;
  const w = 2.75, y0 = H.foot + 0.02, h = 1.02, z = 3.43;
  g.push().at(0, y0, z);
  g.mat(M.bronze);
  g.box({ w: w + 0.42, h: 0.12, d: 0.6, y: 0, z: -0.12 });
  g.box({ w, h: h - 0.12, d: 0.5, y: 0.12, z: -0.12 });
  g.box({ w: w + 0.22, h: 0.07, d: 0.58, y: h - 0.02, z: -0.12 });
  if (g.near) {
    for (const [bw, bh, x, y] of [[w - 0.1, 0.045, 0, 0.15], [w - 0.1, 0.045, 0, h - 0.095], [0.045, h - 0.24, -w / 2 + 0.073, 0.15], [0.045, h - 0.24, w / 2 - 0.073, 0.15]]) g.box({ w: bw, h: bh, d: 0.03, x, y, z: 0.14 });
    g.text({ text: 'ИМПЕРАТРИЦѢ ЕКАТЕРИНѢ II\nВЪ ЦАРСТВОВАНІЕ\nИМПЕРАТОРА АЛЕКСАНДРА II 1873.', h: 0.15, w: w - 0.26, y: 0.725, z: 0.13, bold: true, spacing: 0.02, mat: M.letters });
    for (const s of [1, -1]) {
      // a scroll above, a drop of leaves, a broad scroll below
      const S = (R0, n, x, y, dir) => Array.from({ length: n }, (_, i) => { const t = i / (n - 1), a = (90 - dir * 540 * t) * D, q = R0 * (1 - 0.82 * t); return [x + s * Math.cos(a) * q, y + Math.sin(a) * q, 0.1]; });
      g.tube({ path: S(0.085, 14, s * (w / 2 + 0.05), h - 0.14, 1), r: 0.02, segments: 5 });
      g.tube({ path: S(0.13, 16, s * (w / 2 + 0.09), 0.26, 1), r: 0.026, segments: 5 });
      g.tube({ path: [[s * (w / 2 + 0.05), h - 0.05, 0.08], [s * (w / 2 + 0.01), h - 0.4, 0.09], [s * (w / 2 + 0.03), 0.52, 0.09], [s * (w / 2 + 0.1), 0.39, 0.1]], r: 0.032, segments: 5 });
      for (let i = 0; i < 5; i++) g.ball({ rx: 0.03, ry: 0.045, rz: 0.03, x: s * (w / 2 + 0.03), y: h - 0.27 - 0.085 * i, z: 0.12, segments: 6, rings: 4 });
    }
  }
  // the open book of the law with a mask and a palette, compasses and a sickle, laurel to both sides
  g.push().at(0, h + 0.05, 0.06).rotX(-16);
  g.push().rotZ(4);
  for (const s of [1, -1]) { g.push().rotY(s * -14); g.box({ w: 0.27, h: 0.34, d: 0.045, x: s * 0.135, y: 0.03, z: 0.02 }); g.pop(); }
  g.pop();
  if (g.near) {
    g.push().rotZ(4);
    g.text({ text: 'ЗАКОНЪ', h: 0.045, w: 0.44, y: 0.2, z: 0.088, mat: M.letters });
    g.pop();
    g.ball({ rx: 0.12, ry: 0.12, rz: 0.08, x: -0.36, y: 0.1, z: 0.04, segments: 10, rings: 6 });
    g.torus({ R: 0.13, r: 0.014, x: -0.36, y: 0.1, z: 0.04, segments: 14 });
    g.push().at(0.36, 0.1, 0.05).rotX(76).rotY(20); g.cyl({ r: 0.13, h: 0.03, segments: 14 }); g.pop();
    for (const [a, b] of [[[-0.5, 0.02, 0.05], [-0.16, 0.36, 0.03]], [[-0.28, 0.03, 0.09], [-0.5, 0.31, 0.03]], [[0.2, 0.04, 0.08], [0.52, 0.34, 0.03]], [[0.5, 0.02, 0.06], [0.24, 0.37, 0.03]]]) g.capsule(a, b, 0.014, 0.018);
    for (const s of [1, -1]) for (let i = 0; i < 13; i++) {
      const t = i / 12, x = s * (0.42 + 0.42 * t), y = 0.09 - 0.05 * t + 0.04 * Math.sin(i * 2.4);
      g.push().at(x, y, 0.05 + 0.02 * (i % 3)).rotZ(s * (-62 - 26 * Math.sin(i * 1.7))).rotY(i * 40);
      g.ball({ rx: 0.026, ry: 0.08, rz: 0.012, segments: 5, rings: 4 });
      g.pop();
    }
  }
  g.pop();
  g.pop();
}
