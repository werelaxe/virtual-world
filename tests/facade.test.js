import { describe, it, expect } from 'vitest';
import { readFileSync, existsSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';
import { solveStack } from '../src/world/facade/stack.js';
import { STYLES, NOT_HOUSES } from '../src/world/facade/styles.js';
import { ringSegments, KIND_STREET, KIND_COURT, KIND_PARTY, KIND_PASSAGE } from '../src/world/facade/segments.js';
import { planTile, windowAt, wearShares, COL_DOOR, COL_SHOPDOOR, COL_ARCH } from '../src/world/facade/plan.js';
import { facadeColors, tileColorRanks } from '../src/world/facade/colors.js';
import { facadeZones } from '../src/world/facade/zones.js';
import { FacadeWriter, SURF_WALL, SURF_WINDOW, SURF_PANEL } from '../src/world/facade/writer.js';
import { buildBuildings } from '../src/world/geom/buildings.js';

const ROOT = new URL('..', import.meta.url).pathname;
const MANIFEST = JSON.parse(readFileSync(`${ROOT}public/data/spb/manifest.json`, 'utf8'));
const STYLE = MANIFEST.style;

/** Rectangle ring in tile centimetres from metres, counter-clockwise. */
function rc(x0, y0, x1, y1) {
  return [x0 * 100, y0 * 100, x1 * 100, y0 * 100, x1 * 100, y1 * 100, x0 * 100, y1 * 100];
}

/** A primary street along y = 107 m in front of everything at y = 120. */
const WAYS = [{ k: 'primary', pl: [0, 10700, 25000, 10700] }];

function house(id, x0, x1, extra = {}) {
  return { id, k: 'apartments', h: 18, lv: 5, rs: 'flat', rh: 0, era: 'historic', ar: 'eclectic', p: [rc(x0, 120, x1, 140)], wf: [[2, 1, 0, 1]], ...extra };
}

/** Count triangles of a mesh whose area is (nearly) zero; only facade surfaces (codes under 64, not the roofs). */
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
    const ux = p[b] - p[a];
    const uy = p[b + 1] - p[a + 1];
    const uz = p[b + 2] - p[a + 2];
    const vx = p[c] - p[a];
    const vy = p[c + 1] - p[a + 1];
    const vz = p[c + 2] - p[a + 2];
    const cx = uy * vz - uz * vy;
    const cy = uz * vx - ux * vz;
    const cz = ux * vy - uy * vx;
    if (Math.hypot(cx, cy, cz) < 1e-6) bad++;
  }
  return bad;
}

/** Surface codes of every vertex of a mesh. */
function surfaces(mesh) {
  const a = mesh.attributes.aSurf;
  const out = new Map();
  for (let i = 0; i < a.length; i += 4) out.set(a[i], (out.get(a[i]) || 0) + 1);
  return out;
}

