/**
 * The sphinx: a lion lying with its forelegs stretched out (cat.js) and a human head carried upright (the carved
 * head of the sculpted figure, kit/figure/head.js) in the striped headcloth, the nemes: a cap with a band over
 * the brow, two wings flaring from behind the ears to the shoulders, lappets on the chest and a queue down the
 * back. On top the double crown of the pharaohs (the sphinxes of Amenhotep III) or the gilded head-dress of the
 * Empire sphinxes of the Egyptian Bridge; under the chin a beard or its broken stump.
 */
import { Finish, add, mul, madd, norm, cross, mm, rotX, rotY, mix, smooth, clamp, grid, tube, blob, turned, cuboid } from './mesh.js';
import { skeleton, drawBody, farBody, resOf, resTable } from './cat.js';
import { carvedHead, faceParams } from '../figure/head.js';

/** The neck of a sphinx (stations 8..10 of the lying trunk): upright, so the head sits over the chest. */
const NECK = [[0.62, 0.5, 0.175, 0.15, 0.2], [0.71, 0.52, 0.15, 0.13, 0.15], [0.79, 0.535, 0.12, 0.105, 0.115]];
/** The centre of the head `[y, z]` and half its height, in units. */
const HEAD = [0.955, 0.56];
const HU = 0.185;

/**
 * The headcloth on the head frame `hf` (figure/head.js: head units, +z the face). `r` = the detail step.
 * Returns the top of the cap (head units).
 */
function nemes(g, F, hf, r, o = {}) {
  const hi = r >= 3;
  const jb = hi ? 8 : r === 2 ? 6 : r === 1 ? 4 : 3;
  const m = jb + 5;
  const rows = [], cav = [];
  const push = (half, y, cv) => {
    const row = [], cr = [];
    for (let j = 0; j <= m; j++) row.push(hf.at([half[j][0], y, half[j][1]]));
    for (let j = m - 1; j >= 1; j--) row.push(hf.at([-half[j][0], y, half[j][1]]));
    for (let j = 0; j < 2 * m; j++) cr.push(typeof cv === 'function' ? cv(j <= m ? j : 2 * m - j) : cv);
    rows.push(row);
    cav.push(cr);
  };
  // the cap: a dome, closed all round
  const cap = (v, band = 0) => {
    const s = clamp((v - 0.3) / 0.8, 0, 1);
    const k = (1 - s ** 2.3) ** (1 / 2.3);
    const w = 0.93 * k + band, b = 1.05 * k + band, ff = 0.97 * k + band;
    const half = [];
    for (let j = 0; j <= jb; j++) {
      const a = (j / jb) * (Math.PI / 2);
      half.push([w * Math.sin(a), -b * Math.cos(a) - 0.04]);
    }
    for (const a of [20, 40, 58, 75, 90]) half.push([w * Math.cos((a * Math.PI) / 180), ff * Math.sin((a * Math.PI) / 180) - 0.04 * Math.cos((a * Math.PI) / 180)]);
    return half;
  };
  const top = [0, 1.1, -0.04];
  rows.push(new Array(2 * m).fill(hf.at(top)));
  cav.push(new Array(2 * m).fill(0));
  for (const v of hi ? [1.07, 0.98, 0.84, 0.66, 0.5] : r === 2 ? [1.05, 0.88, 0.66, 0.5] : [1.02, 0.72, 0.5]) push(cap(v), v, 0.05);
  // the band over the brow
  push(cap(0.5, 0.035), 0.5, 0.3);
  push(cap(0.34, 0.035), 0.34, 0.05);
  // the wings: open at the face, where the cloth goes in behind the cheeks
  const vEnd = -1.9;
  const n = hi ? 26 : r === 2 ? 13 : 4;
  const ridge = r >= 2 ? (hi ? 0.016 : 0.022) : 0;
  for (let i = 0; i <= n; i++) {
    const v = mix(0.34, vEnd, i / n);
    const t = i / n;
    const d = i === 0 || i === n ? 0 : i % 2 ? ridge : -ridge;
    const w = mix(0.96, 1.86, t ** 0.85) + d, b = mix(1.09, 0.74, smooth(0, 1, t)) + d;
    const f = mix(-0.1, 0.2, smooth(0.45, 1, t)) + d;
    const xo = mix(0.75, 0.52, smooth(0.5, 0.9, t));
    const zin = -0.3;
    // behind the head the cloth is round; from there it runs out, a little hollow, to the thin edge of the wing
    const half = [];
    const hb = jb >> 1;
    const rb = Math.min(b * 0.98, w * 0.62);
    const ex = rb * Math.sin(Math.PI / 3), ez = -b * Math.cos(Math.PI / 3);
    for (let j = 0; j <= jb; j++) {
      if (j <= hb) {
        const a = (j / hb) * (Math.PI / 3);
        half.push([rb * Math.sin(a), -b * Math.cos(a)]);
      } else {
        const q = (j - hb) / (jb - hb);
        const bow = 0.07 * Math.sin(Math.PI * q) * smooth(0.1, 0.6, t);
        half.push([mix(ex, w, q) - bow * 0.5, mix(ez, f - 0.16, q) + bow]);
      }
    }
    half.push([(w + xo) / 2, f], [xo, f], [xo, zin], [xo / 2, zin], [0, zin]);
    push(half, v, (j) => (j > jb + 2 ? 0.9 : d < 0 ? 0.55 : 0.04));
  }
  rows.push(new Array(2 * m).fill(hf.at([0, vEnd, -0.3])));
  cav.push(new Array(2 * m).fill(0.6));
  // rows run down, columns from the back round +x to the front: the outside is (dP/dcol) x (dP/drow)
  grid(g, F, rows, { closed: true, cav });
  if (r >= 2 && o.uraeus !== false) {
    // the cobra on the brow
    const a = hf.at([0, 0.4, 1.0]), b = hf.at([0, 0.62, 1.02]), c = hf.at([0, 0.8, 0.94]);
    tube(g, F, [a, b, c], [[0, 0.05 * hf.hu, 0.04 * hf.hu], [1, 0.085 * hf.hu, 0.05 * hf.hu], [2, 0.05 * hf.hu, 0.04 * hf.hu]], { seg: 5, ref: hf.dir([0, 0, 1]), startCap: 'pole', endCap: true });
  }
  return top;
}

