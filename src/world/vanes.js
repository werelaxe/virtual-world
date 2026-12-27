/**
 * What turns with the wind on top of the landmarks: the ruby stars and the gilt flags of the Kremlin towers (system `vanes`).
 *
 * A model lists them in `meta.vanes`, in its own frame, and leaves them out of its geometry:
 * `{ kind: 'star', x, y, z, span }` (`y` = centre, `span` = metres between two arm tips) or
 * `{ kind: 'flag', x, y, z, w, h }` (`y` = foot of the banner). The shapes come from `landmark/ext/msk-1H/star.js`; in the studio
 * the model draws them itself, still. Every kind is one instanced mesh. A city without vanes gets neither a mesh nor a setting.
 *
 * - A flag streams down the wind. A star (1 to 1.5 t on bearings) stays with its face to the front of its tower in a light
 *   breeze and is turned face to the wind by a fresh one, within `BREEZE` metres per second [E]; both follow slowly.
 * - The stars are lit from inside day and night (docs/style-msk/landmarks-kremlin.md §2.3): dark ruby by day, the only saturated
 *   red of the skyline at night.
 */
import { BufferAttribute, BufferGeometry, Color, DynamicDrawUsage, Group, InstancedMesh, Matrix4, MeshStandardMaterial, Quaternion, Vector3 } from 'three';
import { starTriangles, flagTriangles } from './landmark/ext/msk-1H/star.js';
import { toWorld } from './landmark/frame.js';

/** Wind that starts to move a star and wind that holds it square, m/s [E]. */
export const BREEZE = Object.freeze([4, 11]);
/** Seconds a vane takes to come round [E]. */
const LAG = { star: 14, flag: 3 };
const GILT = '#D9A941', RUBY = '#7E0F1A';
/** Light of a ruby pane: by day, at night. */
const GLOW = [0.22, 2.1];
const RED = [1, 0.03, 0.035];

/** Angle `a` brought into (-half, half] turns of `period`. */
const wrap = (a, period) => a - period * Math.round(a / period);

/**
 * Where a vane wants to stand: the turn about the vertical (`rotation.y`, radians, the shape looks along +z and streams along +x).
 * @param {'star'|'flag'} kind @param {number} rest `rotation.y` of its model @param {number} wx @param {number} wz wind, m/s
 */
export function vaneTarget(kind, rest, wx, wz) {
  const speed = Math.hypot(wx, wz);
  if (!(speed > 0.2)) return rest;
  if (kind === 'flag') return Math.atan2(-wz, wx);
  // the two faces of a star are the same: never more than a quarter turn
  const k = Math.min(1, Math.max(0, (speed - BREEZE[0]) / (BREEZE[1] - BREEZE[0])));
  return rest + wrap(Math.atan2(wx, wz) - rest, Math.PI) * k * k * (3 - 2 * k);
}

/** All vanes of the city's models in world metres. */
export function listVanes(api) {
  const L = [];
  for (const id of api.ids) {
    const m = api.get(id);
    for (const v of (m && m.meta.vanes) || []) {
      const [x, z] = toWorld(m.frame, v.x, v.z);
      L.push({ model: id, kind: v.kind, x, y: m.frame.y + v.y, z, rest: m.frame.theta, w: v.kind === 'star' ? v.span : v.w, h: v.kind === 'star' ? v.span : v.h });
    }
  }
  return L;
}

function geometry(kind) {
  const T = kind === 'star' ? starTriangles(1) : flagTriangles(1, 1);
  const n = T.kind.length, nor = new Float32Array(n * 9), col = new Float32Array(n * 9), lit = new Float32Array(n * 3);
  const gilt = new Color(GILT), ruby = new Color(RUBY);
  for (let i = 0; i < n; i++) {
    const c = T.kind[i] ? ruby : gilt;
    for (let j = 0; j < 3; j++) {
      nor.set([T.nor[i * 3], T.nor[i * 3 + 1], T.nor[i * 3 + 2]], i * 9 + j * 3);
      col.set([c.r, c.g, c.b], i * 9 + j * 3);
      lit[i * 3 + j] = T.kind[i];
    }
  }
  const g = new BufferGeometry();
  g.setAttribute('position', new BufferAttribute(new Float32Array(T.pos), 3));
  g.setAttribute('normal', new BufferAttribute(nor, 3));
  g.setAttribute('color', new BufferAttribute(col, 3));
  g.setAttribute('aLit', new BufferAttribute(lit, 1));
  return g;
}

