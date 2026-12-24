/**
 * What the review of the sculpture on buildings asked for: the roof line of the Winter Palace follows its columns and gables (winter-palace/plan.js), the top
 * of the Admiralty tower, the wall of artists behind the atlantes, the corner angels of St Isaac's, the wall and Neptune of the Exchange, ten heads of the
 * atlantes that are not one, two spheres of the nymphs that are not one.
 */
import { describe, it, expect, vi } from 'vitest';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { createKit } from '../src/world/landmark/kit/index.js';
import { loadSidecar } from '../src/world/landmark/registry.js';
import { frameOf, outlineOf } from '../src/world/landmark/frame.js';
import { openSculpt } from '../src/world/landmark/sculptFormat.js';
import { ringEdges, area2 } from '../src/world/landmark/ext/palace-square/classic.js';
import { ROOF } from '../src/cities/spb/landmarks/winter-palace/roof.js';
import * as plan from '../src/cities/spb/landmarks/winter-palace/plan.js';
import * as palace from '../src/cities/spb/landmarks/winter-palace.js';
import * as admiralty from '../src/cities/spb/landmarks/admiralty.js';
import * as towerStone from '../src/cities/spb/landmarks/admiralty-sculpture.js';
import * as nymphs from '../src/cities/spb/landmarks/admiralty-nymphs.js';
import { ATTIC, CUBE, HEROES, TOP } from '../src/cities/spb/landmarks/admiralty/tower.js';
import { GATE } from '../src/cities/spb/landmarks/admiralty/gate.js';
import * as house from '../src/cities/spb/landmarks/atlantes.js';
import * as giants from '../src/cities/spb/landmarks/atlantes-giants.js';
import { GIANTS, P, before } from '../src/cities/spb/landmarks/atlantes/plan.js';
import * as isaac from '../src/cities/spb/landmarks/isaac.js';
import * as bronze from '../src/cities/spb/landmarks/isaac-sculpture.js';
import { CORNER, HX, HZ, ATTIC_TOP } from '../src/cities/spb/landmarks/isaac/roof.js';
import * as exchange from '../src/cities/spb/landmarks/exchange.js';

vi.setConfig({ testTimeout: 120000 });

const k = createKit();
const CONST = { origin: { lat: 59.93903, lon: 30.31577 }, curbHeight: 0.15, waterLevel: -2.6 };
const LANDMARKS = fileURLToPath(new URL('../src/cities/spb/landmarks/', import.meta.url));
async function envOf(mod, lod) {
  const files = new Map();
  for (const f of mod.sculpts ? mod.sculpts({ lod, quality: 1 }) : []) files.set(f.name, { level: f.level, mesh: await openSculpt(new Uint8Array(readFileSync(f.url))) });
  const side = (mod.meta.replaces || []).length ? await loadSidecar('spb', mod.meta.id) : null, frame = frameOf(mod.meta, CONST);
  return { lod, quality: 1, seed: 1, season: 'summer', meta: mod.meta, frame, curbHeight: 0.15, waterLevel: -2.6, sculpt: (n) => files.get(n) || null, outline: (id) => outlineOf(frame, side, id === undefined ? mod.meta.replaces[0] : id) };
}
const make = async (mod, lod) => mod.build(k, await envOf(mod, lod));
/** Vertices in a box: how many, and the highest. */
function within(g, [x0, y0, z0, x1, y1, z1]) {
  let n = 0, top = -Infinity;
  for (let i = 0; i < g.nv; i++) { const x = g.pos[i * 3], y = g.pos[i * 3 + 1], z = g.pos[i * 3 + 2]; if (x >= x0 && x <= x1 && y >= y0 && y <= y1 && z >= z0 && z <= z1) { n++; top = Math.max(top, y); } }
  return { n, top };
}
function sound(g) {
  let bad = 0;
  for (let i = 0; i < g.nv; i++) { const n = Math.hypot(g.nrm[i * 3], g.nrm[i * 3 + 1], g.nrm[i * 3 + 2]); if (!Number.isFinite(g.pos[i * 3] + g.pos[i * 3 + 1] + g.pos[i * 3 + 2]) || !(Math.abs(n - 1) < 0.03)) bad++; }
  return bad;
}
function box(g) {
  const lo = [1e9, 1e9, 1e9], hi = [-1e9, -1e9, -1e9];
  for (let i = 0; i < g.nv * 3; i++) { lo[i % 3] = Math.min(lo[i % 3], g.pos[i]); hi[i % 3] = Math.max(hi[i % 3], g.pos[i]); }
  return { lo, hi };
}

