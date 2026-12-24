/**
 * The master head: one control net of a grown head, every corner placed by anatomy and named, so that a portrait can take hold of it.
 *
 * Frame: millimetres, x to the figure's left, y up from the line of the eyes, z forward from the ear hole. Half of the net is written down, the other half is
 * its mirror (names with `~`). Loops: `e<ring>.<0..15>` round the eye (0 inner corner, 4 top, 8 outer corner, 12 bottom; ring 1 and 2 the
 * two edges of the lid, 3 the lid, 4 its fold, 5 the rim of the socket), `m<ring>.<0..10>` round the mouth (0 top middle, 5 corner, 10 bottom middle; ring 1
 * where the lips meet, 2 their roll, 3 the edge of the red, 5 the fold from nose to mouth), `n<row>.<col>` the nose, `k0..k3` the crease
 * round its wing, `w1 w2` the wing, `g<ring>.<line>` everything round it: rings 6 to 9 over cheek and chin, 10 to 16 to the back of the skull.
 */
import { edgeKey, orient, fair } from './net.js';

/** Rows of numbers. */
const N = (s) => s.trim().split(/\s*;\s*|\n/).map((l) => l.trim()).filter(Boolean).map((l) => l.split(/[\s,]+/).map(Number));

/** A closed ring of 16 from its 8 even corners. */
const ring8 = (s) => { const p = N(s), out = []; for (let i = 0; i < 8; i++) { const a = p[(i + 7) % 8], b = p[i], c = p[(i + 1) % 8], d = p[(i + 2) % 8]; out.push(b, b.map((v, k) => (9 * (v + c[k]) - a[k] - d[k]) / 16)); } return out; };

/** The eye: ball and lids. */
export const BALL = { c: [31.5, -0.4, 66.4], r: 13 };
const EYE = [
  ring8('19 -1.2 72.5; 23 2.2 73.5; 31 3.6 74.5; 39 2 72; 43.5 -0.9 66.5; 39 -3 71.5; 31 -4 73.5; 23 -3 72.8'),
  N('16.8 -1.6 74; 19 0.8 75.2; 22.4 3.4 76.9; 26.5 5.1 78.3; 31 5.7 78.8; 35.5 5.1 77.7; 39.7 3.3 75; 43.2 1.1 71.6; 45.6 -1 68.2; 43 -2.8 70.6; 39.5 -4.2 73.9; 35.5 -5.1 76.4; 31 -5.5 77.5; 26.5 -5.1 77.1; 22.5 -4.1 75.9; 19.3 -3 74.8'),
  N('15.6 -1.7 75.2; 18.3 1.6 76.8; 21.9 4.3 78.5; 26.3 6.1 80; 31 6.8 80.5; 35.8 6.2 79.4; 40.4 4.4 76.6; 44.2 1.9 73; 47.1 -1 69; 43.6 -3.6 71.9; 39.8 -5 75.3; 35.6 -6 77.9; 31 -6.4 79; 26.3 -5.9 78.6; 22 -4.8 77.4; 18.5 -3.6 76.2'),
  ring8('14 -1.6 76.5; 19.8 7 78.3; 30.8 10.4 79.2; 42.2 7.8 75; 49.3 -1 67; 42 -8.2 74.2; 31 -10 78.4; 20.2 -7.4 77.8'),
  ring8('12.4 -1 78.3; 17.4 8.8 78; 30.6 13.6 75; 45 11 69.4; 52 -1 63.2; 45 -12.5 70.6; 31 -15 75.8; 18 -11.6 77.8'),
  N('11.3 -5.5 82; 11.8 3.5 84; 15 11.5 88; 23 16.5 89.5; 32 19 86.5; 41.5 19 80; 50 15.5 71; 55.5 8 61; 56.8 -1.5 57; 54 -13 63; 48 -21.5 70.5; 40 -25.5 76; 32 -26.5 79; 25 -26.5 81.5; 18.8 -25 83.5; 14 -15.5 83'),
];

