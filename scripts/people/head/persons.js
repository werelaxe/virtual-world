/**
 * Fourteen people as bends of one head (head/master.js: the project's own anatomical net). Every word is a share or a few millimetres; nothing
 * here follows a living person. `sex` 0 man, 1 woman; `age` y young, m middle, o old, c child; `kin` the look of the face: e European, c Caucasus and
 * the south, a Central Asia and the east.
 */
export const PERSONS = [
  // women
  { id: 'nina', sex: 1, age: 'y', kin: 'e', size: [0.95, 0.96, 0.95], nose: 0.84, noseLen: 0.92, noseOut: -3, tip: 2.5, jaw: 0.92, neck: 0.8, eye: 1.1, open: 1.12, lips: 1.2, lipH: 1.3, brow: 3, cheek: 1.5, bone: 1, chinOut: -1, mouth: 0.95, smile: 0.8 },
  { id: 'vera', sex: 1, age: 'y', kin: 'e', size: [0.92, 0.98, 0.95], nose: 0.8, noseLen: 1.0, noseOut: -1, hump: 0.6, jaw: 0.87, neck: 0.78, eye: 1.06, open: 1.08, tilt: 3, lips: 0.6, lipH: 1.1, brow: 3, cheek: -2, bone: 2.5, chinLen: 1.04, mouth: 0.97, smile: 0.5 },
  { id: 'olga', sex: 1, age: 'm', kin: 'e', size: [0.97, 0.96, 0.96], nose: 0.92, noseLen: 0.97, noseOut: -1.5, tip: 1, jaw: 0.96, neck: 0.84, eye: 1.02, open: 1.02, lips: 0.4, lipH: 1, brow: 2.4, cheek: 4, bone: 1.5, jowl: 1.5, under: 2, bag: 0.6, mouth: 0.98, smile: -0.4 },
  { id: 'aigul', sex: 1, age: 'y', kin: 'a', size: [0.98, 0.955, 0.94], nose: 0.95, noseLen: 0.88, noseOut: -5.5, bridge: -3, tip: 1.5, jaw: 0.95, neck: 0.8, eye: 1.04, open: 0.96, tilt: 5, lid: 2.4, lips: 1.1, lipH: 1.2, brow: 3, cheek: 3, bone: 5, mouth: 0.95, smile: 0.6 },
  { id: 'lamara', sex: 1, age: 'm', kin: 'c', size: [0.95, 0.975, 0.97], nose: 0.95, noseLen: 1.06, noseOut: 2, hump: 2.6, tip: -1.5, jaw: 0.9, neck: 0.8, eye: 1.1, open: 1.08, lips: 1, lipH: 1.25, brow: 1.2, cheek: 1, bone: 1.5, bag: 0.8, mouth: 1.02 },
  { id: 'baba', sex: 1, age: 'o', kin: 'e', size: [0.95, 0.95, 0.96], nose: 1.02, noseLen: 1.05, noseOut: 0, tip: -2, jaw: 0.95, neck: 0.82, eye: 0.96, open: 0.84, tilt: -4, lid: 2, lips: -0.9, lipH: 0.62, brow: 1.4, cheek: -1, bone: 2, jowl: 4.5, under: 3, bag: 1.8, fold: 1.8, mouth: 0.95, smile: -1.2, ear: 1.1 },
  // men
  { id: 'ilya', sex: 0, age: 'y', kin: 'e', size: [0.98, 1, 0.99], nose: 0.95, noseLen: 0.98, noseOut: -1, jaw: 0.94, neck: 0.93, eye: 1.03, open: 1.02, lips: 0.2, lipH: 1.05, brow: 0.6, cheek: -1, bone: 1, mouth: 1 },
  { id: 'anton', sex: 0, age: 'm', kin: 'e', size: [1.02, 1.01, 1.01], nose: 1.05, noseLen: 1.02, noseOut: 0.5, hump: 0.8, jaw: 1.06, neck: 1.06, eye: 0.98, open: 0.92, lips: -0.4, lipH: 0.85, brow: -1.2, cheek: 0.5, bone: 1.5, chinOut: 2, bag: 0.8, fold: 0.8, mouth: 1.04 },
  { id: 'pavel', sex: 0, age: 'm', kin: 'e', size: [1.04, 1, 1.03], nose: 1.14, noseLen: 0.96, noseOut: -0.5, tip: 1.5, jaw: 1.13, neck: 1.16, eye: 0.95, open: 0.88, lips: 0.2, lipH: 0.95, brow: -0.4, cheek: 7, bone: 1, jowl: 4, under: 6, bag: 1.2, mouth: 1.02, ear: 1.04 },
  { id: 'ruslan', sex: 0, age: 'm', kin: 'c', size: [1, 1.01, 1.02], nose: 1.08, noseLen: 1.08, noseOut: 4, hump: 3.4, tip: -2, jaw: 1.02, neck: 1.05, eye: 1.05, open: 0.98, lips: 0.6, lipH: 1.1, brow: -1.8, cheek: 0, bone: 1.5, chinOut: 1, mouth: 1.04 },
  { id: 'timur', sex: 0, age: 'y', kin: 'a', size: [1.03, 0.98, 0.97], nose: 1.08, noseLen: 0.92, noseOut: -4, bridge: -3, jaw: 1.02, neck: 0.97, eye: 0.98, open: 0.85, tilt: 5, lid: 2.6, lips: 0.6, lipH: 1.05, brow: 0.6, cheek: 2, bone: 5.5, mouth: 1 },
  { id: 'ded', sex: 0, age: 'o', kin: 'e', size: [1, 0.99, 1.02], nose: 1.14, noseLen: 1.1, noseOut: 2.5, hump: 1.2, tip: -3, jaw: 0.98, neck: 0.95, eye: 0.94, open: 0.8, tilt: -4, lid: 2.4, lips: -1.4, lipH: 0.55, brow: -1.4, cheek: -4.5, bone: 2.5, jowl: 4, under: 2.5, bag: 2.2, fold: 2.2, mouth: 1, smile: -1.4, ear: 1.18 },
  // children
  { id: 'masha', sex: 1, age: 'c', kin: 'e', size: [0.98, 1, 0.98], child: 1, nose: 0.84, noseLen: 0.86, noseOut: -8, bridge: -2.5, tip: 3.5, jaw: 0.96, neck: 0.72, eye: 1.18, open: 1.12, lips: 0.8, lipH: 1.1, brow: 5, cheek: 8, bone: 0, chinOut: -1, mouth: 0.88, smile: 0.6 },
  { id: 'kolya', sex: 0, age: 'c', kin: 'e', size: [1, 0.99, 0.99], child: 0.8, nose: 0.9, noseLen: 0.88, noseOut: -6.5, bridge: -2, tip: 3, jaw: 0.99, neck: 0.77, eye: 1.13, open: 1.06, lips: 0.5, lipH: 1, brow: 4, cheek: 6.5, bone: 0.5, mouth: 0.92, ear: 1.05 },
];

