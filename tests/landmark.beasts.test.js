/**
 * The carved beasts of the landmark kit (src/world/landmark/kit/beast/): the big cat in its poses and detail
 * steps, the sphinx, the winged lion, the eagle, their key points, their budgets per level, the old call
 * signatures of kit/sculpture.js and ext/south-west/beasts.js, and the models built on them.
 */
import { describe, it, expect, vi } from 'vitest';
import { createKit } from '../src/world/landmark/kit/index.js';
import * as beast from '../src/world/landmark/kit/beast/api.js';
import { CROWN } from '../src/world/landmark/kit/beast/api.js';
import * as southWest from '../src/world/landmark/ext/south-west/beasts.js';
import { buildLandmark } from '../src/world/landmark/build.js';
import { readFileSync, readdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { gunzipSync } from 'node:zlib';
import { openSculpt } from '../src/world/landmark/sculptFormat.js';
import { setReplaced, stripTile } from '../src/world/landmark/replace.js';
import { KEYS } from '../src/cities/spb/landmarks/beasts/keys.js';
import { mix } from '../src/world/landmark/kit/beast/mesh.js';
import { reliefBand, xumizuo } from '../src/world/landmark/kit/beast/plinth.js';
import { Clay } from '../scripts/beasts/clay.js';
import { RECIPES } from '../scripts/beasts/recipes.js';
import { createProjection } from '../src/core/geo.js';

const CITY = JSON.parse(readFileSync(new URL('../cities/spb/city.json', import.meta.url), 'utf8'));

// a lion at the high step is 27 000 triangles and a model holds four: seconds on a machine shared with other builds
vi.setConfig({ testTimeout: 120000 });

const k = createKit();
const CONST = { origin: { lat: 59.93903, lon: 30.31577 }, curbHeight: 0.15, waterLevel: -2.6 };
const POSES = ['stand', 'sit', 'lie'];
const DETAILS = ['low', 'medium', 'high'];

function geo(lod = 'near') {
  const g = k.geo({ lod, quality: 1 });
  g.mat(k.M.trim);
  return g;
}

/** Triangles, faces that disagree with their vertex normals, bad numbers, normals off unit length, bounds. */
function inspect(g) {
  const pos = g.pos, nrm = g.nrm, idx = g.idx;
  let bad = 0, nan = 0, unit = 0;
  const lo = [Infinity, Infinity, Infinity], hi = [-Infinity, -Infinity, -Infinity];
  for (let i = 0; i < g.nv; i++) {
    for (let a = 0; a < 3; a++) {
      const v = pos[i * 3 + a];
      if (!Number.isFinite(v) || !Number.isFinite(nrm[i * 3 + a])) nan++;
      if (v < lo[a]) lo[a] = v;
      if (v > hi[a]) hi[a] = v;
    }
    if (Math.abs(Math.hypot(nrm[i * 3], nrm[i * 3 + 1], nrm[i * 3 + 2]) - 1) > 1e-3) unit++;
  }
  for (let t = 0; t < g.ni; t += 3) {
    const a = idx[t], b = idx[t + 1], c = idx[t + 2];
    const ux = pos[b * 3] - pos[a * 3], uy = pos[b * 3 + 1] - pos[a * 3 + 1], uz = pos[b * 3 + 2] - pos[a * 3 + 2];
    const vx = pos[c * 3] - pos[a * 3], vy = pos[c * 3 + 1] - pos[a * 3 + 1], vz = pos[c * 3 + 2] - pos[a * 3 + 2];
    const nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx;
    if (Math.hypot(nx, ny, nz) < 1e-12) continue;
    const sx = nrm[a * 3] + nrm[b * 3] + nrm[c * 3], sy = nrm[a * 3 + 1] + nrm[b * 3 + 1] + nrm[c * 3 + 1], sz = nrm[a * 3 + 2] + nrm[b * 3 + 2] + nrm[c * 3 + 2];
    if (nx * sx + ny * sy + nz * sz <= 0) bad++;
  }
  return { tris: g.ni / 3, bad, nan, unit, lo, hi };
}

function run(fn, o, lod = 'near') {
  const g = geo(lod);
  const out = fn(g, o);
  return { g, out, ...inspect(g) };
}

const finite3 = (p) => Array.isArray(p) && p.length === 3 && p.every(Number.isFinite);

describe('beast kit: the big cat', () => {
  it('builds every pose at every detail step with sound numbers', () => {
    for (const pose of POSES) {
      let last = 0;
      for (const detail of DETAILS) {
        const r = run(beast.lion, { total: 2, pose, detail, open: 14 });
        const name = `${pose} ${detail}`;
        expect(r.nan, `${name}: numbers`).toBe(0);
        expect(r.unit, `${name}: unit normals`).toBe(0);
        // no face may be turned against its normals: not at the back of a knee, not where the locks of the mane
        // cross under the throat (a handful of specks in the nostrils and the corners of the eyes are let through)
        expect(r.bad / r.tris, `${name}: faces turned inwards`).toBeLessThan(0.002);
        expect(r.tris, `${name}: more carving at a higher step`).toBeGreaterThan(last * 2);
        last = r.tris;
      }
    }
  });

  it('keeps the budget of each step', () => {
    for (const pose of POSES) {
      expect(run(beast.lion, { h: 1.2, pose, detail: 'low' }).tris).toBeLessThan(2600);
      expect(run(beast.lion, { h: 1.2, pose, detail: 'medium' }).tris).toBeLessThan(8500);
      expect(run(beast.lion, { h: 1.2, pose, detail: 'high', open: 16 }).tris).toBeLessThan(31000);
      // the mid level of a beast is a fraction of its carving, the far level a few boxes
      const near = run(beast.lion, { h: 1.2, pose, detail: 'high' }).tris;
      expect(run(beast.lion, { h: 1.2, pose, detail: 'high' }, 'mid').tris).toBeLessThan(near * 0.2);
      expect(run(beast.lion, { h: 1.2, pose, detail: 'medium' }, 'mid').tris).toBeLessThan(1400);
      expect(run(beast.lion, { h: 1.2, pose, detail: 'high' }, 'far').tris).toBeLessThan(100);
    }
  });

  it('is as high as asked: `h` at the withers of the standing beast, `total` at the crown of the head', () => {
    for (const pose of POSES) {
      const r = run(beast.lion, { total: 2, pose, detail: 'medium', mane: false });
      expect(r.out.crown[1], pose).toBeGreaterThan(1.9);
      expect(r.out.crown[1], pose).toBeLessThan(2.15);
      expect(r.out.u, pose).toBeCloseTo(2 / CROWN[pose], 5);
      // it stands on the ground of its frame and faces +z
      expect(r.lo[1], pose).toBeGreaterThan(-0.08);
      expect(r.lo[1], pose).toBeLessThan(0.03);
      expect(r.out.nose[2], pose).toBeGreaterThan(r.out.head[2]);
    }
    const st = run(beast.lion, { h: 1.2, pose: 'stand', detail: 'low' });
    expect(st.out.u).toBe(1.2);
    expect(st.out.withers[1]).toBeGreaterThan(1.05);
    expect(st.out.withers[1]).toBeLessThan(1.3);
  });

  it('returns the key points a model hangs things on', () => {
    for (const pose of POSES) {
      const r = run(beast.lion, { total: 2, pose, detail: 'high', open: 16 });
      for (const key of ['head', 'crown', 'mouth', 'nose', 'chin', 'withers', 'back', 'chest']) expect(finite3(r.out[key]), `${pose}.${key}`).toBe(true);
      // the mouth (a chain, a cable) is on the muzzle: in front of the head, under the nose, inside the bounds
      expect(r.out.mouth[2]).toBeGreaterThan(r.out.head[2]);
      expect(r.out.mouth[1]).toBeLessThan(r.out.nose[1]);
      expect(r.out.mouth[2]).toBeLessThanOrEqual(r.hi[2] + 1e-6);
      // the crown of the head (a lamp bracket) is its top
      expect(r.out.crown[1]).toBeGreaterThan(r.out.head[1]);
    }
  });

  it('turns and lowers the head, and keeps the key points with it', () => {
    const a = run(beast.lion, { total: 2, pose: 'sit', detail: 'medium' }).out;
    const b = run(beast.lion, { total: 2, pose: 'sit', detail: 'medium', turn: 30 }).out;
    expect(Math.abs(a.mouth[0])).toBeLessThan(1e-6);
    expect(b.mouth[0]).toBeGreaterThan(0.1);
    const c = run(beast.lion, { total: 2, pose: 'sit', detail: 'medium', bow: 20 }).out;
    expect(c.nose[1]).toBeLessThan(a.nose[1] - 0.03);
  });

  it('puts a forepaw on a ball on either side, and leaves the ball out when another thing lies under the paw', () => {
    for (const pose of ['stand', 'sit']) {
      const right = run(beast.lion, { h: 1, pose, ball: true, detail: 'medium' });
      const left = run(beast.lion, { h: 1, pose, ball: -1, detail: 'medium' });
      expect(right.out.ball.c[0], pose).toBeGreaterThan(0.1);
      expect(left.out.ball.c[0], pose).toBeLessThan(-0.1);
      expect(left.out.ball.c[0]).toBeCloseTo(-right.out.ball.c[0], 6);
      expect(run(beast.lion, { h: 1, pose, ball: 'L', detail: 'medium' }).out.ball.c[0]).toBe(left.out.ball.c[0]);
      // the ball lies on the ground and the paw on its top
      expect(right.out.ball.c[1]).toBeCloseTo(right.out.ball.r, 6);
      const bare = run(beast.lion, { h: 1, pose, ball: true, orb: false, detail: 'medium' });
      expect(bare.tris).toBeLessThan(right.tris);
      expect(bare.out.ball.c).toEqual(right.out.ball.c);
    }
    expect(run(beast.lion, { h: 1, pose: 'stand', detail: 'low' }).out.ball).toBeNull();
  });

  it('carves the manes and faces of the periods', () => {
    const count = (o) => run(beast.lion, { total: 2, pose: 'sit', detail: 'high', ...o });
    const full = count({ mane: true }), none = count({ mane: false }), fringe = count({ mane: 'fringe' }), curls = count({ mane: 'curls' }), short = count({ mane: 'short' });
    expect(none.tris).toBeLessThan(fringe.tris);
    expect(fringe.tris).toBeLessThan(full.tris);
    expect(short.tris).toBeLessThan(full.tris);
    for (const r of [full, none, fringe, curls, short]) {
      expect(r.nan).toBe(0);
      expect(r.unit).toBe(0);
    }
    // the mane stands over the crown of the head
    expect(full.hi[1]).toBeGreaterThan(none.hi[1] + 0.02);
    for (const face of ['classical', 'lioness', 'archaic']) {
      const r = count({ face, mane: false });
      expect(r.nan, face).toBe(0);
      expect(r.unit, face).toBe(0);
    }
    // an open mouth shows teeth: more triangles than a closed one
    expect(count({ open: 20 }).tris).toBeGreaterThan(count({ open: 0 }).tris);
  });

  it('builds the same beast twice, and another with another seed', () => {
    const a = run(beast.lion, { total: 2, pose: 'sit', detail: 'high', seed: 3 }).g;
    const b = run(beast.lion, { total: 2, pose: 'sit', detail: 'high', seed: 3 }).g;
    const c = run(beast.lion, { total: 2, pose: 'sit', detail: 'high', seed: 4 }).g;
    expect(a.nv).toBe(b.nv);
    let same = true, other = a.nv !== c.nv;
    for (let i = 0; i < a.nv * 3; i++) {
      if (a.pos[i] !== b.pos[i]) same = false;
      if (!other && a.pos[i] !== c.pos[i]) other = true;
    }
    expect(same).toBe(true);
    expect(other).toBe(true);
  });
});

describe('beast kit: sphinx, winged lion, eagle', () => {
  it('lays a sphinx of the length asked, the pharaoh crowned and the Empire one veiled', () => {
    const e = run(beast.sphinx, { l: 5, crown: true, beard: 'broken', detail: 'high' });
    expect(e.nan).toBe(0);
    expect(e.unit).toBe(0);
    expect(e.bad / e.tris).toBeLessThan(0.004);
    for (const lod of ['near', 'mid']) {
      const m = run(beast.sphinx, { l: 5, crown: true, beard: 'broken' }, lod);
      expect(m.bad / m.tris, `sphinx ${lod}`).toBeLessThan(0.002);
    }
    expect(e.hi[2] - e.lo[2]).toBeGreaterThan(5 * 0.95);
    expect(e.hi[2] - e.lo[2]).toBeLessThan(5 * 1.15);
    for (const key of ['head', 'top', 'crown', 'chest']) expect(finite3(e.out[key]), key).toBe(true);
    expect(e.out.crown[1]).toBeGreaterThan(e.out.top[1]);
    // the top of the double crown is the top of the sphinx
    expect(e.out.crown[1]).toBeCloseTo(e.hi[1], 1);
    const bare = run(beast.sphinx, { l: 5, detail: 'high' });
    expect(bare.hi[1]).toBeLessThan(e.hi[1] - 0.5);
    const emp = run(beast.sphinx, { l: 3, style: 'empire', dress: k.M.gold, detail: 'high' });
    expect(emp.nan).toBe(0);
    expect(emp.unit).toBe(0);
    expect(emp.hi[2] - emp.lo[2]).toBeGreaterThan(3 * 0.95);
    // a narrow body: under half as wide as long, both kinds
    expect(e.hi[0] - e.lo[0]).toBeLessThan(0.4 * 5);
    expect(emp.hi[0] - emp.lo[0]).toBeLessThan(0.45 * 3);
    expect(run(beast.sphinx, { l: 5, crown: true, detail: 'high' }, 'mid').tris).toBeLessThan(e.tris * 0.2);
    expect(run(beast.sphinx, { l: 5, crown: true }, 'far').tris).toBeLessThan(120);
  });

  it('seats a winged lion with the wings above its head and returns their tips', () => {
    const r = run(beast.griffin, { total: 2.4, wingMat: k.M.gold, detail: 'high' });
    expect(r.nan).toBe(0);
    expect(r.unit).toBe(0);
    expect(r.bad / r.tris).toBeLessThan(0.002);
    expect(r.out.wingTips).toHaveLength(2);
    for (const t of r.out.wingTips) {
      expect(finite3(t)).toBe(true);
      expect(t[1]).toBeGreaterThan(r.out.crown[1] - 0.2);
    }
    expect(r.out.wingTips[0][0]).toBeCloseTo(-r.out.wingTips[1][0], 6);
    // the wings rise over the head: the tips of the feathers are the top of the group
    expect(r.hi[1]).toBeGreaterThan(r.out.crown[1] + 0.3);
    expect(finite3(r.out.mouth)).toBe(true);
    expect(run(beast.griffin, { total: 2.4, detail: 'high' }, 'mid').tris).toBeLessThan(r.tris * 0.2);
    expect(run(beast.griffin, { total: 2.4 }, 'far').tris).toBeLessThan(120);
    // sized by the crown of the head
    expect(r.out.crown[1]).toBeGreaterThan(2.3);
    expect(r.out.crown[1]).toBeLessThan(2.5);
  });

  it('builds the eagle with one, two and three heads at every step', () => {
    for (const heads of [1, 2, 3]) {
      let last = 0;
      for (const detail of ['tiny', 'low', 'medium', 'high']) {
        const r = run(beast.eagle, { h: 1.5, heads, crown: heads > 1, detail });
        const name = `${heads} heads ${detail}`;
        expect(r.nan, name).toBe(0);
        expect(r.unit, name).toBe(0);
        expect(r.bad / r.tris, name).toBeLessThan(0.002);
        expect(r.tris, name).toBeGreaterThan(last);
        last = r.tris;
        // talons on the ground, the wings as wide as it says
        expect(r.lo[1], name).toBeGreaterThan(-0.05);
        expect(r.hi[0] - r.lo[0], name).toBeGreaterThan(r.out.span * 0.85);
        expect(r.hi[0] - r.lo[0], name).toBeLessThan(r.out.span * 1.25);
        expect(r.out.top[1], name).toBeGreaterThan(1.45);
        expect(r.hi[1], name).toBeLessThan(r.out.top[1] + 0.12);
      }
    }
  });

  it('keeps the small eagles of a fence cheap and whole', () => {
    // 136 of these stand on the railing of the Alexander Column
    const r = run(beast.eagle, { h: 0.26, heads: 2, crown: true });
    expect(r.tris).toBeLessThan(260);
    expect(r.nan).toBe(0);
    expect(r.unit).toBe(0);
    expect(run(beast.eagle, { h: 0.55, heads: 3, crown: true }).tris).toBeLessThan(1500);
    // (a big one is close or huge: broad feathers in three or four rows, scales on the breast)
    expect(run(beast.eagle, { h: 2.3, heads: 1 }).tris).toBeLessThan(4000);
    expect(run(beast.eagle, { h: 2.3, heads: 2, crown: true, detail: 'high' }).tris).toBeLessThan(7600);
    expect(run(beast.eagle, { h: 2.3, heads: 2, crown: true, detail: 'high' }, 'far').tris).toBeLessThan(40);
  });

  it('stands the eagle on a globe or a wreath, flattens it to a relief, folds the wings away', () => {
    const plain = run(beast.eagle, { h: 1, heads: 1, detail: 'medium' });
    const globe = run(beast.eagle, { h: 1, heads: 1, on: 'globe', detail: 'medium' });
    expect(globe.out.top[1]).toBeCloseTo(plain.out.top[1] + 0.5, 6);
    expect(globe.lo[1]).toBeGreaterThan(-0.01);
    const wreath = run(beast.eagle, { h: 1, heads: 2, crown: true, on: 'wreath', detail: 'medium' });
    expect(wreath.nan).toBe(0);
    expect(wreath.unit).toBe(0);
    const round = run(beast.eagle, { h: 1, heads: 2, detail: 'medium' });
    const flat = run(beast.eagle, { h: 1, heads: 2, relief: 0.35, detail: 'medium' });
    expect(flat.hi[2] - flat.lo[2]).toBeLessThan((round.hi[2] - round.lo[2]) * 0.4);
    expect(flat.unit).toBe(0);
    const closed = run(beast.eagle, { h: 1, heads: 1, spread: 0, detail: 'medium' });
    expect(closed.hi[0] - closed.lo[0]).toBeLessThan(0.5);
    expect(closed.out.tips).toHaveLength(0);
    expect(plain.out.tips).toHaveLength(2);
  });
});

describe('beast kit: the old calls', () => {
  it('kit/sculpture.js delegates lion, sphinx, griffin and eagle with their options', () => {
    const pairs = [
      ['lion', { h: 1.15, pose: 'stand', ball: true }],
      ['lion', { h: 1.2, pose: 'lie' }],
      ['sphinx', { crown: true }],
      ['griffin', {}],
      ['eagle', { h: 2.3, heads: 1, spread: 0.9 }],
      ['eagle', { h: 0.26, heads: 2, crown: true }],
    ];
    for (const [name, o] of pairs) {
      const a = geo(), b = geo();
      const ra = a[name](o);
      const rb = beast[name](b, o);
      expect(a.tris, name).toBe(b.tris);
      expect(a.tris, name).toBeGreaterThan(100);
      expect(Object.keys(ra).sort(), name).toEqual(Object.keys(rb).sort());
    }
  });

  it('ext/south-west/beasts.js keeps seatedLion, wing, sphinx and body', () => {
    for (const name of ['seatedLion', 'wing', 'sphinx', 'body']) expect(typeof southWest[name], name).toBe('function');
    const lion = run(southWest.seatedLion, { h: 2.1, turn: 20, tail: 1, open: true });
    expect(lion.nan).toBe(0);
    expect(lion.unit).toBe(0);
    // `h` of the seated lion is its height to the crown of the head
    expect(lion.out.crown[1]).toBeGreaterThan(2.0);
    expect(lion.out.crown[1]).toBeLessThan(2.3);
    expect(finite3(lion.out.mouth)).toBe(true);
    expect(lion.out.mouth[0]).toBeGreaterThan(0.05);
    const winged = run(southWest.seatedLion, { h: 2.4, wingMat: k.M.gold });
    expect(winged.out.wingTips).toHaveLength(2);
    expect(winged.hi[1]).toBeGreaterThan(lion.hi[1]);
    const w = run(southWest.wing, { side: 1, root: [0.2, 1.4, -0.1], len: 1.3 });
    expect(w.tris).toBeGreaterThan(50);
    expect(w.nan).toBe(0);
    expect(w.unit).toBe(0);
    const s = run(southWest.sphinx, { l: 2.8 });
    expect(s.tris).toBeGreaterThan(500);
    expect(s.nan).toBe(0);
    const b = run(southWest.body, [{ p: [0, 0.5, -1], w: 0.2, h: 0.2 }, { p: [0, 0.6, 0], w: 0.3, h: 0.3 }, { p: [0, 0.7, 1], w: 0.15, h: 0.15 }]);
    expect(b.tris).toBeGreaterThan(40);
    expect(b.nan).toBe(0);
    expect(b.unit).toBe(0);
  });
});

describe('the carved beasts (scripts/beasts/, baked by scripts/pack-beasts.mjs)', () => {
  const DIR = fileURLToPath(new URL('../src/cities/spb/landmarks/beasts/', import.meta.url));
  const recipes = readdirSync(DIR).filter((f) => f.endsWith('.sculpt.json')).map((f) => JSON.parse(readFileSync(DIR + f, 'utf8')));
  const open = async (name, level) => {
    if (level === 'far') return openSculpt(new Uint8Array(Buffer.from((await import(`${DIR}${name}.far.js`)).default, 'base64')));
    return openSculpt(new Uint8Array(readFileSync(`${DIR}${name}.${level}.vws`)));
  };

  it('has every level of every beast, within its budget, whole and with sound normals', async () => {
    expect(recipes.length).toBeGreaterThanOrEqual(11);
    for (const r of recipes) {
      const tris = {};
      for (const level of ['near', 'lite', 'mid', 'far']) {
        const m = await open(r.name, level);
        tris[level] = m.triangles;
        // a thinned level keeps the height (the far one within a paw's breadth)
        expect(Math.abs(m.bounds[4] - r.height), `${r.name} ${level}: height`).toBeLessThan(level === 'far' ? 0.08 : 0.03);
        let bad = 0;
        for (let i = 0; i < m.count; i++) if (!(Math.abs(Math.hypot(m.nrm[i * 3], m.nrm[i * 3 + 1], m.nrm[i * 3 + 2]) - 1) < 0.02)) bad++;
        for (const v of m.pos) if (!Number.isFinite(v)) bad++;
        for (const v of m.idx) if (!(v < m.count)) bad++;
        expect(bad, `${r.name} ${level}: numbers`).toBe(0);
        expect(m.triangles, `${r.name} ${level}: budget`).toBeLessThanOrEqual(r.levels[level] * 1.02 + 4);
      }
      expect(tris.near).toBeLessThanOrEqual(92000);
      expect(tris.lite).toBeLessThan(tris.near * 0.5);
      expect(tris.mid).toBeLessThan(tris.near * 0.2);
      expect(tris.far).toBeLessThanOrEqual(450);
    }
  });

  it('the mid and far levels are the silhouette of the beast, not a tent over it', async () => {
    // the reach in x and z of the section at the height `y`
    const cut = (m, y) => {
      const b = [Infinity, -Infinity, Infinity, -Infinity];
      for (let t = 0; t < m.idx.length; t += 3) {
        for (let k = 0; k < 3; k++) {
          const p = m.idx[t + k] * 3, q = m.idx[t + ((k + 1) % 3)] * 3, yp = m.pos[p + 1], yq = m.pos[q + 1];
          if (yp < y === yq < y) continue;
          const f = (y - yp) / (yq - yp), x = mix(m.pos[p], m.pos[q], f), z = mix(m.pos[p + 2], m.pos[q + 2], f);
          b[0] = Math.min(b[0], x);
          b[1] = Math.max(b[1], x);
          b[2] = Math.min(b[2], z);
          b[3] = Math.max(b[3], z);
        }
      }
      return b;
    };
    for (const name in KEYS) {
      const near = await open(name, 'near'), h = near.bounds[4];
      for (const [level, most] of [['mid', 0.12], ['far', 0.15]]) {
        const m = await open(name, level);
        for (const q of [0.1, 0.3, 0.5]) {
          const a = cut(near, q * h), b = cut(m, q * h);
          for (let i = 0; i < 4; i++) expect(Math.abs(a[i] - b[i]) / h, `${name}.${level} at ${q} of its height`).toBeLessThan(most);
        }
      }
    }
  });

  it('there is no file without a recipe', () => {
    const names = recipes.map((r) => r.name);
    for (const f of readdirSync(DIR)) if (!['keys.js', 'plinths.js', 'lionFence.js'].includes(f)) expect(names, f).toContain(f.split('.')[0]);
    // the key points are of the beasts themselves, not of their gilded parts
    for (const n of names) if (!/-gold(-|$)/.test(n)) expect(Object.keys(KEYS)).toContain(n);
  });

  it('the key points lie on the beast: a chain starts in the mouth, a lamp stands on the crown', async () => {
    for (const name in KEYS) {
      const m = await open(name, 'near'), key = KEYS[name];
      const gap = (p) => {
        let d = Infinity;
        for (let i = 0; i < m.count; i++) d = Math.min(d, Math.hypot(m.pos[i * 3] - p[0], m.pos[i * 3 + 1] - p[1], m.pos[i * 3 + 2] - p[2]));
        return d;
      };
      for (const q of ['mouth', 'nose', 'chin', 'brow']) expect(gap(key[q]), `${name}: ${q}`).toBeLessThan(0.16 * key.u);
      expect(key.crown[1], `${name}: crown`).toBeGreaterThan(key.brow[1]);
      expect(key.nose[1]).toBeGreaterThan(key.mouth[1]);
      expect(key.mouth[1]).toBeGreaterThan(key.chin[1]);
    }
  });

  it('a model without its file shows the beast of the kit', async () => {
    for (const [id, files] of [['lion-bridge', 1], ['bank-bridge', 2], ['egyptian-bridge', 2], ['sphinxes', 2], ['shi-tsza', 2], ['palace-pier-lions', 1], ['lobanov-lions', 1], ['mikhailovsky-lions', 2], ['yelagin-lions', 2], ['yelagin-spit-lions', 1], ['malaya-nevka-sphinxes', 2], ['bezborodko-pier', 1], ['stroganov-sphinxes', 1], ['bezborodko-lions', 1], ['bezborodko-lions-east', 1], ['laval-lions', 1]]) {
      for (const lod of ['near', 'mid']) {
        const args = { city: 'spb', id, lod, constants: CONST, collision: false };
        const whole = await buildLandmark(args);
        expect(whole.missing, `${id} ${lod}`).toEqual([]);
        const bare = await buildLandmark({ ...args, read: () => Promise.reject(new Error('offline')) });
        expect(bare.missing, `${id} ${lod}`).toHaveLength(files);
        // as high as the carved one, and not an empty pedestal
        expect(Math.abs(bare.bounds[4] - whole.bounds[4]), `${id} ${lod}: height`).toBeLessThan(0.35);
        expect(bare.tris, `${id} ${lod}`).toBeGreaterThan(lod === 'near' ? 12000 : 1000);
        expect(bare.tris).toBeLessThan(lod === 'near' ? 300000 : 40000);
      }
    }
  });
});

describe('the clay of the carved beasts', () => {
  it('leaves out of a brick nothing that still melts into the skin there', () => {
    // the trunk has no blend of its own; the legs melt into it with theirs, further than the trunk alone would reach
    const C = new Clay();
    RECIPES['egyptian-bridge'].press(C);
    const h = 0.004, B = 6, hd = 0.866 * B * h;
    const all = C.near([0, 1, 0], 1e3), b = C.bounds();
    let s = 11, seen = 0, off = 0;
    const rnd = () => (s = (s * 16807) % 2147483647) / 2147483647;
    for (let i = 0; i < 200000 && seen < 700; i++) {
      const c = [0, 1, 2].map((q) => b.lo[q] + rnd() * (b.hi[q] - b.lo[q]));
      const near = C.near(c, hd + 2.2 * h);
      if (!near.length || Math.abs(C.dist(near, ...c)) > hd) continue;
      const act = C.tighten(near, c, hd + 2.2 * h);
      const p = c.map((v) => v + (rnd() - 0.5) * B * h), d = C.dist(all, ...p);
      if (Math.abs(d) > 1.5 * h) continue;
      seen++;
      off = Math.max(off, Math.abs(C.dist(act, ...p) - d));
    }
    expect(seen).toBe(700);
    expect(off).toBeLessThan(0.5 * h);
  });
});

describe('beast kit: plinths', () => {
  it('the waisted plinth and the relief band are whole, face outwards and stand on the ground', () => {
    const a = run((g, o) => xumizuo(g, o), { w: 1.6, d: 2.2, h: 1.1, slab: 0.4 });
    expect(a.nan).toBe(0);
    expect(a.unit).toBe(0);
    expect(a.lo[1]).toBeGreaterThan(-0.01);
    expect(Math.abs(a.hi[1] - 1.5)).toBeLessThan(0.02);
    expect(a.tris).toBeGreaterThan(1000);
    expect(typeof reliefBand).toBe('function');
    expect(run((g, o) => xumizuo(g, o), { w: 1.6, d: 2.2, h: 1.1, slab: 0.4 }, 'mid').tris).toBeLessThan(a.tris * 0.3);
  });
});

describe('beast models', () => {
  const IDS = ['lion-bridge', 'bank-bridge', 'egyptian-bridge', 'sphinxes', 'shi-tsza', 'palace-pier-lions', 'lobanov-lions', 'mikhailovsky-lions', 'yelagin-lions', 'yelagin-spit-lions', 'malaya-nevka-sphinxes', 'bezborodko-pier', 'stroganov-sphinxes', 'bezborodko-lions', 'bezborodko-lions-east', 'laval-lions'];

  it('keep the budgets of the three levels and hold no bad number', async () => {
    for (const id of IDS) {
      const tris = {};
      for (const lod of ['near', 'mid', 'far']) {
        const r = await buildLandmark({ city: 'spb', id, lod, constants: CONST, collision: false });
        tris[lod] = r.tris;
        expect(r.missing, `${id} ${lod}: files`).toEqual([]);
        const n = r.main.attributes.normal, p = r.main.attributes.position;
        let bad = 0;
        // the built normals are packed: none may be zero (a zero normal is a NaN in the shader)
        for (let i = 0; i < n.length; i += 3) if (!(Math.hypot(n[i], n[i + 1], n[i + 2]) > 0)) bad++;
        for (const v of p) if (!Number.isFinite(v)) bad++;
        expect(bad, `${id} ${lod}: numbers and normals`).toBe(0);
      }
      expect(tris.near, `${id} near`).toBeLessThan(300000);
      expect(tris.near, `${id} near: carved`).toBeGreaterThan(40000);
      expect(tris.mid, `${id} mid`).toBeLessThan(tris.near * 0.2);
      expect(tris.far, `${id} far`).toBeLessThan(2500);
    }
  });

  it('are lit at night from round each statue, not from round the middle of the model', async () => {
    // with `flood.axes` the shader reads the uv of plain marble, bronze, patina and gilding as the offset from the axis
    // of the statue: a part that was not given one would take its own uv (metres along a face) for it
    const LIT = [k.KIND.marble, k.KIND.bronze, k.KIND.patina, k.KIND.gold];
    for (const id of IDS) {
      const { meta } = await import(`../src/cities/spb/landmarks/${id}.js`);
      expect(meta.flood.axes, id).toBe(true);
      for (const lod of ['near', 'mid', 'far']) {
        const r = await buildLandmark({ city: 'spb', id, lod, constants: CONST, collision: false });
        const { uv, aMat, position } = r.main.attributes;
        const axes = new Set();
        let far = 0, lit = 0;
        for (let i = 0; i < aMat.length / 4; i++) {
          const carved = aMat[i * 4 + 2] >= 1 && [k.KIND.stone, k.KIND.polished].includes(aMat[i * 4]);
          if (!(LIT.includes(aMat[i * 4]) || carved) || aMat[i * 4 + 1] || !aMat[i * 4 + 3]) continue;
          lit++;
          if (Math.hypot(uv[i * 2], uv[i * 2 + 1]) > 3.4) far++;
          axes.add(`${Math.round((position[i * 3] - uv[i * 2]) * 10)},${Math.round((position[i * 3 + 2] - uv[i * 2 + 1]) * 10)}`);
        }
        expect(lit, `${id} ${lod}: lit sculpture`).toBeGreaterThan(20);
        expect(far, `${id} ${lod}: offsets longer than a statue`).toBe(0);
        expect(axes.size, `${id} ${lod}: axes`).toBeLessThan(33);
      }
    }
  });

  it('the new pairs stand where OpenStreetMap marks them', async () => {
    const pier = await import('../src/cities/spb/landmarks/palace-pier-lions.js');
    const lobanov = await import('../src/cities/spb/landmarks/lobanov-lions.js');
    // the node «Львы» of the pier, and the two nodes «Лев» of the house
    expect(Math.hypot(pier.meta.at.e - -384.36, pier.meta.at.n - 96.86)).toBeLessThan(3);
    expect(Math.hypot(lobanov.meta.at.e - -464.01, lobanov.meta.at.n - -410.965)).toBeLessThan(0.05);
    for (const m of [pier, lobanov]) {
      expect(m.meta.replaces).toEqual([]);
      expect(typeof m.collision).toBe('function');
      expect(m.meta.clear.length).toBeGreaterThanOrEqual(2);
    }
  });

  it('the pairs of the islands, the pier and the court stand on their OSM nodes, on something, and stop the walker', async () => {
    // planar nodes «Лев» / «Сфинкс» of each model, and how far its beasts may stand from them
    const NODES = {
      'yelagin-lions': [[[-2579.0, 4492.4], [-2579.4, 4480.0]], 0.5],
      'yelagin-spit-lions': [[[-4418.8, 4553.0], [-4426.1, 4580.8]], 0.4],
      'bezborodko-pier': [[[4680.44, 2147.51], [4688.95, 2144.04], [4672.57, 2138.68], [4689.0, 2131.68]], 1.3],
      'stroganov-sphinxes': [[[256.4, -362.7]], 2.4],
    };
    for (const id in NODES) {
      const { meta, collision } = await import(`../src/cities/spb/landmarks/${id}.js`);
      const a = (meta.facing * Math.PI) / 180, zdir = [Math.sin(a), Math.cos(a)], xdir = [-zdir[1], zdir[0]];
      const boxes = [];
      const c = new Proxy({}, { get: (_, fn) => (o) => { if (fn === 'box') boxes.push(o); return c; } });
      collision(c);
      const [nodes, most] = NODES[id];
      for (const [e, n] of nodes) {
        const de = e - meta.at.e, dn = n - meta.at.n, x = de * xdir[0] + dn * xdir[1], z = de * zdir[0] + dn * zdir[1];
        const near = boxes.filter((b) => b.y1 > 1.2 && Math.hypot(b.x - x, b.z - z) < most);
        expect(near.length, `${id}: a beast at its node ${e}, ${n}`).toBeGreaterThan(0);
        expect(meta.clear.some((q) => Math.hypot(q.x - x, q.z - z) < q.r), `${id}: the mapped statue is cleared`).toBe(true);
      }
    }
    // the terrace of Yelagin Palace and the grotto of the pier are mapped as houses of ten metres
    expect((await import('../src/cities/spb/landmarks/yelagin-lions.js')).meta.replaces).toEqual([173206736]);
    expect((await import('../src/cities/spb/landmarks/bezborodko-pier.js')).meta.replaces).toEqual([-7357196]);
  });

  it('the fence of the Bezborodko dacha has twenty-nine lions between the wings of the house, and one open gate', async () => {
    const west = await import('../src/cities/spb/landmarks/bezborodko-lions.js'), east = await import('../src/cities/spb/landmarks/bezborodko-lions-east.js');
    const { LIONS } = await import('../src/cities/spb/landmarks/beasts/lionFence.js');
    expect(LIONS).toHaveLength(29);
    // the ends of the mapped fence and its two gates, planar metres
    const from = [4661.78, 2202.71], to = [4738.62, 2168.7], gates = [[4667.57, 2200.43], [4702.11, 2185.29], [4733.32, 2171.31]];
    const L = Math.hypot(to[0] - from[0], to[1] - from[1]), way = [(to[0] - from[0]) / L, (to[1] - from[1]) / L];
    const spans = [], tall = [];
    for (const m of [west, east]) {
      const { meta } = m, a = (meta.facing * Math.PI) / 180, zdir = [Math.sin(a), Math.cos(a)], xdir = [-zdir[1], zdir[0]];
      const c = new Proxy({}, { get: (_, fn) => (o) => {
        if (fn === 'wall') return c; // the leaves of the open gate
        const e = meta.at.e + o.x * xdir[0] + o.z * zdir[0] - from[0], n = meta.at.n + o.x * xdir[1] + o.z * zdir[1] - from[1];
        const s = e * way[0] + n * way[1], off = Math.abs(e * way[1] - n * way[0]);
        expect(fn).toBe('box');
        expect(off, meta.id).toBeLessThan(1.6);
        if (o.y0 < 0.6 && o.y1 > 1.5) spans.push([s - o.w / 2, s + o.w / 2]);
        if (o.y1 - o.y0 > 1.2 && o.d > 0.9 && o.w < 0.6) tall.push(s);
        return c;
      } });
      m.collision(c);
      for (const [e, n] of [from, to, ...gates]) {
        const d = [e - meta.at.e, n - meta.at.n], x = d[0] * xdir[0] + d[1] * xdir[1], z = d[0] * zdir[0] + d[1] * zdir[1];
        expect(meta.clear.some((q) => q.barriers && Math.hypot(q.x - x, q.z - z) < q.r), `${meta.id}: the mapped fence is taken down`).toBe(true);
      }
    }
    expect(tall, 'lions').toHaveLength(29);
    tall.sort((p, q) => p - q);
    for (let i = 2; i < 28; i++) expect(Math.abs(tall[i] - tall[i - 1] - 2.56)).toBeLessThan(0.6);
    // no gap a walker could slip through, from wing to wing, but for the two iron gates (the eastern one is shut)
    spans.sort((p, q) => p[0] - q[0]);
    const gaps = [];
    let end = 0.1;
    for (const [s0, s1] of spans) {
      if (s0 - end > 0.3) gaps.push((s0 + end) / 2);
      end = Math.max(end, s1);
    }
    expect(end).toBeGreaterThan(L - 0.3);
    expect(gaps).toHaveLength(2);
    // OpenStreetMap has the middle gate at planar 4702.11, 2185.29
    expect(Math.abs(gaps[0] - ((4702.11 - from[0]) * way[0] + (2185.29 - from[1]) * way[1]))).toBeLessThan(0.5);
  });

  it('the lions of the Mikhailovsky Palace stand on the cheek walls of its stair', async () => {
    const lions = await import('../src/cities/spb/landmarks/mikhailovsky-lions.js');
    const palace = await import('../src/cities/spb/landmarks/russian-museum.js');
    const { lat, lon } = palace.meta.at, p = createProjection(CITY.origin.lat, CITY.origin.lon).project(lat, lon), a = (palace.meta.facing * Math.PI) / 180;
    const { x, y, z } = palace.STAIR_LIONS, zdir = [Math.sin(a), Math.cos(a)], xdir = [-zdir[1], zdir[0]];
    expect(lions.meta.facing).toBe(palace.meta.facing);
    expect(lions.meta.at.e).toBeCloseTo(p.e + x * xdir[0] + z * zdir[0], 1);
    expect(lions.meta.at.n).toBeCloseTo(p.n + x * xdir[1] + z * zdir[1], 1);
    // every pedestal rests on a cheek wall of the palace, inside its edges
    const boxesOf = (m) => {
      const out = [], c = new Proxy({}, { get: (_, fn) => (o) => { if (fn === 'box') out.push(o); return c; } });
      m.collision(c);
      return out;
    };
    const walls = boxesOf(palace).filter((b) => Math.abs(b.y1 - y) < 1e-6);
    const slabs = boxesOf(lions).filter((b) => Math.abs(b.y0 - y) < 1e-6);
    expect(slabs).toHaveLength(2);
    for (const s of slabs) expect(walls.some((w) => Math.abs(x + s.x - w.x) + s.w / 2 <= w.w / 2 + 1e-6 && Math.abs(z + (s.z || 0) - w.z) + s.d / 2 <= w.d / 2 + 1e-6)).toBe(true);
  });

  it('a pair of small beasts is drawn near and mid only as far as its carving can be seen', async () => {
    for (const id of IDS) {
      const { meta } = await import(`../src/cities/spb/landmarks/${id}.js`);
      expect(meta.nearTo, id).toBeGreaterThan(40);
      expect(meta.nearTo, id).toBeLessThanOrEqual(130);
      expect(meta.midTo, id).toBeGreaterThan(meta.nearTo * 3);
      expect(meta.midTo, id).toBeLessThan(700);
    }
  });

  it('the landing with the sphinxes draws the two mapped parapets itself, and leaves the embankment wall', async () => {
    const { meta, collision } = await import('../src/cities/spb/landmarks/sphinxes.js');
    const T = 250, a = (meta.facing * Math.PI) / 180, zdir = [Math.sin(a), Math.cos(a)], xdir = [-zdir[1], zdir[0]];
    const planar = (x, z) => ({ e: meta.at.e + x * xdir[0] + z * zdir[0], n: meta.at.n + x * xdir[1] + z * zdir[1] });
    const near = [];
    for (let i = -7; i <= -5; i++) {
      for (let j = -2; j <= 0; j++) {
        const file = fileURLToPath(new URL(`../public/data/spb/chunks/${Math.floor(i / 4)}_${Math.floor(j / 4)}.vwz`, import.meta.url));
        const raw = readFileSync(file);
        const tile = JSON.parse((raw[0] === 0x1f ? gunzipSync(raw) : raw).toString('utf8')).tiles[`${i}_${j}`];
        for (const b of (tile && tile.barriers) || []) {
          const pts = [];
          for (let q = 0; q < b.pl.length; q += 2) pts.push({ e: i * T + b.pl[q] / 100, n: j * T + b.pl[q + 1] / 100 });
          if (pts.some((p) => Math.hypot(p.e - meta.at.e, p.n - meta.at.n) < 26)) near.push({ k: b.k, pts, key: `${i}_${j}`, b });
        }
      }
    }
    // (`wt`: the wall of the embankment itself)
    const walls = near.filter((b) => b.k === 'retaining_wall' && !b.b.wt);
    expect(walls.length).toBe(2);
    expect(near.length).toBeGreaterThan(2);
    setReplaced({ replaced: [], zones: meta.clear.map((z) => ({ ...planar(z.x, z.z), r: z.r, props: z.props, barriers: !!z.barriers })), tileSize: T });
    try {
      for (const w of near) {
        const tile = stripTile({ barriers: [w.b] }, w.key);
        expect(tile.barriers.length, `${w.k}`).toBe(walls.includes(w) ? 0 : 1);
      }
    } finally {
      setReplaced(null);
    }
    // what was taken away stands again as a solid parapet: every point of the mapped lines is within 0.7 m of a box
    const boxes = [];
    collision({ box: (b) => boxes.push(b) });
    for (const p of walls.flatMap((w) => w.pts)) {
      const de = p.e - meta.at.e, dn = p.n - meta.at.n, x = de * xdir[0] + dn * xdir[1], z = de * zdir[0] + dn * zdir[1];
      const d = Math.min(...boxes.map((b) => Math.hypot(Math.max(0, Math.abs(x - b.x) - b.w / 2), Math.max(0, Math.abs(z - b.z) - b.d / 2))));
      expect(d, `${x.toFixed(2)}, ${z.toFixed(2)}`).toBeLessThan(0.7);
    }
  });

  it('the Egyptian Bridge has its four obelisk lamps where the span ends, and a wing from each to its sphinx', async () => {
    const m = await import('../src/cities/spb/landmarks/egyptian-bridge.js');
    const obs = m.obelisks();
    expect(obs.length).toBe(4);
    m.CORNERS.forEach((c, i) => {
      const s = m.statueOf(c), o = obs[i];
      // the sphinx lies out on the bank, further from the middle than its obelisk, and looks away from the river, square to the bank (65 deg)
      const d = Math.hypot(s.n - o.x, s.e - o.z);
      expect(d, c.id).toBeGreaterThan(10);
      expect(d, c.id).toBeLessThan(17);
      expect(Math.hypot(s.n, s.e)).toBeGreaterThan(Math.hypot(o.x, o.z) + 8);
      expect(Math.sin((c.look * Math.PI) / 180) * s.e + Math.cos((c.look * Math.PI) / 180) * s.n, c.id).toBeGreaterThan(20);
      expect(Math.abs(Math.cos(((c.look - 65) * Math.PI) / 180))).toBeLessThan(0.01);
      // the granite covers the railing of the bridges layer in it: posts of 1.2 m on the deck
      expect(c.top, c.id).toBeGreaterThan(m.deckAt(...c.edge[c.edge.length - 1]) + 1.1);
      expect(Math.hypot(s.n, s.e) + 1.6).toBeLessThan(m.meta.radius);
    });
    // opposite corners mirror each other through the middle of the bridge
    for (const [a, b] of [[0, 2], [1, 3]]) {
      const p = m.statueOf(m.CORNERS[a]), q = m.statueOf(m.CORNERS[b]);
      expect(Math.hypot(p.e + q.e, p.n + q.n)).toBeLessThan(1.6);
    }
    expect(m.meta.height).toBeGreaterThan(Math.max(...obs.map((o) => o.y)) + m.OB_H);
    // the lanterns are of lamp glass (they glow with the street lamps) at the near and the mid level
    for (const lod of ['near', 'mid']) {
      const r = await buildLandmark({ city: 'spb', id: 'egyptian-bridge', lod, constants: CONST, collision: false });
      const mt = r.main.attributes.aMat || r.main.attributes.mat;
      let lamp = 0;
      for (let i = 0; i < mt.length; i += 4) if (mt[i] === 11) lamp++;
      expect(lamp, `${lod}: lantern glass`).toBeGreaterThan(4 * 12);
    }
  });

  it('the palace behind the lions of Yelagin Island has a front, not the blind party wall of the map', async () => {
    const { meta } = await import('../src/cities/spb/landmarks/yelagin-lions.js');
    const F = (meta.facing * Math.PI) / 180, T = CITY.tileSize || 250, dir = '../public/data/spb/chunks/';
    const zones = meta.clear.map((z) => ({ e: meta.at.e + (z.z || 0) * Math.sin(F) - (z.x || 0) * Math.cos(F), n: meta.at.n + (z.z || 0) * Math.cos(F) + (z.x || 0) * Math.sin(F), r: z.r, props: z.props === undefined ? true : z.props, walls: !!z.walls }));
    const i = Math.floor(-2560 / T), j = Math.floor(4480 / T), n = 4, name = `${Math.floor(i / n)}_${Math.floor(j / n)}`;
    const file = `${name}.vwz`;
    const raw = readFileSync(new URL(dir + file, import.meta.url)), chunk = JSON.parse((raw[0] === 0x1f ? gunzipSync(raw) : raw).toString('utf8'));
    const tile = () => JSON.parse(JSON.stringify(chunk.tiles[`${i}_${j}`]));
    const blind = (t) => [...t.buildings, ...(t.parts || [])].filter((b) => b.id === 717881701 || b.b === 717881701).flatMap((b) => (b.wf || []).flat()).filter((f) => f & 1).length;
    const count = (t) => t.buildings.flatMap((b) => (b.wf || []).flat()).filter((f) => f & 1).length;
    expect(blind(tile())).toBeGreaterThan(10);
    setReplaced({ replaced: meta.replaces, zones, tileSize: T });
    try {
      expect(blind(stripTile(tile(), `${i}_${j}`))).toBe(0);
      // without the word `walls` a zone leaves the walls alone
      setReplaced({ replaced: meta.replaces, zones: zones.map((z) => ({ ...z, walls: false })), tileSize: T });
      expect(blind(stripTile(tile(), `${i}_${j}`))).toBeGreaterThan(10);
      expect(count(tile())).toBeGreaterThan(0);
    } finally {
      setReplaced(null);
    }
  });

  it('the landing on the Malaya Nevka is paved, closed towards the river and carries the walker out over the water', async () => {
    const { meta, collision } = await import('../src/cities/spb/landmarks/malaya-nevka-sphinxes.js');
    const near = await buildLandmark({ city: 'spb', id: meta.id, lod: 'near', constants: CONST, collision: false });
    const p = near.main.attributes.position, lo = [9, 9, 9], hi = [-9, -9, -9];
    for (let q = 0; q < p.length; q++) {
      lo[q % 3] = Math.min(lo[q % 3], p[q]);
      hi[q % 3] = Math.max(hi[q % 3], p[q]);
    }
    // from below the water to the tip of the plume
    expect(lo[1]).toBeLessThan(-2.75);
    expect(hi[1]).toBeGreaterThan(2.7);
    expect(hi[1]).toBeLessThan(meta.height);
    const floors = [], rings = [], boxes = [];
    const c = { floor: (pts, y) => (floors.push({ pts, y }), c), ring: (pts, y0, y1) => (rings.push({ pts, y0, y1 }), c), box: (b) => (boxes.push(b), c) };
    collision(c);
    expect(floors.length).toBe(1);
    const zs = floors[0].pts.map((q) => q[1]), xs = floors[0].pts.map((q) => q[0]);
    expect(Math.max(...zs)).toBeGreaterThan(5);
    expect(Math.max(...xs)).toBeCloseTo(-Math.min(...xs), 6);
    expect(rings[0].y0).toBeLessThan(-2.75);
    // each sphinx lies on its block and in its own box
    expect(boxes.length).toBe(6);
  });
});
