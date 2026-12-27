/**
 * Shadow casters that a far cascade of the sun's shadow does not need (src/render/sky/cascades.js, patches.js).
 *
 * All cascades look along the same light direction, and a caster darkens only receivers that lie behind it along
 * that direction: in light space they share its x and y (up to the normal offset and the filter of the lookup).
 * A fragment takes its shadow from the first (finest) cascade whose square holds it, and within 0.84 of the
 * half-size from the centre that cascade decides alone (beyond it fades into the next one). So a caster whose
 * light-space box lies inside that inner part of the cascade before, less a margin, shadows nothing that the
 * current cascade is asked about, and can be left out of it. In practice: most near tiles and the nearest mid
 * tiles drop out of the 2.5 km cascade, which costs as many building triangles as the main view.
 *
 * Only cascades that are both drawn on demand take part (at present the 2.5 km one against the 640 m one): a map
 * drawn without some casters is right only while the cascade before it stays where it was, so when that one
 * moves, `trackCascades` asks for the far map again: the lighting system draws it in the next frame (it draws one far
 * map a frame). The two cascades drawn every frame (40 m, 160 m) gain nothing: a 250 m tile never
 * fits inside the 40 m one, and the relief does not cast beyond it.
 *
 * Reads the cascade lights from the scene (the shadow-casting directional lights, which the lighting system
 * reserves for the cascades) and changes nothing of theirs except `shadow.needsUpdate`.
 */
import { Box3, Matrix4 } from 'three';
import { RELIEF_FIX, currentRelief } from '../relief.js';

/** Where a cascade stops deciding alone, as a share of its half-size (patches.js `FADE_START`). */
const FADE_START = 0.84;

/**
 * Cascades, finest first: `{ light, cam, size }`.
 * @type {Array<{light: import('three').DirectionalLight, cam: import('three').OrthographicCamera, size: number}>}
 */
const cascades = [];
/** Per far cascade light: where the cascade before it stood when it was last drawn with casters left out. */
const drawnAgainst = new WeakMap();
const _box = new Box3();
const _m = new Matrix4();
const _b = new Float64Array(6);
const _hill = new Float64Array(6);
const _span = [0, 0];
/** Counters for the debug overlay and the tests: casters and batch instances left out since the start. */
export const cullStats = { casters: 0, instances: 0, redraws: 0 };
let frame = 0;

/**
 * Find the cascades among the children of the scene; ask a far map to be drawn again when the cascade before it
 * moved since it was drawn with casters left out. Once a frame, after the lighting system placed the cascades.
 * @param {import('three').Object3D} scene
 */
export function trackCascades(scene) {
  frame++;
  cascades.length = 0;
  if (!scene) return;
  for (const o of scene.children) {
    if (!o.isDirectionalLight || !o.castShadow || !o.shadow || !o.shadow.camera || !o.shadow.camera.isOrthographicCamera) continue;
    cascades.push({ light: o, cam: o.shadow.camera, size: (o.shadow.mapSize && o.shadow.mapSize.x) || 2048 });
  }
  cascades.sort((a, b) => a.cam.right - b.cam.right);
  for (let k = 1; k < cascades.length; k++) {
    const rec = drawnAgainst.get(cascades[k].light);
    if (!rec) continue;
    const inner = cascades[k - 1];
    const p = inner.light.matrixWorld.elements;
    if (rec.light !== inner.light || rec.x !== p[12] || rec.y !== p[13] || rec.z !== p[14] || rec.r !== inner.cam.right) {
      drawnAgainst.delete(cascades[k].light);
      // the lighting system draws one far map a frame and takes this one next; anybody else's at once
      if (cascades[k].light.userData && cascades[k].light.userData.farCascade) cascades[k].light.userData.redrawShadow = true;
      else cascades[k].light.shadow.needsUpdate = true;
      cullStats.redraws++;
    }
  }
}

/** Index of the cascade drawn with `shadowCamera`, or -1. */
function indexOf(shadowCamera) {
  for (let k = 0; k < cascades.length; k++) if (cascades[k].cam === shadowCamera) return k;
  return -1;
}

/** Can cascade `k` leave casters out: it and the one before it drawn on demand, the one before really finer. */
function cullable(k) {
  if (k < 1) return false;
  const outer = cascades[k];
  const inner = cascades[k - 1];
  if ((outer.light.userData && outer.light.userData.nearCascade) || (inner.light.userData && inner.light.userData.nearCascade)) return false;
  return outer.light.shadow.autoUpdate === false && inner.light.shadow.autoUpdate === false && inner.cam.right < outer.cam.right * 0.999;
}

/**
 * Margin of the test, metres: the normal offset and the filter of a lookup, and a texel and a half of rounding.
 * @param {{light: import('three').DirectionalLight, cam: import('three').OrthographicCamera, size: number}} c
 */
function reach(c) {
  const texel = (2 * c.cam.right) / ((c.cam.zoom || 1) * c.size);
  return Math.abs(c.light.shadow.normalBias || 0) + ((c.light.shadow.radius || 1) + 1.5) * texel;
}

