/**
 * `kit-demo`: a studio-only model that shows every element of the landmark kit in one place (`npm run lm --
 * kit-demo`). It is not part of any city (registry.js lists it as a demo). Read it as a catalogue of calls.
 *
 * Layout, seen from the front (+z), left to right: five temple fronts (Tuscan, Doric, Ionic, Corinthian,
 * Composite); a composed palace front with risalit, rustication, pilasters, cornice and balustrade with vases;
 * a domed rotunda on a drum with a lantern; a spire with the angel; an old Russian church with kokoshniks, a
 * tent roof and onion domes. In front: a rider on a horse, lions, a sphinx, a griffin, an eagle, a quadriga, a
 * trophy, vases, an arcade, a colonnade, stairs, a niche, a vault, a plaque with text and a clock.
 */

export const meta = {
  id: 'kit-demo',
  name: 'Каталог элементов',
  at: { e: 0, n: 0 },
  facing: 180,
  radius: 90,
  height: 60,
  studio: { detail: [-14, 3, 40, 22, 15, 10] },
};

export function build(k, env) {
  const g = k.geo(env);
  const M = k.M;

  /* -------------------------------------------------- five temple fronts, one per order (x -110 .. -40) */
  const orders = ['tuscan', 'doric', 'ionic', 'corinthian', 'composite'];
  orders.forEach((order, i) => {
    const x = -104 + i * 15.5;
    g.push().at(x, 0, -6);
    // the cella behind the portico
    g.mat(M.plaster('#E8D9B5'));
    g.box({ w: 12, h: 9.5, d: 10, z: -5 });
    g.mat(M.trim);
    g.portico({ x: 0, y: 0, z: 0, w: 9, n: 4, depth: 3.2, order, h: 7, steps: 3, pediment: true, roofMat: M.roofGrey, fluted: order !== 'tuscan' });
    g.text({ text: order.toUpperCase(), h: 0.35, x: 0, y: 1.2, z: 3.9, mat: M.flat('#2A2622') });
    g.pop();
  });

  /* ------------------------------------------------------- a palace front with a risalit (x -30 .. 22) */
  g.push().at(-4, 0, -4);
  const path = k.planLine([-26, 0], [26, 0], [{ at: 26, w: 14, proj: 2 }]);
  g.mat(M.yellow);
  const f = g.facade({
    path,
    y: 0,
    bay: 3.4,
    margin: 0.8,
    plinth: { h: 0.8, proj: 0.12, mat: M.granitePinkBlocks },
    storeys: [
      { h: 5, mat: M.rustic('#E8CC78', 0.5), window: { w: 1.4, h: 2.4, sill: 1.2, head: 'round', keystone: true }, belt: { h: 0.4, proj: 0.18 } },
      { h: 6, mat: M.yellow, window: { w: 1.5, h: 3, sill: 0.9, surround: 'architrave', pediment: 'triangle' } },
      { h: 4.2, mat: M.yellow, window: { w: 1.4, h: 1.9, sill: 0.8, surround: 'band' } },
    ],
    trimMat: M.trim,
    order: { order: 'corinthian', from: 1, to: 2, type: 'half', where: (j, bays, seg) => seg === 2 },
    cornice: { h: 1.5, proj: 0.9, entablature: true, dentils: true },
    parapet: { type: 'balustrade', h: 1.1 },
    each: ({ seg, bay, bays, storey }) => (storey === 0 && seg === 2 && bay === (bays - 1) / 2 ? { door: { w: 2.2, h: 3.8, head: 'round' } } : undefined),
  });
  g.mat(M.roofGreen);
  g.box({ w: 52, h: 2.5, d: 12, y: f.wallTop - 0.2, z: -6.5 });
  g.mat(M.trim);
  for (const [x, z, deg] of f.posts || []) {
    g.push().at(x, f.top - 0.05, z).rotY(deg);
    g.vase({ h: 1.2, type: 'flame', flameMat: M.gold });
    g.pop();
  }
  g.mat(M.yellow);
  g.box({ w: 52, h: f.wallTop, d: 12, z: -6.2, open: 'f' });
  g.pop();

  /* ------------------------------------------------------- a rotunda: drum, dome, lantern (x 40) */
  g.push().at(42, 0, -10);
  g.mat(M.plaster('#EDE6D6'));
  g.stylobate({ w: 22, d: 22, n: 3, rise: 0.18, run: 0.4 });
  g.cyl({ r: 9, h: 9, y: 1.1, segments: g.seg(48, 24, 12) });
  g.colonnade({ path: circle(10.6, 16), closed: true, n: 16, order: 'ionic', h: 8, y: 1.1, entablature: { h: 1.3 }, mat: M.trim });
  const dr = g.drum({ r: 7, h: 5, n: 12, y: 10.4, mat: M.plaster('#EDE6D6'), trimMat: M.trim, pilasters: { order: 'tuscan', w: 0.6 } });
  g.push().at(0, dr.top, 0);
  const d = g.dome({ type: 'hemisphere', r: 7.4, h: 7, mat: M.goldRibs(24), top: 1.5 });
  g.pop();
  g.push().at(0, d.top, 0);
  g.lantern({ r: 1.5, h: 2.6, n: 8, finial: 'cross', finialH: 2.4, mat: M.trim, domeMat: M.gold, finialMat: M.gold });
  g.pop();
  g.pop();

  /* ------------------------------------------------------- a spire on a tower (x 68) */
  g.push().at(68, 0, -8);
  g.mat(M.plaster('#E9D9A6'));
  g.box({ w: 8, h: 18, d: 8 });
  g.entablature({ path: k.rectPath(8, 8), closed: true, y: 18, h: 1.2, order: 'doric', mat: M.trim });
  g.mat(M.plaster('#E9D9A6'));
  g.cyl({ r: 3.2, h: 6, y: 19.2, sides: 8 });
  g.spire({ r: 2.6, h: 26, sides: 8, y: 25.2, ball: 0.5, finial: 'angel', finialH: 3.2, mat: M.gold, finialMat: M.gold, bands: [0.3, 0.6] });
  g.pop();

  /* ------------------------------------------------------- an old Russian church (x 92) */
  g.push().at(93, 0, -8);
  g.mat(M.brickOf('#9A4E3A'));
  g.box({ w: 12, h: 10, d: 12 });
  g.kokoshnikRing({ r: 6, n: 4, h: 2.4, y: 10, mat: M.plaster('#F0EADB'), rows: 2 });
  g.mat(M.brickOf('#9A4E3A'));
  g.cyl({ r: 3, h: 4, y: 10, sides: 8 });
  g.tentRoof({ r: 3.2, h: 11, y: 14, sides: 8, dormers: [0.25, 0.55], mat: M.roofGreen, finial: 'cross', finialH: 2 });
  for (const [x, z] of [[-4.8, 4.8], [4.8, 4.8], [-4.8, -4.8], [4.8, -4.8]]) {
    g.push().at(x, 10, z);
    g.mat(M.plaster('#F0EADB'));
    g.cyl({ r: 1.1, h: 2.2, segments: g.seg(16, 8, 6) });
    g.dome({ type: 'onion', r: 1.1, y: 2.2, mat: M.glazed('#2E6E9E'), twist: x > 0 ? 90 : 0, paint: x < 0 && z > 0 ? (a) => (Math.floor(a * 12) % 2 ? M.glazed('#2E6E9E') : M.glazed('#E8E2C8')) : undefined });
    g.pop();
  }
  g.door({ w: 2, h: 3.2, head: 'round', x: 0, y: 0, z: 6 });
  g.pop();

  /* ------------------------------------------------------- sculpture and street pieces (front row) */
  // a rider on a horse on a granite pedestal
  g.push().at(-14, 0, 28);
  g.mat(M.graniteRed);
  g.box({ w: 3.4, h: 3, d: 6.6 });
  g.mat(M.bronze).flood(1.3);
  g.push().at(0, 3, 0);
  g.rider({ h: 2.4, pose: 'rear', rider: { pose: 'command', cloak: true } });
  g.pop();
  g.plaque({ w: 2.2, h: 0.9, x: 0, y: 1.1, z: 3.3, mat: M.graniteGrey, text: 'ПЕТРУ ПЕРВОМУ\nЕКАТЕРИНА ВТОРАЯ', textMat: M.gold });
  g.pop();

  const zoo = [
    ['lion', -32, { h: 1.3, pose: 'stand', ball: true }, M.marbleOf('#D8D4CA')],
    ['lion', -26, { h: 1.0, pose: 'lie' }, M.graniteGreyRough],
    ['sphinx', 0, { l: 4.5, crown: true }, M.graniteRed],
    ['griffin', 8, { h: 1.2, wingMat: M.gold }, M.iron],
    ['eagle', 14, { h: 1.4, heads: 2, crown: true }, M.bronze],
    ['trophy', 20, { h: 2.4 }, M.bronze],
    ['vase', 25, { h: 1.6, type: 'urn' }, M.marble],
    ['vase', 28, { h: 1.2, type: 'bowl' }, M.marble],
    ['vase', 31, { h: 1.5, type: 'amphora' }, M.patina],
  ];
  for (const [what, x, o, m] of zoo) {
    g.push().at(x, 0, 30).mat(M.limestone);
    g.box({ w: what === 'sphinx' ? 2.2 : 1.6, h: 1.2, d: what === 'sphinx' ? 5 : 1.6 });
    g.mat(m).at(0, 1.2, 0);
    g[what](o);
    g.pop();
  }
  // figures in several poses
  ['stand', 'contrapposto', 'blessing', 'victory', 'trumpet', 'orant'].forEach((pose, i) => {
    g.push().at(-46 + i * 2.6, 0, 22).mat(M.marble);
    g.figure({ h: 2.1, pose, plinth: 0.5, female: i % 2 === 1, wings: pose === 'victory' || pose === 'trumpet', holdR: pose === 'victory' ? 'wreath' : pose === 'trumpet' ? 'trumpet' : undefined });
    g.pop();
  });
  // a quadriga
  g.push().at(40, 0, 26);
  g.mat(M.graniteGreyRough);
  g.box({ w: 8, h: 2, d: 6 });
  g.mat(M.patina).flood(1.2);
  g.push().at(0, 2, 0);
  g.quadriga({ h: 1.9, horses: 4 });
  g.pop();
  g.pop();
  // a relief, a wreath and a garland on a wall
  g.push().at(58, 0, 22);
  g.mat(M.plaster('#D9CDB0'));
  g.box({ w: 10, h: 5, d: 0.8, z: -0.4 });
  g.mat(M.bronze);
  g.relief({ w: 6, h: 2.2, y: 1.8, z: 0, seed: 3 });
  g.push().at(-4, 3.2, 0.1);
  g.wreath({ r: 0.45, thick: 0.08 });
  g.pop();
  g.garland([-4.6, 4.6, 0.1], [4.6, 4.6, 0.1], 0.5, 0.09);
  g.clock({ r: 0.55, x: 4, y: 3.1, z: 0.02, numerals: 'roman', rimMat: M.gold });
  g.pop();

  /* ------------------------------------------------------- arcade, colonnade, balustrade, stairs */
  g.push().at(78, 0, 24);
  g.mat(M.plaster('#E6D2A2'));
  g.arcade({ w: 16, h: 7, n: 4, depth: 1.2, archivolt: { w: 0.35, proj: 0.08 }, imposts: true, keystones: true, through: true });
  g.mat(M.trim);
  g.balustrade({ w: 16, y: 7, z: 0.6, h: 1.0, pedestals: 4 });
  g.pop();
  g.push().at(100, 0, 22);
  g.mat(M.granitePink);
  g.stairs({ w: 6, n: 8, rise: 0.15, run: 0.35, z: 4 });
  g.mat(M.trim);
  g.colonnade({ w: 10, n: 5, order: 'doric', h: 5, y: 1.2, z: -1, entablature: { h: 0.9, triglyphs: true }, fluted: true });
  g.mat(M.ashlar('#C9B48A', 0.45));
  g.box({ w: 12, h: 7, d: 1, y: 0, z: -4 });
  g.mat(M.plaster('#E6D2A2'));
  g.niche({ w: 1.6, h: 3.2, depth: 0.6, x: -3.5, y: 1.5, z: -3.5 });
  g.pop();
  g.push().at(-60, 0, 30);
  g.mat(M.plaster('#E8DFC8', 0));
  g.vault({ w: 5, rise: 2.5, z0: -3, z1: 3, y: 3 });
  g.box({ w: 0.8, h: 3, d: 6, x: -2.9 });
  g.box({ w: 0.8, h: 3, d: 6, x: 2.9 });
  g.mat(M.ashlar('#B8B4AA', 0.4));
  g.wall({ path: [[-8, -3.2], [8, -3.2]], h: 6 });
  g.pop();
  return g;
}

function circle(r, n) {
  const out = [];
  for (let i = 0; i < n; i++) {
    const a = (-i / n) * 2 * Math.PI;
    out.push([r * Math.sin(a), r * Math.cos(a)]);
  }
  return out;
}
