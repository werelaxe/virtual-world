/**
 * The Winter Canal (Зимняя канавка) and the Hermitage Theatre, docs/style/landmarks.md §4.2.
 *
 * - The arch-gallery by Felten, 1783 (OSM `-8092295`): over the canal's mouth a covered gallery on one flat arch
 *   joins the Old Hermitage to the theatre, three round-headed windows on each face, pale wall, granite at the
 *   foot. From Millionnaya the view runs under the humped bridges and through the arch to the Neva.
 * - The Hermitage Theatre, Quarenghi, 1783–1787 (`-1084724`): on the river a rusticated ground floor, above it a
 *   colonnade of Corinthian three-quarter columns between two ends with statues of poets in niches; wall
 *   `#B9D0B5`, columns white.
 * The canal itself, its embankments and bridges belong to the water and bridge layers.
 */
import { buildBlock, blockCollision } from '../../../world/landmark/ext/palace-square/block.js';
import { entProfile, win } from '../../../world/landmark/ext/palace-square/classic.js';

export const meta = {
  id: 'winter-canal',
  name: 'Зимняя канавка и Эрмитажный театр',
  replaces: [-1084724, -8092295],
  at: { lat: 59.94262, lon: 30.31695 },
  facing: 324,
  ground: 'curb',
  radius: 110,
  height: 24,
  flood: { color: '#FFE2B8', strength: 1.0 },
  studio: { detail: [0.8, 7, -21, 38, 8, 4] },
};

const GALLERY = -8092295, THEATRE = -1084724;
const L = { plinth: 1.0, base: 8.0, cornice: 19.0, entH: 2.4, top: 22.4 };
/** The gallery: the arch springs just above the embankment, the body to a cornice at 13.6 m. */
const G = { spring: 1.0, rise: 3.4, cornice: 13.6, top: 15.6, wall: '#E5D9B8' };

const spec = (env) => {
  const gal = env.outline(GALLERY);
  return {
    ids: [THEATRE],
    neighbours: gal ? [gal.ring] : [],
    colors: { wall: '#B9D0B5', trim: '#F2EFE6', plinth: '#A8938B', roof: '#6B7473', statue: '#35342F' },
    levels: L,
    storeys: [
      { sill: 2.4, w: 1.7, h: 3.4, head: 'round', sw: 0 },
      { sill: 9.6, w: 1.7, h: 3.8, head: 'flat', sw: 0.17, cornice: true },
      { sill: 15.3, w: 1.5, h: 2.0, head: 'flat', sw: 0.13 },
    ],
    bay: 4.4,
    order: { order: 'corinthian', y: L.base + 0.4, h: L.cornice - L.base - 0.4, d: 1.0, stand: 0.36 },
    // the river front and the Millionnaya side are shown; the canal side too; the east side meets the barracks
    classOf: (e) => (Math.abs(e.normal[1]) > 0.7 ? 'front' : e.normal[0] > 0.7 ? 'front' : e.normal[0] < -0.7 ? 'court' : null),
    courtMin: 30,
    // the colonnade between the two ends of the river front
    columns: (e, xs, bw) => {
      if (e.normal[1] < 0.7 || xs.length < 9) return null;
      const out = [];
      for (let j = 3; j <= xs.length - 3; j++) out.push({ x: xs[0] - bw / 2 + j * bw });
      return out;
    },
    // statues of poets in niches on the first floor of the ends
    skipWindows: (e, xs) => (e.normal[1] < 0.7 || xs.length < 9 ? null : (i, j) => (j === 1 && (i < 3 || i >= xs.length - 3) && (i === 1 || i === xs.length - 2) ? 'niche' : null)),
  };
};

export function build(k, env) {
  const g = k.geo(env);
  buildBlock(k, g, env, spec(env));
  const gal = env.outline(GALLERY);
  if (gal) gallery(k, g, gal.ring);
  return g;
}

