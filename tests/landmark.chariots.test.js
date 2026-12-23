/**
 * The chariot groups on the roofs: Glory over the arch of the General Staff, Victory on the Narva Gate, Apollo on the
 * Alexandrinsky Theatre, with the statues of the same three fronts. Sculpted by scripts/chariots/ and baked into `.vws`; and
 * `quadriga` and `trophy` of the kit (kit/chariot/). The files and their recipes, the models with and without them, their
 * budgets, and that every figure stands on the pedestal the building makes for it.
 */
import { describe, it, expect, vi } from 'vitest';
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { createKit } from '../src/world/landmark/kit/index.js';
import { buildLandmark } from '../src/world/landmark/build.js';
import { loadSidecar } from '../src/world/landmark/registry.js';
import { frameOf, outlineOf } from '../src/world/landmark/frame.js';
import { openSculpt, decodeSculpt, fromBase64 } from '../src/world/landmark/sculptFormat.js';
import * as layout from '../src/cities/spb/landmarks/chariots/layout.js';
import points from '../src/cities/spb/landmarks/chariots/sculpts/points.js';
import { rings } from '../src/cities/spb/landmarks/chariots/draw.js';
import * as staff from '../src/cities/spb/landmarks/general-staff.js';
import { SECOND_RING, archCollision } from '../src/cities/spb/landmarks/general-staff/arch.js';
import * as staffChariot from '../src/cities/spb/landmarks/general-staff-chariot.js';
import * as staffArms from '../src/cities/spb/landmarks/general-staff-arms.js';
import * as gate from '../src/cities/spb/landmarks/narva-gate.js';
import * as gateGroup from '../src/cities/spb/landmarks/narva-gate-group.js';
import * as gateStatues from '../src/cities/spb/landmarks/narva-gate-statues.js';
import * as theatre from '../src/cities/spb/landmarks/alexandrinsky-theatre.js';
import * as apollo from '../src/cities/spb/landmarks/alexandrinsky-apollo.js';

vi.setConfig({ testTimeout: 120000 });

const k = createKit();
const CONST = { origin: { lat: 59.93903, lon: 30.31577 }, curbHeight: 0.15, waterLevel: -2.6 };
const DIR = fileURLToPath(new URL('../src/cities/spb/landmarks/chariots/sculpts/', import.meta.url));
const NAMES = readdirSync(DIR).filter((f) => f.endsWith('.sculpt.json')).map((f) => f.replace('.sculpt.json', ''));
const read = (name, level) => openSculpt(new Uint8Array(readFileSync(`${DIR}${name}.${level}.vws`)));
/** Their spears stand over the head: too thin for the farthest level, which ends at the hand or the crown. */
const LANCE = /young|old|leader|genius-a/;
const SCULPTED = [staffChariot, staffArms, gateGroup, gateStatues, apollo];
const PLAIN = [staff, gate, theatre];
const PLACES = {
  'general-staff-chariot': [...layout.STAFF_TEAM, ...layout.STAFF_CAR, ...layout.STAFF_LEADERS],
  'general-staff-arms': layout.STAFF_ARMS,
  'narva-gate-group': [...layout.NARVA_TEAM, ...layout.NARVA_CAR],
  'narva-gate-statues': layout.NARVA_FACE,
  'alexandrinsky-apollo': [...layout.ALEX_TEAM, ...layout.ALEX_CAR, ...layout.ALEX_FRONT],
};

/** Every file a model asks for at a level, opened. */
async function filesOf(mod, lod) {
  const got = new Map();
  if (mod.sculpts) for (const f of mod.sculpts({ lod, quality: 1 })) got.set(f.name, { level: f.level, mesh: await openSculpt(new Uint8Array(readFileSync(f.url))) });
  return got;
}
const env = (lod, files) => ({ lod, quality: 1, seed: 1, season: 'summer', sculpt: (n) => (files && files.get(n)) || null });
/** The same for a building that reads the outline of its OSM buildings. */
async function siteEnv(mod, lod, files) {
  const side = (mod.meta.replaces || []).length ? await loadSidecar('spb', mod.meta.id) : null, frame = frameOf(mod.meta, CONST);
  return { ...env(lod, files), meta: mod.meta, frame, curbHeight: 0.15, waterLevel: -2.6, outline: (id) => outlineOf(frame, side, id === undefined ? mod.meta.replaces[0] : id) };
}

