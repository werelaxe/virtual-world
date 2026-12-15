/**
 * The New Hermitage (Leo von Klenze, 1842–1851) and its portico of atlantes on Millionnaya Street
 * (docs/style/landmarks.md §4.2, `atlantes`).
 *
 * Ten naked giants of polished grey Serdobol granite `#5C6064`, 5 m tall, on granite pedestals 2 m high, carry
 * the portico's entablature on raised forearms, heads bowed, a fur cloth round the hips; six along the front
 * (single at each corner, pairs at the two inner piers) and two on each return. Their big toes are polished
 * bright. Over the portico a balcony with a balustrade. The building: sand-coloured `#D9C9A0`, a rusticated ground
 * floor with tall windows, the top-lit upper floor closed, with statues of artists in niches along it.
 */
import { buildBlock, blockCollision } from '../../../world/landmark/ext/palace-square/block.js';
import { entProfile, balustradeRun, balusterPart } from '../../../world/landmark/ext/palace-square/classic.js';

export const meta = {
  id: 'atlantes',
  name: 'Новый Эрмитаж и атланты',
  replaces: [-1202918],
  at: { lat: 59.94118, lon: 30.31758 },
  facing: 144,
  ground: 'curb',
  radius: 100,
  height: 22,
  flood: { color: '#FFE2B8', strength: 1.1 },
  studio: { detail: [1.6, 5, 2, 22, 10, 6] },
};

const L = { plinth: 1.2, base: 8.6, cornice: 17.4, entH: 2.2, top: 20.4 };
/** The portico: 17 m wide, 8.5 m deep, pedestals 2 m, atlantes 5 m, the entablature over their hands. */
const P = { w: 17, d: 8.5, ped: 2.0, h: 5.0, ent: 7.15, entH: 1.6 };
/** Where the ten stand, from the portico's middle and the wall: six on the front, two on each return. */
const SPOTS = [
  ...[-7.9, -3.5, -1.85, 1.85, 3.5, 7.9].map((d) => [d, P.d - 1.45]),
  ...[-7.4, 7.4].flatMap((d) => [1.9, 4.2].map((z) => [d, z])),
];

const SPEC = {
  ids: [-1202918],
  colors: { wall: '#D9C9A0', trim: '#EFE8D8', plinth: '#7B7C7F', roof: '#6E7478', statue: '#8A8E90' },
  levels: L,
  storeys: [
    { sill: 2.7, w: 2.0, h: 3.9, head: 'flat', sw: 0.2, cornice: true },
    { sill: 10.4, w: 1.5, h: 3.6, head: 'flat', sw: 0.16 },
  ],
  bay: 4.6,
  // Millionnaya and the canal side are shown, the courtyards and the sides on the other Hermitages are not
  classOf: (e) => (e.normal[1] > 0.7 ? 'front' : e.normal[0] > 0.7 ? 'front' : 'court'),
  // on Millionnaya the upper floor is closed: statues in niches; no windows behind the portico
  skipWindows: (e, xs) => {
    if (e.normal[1] < 0.7) return null;
    const mid = e.len / 2, inPortico = (x) => Math.abs(x - mid) < P.w / 2 + 0.4;
    const main = e.len > 50;
    return (i, j) => (main && inPortico(xs[i]) ? (j === 0 ? 'none' : 'window') : j === 1 ? 'niche' : null);
  },
};

export function build(k, env) {
  const g = k.geo(env);
  buildBlock(k, g, env, {
    ...SPEC,
    extra: (gg, e, xs, bw, mat) => {
      if (e.normal[1] < 0.7 || e.len < 50) return;
      portico(k, gg, e.len / 2, mat);
    },
  });
  return g;
}

