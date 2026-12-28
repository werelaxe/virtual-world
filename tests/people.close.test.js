/**
 * People one stands beside (wave p1): fingers that bend round what the hand holds (near.js FINGERS, render.js "the fingers"), the umbrella whose handle
 * a hand closes round (model.js buildUmbrella), heads that turn to the player, the sight and the shop windows (crowd.js headTurn), and the life of the
 * walk from the Kazan Cathedral to the Church of the Saviour (src/cities/spb/sites.js).
 */
import { describe, it, expect } from 'vitest';
import { buildPerson, FINGERS } from '../src/sim/people/near.js';
import { BONE, buildUmbrella } from '../src/sim/people/model.js';
import { hash01, headTurn } from '../src/sim/people/crowd.js';
import SITES from '../src/cities/spb/sites.js';

describe('the hands of the near figure', () => {
  const near = buildPerson(0);
  const mid = buildPerson(1);
  const tagged = (fig, bone) => {
    const out = [];
    for (let i = 0; i < fig.vertices; i++) if (fig.info[i * 4] === bone && fig.ext[i * 4 + 2] > 0.5) out.push(i);
    return out;
  };

  it('have four numbered fingers and a thumb on each hand, and only close by', () => {
    for (const bone of [BONE.HAND_L, BONE.HAND_R]) {
      const ids = tagged(near, bone);
      const counts = [0, 0, 0, 0, 0, 0];
      for (const i of ids) {
        const f = near.ext[i * 4 + 2];
        expect(Number.isInteger(f) && f >= 1 && f <= 5).toBe(true);
        counts[f]++;
      }
      for (let f = 1; f <= 5; f++) expect(counts[f]).toBeGreaterThan(10);
      expect(counts[1]).toBe(counts[4]);
      expect(tagged(mid, bone).length).toBe(0);
    }
    expect(tagged(near, BONE.HAND_L).length).toBe(tagged(near, BONE.HAND_R).length);
  });

  it('are built straight: the shader bends them, so nothing is bent twice', () => {
    for (const [bone, k] of [[BONE.HAND_L, 1], [BONE.HAND_R, -1]]) {
      for (const i of tagged(near, bone)) {
        const f = near.ext[i * 4 + 2];
        if (f > 4) continue;
        const [z, len, r] = FINGERS[f - 1];
        const x = near.position[i * 3];
        const y = near.position[i * 3 + 1];
        // round the straight line down from the knuckle, never further out than the finger is thick
        expect(Math.abs(x - k * 0.004)).toBeLessThan(r * 1.1);
        expect(y).toBeLessThan(-0.084 + r * 1.1);
        expect(y).toBeGreaterThan(-0.084 - len - r);
        expect(Math.abs(near.position[i * 3 + 2] - z)).toBeLessThan(r * 1.3 + 0.003);
      }
    }
  });

  it('cost a few dozen triangles, and nothing on the levels behind', () => {
    // (before the joints: 10 041 and 2 117; the faces and the hair added 840 to the near one since: tests/people.faces.test.js)
    expect(near.triangles).toBeLessThan(10150 + 850);
    expect(mid.triangles).toBe(2117);
  });
});

describe('the umbrella', () => {
  const u = buildUmbrella();

  it('is a light dome: the cloth drawn in between eight ribs, some hundred triangles for the hundreds a rainy street holds', () => {
    // (56 before the dome; tests/people.test.js holds the budget of 120)
    expect(u.triangles).toBeLessThan(110);
    let rMax = 0;
    let yTop = 0;
    for (let i = 0; i < u.vertices; i++) {
      for (let c = 0; c < 3; c++) expect(Number.isFinite(u.position[i * 3 + c]) && Number.isFinite(u.normal[i * 3 + c])).toBe(true);
      rMax = Math.max(rMax, Math.hypot(u.position[i * 3], u.position[i * 3 + 2]));
      yTop = Math.max(yTop, u.position[i * 3 + 1]);
    }
    expect(rMax).toBeCloseTo(0.5, 2);
    expect(yTop).toBeGreaterThan(0.8);
  });

  it('has a handle a hand closes round: below the grip, no thicker than 3 cm', () => {
    let n = 0;
    for (let i = 0; i < u.vertices; i++) {
      if (u.position[i * 3 + 1] >= -0.001) continue;
      n++;
      expect(Math.abs(u.position[i * 3])).toBeLessThan(0.015);
      expect(u.position[i * 3 + 2]).toBeGreaterThan(-0.005);
      expect(u.position[i * 3 + 2]).toBeLessThan(0.03);
      expect(u.position[i * 3 + 1]).toBeGreaterThan(-0.12);
    }
    expect(n).toBeGreaterThan(3);
  });
});