/** The mouth, 0 top middle to 10 bottom middle. */
const MOUTH = [
  N('0 -71.2 86; 5 -71 85.5; 11 -71 83.5; 16.5 -71.4 80; 20.5 -71.8 77; 23.4 -72.1 75.4; 20.5 -72.3 76.8; 16.5 -71.9 79.8; 11 -71.5 83.3; 5 -71.5 85.3; 0 -71.8 85.8'),
  N('0 -71.4 97; 5 -70.6 96.4; 12 -70.6 92.8; 18 -71.3 87.6; 22.6 -72 83.2; 25 -72.4 81.2; 22.4 -72.7 83; 17.8 -72.1 87.4; 11.8 -71.4 92.2; 5 -71.5 95.6; 0 -72.2 96.2'),
  N('0 -68.6 100.3; 5 -67.6 99.7; 12 -68 95.9; 18.6 -69.8 90; 23.4 -71.6 84.6; 26 -72.6 81.7; 23 -74 84.3; 17.9 -75.4 89.6; 11.8 -76 94.4; 5.6 -76.3 97.2; 0 -76.6 97.8'),
  N('0 -62.8 99.6; 5 -61.4 99.7; 12.2 -63.8 95.8; 19.6 -67.2 89.6; 25 -70.8 84.2; 27.8 -72.9 81; 24.4 -76.2 83.2; 18.4 -80 87.6; 11.8 -82.2 91.4; 5.6 -83 93.4; 0 -83 93.8'),
  N('0 -57.6 97.3; 4.8 -57.2 98.1; 12.6 -58.8 95.3; 21 -61.6 89.9; 27.4 -66.8 83.8; 31 -73 81.2; 27.4 -79.6 81; 20.2 -84.4 84.6; 12.6 -87 87.2; 6 -87.8 88.4; 0 -88 88.6'),
  N('0 -53 96.6; 5.4 -53.4 96.6; 12.4 -54.4 93.6; 22.5 -53.5 88.6; 29.8 -62.6 84.2; 34.4 -73 79.7; 32 -83.4 76; 25.4 -90 80.2; 17 -92 84.8; 8.5 -92 87.6; 0 -92 88.4'),
];

/** The nose by rows: middle, edge of its back, side. The tip stands 0.56 of the length of the nose before the crease behind the wing (0.55 to 0.60 on people). */
const NOSE = [N('0 6 90.6; 5 6.5 90; 9 8.5 89'), N('0 -4 92.2; 4.8 -3.8 90.2; 8.4 -2 87'), N('0 -13 97.2; 4.9 -13 95.2; 9 -12 89.4'), N('0 -23 102.4; 4.9 -23 100.4; 9.8 -22 92.8'), N('0 -31 106.8; 5.2 -31 104.8; 10.2 -30.6 96'), N('0 -39.6 111.6; 7 -39.2 108.6; 11 -37.6 99.6'), N('0 -47 108.6; 5.4 -46.6 106.4; 10 -45.2 101.4')];
const NOSTRIL = { rim: ['n6.1', 'n6.2', 'w2', 'k3', 'sill', 'n7.1'], o: N('5.8 -46.4 104.6; 10 -46.3 101; 13.8 -47 96.4; 13.6 -48.6 92.6; 9.4 -49.6 94.6; 5.4 -48.8 100'), p: N('6 -38 102; 9 -37.4 99.4; 11.6 -37.6 96; 11.4 -39 93; 8.6 -40 94; 5.8 -39.6 98') };
const REST = { k0: [14.8, -32.4, 92.6], k1: [18.8, -34.8, 88.2], k2: [21.2, -41.4, 86.4], k3: [18.2, -49.4, 89], w1: [19.4, -40.8, 97.2], w2: [16.8, -47.6, 96.4], sill: [9.6, -51.2, 93.2], 'n7.0': [0, -50.4, 101], 'n7.1': [3.9, -49.8, 100.2] };

// the hole is narrower than the wing and runs deep, or it would not be dark
{ const c = [0, 1, 2].map((k) => NOSTRIL.o.reduce((a, p) => a + p[k] / 6, 0)); c[0] -= 0.8; NOSTRIL.o = NOSTRIL.o.map((p) => p.map((v, k) => c[k] + (v - c[k]) * 0.74)); const d = [0, 1, 2].map((k) => NOSTRIL.p.reduce((a, p) => a + p[k] / 6, 0)); NOSTRIL.p = NOSTRIL.p.map((p) => p.map((v, k) => d[k] + (v - d[k]) * 0.75 + [-0.6, -0.5, 0][k])); }