/** Numbers of a Geo: triangles, broken vertices, the share of its surface whose normals look the other way. */
function check(g) {
  let bad = 0, back = 0, area = 0;
  const { pos, nrm, idx } = g;
  for (let i = 0; i < g.nv; i++) {
    const n = Math.hypot(nrm[i * 3], nrm[i * 3 + 1], nrm[i * 3 + 2]);
    if (!Number.isFinite(pos[i * 3] + pos[i * 3 + 1] + pos[i * 3 + 2]) || !(Math.abs(n - 1) < 0.03)) bad++;
  }
  for (let t = 0; t < g.ni; t += 3) {
    const [a, b, c] = [idx[t] * 3, idx[t + 1] * 3, idx[t + 2] * 3];
    const u = [0, 1, 2].map((i) => pos[b + i] - pos[a + i]), v = [0, 1, 2].map((i) => pos[c + i] - pos[a + i]);
    const n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]];
    const s = Math.hypot(...n);
    if (s < 1e-10) continue;
    area += s;
    if (n[0] * (nrm[a] + nrm[b] + nrm[c]) + n[1] * (nrm[a + 1] + nrm[b + 1] + nrm[c + 1]) + n[2] * (nrm[a + 2] + nrm[b + 2] + nrm[c + 2]) <= 0) back += s;
  }
  return { tris: g.tris, bad, back: back / area };
}

