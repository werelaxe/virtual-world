/**
 * The materials of the tile layers, created in one place: `createWorldMaterials(ctx)`.
 *
 * The result is exposed as `ctx.world.tiles.materials`. To restyle a surface, either stack another shader
 * extension on the material (`extendMaterial(ctx.world.tiles.materials.building, {...})`) or replace it:
 * `ctx.world.tiles.setMaterial('building', myMaterial)` also updates the tiles that are already shown.
 *
 * The building material is a lit standard material with two shader extensions stacked on it: the facades
 * (src/world/facade/material.js: wall finishes, windows, ornament, lit windows at night) and the roofs
 * (src/world/roofMaterial.js). The vertex attributes are documented in src/world/facade/writer.js.
 */
import { MeshStandardMaterial } from 'three';
import { applyFacadeMaterial } from './facade/material.js';
import { applyRoofMaterial } from './roofMaterial.js';
import { createGroundMaterial } from './roads/groundShader.js';
import { cityGround } from './roads/cityGround.js';

/**
 * @typedef {Object} WorldMaterials
 * @property {MeshStandardMaterial} building walls and roofs, near and mid
 * @property {MeshStandardMaterial} land the whole ground of a tile: pavements, areas, roadway, kerb faces,
 *   embankment walls (src/world/roads/groundShader.js draws the surfaces)
 * @property {MeshStandardMaterial} road the same object as `land` (the roadway is part of the ground mesh)
 * @property {MeshStandardMaterial} area the same object as `land`
 * @property {MeshStandardMaterial} water placeholder water surface
 * @property {MeshStandardMaterial} bridge decks, their sides and parapets (the ground shader on the deck top)
 */

/**
 * @param {import('../core/engine.js').Ctx} ctx
 * @returns {WorldMaterials}
 */
export function createWorldMaterials(ctx) {
  const building = new MeshStandardMaterial({ vertexColors: true, roughness: 0.88, metalness: 0 });
  building.name = 'building';
  applyFacadeMaterial(building, ctx); // walls, windows, relief (surface codes 0..3 and 16..63)
  applyRoofMaterial(building, ctx); // roofs and roofscape (surface codes 64..127), after the wall extensions

  const groundOpts = { uniforms: ctx.env.uniforms, plazaGlsl: cityGround(ctx.city && ctx.city.id).plazaGlsl };
  const land = createGroundMaterial('land', groundOpts);
  const road = land;
  const area = land;

  const water = new MeshStandardMaterial({ vertexColors: true, roughness: 0.22, metalness: 0 });
  water.name = 'water';

  const bridge = createGroundMaterial('bridge', groundOpts);
  // A deck lies in the plane of the land at its ends: let it win there instead of flickering.
  bridge.polygonOffset = true;
  bridge.polygonOffsetFactor = -1;
  bridge.polygonOffsetUnits = -2;

  return { building, land, road, area, water, bridge };
}