/** The portico, in the frame of the Millionnaya run: wall plane z = 0, the street on +z, centred on `cx`. */
function portico(k, g, cx, mat) {
  const K = k.KIND;
  const granite = k.M.graniteGrey;
  const x0 = cx - P.w / 2, x1 = cx + P.w / 2;
  const zf = P.d;
  // positions of the ten: six on the front, two on each return
  const all = SPOTS.map(([dx, dz]) => [cx + dx, dz]);
  // the platform and the pedestals
  g.push().mat(k.M.graniteGreyRough);
  k.box(g, { w: P.w + 0.6, h: 0.3, d: zf + 0.3, x: cx, y: 0, z: (zf + 0.3) / 2, open: 'kb' });
  for (const [x, z] of all) {
    k.box(g, { w: 1.5, h: P.ped - 0.3, d: 1.5, x, y: 0.3, z, open: 'b' });
    if (!g.far) {
      k.box(g, { w: 1.7, h: 0.25, d: 1.7, x, y: 0.3, z, open: 'b' });
      k.box(g, { w: 1.7, h: 0.2, d: 1.7, x, y: P.ped - 0.2, z, open: 'b' });
    }
  }
  g.pop();
  // the giants
  if (g.far) {
    g.push().mat(granite);
    for (const [x, z] of all) k.box(g, { w: 1.2, h: P.h, d: 0.9, x, y: P.ped, z, open: 'b' });
    g.pop();
  } else {
    const giant = g.part((q) => {
      q.mat(granite);
      let r = null;
      if (q.near) r = k.figure(q, { h: P.h * 0.93, pose: 'atlas', robe: 'none' });
      else q.withLod('far', () => (r = k.figure(q, { h: P.h * 0.93, pose: 'atlas', robe: 'none' })));
      // the load on the forearms: a block from the hands to the architrave
      const hy = r && r.handR ? Math.max(r.handR[1], r.handL[1]) : P.h * 0.95;
      const top = P.ent - P.ped;
      const hz = r && r.handR ? r.handR[2] : 0.9;
      k.box(q, { w: 1.3, h: Math.max(0.2, top - hy + 0.08), d: hz + 0.35, y: hy - 0.08, z: (hz + 0.35) / 2 - 0.1, open: 'b' });
      // the fur cloth round the hips
      k.lathe(q, { profile: [[P.h * 0.11, P.h * 0.44], [P.h * 0.1, P.h * 0.52], [P.h * 0.09, P.h * 0.56]], segments: q.near ? 9 : 5, lobes: q.near ? 9 : 0, lobeDepth: 0.15 });
      if (q.near) {
        // the polished big toes
        q.mat({ kind: K.polished, rgb: [196, 192, 184], pattern: 0, param: 0 });
        for (const s of [-1, 1]) k.box(q, { w: 0.09, h: 0.07, d: 0.1, x: s * P.h * 0.05, y: 0.0, z: P.h * 0.07, open: 'b' });
      }
    });
    for (const [x, z] of all) {
      // on the returns they face outwards along the street
      const ry = z < zf - 2.5 ? (x < cx ? -90 : 90) : 0;
      g.put(giant, x, P.ped, z, ry);
    }
  }
  // the entablature round the three open sides, the coffered ceiling, the balcony and its balustrade
  g.push().mat(mat.trim);
  if (g.far) {
    k.box(g, { w: P.w, h: P.entH, d: zf, x: cx, y: P.ent, z: zf / 2, open: 'k' });
  } else {
    k.sweep(g, { path: [[x0, 0], [x0, zf], [x1, zf], [x1, 0]], profile: entProfile(P.entH, 0.35, g.mid), y: P.ent, caps: true, crease: 40 });
    g.mat(k.withPattern(mat.trim, 'coffers', 10));
    g.face([[x0, P.ent, 0], [x1, P.ent, 0], [x1, P.ent, zf], [x0, P.ent, zf]]);
    g.mat(mat.trim);
    g.face([[x0 - 0.3, P.ent + P.entH, zf + 0.3], [x1 + 0.3, P.ent + P.entH, zf + 0.3], [x1 + 0.3, P.ent + P.entH, 0], [x0 - 0.3, P.ent + P.entH, 0]]);
    const yb = P.ent + P.entH;
    const bal = g.near ? balusterPart(k, g, 0.75) : null;
    const run = (ax, az, deg, len) => {
      g.push().at(ax, yb, az).rotY(deg);
      balustradeRun(k, g, { x0: 0, x1: len, y: 0, h: 1.0, pw: 0.5, pitch: 0.4, thick: 0.4, posts: [0, len / 2, len], bal, inset: 0.2 });
      g.pop();
    };
    run(x0, zf, 0, P.w);
    run(x0, 0, -90, zf);
    run(x1, zf, 90, zf);
  }
  g.pop();
  // the door behind the portico
  if (!g.far) {
    g.push().mat({ kind: K.wood, rgb: [92, 64, 44], pattern: 0, param: 0 });
    k.door(g, { w: 2.6, h: 4.6, head: 'flat', x: cx, y: 0.3, z: -0.4, reveal: 0, leaves: 2, panels: [2, 4], transom: 1.0, surround: false });
    g.pop();
    g.push().mat(mat.trim);
    k.box(g, { w: 3.4, h: 0.35, d: 0.3, x: cx, y: 5.3, z: 0.15, open: 'k' });
    g.pop();
  }
}

export function collision(c, env) {
  blockCollision(c, env, SPEC);
  // the pedestals of the giants: with the frame of the Millionnaya run, approximated by boxes in model space
  const o = env.outline(-1202918);
  if (!o) return;
  let best = null;
  for (let i = 0; i < o.ring.length; i++) {
    const a = o.ring[i], b = o.ring[(i + 1) % o.ring.length];
    const len = Math.hypot(b[0] - a[0], b[1] - a[1]);
    const nz = (b[0] - a[0]) / len;
    if (nz > 0.7 && len > 50) best = { a, b, len };
  }
  if (!best) return;
  const ux = (best.b[0] - best.a[0]) / best.len, uz = (best.b[1] - best.a[1]) / best.len;
  const nx = -uz, nz = ux;
  const at = (s, d) => [best.a[0] + ux * s + nx * d, best.a[1] + uz * s + nz * d];
  const cx = best.len / 2;
  const deg = (Math.atan2(ux, uz) * 180) / Math.PI - 90;
  for (const [dx, dz] of SPOTS) {
    const p = at(cx + dx, dz);
    c.box({ x: p[0], z: p[1], w: 1.7, d: 1.7, deg, y0: 0, y1: P.ped + P.h });
  }
  // the balcony is walkable
  const q = [at(cx - P.w / 2, 0), at(cx + P.w / 2, 0), at(cx + P.w / 2, P.d), at(cx - P.w / 2, P.d)];
  c.floor(q, P.ent + P.entH);
}
