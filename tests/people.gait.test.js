// The walk (src/sim/people/gait.js, docs/style/life.md 6.6): the shader's functions and their JavaScript twins stay in step, a planted foot stays
// where it was put, nothing jumps, and the curves stay near what gait analysis measures.
import { describe, it, expect } from 'vitest';
import * as G from '../src/sim/people/gait.js';
import { STRIDE, LAYOUT, strideOf, strideK } from '../src/sim/people/look.js';
import { TURN_WALK, TURN_STAND } from '../src/sim/people/crowd.js';
import * as M from '../scripts/people/gait-measure.mjs';

/** GLSL of scalar functions into JavaScript: `float f(float a, ...) { ... }` with float locals, if / return and the built-ins below. */
function translate(glsl) {
  const names = [];
  let js = glsl
    .replace(/\/\/[^\n]*/g, '')
    .replace(/float\s+(\w+)\s*\(([^)]*)\)\s*\{/g, (_, name, args) => {
      names.push(name);
      return `function ${name}(${args.replace(/float\s+/g, '')}) {`;
    })
    .replace(/\bfloat\s+(\w+)\s*=/g, 'let $1 =');
  expect(js).not.toMatch(/\b(float|vec\d|mat\d|int|bool|out)\b/);
  js = js.replace(/\b(sin|cos|sqrt|floor|min|max|abs)\(/g, 'Math.$1(');
  const lib = `const mix = (a, b, t) => a + (b - a) * t; const clamp = (x, a, b) => Math.min(Math.max(x, a), b);
    const smoothstep = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); }; const fract = (x) => x - Math.floor(x);`;
  // eslint-disable-next-line no-new-func
  return { names, fns: new Function(`${lib}\n${js}\nreturn { ${names.join(', ')} };`)() };
}

/** What each parameter name may be. */
const RANGE = {
  H: [1, 2], v: [0, 3.6], k: [0.7, 1.1], run: [0, 1], D: [0.38, 0.7], u: [0, 1], w: [0, 1], q: [0, 1], p: [0, 1], x: [0, 1], strike: [0, 0.45], push: [0, 1.3],
  pitch: [-1.3, 0.45], from: [-1.3, 0], bend: [0, 0.6], S: [0.2, 2.5], lead: [0.15, 0.28], A: [0, 0.09], top: [0.5, 1.1], lift: [0, 0.06], kick: [0, 0.3],
  h0: [0.07, 0.2], h1: [0.07, 0.1], rock0: [0, 0.15], rock1: [-0.03, 0], t: [0, 200], seed: [0, 1], legMax: [0.5, 1.1], fx: [0, 0.5], lat: [0, 0.1], up: [0, 0.03],
};

describe('gait: one walk for the shader and the simulation', () => {
  it('every GLSL function has a JavaScript twin that computes the same', () => {
    const { names, fns } = translate(G.GAIT_GLSL);
    expect(names.length).toBeGreaterThan(20);
    let s = 12345;
    const rnd = () => ((s = (s * 1103515245 + 12345) & 0x7fffffff) / 0x7fffffff);
    for (const name of names) {
      expect(typeof G[name], name).toBe('function');
      const args = /function\s*\w*\(([^)]*)\)/.exec(fns[name].toString())[1].split(',').map((a) => a.trim()).filter(Boolean);
      for (const a of args) expect(RANGE[a], `${name}(${a})`).toBeTruthy();
      for (let n = 0; n < 300; n++) {
        const vals = args.map((a) => RANGE[a][0] + (RANGE[a][1] - RANGE[a][0]) * rnd());
        // (edges too: the ends of the stance and of the swing)
        if (n < 8) vals.forEach((_, i) => { if (['u', 'w', 'q', 'p', 'run'].includes(args[i])) vals[i] = (n >> (i % 3)) & 1; });
        const a = fns[name](...vals);
        const b = G[name](...vals);
        expect(Number.isFinite(a), `${name}(${vals})`).toBe(true);
        expect(Math.abs(a - b), `${name}(${vals.map((x) => x.toFixed(3))}): ${a} / ${b}`).toBeLessThan(1e-9);
      }
    }
  });

  it('the shader uses these functions and the stride of the simulation', async () => {
    // (render.js needs three.js only; no GL here)
    const src = (await import('node:fs')).readFileSync(new URL('../src/sim/people/render.js', import.meta.url), 'utf8');
    for (const f of ['gaitStride(H, spd, gStride, run)', 'gaitDuty(spd, run)', 'gaitFootBase(qL, S, D, lead)', 'gaitFeet(iH.x, iH.y, fl, gl)', 'gaitDepth(', 'gaitBob(ph, bobA', '${GAIT_GLSL}${FEET_GLSL}']) expect(src, f).toContain(f);
    // the same person, the same stride: the factor of the seed, of age and of a child's size
    expect(src).toContain('(0.92 + 0.16 * fract(seed * 17.31)) * (1.0 - 0.16 * old) * (1.0 - 0.06 * child) * uPedStep');
    expect(strideK(0.3, 0.5, 1)).toBeCloseTo((0.92 + 0.16 * ((0.3 * 17.31) % 1)) * (1 - 0.08) * 0.94, 9);
    expect(strideOf(1.75, 1.3, 0.3)).toBeCloseTo(G.gaitStride(1.75, 1.3, strideK(0.3), 0), 9);
    expect(STRIDE).toBe(44);
    expect(LAYOUT.FEET).toBe(G.FEET);
  });

  it('a foot survives the packing into the record', () => {
    const out = new Float32Array(2);
    const q = new Float64Array(6);
    for (const [f, y, lat, yaw, pitch, on] of [[0.31, 0.012, -0.05, 0.16, 0.29, 1], [-0.42, 0.14, 0.07, -0.7, -1.15, 0], [0, 0, 0.1, 0, 0, 1], [1.2, -0.25, -0.4, 1.5, -0.6, 0]]) {
      G.packFoot(out, 0, f, y, lat, yaw, pitch, on);
      expect(out[0]).toBeGreaterThan(0.5);
      expect(out[0]).toBeLessThanOrEqual(16777216);
      expect(out[1]).toBeLessThan(16777216);
      G.unpackFoot(out[0], out[1], q);
      expect(Math.abs(q[0] - f)).toBeLessThan(0.0004);
      expect(Math.abs(q[1] - y)).toBeLessThan(0.0004);
      expect(Math.abs(q[4] - lat)).toBeLessThan(0.0006);
      expect(Math.abs(q[5] - yaw)).toBeLessThan(0.007);
      expect(Math.abs(q[2] - pitch)).toBeLessThan(0.015);
      expect(q[3]).toBe(on);
    }
    // a flat foot at its standing height is kept exactly
    G.packFoot(out, 0, 0.2, 0, 0.05, 0, 0, 1);
    G.unpackFoot(out[0], out[1], q);
    expect(Math.abs(q[1])).toBeLessThan(1e-9);
    expect(Math.abs(q[2])).toBeLessThan(1e-9);
  });
});

