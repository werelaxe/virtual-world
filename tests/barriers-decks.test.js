// The mapped barriers on the bridges (src/world/barriers/decks.js): the railing of a bridge stands once, and the guard
// rails of a drawbridge have a joint where the leaf parts from the fixed deck.
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';
import { fileURLToPath } from 'node:url';
import { placeBarriers } from '../src/world/barriers/place.js';
import { deckContext, railCuts, leafCuts, SAME_RAIL, JOINT_GAP } from '../src/world/barriers/decks.js';
import { BARRIER_MODELS } from '../src/world/barriers/models.js';
import { STRIDE, I } from '../src/world/props/kinds.js';
import { drawLeaves, leafPlan } from '../src/world/bridges/draw.js';
import { leafCarryExt } from '../src/world/bridges/leafShader.js';
import { inPolygon } from '../src/world/embankments/shore.js';

const T = 250;
const DATA = fileURLToPath(new URL('../public/data/spb/', import.meta.url));

/** A tile of the bake. */
function bakedTile(i, j) {
  let b = readFileSync(`${DATA}chunks/${Math.floor(i / 4)}_${Math.floor(j / 4)}.vwz`);
  if (b[0] === 0x1f && b[1] === 0x8b) b = gunzipSync(b);
  const tile = JSON.parse(b.toString('utf8')).tiles[`${i}_${j}`];
  expect(tile, `tile ${i}_${j}`).toBeTruthy();
  return tile;
}

/** The bays of a result: both ends in tile-local metres (x east, y north). */
function bays(res) {
  const out = [];
  for (let k = 0; k < res.models.length; k++) {
    const def = BARRIER_MODELS[res.models[k]];
    const r = k * STRIDE;
    const yaw = res.inst[r + I.YAW];
    const l = (def.len || 0) * res.inst[r + I.SX];
    const x = res.inst[r + I.X];
    const y = -res.inst[r + I.Z];
    out.push({ id: def.id, l, x0: x, y0: y, x1: x + Math.cos(yaw) * l, y1: y + Math.sin(yaw) * l });
  }
  return out;
}

const S2 = [0, 20];
const line = (y) => [0, y, 20, y];

describe('a barrier along the railing of a bridge', () => {
  it('is that railing within a metre and along it, and only there', () => {
    const rails = [5, 0, 15, 0];
    const [[a, b], ...more] = railCuts(line(0.3), S2, rails);
    expect(more).toEqual([]);
    expect(a).toBeGreaterThan(5 - SAME_RAIL - 0.5);
    expect(a).toBeLessThan(5.01);
    expect(b).toBeGreaterThan(14.99);
    expect(b).toBeLessThan(15 + SAME_RAIL + 0.5);
    // beside it, across it, no railing at all
    expect(railCuts(line(SAME_RAIL + 0.2), S2, rails)).toEqual([]);
    expect(railCuts([10, -10, 10, 10], S2, rails)).toEqual([]);
    expect(railCuts(line(0), S2, [])).toEqual([]);
  });

  it('leaves no crumb between two bays of the railing or at the end of the line', () => {
    expect(railCuts(line(0.2), S2, [1.8, 0, 9, 0, 11, 0, 18.3, 0])).toEqual([[0, 20]]);
  });

  it('of a retaining wall takes only what stands on the deck', () => {
    // the deck lies north of its edge y = 0, from x = 4 to 14
    const deck = [[[400, 0, 1400, 0, 1400, 900, 400, 900]]];
    const rails = [5, 0, 15, 0];
    const on = railCuts(line(0.3), S2, rails, deck);
    expect(on.length).toBe(1);
    expect(on[0][0]).toBeGreaterThan(3);
    expect(on[0][1]).toBeLessThan(15);
    expect(railCuts(line(-0.3), S2, rails, deck)).toEqual([]);
  });

  it('asks nothing of a tile without bridges', () => {
    expect(deckContext({ barriers: [{ k: 'fence', pl: [0, 0, 1000, 0] }] }, { i: 0, j: 0, tileSize: T })).toBe(null);
    expect(deckContext({ bridges: [], barriers: [] }, { i: 0, j: 0, tileSize: T })).toBe(null);
  });

  // Liteyny: the railing is mapped as two fences on both sides over four tiles; Anichkov, Ioannovsky, Belinsky the same
  it.each([[7, 4], [7, 5], [7, 6], [6, -3], [6, -1], [1, 5], [4, 0]])('stands once on the bridge of tile %i_%i', (i, j) => {
    const tile = bakedTile(i, j);
    const ctx = deckContext(tile, { i, j, tileSize: T });
    const along = (list) => list.filter((b) => {
      if (!(b.l > 0) || b.id === 'guard') return false;
      const mx = (b.x0 + b.x1) / 2;
      const my = (b.y0 + b.y1) / 2;
      // (the retaining wall at the foot of a ramp is no railing)
      if (b.id === 'retain' && !tile.bridges.some((g) => inPolygon(g.p, mx * 100, my * 100))) return false;
      for (let r = 0; r < ctx.rails.length; r += 4) {
        const dx = ctx.rails[r + 2] - ctx.rails[r];
        const dy = ctx.rails[r + 3] - ctx.rails[r + 1];
        const d = Math.hypot(dx, dy);
        if (d < 0.2 || Math.abs((b.x1 - b.x0) * dx + (b.y1 - b.y0) * dy) < 0.9 * d * b.l) continue;
        const t = Math.max(0, Math.min(1, ((mx - ctx.rails[r]) * dx + (my - ctx.rails[r + 1]) * dy) / (d * d)));
        if (Math.hypot(mx - ctx.rails[r] - dx * t, my - ctx.rails[r + 1] - dy * t) < 0.8) return true;
      }
      return false;
    });
    // without the bridges the fences are laid as mapped
    expect(along(bays(placeBarriers({ ...tile, bridges: [] }, { i, j, tileSize: T }))).length).toBeGreaterThan(5);
    expect(along(bays(placeBarriers(tile, { i, j, tileSize: T })))).toEqual([]);
  }, 60000);

  it('puts no fence of Liteyny Bridge on the bed of the Neva', () => {
    for (const [i, j] of [[7, 5], [7, 6]]) {
      const tile = bakedTile(i, j);
      const wet = bays(placeBarriers(tile, { i, j, tileSize: T })).filter((b) => {
        const x = ((b.x0 + b.x1) / 2) * 100;
        const y = ((b.y0 + b.y1) / 2) * 100;
        return tile.water.some((w) => inPolygon(w.p, x, y)) && !tile.bridges.some((g) => inPolygon(g.p, x, y));
      });
      expect(wet).toEqual([]);
    }
  }, 60000);
});

