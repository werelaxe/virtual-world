/**
 * The joinery of the «Птичий двор» bosquet, shared by the Dovecote and the Aviary: yellow boards, cream-white pilasters on
 * panelled pedestals, wide sheets of glass in oak frames, a panelled dado on a grey step, an iron skirt of a roof over a
 * slatted soffit. Read off two photographs of the Dovecote [S: Commons, Category:Chicken Coop with Dovecote pavilion in
 * Summer Garden: "Голубятня. 2012 г." and "Птичий двор в Летнем саду"].
 */

/** Heights of the order of both houses, metres from the ground. */
export const H = { step: 0.3, dado: 1.12, sill: 1.24, head: 3.3, cap: 3.42, eave: 3.62, skirt: 3.98 };

export function paints(k) {
  const K = k.KIND;
  return {
    boards: k.mat(K.plaster, '#CDA850', { pattern: k.PATTERN.planks, param: 13 }),
    panel: k.mat(K.plaster, '#D2AE58', { pattern: k.PATTERN.planks, param: 13 }),
    cream: k.mat(K.plaster, '#DDD7C3'),
    shade: k.mat(K.plaster, '#C6BEA6'),
    oak: k.mat(K.wood, '#9A6534'),
    oakDeep: k.mat(K.wood, '#7E4F27'),
    step: k.mat(K.stone, '#77736E'),
    skirt: k.mat(K.roof, '#55555A', { pattern: k.PATTERN.seams, param: 62 }),
    edge: k.mat(K.flat, '#3F3B3A'),
    bell: k.mat(K.roof, '#65616A', { pattern: k.PATTERN.seams, param: 55 }),
    gold: k.mat(K.gold, '#D0A23A'),
    dark: k.mat(K.flat, '#17130F'),
    green: k.mat(K.flat, '#1F4A30'),
    pipe: k.mat(K.flat, '#3A2C27'),
  };
}

/** A pilaster `w` wide in the wall frame at `x`: panelled pedestal, base, shaft with a sunk field, stepped capital. */
export function pilaster(g, m, x, w = 0.3, top = H.eave - 0.02) {
  g.mat(m.cream);
  if (!g.near) {
    g.box({ w, h: top - H.step, d: 0.1, x, y: H.step, z: 0.05, open: 'k' });
    return;
  }
  const pw = w + 0.1;
  g.box({ w: pw, h: H.dado - H.step, d: 0.1, x, y: H.step, z: 0.05, open: 'k' });
  g.box({ w: pw + 0.06, h: 0.07, d: 0.14, x, y: H.step, z: 0.07, open: 'k' });
  g.box({ w: pw + 0.07, h: 0.06, d: 0.15, x, y: H.dado - 0.02, z: 0.075, open: 'k' });
  // the frame of its panel
  for (const s of [-1, 1]) g.box({ w: 0.035, h: 0.5, d: 0.03, x: x + s * (pw / 2 - 0.09), y: H.step + 0.17, z: 0.11, open: 'k' });
  for (const y of [H.step + 0.16, H.step + 0.65]) g.box({ w: pw - 0.18, h: 0.03, d: 0.03, x, y, z: 0.11, open: 'k' });
  g.box({ w: w + 0.07, h: 0.09, d: 0.11, x, y: H.dado + 0.04, z: 0.055, open: 'k' });
  g.box({ w, h: top - 0.2 - H.dado - 0.13, d: 0.08, x, y: H.dado + 0.13, z: 0.04, open: 'k' });
  g.box({ w: w + 0.04, h: 0.03, d: 0.1, x, y: top - 0.3, z: 0.05, open: 'k' });
  g.box({ w: w + 0.06, h: 0.07, d: 0.11, x, y: top - 0.2, z: 0.055, open: 'k' });
  g.box({ w: w + 0.12, h: 0.13, d: 0.14, x, y: top - 0.13, z: 0.07, open: 'k' });
}

/** One bay `w` wide between two pilasters: the sheet of glass in its oak frame, the panel of boards under it. */
export function glazedBay(g, m, x, w, o = {}) {
  const gw = w - 0.44, sill = H.sill, h = H.head - sill;
  g.window({ x, y: sill, w: gw, h, reveal: 0.12, frame: 0.05, frameMat: m.oakDeep, bars: [1, 1], lit: o.lit === undefined ? 0.35 : o.lit, surround: false, sill: false });
  if (g.near) {
    g.mat(m.oak);
    for (const s of [-1, 1]) g.box({ w: 0.085, h: h + 0.15, d: 0.05, x: x + s * (gw / 2 + 0.035), y: sill - 0.07, z: 0.025, open: 'k' });
    g.box({ w: gw + 0.15, h: 0.085, d: 0.055, x, y: H.head - 0.01, z: 0.0275, open: 'k' });
    g.box({ w: gw + 0.2, h: 0.08, d: 0.1, x, y: sill - 0.075, z: 0.05, open: 'k' });
    g.mat(m.panel);
    g.box({ w: w - 0.66, h: 0.5, d: 0.012, x, y: H.step + 0.18, z: 0.006, open: 'k' });
    g.mat(m.cream);
    for (const s of [-1, 1]) g.box({ w: 0.035, h: 0.53, d: 0.035, x: x + s * (w / 2 - 0.33), y: H.step + 0.165, z: 0.0175, open: 'k' });
    for (const y of [H.step + 0.165, H.step + 0.66]) g.box({ w: w - 0.63, h: 0.035, d: 0.035, x, y, z: 0.0175, open: 'k' });
  }
}

