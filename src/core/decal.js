/**
 * Decal helpers for coplanar ground layers.
 *
 * Road markings, crossings, area overlays (grass, paving), tram track beds, manhole covers and stains lie
 * exactly in the plane of the surface below them. Never lift such geometry by a small y offset (it floats at
 * grazing angles and z-fights far away). Build it at the true surface height and give it a decal material:
 *
 * - polygon offset pulls the layer towards the camera in depth, so it wins against the surface below at any
 *   distance and any depth precision;
 * - no depth write, so layers never fight each other: their order is decided by `renderOrder` alone;
 * - ordered levels: a higher level is drawn later and therefore on top.
 *
 * ```js
 * const mat = makeDecalMaterial(new MeshLambertMaterial({ color: 0xf2f2f2 }), DecalLevel.MARKING);
 * const mesh = setupDecalMesh(new Mesh(geometry, mat), DecalLevel.MARKING);
 * scene.add(mesh);
 * ```
 * The base surfaces themselves (land, roadway, water, bridge decks) are ordinary opaque meshes with
 * `renderOrder` 0 and depth write on. Decals still receive shadows and fog like any lit material.
 *
 * Polygon offset only covers depth-buffer precision, not real gaps: on a curved surface (an arched bridge
 * deck) the decal must sample the same height function as the surface at vertices no further apart than the
 * surface's own, otherwise the chord error of a few centimetres shows up close.
 */

/**
 * Ordered decal levels, lowest first. Leave the numbering alone: other systems rely on the order.
 * @enum {number}
 */
export const DecalLevel = Object.freeze({
  /** Area overlays on land: grass, paving, footways, squares, sand. */
  AREA: 1,
  /** Patches on a surface: tram track bed, crossing paving, kerb ramps, patched asphalt. */
  PATCH: 2,
  /** Painted road markings: lane lines, zebras, arrows, stop lines. */
  MARKING: 3,
  /** Small objects flush with the ground: manhole covers, drain grates, rails set into the road. */
  INSET: 4,
  /** Stains and soft overlays: puddles, leaves, dirt, oil, fake contact shadows. */
  STAIN: 5,
  /** Debug and UI overlays drawn on the ground: paths, selections, grids. */
  OVERLAY: 6,
});

/** `renderOrder` of level 0. Decals use `DECAL_RENDER_ORDER + level`. Ordinary opaque geometry stays at 0. */
export const DECAL_RENDER_ORDER = 100;

/**
 * `renderOrder` for a decal level.
 * @param {number} level a `DecalLevel` value
 * @param {number} [sub] fine order inside the level, 0..9 (default 0)
 * @returns {number}
 */
export function decalRenderOrder(level, sub = 0) {
  return DECAL_RENDER_ORDER + level + Math.min(9, Math.max(0, sub)) / 10;
}

/**
 * Turn a material into a decal material (mutates and returns it): polygon offset on, depth write off, depth
 * test on. Works with any three.js material; use lit materials so shadows and fog apply.
 * For soft edges set `transparent: true` on the material yourself (alpha-tested or opaque decals are cheaper).
 * @template {import('three').Material} T
 * @param {T} material
 * @param {number} [level] a `DecalLevel` value (default `DecalLevel.MARKING`)
 * @returns {T}
 */
export function makeDecalMaterial(material, level = DecalLevel.MARKING) {
  material.polygonOffset = true;
  // The slope factor (about one pixel of the layer's own depth gradient) handles grazing angles; the constant
  // units handle the coarse depth steps far away. The same pull for every level: none of them writes depth,
  // so the order between levels comes from renderOrder only.
  material.polygonOffsetFactor = -1;
  material.polygonOffsetUnits = -4;
  material.depthWrite = false;
  material.depthTest = true;
  material.userData.decalLevel = level;
  material.needsUpdate = true;
  return material;
}

/**
 * Prepare a mesh (or InstancedMesh, or any Object3D drawn with a decal material) as a decal: sets
 * `renderOrder` for the level, receives shadows, does not cast them.
 * @template {import('three').Object3D} T
 * @param {T} object
 * @param {number} [level] a `DecalLevel` value (default: the level stored on the object's material, else MARKING)
 * @param {number} [sub] fine order inside the level, 0..9
 * @returns {T}
 */
export function setupDecalMesh(object, level, sub = 0) {
  if (level === undefined) {
    const m = Array.isArray(object.material) ? object.material[0] : object.material;
    level = (m && m.userData && m.userData.decalLevel) || DecalLevel.MARKING;
  }
  object.renderOrder = decalRenderOrder(level, sub);
  object.castShadow = false;
  object.receiveShadow = true;
  return object;
}
