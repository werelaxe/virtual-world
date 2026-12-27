// The contact wires at the drawbridges (src/world/wires/joints.js): anchored at a portal on both sides of every joint,
// one bridging piece between them, which the carry shader of the leaves leaves out while a leaf is up.
import { describe, it, expect, beforeAll } from 'vitest';
import { readFileSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';
import { fileURLToPath } from 'node:url';
import { Group, PerspectiveCamera } from 'three';
import { contactLines, contactWires } from '../src/world/wires/contact.js';
import { leafJoints, jointed, portalWires, BESIDE, ROOT, POLE_HEIGHT } from '../src/world/wires/joints.js';
import { CONTACT_HEIGHT } from '../src/world/wires/kinds.js';
import { raisedAngle } from '../src/world/bridges/schedule.js';
import { drawLeaves, leafPlan, leafPoint, leafRest } from '../src/world/bridges/draw.js';
import { DRAW_SPANS, DRAW_DECKS } from '../src/cities/spb/bridges.js';
import { drawStyle, lampStations } from '../src/world/bridges/leaf.js';
import { DrawBridges } from '../src/world/bridges/leaves.js';
import { buildNav } from '../src/sim/nav/build.js';
import { createNav } from '../src/sim/nav.js';
import wires from '../src/world/wires.js';

const NAV = fileURLToPath(new URL('../public/data/spb/nav.vwz', import.meta.url));
const joints = leafJoints();
const p = { a: 0, c: 0 };

/** Which leaf turns a vertex at a world plan point (the rule of leafShader.js), or -1. */
function carrier(leaves, x, z) {
  for (let k = 0; k < leaves.length; k++) {
    leafPlan(leaves[k], x, z, p);
    if (Math.abs(p.c) < leaves[k].hw + 1.2 && p.a > -leaves[k].tail - 0.03 && p.a < leaves[k].len + 0.03) return k;
  }
  return -1;
}

describe('portals at the joints of the drawbridges', () => {
  it('stand on firm deck and on the leaf, two to a joint, clear of the lamp columns', () => {
    expect(joints.map((j) => j.name)).toEqual(DRAW_SPANS.map((s) => s.name));
    for (const j of joints) {
      const leaves = drawLeaves(j.name);
      const total = leaves.reduce((s, l) => s + l.len, 0);
      expect(j.gaps.length).toBe(leaves.length + 1);
      expect(j.portals.length).toBe(2 * j.gaps.length);
      const flat = j.gaps.flat();
      for (let k = 1; k < flat.length; k++) expect(flat[k]).toBeGreaterThan(flat[k - 1]);
      const lamps = lampStations(DRAW_DECKS[j.name], drawStyle(j.name).lampPitch).map((s) => (s - leaves[0].s0) * leaves[0].sd);
      for (const q of j.portals) {
        const on = carrier(leaves, q.p0[0], q.p0[2]);
        expect(on >= 0, `${j.name} a=${q.a.toFixed(1)}`).toBe(q.moves);
        expect(carrier(leaves, q.p1[0], q.p1[2])).toBe(on);
        if (!q.moves) {
          // on the wall of the pier behind the pit, or across the joint of a single leaf; before the barrier
          const past = q.a < 0 ? -leaves[0].tail - q.a : q.a - total - (leaves[1] ? leaves[1].tail : 0);
          expect(past).toBeCloseTo(BESIDE, 6);
          expect(past).toBeLessThan(DRAW_SPANS.find((s) => s.name === j.name).piers[q.a < 0 ? 0 : 1]);
        }
        // (the lamp columns next to a fixed portal are none of its business: at Trinity 2.6 m away)
        for (const v of lamps) expect(Math.abs(v - q.a)).toBeGreaterThan(1.1);
      }
    }
  });

  it('lets a rising leaf swing its first portal past the fixed one', () => {
    for (const j of joints) {
      const l = drawLeaves(j.name)[0];
      const a = j.gaps[0][1];
      expect(a).toBeGreaterThanOrEqual(ROOT);
      const out = { x: 0, y: 0, z: 0 };
      const max = raisedAngle(j.name);
      for (let t = 0; t <= 1.0001; t += 0.02) {
        // the wire on the leaf, and the pole up to the height of the fixed portal: never at the fixed portal
        for (const h of [CONTACT_HEIGHT, POLE_HEIGHT]) {
          leafPoint(l, a, leafRest(l, a) + h, 0, max * t, out);
          leafPlan(l, out.x, out.z, p);
          const y = out.y - l.py;
          expect(p.a > -l.tail - BESIDE + 0.2 || y > POLE_HEIGHT + 0.4, `${j.name} ${t.toFixed(2)}: a=${p.a.toFixed(1)} h=${y.toFixed(1)}`).toBe(true);
        }
      }
    }
  });

  it('cuts a wire into one straight piece per joint, whichever way it runs', () => {
    const j = joints.find((q) => q.name === 'Троицкий мост');
    const l = drawLeaves(j.name)[0];
    const fwd = [];
    for (let a = -30; a <= 80; a += 4) fwd.push(l.px + l.dx * a, 10, l.pz + l.dz * a);
    const rev = [];
    for (let k = fwd.length - 3; k >= 0; k -= 3) rev.push(fwd[k], fwd[k + 1], fwd[k + 2]);
    const box = { x0: -1e4, z0: -1e4, x1: 1e4, z1: 1e4 };
    const along = (w) => {
      const out = [];
      for (let k = 0; k < w.length; k += 3) out.push((w[k] - l.px) * l.dx + (w[k + 2] - l.pz) * l.dz);
      return out;
    };
    const f = along(jointed(Float32Array.from(fwd), box, joints));
    const r = along(jointed(Float32Array.from(rev), box, joints));
    for (let k = 1; k < f.length; k++) expect(f[k]).toBeGreaterThan(f[k - 1]);
    for (let k = 1; k < r.length; k++) expect(r[k]).toBeLessThan(r[k - 1]);
    for (const list of [f, r]) {
      for (const [a, b] of j.gaps) {
        expect(list.some((v) => Math.abs(v - a) < 0.01) && list.some((v) => Math.abs(v - b) < 0.01)).toBe(true);
        expect(list.some((v) => v > a + 0.01 && v < b - 0.01)).toBe(false);
      }
    }
    // a wire elsewhere is not touched at all
    const far = Float32Array.from([0, 6, 5000, 40, 6, 5000]);
    expect(jointed(far, { x0: 0, x1: 40, z0: 5000, z1: 5000 }, joints)).toBe(far);
  });
});

describe('contact wires over the drawbridges of the real city', () => {
  let nav;
  let W;
  beforeAll(() => {
    let b = readFileSync(NAV);
    if (b[0] === 0x1f && b[1] === 0x8b) b = gunzipSync(b);
    nav = createNav(buildNav(JSON.parse(b.toString('utf8'))));
    W = contactWires(contactLines(nav, { tileSize: 250 }), { bay: 30, sag: 0.07, joints });
  }, 120000);

  it('end at a portal: no piece hangs from one side of an open joint into the air', () => {
    for (const j of joints) {
      const leaves = drawLeaves(j.name);
      const { spans, poles } = portalWires(j, W);
      expect(poles.length, j.name).toBe(2 * j.portals.length);
      let bridging = 0;
      let crossing = 0;
      for (const L of W) {
        for (const w of L.wires) {
          let touches = 0;
          for (let k = 3; k < w.length; k += 3) {
            const a = carrier(leaves, w[k - 3], w[k - 1]);
            const b = carrier(leaves, w[k], w[k + 2]);
            if (a === b) continue;
            touches++;
            // a piece from one side to the other is left out while the leaf is up: it must reach from portal to portal
            for (const o of [k - 3, k]) {
              const x = w[o];
              const z = w[o + 2];
              const at = (x - j.px) * j.dx + (z - j.pz) * j.dz;
              expect(j.portals.some((q) => Math.abs(q.a - at) < 0.02), `${j.name} a=${at.toFixed(2)}`).toBe(true);
              // a dropper ties it to the span wire there
              expect(spans.some((s) => s[7] && Math.hypot(s[0] - x, s[2] - z) < 0.02)).toBe(true);
            }
          }
          if (touches) crossing++;
          bridging += touches;
        }
      }
      expect(crossing, j.name).toBeGreaterThanOrEqual(2);
      expect(bridging).toBe(crossing * j.gaps.length);
      for (const s of spans) for (const v of s) expect(Number.isFinite(v)).toBe(true);
      // the span wires hang from the poles, over the wires
      for (const s of spans.filter((q) => !q[7])) expect(Math.min(s[1], s[4])).toBeGreaterThan(CONTACT_HEIGHT + 0.2);
    }
  });

  it('are drawn with their poles near a drawbridge only, and the poles ride on the leaf', async () => {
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
    const l = drawLeaves('Троицкий мост')[0];
    camera.position.set(l.px, l.py + 1.7, l.pz);
    wires.update(0.016, ctx);
    const api = ctx.world.wires;
    expect(api.stats().portals).toBeGreaterThanOrEqual(4);
    expect(api.poles.visible).toBe(true);
    expect(api.stats().calls).toBe(3);
    const self = { ctx, _extended: new Set(), _carry: DrawBridges.prototype._carry, _farDone: true };
    DrawBridges.prototype._adoptForeign.call(self);
    expect(self._extended.has(api.poles.material)).toBe(true);
    camera.position.set(600, 2, 420); // Nevsky
    wires.update(0.016, ctx);
    expect(api.stats().portals).toBe(0);
    expect(api.poles.visible).toBe(false);
    wires.dispose();
    expect(ctx.world.wires).toBe(null);
  });
});