describe('height solver (architecture.md 2.1)', () => {
  it('splits every wall of every style into ordered storeys under the crown', () => {
    for (const name of Object.keys(STYLES)) {
      for (const H of [3.2, 6, 9.5, 14, 18, 22, 27, 34]) {
        for (const lv of [1, 2, 4, 6, 9]) {
          for (const t of [0, 0.5, 1]) {
            const s = solveStack(STYLES[name], H, lv, { t });
            const tag = `${name} H${H} lv${lv} t${t}`;
            expect(s.lv, tag).toBeGreaterThanOrEqual(1);
            expect(s.lv, tag).toBeLessThanOrEqual(lv);
            expect(s.floors.length, tag).toBe(s.lv);
            expect(s.floors[0].y0, tag).toBeCloseTo(s.plinth, 9);
            for (let i = 0; i < s.floors.length; i++) {
              const f = s.floors[i];
              expect(f.y1, tag).toBeGreaterThan(f.y0 + 1.5);
              if (i) expect(f.y0, tag).toBeCloseTo(s.floors[i - 1].y1, 6);
            }
            expect(s.corniceY, tag).toBeLessThan(H);
            expect(s.friezeY, tag).toBeLessThanOrEqual(s.corniceY + 1e-9);
            expect(s.plinth, tag).toBeLessThan(s.floors[0].y1);
            if (s.beltA) {
              expect(s.beltA.y0, tag).toBeGreaterThan(s.plinth);
              expect(s.beltA.y1, tag).toBeGreaterThan(s.beltA.y0);
              expect(s.beltA.y1, tag).toBeLessThanOrEqual(H);
            }
          }
        }
      }
    }
  });

  it('lowers the storey count when the wall is too low for it', () => {
    const s = solveStack(STYLES.eclectic, 7, 6, {});
    expect(s.lv).toBeLessThan(6);
    for (const f of s.floors) expect(f.y1 - f.y0).toBeGreaterThan(2.2);
  });

  it('has no plinth or ground floor when raised', () => {
    const s = solveStack(STYLES.classicism, 10, 3, { raised: true });
    expect(s.plinth).toBe(0);
  });

  it('jitters storeys and crown per house so that equal neighbours do not line up (architecture.md 10)', () => {
    // two old houses of the same class, height and storey count, with different seeds
    const ts = [0.05, 0.17, 0.29, 0.41, 0.53, 0.66, 0.78, 0.9];
    for (const name of ['eclectic', 'classicism', 'art_nouveau']) {
      const st = STYLES[name];
      const s = ts.map((t) => solveStack(st, 20.3, 5, { t }));
      const belt = s.map((x) => (x.beltA ? x.beltA.y0 : x.floors[0].y1));
      const second = s.map((x) => x.floors[1].y1);
      const crown = s.map((x) => x.friezeY); // the foot of the crown
      const upper = s.map((x) => x.floors[3].y0);
      let sameBelt = 0, sameSecond = 0, sameCrown = 0, sameUpper = 0, pairs = 0;
      for (let a = 0; a < s.length; a++) {
        for (let b = a + 1; b < s.length; b++) {
          pairs++;
          if (Math.abs(belt[a] - belt[b]) < 0.15) sameBelt++;
          if (Math.abs(second[a] - second[b]) < 0.15) sameSecond++;
          if (Math.abs(crown[a] - crown[b]) < 0.08) sameCrown++;
          if (Math.abs(upper[a] - upper[b]) < 0.12) sameUpper++;
        }
      }
      expect(sameBelt / pairs, name).toBeLessThan(0.35);
      expect(sameSecond / pairs, name).toBeLessThan(0.35);
      expect(sameCrown / pairs, name).toBeLessThan(0.4);
      expect(sameUpper / pairs, name).toBeLessThan(0.35);
      // stable: the same seed gives the same house
      expect(solveStack(st, 20.3, 5, { t: 0.41 }).floors[1].y1).toBe(s[3].floors[1].y1);
    }
  });
});

describe('segments', () => {
  it('merges straight edges with the same flags and splits where the flags change', () => {
    // a 30 x 20 rectangle whose south side has a collinear vertex at x = 10 (same flag) and x = 20 (flag change)
    const ring = [0, 0, 10, 0, 20, 0, 30, 0, 30, 20, 0, 20];
    const segs = ringSegments([ring], [[2, 2, 1, 0, 4, 0]]);
    const kinds = segs.map((s) => [s.kind, Math.round(s.L)]);
    expect(kinds).toContainEqual([KIND_STREET, 20]);
    expect(kinds).toContainEqual([KIND_PARTY, 10]);
    expect(kinds).toContainEqual([KIND_PASSAGE, 30]);
    expect(segs.filter((s) => s.kind === KIND_COURT).length).toBe(2);
    let total = 0;
    for (const s of segs) total += s.L;
    expect(total).toBeCloseTo(100, 6);
    // outer corners of a counter-clockwise ring turn left
    for (const s of segs) if (Math.abs(s.turn1) > 0.1) expect(s.turn1).toBeGreaterThan(0);
  });
});

