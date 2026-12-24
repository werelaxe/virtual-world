/**
 * The New Hermitage (Leo von Klenze, 1842–1851) with its porch on Millionnaya Street (docs/style/landmarks.md §4.2, `atlantes`).
 *
 * The building: pale stone in large smooth blocks, two pavilions of three storeys at the corners, a lower wing between them, artists of dark zinc in niches and
 * on brackets (`atlantes/wall.js`); the walls that no street sees and the roof are the plain ones of the kit's block. The porch (`atlantes/portico.js`,
 * numbers in `atlantes/plan.js`): a covered carriage drive on a podium of red granite, piers, pedestals, a beam with wreaths, a balcony. The ten giants of
 * grey granite that stand in it are a model of their own (`atlantes-giants.js`).
 */
import { buildBlock, blockCollision } from '../../../world/landmark/ext/palace-square/block.js';
import { drawSculpt, sculptFiles } from '../../../world/landmark/sculpt.js';
import { porch, porchCollision } from './atlantes/portico.js';
import { RUN, P } from './atlantes/plan.js';
import { DEEP, H, streetWalls, wingMouldings } from './atlantes/wall.js';
import painter from './atlantes/sculpts/artist-painter.far.js';
import master from './atlantes/sculpts/artist-master.far.js';
import sculptor from './atlantes/sculpts/artist-sculptor.far.js';

const FAR = { painter, master, sculptor };

export const meta = {
  id: 'atlantes',
  name: 'Новый Эрмитаж и атланты',
  replaces: [-1202918],
  at: { lat: 59.94118, lon: 30.31758 },
  facing: 144,
  ground: 'curb',
  radius: 100,
  height: 25,
  // the carved wall is worth its triangles from Millionnaya, not from Palace Square
  nearTo: 150,
  flood: { color: '#FFE2B8', strength: 1.1 },
  studio: { detail: [1.6, 5, 2, 22, 10, 6] },
};

export const sculpts = (q) => sculptFiles(Object.keys(FAR).map((n) => `artist-${n}`), q, (name) => new URL(`./atlantes/sculpts/${name}.vws`, import.meta.url));

const SPEC = {
  ids: [-1202918],
  colors: { wall: '#D9C9A0', trim: '#DCCFAC', plinth: '#8C5F56', roof: '#6C8577', statue: '#50575E' },
  levels: { plinth: H.plinth, base: H.string, cornice: H.wing - 1.5, entH: 1.5, top: H.wing },
  storeys: [
    { sill: 2.7, w: 1.8, h: 3.5, head: 'flat', sw: 0.2 },
    { sill: 10.0, w: 1.5, h: 3.0, head: 'flat', sw: 0.16 },
  ],
  bay: 4.6,
  // the walls drawn by atlantes/wall.js are left out here, the courtyards and the back are plain
  classOf: (e, hole) => (!hole && shown(e) ? 'party' : 'court'),
};
/** The walls a street sees: Millionnaya (south), the Winter Canal (east), the passage to the Small Hermitage (west), and the steps between them. */
const shown = (e) => e.normal[1] > 0.7 || (e.mid[0] > 50 && e.normal[0] > 0.7) || (e.mid[0] < -50 && e.normal[0] < -0.7) || (e.len < 3.5 && e.mid[1] > -30);

