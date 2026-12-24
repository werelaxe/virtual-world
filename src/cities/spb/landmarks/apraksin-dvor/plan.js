/**
 * Apraksin Dvor: the measured plan and the heights. Local frame: z = 0 is the building line of Sadovaya, +z = out onto the street,
 * +x = right when one stands before the front (south-west, towards Apraksin lane); x = 0 the middle of the long block.
 *
 * Pace of the bays: photographs of 1964 and 1989 solved as cameras (the 1989 one stands on the opposite pavement, 24.5 m from the
 * front, as mapped), laid between the mapped corners and the mapped passage at x = 7.5, which is the fourth arch of the southern part.
 */
import { offsetPath } from '../../../../world/landmark/kit/facade.js';

export const at = { e: 655.22, n: -925.615 };
export const facing = 320.01;

/** The three mapped outlines, in kit order (left to right seen from outside, the Sadovaya front first). */
export const BLOCKS = [
  [[-135.25, 0], [135.25, 0], [135.11, -21.68], [6.87, -21.94], [-21.26, -22.1], [-122.38, -20.42], [-124.99, -42.23], [-138.49, -41.21]],
  [[139.76, -1.91], [151.18, -1.49], [151.94, -21.74], [140.53, -22.18]],
  [[157.99, -1.94], [228.82, -0.84], [227.8, -15.52], [213.09, -15.23], [212.92, -22.02], [209.23, -22.37], [158.1, -21.83], [158.04, -10.38]],
];

/** The bay of the northern part (rough stone, pairs of square windows) and of the southern part (pairs of arched windows). */
export const R = { bay: 5.6, w: 3.6, crown: 4.3 };
export const B = { bay: 4.824, w: 3.4, crown: 4.3 };
/** The pavilion with the giant arch: whole width, clear width of the arch, distance of the columns from its axis, side arches. */
export const P = { w: 14, open: 3.9, crown: 7.55, col: 2.98, d: 0.92, side: 4.62, sideW: 1.9, sideCrown: 4.1, strip: 6.42 };

export const Y = {
  plinth: 0.75, impost: 2.32, belt0: 4.98, belt: 5.44,
  sill2: 6.48, top2: 8.5, sill3: 10.0, top3: 11.68,
  frieze: 12.35, corona: 13.05, eave: 13.8,
  brk: 16.8, ridge: 18.1, // the break and the ridge of the roof of the ranges
  attic: 16.45, manse: 20.3, top: 21.2, // the pavilions
};

/** The open walk behind the arches: the arcade wall, the shop fronts at the back, the ceiling, the raised floor of the southern part. */
export const WALK = { wall: 0.9, back: 4.6, ceil: 4.92, up: 0.45 };

const R0 = 0.55; // from the corner to the first bay
const rBays = (s, n) => Array.from({ length: n }, (_, i) => s + (i + 0.5) * R.bay);
const bBays = (s, n, w = B.bay) => Array.from({ length: n }, (_, i) => s + (i + 0.5) * w);
const p2 = R0 + 5 * R.bay + P.w / 2, p1 = p2 + P.w + 7 * R.bay, joint = p1 + P.w / 2 + 5 * R.bay;

/**
 * The street fronts with an arcade. `r` axes of rough bays, `b` axes of southern bays (`bw` their pace), `p` axes of the pavilions,
 * `strips` the stone strips between rough bays, `pils` the flat strips between southern bays, `pipes` the downpipes, `closed` axes
 * whose arch is a shop window, `pass` the axis of a way through the house, `up` where the floor of the walk is raised.
 */
export const FRONTS = [
  {
    id: 'main', from: [-135.25, 0], to: [135.25, 0],
    r: [...rBays(R0, 5), ...rBays(p2 + P.w / 2, 7), ...rBays(p1 + P.w / 2, 5)],
    p: [{ s: p2, oval: true }, { s: p1, oval: false }],
    b: bBays(joint + 2.03, 30), bw: B.bay, joint,
    balcony: p2 + P.w / 2 + 3.5 * R.bay,
    pass: joint + 2.03 + 3.5 * B.bay,
    up: joint + 2.03 + 4 * B.bay,
  },
  { id: 'lomonosov', from: [-138.49, -41.21], to: [-135.25, 0], r: rBays(1.07, 7), p: [], b: [], closed: 2, pass: 1.07 + 2.5 * R.bay },
  { id: 'middle', from: [139.76, -1.91], to: [151.18, -1.49], r: [], p: [], b: bBays(0.89, 2), bw: B.bay, up: 0 },
  { id: 'south', from: [157.99, -1.94], to: [228.82, -0.84], r: [], p: [], b: bBays(1.65, 14), bw: B.bay, up: 0 },
];
for (const f of FRONTS) {
  const dx = f.to[0] - f.from[0], dz = f.to[1] - f.from[1];
  f.len = Math.hypot(dx, dz);
  f.deg = (Math.atan2(-dz, dx) * 180) / Math.PI;
  f.t = [dx / f.len, dz / f.len];
  f.point = (s, z = 0) => [f.from[0] + f.t[0] * s - f.t[1] * z, f.from[1] + f.t[1] * s + f.t[0] * z];
  const inner = (list, w) => list.slice(1).filter((s, i) => s - list[i] < w * 1.05).map((s) => s - w / 2);
  f.strips = f.r.length ? [f.r[0] - R.bay / 2 + (f.id === 'main' ? 0 : -0.35), ...inner(f.r, R.bay), f.r[f.r.length - 1] + R.bay / 2 - (f.id === 'main' ? 0.5 : -0.35)] : [];
  f.pils = f.b.length ? [f.b[0] - f.bw / 2, ...inner(f.b, f.bw), Math.min(f.len - 0.35, f.b[f.b.length - 1] + f.bw / 2)] : [];
  f.pipes = [];
  for (const { s } of f.p) f.pipes.push(s - P.w / 2, s + P.w / 2);
  f.strips.forEach((s, i) => { if (f.id === 'main' ? [2, 6, 8, 12].includes(i) : i % 2) f.pipes.push(s); });
  for (let i = 0; i + 1 < f.b.length; i += 2) f.pipes.push(f.b[i] + f.bw / 2);
}

/** Lines behind the front of the long block and its northern face, the corner cut to a mitre. */
export const CORNER = [[-138.49, -41.21], [-135.25, 0], [135.25, 0]];
export const cornerLine = (d) => offsetPath(CORNER, false, -d);