describe('plan', () => {
  const tile = {
    i: 0, j: 0, ways: WAYS,
    buildings: [
      house(1, 40, 60, { wf: [[2, 1, 0, 0]] }),
      house(2, 60, 85, { ar: 'classicism' }),
      house(3, 85, 105, { ar: 'art_nouveau', wf: [[2, 0, 0, 1]] }),
      { id: 4, k: 'garage', h: 3, lv: 1, rs: 'flat', rh: 0, era: 'soviet', ar: 'utility', p: [rc(140, 150, 150, 160)], wf: [[2, 0, 0, 0]] },
    ],
  };

  it('is deterministic', () => {
    const a = planTile(JSON.parse(JSON.stringify(tile)), STYLE);
    const b = planTile(JSON.parse(JSON.stringify(tile)), STYLE);
    const sig = (p) => p.volumes.map((vp) => vp.segs.map((s) => [s.kind, s.N, Array.from(s.cols || []), s.open.map((o) => [o.type, o.x0.toFixed(3), o.y1.toFixed(3)])]));
    expect(JSON.stringify(sig(a))).toBe(JSON.stringify(sig(b)));
  });

  it('lays a front with at most one portal per 18 m from mapped staircases', () => {
    const en = [];
    for (let x = 42; x < 100; x += 7) en.push([x * 100, 12000, 'staircase']);
    const t = { i: 0, j: 0, ways: [], buildings: [house(10, 40, 100, { en, wf: [[2, 0, 0, 0]] })] };
    const vp = planTile(t, STYLE).volumes[0];
    const front = vp.segs.find((s) => s.kind === KIND_STREET);
    const doors = front.open.filter((o) => o.type === COL_DOOR && !o.back).length;
    expect(doors).toBeGreaterThanOrEqual(1);
    expect(doors).toBeLessThanOrEqual(Math.round(front.L / 18) + 1);
  });

  it('turns untyped entrances on a shopping street into shop doors, not portals', () => {
    const en = [];
    for (let x = 43; x < 100; x += 6) en.push([x * 100, 12000, 'yes']);
    const t = { i: 0, j: 0, ways: WAYS, buildings: [house(11, 40, 100, { en, wf: [[2, 0, 0, 0]] })] };
    const vp = planTile(t, STYLE).volumes[0];
    const front = vp.segs.find((s) => s.kind === KIND_STREET);
    const portals = front.open.filter((o) => o.type === COL_DOOR && !o.back).length;
    const shopDoors = front.open.filter((o) => o.type === COL_SHOPDOOR).length;
    expect(shopDoors).toBeGreaterThanOrEqual(3);
    expect(portals).toBeLessThanOrEqual(2);
  });

  it('cuts one carriage arch where a passage leaves the street, as wide as the corridor', () => {
    const t = {
      i: 0, j: 0, ways: [],
      buildings: [{ id: 3, k: 'apartments', h: 15, lv: 5, rs: 'flat', rh: 0, hp: 1, era: 'historic', ar: 'eclectic', p: [rc(110, 120, 150, 135)] }],
      // a carved part: both lower halves and the upper half keep the id of the part they were cut from
      parts: [
        { id: 33, b: 3, tn: 1, k: 'apartments', h: 4, lv: 1, rs: 'flat', rh: 0, era: 'historic', p: [rc(110, 120, 128, 135)], wf: [[2, 4, 0, 0]] },
        { id: 33, b: 3, tn: 1, k: 'apartments', h: 4, lv: 1, rs: 'flat', rh: 0, era: 'historic', p: [rc(132, 120, 150, 135)], wf: [[2, 0, 0, 4]] },
        { id: 33, b: 3, tn: 2, k: 'apartments', h: 15, mh: 4, lv: 5, rs: 'flat', rh: 0, era: 'historic', p: [rc(110, 120, 150, 135)], wf: [[2, 0, 0, 0]] },
      ],
    };
    const plan = planTile(t, STYLE);
    expect(plan.stats.mouths).toBe(2); // the street side and the courtyard side
    const carved = plan.volumes.find((vp) => vp.vol.carved);
    const front = carved.segs.find((s) => s.kind === KIND_STREET);
    const arches = front.open.filter((o) => o.type === COL_ARCH);
    expect(arches.length).toBe(1);
    expect(arches[0].real).toBe(true);
    expect(arches[0].x1 - arches[0].x0).toBeCloseTo(4, 1);
    expect(arches[0].x0).toBeCloseTo(18, 1);
  });

  it('gives a windowless kind, a no-window flag and a fortress wall no window grid', () => {
    const t = {
      i: 0, j: 0, ways: [],
      buildings: [
        { id: 4, k: 'garage', h: 3, lv: 1, rs: 'flat', rh: 0, era: 'soviet', ar: 'utility', p: [rc(10, 120, 20, 130)], wf: [[2, 0, 0, 0]] },
        house(5, 30, 50, { nw: 1 }),
        house([...NOT_HOUSES][0], 60, 90, { ar: 'classicism' }),
      ],
    };
    for (const vp of planTile(t, STYLE).volumes) expect(vp.blank).toBe(true);
    const near = buildBuildings(t, { lod: 'near', style: STYLE });
    expect(surfaces(near.mesh).get(SURF_WINDOW) || 0).toBe(0);
    const mid = buildBuildings(t, { lod: 'mid', style: STYLE });
    const s = mid.mesh.attributes.aSurf;
    const w = mid.mesh.attributes.aWin;
    for (let i = 0; i < s.length; i += 4) if (s[i] === SURF_WALL) expect(w[i + 3]).toBe(0);
  });
});

