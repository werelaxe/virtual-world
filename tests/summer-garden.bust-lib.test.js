// The tools the busts of the Summer Garden are made with (scripts/garden-statues/lib/head, lib/bust.js): the net of the master head, the bend to marks, hair, the clay of a head, the parts of a breast, the socle.
import { describe, it, expect } from 'vitest';
import { subdivide, triangles, unfold, normals } from '../scripts/garden-statues/lib/head/net.js';
import { EYE, bareLens, clearLip, closeBoxes, hat, headClay, master, neckOn, openJaw, person, regions, seatFrom, turn, hair } from '../scripts/garden-statues/lib/head/index.js';
import { lens } from '../scripts/garden-statues/lib/head/fit.js';
import { globe } from '../scripts/garden-statues/lib/head/solid.js';
import { add, band, before, bowl, cuirass, frontCut, hang, hollow, knot, limb, mortar, planCut, sideCut, silhouette, swathe, torso, trim, worked } from '../scripts/garden-statues/lib/bust.js';
import { photo } from '../scripts/garden-statues/lib/photo.js';
import { V } from '../scripts/horse-tamers/lib/sdf.js';
import { socleMesh, SOCLE } from '../src/cities/spb/landmarks/summer-garden/socle.js';

const finite = (a) => { for (let i = 0; i < a.length; i++) if (!Number.isFinite(a[i])) return false; return true; };
/** Edges that only one triangle has. */
const open = (idx) => { const e = new Map(); for (let i = 0; i < idx.length; i += 3) for (let k = 0; k < 3; k++) { const a = idx[i + k], b = idx[i + (k + 1) % 3], q = a < b ? a * 1e7 + b : b * 1e7 + a; e.set(q, (e.get(q) || 0) + 1); } return [...e.values()].filter((n) => n !== 2).length; };
/** A little person: the marks are the master itself seen through a camera, the mouth `wide` mm wider. */
const CAMERA = { yaw: -20, pitch: 5, roll: 3, s: 4, x: 500, y: 500, dist: 2600 };
function someone({ wide = 0, hair: h = null } = {}) {
  const M = master(), cam = lens(CAMERA), q = [0, 0, 0], marks = {};
  for (const n of ['e1.0', 'e1.8', 'e1.0~', 'e1.8~', 'n5.0', 'k2', 'k2~', 'm1.5', 'm1.5~', 'm1.0', 'g6.10']) { const i = M.id[n] * 3, d = /^m1\.5/.test(n) ? wide * (n.endsWith('~') ? -1 : 1) : 0; cam.project(M.pos[i] + d, M.pos[i + 1], M.pos[i + 2], q); marks[n] = [q[0], q[1]]; }
  return { photos: [{ file: 'none', pose: CAMERA, fixed: ['yaw', 'pitch', 'roll'], marks }], hair: h, ear: {} };
}