describe('the baked figures', () => {
  it('are 30, each its own: no two recipes share a source part', () => {
    expect(NAMES.length).toBe(30);
    const parts = NAMES.map((n) => JSON.parse(readFileSync(`${DIR}${n}.sculpt.json`, 'utf8')).source.replace(/ \(.*/, ''));
    expect(new Set(parts).size).toBe(NAMES.length);
  });

  for (const name of NAMES) {
    it(`${name}: every level is there, sound and within its budget`, async () => {
      const recipe = JSON.parse(readFileSync(`${DIR}${name}.sculpt.json`, 'utf8'));
      expect(recipe.name).toBe(name);
      const src = recipe.source.split(',')[0];
      expect(src.startsWith('scripts/chariots/groups/')).toBe(true);
      expect(existsSync(fileURLToPath(new URL(`../${src}`, import.meta.url)))).toBe(true);
      const far = decodeSculpt(fromBase64((await import(/* @vite-ignore */ `${DIR}${name}.far.js`)).default));
      const levels = { near: await read(name, 'near'), lite: await read(name, 'lite'), mid: await read(name, 'mid'), far };
      for (const l in levels) {
        const { pos, nrm, idx, bounds } = levels[l];
        const tris = idx.length / 3;
        expect(tris, l).toBeLessThanOrEqual(recipe.levels[l] * 1.05 + 20);
        expect(tris, l).toBeLessThanOrEqual({ near: 60000, lite: 26000, mid: 9000, far: 1000 }[l]);
        expect(Math.abs(bounds[4] - recipe.height), l).toBeLessThan(l === 'far' ? (LANCE.test(name) ? 1.7 : 0.3) : 0.1);
        let bad = 0;
        for (const v of pos) if (!Number.isFinite(v)) bad++;
        for (let i = 0; i < nrm.length; i += 3) if (Math.abs(Math.hypot(nrm[i], nrm[i + 1], nrm[i + 2]) - 1) > 0.02) bad++;
        expect(bad, l).toBe(0);
      }
    });
  }

  it('give the harness its points for every horse', () => {
    const horses = NAMES.filter((n) => /-(inner|middle|outer)$/.test(n));
    expect(horses.length).toBe(8);
    for (const n of horses) for (const p of ['bitL', 'bitR', 'backL', 'backR']) expect(points[n][p].every(Number.isFinite), `${n} ${p}`).toBe(true);
    // the ring on the inner side of a horse is nearer the pole than the outer one
    for (const team of [layout.STAFF_TEAM, layout.NARVA_TEAM, layout.ALEX_TEAM]) for (const q of team) {
      const r = rings(q);
      expect(Math.abs(r.in[0]), q.name).toBeLessThan(Math.abs(r.out[0]));
    }
  });
});

describe('the models', () => {
  for (const mod of [...SCULPTED, ...PLAIN]) {
    it(`${mod.meta.id}: three levels within the budget, sound, the same every time`, async () => {
      const n = {};
      for (const lod of ['near', 'mid', 'far']) {
        const files = await filesOf(mod, lod);
        const e = await siteEnv(mod, lod, files), g = mod.build(k, e), c = check(g);
        n[lod] = c.tris;
        expect(c.bad, lod).toBe(0);
        // a cast cut down to its budget keeps the normals of the fine one: a few slivers in the folds turn over, more on a hundred triangles
        expect(c.back, lod).toBeLessThan({ near: 0.012, mid: 0.15, far: 0.3 }[lod]);
        if (lod !== 'near') expect(Array.from(mod.build(k, e).pos.slice(0, 3000))).toEqual(Array.from(g.pos.slice(0, 3000)));
      }
      expect(n.near).toBeLessThan(300000);
      expect(n.mid).toBeLessThan(n.near * 0.2);
      expect(n.far).toBeLessThan(2500);
    });
  }

  for (const mod of SCULPTED) {
    it(`${mod.meta.id}: stands without its files too, with kit figures in their places`, async () => {
      const files = await filesOf(mod, 'near');
      const full = mod.build(k, env('near', files)).finish(), bare = mod.build(k, env('near', null)), c = check(bare);
      expect(c.bad).toBe(0);
      expect(c.tris).toBeGreaterThan(3000);
      expect(c.tris).toBeLessThan(120000);
      const b = bare.finish().bounds;
      for (const i of [0, 2, 3, 5]) expect(Math.abs(b[i] - full.bounds[i]), `side ${i}`).toBeLessThan(2.6);
    });

    it(`${mod.meta.id}: every name of the layout has its file and its far level`, () => {
      const names = new Set(PLACES[mod.meta.id].map((q) => q.name));
      expect(new Set(mod.sculpts({ lod: 'near', quality: 1 }).map((f) => f.name))).toEqual(names);
      for (const n of names) expect(NAMES).toContain(n);
    });
  }

  it('the relief of the second arch of the General Staff lies on the arch of the map', async () => {
    const ring = (await siteEnv(staff, 'near', null)).outline(102048766).ring;
    expect(SECOND_RING.length).toBe(ring.length);
    ring.forEach((p, i) => { for (const c of [0, 1]) expect(Math.abs(p[c] - SECOND_RING[i][c]), `corner ${i}`).toBeLessThan(0.02); });
  });

  it('the passage under the second arch is open from wall to wall: only its four piers stand in it', () => {
    const rings = [], c = { box: () => c, floor: () => c, ring: (p) => rings.push(p) };
    archCollision(c, { ring: SECOND_RING });
    expect(rings.length).toBe(4);
    for (const r of rings) {
      const side = (i) => Math.hypot(r[(i + 1) % 4][0] - r[i][0], r[(i + 1) % 4][1] - r[i][1]);
      expect(side(0)).toBeCloseTo(1.2, 3);
      expect(side(1)).toBeLessThan(3.3);
    }
  });

  it('stand where their buildings are, through the pipeline of the game', async () => {
    const pairs = [[staffChariot, staff], [staffArms, staff], [gateGroup, gate], [gateStatues, gate], [apollo, theatre]];
    for (const [child, parent] of pairs) {
      expect(child.meta.facing, child.meta.id).toBe(parent.meta.facing);
      const a = frameOf(child.meta, CONST), b = frameOf(parent.meta, CONST), d = Math.hypot(a.e - b.e, a.n - b.n);
      expect(d, child.meta.id).toBeLessThan(parent.meta.radius);
      const out = await buildLandmark({ module: child, sidecar: null, id: child.meta.id, lod: 'far', constants: CONST });
      expect(out.tris, child.meta.id).toBeGreaterThan(300);
    }
  });
});

describe('what the figures stand on', () => {
  /** Highest point of the building within `r` of (x, z), seen from above; `under` ignores what is over that height. */
  const topAt = (g, x, z, r, under = Infinity) => {
    let y = -Infinity;
    const { pos, idx } = g;
    for (let t = 0; t < g.ni; t += 3) {
      const p = [0, 1, 2].map((i) => idx[t + i] * 3).map((i) => [pos[i], pos[i + 1], pos[i + 2]]);
      const [a, b, c] = p, det = (b[2] - c[2]) * (a[0] - c[0]) + (c[0] - b[0]) * (a[2] - c[2]);
      if (Math.abs(det) < 1e-9) continue;
      const u = ((b[2] - c[2]) * (x - c[0]) + (c[0] - b[0]) * (z - c[2])) / det, v = ((c[2] - a[2]) * (x - c[0]) + (a[0] - c[0]) * (z - c[2])) / det, w = 1 - u - v;
      if (u < -1e-6 || v < -1e-6 || w < -1e-6) continue;
      const h = u * a[1] + v * b[1] + w * c[1];
      if (h < under && h > y) y = h;
    }
    return y;
  };
  const at = (list, y, z, turn = false) => list.map((q) => ({ name: q.name, x: turn ? -q.at[0] : q.at[0], y: y + q.at[1], z: turn ? -(z + q.at[2]) : z + q.at[2] }));

  it('General Staff: horses and leaders on the block of the attic, warriors and trophies on their pedestals', async () => {
    const g = staff.build(k, await siteEnv(staff, 'near')), S = layout.STAFF, G = layout.STAFF_GROUP;
    for (const q of at([...layout.STAFF_TEAM, ...layout.STAFF_LEADERS], G.y, G.z)) expect(Math.abs(topAt(g, S.axis + q.x, q.z) - q.y), q.name).toBeLessThan(0.12);
    for (const q of at(layout.STAFF_ARMS.filter((v) => /young|old|trophy/.test(v.name)), 0, S.front)) expect(Math.abs(topAt(g, S.axis + q.x, q.z, 0, q.y + 0.3) - q.y), q.name).toBeLessThan(0.12);
  });

  it('Narva Gate: horses on the plinth, warriors on their pedestals, geniuses on the ledge, on both faces', () => {
    const g = gate.build(k, env('near')), G = layout.NARVA_GROUP, hd = layout.NARVA_GATE.hd;
    for (const q of at(layout.NARVA_TEAM, G.y, G.z)) expect(Math.abs(topAt(g, q.x, q.z - 0.6) - q.y), q.name).toBeLessThan(0.15);
    for (const turn of [false, true]) for (const q of at(layout.NARVA_FACE.filter((v) => /warrior|genius/.test(v.name)), 0, hd, turn)) expect(Math.abs(topAt(g, q.x, q.z, 0, q.y + 0.3) - q.y), q.name).toBeLessThan(0.12);
  });

  it('Alexandrinsky: the group on its plinth, the statues in their niches', () => {
    const g = theatre.build(k, env('near')), G = layout.ALEX_GROUP;
    for (const q of at(layout.ALEX_TEAM, G.y, G.z)) expect(Math.abs(topAt(g, q.x, q.z) - q.y), q.name).toBeLessThan(0.12);
    for (const q of layout.ALEX_FRONT.filter((v) => /youth|erato/.test(v.name))) expect(Math.abs(topAt(g, q.at[0], q.at[2], 0, q.at[1] + 0.3) - q.at[1]), q.name).toBeLessThan(0.12);
  });
});

describe('quadriga and trophy of the kit', () => {
  const make = (fn, lod = 'near') => { const g = k.geo({ lod }); g.mat(k.M.bronze); fn(g); return g; };

  it('draw every horse in a pose of its own, sound at all levels', () => {
    for (const horses of [4, 6]) {
      const n = ['near', 'mid', 'far'].map((lod) => { const c = check(make((g) => g.quadriga({ h: 1.6, horses, attendants: horses === 6 }), lod)); expect(c.bad, lod).toBe(0); expect(c.back, lod).toBeLessThan(0.004); return c.tris; });
      expect(n[0]).toBeGreaterThan(6000);
      expect(n[1]).toBeLessThan(n[0] * 0.4);
      expect(n[2]).toBeLessThan(700);
    }
    // the car alone, a car without a driver, and the harness make a difference
    const all = make((g) => g.quadriga({ h: 1.6 })).tris;
    expect(make((g) => g.quadriga({ h: 1.6, figure: false })).tris).toBeLessThan(all);
    expect(make((g) => g.quadriga({ h: 1.6, harness: false })).tris).toBeLessThan(all);
  });

  it('keep the frame stack balanced and answer with the Geo', () => {
    const g = k.geo({ lod: 'near' }), before = JSON.stringify(Array.from(g.m || []));
    expect(g.push().trophy({ h: 2 })).toBe(g);
    g.pop();
    expect(JSON.stringify(Array.from(g.m || []))).toBe(before);
  });

  it('build a trophy with depth: arms before and behind the wall plane of a cuirass, options leave things out', () => {
    const g = make((q) => q.trophy({ h: 3 })), c = check(g), b = g.finish().bounds;
    expect(c.bad).toBe(0);
    expect(b[5] - b[2]).toBeGreaterThan(0.6);
    expect(b[4]).toBeGreaterThan(2.7);
    for (const o of ['spears', 'banners', 'shields']) expect(make((q) => q.trophy({ h: 3, [o]: false })).tris, o).toBeLessThan(c.tris);
    expect(make((q) => q.trophy({ h: 1 })).tris).toBeLessThan(c.tris);
  });
});
