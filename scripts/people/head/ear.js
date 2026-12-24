/**
 * An ear as one net: sixteen rays from the bowl to the rim, on every ray the section of an ear (floor of the bowl, wall, antihelix, scapha, helix and its
 * turned edge, back), so that the roll of the helix runs round, dives into the bowl in front and dies in the lobe below.
 * Local frame in millimetres: u backwards, v up, w away from the head; the ear hole is the origin.
 */
import { orient, edgeKey } from './net.js';
const N = (s) => s.trim().split(/\s*;\s*/).map((l) => l.trim().split(/\s+/).map(Number));

/** The rim, every 22.5 degrees from straight back over the top. */
const RIM = N('29 1; 29.6 11; 26.5 21.5; 17.5 30; 6 33; -4.5 29.5; -9 20.5; -9.5 11; -9.5 2; -9.5 -7; -8.5 -15.5; -6 -24.5; 2 -30; 11 -27.5; 19 -19; 25.5 -8.5');
const back = N('.28 -3; .44 0; .53 7.5; .62 10.8; .73 9.2; .84 8.4; .92 12.8; .985 14.8; 1.03 12.4; .97 8.5; .76 3; .5 -6');
const SECTION = [
  back, back,
  N('.26 -2.5; .41 1; .5 6.4; .6 9; .72 7.6; .84 7.4; .92 11.8; .985 13.8; 1.03 11.4; .97 8; .76 3; .5 -6'),
  N('.24 -2; .38 2; .47 6; .58 7; .71 5.6; .83 6.4; .915 11; .98 13; 1.03 10.8; .97 7.4; .78 2.6; .5 -6'),
  N('.22 -1.8; .35 2.4; .46 4.6; .58 4.2; .7 4; .82 6; .91 10.4; .98 12.2; 1.03 10; .98 6.8; .8 2; .5 -6'),
  N('.2 -1.8; .34 0; .48 1; .6 1.4; .72 3; .83 6.8; .91 9.8; .98 10.6; 1.04 8.4; 1.03 5; .9 0; .6 -6'),
  N('.2 -2; .34 -1; .48 0; .6 1.4; .72 4; .83 7.4; .91 8.8; .99 8.4; 1.06 6; 1.09 2.4; 1.04 -3; .8 -7'),
  N('.2 1.2; .34 3.2; .48 4.4; .6 5; .72 6; .82 7; .91 7; 1 5.6; 1.08 3.4; 1.14 0; 1.1 -4; .8 -7'),
  N('.2 -3; .34 -2.4; .48 -1; .58 1.4; .68 3.4; .79 4.4; .9 4.4; 1 3.4; 1.08 1.8; 1.14 -1; 1.1 -4; .8 -7'),
  N('.2 -4; .31 -2; .39 3; .48 6.8; .58 8; .7 7.2; .85 5.2; 1 3.2; 1.08 1.6; 1.14 -1; 1.1 -4; .8 -7'),
  N('.2 -3.6; .31 -2; .42 .4; .52 2.6; .62 4; .74 4.4; .87 3.8; 1 2.2; 1.06 .6; 1.1 -1.6; 1.04 -4; .8 -7'),
  N('.18 -3; .28 0; .38 3.4; .5 5; .62 6; .76 6.4; .88 5.4; .98 3.6; 1.03 1; 1.01 -1.6; .9 -4; .7 -7'),
  N('.17 -3; .27 2; .35 6.6; .45 8; .58 7; .74 7.4; .88 7.4; .97 5.8; 1.02 3; .97 .4; .8 -2; .5 -6'),
  N('.2 -3; .32 2; .42 8; .52 9.6; .65 8.2; .78 8; .89 9; .97 8.2; 1.02 6; .97 3; .8 0; .5 -6'),
  N('.24 -3; .38 1.6; .48 8.2; .58 10.6; .7 9; .82 8.4; .915 10.8; .98 11.6; 1.03 9.2; .97 6; .77 1; .5 -6'),
  back,
];

/** @param {{ size?: number, wide?: number, deep?: number }} o @returns a net in the local frame */
export function earNet({ size = 1, wide = 1, deep = 1, lobe = 0 } = {}) {
  const pos = [[4, 0, -4]], faces = [], R = SECTION[0].length, at = (r, i) => 1 + r * 16 + (i + 16) % 16;
  for (let r = 0; r < R; r++) for (let i = 0; i < 16; i++) { const [k, w] = SECTION[i][r], [u, v] = RIM[i]; pos.push([4 + (u - 4) * k * wide, v * k - (v < -14 ? lobe * k : 0), w * deep]); }
  for (let i = 0; i < 16; i += 1) faces.push([0, at(0, i), at(0, i + 1)]);
  for (let r = 0; r + 1 < R; r++) for (let i = 0; i < 16; i++) faces.push([at(r, i), at(r, i + 1), at(r + 1, i + 1), at(r + 1, i)]);
  faces.push(Array.from({ length: 16 }, (_, i) => at(R - 1, i)));
  const sharp = new Map(); for (let i = 0; i < 16; i++) if (i < 6 || i > 13) sharp.set(edgeKey(at(5, i), at(5, i + 1)), 0.6);
  return orient({ pos: Float64Array.from(pos.flatMap((p) => p.map((x) => x * size))), faces, sharp });
}

/** The places by which an ear is held: the hole, its top, the end of its lobe (`@x,y,z` as marks of a photograph). */
export const EAR = { hole: [73, -4, 3], top: [75, 28, -5], lobe: [73, -33, 1] };

/**
 * Set an ear on the head. `field(p)` the bend of the head: it carries the three places of EAR, from which come place, size and lean; `flare` degrees it
 * stands off behind, `out` mm it is drawn out; `side` 1 her left, -1 her right.
 */
export function setEar(net, field, { flare = 20, out = 0, side = 1, lean = 0 } = {}) {
  const go = (p) => { const q = [p[0] * side, p[1], p[2]], d = field(q); return [side * (q[0] + d[0]), q[1] + d[1], q[2] + d[2]]; }, H = go(EAR.hole), T = go(EAR.top), B = go(EAR.lobe);
  const len = Math.hypot(T[1] - B[1], T[2] - B[2]), size = len / Math.hypot(EAR.top[1] - EAR.lobe[1], EAR.top[2] - EAR.lobe[2]), mid = [T[1] * 0.53 + B[1] * 0.47, T[2] * 0.53 + B[2] * 0.47], L = Math.atan2(-(T[2] - B[2]), T[1] - B[1]) + (lean + 2) * Math.PI / 180, F = flare * Math.PI / 180;
  const pos = new Float64Array(net.pos.length);
  for (let i = 0; i < pos.length; i += 3) {
    let u = net.pos[i] * size, v = net.pos[i + 1] * size, w = net.pos[i + 2] * size;
    const u0 = u + 9; [u, w] = [u0 * Math.cos(F) - w * Math.sin(F) * 0.6 - 9, w * Math.cos(F) + u0 * Math.sin(F)];
    v -= 1.5 * size; [u, v] = [u * Math.cos(L) + v * Math.sin(L), v * Math.cos(L) - u * Math.sin(L)];
    pos[i] = side * (H[0] + out + w); pos[i + 1] = mid[0] + v; pos[i + 2] = mid[1] - u;
  }
  return { ...net, pos, faces: side < 0 ? net.faces.map((f) => f.slice().reverse()) : net.faces };
}