describe('the master head', { timeout: 40000 }, () => {
  const M = master();
  it('is one closed net, the same on both sides', () => {
    expect(M.name.length).toBe(M.pos.length / 3);
    for (const n of ['e1.0', 'e1.8~', 'm1.5', 'n5.0', 'k2', 'g6.10', 'c4.0']) expect(M.id[n], n).toBeGreaterThanOrEqual(0);
    for (const n of ['e1.8', 'm1.5', 'k2']) { const a = M.id[n] * 3, b = M.id[`${n}~`] * 3; expect(M.pos[a]).toBeCloseTo(-M.pos[b], 6); expect(M.pos[a + 1]).toBeCloseTo(M.pos[b + 1], 6); }
    const skin = triangles(subdivide(M, 2));
    expect(finite(skin.pos)).toBe(true);
    expect(open(skin.idx)).toBe(0);
    expect(finite(normals(skin.pos, skin.idx))).toBe(true);
  });
  it('opens its mouth about the joint before the ears', () => {
    const N = master(); openJaw(N, 15);
    const i = N.id['g6.10'] * 3 + 1, l = N.id['m1.10'] * 3 + 1, u = N.id['m1.0'] * 3 + 1;
    expect(N.pos[i]).toBeLessThan(M.pos[i] - 10);
    expect(N.pos[u] - N.pos[l]).toBeGreaterThan(8);
  });
  it('a skin that folds over itself is drawn smooth', () => {
    // a sheet with one vertex pushed through its neighbours
    const W = 9, pos = [], idx = []; for (let y = 0; y < W; y++) for (let x = 0; x < W; x++) pos.push(x, y, 0); for (let y = 0; y + 1 < W; y++) for (let x = 0; x + 1 < W; x++) { const a = y * W + x; idx.push(a, a + 1, a + W, a + 1, a + W + 1, a + W); }
    pos[(4 * W + 4) * 3] += 1.6; const m = { pos: Float32Array.from(pos), idx: Uint32Array.from(idx) }, out = Float32Array.from(pos, (_, i) => (i % 3 === 2 ? 1 : 0));
    const back = () => { let n = 0; for (let i = 0; i < idx.length; i += 3) { const [a, b, c] = [idx[i] * 3, idx[i + 1] * 3, idx[i + 2] * 3]; if ((m.pos[b] - m.pos[a]) * (m.pos[c + 1] - m.pos[a + 1]) - (m.pos[b + 1] - m.pos[a + 1]) * (m.pos[c] - m.pos[a]) <= 0) n++; } return n; };
    expect(back()).toBeGreaterThan(0);
    const r = unfold(m, out); if (r && r.pos) m.pos = r.pos;
    expect(back()).toBe(0);
  });
});