describe('plan: special kinds and streets', () => {
  it('draws a roof on open sides as a fascia under the roof, not a box', () => {
    const t = { i: 0, j: 0, ways: [], buildings: [{ id: 8, k: 'roof', h: 4, lv: 1, rs: 'flat', rh: 0, era: 'soviet', ar: 'utility', p: [rc(10, 150, 20, 160)], wf: [[0, 0, 0, 0]] }] };
    const vp = planTile(t, STYLE).volumes[0];
    expect(vp.base).toBeCloseTo(3.6, 6);
    expect(vp.blank).toBe(true);
    const near = buildBuildings(t, { lod: 'near', style: STYLE });
    // the collision walls start under the fascia: one can walk under the roof
    for (let k = 0; k < near.solids.segs.length; k += 6) expect(near.solids.segs[k + 4]).toBeGreaterThan(3.5);
  });

  it('keeps a raised roof over a passage as a mass painted like the wings it spans', () => {
    const wing = (id, x0, x1) => ({ id, k: 'yes', h: 20, lv: 4, rs: 'flat', rh: 0, era: 'historic', ar: 'classicism', c: '#e8d08c', p: [rc(x0, 150, x1, 180)], wf: [[0, 0, 0, 0]] });
    const t = {
      i: 0, j: 0, ways: [],
      buildings: [wing(1, 10, 40), wing(3, 52, 90), { id: 2, k: 'roof', h: 14, mh: 6, lv: 2, rs: 'flat', rh: 0, era: 'modern', ar: 'utility', nw: 1, p: [rc(40, 150, 52, 180)], wf: [[0, 0, 0, 0]] }],
    };
    const vps = planTile(t, STYLE).volumes;
    const roof = vps.find((vp) => vp.bid === 2);
    const wingVp = vps.find((vp) => vp.bid === 1);
    expect(roof.base).toBeCloseTo(6, 6);
    expect(roof.colors.wall).toEqual(wingVp.colors.wall);
  });

  it('gives a low sacral volume (a colonnade, a porch) no row of windows', () => {
    const t = { i: 0, j: 0, ways: [], buildings: [{ id: 9, k: 'cathedral', h: 4.5, lv: 1, rs: 'flat', rh: 0, era: 'historic', ar: 'classicism', p: [rc(10, 120, 40, 130)], wf: [[2, 0, 0, 0]] }] };
    expect(planTile(t, STYLE).volumes[0].blank).toBe(true);
    const chapel = { id: 9, k: 'chapel', h: 4.6, lv: 1, rs: 'hipped', rh: 0.6, era: 'historic', ar: 'eclectic', p: [rc(10, 120, 14, 124)], wf: [[2, 2, 2, 2]] };
    const vp = planTile({ i: 0, j: 0, ways: [], buildings: [chapel] }, STYLE).volumes[0]; // a chapel is that low itself
    expect(vp.blank).toBe(false);
    expect(vp.segs.filter((s) => windowAt(vp, s, 0, 0)).length).toBe(3);
  });

  it('keeps the ground floor of a carved front whose nearly straight edges merge into one chord', () => {
    // the wall stands 0.3 m inside the chord at the bend: the arch is as wide as the passage, not as the bend is deep
    const cm = (v) => Math.round(v * 100);
    const ring = (pts) => [pts.flatMap(([x, y]) => [cm(x), cm(y)])];
    const base = { k: 'apartments', rs: 'flat', rh: 0, era: 'historic', ar: 'eclectic' };
    const front = [[10, 100], [35, 100.3], [60, 100]];
    const tile = {
      i: 0, j: 0, ways: WAYS,
      buildings: [{ ...base, id: 5, h: 16, lv: 4, hp: 1, p: ring([...front, [60, 115], [10, 115]]), wf: [[2, 2, 0, 0, 0]] }],
      parts: [
        { ...base, id: 51, b: 5, tn: 1, h: 4.5, lv: 1, p: ring([[10, 100], [33, 100.276], [33, 115], [10, 115]]), wf: [[2, 4, 0, 0]] },
        { ...base, id: 51, b: 5, tn: 1, h: 4.5, lv: 1, p: ring([[37, 100.276], [60, 100], [60, 115], [37, 115]]), wf: [[2, 0, 0, 4]] },
        { ...base, id: 51, b: 5, tn: 2, h: 16, mh: 4.5, lv: 3, p: ring([...front, [60, 115], [10, 115]]), wf: [[2, 2, 0, 0, 0]] },
      ],
    };
    const vp = planTile(tile, STYLE).volumes.find((v) => v.vol.carved);
    const s = vp.segs.find((q) => q.L > 45 && q.mouths && q.ay < 101 && q.by < 101);
    expect(s.count).toBe(2);
    expect(s.mouths.length).toBe(1);
    expect(s.mouths[0].x0).toBeCloseTo(23, 1);
    expect(s.mouths[0].x1).toBeCloseTo(27, 1);
    expect(s.mouths[0].gap).toBeCloseTo(0.276, 2); // closed by the jambs (archRelief)
  });

  it('paints a church in one colour and lights a high one by two rows of windows, with no belt and no blind attic', () => {
    const plan = (h, ar = 'baroque') => {
      const b = { id: 9, k: 'church', h, lv: 1, rs: 'flat', rh: 0, era: 'historic', ar, p: [rc(10, 120, 50, 140)], wf: [[2, 0, 0, 0]] };
      const tile = { i: 0, j: 0, ways: WAYS, buildings: [b] };
      for (const lod of ['near', 'mid']) {
        const mesh = buildBuildings(tile, { lod, style: STYLE });
        expect(mesh).toBeTruthy();
      }
      return planTile(tile, STYLE).volumes[0];
    };
    for (const [h, rows] of [[8, 1], [17, 2], [24, 2]]) {
      const vp = plan(h);
      expect(vp.stack.lv).toBe(rows);
      expect(vp.rowsS.filter(Boolean).length).toBe(rows);
      expect(vp.stack.beltA).toBeNull();
      expect(vp.stack.attic).toBeNull();
      expect(vp.colors.ground).toEqual(vp.colors.wall);
      const s = vp.segs.find((q) => q.N > 2);
      expect(windowAt(vp, s, 0, 0).lit).toBe(3); // no curtains, no lamp of a flat
      // no bare third of a wall under the cornice, and the panel of a row can hold its window (10.2 m)
      expect(vp.rowsS[rows - 1].y1).toBeGreaterThan(0.66 * h);
      vp.rowsS.forEach((r, i) => {
        expect(r.y0).toBeGreaterThan(vp.stack.floors[i].y0);
        expect(r.y1).toBeLessThan(vp.stack.floors[i].y1 + 1e-9);
        expect(r.y1).toBeLessThan(vp.stack.friezeY);
        expect(r.y1 - (i ? vp.stack.floors[i].y0 : 0)).toBeLessThan(10.2);
      });
    }
  });

  it('opens an arched window in every face of a drum, of a belfry tier and of a small chapel, but not where the data says nw', () => {
    const gon = (n, d) => {
      const out = [];
      for (let k = 0; k < n; k++) out.push(Math.round(3000 + 50 * d * Math.cos((2 * Math.PI * k) / n)), Math.round(13000 + 50 * d * Math.sin((2 * Math.PI * k) / n)));
      return out;
    };
    const plan = (n, d, extra) => {
      const b = { id: 9, k: 'church', lv: 1, rs: 'dome', rh: 4, h: 25, mh: 14, era: 'historic', ar: 'baroque', p: [gon(n, d)], wf: [new Array(n).fill(2)], ...extra };
      return planTile({ i: 0, j: 0, ways: WAYS, buildings: [b] }, STYLE).volumes[0];
    };
    const drum = plan(12, 8.6);
    expect(drum.blank).toBe(false);
    expect(drum.segs.every((s) => s.N === 1 && windowAt(drum, s, 0, 0))).toBe(true);
    expect(drum.rowsS[0].y1).toBeLessThan(drum.stack.friezeY);
    expect(plan(12, 8.6, { nw: 1 }).blank).toBe(true);
    expect(plan(12, 8.6, { k: 'yes' }).blank).toBe(true); // a dome on a house
    const chapel = plan(8, 5.9, { rs: 'hipped', rh: 1.1, h: 7.7, mh: 0 });
    expect(chapel.segs.filter((s) => windowAt(chapel, s, 0, 0)).length).toBeGreaterThanOrEqual(7); // the door has one
  });

  it('opens shops along an avenue but hardly along an embankment', () => {
    const fronts = (ways) => {
      let shops = 0;
      for (let k = 0; k < 40; k++) {
        const t = { i: 0, j: 0, ways, buildings: [house(1000 + k, 40, 70, { wf: [[2, 0, 0, 0]] })] };
        const seg = planTile(t, STYLE).volumes[0].segs.find((s) => s.kind === KIND_STREET);
        if (seg.shops) shops++;
      }
      return shops;
    };
    const avenue = fronts([{ k: 'primary', n: 'Невский проспект', pl: [0, 10700, 25000, 10700] }]);
    const quay = fronts([{ k: 'primary', n: 'набережная реки Фонтанки', pl: [0, 10700, 25000, 10700] }]);
    expect(avenue).toBeGreaterThan(25);
    expect(quay).toBeLessThan(15);
  });
});