describe('the budgets of the buildings that were changed', () => {
  for (const [mod, near, mid] of [[palace, 280000, 45000], [admiralty, 290000, 47000], [towerStone, 65000, 11000], [nymphs, 140000, 14000], [house, 140000, 15000], [giants, 295000, 28500], [isaac, 185000, 28000], [bronze, 160000, 16500], [exchange, 60000, 7000]]) {
    it(mod.meta.id, async () => {
      const g = { near: await make(mod, 'near'), mid: await make(mod, 'mid'), far: await make(mod, 'far') };
      for (const l in g) expect(sound(g[l]), l).toBe(0);
      expect(g.near.ni / 3).toBeLessThan(near);
      expect(g.mid.ni / 3).toBeLessThan(mid);
      expect(g.far.ni / 3).toBeLessThan(2500);
      // the system picks the level by the size of the far mesh: it must span the model
      const n = box(g.near), f = box(g.far);
      for (let a = 0; a < 3; a++) expect(f.hi[a] - f.lo[a], 'xyz'[a]).toBeGreaterThan((n.hi[a] - n.lo[a]) * 0.8);
    });
  }
});

describe('the roof line of the Winter Palace', () => {
  /** Every post and gable of the outer fronts, in the frame of the palace. */
  async function roofLine() {
    const env = await envOf(palace, 'near'), o = env.outline(-69424), { ring, porches } = plan.splitPorches(o.ring), posts = [], gables = [];
    const hidden = (x, z, deg) => x > 66 && z > -80 && z < 78 && Math.abs(deg) > 30;
    const at = (e, x, z) => [e.a[0] + e.dx * x - e.dz * z, e.a[1] + e.dz * x + e.dx * z];
    for (const e of ringEdges(ring)) {
      const x = (e.a[0] + e.b[0]) / 2, z = (e.a[1] + e.b[1]) / 2, gate = e.cls !== 'return' && e.len > 60 && Math.abs(x + 5) < 8 && z > 80, L = plan.layout(e, hidden(x, z, e.deg), gate ? 'gate' : null);
      for (const p of plan.postsOf(L)) posts.push(at(e, p.x, 0.45));
      for (const q of plan.gablesOf(L)) gables.push({ ...q, at: at(e, q.x, 0.9), z });
    }
    const court = o.holes.reduce((p, q) => (Math.abs(area2(q)) > Math.abs(area2(p)) ? q : p));
    for (const e of ringEdges(court)) { const x = (e.a[0] + e.b[0]) / 2, z = (e.a[1] + e.b[1]) / 2; for (const q of plan.gablesOf(plan.layout(e, 'great', e.len > 60 && z > 60 && Math.abs(x + 5) < 8 ? 'gate' : null))) gables.push({ ...q, at: at(e, q.x, 0.9), z, court: true }); }
    return { posts, gables, porches };
  }
  it('has a figure, a trophy or an urn on every post, and what is not on a post belongs to a gable', async () => {
    const { posts, gables } = await roofLine(), items = Object.values(ROOF).flat();
    for (const [x, z] of posts) expect(items.filter((q) => q[5] === undefined && Math.hypot(q[1] - x, q[2] - z) < 0.3).length, `${x.toFixed(1)} ${z.toFixed(1)}`).toBe(1);
    for (const q of items) {
      if (q[5] === undefined) expect(posts.some(([x, z]) => Math.hypot(q[1] - x, q[2] - z) < 0.3), q.join(' ')).toBe(true);
      else expect(gables.some((a) => Math.hypot(q[1] - a.at[0], q[2] - a.at[1]) < a.w / 2 + 0.6), q.join(' ')).toBe(true);
    }
  });
  it('is broken by gables: the clock over the gates, arches over the corner blocks and in the court, a wide one to the river', async () => {
    const { gables, porches } = await roofLine(), of = (kind) => gables.filter((q) => q.kind === kind);
    expect(of('clock').length).toBe(1);
    expect(of('clock')[0].z).toBeGreaterThan(80);
    expect(of('neva').length).toBe(1);
    expect(of('neva')[0].z).toBeLessThan(-80);
    expect(of('arch').length).toBeGreaterThanOrEqual(4);
    expect(gables.filter((q) => q.court && q.kind === 'arch').length).toBe(2);
    expect(porches.length).toBe(3);
    const items = Object.values(ROOF).flat(), count = (n) => items.filter((q) => q[0] === n).length;
    expect(count('crown')).toBe(1);
    expect(count('leana') + count('leano')).toBeGreaterThanOrEqual(12);
    expect(new Set(items.map((q) => q[0]).filter((n) => !['vase', 'trophy', 'shield', 'arms', 'crown'].includes(n))).size).toBeGreaterThanOrEqual(9);
  });
});