/** Cheek and chin: rings 5 to 9 of every line (ring 5 of lines 3 to 10 is the outer ring of the mouth). */
const CHEEK = {
  r1: N('25 -34 84.6; 33 -33.5 81.8; 42 -32 77.4; 51.4 -28 68; 59.5 -21 53.5'), r2: N('26.4 -43 86; 34.6 -42.5 81.8; 44 -41 74.4; 54 -37 61.4; 62 -31 45'),
  3: N('32.5 -52 83; 43.4 -50 73; 54 -46.5 57.5; 62 -41.5 38.5'), 4: N('37.6 -61 76.8; 47 -58.4 65.4; 55.4 -55 49; 60.6 -51.6 31'), 5: N('41 -72.4 69; 48.6 -70 56.4; 54.6 -67.4 40.6; 57.8 -64 24'),
  6: N('38.4 -85.4 66.4; 44.4 -85 53; 49.4 -83.4 37.4; 53 -79.4 20'), 7: N('30 -98 76.6; 34.6 -105 63.5; 39 -105 45; 44 -99 25'), 8: N('19.6 -101.4 86.4; 22.6 -113 73.5; 25.6 -115 54; 29 -112.6 34'), 9: N('9.6 -103 91.8; 11.6 -116.6 80.5; 12.8 -119.4 60; 14.5 -119 40'), 10: N('0 -103.4 93.4; 0 -117.6 82; 0 -120.4 62; 0 -120.4 42'),
};
export const LINES = ['10', '9', '8', '7', '6', '5', '4', '3', 'r2', 'r1', 'e9', 'e8', 'e7', 'e6', 'e5', 'e4', 'e3', 'e2', 'n2', 'n1', 'n0'];
/** Skull: rings 10, 11, 12 from line 6 round to the middle of the forehead; the rest goes on over an egg. */
const SKULL = {
  10: N('55.4 -68 4; 60.4 -56 10; 64.4 -45 14; 67.2 -35 17; 68.6 -25 22; 69 -15 29; 66.6 -8 38; 63.6 -1 43.5; 60.6 12 51; 54.6 23 65; 43.6 26 80.4; 33 26 89; 23 23.8 93.4; 15.5 20.4 95.4; 10 17.4 96.2; 5.5 16.2 96.6; 0 16 96.6'),
  11: N('56.4 -59 -10; 62.4 -47 -4; 66.4 -37 -1; 69 -28 2; 70.6 -18 6; 71.6 -8 12; 71.2 -1 19; 69.8 7 25; 67.4 20 33.5; 60.6 36 53; 48.6 41 74.6; 36.4 42 85.4; 25.4 42 91.2; 16.6 41 93.8; 10.6 40 94.8; 5.6 39.5 95.2; 0 39.4 95.4'),
  12: N('57.4 -50 -24; 64 -38 -18; 68 -28 -17; 70.6 -18 -15; 72.6 -8 -12; 73.6 2 -8; 73.8 10 -2; 73 20 4; 71 36 11.5; 62 56 34; 49.6 65 59; 38 67 73; 27 68 81; 18 68.4 85; 11.6 68.4 86.8; 6 68.4 87.6; 0 68.4 87.8'),
};
const UNDER = { 10: [48.6, -86, 7], 11: [52.4, -71, -9], 12: [54.4, -58, -26], 13: [49, -49, -47] };
const NAPE = N('35 -44 -64; 18 -41 -74; 0 -40 -77');
/** The neck: five rows of eleven from the throat round to the nape. */
export const NECK = [
  N('0 -135 44; 13.5 -135 44; 27 -131 39; 39 -124 28; 49.6 -116 13; 55 -106 -7; 56 -96 -28; 49.6 -89 -50; 36 -86 -65; 18.4 -84 -73; 0 -83 -75'),
  N('0 -156 44; 14 -156 45; 29 -153 39.4; 42 -148 27; 52 -142 10; 57 -134 -11; 57.4 -126 -33; 51 -119 -55; 37 -115 -70; 19 -113 -77.6; 0 -112 -79.6'),
  N('0 -180 44.6; 14.4 -181 49; 31 -179 41.5; 45.6 -175 28; 57 -171 9; 64 -164 -13; 65 -157 -38; 57 -151 -61; 40 -147 -77; 20.6 -145 -85; 0 -144 -87'),
  N('0 -202 46; 13 -206 57; 33 -204 51; 53 -201 38; 72 -196 15; 85 -189 -11; 83 -182 -41; 68 -176 -68; 46 -172 -87; 23 -170 -95; 0 -169 -97'),
  N('0 -240 57; 14 -241 65; 36 -241 60; 60 -239 45; 82 -236 18; 95 -231 -12; 94 -226 -46; 77 -221 -77; 52 -218 -98; 26 -216 -107; 0 -215 -109'),
];

