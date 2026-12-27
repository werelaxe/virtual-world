/**
 * The ruby stars and the gilt flag vanes of the Kremlin towers as plain triangles, so that both a landmark model (in the
 * studio) and the system that turns them with the wind (src/world/vanes.js) draw the same thing. Pure: no DOM, no three.
 *
 * Dossier: docs/style-msk/landmarks-kremlin.md §2.3 (sizes, facets, lit from inside, turned by the wind).
 */

/** The five stars: distance between two arm tips in metres (sourced) and the glazing of an arm. */
export const STAR_SPAN = Object.freeze({ spasskaya: 3.75, nikolskaya: 3.75, troitskaya: 3.5, borovitskaya: 3.2, vodovzvodnaya: 3.0 });

/**
 * A faceted five-pointed star, centred on the origin, its faces to +z and −z. Every facet is a ruby pane in a gilt frame with
 * `bars` glazing bars across. Returns flat triangles: `pos` (9 numbers each), `nor` (3 each), `kind` (0 gilt, 1 ruby).
 * @param {number} span metres between two neighbouring-but-one arm tips @param {number} [bars]
 */
export function starTriangles(span, bars = 2) {
  const R = span / (2 * Math.sin((72 * Math.PI) / 180)), r = R * 0.42, t = R * 0.17;
  const pos = [], nor = [], kind = [];
  const add = (a, b, c, k) => {
    const u = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], v = [c[0] - a[0], c[1] - a[1], c[2] - a[2]];
    const n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]];
    const l = Math.hypot(...n);
    if (l < 1e-9) return;
    pos.push(...a, ...b, ...c);
    nor.push(n[0] / l, n[1] / l, n[2] / l);
    kind.push(k);
  };
  const mix = (a, b, f) => [a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f, a[2] + (b[2] - a[2]) * f];
  const at = (rad, deg) => [rad * Math.sin((deg * Math.PI) / 180), rad * Math.cos((deg * Math.PI) / 180), 0];
  const facet = (C, T, I) => {
    // C the raised middle, T the tip, I the inner corner; counter-clockwise from outside
    const g = [(C[0] + T[0] + I[0]) / 3, (C[1] + T[1] + I[1]) / 3, (C[2] + T[2] + I[2]) / 3];
    const s = 0.8, c = mix(g, C, s), p = mix(g, T, s), i = mix(g, I, s);
    for (const [a, b, d, e] of [[C, T, p, c], [T, I, i, p], [I, C, c, i]]) {
      add(a, b, d, 0);
      add(a, d, e, 0);
    }
    // the pane from its foot (c..i) to the tip, cut by the bars
    let f0 = 0;
    const L = (f) => mix(c, p, f), Q = (f) => mix(i, p, f);
    const strip = (a, b, k) => {
      add(L(a), L(b), Q(b), k);
      add(L(a), Q(b), Q(a), k);
    };
    for (let j = 1; j <= bars; j++) {
      const f = (j / (bars + 1)) * 0.82, w = 0.022;
      strip(f0, f - w, 1);
      strip(f - w, f + w, 0);
      f0 = f + w;
    }
    strip(f0, 1, 1);
  };
  for (const side of [1, -1]) {
    const C = [0, 0, t * side];
    for (let k = 0; k < 5; k++) {
      const T = at(R, k * 72), a = at(r, k * 72 - 36), b = at(r, k * 72 + 36);
      if (side > 0) {
        facetFlip(C, T, a, true);
        facetFlip(C, T, b, false);
      } else {
        facetFlip(C, T, a, false);
        facetFlip(C, T, b, true);
      }
    }
  }
  function facetFlip(C, T, I, flip) {
    if (!flip) {
      const n0 = pos.length, k0 = nor.length;
      facet(C, T, I);
      // the frame above is wound for a facet whose corner lies clockwise of the tip; turn the others over
      turn(n0, k0);
    } else facet(C, T, I);
  }
  function turn(n0, k0) {
    for (let i = n0; i < pos.length; i += 9) {
      for (let j = 0; j < 3; j++) {
        const x = pos[i + 3 + j];
        pos[i + 3 + j] = pos[i + 6 + j];
        pos[i + 6 + j] = x;
      }
    }
    for (let i = k0; i < nor.length; i++) nor[i] = -nor[i];
  }
  return { pos, nor, kind, R };
}

/**
 * A gilt flag vane on its pole: the banner reaches `w` metres towards +x from the pole and is `h` high, with a swallow tail;
 * `y` from 0 (foot of the banner). Both faces.
 */
export function flagTriangles(w = 0.9, h = 0.6) {
  const pos = [], nor = [], kind = [];
  const P = [[0.03, 0], [w * 0.98, h * 0.02], [w * 0.72, h * 0.5], [w, h], [0.03, h]];
  const tri = (a, b, c) => {
    pos.push(P[a][0], P[a][1], 0.012, P[b][0], P[b][1], 0.012, P[c][0], P[c][1], 0.012);
    nor.push(0, 0, 1);
    pos.push(P[a][0], P[a][1], -0.012, P[c][0], P[c][1], -0.012, P[b][0], P[b][1], -0.012);
    nor.push(0, 0, -1);
    kind.push(0, 0);
  };
  tri(0, 1, 2);
  tri(0, 2, 4);
  tri(2, 3, 4);
  return { pos, nor, kind };
}

/** Draw a star or a flag into a model (studio pictures; in the city src/world/vanes.js draws and turns it). */
export function drawTriangles(g, T, mats) {
  for (let i = 0; i < T.kind.length; i++) {
    const p = T.pos, n = T.nor, o = i * 9, m = i * 3;
    g.mat(mats[T.kind[i]]);
    const v = g.vert(p[o], p[o + 1], p[o + 2], n[m], n[m + 1], n[m + 2], 0, 0);
    g.vert(p[o + 3], p[o + 4], p[o + 5], n[m], n[m + 1], n[m + 2], 0, 0);
    g.vert(p[o + 6], p[o + 7], p[o + 8], n[m], n[m + 1], n[m + 2], 0, 0);
    g.tri(v, v + 1, v + 2);
  }
}

/**
 * The entries of `meta.vanes` of a tower, `{ kind: 'star' | 'flag', x, y, z, span | w, h }`: `y` = centre of a star, foot of a
 * banner. `drawVanes` draws them still when the model is built for the studio.
 */
export function drawVanes(g, k, env) {
  if (!env.studio || !env.meta.vanes) return;
  const gold = k.mat('gold', '#C9A24A', { flood: 0.8 }), ruby = k.mat('glazed', '#8E1420', { flood: 2 });
  for (const v of env.meta.vanes) {
    g.push().at(v.x, v.y, v.z);
    drawTriangles(g, v.kind === 'star' ? starTriangles(v.span, g.near ? 2 : 0) : flagTriangles(v.w, v.h), [gold, ruby]);
    g.pop();
  }
}