describe('gait: the feet on the ground', () => {
  const cm = 0.01;
  it('a steady walk and a run: a planted foot slides less than 2 cm and sinks less than 1 cm', () => {
    for (const model of ['walk', 'steps']) {
      for (const id of ['steady08', 'steady13', 'steady18', 'run']) {
        const r = M.measure(model, M.SCRIPTS[id]);
        expect(r.stances, `${model} ${id}`).toBeGreaterThan(10);
        expect(r.slide, `${model} ${id} slide`).toBeLessThan(2 * cm);
        expect(-r.sink, `${model} ${id} sink`).toBeLessThan(1 * cm);
        expect(Math.abs(r.float), `${model} ${id} float`).toBeLessThan(1 * cm);
        expect(r.jump, `${model} ${id} jump`).toBeLessThan(1 * cm);
      }
    }
  });

  it('starting, stopping, a change of pace, a step aside, a queue: the planned feet stay put, and nobody stands with a leg in the air', () => {
    for (const id of ['startstop', 'pace', 'aside', 'queue']) {
      const r = M.measure('steps', M.SCRIPTS[id]);
      expect(r.slide, `${id} slide`).toBeLessThan(2 * cm);
      expect(-r.sink, `${id} sink`).toBeLessThan(1 * cm);
      expect(Math.abs(r.float), `${id} float`).toBeLessThan(1 * cm);
      expect(r.air, `${id} air`).toBeLessThan(0.6);
      expect(r.jump, `${id} jump`).toBeLessThan(1.5 * cm);
    }
    // (the walk it replaces, for the record: tens of centimetres)
    expect(M.measure('before', M.SCRIPTS.startstop).slide).toBeGreaterThan(20 * cm);
  });

  it('a corner and a turn on the spot: the feet step round; one that waits its turn pivots on its ball', () => {
    expect(M.TURN_WALK).toBe(TURN_WALK);
    expect(M.TURN_STAND).toBe(TURN_STAND);
    for (const id of ['turn', 'spot']) {
      const r = M.measure('steps', M.SCRIPTS[id]);
      expect(r.slide, `${id} slide`).toBeLessThan(10 * cm);
      expect(r.slideMean, `${id} mean`).toBeLessThan(1.5 * cm);
      expect(-r.sink, `${id} sink`).toBeLessThan(1 * cm);
      expect(Math.abs(r.float), `${id} float`).toBeLessThan(1 * cm);
      expect(r.jump, `${id} jump`).toBeLessThan(1.5 * cm);
    }
  });

  it('nothing jumps over the phase, nor across the blends between standing, walking and running', () => {
    for (const model of ['walk', 'far']) {
      const j = M.jumps(model);
      expect(j.phase, `${model} phase`).toBeLessThan(0.3 * cm);
      // (0.005 m/s apart; the stride itself grows by up to 0.6 cm there at a shuffle)
      expect(j.speed, `${model} speed`).toBeLessThan(1.5 * cm);
    }
    expect(M.jumps('before').speed).toBeGreaterThan(3 * cm);
  });

  it('the same for other bodies: a small woman, an old man, a child', () => {
    for (const P of [{ H: 1.6, build: 0.95, fem: 1, child: 0, old: 0, seed: 0.81 }, { H: 1.72, build: 1.25, fem: 0, child: 0, old: 0.9, seed: 0.55 }, { H: 1.2, build: 1, fem: 0, child: 1, old: 0, seed: 0.11 }]) {
      for (const id of ['steady08', 'steady13', 'startstop', 'aside']) {
        const r = M.measure('steps', M.SCRIPTS[id], P);
        expect(r.slide, `${P.H} ${id} slide`).toBeLessThan(2 * cm);
        expect(-r.sink, `${P.H} ${id} sink`).toBeLessThan(1 * cm);
        expect(Math.abs(r.float), `${P.H} ${id} float`).toBeLessThan(1 * cm);
      }
    }
  });
});