const gauss = (d2) => Math.exp(-d2);
const ramp = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };

/** Bend the corners of a master net to a person: `at(name)` works on its own array. */
export function bend(M, o) {
  const P = M.pos, name = M.name;
  const C = [31.5, -0.4, 66.4];
  const D = { nose: 1, noseLen: 1, noseOut: 0, hump: 0, bridge: 0, tip: 0, jaw: 1, neck: 1, eye: 1, open: 1, tilt: 0, lid: 0, lips: 0, lipH: 1, brow: 0, cheek: 0, bone: 0, chinOut: 0, chinLen: 1, jowl: 0, under: 0, bag: 0, fold: 0, mouth: 1, smile: 0, child: 0, ...o };
  for (let i = 0; i < name.length; i++) {
    const n = name[i], q = i * 3, sx = P[q] < 0 ? -1 : 1;
    let x = Math.abs(P[q]), y = P[q + 1], z = P[q + 2];
    const e = /^e(\d)\.(\d+)/.exec(n), m = /^m(\d)\.(\d+)/.exec(n), g = /^g(\d+)\./.exec(n), c = /^c(\d)\./.exec(n);
    const nose = /^(n[1-7]|k|w|o\.|p\.|sill)/.test(n);
    if (e) {
      const r = +e[1], k = +e[2], w = [1, 1, 1, 1, 0.75, 0.3][r], top = k > 0 && k < 8;
      const u = Math.sin(((k % 8) / 8) * Math.PI);
      let dx = x - C[0], dy = y - C[1];
      const s = 1 + (D.eye - 1) * w; dx *= s; dy *= s;
      if (r < 4 && top) dy *= D.open; else if (r < 3) dy *= 1 + (D.open - 1) * 0.5;
      const a = (D.tilt * Math.PI / 180) * w, ca = Math.cos(a), sa = Math.sin(a);
      x = C[0] + dx * ca - dy * sa; y = C[1] + dx * sa + dy * ca;
      if (r === 4 && top) { y -= D.lid * u; z += D.lid * 0.55 * u; }
      if (r === 3 && top) z += D.lid * 0.4 * u;
      if ((r === 4 || r === 3) && !top && k > 8) z += D.bag * u * (r === 4 ? 1 : 0.4);
      if (r === 5 && top) { y += D.brow * 0.5 * u; z -= D.brow * 0.7 * u; }
    }
    if (nose || /^m5\.[0-3]/.test(n)) { const w = nose ? 1 : 0.5; x *= 1 + (D.nose - 1) * w; }
    if (nose) {
      const y0 = y; y *= D.noseLen;
      const t = ramp(2, -34, y0), tipW = /^(n[5-7]|o\.|p\.|w2|sill)/.test(n) ? 1 : /^(n4|w1)/.test(n) ? 0.4 : 0;
      z += D.noseOut * t * (/^k/.test(n) ? 0.2 : 1) + D.hump * gauss(((y0 + 18) / 10) ** 2) * (/^n\d\.0/.test(n) ? 1 : 0.7) + D.bridge * gauss(((y0 + 6) / 11) ** 2);
      y += D.tip * tipW; z -= Math.abs(D.tip) * 0.25 * tipW;
    }
    if (m) {
      const r = +m[1], k = +m[2], w = r < 5 ? 1 : 0.4, u = Math.cos((Math.min(k, 10 - k) / 5) * Math.PI / 2);
      x *= 1 + (D.mouth - 1) * w;
      if (r === 2 || r === 3) { const mid = -71.6, f = r === 3 ? 1 : 0.6; y = mid + (y - mid) * (1 + (D.lipH - 1) * f); }
      if (r === 2) z += D.lips * (0.4 + 0.6 * u);
      if (r < 5) y += D.smile * (1 - u) * 1.4;
      if (r === 5 && k > 1 && k < 5) z -= D.fold * 0.7;
      if (D.lips < -0.5 && r < 4) z += D.lips * 0.6;
    }
    if (/^k[123]$|^m5\.[34]/.test(n.replace('~', ''))) z -= D.fold * 0.5;
    if (!c && !e && !nose) {
      x *= 1 + (D.jaw - 1) * ramp(-30, -95, y);
      const b = gauss(((x - 57) / 19) ** 2 + ((y + 25) / 17) ** 2 + ((z - 54) / 30) ** 2); x += D.bone * b * 0.8; z += D.bone * b * 0.5;
      const f = gauss(((x - 46) / 20) ** 2 + ((y + 58) / 24) ** 2 + ((z - 58) / 32) ** 2); x += D.cheek * f * 0.75; z += D.cheek * f * 0.55;
      const j = gauss(((x - 38) / 18) ** 2 + ((y + 93) / 17) ** 2 + ((z - 52) / 30) ** 2); x += D.jowl * j * 0.5; y -= D.jowl * j * 0.8; z += D.jowl * j * 0.3;
      const h = gauss((x / 26) ** 2 + ((y + 104) / 17) ** 2) * ramp(40, 78, z); z += D.chinOut * h;
      if (y < -76) y = -76 + (y + 76) * D.chinLen;
      const b2 = gauss(((x - 26) / 28) ** 2 + ((y - 24) / 14) ** 2) * ramp(50, 80, z); z -= D.brow * b2;
    }
    // the soft floor of the mouth
    if ((g && +g[1] >= 7 && y < -98) || (c && +c[1] === 1)) { const u = gauss((x / 30) ** 2) * ramp(80, 40, z) * ramp(10, 36, z); y -= D.under * u; z += D.under * u * 0.4; }
    if (c || (g && y < -30 && z < 60)) { const r = c ? (+c[1] < 4 ? [0.6, 0.72, 0.95, 1][+c[1]] : +c[1] === 4 ? 0.75 : 0.4) : 0.55 * ramp(-30, -105, y) * ramp(62, 8, z), w = 1 + (D.neck - 1) * r; x *= w; if (c) z = -16 + (z + 16) * (1 + (w - 1) * 0.8); }
    if (D.child) { if (y < 0) { const k = 1 - 0.15 * D.child; y *= k; z = 20 + (z - 20) * (1 - 0.05 * D.child * ramp(-20, -90, y)); } else y *= 1 + 0.05 * D.child; if (y > 14 && z > 40) z += 3 * D.child * gauss(((y - 45) / 26) ** 2); }
    P[q] = sx * x; P[q + 1] = y; P[q + 2] = z;
  }
  return D;
}