/** A striped strap lying along `pts` on a surface with normals `outs`: a lappet of the headcloth. */
function strap(g, F, pts, outs, w, th, stripes) {
  const rows = [], cav = [];
  const n = pts.length;
  for (let i = 0; i < n; i++) {
    const T = norm(add(mul(pts[Math.min(n - 1, i + 1)], 1), mul(pts[Math.max(0, i - 1)], -1)), [0, -1, 0]);
    const O = norm(madd(outs[i], T, -(outs[i][0] * T[0] + outs[i][1] * T[1] + outs[i][2] * T[2])), [0, 0, 1]);
    const B = cross(T, O);
    const d = stripes ? (i % 2 ? 0.12 : -0.12) * th : 0;
    const ww = (w / 2) * (i === n - 1 ? 0.92 : 1);
    rows.push([madd(madd(pts[i], B, -ww), O, -th * 0.6), madd(madd(pts[i], B, -ww * 0.86), O, th + d), madd(madd(pts[i], B, ww * 0.86), O, th + d), madd(madd(pts[i], B, ww), O, -th * 0.6)]);
    const cv = stripes && i % 2 === 0 ? 0.5 : 0.05;
    cav.push([0.7, cv, cv, 0.7]);
  }
  // the end of the strap
  const last = rows[n - 1];
  rows.push(last.map((p, j) => madd(p, outs[n - 1], j === 1 || j === 2 ? -th * 1.4 : 0)));
  cav.push([0.7, 0.7, 0.7, 0.7]);
  grid(g, F, rows, { closed: false, flip: false, cav });
}

/**
 * A sphinx lying on the origin, facing +z. `l`: the length from the rump to the tips of the forepaws (metres).
 * `style`: `'egypt'` (the default: a pharaoh, a stylised smooth body) or `'empire'` (a woman's face, a leaner
 * modelled body: the Egyptian Bridge). `crown`: `true` | `'double'` (the double crown), `'tiara'` (the gilded
 * head-dress of the Empire sphinxes), `false`. `beard`: `true`, `'broken'`, `false`. `dress`: the material of
 * headcloth and crown (else the current one). `tail`: +1 | -1, the haunch it lies round. `detail`, `face`,
 * `seed`, `finish` as for the big cat. Returns `{ crown, head, top, chest, u }`: the top of the head-dress (for a
 * lamp), the centre of the head, the top of the cap, the front of the chest.
 * @param {import('../geo.js').Geo} g
 * @param {Object} [o]
 */
