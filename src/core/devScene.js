/**
 * Stand-in world (system `devscene`) for the hand-made test city `public/data/_test`.
 *
 * It is temporary scaffolding for the time before real tiles exist, and a sandbox for testing a system in
 * isolation afterwards (`?city=_test&systems=sky,player,devscene,<yours>`). It is loaded only when the city
 * manifest has `"devScene": true` or when `devscene` is named in `?systems=`.
 *
 * What it contains, and which core service each part exercises:
 * - a ground plane with a 10 m grid, a street with kerbs and pavements, stairs and platforms
 *   -> `ctx.world.ground` (reference implementation of the Ground contract, including the `y` argument);
 * - two rows of blocks with a procedural window grid -> instancing, `extendMaterial` with stacked extensions,
 *   `ctx.world.collision` (reference implementation of the Collision contract);
 * - lane markings, a zebra and a lawn -> the decal helpers of `core/decal.js`;
 * - trees placed by a worker task -> `ctx.workers`, `ctx.scheduler`, `ctx.engine.busy`.
 */
import {
  BoxGeometry,
  CanvasTexture,
  Color,
  ConeGeometry,
  CylinderGeometry,
  InstancedMesh,
  Matrix4,
  Mesh,
  MeshLambertMaterial,
  MeshStandardMaterial,
  PlaneGeometry,
  Quaternion,
  RepeatWrapping,
  SRGBColorSpace,
  Vector3,
} from 'three';
import { rng } from './rng.js';
import { extendMaterial, worldPosExt } from './shader.js';
import { DecalLevel, makeDecalMaterial, setupDecalMesh } from './decal.js';

const STREET_HALF = 7; // carriageway half width
const PAVEMENT = 4; // pavement width
const CURB = 0.15;

/** Walkable raised rectangles: [minX, maxX, minZ, maxZ, top]. The base ground is y = 0. */
const raised = [];
/** Obstacles: [minX, maxX, minZ, maxZ, bottom, top]. */
const boxes = [];

let objects = [];
let disposables = [];

function groundTexture() {
  const size = 512;
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const g = c.getContext('2d');
  g.fillStyle = '#6f7072';
  g.fillRect(0, 0, size, size);
  const r = rng('devscene', 'asphalt');
  for (let i = 0; i < 9000; i++) {
    const v = 90 + Math.floor(r.next() * 50);
    g.fillStyle = `rgb(${v},${v},${v + 2})`;
    g.fillRect(r.next() * size, r.next() * size, 1 + r.next() * 2, 1 + r.next() * 2);
  }
  // 10 m grid: the texture repeats every 10 m.
  g.strokeStyle = 'rgba(40,42,46,0.55)';
  g.lineWidth = 3;
  g.strokeRect(0, 0, size, size);
  const tex = new CanvasTexture(c);
  tex.wrapS = RepeatWrapping;
  tex.wrapT = RepeatWrapping;
  tex.colorSpace = SRGBColorSpace;
  tex.anisotropy = 8;
  return tex;
}

/** Procedural window grid from world position: gives the blocks a sense of scale. */
const windowsExt = {
  id: 'dev-windows',
  uniforms: {},
  fragmentHeader: /* glsl */ `
    varying vec3 vVwWorldPos;
    varying vec3 vVwWorldNormal;
    uniform float uNight;
    #include <vw_noise>
    float devWindowMask(out vec2 cell) {
      vec3 n = normalize(vVwWorldNormal);
      if (abs(n.y) > 0.5) { cell = vec2(0.0); return 0.0; }
      // Coordinate along the wall: x for walls facing north/south, z for walls facing east/west.
      float along = abs(n.x) > abs(n.z) ? vVwWorldPos.z : vVwWorldPos.x;
      vec2 uv = vec2(along / 2.6, (vVwWorldPos.y - 0.9) / 3.6);
      cell = floor(uv);
      vec2 f = fract(uv);
      float w = step(0.28, f.x) * step(f.x, 0.72) * step(0.22, f.y) * step(f.y, 0.74);
      return w * step(0.0, uv.y);
    }`,
  fragment: {
    color_fragment: /* glsl */ `
      vec2 devCell;
      float devWin = devWindowMask(devCell);
      diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.07, 0.09, 0.12), devWin * 0.85);
      // A cornice line under the roof and a plinth, so the blocks do not read as plain boxes.
      float devPlinth = step(vVwWorldPos.y, 0.9);
      diffuseColor.rgb *= mix(1.0, 0.72, devPlinth);`,
    emissivemap_fragment: /* glsl */ `
      float devLit = step(0.62, vwHash12(devCell + 3.7)) * devWin * uNight;
      totalEmissiveRadiance += vec3(1.0, 0.78, 0.45) * devLit * 1.6;`,
  },
};