describe('the Admiralty tower', () => {
  it('is an eight-sided gilded dome with four clocks on a cut square, and ends with the ship at 72 m', async () => {
    for (const lod of ['near', 'mid']) {
      const g = await make(admiralty, lod), b = box(g), y = (TOP.dome[0][0] + TOP.dome[TOP.dome.length - 1][0]) / 2;
      expect(b.hi[1], lod).toBeGreaterThan(71.5);
      expect(b.hi[1], lod).toBeLessThan(72.6);
      // the corners of the square are cut off: nothing stands where they would be, much on the axes
      const cz = (CUBE.front - CUBE.back) / 2, a = TOP.drum.a;
      expect(within(g, [CUBE.cx + a - 0.6, y - 2, cz + a - 0.6, CUBE.cx + a + 0.5, y + 2, cz + a + 0.5]).n, lod).toBe(0);
      for (const [x, z] of [[0, a], [0, -a], [a, 0], [-a, 0]]) expect(within(g, [CUBE.cx + x - 1.2, TOP.clock.y - 1.2, cz + z - 1.2, CUBE.cx + x + 1.2, TOP.clock.y + 1.2, cz + z + 1.2]).n, `${lod} clock`).toBeGreaterThan(12);
    }
  });
  it('seats the heroes on the corners of a wide attic', () => {
    expect(ATTIC.w).toBeGreaterThan(CUBE.w * 0.95);
    expect(ATTIC.panel.x * 2).toBeGreaterThan(CUBE.w * 0.7);
    for (const [x, y, z] of HEROES) { expect(Math.abs(x)).toBeGreaterThan(ATTIC.w / 2 - 2.5); expect(Math.abs(z)).toBeGreaterThan(ATTIC.d / 2 - 2.5); expect(y - ATTIC.top).toBeLessThan(0.3); }
  });
  it('has two Glories with their banners over the keystone', async () => {
    const g = await make(towerStone, 'near'), { y, x } = GATE.glories;
    for (const s of [-1, 1]) expect(within(g, [CUBE.cx + (s < 0 ? -x - 0.6 : 0.8), y - 0.6, CUBE.front - 0.2, CUBE.cx + (s < 0 ? -0.8 : x + 0.6), GATE.frieze, CUBE.front + 1.6]).n).toBeGreaterThan(1500);
  });
  it('gives the two groups of nymphs a sphere of their own', async () => {
    const files = Object.fromEntries(nymphs.sculpts({ lod: 'near', quality: 1 }).map((f) => [f.name, f.url]));
    expect(Object.keys(files)).toEqual(expect.arrayContaining(['nymphs', 'nymphs-left']));
    const [a, b] = await Promise.all(['nymphs', 'nymphs-left'].map(async (n) => openSculpt(new Uint8Array(readFileSync(files[n])))));
    for (let i = 0; i < 6; i++) expect(b.bounds[i]).toBeCloseTo(a.bounds[i], 1);
    expect(Buffer.compare(readFileSync(files.nymphs), readFileSync(files['nymphs-left']))).not.toBe(0);
  });
});

