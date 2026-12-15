/**
 * Window parts of the General Staff (docs/style/landmarks.md §3.3): the two rusticated lower floors have plain
 * rectangular openings, the main floor tall windows in white surrounds under flat cornices on brackets, the top
 * floor nearly square windows in thin surrounds. Each part is drawn with its sill at y = 0 on the wall plane.
 */
import { win } from '../../../../world/landmark/ext/palace-square/classic.js';

/**
 * @param {*} k kit
 * @param {*} g geo
 * @param {{g: Object, s: Object, m: Object, t: Object}} W window sizes `{ w, h }`
 * @param {{trim: Object}} mat
 * @param {'front'|'street'|'court'} kind how much detail: the square, a street, a courtyard
 * @returns {{g: *, s: *, m: *, t: *}}
 */
export function gsWindows(k, g, W, mat, kind) {
  const front = kind === 'front';
  const court = kind === 'court';
  const draw = (p, fn) => (court ? p.withLod('mid', fn) : fn());
  const lower = (sz, lit) =>
    g.part((p) =>
      draw(p, () => win(k, p, { w: sz.w, h: sz.h, head: 'flat', sw: court ? 0.1 : 0, reveal: 0.32, sill: false, bars: front ? [2, 3] : [2, 2], lit, trimMat: mat.trim })),
    );
  const main = g.part((p) =>
    draw(p, () => {
      const sw = 0.17;
      win(k, p, { w: W.m.w, h: W.m.h, head: 'flat', sw, sp: 0.07, trimMat: mat.trim, bars: front ? [2, 4] : [2, 3], lit: 0.4 });
      if (court || p.mid) return;
      // the flat cornice over the surround, on two brackets
      p.push().mat(mat.trim);
      const cw = W.m.w + 2 * sw + 0.34, top = W.m.h + sw;
      k.box(p, { w: W.m.w + 2 * sw, h: 0.42, d: 0.06, y: top, z: 0.03, open: 'kb' });
      k.box(p, { w: cw, h: 0.2, d: 0.34, y: top + 0.42, z: 0.17, open: 'k' });
      if (front) for (const s of [-1, 1]) k.box(p, { w: 0.14, h: 0.55, d: 0.26, x: s * (W.m.w / 2 + sw + 0.07), y: top - 0.12, z: 0.13, open: 'k' });
      p.pop();
    }),
  );
  const top = g.part((p) => draw(p, () => win(k, p, { w: W.t.w, h: W.t.h, head: 'flat', sw: 0.12, sp: 0.06, trimMat: mat.trim, bars: [2, 2], lit: 0.3 })));
  return { g: lower(W.g, 0.35), s: lower(W.s, 0.3), m: main, t: top };
}
