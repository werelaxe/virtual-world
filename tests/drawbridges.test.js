// The drawbridges: timetable, closing, where the lifting parts are (src/world/bridges/schedule.js); the leaves
// as geometry (draw.js, leaf.js), the hole they leave in the fixed deck (build.js) and the runtime helpers.
import { describe, it, expect } from 'vitest';
import { readFileSync, existsSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';
import { fileURLToPath } from 'node:url';
import {
  drawOpening, drawClosed, drawSpan, CLOSE_AHEAD, LEAF_TIME, LEAF_ANGLE, raisedAngle,
} from '../src/world/bridges/schedule.js';
import {
  drawDeck, drawLeaves, allLeaves, leafRest, leafDepth, leafPoint, leafPlan, leafHeightAt, leafRect, leafAngle,
  TAIL, BARRIER_AHEAD, ROOT_DEPTH, TOE_DEPTH, PIT_DEPTH,
} from '../src/world/bridges/draw.js';
import { DRAW_SPANS, DRAW_TIMES, DRAW_DECKS } from '../src/cities/spb/bridges.js';
import { buildLeaf, barrierLines, lampStations, drawStyle, END_POST, PIT_WALL } from '../src/world/bridges/leaf.js';
import { buildBridges, tableSpans } from '../src/world/bridges/build.js';
import { wholeDeck, bridgeStyle } from '../src/world/bridges/types.js';
import { DrawBridges, boomGeometry, clipRingToConvex, moveWalker, SLIDE_FROM } from '../src/world/bridges/leaves.js';
import { drawUniforms, leafCarryExt, gapCutExt, leafPointUniforms, LEAF_POINT_GLSL, MAX_CARRIED, MAX_GAPS } from '../src/world/bridges/leafShader.js';
import { leaf as leafTask } from '../src/workers/tasks/drawbridge.js';
import { deckProfile } from '../src/world/bridges.js';
import { pointAtPolyline } from '../src/core/geo.js';
import { KIND } from '../src/world/embankments/patterns.js';
import { LampLight } from '../src/world/lamps/light.js';
import { LIGHT_STRIDE } from '../src/world/lamps/catalog.js';
import { BRIDGE as LOMONOSOV } from '../src/cities/spb/landmarks/lomonosov-bridge.js';
import { Group, MeshStandardMaterial, ShaderLib, Vector3 } from 'three';
import { PropRenderer } from '../src/world/props/renderer.js';
import { extendMaterial } from '../src/core/shader.js';
import { Env } from '../src/core/env.js';
import { createFarGroundMaterial } from '../src/world/far/material.js';
import { makeUniforms, makeModelMaterial } from '../src/world/props/material.js';
import { BARRIER_MODELS, buildBarrierModels } from '../src/world/barriers/models.js';

const JULY = 200;
const hm = (h, m) => h + m / 60;

describe('drawbridge contract', () => {
  it('lists the lifting part of every bridge of the timetable', () => {
    expect(DRAW_SPANS.map((s) => s.name).sort()).toEqual(Object.keys(DRAW_TIMES).sort());
    for (const s of DRAW_SPANS) {
      for (const k of ['x0', 'z0', 'x1', 'z1', 'hw']) expect(Number.isFinite(s[k]), `${s.name}.${k}`).toBe(true);
      expect([1, 2]).toContain(s.leaves);
      const len = Math.hypot(s.x1 - s.x0, s.z1 - s.z0);
      expect(len).toBeGreaterThan(38);
      expect(len).toBeLessThan(60);
      expect(s.hw).toBeGreaterThan(10);
      expect(s.hw).toBeLessThan(20);
      expect(drawSpan(s.name)).toBe(s);
    }
    expect(drawSpan('Аничков мост')).toBe(null);
    expect(drawSpan(undefined)).toBe(null);
  });

  it('gives the sourced sizes: Palace 56.6 m between the pivots, Trinity 43 m and Liteyny 55.4 m single leaves', () => {
    const len = (n) => {
      const s = drawSpan(n);
      return Math.hypot(s.x1 - s.x0, s.z1 - s.z0);
    };
    expect(len('Дворцовый мост')).toBeCloseTo(56.6, 1);
    expect(len('Троицкий мост')).toBeCloseTo(43, 1);
    expect(len('Литейный мост')).toBeCloseTo(55.4, 1);
    expect(drawSpan('Троицкий мост').leaves).toBe(1);
    expect(drawSpan('Литейный мост').leaves).toBe(1);
    for (const n of ['Дворцовый мост', 'Благовещенский мост', 'Большеохтинский мост', 'мост Александра Невского', 'Биржевой мост', 'Тучков мост']) {
      expect(drawSpan(n).leaves, n).toBe(2);
    }
    // the single leaves turn about their end at the left (south) bank: the pivot lies south of the free end
    for (const n of ['Троицкий мост', 'Литейный мост']) expect(drawSpan(n).z0, n).toBeGreaterThan(drawSpan(n).z1);
  });

  it('closes the span 5 minutes before the leaves rise and until they are down', () => {
    const n = 'Дворцовый мост';
    expect(CLOSE_AHEAD).toBeCloseTo(5 / 60, 6);
    expect(drawClosed(n, hm(1, 4), JULY)).toBe(false);
    expect(drawClosed(n, hm(1, 5) + 1e-6, JULY)).toBe(true);
    expect(drawOpening(n, hm(1, 9), JULY)).toBe(0);
    expect(drawClosed(n, hm(1, 9), JULY)).toBe(true);
    expect(drawClosed(n, hm(2, 0), JULY)).toBe(true);
    expect(drawClosed(n, hm(2, 49), JULY)).toBe(true);
    expect(drawOpening(n, hm(2, 49), JULY)).toBeGreaterThan(0);
    // down at 02:50: traffic until 5 minutes before the second raising at 03:10
    expect(drawClosed(n, hm(2, 50) + 1e-6, JULY)).toBe(false);
    expect(drawClosed(n, hm(3, 4), JULY)).toBe(false);
    expect(drawClosed(n, hm(3, 6), JULY)).toBe(true);
    expect(drawClosed(n, hm(4, 54), JULY)).toBe(true);
    expect(drawClosed(n, hm(4, 56), JULY)).toBe(false);
    expect(drawClosed(n, 13, JULY)).toBe(false);
  });

  it('never reports a raised leaf over an open span', () => {
    for (const s of DRAW_SPANS) {
      for (let h = 0; h < 24; h += 1 / 120) {
        if (drawOpening(s.name, h, JULY) > 0) expect(drawClosed(s.name, h, JULY), `${s.name} at ${h}`).toBe(true);
      }
    }
  });

  it('keeps every bridge down in winter, on the holiday nights and for bridges that do not open', () => {
    for (const s of DRAW_SPANS) {
      for (const day of [20, 99, 335, 360, 122, 130]) {
        expect(drawClosed(s.name, 2.5, day), `${s.name} day ${day}`).toBe(false);
        expect(drawOpening(s.name, 2.5, day)).toBe(0);
      }
      // the first and the last opening of the year: the small hours of 10 April and of 30 November (life.md 10.4)
      expect(drawClosed(s.name, 2.5, 100)).toBe(true);
      expect(drawOpening(s.name, 2.5, 100)).toBeGreaterThan(0);
      expect(drawClosed(s.name, 2.5, 334)).toBe(true);
    }
    expect(drawClosed('Сампсониевский мост', 2.5, JULY)).toBe(false);
    expect(drawClosed(null, 2.5, JULY)).toBe(false);
  });

  it('eases the leaves in and out over about 4 minutes', () => {
    const n = 'Троицкий мост';
    const a = hm(1, 20);
    expect(drawOpening(n, a, JULY)).toBe(0);
    const q = drawOpening(n, a + LEAF_TIME * 0.25, JULY);
    const h = drawOpening(n, a + LEAF_TIME * 0.5, JULY);
    expect(q).toBeGreaterThan(0);
    expect(q).toBeLessThan(0.25); // slower than linear at the start
    expect(h).toBeCloseTo(0.5, 6);
    expect(drawOpening(n, a + LEAF_TIME, JULY)).toBeCloseTo(1, 6);
    expect(drawOpening(n, hm(4, 50) - LEAF_TIME * 0.5, JULY)).toBeCloseTo(0.5, 6);
  });
});

// ---------------------------------------------------------------------------------------------------------------
// The leaves

const ROOT = fileURLToPath(new URL('../public/data/spb/', import.meta.url));
const manifest = JSON.parse(readFileSync(`${ROOT}manifest.json`, 'utf8'));
const T = manifest.tileSize;
const CURB = manifest.curbHeight;
const WATER = manifest.waterLevel;
const chunks = {};

function loadTile(i, j) {
  const key = `${Math.floor(i / 4)}_${Math.floor(j / 4)}`;
  if (!(key in chunks)) {
    const file = `${ROOT}chunks/${key}.vwz`;
    if (!existsSync(file)) chunks[key] = null;
    else {
      let b = readFileSync(file);
      try {
        b = gunzipSync(b);
      } catch {
        // the file is plain JSON already
      }
      chunks[key] = JSON.parse(b.toString('utf8'));
    }
  }
  return chunks[key] && chunks[key].tiles[`${i}_${j}`];
}

/** The tiles around a draw span that hold its deck: `[{i, j, tile, piece}]`. */
function tilesOf(name) {
  const sp = drawSpan(name);
  const d = DRAW_DECKS[name];
  const i0 = Math.floor((sp.x0 + sp.x1) / 2 / T);
  const j0 = Math.floor(-(sp.z0 + sp.z1) / 2 / T);
  const out = [];
  for (let i = i0 - 1; i <= i0 + 1; i++) {
    for (let j = j0 - 1; j <= j0 + 1; j++) {
      const tile = loadTile(i, j);
      const piece = tile && tile.bridges && tile.bridges.find((x) => drawDeck(x) === d);
      if (piece) out.push({ i, j, tile, piece });
    }
  }
  return out;
}

describe('draw span tables agree with the bake', () => {
  for (const sp of DRAW_SPANS) {
    it(`${sp.name}: deck profile, pivots and width`, () => {
      const d = DRAW_DECKS[sp.name];
      expect(d, 'entry of DRAW_DECKS').toBeTruthy();
      const tiles = tilesOf(sp.name);
      expect(tiles.length).toBeGreaterThan(0);
      const piece = tiles[0].piece;
      expect(piece.L).toBeCloseTo(d.L, 1);
      expect(piece.rise).toBeCloseTo(d.rise, 2);
      expect(piece.ramp).toBeCloseTo(d.ramp, 3);
      expect(piece.th).toBeCloseTo(d.th, 2);
      // the ends of the span: the stations of the table on the baked axis, moved across to the middle of the deck
      const off = (d.side[0] - d.side[1]) / 2;
      const pt = { x: 0, y: 0, dx: 1, dy: 0 };
      for (const [k, x, z, y] of [[0, sp.x0, sp.z0, sp.y0], [1, sp.x1, sp.z1, sp.y1]]) {
        pointAtPolyline(piece.ax, d.at[k], pt);
        expect(Math.hypot(pt.x - pt.dy * off - x, pt.y + pt.dx * off + z), `end ${k}`).toBeLessThan(0.3);
        expect(deckProfile(piece, d.at[k], CURB), `deck height at end ${k}`).toBeCloseTo(y, 1);
      }
      expect(sp.hw).toBeLessThanOrEqual((d.side[0] + d.side[1]) / 2 + 0.05);
      // the piers of the span stand behind its ends, outside it
      const lo = Math.min(d.at[0], d.at[1]);
      const hi = Math.max(d.at[0], d.at[1]);
      expect(d.piers.some((p) => Math.abs(p[1] - lo) < 0.01), 'a pier ends where the span starts').toBe(true);
      expect(d.piers.some((p) => Math.abs(p[0] - hi) < 0.01), 'a pier starts where the span ends').toBe(true);
      for (const p of d.piers) expect(p[1] <= lo + 0.01 || p[0] >= hi - 0.01, `pier ${p} outside the span`).toBe(true);
    }, 60000);
  }
});

describe('leaf frames', () => {
  it('gives two half-length leaves or one whole one, pivots at the ends of the span', () => {
    expect(allLeaves(CURB, WATER).length).toBe(DRAW_SPANS.reduce((n, s) => n + s.leaves, 0));
    for (const sp of DRAW_SPANS) {
      const L = drawLeaves(sp.name, CURB, WATER);
      expect(L.length).toBe(sp.leaves);
      const span = Math.hypot(sp.x1 - sp.x0, sp.z1 - sp.z0);
      expect(L[0].len).toBeCloseTo(span / sp.leaves, 6);
      expect([L[0].px, L[0].pz]).toEqual([sp.x0, sp.z0]);
      if (L[1]) {
        expect([L[1].px, L[1].pz]).toEqual([sp.x1, sp.z1]);
        expect(L[1].dx).toBeCloseTo(-L[0].dx, 9);
        // the free ends meet at one height and one station
        expect(L[0].py + leafRest(L[0], L[0].len, CURB)).toBeCloseTo(L[1].py + leafRest(L[1], L[1].len, CURB), 3);
        expect(L[0].s0 + L[0].sd * L[0].len).toBeCloseTo(L[1].s0 + L[1].sd * L[1].len, 1);
      }
      for (const l of L) {
        expect(Math.hypot(l.dx, l.dz)).toBeCloseTo(1, 9);
        expect(l.tail).toBeGreaterThan(1);
        expect(l.tail).toBeLessThanOrEqual(TAIL);
        expect(l.tail).toBeLessThan(l.pier); // the pit stays inside the pier
        expect(l.root).toBeLessThanOrEqual(ROOT_DEPTH);
        expect(l.root).toBeGreaterThan(TOE_DEPTH);
        expect(l.py - l.root, 'the steel of the root stays above the water').toBeGreaterThan(WATER);
      }
    }
    expect(drawLeaves('Аничков мост')).toEqual([]);
  });

  it('lies on the baked deck profile when it is down', () => {
    for (const l of allLeaves(CURB, WATER)) {
      for (const a of [-l.tail, 0, 3, l.len / 2, l.len]) {
        expect(l.py + leafRest(l, a, CURB)).toBeCloseTo(deckProfile(l.deck, l.s0 + l.sd * a, CURB), 9);
      }
      expect(leafRest(l, 0, CURB)).toBe(0);
      expect(leafDepth(l, 0)).toBeCloseTo(l.root, 6);
      expect(leafDepth(l, l.len)).toBeCloseTo(TOE_DEPTH, 6);
      expect(leafDepth(l, l.len / 2)).toBeLessThan(l.root);
    }
  });

  it('turns about the pivot: 70 degrees lifts the free end by 0.94 of the length', () => {
    expect(leafAngle(0)).toBe(0);
    expect(leafAngle(1)).toBeCloseTo((70 * Math.PI) / 180, 9);
    expect(leafAngle(2)).toBe(LEAF_ANGLE);
    // each bridge its own: sourced for Trinity (72 degrees) and Liteyny (67 degrees)
    expect((raisedAngle('Троицкий мост') * 180) / Math.PI).toBeCloseTo(72, 9);
    expect((leafAngle(1, 'Литейный мост') * 180) / Math.PI).toBeCloseTo(67, 9);
    for (const s of DRAW_SPANS) {
      expect(s.angle).toBe(raisedAngle(s.name));
      expect(s.angle).toBeGreaterThan((65 * Math.PI) / 180 - 1e-9);
      expect(s.angle).toBeLessThan((75 * Math.PI) / 180 + 1e-9);
    }
    const [l0, l1] = drawLeaves('Дворцовый мост', CURB, WATER);
    const p = { x: 0, y: 0, z: 0 };
    leafPoint(l0, 0, 0, 5, LEAF_ANGLE, p);
    // the axis does not move
    expect(p.y).toBeCloseTo(l0.py, 9);
    expect(Math.hypot(p.x - l0.px, p.z - l0.pz)).toBeCloseTo(5, 9);
    leafPoint(l0, l0.len, 0, 0, LEAF_ANGLE, p);
    expect(p.y - l0.py).toBeCloseTo(l0.len * Math.sin(LEAF_ANGLE), 6);
    expect(Math.hypot(p.x - l0.px, p.z - l0.pz)).toBeCloseTo(l0.len * Math.cos(LEAF_ANGLE), 6);
    // the tail goes down into the pit
    leafPoint(l0, -l0.tail, 0, 0, LEAF_ANGLE, p);
    expect(p.y - l0.py).toBeCloseTo(-l0.tail * Math.sin(LEAF_ANGLE), 6);
    // plan coordinates and back
    const pl = { a: 0, c: 0 };
    leafPoint(l1, 7, 0, -3, 0, p);
    leafPlan(l1, p.x, p.z, pl);
    expect(pl.a).toBeCloseTo(7, 9);
    expect(pl.c).toBeCloseTo(-3, 9);
    // 56.6 m of open water between the pivots of Palace Bridge at deck level
    expect(Math.hypot(l1.px - l0.px, l1.pz - l0.pz)).toBeCloseTo(56.6, 1);
  });

  it('gives the height of the raised deck over a plan point and nothing over the gap', () => {
    const [l0] = drawLeaves('Дворцовый мост', CURB, WATER);
    const at = (a, c = 0) => [l0.px + l0.dx * a - l0.dz * c, l0.pz + l0.dz * a + l0.dx * c];
    // down: the deck profile, from the end of the tail to the free end, the full width
    for (const a of [-l0.tail + 0.01, 0, 10, l0.len - 0.01]) {
      expect(leafHeightAt(l0, ...at(a, 4), 0, CURB)).toBeCloseTo(l0.py + leafRest(l0, a, CURB), 4);
    }
    expect(leafHeightAt(l0, ...at(l0.len + 0.2), 0, CURB)).toBe(-Infinity);
    expect(leafHeightAt(l0, ...at(5, l0.hw + 0.1), 0, CURB)).toBe(-Infinity);
    // up: the deck over a plan point is where the tilted surface passes
    const t = LEAF_ANGLE;
    const p = { x: 0, y: 0, z: 0 };
    for (const q of [2, 12, l0.len - 0.5]) {
      leafPoint(l0, q, leafRest(l0, q, CURB), 0, t, p);
      expect(leafHeightAt(l0, p.x, p.z, t, CURB)).toBeCloseTo(p.y, 2);
    }
    // beyond the plan shadow of the raised leaf there is only the river
    leafPoint(l0, l0.len, leafRest(l0, l0.len, CURB), 0, t, p);
    const reach = Math.hypot(p.x - l0.px, p.z - l0.pz);
    expect(reach).toBeLessThan(l0.len * 0.45);
    expect(leafHeightAt(l0, ...at(reach + 0.5), t, CURB)).toBe(-Infinity);
    expect(leafHeightAt(l0, ...at(l0.len - 1), t, CURB)).toBe(-Infinity);
    // the rectangle of the leaf in plan
    const r = leafRect(l0);
    expect(r.length).toBe(8);
    expect(Math.hypot(r[2] - r[0], r[3] - r[1])).toBeCloseTo(l0.len + l0.tail, 6);
    expect(Math.hypot(r[6] - r[0], r[7] - r[1])).toBeCloseTo(2 * l0.hw, 6);
  });
});

describe('leaf builder', () => {
  const built = new Map();
  const get = (name, k) => {
    const key = `${name}|${k}`;
    if (!built.has(key)) built.set(key, buildLeaf({ name, k, curbHeight: CURB, waterLevel: WATER }));
    return built.get(key);
  };

  it('builds every leaf of the city: finite, within budget, with its light channels', () => {
    let total = 0;
    for (const l of allLeaves(CURB, WATER)) {
      const out = get(l.name, l.k);
      expect(out, `${l.name} ${l.k}`).toBeTruthy();
      const m = out.mesh;
      const pos = m.attributes.position;
      const leaf = m.attributes.aLeaf;
      expect(leaf.length).toBe(m.count * 2);
      expect(pos.length).toBe(m.count * 3);
      let minY = Infinity;
      let maxLamp = 0;
      let lampBelow = 0;
      let flood = 0;
      let finite = true;
      let minLight = 0;
      let maxFlood = 0;
      let aLo = Infinity;
      let aHi = -Infinity;
      let cMax = 0;
      for (let v = 0; v < m.count; v++) {
        for (let q = 0; q < 3; q++) finite = finite && Number.isFinite(pos[v * 3 + q]);
        finite = finite && Number.isFinite(leaf[v * 2]) && Number.isFinite(leaf[v * 2 + 1]);
        minLight = Math.min(minLight, leaf[v * 2], leaf[v * 2 + 1]);
        maxFlood = Math.max(maxFlood, leaf[v * 2 + 1]);
        maxLamp = Math.max(maxLamp, leaf[v * 2]);
        if (leaf[v * 2 + 1] > 0.9) flood++;
        minY = Math.min(minY, pos[v * 3 + 1]);
        const along = Math.max(0, pos[v * 3] * l.dx + pos[v * 3 + 2] * l.dz);
        if (leafRest(l, along, CURB) - pos[v * 3 + 1] > 0.33) lampBelow = Math.max(lampBelow, leaf[v * 2]);
        // metres from the pivot: nothing sticks out of the leaf
        const a = pos[v * 3] * l.dx + pos[v * 3 + 2] * l.dz;
        const c = -pos[v * 3] * l.dz + pos[v * 3 + 2] * l.dx;
        aLo = Math.min(aLo, a);
        aHi = Math.max(aHi, a);
        cMax = Math.max(cMax, Math.abs(c));
      }
      expect(finite, 'no NaN in positions or light').toBe(true);
      expect(minLight).toBeGreaterThanOrEqual(0);
      expect(maxFlood).toBeLessThanOrEqual(1);
      expect(aLo).toBeGreaterThan(-l.tail - 0.05);
      expect(aHi).toBeLessThan(l.len + 0.05);
      expect(cMax).toBeLessThan(l.hw + 0.5);
      expect(maxLamp, 'lamp light is softly capped').toBeLessThanOrEqual(2.2 / Math.PI + 1e-6);
      expect(lampBelow, 'the deck keeps its lamps from the steel under it').toBe(0);
      expect(flood, 'the steel under the deck takes the floodlight').toBeGreaterThan(20);
      expect(minY, 'the steel is as deep as the root').toBeCloseTo(-l.root, 1);
      expect(out.stats.triangles).toBeGreaterThan(400);
      expect(out.stats.triangles).toBeLessThan(3000);
      total += out.stats.triangles;
      expect(out.bays.length % 8).toBe(0);
      expect(out.posts.length % 8).toBe(0);
      expect(out.lamps.length % 5).toBe(0);
      expect(out.tips.length % 3).toBe(0);
      expect(out.tips.length).toBeGreaterThan(0);
    }
    expect(total).toBeLessThan(25000);
  }, 60000);

  it('is deterministic and the worker task returns the same leaf', () => {
    const a = buildLeaf({ name: 'Троицкий мост', k: 0, curbHeight: CURB, waterLevel: WATER });
    const b = leafTask({ name: 'Троицкий мост', k: 0, curbHeight: CURB, waterLevel: WATER });
    expect(Array.from(b.mesh.attributes.position)).toEqual(Array.from(a.mesh.attributes.position));
    expect(Array.from(b.posts)).toEqual(Array.from(a.posts));
    expect(b.stats.ms).toBeGreaterThanOrEqual(0);
    expect(buildLeaf({ name: 'Аничков мост', k: 0 })).toBe(null);
    expect(buildLeaf({ name: 'Троицкий мост', k: 1 })).toBe(null);
  });

  it('paves the deck with the roadway, kerbs and footways of the fixed deck, level with it', () => {
    for (const name of ['Дворцовый мост', 'Литейный мост']) {
      const [l] = drawLeaves(name, CURB, WATER);
      const m = get(name, 0).mesh;
      const pos = m.attributes.position;
      const emb = m.attributes.aEmb;
      const kinds = new Set();
      let offY = 0;
      let offS = 0;
      for (let v = 0; v < m.count; v++) {
        const kind = Math.round(emb[v * 3 + 1]);
        kinds.add(kind);
        if (kind !== KIND.DECK && kind !== KIND.FOOT) continue;
        const a = pos[v * 3] * l.dx + pos[v * 3 + 2] * l.dz;
        // the surface, in metres above the pivot, is the rest profile; its pattern station is the bridge's
        offY = Math.max(offY, Math.abs(pos[v * 3 + 1] - leafRest(l, a, CURB)));
        offS = Math.max(offS, Math.abs(emb[v * 3] - (l.s0 + l.sd * a)));
      }
      expect(offY).toBeLessThan(1e-3);
      expect(offS).toBeLessThan(1e-2);
      for (const k of [KIND.DECK, KIND.FOOT, KIND.STEEL]) expect(kinds.has(k), `${name} kind ${k}`).toBe(true);
    }
  });

  it('gives each leaf its own railing from end post to end post, and lamp columns at the stations of the bridge', () => {
    for (const l of allLeaves(CURB, WATER)) {
      const out = get(l.name, l.k);
      const st = drawStyle(l.name);
      expect(out.bays.length).toBeGreaterThan(0);
      let lo = Infinity;
      let hi = -Infinity;
      for (let q = 0; q < out.bays.length; q += 8) {
        for (const o of [0, 3]) {
          const a = out.bays[q + o] * l.dx + out.bays[q + o + 2] * l.dz;
          const c = -out.bays[q + o] * l.dz + out.bays[q + o + 2] * l.dx;
          lo = Math.min(lo, a);
          hi = Math.max(hi, a);
          expect(Math.abs(c)).toBeGreaterThan(l.hw - 1.2);
          expect(Math.abs(c)).toBeLessThanOrEqual(l.hw + 0.01);
        }
      }
      expect(lo).toBeGreaterThanOrEqual(END_POST - 1e-3);
      expect(lo).toBeLessThan(END_POST + 0.6);
      expect(hi).toBeLessThanOrEqual(l.len - END_POST + 1e-3);
      expect(hi).toBeGreaterThan(l.len - END_POST - 0.6);
      // the lamp heads: both sides, at the stations the tile builder leaves out
      // (a station at the joint of two leaves belongs to the first of them)
      const stations = lampStations(DRAW_DECKS[l.name], st.lampPitch).filter((s) => {
        const a = (s - l.s0) * l.sd;
        return a > 0 && (l.k === 0 ? a <= l.len + 1e-6 : a < l.len - 1e-6);
      });
      let columns = 0;
      for (let q = 0; q < out.posts.length; q += 8) {
        if (out.posts[q + 5] !== st.lamp) continue;
        columns++;
        const a = out.posts[q] * l.dx + out.posts[q + 2] * l.dz;
        expect(a).toBeGreaterThanOrEqual(0.9 - 1e-4);
        expect(a).toBeLessThanOrEqual(l.len - 0.9 + 1e-4);
      }
      expect(columns, `${l.name} ${l.k} lamp columns`).toBe(st.lamp ? stations.length * 2 : 0);
      expect(out.lamps.length / 5).toBe(columns);
    }
  }, 60000);

  it('gives the walkable top as triangles of the rest profile, the tail narrower by the pit walls', () => {
    const [l] = drawLeaves('Благовещенский мост', CURB, WATER);
    const w = get(l.name, 0).walk;
    expect(w.length % 9).toBe(0);
    let lo = Infinity;
    let hi = -Infinity;
    for (let q = 0; q < w.length; q += 3) {
      const [a, h, c] = [w[q], w[q + 1], w[q + 2]];
      lo = Math.min(lo, a);
      hi = Math.max(hi, a);
      expect(h).toBeCloseTo(leafRest(l, a, CURB), 4);
      expect(Math.abs(c)).toBeCloseTo(a < -1e-6 ? l.hw - PIT_WALL : Math.abs(c) > l.hw - 0.01 ? l.hw : l.hw - PIT_WALL, 4);
    }
    expect(lo).toBeCloseTo(-l.tail, 4);
    expect(hi).toBeCloseTo(l.len, 4);
  });
});

describe('barriers', () => {
  it('stand before each pivot, and beyond the free end of a single leaf', () => {
    for (const sp of DRAW_SPANS) {
      const lines = barrierLines(sp.name, CURB, WATER);
      expect(lines.length, sp.name).toBe(2);
      const [l] = drawLeaves(sp.name, CURB, WATER);
      expect(lines[0].a).toBe(-BARRIER_AHEAD);
      expect(lines[0].out).toBe(-1);
      if (sp.leaves === 1) {
        expect(lines[1].leaf).toBe(lines[0].leaf);
        expect(lines[1].a).toBeCloseTo(l.len + BARRIER_AHEAD, 9);
        expect(lines[1].out).toBe(1);
      } else {
        expect(lines[1].leaf).not.toBe(lines[0].leaf);
        expect(lines[1].a).toBe(-BARRIER_AHEAD);
      }
      for (const line of lines) {
        expect(line.y).toBeCloseTo(deckProfile(line.leaf.deck, line.leaf.s0 + line.leaf.sd * line.a, CURB), 9);
        // the two road booms reach each other over the middle of the roadway
        const road = line.booms.filter((b) => b.road);
        expect(road.length).toBe(2);
        const tips = road.map((b) => b.c + b.toward * b.len);
        expect(Math.abs(tips[0] - tips[1])).toBeLessThan(0.8);
        for (const b of line.booms) {
          expect(b.len).toBeGreaterThan(0.4);
          expect(Math.abs(b.c)).toBeLessThan(line.leaf.hw);
          expect(Math.abs(b.c + b.toward * b.len)).toBeLessThan(Math.abs(b.c));
        }
      }
    }
    expect(barrierLines('Аничков мост')).toEqual([]);
  });
});

describe('the fixed deck around a draw span', () => {
  it('lays out the spans and piers of the table, the same in every tile', () => {
    const dd = DRAW_DECKS['Дворцовый мост'];
    const { spans, piers } = tableSpans(dd, dd.wet);
    expect(piers.map((p) => [p.a, p.b])).toEqual(dd.piers);
    expect(spans.length).toBe(5);
    expect(spans.some((s) => s.a === dd.at[0] && s.b === dd.at[1])).toBe(true);
    for (let k = 0; k + 1 < spans.length; k++) expect(spans[k].b).toBeLessThan(spans[k + 1].a);
    // a pier outside the wet stretch is not built
    expect(tableSpans({ piers: [[1, 2], [50, 60]] }, [10, 100]).piers).toEqual([{ a: 50, b: 60 }]);
  });

  for (const sp of DRAW_SPANS) {
    it(`${sp.name}: nothing of the fixed deck lies where the leaves are`, () => {
      const L = drawLeaves(sp.name, CURB, WATER);
      const d = DRAW_DECKS[sp.name];
      const layouts = new Set();
      const left = [];
      let pits = 0;
      for (const { i, j, tile } of tilesOf(sp.name)) {
        for (const lod of ['near', 'mid']) {
          const res = buildBridges(tile, { i, j, tileSize: T, curbHeight: CURB, waterLevel: WATER, lod });
          const info = res.bridges.find((b) => b.n === sp.name && Math.abs(b.L - d.L) < 3);
          expect(info, 'info of the main deck').toBeTruthy();
          layouts.add(JSON.stringify([info.spans, info.piers]));
          const pos = res.mesh.attributes.position;
          const emb = res.mesh.attributes.aEmb;
          for (let v = 0; v < res.mesh.count; v++) {
            const kind = Math.round(emb[v * 3 + 1]);
            const wx = pos[v * 3] + i * T;
            const wz = pos[v * 3 + 2] - j * T;
            for (const l of L) {
              const a = (wx - l.px) * l.dx + (wz - l.pz) * l.dz;
              const c = -(wx - l.px) * l.dz + (wz - l.pz) * l.dx;
              if (lod === 'near' && a > -l.tail - 0.01 && a < 0.01 && Math.abs(c) < l.hw && pos[v * 3 + 1] < l.py - 3.5 && pos[v * 3 + 1] > l.py - 5) pits++;
              if (Math.abs(c) > l.hw - 0.6) continue;
              // no roadway, footway or steel inside the leaf, and no roadway on its tail
              if (a > 0.3 && a < l.len - 0.3 && pos[v * 3 + 1] > WATER + 0.5 && (kind === KIND.DECK || kind === KIND.FOOT || kind === KIND.STEEL)) {
                left.push(`${lod} tile ${i}_${j}: kind ${kind} at a=${a.toFixed(1)} c=${c.toFixed(1)}`);
              }
              // only the floor of the pit lies under the tail
              if (a > -l.tail + 0.3 && a < -0.3 && Math.abs(c) < l.hw - PIT_WALL - 0.3 && kind === KIND.DECK && pos[v * 3 + 1] > l.py - 2) {
                left.push(`${lod} tile ${i}_${j}: roadway on the tail at a=${a.toFixed(1)} c=${c.toFixed(1)}`);
              }
            }
          }
          if (lod !== 'near') continue;
          for (let q = 0; q < res.bays.length; q += 8) {
            const wx = (res.bays[q] + res.bays[q + 3]) / 2 + i * T;
            const wz = (res.bays[q + 2] + res.bays[q + 5]) / 2 - j * T;
            for (const l of L) {
              const a = (wx - l.px) * l.dx + (wz - l.pz) * l.dz;
              const c = -(wx - l.px) * l.dz + (wz - l.pz) * l.dx;
              if (a > 0.5 && a < l.len - 0.5 && Math.abs(c) < l.hw + 0.5) left.push(`tile ${i}_${j}: railing bay on the leaf at a=${a.toFixed(1)}`);
            }
          }
        }
      }
      expect(left.slice(0, 5)).toEqual([]);
      expect(layouts.size, 'one layout in every tile and LOD').toBe(1);
      expect(pits, 'the pit under each tail is built').toBeGreaterThan(0);
    }, 60000);
  }
});

describe('kerbs at the joints of a leaf', () => {
  it('the kerbs of the fixed deck meet the straight ones of the leaf, also where they follow the lanes', () => {
    let seen = 0;
    for (const [name, d] of Object.entries(DRAW_DECKS)) {
      const st = drawStyle(name);
      if (!(st.footway > 0)) continue;
      const [lo, hi] = [Math.min(...d.at), Math.max(...d.at)];
      const kerb = 0.3;
      const lines = [d.side[0] - st.footway - kerb, d.side[0] - st.footway, -(d.side[1] - st.footway - kerb), -(d.side[1] - st.footway)];
      const span = drawSpan(name);
      const at = new Set([[span.x0, span.z0], [span.x1, span.z1]].map(([x, z]) => `${Math.floor(x / T)}_${Math.floor(-z / T)}`));
      for (const k of at) {
        const [i, j] = k.split('_').map(Number);
        const res = buildBridges(loadTile(i, j), { i, j, tileSize: T, curbHeight: CURB, waterLevel: WATER, lod: 'near' });
        const { position: pos, normal: nor, aEmb: emb } = res.mesh.attributes;
        const flat = nor instanceof Int8Array ? 114 : 0.9;
        for (let v = 0; v < pos.length / 3; v++) {
          const s = emb[v * 3];
          const off = emb[v * 3 + 2];
          if (emb[v * 3 + 1] !== KIND.PLAIN || nor[v * 3 + 1] < flat) continue;
          const miss = Math.min(...lines.map((l) => Math.abs(off - l)));
          // (other stone than the kerbs carries a random number there)
          if (Math.min(Math.abs(s - lo), Math.abs(s - hi)) > 0.01 || miss > 1.5) continue;
          expect(miss, `${name} s ${s} d ${off}`).toBeLessThan(0.03);
          seen++;
        }
      }
    }
    expect(seen).toBeGreaterThan(20);
  });
});

describe('the underside of a deck', () => {
  it('Palace Bridge: two strips of the vault meet at one height, no crack lets the sky through', () => {
    const [i, j] = [-2, 1];
    const { position: pos, normal: nor } = buildBridges(loadTile(i, j), { i, j, tileSize: T, curbHeight: CURB, waterLevel: WATER, lod: 'near' }).mesh.attributes;
    const down = nor instanceof Int8Array ? -100 : -0.8;
    const at = new Map();
    let cracks = 0;
    for (let v = 0; v < pos.length; v += 3) {
      if (nor[v + 1] > down) continue;
      const k = `${pos[v].toFixed(3)} ${pos[v + 2].toFixed(3)}`;
      const y = at.get(k);
      const d = y === undefined ? 0 : Math.abs(y - pos[v + 1]);
      // (at a pier the underside jumps by design)
      if (d > 2e-4 && d < 0.02) cracks++;
      if (y === undefined) at.set(k, pos[v + 1]);
    }
    expect(at.size).toBeGreaterThan(100);
    expect(cracks).toBe(0);
  });
});

describe('decks cut by a tile border', () => {
  it('Staro-Kalinkin Bridge: one layout of spans and piers in both tiles, each pier built once', () => {
    const name = 'Старо-Калинкин мост';
    const layouts = new Set();
    let tiles = 0;
    let piers = 0;
    for (const [i, j] of [[-9, -10], [-9, -11]]) {
      const tile = loadTile(i, j);
      const piece = tile && tile.bridges && tile.bridges.find((b) => b.n === name && b.of === undefined);
      expect(piece, `tile ${i}_${j}`).toBeTruthy();
      const w = wholeDeck(piece);
      expect(w, 'entry of the whole-deck table').toBeTruthy();
      expect(piece.L).toBeCloseTo(w.L, 1);
      const res = buildBridges(tile, { i, j, tileSize: T, curbHeight: CURB, waterLevel: WATER, lod: 'near' });
      const info = res.bridges.find((b) => b.n === name);
      layouts.add(JSON.stringify([info.runs, info.spans, info.piers, info.hw]));
      expect(info.spans.length).toBe(3);
      expect(info.piers.length).toBe(2);
      tiles++;
      piers += res.stats.piers;
    }
    expect(tiles).toBe(2);
    expect(layouts.size).toBe(1);
    expect(piers).toBe(2);
    expect(wholeDeck({ n: name, L: 12 })).toBe(null);
    expect(wholeDeck({ n: name, L: 65.41, of: 3 })).toBe(null);
    expect(wholeDeck({ n: 'Аничков мост', L: 65.41 })).toBe(null);
  }, 60000);

  it('Lomonosov Bridge: the piers stand with the river, under the platforms of its pavilions', () => {
    const tile = loadTile(4, -5);
    expect(tile, 'tile 4_-5').toBeTruthy();
    const res = buildBridges(tile, { i: 4, j: -5, tileSize: T, curbHeight: CURB, waterLevel: WATER, lod: 'near' });
    const info = res.bridges.find((b) => b.n === LOMONOSOV.name);
    const { skew } = bridgeStyle({ n: LOMONOSOV.name, k: 'road', L: info.L, wt: 1 }, 'Фонтанка', 50, 15);
    expect(info.spans.length).toBe(3);
    expect(info.piers.length).toBe(2);
    LOMONOSOV.platforms.forEach((pl, k) => {
      // the middle of the outer edge of the platform, followed along the skew to the axis
      const s = (pl[1][0] + pl[2][0]) / 2;
      const d = (pl[1][1] + pl[2][1]) / 2;
      const at = s - skew * d;
      const p = info.piers[k % 2];
      expect(Math.abs(at - (p.a + p.b) / 2), `platform ${k}`).toBeLessThan(0.7);
      // and there is granite of the pier in the river outside the edge of the deck, beside that platform
      const [ux, uy] = LOMONOSOV.u;
      const e = LOMONOSOV.a[0] + ux * s - uy * d * 1.02 - 4 * T;
      const n = LOMONOSOV.a[1] + uy * s + ux * d * 1.02 + 5 * T;
      let best = Infinity;
      const P = res.mesh.attributes.position;
      for (let v = 0; v < P.length; v += 3) if (P[v + 1] < WATER) best = Math.min(best, Math.hypot(P[v] - e, -P[v + 2] - n));
      expect(best).toBeLessThan(2.5);
    });
  }, 60000);

  it('only Palace Bridge has trusses with an open lattice', () => {
    for (const sp of DRAW_SPANS) expect(drawStyle(sp.name).lattice, sp.name).toBe(sp.name === 'Дворцовый мост');
    expect(bridgeStyle({ n: 'Аничков мост', k: 'road', L: 50, wt: 1 }, 'Фонтанка', 40, 38).lattice).toBe(false);
  });
});

describe('runtime helpers', () => {
  it('clips a ring to the rectangle of a leaf', () => {
    const sq = [0, 0, 10, 0, 10, 10, 0, 10];
    const area = (r) => {
      let s = 0;
      for (let i = 0, j = r.length - 2; i < r.length; j = i, i += 2) s += r[j] * r[i + 1] - r[i] * r[j + 1];
      return Math.abs(s) / 2;
    };
    expect(area(clipRingToConvex(sq, [2, -5, 6, -5, 6, 20, 2, 20]))).toBeCloseTo(40, 6);
    // either winding of the clip polygon
    expect(area(clipRingToConvex(sq, [2, 20, 6, 20, 6, -5, 2, -5]))).toBeCloseTo(40, 6);
    expect(area(clipRingToConvex(sq, [-5, -5, 50, -5, 50, 50, -5, 50]))).toBeCloseTo(100, 6);
    expect(clipRingToConvex(sq, [20, 20, 30, 20, 30, 30, 20, 30])).toBe(null);
    // a rotated rectangle, as the leaves are
    const [l] = drawLeaves('Дворцовый мост', CURB, WATER);
    const rect = leafRect(l);
    const big = [l.px - 200, l.pz - 200, l.px + 200, l.pz - 200, l.px + 200, l.pz + 200, l.px - 200, l.pz + 200];
    expect(area(clipRingToConvex(big, rect))).toBeCloseTo((l.len + l.tail) * 2 * l.hw, 1);
  });

  it('lets the walker ride only the first degrees of the rise', () => {
    expect(SLIDE_FROM).toBeGreaterThan(0.1);
    expect(SLIDE_FROM).toBeLessThan(LEAF_ANGLE / 3);
  });

  it('lets nobody stand on a rising leaf: he slides to the pivot and is set down behind the pit', () => {
    for (const l of allLeaves(CURB, WATER)) {
      for (const c of [0, l.hw - 1]) {
        for (const start of [-l.tail + 0.4, -0.3, 1, l.len / 2, l.len - 0.5]) {
          const pos = { x: l.px + l.dx * start - l.dz * c, y: l.py + leafRest(l, start, CURB), z: l.pz + l.dz * start + l.dx * c };
          const dt = 1 / 30;
          let down = null;
          for (let t = 0; t < 240 && down === null; t += dt) {
            // the four minutes of the rise
            const angle = leafAngle(drawOpening(l.name, DRAW_TIMES[l.name][0][0] + t / 3600, 190), l.name);
            // his feet follow the ground: the raised roadway where there is one
            const y = leafHeightAt(l, pos.x, pos.z, angle, CURB);
            if (Number.isFinite(y)) pos.y = y;
            if (moveWalker(l, angle, pos, dt, CURB) === 2) down = t;
          }
          expect(down, `${l.name} ${l.k} from a=${start}`).not.toBe(null);
          expect(down).toBeLessThan(200);
          const a = (pos.x - l.px) * l.dx + (pos.z - l.pz) * l.dz;
          expect(a, 'behind the pit, before the barrier').toBeCloseTo(-l.tail - 1.4, 6);
          expect(a).toBeGreaterThan(-BARRIER_AHEAD);
          expect(pos.y).toBeCloseTo(l.py + leafRest(l, a, CURB), 6);
          expect(moveWalker(l, LEAF_ANGLE, pos, dt, CURB)).toBe(0);
        }
      }
      // somebody on the floor of the pit comes back up; a swimmer under the leaf and the deck behind are let be
      const at = (a, y) => ({ x: l.px + l.dx * a, y, z: l.pz + l.dz * a });
      if (l.tail > 0) expect(moveWalker(l, LEAF_ANGLE, at(-l.tail / 2, l.py - PIT_DEPTH), 0.03, CURB)).toBe(2);
      expect(moveWalker(l, LEAF_ANGLE, at(l.len / 2, WATER), 0.03, CURB)).toBe(0);
      expect(moveWalker(l, 0, at(1, l.py), 0.03, CURB)).toBe(0);
    }
  });

  it('sets the walker down on firm ground when the clock jumps over the rise', () => {
    for (const l of allLeaves(CURB, WATER)) {
      for (const [from, to] of [[0, LEAF_ANGLE], [0, 0.4], [0.1, LEAF_ANGLE]]) {
        for (const a0 of [1, l.len / 2, l.len - 0.5]) {
          const at = { x: l.px + l.dx * a0, y: 0, z: l.pz + l.dz * a0 };
          at.y = leafHeightAt(l, at.x, at.z, from, CURB);
          if (!Number.isFinite(at.y)) continue; // the raised free end has drawn in from there
          const did = moveWalker(l, to, at, 1 / 60, CURB, from);
          if (did === 2) expect(at.y).toBeCloseTo(l.py + leafRest(l, -l.tail - 1.4, CURB), 6);
          else {
            // close to the pivot the roadway rises by less than a step: he still stands on it
            const y = leafHeightAt(l, at.x, at.z, to, CURB);
            expect(Number.isFinite(y) && Math.abs(at.y - y) < 0.8, `${l.name} ${l.k} a=${a0} ${from}->${to}`).toBe(true);
          }
        }
      }
      // in real time nothing changes: he rides the first degrees; a swimmer under the leaf is let be
      const ride = { x: l.px + l.dx * 8, y: l.py + leafRest(l, 8, CURB), z: l.pz + l.dz * 8 };
      expect(moveWalker(l, 0.0004, ride, 1 / 60, CURB, 0)).toBe(0);
      expect(moveWalker(l, LEAF_ANGLE, { x: ride.x, y: WATER, z: ride.z }, 1 / 60, CURB, 0)).toBe(0);
    }
  });

  it('knows where the deck lies when a raised leaf is down again, for what is set on it once', () => {
    const leaves = drawLeaves('Благовещенский мост', CURB, WATER);
    const ask = (up, x, z) => DrawBridges.prototype.restAt.call({ leaves: leaves.map((leaf) => ({ leaf, up })), curb: CURB }, x, z);
    for (const l of leaves) {
      const x = l.px + l.dx * 12;
      const z = l.pz + l.dz * 12;
      expect(ask(true, x, z)).toBeCloseTo(l.py + leafRest(l, 12, CURB), 6);
      expect(ask(false, x, z), 'down: the ground knows').toBe(null);
      expect(ask(true, l.px - l.dx * 20, l.pz - l.dz * 20), 'the fixed deck').toBe(null);
      expect(ask(true, x - l.dz * (l.hw + 1), z + l.dx * (l.hw + 1)), 'beside the bridge').toBe(null);
    }
  });

  it('takes along the guard rails and fences that stand on a leaf', () => {
    // the real renderer of the barriers system: it keeps its meshes in a group of its own below the system's root
    const root = new Group();
    const U = makeUniforms({ uTime: { value: 0 }, uNight: { value: 0 }, uLampsOn: { value: 0 }, uWind: { value: new Vector3() }, uSnow: { value: 0 }, uWetness: { value: 0 } });
    const material = makeModelMaterial(U);
    const models = buildBarrierModels();
    const r = new PropRenderer({ parent: root, models, material, water: material, faces: new MeshStandardMaterial(), uniforms: U, defs: BARRIER_MODELS, faceReach: () => 1, name: 'barriers' });
    const used = ['guard', 'guard_post'].map((id) => r.pools.find((p) => p.def.id === id));
    for (const p of used) r._grow(p, 4);
    r._grow(r.facePool, 4);
    const self = { ctx: { env: { uniforms: {} }, world: { barriers: { root } } }, _extended: new Set(), _carry: DrawBridges.prototype._carry, _farDone: true };
    DrawBridges.prototype._adoptForeign.call(self);
    for (const p of [...used, r.facePool]) {
      expect(self._extended.has(p.mesh.material)).toBe(true);
      const shader = { vertexShader: ShaderLib.physical.vertexShader, fragmentShader: ShaderLib.physical.fragmentShader, uniforms: {} };
      p.mesh.material.onBeforeCompile(shader, {});
      expect(shader.vertexShader, 'the shader that draws it turns it with the leaf').toContain('uDrawLeafN > 0');
      expect(shader.vertexShader, 'a bay does not stick out over the tip').toContain('min(dot(dlQ, dlD.xy), dlD.z + 0.1)');
    }
  });

  it('turns the painted deck of the far ground into river under a raised span, and leaves no hole', () => {
    const env = new Env();
    const m = createFarGroundMaterial({ env }, { embankment: { value: 0 }, land: { value: 0 }, tileSize: 250 });
    extendMaterial(m, gapCutExt(env));
    const sh = { vertexShader: ShaderLib.physical.vertexShader, fragmentShader: ShaderLib.physical.fragmentShader, uniforms: {} };
    m.onBeforeCompile(sh, {});
    const f = sh.fragmentShader;
    // the water plane draws nothing where the city picture has a deck: the top of the ground must stay and be water,
    // only the shore walls along the deck go
    expect(f).toContain('if (dgRiver && vFarGround > 0.5) discard;');
    expect(f).not.toMatch(/uDrawGapB\[dgI\]\.y\) discard/);
    const at = (x) => f.indexOf(x);
    expect(at('totalEmissiveRadiance = mix(')).toBeGreaterThan(at('totalEmissiveRadiance += fgEmis'));
    expect(at('#include <lights_physical_fragment>')).toBeGreaterThan(at('totalEmissiveRadiance = mix('));
    for (const [k, u] of Object.entries(sh.uniforms)) expect(u, k).toBeTruthy();
  });

  it('paints the booms in hard red and white stripes', () => {
    const g = boomGeometry();
    const p = g.getAttribute('position');
    const c = g.getAttribute('color');
    expect(g.getIndex()).toBe(null);
    const seen = new Set();
    for (let t = 0; t < p.count; t += 3) {
      const rgb = [0, 1, 2].map((k) => [c.getX(t + k), c.getY(t + k), c.getZ(t + k)].map((v) => v.toFixed(2)).join());
      expect(new Set(rgb).size, 'one colour per triangle').toBe(1);
      seen.add(rgb[0]);
    }
    expect(seen.size).toBe(2);
  });

  it('puts the lamps of a raised leaf out of the ground light map, and draws the map again', () => {
    let draws = 0;
    const renderer = new Proxy({ autoClear: true }, {
      get: (o, k) => (k in o ? o[k] : k === 'render' ? () => draws++ : k === 'getClearColor' ? (c) => c : () => 0),
      set: () => true,
    });
    const LL = new LampLight({ env: { uniforms: { uLampsOn: { value: 1 } } }, world: {}, renderer }, { fine: 64, coarse: 64 });
    const leaf = drawLeaves('Дворцовый мост', CURB, WATER)[0];
    const on = { x: leaf.px + leaf.dx * 10, z: leaf.pz + leaf.dz * 10 };
    const off = { x: leaf.px - leaf.dx * 10, z: leaf.pz - leaf.dz * 10 };
    // x, y, z, R, I, light, on, spare: as place.js writes them
    const lights = new Float32Array(2 * LIGHT_STRIDE);
    [on, off].forEach((p, k) => lights.set([p.x, 9, p.z, 26, 155, 0, 0.1], k * LIGHT_STRIDE));
    const cam = { x: leaf.px, y: 5, z: leaf.pz };
    LL.update(cam, [{ lights, rays: null }], 1);
    expect(LL.stats.lights0).toBe(2);
    const d0 = draws;
    LL.update(cam, [{ lights, rays: null }], 1);
    expect(draws, 'nothing changed: nothing drawn').toBe(d0);
    LL.setMask((x, z) => (Math.hypot(x - on.x, z - on.z) < 1 ? 0 : 1));
    LL.update(cam, [{ lights, rays: null }], 1);
    expect(draws).toBeGreaterThan(d0);
    expect(LL.stats.lights0).toBe(1);
    LL.setMask(null);
    LL.update(cam, [{ lights, rays: null }], 1);
    expect(LL.stats.lights0).toBe(2);
  });

  it('sounds the warning for half a minute as the barriers close and before the rise, not for five minutes', () => {
    const bell = (time, dayOfYear = JULY) => {
      const env = { time, dayOfYear };
      return drawClosed('Дворцовый мост', time, dayOfYear) && DrawBridges.prototype._bellNow.call({ ctx: { env } }, 'Дворцовый мост');
    };
    const at = (m, s) => 1 + m / 60 + s / 3600;
    expect(bell(at(4, 50))).toBe(false);
    expect(bell(at(5, 10))).toBe(true);
    expect(bell(at(6, 0))).toBe(false);
    expect(bell(at(9, 0))).toBe(false);
    expect(bell(at(9, 45))).toBe(true);
    expect(bell(at(5, 10), 20), 'no opening in January').toBe(false);
  });

  it('turns the lanterns that stand on a leaf with it in the glow sprites', () => {
    const env = { uniforms: {} };
    const u = leafPointUniforms(env);
    drawUniforms(env);
    expect(u.uDrawLeafP).toBe(env.uniforms.uDrawLeafP);
    expect(LEAF_POINT_GLSL).toContain('vec3 drawLeafPoint(vec3 p)');
  });

  it('shares one set of uniforms between everything a leaf carries', () => {
    const env = { uniforms: {} };
    const u = drawUniforms(env);
    const first = env.uniforms.uDrawLeafN;
    expect(drawUniforms(env).uDrawLeafN).toBe(first);
    expect(u.uDrawLeafN).toBe(first);
    expect(env.uniforms.uDrawLeafN.value).toBe(0);
    expect(env.uniforms.uDrawGapN.value).toBe(0);
    for (const k of ['uDrawLeafP', 'uDrawLeafD', 'uDrawLeafE']) expect(env.uniforms[k].value.length).toBe(MAX_CARRIED);
    for (const k of ['uDrawGapA', 'uDrawGapB']) expect(env.uniforms[k].value.length).toBe(MAX_GAPS);
    const carry = leafCarryExt(env);
    const inst = leafCarryExt(env, true);
    const cut = gapCutExt(env);
    expect(new Set([carry.id, inst.id, cut.id]).size).toBe(3);
    expect(carry.uniforms.uDrawLeafN).toBe(env.uniforms.uDrawLeafN);
    const text = (e) => JSON.stringify([e.vertexHeader, e.vertex, e.fragmentHeader, e.fragment]);
    expect(text(inst)).toContain('USE_INSTANCING');
    expect(text(cut)).toContain('discard');
    // what turns with the leaf turns its normal too: the street decals drop fragments that face away
    for (const e of [carry, inst]) expect(text(e)).toContain('vNormal = mat3(viewMatrix) * dlN');
    expect(leafCarryExt(env, false, false).fragment.emissivemap_fragment).toBe(undefined);
    // no unguarded division or normalisation of a possibly zero vector in what is added to foreign shaders
    for (const e of [carry, inst, cut]) expect(text(e)).not.toMatch(/normalize\(\s*vec3\(0/);
  });
});