describe('the porch of the atlantes', () => {
  it('has a wall with artists beside it, dark on pale stone', async () => {
    const files = readFileSync(`${LANDMARKS}atlantes/wall.js`, 'utf8');
    for (const n of ['painter', 'master', 'sculptor']) expect(files).toContain(`'${n}'`);
    const near = await make(house, 'near'), bare = { ...house, sculpts: undefined }, without = await make(bare, 'near');
    expect(near.ni / 3).toBeGreaterThan(80000);
    expect(sound(without)).toBe(0);
  });
  it('holds no two neighbouring heads alike, and turns nothing below the neck', async () => {
    const g = await make(giants, 'near'), MZ = 2.7, SOLE = P.floor + P.ped.h + P.ped.slab, per = g.nv / GIANTS.length;
    expect(Number.isInteger(per)).toBe(true);
    // each giant back in the frame of his clay
    const own = GIANTS.map((o, n) => {
      const [x, z] = before(o, P.back), a = (o.ry * Math.PI) / 180, c = Math.cos(a), s = Math.sin(a), out = [];
      for (let i = n * per; i < (n + 1) * per; i += 7) { const X = g.pos[i * 3] - x, Z = g.pos[i * 3 + 2] - (z - MZ); out.push([(X * c - Z * s) / P.scale, (g.pos[i * 3 + 1] - SOLE) / P.scale, (X * s + Z * c) / P.scale]); }
      return out;
    });
    for (let n = 1; n < own.length; n++) {
      let head = 0, body = 0;
      own[n].forEach((p, i) => { const q = own[n - 1][i], d = Math.hypot(p[0] - q[0], p[1] - q[1], p[2] - q[2]); if (p[1] < 1.4) body = Math.max(body, d); else head = Math.max(head, d); });
      expect(body).toBeLessThan(0.002);
      expect(head).toBeGreaterThan(0.004);
      expect(head).toBeLessThan(0.06);
    }
  });
});

describe("St Isaac's", () => {
  it('stands two angels on the main cornice at each corner of the attic, under the lamps', async () => {
    const near = await make(bronze, 'near'), mid = await make(bronze, 'mid');
    for (const g of [near, mid]) for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
      const long = within(g, [sx * (HX - CORNER.in) - 1.4, CORNER.y - 0.1, sz * (HZ + CORNER.out) - 0.8, sx * (HX - CORNER.in) + 1.4, ATTIC_TOP, sz * (HZ + CORNER.out) + 1.2]);
      const short = within(g, [sx * (HX + CORNER.out) - 1.2, CORNER.y - 0.1, sz * (HZ - CORNER.in) - 1.4, sx * (HX + CORNER.out) + 1.2, ATTIC_TOP, sz * (HZ - CORNER.in) + 1.4]);
      for (const q of [long, short]) { expect(q.n).toBeGreaterThan(60); expect(q.top - CORNER.y).toBeGreaterThan(2.5); }
    }
  });
  it('is dark bronze with green in runs, not one green', async () => {
    const g = await make(bronze, 'near');
    let dark = 0, green = 0;
    for (let i = 0; i < g.nv; i++) { const [r, q] = [g.col[i * 4], g.col[i * 4 + 1]]; if (q < 85) dark++; else if (q - r > 25) green++; }
    expect(dark / g.nv).toBeGreaterThan(0.3);
    expect(green / g.nv).toBeGreaterThan(0.08);
    expect(green).toBeLessThan(dark);
  });
});

describe('the Exchange', () => {
  it('has a window or a door in every bay behind the columns', async () => {
    for (const [lod, least] of [['near', 60], ['mid', 8]]) {
      const g = await make(exchange, lod);
      for (let bay = -3; bay <= 3; bay++) for (const s of [-1, 1]) expect(within(g, [bay * 6.1 - 2.2, 3.2, s > 0 ? 33.8 : -35.5, bay * 6.1 + 2.2, 12.8, s > 0 ? 35.5 : -33.8]).n, `${lod} ${bay}`).toBeGreaterThan(least);
    }
  });
  it('has a Neptune half as large again as the rivers beside him', async () => {
    const m = await openSculpt(new Uint8Array(readFileSync(`${LANDMARKS}exchange/sculpts/exchange-neptune.near.vws`)));
    const top = (x0, x1, d = 9) => { let t = 0; for (let i = 0; i < m.count; i++) if (m.pos[i * 3] > x0 && m.pos[i * 3] < x1 && m.pos[i * 3 + 1] < d) t = Math.max(t, m.pos[i * 3 + 1]); return t; };
    const god = top(-0.7, 0.3, 7.2), rivers = [top(-6.2, -4.2), top(4.2, 5.7)];
    for (const r of rivers) expect(god / r).toBeGreaterThan(1.6);
    // the trident goes on far over his crown
    expect(m.bounds[4] - god).toBeGreaterThan(2);
  });
});