describe('colours (architecture.md 5)', () => {
  it('never gives two party-wall neighbours the same palette id', () => {
    const buildings = [];
    for (let k = 0; k < 24; k++) {
      const wf = [[2, k < 23 ? 1 : 0, 0, k > 0 ? 1 : 0]];
      buildings.push(house(100 + k, 10 + 9 * k, 19 + 9 * k, { ar: k % 3 ? 'eclectic' : 'classicism', wf }));
    }
    const ranks = tileColorRanks(buildings, STYLE);
    const keys = buildings.map((b) => facadeColors(b, STYLE, { rank: ranks.get(b.id) || 0 }).key);
    for (let k = 1; k < keys.length; k++) if (keys[k] && keys[k - 1]) expect(keys[k], `pair ${k}`).not.toBe(keys[k - 1]);
  });

  it('keeps the mapped colour', () => {
    // a CSS name (`red`) becomes the red paint of the palette (5.6 saturation ceiling, palette.js tagPaint)
    const c = facadeColors(house(7, 0, 10, { c: '#ff0000' }), STYLE);
    expect(c.wall[0]).toBeGreaterThan(150);
    expect(c.wall[0]).toBeGreaterThan(c.wall[1] + 40);
    // a believable pale paint is kept as tagged; a strong one keeps its hue and value, with less saturation
    expect(facadeColors(house(7, 0, 10, { c: '#b08a7a' }), STYLE).wall).toEqual([0xb0, 0x8a, 0x7a]);
    const strong = facadeColors(house(7, 0, 10, { c: '#b0645a' }), STYLE).wall;
    expect(strong[0]).toBe(0xb0);
    expect((strong[0] - strong[2]) / strong[0]).toBeLessThan(0.45);
    expect(strong[1] - strong[2]).toBeGreaterThan(5);
  });

  it('fades the courtyard ochre and the painted firewalls to faded paint (6.2, 6.4)', () => {
    const sat = (c) => (Math.max(...c) - Math.min(...c)) / Math.max(1, Math.max(...c));
    let yellow = 0;
    for (let k = 0; k < 200; k++) {
      const c = facadeColors(house(1000 + k, 0, 10, { ar: 'eclectic' }), STYLE);
      expect(sat(c.court), `court ${k}`).toBeLessThanOrEqual(0.48);
      if (!c.partyBrick) expect(sat(c.party), `party ${k}`).toBeLessThanOrEqual(0.48);
      const [r, g, b] = c.court;
      if (r > b + 40 && g > b + 25) yellow++;
    }
    // still mostly ochre (C1 .45 + C2 .20 of the courtyards)
    expect(yellow).toBeGreaterThan(90);
  });

  it('keeps the parade streets painted and leaves the lanes to themselves (2.8, 8)', () => {
    const seg = (street, extra = {}) => ({ kind: KIND_STREET, street, ...extra });
    const parade = wearShares([seg(2, { tierA: true })], STYLES.eclectic);
    const avenue = wearShares([seg(2)], STYLES.eclectic);
    const quay = wearShares([seg(1, { quay: true })], STYLES.eclectic);
    const street = wearShares([seg(1)], STYLES.eclectic);
    const lane = wearShares([seg(0)], STYLES.eclectic);
    const yard = wearShares([{ kind: KIND_COURT, street: 2 }], STYLES.eclectic);
    expect(parade.tired).toBe(0);
    expect(quay.tired).toBeLessThan(avenue.tired);
    expect(yard).toEqual(lane);
    const row = [parade, avenue, street, lane];
    for (let k = 1; k < row.length; k++) {
      expect(row[k].tired, `tired ${k}`).toBeGreaterThan(row[k - 1].tired);
      expect(row[k].fresh, `fresh ${k}`).toBeLessThan(row[k - 1].fresh);
      expect(row[k].fresh + row[k].tired).toBeLessThan(0.7);
    }
    // the best street a house stands on decides; a palace or a church is kept like a parade front in any lane
    expect(wearShares([seg(0), seg(2)], STYLES.eclectic)).toEqual(avenue);
    expect(wearShares([seg(0)], STYLES.eclectic, true)).toEqual(parade);
  });

  it('gives a house the same paint whatever its street: only the dirt follows the street (2.8)', () => {
    const lane = { fresh: 0.12, tired: 0.42 };
    const parade = { fresh: 0.6, tired: 0 };
    const n = { 0: 0, 0.5: 0, 1: 0 };
    for (let k = 0; k < 400; k++) {
      const h = house(3000 + k, 0, 10);
      const far = facadeColors(h, STYLE);
      const a = facadeColors(h, STYLE, lane);
      const b = facadeColors(h, STYLE, parade);
      expect(a.wall).toEqual(far.wall);
      expect(b.wall).toEqual(far.wall);
      expect(a.court).toEqual(far.court);
      expect(b.cond).toBeLessThan(1);
      expect(a.cond).toBeGreaterThanOrEqual(b.cond);
      n[a.cond]++;
    }
    expect(n[0] / 400).toBeGreaterThan(0.06);
    expect(n[0] / 400).toBeLessThan(0.19);
    expect(n[1] / 400).toBeGreaterThan(0.34);
    expect(n[1] / 400).toBeLessThan(0.5);
  });
});

