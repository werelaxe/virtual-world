/**
 * The stone giants of the city, sculpted by scripts/monuments/ and baked into `.vws` files: the ten atlantes of the New Hermitage
 * (atlantes-giants.js) in their porch (atlantes/plan.js, atlantes/portico.js), and the rivers and rostra of the Rostral Columns
 * (rostral-rivers-north.js, rostral-rivers-south.js over rostral-columns/rivers.js and plan.js), the nymphs, trophies, fasces and wreaths of
 * the Admiralty gate (admiralty-nymphs.js, admiralty/gate.js).
 */
import { describe, it, expect, vi } from 'vitest';
import { existsSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { buildLandmark } from '../src/world/landmark/build.js';
import { openSculpt, decodeSculpt, fromBase64 } from '../src/world/landmark/sculptFormat.js';
import { frameOf, toWorld } from '../src/world/landmark/frame.js';
import * as giants from '../src/cities/spb/landmarks/atlantes-giants.js';
import { P, GIANTS, RUN, before } from '../src/cities/spb/landmarks/atlantes/plan.js';
import * as columns from '../src/cities/spb/landmarks/rostral-columns.js';
import * as north from '../src/cities/spb/landmarks/rostral-rivers-north.js';
import * as south from '../src/cities/spb/landmarks/rostral-rivers-south.js';
import * as R from '../src/cities/spb/landmarks/rostral-columns/plan.js';
import * as nymphs from '../src/cities/spb/landmarks/admiralty-nymphs.js';
import * as admiralty from '../src/cities/spb/landmarks/admiralty.js';
import { GATE } from '../src/cities/spb/landmarks/admiralty/gate.js';
import { CUBE } from '../src/cities/spb/landmarks/admiralty/tower.js';

vi.setConfig({ testTimeout: 120000 });

const CONST = { origin: { lat: 59.93903, lon: 30.31577 }, curbHeight: 0.15, waterLevel: -2.6 };
const DIR = fileURLToPath(new URL('../src/cities/spb/landmarks/', import.meta.url));
const build = (id, lod, o = {}) => buildLandmark({ city: 'spb', id, lod, constants: CONST, ...o });
/** Every baked figure: its folder, the clay it comes from, its budgets. */
const ROS = 'rostral-columns/sculpts/';
const NYM = 'admiralty-nymphs/sculpts/';
const FILES = [
  { dir: 'atlantes/sculpts/', name: 'atlas', clay: 'atlas', near: 29000, lite: 13500, mid: 2800, far: 230 },
  ...['volga', 'neva', 'dnieper', 'volkhov'].map((name) => ({ dir: ROS, name, clay: `river/${name}`, near: 30100, lite: 12600, mid: 2750, far: 235 })),
  { dir: ROS, name: 'siren', clay: 'siren', near: 12000, lite: 5000, mid: 1100, far: 125 },
  { dir: ROS, name: 'rostrum-boar', clay: 'rostrum', near: 7700, lite: 3400, mid: 910, far: 100 },
  { dir: ROS, name: 'rostrum-mask', clay: 'rostrum', near: 6700, lite: 3000, mid: 810, far: 90 },
  { dir: NYM, name: 'nymphs', clay: 'nymphs', near: 36500, lite: 15800, mid: 3500, far: 285 },
  { dir: NYM, name: 'nymphs-left', clay: 'nymphs-left', near: 36500, lite: 15800, mid: 3500, far: 285 },
  { dir: NYM, name: 'trophies', clay: 'gate', near: 27500, lite: 11800, mid: 2700, far: 210, fine: true },
  { dir: NYM, name: 'fasces', clay: 'gate', near: 7100, lite: 3100, mid: 720, far: 45, fine: true },
  { dir: NYM, name: 'wreaths', clay: 'gate', near: 9100, lite: 3900, mid: 820, far: 45 },
];

describe('the baked giants', () => {
  for (const f of FILES) {
    it(`${f.name}: every level is there, sound and within its budget`, async () => {
      const dir = DIR + f.dir, recipe = JSON.parse(readFileSync(`${dir}${f.name}.sculpt.json`, 'utf8'));
      expect(recipe.name).toBe(f.name);
      expect(recipe.source).toContain(`scripts/monuments/${f.clay}.js`);
      expect(existsSync(fileURLToPath(new URL(`../scripts/monuments/${f.clay}.js`, import.meta.url)))).toBe(true);
      const far = decodeSculpt(fromBase64((await import(/* @vite-ignore */ `${dir}${f.name}.far.js`)).default));
      const read = async (l) => openSculpt(new Uint8Array(readFileSync(`${dir}${f.name}.${l}.vws`)));
      const levels = { near: await read('near'), lite: await read('lite'), mid: await read('mid'), far };
      for (const l in levels) {
        const { pos, nrm, idx, bounds } = levels[l];
        expect(idx.length / 3, l).toBeLessThanOrEqual(f[l]);
        expect(Math.max(bounds[4], bounds[4] - bounds[1]), l).toBeGreaterThan(recipe.height * (f.fine && (l === 'mid' || l === 'far') ? 0.87 : 0.97)); // what hangs on a wall is measured from the zero of its frame; `fine`: a crown, an axe on top that the coarse levels drop
        let bad = 0;
        for (let i = 0; i < pos.length; i++) if (!Number.isFinite(pos[i]) || !Number.isFinite(nrm[i])) bad++;
        for (let i = 0; i < nrm.length; i += 3) if (Math.abs(Math.hypot(nrm[i], nrm[i + 1], nrm[i + 2]) - 1) > 0.05) bad++;
        expect(bad, l).toBe(0);
      }
    });
  }
});

describe('the porch of the New Hermitage', () => {
  it('has ten giants, face to face in five openings, their backs to the piers', () => {
    expect(GIANTS.length).toBe(10);
    // each looks at another one who looks back
    for (const o of GIANTS) {
      const a = (o.ry * Math.PI) / 180, d = [Math.sin(a), Math.cos(a)];
      const mate = GIANTS.filter((q) => q !== o && Math.abs((q.x - o.x) * d[1] - (q.z - o.z) * d[0]) < 0.01 && (q.x - o.x) * d[0] + (q.z - o.z) * d[1] > 0).sort((p, q) => Math.hypot(p.x - o.x, p.z - o.z) - Math.hypot(q.x - o.x, q.z - o.z))[0];
      expect(mate, `${o.x} ${o.z}`).toBeTruthy();
      expect(Math.abs((((o.ry - mate.ry) % 360) + 360) % 360)).toBe(180);
      // and a person passes between the two pedestals
      expect(Math.hypot(mate.x - o.x, mate.z - o.z) - 2 * P.ped.d).toBeGreaterThan(1.8);
    }
  });

  it('stands on the wall of the map, and both models use one frame', () => {
    const f = frameOf(giants.meta, CONST), mid = [(RUN.a[0] + RUN.b[0]) / 2, (RUN.a[1] + RUN.b[1]) / 2];
    const [x, z] = toWorld(f, -RUN.mid, -2.7);
    expect(Math.hypot(x - mid[0], -z - mid[1])).toBeLessThan(0.02);
    expect(giants.meta.facing).toBeCloseTo(142.8, 0);
  });

  it('keeps its budgets with the giants, and without them', async () => {
    const own = {}, house = {};
    for (const lod of ['near', 'mid', 'far']) { own[lod] = await build('atlantes-giants', lod); house[lod] = await build('atlantes', lod); }
    expect(own.near.missing).toEqual([]);
    expect(own.near.tris).toBeLessThan(295000);
    expect(own.mid.tris).toBeLessThan(28500);
    expect(own.far.tris).toBeLessThan(2500);
    // the wall behind them has its pilasters, herms and artists: a street front of its own
    expect(house.near.tris).toBeLessThan(140000);
    expect(house.mid.tris).toBeLessThan(15000);
    expect(house.far.tris).toBeLessThan(2500);
    // from Palace Square, where both show their mid level, the two together cost less than half of what the porch with its kit giants did (88 292)
    expect(house.mid.tris + own.mid.tris).toBeLessThan(44000);
    // the hands lie on the beam, the wreaths touch it from below
    const top = P.floor + P.ped.h + P.ped.slab + 4.9;
    expect(own.near.bounds[4]).toBeGreaterThan(top - 0.05);
    expect(own.near.bounds[4]).toBeLessThan(top + 0.05);
    expect(top).toBeGreaterThan(P.floor + P.soffit);
  });

  it('shows the giants of the kit while the file is missing', async () => {
    const got = await build('atlantes-giants', 'near', { sculpts: { 'atlas.near': null } });
    expect(got.missing.length).toBeGreaterThan(0);
    expect(got.tris).toBeGreaterThan(40000);
  });

  it('puts every giant in the middle of his pedestal, clear of the stone behind him', async () => {
    const m = await openSculpt(new Uint8Array(readFileSync(`${DIR}atlantes/sculpts/atlas.near.vws`)));
    let z0 = 9, z1 = -9;
    for (let i = 0; i < m.count; i++) if (m.pos[i * 3 + 1] < 0.1) { z0 = Math.min(z0, m.pos[i * 3 + 2]); z1 = Math.max(z1, m.pos[i * 3 + 2]); }
    expect(P.back + z0 * P.scale).toBeGreaterThan(0.05);
    expect(P.back + z1 * P.scale).toBeLessThan(P.ped.d);
    expect(before(GIANTS[0], 1).every(Number.isFinite)).toBe(true);
  });
});

describe('the Rostral Columns', () => {
  it('stand where the map has them, and the rivers at their feet', () => {
    const f = frameOf(columns.meta, CONST);
    for (const [m, c] of [[north, R.COLS.north], [south, R.COLS.south]]) {
      const g = frameOf(m.meta, CONST), a = toWorld(f, c.x, c.z), b = toWorld(g, 0, 0);
      expect(Math.hypot(a[0] - b[0], a[1] - b[1])).toBeLessThan(0.02);
      expect(m.meta.facing).toBe(columns.meta.facing);
    }
  });

  it('put the women to the south and the men to the north, on both columns', () => {
    expect(R.COLS.north).toMatchObject({ woman: 'volga', man: 'dnieper' });
    expect(R.COLS.south).toMatchObject({ woman: 'neva', man: 'volkhov' });
    // three tiers on the shaft, each turned a quarter to the next; the sirens of the pedestal look the way of the middle one
    expect(R.TIERS.map((t) => t.turn)).toEqual([90, 0, 90]);
    for (const t of R.TIERS) expect(t.y - 2.5).toBeGreaterThan(R.H.drum);
  });

  it('keep their budgets, and the rivers sit on the slab', async () => {
    const got = {};
    for (const id of ['rostral-columns', 'rostral-rivers-north', 'rostral-rivers-south']) for (const lod of ['near', 'mid', 'far']) got[`${id} ${lod}`] = await build(id, lod);
    expect(got['rostral-columns near'].tris).toBeLessThan(20000);
    expect(got['rostral-columns mid'].tris).toBeLessThan(4500);
    expect(got['rostral-columns far'].tris).toBeLessThan(1000);
    for (const w of ['north', 'south']) {
      const g = (l) => got[`rostral-rivers-${w} ${l}`];
      expect(g('near').missing).toEqual([]);
      expect(g('near').tris).toBeLessThan(150000);
      expect(g('mid').tris).toBeLessThan(15000);
      expect(g('far').tris).toBeLessThan(1500);
      for (const l of ['near', 'mid', 'far']) for (const v of g(l).bounds) expect(Number.isFinite(v)).toBe(true);
    }
    for (const who of ['volga', 'neva', 'dnieper', 'volkhov']) {
      const m = await openSculpt(new Uint8Array(readFileSync(`${DIR}${ROS}${who}.near.vws`)));
      // the front foot stands on the step, no part of the stone hangs over its edge
      expect(R.H.slab - R.DROP[who] * R.CLAY).toBeGreaterThan(R.H.ledge);
      expect(m.bounds[5] * R.CLAY).toBeLessThan(R.STEP.out + 0.02);
      expect(m.bounds[2] * R.CLAY).toBeGreaterThan(-0.15);
    }
  });

  it('show the figures of the kit while the files are missing', async () => {
    const sculpts = Object.fromEntries(['volga', 'dnieper', 'siren', 'rostrum-boar', 'rostrum-mask'].map((n) => [`${n}.near`, null]));
    const got = await build('rostral-rivers-north', 'near', { sculpts });
    expect(got.missing.length).toBeGreaterThan(0);
    expect(got.tris).toBeGreaterThan(20000);
  });

  it('chain their bollards together on the terrace', () => {
    const b = R.bollards();
    expect(b.length).toBe(24);
    b.forEach(([x, z], i) => { const n = b[(i + 1) % b.length], d = Math.hypot(n[0] - x, n[1] - z); expect(d).toBeGreaterThan(0.9); expect(d).toBeLessThan(4.2); expect(Math.abs(x)).toBeLessThan(R.TER.x); expect(Math.abs(z)).toBeLessThan(R.TER.z); });
  });
});

describe('the gate of the Admiralty', () => {
  const X = [-1, 1].map((s) => CUBE.cx + s * GATE.nymphs.x), Z = CUBE.front + GATE.nymphs.z;
  /** Triangles of a build whose middle lies in a box, and the top of them. */
  const within = (m, [x0, y0, z0, x1, y1, z1]) => {
    const P = m.main.attributes.position.array || m.main.attributes.position, I = m.main.index.array || m.main.index; let n = 0, top = -1e9;
    for (let i = 0; i < I.length; i += 3) {
      const c = [0, 1, 2].map((k) => (P[I[i] * 3 + k] + P[I[i + 1] * 3 + k] + P[I[i + 2] * 3 + k]) / 3);
      if (c[0] > x0 && c[0] < x1 && c[1] > y0 && c[1] < y1 && c[2] > z0 && c[2] < z1) { n++; top = Math.max(top, c[1]); }
    }
    return { n, top };
  };

  it('has one frame with the tower, and measures that follow from one another', () => {
    expect(nymphs.meta.at).toEqual(admiralty.meta.at);
    expect(nymphs.meta.facing).toBe(admiralty.meta.facing);
    const [r0, r1] = GATE.band;
    expect(GATE.pass).toBeLessThan(r0);
    expect(r1).toBeLessThan(GATE.niche);
    expect(GATE.niche).toBeLessThan(GATE.arch);
    // the pedestals stand clear of the archivolt, the groups before the wall
    expect(GATE.nymphs.x - 1.525).toBeGreaterThan(GATE.arch);
    expect(GATE.nymphs.z).toBeGreaterThan(0.7 * GATE.nymphs.unit);
    // the panels of wreaths hang over the spheres and under the frieze
    expect(GATE.panel.y).toBeGreaterThan(GATE.spring + 2.451 * GATE.nymphs.unit);
    expect(GATE.panel.y + GATE.panel.h).toBeLessThan(16);
  });

  it('keeps its budgets, and the women stand on their slabs higher than a storey', async () => {
    const got = {};
    for (const lod of ['near', 'mid', 'far']) {
      const m = await build('admiralty-nymphs', lod);
      got[lod] = m.tris;
      expect(m.missing).toEqual([]);
      expect(m.bounds.every(Number.isFinite)).toBe(true);
      for (const x of X) {
        const over = within(m, [x - 1.9, GATE.spring + 0.02, Z - 1.8, x + 1.9, GATE.panel.y - 0.1, Z + 1.9]);
        expect(over.n, lod).toBeGreaterThan(lod === 'near' ? 30000 : lod === 'mid' ? 2500 : 200);
        expect(over.top, lod).toBeGreaterThan(GATE.spring + 4.8);
        expect(over.top, lod).toBeLessThan(GATE.spring + 5.4);
      }
    }
    expect(got.near).toBeLessThan(140000);
    expect(got.mid).toBeLessThan(got.near * 0.2);
    expect(got.far).toBeLessThan(2500);
  });

  it('shows the figures of the kit while the files are missing', async () => {
    const m = await build('admiralty-nymphs', 'near', { sculpts: Object.fromEntries(['nymphs', 'trophies', 'fasces', 'wreaths'].map((n) => [`${n}.near`, null])) });
    expect(m.tris).toBeLessThan(60000);
    for (const x of X) expect(within(m, [x - 1.9, GATE.spring + 0.02, Z - 1.8, x + 1.9, 13, Z + 1.9]).n).toBeGreaterThan(1500);
  });

  it('leaves the passage open, for the eye and for the walker', async () => {
    for (const lod of ['near', 'mid']) expect(within(await build('admiralty', lod), [CUBE.cx - GATE.pass + 0.25, 0.05, -11, CUBE.cx + GATE.pass - 0.25, GATE.spring - 0.1, 12.5]).n, lod).toBe(0);
    const boxes = [];
    nymphs.collision({ box: (b) => boxes.push(b) });
    expect(boxes.length).toBe(2);
    for (const b of boxes) {
      expect(Math.abs(b.x - CUBE.cx) - b.w / 2).toBeGreaterThan(GATE.pass + 1);
      expect(b.y1).toBe(GATE.spring);
    }
  });
});
