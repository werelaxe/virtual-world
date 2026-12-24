/**
 * Impostors of the far trees: pictures of the full models baked once at start-up into an atlas.
 *
 * Atlas layout: one row per geometry family (species.js `FAMILY`), four cells per row:
 *   0 leaves seen from the side, 1 leaves seen from above, 2 wood (trunk, limbs, twigs) from the side, 3 wood from
 *   above. Channels: R coverage, G the order in which the leaf turns and falls (premultiplied by R), B ambient
 *   occlusion (premultiplied by R). Leaves and wood are apart so a far tree is bare in winter and colours leaf by
 *   leaf in autumn, exactly like its near model.
 *
 * Side cells span canonical x in [-radius * IMPOSTOR_MARGIN, +radius * IMPOSTOR_MARGIN] and y in [0, IMPOSTOR_TOP];
 * top cells span x and z in the same square. The impostor shader (material.js) uses the same constants.
 */
import {
  BufferAttribute,
  BufferGeometry,
  InstancedBufferGeometry,
  LinearFilter,
  LinearMipmapLinearFilter,
  Mesh,
  OrthographicCamera,
  RGBAFormat,
  Scene,
  ShaderMaterial,
  DoubleSide,
  NoBlending,
  UnsignedByteType,
  WebGLRenderTarget,
  Color,
} from 'three';
import { ATLAS_GRID } from './textures.js';
import { LEAF, FAMILY_COUNT } from './species.js';

/** Crowns are baked a little wider than the canonical radius so that no branch tip is cut off. */
export const IMPOSTOR_MARGIN = 1.18;
/** Top of the side cell in canonical units (the model is 1 high). */
export const IMPOSTOR_TOP = 1.04;
export const IMPOSTOR_COLS = 4;
export const IMPOSTOR_ROWS = 8;
/** Pixels of one cell of the atlas. */
export const IMPOSTOR_CELL = 256;
const CELL = IMPOSTOR_CELL;

/** The leaf atlas cell a family is baked with. */
const FAMILY_LEAF = [LEAF.HEART, LEAF.PALMATE, LEAF.SMALL, LEAF.SPRUCE, LEAF.SHRUB];

const VERT = /* glsl */ `
attribute vec4 aInfo;
varying vec4 vInfo;
varying vec2 vUv;
void main() {
  vInfo = aInfo;
  vUv = uv;
  gl_Position = projectionMatrix * viewMatrix * vec4(position, 1.0);
}
`;

const FRAG = /* glsl */ `
uniform sampler2D uLeaves;
uniform float uCell;
uniform float uWood;
varying vec4 vInfo;
varying vec2 vUv;
void main() {
  if (vInfo.x > 0.5) {
    vec2 c0 = vec2(mod(uCell, ${ATLAS_GRID}.0), floor(uCell / ${ATLAS_GRID}.0));
    vec4 t = texture2D(uLeaves, (c0 + clamp(vUv, 0.004, 0.996)) / ${ATLAS_GRID}.0);
    if (uWood < 0.5) {
      if (t.r < 0.5) discard;
      float id = t.g / max(t.r, 0.004);
      gl_FragColor = vec4(1.0, fract(id * 0.731 + vInfo.w * 0.618), vInfo.y, 1.0);
    } else {
      // the twigs of a card are a few pixels here: keep their coverage as a dither the atlas mips average
      float nz = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715))));
      if (t.a * 2.2 < 0.1 + 0.8 * nz) discard;
      gl_FragColor = vec4(1.0, 0.0, vInfo.y * 0.85, 1.0);
    }
  } else {
    if (uWood < 0.5) discard;
    gl_FragColor = vec4(1.0, 0.0, vInfo.y, 1.0);
  }
}
`;

/**
 * A three.js geometry from the mesh data of treegeom.js (no instancing).
 * @param {Object} data buildTreeGeometry result
 * @param {boolean} [instanced]
 * @returns {BufferGeometry}
 */
export function treeGeometry(data, instanced = false) {
  const g = instanced ? new InstancedBufferGeometry() : new BufferGeometry();
  const a = data.attributes;
  g.setAttribute('position', new BufferAttribute(a.position, 3));
  g.setAttribute('normal', new BufferAttribute(a.normal, 3));
  g.setAttribute('uv', new BufferAttribute(a.uv, 2));
  g.setAttribute('aBranch', new BufferAttribute(a.aBranch, 4));
  g.setAttribute('aInfo', new BufferAttribute(a.aInfo, 4));
  g.setAttribute('aRadial', new BufferAttribute(a.aRadial, 3));
  g.setIndex(new BufferAttribute(data.index, 1));
  g.userData.triangles = data.triangles;
  return g;
}