describe('geometry', () => {
  const tile = {
    i: 0, j: 0, ways: WAYS,
    buildings: [
      house(1, 40, 60, { wf: [[2, 1, 0, 0]] }),
      house(2, 60, 85, { ar: 'classicism', en: [[7000, 12000, 'main']] }),
      house(3, 85, 105, { ar: 'art_nouveau', wf: [[2, 0, 0, 1]] }),
      house(6, 120, 160, { ar: 'stalinist', h: 24, lv: 7, wf: [[2, 0, 0, 0]] }),
      house(7, 170, 200, { ar: 'khrushchev', h: 15, lv: 5, era: 'soviet', wf: [[2, 0, 0, 0]] }),
    ],
  };

  it('builds three levels with growing detail and no degenerate triangles', () => {
    const mid = buildBuildings(tile, { lod: 'mid', style: STYLE });
    const near = buildBuildings(tile, { lod: 'near', style: STYLE });
    const tris = (m) => (m.index ? m.index.length : m.attributes.position.length / 3) / 3;
    expect(tris(near.mesh)).toBeGreaterThan(tris(mid.mesh));
    expect(degenerate(mid.mesh)).toBe(0);
    expect(degenerate(near.mesh)).toBe(0);
    // the flat level draws the floor runs as panels and the ground floor openings for real
    const sn = surfaces(near.mesh);
    expect(sn.get(SURF_PANEL) || 0).toBeGreaterThan(0);
    let relief = 0;
    for (let q = 0; q < 4; q++) {
      const r = buildBuildings(tile, { lod: 'near', relief: q, style: STYLE });
      if (!r.shell) continue;
      expect(degenerate(r.shell)).toBe(0);
      if (r.detail) expect(degenerate(r.detail)).toBe(0);
      relief += tris(r.shell) + (r.detail ? tris(r.detail) : 0);
    }
    expect(relief).toBeGreaterThan(tris(near.mesh));
  });

  it('writer extrusion closes its ends without slivers', () => {
    const E = new FacadeWriter();
    const mb = E.buffer(64);
    E.target(mb);
    E.frame(0, 0, 1, 0, 0, 10, 10);
    E.surf(18).col([200, 190, 180]);
    // a cornice whose first and last points lie on the wall plane, with square capped ends
    E.extrude([0, 9, 0.2, 9.1, 0.35, 9.4, 0.35, 9.6, 0, 9.7], 1, 9, NaN, NaN);
    const mesh = { attributes: { position: mb.a.position.subarray(0, mb.count * 3) }, index: mb.index.subarray(0, mb.indexCount) };
    expect(mb.indexCount).toBeGreaterThan(0);
    expect(degenerate(mesh)).toBe(0);
    // a wall facing south (+z in three.js) along +x: the profile stands out towards +z
    let maxZ = -Infinity;
    for (let i = 2; i < mb.count * 3; i += 3) maxZ = Math.max(maxZ, mb.a.position[i]);
    expect(maxZ).toBeCloseTo(0.35, 5);
  });
});

