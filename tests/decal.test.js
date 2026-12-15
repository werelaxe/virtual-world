import { describe, it, expect } from 'vitest';
import { Mesh, MeshLambertMaterial, PlaneGeometry } from 'three';
import { DecalLevel, DECAL_RENDER_ORDER, decalRenderOrder, makeDecalMaterial, setupDecalMesh } from '../src/core/decal.js';

describe('decals', () => {
  it('levels are ordered: area < patch < marking < inset < stain < overlay', () => {
    const l = DecalLevel;
    expect([l.AREA, l.PATCH, l.MARKING, l.INSET, l.STAIN, l.OVERLAY]).toEqual([1, 2, 3, 4, 5, 6]);
    expect(decalRenderOrder(l.AREA)).toBe(DECAL_RENDER_ORDER + 1);
    expect(decalRenderOrder(l.MARKING, 9)).toBeLessThan(decalRenderOrder(l.INSET));
    expect(decalRenderOrder(l.MARKING, 50)).toBe(decalRenderOrder(l.MARKING, 9));
    expect(decalRenderOrder(l.AREA)).toBeGreaterThan(0); // above ordinary opaque geometry
  });

  it('a decal material is pulled forward in depth and never writes depth', () => {
    const m = makeDecalMaterial(new MeshLambertMaterial(), DecalLevel.AREA);
    expect(m.polygonOffset).toBe(true);
    expect(m.polygonOffsetFactor).toBeLessThan(0);
    expect(m.polygonOffsetUnits).toBeLessThan(0);
    expect(m.depthWrite).toBe(false);
    expect(m.depthTest).toBe(true);
    expect(m.userData.decalLevel).toBe(DecalLevel.AREA);
    expect(makeDecalMaterial(new MeshLambertMaterial()).userData.decalLevel).toBe(DecalLevel.MARKING);
    // the level survives clone()
    expect(m.clone().userData.decalLevel).toBe(DecalLevel.AREA);
    expect(m.clone().polygonOffsetUnits).toBe(m.polygonOffsetUnits);
  });

  it('a decal mesh takes its order from the level, receives shadows and does not cast them', () => {
    const geo = new PlaneGeometry(1, 1);
    const mesh = setupDecalMesh(new Mesh(geo, makeDecalMaterial(new MeshLambertMaterial(), DecalLevel.STAIN)));
    expect(mesh.renderOrder).toBe(DECAL_RENDER_ORDER + DecalLevel.STAIN);
    expect(mesh.castShadow).toBe(false);
    expect(mesh.receiveShadow).toBe(true);
    expect(setupDecalMesh(new Mesh(geo, new MeshLambertMaterial())).renderOrder).toBe(DECAL_RENDER_ORDER + DecalLevel.MARKING);
    expect(setupDecalMesh(new Mesh(geo, new MeshLambertMaterial()), DecalLevel.PATCH, 3).renderOrder).toBeCloseTo(102.3);
  });
});
