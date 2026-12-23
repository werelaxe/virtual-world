/**
 * The tools that the horses of the city are sculpted with and what they must keep: stout legs only where a group asks for them
 * (the riders' monuments share the horse), the lens of the caster, hair as one combed mass, cloth that falls by its weight, and the
 * weathered copper of the Narva Gate.
 */
import { describe, it, expect, vi } from 'vitest';
import { horse, HEFT } from '../scripts/horse-tamers/lib/horse.js';
import { lens, unbend } from '../scripts/horse-tamers/lib/lens.js';
import { mass, locks } from '../scripts/horse-tamers/lib/hair.js';
import { settle } from '../scripts/horse-tamers/lib/settle.js';
import { V, sphere } from '../scripts/horse-tamers/lib/sdf.js';
import * as walk from '../scripts/horse-tamers/groups/walk.js';
import * as bridge from '../src/cities/spb/landmarks/anichkov-bridge.js';
import * as gate from '../src/cities/spb/landmarks/narva-gate.js';
import { SKIN, plated, weathered } from '../src/cities/spb/landmarks/chariots/weather.js';
import { NARVA_GATE, STAFF_LEADERS, STAFF_TEAM } from '../src/cities/spb/landmarks/chariots/layout.js';
import POINTS from '../src/cities/spb/landmarks/chariots/sculpts/points.js';
import { createKit } from '../src/world/landmark/kit/index.js';
import { loadSidecar } from '../src/world/landmark/registry.js';
import { frameOf, outlineOf } from '../src/world/landmark/frame.js';

vi.setConfig({ testTimeout: 120000 });

const k = createKit(), CONST = { origin: { lat: 59.93903, lon: 30.31577 }, curbHeight: 0.15, waterLevel: -2.6 };
const env = (lod) => ({ lod, quality: 1, seed: 1, season: 'summer', sculpt: () => null });

/** Width of a solid along `d` through `p` (inside it). */
function width(f, p, d) {
  const edge = (s) => { let a = 0, b = 0.4; for (let i = 0; i < 24; i++) { const m = (a + b) / 2; if (f(...V.mad(p, d, s * m)) < 0) a = m; else b = m; } return a; };
  return edge(1) + edge(-1);
}

describe('the horse of the tamers', () => {
  const pose = walk.pose(), lean = horse({ ...pose, heft: undefined }), stout = horse(pose), head = V.dist(pose.head.poll, pose.head.muzzle);
  const mid = (a, b, t) => V.lerp(a, b, t), hind = pose.hind.R, fore = pose.fore.L;
  it('has the stout legs Klodt gave it, measured against its head', () => {
    // from the side, as on the photographs; shares of the length of the head: gaskin 0.55, hind cannon 0.24-0.40, forearm 0.35
    const w = (h, a, b, t) => width(h.flesh, mid(a, b, t), V.norm(V.cross([1, 0, 0], V.sub(b, a)))) / head;
    expect(w(stout, hind.C, hind.F, 0.5)).toBeGreaterThan(0.2);
    expect(w(stout, hind.C, hind.F, 0.5)).toBeGreaterThan(w(lean, hind.C, hind.F, 0.5) * 1.2);
    // (the gaskin stays deep down to the hock: on the photograph as deep as the youth's calf is wide)
    expect(w(stout, hind.T, hind.C, 0.65)).toBeGreaterThan(w(lean, hind.T, hind.C, 0.65) * 1.3);
    expect(w(stout, fore.E, fore.K, 0.75)).toBeGreaterThan(w(lean, fore.E, fore.K, 0.75) * 1.1);
  });
  it('is lean unless a group asks for more: the monuments of the riders share it', () => {
    expect(HEFT.hind).toBeGreaterThan(1.2);
    const plain = horse({ ...pose, heft: { fore: 1, hind: 1, quarter: 1, hoof: 1 }, soft: 1 }), p = mid(hind.C, hind.F, 0.5);
    expect(Math.abs(lean.flesh(...p) - plain.flesh(...p))).toBeLessThan(0.012);
  });
});

