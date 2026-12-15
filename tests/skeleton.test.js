import { describe, it, expect } from 'vitest';
import { straightSkeleton, skeletonArea } from '../src/world/geom/skeleton.js';
import { polygonArea, signedArea } from '../src/world/geom/poly.js';
import { rng } from '../src/core/rng.js';

/** Every node of a skeleton lies within the bounding box of its rings (a straight skeleton is inside them). */
function nodesOutside(sk, rings) {
  let x0 = Infinity;
  let y0 = Infinity;
  let x1 = -Infinity;
  let y1 = -Infinity;
  for (const r of rings) {
    for (let i = 0; i < r.length; i += 2) {
      x0 = Math.min(x0, r[i]);
      x1 = Math.max(x1, r[i]);
      y0 = Math.min(y0, r[i + 1]);
      y1 = Math.max(y1, r[i + 1]);
    }
  }
  let worst = 0;
  for (let i = 0; i < sk.x.length; i++) worst = Math.max(worst, x0 - sk.x[i], sk.x[i] - x1, y0 - sk.y[i], sk.y[i] - y1);
  return worst;
}

/** Signed plan area of every face: none may be wound against its edge (a face folded over itself). */
function faceAreas(sk) {
  return sk.faces.map((f) => {
    if (!f) return 0;
    let a = 0;
    for (let k = 0; k < f.length; k++) {
      const p = f[k];
      const q = f[(k + 1) % f.length];
      a += sk.x[p] * sk.y[q] - sk.x[q] * sk.y[p];
    }
    return a / 2;
  });
}

describe('straightSkeleton: nodes stay inside', () => {
  // "Улица Декабристов 62-64" (OSM way 116518655): a firewall (speed 0) and an eave (speed 1) end up on one line
  // when the eave's slope reaches the line of the firewall behind the 2.5 m jog. The simulation used to drag the
  // firewall along, and a node ran away 21 km.
  const ring = [158.8, 219.21, 164.38, 206.77, 198.54, 222.64, 193.98, 232.8, 187.15, 229.63, 186.12, 231.89];

  it('the Dekabristov house: every node within the outline, faces cover it once', () => {
    for (const weights of [[[1, 1, 0, 0, 0, 1]], [[0, 0, 1, 1, 1, 0]], [[1, 1, 1, 1, 1, 1]], undefined]) {
      const sk = straightSkeleton([ring], weights);
      expect(sk, JSON.stringify(weights)).not.toBeNull();
      expect(nodesOutside(sk, [ring]), JSON.stringify(weights)).toBeLessThan(1e-6);
      for (const a of faceAreas(sk)) expect(a).toBeGreaterThan(-1e-6);
      expect(skeletonArea(sk)).toBeCloseTo(polygonArea([ring]), 3);
    }
  });

  it('random outlines with firewalls: a skeleton is either inside its outline or null', () => {
    const r = rng('skeleton-inside');
    let built = 0;
    for (let n = 0; n < 1500; n++) {
      // a star-shaped polygon with 5..14 corners, rounded to centimetres like the data
      const m = r.int(5, 14);
      const ring = [];
      const ang = [];
      for (let k = 0; k < m; k++) ang.push(r.range(0, 2 * Math.PI));
      ang.sort((a, b) => a - b);
      for (const a of ang) {
        const rad = r.range(6, 30);
        ring.push(Math.round((100 + rad * Math.cos(a)) * 100) / 100, Math.round((100 + rad * Math.sin(a)) * 100) / 100);
      }
      if (signedArea(ring) < 30) continue;
      // firewalls on runs of edges, sometimes nearly parallel to their neighbours
      const w = [];
      for (let k = 0; k < m; k++) w.push(r.chance(0.3) ? 0 : 1);
      const sk = straightSkeleton([ring], [w]);
      if (!sk) continue;
      built++;
      const tag = JSON.stringify({ ring, w });
      expect(nodesOutside(sk, [ring]), tag).toBeLessThan(1e-3 + 1e-4);
    }
    expect(built).toBeGreaterThan(500);
  });
});