describe('a head that turns to what catches the eye', () => {
  it('turns most of the way to a point before the shoulders, the same way round as the body turns', () => {
    // (a body with yaw 0 faces north, -z; the yaw that faces a point is atan2(-dx, -dz))
    expect(headTurn(0, -3, 0)).toBeCloseTo(0, 6);
    const right = headTurn(3, -3, 0);
    const left = headTurn(-3, -3, 0);
    expect(right).toBeCloseTo(-0.9 * Math.PI / 4, 5);
    expect(left).toBeCloseTo(-right, 6);
    // the body's own turn is taken off
    expect(headTurn(3, -3, -Math.PI / 4)).toBeCloseTo(0, 6);
    expect(headTurn(0, -3, 2 * Math.PI)).toBeCloseTo(0, 6);
  });

  it('stops at what a neck allows, and nobody walks on looking behind', () => {
    expect(headTurn(-3, -0.9, 0)).toBeCloseTo(1.05, 6);
    expect(Number.isNaN(headTurn(0, 3, 0))).toBe(true);
    expect(Number.isNaN(headTurn(3, 1.5, 0))).toBe(true);
  });

  it('takes its chances from who and when, not from the random numbers of the crowd', () => {
    let sum = 0;
    for (let i = 0; i < 2000; i++) {
      const h = hash01(i * 7919 + 3, Math.floor(i / 7));
      expect(h >= 0 && h < 1).toBe(true);
      sum += h;
    }
    expect(sum / 2000).toBeGreaterThan(0.45);
    expect(sum / 2000).toBeLessThan(0.55);
    expect(hash01(12, 34)).toBe(hash01(12, 34));
    expect(hash01(12, 34)).not.toBe(hash01(12, 35));
  });
});

describe('the walk to the Church of the Saviour', () => {
  const by = (list, id) => list.find((s) => s.id === id);
  const unit = (v) => Math.abs(Math.hypot(v[0], v[1]) - 1) < 0.02;

  it('has the two costumed pairs of the church, one on the canal side and one behind it on the square (life.md 6.5)', () => {
    const canal = by(SITES.costumes, 'saviour-canal');
    const square = by(SITES.costumes, 'saviour-square');
    expect(canal && square).toBeTruthy();
    expect(unit(canal.face) && unit(square.face)).toBe(true);
    // both within 60 m of the church (its body spans e 700..758, n 98..137), on different sides of it
    for (const s of [canal, square]) expect(Math.hypot(s.at[0] - 729, s.at[1] - 118)).toBeLessThan(60);
    expect(canal.at[1]).toBeLessThan(98);
    expect(square.at[1]).toBeGreaterThan(137);
    // the pair of the Kazan Cathedral stays
    expect(by(SITES.costumes, 'kazan')).toBeTruthy();
  });

  it('has musicians before the church and at the Italian Bridge, and a queue until the last entry at 17:30, never on a Wednesday', () => {
    expect(by(SITES.music, 'saviour')).toBeTruthy();
    expect(by(SITES.music, 'italian')).toBeTruthy();
    const q = by(SITES.queues, 'saviour');
    expect(q.hours).toEqual([10.5, 17.5]);
    expect(q.shut).toBe(2);
  });
});