describe('the lens of the caster', () => {
  it('bends the mesh back to where the clay is, normals and all', () => {
    const L = { c: [0.3, 1.2, -0.1], r: 0.2, m: 2.3 }, ball = sphere([0.36, 1.25, -0.05], 0.12), seen = lens(ball, L);
    let n = 0;
    for (let i = 0; i < 400; i++) {
      const a = i * 2.39996, y = 1 - (i + 0.5) / 200, q = Math.sqrt(1 - y * y), d = [Math.cos(a) * q, y, Math.sin(a) * q];
      // walk out from the centre of the ball as the lens shows it until its skin
      let lo = 0, hi = 0.7; const c = [0.3 + 0.06 * 2.3, 1.2 + 0.05 * 2.3, -0.1 + 0.05 * 2.3];
      for (let s = 0; s < 40; s++) { const m = (lo + hi) / 2; if (seen(...V.mad(c, d, m)) < 0) lo = m; else hi = m; }
      const p = V.mad(c, d, lo), e = 1e-4, g = V.norm([0, 1, 2].map((j) => { const u = [...p], v = [...p]; u[j] += e; v[j] -= e; return seen(...u) - seen(...v); }));
      const [pos, nrm] = unbend([...p], [...g], L);
      expect(Math.abs(V.dist(pos, [0.36, 1.25, -0.05]) - 0.12)).toBeLessThan(1e-4);
      if (V.dot(nrm, V.norm(V.sub(pos, [0.36, 1.25, -0.05]))) > 0.995) n++;
    }
    expect(n).toBeGreaterThan(395);
  });
});

describe('hair and cloth', () => {
  const at = (f) => { const out = []; for (let i = 0; i < 300; i++) out.push(f(f.b[0] + (f.b[3] - f.b[0]) * ((i * 0.618) % 1), f.b[1] + (f.b[4] - f.b[1]) * ((i * 0.755) % 1), f.b[2] + (f.b[5] - f.b[2]) * ((i * 0.57) % 1))); return out; };
  it('hangs a tail as one mass, the same every time', () => {
    const lines = [0, 0.1, 0.2].map((x) => [[0, 1, 0], [x, 0.8, 0.1], [x * 1.5, 0.4, 0.2], [x, 0.05, 0.4]]);
    const a = at(mass(lines, { seed: 5, tufts: 4 })), b = at(mass(lines, { seed: 5, tufts: 4 }));
    expect(a.every(Number.isFinite)).toBe(true);
    expect(a).toEqual(b);
    expect(mass(lines, { seed: 5, tufts: 4 })(0.14, 0.5, 0.17)).toBeLessThan(0.02); // there is hair in the middle, not a gap
  });
  it('gives every youth his own locks', () => {
    const a = at(locks({ seed: 3 })), b = at(locks({ seed: 3 })), c = at(locks({ seed: 4 }));
    expect(a.every(Number.isFinite)).toBe(true);
    expect(a).toEqual(b);
    expect(a).not.toEqual(c);
  });
  it('lets a cloth fall over a ball and on the ground', () => {
    const ball = sphere([0, 0.5, 0], 0.2), rows = [-0.4, -0.1, 0.1, 0.4].map((z) => [-0.3, 0, 0.3].map((x) => [x, 0.8, z])), o = { nu: 16, nv: 20, body: ball, ground: 0.01, pin: () => false, steps: 90, long: 1.02 };
    const a = settle(rows, o), b = settle(rows, o), P = a.flat();
    expect(a).toEqual(b);
    expect(P.every((p) => p.every(Number.isFinite))).toBe(true);
    expect(Math.min(...P.map((p) => p[1]))).toBeGreaterThan(0.009);
    expect(Math.min(...P.map((p) => ball(...p)))).toBeGreaterThan(-0.004);
    expect(Math.max(...P.map((p) => p[1]))).toBeGreaterThan(0.66); // it lies on the ball
    expect(Math.min(...P.map((p) => p[1]))).toBeLessThan(0.45); // and hangs from it
    const held = settle(rows, { ...o, pin: (u, v) => v === 0 });
    held[0].forEach((p, i) => expect(Math.abs(p[1] - 0.8) + Math.abs(p[2] + 0.4), `point ${i}`).toBeLessThan(0.35));
  });
});