/** The first triangle on the way from `o` to `t` and beyond: does it turn its face to the eye? The GPU leaves out what does not. */
function firstFaces(g, o, t) {
  const d = [t[0] - o[0], t[1] - o[1], t[2] - o[2]], P = g.pos;
  let best = Infinity, front = null;
  for (let i = 0; i < g.ni; i += 3) {
    const a = g.idx[i] * 3, b = g.idx[i + 1] * 3, c = g.idx[i + 2] * 3;
    const ux = P[b] - P[a], uy = P[b + 1] - P[a + 1], uz = P[b + 2] - P[a + 2], vx = P[c] - P[a], vy = P[c + 1] - P[a + 1], vz = P[c + 2] - P[a + 2];
    const px = d[1] * vz - d[2] * vy, py = d[2] * vx - d[0] * vz, pz = d[0] * vy - d[1] * vx, det = ux * px + uy * py + uz * pz;
    if (Math.abs(det) < 1e-9) continue;
    const sx = o[0] - P[a], sy = o[1] - P[a + 1], sz = o[2] - P[a + 2], u = (sx * px + sy * py + sz * pz) / det;
    if (u < 0 || u > 1) continue;
    const qx = sy * uz - sz * uy, qy = sz * ux - sx * uz, qz = sx * uy - sy * ux, v = (d[0] * qx + d[1] * qy + d[2] * qz) / det;
    if (v < 0 || u + v > 1) continue;
    const s = (vx * qx + vy * qy + vz * qz) / det;
    if (s > 1e-4 && s < best) { best = s; front = det > 0; }
  }
  return front;
}

describe('surfaces that face the walker', () => {
  it('has a vault over the Admiralty passage that is seen from below', async () => {
    for (const lod of ['near', 'mid']) {
      const g = await make(admiralty, lod), cx = CUBE.cx;
      for (const z of [-9, -4, 1, 5]) for (const x of [-2, -1.1, 0.13, 1.2, 2.1]) expect(firstFaces(g, [cx, 1.7, z + 3], [cx + x, GATE.spring + Math.sqrt(GATE.pass ** 2 - x * x), z]), `${lod} ${x} ${z}`).toBe(true);
    }
  });
  it('fills the gables of the Winter Palace, and shells stand over the upper windows', async () => {
    const { ring } = plan.splitPorches((await envOf(palace, 'near')).outline(-69424).ring), g = await make(palace, 'near'), f = await make(palace, 'mid');
    const at = (e, x, z) => [e.a[0] + e.dx * x - e.dz * z, e.a[1] + e.dz * x + e.dx * z];
    let n = 0;
    for (const e of ringEdges(ring)) {
      if (e.cls === 'return' || e.len < 30) continue;
      const z = (e.a[1] + e.b[1]) / 2, x = (e.a[0] + e.b[0]) / 2, L = plan.layout(e, null, e.len > 60 && Math.abs(x + 5) < 8 && z > 80 ? 'gate' : null);
      if (Math.abs(z) < 78) continue;
      for (const q of plan.gablesOf(L)) {
        const y = plan.H.cor + q.up + q.h * 0.36, eye = at(e, q.x + 1, 40), to = at(e, q.x + q.w * 0.12, 0);
        for (const [lod, m] of [['near', g], ['mid', f]]) expect(firstFaces(m, [eye[0], y - 14, eye[1]], [to[0], y, to[1]]), `${lod} ${q.kind} ${q.x.toFixed(1)}`).toBe(true);
        n++;
      }
    }
    expect(n).toBeGreaterThanOrEqual(4);
  });
  it('has leaves on a Corinthian capital that turn over towards the street', () => {
    const g = k.geo({ lod: 'near', quality: 1 });
    k.column(g, { order: 'corinthian', h: 10, d: 1 });
    // up from the foot of the column to the tips of both rows
    for (let i = 0; i < 16; i++) { const a = (i * Math.PI) / 8, r = i % 2 ? 0.55 : 0.5; expect(firstFaces(g, [Math.sin(a) * 4, 1.7, Math.cos(a) * 4], [Math.sin(a) * r, i % 2 ? 9.55 : 9.2, Math.cos(a) * r]), i).toBe(true); }
  });
});