/** The outline of the street walls as runs of a kind, the two pavilions cut out of the long sides. */
function streets(ring) {
  const n = ring.length, E = ring.map((a, i) => { const b = ring[(i + 1) % n], len = Math.hypot(b[0] - a[0], b[1] - a[1]); return { a, b, len, normal: [-(b[1] - a[1]) / len, (b[0] - a[0]) / len], mid: [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2] }; });
  const south = E.filter((e) => e.normal[1] > 0.7 && e.len > 10).sort((p, q) => p.a[0] - q.a[0]);
  if (south.length < 3) return null;
  const [left, main, right] = [south[0], south.reduce((p, q) => (q.len > p.len ? q : p)), south[south.length - 1]], back = (p, d) => [p[0], p[1] - d];
  const runs = [], point = (e, t) => [e.a[0] + ((e.b[0] - e.a[0]) * t) / e.len, e.a[1] + ((e.b[1] - e.a[1]) * t) / e.len];
  for (const e of E) {
    if (!shown(e)) continue;
    if (e === left || e === right) runs.push({ a: e.a, b: e.b, kind: 'pavilion', seed: e === left ? 0 : 1 });
    else if (e === main) runs.push({ a: e.a, b: e.b, kind: 'wing', what: 'niche', skip: (x) => Math.abs(x - e.len / 2 - RUN.mid) < P.half + 1.2, seed: 1 });
    else if (Math.abs(e.normal[1]) > 0.7 || e.len < 3.5) runs.push({ a: e.a, b: e.b, kind: 'plain' });
    else if (e.normal[0] > 0 && Math.hypot(e.a[0] - right.b[0], e.a[1] - right.b[1]) < 0.5) runs.push({ a: e.a, b: point(e, DEEP), kind: 'pavilion', seed: 2 }, { a: point(e, DEEP), b: e.b, kind: 'wing', what: 'window' });
    // the west side of the left pavilion comes in two pieces of one line
    else if (e.normal[0] < 0 && e.mid[1] > -DEEP) { if (Math.abs(e.b[1] - left.a[1]) < 0.5) runs.push({ a: E.find((q) => q.normal[0] < -0.7 && Math.abs(q.b[1] - e.a[1]) < 0.5 && q !== e)?.a || e.a, b: e.b, kind: 'pavilion', seed: 2 }); } else runs.push({ a: e.a, b: e.b, kind: 'wing', what: e.normal[0] < 0 ? 'niche' : 'window', seed: Math.round(-e.mid[1]) });
  }
  const tower = (e, first) => { const w = runs.find((r) => r.kind === 'pavilion' && r.a !== e.a && Math.abs((r.a[0] + r.b[0]) / 2 - (first ? e.a : e.b)[0]) < 2), sw = e.a, se = e.b, d = DEEP; return first ? { ring: [w ? w.a : back(sw, d), sw, se, back(se, d)], open: 2, seen: [w ? w.a : back(sw, d), sw, se] } : { ring: [sw, se, w ? w.b : back(se, d), back(sw, d)], open: 2, seen: [sw, se, w ? w.b : back(se, d)] }; };
  return { runs, towers: [tower(left, true), tower(right, false)], main };
}

export function build(k, env) {
  const g = k.geo(env), o = env.outline(-1202918), S = o && streets(o.ring);
  const { mat } = buildBlock(k, g, env, S ? SPEC : { ...SPEC, classOf: undefined });
  if (!S) return g;
  streetWalls(k, g, { ...S, roof: mat.roof, artist: (q, name) => drawSculpt(q, env, `artist-${name}`, { far: FAR[name], height: 2.4 }) });
  // the mouldings of the wings, one line for walls that follow one another
  let line = null;
  const lines = [];
  for (const r of S.runs) { if (r.kind === 'pavilion') { line = null; continue; } if (line && Math.hypot(line[line.length - 1][0] - r.a[0], line[line.length - 1][1] - r.a[1]) < 0.1) line.push(r.b); else lines.push((line = [r.a, r.b])); }
  const e = S.main, u = [(e.b[0] - e.a[0]) / e.len, (e.b[1] - e.a[1]) / e.len], on = (x) => [e.a[0] + u[0] * x, e.a[1] + u[1] * x], mid = e.len / 2 + RUN.mid;
  for (const l of lines) {
    const i = l.indexOf(e.a);
    wingMouldings(k, g, l, i < 0 ? undefined : [[...l.slice(0, i + 1), on(mid - P.half + 0.2)], [on(mid + P.half - 0.2), ...l.slice(i + 1)]]);
  }
  g.push().at(e.a[0], 0, e.a[1]).rotY((Math.atan2(-u[1], u[0]) * 180) / Math.PI);
  porch(k, g, e.len / 2 + RUN.mid);
  g.pop();
  return g;
}

export function collision(c, env) {
  blockCollision(c, env, SPEC);
  // the porch, in the frame of the Millionnaya run
  const o = env.outline(-1202918);
  if (!o) return;
  const S = streets(o.ring);
  if (S) for (const { ring } of S.towers) { ring.forEach((p, i) => c.wall(p, ring[(i + 1) % 4], H.wing, H.pavilion)); c.floor(ring, H.pavilion); }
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
  const cx = best.len / 2 + RUN.mid;
  const deg = (Math.atan2(ux, uz) * 180) / Math.PI - 90;
  porchCollision(c, (x, z) => at(cx + x, z), deg);
}
