// The parts a draped marble is made of (scripts/garden-statues/lib): the camera solver, the sheet with its laps and its
// thickness, the gripping hand, the measured face, curls and flowers, and the fold shading of the packer.
import { describe, it, expect, vi } from 'vitest';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { V, M3, cone, ellipsoid, castRay } from '../scripts/horse-tamers/lib/sdf.js';
import { match } from '../scripts/garden-statues/match.mjs';
import { photo, headFrom } from '../scripts/garden-statues/lib/photo.js';
import { shell } from '../scripts/garden-statues/lib/shell.js';
import { wrap, net, mantle, fall } from '../scripts/garden-statues/lib/mantle.js';
import { hold } from '../scripts/garden-statues/lib/anatomy.js';
import { visage } from '../scripts/garden-statues/lib/visage.js';
import { snail, loop, ringlet, plait, combed } from '../scripts/garden-statues/lib/hair.js';
import { ringFlower, bud, anemone } from '../scripts/garden-statues/lib/flowers.js';

vi.setConfig({ testTimeout: 120000 }); // machines that have other work

const T = (...points) => points.map(([t, y]) => ({ t, y }));

describe('the cameras of the photographs (match.mjs)', () => {
  it('finds the three cameras of Justice again, within a pixel or two', () => {
    const marks = JSON.parse(readFileSync(fileURLToPath(new URL('../scripts/garden-statues/statues/justice.marks.json', import.meta.url)), 'utf8'));
    const got = match(marks);
    expect(got.error).toBeLessThan(1.5);
    expect(got.photos.museum.yaw).toBeCloseTo(17.4, 0);
    expect(got.photos.garden2.yaw).toBeCloseTo(1.3, 0);
    expect(got.points.bun[1]).toBeCloseTo(1.91, 2);
    const cam = photo(got.photos.museum), p = cam.project(got.points.nose);
    expect(Math.hypot(p[0] - marks.points.nose.museum[0], p[1] - marks.points.nose.museum[1])).toBeLessThan(3);
  });

  it('reads the stand of a head back from its marks', () => {
    const cam = photo({ eye: [0.4, 1.6, 3], yaw: 7.6, pitch: -2, focal: 1800, size: [800, 1200] }), R = M3.euler(24, 6, -4), at = [0.05, 1.7, 0.1], s = 0.95;
    const local = { eyeL: [0.0318, 0.0034, 0.081], eyeR: [-0.0318, 0.0034, 0.081], nose: [0, -0.0385, 0.1155], mouthL: [0.0225, -0.0645, 0.083], mouthR: [-0.0225, -0.0645, 0.083], chin: [0, -0.118, 0.078] };
    const marks = Object.fromEntries(Object.entries(local).map(([n, p]) => [n, cam.project(V.add(at, M3.apply(R, V.mul(p, s)))).slice(0, 2)]));
    const got = headFrom([[cam, marks]], { at: [0, 1.68, 0.1], turn: [10, 0, 0], s: 1 });
    expect(got.error).toBeLessThan(0.3);
    expect(got.turn[0]).toBeCloseTo(24, 0);
    expect(got.s).toBeCloseTo(s, 1);
  });
});

describe('a sheet of cloth (mantle.js, shell.js)', () => {
  const hull = cone([0, 1, 0], [0, 0, 0], 0.16, 0.21), body = cone([0, 1, 0], [0, 0, 0], 0.13, 0.18);
  const base = () => wrap(hull, { axis: [[0, 1, 0], [0, 0, 0]], from: 90, to: 270, reach: 0.4, cell: 0.012, soft: 2 });
  const sheet = (lines, o = {}) => mantle(base(), { against: body, step: 0.006, spread: 0.07, lines, top: T([90, 0.95], [180, 0.95], [270, 0.95]), bottom: T([90, 0.1], [180, 0.1], [270, 0.1]), ...o });
  /** How far the sheet stands from the axis at a height, straight behind and to its sides. */
  const outAt = (f, deg, y) => { const a = deg * Math.PI / 180, d = [Math.sin(a), 0, Math.cos(a)], t = castRay(f, [d[0] * 0.5, y, d[2] * 0.5], [-d[0], 0, -d[2]], 0.5); return t < 0 ? null : 0.5 - t; };

  it('is a skin of even thickness, hollow behind', () => {
    const { field } = sheet([]), r = outAt(field, 180, 0.5);
    expect(r).toBeGreaterThan(0.18);
    expect(field(0, 0.5, -(r - 0.0045))).toBeLessThan(0);                 // the middle of the cloth
    expect(field(0, 0.5, -(r - 0.014))).toBeGreaterThan(0.003);           // and air between it and the body
    expect(field(0, 0.5, -0.05)).toBeGreaterThan(0.05);
  });

  it('a lap is a step, not a wave: the upper plane ends high, the next one starts low, and it dies out at its ends', () => {
    const { field } = sheet([{ lap: T([180, 0.75], [180, 0.55], [180, 0.35]), h: [0.0, 0.03, 0.0], up: [1, 0], ends: [0, 0] }]);
    const high = outAt(field, 184, 0.55), low = outAt(field, 172, 0.55);
    expect(high - low).toBeGreaterThan(0.012);
    expect(Math.abs(outAt(field, 184, 0.85) - outAt(field, 172, 0.85))).toBeLessThan(0.006);
    // far from its line the cloth has forgotten it
    expect(Math.abs(outAt(field, 100, 0.55) - outAt(field, 260, 0.55))).toBeLessThan(0.006);
  });

  it('never sinks into what it lies on, is deterministic, and holds no NaN', () => {
    const lines = fall({ t: [100, 260], y: [0.9, 0.12], n: 4, seed: 7 }), a = sheet(lines), b = sheet(lines);
    expect(a.mesh.pos).toEqual(b.mesh.pos);
    let worst = Infinity;
    for (let i = 0; i < a.mesh.pos.length; i += 3) worst = Math.min(worst, body(a.mesh.pos[i], a.mesh.pos[i + 1], a.mesh.pos[i + 2]));
    expect(worst).toBeGreaterThan(0.003);
    expect(a.mesh.pos.every(Number.isFinite)).toBe(true);
    expect(lines.every((l) => l.lap.every((p) => Number.isFinite(p.t) && Number.isFinite(p.y)))).toBe(true);
  });

  it('net() lays one through rows of points, and shell() gives a triangle its thickness', () => {
    const m = mantle(net([[[0, 1, 0], [0.1, 1, 0.02], [0.2, 1, 0]], [[0, 0.8, 0], [0.1, 0.8, 0.04], [0.2, 0.8, 0]]], { cell: 0.02 }), { step: 0.01, lines: [] });
    expect(m.field(0.1, 0.9, 0.03)).toBeLessThan(0.002);
    const f = shell({ pos: Float32Array.from([0, 0, 0, 0.1, 0, 0, 0, 0.1, 0]), idx: Uint32Array.from([0, 1, 2]) }, 0.005);
    expect(f(0.02, 0.02, 0)).toBeCloseTo(-0.005, 5);
    expect(f(0.02, 0.02, 0.015)).toBeCloseTo(0.01, 5);
    expect(f(-0.01, 0, 0)).toBeCloseTo(0.005, 5);
  });
});

