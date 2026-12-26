import { describe, it, expect } from 'vitest';
import { CornerLight, LANTERNS } from '../src/world/bridges/cornerLight.js';
import { POST } from '../src/world/embankments/rules.js';

/** A stand-in for `ctx.world.lampLight`: the sources that are alive. */
function lamps() {
  const alive = new Set();
  return {
    alive,
    addSource(o) {
      const h = { ...o, update: (p) => Object.assign(h, p), remove: () => alive.delete(h) };
      alive.add(h);
      return h;
    },
  };
}

describe('the light of the lanterns at the corners of the bridges', () => {
  const list = [1, 0.5, 2, POST.TORCHERE, 3, 0.5, 4, POST.OBELISK, 5, 0.5, 6, -1];

  it('burns with the street lamps, from the height of the lantern', () => {
    const light = lamps();
    const c = new CornerLight();
    c.add('a', list, 100, 200);
    expect(light.alive.size).toBe(0);
    c.update(light, 1);
    expect(light.alive.size).toBe(2); // the piece without a lantern gives none
    const [t] = [...light.alive];
    expect([t.x, t.z]).toEqual([101, 202]);
    expect(t.y).toBeCloseTo(0.5 + LANTERNS[POST.TORCHERE][0], 6);
    expect(t.intensity).toBe(LANTERNS[POST.TORCHERE][1]);
    c.update(light, 0.5);
    expect(t.intensity).toBeCloseTo(LANTERNS[POST.TORCHERE][1] / 2, 6);
    c.update(light, 0);
    expect(t.intensity).toBe(0);
    c.update(light, NaN);
    expect(t.intensity).toBe(0);
    c.add('b', list, 0, 0); // a tile that arrives later
    expect(light.alive.size).toBe(4);
    c.remove('a');
    expect(light.alive.size).toBe(2);
    c.dispose();
    expect(light.alive.size).toBe(0);
  });

  it('outlives a change of the lamp system', () => {
    const c = new CornerLight();
    c.add('a', list, 0, 0);
    c.update(lamps(), 1);
    c.update(null, 1);
    const next = lamps();
    c.update(next, 1);
    expect(next.alive.size).toBe(2);
    expect([...next.alive][0].intensity).toBe(LANTERNS[POST.TORCHERE][1]);
  });
});