describe('a person from marks', { timeout: 40000 }, () => {
  it('marks taken from the master leave the master as it is; a wider mouth on them gives a wider mouth', () => {
    const a = person(someone(), { level: 1 }), b = person(someone({ wide: 5 }), { level: 1 }), M = master();
    const w = (o) => o.at('m1.5')[0] - o.at('m1.5~')[0], m = M.pos[M.id['m1.5'] * 3] * 2;
    expect(Math.abs(w(a) - m)).toBeLessThan(2.5);
    expect(w(b) - w(a)).toBeGreaterThan(5);
    expect(finite(a.skin.pos) && finite(a.skin.nrm)).toBe(true);
    expect(a.balls.length).toBe(2);
    for (const q of a.balls) expect(q.r).toBe(EYE.r);
  });
  it('is the same every time', () => {
    const a = person(someone({ wide: 3 }), { level: 1 }), b = person(someone({ wide: 3 }), { level: 1 });
    expect(Buffer.from(a.skin.pos.buffer).equals(Buffer.from(b.skin.pos.buffer))).toBe(true);
  });
  it('a cap drawn as an outline on the photograph is a closed cushion behind that outline', () => {
    const o = person(someone(), { level: 2 }), c = lens(CAMERA), at = (x, y, z) => { const q = c.project(x, y, z); return [q[0], q[1]]; };
    const cap = hair.cushion(o, [at(-95, 40, 0), at(-70, 110, 0), at(0, 130, 0), at(70, 110, 0), at(95, 40, 0), at(60, 62, 60), at(0, 70, 80), at(-60, 62, 60)], { folds: [[[...at(0, 120, 40), 5, 4], [...at(0, 80, 80), 5, 4]]] });
    let inside = 0; for (let x = -0.13; x <= 0.13; x += 0.02) for (let y = -0.02; y <= 0.15; y += 0.02) for (let z = -0.13; z <= 0.13; z += 0.02) { const v = cap(x, y, z); expect(Number.isFinite(v)).toBe(true); if (v < 0) inside++; }
    expect(inside).toBeGreaterThan(60); expect(cap(0, 0.1, 0)).toBeLessThan(0); expect(cap(0, -0.02, 0.08)).toBeGreaterThan(0.02);
  });
  it('the crown of a cap sinks towards the front and the back, and a rake takes the board off its front edge', () => {
    const o = person(someone(), { level: 2 }), c = lens(CAMERA), at = (x, y, z) => { const q = c.project(x, y, z); return [q[0], q[1]]; }, line = [at(-95, 40, 0), at(-70, 110, 0), at(0, 130, 0), at(70, 110, 0), at(95, 40, 0), at(60, 62, 60), at(0, 70, 80), at(-60, 62, 60)];
    const height = (f, z) => { for (let y = 0.17; y > 0; y -= 0.002) if (f(0, y, z) < 0) return y; return 0; }, box = hair.cushion(o, line, { droop: 0 }), cap = hair.cushion(o, line, { droop: 40 });
    expect(height(cap, 0.075)).toBeLessThan(height(box, 0.075) - 0.004); expect(Math.abs(height(cap, 0) - height(box, 0))).toBeLessThan(0.006);
    const raked = hair.cushion(o, line, { rake: 1 }); for (let x = -0.1; x <= 0.1; x += 0.02) for (let y = 0; y <= 0.14; y += 0.02) for (let z = -0.1; z <= 0.12; z += 0.02) expect(raked(x, y, z)).toBeGreaterThanOrEqual(hair.cushion(o, line, { rake: 0 })(x, y, z) - 0.02);
  });
  it('hair that hangs free, long locks and short curls, is clay along its path and the same twice', () => {
    const path = [[-0.06, 0.6, 0, 0.018], [-0.07, 0.56, 0.01, 0.02], [-0.08, 0.52, 0.03, 0.018], [-0.09, 0.48, 0.05, 0.012]], make = (o) => hair.tress(path, { seed: 3, ...o });
    for (const o of [{}, { short: 1, locks: 9 }, { loose: 2, wave: 0.8 }]) { const a = make(o), b = make(o); expect(a.length).toBe((o.locks || 5) + 1); a.forEach(([f, k], i) => { expect(k).toBeGreaterThan(0); expect(finite(f.b)).toBe(true); expect(f.b[3] - f.b[0]).toBeLessThan(0.2); for (const p of path) { const v = f(p[0], p[1], p[2]); expect(Number.isFinite(v)).toBe(true); expect(v).toBe(b[i][0](p[0], p[1], p[2])); } }); expect(a[0][0](-0.07, 0.56, 0.01)).toBeLessThan(0); }
    const o = person(someone(), { level: 2 }), s = hair.strand(hair.free(o, 0, 40), [[500, 400, 7], [510, 430, 9], [500, 460, 6]]), m = hair.free(o, 0, 40)(510, 430).p.map((v) => v / 1000); expect(s(...m)).toBeLessThan(0.001); expect(s(m[0], m[1], m[2] + 0.05)).toBeGreaterThan(0.02);
  });
  it('curls, leaves and rolls lie where the pixels of the photograph say, and nothing is NaN', () => {
    const o = person(someone(), { level: 3 }); o.G = globe(o.skin, [0, 0.02, -0.012]);
    const to = hair.aim(o, 0, { reach: 12 }), q = [0, 0, 0], a = to(500, 300, 5); o.cams[0].project(...a.p, q);
    expect(Math.hypot(q[0] - 500, q[1] - 300)).toBeLessThan(12); // 5 mm off the skin, along the way out of the head
    expect(Math.hypot(...a.n)).toBeCloseTo(1, 5);
    // beside the outline: still a place near the head
    const far = hair.aim(o, 0, { reach: 27 })(120, 420, 5); expect(finite(far.p)).toBe(true); expect(V.dist(far.p, [0, 20, -12])).toBeLessThan(160);
    const drills = [], c = hair.boss(a, 16, { drills, seed: 1 }), m = a.p.map((v) => v / 1000);
    expect(c(...m)).toBeLessThan(0.002); expect(c(m[0], m[1] + 0.05, m[2])).toBeGreaterThan(0.02); expect(drills.length).toBe(1); expect(finite(drills[0].mm)).toBe(true);
    const l = hair.leaf([a.p, V.add(a.p, [15, 0, 3]), V.add(a.p, [30, 0, 4])], a.n, 8), r = hair.roll(to, [[480, 300, 10, 4], [560, 310, 12, 4]]);
    expect(l(m[0] + 0.015, m[1], m[2] + 0.002)).toBeLessThan(0.004); expect(r(...m)).toBeLessThan(0);
    const before2 = o.skin.pos.slice(), G = hair.mass(o.skin, o.G, hair.mirrored([[0, 40], [60, 20], [110, -40], [180, -50]]), () => 6, 6);
    hair.lay(o.skin, hair.rows(G, { pole: [180, 62], line: () => 30, n: 12, seed: 2 }));
    expect(finite(o.skin.pos)).toBe(true); expect(o.skin.pos.length).toBeGreaterThan(before2.length);
  });
});