export const EGG = { c: [0, 26, -12], ax: 77, up: 89, down: 76, front: 107, back: 89 };
const eggR = (d) => { const q = 2.0; return (Math.abs(d[0] / EGG.ax) ** q + Math.abs(d[1] / (d[1] > 0 ? EGG.up : EGG.down)) ** q + Math.abs(d[2] / (d[2] > 0 ? EGG.front : EGG.back)) ** q) ** (-1 / q); };

/** @returns {{ pos: Float64Array, faces: number[][], sharp: Map, name: string[], id: Object<string, number>, mirror: Int32Array, part: Object }} */
export function master() {
  const id = {}, name = [], P = [], faces = [], sharp = new Map();
  const v = (n, p) => { id[n] = name.length; name.push(n); P.push(p); if (Math.abs(p[0]) < 1e-9) id[`${n}~`] = id[n]; else { id[`${n}~`] = name.length; name.push(`${n}~`); P.push([-p[0], p[1], p[2]]); } };
  const alias = (a, b) => { id[a] = id[b]; id[`${a}~`] = id[`${b}~`]; };
  const q = (...n) => { faces.push(n.map((s) => { if (!(s in id)) throw new Error(`no corner ${s}`); return id[s]; })); const m = n.map((s) => id[`${s}~`]); if (m.some((x, i) => x !== faces[faces.length - 1][i])) faces.push(m); };
  const crease = (s, ...n) => { for (let i = 0; i + 1 < n.length; i++) { sharp.set(edgeKey(id[n[i]], id[n[i + 1]]), s); sharp.set(edgeKey(id[`${n[i]}~`], id[`${n[i + 1]}~`]), s); } };
  EYE.forEach((r, k) => r.forEach((p, i) => v(`e${k}.${i}`, p)));
  MOUTH.forEach((r, k) => r.forEach((p, i) => v(`m${k}.${i}`, p)));
  NOSE.forEach((r, k) => r.forEach((p, i) => v(`n${k}.${i}`, p)));
  for (const [n, p] of Object.entries(REST)) v(n, p);
  NOSTRIL.o.forEach((p, i) => v(`o.${i}`, p)); NOSTRIL.p.forEach((p, i) => v(`p.${i}`, p));
  for (const l of Object.keys(CHEEK)) CHEEK[l].forEach((p, i) => v(`g${l[0] === 'r' ? 5 + i : 6 + i}.${l}`, p));
  for (let i = 3; i <= 10; i++) alias(`g5.${i}`, `m5.${i}`);
  for (let r = 5; r <= 9; r++) alias(`g${r}.e`, `e5.${18 - r}`);
  for (let i = 2; i <= 9; i++) alias(`g9.e${i}`, `e5.${i}`);
  for (let i = 0; i < 3; i++) alias(`g9.n${i}`, `n0.${i}`);
  for (const r of [10, 11, 12]) SKULL[r].forEach((p, i) => v(`g${r}.${LINES[4 + i]}`, p));
  for (const r of [10, 11, 12, 13]) v(`g${r}.7`, UNDER[r]);
  NAPE.forEach((p, i) => v(`g13.${8 + i}`, p));
  // over the egg to the back of the skull
  const back = (() => { const p = [0, 8, -99].map((x, c) => x - EGG.c[c]), l = Math.hypot(...p); return p.map((x) => x / l); })();
  for (const l of LINES) {
    const low = ['7', '8', '9', '10'].includes(l), r0 = low ? 13 : 12, a = P[id[`g${r0}.${l}`]].map((x, c) => x - EGG.c[c]), la = Math.hypot(...a), da = a.map((x) => x / la), w = Math.acos(Math.max(-1, Math.min(1, da.reduce((s, x, c) => s + x * back[c], 0))));
    for (let r = r0 + 1; r <= 17; r++) {
      const t = (r - r0) / (17.8 - r0), s = [Math.sin((1 - t) * w) / Math.sin(w), Math.sin(t * w) / Math.sin(w)], d = da.map((x, c) => x * s[0] + back[c] * s[1]), k = eggR(d) * (1 + (la / eggR(da) - 1) * (1 - t) ** 2);
      v(`g${r}.${l}`, d.map((x, c) => { const u = EGG.c[c] + x * k; return c === 0 && Math.abs(P[id[`g${r0}.${l}`]][0]) < 1e-9 ? 0 : u; }));
    }
  }
  NECK.forEach((row, r) => row.forEach((p, i) => v(`c${r + 1}.${i}`, p)));
  ['g9.10', 'g9.9', 'g9.8', 'g9.7', 'g10.7', 'g11.7', 'g12.7', 'g13.7', 'g13.8', 'g13.9', 'g13.10'].forEach((n, i) => alias(`c0.${i}`, n));

  // faces
  for (let k = 0; k < 5; k++) for (let i = 0; i < 16; i++) q(`e${k}.${i}`, `e${k}.${(i + 1) % 16}`, `e${k + 1}.${(i + 1) % 16}`, `e${k + 1}.${i}`);
  q('e0.0', 'e0.1', 'e0.15'); for (let i = 1; i < 7; i++) q(`e0.${i}`, `e0.${i + 1}`, `e0.${15 - i}`, `e0.${16 - i}`); q('e0.7', 'e0.8', 'e0.9');
  for (let k = 0; k < 5; k++) for (let i = 0; i < 10; i++) q(`m${k}.${i}`, `m${k}.${i + 1}`, `m${k + 1}.${i + 1}`, `m${k + 1}.${i}`);
  for (let i = 0; i < 4; i++) q(`m0.${i}`, `m0.${i + 1}`, `m0.${9 - i}`, `m0.${10 - i}`); q('m0.4', 'm0.5', 'm0.6');
  for (let r = 0; r < 6; r++) for (let c = 0; c < 2; c++) q(`n${r}.${c}`, `n${r}.${c + 1}`, `n${r + 1}.${c + 1}`, `n${r + 1}.${c}`);
  q('n0.2', 'e5.2', 'e5.1', 'n1.2'); q('n1.2', 'e5.1', 'e5.0', 'n2.2'); q('n2.2', 'e5.0', 'e5.15', 'n3.2'); q('n3.2', 'e5.15', 'k0', 'n4.2'); q('e5.15', 'e5.14', 'k1', 'k0');
  q('n4.2', 'k0', 'w1', 'n5.2'); q('k0', 'k1', 'k2', 'w1'); q('n5.2', 'w1', 'w2', 'n6.2'); q('w1', 'k2', 'k3', 'w2');
  q('n6.0', 'n6.1', 'n7.1', 'n7.0'); q('n7.0', 'n7.1', 'm5.1', 'm5.0'); q('n7.1', 'sill', 'm5.2', 'm5.1'); q('sill', 'k3', 'm5.3', 'm5.2');
  for (let i = 0; i < 6; i++) { const j = (i + 1) % 6; q(NOSTRIL.rim[i], NOSTRIL.rim[j], `o.${j}`, `o.${i}`); q(`o.${i}`, `o.${j}`, `p.${j}`, `p.${i}`); } q('p.0', 'p.1', 'p.2', 'p.3', 'p.4', 'p.5');
  q('e5.14', 'e5.13', 'g5.r1', 'k1'); q('k1', 'g5.r1', 'g5.r2', 'k2'); q('k2', 'g5.r2', 'm5.3', 'k3');
  const FL = ['10', '9', '8', '7', '6', '5', '4', '3', 'r2', 'r1', 'e'];
  for (let r = 5; r < 9; r++) for (let i = 0; i < 10; i++) q(`g${r}.${FL[i]}`, `g${r}.${FL[i + 1]}`, `g${r + 1}.${FL[i + 1]}`, `g${r + 1}.${FL[i]}`);
  for (let r = 9; r < 17; r++) for (let i = 0; i + 1 < LINES.length; i++) if (i > 2 || r > 12) q(`g${r}.${LINES[i]}`, `g${r}.${LINES[i + 1]}`, `g${r + 1}.${LINES[i + 1]}`, `g${r + 1}.${LINES[i]}`);
  faces.push([...LINES.map((l) => id[`g17.${l}`]), ...LINES.slice(1, -1).reverse().map((l) => id[`g17.${l}~`])]);
  for (let r = 0; r < NECK.length; r++) for (let i = 0; i < 10; i++) q(`c${r}.${i}`, `c${r}.${i + 1}`, `c${r + 1}.${i + 1}`, `c${r + 1}.${i}`);
  const B = NECK.length; faces.push([...Array.from({ length: 11 }, (_, i) => id[`c${B}.${i}`]), ...Array.from({ length: 9 }, (_, i) => id[`c${B}.${9 - i}~`])]);

  // creases: the two edges of a lid, its fold, where the lips meet, the round of the wing, the cut of the neck
  const loop = (k, a, b) => Array.from({ length: b - a + 1 }, (_, i) => `e${k}.${(a + i) % 16}`);
  crease(1.4, ...loop(1, 0, 8)); crease(1.1, ...loop(2, 0, 8)); crease(0.9, ...loop(1, 8, 16)); crease(0.35, ...loop(2, 8, 16)); crease(1, ...loop(4, 2, 7));
  crease(2, ...Array.from({ length: 11 }, (_, i) => `m1.${i}`)); crease(0.35, ...Array.from({ length: 11 }, (_, i) => `m3.${i}`));
  crease(1.2, 'k0', 'k1'); crease(2, 'k1', 'k2', 'k3'); crease(0.8, ...NOSTRIL.rim, NOSTRIL.rim[0]);
  crease(3, ...Array.from({ length: 11 }, (_, i) => `c${B}.${i}`));
  let net = orient({ pos: Float64Array.from(P.flat()), faces, sharp });
  if (net.open) throw new Error(`the net is open at ${net.open} edges`);
  const free = Float64Array.from(name, (n) => { const g = /^g(\d+)\.([^~]+)/.exec(n); if (g) return +g[1] > 14 ? 0 : +g[1] > 12 ? 0.25 : +g[1] > 10 ? 0.5 : +g[1] === 10 ? 0.3 : +g[1] > 5 ? 0.25 : 0.15; const c = /^c(\d)\./.exec(n); return c && +c[1] < NECK.length ? 0.5 : 0; });
  net = fair(net, free);
  name.forEach((n, i) => { if (Math.abs(P[i][0]) < 1e-9) net.pos[i * 3] = 0; });
  const mirror = Int32Array.from(name, (n) => id[n.endsWith('~') ? n.slice(0, -1) : `${n}~`]);
  return { ...net, name, id, mirror };
}