/** The arch-gallery over the canal's mouth. */
function gallery(k, g, ring) {
  const K = k.KIND;
  const xs = ring.map((p) => p[0]), zs = ring.map((p) => p[1]);
  const xa = Math.min(...xs), xb = Math.max(...xs), zb = Math.min(...zs), zf = Math.max(...zs);
  const cx = (xa + xb) / 2, span = xb - xa - 2.6;
  const wall = k.M.plaster(G.wall), trim = k.mat(K.plaster, '#F2EFE6'), granite = k.M.granitePinkBlocks;
  const crown = G.spring + G.rise;
  const low = -2.9; // below the canal's water (2.75 m under the embankment)
  // the face polygon with the flat arch cut from its foot
  const face = (n) => {
    const pts = [[xa, low], [cx - span / 2, low], [cx - span / 2, G.spring]];
    for (const p of k.archPoints(span, G.rise, n)) pts.push([cx + p[0], G.spring + p[1]]);
    pts.push([cx + span / 2, G.spring], [cx + span / 2, low], [xb, low], [xb, G.cornice], [xa, G.cornice]);
    return pts;
  };
  for (const [z, ry] of [[zf, 0], [zb, 180]]) {
    g.push().at(ry ? 2 * cx : 0, 0, z).rotY(ry);
    // (mirrored for the back: x' = 2cx − x keeps the arch on the axis)
    const winX = [-5.2, 0, 5.2].map((d) => cx + d);
    g.mat(wall);
    g.face(face(g.seg(12, 6, 4)).map((p) => [p[0], p[1], 0]), {
      concave: true,
      holes: g.near ? winX.map((x) => k.openingOutline({ x, y: 7.2, w: 2.1, h: 4.4, head: 'round' }, g.seg(10, 6)).map((p) => [p[0], p[1], 0])) : undefined,
    });
    if (!g.far) {
      for (const x of winX) win(k, g, { w: 2.1, h: 4.4, x, y: 7.2, head: 'round', sw: 0.18, sp: 0.07, trimMat: trim, bars: [2, 4], lit: 0.25 });
      // granite voussoirs of the arch and the springers, the band under the windows
      g.mat(granite);
      const arc = [[cx - span / 2, G.spring - 0.01]];
      for (const p of k.archPoints(span, G.rise, g.seg(12, 6))) arc.push([cx + p[0], G.spring + p[1]]);
      arc.push([cx + span / 2, G.spring - 0.01]);
      k.sweepV(g, { path: arc, profile: [[0, 0], [0.22, 0], [0.22, 1.1], [0, 1.1]], z: 0, caps: true });
      g.quad([xa, low, 0.01], [cx - span / 2, low, 0.01], [cx - span / 2, G.spring, 0.01], [xa, G.spring, 0.01]);
      g.quad([cx + span / 2, low, 0.01], [xb, low, 0.01], [xb, G.spring, 0.01], [cx + span / 2, G.spring, 0.01]);
      k.box(g, { w: 1.1, h: 1.5, d: 0.4, x: cx, y: crown - 0.2, z: 0.2, open: 'k' });
      g.mat(trim);
      k.box(g, { w: xb - xa, h: 0.35, d: 0.22, x: cx, y: 6.4, z: 0.11, open: 'k' });
      k.sweep(g, { path: [[xa, -0.4], [xa, 0], [xb, 0], [xb, -0.4]], profile: entProfile(1.6, 0.55, g.mid), y: G.cornice - 0.1, caps: true });
    } else {
      g.mat({ pattern: k.PATTERN.windows, param: Math.round(0.45 * 15) * 16 + Math.round(0.65 * 15) });
      g.quad([cx - 7.8, 6.6, 0.02], [cx + 7.8, 6.6, 0.02], [cx + 7.8, 12.0, 0.02], [cx - 7.8, 12.0, 0.02], [[0, 0.1], [3, 0.1], [3, 1.1], [0, 1.1]]);
    }
    // the parapet over the cornice
    g.mat(wall);
    g.quad([xa, G.cornice + 1.5, 0], [xb, G.cornice + 1.5, 0], [xb, G.top, 0], [xa, G.top, 0]);
    g.pop();
  }
  if (g.far) return;
  // the soffit of the flat arch, the roof
  g.push().mat(granite);
  k.vault(g, { w: span, rise: G.rise, z0: zf, z1: zb, x: cx, y: G.spring });
  g.mat(k.M.roof('#6B7473'));
  g.face(ring.map((p) => [p[0], G.top - 0.3, p[1]]), { concave: true });
  g.pop();
}

export function collision(c, env) {
  blockCollision(c, env, spec(env));
  const gal = env.outline(GALLERY);
  if (gal) c.floor(gal.ring, G.top - 0.3);
}