/** The hole a glazed bay needs in its wall. */
export const bayHole = (x, w) => ({ x, y: H.sill, w: w - 0.44, h: H.head - H.sill });

/** The long mouldings of a front `len` long: the base board, the dado rail, the board under the soffit. */
export function runMouldings(g, m, len, x0 = 0, cap = true) {
  if (g.far) return;
  const x = x0 + len / 2;
  g.mat(m.cream);
  g.box({ w: len, h: 0.11, d: 0.05, x, y: H.step, z: 0.025, open: 'k' });
  g.box({ w: len, h: 0.05, d: 0.06, x, y: H.dado - 0.02, z: 0.03, open: 'k' });
  if (g.near && cap) g.box({ w: len, h: 0.045, d: 0.04, x, y: H.cap, z: 0.02, open: 'k' });
}

/**
 * The skirt of iron along `path` (left to right seen from outside): a slatted soffit, a dark edge, the slope back to
 * `back` metres behind the wall. `top`: the height where the slope ends.
 */
export function eaves(g, m, path, o = {}) {
  const out = o.out || 0.55, top = o.top || H.skirt, back = o.back === undefined ? 0.12 : o.back, y = o.y || H.eave, closed = !!o.closed;
  g.mat(m.shade);
  g.sweep({ path, closed, y, profile: [[0, -0.1], [0.05, -0.1], [0.09, -0.03], [0.09, 0], [out - 0.05, 0.02]] });
  if (g.near && o.eachSegment) {
    g.mat(m.cream);
    o.eachSegment(path, closed, (a, len, deg) => {
      if (len < 1.2) return;
      const n = Math.round(len / 0.34);
      g.push().at(a[0], y, a[1]).rotY(deg);
      for (let i = 0; i < n; i++) g.box({ w: 0.07, h: 0.07, d: out - 0.14, x: ((i + 0.5) * len) / n, y: -0.045, z: 0.09 + (out - 0.14) / 2, open: 't' });
      g.pop();
    });
  }
  g.mat(m.edge).flood(0.6);
  g.sweep({ path, closed, y, profile: [[out - 0.05, 0.02], [out - 0.03, -0.02], [out + 0.02, -0.02], [out + 0.03, 0.06]] });
  g.mat(m.skirt).flood(0.35);
  g.sweep({ path, closed, y, profile: [[out + 0.03, 0.06], [-back, top - y]] });
  g.flood(1);
}

/** A brown downpipe from the soffit down the corner beside a wall, in the wall frame at `x`. */
export function pipe(g, m, x, z = 0.1, out = 0.35) {
  if (!g.near) return;
  g.mat(m.pipe);
  g.tube({ path: [[x, H.eave + 0.02, z + out], [x, H.eave - 0.22, z + out * 0.85], [x, H.eave - 0.5, z], [x, 0.36, z], [x, 0.18, z + 0.14]], r: 0.045, segments: 7 });
  for (const y of [1.2, 2.5]) g.cyl({ r: 0.055, h: 0.04, x, y, z, segments: 7 });
}

/** A clipped ball of leaves `r` at height `y`: small leaves lying on one another, darker in the depth. */
export function leafBall(k, g, r, y, greens = ['#26421F', '#35572B', '#466E37'], salt = 0) {
  g.mat(k.mat(k.KIND.flat, greens[0])).flood(0.45);
  g.ball({ r: r * 0.93, y, segments: g.seg(12, 7), rings: g.seg(8, 5) });
  g.flood(1);
  if (!g.near) return;
  const n = Math.round(1500 * r + 60);
  for (let i = 0; i < n; i++) {
    const v = 1 - (2 * (i + 0.5)) / n, q = Math.sqrt(1 - v * v), a = i * 2.39996 + salt;
    const h1 = ((i * 7919 + salt * 31) % 97) / 97, h2 = ((i * 10473 + salt * 17) % 101) / 101, h3 = ((i * 6151) % 89) / 89;
    const n0 = [Math.cos(a) * q, v, Math.sin(a) * q], e = [-Math.sin(a), 0, Math.cos(a)];
    const u = [n0[1] * e[2] - n0[2] * e[1], n0[2] * e[0] - n0[0] * e[2], n0[0] * e[1] - n0[1] * e[0]];
    // a leaf lies along a direction of the surface, its tip a little out
    const t = h2 * 6.283, s = 0.03 + 0.02 * h1, lift = s * (0.25 + 0.55 * h3), c = Math.cos(t), d = Math.sin(t), R = r * 0.95;
    const dir = [0, 1, 2].map((j) => e[j] * c + u[j] * d), side = [0, 1, 2].map((j) => -e[j] * d + u[j] * c);
    const at = (f, w, o) => [n0[0] * (R + o) + dir[0] * f + side[0] * w, y + n0[1] * (R + o) + dir[1] * f + side[1] * w, n0[2] * (R + o) + dir[2] * f + side[2] * w];
    const F = [at(-s, 0, 0), at(0, -s * 0.52, lift * 0.6), at(s, 0, lift), at(0, s * 0.52, lift * 0.6)];
    // the face must look outwards
    const ax = F[1][0] - F[0][0], ay = F[1][1] - F[0][1], az = F[1][2] - F[0][2], bx = F[3][0] - F[0][0], by = F[3][1] - F[0][1], bz = F[3][2] - F[0][2];
    const out = (ay * bz - az * by) * n0[0] + (az * bx - ax * bz) * n0[1] + (ax * by - ay * bx) * n0[2];
    g.mat(k.mat(k.KIND.flat, greens[(i * 7 + ((i / 5) | 0)) % 3]));
    if (out > 0) g.quad(F[0], F[1], F[2], F[3]);
    else g.quad(F[0], F[3], F[2], F[1]);
  }
}

