// Contact wires over bridge decks (src/world/wires/contact.js `followDecks`): the navigation learns the deck of a bridge
// when a tile of it loads, long after the lines are laid. The wires, the portals of the drawbridges and the span wires
// of the lamp placement then run the same height above the deck as above a street.
import { describe, it, expect, beforeAll } from 'vitest';
import { readFileSync, readdirSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';
import { fileURLToPath } from 'node:url';
import { Group, PerspectiveCamera } from 'three';
import { contactLines, followDecks, linesForTile } from '../src/world/wires/contact.js';
import { WIRE, CONTACT_HEIGHT, SPAN_ABOVE } from '../src/world/wires/kinds.js';
import { bridgeDeckHeight } from '../src/core/geo.js';
import { drawLeaves, leafPlan, leafRest } from '../src/world/bridges/draw.js';
import { placeTile } from '../src/world/lamps/place.js';
import { LAMP_STRIDE, SPAN_STRIDE, TYPE } from '../src/world/lamps/catalog.js';
import { buildNav } from '../src/sim/nav/build.js';
import { createNav } from '../src/sim/nav.js';
import wires from '../src/world/wires.js';

const DATA = fileURLToPath(new URL('../public/data/spb/', import.meta.url));
const json = (f) => {
  const b = readFileSync(f);
  return JSON.parse((b[0] === 0x1f && b[1] === 0x8b ? gunzipSync(b) : b).toString('utf8'));
};

let data;
const decks = new Map();
const tiles = {};
beforeAll(() => {
  data = buildNav(json(`${DATA}nav.vwz`));
  for (const f of readdirSync(`${DATA}chunks`)) {
    const c = json(`${DATA}chunks/${f}`);
    for (const key in c.tiles) {
      const list = c.tiles[key].bridges;
      if (!list || !list.length) continue;
      tiles[key] = c.tiles[key];
      for (const b of list) if (!decks.has(b.id)) decks.set(b.id, b);
    }
  }
}, 120000);

const height = (b, x, z) => bridgeDeckHeight({ ax: b.ax, L: b.L, rise: b.rise || 0, ramp: b.ramp > 0 ? b.ramp : 0.5 }, x, -z, 0.15);
const named = (n) => [...decks.values()].filter((b) => b.n === n);

/** Lowest and highest point of a line above a deck. */
function clearance(L, b) {
  let lo = Infinity;
  let hi = -Infinity;
  for (let k = 0; k < L.pts.length; k += 3) {
    const h = L.pts[k + 1] - height(b, L.pts[k], L.pts[k + 2]);
    lo = Math.min(lo, h);
    hi = Math.max(hi, h);
  }
  return [lo, hi];
}

describe('contact wires over bridge decks', () => {
  it('are lifted onto every deck when it becomes known, and no line on the ground is touched', () => {
    const nav = createNav(data, { curb: 0.15 });
    const C = contactLines(nav, { tileSize: 250 });
    const over = C.waiting.map((w) => [w.L, w.bridge]);
    expect(over.length).toBeGreaterThan(100);
    // the fault: over the high decks the wires lay at the height of the street, at the feet of whoever crosses
    expect(Math.min(...over.map(([L, id]) => clearance(L, decks.get(id))[0]))).toBeLessThan(1);
    expect(followDecks(C)).toBe(false);
    const ground = C.lines.filter((L) => !L.flat).map((L) => [L, L.pts]);

    // one bridge first: only its lines move
    const palace = named('Дворцовый мост');
    nav.heights.addBridges(palace);
    expect(followDecks(C)).toBe(true);
    expect(C.rev).toBe(1);
    const ids = new Set(palace.map((b) => b.id));
    for (const [L, id] of over) expect(L.rev, String(id)).toBe(ids.has(id) ? 1 : 0);

    nav.heights.addBridges([...decks.values()]);
    expect(followDecks(C)).toBe(true);
    expect(C.waiting.length).toBe(0);
    for (const [L, id] of over) {
      const [lo, hi] = clearance(L, decks.get(id));
      // (the step from the kerb height of a deck to the roadway is taken out over its first 4 m)
      expect(lo, decks.get(id).n).toBeGreaterThan(CONTACT_HEIGHT - 0.16);
      expect(hi, decks.get(id).n).toBeLessThan(CONTACT_HEIGHT + 0.01);
      expect(L.flat).toBe(0);
    }
    for (const [L, pts] of ground) expect(L.pts).toBe(pts);
    expect(followDecks(C)).toBe(false);
  });

  it('take the portals of the drawbridge with them, in the running system', async () => {
    const nav = createNav(data, { curb: 0.15 });
    const values = {};
    const camera = new PerspectiveCamera();
    const ctx = {
      env: { uniforms: {}, dayOfYear: 200 },
      scene: new Group(),
      camera,
      city: { tileSize: 250, curbHeight: 0.15, waterLevel: -2.6 },
      renderer: { getDrawingBufferSize: (v) => v.set(1280, 720) },
      settings: { define: (d) => (values[d.key] = d.default), get: (k) => values[k], onChange: () => () => {} },
      world: { nav },
    };
    await wires.init(ctx);
    const l = drawLeaves('Благовещенский мост')[0];
    camera.position.set(l.px, l.py + 1.7, l.pz);
    /** Heights above the deck of the ends of every drawn wire over the first leaf. */
    const over = () => {
      const out = [];
      const p = { a: 0, c: 0 };
      for (const batch of ctx.world.wires.batches) {
        const A = batch.a;
        const B = batch.b;
        for (let k = 0; k < batch.count; k++) {
          for (const E of [A, B]) {
            leafPlan(l, E[k * 4], E[k * 4 + 2], p);
            if (Math.abs(p.c) < l.hw && p.a > 0 && p.a < l.len) out.push(E[k * 4 + 1] - l.py - leafRest(l, p.a));
          }
        }
      }
      return out;
    };
    wires.update(0.016, ctx);
    expect(Math.min(...over())).toBeLessThan(1);
    const poles = ctx.world.wires.stats().portals;
    nav.heights.addBridges(named('Благовещенский мост'));
    wires.update(0.016, ctx);
    const y = over();
    expect(y.length).toBeGreaterThan(20);
    expect(Math.min(...y)).toBeGreaterThan(CONTACT_HEIGHT - 0.25);
    expect(Math.max(...y)).toBeLessThan(CONTACT_HEIGHT + SPAN_ABOVE + 0.5);
    expect(ctx.world.wires.stats().portals).toBe(poles);
    wires.dispose();
  });

  it('are lifted by the lamp worker from the decks in the tile, as the navigation does later', () => {
    const nav = createNav(data, { curb: 0.15 });
    const C = contactLines(nav, { tileSize: 250 });
    const key = '19_1'; // the ramp of the Liteyny Bridge
    const [i, j] = key.split('_').map(Number);
    const place = () => placeTile({ ...tiles[key], i, j }, null, { tileSize: 250, wires: linesForTile(C, i, j), cableDensity: 0 });
    const before = place();
    nav.heights.addBridges([...decks.values()]);
    const after = place();
    expect(before.stats.spanWires).toBeGreaterThan(0);
    expect(before.spans.length).toBe(after.spans.length);
    let worst = 0;
    for (let k = 0; k < after.spans.length; k++) worst = Math.max(worst, Math.abs(after.spans[k] - before.spans[k]));
    expect(worst).toBeLessThan(0.02);
    // no span wire climbs from a pole beside the ramp, and a pole on the deck stands on the deck
    for (let o = 0; o < after.spans.length; o += SPAN_STRIDE) {
      if (after.spans[o + 7] === WIRE.SPAN) expect(Math.abs(after.spans[o + 1] - after.spans[o + 4])).toBeLessThan(3);
    }
    let onDeck = 0;
    for (let o = 0; o < after.lamps.length; o += LAMP_STRIDE) if (after.lamps[o + 4] === TYPE.WIREPOLE && after.lamps[o + 1] > 1) onDeck++;
    expect(onDeck).toBeGreaterThan(0);
  });
});