/** Drop the jaw by `deg` degrees about the joint in front of the ears (call before the fit: it changes the master itself). */
export function openJaw(M, deg, { corner = 0.5, at = [0, -8, 8] } = {}) {
  const LOW = { 10: 1, 9: 1, 8: 1, 7: 1, 6: 0.86, 5: 0.5, 4: 0.16 };
  M.name.forEach((n, i) => {
    let w = 0; const m = /^m(\d)\.(\d+)/.exec(n), g = /^g(\d+)\.(\d+)/.exec(n), c = /^c(\d)\.(\d+)/.exec(n);
    if (m) w = +m[2] > 5 ? 1 : +m[2] === 5 ? corner : +m[2] === 4 ? 0.12 : 0; else if (g) w = (LOW[g[2]] || 0) * (+g[1] < 9 ? 1 : +g[1] === 9 ? 0.75 : +g[1] === 10 ? 0.35 : 0); else if (c && +c[1] === 1) w = +c[2] < 4 ? 0.2 : 0;
    if (!w) return;
    const a = -deg * w * Math.PI / 180, y = M.pos[i * 3 + 1] - at[1], z = M.pos[i * 3 + 2] - at[2];
    M.pos[i * 3 + 1] = at[1] + y * Math.cos(a) + z * Math.sin(a); M.pos[i * 3 + 2] = at[2] + z * Math.cos(a) - y * Math.sin(a);
  });
  // lips with a thickness round an open mouth, and room behind them
  for (let i = 0; i <= 10; i++) for (const t of i % 10 ? ['', '~'] : ['']) {
    const a = M.id[`m0.${i}${t}`] * 3, b = M.id[`m1.${i}${t}`] * 3, up = i < 5 ? 1 : i > 5 ? -1 : 0, k = Math.min(1, deg / 12);
    M.pos[a + 1] = M.pos[b + 1] + up * 7 * k; M.pos[a + 2] = M.pos[b + 2] - 26 * k - 4; M.pos[a] = M.pos[b] * 0.95; M.pos[b + 2] -= 1.6 * k;
  }
  for (let i = 0; i < 10; i++) for (const t of ['', '~']) M.sharp.set(edgeKey(M.id[`m1.${i}${i % 10 ? t : ''}`], M.id[`m1.${i + 1}${(i + 1) % 10 ? t : ''}`]), 0.3);
}

