// The parts a draped marble is made of (scripts/garden-statues/lib): the camera solver, the sheet with its laps and its
// thickness, the gripping hand, the measured face, curls and flowers, and the fold shading of the packer.
import { describe, it, expect, vi } from 'vitest';
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { V, M3, cone, ellipsoid, castRay } from '../scripts/horse-tamers/lib/sdf.js';
import { match } from '../scripts/garden-statues/match.mjs';
import { photo, headFrom } from '../scripts/garden-statues/lib/photo.js';
import { shell } from '../scripts/garden-statues/lib/shell.js';
import { wrap, net, mantle, fall } from '../scripts/garden-statues/lib/mantle.js';
import { hold, digit } from '../scripts/garden-statues/lib/anatomy.js';
import { visage } from '../scripts/garden-statues/lib/visage.js';
import { portrait, KINDS } from '../scripts/garden-statues/lib/portrait.js';
import { camera } from '../scripts/horse-tamers/lib/camera.js';
import { closer } from '../scripts/garden-statues/lib/cast.js';
import { polygonise, refineVertices } from '../scripts/horse-tamers/lib/mesh.js';
import { openSculpt } from '../src/world/landmark/sculptFormat.js';
import { snail, loop, ringlet, plait, combed, waved, tress } from '../scripts/garden-statues/lib/hair.js';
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

  it('finds the cameras of a bust from the rim of its round socle, and refuses when nothing says how the camera was turned', () => {
    const A = { eye: [0.8, 0.5, 2.6], yaw: 17.1, pitch: 3, focal: 3000, cx: 400, cy: 600 }, B = { eye: [-1.5, 0.55, 2.2], yaw: -34.3, pitch: 2, focal: 2800, cx: 400, cy: 600 }, R = 0.11, points = {}, socle = { left: {}, right: {}, near: {} };
    const real = { top: [0, 0.62, 0.02], nose: [0.03, 0.45, 0.13], chin: [0.02, 0.36, 0.11], ear: [0.08, 0.44, 0], lock: [-0.07, 0.5, 0.06], pin: [0.1, 0.25, 0.09], fold: [-0.11, 0.2, 0.08], hem: [0.02, 0.17, 0.12] };
    for (const [n, c] of [['one', camera(A)], ['two', camera(B)]]) {
      for (const k in real) (points[k] ??= {})[n] = c.project(real[k]).slice(0, 2);
      const a = Math.atan2(c.eye[0], c.eye[2]), b = Math.acos(R / Math.hypot(c.eye[0], c.eye[2]));
      for (const [k, t] of [['left', a - b], ['right', a + b], ['near', a]]) socle[k][n] = c.project([Math.sin(t) * R, 0, Math.cos(t) * R]).slice(0, 2);
    }
    const marks = { height: 0.62, top: 'top', photos: { one: [800, 1200], two: [800, 1200] }, points, socle, yaw: { one: Math.atan2(0.8, 2.6) * 180 / Math.PI } }, got = match(marks);
    expect(got.error).toBeLessThan(0.3);
    expect(got.photos.two.yaw).toBeCloseTo(-34.3, 0);
    expect(got.slab[0]).toBeCloseTo(R, 2);
    expect(got.points.nose[2]).toBeCloseTo(0.13, 2);
    expect(() => match({ ...marks, socle: null })).toThrow(/slab|socle/);
    expect(() => match({ ...marks, yaw: {} })).toThrow(/azimuth/);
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
    expect(lines.every((l) => (l.lap || l.ridge || l.dart).every((p) => Number.isFinite(p.t) && Number.isFinite(p.y)))).toBe(true);
  });

  it('fall() gives a few unequal laps that open one way and never pinch a strip between two lips', () => {
    for (let seed = 1; seed < 40; seed++) {
      const lines = fall({ t: [100, 230], y: [0.9, 0.1], n: 4, seed, h: 0.03, r: 0.2, hold: 235, spread: 2.6 }), laps = lines.filter((l) => l.lap);
      expect(new Set(laps.map((l) => l.up[0])).size, `seed ${seed}`).toBe(1);
      expect(new Set(laps.map((l) => Math.max(...l.h).toFixed(4))).size).toBeGreaterThan(1);
      const at = (l, y) => { for (let i = 1; i < l.lap.length; i++) { const a = l.lap[i - 1], b = l.lap[i]; if (y <= a.y && y >= b.y) { const k = (a.y - y) / (a.y - b.y || 1); return { t: a.t + (b.t - a.t) * k, h: l.h[i - 1] + (l.h[i] - l.h[i - 1]) * k }; } } return null; };
      const long = laps.filter((l) => l.lap.at(-1).y < 0.101 && l.h.at(-1) > 0.6 * Math.max(...l.h));
      for (const y of [0.7, 0.5, 0.3, 0.12]) { const row = long.map((l) => at(l, y)).filter(Boolean).sort((a, b) => a.t - b.t); for (let i = 1; i < row.length; i++) expect((row[i].t - row[i - 1].t) * Math.PI / 180 * 0.2, `seed ${seed}, height ${y}`).toBeGreaterThan(Math.min(row[i].h, row[i - 1].h)); }
    }
  });

  const round = (o = {}) => mantle(wrap(hull, { axis: [[0, 1, 0], [0, 0, 0]], reach: 0.4, cell: 0.012, soft: 2 }), { against: body, step: 0.006, spread: 0.07, lines: [], top: T([0, 0.9], [120, 0.8], [240, 0.8]), bottom: T([0, 0.2], [180, 0.12]), ...o });

  it('an edge that closes round the body runs through its first point without a corner, and no column of the sheet is lost there', () => {
    const { edges, mesh } = round(), rim = edges.top.map((p) => ({ a: Math.atan2(p[0], p[2]) * 180 / Math.PI, y: p[1] })).sort((p, q) => p.a - q.a);
    const by = (a) => rim.reduce((b, p) => (Math.abs(p.a - a) < Math.abs(b.a - a) ? p : b));
    expect(by(0).y).toBeCloseTo(0.9, 1);
    expect(Math.abs(by(0).y - by(12).y)).toBeLessThan(0.012);                // it was a V: 1.7 mm a degree on both sides
    expect(Math.abs(by(12).y - by(-12).y)).toBeLessThan(0.012);
    for (let a = -180; a < 180; a += 5) { let most = -1; for (let i = 0; i < mesh.pos.length; i += 3) if (Math.abs(Math.atan2(mesh.pos[i], mesh.pos[i + 2]) * 180 / Math.PI - a) < 2.5 && mesh.pos[i + 1] > 0.4 && mesh.pos[i + 1] < 0.6) most = Math.max(most, mesh.pos[i + 1]); expect(most, `at ${a}`).toBeGreaterThan(0.4); }
  });

  it('belly makes the fold a roll, close fills what is narrower than the cast can hold', () => {
    const lap = [{ lap: T([180, 0.75], [180, 0.55], [180, 0.35]), h: [0.0, 0.03, 0.0], up: [1, 0], ends: [0, 0] }], flat = sheet(lap).field, full = sheet(lap, { belly: 0.3 }).field;
    const swell = (f) => outAt(f, 190, 0.55) - outAt(f, 215, 0.55);
    expect(swell(full)).toBeGreaterThan(swell(flat) + 0.002);
    // two leaves of cloth 4 mm apart: with `close` the gap between them is marble, a wide one stays open
    const leaf = (gap) => ({ pos: Float32Array.from([-0.1, -0.1, 0, 0.1, -0.1, 0, 0, 0.1, 0, -0.1, -0.1, gap, 0.1, -0.1, gap, 0, 0.1, gap]), idx: Uint32Array.from([0, 1, 2, 3, 4, 5]) });
    const half = 0.003, narrow = (close) => shell(leaf(0.01), half, { close })(0, 0, 0.005), wide = shell(leaf(0.03), half, { close: 0.006 })(0, 0, 0.015);
    expect(narrow(0)).toBeGreaterThan(0.001);
    expect(narrow(0.006)).toBeLessThan(narrow(0));
    expect(wide).toBeGreaterThan(0.008);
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

  it('a finger of digit() has joints and pads: it is not one even roll', () => {
    const f = digit([[0, 0.04, 0], [0, 0, 0], [0, -0.025, 0], [0, -0.045, 0]], [0.009, 0.0085, 0.0078, 0.0065], { out: [0, 0, 1], bony: 1 });
    alive(f, [0, 0, 0], 0.05);
    const wide = (y) => { const t = castRay(f, [0.05, y, 0], [-1, 0, 0], 0.1); return 0.05 - t; };
    expect(wide(0)).toBeGreaterThan(wide(0.018));                          // the joint is wider than the middle of the bone
    expect(wide(-0.045)).toBeLessThan(wide(0));
  });

  it('the kinds of portrait() are different people: outline, profile and mouth, every pair of them', () => {
    const names = Object.keys(KINDS), view = Object.fromEntries(names.map((n) => {
      const f = portrait(n), front = (x, y) => { const t = castRay(f, [x, y, 0.3], [0, 0, -1], 0.4); return t < 0 ? 0 : 0.3 - t; }, side = (y) => { const t = castRay(f, [0.2, y, 0.03], [-1, 0, 0], 0.3); return t < 0 ? 0 : 0.2 - t; }, out = [];
      alive(f, [0, 0, 0], 0.13);
      for (let y = -0.115; y < 0.04; y += 0.005) out.push(front(0, y), front(0.03, y), side(y));
      return [n, out];
    }));
    expect(names.length).toBeGreaterThan(6);
    for (const a of names) for (const b of names) if (a < b) expect(Math.max(...view[a].map((v, i) => Math.abs(v - view[b][i]))), `${a} and ${b}`).toBeGreaterThan(0.003);
    expect(portrait(['maiden', 'matron', 0.5])(0, 0, 0.09)).not.toBe(portrait('maiden')(0, 0, 0.09));
  });

  it('waved() combs a mass without holes, tress() is a flat ribbon of hair', () => {
    const cap = ellipsoid([0, 0, 0], [0.08, 0.1, 0.09]), f = waved(cap, { flow: (x, y, z) => [Math.atan2(x, z) * 9 + 0.4 * Math.sin(y * 90), y, 1], deep: 0.004 });
    alive(f, [0, 0, 0], 0.11);
    const r = []; for (let a = 0; a < 90; a += 1) { const q = a * Math.PI / 180, d = [Math.sin(q), 0, Math.cos(q)]; r.push(0.2 - castRay(f, d.map((v) => v * 0.2), d.map((v) => -v), 0.2) + castRay(cap, d.map((v) => v * 0.2), d.map((v) => -v), 0.2) - 0.2); }
    expect(Math.max(...r) - Math.min(...r)).toBeGreaterThan(0.0015);
    expect(Math.max(...r.map(Math.abs))).toBeLessThan(0.006);
    const lock = tress([[0, 0.06, 0, 0.012], [0, 0, 0, 0.014], [0, -0.06, 0, 0.006]], () => [0, 0, 1], { wave: 0, twist: 0 });
    alive(lock, [0, 0, 0], 0.07);
    const x = castRay(lock, [0.05, 0, 0], [-1, 0, 0], 0.1), z = castRay(lock, [0, 0, 0.05], [0, 0, -1], 0.1);
    expect(0.05 - x).toBeGreaterThan(1.5 * (0.05 - z));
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

  it('the two lids meet in the corners of the eye without a step', () => {
    const eye = { gap: 0.0342, w: 0.016, open: 0.0136, lid: 0.0034, fold: 0.0026 }, f = visage({ eye });
    const front = (x, y) => 0.3 - castRay(f, [x, y, 0.3], [0, 0, -1], 0.4);
    for (const u of [-1.2, -1.1, -1, 1, 1.1]) {
      let most = 0;
      for (let y = -0.001; y < 0.009; y += 0.0004) most = Math.max(most, Math.abs(front(eye.gap + u * eye.w, y + 0.0004) - front(eye.gap + u * eye.w, y)));
      expect(most, `at ${u}`).toBeLessThan(0.0005);                        // over 0.4 mm of height; it was 0.9, which the lattice tears
    }
  });

  it('closer() cuts a cast finer in a box: on the clay, without a crack, the rest untouched', async () => {
    const ball = ellipsoid([0, 0, 0], [0.05, 0.05, 0.05]), m = polygonise(ball, { bounds: [-0.06, -0.06, -0.06, 0.06, 0.06, 0.06], cell: 0.006 });
    const pool = { run: async (jobs, done) => jobs.forEach((job, i) => { const j = job(), nrm = new Float32Array(j.pos.length); refineVertices(ball, j.pos, j.grad, nrm, 0, j.pos.length / 3, j.opts); done({ pos: j.pos, nrm }, i); }) };
    const fine = await closer(pool, m, 0.006, [{ box: [-0.02, -0.02, 0, 0.02, 0.02, 0.06], rounds: 2 }]), edges = new Map();
    expect(fine.idx.length).toBeGreaterThan(m.idx.length * 1.5);
    for (let i = 0; i < fine.idx.length; i += 3) for (let k = 0; k < 3; k++) { const a = fine.idx[i + k], b = fine.idx[i + (k + 1) % 3]; edges.set(`${a},${b}`, (edges.get(`${a},${b}`) || 0) + 1); }
    for (const [key, n] of edges) { expect(n).toBe(1); expect(edges.has(key.split(',').reverse().join(','))).toBe(true); }        // closed, every edge there and back
    for (let v = 0; v < fine.pos.length; v += 3) {
      const r = Math.hypot(fine.pos[v], fine.pos[v + 1], fine.pos[v + 2]);
      expect(Math.abs(r - 0.05)).toBeLessThan(0.0004);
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

describe('the figure to copy from (statues/_example.js)', () => {
  it('exports what the tools want and is one closed body with a skirt that lies outside the legs', async () => {
    const ex = await import('../scripts/garden-statues/statues/_example.js'), f = ex.build(), { skirt } = ex.sheets(), nude = ex.build({ parts: ['nude'] });
    for (const k of ['build', 'sheets', 'VIEWS', 'BOUNDS', 'CLOSED', 'FINE', 'CLOSE']) expect(ex[k], k).toBeDefined();
    expect(f.b.every((v, i) => (i < 3 ? v > ex.BOUNDS[i] - 0.05 : v < ex.BOUNDS[i] + 0.05))).toBe(true);
    let worst = Infinity;
    for (let i = 0; i < skirt.mesh.pos.length; i += 3) worst = Math.min(worst, nude(skirt.mesh.pos[i], skirt.mesh.pos[i + 1], skirt.mesh.pos[i + 2]));
    expect(worst).toBeGreaterThan(-0.003);
    // no ring round the neck where the trunk ends: the outline of the nape turns slowly
    const nape = []; for (let y = 1.49; y < 1.58; y += 0.004) nape.push(castRay(nude, [0, y, -0.3], [0, 0, 1], 0.5));
    for (let i = 2; i < nape.length; i++) expect(Math.abs(nape[i] - 2 * nape[i - 1] + nape[i - 2]) / 0.004, `row ${i}`).toBeLessThan(0.2);
  });
});

describe('the packer (scripts/pack-statue.mjs)', () => {
  it('thins with "crisp" to the number asked for, the same bytes every time', async () => {
    const root = fileURLToPath(new URL('..', import.meta.url)), dir = mkdtempSync(join(tmpdir(), 'pack-')), source = join(root, 'src/cities/spb/landmarks/summer-garden/sculpts/justice.mid.vws');
    try {
      writeFileSync(join(dir, 'x.sculpt.json'), JSON.stringify({ name: 'x', folds: 1, crisp: 0.06, regions: [{ name: 'head', box: [-0.1, 1.58, -0.2, 0.3, 1.95, 0.45], tris: { near: 1200 } }], levels: { near: 4000 } }));
      const pack = () => { execFileSync(process.execPath, [join(root, 'scripts/pack-statue.mjs'), join(dir, 'x.sculpt.json'), `--source=${source}`, '--only=near']); return readFileSync(join(dir, 'x.near.vws')); };
      const a = pack(), b = pack(), mesh = await openSculpt(a);
      expect(a.equals(b)).toBe(true);
      expect(mesh.triangles).toBeGreaterThan(3600);
      expect(mesh.triangles).toBeLessThanOrEqual(4100);
      for (let i = 0; i < mesh.nrm.length; i += 3) expect(Math.abs(Math.hypot(mesh.nrm[i], mesh.nrm[i + 1], mesh.nrm[i + 2]) - 1)).toBeLessThan(0.02);
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });
});