describe('zones', () => {
  const tile = {
    i: 0, j: 0, ways: WAYS,
    buildings: [
      house(1, 40, 60, { wf: [[2, 1, 0, 0]] }),
      house(2, 60, 85, { ar: 'classicism', en: [[7000, 12000, 'main']] }),
      house(3, 85, 105, { ar: 'art_nouveau', wf: [[2, 0, 0, 1]] }),
    ],
  };
  const z = facadeZones(tile, STYLE);

  it('lists every wall with ordered vertical zones', () => {
    expect(z.walls.length).toBeGreaterThanOrEqual(12);
    for (const w of z.walls) {
      expect(['street', 'court', 'party', 'passage']).toContain(w.kind);
      expect(w.top).toBeGreaterThan(w.base);
      expect(w.plinthTop).toBeGreaterThanOrEqual(w.base);
      expect(w.groundTop).toBeGreaterThan(w.plinthTop);
      expect(w.cornice.y1).toBeCloseTo(w.top, 6);
      for (const o of w.ground) {
        expect(o.u0).toBeGreaterThanOrEqual(-1e-6);
        expect(o.u1).toBeLessThanOrEqual(w.L + 1e-6);
        expect(o.u1).toBeGreaterThan(o.u0);
      }
    }
  });

  it('puts address plates 3.0 to 4.2 m above the pavement and signs under belt A', () => {
    for (const w of z.walls) {
      if (w.kind !== 'street') continue;
      expect(w.plateY - 0.15).toBeGreaterThanOrEqual(3.0 - 1e-6);
      expect(w.plateY - 0.15).toBeLessThanOrEqual(4.2 + 1e-6);
      if (w.signBand) {
        expect(w.signBand.y1).toBeLessThanOrEqual(w.groundTop);
        expect(w.signBand.y1 - w.signBand.y0).toBeLessThanOrEqual(0.8 + 1e-6);
        for (const o of w.ground) if (o.type !== 'arch') expect(o.y1).toBeLessThanOrEqual(w.signBand.y0);
      }
    }
  });

  it('keeps piers clear of openings and answers isFree', () => {
    for (const w of z.walls) {
      for (const [p0, p1] of w.groundPiers) {
        expect(p1 - p0).toBeGreaterThanOrEqual(0.3 - 1e-6);
        for (const o of w.ground) expect(p1 <= o.u0 + 1e-6 || p0 >= o.u1 - 1e-6).toBe(true);
      }
      const win = w.ground.find((o) => o.type === 'window' || o.type === 'shop');
      if (win) expect(w.isFree((win.u0 + win.u1) / 2 - 0.1, (win.u0 + win.u1) / 2 + 0.1, (win.y0 + win.y1) / 2, (win.y0 + win.y1) / 2 + 0.1)).toBe(false);
    }
  });

  it('maps a data edge onto its wall run', () => {
    const b = tile.buildings[1];
    const w = z.forEdge(b, 0, 0);
    expect(w.kind).toBe('street');
    expect(w.s1 - w.s0).toBeCloseTo(25, 3);
    expect(w.normal[1]).toBeCloseTo(-1, 6); // the south side faces south
    const p = z.forEdge(b, 0, 1);
    expect(p.kind).toBe('party');
    expect(z.forBuilding(b).length).toBe(4);
  });
});

