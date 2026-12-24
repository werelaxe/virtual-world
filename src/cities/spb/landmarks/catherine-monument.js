/**
 * Памятник Екатерине II in the garden of Ostrovsky Square (1873; M. Mikeshin; the empress by M. Chizhov, the nine by M. Chizhov and
 * A. Opekushin). Dossier: docs/style/landmarks.md §4.3 (row `catherine-monument`) [S: ru.wikipedia «Памятник Екатерине II
 * (Санкт-Петербург)»]; all the rest was measured on photographs of the monument (Commons), three of them with solved cameras:
 * - a platform of red-brown granite, 13.8 m across [M], four flights of four steps between piers on the diagonals; a drum with the
 *   bronze table; a bell of dark speckled granite; the bronze ring with the names;
 * - round a core of polished stone, on a bronze bench, the nine persons of her reign: Rumyantsev with the marshal's baton, Potemkin
 *   with his foot on a turban, Suvorov bent to them over the scroll of a bracket; Bezborodko and Betskoy over the plan of the
 *   Foundling Hospital; Chichagov with a spy-glass and a flag, Orlov-Chesmensky with a chart and a Turkish horsetail underfoot;
 *   Derzhavin standing with an open book, Dashkova bent over hers;
 * - between them four brackets: scrolls with acanthus and bands of beads up to capitals, garlands, in front the cartouche with her
 *   cipher under the great crown; a cornice of bound laurel;
 * - the empress, 4.35 m [S:W], in a mantle with ermine that falls over the cornice, the sceptre in her right hand, a wreath in the left;
 * - round it the ring of bollards and chain, the hoop fence of the bed, and the four candelabra.
 * 13.7 m in all on the photographs (the ≈ 15 m of the dossier was an estimate).
 *
 * The figures and the bronze ornaments are sculpted in clay by scripts/monuments/catherine.js and baked (landmark/README.md §11); a kit
 * figure stands in while a file is missing.
 *
 * Local frame: origin = the OSM memorial node (planar 1181.74, −631.19) on the garden ground; +z = 13° (towards Nevsky, where the
 * empress looks), +x = her left.
 */
import { drawSculpt, sculptFiles } from '../../../world/landmark/sculpt.js';
import { statue } from '../../../world/landmark/ext/monuments/figures.js';
import { H, R, STEPS, PIER, circle, platform, bell, core, table } from './catherine-monument/stone.js';
import { BED, CHAIN, LAMPS, LANTERN, lanterns, turnOf, chain, hoops, bed, candelabrum } from './catherine-monument/garden.js';
import rumyantsev from './catherine-monument/sculpts/rumyantsev.far.js';
import potemkin from './catherine-monument/sculpts/potemkin.far.js';
import suvorov from './catherine-monument/sculpts/suvorov.far.js';
import bezborodko from './catherine-monument/sculpts/bezborodko.far.js';
import betskoy from './catherine-monument/sculpts/betskoy.far.js';
import chichagov from './catherine-monument/sculpts/chichagov.far.js';
import orlov from './catherine-monument/sculpts/orlov.far.js';
import derzhavin from './catherine-monument/sculpts/derzhavin.far.js';
import dashkova from './catherine-monument/sculpts/dashkova.far.js';
import catherine from './catherine-monument/sculpts/catherine.far.js';
import bracket from './catherine-monument/sculpts/bracket.far.js';
import swag from './catherine-monument/sculpts/swag.far.js';
import cartouche from './catherine-monument/sculpts/cartouche.far.js';

const FAR = { rumyantsev, potemkin, suvorov, bezborodko, betskoy, chichagov, orlov, derzhavin, dashkova, catherine, bracket, swag, cartouche };