describe('the clay of a head on a breast', { timeout: 40000 }, () => {
  const cam = photo({ eye: [0, 0.55, 2.9], yaw: 0, pitch: 5.5, roll: 0, focal: 3300, size: [900, 1200] });
  const o = person(someone(), { level: 2 }), seat = seatFrom(cam, bareLens({ ...o.cams[0] }, [0, 0, 1]), { size: 0.001 });
  it('stands where the photograph shows it, turned as there, the neck on the body', () => {
    const pit = [0, 0.4, 0], h = headClay(o, { R: turn(20, 5, 0), t: [0, 0.6, 0.03], k: 0.001, neck: neckOn(pit) }), eye = h.to([0, 0, 0]);
    expect(eye[1]).toBeCloseTo(0.6, 6);
    // looking to its left: the tip of the nose goes to +x
    expect(h.to(o.at('n5.0'))[0]).toBeGreaterThan(0.02);
    expect(h.to([0, -222, -18])[1]).toBeLessThan(0.42);
    expect(h.field(0, 0.62, 0.0)).toBeLessThan(0); expect(h.field(0, 0.62, 0.4)).toBeGreaterThan(0.1);
    for (let y = 0.35; y < 0.75; y += 0.05) for (let x = -0.1; x <= 0.1; x += 0.05) expect(Number.isFinite(h.field(x, y, 0.05))).toBe(true);
    expect(Number.isFinite(seat.k) && finite(seat.R) && finite(seat.t)).toBe(true);
    // no slit at the pit of the neck: going in from the front the clay stays clay
    const all = add(torso({ pit }).field, [[h.field, 0.004]]);
    for (const x of [-0.02, 0, 0.02]) for (let y = 0.34; y < 0.4; y += 0.01) { let z = 0.3; while (z > -0.2 && all(x, y, z) > 0) z -= 0.002; for (let k = 1; k < 12; k++) expect(all(x, y, z - k * 0.004), `${x} ${y.toFixed(2)} ${k}`).toBeLessThan(0.0015); }
  });
  it('lets no moustache of shadow stand over the lip: with `clear` the skin from the red to the fold never faces down', () => {
    const M = master(), pos = Float64Array.from(M.pos), at = (n, k) => pos[M.id[n] * 3 + k];
    for (const t of ['', '~']) for (const i of [2, 3, 4]) pos[M.id[`m4.${i}${t}`] * 3 + 2] += 3;
    const down = (i, t) => (at(`m4.${i}${t}`, 2) - at(`m3.${i}${t}`, 2)) / (at(`m4.${i}${t}`, 1) - at(`m3.${i}${t}`, 1));
    expect(down(3, '')).toBeGreaterThan(0.2); clearLip(M, pos, 1.7);
    for (const t of ['', '~']) for (const i of [2, 3, 4]) expect(down(i, t), `${i}${t}`).toBeLessThan(0.01);
  });
  it('knows where its eyes and lips are: boxes for the cast and the recipe', () => {
    const h = headClay(o, { R: turn(20, 5, 0), t: [0, 0.6, 0.03], k: 0.001 }), { regions: R, fine } = regions(o, h.to), eye = h.to(o.at('e1.4')), b = R.find((r) => r.name === 'left-eye').box;
    for (let i = 0; i < 3; i++) { expect(eye[i]).toBeGreaterThan(b[i]); expect(eye[i]).toBeLessThan(b[i + 3]); }
    expect(fine).toEqual(['left-eye', 'right-eye', 'lips']);
    const sum = (k) => R.reduce((s, r) => s + r.tris[k], 0);
    expect(sum('near')).toBeLessThan(27000); expect(sum('lite')).toBeLessThan(12500); expect(sum('mid')).toBeLessThan(3300);
    // many regions on the breast: in lite they and the hair give way until the body has its share, the face and the near level do not
    const wide = { near: 2400, lite: 800, mid: 100 }, full = regions(o, h.to, { hair: 2600, fringe: 2000, more: ['a', 'b', 'c', 'd'].map((name) => ({ name, box: [0, 0, 0, 0.1, 0.1, 0.1], tris: wide })) }).regions, of = (n) => full.find((r) => r.name === n).tris;
    expect(14000 - full.reduce((s, r) => s + r.tris.lite, 0)).toBeGreaterThan(3590); expect(of('a').lite).toBeLessThan(800); expect(of('a').lite).toBeGreaterThan(470); expect(of('a').near).toBe(2400); expect(of('left-eye').lite).toBe(950);
    // an ear that the person has not takes no triangles
    expect(regions({ ...o, p: { ...o.p, earLeft: null } }, h.to).regions.map((r) => r.name)).not.toContain('left-ear'); expect(R.map((r) => r.name)).toContain('left-ear');
    for (const c of closeBoxes(o, h.to)) { expect(c.rounds).toBeGreaterThan(0); for (let i = 0; i < 3; i++) expect(c.box[i + 3] - c.box[i]).toBeGreaterThan(0.004); }
  });
});

