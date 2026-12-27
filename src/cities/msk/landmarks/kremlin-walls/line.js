/**
 * The line of the Kremlin wall: the outer edge of the curtains between the towers, planar metres `[e, n]`, left to right for a
 * viewer outside, from the OSM outlines of the wall (r2470048 and its neighbours); heights of the walk without the merlons from
 * the same data (dossier docs/style-msk/landmarks-kremlin.md §2.1: 5–19 m).
 *
 * Three models share it, one per front, so that the player loads only the side he sees: `kremlin-walls` (Red Square and the slope),
 * `kremlin-walls-river`, `kremlin-walls-garden`.
 */
import { frameOf, toLocal } from '../../../../world/landmark/frame.js';
import { palette } from '../../../../world/landmark/ext/msk-1H/kit.js';
import { curtain, curtainWalls } from '../../../../world/landmark/ext/msk-1H/wall.js';
import { FLOOD_WALL } from '../../../../world/landmark/ext/msk-1H/tower.js';

/** `h`: one height, or one per piece of the line; `t`: thickness; `line`: height of the white string at the foot. */
export const CURTAINS = Object.freeze({
  square: [
    { pts: [[150.2, -464.0], [148.9, -461.0], [147.7, -454.0], [129.1, -410.7], [97.1, -312.1], [96.7, -309.6]], h: 15, t: 4.3 },
    { pts: [[93.6, -302.0], [90.0, -298.5], [76.2, -261.4], [68.6, -236.0], [67.9, -234.4]], h: 12, t: 4 },
    { pts: [[66.8, -229.6], [66.3, -227.3], [49.7, -186.4]], h: 12, t: 4 },
    // the Царская stands on the wall itself: the curtain runs on under it
    { pts: [[49.7, -186.4], [48.0, -181.9]], h: 12, t: 4.2, bare: true },
    { pts: [[48.0, -181.9], [39.8, -162.2], [39.2, -160.7]], h: 12, t: 4 },
    { pts: [[28.2, -152.0], [27.0, -150.7], [-72.8, -46.6], [-73.8, -45.6]], h: 12, t: 4, canopy: true },
    { pts: [[-79.8, -41.1], [-80.4, -40.4], [-187.8, 57.6], [-188.6, 58.3]], h: 12, t: 4, canopy: true },
    { pts: [[-196.8, 66.2], [-198.3, 67.6], [-262.6, 132.4], [-263.5, 133.3]], h: 12, t: 4 },
  ],
  garden: [
    { pts: [[-270.4, 131.9], [-270.7, 131.1], [-325.0, -15.2], [-325.6, -16.8]], h: 12, t: 4 },
    // down the slope to the Троицкая the foot sinks and the wall grows in steps
    { pts: [[-328.1, -23.2], [-328.6, -24.8], [-366.8, -136.6], [-368.9, -142.8], [-371.3, -149.9], [-373.9, -157.0], [-377.7, -156.9], [-382.6, -172.2]], h: [12, 12, 14, 16, 18, 20, 20], t: 4 },
    { pts: [[-387.1, -190.0], [-387.5, -191.5], [-390.6, -205.3], [-450.9, -360.9], [-451.5, -362.6]], h: 14, t: 4.2 },
    { pts: [[-453.6, -368.6], [-454.8, -370.2], [-505.7, -497.3], [-506.1, -498.6]], h: 14, t: 4.2 },
    { pts: [[-509.6, -505.4], [-510.6, -506.6], [-516.0, -538.7], [-522.5, -543.1], [-524.2, -547.9]], h: 15.5, t: 4 },
  ],
  river: [
    { pts: [[-515.1, -562.1], [-512.5, -563.4], [-508.3, -570.5]], h: 10.5, t: 5 },
    { pts: [[-508.3, -570.5], [-500.9, -583.0], [-454.4, -643.0], [-453.6, -644.2]], h: 8.5, t: 5, line: 1.2 },
    { pts: [[-447.8, -643.9], [-446.8, -643.2], [-355.2, -584.5], [-354.0, -583.4]], h: 8.5, t: 5.2, line: 1.2 },
    { pts: [[-348.7, -578.7], [-347.0, -577.6], [-308.6, -550.1], [-244.2, -517.4], [-193.4, -511.1], [-191.0, -510.7]], h: 9, t: 5.2, line: 1.2 },
    { pts: [[-177.2, -507.2], [-174.7, -506.8], [-121.3, -495.6], [-119.9, -495.0]], h: 9, t: 5.2, line: 1.2 },
    { pts: [[-113.6, -491.4], [-111.0, -491.3], [-78.3, -489.5], [-64.3, -487.3], [-34.2, -480.9], [-32.6, -480.4]], h: 9, t: 5.2, line: 1.2 },
    { pts: [[-27.0, -478.9], [-25.1, -478.7], [28.4, -471.3], [71.0, -468.3], [72.4, -468.2]], h: 9, t: 5.2, line: 1.2 },
    // the wall climbs to the Беклемишевская in one-metre steps, a merlon or two on each
    { pts: [[78.4, -468.0], [98.7, -468.6], [115.0, -467.6], [125.8, -466.0], [129.2, -465.4], [132.6, -464.8], [136.0, -464.2], [139.4, -463.6], [142.8, -463.0], [147.2, -462.4]], h: [9, 9, 9, 10, 11, 12, 13, 14, 15], t: 4.8, line: 1.2 },
  ],
});

/** meta of one front. */
export function wallMeta(id, front, at, facing, ids, more = {}) {
  const f = frameOf({ at: { e: at[0], n: at[1] }, facing, ground: 'curb' });
  let r = 0;
  for (const c of CURTAINS[front]) for (const p of c.pts) r = Math.max(r, Math.hypot(...toLocal(f, p[0], p[1])));
  return {
    id, name: 'Кремлёвская стена', replaces: ids, at: { e: at[0], n: at[1] }, facing, ground: 'curb',
    radius: Math.ceil(r + 6), height: Math.max(...CURTAINS[front].flatMap((c) => c.h)) + 3.5,
    relief: 'follow', far: 'city', pad: 4, midTo: 1600, flood: FLOOD_WALL, front, ...more,
  };
}

/** The curtains of a front in the local frame of the model, one height per piece. */
export function localCurtains(meta, frame) {
  return CURTAINS[meta.front].map((c) => ({ ...c, pts: c.pts.map((p) => toLocal(frame, p[0], p[1])), h: Array.isArray(c.h) ? c.h : c.pts.slice(1).map(() => c.h) }));
}

export function buildWall(k, env) {
  const g = k.geo(env), P = palette(k);
  for (const c of localCurtains(env.meta, env.frame)) curtain(g, P, c);
  return g;
}

export function wallCollision(c, env) {
  for (const o of localCurtains(env.meta, env.frame)) curtainWalls(c, o);
}