export function sphinx(g, o = {}) {
  const l = o.l || 5;
  const u = l / 1.87;
  const empire = o.style === 'empire';
  const S = skeleton(u, { pose: 'lie', girth: empire ? 1.0 : 1.18, tail: o.tail, neck: NECK, headAt: HEAD, headU: 0.14 });
  const hu = HU * u;
  const headC = S.headC;
  const crownKind = o.crown === true ? 'double' : o.crown || (empire ? 'tiara' : null);
  const crownH = crownKind === 'double' ? 1.95 : crownKind === 'tiara' ? 1.3 : 0;
  const out = { u, S, head: headC, top: [0, headC[1] + hu * 1.1, headC[2]], crown: [0, headC[1] + hu * (1.08 + crownH), headC[2] - hu * 0.04], chest: S.trunk.at(7.6, Math.PI) };
  const r = resOf(g, o.detail || 'medium');
  if (r < 0) {
    farBody(g, S, { maned: false, head: false });
    const dress = o.dress;
    if (dress) g.push().mat(dress);
    g.box({ w: hu * 2.6, h: hu * 2.9, d: hu * 1.7, y: headC[1] - hu * 1.8, z: headC[2] - hu * 0.1 });
    if (crownH) g.box({ w: hu * 1.1, h: hu * crownH, d: hu * 1.1, y: headC[1] + hu * 1.05, z: headC[2] });
    if (dress) g.pop();
    return out;
  }
  const R = resTable(g, r);
  const F = new Finish(g, u * 1.4, o.finish !== false);
  drawBody(g, F, S, R, { lean: empire ? 0.7 : 0.25, brawn: empire ? 1.05 : 1.3, pawF: { size: empire ? 1 : 1.2 }, pawH: { size: empire ? 1 : 1.15 } });
  // the head
  const fakeS = { H: hu / 0.063, headC, Rh: mm(rotY(0), rotX(0)), child: false, fem: empire };
  const fp = faceParams({ face: o.face || (empire ? { type: 'classical' } : { type: 'classical', lips: 1.25, noseW: 1.15, eyeW: 1.12, brow: 0.7, cheeks: 0.3 }) }, fakeS);
  let hf;
  if (R.r >= 2) hf = carvedHead(g, F, fakeS, { r: R.r }, { face: fp, covered: true, ears: true });
  else {
    blob(g, F, headC, [hu * 0.74, hu, hu * 0.88], { seg: R.r >= 1 ? 8 : 6, rings: R.r >= 1 ? 6 : 4 });
    hf = { hu, at: (p) => add(headC, mul(p, hu)), dir: (v) => v };
  }
  const dress = o.dress;
  if (dress) g.push().mat(dress);
  const Fd = dress ? new Finish(g, u * 1.4, false) : F;
  nemes(g, Fd, hf, R.r, o);
  if (R.r >= 1) {
    // the lappets on the chest
    for (const s of [-1, 1]) {
      const pts = [], outs = [];
      const k = R.r >= 3 ? 14 : R.r === 2 ? 8 : 4;
      for (let i = 0; i <= k; i++) {
        const st = mix(9.4, 7.15, i / k);
        const fr = S.trunk.frame(st);
        const phi = Math.PI - s * Math.asin(Math.min(0.92, (0.8 * hu) / fr.w));
        pts.push(S.trunk.at(st, phi, 0.012 * u));
        outs.push(S.trunk.normal(st, phi));
      }
      strap(g, Fd, pts, outs, 0.6 * hu, 0.07 * hu, R.r >= 2);
    }
    // the queue down the back
    const q = [];
    for (const st of [9.7, 9.2, 8.7, 8.25]) q.push(S.trunk.at(st, 0, 0.02 * u));
    tube(g, Fd, q, [[0, 0.2 * hu, 0.16 * hu], [1, 0.17 * hu, 0.15 * hu], [2, 0.14 * hu, 0.13 * hu], [3, 0.11 * hu, 0.1 * hu]], { seg: R.r >= 2 ? 7 : 5, ref: [0, 0, -1], endCap: true, cav: (uu) => (Math.round(uu * 4) % 2 ? 0.4 : 0.05) });
  }
  // the crown
  const top = add(headC, [0, hu * 1.02, -hu * 0.04]);
  const seg = R.r >= 3 ? 20 : R.r === 2 ? 12 : 8;
  if (crownKind === 'double') {
    // the red crown, flaring, and the white crown rising out of it to its knob
    const p = [[0.6, 0, 0.3], [0.66, 0.45, 0.05], [0.8, 0.92, 0.05], [0.8, 0.98, 0.05], [0.56, 1.0, 0.5], [0.5, 1.02, 0.5], [0.47, 1.4, 0.05], [0.36, 1.68, 0.05], [0.24, 1.8, 0.15], [0.27, 1.88, 0.05], [0.16, 1.95, 0.05], [0.001, 1.96, 0]];
    turned(g, Fd, top, [0, 1, -0.04], p.map(([rr, h, cv]) => [rr * hu, h * hu, cv]), seg);
  } else if (crownKind === 'tiara') {
    const p = [[0.56, 0, 0.3], [0.6, 0.2, 0.05], [0.5, 0.27, 0.4], [0.4, 0.34, 0.2], [0.36, 0.7, 0.05], [0.52, 0.84, 0.05], [0.5, 0.92, 0.05], [0.3, 0.97, 0.4], [0.16, 1.18, 0.05], [0.2, 1.24, 0.05], [0.001, 1.3, 0]];
    turned(g, Fd, top, [0, 1, 0], p.map(([rr, h, cv]) => [rr * hu, h * hu, cv]), seg);
  }
  if (dress) g.pop();
  // the beard: its plaited length, or the stump left of it
  if (o.beard && R.r >= 1) {
    const b0 = add(headC, [0, -hu * 1.0, hu * 0.56]);
    const long = o.beard !== 'broken';
    const X = [1, 0, 0], Y = norm([0, -1, long ? 0.12 : 0.05]), Z = cross(X, Y);
    const hl = long ? 0.55 * hu : 0.13 * hu;
    cuboid(g, F, madd(b0, Y, hl), X, Y, Z, 0.15 * hu, hl, 0.12 * hu, 0.15);
  }
  out.F = F;
  out.R = R;
  return out;
}