/**
 * A bird that sits still, looking along +z of its own frame at `x, y, z` (`y`: its feet). `kind`: a white or a grey
 * dove, a pheasant, a peacock.
 */
export function bird(k, g, x, y, z, yaw, kind = 'white') {
  const F = k.KIND.flat, c = (h) => k.mat(F, h);
  const S = {
    white: { s: 1, body: '#D9D6CC', wing: '#C9C5B9', head: '#DEDBD2', tail: 0.13 },
    grey: { s: 1, body: '#7C828C', wing: '#8E949C', head: '#4C5A66', tail: 0.13 },
    pheasant: { s: 1.75, body: '#7C3F1D', wing: '#8D5E2C', head: '#1F4B3C', tail: 0.42 },
    peacock: { s: 2.6, body: '#1B3F86', wing: '#7A6A4A', head: '#1E4C9A', tail: 0.52 },
  }[kind];
  const s = S.s, seg = 9, ring = 6;
  g.push().at(x, y, z).rotY(yaw);
  g.mat(c('#8A4A3A'));
  for (const q of [-1, 1]) g.box({ w: 0.008 * s, h: 0.05 * s, d: 0.008 * s, x: q * 0.022 * s });
  g.push().at(0, 0.1 * s, 0).rotX(-24);
  g.mat(c(S.body));
  g.ball({ rx: 0.058 * s, ry: 0.06 * s, rz: 0.105 * s, segments: seg, rings: ring });
  g.mat(c(S.wing));
  for (const q of [-1, 1]) g.push().at(q * 0.043 * s, 0.012 * s, -0.025 * s).rotX(6).ball({ rx: 0.022 * s, ry: 0.044 * s, rz: 0.108 * s, segments: 7, rings: 5 }).pop();
  // the tail
  g.box({ w: 0.05 * s, h: 0.014 * s, d: S.tail * s, y: 0.004 * s, z: -(0.07 + S.tail / 2) * s });
  g.pop();
  if (kind === 'peacock') {
    // the folded train on the ground behind it
    g.mat(c('#2C5A36'));
    g.push().at(0, 0.05 * s, -0.36 * s).rotX(-9);
    g.ball({ rx: 0.075 * s, ry: 0.026 * s, rz: 0.36 * s, segments: 9, rings: 5 });
    g.pop();
  }
  const long = kind === 'peacock' ? 0.11 * s : kind === 'pheasant' ? 0.06 * s : 0.02 * s;
  g.mat(c(S.body));
  g.tube({ path: [[0, 0.13 * s, 0.06 * s], [0, 0.17 * s + long * 0.5, 0.085 * s], [0, 0.19 * s + long, 0.09 * s]], radii: [0.042 * s, 0.028 * s, 0.022 * s], segments: 7 });
  g.mat(c(S.head));
  g.ball({ rx: 0.026 * s, ry: 0.027 * s, rz: 0.032 * s, y: 0.2 * s + long, z: 0.095 * s, segments: 8, rings: 5 });
  g.mat(c(kind === 'pheasant' ? '#9C2B22' : '#2A2522'));
  for (const q of [-1, 1]) g.ball({ r: 0.0065 * s, x: q * 0.022 * s, y: 0.205 * s + long, z: 0.106 * s, segments: 5, rings: 3 });
  g.mat(c('#5B4A3A'));
  g.push().at(0, 0.196 * s + long, 0.12 * s).rotX(100).cyl({ r: 0.009 * s, r2: 0.001, h: 0.028 * s, segments: 5 }).pop();
  if (kind === 'peacock') for (const q of [-1, 0, 1]) g.tube({ path: [[0, 0.225 * s + long, 0.09 * s], [q * 0.018 * s, 0.262 * s + long, 0.08 * s]], r: 0.003 * s, segments: 3 });
  g.pop();
}