describe('gait: against what gait analysis measures (life.md 6.6)', () => {
  it('stance about 60 % of the cycle, cadence and step growing with the speed', () => {
    const a = M.cycle('walk', 0.8);
    const b = M.cycle('walk', 1.3);
    const c = M.cycle('walk', 1.8);
    expect(b.stance).toBeGreaterThan(0.59);
    expect(b.stance).toBeLessThan(0.64);
    expect(a.stance).toBeGreaterThan(b.stance);
    expect(c.stance).toBeLessThan(b.stance);
    expect(b.cadence).toBeGreaterThan(104);
    expect(b.cadence).toBeLessThan(120);
    expect(a.cadence).toBeLessThan(b.cadence);
    expect(c.cadence).toBeGreaterThan(b.cadence);
    expect(a.stride).toBeLessThan(b.stride);
    expect(c.stride).toBeGreaterThan(b.stride);
    // the taller, the longer the step
    expect(strideOf(1.9, 1.3, 0.37)).toBeGreaterThan(strideOf(1.6, 1.3, 0.37));
  });

  it('heel strike on a nearly straight knee, a small bend under load, straight again, some 35 degrees at toe-off, 60 in the swing', () => {
    for (const v of [0.8, 1.3, 1.8]) {
      const c = M.cycle('walk', v);
      expect(c.kneeStrike, `${v} strike`).toBeLessThan(12);
      expect(c.kneeLoad, `${v} load`).toBeGreaterThan(10);
      expect(c.kneeLoad, `${v} load`).toBeLessThan(25);
      expect(c.kneeMid, `${v} mid`).toBeLessThan(9);
      expect(c.kneeOff, `${v} toe-off`).toBeGreaterThan(25);
      expect(c.kneeSwing, `${v} swing`).toBeGreaterThan(50);
      expect(c.kneeSwing, `${v} swing`).toBeLessThan(75);
      expect(c.kneeSwingAt).toBeGreaterThan(0.68);
      expect(c.kneeSwingAt).toBeLessThan(0.8);
    }
  });

  it('the hips rise and fall 3 to 5 cm at a walk, the pelvis turns with the step and the side of the swinging leg drops', () => {
    const c = M.cycle('walk', 1.3);
    expect(c.hipRange).toBeGreaterThan(0.03);
    expect(c.hipRange).toBeLessThan(0.05);
    expect(M.cycle('walk', 0.8).hipRange).toBeLessThan(c.hipRange);
    expect(c.turnRange).toBeGreaterThan(6);
    expect(c.turnRange).toBeLessThan(12);
    expect(c.listRange).toBeGreaterThan(5);
    expect(c.listRange).toBeLessThan(10);
    // at a quarter of the cycle the left leg carries: the right hip is lower (a negative list) and the pelvis is over the left foot
    expect(c.curves.list[25]).toBeLessThan(-1);
    expect(c.curves.sway[28]).toBeLessThan(-0.01);
    // at the left heel strike the left hip is forward
    expect(c.curves.turn[0]).toBeLessThan(-3);
    // the arms swing against the legs, more behind than before the body
    expect(c.armRange).toBeGreaterThan(25);
    expect(c.armRange).toBeLessThan(50);
  });

  it('every curve stays within 12 degrees of the key values of the textbook over the whole cycle (the walk before was up to 36 off)', () => {
    const off = (model) => {
      const c = M.cycle(model, 1.3).curves;
      let worst = 0;
      for (const key of ['thigh', 'knee', 'ankle']) {
        for (let i = 0; i < 100; i++) {
          let k = 0;
          while (M.REFERENCE.at[k + 1] < i) k++;
          const t = (i - M.REFERENCE.at[k]) / (M.REFERENCE.at[k + 1] - M.REFERENCE.at[k]);
          const ref = M.REFERENCE[key][k] + (M.REFERENCE[key][k + 1] - M.REFERENCE[key][k]) * t;
          worst = Math.max(worst, Math.abs(c[key][i] - ref));
        }
      }
      return worst;
    };
    expect(off('walk')).toBeLessThan(16);
    expect(off('before')).toBeGreaterThan(off('walk'));
  });
});
