import { describe, it, expect } from 'vitest';
import { readFileSync, existsSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';
import { orientedBox, applyTypeOverrides, seriesOf, utilityKind, industrialGeneration } from '../src/world/facade/types.js';
import { planTile } from '../src/world/facade/plan.js';
import { generationOf } from '../src/world/facade/modern/stalinist.js';
import { SURF_SHEET, LEAF_STEEL, COL_DOOR } from '../src/world/facade/modern/consts.js';
import { SURF_WINDOW } from '../src/world/facade/writer.js';
import { buildBuildings } from '../src/world/geom/buildings.js';

const ROOT = new URL('..', import.meta.url).pathname;
const MANIFEST = JSON.parse(readFileSync(`${ROOT}public/data/spb/manifest.json`, 'utf8'));
const STYLE = MANIFEST.style;

/** Rectangle ring in tile centimetres from metres, counter-clockwise. */
function rc(x0, y0, x1, y1) {
  return [x0 * 100, y0 * 100, x1 * 100, y0 * 100, x1 * 100, y1 * 100, x0 * 100, y1 * 100];
}
/** A rectangle `L` x `D` metres centred at (cx, cy), its long side at `deg` degrees. */
function rot(cx, cy, L, D, deg) {
  const a = (deg * Math.PI) / 180;
  const c = Math.cos(a);
  const s = Math.sin(a);
  const out = [];
  for (const [u, v] of [[-L / 2, -D / 2], [L / 2, -D / 2], [L / 2, D / 2], [-L / 2, D / 2]]) out.push((cx + u * c - v * s) * 100, (cy + u * s + v * c) * 100);
  return out;
}

const WAYS = [{ k: 'primary', pl: [0, 10700, 60000, 10700] }];

/** Free-standing block with streets on its south side. */
function block(id, x0, x1, extra = {}) {
  return { id, k: 'apartments', h: 15, lv: 5, rs: 'flat', rh: 0, era: 'soviet', ar: 'khrushchev', p: [rc(x0, 120, x1, 132)], wf: [[2, 2, 2, 2]], ...extra };
}

function degenerate(mesh) {
  const p = mesh.attributes.position;
  const surf = mesh.attributes.aSurf;
  const idx = mesh.index;
  let bad = 0;
  const n = idx ? idx.length : p.length / 3;
  const at = (i) => (idx ? idx[i] : i) * 3;
  for (let t = 0; t + 2 < n; t += 3) {
    const a = at(t);
    if (surf && surf[(a / 3) * 4] >= 64) continue;
    const b = at(t + 1);
    const c = at(t + 2);
    const ux = p[b] - p[a], uy = p[b + 1] - p[a + 1], uz = p[b + 2] - p[a + 2];
    const vx = p[c] - p[a], vy = p[c + 1] - p[a + 1], vz = p[c + 2] - p[a + 2];
    if (Math.hypot(uy * vz - uz * vy, uz * vx - ux * vz, ux * vy - uy * vx) < 1e-6) bad++;
  }
  return bad;
}
function finite(mesh) {
  const p = mesh.attributes.position;
  for (let i = 0; i < p.length; i++) if (!Number.isFinite(p[i])) return false;
  const nrm = mesh.attributes.normal;
  if (nrm) for (let i = 0; i < nrm.length; i += 3) if (nrm[i] === 0 && nrm[i + 1] === 0 && nrm[i + 2] === 0) return false;
  return true;
}
function surfaces(mesh) {
  const a = mesh.attributes.aSurf;
  const out = new Map();
  for (let i = 0; i < a.length; i += 4) out.set(a[i], (out.get(a[i]) || 0) + 1);
  return out;
}
const tris = (m) => (m.index ? m.index.length : m.attributes.position.length / 3) / 3;

describe('oriented box', () => {
  it('measures a rotated rectangle', () => {
    const b = orientedBox([rot(50, 50, 74, 12, 30)]);
    expect(b.L).toBeCloseTo(74, 3);
    expect(b.D).toBeCloseTo(12, 3);
    expect(b.area).toBeCloseTo(74 * 12, 1);
    expect(Math.abs(b.dx * Math.cos(Math.PI / 6) + b.dy * Math.sin(Math.PI / 6))).toBeCloseTo(1, 5);
  });
  it('gives null for a degenerate ring', () => {
    expect(orientedBox([[0, 0, 10, 0]])).toBeNull();
  });
});

describe('type overrides (architecture.md 9.1)', () => {
  it('turns utility and industrial kinds and tiny untyped sheds into their classes, once', () => {
    const tile = {
      buildings: [
        { id: 1, k: 'garages', ar: 'eclectic', h: 3, lv: 1, p: [rc(0, 0, 30, 6)] },
        { id: 2, k: 'warehouse', ar: 'classicism', h: 9, lv: 2, p: [rc(40, 0, 80, 20)] },
        { id: 3, k: 'yes', ar: 'eclectic', h: 3, lv: 1, p: [rc(90, 0, 96, 6)] },
        { id: 4, k: 'yes', ar: 'eclectic', h: 18, lv: 5, p: [rc(100, 0, 120, 20)] },
        { id: 5, k: 'apartments', ar: 'khrushchev', h: 15, lv: 5, p: [rc(130, 0, 190, 12)] },
      ],
      parts: [{ id: 9, b: 2, k: 'yes', ar: 'classicism', h: 12, lv: 3, p: [rc(40, 0, 50, 10)] }],
    };
    expect(applyTypeOverrides(tile)).toBe(4);
    const by = (id) => tile.buildings.find((b) => b.id === id);
    expect(by(1).ar).toBe('utility');
    expect(by(1).arData).toBe('eclectic');
    expect(by(2).ar).toBe('industrial');
    expect(by(3).ar).toBe('utility');
    expect(by(4).ar).toBe('eclectic');
    expect(by(5).ar).toBe('khrushchev');
    expect(tile.parts[0].ar).toBe('industrial');
    expect(applyTypeOverrides(tile)).toBe(0);
  });
});

describe('series and kinds (architecture.md 3.11-3.15, 4)', () => {
  const box = (L, D) => ({ L, D, area: L * D });
  it('picks the khrushchev series from the footprint', () => {
    const panel = new Set();
    for (let id = 1; id <= 60; id++) panel.add(seriesOf({ id, ar: 'khrushchev', lv: 5 }, box(74, 12.0)).id);
    expect([...panel].every((s) => ['1-335', '1LG-507', 'OD'].includes(s))).toBe(true);
    expect(panel.size).toBe(3);
    expect(seriesOf({ id: 1, ar: 'khrushchev', lv: 5 }, box(52, 11.0)).id).toBe('GI');
    expect(seriesOf({ id: 1, ar: 'khrushchev', lv: 5 }, box(71, 14.0)).family).toBe('brick');
    expect(seriesOf({ id: 1, ar: 'khrushchev', lv: 9 }, box(23, 16.3)).id).toBe('1-528KP-40');
    expect(seriesOf({ id: 1, ar: 'khrushchev', lv: 2, yr: 1949 }, box(34, 14)).family).toBe('cottage');
  });
  it('picks the soviet modernism series', () => {
    expect(seriesOf({ id: 1, ar: 'soviet_modernism', lv: 9 }, box(188, 14)).id).toBe('1LG-606');
    expect(seriesOf({ id: 1, ar: 'soviet_modernism', lv: 15 }, box(32.5, 16.7)).id).toBe('1-528KP-80');
    expect(seriesOf({ id: 1, ar: 'soviet_modernism', lv: 12 }, box(101, 29)).id).toBe('137');
  });
  it('sorts utility buildings by kind and shape', () => {
    expect(utilityKind({ id: 1, k: 'transformer_tower' }, box(6, 6))).toBe('substation');
    expect(utilityKind({ id: 1, k: 'garages' }, box(40, 6))).toBe('garages');
    expect(utilityKind({ id: 1, k: 'kiosk' }, box(3, 2))).toBe('kiosk');
    expect(utilityKind({ id: 1, k: 'service', h: 3 }, box(30, 6))).toBe('garages');
    expect(['substation', 'block']).toContain(utilityKind({ id: 1, k: 'service', h: 4 }, box(8, 6)));
  });
  it('dates the industrial generations and the stalinist ones', () => {
    expect(industrialGeneration({ id: 1, yr: 1890 })).toBe('mill');
    expect(industrialGeneration({ id: 1, yr: 1970 })).toBe('frame');
    expect(industrialGeneration({ id: 1, yr: 2005 })).toBe('shed');
    expect(industrialGeneration({ id: 1, arData: 'eclectic' })).toBe('mill');
    expect(generationOf({ id: 1, lv: 2, yr: 1949 }, null, box(34, 14))).toBe('cottage');
    expect(generationOf({ id: 1, lv: 5, yr: 1957 }, null, box(70, 14))).toBe('stripped');
    expect(generationOf({ id: 1, lv: 6, yr: 1937 }, null, box(70, 14))).toBe('prewar');
    expect(generationOf({ id: 1, lv: 6 }, null, box(70, 14))).toBe('postwar');
  });
});

/** One building of every class after 1917 and of the non-residential kinds, on a street. */
function modernTile() {
  return {
    i: 0, j: 0, ways: WAYS,
    buildings: [
      block(1, 10, 84, { en: [[4000, 13200, 'staircase'], [6000, 13200, 'staircase']] }),
      block(2, 90, 160, { h: 15.5, lv: 5, p: [rc(90, 120, 160, 132.6)] }),
      block(3, 170, 358, { ar: 'soviet_modernism', h: 28, lv: 9, p: [rc(170, 120, 358, 134)] }),
      block(4, 10, 33, { ar: 'soviet_modernism', h: 45, lv: 15, p: [rc(10, 140, 42.5, 156.7)] }),
      block(5, 50, 104, { k: 'school', ar: 'soviet_modernism', h: 14, lv: 4, p: [rc(50, 140, 104, 162)] }),
      { id: 6, k: 'apartments', h: 22, lv: 6, rs: 'flat', rh: 0, era: 'soviet', ar: 'stalinist', p: [rc(110, 140, 190, 160)], wf: [[2, 1, 0, 1]] },
      { id: 7, k: 'apartments', h: 9, lv: 2, rs: 'hipped', rh: 3, yr: 1949, era: 'soviet', ar: 'stalinist', p: [rc(200, 140, 234, 154)], wf: [[2, 2, 2, 2]] },
      { id: 8, k: 'apartments', h: 17, lv: 5, rs: 'flat', rh: 0, era: 'soviet', ar: 'constructivism', p: [rc(240, 140, 300, 154)], wf: [[2, 0, 0, 0]] },
      { id: 9, k: 'apartments', h: 22, lv: 7, rs: 'flat', rh: 0, era: 'modern', ar: 'contemporary', p: [rc(310, 140, 340, 160)], wf: [[2, 1, 0, 1]] },
      { id: 10, k: 'office', h: 30, lv: 8, rs: 'flat', rh: 0, era: 'modern', ar: 'contemporary', p: [rc(350, 140, 390, 170)], wf: [[2, 2, 2, 2]] },
      { id: 11, k: 'apartments', h: 45, lv: 15, rs: 'flat', rh: 0, era: 'modern', ar: 'contemporary', p: [rc(400, 140, 460, 158)], wf: [[2, 2, 2, 2]] },
      { id: 12, k: 'industrial', h: 14, lv: 3, yr: 1890, rs: 'flat', rh: 0, era: 'historic', ar: 'eclectic', p: [rc(10, 180, 70, 200)], wf: [[2, 2, 2, 2]] },
      { id: 13, k: 'warehouse', h: 12, lv: 2, yr: 1975, rs: 'flat', rh: 0, era: 'soviet', ar: 'soviet_modernism', p: [rc(80, 180, 140, 210)], wf: [[2, 2, 2, 2]] },
      { id: 14, k: 'industrial', h: 9, lv: 1, yr: 2008, rs: 'flat', rh: 0, era: 'modern', ar: 'contemporary', p: [rc(150, 180, 200, 210)], wf: [[2, 2, 2, 2]] },
      { id: 15, k: 'garages', h: 2.8, lv: 1, rs: 'flat', rh: 0, era: 'soviet', ar: 'khrushchev', p: [rc(210, 180, 245, 186)], wf: [[2, 2, 2, 2]] },
      { id: 16, k: 'service', h: 4, lv: 1, rs: 'flat', rh: 0, era: 'soviet', ar: 'utility', p: [rc(250, 180, 258, 186)], wf: [[2, 2, 2, 2]] },
      { id: 17, k: 'kiosk', h: 2.8, lv: 1, rs: 'flat', rh: 0, era: 'modern', ar: 'utility', p: [rc(262, 180, 265, 182)], wf: [[2, 2, 2, 2]] },
    ],
  };
}

describe('modern classes: plan', () => {
  it('plans every class without an error and applies the type overrides', () => {
    const tile = modernTile();
    const plan = planTile(tile, STYLE);
    expect(plan.stats.error).toBeUndefined();
    const vp = (id) => plan.volumes.find((v) => v.v.id === id);
    expect(vp(12).st.name).toBe('industrial');
    expect(vp(12).gen).toBe('mill');
    expect(vp(13).gen).toBe('frame');
    expect(vp(14).gen).toBe('shed');
    expect(vp(15).st.name).toBe('utility');
    expect(vp(5).public).toBe(true);
    expect(vp(3).series.id).toBe('1LG-606');
    expect(vp(7).gen).toBe('cottage');
    expect(vp(10).ctype).toBe('business');
    expect(vp(11).ctype).toBe('complex');
  });

  it('puts the khrushchev entrances on the yard side only, each with a steel door', () => {
    const plan = planTile(modernTile(), STYLE);
    for (const id of [1, 2]) {
      const v = plan.volumes.find((x) => x.v.id === id);
      let n = 0;
      for (const s of v.segs) {
        for (const o of s.open) {
          if (o.type !== COL_DOOR) continue;
          expect(s.yard).toBe(true);
          expect(o.leaf).toBe(LEAF_STEEL);
          n++;
        }
      }
      expect(n).toBeGreaterThanOrEqual(2);
    }
  });

  it('is deterministic', () => {
    const a = buildBuildings(modernTile(), { lod: 'near', relief: 0, style: STYLE });
    const b = buildBuildings(modernTile(), { lod: 'near', relief: 0, style: STYLE });
    expect(a.shell.attributes.position.length).toBe(b.shell.attributes.position.length);
    expect(Array.from(a.shell.attributes.position.subarray(0, 3000))).toEqual(Array.from(b.shell.attributes.position.subarray(0, 3000)));
  });
});

describe('modern classes: geometry', () => {
  it('builds mid, flat and relief levels with no degenerate triangles and no NaN', () => {
    const tile = modernTile();
    const mid = buildBuildings(tile, { lod: 'mid', style: STYLE });
    const near = buildBuildings(modernTile(), { lod: 'near', style: STYLE });
    expect(degenerate(mid.mesh)).toBe(0);
    expect(degenerate(near.mesh)).toBe(0);
    expect(finite(mid.mesh)).toBe(true);
    expect(finite(near.mesh)).toBe(true);
    expect(tris(near.mesh)).toBeGreaterThan(tris(mid.mesh));
    const sn = surfaces(near.mesh);
    expect(sn.get(SURF_SHEET) || 0).toBeGreaterThan(0);
    let relief = 0;
    for (let q = 0; q < 4; q++) {
      const r = buildBuildings(modernTile(), { lod: 'near', relief: q, style: STYLE });
      if (!r.shell) continue;
      expect(degenerate(r.shell)).toBe(0);
      expect(finite(r.shell)).toBe(true);
      if (r.detail) {
        expect(degenerate(r.detail)).toBe(0);
        expect(finite(r.detail)).toBe(true);
      }
      relief += tris(r.shell) + (r.detail ? tris(r.detail) : 0);
    }
    expect(relief).toBeGreaterThan(tris(near.mesh));
  });

  it('gives a row of garages doors but no windows', () => {
    const tile = { i: 0, j: 0, ways: WAYS, buildings: [{ id: 15, k: 'garages', h: 2.8, lv: 1, rs: 'flat', rh: 0, era: 'soviet', ar: 'utility', p: [rc(210, 120, 245, 126)], wf: [[2, 2, 2, 2]] }] };
    const near = buildBuildings(tile, { lod: 'near', style: STYLE });
    const s = surfaces(near.mesh);
    expect(s.get(SURF_SHEET) || 0).toBeGreaterThanOrEqual(4 * 8);
    expect(s.get(SURF_WINDOW) || 0).toBe(0);
  });

  it('gives a substation a louvre over each door, so that its door wall is no blank cube face', () => {
    const tile = { i: 0, j: 0, ways: WAYS, buildings: [{ id: 16, k: 'transformer_tower', h: 4.2, lv: 1, rs: 'flat', rh: 0, era: 'soviet', ar: 'utility', p: [rc(210, 120, 217, 126)], wf: [[2, 2, 2, 2]] }] };
    const plan = planTile(tile, STYLE);
    const vp = plan.volumes.find((v) => v.bid === 16);
    expect(vp && vp.util).toBeTruthy();
    const front = vp.util.open.get(vp.util.front.index);
    const doors = front.filter((o) => o.pat !== undefined && !o.louvre);
    const louvres = front.filter((o) => o.louvre);
    expect(doors.length).toBeGreaterThan(0);
    expect(louvres.length).toBe(doors.length);
    for (const d of doors) {
      const l = louvres.find((o) => o.x0 > d.x0 && o.x1 < d.x1);
      expect(l).toBeTruthy();
      expect(l.y0).toBeGreaterThan(d.y1);
      expect(l.y1).toBeLessThan(vp.H);
    }
  });
});

describe('present-day layer (architecture.md 7)', () => {
  it('gives about 55 % of the old doors a steel door and glazes 50-70 % of the Soviet balconies', () => {
    const buildings = [];
    for (let i = 0; i < 40; i++) buildings.push({ id: 1000 + i, k: 'apartments', h: 18, lv: 5, rs: 'flat', rh: 0, era: 'historic', ar: 'eclectic', p: [rc(i * 30, 120, i * 30 + 30, 140)], wf: [[2, 1, 0, 1]] });
    for (let i = 0; i < 30; i++) buildings.push(block(2000 + i, i * 80, i * 80 + 72, { p: [rc(i * 80, 300, i * 80 + 72, 312.6)] }));
    const plan = planTile({ i: 0, j: 0, ways: [{ k: 'primary', pl: [0, 10700, 300000, 10700] }, { k: 'residential', pl: [0, 28700, 300000, 28700] }], buildings }, STYLE);
    let doors = 0;
    let steel = 0;
    let balc = 0;
    let glazed = 0;
    for (const v of plan.volumes) {
      for (const s of v.segs) {
        for (const o of s.open) {
          if (o.type !== COL_DOOR || v.st.name !== 'eclectic') continue;
          doors++;
          if (o.leaf === LEAF_STEEL) steel++;
        }
        if (v.st.name !== 'khrushchev') continue;
        for (const b of s.balc) {
          if (b.kind !== 2 || b.var === 'loggia') continue;
          balc++;
          if (b.var === 'plastic' || b.var === 'wood' || b.var === 'boxed') glazed++;
        }
      }
    }
    expect(doors).toBeGreaterThan(30);
    expect(steel / doors).toBeGreaterThan(0.35);
    expect(steel / doors).toBeLessThan(0.75);
    expect(balc).toBeGreaterThan(100);
    expect(glazed / balc).toBeGreaterThan(0.45);
    expect(glazed / balc).toBeLessThan(0.75);
  });
});

const CHUNK = `${ROOT}public/data/spb/chunks/0_-1.vwz`;
describe.skipIf(!existsSync(CHUNK))('real tile 2_-2 with the modern modules', () => {
  it('plans and builds without errors or degenerate triangles', () => {
    const tile = JSON.parse(gunzipSync(readFileSync(CHUNK)).toString('utf8')).tiles['2_-2'];
    const plan = planTile(tile, STYLE);
    expect(plan.stats.error).toBeUndefined();
    const r = buildBuildings(JSON.parse(gunzipSync(readFileSync(CHUNK)).toString('utf8')).tiles['2_-2'], { lod: 'near', relief: 0, style: STYLE });
    if (r.shell) expect(degenerate(r.shell)).toBe(0);
    if (r.detail) expect(degenerate(r.detail)).toBe(0);
  });
});