describe('the team of the General Staff arch', () => {
  const world = (q, p) => { const a = (q.yaw || 0) * Math.PI / 180, x = p[0] * (q.mirror ? -1 : 1); return [q.at[0] + q.s * (x * Math.cos(a) + p[2] * Math.sin(a)), q.at[1] + q.s * p[1], q.at[2] + q.s * (p[2] * Math.cos(a) - x * Math.sin(a))]; };
  it('has its outer horses hold their heads up, at the hands of the men who lead them', () => {
    const P = POINTS['staff-outer'], hands = { 'staff-leader-left': [0.56, 1.72, 0.27], 'staff-leader-right': [0.5, 1.66, 0.33] };
    for (const outer of STAFF_TEAM.filter((q) => q.name === 'staff-outer')) {
      const man = STAFF_LEADERS.find((q) => Math.sign(q.at[0]) === Math.sign(outer.at[0])), hand = world(man, V.mul(hands[man.name], 3.15 / 1.8));
      const bit = [P.bitL, P.bitR].map((p) => world(outer, p)).sort((a, b) => V.dist(a, hand) - V.dist(b, hand))[0];
      expect(V.dist(bit, hand), man.name).toBeLessThan(0.75);
      expect(bit[1] - outer.at[1], 'the mouth at the height of a man with his arm up').toBeGreaterThan(3.2);
    }
  });
});

describe('the copper of the Narva Gate', () => {
  it('lies in sheets of its own tone, cut to the arch', () => {
    const g = k.geo(env('near'));
    g.mat(k.mat(k.KIND.patina, SKIN.dry));
    plated(g, { x0: -5, x1: 5, y0: 0, y1: 8, cut: (y) => (y < 6 ? 2 : 0) });
    let inside = 0; const tones = new Set();
    for (let i = 0; i < g.nv; i++) { if (Math.abs(g.pos[i * 3]) < 1.99 && g.pos[i * 3 + 1] < 5.9) inside++; tones.add(g.col[i * 4]); }
    expect(inside).toBe(0);
    expect(tones.size).toBeGreaterThan(3);
    let area = 0;
    for (let t = 0; t < g.ni; t += 3) { const [a, b, c] = [0, 1, 2].map((q) => g.idx[t + q] * 3), P = g.pos; area += ((P[b] - P[a]) * (P[c + 1] - P[a + 1]) - (P[c] - P[a]) * (P[b + 1] - P[a + 1])) / 2; }
    expect(area).toBeGreaterThan(55);
    expect(area).toBeLessThan(57);
  });
  it('is dark behind the columns and pale where the sky sees it', async () => {
    const side = await loadSidecar('spb', gate.meta.id), frame = frameOf(gate.meta, CONST);
    const e = { ...env('near'), meta: gate.meta, frame, curbHeight: 0.15, waterLevel: -2.6, outline: (id) => outlineOf(frame, side, id === undefined ? gate.meta.replaces[0] : id) };
    const g = gate.build(k, e), light = (test) => { let s = 0, n = 0; for (let i = 0; i < g.nv; i++) if (g.mt[i * 4] === k.KIND.patina && test(g.pos[i * 3], g.pos[i * 3 + 1], g.pos[i * 3 + 2], g.nrm[i * 3 + 1])) { s += g.col[i * 4] + g.col[i * 4 + 1] + g.col[i * 4 + 2]; n++; } return s / n / 3; };
    const G = NARVA_GATE, bay = light((x, y, z) => Math.abs(z - G.hd) < 0.02 && Math.abs(x) > 7.5 && Math.abs(x) < 10 && y > 12.5 && y < 15.5), attic = light((x, y, z, up) => y > G.entTop + 1 && y < G.top - 1 && Math.abs(up) < 0.2), roof = light((x, y, z, up) => y > G.top && up > 0.7);
    expect(bay).toBeLessThan(attic * 0.75);
    expect(roof).toBeGreaterThan(attic * 1.05);
    expect(g.tris).toBeLessThan(130000);
    const again = gate.build(k, e);
    expect(Array.from(again.col.slice(0, 4000))).toEqual(Array.from(g.col.slice(0, 4000)));
  });
  it('leaves stone, glass and gilding alone', () => {
    const g = k.geo(env('near'));
    g.mat(k.mat(k.KIND.stone, '#9C8070'));
    k.box(g, { w: 1, h: 1, d: 1 });
    const before = Array.from(g.col.slice(0, g.nv * 4));
    weathered(g, 0, { ledges: [1] });
    expect(Array.from(g.col.slice(0, g.nv * 4))).toEqual(before);
  });
});

describe('Anichkov Bridge at night', () => {
  it('has no more floodlight on it than bronze and granite bear', () => {
    const g = bridge.build(k, env('mid'));
    let most = 0;
    for (let i = 0; i < g.nv; i++) most = Math.max(most, g.mt[i * 4 + 3]);
    expect(most / 127.5).toBeLessThan(0.45);
  });
});