describe('a barrier over the joints of a leaf', () => {
  it('has a gap behind the tail, at the pivot and at the free end', () => {
    for (const name of ['Благовещенский мост', 'Троицкий мост']) {
      const leaves = drawLeaves(name);
      const l = leaves[0];
      // a line along the leaf from 10 m behind the pivot to 10 m past the tip
      const at = (a) => [l.px + l.dx * a, -(l.pz + l.dz * a)];
      const pts = [...at(-10), ...at(l.len + 10)];
      const cuts = leafCuts(pts, [0, l.len + 20], { leaves: [l], ox: 0, oy: 0 }).sort((p, q) => p[0] - q[0]);
      expect(cuts.length).toBe(l.tail > 0 ? 3 : 2);
      const joints = l.tail > 0 ? [-l.tail, 0, l.len] : [0, l.len];
      cuts.forEach(([a, b], k) => {
        expect(a).toBeCloseTo(joints[k] + 10 - JOINT_GAP, 6);
        expect(b).toBeCloseTo(joints[k] + 10 + JOINT_GAP, 6);
      });
      // beside the bridge nothing is cut
      const off = pts.map((v, q) => v + (q % 2 ? -l.dx : -l.dz) * (l.hw + 1));
      expect(leafCuts(off, [0, l.len + 20], { leaves: [l], ox: 0, oy: 0 })).toEqual([]);
    }
  });

  it('parts the guard rails of Blagoveshchensky Bridge at the pivot and at the tip: every piece turns or stays whole', () => {
    // the rule of the shader for instanced pieces: the origin of the piece decides
    const src = JSON.stringify(leafCarryExt({ uniforms: {} }, true).vertex);
    expect(src).toContain('float dlLo = abs(dlC) < dlD.w - 1.0 ? -dlE.x - 0.03 : 0.08;');
    expect(src).toContain('dlA > dlLo && dlA < dlD.z - 0.08');
    const p = { a: 0, c: 0 };
    let turned = 0;
    let crossed = 0;
    for (const [i, j] of [[-7, -2], [-6, -3], [-6, -2]]) {
      const tile = bakedTile(i, j);
        const look = (res, count) => {
        for (const b of bays(res)) {
          if (b.id !== 'guard' && b.id !== 'guard_post') continue;
          for (const l of drawLeaves('Благовещенский мост')) {
            leafPlan(l, b.x0 + i * T, -(b.y0 + j * T), p);
            const a0 = p.a;
            const c = p.c;
            leafPlan(l, b.x1 + i * T, -(b.y1 + j * T), p);
            const a1 = p.a;
            const lo = Math.min(a0, a1);
            const hi = Math.max(a0, a1);
            if (Math.abs(c) > l.hw || hi < -l.tail || lo > l.len) continue;
            const moves = a0 > (Math.abs(c) < l.hw - 1 ? -l.tail - 0.03 : 0.08) && a0 < l.len - 0.08;
            count(moves, lo, hi, l);
          }
        }
      };
      look(placeBarriers({ ...tile, bridges: [] }, { i, j, tileSize: T }), (m, lo, hi, l) => {
        if (lo < -0.15 && hi > 0.15) crossed++;
        if (lo < l.len - 0.15 && hi > l.len + 0.15) crossed++;
      });
      look(placeBarriers(tile, { i, j, tileSize: T }), (m, lo, hi, l) => {
        expect(m, `a ${lo.toFixed(2)}..${hi.toFixed(2)}`).toBe(true);
        expect(lo).toBeGreaterThan(-l.tail);
        expect(hi).toBeLessThan(l.len);
        expect(lo > 0 || hi < 0, 'on one side of the pivot').toBe(true);
        turned++;
      });
    }
    expect(crossed, 'as mapped they lie across the joints').toBeGreaterThan(5);
    expect(turned).toBeGreaterThan(20);
  }, 60000);
});