/**
 * True when a world box `[minX, minY, minZ, maxX, maxY, maxZ]` (at offset `o`) lies inside the part of camera
 * `cam` where its cascade alone gives the shadow, `margin` metres in from its edge, and within its depth range.
 * Pure: the camera's `matrixWorldInverse` must be current.
 * @param {ArrayLike<number>} box
 * @param {import('three').OrthographicCamera} cam
 * @param {number} margin metres
 * @param {number} [o]
 */
export function insideCascade(box, cam, margin, o = 0) {
  if (!box || !cam) return false;
  const zoom = cam.zoom || 1;
  const r = Math.min(cam.right - cam.left, cam.top - cam.bottom) / (2 * zoom);
  const lim = r * FADE_START - margin;
  if (!(lim > 0)) return false;
  const cx = (cam.right + cam.left) / (2 * zoom);
  const cy = (cam.top + cam.bottom) / (2 * zoom);
  const e = cam.matrixWorldInverse.elements;
  for (let k = 0; k < 8; k++) {
    const x = k & 1 ? box[o + 3] : box[o];
    const y = k & 2 ? box[o + 4] : box[o + 1];
    const z = k & 4 ? box[o + 5] : box[o + 2];
    const vx = e[0] * x + e[4] * y + e[8] * z + e[12] - cx;
    const vy = e[1] * x + e[5] * y + e[9] * z + e[13] - cy;
    const vz = e[2] * x + e[6] * y + e[10] * z + e[14];
    // written so that a NaN corner fails
    if (!(vx > -lim && vx < lim && vy > -lim && vy < lim && vz < -cam.near && vz > -cam.far)) return false;
  }
  return true;
}

/**
 * True when the cascade drawn with `shadowCamera` can leave out a caster with world box `box` (see the file header).
 * Call only from a shadow pass hook (`onBeforeShadow`).
 * @param {ArrayLike<number>} box
 * @param {import('three').OrthographicCamera} shadowCamera
 * @param {number} [o] offset of the box in `box`
 */
export function needlessIn(box, shadowCamera, o = 0) {
  const k = indexOf(shadowCamera);
  if (!cullable(k)) return false;
  const outer = cascades[k];
  const inner = cascades[k - 1];
  // the inner camera must be where its light is (three.js moves it when it draws that map)
  const p = inner.light.matrixWorld.elements;
  const q = inner.cam.matrixWorld.elements;
  if (Math.abs(p[12] - q[12]) > 1e-3 || Math.abs(p[13] - q[13]) > 1e-3 || Math.abs(p[14] - q[14]) > 1e-3) return false;
  const rec = drawnAgainst.get(outer.light);
  if (rec && rec.frame !== frame) drawnAgainst.delete(outer.light); // the map is drawn again: the old record is void
  const relief = currentRelief();
  if (relief.on) {
    // the maps lie in a frame fixed to the city: from the lowest to the highest ground under the box
    relief.boxRange(box[o], box[o + 2], box[o + 3], box[o + 5], _span);
    for (let c = 0; c < 6; c++) _hill[c] = box[o + c];
    _hill[1] += _span[0] - RELIEF_FIX;
    _hill[4] += _span[1] - RELIEF_FIX;
    box = _hill;
    o = 0;
  }
  if (!insideCascade(box, inner.cam, reach(outer) + reach(inner) + 0.5, o)) return false;
  if (!drawnAgainst.has(outer.light)) drawnAgainst.set(outer.light, { light: inner.light, x: p[12], y: p[13], z: p[14], r: inner.cam.right, frame });
  cullStats.casters++;
  return true;
}

/**
 * Hide, for one shadow pass, the instances of a `BatchedMesh` (translation-only matrices) that the cascade can leave
 * out. Returns the ids hidden in `out` (cleared first); give them back to `restoreInstances` after the draw.
 * @param {import('three').BatchedMesh} mesh
 * @param {import('three').OrthographicCamera} shadowCamera
 * @param {number[]} out
 */
export function hideNeedless(mesh, shadowCamera, out) {
  out.length = 0;
  if (!cullable(indexOf(shadowCamera))) return out;
  const info = mesh._instanceInfo;
  if (!info) return out;
  for (let i = 0; i < info.length; i++) {
    const it = info[i];
    if (!it || !it.active || !it.visible) continue;
    const box = mesh.getBoundingBoxAt(it.geometryIndex, _box);
    if (!box || box.isEmpty()) continue;
    mesh.getMatrixAt(i, _m);
    const t = _m.elements;
    _b[0] = box.min.x + t[12];
    _b[1] = box.min.y + t[13];
    _b[2] = box.min.z + t[14];
    _b[3] = box.max.x + t[12];
    _b[4] = box.max.y + t[13];
    _b[5] = box.max.z + t[14];
    if (!needlessIn(_b, shadowCamera)) continue;
    it.visible = false;
    out.push(i);
  }
  cullStats.instances += out.length;
  return out;
}

/**
 * Show again the instances hidden by `hideNeedless`.
 * @param {import('three').BatchedMesh} mesh
 * @param {number[]} ids
 */
export function restoreInstances(mesh, ids) {
  const info = mesh._instanceInfo;
  for (let n = 0; n < ids.length; n++) {
    const it = info[ids[n]];
    if (it) it.visible = true;
  }
  ids.length = 0;
}