/** Second, independent extension on the same material: darkens surfaces when wet. Proves stacking. */
const wetExt = {
  id: 'dev-wet',
  fragmentHeader: 'uniform float uWetness;',
  fragment: {
    color_fragment: 'diffuseColor.rgb *= mix(1.0, 0.62, uWetness);',
  },
};

function addBox(list, minX, maxX, minZ, maxZ, bottom, top, color) {
  list.push({ minX, maxX, minZ, maxZ, bottom, top, color });
}

const ground = {
  /**
   * Reference implementation of the Ground contract.
   * @param {number} x @param {number} z @param {number} [y]
   */
  heightAt(x, z, y) {
    let h = 0;
    for (let i = 0; i < raised.length; i++) {
      const r = raised[i];
      if (x >= r[0] && x <= r[1] && z >= r[2] && z <= r[3] && r[4] > h && (y === undefined || r[4] <= y)) h = r[4];
    }
    return h;
  },
  isLoaded() {
    return true;
  },
};

const collision = {
  /**
   * Reference implementation of the Collision contract: a circle against axis-aligned boxes in plan.
   * @param {Vector3} from @param {Vector3} to @param {number} radius @param {number} height @param {Vector3} out
   */
  resolve(from, to, radius, height, out) {
    out.copy(to);
    const feet = to.y + 0.5; // what is lower than a step does not block
    const head = to.y + height;
    for (let pass = 0; pass < 2; pass++) {
      for (let i = 0; i < boxes.length; i++) {
        const b = boxes[i];
        if (b[5] <= feet || b[4] >= head) continue;
        const cx = out.x < b[0] ? b[0] : out.x > b[1] ? b[1] : out.x;
        const cz = out.z < b[2] ? b[2] : out.z > b[3] ? b[3] : out.z;
        let dx = out.x - cx;
        let dz = out.z - cz;
        const d2 = dx * dx + dz * dz;
        if (d2 >= radius * radius) continue;
        if (d2 > 1e-10) {
          const d = Math.sqrt(d2);
          out.x = cx + (dx / d) * radius;
          out.z = cz + (dz / d) * radius;
        } else {
          // Centre inside the box: leave through the nearest side.
          const l = out.x - b[0];
          const r = b[1] - out.x;
          const n = out.z - b[2];
          const s = b[3] - out.z;
          const m = Math.min(l, r, n, s);
          if (m === l) out.x = b[0] - radius;
          else if (m === r) out.x = b[1] + radius;
          else if (m === n) out.z = b[2] - radius;
          else out.z = b[3] + radius;
        }
      }
    }
    return out;
  },
};

/** One InstancedMesh of unit boxes from a list of box descriptions. */
function instancedBoxes(list, material) {
  const mesh = new InstancedMesh(new BoxGeometry(1, 1, 1), material, list.length);
  const m = new Matrix4();
  const p = new Vector3();
  const s = new Vector3();
  const q = new Quaternion();
  const c = new Color();
  list.forEach((b, i) => {
    p.set((b.minX + b.maxX) / 2, (b.bottom + b.top) / 2, (b.minZ + b.maxZ) / 2);
    s.set(b.maxX - b.minX, b.top - b.bottom, b.maxZ - b.minZ);
    m.compose(p, q, s);
    mesh.setMatrixAt(i, m);
    mesh.setColorAt(i, c.set(b.color));
  });
  mesh.instanceMatrix.needsUpdate = true;
  if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  mesh.computeBoundingSphere();
  return mesh;
}