export const meta = {
  id: 'catherine-monument',
  name: 'Памятник Екатерине II',
  replaces: [],
  at: { e: 1181.74, n: -631.19 },
  facing: 13,
  ground: 'curb',
  radius: 21,
  height: 13.8,
  nearTo: 80,
  midTo: 380,
  seasons: [BED.pansies, BED.summer, BED.empty],
  // the memorial and the plain chain of the map on the platform, the plain lanterns where the candelabra stand
  clear: [{ x: 0, z: 0, r: 10.4, props: true, barriers: true }, ...LAMPS.map(([x, z]) => ({ x, z, r: 1.5, props: ['lamp'], barriers: false }))],
  flood: { color: '#FFE0B4', strength: 0.85 },
  lamps: LAMPS.flatMap((p) => lanterns(p, turnOf(p)).map(([x, y, z]) => ({ x, y: y + LANTERN.light, z, I: 38, R: 24 }))),
  studio: { detail: [0, 6.3, 0, 8.6, 20, 2] },
};

export const sculpts = (q) => sculptFiles(Object.keys(FAR), q, (n) => new URL(`./catherine-monument/sculpts/${n}.vws`, import.meta.url));

/** The nine at their azimuths (degrees from the front towards +x); `sit`, `lady`, `boots`: what the kit figure that stands in needs. */
export const NINE = [
  { name: 'rumyantsev', az: -25, sit: true }, { name: 'potemkin', az: 10, sit: true }, { name: 'suvorov', az: 52, boots: true },
  { name: 'bezborodko', az: 88, sit: true }, { name: 'betskoy', az: 118, sit: true }, { name: 'chichagov', az: 163, sit: true },
  { name: 'orlov', az: 207, sit: true }, { name: 'derzhavin', az: 246 }, { name: 'dashkova', az: 288, sit: true, lady: true },
];

function materials(k) {
  const K = k.KIND;
  return {
    // night: the floodlights stand low in the bed; the dark granite must stay dark under them and the bronze glow above it
    paving: k.mat(K.stone, '#A79B93', { flood: 0.25 }),
    red: k.mat(K.stone, '#66564F', { flood: 0.4 }),
    redPolished: k.mat(K.polished, '#5A463E', { flood: 0.45 }),
    dark: k.mat(K.polished, '#47443F', { flood: 0.5 }),
    core: k.mat(K.polished, '#34383A', { flood: 0.5 }),
    grey: k.mat(K.stone, '#8D857D', { flood: 0.2 }),
    bronze: k.mat(K.patina, '#4C524B', { flood: 0.65 }),
    letters: k.mat(K.bronze, '#7B7C6C', { flood: 0.8 }),
    iron: k.mat(K.iron, '#26292A', { flood: 0.1 }),
    glass: k.mat(K.lamp, '#E4E2D6', { flood: 1 }),
    earth: k.mat(K.stone, '#4A3E33', { flood: 0.25 }), leaf: k.mat(K.flat, '#46592F', { flood: 0.25 }), silver: k.mat(K.flat, '#9DAA9C', { flood: 0.3 }), wine: k.mat(K.flat, '#4B1C2A', { flood: 0.3 }),
    crimson: k.mat(K.flat, '#8F1840', { flood: 0.3 }), lilac: k.mat(K.flat, '#9C80B6', { flood: 0.3 }), white: k.mat(K.flat, '#DAD6DC', { flood: 0.3 }),
  };
}