/** Another kind of person before the fit: shares by which nose, jaw, neck and brow are drawn in or out. */
export function shape(M, { nose = 1, jaw = 1, neck = 1, brow = 0, lips = 0, chin = 0 } = {}) {
  const ramp = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
  M.name.forEach((n, i) => {
    const o = i * 3, P = M.pos, c = /^c(\d)/.exec(n);
    if (/^(n[1-7]|k|w|o|p|sill)/.test(n)) P[o] *= nose;
    else if (/^m5\.[1-3]/.test(n) || /^e5\.1[45]/.test(n)) P[o] *= (1 + nose) / 2;
    if (c && +c[1] > 0) { const w = 1 + (neck - 1) * (+c[1] < 4 ? 1 : +c[1] === 4 ? 0.7 : 0.35); P[o] *= w; P[o + 2] = -16 + (P[o + 2] + 16) * w; }
    if (/^g(9|1[0-3])\.(7|8|9|10)/.test(n)) { const w = 1 + (neck - 1) * 0.6; P[o] *= w; }
    const y = P[o + 1]; if (/^(g|m[45])/.test(n) && !c) P[o] *= 1 + (jaw - 1) * ramp(-30, -95, y);
    if (/^g1[01]\.(e[2-6]|n)/.test(n)) P[o + 2] -= brow * (n.startsWith('g10') ? 1 : 0.4);
    if (/^m2/.test(n)) P[o + 2] += lips;
    if (/^g[67]\.(8|9|10)/.test(n)) P[o + 2] -= chin;
  });
}