export default {
  id: 'devscene',
  deps: [],

  /** @param {import('./engine.js').Ctx} ctx */
  async init(ctx) {
    const { scene, city, env } = ctx;
    const token = ctx.engine.busy.begin('devscene');
    raised.length = 0;
    boxes.length = 0;
    objects = [];
    disposables = [];
    const add = (obj) => {
      scene.add(obj);
      objects.push(obj);
      return obj;
    };
    const own = (x) => {
      disposables.push(x);
      return x;
    };

    try {
      const palette = (city.style && city.style.facadePalette) || ['#e8d08a', '#d7a98c', '#b9cdb4', '#a9c3d6', '#e0e0d8'];
      const roofs = (city.style && city.style.roofPalette) || ['#5f6468', '#70675f'];

      // Ground: one big plane at roadway level; the texture repeats every 10 m.
      const tex = own(groundTexture());
      tex.repeat.set(400, 400);
      const groundMat = own(new MeshStandardMaterial({ map: tex, roughness: 0.95, metalness: 0 }));
      wetExt.uniforms = { uWetness: env.uniforms.uWetness };
      windowsExt.uniforms = { uNight: env.uniforms.uNight };
      extendMaterial(groundMat, wetExt);
      const plane = new Mesh(own(new PlaneGeometry(4000, 4000)), groundMat);
      plane.rotation.x = -Math.PI / 2;
      plane.receiveShadow = true;
      plane.name = 'dev-ground';
      add(plane);

      // Pavements (raised by the kerb height), stairs and platforms.
      const solids = [];
      const zMin = -260;
      const zMax = 260;
      for (const side of [-1, 1]) {
        const x0 = side < 0 ? -STREET_HALF - PAVEMENT : STREET_HALF;
        addBox(solids, x0, x0 + PAVEMENT, zMin, zMax, -0.3, CURB, '#b9b6ae');
        raised.push([x0, x0 + PAVEMENT, zMin, zMax, CURB]);
      }
      // Stairs east of the spawn: 8 steps of 0.17 m up to a platform, and a 3 m block that cannot be climbed.
      for (let k = 0; k < 8; k++) {
        const top = CURB + 0.17 * (k + 1);
        const x0 = 24 + k * 0.32;
        addBox(solids, x0, x0 + 0.32, 96, 100, 0, top, '#a8a49a');
        raised.push([x0, x0 + 0.32, 96, 100, top]);
      }
      const platformTop = CURB + 0.17 * 8;
      addBox(solids, 24 + 8 * 0.32, 36, 92, 104, 0, platformTop, '#a8a49a');
      raised.push([24 + 8 * 0.32, 36, 92, 104, platformTop]);
      addBox(solids, 36, 42, 92, 104, 0, 3, '#8f8a80');
      raised.push([36, 42, 92, 104, 3]);
      boxes.push([36, 42, 92, 104, 0, 3]);

      const solidMat = own(new MeshStandardMaterial({ roughness: 0.9, metalness: 0 }));
      add(instancedBoxes(solids, solidMat)).name = 'dev-solids';

      // Blocks along the street: seeded, so every run and every machine shows the same city.
      const r = rng('devscene', city.id);
      const walls = [];
      const tops = [];
      for (const side of [-1, 1]) {
        let z = zMin;
        while (z < zMax - 12) {
          const len = r.range(16, 34);
          const gap = r.chance(0.18) ? r.range(5, 9) : 0; // some side lanes
          const depth = r.range(14, 22);
          const levels = r.int(3, 6);
          const h = 1.2 + levels * 3.6 + 0.9;
          const x0 = side < 0 ? -STREET_HALF - PAVEMENT - depth : STREET_HALF + PAVEMENT;
          const z1 = Math.min(z + len, zMax);
          const open = side > 0 && ((z < 20 && z1 > -20) || (z < 108 && z1 > 88));
          if (!open) {
            // (the east side stays open at the origin, for the square, and around the stairs)
            addBox(walls, x0, x0 + depth, z, z1, 0, h, r.pick(palette));
            addBox(tops, x0 - 0.35, x0 + depth + 0.35, z - 0.35, z1 + 0.35, h, h + 0.45, r.pick(roofs));
            boxes.push([x0, x0 + depth, z, z1, 0, h]);
          }
          z = z1 + gap;
        }
      }
      const wallMat = own(new MeshStandardMaterial({ roughness: 0.85, metalness: 0 }));
      extendMaterial(wallMat, worldPosExt);
      extendMaterial(wallMat, windowsExt);
      extendMaterial(wallMat, wetExt);
      const roofMat = own(new MeshStandardMaterial({ roughness: 0.6, metalness: 0.1 }));

      // Spread the uploads over frames, as tile systems should.
      ctx.scheduler.add(() => (add(instancedBoxes(walls, wallMat)).name = 'dev-blocks'), { label: 'dev blocks' });
      ctx.scheduler.add(() => (add(instancedBoxes(tops, roofMat)).name = 'dev-roofs'), { label: 'dev roofs' });

      // A column on the square at the origin (the test landmark).
      const column = new Mesh(own(new CylinderGeometry(1.6, 1.9, 30, 24)), own(new MeshStandardMaterial({ color: '#b8776a', roughness: 0.7 })));
      column.position.set(40, 15, 0);
      column.castShadow = true;
      column.receiveShadow = true;
      column.name = 'dev-column';
      add(column);
      boxes.push([38.1, 41.9, -1.9, 1.9, 0, 30]);

      // Decals: a lawn on the square (AREA), lane dashes and a zebra (MARKING) that also crosses the lawn edge.
      const lawnMat = own(makeDecalMaterial(new MeshLambertMaterial({ color: '#5d7f3c' }), DecalLevel.AREA));
      const lawn = new Mesh(own(new PlaneGeometry(40, 30)), lawnMat);
      lawn.rotation.x = -Math.PI / 2;
      lawn.position.set(40, 0, 0);
      add(setupDecalMesh(lawn, DecalLevel.AREA)).name = 'dev-lawn';

      const paint = own(makeDecalMaterial(new MeshLambertMaterial({ color: '#f1f1ec' }), DecalLevel.MARKING));
      const dashes = [];
      for (let z = zMin + 2; z < zMax; z += 9) dashes.push([0, z, 0.15, 3]);
      for (let k = 0; k < 12; k++) dashes.push([-STREET_HALF + 0.85 + k * 1.12, 40, 0.5, 4]); // zebra
      dashes.push([24, 0, 8, 0.4]); // a stripe running from the asphalt onto the lawn
      const marks = new InstancedMesh(own(new PlaneGeometry(1, 1)), paint, dashes.length);
      const m4 = new Matrix4();
      const q = new Quaternion().setFromAxisAngle(new Vector3(1, 0, 0), -Math.PI / 2);
      dashes.forEach((d, i) => {
        m4.compose(new Vector3(d[0], 0, d[1]), q, new Vector3(d[2], d[3], 1));
        marks.setMatrixAt(i, m4);
      });
      marks.computeBoundingSphere();
      add(setupDecalMesh(marks, DecalLevel.MARKING)).name = 'dev-markings';

      // Lamp posts: one draw call.
      const posts = [];
      for (let z = zMin + 10; z < zMax; z += 30) posts.push([-STREET_HALF - 0.6, z], [STREET_HALF + 0.6, z + 15]);
      const lamps = new InstancedMesh(own(new CylinderGeometry(0.07, 0.11, 8, 8)), own(new MeshStandardMaterial({ color: '#2c2f33', roughness: 0.5, metalness: 0.6 })), posts.length);
      posts.forEach((p, i) => {
        m4.makeTranslation(p[0], CURB + 4, p[1]);
        lamps.setMatrixAt(i, m4);
        boxes.push([p[0] - 0.11, p[0] + 0.11, p[1] - 0.11, p[1] + 0.11, 0, 8]);
      });
      lamps.castShadow = true;
      lamps.computeBoundingSphere();
      add(lamps).name = 'dev-lamps';

      ctx.world.ground = ground;
      ctx.world.collision = collision;

      // Trees on the lawn from a worker task (typed array transferred back), added through the scheduler.
      const noise = await ctx.workers.call('core.noise', { count: 48, seed: 7 });
      ctx.scheduler.add(
        () => {
          const v = noise.values;
          const n = v.length / 3;
          const crowns = new InstancedMesh(own(new ConeGeometry(1, 1, 9)), own(new MeshLambertMaterial({ color: '#3f6b35' })), n);
          const trunks = new InstancedMesh(own(new CylinderGeometry(0.16, 0.2, 1, 6)), own(new MeshLambertMaterial({ color: '#4d3b2c' })), n);
          const s = new Vector3();
          const p = new Vector3();
          const q0 = new Quaternion();
          for (let i = 0; i < n; i++) {
            const x = 22 + v[i * 3] * 36;
            const z = -14 + v[i * 3 + 1] * 28;
            // Nothing grows inside the column: a zero scale hides the instance.
            const h = Math.hypot(x - 40, z) < 4 ? 0 : 5 + v[i * 3 + 2] * 5;
            if (h === 0) {
              m4.makeScale(0, 0, 0);
              crowns.setMatrixAt(i, m4);
              trunks.setMatrixAt(i, m4);
              continue;
            }
            m4.compose(p.set(x, 2 + h / 2, z), q0, s.set(1.6 + h * 0.18, h, 1.6 + h * 0.18));
            crowns.setMatrixAt(i, m4);
            m4.compose(p.set(x, 1.25, z), q0, s.set(1, 2.5, 1));
            trunks.setMatrixAt(i, m4);
            boxes.push([x - 0.2, x + 0.2, z - 0.2, z + 0.2, 0, 2.5]);
          }
          crowns.castShadow = true;
          trunks.castShadow = true;
          crowns.computeBoundingSphere();
          trunks.computeBoundingSphere();
          add(crowns).name = 'dev-trees';
          add(trunks).name = 'dev-trunks';
        },
        { label: 'dev trees' },
      );
    } finally {
      ctx.engine.busy.end(token);
    }
  },

  dispose() {
    for (const o of objects) if (o.parent) o.parent.remove(o);
    for (const d of disposables) d.dispose();
    objects = [];
    disposables = [];
  },
};