describe('the parts of a breast', { timeout: 40000 }, () => {
  const cam = photo({ eye: [0, 0.4, 2.9], yaw: 0, pitch: 3, roll: 0, focal: 3300, size: [900, 1200] }), T = torso({ pit: [0, 0.4, 0.02], male: 0.8 });
  it('a torso, cut by the outline of the photograph, by its side and in plan, scooped out behind', () => {
    expect(T.field(0, 0.25, 0)).toBeLessThan(0); expect(T.field(0, 0.25, 0.4)).toBeGreaterThan(0.1);
    const line = [[250, 420], [650, 420], [650, 900], [250, 900]], S = silhouette(cam, line, [0, 0.2, 0]), p = cam.project([0, 0.2, 0]);
    expect(p[0]).toBeGreaterThan(250); expect(S(0, 0.2, 0)).toBeLessThan(0); expect(S(0.4, 0.2, 0)).toBeGreaterThan(0);
    expect(planCut(0.3, 0.2)(0, 0, 0)).toBeLessThan(0); expect(planCut(0.3, 0.2)(0.31, 0, 0)).toBeGreaterThan(0); expect(sideCut()(0, 0.2, 0)).toBeLessThan(0); expect(before(-0.1)(0, 0, 0)).toBeLessThan(0); expect(before(-0.1)(0, 0, -0.2)).toBeGreaterThan(0);
    const h = hollow(T.field, { deep: 0.08, back: -0.13 }), n = (f) => { let c = 0; for (let x = -0.15; x <= 0.15; x += 0.01) for (let y = 0.05; y < 0.35; y += 0.02) for (let z = -0.15; z < 0; z += 0.01) if (f(x, y, z) < 0) c++; return c; };
    expect(n(h)).toBeLessThan(n(T.field));
  });
  it('a bowl opens upwards, a rear cut leaves the front alone, a border lies on the skin and no higher than it is thick', () => {
    const b = bowl({ a: 0.15, b: 0.1, up: 0.2 }); expect(b(0.16, 0.0, 0)).toBeGreaterThan(0); expect(b(0.16, 0.15, 0)).toBeLessThan(0); expect(b(0, 0, 0)).toBeLessThan(0);
    const r = planCut(0.3, 0.13, -0.06, 0, { rear: true }); expect(r(0, 0.2, 0.2)).toBeLessThan(0); expect(r(0, 0.2, -0.2)).toBeGreaterThan(0); expect(planCut(0.3, 0.13, -0.06)(0, 0.2, 0.2)).toBeGreaterThan(0);
    const wall = (x, y, z) => z; wall.b = [-1, -1, -1, 1, 1, 1]; for (const kind of ['key', 'rib', 'tongues', 'plain']) { const t = trim(wall, [[-0.1, 0, 0], [0, 0, 0], [0.1, 0.01, 0]], { kind }); expect(finite(t.b)).toBe(true); expect(t(0, 0.002, 0.02)).toBeGreaterThan(0.004); expect(Number.isFinite(t(0.03, 0.004, 0.001))).toBe(true); }
  });
  it('drilled cloth, hanging folds, a band, a knot and a cuirass are clay of a sane size, and the same twice', () => {
    const make = () => [swathe(T.field, cam, { rolls: [[[380, 600, 20, 0.4], [450, 650, 26, 0.5], [520, 640, 20, 0.4]]], pits: [[450, 650, 6, 14, 20, 0.8]] }), hang(T.field, { seed: 4 }), band(T.field, [[-0.1, 0.3, 0.13], [0, 0.2, 0.16], [0.1, 0.12, 0.15]], 0.012), knot({ at: [0, 0.25, 0.13] }), cuirass(T).field || cuirass(T), worked(T.field)];
    const a = make(), b = make();
    a.forEach((f, i) => { let inside = 0; for (let x = -0.2; x <= 0.2; x += 0.025) for (let y = 0.05; y <= 0.4; y += 0.025) for (let z = -0.15; z <= 0.2; z += 0.025) { const v = f(x, y, z); expect(Number.isFinite(v)).toBe(true); expect(v).toBe(b[i](x, y, z)); if (v < 0) inside++; } expect(f(0, 3, 0), `part ${i}`).toBeGreaterThan(0); if (i !== 2) expect(inside, `part ${i}`).toBeGreaterThan(0); });
    // the folds are on the back, not on the front
    expect(a[1](0, 0.25, 0.14)).toBe(T.field(0, 0.25, 0.14));
    expect(limb([[0, 0, 0, 0.02], [0, 0.1, 0, 0.02]])(0, 0.05, 0)).toBeLessThan(0);
  });
  it('the folds have no seam in the middle of the back; armour keeps the chest in it; the front cut frees a side the photograph does not show', () => {
    const h = hang(T.field, { seed: 4, back: -0.16 }); for (let y = 0.1; y < 0.4; y += 0.02) for (const z of [-0.1, -0.13, -0.15]) expect(Math.abs(h(0.0004, y, z) - h(-0.0004, y, z))).toBeLessThan(0.0015);
    const c = cuirass(T); for (let x = -0.2; x <= 0.2; x += 0.04) for (let y = 0.05; y <= 0.4; y += 0.04) for (let z = -0.12; z <= 0.12; z += 0.04) if (T.field(x, y, z) < -0.002) expect(c(x, y, z)).toBeLessThan(0);
    const f = frontCut([[0.1, 0], [0.2, 0.15], [0.25, 0.3], [0.12, 0.45], [0.12, 0.8]], [[0.1, 0], [0.12, 0.2], [0.12, 0.8]]);
    expect(f(0.18, 0.25, 0.1)).toBeLessThan(0); expect(f(-0.18, 0.25, -0.1)).toBeGreaterThan(0); expect(f(0.2, 0.02, 0)).toBeGreaterThan(0);
  });
});