/**
 * The skin over the upper lip after the fit, before `rollLips`: where the strip beside the corners stands before the edge of the red it faces down, lies dark under a high sun and reads as a thin moustache (ЛС-63).
 * The edge of the red comes `mm` forward there and the strip is laid straight from it to the fold of the cheek.
 */
export function clearLip(M, pos, mm) {
  const w = [0, 0.4, 0.8, 1, 1, 0.6];
  for (let i = 1; i <= 5; i++) for (const t of ['', '~']) {
    const [d, e, f] = [3, 4, 5].map((r) => M.id[`m${r}.${i}${t}`] * 3); pos[d + 2] += mm * w[i];
    const h = pos[f + 1] - pos[d + 1], u = Math.abs(h) < 1 ? 0.5 : Math.min(1, Math.max(0, (pos[e + 1] - pos[d + 1]) / h)); pos[e + 2] = Math.min(pos[e + 2], pos[d + 2] + (pos[f + 2] - pos[d + 2]) * u);
  }
}
/** Lips after the fit, when only their edges were marked: the roll swells between the inner edge and the edge of the red. `up`, `low` mm it stands out; `full` 0…1: the lower lip a cushion that keeps its height towards the corners, not a wedge in the middle. */
export function rollLips(M, pos, { up = 1.8, low = 3, back = 3, full = 0, only = null } = {}) {
  for (let i = 0; i <= 10; i++) for (const t of i % 10 ? ['', '~'] : ['']) {
    if (only && !only(i)) continue;
    const [a, b, c, d] = [0, 1, 2, 3].map((r) => M.id[`m${r}.${i}${t}`] * 3), k = i === 5 ? 0.2 : i < 5 ? up * (1 - 0.6 * i / 5) : low * (0.45 + 0.55 * ((1 - full) * (i - 5) / 5 + full * Math.sin(0.314 * (i - 5)))), z = pos[d + 2] - back * (i === 5 ? 0.4 : 1);
    pos[b + 2] = Math.min(pos[b + 2], z); pos[a + 2] = Math.min(pos[a + 2], pos[b + 2] - 8);
    for (let q = 0; q < 3; q++) pos[c + q] = 0.5 * pos[b + q] + 0.5 * pos[d + q]; pos[c + 2] += k + 0.25 * back;
  }
}