/** What stands for a sculpt that is missing or still on its way. */
function standIn(g, q) {
  if (q.name === 'catherine') return statue(g, { h: 4.35, female: true, detail: 'low', robe: 'long', hair: 'bun', bulk: [1.18, 1.12], cloak2: { range: [0.85, 5.43], top: 0.81, hem: 0, ease: 0.03, folds: 14, amp: 0.022, fur: true, flare: 0.3, seed: 17, arms: [] }, pose: { base: 'stand', armR: [22, 24, 30], armL: [30, 36, 62], look: 0 }, holdR: { type: 'sceptre', dir: [-0.1, 1, 0.15], h: 0.34 }, seed: 1873 });
  if (q.name === 'bracket') return g.lathe({ profile: [[0.4, 0], [0.4, 0.95], [0.12, 1.4], [0.12, 3.3]], segments: 5, z: 1.45 });
  if (q.name === 'swag') return g.garland([-0.55, 3, 1.05], [0.55, 3, 1.05], 0.35, 0.05);
  if (q.name === 'cartouche') { g.ball({ rx: 0.45, ry: 0.6, rz: 0.12, y: 3.05, z: 1.36 }); return g.ball({ r: 0.24, y: 4.15, z: 1.34 }); }
  const h = 3.2; // a seated kit figure is as tall standing, its feet lie above its origin
  g.at(0, q.sit ? -0.205 * h : 0, q.sit ? 1.5 : 1.95);
  return statue(g, { h, detail: 'low', female: !!q.lady, robe: q.lady ? 'long' : 'coat', coatLen: q.sit ? 0.12 : 0.27, hair: q.lady ? 'bun' : 'short', wig: !q.lady, boots: !!q.boots, bulk: [1.1, 1.08], pose: q.sit ? { base: 'seated', armR: [30, 20, 60], armL: [26, 30, 66], look: 0, bow: 6 } : { base: 'stand', armR: [20, 22, 40], armL: [30, 26, 60], look: 0 }, seed: q.az + 1000 });
}

/** One sculpt, or what stands for it. */
function draw(g, env, q, y, az = 0) {
  g.push().at(0, y, 0).rotY(az);
  if (!drawSculpt(g, env, q.name, { far: FAR[q.name], height: q.h || 3.2 })) g.withLod(g.near ? 'mid' : 'far', () => standIn(g, q));
  g.pop();
}

export function build(k, env) {
  const g = k.geo(env), M = materials(k);
  platform(g, M);
  bell(g, M);
  core(g, M);
  table(g, M);
  chain(g, M);
  hoops(g, M);
  bed(g, M, env);
  for (const p of LAMPS) { g.push().at(p[0], 0, p[1]); candelabrum(g, M, turnOf(p)); g.pop(); }
  g.mat(M.bronze).ao(1);
  for (const q of NINE) draw(g, env, q, H.plate, q.az);
  for (const a of [45, 135, 225, 315]) draw(g, env, { name: 'bracket' }, H.plate, a);
  if (!g.far) for (const a of [0, 90, 270]) draw(g, env, { name: 'swag' }, H.plate, a); // at the back the train hangs before the core
  draw(g, env, { name: 'cartouche' }, H.plate);
  draw(g, env, { name: 'catherine', h: 4.4 }, H.feet);
  return g;
}

export function collision(c) {
  for (let i = 0, y = 0; i < STEPS.length; i++) {
    const [r, top] = STEPS[i];
    c.ring(circle(r, 24), y, top);
    c.floor(circle(r, 24), top);
    y = top;
  }
  for (const a of [45, 135, 225, 315]) {
    const d = (R.drum + PIER.r) / 2, s = Math.sin((a * Math.PI) / 180), o = Math.cos((a * Math.PI) / 180);
    c.box({ x: s * d, z: o * d, w: PIER.half * 2, d: PIER.r - R.drum, deg: a, y0: 0, y1: H.foot, top: true });
  }
  c.ring(circle(R.drum, 24), H.foot, H.drum);
  c.floor(circle(R.drum, 24), H.drum);
  c.ring(circle(2.4, 20), H.drum, H.plate);
  c.floor(circle(R.plate, 20), H.plate);
  c.ring(circle(1.5, 16), H.plate, H.cornice);
  c.floor(circle(1.3, 16), H.cornice);
  // bollards; the chain is knee-high, a walker steps over it
  for (let i = 0; i < CHAIN.n; i++) { const a = ((CHAIN.from + (i * 360) / CHAIN.n) * Math.PI) / 180; c.cylinder({ x: Math.sin(a) * CHAIN.r, z: Math.cos(a) * CHAIN.r, r: 0.19, n: 6, y0: 0, y1: 0.55 }); }
  for (const [x, z] of LAMPS) { c.cylinder({ x, z, r: 1.22, n: 12, y0: 0, y1: 0.45 }); c.cylinder({ x, z, r: 0.7, n: 8, y0: 0.45, y1: 2 }); c.cylinder({ x, z, r: 0.2, n: 6, y0: 2, y1: 5 }); }
}