describe('mortar and hats', { timeout: 40000 }, () => {
  it('mortar closes a slit and leaves what is wider and what stands free as it is', () => {
    // two walls 3 mm apart on the left, 30 mm on the right
    const f = (x, y, z) => { const g = x < 0 ? 0.0015 : 0.015; return Math.max(g - Math.abs(z), Math.abs(z) - 0.03, Math.abs(y) - 0.03, Math.abs(x) - 0.04); }; f.b = [-0.04, -0.03, -0.03, 0.04, 0.03, 0.03]; f.slack = 0.002;
    const [m] = mortar(f, [[-0.05, -0.04, -0.04, 0.05, 0.04, 0.04]]);
    expect(f(-0.02, 0, 0)).toBeGreaterThan(0); expect(m(-0.02, 0, 0)).toBeLessThan(0);
    expect(m(0.02, 0, 0)).toBeGreaterThan(0); expect(m(0, 0, 0.036)).toBeGreaterThan(0); expect(m(0.3, 0, 0)).toBeGreaterThan(0.2);
  });
  it('a hat is one closed skin over the head, and ends at its edge', () => {
    const o = person(someone(), { level: 1 }); o.G = globe(o.skin, [0, 0.02, -0.012]);
    const m = hat(o, { edge: [[-180, 0], [-90, 20], [0, 40], [90, 20], [180, 0]], puff: [[-180, [0, 6], [60, 20]], [0, [40, 6], [70, 24]], [180, [0, 6], [60, 20]]] });
    expect(finite(m.pos) && finite(m.nrm)).toBe(true); expect(open(m.idx)).toBe(0);
    let top = -1e9, low = 1e9; for (let i = 1; i < m.pos.length; i += 3) { top = Math.max(top, m.pos[i]); low = Math.min(low, m.pos[i]); }
    let skull = -1e9; for (let i = 1; i < o.skin.pos.length; i += 3) skull = Math.max(skull, o.skin.pos[i]); expect(top).toBeGreaterThan(skull + 8); expect(low).toBeGreaterThan(-90);
  });
  it('a leaf that winds round the head has no stairs', () => {
    const pts = Array.from({ length: 5 }, (_, i) => [90 * Math.sin(i * 0.45), 20 * i, 90 * Math.cos(i * 0.45)]), f = hair.leaf(pts, (p) => V.norm(V.sub(p, [0, 20, 0])), 20, { bent: true, thick: 6 });
    const on = (t, side) => [0.1 * Math.sin(1.8 * t), (80 * t + side) / 1000, 0.1 * Math.cos(1.8 * t)]; let worst = 0;
    for (const side of [-12, 12]) for (let i = 0; i < 4000; i++) { const a = on(0.1 + 0.8 * i / 4000, side), b = on(0.1 + 0.8 * (i + 1) / 4000, side); worst = Math.max(worst, Math.abs(f(...a) - f(...b)) / V.dist(a, b)); }
    expect(worst).toBeLessThan(1.2);
  });
});