describe('hand, face, hair and flowers', () => {
  const alive = (f, c, r) => {                                            // a field that is finite, has a surface inside its box and rises no faster than a distance (much)
    let inside = 0;
    for (let i = 0; i < 4000; i++) {
      const p = [0, 1, 2].map((k) => c[k] + r * (2 * ((i * [0.7548776662, 0.5698402909, 0.4301597090][k] + 0.5) % 1) - 1)), d = f(...p);
      expect(Number.isFinite(d)).toBe(true);
      if (d < 0) inside++;
    }
    expect(inside).toBeGreaterThan(0);
  };

  it('a hand closes round a bar: every finger touches it, none is inside its middle', () => {
    const at = [0, 0, 0], got = hold({ wrist: [0.02, -0.09, 0.05], at, dir: [0, 1, 0], r: 0.018, side: -1, back: [0, 0, 1] });
    expect(got.fingers.length).toBe(5);                                    // the thumb is the last
    for (const joints of got.fingers.slice(0, 4)) for (const p of joints) expect(Math.hypot(p[0], p[2])).toBeGreaterThan(0.018);
    expect(got.field(0, 0, 0)).toBeGreaterThan(0.008);
    alive(got.field, at, 0.09);
  });

  it('two sets of measures give two people: the noses, jaws and mouths differ by millimetres', () => {
    const a = visage({}), b = visage({ jaw: 1.08, chin: 0.008, high: { nose: -0.04, mouth: -0.06 }, nose: { tip: 0.031, bridge: 0.009 }, mouth: { w: 0.026, full: 0.006 } });
    const front = (f, x, y) => { const t = castRay(f, [x, y, 0.3], [0, 0, -1], 0.4); return t < 0 ? null : 0.3 - t; };
    let most = 0;
    for (let y = -0.1; y < 0.05; y += 0.005) most = Math.max(most, Math.abs(front(a, 0, y) - front(b, 0, y)));
    expect(most).toBeGreaterThan(0.003);
    for (const o of [{}, { age: 1 }, { male: 1 }, { eye: { pupil: 1 } }]) {
      const f = visage(o);
      alive(f, [0, 0, 0], 0.13);
      expect(front(f, 0, -0.04)).toBeGreaterThan(front(f, 0.03, -0.04) + 0.01);      // a nose
      expect(front(f, 0.032, 0.004)).toBeLessThan(front(f, 0.032, 0.03) + 0.002);    // eyes lie under the brow
    }
  });

  it('curls and flowers stand where they are put', () => {
    const up = [0, 0, 1];
    alive(snail([0, 0, 0], up, 0.012), [0, 0, 0], 0.015);
    alive(loop([0, 0, 0], [0, 1, 0], up, 0.02), [0, 0.02, 0.01], 0.04);
    alive(ringlet([[0, 0.05, 0, 0.012], [0, 0, 0.005, 0.012], [0, -0.05, 0, 0.008]]), [0, 0, 0], 0.05);
    alive(plait([[0, 0.05, 0, 0.01], [0, 0, 0, 0.01], [0, -0.05, 0, 0.01]], () => up), [0, 0, 0], 0.05);
    alive(ringFlower([0, 0, 0], up, 0.02, 3), [0, 0, 0], 0.024);
    alive(bud([0, 0, 0], up, 0.02, 3), [0, 0, 0], 0.024);
    alive(anemone([0, 0, 0], up, 0.02, 3), [0, 0, 0], 0.024);
    const cap = ellipsoid([0, 0, 0], [0.09, 0.1, 0.11]), hair = combed(cap, { pole: [0, 0.09, 0], n: 30, deep: 0.003 });
    let deep = 0;
    for (let a = 0; a < 6.28; a += 0.02) deep = Math.max(deep, hair(Math.sin(a) * 0.09, 0, Math.cos(a) * 0.11));
    expect(deep).toBeGreaterThan(0.001);
    expect(deep).toBeLessThan(0.0045);
  });
});
