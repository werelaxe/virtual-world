/**
 * Where the features of a head are on the finished bust: the boxes in which the cast is cut finer (`closeBoxes`, for `closer` of lib/cast.js) and the regions of the recipe of the packer (`regions`). Both are read off the
 * named corners of the bent head, through the `to` of `headClay`, so no box is ever typed in by hand or sits beside the eye.
 */
const box = (o, to, names, [x, y, z], deep = 0) => {
  const b = [1e9, 1e9, 1e9, -1e9, -1e9, -1e9], put = (p) => { const q = to(p); for (let i = 0; i < 3; i++) { b[i] = Math.min(b[i], q[i]); b[i + 3] = Math.max(b[i + 3], q[i]); } };
  for (const n of names) { const p = Array.isArray(n) ? n : o.at(n); for (const s of [-1, 1]) for (const u of [-1, 1]) { put([p[0] + s * x, p[1] + u * y, p[2] + z]); put([p[0] + s * x, p[1] + u * y, p[2] - z - deep]); } }
  return b.map((v) => Math.round(v * 1e4) / 1e4);
};
const ring = (r, t) => [0, 2, 4, 6, 8, 10, 12, 14].map((i) => `e${r}.${i}${t}`), lips = [0, 2, 5, 8, 10].flatMap((i) => [`m3.${i}`, `m3.${i}~`]);

/** Both eyes and the lips in two rounds, the tip of the nose in one: `[{ box, rounds }]`. */
export const closeBoxes = (o, to) => [{ box: box(o, to, ring(4, ''), [1, 1, 2], 4), rounds: 2 }, { box: box(o, to, ring(4, '~'), [1, 1, 2], 4), rounds: 2 }, { box: box(o, to, lips, [2, 2, 2], 6), rounds: 2 }, { box: box(o, to, ['n5.0', 'k3', 'k3~', 'n6.0'], [3, 3, 3], 4), rounds: 1 }];

const LITE_BODY = 3600; // triangles of lite that hair and breast regions leave to neck-down stone and cloth

/**
 * The regions of a head for a recipe of 32 000 / 14 000 / 4 500 triangles, small ones first (what lies in two belongs to the first; what is left, at least 7 000 near and 2 000 mid, is for the body: with less the breast shows facets close by and its folds are gone when `mid` takes over at 8 m): eyes, lips, brow, nose, mouth, chin, cheeks, ears, the neck, the hair over the forehead, the rest of the hair.
 * @param {{ ears?: boolean, hair?: number, fringe?: number, neck?: number, more?: object[] }} q `hair`, `fringe`, `neck` (without a share of its own it stands in flat facets in side light): triangles near (0 = none); `more` regions of the breast, before the hair
 * An ear the person has not (`earLeft: null`) takes no triangles.
 * @returns {{ regions: object[], fine: string[] }}
 */
export function regions(o, to, { ears = true, hair = 5200, fringe = 2400, neck = 1300, more = [] } = {}) {
  const R = (name, b, near, lite, mid) => ({ name, box: b, tris: { near, lite, mid } }), out = [];
  out.push(R('left-eye', box(o, to, ring(4, ''), [2, 2, 3], 6), 1500, 950, 120), R('right-eye', box(o, to, ring(4, '~'), [2, 2, 3], 6), 1500, 950, 120), R('lips', box(o, to, lips, [2.5, 2.5, 3], 8), 1600, 900, 140));
  out.push(R('nose', box(o, to, ['n0.0', 'n6.0', 'k2', 'k2~', 'n5.0'], [2, 3, 3], 4), 1700, 850, 170), R('brow', box(o, to, ['e5.2', 'e5.4', 'e5.7', 'e5.2~', 'e5.4~', 'e5.7~'], [4, 9, 6], 6), 1300, 600, 100));
  out.push(R('mouth', box(o, to, ['k2', 'k2~', 'm5.5', 'm5.5~', 'm5.10'], [4, 3, 6], 12), 1100, 480, 90), R('chin', box(o, to, ['m5.5', 'm5.5~', 'g6.10'], [8, 9, 5], 14), 900, 400, 80), R('cheeks', box(o, to, ['e5.12', 'e5.12~', 'm5.5', 'm5.5~', 'e5.8', 'e5.8~'], [10, 4, 6], 16), 1100, 480, 90));
  if (ears) for (const [n, s] of [['left-ear', 1], ['right-ear', -1]]) if (o.p[s > 0 ? 'earLeft' : 'earRight'] !== null) out.push(R(n, box(o, to, [[74 * s, 30, -8], [74 * s, -34, -2]], [14, 4, 22]), 1200, 500, 80));
  out.push(...more);
  if (neck) out.push(R('neck', box(o, to, [[-50, -112, 0], [50, -112, 0], [0, -196, -20]], [8, 4, 60]), neck, Math.round(neck * 0.42), Math.round(neck * 0.07)));
  if (fringe) out.push(R('fringe', box(o, to, [[-50, 40, 60], [50, 40, 60], [0, 92, 60]], [14, 6, 20], 26), fringe, Math.round(fringe * 0.42), Math.round(fringe * 0.1)));
  if (hair) out.push(R('hair', box(o, to, [[-74, -30, -60], [74, -30, -60], [0, 118, 40], [0, 30, -100]], [16, 10, 12]), hair, Math.round(hair * 0.42), Math.round(hair * 0.09)));
  // lite: the features of a face take more than half of it; where hair and the regions of the breast would leave the body less than LITE_BODY, they give way in equal parts, or the folds of the cloth are gone (ЛС-63)
  const soft = out.filter((r) => r.name === 'hair' || r.name === 'fringe' || more.includes(r)), sum = (a) => a.reduce((n, r) => n + r.tris.lite, 0), short = LITE_BODY - (14000 - sum(out));
  if (short > 0 && soft.length) { const k = Math.max(0.6, 1 - short / sum(soft)); for (const r of soft) out[out.indexOf(r)] = { ...r, tris: { ...r.tris, lite: Math.round(r.tris.lite * k) } }; }
  const left = { near: 32000, lite: 14000, mid: 4500 }; for (const l in left) { left[l] -= out.reduce((a, r) => a + r.tris[l], 0); if (left[l] < { near: 7000, lite: 3200, mid: 1900 }[l]) console.warn(`regions: only ${left[l]} triangles of ${l} are left for the body: take from hair, fringe or more`); }
  return { regions: out, fine: ['left-eye', 'right-eye', 'lips'] };
}