describe('the socle of the museum', { timeout: 40000 }, () => {
  it('is as high and as wide as told, waisted, closed, looking outwards', () => {
    for (const o of [{}, { h: 0.25, w: 0.262, plinth: 0.22, cap: 0.72, waist: 0.53 }]) for (const fine of [0, 1, 2, 5]) {
      const S = { ...SOCLE, ...o }, { pos, nrm, idx } = socleMesh(S, fine); let lo = 1, hi = -1, w = 0;
      for (let i = 0; i < pos.length; i += 3) { lo = Math.min(lo, pos[i + 1]); hi = Math.max(hi, pos[i + 1]); w = Math.max(w, pos[i]); }
      expect(lo).toBeCloseTo(-S.h, 5); expect(hi).toBeCloseTo(0, 5); expect(w).toBeCloseTo(S.w / 2, 5); expect(finite(pos) && finite(nrm)).toBe(true); expect(idx.length / 3).toBeLessThan(260);
      for (let i = 0; i < idx.length; i += 3) { const [a, b, c] = [0, 1, 2].map((k) => [0, 1, 2].map((j) => pos[idx[i + k] * 3 + j])), n = V.cross(V.sub(b, a), V.sub(c, a)); if (Math.hypot(...n) < 1e-10) continue; const m = [0, 1, 2].map((j) => nrm[idx[i] * 3 + j]); expect(V.dot(n, m)).toBeGreaterThan(-1e-9); }
    }
  });
});