/**
 * Bake the impostor atlas.
 * @param {import('three').WebGLRenderer} renderer
 * @param {Array<Object>} models LOD 0 mesh data per family (treegeom.js), index = family
 * @param {import('three').Texture} leaves the leaf atlas (textures.js)
 * @returns {{atlas: import('three').Texture, target: WebGLRenderTarget, cols: number, rows: number}}
 */
export function bakeImpostors(renderer, models, leaves) {
  const target = new WebGLRenderTarget(IMPOSTOR_COLS * CELL, IMPOSTOR_ROWS * CELL, {
    format: RGBAFormat,
    type: UnsignedByteType,
    minFilter: LinearMipmapLinearFilter,
    magFilter: LinearFilter,
    generateMipmaps: true,
    depthBuffer: true,
  });
  target.texture.name = 'vegetation-impostors';
  const material = new ShaderMaterial({
    vertexShader: VERT,
    fragmentShader: FRAG,
    uniforms: { uLeaves: { value: leaves }, uCell: { value: 0 }, uWood: { value: 0 } },
    side: DoubleSide,
    blending: NoBlending,
  });
  material.toneMapped = false;
  const scene = new Scene();
  const cam = new OrthographicCamera(-1, 1, 1, -1, 0.01, 10);

  const prevTarget = renderer.getRenderTarget();
  const prevAuto = renderer.autoClear;
  const prevColor = new Color();
  renderer.getClearColor(prevColor);
  const prevAlpha = renderer.getClearAlpha();
  const prevShadow = renderer.shadowMap.autoUpdate;
  renderer.shadowMap.autoUpdate = false;
  renderer.autoClear = false;
  renderer.setRenderTarget(target);
  renderer.setClearColor(0x000000, 0);
  target.scissorTest = false;
  target.viewport.set(0, 0, target.width, target.height);
  renderer.clear(true, true, true);

  const geoms = [];
  for (let f = 0; f < FAMILY_COUNT; f++) {
    const data = models[f];
    if (!data) continue;
    const geom = treeGeometry(data);
    geoms.push(geom);
    const mesh = new Mesh(geom, material);
    mesh.frustumCulled = false;
    scene.add(mesh);
    const R = data.radius * IMPOSTOR_MARGIN;
    material.uniforms.uCell.value = FAMILY_LEAF[f];
    for (let c = 0; c < IMPOSTOR_COLS; c++) {
      const top = c % 2 === 1;
      material.uniforms.uWood.value = c >= 2 ? 1 : 0;
      if (top) {
        cam.left = -R;
        cam.right = R;
        cam.top = R;
        cam.bottom = -R;
        cam.position.set(0, 5, 0);
        cam.up.set(0, 0, -1);
        cam.lookAt(0, 0, 0);
        cam.near = 0.01;
        cam.far = 10;
      } else {
        cam.left = -R;
        cam.right = R;
        cam.top = IMPOSTOR_TOP;
        cam.bottom = 0;
        cam.position.set(0, 0, 5);
        cam.up.set(0, 1, 0);
        cam.lookAt(0, 0, 0);
        cam.near = 0.01;
        cam.far = 10;
      }
      cam.updateProjectionMatrix();
      cam.updateMatrixWorld(true);
      target.viewport.set(c * CELL, f * CELL, CELL, CELL);
      target.scissor.set(c * CELL, f * CELL, CELL, CELL);
      target.scissorTest = true;
      renderer.setRenderTarget(target);
      renderer.clear(false, true, false);
      renderer.render(scene, cam);
    }
    scene.remove(mesh);
  }
  target.scissorTest = false;
  target.viewport.set(0, 0, target.width, target.height);
  renderer.setRenderTarget(prevTarget);
  renderer.setClearColor(prevColor, prevAlpha);
  renderer.autoClear = prevAuto;
  renderer.shadowMap.autoUpdate = prevShadow;
  for (const g of geoms) g.dispose();
  material.dispose();
  return { atlas: target.texture, target, cols: IMPOSTOR_COLS, rows: IMPOSTOR_ROWS };
}

/** The impostor quad: x in [-0.5, 0.5], y in [0, 1], uv on the same square. */
export function impostorQuad() {
  const g = new InstancedBufferGeometry();
  g.setAttribute('position', new BufferAttribute(new Float32Array([-0.5, 0, 0, 0.5, 0, 0, 0.5, 1, 0, -0.5, 1, 0]), 3));
  g.setAttribute('normal', new BufferAttribute(new Float32Array([0, 0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1]), 3));
  g.setAttribute('uv', new BufferAttribute(new Float32Array([0, 0, 1, 0, 1, 1, 0, 1]), 2));
  g.setIndex(new BufferAttribute(new Uint16Array([0, 1, 2, 0, 2, 3]), 1));
  return g;
}