function material(glow) {
  const m = new MeshStandardMaterial({ vertexColors: true, roughness: 0.32, metalness: 0.55 });
  m.onBeforeCompile = (s) => {
    s.uniforms.uVaneGlow = glow;
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute float aLit;\nvarying float vLit;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvLit = aLit;');
    s.fragmentShader = s.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying float vLit;\nuniform float uVaneGlow;')
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>\ntotalEmissiveRadiance += vec3(${RED.map((c) => c.toFixed(3)).join(', ')}) * (uVaneGlow * clamp(vLit, 0.0, 1.0));`);
  };
  m.customProgramCacheKey = () => 'vanes';
  return m;
}

const _m = new Matrix4(), _q = new Quaternion(), _p = new Vector3(), _s = new Vector3(), _up = new Vector3(0, 1, 0);

let sys = null;

export default {
  id: 'vanes',
  deps: ['landmarks'],

  init(ctx) {
    const api = ctx.world.landmarks;
    const list = api && api.ids && !api.studio ? listVanes(api) : [];
    if (!list.length) return;
    ctx.settings.define({
      key: 'vanes.distance', label: 'Звёзды и флюгеры на башнях до', description: 'До этого расстояния видны звёзды и флажки на башнях',
      category: 'Графика', type: 'range', min: 500, max: 8000, step: 250, unit: 'м', default: 5000,
      presets: { low: 2500, medium: 4000, high: 5000, ultra: 8000 },
    });
    const root = new Group(), glow = { value: GLOW[0] }, mat = material(glow), kinds = [];
    root.name = 'vanes';
    for (const kind of ['star', 'flag']) {
      const items = list.filter((v) => v.kind === kind);
      if (!items.length) continue;
      const mesh = new InstancedMesh(geometry(kind), mat, items.length);
      mesh.instanceMatrix.setUsage(DynamicDrawUsage);
      mesh.name = `vanes:${kind}`;
      const W = ctx.env.wind;
      for (const v of items) v.turn = vaneTarget(kind, v.rest, W ? W.x : 0, W ? W.z : 0);
      const o = { kind, items, mesh };
      place(o);
      mesh.computeBoundingSphere();
      root.add(mesh);
      kinds.push(o);
    }
    ctx.scene.add(root);
    sys = { root, mat, kinds, glow };
  },

  update(dt, ctx) {
    if (!sys) return;
    const { env, camera } = ctx, far = ctx.settings.get('vanes.distance');
    const night = Math.min(1, Math.max(0, env.night || 0));
    sys.glow.value = GLOW[0] + (GLOW[1] - GLOW[0]) * night;
    const wx = env.wind ? env.wind.x : 0, wz = env.wind ? env.wind.z : 0;
    for (const o of sys.kinds) {
      const c = o.mesh.boundingSphere;
      o.mesh.visible = Math.hypot(c.center.x - camera.position.x, c.center.z - camera.position.z) < far + c.radius;
      if (!o.mesh.visible) continue;
      const k = 1 - Math.exp(-dt / LAG[o.kind]);
      let moved = false;
      for (const v of o.items) {
        const d = wrap(vaneTarget(o.kind, v.rest, wx, wz) - v.turn, o.kind === 'star' ? Math.PI : 2 * Math.PI);
        if (Math.abs(d) < 0.002) continue;
        v.turn += d * k;
        moved = true;
      }
      if (moved) place(o);
    }
  },

  dispose() {
    if (!sys) return;
    sys.root.removeFromParent();
    for (const o of sys.kinds) {
      o.mesh.geometry.dispose();
      o.mesh.dispose();
    }
    sys.mat.dispose();
    sys = null;
  },
};

function place(o) {
  for (let i = 0; i < o.items.length; i++) {
    const v = o.items[i];
    _q.setFromAxisAngle(_up, v.turn);
    _m.compose(_p.set(v.x, v.y, v.z), _q, _s.set(v.w, v.h, o.kind === 'star' ? v.w : 1));
    o.mesh.setMatrixAt(i, _m);
  }
  o.mesh.instanceMatrix.needsUpdate = true;
}