const CHUNK = `${ROOT}public/data/spb/chunks/0_-1.vwz`;
describe.skipIf(!existsSync(CHUNK))('real tile 2_-2 (Nevsky at the Kazan Cathedral)', () => {
  const tile = JSON.parse(gunzipSync(readFileSync(CHUNK)).toString('utf8')).tiles['2_-2'];

  it('finds a mouth for every passage the data marks', () => {
    const plan = planTile(tile, STYLE);
    expect(plan.stats.error).toBeUndefined();
    expect(plan.stats.mouths).toBeGreaterThan(0);
    // ao lists mouths edge by edge; one drawn mouth may join two of them at a vertex
    expect(plan.stats.mouths).toBeGreaterThanOrEqual(Math.floor(plan.stats.aoMouths * 0.6));
  });

  it('keeps the front doors sparse', () => {
    const z = facadeZones(tile, STYLE);
    let len = 0;
    let doors = 0;
    for (const w of z.walls) {
      if (w.kind !== 'street') continue;
      len += w.L;
      doors += w.ground.filter((o) => o.type === 'door').length;
      expect(w.ground.filter((o) => o.type === 'door').length).toBeLessThanOrEqual(Math.max(2, Math.round(w.L / 18) + 1));
    }
    expect(len / doors).toBeGreaterThan(20);
  });
});

describe('near mesh index compaction (layers/buildings.js)', async () => {
  const { compactIndex } = await import('../src/world/layers/buildings.js');
  it('keeps the non-wall range and the quarters not shown as relief, in order', () => {
    const src = Uint16Array.from({ length: 30 }, (_, i) => i);
    const dst = new Uint16Array(30);
    const cells = [0, 6, 6, 6, 12, 6, 18, 6, 24, 6];
    expect(compactIndex(src, dst, cells, 0)).toBe(30);
    expect(Array.from(dst)).toEqual(Array.from(src));
    const n = compactIndex(src, dst, cells, 0b0101);
    expect(n).toBe(18);
    expect(Array.from(dst.subarray(0, n))).toEqual([0, 1, 2, 3, 4, 5, 12, 13, 14, 15, 16, 17, 24, 25, 26, 27, 28, 29]);
    expect(compactIndex(src, dst, cells, 0b1111)).toBe(6);
  });
});
